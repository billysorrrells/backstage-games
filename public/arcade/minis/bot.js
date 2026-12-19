// Computer players. Each bot produces the same input shape a human does,
// plus an explicit aim direction.

import { TILE, COLS, ROWS, PLAY, T } from './config.js';
import { isBlocked } from './game.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function makeBot(skill, rng) {
  return {
    skill, rng,
    state: 'attack', // attack | defend | repair
    mode: 'fort', // while attacking: go for the flag, or hunt players
    decideT: rng() * 0.3,
    target: null,
    retargetT: 0,
    intruder: null,
    repair: null,
    path: [],
    pathT: 0,
    goalKey: '',
    throwT: 0.4 + rng() * 0.6,
    strafe: 0,
    strafeT: 0,
    lastX: 0,
    lastY: 0,
    stuckT: 0,
    nudgeT: 0,
    nudge: [0, 0],
    specialT: null,
  };
}

// Breadth-first search over the tile grid. Returns the path to the goal, or to
// the reachable tile closest to it.
function findPath(s, sx, sy, gx, gy) {
  const n = COLS * ROWS;
  const prev = new Int16Array(n).fill(-1);
  const seen = new Uint8Array(n);
  const start = sy * COLS + sx;
  const queue = [start];
  seen[start] = 1;
  let best = start, bestD = (sx - gx) ** 2 + (sy - gy) ** 2;
  for (let qi = 0; qi < queue.length; qi++) {
    const cur = queue[qi];
    const cx = cur % COLS, cy = (cur / COLS) | 0;
    const d = (cx - gx) ** 2 + (cy - gy) ** 2;
    if (d < bestD) {
      bestD = d;
      best = cur;
    }
    if (d === 0) break;
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx, ny = cy + dy;
      if (isBlocked(s, nx, ny)) continue;
      if (dx && dy && (isBlocked(s, cx + dx, cy) || isBlocked(s, cx, cy + dy))) continue; // no corner cutting
      const ni = ny * COLS + nx;
      if (seen[ni]) continue;
      seen[ni] = 1;
      prev[ni] = cur;
      queue.push(ni);
    }
  }
  const path = [];
  for (let c = best; c !== start && c !== -1; c = prev[c]) path.push([c % COLS, (c / COLS) | 0]);
  path.reverse();
  return path;
}

function navigate(s, p, m, out, gx, gy) {
  const gtx = clamp(Math.floor(gx / TILE), PLAY.c0, PLAY.c1);
  const gty = clamp(Math.floor(gy / TILE), PLAY.r0, PLAY.r1);
  const key = gtx + ',' + gty;
  if (m.pathT <= 0 || key !== m.goalKey) {
    const stx = clamp(Math.floor(p.x / TILE), PLAY.c0, PLAY.c1);
    const sty = clamp(Math.floor(p.y / TILE), PLAY.r0, PLAY.r1);
    m.path = findPath(s, stx, sty, gtx, gty);
    m.goalKey = key;
    m.pathT = 0.45 + m.rng() * 0.2;
  }
  while (m.path.length) {
    const [tx, ty] = m.path[0];
    const dx = (tx + 0.5) * TILE - p.x, dy = (ty + 0.5) * TILE - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 9) {
      m.path.shift();
      continue;
    }
    out.mx = dx / d;
    out.my = dy / d;
    return true;
  }
  return false; // arrived, or as close as the walls allow
}

function pickTarget(s, p, m) {
  const forts = s.forts.filter((f) => f.alive && f.team !== p.team);
  m.retargetT = 12 + m.rng() * 10;
  m.mode = forts.length && m.rng() < (s.mode === 'siege' ? 0.85 : 0.6) ? 'fort' : 'hunt';
  if (!forts.length) {
    m.target = null;
    return;
  }
  forts.sort((a, b) => dist(p, a) - dist(p, b));
  m.target = m.rng() < 0.7 ? forts[0] : forts[(m.rng() * forts.length) | 0];
}

// What a charged special should be pointed at right now, if anything.
function specialTarget(s, p) {
  let foe = null, foeD = Infinity, fort = null, fortD = Infinity;
  for (const q of s.players) {
    if (q.team === p.team || q.frozen > 0 || q.timeout > 0 || q.invuln > 0) continue;
    const d = dist(p, q);
    if (d < foeD) {
      foeD = d;
      foe = q;
    }
  }
  for (const f of s.forts) {
    if (f.team === p.team || !f.alive) continue;
    const d = dist(p, f);
    if (d < fortD) {
      fortD = d;
      fort = f;
    }
  }
  const pick = (foeR, fortR, fortFirst) => {
    const a = foe && foeD < foeR ? [foe, foeD] : null, b = fort && fortD < fortR ? [fort, fortD] : null;
    return fortFirst ? b || a : a || b;
  };
  switch (p.comic.special) {
    case 'golf': return pick(650, 850, true);
    case 'cookies': return pick(230, 0);
    case 'timeout': return pick(430, 0);
    case 'chord': return pick(150, 0);
    case 'laser': return pick(480, 560);
    case 'mustard': return pick(360, 400);
    case 'soccer': return pick(520, 0);
    default: return pick(380, 0); // haze, stink
  }
}

