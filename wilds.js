/* ============================================================
   WILDS — which country a plant belongs to, and the plants that
   belong to only one

   The map has eight countries and an old wood on it. Each has its own trees,
   its own undergrowth and its own green, so that a traveller put down
   blindfolded knows roughly where he is. The trees everybody shares are in
   flora.js; these are the ones that say "Vintas" or "Yll" by themselves.
   ============================================================ */

import { rng, card, looseCard, unit, tube, limbPath, along, crown, treeOf, tiered, mergeGeos, paint, soften, roundOff, limbGeo } from './grow.js';

const THREE = window.THREE;
const TAU = Math.PI * 2;

/* ---------- what grows where ----------
   How much each kind of tree is wanted in each country, against the others
   there. A kind that is not named does not grow there at all. How thick a
   wood is, and what a tree asks of the ground it is on, are settled in
   flora.js and are the same everywhere. */
export const WOODS = {
  // the woods of the first book: oak and beech, birch at the edges
  commonwealth: { oak: 1.4, beech: 1, birch: 0.7, maple: 0.6, poplar: 0.6, willow: 1, rowan: 0.8, spruce: 0.7, larch: 0.5, pine: 0.7, dead: 1 },
  // dry, high and hard: nothing tall
  ceald: { thorn: 1.5, juniper: 1.4, pine: 1.1, rowan: 0.3, larch: 0.4, spruce: 0.3, willow: 0.3, dead: 1.6 },
  // farmed for a thousand years: elms in the hedges, poplars in rows
  aturan: { elm: 1.7, poplar: 1.3, maple: 0.9, oak: 0.3, willow: 0.9, rowan: 0.3, spruce: 0.4, larch: 0.3, pine: 0.4, dead: 0.8 },
  // the cold end of the forest
  modeg: { fir: 1.7, spruce: 1.0, larch: 1.0, birch: 1.6, rowan: 0.6, willow: 0.4, pine: 0.3, dead: 1 },
  small_kingdoms: { chestnut: 1.7, copper: 0.9, maple: 0.4, willow: 1.1, poplar: 0.3, spruce: 0.3, pine: 0.5, palm: 0.6, dead: 0.8 },
  // the warm south
  vintas: { parasol: 1.6, cypress: 1.3, olive: 1.2, willow: 0.5, pine: 0.5, spruce: 0.5, larch: 0.4, palm: 1, dead: 0.9 },
  // the wind has had everything else
  ademre: { bent: 1.8, juniper: 0.5, rowan: 0.3, birch: 0.25, spruce: 0.2, larch: 0.2, dead: 1 },
  // islands, wet and green to the water
  yll: { treefern: 1.5, fig: 1.1, palm: 1.3, willow: 0.3, pine: 0.5, dead: 0.7 },
  // and nothing in the Eld that is anywhere else
  eld: { elder: 1.5, spar: 1.0, yew: 0.75, hulk: 0.34, log: 0.42 },
};

/* ---------- the pieces only these use ---------- */

/** Moss, on what faces up and what is near the ground. `high` is how far up
    a trunk it has got. */
function moss(g, high, hex = 0x46592a) {
  const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, green = new THREE.Color(hex);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const patch = Math.sin(x * 3.1 + y * 1.3) * Math.sin(z * 2.7 - y * 0.9) * 0.35;
    const k = Math.max(0, Math.min(0.92, 1.05 - y / high + n.getY(i) * 0.7 + patch));
    c.setXYZ(i, c.getX(i) + (green.r - c.getX(i)) * k, c.getY(i) + (green.g - c.getY(i)) * k, c.getZ(i) + (green.b - c.getZ(i)) * k);
  }
  return g;
}
/** Roots standing out of the ground like the sides of a boat. */
function roots(parts, rnd, far, { n, r, reach, up, hex, high }) {
  for (let i = 0; i < n; i++) {
    const a = (i + (rnd() - 0.5) * 0.5) / n * TAU, l = reach * (0.8 + rnd() * 0.4), c = Math.cos(a), s = Math.sin(a), b = a + (rnd() - 0.5) * 0.7;
    const path = [[c * r * 0.45, up * (0.8 + rnd() * 0.4), s * r * 0.45], [c * r * 1.05, up * 0.32, s * r * 1.05],
      [c * r * 1.3 + Math.cos(b) * l * 0.3, 0.12, s * r * 1.3 + Math.sin(b) * l * 0.3], [c * r + Math.cos(b) * l, -0.7, s * r + Math.sin(b) * l]];
    parts.push(moss(tube(far ? [path[0], path[1], path[3]] : path, r * 0.42, r * 0.10, far ? 3 : 5, hex), high));
  }
}
const leafy = (parts, g, hex, tone, heart) => { g.userData.hex = hex; g.userData.tone = tone; g.userData.heart = heart; parts.push(g); };

/* ---------- the Eld ---------- */

/* The elder: what an oak is when nobody has come for it in a thousand years.
   A trunk three men could stand behind, no bough until well over a house,
   and then a roof. */
