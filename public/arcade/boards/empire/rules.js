// Adapted from the original party-mode town rules.js (4a0cb7b).
import {
  RULES, DEFAULT_END, CLOCK_WARNINGS, DEEDS, STREETS, STOP_DEEDS, SPACE_LIST, N, PORCH, TIMEOUT,
  STOP_SPACES, DECKS, cardOf, placeFee, buildCost, housesOf, hotelsOf, HOTEL, isPlace,
  WORKS_DEEDS, isWorks, worksRate,
} from './content.js';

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
export const active = (s) => s.players.filter((p) => !p.out);

const newStats = () => ({
  biggestPay: 0, timeouts: 0, built: 0, feesIn: 0, feesOut: 0, jarWins: 0, jarCookies: 0, trades: 0,
  rides: 0, cards: 0, snowed: 0, doubles: 0, passed: 0, bought: 0, travelled: 0,
});

export function createTown(participants, opts = {}) {
  const end = ['rounds', 'time', 'last'].includes(opts.end) ? opts.end : DEFAULT_END.end;
  const rounds = end === 'rounds' ? Math.max(1, Math.round(Number(opts.rounds) || DEFAULT_END.rounds)) : 0;
  const minutes = end === 'time' ? Math.max(1, Number(opts.minutes) || DEFAULT_END.minutes) : 0;
  const seed = (Number(opts.seed) || 1) >>> 0;
  const s = {
    v: SAVE_VERSION, seed, rng: (seed ^ 0x51ed270b) | 0,
    end, rounds, minutes, cap: end === 'rounds' ? rounds : end === 'last' ? RULES.lastStandingCap : 999,
    fresh: end !== 'last' && opts.fresh !== false, jarOn: opts.jar !== false,
    clock: 0, timeUp: false, warned: [], outCount: 0,
    round: 1, turn: 0, order: [], ti: 0, stage: 'start', prompt: null, events: [], step: 0,
    players: participants.slice(0, 4).map((pp, i) => {
      return {
        id: i, char: pp.id, name: pp.name, isBot: !!pp.isBot,
        skill: Math.max(0, Math.min(1, pp.skill ?? 0.5)),
        pos: PORCH, cookies: RULES.startCookies, out: false, outRound: 0, outOrder: 0, inTimeout: false, tries: 0,
        cards: [], stats: newStats(),
      };
    }),
    owner: DEEDS.map(() => -1),
    built: DEEDS.map(() => 0),
    tucked: DEEDS.map(() => false),
    jar: 0,
    decks: {
      mail: { draw: [], discard: [] },
      stocking: { draw: [], discard: [] },
    },
    tf: null, debts: [], history: [],
    over: false, result: null,
  };
  for (const k of Object.keys(DECKS)) s.decks[k].draw = shuffle(s, DECKS[k].cards.map((c) => c.id));

  s.order = shuffle(s, s.players.map((p) => p.id));
  s.turn = s.order[0];
  emit(s, { type: 'gameStart', end: s.end, rounds: s.rounds, minutes: s.minutes, fresh: s.fresh, jar: s.jarOn, order: [...s.order] });
  s.stage = 'roundStart';
  advance(s);
  return s;
}

export function worth(s, i) {
  const p = s.players[i];
  if (p.out) return 0;
  let w = p.cookies;
  DEEDS.forEach((d, k) => {
    if (s.owner[k] !== i) return;
    w += s.tucked[k] ? d.price / 2 : d.price;
    if (isPlace(k)) w += buildCost(k, s.built[k]);
  });
  return w;
}
export const ownedBy = (s, i) => DEEDS.map((_, k) => k).filter((k) => s.owner[k] === i);
export const placesOf = (s, i) => ownedBy(s, i).filter(isPlace);

export function standings(s) {
  const score = (i) => (s.players[i].out ? -1e6 + s.players[i].outOrder : worth(s, i));
  return s.players.map((_, i) => 1 + s.players.filter((_, j) => score(j) > score(i)).length);
}

export function streetCount(s, d) {
  const o = s.owner[d];
  if (o < 0 || !isPlace(d)) return 0;
  return STREETS[DEEDS[d].street].deeds.filter((k) => s.owner[k] === o).length;
}
export const ownsStreet = (s, i, st) => STREETS[st].deeds.every((k) => s.owner[k] === i);
export const streetBuilt = (s, st) => STREETS[st].deeds.some((k) => s.built[k] > 0);

export const fullGroups = (s, i) => STREETS.map((_, k) => k).filter((k) => ownsStreet(s, i, k));

export const stopsOwned = (s, i) => STOP_DEEDS.filter((k) => s.owner[k] === i).length;

export const worksOwned = (s, i) => WORKS_DEEDS.filter((k) => s.owner[k] === i).length;

