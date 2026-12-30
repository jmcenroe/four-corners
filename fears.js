/* ============================================================
   FEARS — what is out after dark, by whose country it is

   In the first book, chapter 12, Kvothe's parents and Ben go over it by the
   fire: Atur is frightened of demons, Vintas of the Fae in one part and of
   draugar in another, and the Commonwealth laughs at both and is careful of
   shamble-men in autumn. So each of them meets its own. That what Atur calls
   a demon is a skin dancer is this game's guess. The books give the other
   lands nothing of the kind, so they have wolves.
   ============================================================ */

import { NATION, nationAt, eldDepth } from './world.js';
import { seasonOf } from './season.js';

export const FEARS = { [NATION.COMMONWEALTH]: 'shamble', [NATION.ATURAN]: 'taken', [NATION.VINTAS]: 'draug' };
const AUTUMN = 2;

/** What people here would say it was, and be right. */
export function fearAt(x, z) {
  if (eldDepth(x, z) > 0.15) return 'scrael';            // the Fae is close to the Eld, whoever holds it
  return FEARS[nationAt(x, z)] || 'wolf';
}
/** Shamble-men are thickest once the harvest is in. */
export const fearsMore = (year, x, z) => seasonOf(year) === AUTUMN && fearAt(x, z) === 'shamble';