export function elder(far) {
  const parts = [], rnd = rng(0xe1d), bark = 0x5c5040;
  const stem = [[0, -1.6, 0], [0.05, 0.6, 0.05], [-0.25, 3.2, 0.15], [0.2, 6.2, -0.2], [0.1, 9.4, 0.1]];
  parts.push(moss(tube(stem, 1.42, 0.92, far ? 6 : 12, bark), 6.5));
  roots(parts, rnd, far, { n: far ? 5 : 8, r: 1.25, reach: 1.5, up: 1.9, hex: bark, high: 3.2 });
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * TAU + (rnd() - 0.5) * 0.6, r = 4.6 + rnd() * 2.2, y = 12.2 + rnd() * 3.2, from = along(stem, 7.2 + rnd() * 1.9);
    const path = limbPath(from, [Math.cos(a) * r, y, Math.sin(a) * r], 0.9, far ? 2 : 5, rnd, far ? 0 : 0.9);
    parts.push(moss(tube(path, 0.52, 0.13, far ? 3 : 6, bark), 10));
  }
  parts.push(tube([[0.1, 9.0, 0.1], [0.0, 11, 0.2], [0.1, 14, 0.1]], 0.94, 0.2, far ? 5 : 9, bark));
  // old wounds, where a bough came away
  if (!far) for (const [y, a] of [[3.6, 0.7], [5.4, 3.3]]) {
    const at = along(stem, y);
    parts.push(moss(tube([at, [at[0] + Math.cos(a) * 1.7, y + 0.35, at[2] + Math.sin(a) * 1.7]], 0.34, 0.26, 6, 0x4c4236), 5));
  }
  const trunk = [[0, 0, 0], [0.1, 9.4, 0.1], [0.1, 19, 0.1]];
  crown(parts, far, { seed: 0xe1d, trunk, lo: 11.2, hi: 18.6, clumps: 30, cards: 6, size: 4.0, barkHex: bark, rise: 1.6, bough: 0.10,
    shape: t => 7.8 * Math.sqrt(Math.max(0, 1 - (t * 0.94) ** 2.4)), inner: 0.35,
    hexes: [0x3b5f2c, 0x446a30, 0x335627, 0x4d7034] });
  // beards of lichen, as long as a man
  crown(parts, far, { seed: 0xe1e, trunk, lo: 10.2, hi: 12.6, clumps: far ? 6 : 13, cards: 2, size: 1.3, q: 'strand', barkHex: bark, bough: 0,
    lay: 'hang', fall: 3.4, shape: () => 5.6, inner: 0.3, hexes: [0x8b9a72, 0x7a8c66, 0x98a37c] });
  return treeOf(parts, 0.36);
}

/* The spar: a fir that has outlived its lower boughs. Forty feet of bare
   column, ribbed with the stubs of them, and the dark a long way up. */
export const spar = far => tiered({ far, seed: 0x59a, tall: 27, tiers: far ? 9 : 12, boughs: far ? 4 : 7, wide: far ? 1.15 : 0.85, from: 11.5, reach: 5.2,
  lift: [-0.55, 0.25], cross2: false, bark: 0x54443a, girth: 1.12, hexes: [0x2c5244, 0x34604e, 0x27483c], deep: 0.34,
  dress(parts, rnd) {
    moss(parts[0], 5);
    roots(parts, rnd, far, { n: far ? 4 : 7, r: 0.95, reach: 1.1, up: 1.2, hex: 0x54443a, high: 2.4 });
    for (let i = 0; i < (far ? 5 : 15); i++) {
      const y = 4 + i * (far ? 1.5 : 0.52), a = i * 2.39996, r = 1.7 + rnd() * 1.5, dip = -0.5 - rnd() * 0.5;
      parts.push(tube([[0, y, 0], [Math.cos(a) * r * 0.6, y + dip * 0.2, Math.sin(a) * r * 0.6], [Math.cos(a) * r, y + dip, Math.sin(a) * r]], 0.11, 0.02, 3, 0x6d6156));
    }
  } });

/* The yew: several trunks that were one, wrung like washing, and a low black
   shade that nothing grows in. */
export function yew(far) {
  const parts = [], rnd = rng(0x7e3), bark = 0x6b483a;
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU + rnd() * 0.5, r = 0.42, top = 2.3 + rnd() * 1.2, w = (rnd() < 0.5 ? -1 : 1) * 1.1;
    const at = (t, q) => [Math.cos(a + w * t) * q, 0, Math.sin(a + w * t) * q];
    const path = [0, 0.35, 0.7, 1].map(t => { const q = at(t, r + t * t * (1.7 + rnd() * 0.5)); q[1] = -0.8 + t * (top + 0.8); return q; });
    parts.push(moss(tube(path, 0.42, 0.13, far ? 4 : 7, bark), 1.7));
  }
  const trunk = [[0, 0, 0], [0, 7, 0]];
  crown(parts, far, { seed: 0x7e3, trunk, lo: 3.1, hi: 6.4, clumps: 24, cards: 5, size: 1.9, q: 'needle', barkHex: bark, rise: 1.0, bough: 0.08,
    lay: 'flat', drop: 0.4, shape: t => 4.3 * Math.sqrt(Math.max(0, 1 - t * t * 0.85)), inner: 0.4, hexes: [0x274532, 0x2f4f38, 0x213c2b] });
  return treeOf(parts, 0.32);
}

