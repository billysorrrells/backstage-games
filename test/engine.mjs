import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HZ, MAX_HP, makeRoom, nextRound, setInput, reset, snapshot, step } from '../engine.mjs';

const fighters = ['dash', 'blast', 'stun', 'slam', 'drain', 'counter'].map(kind => ({ id: kind, move: { kind } }));
function arena(kind = 'dash', mode = 'ffa', count = 2) {
  const room = makeRoom('TEST', fighters, mode, count);
  reset(room, 'fight');
  for (const [i, p] of room.players.entries()) {
    Object.assign(p, { connected: true, bot: false, fighter: kind, name: 'P' + (i + 1), x: 320 + 100 * i });
  }
  return room;
}

function advance(room, ticks) {
  for (let i = 0; i < ticks; i++) step(room);
}

function tap(p, key) {
  setInput(p, { [key]: true });
  setInput(p, {});
}

const catalog = JSON.parse(readFileSync(new URL('../roster.json', import.meta.url)));
function duel(fighter, distance = 420, dir = 1) {
  const room = makeRoom('TEST', catalog, 'ffa', 2);
  reset(room, 'fight');
  const [p, q] = room.players;
  Object.assign(p, { fighter, bot: false, connected: true, x: 640 });
  Object.assign(q, { fighter: 'joe-list', bot: false, connected: true, x: 640 + dir * distance });
  tap(p, 'special');
  return { room, p, q };
}

test('Pocket Roundhouse launches at close range, misses a jump and whiffs beyond the toe arc', () => {
  for (const dir of [-1,1]) {
    const {room,p,q} = duel('joe-rogan',96,dir);
    advance(room,10);
    assert.equal(q.hp,MAX_HP);
    step(room);
    assert.equal(q.hp,MAX_HP-39);
    assert.ok(q.vy<0 && q.vx*dir>0);
    assert.ok(snapshot(room).effects.some(e=>e.strike==='roundhouse'&&e.y===576));
    advance(room,45);
    assert.equal(q.hp,MAX_HP-39);
    assert.ok(p.energy>=10&&p.energy<15);
  }
  for (const evade of ['range','jump','last-frame']) {
    const {room,q}=duel('joe-rogan',evade==='range'?109:94);
    if(evade==='jump')tap(q,'jump');
    advance(room,10);
    if(evade==='last-frame')tap(q,'jump');
    advance(room,28);
    assert.equal(q.hp,MAX_HP,evade);
  }
});

test("Na'im fires one ranged shot without dashing", () => {
  for (const dir of [-1, 1]) {
    const { room, p, q } = duel('naim-ali', 420, dir);
    advance(room, 18);
    assert.equal(room.effects.length, 1);
    assert.equal(room.effects[0].kind, 'blast');
    assert.equal(room.effects[0].dir, dir);
    advance(room, 72);
    assert.equal(p.x, 640);
    assert.equal(q.hp, MAX_HP - 20);
    assert.ok((q.x - p.x) * dir > 420);
    assert.equal(room.effects.length, 0);
  }
});

test('Golden Rush stays on the ground, can be jumped and only tackles once', () => {
  for (const dir of [-1, 1]) {
    const {room, p, q} = duel('dan-soder', 420, dir);
    tap(p, 'jump');
    advance(room, 20);
    assert.equal(room.effects[0].y, 550);
    assert.equal(room.effects[0].dir, dir);
    assert.ok(p.y < 550);
    advance(room, 24);
    assert.ok(room.effects.some(e => e.kind === 'tackle'));
    advance(room, 45);
    assert.equal(q.hp, MAX_HP - 20);
    assert.equal(room.effects.length, 0);
  }
  const {room, q} = duel('dan-soder');
  advance(room, 23);
  tap(q, 'jump');
  advance(room, 90);
  assert.equal(q.hp, MAX_HP);
});

