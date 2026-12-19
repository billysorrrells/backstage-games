// Adapted from the original party-mode board bot.js (4a0cb7b).
import { DIST } from './map.js';
import { standings } from './rules.js';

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
const roll = (s, salt) => hash(s.seed, s.step, salt);

const toStar = (s, pos) => DIST[pos][s.star.space];

function rival(s, me) {
  const pl = standings(s);
  const others = s.players.filter((o) => o.id !== me.id);
  return others.reduce((a, b) => (pl[b.id] < pl[a.id] || (pl[b.id] === pl[a.id] && b.cookies > a.cookies) ? b : a));
}
function closestToStar(s, me) {
  const others = s.players.filter((o) => o.id !== me.id);
  return others.reduce((a, b) => (toStar(s, b.pos) < toStar(s, a.pos) ? b : a));
}
const richest = (s, me) => s.players.filter((o) => o.id !== me.id).reduce((a, b) => (b.cookies > a.cookies ? b : a));

function itemNow(s, p, id) {
  const d = toStar(s, p.pos), rich = p.cookies >= s.star.price;
  switch (id) {
    case 'dice': return d > 5 && d <= 20;
    case 'sled': return d > 4 && d <= 14;
    case 'hook': return richest(s, p).cookies >= 5;
    case 'swap': return rich && toStar(s, closestToStar(s, p).pos) + 5 < d;
    case 'heckle': return true;
    case 'limo': return rich && d > 6;
  }
  return false;
}

export function botAction(s) {
  const pr = s.prompt;
  if (!pr) return null;
  if (pr.kind === 'minigame') return null;
  const p = s.players[pr.player];
  const smart = (salt) => roll(s, salt) < 0.35 + p.skill * 0.65;
  const late = s.round >= s.rounds - 1;
  switch (pr.kind) {
    case 'menu': {
      for (const slot of pr.items) {
        if (itemNow(s, p, p.items[slot]) || (late && smart(3))) return { type: 'item', slot };
      }

      if (pr.items.length && !smart(4) && roll(s, 5) < 0.3) return { type: 'item', slot: pr.items[0] };
      return { type: 'roll' };
    }
    case 'target': {
      let t;
      if (pr.purpose === 'item' && pr.item === 'hook') t = richest(s, p);
      else if (pr.purpose === 'switch' || (pr.purpose === 'item' && pr.item === 'swap')) t = closestToStar(s, p);
      else t = rival(s, p);
      if (!smart(6)) t = s.players[pr.options[Math.floor(roll(s, 7) * pr.options.length)]];
      return { type: 'target', target: t.id };
    }
    case 'fork': {
      const best = pr.options.reduce((a, b) => (b.toStar < a.toStar ? b : a));
      if (smart(8)) return { type: 'fork', to: best.to };
      return { type: 'fork', to: pr.options[Math.floor(roll(s, 9) * pr.options.length)].to };
    }
    case 'buyStar': return { type: 'buy', yes: true };
    case 'shop': {
      const d = toStar(s, p.pos);
      const spare = p.cookies - pr.price;
      return { type: 'shop', yes: smart(11) ? spare >= s.star.price || (d > 12 && spare >= 5) : roll(s, 12) < 0.5 };
    }
    case 'itemFull': {

      const rank = { limo: 6, dice: 5, sled: 4, swap: 3, hook: 2, heckle: 1 };
      let worst = 0;
      pr.items.forEach((id, i) => { if (rank[id] < rank[pr.items[worst]]) worst = i; });
      return { type: 'discard', index: worst };
    }
    case 'goal': return { type: 'goal', scored: roll(s, 10) < 0.3 + p.skill * 0.45 };
  }
  return null;
}
