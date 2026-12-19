import { randomUUID } from 'node:crypto';
import { SPECIAL_COST, CAST_FRAMES, RELEASE_FRAME, projectileStats, POCKET, matchScale } from './public/powers.js';

export const HZ = 60;
export const MAX_HP = 250;
export const FORMATS = [1, 3, 5, 7];
const skills = {
  easy:   { delay: 25, jitter: 14, defend: .12, special: .23, strike: .48 },
  normal: { delay: 11, jitter: 9,  defend: .35, special: .46, strike: .74 },
  hard:   { delay: 5,  jitter: 5,  defend: .62, special: .65, strike: .94 }
};
export const DIFFICULTIES = Object.keys(skills);
const FLOOR = 600;
const ROUND = 90 * HZ;
const BUFFER = 6, LINK_WINDOW = 8, DASH_WINDOW = 12, PERFECT_WINDOW = 5;
const DAMAGE_SCALE = [1, .8, .65];
const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
const alive = p => p.hp > 0;
const enemy = (room, p, q) => p !== q && alive(q) && (room.mode !== 'teams' || p.team !== q.team);
const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

export function makeRoom(code, roster, mode, slots, bestOf = 3) {
  if (!FORMATS.includes(bestOf)) throw new RangeError('Invalid match length');
  const pool = [...roster];
  const players = Array.from({ length: slots }, (_, seat) => {
    if (!pool.length) pool.push(...roster);
    const [choice] = pool.splice(Math.floor(Math.random() * pool.length), 1);
    return {
      id: randomUUID(), name: 'CPU ' + (seat + 1), fighter: choice.id,
      bot: true, difficulty: 'normal', connected: false, owner: null, team: seat % 2
    };
  });
  const room = {
    code, mode, players, bestOf, host: null,
    moves: new Map(roster.map(f => [f.id, f.move.kind])),
    groundMoves: new Set(roster.filter(f => f.move.ground).map(f => f.id))
  };
  reset(room);
  return room;
}

export function balanceBots(room) {
  if (room.mode !== 'teams') return;
  const counts = [0, 0];
  for (const p of room.players) if (!p.bot) counts[p.team]++;
  for (const p of room.players) {
    if (!p.bot) continue;
    p.team = counts[0] <= counts[1] ? 0 : 1;
    counts[p.team]++;
  }
}

export function reset(room, phase = 'lobby') {
  room.round = 1;
  for (const p of room.players) p.wins = 0;
  resetRound(room, phase);
}

function resetRound(room, phase) {
  Object.assign(room, { phase, tick: 0, introTicks: 0, effects: [], winner: '', winningSide: null });
  const order = room.mode === 'teams' ? room.players.toSorted((a, b) => a.team - b.team) : room.players;
  const lanes = { 2: [385, 895], 3: [235, 640, 1045], 4: [160, 460, 820, 1120] }[order.length];
  order.forEach((p, i) => {
    const x = lanes[i];
    Object.assign(p, {
      x, y: FLOOR, vx: 0, vy: 0, dir: x <= 640 ? 1 : -1,
      hp: MAX_HP, energy: 50, action: 'idle', progress: 0, stunnedBy: null,
      dash: 0, hitStop: 0, combo: 0, comboDamage: 0,
      sim: { held: {}, taps: {}, until: 0, nextThink: i * 3, move: null, tick: 0,
        dashReady: 0, perfectReady: 0, perfectUntil: 0, escapeUntil: 0,
        airJump: false, boostUntil: 0 }
    });
  });
}

// Preserve a press and release that both arrived between simulation ticks.
export function setInput(p, message) {
  const { held, taps } = p.sim;
  for (const key of ['left', 'right', 'jump', 'attack', 'kick', 'block', 'special']) {
    const down = message[key] === true;
    if (down && !held[key]) {
      taps[key] = true;
      if (key === 'left' || key === 'right') {
        const s = p.sim;
        const direction = key === 'right' ? 1 : -1;
        if (direction === s.lastDirection && s.tick - s.lastTap <= DASH_WINDOW) {
          taps.dash = direction;
          s.lastDirection = 0;
        } else {
          s.lastDirection = direction;
          s.lastTap = s.tick;
        }
      }
    }
    held[key] = down;
  }
}