export const kindCount = (s, d) => (isPlace(d) ? streetCount(s, d) : isWorks(d) ? worksOwned(s, s.owner[d]) : stopsOwned(s, s.owner[d]));

export function feeOf(s, d) {
  const o = s.owner[d];
  if (o < 0 || s.tucked[d]) return 0;

  if (isWorks(d)) return 7 * worksRate(worksOwned(s, o));
  if (!isPlace(d)) {
    const n = stopsOwned(s, o);
    return n ? RULES.fares[n - 1] : 0;
  }
  return placeFee(d, { owned: streetCount(s, d), built: s.built[d] });
}

export function priceFor(s, i, d, extra = 0) {
  const p = s.players[i], deed = DEEDS[d];
  let price = deed.price;

  if (isPlace(d) && p.cards.some((c) => c.id === 'coupon')) price = Math.ceil(price * RULES.couponShare);
  price -= extra;
  return Math.max(0, price);
}

const streetDeeds = (d) => STREETS[DEEDS[d].street].deeds;

export function canBuild(s, i, d, free = false) {
  if (!isPlace(d) || s.owner[d] !== i || s.built[d] >= RULES.maxBuild) return false;
  const st = streetDeeds(d);
  if (!st.every((k) => s.owner[k] === i && !s.tucked[k])) return false;
  if (s.built[d] > Math.min(...st.map((k) => s.built[k]))) return false;
  return free || s.players[i].cookies >= DEEDS[d].house;
}

export function canSell(s, i, d) {
  if (!isPlace(d) || s.owner[d] !== i || s.built[d] <= 0) return false;
  return s.built[d] >= Math.max(...streetDeeds(d).map((k) => s.built[k]));
}
export function canTuck(s, i, d) {
  if (s.owner[d] !== i || s.tucked[d]) return false;
  return !isPlace(d) || !streetBuilt(s, DEEDS[d].street);
}
export const digCost = (d) => Math.ceil(DEEDS[d].price * RULES.tuckBack * (1 + RULES.digInterest));
export const canDig = (s, i, d) => s.owner[d] === i && s.tucked[d] && s.players[i].cookies >= digCost(d);
export const buildSale = (d) => DEEDS[d].house * RULES.buildBack;
export const tuckValue = (d) => DEEDS[d].price * RULES.tuckBack;

export function raiseValue(s, i) {
  let v = 0;
  for (const d of ownedBy(s, i)) {
    if (isPlace(d)) v += s.built[d] * buildSale(d);
    if (!s.tucked[d]) v += tuckValue(d);
  }
  return v;
}

function build(s, p, d, free = false) {
  if (!free) p.cookies -= DEEDS[d].house;
  s.built[d]++;
  p.stats.built++;
  emit(s, { type: 'house', player: p.id, deed: d, level: s.built[d], hotel: s.built[d] === HOTEL, cost: free ? 0 : DEEDS[d].house, free, total: p.cookies });
}
function sellBuilding(s, p, d) {
  const hotel = s.built[d] === HOTEL;
  s.built[d]--;
  p.cookies += buildSale(d);
  emit(s, { type: 'sold', player: p.id, deed: d, level: s.built[d], hotel, gain: buildSale(d), total: p.cookies });
}
function tuck(s, p, d) {
  s.tucked[d] = true;
  p.cookies += tuckValue(d);
  emit(s, { type: 'tuck', player: p.id, deed: d, gain: tuckValue(d), total: p.cookies });
}
function dig(s, p, d) {
  s.tucked[d] = false;
  p.cookies -= digCost(d);
  emit(s, { type: 'dig', player: p.id, deed: d, cost: digCost(d), total: p.cookies });
}

function gain(s, p, n, reason, extra = {}) {
  if (n <= 0) return;
  p.cookies += n;
  emit(s, { type: 'cookies', player: p.id, delta: n, total: p.cookies, reason, ...extra });
}

function owe(s, from, payees, reason, extra = {}) {
  const list = payees.filter((x) => x.n > 0 && (x.to < 0 || !s.players[x.to].out));
  if (list.length) s.debts.push({ from: from.id, payees: list, reason, ...extra });
}
const debtTotal = (d) => d.payees.reduce((t, x) => t + x.n, 0);

function payOut(s, d) {
  const p = s.players[d.from];
  const total = debtTotal(d);
  p.stats.biggestPay = Math.max(p.stats.biggestPay, total);
  for (const x of d.payees) {
    p.cookies -= x.n;
    if (x.to >= 0) {
      const o = s.players[x.to];
      o.cookies += x.n;
      if (d.reason === 'fee') {
        o.stats.feesIn += x.n;
        p.stats.feesOut += x.n;
      }
      emit(s, { type: 'transfer', from: p.id, to: o.id, amount: x.n, reason: d.reason, deed: d.deed ?? -1, totals: [p.cookies, o.cookies] });
    } else toTown(s, p, x.n, d.reason);
  }
}