/* A hulk: what is left of an elder when the top has come down. Hollow, green
   to the shoulder, shelved with fungus. */
export function hulk(far) {
  const parts = [], rnd = rng(0x4a1), bark = 0x5a4e42, sides = far ? 6 : 11;
  parts.push(moss(tube([[0, -1.4, 0], [0.05, 0.8, 0], [-0.1, 2.6, 0.1], [0.05, 4.0, 0]], 1.3, 1.02, sides, bark), 4.6));
  // the broken edge: low all round, and a tall splinter left where it tore
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * TAU + (rnd() - 0.5) * 0.3, h = 0.25 + rnd() * 0.45 + (i === 2 ? 2.4 : i === 3 ? 1.3 : i === 1 ? 0.8 : 0), c = Math.cos(a), s = Math.sin(a);
    parts.push(tube([[c * 0.72, 3.4, s * 0.72], [c * 0.82, 4.0 + h * 0.4, s * 0.82], [c * 0.98 + (rnd() - 0.5) * 0.4, 4.0 + h, s * 0.98 + (rnd() - 0.5) * 0.4]], 0.46, 0.05, far ? 3 : 5, 0x6a5c4c));
  }
  const dark = new THREE.CircleGeometry(0.95, sides); dark.rotateX(-Math.PI / 2); dark.translate(0, 3.85, 0);
  parts.push(paint(dark, 0x15110d));
  roots(parts, rnd, far, { n: far ? 4 : 7, r: 1.15, reach: 1.3, up: 1.5, hex: bark, high: 3.4 });
  if (!far) for (let i = 0; i < 7; i++) {
    const a = 0.4 + (i % 3) * 0.42 + rnd() * 0.2, g = new THREE.CylinderGeometry(0.42 - i * 0.02, 0.26, 0.09, 9);
    g.scale(1, 1, 0.8); g.translate(Math.cos(a) * 1.22, 1.0 + i * 0.40, Math.sin(a) * 1.22);
    parts.push(paint(g, i % 2 ? 0xb98a56 : 0xc9a06c));
  }
  ferns(parts, rnd, far ? 5 : 10, [0, 4.0, 0], 1.2);
  roundOff(parts, [0, 3.6, 0], [1.6, 1.6], 0.55);
  return mergeGeos(parts, true);
}

/* One that has come down whole, and a garden on it. It lies along its own x. */
export function log(far) {
  const parts = [], rnd = rng(0x106), bark = 0x5a4c3e;
  const path = [[-5, 0.72, 0], [-2.4, 0.74, 0.12], [0.4, 0.68, -0.08], [3, 0.62, 0.1], [5.2, 0.5, 0]];
  const g = tube(path, 0.92, 0.55, far ? 6 : 10, bark), p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, green = new THREE.Color(0x4a5e2c);
  for (let i = 0; i < p.count; i++) {              // the moss is along the top of this one
    const k = Math.max(0, Math.min(0.92, n.getY(i) * 1.2 + 0.25 + Math.sin(p.getX(i) * 2.3) * 0.25));
    c.setXYZ(i, c.getX(i) + (green.r - c.getX(i)) * k, c.getY(i) + (green.g - c.getY(i)) * k, c.getZ(i) + (green.b - c.getZ(i)) * k);
  }
  parts.push(g);
  // the plate of roots it pulled up, and the sawn-looking dark of the far end
  for (let i = 0; i < (far ? 6 : 13); i++) {
    const a = i * 2.39996, r = 0.9 + rnd() * 1.1;
    parts.push(tube([[-4.7, 0.72, 0], [-5.15, 0.72 + Math.sin(a) * r * 0.6, Math.cos(a) * r * 0.6], [-5.3 - rnd() * 0.5, 0.72 + Math.sin(a) * r, Math.cos(a) * r]], 0.26, 0.04, far ? 3 : 4, 0x4e4034));
  }
  const end = new THREE.CircleGeometry(0.54, 8); end.rotateY(Math.PI / 2); end.translate(5.21, 0.5, 0);
  parts.push(paint(end, 0x1d1712));
  for (const [x, y, z] of [[1.2, 1.2, 1.7], [3.4, 1.7, -1.3]]) parts.push(tube([[x, 0.7, 0], [x + 0.5, y, z * 0.6], [x + 0.8, y + 0.5, z]], 0.17, 0.04, 4, bark));
  for (const x of [-3.2, -0.6, 2.2]) ferns(parts, rnd, far ? 3 : 7, [x, 1.35 - (x + 5) * 0.035, 0], 0.9);
  roundOff(parts, [0, 0.4, 0], [5.6, 2.2], 0.7);
  return mergeGeos(parts, true);
}