function think(room, p, target) {
  const s = p.sim;
  if (room.tick < s.nextThink || !target) return;
  const skill = p.bot ? skills[p.difficulty] : skills.normal;
  s.nextThink = room.tick + skill.delay + Math.floor(Math.random() * skill.jitter);
  const dx = target.x - p.x, d = Math.abs(dx);
  const danger = ['attack', 'kick', 'special'].includes(target.action);
  const kind = room.moves.get(p.fighter);
  const ranged = kind === 'blast' || kind === 'stun';
  const useSpecial = p.energy >= SPECIAL_COST &&
    (p.fighter === POCKET.id ? p.y === FLOOR && target.y === FLOOR && d <= POCKET.reach :
      kind === 'counter' ? danger && d < 180 :
      d < (ranged ? 700 : kind === 'dash' ? 330 : 140)) && Math.random() < skill.special;
  const defend = !useSpecial && danger && d < 175 && Math.random() < skill.defend;
  const strike = !defend && !useSpecial && d < 165 && Math.random() < skill.strike;
  const kick = strike && (d > 125 || Math.random() < .28);
  const wall = p.x < 115 ? 1 : p.x > 1165 ? -1 : 0;
  const escape = wall && d < 155 && p.y === FLOOR && Math.random() < skill.defend * .5;
  if (escape) s.escapeDir = wall;
  const evade = escape || (s.escapeDir && p.y < FLOOR);
  const leap = p.y === FLOOR ? d > 220 && Math.random() < .07 :
    s.airJump && p.vy > -220 && (evade || (target.y < p.y - 50 && Math.random() < skill.strike));
  setInput(p, {
    left: evade ? s.escapeDir < 0 : dx < -88, right: evade ? s.escapeDir > 0 : dx > 88,
    block: !evade && defend, special: !evade && useSpecial,
    attack: !evade && strike && !kick, kick: !evade && kick,
    jump: !!(escape || leap)
  });
}

function pose(p, action, length, move = null) {
  p.action = action;
  p.progress = 0;
  p.dash = 0;
  Object.assign(p.sim, { until: length, length, move, link: null, buffer: null, chain: null });
}

function effect(room, p, kind, x, y, life, speed = 0, extra = {}) {
  room.effects.push({
    kind, x, y, dir: p.dir, owner: p.id, progress: 0, life, age: 0, speed, ...extra
  });
}

function special(room, p) {
  p.energy -= SPECIAL_COST;
  pose(p, 'special', CAST_FRAMES, room.moves.get(p.fighter));
  p.vx = 0;
  if (p.sim.move === 'counter') effect(room, p, 'counter', p.x, p.y - 92, 32);
}