function toTown(s, p, n, reason) {
  if (s.jarOn) s.jar += n;
  emit(s, { type: 'cookies', player: p.id, delta: -n, total: p.cookies, reason, jar: s.jarOn ? s.jar : -1 });
}

function settleDebt(s) {
  const d = s.debts[0];
  const p = s.players[d.from];
  if (p.out) {
    s.debts.shift();
    return;
  }
  const total = debtTotal(d);
  if (p.cookies >= total) {
    s.debts.shift();
    payOut(s, d);
    return;
  }
  if (p.cookies + raiseValue(s, p.id) >= total) {
    if (!d.asked) {
      d.asked = true;
      emit(s, { type: 'short', player: p.id, owed: total, have: p.cookies, reason: d.reason });
    }
    s.prompt = { kind: 'raise', player: p.id, owed: total, reason: d.reason };
    return;
  }
  s.debts.shift();
  snowUnder(s, p, d);
}

function snowUnder(s, p, d) {
  const deeds = ownedBy(s, p.id);
  for (const k of deeds) {
    p.cookies += s.built[k] * buildSale(k);
    s.built[k] = 0;
  }
  const heir = d.payees.length === 1 && d.payees[0].to >= 0 ? s.players[d.payees[0].to] : null;
  const groupsBefore = heir ? fullGroups(s, heir.id) : [];
  let left = p.cookies;
  const paid = [];
  for (const x of d.payees) {
    const k = Math.min(left, x.n);
    left -= k;
    if (k <= 0) continue;
    if (x.to >= 0) {
      s.players[x.to].cookies += k;
      paid.push({ to: x.to, n: k });
    } else if (s.jarOn) s.jar += k;
  }
  if (heir && left > 0) {
    heir.cookies += left;
    if (paid.length) paid[0].n += left;
    else paid.push({ to: heir.id, n: left });
  }
  for (const k of deeds) {
    if (heir) s.owner[k] = heir.id;
    else {
      s.owner[k] = -1;
      s.tucked[k] = false;
    }
  }
  for (const c of p.cards) {
    if (heir) heir.cards.push(c);
    else s.decks[c.deck].discard.push(c.id);
  }
  p.cards = [];
  p.stats.snowed++;
  p.inTimeout = false;
  p.tries = 0;

  const last = !s.fresh;
  if (last) {
    p.out = true;
    p.outRound = s.round;
    p.outOrder = ++s.outCount;
    p.cookies = 0;
    p.pos = PORCH;
  } else {
    p.cookies = RULES.restartCookies;
    p.pos = PORCH;
  }
  emit(s, { type: 'snowed', player: p.id, owed: debtTotal(d), reason: d.reason, deeds, heir: heir ? heir.id : -1, paid, out: last, restart: last ? 0 : RULES.restartCookies, jar: s.jarOn ? s.jar : -1 });
  s.history.push({ round: s.round, snowed: p.id });
  if (s.tf && s.turn === p.id) s.tf.cancel = true;
  s.debts = s.debts.filter((x) => x.from !== p.id);
  if (heir) newGroups(s, heir, groupsBefore);
  if (last && active(s).length <= 1) s.stage = 'end';
}

function walk(s, p, n, how = 'walk') {
  const dir = n < 0 ? -1 : 1;
  for (let k = 0; k < Math.abs(n); k++) {
    const from = p.pos;
    p.pos = (p.pos + dir + N) % N;
    p.stats.travelled++;
    emit(s, { type: 'step', player: p.id, from, to: p.pos, how, left: Math.abs(n) - k - 1 });
    if (dir > 0 && p.pos === PORCH) gain(s, p, RULES.allowance, 'allowance');
  }
}
const ahead = (from, to) => (to - from + N) % N;

function flyTo(s, p, to, how, allowance = true) {
  const from = p.pos;
  const passes = allowance && ahead(from, to) > 0 && (to === PORCH || to < from);
  p.pos = to;
  emit(s, { type: 'warp', player: p.id, from, to, how });
  if (passes) gain(s, p, RULES.allowance, 'allowance');
}

function goToTimeout(s, p, why) {
  const from = p.pos;
  p.pos = TIMEOUT;
  p.inTimeout = true;
  p.tries = 0;
  p.stats.timeouts++;
  emit(s, { type: 'timeout', player: p.id, from, why });
  if (s.tf && s.turn === p.id) {
    s.tf.extra = 0;
    s.tf.move = 0;
  }
}

function rollDice(s) {
  return [1 + ri(s, 6), 1 + ri(s, 6)];
}

