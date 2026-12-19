export const WORLD = { w: 2560, h: 1440 };

export const LOOP = [
  [780, 1150], [630, 1146], [490, 1132], [396, 1070], [360, 960], [362, 830], [346, 700], [318, 580],
  [296, 460], [300, 340], [370, 250], [500, 205], [650, 205], [790, 250], [930, 290], [1060, 302],
  [1170, 296], [1280, 292], [1390, 296], [1500, 302], [1630, 296], [1760, 300], [1890, 290], [2010, 300],
  [2120, 334], [2190, 410], [2210, 520], [2200, 640], [2218, 760], [2240, 880], [2226, 1000], [2170, 1090],
  [2070, 1140], [1940, 1152], [1810, 1148], [1680, 1154], [1550, 1150], [1420, 1156], [1280, 1160],
  [1140, 1152], [1010, 1158], [890, 1150],
];
const LOOP_TYPES = [
  'S', 'C', 'bonus', 'C', 'X', 'G', 'tips', 'C', 'P', 'switch',
  'C', 'X', 'express', 'G', 'C', 'X', 'curfew', 'C', 'G', 'P',
  'C', 'X', 'C', 'G', 'remix', 'C', 'X', 'C', 'G', 'P',
  'C', 'X', 'C', 'G', 'encore', 'C', 'G', 'X', 'switch', 'C',
  'P', 'G', 'detour', 'C', 'X', 'G', 'C', 'P', 'X', 'remix',
  'G', 'curfew', 'C', 'X', 'C', 'G',
];
export const MAIN_COUNT = LOOP_TYPES.length;

export const HUB = { x: 1280, y: 762, type: 'M' };

export const BRANCHES = [
  { id: 'pond', name: 'Comedy Row', surface: 'ice', from: [318, 580], to: [790, 250],
    bend: [[420, 505], [545, 420], [670, 330]], types: ['G', 'roast', 'C', 'X', 'P'] },
  { id: 'hill', name: 'Broadway', surface: 'snow', from: [2200, 640], to: [1810, 1148],
    bend: [[2100, 740], [2000, 850], [1910, 960], [1850, 1060]], types: ['G', 'C', 'X', 'roast', 'P', 'G'] },
  { id: 'candyN', name: 'The Strip', surface: 'street', from: [1060, 302], to: 'hub',
    bend: [[1030, 420], [1050, 560], [1100, 660], [1180, 718]], types: ['C', 'detour', 'G', 'C', 'X'] },
  { id: 'gingerN', name: 'Club Alley', surface: 'street', from: 'hub', to: [1500, 302],
    bend: [[1380, 718], [1460, 660], [1510, 560], [1530, 420]], types: ['C', 'bonus', 'P', 'express', 'G'] },
  { id: 'gingerS', name: 'Club Alley', surface: 'street', from: [1010, 1158], to: 'hub',
    bend: [[1000, 1040], [1040, 930], [1100, 860], [1185, 815]], types: ['C', 'G', 'encore', 'C', 'P'] },
  { id: 'candyS', name: 'The Strip', surface: 'street', from: 'hub', to: [1550, 1150],
    bend: [[1375, 815], [1460, 860], [1520, 930], [1560, 1040]], types: ['C', 'G', 'tips', 'X', 'C'] },
];

export const SHORTCUTS = BRANCHES.filter((b) => b.id === 'pond' || b.id === 'hill');
export const ROAD_NAME = 'Main Street';
export const MARKET_NAME = 'The Crossroads';

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  return [f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])];
}

export function curve(pts, closed, per = 24) {
  const out = [];
  const n = pts.length;
  const at = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    for (let k = 0; k < per; k++) out.push(catmull(at(i - 1), at(i), at(i + 1), at(i + 2), k / per));
  }
  if (closed) out.push(out[0]);
  else out.push(pts[n - 1]);
  return out;
}