/** A crown of fern fronds, springing from `at`. */
function ferns(parts, rnd, n, at, len, hexes = [0x5a8a3a, 0x669644, 0x4e7c34], segs = 2, wide = 0.34) {
  for (let i = 0; i < n; i++) {
    const a = (i + rnd() * 0.6) / n * TAU, l = len * (0.7 + rnd() * 0.5);
    leafy(parts, card('frond', l * wide, l, at, unit([Math.cos(a), 0.55 + rnd() * 0.8, Math.sin(a)]), [-Math.sin(a), 0, Math.cos(a)], 0.55 + rnd() * 0.3, segs),
      hexes[(rnd() * hexes.length) | 0], 0.85 + rnd() * 0.3);
  }
}

/* One piece of the roof of the Eld. The crowns make a wood that is dark; they
   do not make one with no sky in it, because there is always a line between
   two trees. This goes in the gaps, at the height the crowns are, in three
   loose sheets that never line up. From under it is only more leaf. */
export function roofPiece() {
  const parts = [], rnd = rng(0x400f);
  for (let i = 0; i < 17; i++) {
    const a = i * 2.39996, r = Math.sqrt((i + 0.5) / 17) * 5.6, y = (i % 3) * 1.5 + rnd() * 0.7, size = 5.4 + rnd() * 1.4;
    const b = rnd() * TAU, tip = (rnd() - 0.5) * 0.5, dir = unit([Math.cos(b), tip, Math.sin(b)]);
    const at = [Math.cos(a) * r - dir[0] * size / 2, y - dir[1] * size / 2, Math.sin(a) * r - dir[2] * size / 2];
    leafy(parts, card('leaf', size, size, at, dir, unit([-dir[2], (rnd() - 0.5) * 0.5, dir[0]]), 0.10, 1),
      [0x3b5f2c, 0x446a30, 0x335627][i % 3], 0.8 + rnd() * 0.4);
  }
  roundOff(parts, [0, 5, 0], [9, 7], 0.55);
  return mergeGeos(parts, true);
}

/* ---------- Vintas ---------- */

/* The parasol: a bare red pole and one flat dish of needle on top of it. */
export function parasol(far) {
  const parts = [], rnd = rng(0x9a5), bark = 0x9a6248;
  const trunk = [[0, -0.3, 0], [0.2, 2.2, 0.05], [0.45, 4.6, 0], [0.4, 6.6, 0.1]];
  parts.push(tube(trunk, 0.34, 0.22, far ? 4 : 8, bark));
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * TAU + rnd() * 0.4, r = 1.9 + rnd() * 0.9;
    parts.push(tube(limbPath([0.4, 6.1 + rnd() * 0.4, 0.1], [0.4 + Math.cos(a) * r, 8.1 + rnd() * 0.3, 0.1 + Math.sin(a) * r], 0.25, far ? 1 : 3, rnd, 0.12), 0.13, 0.04, far ? 3 : 4, bark));
  }
  crown(parts, far, { seed: 0x9a5, trunk: [[0.4, 0, 0.1], [0.4, 10, 0.1]], lo: 8.0, hi: 9.3, clumps: 30, cards: 5, size: 1.55, q: 'tuft', barkHex: bark, bough: 0,
    shape: t => 3.9 * Math.sqrt(Math.max(0, 1 - t * t * 0.8)), inner: 0.12, squash: 0.4, hexes: [0x4c7a42, 0x588648, 0x436e3c] });
  return treeOf(parts, 0.45);
}

/* The cypress: a dark stroke of the pen. */
export function cypress(far) {
  const parts = [], trunk = [[0, -0.3, 0], [0, 6, 0.03], [0, 11.6, 0]];
  parts.push(tube(trunk, 0.20, 0.03, far ? 3 : 6, 0x7a6a58));
  crown(parts, far, { seed: 0xc19, trunk, lo: 0.9, hi: 11.5, clumps: 30, cards: 4, size: 1.35, q: 'needle', barkHex: 0x7a6a58, bough: 0, rise: 0.8, lay: 'up', drop: 0,
    shape: t => 0.72 * Math.pow(Math.sin(Math.PI * (0.16 + t * 0.82)), 0.55), hexes: [0x2f5638, 0x37603f, 0x294c32] });
  return treeOf(parts, 0.5);
}