function land(s, p) {
  const sp = SPACE_LIST[p.pos];
  emit(s, { type: 'land', player: p.id, space: p.pos });
  const discount = s.tf.discount || 0;
  s.tf.discount = 0;
  switch (sp.type) {
    case 'place': case 'stop': case 'works': {
      const d = sp.deed, o = s.owner[d];
      if (o < 0) {
        const price = priceFor(s, p.id, d, discount);
        s.prompt = { kind: 'buy', player: p.id, deed: d, price, base: DEEDS[d].price, why: discount ? 'window' : '' };
        return;
      }
      if (o === p.id) {
        emit(s, { type: 'home', player: p.id, deed: d });
        return;
      }
      if (s.tucked[d]) {
        emit(s, { type: 'asleep', player: p.id, deed: d, owner: o });
        return;
      }
      let fee = feeOf(s, d), works = null;
      if (isWorks(d)) {

        const dice = rollDice(s), sum = dice[0] + dice[1], rate = worksRate(worksOwned(s, o));
        fee = sum * rate;
        works = { dice, sum, rate };
        emit(s, { type: 'worksRoll', player: p.id, deed: d, owner: o, dice, sum, rate, count: worksOwned(s, o), fee });
      }
      emit(s, { type: 'visit', player: p.id, deed: d, owner: o, fee, built: s.built[d], count: kindCount(s, d), works });
      owe(s, p, [{ to: o, n: fee }], 'fee', { deed: d });
      return;
    }
    case 'mail': case 'stocking':
      drawCard(s, p, sp.type);
      return;
    case 'timeout':
      emit(s, { type: 'visiting', player: p.id });
      return;
    case 'caught':
      goToTimeout(s, p, 'caught');
      return;
    case 'cocoa':
      if (s.jarOn && s.jar > 0) {
        const n = s.jar;
        s.jar = 0;
        p.cookies += n;
        p.stats.jarWins++;
        p.stats.jarCookies += n;
        emit(s, { type: 'jarWin', player: p.id, amount: n, total: p.cookies });
        s.history.push({ round: s.round, jar: n });
      } else emit(s, { type: 'rest', player: p.id, jar: s.jarOn });
      return;
    case 'coal':
      emit(s, { type: 'fine', player: p.id, kind: 'coal', amount: RULES.coal });
      owe(s, p, [{ to: -1, n: RULES.coal }], 'coal');
      return;
    case 'shopping':
      emit(s, { type: 'fine', player: p.id, kind: 'shopping', amount: RULES.shopping });
      owe(s, p, [{ to: -1, n: RULES.shopping }], 'shopping');
      return;
    case 'porch':
      return;
  }
}

function drawCard(s, p, deck) {
  const pile = s.decks[deck];
  if (!pile.draw.length) {
    pile.draw = shuffle(s, pile.discard);
    pile.discard = [];
    emit(s, { type: 'reshuffle', deck });
  }
  const id = pile.draw.shift();
  const card = cardOf(deck, id);
  p.stats.cards++;
  emit(s, { type: 'card', player: p.id, deck, id });
  if (card.keep) {
    p.cards.push({ deck, id });
    emit(s, { type: 'keep', player: p.id, deck, id });
    return;
  }
  pile.discard.push(id);
  cardEffect(s, p, deck, id);
}

const others = (s, p) => s.players.filter((o) => o !== p && !o.out);

const leftOf = (s, p) => {
  const at = s.order.indexOf(p.id);
  for (let k = 1; k < s.order.length; k++) {
    const o = s.players[s.order[(at + k) % s.order.length]];
    if (!o.out) return o;
  }
  return null;
};