for (const id of ['michael-ridley', 'jace-avery']) {
  test(id + ' transformation wears off, guarding prevents it', () => {
    for (const block of [false,true]) {
      const {room, q} = duel(id, 330);
      setInput(q, {block});
      advance(room, 45);
      assert.equal(snapshot(room).players[1].stunnedBy, block ? null : id);
      assert.equal(q.hp, MAX_HP - (block ? 3 : 12));
      advance(room, 55);
      assert.equal(q.stunnedBy, null);
    }
  });
}

test('Ben reflects a punch and Devan launches nearby opponents', () => {
  const ben = duel('ben-avery', 105);
  tap(ben.q, 'attack');
  advance(ben.room, 12);
  assert.deepEqual([ben.p.hp, ben.q.hp], [MAX_HP, MAX_HP - 23]);
  const devan = duel('devan-costa', 180);
  advance(devan.room, 15 + 4); // Four frames of impact stop before the launch.
  assert.equal(devan.q.hp, MAX_HP - 19);
  assert.ok(devan.q.y < 600);
});

test('one fresh air jump per takeoff, gravity and arena limits', () => {
  const room = arena();
  const [p] = room.players;
  tap(p, 'jump');
  advance(room, 10);
  assert.ok(p.y < 600 && p.vy < 0);
  const previous = p.vy;
  tap(p, 'jump');
  step(room);
  assert.ok(p.vy < previous);
  const boosted = p.vy;
  tap(p, 'jump');
  step(room);
  assert.ok(p.vy > boosted);
  assert.equal(room.effects.filter(e => e.kind === 'airJump').length, 1);
  setInput(p, { left: true, hp: 0, x: -1000 });
  advance(room, HZ);
  assert.equal(p.y, 600);
  assert.equal(p.x, 55);
  assert.equal(p.hp, MAX_HP);
  tap(p, 'jump');
  advance(room, 20);
  tap(p, 'jump');
  step(room);
  assert.ok(p.vy < -600);
});

test('holding jump does not repeat and a directional second jump clears either corner', () => {
  for (const dir of [1,-1]) {
    const room = arena();
    const [p,q] = room.players;
    p.x = dir === 1 ? 55 : 1225;
    q.x = p.x + dir * 72;
    setInput(p, {jump:true});
    advance(room, 24);
    assert.equal(p.sim.airJump, true);
    assert.ok(p.vy > -100);
    setInput(p, {});
    setInput(p, {jump:true, [dir === 1 ? 'right' : 'left']:true});
    advance(room, 20);
    assert.ok((p.x-q.x)*dir > 50);
    assert.equal(p.dir,-dir);
    assert.ok(p.y < 360);
    advance(room,60);
    assert.equal(p.y,600);
  }
});

test('double jumping during an aerial strike preserves contact timing and steering', () => {
  for (const [key,frames,damage] of [['attack',7,9],['kick',12,13]]) {
    const room = arena();
    const [p,q] = room.players;
    for(const fighter of [p,q])tap(fighter,'jump');
    advance(room,19);
    tap(p,key);
    advance(room,3);
    setInput(p,{jump:true,right:true});
    tap(q,'jump');
    advance(room,frames-3);
    assert.equal(q.hp,MAX_HP);
    assert.ok(p.x>320 && p.y<420);
    step(room);
    assert.equal(q.hp,MAX_HP-damage);
  }
});

test('punch has startup, range, recovery, meter gain and reduced damage through guard', () => {
  for (const [range, defend, damage] of [[100, false, 9], [100, true, 2], [140, false, 0]]) {
    const room = arena();
    const [p, q] = room.players;
    q.x = p.x + range;
    tap(p, 'attack');
    setInput(q, { block: defend });
    advance(room, 7);
    assert.equal(q.hp, MAX_HP);
    step(room);
    assert.equal(q.hp, MAX_HP - damage);
    if (damage === 9) assert.ok(p.energy >= 59);
    advance(room, 16 + (damage === 9 ? 3 : 0));
    assert.equal(p.action, 'idle');
  }
});