/* The olive: a wrung grey stump older than the farm, and silver on top. */
export function olive(far) {
  const parts = [], rnd = rng(0x011e), bark = 0x857c6e;
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * TAU, c = Math.cos(a), s = Math.sin(a), e = a + 1.5;
    parts.push(tube([[c * 0.2, -0.3, s * 0.2], [Math.cos(a + 0.7) * 0.26, 0.7, Math.sin(a + 0.7) * 0.26], [Math.cos(e) * 0.5, 1.5, Math.sin(e) * 0.5], [Math.cos(e) * 1.3, 2.5 + rnd() * 0.4, Math.sin(e) * 1.3]], 0.28, 0.07, far ? 3 : 6, bark));
  }
  crown(parts, far, { seed: 0x011e, trunk: [[0, 0, 0], [0, 5, 0]], lo: 2.0, hi: 4.4, clumps: 17, cards: 5, size: 1.25, q: 'spray', barkHex: bark, bough: 0.03, rise: 0.7,
    shape: t => 2.2 * Math.sqrt(Math.max(0, 1 - t * t * 0.85)), hexes: [0x98a78a, 0xa6b498, 0x8a9a7c] });
  return treeOf(parts, 0.55);
}

/* ---------- the Aturan Empire ---------- */

/* The elm: a sheaf. The limbs go up together and fall outward at the top. */
export function elm(far) {
  const parts = [], rnd = rng(0xe13), bark = 0x6d5f50;
  parts.push(tube([[0, -0.3, 0], [0.04, 1.4, 0], [0, 3.3, 0.04]], 0.46, 0.33, far ? 5 : 9, bark));
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU + rnd() * 0.5, r = 2.2 + rnd() * 1.1, c = Math.cos(a), s = Math.sin(a);
    const path = [[c * 0.12, 2.0, s * 0.12], [c * 0.6, 5.0, s * 0.6], [c * r * 0.55, 7.6, s * r * 0.55], [c * r, 9.6, s * r]];
    parts.push(tube(far ? [path[0], path[2], path[3]] : path, 0.25, 0.05, far ? 3 : 5, bark));
  }
  crown(parts, far, { seed: 0xe13, trunk: [[0, 0, 0], [0, 13, 0]], lo: 4.6, hi: 11.8, clumps: 28, cards: 5, size: 1.95, barkHex: bark, bough: 0.05, rise: 1.8, inner: 0.5,
    shape: t => (0.9 + 3.0 * Math.pow(t, 0.9)) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, t - 0.62) / 0.42, 2))), hexes: [0x5f8d36, 0x6b9a3e, 0x54802f] });
  return treeOf(parts, 0.42);
}

/* ---------- the Small Kingdoms ---------- */

/* The chestnut: a great plain dome down to where the cattle reach. */
export function chestnut(far) {
  const parts = [], bark = 0x5f5148, trunk = [[0, -0.3, 0], [0.05, 1.6, 0], [0, 4, 0.05], [0, 9.6, 0]];
  parts.push(tube(trunk, 0.58, 0.08, far ? 5 : 9, bark));
  crown(parts, far, { seed: 0xc4e, trunk, lo: 2.0, hi: 9.8, clumps: 32, cards: 5, size: 2.5, barkHex: bark, bough: 0.09, rise: 1.0,
    shape: t => 4.1 * Math.pow(Math.sin(Math.PI * (0.26 + t * 0.68)), 0.6), hexes: [0x3f7230, 0x4a7e36, 0x376829] });
  return treeOf(parts, 0.50);
}
/* The copper beech: the one dark red tree in a green country. */
export function copper(far) {
  const parts = [], trunk = [[0, -0.3, 0], [0.05, 1.8, 0], [0, 4, 0.08], [0.1, 6.2, 0], [0.05, 9.2, 0]];
  parts.push(tube(trunk, 0.44, 0.06, far ? 5 : 9, 0x6f6660));
  crown(parts, far, { seed: 0xc0b, trunk, lo: 1.6, hi: 9.6, clumps: 36, cards: 5, size: 2.1, barkHex: 0x7d7871, bough: 0.07, rise: 0.9, lay: 'flat', drop: 0.24,
    shape: t => 3.3 * Math.pow(Math.sin(Math.PI * (0.22 + t * 0.72)), 0.7), hexes: [0x74343c, 0x803e42, 0x682c36] });
  return treeOf(parts, 0.42);
}

/* ---------- Ceald ---------- */

