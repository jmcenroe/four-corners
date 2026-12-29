/* ============================================================
   MONEY — two coinages, one honest integer behind each
   ============================================================
   Cealdish coin is what everyone counts in: iron drabs, copper jots,
   silver talents. It is good in every country, Vintas included. Vintas
   also strikes its own, and that is good nowhere else, so what you
   earn there has to be spent there or taken to a changer, who keeps a
   cut.

   Everything is stored as a whole number of the smallest coin, one
   per coinage, and formatted on the way out. Keeping a canonical
   integer is not fussiness: the moment a talent is 0.1 of something
   you have rounding error in a purse, and every comparison in the
   codebase becomes a conversion bug.

   The Cealdish ratios are the book's: ten drabs to a jot, ten jots to
   a talent. So is the order of the Vintish coins: noble, bit, penny,
   shim. How many of one make the next is this project's own, because
   the first book does not say.
   ============================================================ */

import { nationAt, NATION } from './world.js';

export const CEALD = 'ceald';
export const VINT = 'vint';

/* Each coinage, smallest coin first. `in` is how many of the coin
   below make one of this one; `v` is the running value in the
   smallest coin, filled in at load. */
export const COINAGE = {
  [CEALD]: {
    name: 'CEALDISH',
    label: 'Cealdish',          // for prose; `name` is for the HUD
    where: 'the Commonwealth',
    coins: [
      { key: 'drab', one: 'DRAB', many: 'DRABS', short: 'd', in: 1 },
      { key: 'jot', one: 'JOT', many: 'JOTS', short: 'j', in: 10 },
      { key: 'talent', one: 'TALENT', many: 'TALENTS', short: 'T', in: 10 },
    ],
    /* What one drab is worth against the other coinage. A shim buys a
       little more than a drab does. */
    worth: 1,
  },
  [VINT]: {
    name: 'VINTISH',
    label: 'Vintish',
    where: 'Vintas',
    coins: [
      { key: 'shim', one: 'SHIM', many: 'SHIMS', short: 's', in: 1 },
      { key: 'penny', one: 'PENNY', many: 'PENNIES', short: 'p', in: 4 },
      { key: 'bit', one: 'BIT', many: 'BITS', short: 'b', in: 5 },
      { key: 'noble', one: 'NOBLE', many: 'NOBLES', short: 'N', in: 4 },
    ],
    worth: 1.4,
  },
};

for (const c of Object.values(COINAGE)) {
  let v = 1;
  for (const coin of c.coins) { v *= coin.in; coin.v = v; }
}

/** The smallest-coin field name in the purse, per coinage. `bits` counts
    shims: the name is in everybody's saved file, and was right once. */
export const PURSE_KEY = { [CEALD]: 'drabs', [VINT]: 'bits' };

export const blankPurse = () => ({ drabs: 0, bits: 0 });

/* Which coin prices are said in here, and what falls out of a pocket.
   Vintas counts in its own money and everywhere else in Cealdish. The nation mask in world.js is the
   authority — this used to be `x > 300`, which was a guess standing in
   for a map that did not exist yet. */
export function coinageAt(x, z) {
  return nationAt(x, z) === NATION.VINTAS ? VINT : CEALD;
}

export function amount(purse, coinage) {
  return Math.max(0, Math.round(purse[PURSE_KEY[coinage]] || 0));
}

export function add(purse, coinage, n) {
  const k = PURSE_KEY[coinage];
  purse[k] = Math.max(0, Math.min(9999999, Math.round((purse[k] || 0) + n)));
  return purse;
}

/** Spend if it is there. Returns false and changes nothing if it is not. */
export function spend(purse, coinage, n) {
  if (amount(purse, coinage) < n) return false;
  add(purse, coinage, -n);
  return true;
}

/** What the purse can pay where prices are in `coinage`, said in that
    coin. Cealdish is taken in Vintas at its worth; not the other way. */
export function good(purse, coinage) {
  const own = amount(purse, coinage);
  return coinage === CEALD ? own : own + Math.floor(convert(amount(purse, CEALD), CEALD, coinage));
}

/** Pay a price: the local coin first, then Cealdish for what is left.
    Returns false and changes nothing if both together fall short. */
export function pay(purse, coinage, n) {
  if (good(purse, coinage) < n) return false;
  const own = Math.min(n, amount(purse, coinage));
  add(purse, coinage, -own);
  if (n > own) add(purse, CEALD, -Math.ceil(convert(n - own, coinage, CEALD) - 1e-9));
  return true;
}

/** Everything he could put on this counter, purse by purse. */
export function carrying(purse, coinage) {
  const own = amount(purse, coinage), ceald = amount(purse, CEALD);
  if (coinage === CEALD || !ceald) return long(own, coinage);
  return (own ? long(own, coinage) + ', and in Cealdish coin ' : '') + long(ceald, CEALD);
}

/* Break a number of the smallest coin into denominations, largest
   first, skipping the ones that come out zero. */
export function split(n, coinage) {
  const out = [];
  let left = Math.max(0, Math.round(n));
  const coins = COINAGE[coinage].coins;
  for (let i = coins.length - 1; i >= 0; i--) {
    const c = coins[i];
    const q = Math.floor(left / c.v);
    if (q > 0 || (i === 0 && out.length === 0)) out.push({ coin: c, q });
    left -= q * c.v;
  }
  return out;
}

/* "2T 3j 5d" — for the HUD, where there is no room for words. `max`
   keeps only the largest denominations, because a gear slot is 62 px
   wide and the drabs on the end of a talent are noise at a glance. */
export function short(n, coinage, max = 0) {
  let parts = split(n, coinage);
  if (max > 0 && parts.length > max) parts = parts.slice(0, max);
  return parts.map(p => p.q + p.coin.short).join(' ');
}

/** "2 TALENTS, 3 JOTS, 5 DRABS" — for panels and dialogue. */
export function long(n, coinage) {
  return split(n, coinage)
    .map(p => p.q + ' ' + (p.q === 1 ? p.coin.one : p.coin.many))
    .join(', ');
}

/* What `n` of one coinage is honestly worth in the other, before
   anyone takes a cut. */
export function convert(n, from, to) {
  return (n * COINAGE[from].worth) / COINAGE[to].worth;
}

/* A changer's cut. A bigger town has more competition and takes less;
   a village changer has you over a barrel and knows it. */
export function changeRate(townRadius = 60) {
  return townRadius >= 72 ? 0.08 : townRadius >= 60 ? 0.12 : 0.18;
}

/* ---------------- what is found lying about ----------------
   In the smallest coin of the place. Kept low, and all in one place, because
   it is dealt out hundreds of times: the worth of anything he has to earn is
   set by what he can pick up for nothing. `checks/balance.test.mjs` holds the
   whole of it against a term at the University. */
export const FOUND = {
  coins: [1, 5, 10, 40],       // the sizes that fall from a body or a jar; the last is a draccus's
  chest: { purse: 30, cache: 15, full: 60 },
  leavings: [15, 30],          // from the box by a camp fire
  scrap: tier => 5 + 6 * tier, // a blade no better than his own
};

/** What you walk away with, after the cut. */
export function changed(n, from, to, cut) {
  return Math.floor(convert(n, from, to) * (1 - cut));
}