function cardEffect(s, p, deck, id) {
  const town = (n, why) => owe(s, p, [{ to: -1, n }], why);
  const key = deck + ':' + id;
  switch (key) {
    case 'mail:holeinone': return gain(s, p, 25, 'card');
    case 'mail:bakesale': return gain(s, p, 20, 'card');
    case 'mail:shovel': return gain(s, p, 15, 'card');
    case 'mail:goal': case 'stocking:spoiled':
      for (const o of others(s, p)) owe(s, o, [{ to: p.id, n: 5 }], 'card');
      return;
    case 'mail:carol': return gain(s, p, 10, 'card');
    case 'mail:snowday':
      flyTo(s, p, PORCH, 'card', false);
      gain(s, p, RULES.allowance, 'allowance');
      return;
    case 'mail:sled':
      walk(s, p, 5, 'card');
      s.tf.land = true;
      return;
    case 'mail:paper':
      s.prompt = { kind: 'pickStop', player: p.id, options: [...STOP_SPACES] };
      return;
    case 'mail:teleport': {
      const opts = others(s, p).filter((o) => !o.inTimeout).map((o) => o.id);
      if (!opts.length) return emit(s, { type: 'nothing', player: p.id, why: 'everyone is in time-out' });
      s.prompt = { kind: 'target', player: p.id, purpose: 'teleport', options: opts };
      return;
    }
    case 'mail:stink': {
      const moves = [];
      for (const o of others(s, p)) {
        if (o.inTimeout) continue;
        const from = o.pos;
        o.pos = (o.pos - 3 + N) % N;
        moves.push({ player: o.id, from, to: o.pos });
      }
      emit(s, { type: 'slide', moves, why: 'stink' });
      return;
    }
    case 'mail:timeout': return goToTimeout(s, p, 'card');
    case 'mail:mustard': return town(15, 'card');
    case 'mail:guitar':
      owe(s, p, others(s, p).map((o) => ({ to: o.id, n: 5 })), 'card');
      return;
    case 'mail:roofs': {
      const mine = placesOf(s, p.id);
      const n = mine.reduce((t, d) => t + RULES.roofHouse * housesOf(s.built[d]) + RULES.roofHotel * hotelsOf(s.built[d]), 0);
      if (!n) return emit(s, { type: 'nothing', player: p.id, why: 'no houses' });
      return town(n, 'card');
    }
    case 'mail:mitten': return town(10, 'card');
    case 'mail:plough': case 'stocking:lightshow': {

      let k = 1;
      while (k < N && SPACE_LIST[(p.pos + k) % N].type !== 'works') k++;
      walk(s, p, k, 'card');
      s.tf.land = true;
      return;
    }
    case 'stocking:topper': return gain(s, p, 30, 'card');
    case 'stocking:bonus': return gain(s, p, 20, 'card');
    case 'stocking:express': return gain(s, p, 15, 'card');
    case 'stocking:angel': return gain(s, p, 10, 'card');
    case 'stocking:tips':
      gain(s, p, 10, 'card');
      for (const o of others(s, p)) owe(s, o, [{ to: p.id, n: 2 }], 'card');
      return;
    case 'stocking:wrapping': {
      const n = placesOf(s, p.id).length;
      if (!n) return emit(s, { type: 'nothing', player: p.id, why: 'no places' });
      return gain(s, p, 3 * n, 'card');
    }
    case 'stocking:freehouse': {
      const opts = placesOf(s, p.id).filter((d) => canBuild(s, p.id, d, true));
      if (!opts.length) return gain(s, p, 10, 'card');
      s.prompt = { kind: 'freeHouse', player: p.id, options: opts };
      return;
    }
    case 'stocking:limo':
      s.tf.extra++;
      emit(s, { type: 'extraRoll', player: p.id, why: 'limo' });
      return;
    case 'stocking:window': {
      let to = -1;
      for (let k = 1; k <= N; k++) {
        const i = (p.pos + k) % N, sp = SPACE_LIST[i];
        if (sp.type === 'place' && s.owner[sp.deed] < 0) {
          to = i;
          break;
        }
      }
      if (to < 0) return gain(s, p, 10, 'card', { why: 'all owned' });
      walk(s, p, ahead(p.pos, to), 'card');
      s.tf.discount = RULES.windowDiscount;
      s.tf.land = true;
      return;
    }
    case 'stocking:santa': {
      const live = active(s);
      const least = Math.min(...live.map((o) => o.cookies));
      for (const o of live.filter((o) => o.cookies === least)) gain(s, o, 20, 'santa');
      return;
    }
    case 'stocking:gadget': {
      const opts = others(s, p).filter((o) => !o.inTimeout).map((o) => o.id);
      if (!opts.length) return emit(s, { type: 'nothing', player: p.id, why: 'everyone is in time-out' });
      s.prompt = { kind: 'target', player: p.id, purpose: 'gadget', options: opts };
      return;
    }
    case 'stocking:regift': {
      const o = leftOf(s, p);
      if (o) owe(s, p, [{ to: o.id, n: 10 }], 'card');
      return;
    }
    case 'stocking:coal': return town(10, 'card');
  }
}

function useCard(s, p, id) {
  const k = p.cards.findIndex((c) => c.id === id);
  if (k < 0) return false;
  const [c] = p.cards.splice(k, 1);
  s.decks[c.deck].discard.push(c.id);
  return true;
}

export function tradeOk(s, from, o) {
  if (!o || !Number.isInteger(o.to) || o.to === from || o.to < 0 || o.to >= s.players.length || s.players[o.to].out) return false;
  const give = o.give ?? -1, get = o.get ?? -1;
  const gc = o.giveCookies | 0, gk = o.getCookies | 0;
  if (gc < 0 || gk < 0 || gc > s.players[from].cookies || gk > s.players[o.to].cookies) return false;
  if (give < 0 && get < 0) return false;
  if (give < 0 && gc <= 0) return false;
  if (get < 0 && gk <= 0) return false;
  const movable = (d, who) => d >= 0 && d < DEEDS.length && s.owner[d] === who && (!isPlace(d) || !streetBuilt(s, DEEDS[d].street));
  if (give >= 0 && !movable(give, from)) return false;
  if (get >= 0 && !movable(get, o.to)) return false;
  return true;
}
export const tradeable = (s, i) => ownedBy(s, i).filter((d) => !isPlace(d) || !streetBuilt(s, DEEDS[d].street));
export const MAX_OFFERS = 3;