function resample(line, count, closed) {
  const acc = [0];
  for (let i = 1; i < line.length; i++) acc.push(acc[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const total = acc[acc.length - 1];
  const out = [];
  const gaps = closed ? count : count + 1;
  let j = 0;
  for (let i = 0; i < count; i++) {
    const d = (total * (closed ? i : i + 1)) / gaps;
    while (j < line.length - 2 && acc[j + 1] < d) j++;
    const t = (d - acc[j]) / Math.max(1e-9, acc[j + 1] - acc[j]);
    out.push([line[j][0] + (line[j + 1][0] - line[j][0]) * t, line[j][1] + (line[j + 1][1] - line[j][1]) * t]);
  }
  return out;
}

function build() {
  const spaces = [];
  const loop = resample(curve(LOOP, true), MAIN_COUNT, true);
  loop.forEach(([x, y], i) => spaces.push({
    id: i, x: Math.round(x), y: Math.round(y), type: LOOP_TYPES[i], next: [(i + 1) % MAIN_COUNT], prev: (i - 1 + MAIN_COUNT) % MAIN_COUNT, route: 'main',
  }));
  const hub = { id: spaces.length, x: HUB.x, y: HUB.y, type: HUB.type, next: [], prev: -1, route: 'hub' };
  spaces.push(hub);
  const nearest = (p) => spaces.slice(0, MAIN_COUNT).reduce((a, b) => (Math.hypot(b.x - p[0], b.y - p[1]) < Math.hypot(a.x - p[0], a.y - p[1]) ? b : a));
  const end = (p) => (p === 'hub' ? hub : nearest(p));
  for (const br of BRANCHES) {
    const a = end(br.from), b = end(br.to);
    const line = curve([[a.x, a.y], ...br.bend, [b.x, b.y]], false);
    const pts = resample(line, br.types.length, false);
    let prev = a.id;
    const ids = [];
    pts.forEach(([x, y], k) => {
      const id = spaces.length;
      ids.push(id);
      spaces.push({ id, x: Math.round(x), y: Math.round(y), type: br.types[k], next: [], prev, route: br.id });
      if (k) spaces[prev].next = [id];
      prev = id;
    });
    spaces[prev].next = [b.id];
    a.next.push(ids[0]);
    if (b === hub && hub.prev < 0) hub.prev = prev;
    br.from_id = a.id;
    br.to_id = b.id;
    br.ids = ids;
  }
  for (const s of spaces) if (s.next.length > 1) s.fork = true;
  return spaces;
}

export const SPACES = build();
export const N = SPACES.length;
export const START = 0;
export const MARKET = MAIN_COUNT;

export const ROADS = [
  { id: 'main', name: ROAD_NAME, surface: 'street', ids: [...Array(MAIN_COUNT).keys()], closed: true },
  ...BRANCHES.map((b) => ({ id: b.id, name: b.name, surface: b.surface, ids: [b.from_id, ...b.ids, b.to_id], closed: false })),
];

export const DIST = SPACES.map((s) => {
  const d = new Array(N).fill(Infinity);
  d[s.id] = 0;
  const q = [s.id];
  while (q.length) {
    const c = q.shift();
    for (const n of SPACES[c].next) if (d[n] === Infinity) { d[n] = d[c] + 1; q.push(n); }
  }
  return d;
});

const INTO = SPACES.map((s) => SPACES.filter((o) => o.next.includes(s.id)).map((o) => o.id));
export const NEAR = SPACES.map((s) => {
  const d = new Array(N).fill(Infinity);
  d[s.id] = 0;
  const q = [s.id];
  while (q.length) {
    const c = q.shift();
    for (const n of [...SPACES[c].next, ...INTO[c]]) {
      if (d[n] === Infinity) { d[n] = d[c] + 1; q.push(n); }
    }
  }
  return d;
});

export const STAR_SPOTS = SPACES.filter((s) => s.type === 'C').map((s) => s.id);

export const STALLS = SPACES.filter((s) => s.type === 'S' || s.type === 'M').map((s) => s.id);
export const STALL_NAME = { S: 'Stage Door', M: 'Merch Stand' };

export function routeName(id) {
  const sp = SPACES[id];
  if (sp.route === 'hub') return MARKET_NAME;
  const br = BRANCHES.find((b) => b.id === sp.route);
  return br ? br.name : ROAD_NAME;
}

export function backFrom(id, n) {
  const path = [];
  let c = id;
  for (let i = 0; i < n; i++) {
    c = SPACES[c].prev;
    path.push(c);
  }
  return path;
}