for (const [kind, range, damage] of [
  ['dash', 235, 18], ['blast', 420, 20], ['stun', 300, 12],
  ['slam', 185, 19], ['drain', 150, 16]
]) {
  test(kind + ' special spends meter and lands once', () => {
    const room = arena(kind);
    const [p, q] = room.players;
    p.hp = 70;
    q.x = p.x + range;
    tap(p, 'special');
    advance(room, 45);
    assert.ok(p.energy >= 10 && p.energy < 15);
    assert.equal(q.hp, MAX_HP - damage);
    assert.equal(p.hp, kind === 'drain' ? 82 : 70);
    if (kind === 'stun') {
      assert.equal(q.action, 'hit');
      assert.equal(snapshot(room).players[1].stunnedBy, p.fighter);
    }
    tap(p, 'special');
    step(room);
    assert.equal(p.action, 'idle');
    advance(room, 60);
    assert.equal(q.hp, MAX_HP - damage);
    assert.equal(q.action, 'idle');
    assert.equal(q.stunnedBy, null);
    assert.equal(room.effects.length, 0);
  });
}

test('kick has longer reach and recovery, can be blocked, and builds meter on a clean hit', () => {
  for (const [range, block, damage] of [[165, false, 13], [165, true, 3], [171, false, 0]]) {
    const room = arena();
    const [p, q] = room.players;
    q.x = p.x + range;
    tap(p, 'kick');
    setInput(q, { block });
    advance(room, 12);
    assert.equal(q.hp, MAX_HP);
    step(room);
    assert.equal(q.hp, MAX_HP - damage);
    assert.equal(p.energy >= 59, damage === 13);
    if (damage === 13) assert.ok(q.vx > 500);
    advance(room, 21 + (damage === 13 ? 4 : 0));
    assert.equal(p.action, 'kick');
    step(room);
    assert.equal(p.action, 'idle');
    assert.equal(q.hp, MAX_HP - damage);
  }
});

test('buffered punch, kick and special link on clean hits and scale damage once per target', () => {
  const room = arena('slam', 'ffa', 3);
  const [p, q, onlooker] = room.players;
  onlooker.x = 200;
  tap(p, 'attack');
  step(room);
  tap(p, 'kick'); // Earliest accepted tap, six ticks before impact.
  advance(room, 7);
  assert.equal(p.combo, 1);
  assert.equal(q.hp, MAX_HP - 9);
  advance(room, 16);
  assert.equal(q.hp, MAX_HP - 9 - 10);
  assert.equal(p.combo, 2);
  tap(p, 'special');
  advance(room, 15);
  assert.equal(p.combo, 3);
  assert.equal(p.comboDamage, 31);
  assert.equal(q.hp, MAX_HP - 31);
  assert.equal(onlooker.hp, MAX_HP - 19);
  assert.equal(snapshot(room).players[0].comboDamage, 31);
  assert.ok(p.energy < 40);
  advance(room, 46);
  assert.equal(p.combo, 0);
  assert.equal(p.comboDamage, 0);
});

test('only a clean hit opens recovery and the follow-up requires a timely new press', () => {
  for (const [situation, expected] of [
    ['late', 'attack'], ['whiff', 'attack'], ['blocked', 'attack'], ['window', 'kick']
  ]) {
    const room = arena();
    const [p, q] = room.players;
    if (situation === 'whiff') q.x += 150;
    if (situation === 'blocked') setInput(q, { block: true });
    tap(p, 'attack');
    advance(room, situation === 'late' ? 16 : 15);
    tap(p, 'kick');
    step(room);
    assert.equal(p.action, expected, situation);
  }
  const room = arena();
  const [p] = room.players;
  tap(p, 'kick');
  advance(room, 5);
  tap(p, 'special'); // Seven ticks early, outside the input buffer.
  advance(room, 18);
  assert.equal(p.action, 'kick');
  assert.ok(p.energy > 50);
});