function advancePlayer(room, p, hits) {
  const s = p.sim;
  s.tick = room.tick;
  if (room.tick > s.comboUntil) p.combo = p.comboDamage = 0;
  const foes = room.players.filter(q => enemy(room, p, q)).sort((a, b) => distance(p, a) - distance(p, b));
  const target = foes[0];
  if (p.bot || !p.connected) think(room, p, target);
  const taps = s.taps;
  const keys = { ...s.held, ...taps };
  const jump = taps.jump;
  const canSpecial = p.energy >= SPECIAL_COST && (p.fighter !== POCKET.id || (p.y === FLOOR && !jump));
  s.taps = {};
  p.energy = Math.min(100, p.energy + 3 / HZ);
  // A fresh press can be queued through impact. Holding buttons never cancels recovery.
  if ((p.action === 'attack' && taps.kick) || (p.action === 'kick' && taps.special)) {
    s.buffer = room.tick + BUFFER;
  }
  if (p.hitStop > 0) {
    p.hitStop--;
    return;
  }
  if (s.until > 0) s.until--;
  const axis = Number(!!keys.right) - Number(!!keys.left);
  // An air jump changes the arc without cancelling the attack clock or stun.
  if (jump && p.y < FLOOR && s.airJump && (!s.until || p.action === 'attack' || p.action === 'kick')) {
    s.airJump = false;
    s.boostUntil = room.tick + 10;
    p.vy = Math.min(-660, p.vy - 80);
    effect(room, p, 'airJump', p.x, p.y, 18);
  }
  if (s.link && room.tick <= s.link.until && s.buffer >= room.tick) {
    const chain = s.link;
    if (p.action === 'attack') {
      pose(p, 'kick', 34);
      p.vx = 0;
      s.chain = chain;
    } else if (p.action === 'kick' && canSpecial) {
      special(room, p);
      s.chain = chain;
    }
  }
  if (s.until === 0) {
    if (p.action === 'hit' && s.hitsTaken >= 3) s.escapeUntil = room.tick + 8;
    p.stunnedBy = null;
    p.dash = 0;
    s.chain = s.link = s.buffer = null;
    if (target && target.x !== p.x) p.dir = Math.sign(target.x - p.x);
    if (jump && p.y === FLOOR && !keys.block) {
      p.vy = -910;
      s.airJump = true;
    }
    const block = keys.block && p.y === FLOOR;
    p.vx = block ? 0 : axis * 345;
    if (keys.special && canSpecial) {
      special(room, p);
    } else if (block) {
      p.action = 'block';
      if (taps.block && room.tick >= s.perfectReady) {
        s.perfectUntil = room.tick + PERFECT_WINDOW;
        s.perfectReady = room.tick + 18;
      }
    } else if (keys.kick) {
      pose(p, 'kick', 34);
      p.vx *= .16;
    } else if (keys.attack) {
      pose(p, 'attack', 22);
      p.vx *= .25;
    } else if (taps.dash && !jump && p.y === FLOOR && room.tick >= s.dashReady) {
      pose(p, 'run', 9);
      p.dash = taps.dash;
      p.vx = p.dash * 930;
      s.dashReady = room.tick + 30;
    } else {
      p.action = p.vy || p.y < FLOOR ? 'jump' : axis ? 'run' : 'idle';
    }
  }
  p.progress = s.until ? 1 - s.until / s.length : (room.tick % 42) / 42;
  if (p.action === 'hit') p.vx *= .88;
  const elapsed = s.length - s.until;
  if ((p.y < FLOOR || p.vy < 0) && ['jump','attack','kick'].includes(p.action)) {
    const speed = room.tick < s.boostUntil ? 510 : p.action === 'jump' ? 345 : 290;
    p.vx = axis * speed;
  }
  // Step into a confirmed follow-up without snapping across an opponent.
  if (s.chain) {
    const foe = foes.find(q => q.id === s.chain.target);
    p.vx = foe && elapsed < 10 && (foe.x - p.x) * p.dir > 105 ? p.dir * 315 : 0;
  }
  if (p.action === 'special' && s.move === 'dash' && elapsed >= 10) {
    p.vx = elapsed < 24 ? p.dir * 1020 : 0;
  }
  p.x = clamp(p.x + p.vx / HZ, 55, 1225);
  const wasAirborne = p.y < FLOOR;
  p.vy += 2190 / HZ;
  p.y = Math.min(FLOOR, p.y + p.vy / HZ);
  if (p.y === FLOOR) {
    p.vy = 0;
    s.airJump = false;
    s.boostUntil = s.escapeDir = 0;
    if (wasAirborne && (p.action === 'attack' || p.action === 'kick')) p.vx = 0;
  }
  const inFront = (q, range) => (q.x - p.x) * p.dir >= -10 &&
    Math.abs(q.x - p.x) <= range && Math.abs(q.y - p.y) <= 118;
  const strike = (q, damage, knock, lift = 0, kind = '') =>
    hits.push({ p, q, damage, knock, lift, kind, chain: s.chain });
  if (p.action === 'attack' && elapsed === 7) {
    const victim = foes.find(q => inFront(q, 135));
    if (victim) strike(victim, 9, 330, 0, 'punch');
  }
  if (p.action === 'kick' && elapsed === 12) {
    const victim = foes.find(q => inFront(q, 170));
    if (victim) strike(victim, 13, 630, 0, 'kick');
  }
  if (p.action !== 'special') return;
  if (elapsed === RELEASE_FRAME) {
    switch (s.move) {
      case 'blast':
      case 'stun': {
        const ground = room.groundMoves.has(p.fighter);
        const {life,speed} = projectileStats(s.move,ground);
        effect(room, p, s.move, p.x + 60 * p.dir, ground ? FLOOR - 50 : p.y - 100,
          life, speed, { chain: s.chain });
        break;
      }
      case 'slam':
        effect(room, p, 'slam', p.x, p.y - 8, 23);
        if (p.fighter === POCKET.id) {
          for (const q of foes) if (inFront(q, POCKET.reach)) strike(q, 39, 760, 760, 'roundhouse');
          break;
        }
        for (const q of foes) if (distance(p, q) <= 205) strike(q, 19, 440, 615, 'slam');
        break;
      case 'drain': {
        const q = foes.find(q => inFront(q, 170));
        if (q) {
          effect(room, p, 'drain', q.x, q.y - 100, 23);
          strike(q, 16, 340, 0, 'drain');
        }
        break;
      }
      case 'dash':
        effect(room, p, 'dash', p.x, p.y - 92, 14);
        s.struck = new Set();
        break;
    }
  }
  if (s.move === 'dash' && elapsed >= 10 && elapsed < 24) {
    for (const q of foes) if (inFront(q, 94) && !s.struck.has(q.id)) {
      s.struck.add(q.id);
      strike(q, 18, 820, 250, 'dash');
    }
  }
}