/* The thorn: flat on top, as though the sky there were lower. */
export function thorn(far) {
  const parts = [], rnd = rng(0x7404), bark = 0x7a6450;
  parts.push(tube([[0, -0.3, 0], [0.15, 0.9, 0.05], [0.05, 1.8, 0]], 0.24, 0.17, far ? 4 : 7, bark));
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU + rnd() * 0.6, r = 1.8 + rnd() * 1.1;
    parts.push(tube(limbPath([0.05, 1.7, 0], [Math.cos(a) * r, 3.8 + rnd() * 0.4, Math.sin(a) * r], 0.1, far ? 1 : 4, rnd, 0.22), 0.11, 0.03, far ? 3 : 4, bark));
  }
  crown(parts, far, { seed: 0x7404, trunk: [[0, 0, 0], [0, 6, 0]], lo: 3.8, hi: 4.7, clumps: 21, cards: 4, size: 1.35, q: 'spray', barkHex: bark, bough: 0, lay: 'flat', drop: 0.1,
    shape: t => 3.4 * (1 - t * 0.45), inner: 0.12, hexes: [0x8f9a50, 0x9ba65a, 0x828e46] });
  return treeOf(parts, 0.6);
}
/* The juniper: a blue-grey flame blown ragged, hardly taller than a door. */
export function juniper(far) {
  const parts = [], rnd = rng(0x1ea), bark = 0x82705e;
  [[0.5, 3.6, 0.1], [-0.4, 2.9, 0.4], [0, 2.4, -0.5]].forEach(([x, h, z], i) => {
    const trunk = [[x * 0.2, -0.3, z * 0.2], [x * 0.9 + (rnd() - 0.5) * 0.3, h * 0.4, z], [x, h, z]];
    parts.push(tube(trunk, 0.13, 0.03, far ? 3 : 5, bark));
    crown(parts, far, { seed: 0x1ea + i * 41, trunk, lo: 0.55, hi: h, clumps: 9, cards: 4, size: 0.95, q: 'needle', barkHex: bark, bough: 0, rise: 0.4, lay: 'up', drop: 0,
      shape: t => 0.62 * Math.pow(Math.sin(Math.PI * (0.22 + t * 0.74)), 0.7), hexes: [0x62827a, 0x6e8e86, 0x56766c] });
  });
  return treeOf(parts, 0.5);
}

/* ---------- Modeg ---------- */

/* The silver fir: taller and thinner than a spruce, and blue with it. */
export const fir = far => tiered({ far, seed: 0xf14, tall: 14.5, tiers: far ? 16 : 18, boughs: far ? 5 : 7, wide: far ? 1.7 : 0.9,
  from: 1.6, reach: 1.75, lift: [-0.30, 0.35], cross2: !far, bark: 0x8a8580, hexes: [0x5a827e, 0x668e8a, 0x4e7672] });

/* ---------- Ademre ---------- */

/* The bent pine: every one of them pointing the same way. It lies along its
   own x, and flora.js turns that down the wind. */
export function bent(far) {
  const parts = [], bark = 0x84776a, trunk = [[0, -0.4, 0], [0.12, 0.7, 0], [0.7, 1.6, 0.08], [1.7, 2.3, 0], [3.0, 2.8, 0.05], [4.1, 3.0, 0]];
  parts.push(tube(trunk, 0.27, 0.06, far ? 4 : 7, bark));
  [[1.5, 2.75, 0.5, 0.8], [2.3, 2.9, -0.7, 0.95], [3.0, 3.15, 0.55, 1.05], [3.9, 3.15, -0.35, 1.0], [4.7, 3.25, 0.25, 0.8]].forEach(([x, y, z, w], i) => {
    const rnd = rng(0xbe4 + i * 13);
    parts.push(tube([[x - 0.9, y - 0.65, z * 0.2], [x, y - 0.1, z]], 0.07, 0.03, 3, bark));
    for (let k = 0; k < (far ? 4 : 10); k++) {
      const a = k * 2.4, d = Math.sqrt((k + 0.2) / (far ? 4 : 10)) * w;
      leafy(parts, looseCard(rnd, 'tuft', (far ? 1.35 : 0.95) * (0.85 + rnd() * 0.3), [x + Math.cos(a) * d * 1.3, y + (rnd() - 0.4) * 0.25, z + Math.sin(a) * d]),
        [0x55765a, 0x608262, 0x4a6a50][i % 3], 0.86 + rnd() * 0.28, [x, y - 0.4, z]);
    }
  });
  // what the wind has stripped, on the side it comes from
  if (!far) for (const [y, l] of [[1.0, 0.7], [1.5, 0.9], [2.0, 0.6]]) { const a = along(trunk, y); parts.push(tube([a, [a[0] - 0.2, y + l, a[2] + 0.1]], 0.05, 0.012, 3, 0x9a9084)); }
  return treeOf(parts, 0.5);
}

/* ---------- Yll ---------- */

