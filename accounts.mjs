import { betterAuth } from 'better-auth';
import { magicLink } from 'better-auth/plugins/magic-link';
import { randomInt } from 'node:crypto';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { fromNodeHeaders } from 'better-auth/node';
import { count, desc, eq, gte, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './db/schema.mjs';
import { validKeys } from './public/keyboard.js';

const { user, win } = schema;
const periods = new Map([['daily', 'day'], ['weekly', 'week'], ['monthly', 'month']]);

// Calendar boundaries follow New York, including 23- and 25-hour days. Weeks start Monday.
export function leaderboardStart(unit, instant = sql`now()`) {
  return sql`date_trunc(${unit}, ${instant}, 'America/New_York')`;
}

const routes = new Map([
  ['/api/contact', 'POST'],
  ['/api/auth/sign-up/email', 'POST'],
  ['/api/auth/sign-in/email', 'POST'],
  ['/api/auth/sign-in/magic-link', 'POST'],
  ['/api/auth/magic-link/verify', 'POST'],
  ['/api/auth/set-password', 'POST'],
  ['/api/auth/keyboard', 'POST'],
  ['/api/auth/sign-out', 'POST'],
  ['/api/auth/get-session', 'GET']
]);

function json(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(value));
  return true;
}

const topics = new Map([['idea','Game suggestion'], ['move','Special move change'], ['bug','Bug report'], ['other','General feedback']]);

function contactHandler(sendMail) {
  const recent = new Map();
  return async (data, ip, res) => {
    const topic = topics.get(data.topic);
    const email = typeof data.email === 'string' ? data.email.trim() : '';
    const message = typeof data.message === 'string' ? data.message.trim() : '';
    const comic = typeof data.comic === 'string' ? data.comic.trim() : '';
    if (!topic || data.website || email.length > 254 || !/^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(email) ||
        !message || message.length > 1800 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(message) ||
        (data.topic === 'move' && (!comic || comic.length > 80 || /[\p{C}]/u.test(comic)))) {
      return json(res, 400, {});
    }
    // Separate from sign-in quotas. Only the fixed inbox can receive these messages.
    const now = Date.now();
    for (const [key, last] of recent) if (now - last >= 60000) recent.delete(key);
    if (recent.has(ip) || recent.size >= 20) return json(res, 429, {});
    recent.set(ip, now);
    const details = data.topic === 'move' ? '\nComic: ' + comic : '';
    await sendMail({ to: 'Saul@execution.associates', subject: 'Backstage Games | ' + topic,
      text: 'Contact email (unverified): ' + email + details + '\n\n' + message });
    return json(res, 200, {status:true});
  };
}

