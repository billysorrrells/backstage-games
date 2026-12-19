// Adapted from the original party-mode town bot.js (4a0cb7b).
import {
  RULES, DEEDS, STREETS, SPACE_LIST, N, STOP_DEEDS, WORKS_DEEDS, isPlace, isWorks,
} from './content.js';
import {
  feeOf, worth, ownedBy, canBuild, canDig, digCost, raisePlan, tradeOk, tradeable, MAX_OFFERS, priceFor, active,
} from './rules.js';

function hash(a, b, c) {
  let h = (a ^ 0x9e3779b9) | 0;
  for (const v of [b, c]) {
    h = Math.imul(h ^ (v | 0), 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
  }
  return (h >>> 0) / 4294967296;
}
const coin = (s, salt) => hash(s.seed, s.step, salt);


function danger(s, i) {
  let worst = 0;
  DEEDS.forEach((_, d) => {
    if (s.owner[d] >= 0 && s.owner[d] !== i) worst = Math.max(worst, feeOf(s, d));
  });
  return worst;
}
const unowned = (s) => DEEDS.filter((_, d) => s.owner[d] < 0).length;





function reserve(s, i) {
  const p = s.players[i];
  const k = p.skill;
  const d = danger(s, i);
  const early = unowned(s) >= 12 ? 0.5 : 1;
  const guess = 0.25 + 0.5 * hash(s.seed, i, Math.floor(s.round / 3));
  return Math.round((10 + d * (k >= 0.7 ? 0.5 : k >= 0.4 ? 0.45 : guess)) * early);
}

const wants = (p) => 6 + p.skill * 14;


function heldOn(s, i, st, plus = -1, minus = -1) {
  return STREETS[st].deeds.filter((k) => (k === plus) || (k !== minus && s.owner[k] === i)).length;
}
const groupSize = (st) => STREETS[st].deeds.length;
const streetPrice = (st) => STREETS[st].deeds.reduce((t, k) => t + DEEDS[k].price, 0);



function deedValue(s, i, d, having) {
  const deed = DEEDS[d];
  let v = s.tucked[d] ? deed.price * 0.6 : deed.price;
  if (!isPlace(d)) {
    const n = (isWorks(d) ? WORKS_DEEDS : STOP_DEEDS).filter((k) => s.owner[k] === i && k !== d).length + 1;
    return v + (n - 1) * 25;
  }
  const n = having ? heldOn(s, i, deed.street) : heldOn(s, i, deed.street, d);
  if (n === groupSize(deed.street)) v += streetPrice(deed.street) * 0.9 + 40;
  else if (n === groupSize(deed.street) - 1) v += deed.price * 0.35;
  return v;
}



export function judgeOffer(s, i, o, from) {
  const iGets = o.to === i ? o.give : o.get, iGives = o.to === i ? o.get : o.give;
  const iGetsC = o.to === i ? o.giveCookies : o.getCookies, iGivesC = o.to === i ? o.getCookies : o.giveCookies;
  const other = o.to === i ? from : o.to;
  let net = iGetsC - iGivesC;
  if (iGets >= 0) net += deedValue(s, i, iGets, false);
  if (iGives >= 0) net -= deedValue(s, i, iGives, true);

  if (iGives >= 0 && isPlace(iGives) && heldOn(s, other, DEEDS[iGives].street, iGives) === groupSize(DEEDS[iGives].street)) {
    net -= streetPrice(DEEDS[iGives].street) * 0.5 + 20;
  }
  return net;
}


function findOffer(s, i) {
  const p = s.players[i];
  const spare = p.cookies - reserve(s, i);
  const best = [];
  for (let st = 0; st < STREETS.length; st++) {
    const deeds = STREETS[st].deeds;
    if (heldOn(s, i, st) !== groupSize(st) - 1) continue;
    const missing = deeds.find((k) => s.owner[k] !== i);
    const o = s.owner[missing];
    if (o < 0 || s.players[o].out) continue;
    if (!tradeable(s, o).includes(missing)) continue;

    for (const mine of tradeable(s, i)) {
      if (isPlace(mine) && DEEDS[mine].street === st) continue;
      const offer = { to: o, give: mine, giveCookies: 0, get: missing, getCookies: 0 };
      const diff = judgeOffer(s, o, offer, i) - wants(s.players[o]);
      if (diff < 0) offer.giveCookies = Math.min(Math.max(0, spare), Math.ceil(-diff / 5) * 5 + 5);
      if (tradeOk(s, i, offer)) best.push({ offer, gain: judgeOffer(s, i, offer, o), theirs: judgeOffer(s, o, offer, i) });
    }
    const fair = judgeOffer(s, o, { to: o, give: -1, giveCookies: 0, get: missing, getCookies: 0 }, i);
    const pay = Math.ceil((Math.max(DEEDS[missing].price * 1.5, -fair + wants(s.players[o])) + 5) / 5) * 5;
    if (spare >= pay && pay <= DEEDS[missing].price * (2.2 + p.skill)) {
      const offer = { to: o, give: -1, giveCookies: pay, get: missing, getCookies: 0 };
      if (tradeOk(s, i, offer)) best.push({ offer, gain: judgeOffer(s, i, offer, o), theirs: judgeOffer(s, o, offer, i) });
    }
  }

  const them = (b) => s.players[b.offer.to];
  const good = best.filter((b) => b.gain > 20 && (them(b).isBot ? b.theirs >= wants(them(b)) : b.theirs >= 0));
  good.sort((a, b) => b.gain - a.gain);
  return good[0]?.offer || null;
}


function riskAhead(s, i, from, n = 12) {
  let t = 0;
  for (let k = 1; k <= n; k++) {
    const sp = SPACE_LIST[(from + k) % N];
    if (sp.deed != null && s.owner[sp.deed] >= 0 && s.owner[sp.deed] !== i) t += feeOf(s, sp.deed);
    if (sp.deed != null && s.owner[sp.deed] < 0) t -= 6;
  }
  return t;
}

function menuAction(s, p) {
  const i = p.id;
  const res = reserve(s, i);
  if (p.inTimeout) {
    const lots = unowned(s) >= 5;
    if (p.cards.some((c) => c.id === 'pass') && lots) return { type: 'passOut' };
    if (lots && p.cookies >= RULES.timeoutFine + 10) return { type: 'payOut' };
    return { type: 'tryDoubles' };
  }

  for (const d of ownedBy(s, i)) {
    if (s.tucked[d] && canDig(s, i, d) && p.cookies - digCost(d) >= res * 1.6 + 20) return { type: 'dig', deed: d };
  }

  const build = ownedBy(s, i).filter((d) => canBuild(s, i, d) && p.cookies - DEEDS[d].house >= res * (1.2 - 0.6 * p.skill) + 10);
  if (build.length && coin(s, 11) < 0.4 + 0.6 * p.skill) {
    build.sort((a, b) => s.built[a] - s.built[b] || DEEDS[b].fee - DEEDS[a].fee);
    return { type: 'build', deed: build[0] };
  }

  if (s.tf && s.tf.offers < Math.min(1, MAX_OFFERS) && coin(s, 13) < 0.3 + 0.5 * p.skill) {
    const offer = findOffer(s, i);
    if (offer) return { type: 'trade', offer };
  }
  return { type: 'roll' };
}

export function botAction(s) {
  const pr = s.prompt;
  if (!pr) return null;
  const p = s.players[pr.player];
  const i = p.id;
  switch (pr.kind) {
    case 'menu':
      return menuAction(s, p);
    case 'tradeReply': {
      const net = judgeOffer(s, i, pr.offer, pr.from);
      return { type: 'reply', yes: net >= wants(p) || (p.skill < 0.3 && net >= -10 && coin(s, 21) < 0.5) };
    }
    case 'buy': {
      const d = pr.deed;
      if (p.cookies < pr.price) return { type: 'buy', yes: false };
      let keep = reserve(s, i);
      if (isPlace(d)) {
        const st = DEEDS[d].street, size = groupSize(st);
        const n = heldOn(s, i, st, d);
        if (n === size) keep *= 0.2;
        else if (n === size - 1) keep *= 0.55;

        if (s.players.some((o) => o.id !== i && !o.out && heldOn(s, o.id, st) === size - 1)) keep *= 0.4 + 0.3 * (1 - p.skill);
      }
      const yes = p.cookies - pr.price >= keep;

      if (yes && p.skill < 0.4 && coin(s, 31) < 0.15) return { type: 'buy', yes: false };
      return { type: 'buy', yes };
    }
    case 'pickStop': {
      const score = (to) => {
        const d = SPACE_LIST[to].deed, o = s.owner[d];
        if (o < 0) return p.cookies - priceFor(s, i, d) >= reserve(s, i) ? 30 : 5;
        if (o === i) return 20;
        return -feeOf(s, d);
      };
      const best = [...pr.options].sort((a, b) => score(b) - score(a) || a - b)[0];
      return { type: 'pick', to: best };
    }
    case 'target': {
      if (pr.purpose === 'gadget') {

        const t = [...pr.options].sort((a, b) => worth(s, b) - worth(s, a) || a - b)[0];
        return { type: 'target', target: t };
      }

      const t = [...pr.options].sort((a, b) => riskAhead(s, i, s.players[a].pos) - riskAhead(s, i, s.players[b].pos) || a - b)[0];
      return { type: 'target', target: t };
    }
    case 'freeHouse': {
      const d = [...pr.options].sort((a, b) => DEEDS[b].fee - DEEDS[a].fee || a - b)[0];
      return { type: 'pick', deed: d };
    }
    case 'raise': {

      const step = raisePlan(s, i)[0];
      return step && p.skill >= 0.5 ? step : { type: 'auto' };
    }
    default:
      return null;
  }
}

export { active };