/* The tree fern: a black post with a fountain on it. */
export function treefern(far) {
  const parts = [], rnd = rng(0x7fe), trunk = limbGeo(3.6, 0.24, 0.17, far ? 4 : 7, { x: 0.12, z: -0.08 }, far ? 2 : 4), top = trunk.userData.tip;
  parts.push(paint(trunk, 0x4e4034));
  for (let ring = 0; ring < 2; ring++) ferns(parts, rnd, far ? 8 : 12, [top[0], top[1] - 0.1 + ring * 0.12, top[2]], ring ? 2.8 : 3.7, [0x5a9a3c, 0x68a846, 0x4e8a34], far ? 2 : 4);
  roundOff(parts, [top[0], top[1] - 1.2, top[2]], [3.6, 3.0], 0.6);
  return mergeGeos(parts, true);
}
/* The fig: it lets down roots from its own boughs, and stands on those too. */
export function fig(far) {
  const parts = [], rnd = rng(0xf19), bark = 0x857a6a;
  for (let i = 0; i < (far ? 5 : 11); i++) {
    const a = i * 2.39996, r = i ? 0.35 + rnd() * 0.75 : 0;
    parts.push(tube([[Math.cos(a) * r * 1.25, -0.5, Math.sin(a) * r * 1.25], [Math.cos(a + 0.4) * r, 1.8, Math.sin(a + 0.4) * r], [Math.cos(a + 0.6) * r * 1.5, 4.0, Math.sin(a + 0.6) * r * 1.5]], i ? 0.09 + rnd() * 0.12 : 0.5, i ? 0.10 : 0.36, far ? 3 : 5, bark));
  }
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU + rnd() * 0.4, r = 2.9 + rnd() * 1.2;
    parts.push(tube(limbPath([0, 3.0, 0], [Math.cos(a) * r, 5.3 + rnd() * 0.6, Math.sin(a) * r], -0.3, far ? 2 : 3, rnd, 0.2), 0.24, 0.07, far ? 3 : 5, bark));
  }
  crown(parts, far, { seed: 0xf19, trunk: [[0, 0, 0], [0, 9, 0]], lo: 4.3, hi: 7.8, clumps: 30, cards: 5, size: 2.2, barkHex: bark, bough: 0,
    shape: t => 4.9 * Math.sqrt(Math.max(0, 1 - t * t * 0.9)), inner: 0.25, hexes: [0x2f6e38, 0x3a7c42, 0x275f30] });
  return treeOf(parts, 0.38);
}

/* ---------- the undergrowth ---------- */

/** One piece out of a heap of cards, lit as a heap. */
function clump(cards, extra = []) {
  roundOff(cards, [0, 0, 0], [0.9, 0.9], 0.7);
  return mergeGeos([...cards, ...extra]);
}
const solidOf = (g, hex) => paint(soften(g), hex);

/* Bracken: what the floor of an old wood is made of. */
export function fern() { const c = []; ferns(c, rng(0xfe1), 13, [0, 0.02, 0], 1.0, [0x4c7c36, 0x588a40, 0x42702e], 3, 0.27); return clump(c); }