test('hit-stop pauses only the two participants and emits a directed impact', () => {
  const room = arena('dash', 'ffa', 3);
  const [p, q, other] = room.players;
  setInput(other, { right: true });
  tap(p, 'attack');
  advance(room, 8);
  const { effects: [impact], players } = snapshot(room);
  assert.equal(impact.strike, 'punch');
  assert.equal(impact.hitDir, 1);
  assert.equal(impact.owner, q.id);
  assert.deepEqual(players.map(v => v.hitStop), [3, 3, 0]);
  const before = [p.progress, q.x, q.progress];
  const otherX = other.x;
  advance(room, 3);
  assert.deepEqual([p.progress, q.x, q.progress], before);
  assert.ok(other.x > otherX);
  step(room);
  assert.ok(q.x > before[1]);
});

test('well-timed block prevents chip and grants meter without rewarding held or spammed guard', () => {
  for (const timing of ['perfect', 'held', 'spam']) {
    const room = arena();
    const [p, q] = room.players;
    tap(p, 'attack');
    if (timing === 'held') setInput(q, { block: true });
    if (timing === 'spam') tap(q, 'block');
    advance(room, 5);
    setInput(q, { block: true });
    advance(room, 3);
    const perfect = timing === 'perfect';
    assert.equal(q.hp, MAX_HP - (perfect ? 0 : 2));
    assert.equal(Math.floor(q.energy), perfect ? 64 : 55);
    assert.equal(room.effects[0].kind, perfect ? 'perfect' : 'block');
    assert.equal(p.combo, 0);
  }
});

test('double-tapping a direction bursts on the ground with a cooldown and no airborne dash', () => {
  for (const key of ['left', 'right']) {
    const room = arena();
    const [p, q] = room.players;
    q.x = 1000;
    tap(p, key);
    advance(room, 12);
    const start = p.x;
    tap(p, key);
    step(room);
    assert.equal(p.dash, key === 'left' ? -1 : 1);
    advance(room, 9);
    assert.ok(Math.abs(p.x - start) > 125);
    assert.equal(p.dash, 0);
    tap(p, key);
    tap(p, key);
    step(room);
    assert.equal(p.dash, 0);
    advance(room, 22);
    tap(p, 'jump');
    step(room);
    tap(p, key);
    tap(p, key);
    step(room);
    assert.equal(p.dash, 0);
  }
});

test('three consecutive hits force a recovery window even under continuous pressure', () => {
  const room = arena('blast');
  const [p, q] = room.players;
  function impact() {
    room.effects.push({
      owner: p.id, kind: 'blast', age: 0, life: 75, dir: 1,
      x: q.x - 13, y: q.y - 95, speed: 780
    });
    step(room);
  }
  for (let count = 0; count < 3; count++) impact();
  assert.equal(q.hp, MAX_HP - 60);
  const expected = q.hp;
  setInput(q, { right: true });
  for (let count = 0; count < 24; count++) impact();
  assert.equal(q.hp, expected);
  assert.equal(q.action, 'run');
  advance(room, 5);
  impact();
  assert.equal(q.hp, expected - 20);
});

test('a linked projectile carries its scaling across travel but keeps chain state server-side', () => {
  const room = arena('blast');
  const [p, q] = room.players;
  q.x = p.x + 165;
  tap(p, 'kick');
  advance(room, 13);
  tap(p, 'special');
  advance(room, 15);
  assert.ok(snapshot(room).effects.some(e => e.kind === 'blast' && !('chain' in e)));
  advance(room, 10);
  assert.equal(q.hp, MAX_HP - 13 - 16);
  assert.equal(p.combo, 2);
});

test('CPU difficulty changes reaction time, keeping health equal', () => {
  const delays = ['easy', 'normal', 'hard'].map(difficulty => {
    const room = arena();
    const cpu = room.players[0];
    Object.assign(cpu, {bot: true, difficulty});
    step(room);
    assert.equal(cpu.hp, snapshot(room).maxHp);
    return cpu.sim.nextThink - room.tick;
  });
  assert.ok(delays[0] > delays[1] && delays[1] > delays[2]);
});

test('health starts at 250 and drain cannot heal beyond the cap', () => {
  assert.equal(MAX_HP, 250);
  const room = arena('drain');
  const p = room.players[0];
  p.hp -= 6;
  tap(p, 'special');
  advance(room, 13);
  assert.equal(p.hp, MAX_HP);
});