function doTrade(s, from, o) {
  const a = s.players[from], b = s.players[o.to];
  const before = [fullGroups(s, a.id), fullGroups(s, b.id)];
  const gc = o.giveCookies | 0, gk = o.getCookies | 0;
  a.cookies += gk - gc;
  b.cookies += gc - gk;
  if (o.give >= 0) s.owner[o.give] = b.id;
  if (o.get >= 0) s.owner[o.get] = a.id;
  a.stats.trades++;
  b.stats.trades++;
  s.history.push({ round: s.round, trade: [a.id, b.id] });
  return () => {
    newGroups(s, a, before[0]);
    newGroups(s, b, before[1]);
  };
}

function newGroups(s, p, before) {
  for (const k of fullGroups(s, p.id)) if (!before.includes(k)) emit(s, { type: 'fullGroup', player: p.id, street: k });
}

function startTurn(s) {
  const p = current(s);
  s.tf = { extra: 0, rolled: 0, run: 0, offers: 0, discount: 0, land: false, cancel: false };
  emit(s, { type: 'turnStart', player: p.id, round: s.round, timeout: p.inTimeout });
  s.stage = 'menu';
}

function menuPrompt(s) {
  const p = current(s);
  s.prompt = { kind: 'menu', player: p.id, again: s.tf.rolled > 0, timeout: p.inTimeout };
}

function doRoll(s, p, how) {
  const dice = rollDice(s);
  const doubles = dice[0] === dice[1];
  s.tf.rolled++;
  if (doubles) p.stats.doubles++;
  s.tf.run = doubles && how !== 'try' ? s.tf.run + 1 : 0;
  emit(s, { type: 'roll', player: p.id, dice, doubles, how, run: s.tf.run });
  if (how === 'try') {
    if (doubles) {

      p.inTimeout = false;
      p.tries = 0;
      emit(s, { type: 'leave', player: p.id, how: 'doubles' });
    } else {
      p.tries++;
      if (p.tries < RULES.timeoutTries) {
        emit(s, { type: 'stay', player: p.id, tries: p.tries, left: RULES.timeoutTries - p.tries });
        s.stage = 'turnEnd';
        return;
      }

      p.inTimeout = false;
      p.tries = 0;
      emit(s, { type: 'leave', player: p.id, how: 'forced', fine: RULES.timeoutFine });
      owe(s, p, [{ to: -1, n: RULES.timeoutFine }], 'timeout');
    }
  } else if (doubles) {
    if (s.tf.run >= RULES.doublesLimit) {

      goToTimeout(s, p, 'doubles');
      s.stage = 'turnEnd';
      return;
    }
    s.tf.extra++;
  }
  s.tf.move = dice[0] + dice[1];
  s.stage = 'move';
}

function endTurn(s) {
  const p = current(s);
  emit(s, { type: 'turnEnd', player: p.id });
  s.tf = null;
  for (let k = s.ti + 1; k <= s.order.length; k++) {
    if (k === s.order.length) {
      s.stage = 'roundEnd';
      return;
    }
    if (!s.players[s.order[k]].out) {
      s.ti = k;
      s.turn = s.order[k];
      s.stage = 'turnStart';
      return;
    }
  }
}

function roundEnd(s) {
  const w = s.players.map((_, i) => worth(s, i));
  s.history.push({ round: s.round, worth: w, owner: [...s.owner], built: s.built.reduce((a, b) => a + b, 0) });
  emit(s, { type: 'roundEnd', round: s.round, worth: w });
  s.round++;

  if (s.round > s.cap || s.timeUp) {
    s.stage = 'end';
    return;
  }
  s.ti = s.order.findIndex((id) => !s.players[id].out);
  s.turn = s.order[s.ti];
  s.stage = 'roundStart';
}