/** Tall leaves out of one root. */
function blades(seed, n, tall, wide, hexes, lean) {
  const rnd = rng(seed), pos = [], col = [], nor = [], c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const a = rnd() * TAU, r = rnd() * 0.34, h = tall * (0.7 + rnd() * 0.45), l = lean * (0.5 + rnd()), x = Math.cos(a), z = Math.sin(a), w = wide * (0.8 + rnd() * 0.4);
    const at = t => [x * (r + l * h * t * t), h * t * (1 - l * t * 0.25), z * (r + l * h * t * t)];
    c.setHex(hexes[(rnd() * hexes.length) | 0]);
    for (const [t0, t1] of [[0, 0.5], [0.5, 1]]) {
      const p = at(t0), q = at(t1), w0 = w * (1 - t0 * 0.6), w1 = t1 === 1 ? 0.004 : w * 0.7;
      const A = [p[0] - z * w0, p[1], p[2] + x * w0], B = [p[0] + z * w0, p[1], p[2] - x * w0], C = [q[0] + z * w1, q[1], q[2] - x * w1], D = [q[0] - z * w1, q[1], q[2] + x * w1];
      for (const [v, t] of [[A, t0], [B, t0], [C, t1], [A, t0], [C, t1], [D, t1]]) { pos.push(...v); nor.push(x * 0.4, 0.85, z * 0.4); const k = 0.55 + t * 0.5; col.push(c.r * k, c.g * k, c.b * k); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
/* Reeds, wherever it is wet, with a brown head on some of them. */
export function reeds() {
  const parts = [blades(0x4eed, 17, 1.25, 0.022, [0x7f9650, 0x8ea25a, 0xa8a868], 0.14)], rnd = rng(0x4eee);
  for (let i = 0; i < 4; i++) {
    const a = rnd() * TAU, r = rnd() * 0.3, h = 1.15 + rnd() * 0.3, x = Math.cos(a) * r, z = Math.sin(a) * r;
    parts.push(paint(new THREE.CylinderGeometry(0.007, 0.010, h, 3).translate(x, h / 2, z), 0x8a8c50), paint(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 5).translate(x, h, z), 0x5e3f28));
  }
  return mergeGeos(parts);
}
/* Tussock: the long pale grass of a place with nothing to stop the wind. */
export const tussock = () => blades(0x7055, 34, 0.78, 0.018, [0xc2b67e, 0xb0a870, 0xa6a878, 0xd0c48e], 0.85);

/* Toadstools, in a ring round nothing. */
export function toadstool() {
  const parts = [], rnd = rng(0x70ad);
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * TAU + rnd() * 0.4, r = 0.28 + rnd() * 0.34, h = 0.10 + rnd() * 0.20, w = 0.07 + rnd() * 0.10, x = Math.cos(a) * r, z = Math.sin(a) * r;
    parts.push(paint(new THREE.CylinderGeometry(w * 0.22, w * 0.3, h, 3, 1, true).translate(x, h / 2, z), 0xd8cdb6));
    parts.push(solidOf(new THREE.SphereGeometry(w, 6, 2, 0, TAU, 0, Math.PI * 0.5).scale(1, 0.62, 1).translate(x, h - 0.01, z), i % 3 ? 0xb9a184 : 0x9c5a3c));
  }
  return mergeGeos(parts);
}
/* Lavender: a grey cushion and a haze of blue over it. */
export function lavender() {
  const parts = [blades(0x1af, 22, 0.40, 0.012, [0x8c9c84, 0x9aa890], 0.55)], rnd = rng(0x1ae);
  for (let i = 0; i < 24; i++) {
    const a = rnd() * TAU, r = Math.sqrt(rnd()) * 0.5, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.44 + rnd() * 0.16;
    parts.push(paint(new THREE.ConeGeometry(0.028, 0.17, 4).translate(x, h, z), rnd() < 0.5 ? 0x7a68b4 : 0x8c78c2));
  }
  return mergeGeos(parts);
}
/** A patch of flowers: stalks, and a head on each of so many petals. */
function flowers(seed, hexes, heart, { n = 13, tall = 0.62, wide = 0.075, cup = 0.4 } = {}) {
  const rnd = rng(seed), parts = [blades(seed + 1, 12, tall * 0.7, 0.014, [0x6f9446, 0x5f8440], 0.4)];
  for (let i = 0; i < n; i++) {
    const a = rnd() * TAU, r = Math.sqrt(rnd()) * 0.62, x = Math.cos(a) * r, z = Math.sin(a) * r, h = tall * (0.75 + rnd() * 0.45), w = wide * (0.8 + rnd() * 0.5);
    parts.push(paint(new THREE.CylinderGeometry(0.005, 0.007, h, 3, 1, true).translate(x, h / 2, z), 0x6f9446));
    const g = new THREE.ConeGeometry(w, w * cup * 2, 6, 1, true); g.rotateX(Math.PI); g.rotateX((rnd() - 0.5) * 0.9); g.rotateZ((rnd() - 0.5) * 0.9);
    parts.push(paint(g.translate(x, h, z), hexes[(rnd() * hexes.length) | 0]));
    parts.push(paint(new THREE.TetrahedronGeometry(w * 0.34).translate(x, h + w * 0.1, z), heart));
  }
  return mergeGeos(parts);
}
export const poppy = () => flowers(0x909, [0xd23a24, 0xc22e1e, 0xe04a2c], 0x1c1618, { wide: 0.095 });
export const cornflower = () => flowers(0xc0f, [0x4a68c8, 0x5a78d8, 0x3f58b4], 0x2c3a78, { wide: 0.07 });
export const buttercup = () => flowers(0xb0c, [0xe8c42c, 0xf0d040], 0xc09a20, { tall: 0.5, wide: 0.055, n: 16 });
export const starflower = () => flowers(0x57a, [0xeef0f4, 0xdfe6f0], 0xd8b84a, { tall: 0.42, wide: 0.06, n: 15, cup: 0.25 });
export const flamelily = () => flowers(0xf1a, [0xe8742c, 0xe05a50, 0xf09a3c], 0x6a2418, { tall: 0.8, wide: 0.12, n: 8, cup: 0.8 });

/* How much each kind of shrub in flora.js is wanted in each country, where it
   is not the same everywhere. One that is not here grows wherever its ground is. */
export const HEDGES = {
  holly: { commonwealth: 1, small_kingdoms: 0.7, aturan: 0.4, eld: 0.35 },
  bramble: { commonwealth: 1, small_kingdoms: 1, aturan: 0.7, modeg: 0.3, eld: 0.4 },
  raspberry: { commonwealth: 0.8, modeg: 1.3, aturan: 0.4 },
  gorse: { commonwealth: 1, yll: 0.6, ceald: 0.5, ademre: 0.6 },
  heather: { commonwealth: 0.7, modeg: 1, ademre: 1.3, aturan: 0.4 },
  sagebrush: { ceald: 1.5, vintas: 0.8, aturan: 0.7, commonwealth: 0.7, small_kingdoms: 0.7, yll: 0.5, modeg: 0.5, ademre: 0.4 },
  fern: { eld: 1.6, yll: 1, commonwealth: 0.35, small_kingdoms: 0.45, modeg: 0.4 },
  toadstool: { eld: 1 },
  lavender: { vintas: 1 },
  tussock: { ademre: 1.3, ceald: 0.8, modeg: 0.35 },
  poppy: { vintas: 0.5, aturan: 1 },
  cornflower: { small_kingdoms: 1, aturan: 0.25 },
  buttercup: { commonwealth: 1 },
  starflower: { modeg: 1, ademre: 0.6 },
  flamelily: { yll: 1 },
};