test('counter reflects a strike during its guard window only', () => {
  for (const delay of [0, 30]) {
    const room = arena('counter');
    const [p, q] = room.players;
    tap(p, 'special');
    advance(room, delay);
    tap(q, 'attack');
    advance(room, 10);
    assert.deepEqual([p.hp, q.hp], delay ? [MAX_HP - 9, MAX_HP] : [MAX_HP, MAX_HP - 23]);
  }
});

test('team slam ignores allies and a rematch resets the timer, health and effects', () => {
  const room = arena('slam', 'teams', 4);
  const [p, foe, ally, foe2] = room.players;
  Object.assign(p, { x: 450 });
  Object.assign(ally, { x: 360 });
  Object.assign(foe, { x: 270, hp: 18 });
  Object.assign(foe2, { x: 610, hp: 18 });
  tap(p, 'special');
  advance(room, 12);
  assert.equal(ally.hp, MAX_HP);
  assert.equal(room.phase, 'between');
  assert.deepEqual(room.players.map(p=>p.wins), [1,0,1,0]);
  assert.equal(room.winner, 'Team 1');
  assert.equal(foe.action, 'ko');
  reset(room, 'fight');
  assert.equal(snapshot(room).time, 90);
  assert.ok(room.players.every(p => p.hp === MAX_HP));
  assert.equal(room.effects.length, 0);
});

test('simultaneous lethal punches draw and timeout is scored by surviving HP', () => {
  const room = arena();
  for (const p of room.players) {
    p.hp = 1;
    tap(p, 'attack');
  }
  advance(room, 9);
  assert.equal(room.winner, 'Draw');
  reset(room, 'fight');
  room.tick = 90 * HZ - 1;
  room.players[0].hp--;
  step(room);
  assert.equal(room.winner, 'P2');
  assert.equal(snapshot(room).time, 0);
});

test('a full CPU room can play to completion', () => {
  const room = makeRoom('TEST', fighters, 'ffa', 4, 1);
  reset(room, 'fight');
  advance(room, 90 * HZ);
  assert.equal(room.phase, 'over');
  assert.ok(room.players.some(p => p.hp < MAX_HP));
  for (const p of room.players) assert.ok(Number.isFinite(p.x + p.y + p.hp));
});

test('default first to two resets the combat state and can go to a deciding round', () => {
  const room = arena();
  assert.equal(room.bestOf,3);
  for (const i of [0,1,1]) {
    room.players[i].hp=0;
    step(room);
    if (room.round<3) {
      assert.equal(room.phase,'between');
      step(room);
      assert.equal(room.players[1-i].wins,1);
      nextRound(room);
      assert.equal(room.phase,'fight');
      assert.ok(room.players.every(p=>p.hp===250 && p.energy===50 && p.action==='idle'));
      assert.equal(snapshot(room).time,90);
    }
  }
  assert.equal(room.phase,'over');
  assert.equal(room.winner,'P1');
  assert.deepEqual(room.players.map(p=>p.wins),[2,1]);
  reset(room,'fight');
  assert.equal(room.round,1);
  assert.ok(room.players.every(p=>p.wins===0));
});

test('multi-way matches award no point on ties and play until a side reaches the goal', () => {
  for (const length of [3,5,7]) {
    const room=arena('dash','ffa',4);
    room.bestOf=length;
    room.tick=90*HZ-1;
    step(room);
    assert.equal(snapshot(room).draw,true);
    assert.ok(room.players.every(p=>!p.wins));
    for (let i=0;i<4*Math.floor(length/2)+1;i++) {
      assert.equal(room.phase,'between');
      nextRound(room);
      room.players.forEach((p,j)=>{ if(j!==i%4) p.hp=0; });
      step(room);
    }
    assert.equal(room.phase,'over');
    assert.equal(room.winner,'P1');
    assert.equal(room.players[0].wins,Math.ceil(length/2));
  }
});