async function handlePostOrSession(auth, req, res, origin, path, headers, db, contact) {
  if (!routes.has(path)) return json(res, 404, { message: 'Unknown account route.' });
  if (routes.get(path) !== req.method) return json(res, 405, { message: 'Method not allowed.' });
  let body, method = req.method;
  if (req.method === 'POST') {
    if (headers.get('origin') !== origin) return json(res, 403, { message: 'Invalid origin.' });
    if (headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      return json(res, 415, { message: 'Use JSON.' });
    }
    const chunks = [];
    let size = 0;
    for await (const chunk of req.iterator({ destroyOnReturn: false })) {
      size += chunk.length;
      if (size > 8192) {
        req.resume();
        return json(res, 413, { message: 'Request is too large.' });
      }
      chunks.push(chunk);
    }
    let data;
    try { data = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
    catch { return json(res, 400, { message: 'Invalid JSON.' }); }
    if (!data || typeof data !== 'object') return json(res, 400, {});
    if (path === '/api/contact') return contact(data, headers.get('x-game-ip'), res);
    if (path === '/api/auth/keyboard') {
      const session = await auth.api.getSession({ headers });
      if (!session?.user || data.userId !== session.user.id) return json(res, 401, {});
      if (data.keyboard !== null && !validKeys(data.keyboard)) return json(res, 400, {});
      await db.update(user).set({ keyboard: data.keyboard }).where(eq(user.id, session.user.id));
      return json(res, 200, { status: true });
    }
    if (path === '/api/auth/sign-up/email' || path === '/api/auth/sign-in/magic-link') {
      const magic = path === '/api/auth/sign-in/magic-link';
      let name = typeof data.name === 'string' ? data.name.normalize().trim() : '';
      if (!name && magic) name = 'Player ' + randomInt(100000, 1000000);
      if (!name || [...name].length > 22 || /[\p{C}<>]/u.test(name)) {
        return json(res, 400, { message: 'Choose a display name of 1–22 characters without control characters or angle brackets.' });
      }
      body = JSON.stringify(magic ? { name, email: data.email, metadata: { arcade: data.arcade === true } }
        : { name, email: data.email, password: data.password });
    } else if (path === '/api/auth/magic-link/verify') {
      if (typeof data.token !== 'string' || !/^[A-Za-z0-9_-]{24,128}$/.test(data.token)) return json(res, 400, {});
      method = 'GET';
      path += '?token=' + encodeURIComponent(data.token);
    } else if (path === '/api/auth/set-password') {
      if (typeof data.newPassword !== 'string' || data.newPassword.length < 8 || data.newPassword.length > 128) return json(res, 400, {});
      const session = await auth.api.getSession({ headers });
      if (!session?.user?.emailVerified) return json(res, 403, {});
      try {
        await auth.api.setPassword({ headers, body: { newPassword: data.newPassword } });
        return json(res, 200, { status: true });
      } catch { return json(res, 400, { status: false }); }
    } else if (path === '/api/auth/sign-in/email') {
      body = JSON.stringify({ email: data?.email, password: data?.password });
    } else body = '{}';
    headers.delete('content-length');
    headers.delete('transfer-encoding');
  }
  const response = await auth.handler(new Request(origin + path, { method, headers, body }));
  if (response.status >= 300 && response.status < 400) return json(res, 400, {message:'Invalid or expired link.'});
  const cookies = response.headers.getSetCookie();
  if (cookies.length) res.setHeader('Set-Cookie', cookies);
  if (response.headers.has('retry-after')) res.setHeader('Retry-After', response.headers.get('retry-after'));
  const data = await response.json();
  // Authentication stays in the HttpOnly cookie. Never return session tokens to the game.
  if (response.ok && data?.user) {
    const { id, name, email } = data.user;
    const result = { id, name, email };
    if (path === '/api/auth/get-session') {
      const [prefs] = await db.select({ keyboard: user.keyboard }).from(user).where(eq(user.id, id));
      if (validKeys(prefs?.keyboard)) result.keyboard = prefs.keyboard;
    }
    if (data.user.emailVerified && path === '/api/auth/get-session') {
      const rows = await db.select({provider: schema.account.providerId}).from(schema.account)
        .where(eq(schema.account.userId, id));
      if (!rows.some(row => row.provider === 'credential')) result.canSetPassword = true;
    }
    return json(res, response.status, { user: result });
  }
  return json(res, response.status, data);
}

async function deliver(env, message) {
  if (!env.TRANSACTIONAL_EMAIL_URL || !env.TRANSACTIONAL_EMAIL_SECRET || !env.TRANSACTIONAL_EMAIL_FROM)
    throw new Error('Mail unavailable');
  const response = await fetch(env.TRANSACTIONAL_EMAIL_URL, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(9500),
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env.TRANSACTIONAL_EMAIL_SECRET },
    body: JSON.stringify({ from: env.TRANSACTIONAL_EMAIL_FROM, ...message })
  });
  const {success,result} = await response.json();
  if (!response.ok || !success || !(result?.queued?.length || result?.delivered?.length)) throw new Error('Mail rejected');
}