// Brains for players the caller didn't make one for (the invading snowmen come
// and go during a game).
const brains = new WeakMap();
function brainFor(p) {
  let m = brains.get(p);
  if (!m) brains.set(p, (m = makeBot(p.skill ?? 0.5)));
  return m;
}

// Something worth a detour: a frozen teammate to thaw, or a present.
function errand(s, p, foeD) {
  if (p.minion) return null;
  let best = null, bestD = 320;
  for (const q of s.players) {
    if (q === p || q.team !== p.team || q.out || q.frozen < 1) continue;
    const d = dist(p, q);
    if (d < bestD) {
      bestD = d;
      best = q;
    }
  }
  if (best) return best;
  if (foeD < 150) return null;
  bestD = 240;
  for (const g of s.presents) {
    const d = dist(p, g);
    if (g.age > 0.6 && d < bestD) {
      bestD = d;
      best = g;
    }
  }
  return best;
}

export function botInput(s, p, m, dt) {
  if (!m) m = brainFor(p);
  const out = think(s, p, m, dt);
  if (s.phase !== 'play' || p.frozen > 0 || p.sp < T.specialCd || p.sick > 0 || p.timeout > 0 || p.dance > 0) return out;
  if (m.specialT === null) m.specialT = 0.4 + m.rng() * 2.5; // don't fire the instant it charges
  m.specialT -= dt;
  if (m.specialT > 0) return out;
  const hit = specialTarget(s, p);
  if (!hit) return out;
  const [target, d] = hit;
  out.aimX = (target.x - p.x) / d;
  out.aimY = (target.y - p.y) / d;
  out.aimDist = d;
  out.special = true;
  out.throw = false;
  m.specialT = null;
  return out;
}

