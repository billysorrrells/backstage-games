// Adapted from the original party-mode board rules.js (4a0cb7b).
import { SPACES, START, DIST, NEAR, STAR_SPOTS, STALLS, routeName, backFrom } from './map.js';
import { RULES, ITEMS, ITEM_IDS, GLOBE_IDS, BONUS_IDS, BONUS_STARS, stretchRounds } from './content.js';

export const SAVE_VERSION = 3;

function rnd(s) {
  const a = (s.rng = (s.rng + 0x6d2b79f5) | 0);
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const ri = (s, n) => Math.floor(rnd(s) * n);
function shuffle(s, list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = ri(s, i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const emit = (s, e) => s.events.push(e);
export const current = (s) => s.players[s.turn];

const newStats = () => ({
  travelled: 0, minigameCookies: 0, globes: 0, coal: 0, itemsUsed: 0, venue: 0, gained: 0,
  timeouts: 0, warps: 0, slides: 0, stolen: 0, starsBought: 0, goals: 0, danced: 0, presents: 0,
});

export function createBoard(participants, opts = {}) {
  const rounds = RULES.roundChoices.includes(opts.rounds) ? opts.rounds : 10;
  const seed = (Number(opts.seed) || 1) >>> 0;
  const s = {
    v: SAVE_VERSION, seed, rng: (seed ^ 0x9e3779b9) | 0, rounds, round: 1, turn: 0,
    stage: 'roundStart', prompt: null, events: [], step: 0,
    players: participants.slice(0, 4).map((pp, i) => {
      return {
        id: i, char: pp.id, name: pp.name, isBot: !!pp.isBot,
        skill: Math.max(0, Math.min(1, pp.skill ?? 0.5)),
        pos: START, cookies: RULES.startCookies, stars: 0, items: [],
        skip: false, smallDie: false, stats: newStats(),
      };
    }),
    star: { space: -1, price: RULES.starPrice },
    deck: [], move: null, tf: null,
    bonus: [], finalStretch: false, minigames: [], over: false, result: null,
  };
  const first = STAR_SPOTS.filter((id) => DIST[START][id] >= 9 && DIST[START][id] <= 16);
  s.star.space = first[ri(s, first.length)];
  s.bonus = shuffle(s, BONUS_IDS).slice(0, rounds <= 5 ? 2 : 3);
  s.deck = shuffle(s, GLOBE_IDS);
  emit(s, { type: 'gameStart', rounds, star: s.star.space });
  advance(s);
  return s;
}

export function standings(s) {
  const score = (p) => p.stars * 10000 + p.cookies;
  return s.players.map((p) => 1 + s.players.filter((o) => score(o) > score(p)).length);
}
const lastPlace = (s) => {
  const pl = standings(s);
  const worst = Math.max(...pl);
  const at = s.players.filter((p, i) => pl[i] === worst);
  return at.length === 1 && worst > 1 ? at[0] : null;
};

function addCookies(s, p, n, reason) {
  if (n < 0) n = -Math.min(p.cookies, -n);
  p.cookies += n;
  if (n > 0) p.stats.gained += n;
  emit(s, { type: 'cookies', player: p.id, delta: n, total: p.cookies, reason });
  return n;
}
function transfer(s, from, to, n, reason) {
  const k = Math.min(from.cookies, n);
  from.cookies -= k;
  to.cookies += k;
  if (reason === 'steal') to.stats.stolen += k;
  emit(s, { type: 'transfer', from: from.id, to: to.id, amount: k, reason, totals: [from.cookies, to.cookies] });
  return k;
}
const cookieValue = (s, base) => (s.finalStretch ? base * 2 : base);

const STAR_AHEAD = [3, 10];
const STAR_CLOSEST = 0.25;
function moveStar(s, why, buyer = null) {
  const from = s.star.space;
  const others = s.players.filter((p) => p !== buyer);
  const ahead = (id) => Math.min(...others.map((p) => DIST[p.pos][id]));
  let spots = STAR_SPOTS.filter((id) => id !== from && NEAR[from][id] >= 6 &&
    s.players.every((p) => NEAR[p.pos][id] >= 2) && ahead(id) >= STAR_AHEAD[0] && ahead(id) <= STAR_AHEAD[1] &&
    (!buyer || DIST[buyer.pos][id] >= 10));
  if (spots.length > 1) {
    const total = (id) => others.reduce((t, p) => t + Math.min(DIST[p.pos][id], 40), 0);
    spots = spots.map((id) => ({ id, t: total(id) })).sort((a, b) => a.t - b.t || a.id - b.id)
      .slice(0, Math.ceil(spots.length * STAR_CLOSEST)).map((x) => x.id);
  }
  if (!spots.length) spots = STAR_SPOTS.filter((id) => id !== from && NEAR[from][id] >= 6);
  if (!spots.length) spots = STAR_SPOTS.filter((id) => id !== from);
  s.star.space = spots[ri(s, spots.length)];
  emit(s, { type: 'starMove', from, to: s.star.space, why });
}

function setPos(s, p, to, how, extra = {}) {
  const from = p.pos;
  p.pos = to;
  emit(s, { type: 'warp', player: p.id, from, to, how, ...extra });
}
function swapWith(s, p, o, how) {
  const a = p.pos, b = o.pos;
  p.pos = b;
  o.pos = a;
  p.stats.warps++;
  emit(s, { type: 'swap', a: p.id, b: o.id, aTo: b, bTo: a, how });
}
function slideBack(s, p, n, how) {
  const path = backFrom(p.pos, n);
  const from = p.pos;
  p.pos = path[path.length - 1];
  p.stats.slides++;
  emit(s, { type: 'slide', player: p.id, from, path, to: p.pos, how });
}

function flyAhead(s, p, n, how, then) {
  emit(s, { type: 'fly', player: p.id, steps: n, how });
  s.move = { player: p.id, left: n, fly: how, then, choice: null };
  s.stage = 'moving';
}

function giveItem(s, p, id, why, noPrompt) {
  if (p.items.length < RULES.maxItems) {
    p.items.push(id);
    emit(s, { type: 'itemGet', player: p.id, item: id, why });
  } else if (noPrompt) {
    addCookies(s, p, 10, 'present');
  } else {
    s.prompt = { kind: 'itemFull', player: p.id, items: [...p.items, id] };
  }
}
function randomItem(s) {
  const total = ITEM_IDS.reduce((t, id) => t + ITEMS[id].weight, 0);
  let r = rnd(s) * total;
  for (const id of ITEM_IDS) if ((r -= ITEMS[id].weight) < 0) return id;
  return ITEM_IDS[0];
}

function advance(s) {
  for (let guard = 0; guard < 1000 && !s.prompt && !s.over; guard++) {
    const st = s.stage;
    if (st === 'roundStart') roundStart(s);
    else if (st === 'turnStart') turnStart(s);
    else if (st === 'menu') menuPrompt(s);
    else if (st === 'moving') moving(s);
    else if (st === 'land') land(s);
    else if (st === 'turnEnd') turnEnd(s);
    else if (st === 'minigame') s.prompt = { kind: 'minigame', round: s.round, rounds: s.rounds };
    else if (st === 'roundEnd') roundEnd(s);
    else if (st === 'ceremony') ceremony(s);
    else throw new Error('board: unknown stage ' + st);
  }
}

function roundStart(s) {
  emit(s, { type: 'roundStart', round: s.round, rounds: s.rounds });
  if (s.round === s.rounds - stretchRounds(s.rounds) + 1) {
    s.finalStretch = true;
    const last = lastPlace(s);
    emit(s, { type: 'finalStretch', rounds: stretchRounds(s.rounds), player: last ? last.id : null });
    if (last) giveItem(s, last, 'limo', 'stretch', true);
  } else if (s.round >= 2) {
    const last = lastPlace(s);
    if (last) {
      emit(s, { type: 'underdog', player: last.id });
      addCookies(s, last, RULES.underdogCookies, 'underdog');
    }
  }
  s.turn = 0;
  s.stage = 'turnStart';
}

function turnStart(s) {
  const p = current(s);
  s.tf = { itemUsed: false, dice: 1, bonus: 0 };
  emit(s, { type: 'turnStart', player: p.id, round: s.round });
  if (p.skip) {
    p.skip = false;
    emit(s, { type: 'skip', player: p.id });
    s.stage = 'turnEnd';
    return;
  }
  s.stage = 'menu';
}

function menuPrompt(s) {
  const p = current(s), f = s.tf;
  s.prompt = { kind: 'menu', player: p.id, items: f.itemUsed ? [] : p.items.map((_, i) => i) };
}

function doRoll(s, p) {
  const f = s.tf;
  const max = p.smallDie ? RULES.smallDieMax : RULES.dieMax;
  const dice = [1 + ri(s, max)];
  if (f.dice === 2) dice.push(1 + ri(s, max));
  const small = p.smallDie;
  p.smallDie = false;
  const total = dice.reduce((a, b) => a + b, 0) + f.bonus;
  emit(s, { type: 'roll', player: p.id, dice, bonus: f.bonus, total, small });
  f.dice = 1;
  f.bonus = 0;
  s.move = { player: p.id, left: total, fly: null, then: 'land', choice: null };
  s.stage = 'moving';
}

const flightBranch = (s, sp) => sp.next.reduce((a, b) => (DIST[b][s.star.space] < DIST[a][s.star.space] ? b : a));

function moving(s) {
  const m = s.move, p = s.players[m.player];
  if (m.left <= 0) {
    s.move = null;
    s.stage = m.then === 'land' ? 'land' : 'turnEnd';
    return;
  }
  const sp = SPACES[p.pos];
  let to;
  if (sp.next.length > 1) {
    if (m.fly) to = flightBranch(s, sp);
    else if (m.choice != null) to = m.choice;
    else {
      s.prompt = {
        kind: 'fork', player: p.id, at: sp.id, left: m.left,
        options: sp.next.map((id) => ({ to: id, name: routeName(id), toStar: DIST[id][s.star.space] + 1 })),
      };
      return;
    }
  } else to = sp.next[0];
  m.choice = null;
  const from = p.pos;
  p.pos = to;
  m.left--;
  p.stats.travelled++;
  emit(s, { type: 'step', player: p.id, from, to, left: m.left, fly: m.fly });
  if (to === s.star.space) {
    if (p.cookies >= s.star.price) s.prompt = { kind: 'buyStar', player: p.id, price: s.star.price };
    else emit(s, { type: 'starTooPoor', player: p.id, price: s.star.price, cookies: p.cookies });
  } else if (STALLS.includes(to) && p.items.length < RULES.maxItems && p.cookies >= RULES.shopPrice) {

    s.prompt = { kind: 'shop', player: p.id, price: RULES.shopPrice, item: randomItem(s), stall: to };
  }
}

function land(s) {
  const p = current(s), sp = SPACES[p.pos];
  s.stage = 'turnEnd';
  emit(s, { type: 'land', player: p.id, space: sp.id, kind: sp.type });
  if (sp.type === 'S' || sp.type === 'M' || sp.type === 'C') addCookies(s, p, cookieValue(s, RULES.cookieSpace), 'space');
  else if (sp.type === 'X') {
    p.stats.coal++;
    addCookies(s, p, -cookieValue(s, RULES.coalSpace), 'coal');
  } else if (sp.type === 'P') {
    p.stats.presents++;
    giveItem(s, p, randomItem(s), 'space');
  } else if (sp.type === 'G') {
    p.stats.globes++;
    globe(s, p);
  } else {
    p.stats.venue++;
    venue(s, p, sp.type);
  }
}

function venue(s, p, key) {
  const home = p.id === SPACES[p.pos].id % s.players.length;
  const others = s.players.filter((o) => o !== p);
  const ev = { type: 'venue', key, player: p.id, home };
  if (key === 'bonus') {
    emit(s, ev);
    addCookies(s, p, home ? 12 : 6, 'venue');
  } else if (key === 'curfew') {
    emit(s, ev);
    if (home) addCookies(s, p, 6, 'venue');
    else {
      p.skip = true;
      p.stats.timeouts++;
    }
  } else if (key === 'detour') {
    emit(s, ev);
    if (home) {
      p.stats.slides++;
      flyAhead(s, p, 4, 'mustard', 'end');
    } else slideBack(s, p, 4, 'mustard');
  } else if (key === 'roast') {
    const near = others.filter((o) => NEAR[p.pos][o.pos] <= 4);
    emit(s, { ...ev, hit: near.map((o) => o.id) });
    for (const o of near) {
      slideBack(s, o, 3, 'stink');
      if (home) transfer(s, o, p, 2, 'stink');
    }
  } else if (key === 'switch') {
    emit(s, ev);
    s.prompt = { kind: 'target', player: p.id, purpose: 'switch', options: others.map((o) => o.id), cancel: false, home };
  } else if (key === 'express') {
    emit(s, ev);
    const n = home ? 8 + ri(s, 3) : 4 + ri(s, 3);
    flyAhead(s, p, n, 'golf', 'end');
  } else if (key === 'remix') {
    emit(s, ev);
    for (const o of s.players) o.stats.danced++;
    if (home) for (const o of others) transfer(s, o, p, 2, 'tip');

    const spots = s.players.map((o) => o.pos);
    let order = null;
    for (let tries = 0; tries < 30; tries++) {
      const cand = shuffle(s, s.players.map(p => p.id));
      if (cand.every((j, i) => spots[j] !== spots[i] || spots.every((x) => x === spots[0]))) { order = cand; break; }
    }
    order ||= s.players.map(p => (p.id + 1) % s.players.length);
    const moves = s.players.map((o, i) => ({ player: o.id, from: o.pos, to: spots[order[i]] }));
    for (const mv of moves) {
      s.players[mv.player].pos = mv.to;
      if (mv.from !== mv.to) s.players[mv.player].stats.warps++;
    }
    emit(s, { type: 'shuffle', moves });
  } else if (key === 'tips') {
    emit(s, ev);
    for (const o of s.players) addCookies(s, o, 3, 'paper');
    if (home) addCookies(s, p, 6, 'venue');
  } else if (key === 'encore') {
    emit(s, ev);
    s.prompt = { kind: 'goal', player: p.id, home };
  }
}

function drawGlobe(s) {
  if (!s.deck.length) s.deck = shuffle(s, GLOBE_IDS);
  return s.deck.pop();
}

function globe(s, p) {
  const card = drawGlobe(s);
  const others = s.players.filter((o) => o !== p);
  emit(s, { type: 'globe', player: p.id, card });
  if (card === 'snowday') for (const o of s.players) addCookies(s, o, 3, 'globe');
  else if (card === 'sledrace') flyAhead(s, p, 3, 'sled', 'end');
  else if (card === 'ambush') slideBack(s, p, 2, 'heckle');
  else if (card === 'mitten') addCookies(s, p, -4, 'globe');
  else if (card === 'cocoa') addCookies(s, p, 5, 'globe');
  else if (card === 'roofsnow') {
    const pl = standings(s);
    const best = Math.min(...others.map((o) => pl[o.id]));
    if (pl[p.id] < best) {

      const worst = Math.max(...others.map((o) => pl[o.id]));
      const to = others.find((o) => pl[o.id] === worst);
      transfer(s, p, to, 4, 'globe');
    } else {
      const from = others.filter((o) => pl[o.id] === best);
      transfer(s, from[ri(s, from.length)], p, 4, 'globe');
    }
  } else if (card === 'carolers') for (const o of others) transfer(s, o, p, 2, 'globe');
  else if (card === 'sweater') {
    const low = Math.min(...s.players.map((o) => o.cookies));
    for (const o of s.players) if (o.cookies === low) addCookies(s, o, 6, 'globe');
  } else if (card === 'gift') giveItem(s, p, randomItem(s), 'globe');
  else if (card === 'wind') moveStar(s, 'wind');
  else if (card === 'snowman') {
    const pl = standings(s);
    const behind = others.filter((o) => pl[o.id] > pl[p.id]).length;
    if (behind) addCookies(s, p, 2 * behind, 'globe');
    else emit(s, { type: 'nothing', player: p.id });
  } else if (card === 'exchange') {
    const withItems = others.filter((o) => o.items.length);
    if (!withItems.length && !p.items.length) addCookies(s, p, 2, 'globe');
    else {
      const pool = withItems.length ? withItems : others;
      const o = pool[ri(s, pool.length)];
      const mine = p.items;
      p.items = o.items;
      o.items = mine;
      emit(s, { type: 'itemSwap', a: p.id, b: o.id, aItems: [...p.items], bItems: [...o.items] });
    }
  }
}

function useItem(s, p, slot, target) {
  const id = p.items[slot];
  const t = target != null ? s.players[target] : null;
  p.items.splice(slot, 1);
  s.tf.itemUsed = true;
  p.stats.itemsUsed++;
  emit(s, { type: 'itemUse', player: p.id, item: id, target });
  if (id === 'dice') s.tf.dice = 2;
  else if (id === 'sled') s.tf.bonus += 4;
  else if (id === 'hook') transfer(s, t, p, 5, 'steal');
  else if (id === 'swap') swapWith(s, p, t, 'swap');
  else if (id === 'heckle') t.smallDie = true;
  else if (id === 'limo') {
    const to = SPACES[s.star.space].prev;
    p.stats.warps++;
    setPos(s, p, to, 'limo');
  }
}

function turnEnd(s) {
  emit(s, { type: 'turnEnd', player: current(s).id });
  s.tf = null;
  s.turn++;
  s.stage = s.turn >= s.players.length ? 'minigame' : 'turnStart';
}

function roundEnd(s) {
  emit(s, { type: 'roundEnd', round: s.round, standings: standings(s) });
  s.round++;
  s.stage = s.round > s.rounds ? 'ceremony' : 'roundStart';
}

function ceremony(s) {
  emit(s, { type: 'ceremony' });
  for (const id of s.bonus) {
    const stat = BONUS_STARS[id].stat;
    const best = Math.max(...s.players.map((p) => p.stats[stat]));
    const winners = best > 0 ? s.players.filter((p) => p.stats[stat] === best) : [];
    for (const p of winners) p.stars++;
    emit(s, { type: 'bonusStar', id, players: winners.map((p) => p.id), value: best });
  }
  const places = standings(s);
  const winners = s.players.filter((p, i) => places[i] === 1).map((p) => p.id);
  s.result = { winners, places };
  s.over = true;
  s.stage = 'over';
  s.prompt = null;
  emit(s, { type: 'gameOver', winners, places });
}

const isOther = (s, p, t) => Number.isInteger(t) && t >= 0 && t < s.players.length && t !== p.id;

export function act(s, a) {
  const pr = s.prompt;
  if (!pr || !a || s.over) return false;
  const p = pr.player != null ? s.players[pr.player] : null;
  let ok = false;
  if (pr.kind === 'menu') {
    if (a.type === 'roll') {
      s.prompt = null;
      doRoll(s, p);
      ok = true;
    } else if (a.type === 'item' && pr.items.includes(a.slot)) {
      const id = p.items[a.slot];
      s.prompt = null;
      if (ITEMS[id].target === 'player') s.prompt = { kind: 'target', player: p.id, purpose: 'item', item: id, slot: a.slot, options: s.players.filter((o) => o !== p).map((o) => o.id), cancel: true };
      else useItem(s, p, a.slot, null);
      ok = true;
    }
  } else if (pr.kind === 'target') {
    if (a.type === 'cancel' && pr.cancel) {
      s.prompt = null;
      s.stage = 'menu';
      ok = true;
    } else if (a.type === 'target' && pr.options.includes(a.target) && isOther(s, p, a.target)) {
      s.prompt = null;
      if (pr.purpose === 'item') useItem(s, p, pr.slot, a.target);
      else if (pr.purpose === 'switch') {
        swapWith(s, p, s.players[a.target], 'teleporter');
        if (pr.home) addCookies(s, p, 5, 'venue');
      }
      ok = true;
    }
  } else if (pr.kind === 'fork') {
    if (a.type === 'fork' && pr.options.some((o) => o.to === a.to)) {
      s.prompt = null;
      s.move.choice = a.to;
      emit(s, { type: 'forkChoice', player: p.id, at: pr.at, to: a.to, name: routeName(a.to) });
      ok = true;
    }
  } else if (pr.kind === 'buyStar') {
    if (a.type === 'buy') {
      s.prompt = null;
      if (a.yes && p.cookies >= pr.price) {
        p.cookies -= pr.price;
        p.stars++;
        p.stats.starsBought++;
        emit(s, { type: 'starBuy', player: p.id, price: pr.price, space: s.star.space, stars: p.stars, total: p.cookies });
        moveStar(s, 'bought', p);
      } else emit(s, { type: 'starSkip', player: p.id });
      ok = true;
    }
  } else if (pr.kind === 'shop') {
    if (a.type === 'shop') {
      s.prompt = null;
      if (a.yes && p.cookies >= pr.price && p.items.length < RULES.maxItems) {
        p.cookies -= pr.price;
        emit(s, { type: 'shopBuy', player: p.id, item: pr.item, price: pr.price, total: p.cookies });
        giveItem(s, p, pr.item, 'shop');
      } else emit(s, { type: 'shopSkip', player: p.id });
      ok = true;
    }
  } else if (pr.kind === 'itemFull') {
    if (a.type === 'discard' && Number.isInteger(a.index) && a.index >= 0 && a.index < pr.items.length) {
      s.prompt = null;
      const keep = pr.items.filter((_, i) => i !== a.index);
      const got = pr.items[2];
      p.items = keep;
      emit(s, { type: 'itemGet', player: p.id, item: got, why: 'space', dropped: pr.items[a.index] });
      ok = true;
    }
  } else if (pr.kind === 'goal') {
    if (a.type === 'goal') {
      s.prompt = null;
      emit(s, { type: 'goalShot', player: p.id, scored: !!a.scored, home: pr.home });
      if (a.scored) {
        p.stats.goals++;
        addCookies(s, p, pr.home ? 12 : 8, 'goal');
      } else addCookies(s, p, 1, 'goal');
      ok = true;
    }
  } else if (pr.kind === 'minigame') {
    if (a.type === 'minigame' && validResult(a.result, s.players.length)) {
      s.prompt = null;
      const res = a.result.results.map((r) => ({
        place: r.place,
        cookies: Number.isInteger(r.cookies) && r.cookies >= 0 ? Math.min(r.cookies, 99) : RULES.defaultPayout[r.place - 1],
        ...(typeof r.stat === 'string' && r.stat ? { stat: r.stat.replace(/\s+/g, ' ').slice(0, 40) } : {}),
      }));
      const name = String(a.result.name || 'Mini game').slice(0, 40);
      const note = typeof a.result.note === 'string' ? a.result.note.slice(0, 80) : '';
      s.minigames.push(name);
      emit(s, { type: 'minigameResult', name, results: res, ...(note ? { note } : {}) });
      res.forEach((r, i) => {
        s.players[i].stats.minigameCookies += r.cookies;
        if (r.cookies) addCookies(s, s.players[i], r.cookies, 'minigame');
      });
      s.stage = 'roundEnd';
      ok = true;
    }
  }
  if (!ok) return false;
  s.step++;
  advance(s);
  return true;
}

function validResult(r, n) {
  return !!r && Array.isArray(r.results) && r.results.length === n &&
    r.results.every((x) => x && Number.isInteger(x.place) && x.place >= 1 && x.place <= n);
}

export function placesFromScores(scores) {
  return scores.map((v) => 1 + scores.filter((o) => o > v).length);
}