function advanceEffects(room, hits) {
  room.effects = room.effects.filter(e => {
    const p = room.players.find(player => player.id === e.owner);
    e.progress = ++e.age / e.life;
    if (e.age >= e.life || !p) return false;
    if (e.speed) {
      e.x += e.dir * e.speed / HZ;
      if (e.x < 0 || e.x > 1280) return false;
      const q = room.players.find(q => enemy(room, p, q) &&
        Math.abs(q.x - e.x) < 60 && Math.abs(q.y - 95 - e.y) < 100);
      if (q) {
        const {damage,knock} = projectileStats(e.kind);
        hits.push({ p, q, damage, knock, lift: 0, kind: e.kind, chain: e.chain });
        // Preserve the tackle for the clients even when the dog spawns at point-blank range.
        if (room.groundMoves.has(p.fighter)) {
          Object.assign(e, {kind:'tackle', speed:0, age:0, progress:0, life:22});
          return true;
        }
        return false;
      }
    }
    if (e.kind === 'counter' || e.kind === 'dash') {
      if (p.action !== 'special') return false;
      e.x = p.x;
      e.y = p.y - 92;
    }
    return true;
  });
}

function resolve(room, { p, q, damage, knock, lift, kind, chain }) {
  if (!alive(q)) return;
  // Check takeoff after both inputs are resolved, independent of seat order.
  if (kind === 'roundhouse' && q.y < FLOOR) return;
  if (q.action === 'special' && q.sim.move === 'counter' && q.sim.until > 8) {
    effect(room, q, 'block', q.x, q.y - 100, 14);
    [p, q] = [q, p];
    if (!alive(q)) return;
    damage = 23;
    chain = p.sim.chain;
    knock = 720;
    lift = 300;
    kind = 'counter';
  }
  const blocked = q.action === 'block' && kind !== 'counter';
  if (blocked) {
    if (room.tick < q.sim.perfectUntil) {
      q.sim.perfectUntil = 0;
      q.energy = Math.min(100, q.energy + 14);
      effect(room, q, 'perfect', q.x, q.y - 100 * matchScale(q.fighter), 20);
      return;
    }
    damage = Math.ceil(damage * .18);
    effect(room, q, 'block', q.x, q.y - 100 * matchScale(q.fighter), 12);
  } else {
    // Multiple opponents cannot extend a continuous stagger beyond three impacts.
    if (room.tick < q.sim.escapeUntil || (q.action === 'hit' && q.sim.hitsTaken >= 3)) return;
    q.sim.hitsTaken = q.action === 'hit' ? q.sim.hitsTaken + 1 : 1;
    q.combo = q.comboDamage = 0;
    const linked = chain?.target === q.id && room.tick <= chain.comboUntil;
    const number = linked ? chain.number + 1 : 1;
    damage = Math.round(damage * DAMAGE_SCALE[number - 1]);
    const total = (linked ? chain.damage : 0) + Math.min(q.hp, damage);
    const stop = kind === 'punch' ? 3 : 4;
    p.hitStop = Math.max(p.hitStop, stop);
    q.hitStop = Math.max(q.hitStop, stop);
    if (alive(p) && p.action !== 'hit' && (!chain || linked || p.combo < 2)) {
      p.combo = number;
      p.comboDamage = total;
      p.sim.comboUntil = room.tick + 45;
    }
    if ((kind === 'punch' && p.action === 'attack') || (kind === 'kick' && p.action === 'kick')) {
      p.sim.link = { target: q.id, until: room.tick + LINK_WINDOW, comboUntil: room.tick + 45, number, damage: total };
      p.sim.buffer = p.sim.buffer >= room.tick ? p.sim.link.until : null;
    }
    if (kind === 'drain' && alive(p)) p.hp = Math.min(MAX_HP, p.hp + Math.min(12, q.hp));
    if (kind === 'punch' || kind === 'kick') p.energy = Math.min(100, p.energy + 9);
    q.vx = (Math.sign(q.x - p.x) || p.dir) * knock;
    q.vy = -lift;
    pose(q, 'hit', kind === 'stun' ? 51 : 15);
    q.stunnedBy = kind === 'stun' ? p.fighter : null;
    const height = kind === 'roundhouse' ? 24 : 100 * matchScale(q.fighter);
    effect(room, q, 'hit', q.x, q.y - height, 12, 0, { strike: kind, hitDir: Math.sign(q.vx) });
  }
  q.hp = Math.max(0, q.hp - damage);
  q.energy = Math.min(100, q.energy + 5);
  if (!alive(q)) {
    q.vx = q.vy = 0;
    pose(q, 'ko', 0);
    q.stunnedBy = null;
    effect(room, q, 'ko', q.x, q.y - 90 * matchScale(q.fighter), 25);
  }
}