function finish(s) {
  const worths = s.players.map((_, i) => worth(s, i));
  for (const p of s.players) {
    p.endPlaces = placesOf(s, p.id).length;
    p.endStops = stopsOwned(s, p.id);
  }
  const places = standings(s);
  const winners = s.players.filter((_, i) => places[i] === 1).map((p) => p.id);
  const breakdown = s.players.map((p, i) => {
    const deeds = ownedBy(s, i);
    const placeWorth = deeds.reduce((t, d) => t + (s.tucked[d] ? DEEDS[d].price / 2 : DEEDS[d].price), 0);
    const buildWorth = deeds.filter(isPlace).reduce((t, d) => t + buildCost(d, s.built[d]), 0);
    return { cookies: p.out ? 0 : p.cookies, places: p.out ? 0 : placeWorth, houses: p.out ? 0 : buildWorth, total: worths[i], count: deeds.length, out: p.out };
  });
  const why = active(s).length <= 1 ? 'standing' : s.timeUp ? 'time' : s.end === 'last' ? 'cap' : 'rounds';
  s.result = { winners, places, worths, breakdown, why };
  s.over = true;
  s.stage = 'over';
  s.prompt = null;
  emit(s, { type: 'gameOver', winners, places, worths, breakdown, why: s.result.why });
}

function advance(s) {
  for (let guard = 0; guard < 1000 && !s.prompt && !s.over; guard++) {
    if (s.stage === 'end') {
      finish(s);
      return;
    }
    if (s.debts.length) {
      settleDebt(s);
      continue;
    }
    const p = s.turn < s.players.length ? s.players[s.turn] : null;
    if (s.tf && s.tf.cancel && ['move', 'land', 'afterMove', 'menu'].includes(s.stage)) {
      s.tf.cancel = false;
      s.stage = 'turnEnd';
    }
    switch (s.stage) {
      case 'roundStart':
        emit(s, { type: 'roundStart', round: s.round, rounds: s.rounds, cap: s.cap });
        if (s.players[s.turn].out) {
          s.stage = 'turnEnd';
          continue;
        }
        s.stage = 'turnStart';
        break;
      case 'turnStart':
        startTurn(s);
        break;
      case 'menu':
        menuPrompt(s);
        break;
      case 'move':
        walk(s, p, s.tf.move);
        s.tf.move = 0;
        s.stage = 'land';
        break;
      case 'land':
        s.tf.land = false;
        s.stage = 'afterLand';
        land(s, p);
        break;
      case 'afterLand':

        if (s.tf.land) s.stage = 'land';
        else s.stage = 'afterMove';
        break;
      case 'afterMove':
        if (s.tf.extra > 0 && !p.inTimeout && !p.out) {
          s.tf.extra--;
          emit(s, { type: 'again', player: p.id, run: s.tf.run });
          s.stage = 'menu';
        } else s.stage = 'turnEnd';
        break;
      case 'turnEnd':
        endTurn(s);
        break;
      case 'roundEnd':
        roundEnd(s);
        break;
      default:
        return;
    }
  }
}

export function tickClock(s, seconds) {
  if (s.end !== 'time' || s.over || !(seconds > 0)) return false;
  s.clock += seconds;
  const total = s.minutes * 60, left = total - s.clock;
  let said = false;
  for (const w of CLOCK_WARNINGS) {
    if (left <= w && left > 0 && !s.warned.includes(w)) {
      s.warned.push(w);
      if (left > w - 30) emit(s, { type: 'clock', left: w });
      said = true;
    }
  }
  if (left <= 0 && !s.timeUp) {
    s.timeUp = true;
    emit(s, { type: 'timeUp', round: s.round });
    said = true;
  }
  return said;
}
export const clockLeft = (s) => (s.end === 'time' ? Math.max(0, s.minutes * 60 - s.clock) : 0);

const isDeed = (d) => Number.isInteger(d) && d >= 0 && d < DEEDS.length;

function manage(s, p, a, raising) {
  const d = a.deed;
  if (!isDeed(d)) return false;
  if (a.type === 'build' && !raising && canBuild(s, p.id, d)) return build(s, p, d), true;
  if (a.type === 'sell' && canSell(s, p.id, d)) return sellBuilding(s, p, d), true;
  if (a.type === 'tuck' && canTuck(s, p.id, d)) return tuck(s, p, d), true;
  if (a.type === 'dig' && !raising && canDig(s, p.id, d)) return dig(s, p, d), true;
  return false;
}

export function raisePlan(s, i) {
  const steps = [];
  const sim = { owner: s.owner, built: [...s.built], tucked: [...s.tucked] };
  const placeDeeds = ownedBy(s, i).filter(isPlace);
  for (;;) {
    const lit = placeDeeds.filter((d) => sim.built[d] > 0 && sim.built[d] >= Math.max(...streetDeeds(d).map((k) => sim.built[k])));
    if (!lit.length) break;
    lit.sort((a, b) => DEEDS[a].house - DEEDS[b].house || a - b);
    sim.built[lit[0]]--;
    steps.push({ type: 'sell', deed: lit[0] });
  }
  const full = (d) => isPlace(d) && streetDeeds(d).every((k) => s.owner[k] === i);
  const rest = ownedBy(s, i).filter((d) => !sim.tucked[d]);
  rest.sort((a, b) => full(a) - full(b) || DEEDS[a].price - DEEDS[b].price || a - b);
  for (const d of rest) steps.push({ type: 'tuck', deed: d });
  return steps;
}