export async function createAccounts(env = process.env, sendMail = message => deliver(env, message)) {
  const { DATABASE_URL, BETTER_AUTH_SECRET, BETTER_AUTH_URL } = env;
  if (!DATABASE_URL && !BETTER_AUTH_URL && !BETTER_AUTH_SECRET && env.NODE_ENV !== 'production') return null;
  if (!DATABASE_URL || !BETTER_AUTH_URL || !BETTER_AUTH_SECRET || BETTER_AUTH_SECRET.length < 32) {
    throw new Error('Provide DATABASE_URL, BETTER_AUTH_URL and a random BETTER_AUTH_SECRET of at least 32 characters.');
  }
  const url = new URL(BETTER_AUTH_URL);
  if (url.origin !== BETTER_AUTH_URL.replace(/\/$/, '') ||
      (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)))) {
    throw new Error('BETTER_AUTH_URL must be an HTTPS origin, or HTTP on loopback for testing.');
  }
  const pool = new pg.Pool({ connectionString: DATABASE_URL, max: 6, connectionTimeoutMillis: 5000, statement_timeout: 5000 });
  pool.on('error', () => console.error('Account database connection lost.'));
  const db = drizzle(pool, { schema });
  const deliveries = new Map();
  const contact = contactHandler(sendMail);
  const auth = betterAuth({
    appName: 'Backstage Games',
    baseURL: url.origin,
    secret: BETTER_AUTH_SECRET,
    database: drizzleAdapter(db, { provider: 'pg', schema, transaction: true }),
    emailAndPassword: { enabled: true, minPasswordLength: 8, maxPasswordLength: 128 },
    plugins: [magicLink({
      expiresIn: 600, storeToken: 'hashed',
      async sendMagicLink({email, token, metadata}) {
        const now = Date.now();
        for (const [recipient, last] of deliveries) if (now - last > 60_000) deliveries.delete(recipient);
        const key = email.toLowerCase();
        if (deliveries.has(key) || deliveries.size >= 30) throw new Error('Email cooldown');
        deliveries.set(key, now);
        // The fragment stays out of HTTP access logs. Only a deliberate POST consumes it.
        const link = url.origin + '/magic.html' + (metadata?.arcade ? '?arcade=1' : '') + '#' + encodeURIComponent(token);
        await sendMail({ to: email, subject: 'Your Backstage Games sign-in link',
          text: 'Sign in to Backstage Games\n\n' + link +
            '\n\nUse this link once within 10 minutes. Never share it. If you did not request this email, you can ignore it.' });
      }
    })],
    advanced: { cookiePrefix: 'comedy-combat', ipAddress: { ipAddressHeaders: ['x-game-ip'] } },
    rateLimit: { enabled: true, storage: 'memory' },
    telemetry: { enabled: false }
  });
  try {
    await auth.$context;
    await db.select({ id: win.id }).from(win).limit(0);
  } catch (error) {
    await pool.end();
    throw error;
  }
  function requestHeaders(req) {
    const headers = fromNodeHeaders(req.headers);
    // Only set TRUST_CLOUDFLARE when the origin is exclusively accessible via the tunnel.
    const ip = env.TRUST_CLOUDFLARE === '1' && headers.get('cf-connecting-ip');
    headers.set('x-game-ip', ip || req.socket.remoteAddress);
    return headers;
  }
  return {
    async handle(req, res) {
      const { pathname, searchParams } = new URL(req.url, url.origin);
      if (pathname !== '/api/leaderboard' && pathname !== '/api/contact' && !pathname.startsWith('/api/auth/')) return false;
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      try {
        if (pathname !== '/api/leaderboard') {
          return await handlePostOrSession(auth, req, res, url.origin, pathname, requestHeaders(req), db, contact);
        }
        if (req.method !== 'GET') return json(res, 405, { message: 'Method not allowed.' });
        const period = searchParams.get('period') ?? 'daily';
        const unit = periods.get(period);
        if (!unit) return json(res, 400, { message: 'Unknown ranking period.' });
        const wins = count();
        const entries = await db.select({ name: user.name, wins }).from(win)
          .innerJoin(user, eq(user.id, win.userId))
          .where(gte(win.wonAt, leaderboardStart(unit)))
          .groupBy(user.id).orderBy(desc(wins), user.name, user.id).limit(50);
        return json(res, 200, { period, entries });
      } catch {
        return json(res, 503, { message: 'Account services are temporarily unavailable.' });
      }
    },
    async session(req) {
      if (!req.headers.cookie) return null;
      const result = await auth.api.getSession({ headers: requestHeaders(req) });
      return result ? { id: result.user.id, name: result.user.name } : null;
    },
    async record({ id, userId, fighter }) {
      await db.insert(win).values({ id, userId, fighter }).onConflictDoNothing();
    },
    close: () => pool.end()
  };
}
