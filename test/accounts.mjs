import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';
import pg from 'pg';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { createAccounts, leaderboardStart } from '../accounts.mjs';
import { migrate } from '../db/migrate.mjs';
import { defaults } from '../public/keyboard.js';

test('local guests work without account config, incomplete or insecure production config fails closed', async () => {
  assert.equal(await createAccounts({}), null);
  await assert.rejects(createAccounts({ NODE_ENV: 'production' }), /DATABASE_URL/);
  await assert.rejects(createAccounts({
    DATABASE_URL: 'postgres://localhost/test',
    BETTER_AUTH_URL: 'http://games.example.org',
    BETTER_AUTH_SECRET: randomBytes(32).toString('hex')
  }), /HTTPS/);
});

// Opt in with a dedicated local test database. Each run owns a fresh, randomly named schema.
test('Postgres accounts, cookie sessions and period leaderboards', { skip: !process.env.TEST_DATABASE_URL }, async t => {
  const db = new URL(process.env.TEST_DATABASE_URL);
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(db.hostname));
  const schema = 'game_test_' + randomBytes(12).toString('hex');
  const client = new pg.Client({ connectionString: db.href });
  await client.connect();
  await client.query('CREATE SCHEMA ' + schema);
  t.after(async () => {
    await client.query('DROP SCHEMA ' + schema + ' CASCADE');
    await client.end();
  });
  await client.query('SET search_path TO ' + schema);
  db.searchParams.set('options', '-c search_path=' + schema);
  await Promise.all([migrate(db.href), migrate(db.href)]);
  assert.equal((await client.query('SELECT * FROM game_migration')).rowCount, 2);

  let accounts;
  const server = createServer(async (req, res) => {
    if (await accounts.handle(req, res)) return;
    if (req.url === '/who') return res.end(JSON.stringify(await accounts.session(req)));
    res.writeHead(404).end();
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  t.after(async () => {
    server.close();
    await accounts?.close();
  });
  const mail = [];
  accounts = await createAccounts({
    DATABASE_URL: db.href, BETTER_AUTH_URL: origin, BETTER_AUTH_SECRET: randomBytes(32).toString('hex')
  }, async message => { mail.push(message); });
  let cookie = '';
  const post = (action, body, source = origin) => fetch(origin + '/api/auth/' + action, {
    method: 'POST', headers: { origin: source, 'content-type': 'application/json', cookie }, body: JSON.stringify(body)
  });
  const get = async path => (await fetch(origin + path, { headers: { cookie } })).json();
  const form = { name: '  Alex  ', email: 'alex@example.com', password: randomBytes(16).toString('hex') };
  assert.equal(await get('/who'), null);
  assert.equal((await post('keyboard', { keyboard: defaults })).status, 401);
  assert.equal((await post('sign-up/email', form, 'https://example.org')).status, 403);
  assert.equal((await post('sign-up/email', { ...form, name: ' ' })).status, 400);
  assert.equal((await post('sign-up/email', { ...form, name: 'x'.repeat(9000) })).status, 413);
  const signup = await post('sign-up/email', form);
  const account = await signup.json();
  assert.equal(signup.status, 200, JSON.stringify(account));
  assert.equal(account.user.name, 'Alex');
  assert.equal(account.token, undefined);
  const authCookie = signup.headers.getSetCookie().find(value => value.includes('session_token='));
  assert.match(authCookie, /HttpOnly/i);
  cookie = authCookie.split(';')[0];
  const userId = account.user.id;
  assert.deepEqual(await get('/who'), { id: userId, name: 'Alex' });
  assert.deepEqual(await get('/api/auth/get-session'), account);
  const keyboard = structuredClone(defaults);
  keyboard.combat[4] = 'KeyJ';
  keyboard.arcade[5] = 'KeyX';
  assert.equal((await post('keyboard', { userId, keyboard }, 'https://example.org')).status, 403);
  assert.equal((await post('keyboard', { userId: 'someone-else', keyboard })).status, 401);
  for (const bad of [{}, { ...keyboard, arcade: [] }, { ...keyboard, combat: keyboard.combat.with(0, 'KeyA') },
    { ...keyboard, arcade: keyboard.arcade.with(2, 'Escape') }]) {
    assert.equal((await post('keyboard', { userId, keyboard: bad })).status, 400);
  }
  assert.equal((await post('keyboard', { userId, keyboard })).status, 200);
  assert.deepEqual((await get('/api/auth/get-session')).user.keyboard, keyboard);
  assert.equal((await post('keyboard', { userId, keyboard: null })).status, 200);
  assert.deepEqual(await get('/api/auth/get-session'), account);
  const password = (await client.query('SELECT password FROM game_account')).rows[0].password;
  assert.ok(password && password !== form.password);

  const win = { id: randomUUID(), userId, fighter: 'dan-soder' };
  await Promise.all([accounts.record(win), accounts.record(win)]);
  assert.equal((await fetch(origin + '/api/leaderboard', { method: 'POST' })).status, 405);
  assert.equal((await fetch(origin + '/api/leaderboard?period=decade')).status, 400);
  assert.deepEqual(await get('/api/leaderboard'), { period: 'daily', entries: [{ name: 'Alex', wins: 1 }] });
  // Sunday evening in New York is already Monday UTC. Test both sides of midnight
  // as well as the short spring day and the long autumn day.
  const lookup = drizzle(client);
  for (const [unit, at, expected] of [
    ['day', '2026-12-14T04:59:59Z', '2026-12-13T05:00:00Z'],
    ['week', '2026-12-14T04:59:59Z', '2026-12-07T05:00:00Z'],
    ['week', '2026-12-14T05:00:00Z', '2026-12-14T05:00:00Z'],
    ['month', '2026-07-01T03:59:59Z', '2026-06-01T04:00:00Z'],
    ['month', '2026-07-01T04:00:00Z', '2026-07-01T04:00:00Z'],
    ['day', '2026-03-09T03:59:59Z', '2026-03-08T05:00:00Z'],
    ['day', '2026-03-09T04:00:00Z', '2026-03-09T04:00:00Z'],
    ['day', '2026-11-02T04:59:59Z', '2026-11-01T04:00:00Z'],
    ['day', '2026-11-02T05:00:00Z', '2026-11-02T05:00:00Z']
  ]) {
    const start = leaderboardStart(unit, sql`${at}::timestamptz`);
    const result = await lookup.execute(sql`SELECT extract(epoch FROM ${start}) AS seconds`);
    assert.equal(Number(result.rows[0].seconds), Date.parse(expected) / 1000, unit + ' at ' + at);
  }
  // Add a win exactly at each of the past 36 local midnights, including today.
  await client.query(`INSERT INTO game_win(match_id, user_id, fighter, won_at)
    SELECT gen_random_uuid(), $1, 'dan-soder',
      ((now() AT TIME ZONE 'America/New_York')::date - n)::timestamp AT TIME ZONE 'America/New_York'
    FROM generate_series(0,35) n`, [userId]);
  const today = new Intl.DateTimeFormat('en-US', { timeZone:'America/New_York', weekday:'short', day:'numeric' }).formatToParts();
  const day = Number(today.find(p => p.type === 'day').value);
  const weekday = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].indexOf(today.find(p => p.type === 'weekday').value);
  for (const [period, wins] of [['daily', 2], ['weekly', weekday + 2], ['monthly', day + 1]]) {
    assert.deepEqual(await get('/api/leaderboard?period=' + period), { period, entries: [{ name: 'Alex', wins }] });
  }
  assert.equal((await post('sign-out', {})).status, 200);
  assert.equal(await get('/who'), null);
  assert.equal(await get('/api/auth/get-session'), null);
  assert.equal((await post('sign-in/email', { ...form, password: 'incorrect' })).status, 401);
  const login = await post('sign-in/email', form);
  assert.equal(login.status, 200);
  assert.deepEqual(await login.json(), account);
  cookie = '';
  assert.equal((await post('sign-up/email', { ...form, email: 'short@example.test', password:'abcdefg' })).status, 400);
  for (const [index,email] of [form.email, 'new@example.test'].entries()) {
    const requested = await post('sign-in/magic-link', { email, name: 'Headliner', callbackURL: 'https://example.org' });
    assert.equal(requested.status, 200);
    assert.equal(mail[index].to,email);
    const link = new URL(mail[index].text.split('\n')[2]);
    assert.equal(link.origin, origin);
    assert.equal(link.search, '');
    const token = link.hash.slice(1);
    assert.equal((await client.query('SELECT * FROM game_verification WHERE identifier LIKE $1', ['%'+token+'%'])).rowCount,0);
    const verified = await post('magic-link/verify', {token});
    assert.equal(verified.status, 200);
    const user = await verified.json();
    assert.equal(user.token,undefined);
    assert.equal(user.user.name,index ? 'Headliner' : 'Alex');
    cookie = verified.headers.getSetCookie().find(v=>v.includes('session_token=')).split(';')[0];
    assert.equal((await post('magic-link/verify',{token})).status,400);
    assert.equal((await get('/api/auth/get-session')).user.canSetPassword, true);
    assert.equal((await post('set-password',{newPassword:'abcdefg'})).status,400);
    const newPassword = randomBytes(4).toString('hex');
    assert.equal((await post('set-password',{newPassword})).status,200);
    assert.equal((await get('/api/auth/get-session')).user.canSetPassword, undefined);
    assert.equal((await post('sign-out',{})).status,200);
    cookie = '';
    // Stay inside Better Auth's three password attempts per ten seconds.
    if (index) assert.equal((await post('sign-in/email',{email,password:newPassword})).status,200);
  }
  const contact = (data, source = origin) => fetch(origin + '/api/contact', {
    method:'POST', headers:{origin:source,'content-type':'application/json'}, body:JSON.stringify(data)
  });
  const feedback = {email:'guest@example.test',topic:'idea',message:'Try this!',to:'attacker@example.test'};
  assert.equal((await contact(feedback, 'https://example.test')).status,403);
  for (const bad of [{website:'bot'},{topic:'move'},{message:' '},{email:'a@b.c\nBcc: other'},{message:'x'.repeat(1801)}]) {
    assert.equal((await contact({...feedback,...bad})).status,400);
  }
  assert.equal((await contact(feedback)).status,200);
  assert.equal((await contact(feedback)).status,429);
  assert.equal(mail.length,3);
  assert.equal(mail.at(-1).to,'Saul@execution.associates');
  assert.ok(mail.at(-1).text.includes('Try this!'));
});