function finishIfNeeded(room) {
  const sideOf = p => room.mode === 'teams' ? p.team : p.id;
  const scores = new Map();
  for (const p of room.players.filter(alive)) {
    const side = sideOf(p);
    scores.set(side, (scores.get(side) || 0) + p.hp);
  }
  if (room.tick < ROUND && scores.size > 1) return;
  const [first, next] = [...scores.entries()].sort((a, b) => b[1] - a[1]);
  room.winningSide = !first || first[1] === next?.[1] ? null : first[0];
  room.winner = room.winningSide === null ? 'Draw' :
    room.mode === 'teams' ? 'Team ' + (first[0] + 1) : room.players.find(p => p.id === first[0]).name;
  // Each member carries the team's score, even if knocked out before the win.
  for (const p of room.players) if (sideOf(p) === room.winningSide) p.wins++;
  const clinched = room.players.some(p => p.wins > room.bestOf / 2);
  room.phase = clinched || room.bestOf === 1 ? 'over' : 'between';
}

export function nextRound(room) {
  if (room.phase !== 'between') return;
  room.round++;
  resetRound(room, 'fight');
}

export function step(room) {
  if (room.phase !== 'fight') return;
  room.tick++;
  const hits = [];
  for (const p of room.players) {
    if (alive(p)) advancePlayer(room, p, hits);
    else {
      p.progress = Math.min(1, p.progress + 1 / 24);
      p.y = Math.min(FLOOR, p.y + 12);
    }
  }
  const active = room.players.filter(alive);
  for (let i = 0; i < active.length; i++) {
    for (const q of active.slice(i + 1)) {
      const p = active[i];
      const gap = Math.abs(q.x - p.x);
      if (gap >= 72 || Math.abs(p.y - q.y) > 110) continue;
      const offset = (72 - gap) * .5 * (Math.sign(q.x - p.x) || 1);
      p.x = clamp(p.x - offset, 55, 1225);
      q.x = clamp(q.x + offset, 55, 1225);
    }
  }
  advanceEffects(room, hits);
  for (const hit of hits) resolve(room, hit);
  finishIfNeeded(room);
}

export function snapshot(room) {
  const { code, host, phase, mode, winner } = room;
  return {
    type: 'state', code, host, phase, mode, winner, maxHp: MAX_HP,
    round: room.round, bestOf: room.bestOf,
    intro: room.introTicks / HZ, draw: (phase === 'over' || phase === 'between') && room.winningSide === null,
    winningSide: room.winningSide,
    time: Math.max(0, Math.ceil((ROUND - room.tick) / HZ)),
    players: room.players.map(({ sim, ...p }) => ({
      ...p, x: Math.round(p.x), y: Math.round(p.y),
      vx: Math.round(p.vx), vy: Math.round(p.vy), energy: Math.floor(p.energy)
    })),
    effects: room.effects.map(({ age, life, speed, chain, ...e }) => e)
  };
}