function think(s, p, m, dt) {
  const out = { mx: 0, my: 0, aimX: 0, aimY: 0, throw: false, build: false, special: false };
  if (s.phase !== 'play' || p.frozen > 0) {
    if (s.phase === 'play' && s.mode !== 'classic' && !p.out) {
      // A snowman can waddle: head for the castle to thaw.
      const fort = s.forts.find((f) => f.team === p.team);
      if (fort && fort.alive) {
        m.pathT -= dt;
        if (!navigate(s, p, m, out, fort.x, fort.y)) {
          const d = dist(p, fort) || 1;
          out.mx = (fort.x - p.x) / d;
          out.my = (fort.y - p.y) / d;
        }
      }
      return out;
    }
    m.path = [];
    m.pathT = 0;
    return out;
  }
  m.decideT -= dt;
  m.pathT -= dt;
  m.throwT -= dt;
  m.retargetT -= dt;
  m.strafeT -= dt;

  const home = s.forts.find((f) => f.team === p.team);
  let foe = null, foeD = Infinity;
  for (const q of s.players) {
    if (q.team === p.team || q.frozen > 0 || q.timeout > 0) continue;
    const d = dist(p, q);
    if (d < foeD) {
      foeD = d;
      foe = q;
    }
  }
  if (m.retargetT <= 0 || (m.target && !m.target.alive) || (!m.target && m.mode === 'fort')) pickTarget(s, p, m);

  const err = 0.4 - m.skill * 0.2;
  const shootAt = (x, y, e) => {
    const a = Math.atan2(y - p.y, x - p.x) + (m.rng() - 0.5) * 2 * e;
    out.aimX = Math.cos(a);
    out.aimY = Math.sin(a);
    if (m.throwT <= 0) {
      out.throw = true;
      m.throwT = (0.6 + m.rng() * 0.8) * (1.4 - m.skill * 0.8) * (p.minion ? 2.2 : 1);
    }
  };
  const shootFoe = (q, d) => {
    const lead = (d / T.ballSpeed) * 0.8;
    shootAt(q.x + q.vx * lead, q.y + q.vy * lead, err);
  };

  if (m.decideT <= 0) {
    m.decideT = 0.2 + m.rng() * 0.2;
    if (m.state === 'attack' && home?.alive && dist(p, home) < 260 && foeD > 240 && m.rng() < 0.15) {
      const missing = home.home.filter(([tx, ty]) => !s.grid[ty * COLS + tx]);
      if (missing.length) {
        m.repair = missing[(m.rng() * missing.length) | 0];
        m.state = 'repair';
      }
    }
    if (m.state === 'attack' || m.state === 'defend') {
      let intruder = null, best = 240;
      if (home && home.alive) {
        for (const q of s.players) {
          if (q.team === p.team || q.frozen > 0) continue;
          const d = dist(q, home);
          if (d < best) {
            best = d;
            intruder = q;
          }
        }
      }
      if (intruder && dist(p, home) < 560) {
        m.state = 'defend';
        m.intruder = intruder;
      } else {
        m.state = 'attack';
      }
    }
  }

  if (m.state === 'repair') {
    const [rx, ry] = m.repair || [0, 0];
    if (!m.repair || s.grid[ry * COLS + rx]) {
      m.repair = null;
      m.state = 'attack';
      return out;
    }
    let stand = null, standD = Infinity;
    for (const [dx, dy] of DIRS.slice(0, 4)) {
      if (isBlocked(s, rx + dx, ry + dy)) continue;
      const cx = (rx + dx + 0.5) * TILE, cy = (ry + dy + 0.5) * TILE;
      const d = Math.hypot(cx - p.x, cy - p.y);
      if (d < standD) {
        standD = d;
        stand = [cx, cy];
      }
    }
    if (!stand) {
      m.repair = null;
      m.state = 'attack';
      return out;
    }
    if (standD < 9) {
      out.aimX = (rx + 0.5) * TILE - p.x;
      out.aimY = (ry + 0.5) * TILE - p.y;
      out.build = true;
    } else if (!navigate(s, p, m, out, stand[0], stand[1])) {
      out.mx = (stand[0] - p.x) / standD;
      out.my = (stand[1] - p.y) / standD;
    }
    return finishMove(p, m, out, dt);
  }

  if (m.state === 'defend') {
    const q = m.intruder;
    if (!q || q.frozen > 0) {
      m.state = 'attack';
      return out;
    }
    const d = dist(p, q);
    if (d > 220) navigate(s, p, m, out, q.x, q.y);
    else dodge(p, m, out, q, d);
    if (d < 420) shootFoe(q, d);
    return finishMove(p, m, out, dt);
  }

  // attack
  const job = errand(s, p, foeD);
  if (job) {
    const jd = dist(p, job) || 1;
    if (jd > 30 && !navigate(s, p, m, out, job.x, job.y)) {
      out.mx = (job.x - p.x) / jd;
      out.my = (job.y - p.y) / jd;
    }
    if (foe && foeD < 420) shootFoe(foe, foeD);
    return finishMove(p, m, out, dt);
  }
  const tf = m.mode === 'fort' ? m.target : null;
  if (!tf) {
    if (foe) {
      if (foeD > 230) navigate(s, p, m, out, foe.x, foe.y);
      else dodge(p, m, out, foe, foeD);
      if (foeD < 440) shootFoe(foe, foeD);
    }
    return finishMove(p, m, out, dt);
  }
  const d = dist(p, tf);
  let arrived = false;
  if (d > 300) {
    const ux = (p.x - tf.x) / d, uy = (p.y - tf.y) / d;
    arrived = !navigate(s, p, m, out, tf.x + ux * 250, tf.y + uy * 250);
  } else {
    if (m.strafeT <= 0) {
      m.strafeT = 0.8 + m.rng() * 1.5;
      m.strafe = [-1, 0, 0, 1][(m.rng() * 4) | 0];
    }
    out.mx = (-(tf.y - p.y) / d) * m.strafe * 0.7;
    out.my = ((tf.x - p.x) / d) * m.strafe * 0.7;
  }
  if (foe && foeD < 230 && foeD < d) shootFoe(foe, foeD);
  else if (d < 340 || arrived) shootAt(tf.x, tf.y, err * 0.6); // `arrived` far away means walled in: shoot through
  return finishMove(p, m, out, dt);
}

// Sidestep around an opponent, with occasional pauses.
function dodge(p, m, out, q, d) {
  if (m.strafeT <= 0) {
    m.strafeT = 0.5 + m.rng() * 1.1;
    m.strafe = [-1, -1, 0, 1, 1][(m.rng() * 5) | 0];
  }
  out.mx = (-(q.y - p.y) / d) * m.strafe * 0.8;
  out.my = ((q.x - p.x) / d) * m.strafe * 0.8;
}

// Stuck detection: if a bot wants to move but isn't getting anywhere, shove it
// in a random direction for a moment.
function finishMove(p, m, out, dt) {
  if (m.nudgeT > 0) {
    m.nudgeT -= dt;
    out.mx = m.nudge[0];
    out.my = m.nudge[1];
    return out;
  }
  if (Math.hypot(out.mx, out.my) > 0.3) {
    m.stuckT += dt;
    if (m.stuckT > 0.7) {
      if (Math.hypot(p.x - m.lastX, p.y - m.lastY) < 6) {
        const a = m.rng() * Math.PI * 2;
        m.nudge = [Math.cos(a), Math.sin(a)];
        m.nudgeT = 0.3;
        m.pathT = 0;
      }
      m.stuckT = 0;
      m.lastX = p.x;
      m.lastY = p.y;
    }
  } else {
    m.stuckT = 0;
    m.lastX = p.x;
    m.lastY = p.y;
  }
  return out;
}