export function act(s, a) {
  const pr = s.prompt;
  if (!pr || !a || s.over) return false;
  const p = pr.player != null ? s.players[pr.player] : null;
  let ok = false;
  switch (pr.kind) {
    case 'menu': {
      const fine = RULES.timeoutFine;
      if (a.type === 'roll' && !p.inTimeout) {
        s.prompt = null;
        doRoll(s, p, 'roll');
        ok = true;
      } else if (a.type === 'payOut' && p.inTimeout && p.cookies >= fine) {
        s.prompt = null;
        p.cookies -= fine;
        toTown(s, p, fine, 'timeout');
        p.inTimeout = false;
        p.tries = 0;
        emit(s, { type: 'leave', player: p.id, how: 'paid', fine });
        doRoll(s, p, 'paid');
        ok = true;
      } else if (a.type === 'passOut' && p.inTimeout && useCard(s, p, 'pass')) {
        s.prompt = null;
        p.inTimeout = false;
        p.tries = 0;
        emit(s, { type: 'leave', player: p.id, how: 'pass' });
        doRoll(s, p, 'paid');
        ok = true;
      } else if (a.type === 'tryDoubles' && p.inTimeout) {
        s.prompt = null;
        doRoll(s, p, 'try');
        ok = true;
      } else if (['build', 'sell', 'tuck', 'dig'].includes(a.type)) {
        ok = manage(s, p, a, false);
        if (ok) s.prompt = null;
      } else if (a.type === 'trade' && s.tf.offers < MAX_OFFERS && tradeOk(s, p.id, a.offer)) {
        const o = a.offer;
        const offer = { to: o.to, give: o.give ?? -1, giveCookies: o.giveCookies | 0, get: o.get ?? -1, getCookies: o.getCookies | 0 };
        s.tf.offers++;
        emit(s, { type: 'offer', from: p.id, offer });
        s.prompt = { kind: 'tradeReply', player: o.to, from: p.id, offer };
        s.step++;
        return true;
      }
      break;
    }
    case 'tradeReply': {
      if (a.type !== 'reply') return false;
      const yes = !!a.yes && tradeOk(s, pr.from, pr.offer);
      const after = yes ? doTrade(s, pr.from, pr.offer) : null;
      emit(s, { type: 'trade', from: pr.from, to: pr.player, offer: pr.offer, accepted: yes });
      if (after) after();
      s.prompt = null;
      ok = true;
      break;
    }
    case 'buy': {
      if (a.type !== 'buy') return false;
      s.prompt = null;
      if (a.yes && p.cookies >= pr.price) {
        const before = fullGroups(s, p.id);
        p.cookies -= pr.price;
        s.owner[pr.deed] = p.id;
        p.stats.bought++;
        const coupon = isPlace(pr.deed) && p.cards.some((c) => c.id === 'coupon');
        if (coupon) useCard(s, p, 'coupon');
        emit(s, { type: 'buy', player: p.id, deed: pr.deed, price: pr.price, total: p.cookies, coupon, count: kindCount(s, pr.deed) });
        newGroups(s, p, before);
      } else {
        p.stats.passed++;
        emit(s, { type: 'pass', player: p.id, deed: pr.deed });
      }
      ok = true;
      break;
    }
    case 'pickStop': {
      if (a.type !== 'pick' || !pr.options.includes(a.to)) return false;
      s.prompt = null;
      flyTo(s, p, a.to, 'card');
      s.tf.land = true;
      ok = true;
      break;
    }
    case 'target': {
      if (a.type !== 'target' || !pr.options.includes(a.target)) return false;
      s.prompt = null;
      const o = s.players[a.target];
      if (pr.purpose === 'teleport') {
        const express = p.pos, pb = o.pos;
        p.pos = pb;
        o.pos = express;
        emit(s, { type: 'swap', a: p.id, b: o.id, aTo: pb, bTo: express });
        s.tf.land = true;
      } else goToTimeout(s, o, 'gadget');
      ok = true;
      break;
    }
    case 'freeHouse': {
      if (a.type !== 'pick' || !pr.options.includes(a.deed) || !canBuild(s, p.id, a.deed, true)) return false;
      s.prompt = null;
      build(s, p, a.deed, true);
      ok = true;
      break;
    }
    case 'raise': {
      if (a.type === 'auto') {
        for (const step of raisePlan(s, p.id)) {
          if (p.cookies >= pr.owed) break;
          manage(s, p, step, true);
        }
        ok = true;
      } else ok = manage(s, p, a, true);
      if (ok) s.prompt = null;
      break;
    }
  }
  if (!ok) return false;
  s.step++;
  advance(s);
  return true;
}
