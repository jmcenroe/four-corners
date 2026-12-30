/* ============================================================
   THE FOUR CORNERS FIELD — the land itself
   Seeded simplex noise, the height field, biomes, and the
   deterministic scatter that decides where waystones, delves,
   camps, chests and runes stand.
   ============================================================ */

import { SHEET, onSheet, islandAt, along, toLine, Shape, COAST, OLD_WOOD, RANGES, OMETHI, STONE_ROAD } from './atlas.js';

/* ---------------- 2D simplex noise ---------------- */
const GRAD = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
const F2 = 0.5 * (Math.sqrt(3) - 1);
const G2 = (3 - Math.sqrt(3)) / 6;

export function makeNoise(seed) {
  const p = new Uint8Array(512);
  let s = seed >>> 0 || 1;
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const perm = new Uint8Array(256);
  for (let i = 0; i < 256; i++) perm[i] = i;
  for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
  for (let i = 0; i < 512; i++) p[i] = perm[i & 255];

  return function noise2(xin, yin) {
    const s0 = (xin + yin) * F2;
    let i = Math.floor(xin + s0), j = Math.floor(yin + s0);
    const t0 = (i + j) * G2;
    const x0 = xin - (i - t0), y0 = yin - (j - t0);
    let i1, j1;
    if (x0 > y0) { i1 = 1; j1 = 0; } else { i1 = 0; j1 = 1; }
    const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2;
    const x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
    const ii = i & 255, jj = j & 255;
    let n0 = 0, n1 = 0, n2 = 0;
    let t = 0.5 - x0 * x0 - y0 * y0;
    if (t > 0) { t *= t; const g = GRAD[p[ii + p[jj]] & 7]; n0 = t * t * (g[0] * x0 + g[1] * y0); }
    t = 0.5 - x1 * x1 - y1 * y1;
    if (t > 0) { t *= t; const g = GRAD[p[ii + i1 + p[jj + j1]] & 7]; n1 = t * t * (g[0] * x1 + g[1] * y1); }
    t = 0.5 - x2 * x2 - y2 * y2;
    if (t > 0) { t *= t; const g = GRAD[p[ii + 1 + p[jj + 1]] & 7]; n2 = t * t * (g[0] * x2 + g[1] * y2); }
    return 70 * (n0 + n1 + n2);
  };
}

/* inn hash for deterministic scatter — same world every session */
/* Every hash and every noise field is folded against this, so changing it
   moves the coastline, the hills and every landmark that sits on them. */
let SEED = 20261204;

/* the baked, eroded land — declared up here because reseed() clears it */
let FIELD = null;      // eroded heights
let FLIGHT = null;      // the two ends of each of Severen's stairs, see flightEnds
let FLOW = null;       // how much water passes through each cell
let FLOW_MAX = 1;
let ROADW = null;      // 0..255 — how much a cell belongs to the graded road
let SHORE = null;      // metres in from the water, below zero out in it
let OAK = null;        // where the great oak in the Eld stands, see `oakSite`
let SURVEYS = null;    // the surveyed height of the road and the lane, station by station

export function hash2(x, y, salt = 0) {
  let h = (x | 0) * 374761393 + (y | 0) * 668265263 + (salt | 0) * 2246822519
        + Math.imul(SEED, 2654435761);
  h = (h ^ (h >>> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/* ============================================================
   World constants
   ============================================================ */
export const WORLD = {
  seed: SEED,
  // half the sheet, east to west and north to south, in metres
  halfX: SHEET.w * SHEET.scale / 2, halfZ: SHEET.h * SHEET.scale / 2,
  /* Where the water is.

     Everything reads this one number: the sheet, the biome, the map,
     and whether you are swimming. The sea, the lakes and the Omethi all
     lie at it. */
  seaLevel: 0.9,
  /* There was a `maxHeight: 260` here. Nothing read it — its only
     occurrence in the repository was its own definition — and it was
     untrue on every seed measured: the baked field tops out at 303.5,
     321.4, 330.8 and 348.8 m on the four tried. A number that varies
     by fifty metres with the dice cannot be a constant, and one that
     nothing enforces is a wrong comment with a colon in it. */
};

let n1, n2, n3, n4;

/** Point the whole world generator at a different number. Everything that
    reads the land — heights, biomes, POI placement — goes through these. */
export function reseed(seed) {
  SEED = (seed >>> 0) || 1;
  FIELD = null; FLOW = null; ROADW = null; SHORE = null; SURVEYS = null; FLIGHT = null; OAK = null;
  WORLD.seed = SEED;
  n1 = makeNoise(SEED);
  n2 = makeNoise(SEED ^ 0x9e3779b9);
  n3 = makeNoise(SEED ^ 0x85ebca6b);
  n4 = makeNoise(SEED ^ 0xc2b2ae35);
}
reseed(SEED);

/** A fresh number for a new file, so no two travellers walk the same land. */
export function randomSeed() {
  return (Math.random() * 0xffffffff) >>> 0;
}

function fbm(fn, x, y, oct, freq, gain = 0.5, lac = 2.03) {
  let a = 1, f = freq, sum = 0, norm = 0;
  for (let i = 0; i < oct; i++) { sum += a * fn(x * f, y * f); norm += a; a *= gain; f *= lac; }
  return sum / norm;
}
function ridged(fn, x, y, oct, freq) {
  let a = 1, f = freq, sum = 0, norm = 0;
  for (let i = 0; i < oct; i++) {
    const v = 1 - Math.abs(fn(x * f, y * f));
    sum += a * v * v; norm += a; a *= 0.5; f *= 2.07;
  }
  return sum / norm;
}
const TAU = Math.PI * 2;
const smooth = (a, b, t) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); };

/* ---- fixed landmarks the terrain bends around ---- */
/* ============================================================
   THE FOUR CORNERS, AS THE BOOKS DRAW IT

   The land is the map in the front of the book, plotted in `atlas.js`:
   its coast, islands, lakes, ranges and forest, and the places marked on
   it. The sheet is 8.4 km across here and 5.7 down, so a kilometre of
   game stands for something like a hundred of world.

   Six places in the game are not marked on that map and have been put
   where the books talk about them: Trebon, Levinshir, Haert, Severen,
   Newarre, and the hill you start on. And three marks stand so close on
   the page that the things themselves would overlap: the University is
   moved 190 m west of its dot and into line with the road, Imre 80 m
   north-east, off the road, and Tarbean 150 m south-east, so that the river and its bridge have room between them.

   North is -z, east is +x, which is the handedness the compass and
   the minimap arrow already use.
   ============================================================ */
/* The University and its Archives, `tall` metres to the roof. It lies in the
   country behind the canyon, low enough that the bridge hides it from the
   road until you reach the crest. For the same reason it stands exactly in
   line with the road.

   The town grew up round it, so there is one floor for both: level to `flat`
   from `mid`, which is a little behind the Archives, because the road comes
   down off the rim of the canyon in front and needs the room. `yaw` is the way
   to the bridge, and the plan of the town looks along it. */
export const UNIVERSITY = (() => {
  const p = onSheet(496, along(496)), q = onSheet(497, along(497)), yaw = Math.atan2(q.x - p.x, q.z - p.z);
  const c = Math.cos(yaw), s = Math.sin(yaw), [u, v] = [12, -22];
  return { ...p, yaw, mid: { x: p.x + u * c + v * s, z: p.z - u * s + v * c }, top: 14, flat: 108, foot: 200, tall: 41 };
})();
/* Where the University stops and its town begins, in the plan's own metres:
   round the halls, the Archives and the square, and between the backs of the
   houses. No shop or inn is inside it. Nobody carries a weapon in here. */
export const CAMPUS = [[-29.5, 49], [10, 49], [13, 28], [44, 24.3], [56, 23], [58, 12], [73, 8.4], [73.5, -26], [72, -40], [77, -52], [81, -72], [74, -90], [58, -95],
  [-14, -96], [-35, -88], [-50, -72], [-51, -58], [-50.5, -45], [-51, -36], [-57, -33], [-57, -6], [-41, -4], [-41, 24], [-29.5, 27]];
/** Is this place in the plan of the University on its own ground? */
export function inCampus(u, v) {
  let is = false;
  for (let i = 0, j = CAMPUS.length - 1; i < CAMPUS.length; j = i++) {
    const [a, b] = CAMPUS[i], [c, d] = CAMPUS[j];
    if (b > v !== d > v && u < a + (c - a) * (v - b) / (d - b)) is = !is;
  }
  return is;
}
/** The same, asked with a place on the map. */
export function onCampus(x, z) {
  const c = Math.cos(UNIVERSITY.yaw), s = Math.sin(UNIVERSITY.yaw), dx = x - UNIVERSITY.x, dz = z - UNIVERSITY.z;
  return inCampus(dx * c - dz * s, dx * s + dz * c);
}
export const IMRE = onSheet(575, along(575) - 15);         // across the Omethi from it, on the north side of the road
export const PLATEAU = { ...onSheet(652, 776), r: 100, top: 44 };   // the hill below Imre, where you start
/** On the brow of it, looking across the canyon at the University. */
/* Trebon is not on the photo of the map; its place was put to J and approved.
   It lies in a bowl of wooded hills, `stone` is the bare knoll its greystones
   stand on, `farm` is Barrow Hill with what is left of the Mauthens' on it, and
   `fields` are the patches of wheat between the trees: x, z, and half across
   each way. Everything is in metres from the middle of the town. */
export const TREBON = (() => {
  const p = onSheet(470, 640), x = p.x + 110, z = p.z + 75, off = (u, v) => ({ x: x + u, z: z + v });
  return { x, z, stone: off(-140, -145), farm: off(-240, 25), wide: 390,
    fields: [[-128, 66, 30, 20], [52, 186, 25, 20], [-308, 84, 27, 21]] };
})();
/** The asylum in the woods north of the University, `yaw` looking back at it
    and the gate `gate` metres that way from the middle of the grounds. */
export const HAVEN = (() => {
  const { x, z } = UNIVERSITY.mid;
  return { x: x - 230, z: z - 185, yaw: Math.atan2(230, 185), gate: 41 };
})();
/* The two small places of the east. Neither is on the photo of the map, and
   where they stand was put to J and approved. Levinshir is one dirt road with
   houses down both sides. Haert is what the second book says of it: low stone
   buildings a long way apart, most of them dug into the hill behind them. North
   is downhill there and the Stormwal is at its back, so a door looks north.
   `homes` are [across, up the hill, the way it looks, wide, deep, what it is],
   in metres from the middle, and the hill is heaped up behind each that has a
   `bank`. `tree` is the hollow the sword tree stands in, and `way` the side of
   it that is open. */
export const LEVINSHIR = (() => { const p = onSheet(1420, 690); return { x: p.x - 140, z: p.z, stone: { x: p.x - 45, z: p.z } }; })();
export const HAERT = (() => {
  const p = onSheet(1610, 200), x = p.x, z = p.z + 60, N = Math.PI;
  const homes = [
    [4, 4, N, 17, 8.5, 'school'], [-11.5, -7.5, N / 2, 10, 6.5, 'hall'], [20, -6.5, -N / 2, 10, 6.5, 'hall'], [25, 9, N, 8, 6, 'hall'],
    [-38, -40, 2.7, 18, 9, 'baths'], [47, -36, 3.4, 7.5, 6.5, 'smith'],
    [-64, -18, 2.4, 7.5, 5.6], [-62, -56, 2.9, 7.0, 5.4], [-20, -62, 3.3, 8.0, 5.8], [5, -46, 3.1, 7.2, 5.4], [23, -65, 2.9, 7.6, 5.6],
    [54, -62, 3.5, 7.0, 5.4], [66, -20, 3.8, 7.4, 5.6], [44, -9, 3.4, 7.0, 5.4], [64, 10, 3.7, 7.8, 5.6], [40, 24, 3.3, 7.2, 5.4],
    [63, 40, 3.5, 7.0, 5.6], [17, 34, 3.0, 7.6, 5.6], [37, 58, 3.2, 7.2, 5.4], [7, 60, 3.3, 7.8, 5.6], [-34, -13, 2.8, 7.0, 5.4],
  ].map(([u, v, yaw, w, d, kind = 'home']) => ({ u, v, yaw, w, d, kind, bank: kind === 'school' || kind === 'hall' ? 0 : 3 }));
  return { x, z, stone: { x: x - 40, z: z - 84 }, homes, tree: { u: -44, v: 36, r: 17, way: 2.4 },
    yard: { u: 4, v: -8.6, w: 19.2, d: 12.8 }, parks: [[-8, -33, 4.2], [30, -37, 3.8], [28, 40, 4.0]] };        // [across, down, how big round]
})();
/** Where (x, z) is from a house in Haert: [across its front, out from the middle of it]. */
export const fromHome = (q, u, v) => { const c = Math.cos(q.yaw), s = Math.sin(q.yaw), a = u - q.u, b = v - q.v; return [a * c - b * s, a * s + b * c]; };
export const START = { x: PLATEAU.x - 88, z: PLATEAU.z - 34, yaw: -1.2 };

/* ============================================================
   Height field

   rawHeight() is the analytic field: the coast, the ranges, rolling
   detail. It is only ever the starting point. The land the player
   actually walks is baked once into a grid and then eroded, because
   water and gravity are what turn noise into landforms.
   ============================================================ */
/** The larger of two heights, with the corner between them rounded off. */
const blendMax = (a, b, k) => {
  const t = Math.max(0, k - Math.abs(a - b)) / k;
  return Math.max(a, b) + t * t * k * 0.25;
};

let LAND = null, WOOD = null;       // the two shapes, worked out once and kept

/* Where the jagged edge has to hold still: [u, v, radius, how much of it is
   left]. Narrow water closes up if its two banks are bent by different
   amounts, and the bridge has to find the river where it was drawn. */
const STILL = [[551, 737, 34, 0.1], [548, 806, 50, 0.35], [600, 867, 60, 0.4], [1200, 45, 90, 0.4],
  [780, 300, 70, 0.4], [1020, 930, 100, 0.4], [355, 1065, 36, 0.4], [682, 987, 28, 0.4]];
const RIVER = 17 / SHEET.scale;                  // half the width of the Omethi

/** Metres in from the nearest water; below zero, metres out into it. */
export function shoreAt(x, z) {
  if (!LAND) LAND = new Shape(COAST);
  let u = x / SHEET.scale + SHEET.w / 2, v = z / SHEET.scale + SHEET.h / 2;
  let d = LAND.in(u, v);
  const river = u > 505 && u < 725 && v > 585 && v < 805;
  const near = river ? 1 : smooth(44, 24, Math.abs(d));       // no use bending what is nowhere near
  if (near > 0) {
    let k = near;
    for (const [a, b, r, left] of STILL) k *= 1 - (1 - left) * smooth(r, r * 0.6, Math.hypot(u - a, v - b));
    const bend = (fn, s) => fn(u * 0.021 + s, v * 0.021) * 7 + fn(u * 0.047, v * 0.047 + s) * 5
      + fn(u * 0.1 + s, v * 0.1 - s) * 3.2 + fn(u * 0.18, v * 0.18 - s) * 1.6;
    u += bend(n1, 17) * k; v += bend(n2, 53) * k;
    d = LAND.in(u, v);
    if (river) d = Math.min(d, toLine(OMETHI, u, v) - RIVER);
  }
  return d * SHEET.scale;
}

/* How much rock stands here, from the ranges as they are drawn: `rock` is 1
   along a crest and `foot` reaches out over the country in front of it. The
   line is bent before it is measured, or a range has ruled edges. They go
   in before the towns, so a town is levelled into the foothills. */
const REACH = RANGES.map(({ half, line }) => {
  const r = half + 55, us = line.map(p => p[0]), vs = line.map(p => p[1]);
  return { half, line, box: [Math.min(...us) - r, Math.max(...us) + r, Math.min(...vs) - r, Math.max(...vs) + r] };
});
function mountains(x, z) {
  const u = x / SHEET.scale + SHEET.w / 2 + fbm(n1, x, z, 3, 0.0017) * 22;
  const v = z / SHEET.scale + SHEET.h / 2 + fbm(n4, x, z, 3, 0.0017) * 22;
  let rock = 0, foot = 0;
  for (const { half, line, box } of REACH) {
    if (u < box[0] || u > box[1] || v < box[2] || v > box[3]) continue;
    const d = toLine(line, u, v), high = Math.min(1, 0.42 + half / 130);
    rock = Math.max(rock, smooth(half, half * 0.1, d) * high);
    foot = Math.max(foot, smooth(half + 55, half * 0.5, d) * high);
  }
  return { rock, foot };
}

/** The sea floor `out` metres from the shore: a hand deep at the tideline
    and shelving away, which is what gives the water its colour. */
const seabed = out => WORLD.seaLevel - 0.35 - 26 * smooth(0, 460, out) - 2.4 * smooth(2, 16, out);

function rawHeight(x, z, d = shoreAt(x, z)) {
  if (d <= 0) return seabed(-d);

  /* Up off the beach, then a country that rises inland. Some of the coast
     stands up in cliffs. */
  const inland = smooth(20, 700, d);
  const cliff = smooth(0.12, 0.5, fbm(n2, x, z, 2, 0.0021)) * smooth(5, 34, d);
  let h = WORLD.seaLevel + 0.4 + 4.4 * (1 - Math.exp(-d / 24)) + cliff * 11;
  const swell = fbm(n1, x, z, 4, 0.00085) * 0.5 + 0.5;
  h += inland * (6 + 62 * swell * swell);

  // rolling detail
  h += fbm(n3, x, z, 4, 0.0036) * 15 * smooth(24, 260, d);
  h += fbm(n4, x, z, 3, 0.019) * 2.6 * smooth(6, 70, d);

  const { rock, foot } = mountains(x, z);
  if (foot > 0) {
    const dry = smooth(0, 150, d);
    h = blendMax(h, 4 + foot * dry * (46 + fbm(n3, x, z, 4, 0.0052) * 18), 26);
    // the range itself is added to that ground, not laid over it
    if (rock > 0) h = blendMax(h, 26 * foot * dry + 262 * rock * dry * (0.42 + ridged(n3, x, z, 5, 0.0026) * 0.85), 30);
  }
  return levelled(x, z, Math.max(WORLD.seaLevel + 0.35, h), d);
}

/** The canyon the Omethi has cut below its lake. The country either side of
    the bridge stands up to the height of its deck, and the river runs in a
    slot through it: a wall, a broken ledge, and a second wall to the rim. The
    line of the rock wanders, except under the bridge, which has to meet it. */
function gorge(x, z, h, d) {
  const dx = x - BRIDGE.x, dz = z - BRIDGE.z;
  const q = Math.hypot(dx / (dx > 0 ? 330 : 300), dz / (dz < 0 ? 330 : 190));
  if (q >= 1) return h;
  const wild = smooth(20, 70, Math.hypot(dx, dz));
  const e = d + (fbm(n2, x, z, 3, 0.022) * 9 - 1) * wild * smooth(0, 8, d);
  const wall = 0.62 * smooth(0, 10, e) + 0.38 * smooth(11, 20, e);
  const rim = BRIDGE.deck + fbm(n3, x, z, 3, 0.012) * 5 * wild;
  return Math.max(h, rim * smooth(1, 0.4, q) * wall);
}

/** The country round Trebon: a ring of low hills with the town in the bottom,
    Barrow Hill, and the knoll. */
function trebonHills(x, z, h, d) {
  const T = TREBON, dx = x - T.x, dz = z - T.z, out = Math.hypot(dx, dz);
  if (out > T.wide || T.floor === undefined) return h;
  // the rim. Only ever raises, and lets the tracks out where they go
  const way = smooth(5, 30, trackDist(x, z)) * 0.75 + 0.25;
  const rim = smooth(80, 122, out) * smooth(196, 140, out) * smooth(0, 60, d) * way;
  if (rim > 0) h = Math.max(h, T.floor + rim * (11 + fbm(n3, x, z, 2, 0.013) * 6));
  // two hills, each a level top on what was there. Asked for twice, as the University's is
  const hill = (p, top, flat, foot, lumps) => {
    const q = Math.hypot(x - p.x, z - p.z) + fbm(n2, x, z, 2, 0.02) * 9 * smooth(flat, flat + 14, Math.hypot(x - p.x, z - p.z));
    if (q > foot) return;
    const w = 1 - Math.sqrt(1 - smooth(foot, flat, q));
    let up = top;
    for (const [u, v, r, tall] of lumps) up += tall * smooth(r, 0, Math.hypot(x - p.x - u, z - p.z - v));
    h = h * (1 - w) + up * w;
  };
  hill(T.farm, T.barrow, 27, 82, BARROWS);
  hill(T.stone, T.knoll, 10, 52, []);
  return h;
}
/* The mounds that give Barrow Hill its name: across, along, how wide, how high. */
const BARROWS = [[-31, -14, 11, 2.4], [-27, 17, 10, 2.0], [4, -35, 12, 2.6], [31, -20, 10, 2.0], [24, 29, 9, 1.8]];

/** The places that are flat, or a hill, because somebody has to stand there. */
function levelled(x, z, h, d) {
  h = gorge(x, z, h, d);
  const by = (p, r) => Math.abs(x - p.x) < r && Math.abs(z - p.z) < r;
  const pd = by(PLATEAU, PLATEAU.r + 110) ? Math.hypot(x - PLATEAU.x, z - PLATEAU.z) : Infinity;
  if (pd < PLATEAU.r + 110) {
    const top = smooth(PLATEAU.r + 110, PLATEAU.r - 20, pd);
    h = h * (1 - top) + (PLATEAU.top + fbm(n4, x, z, 3, 0.006) * 3) * top;
  }
  for (const t of TOWNS) {
    if (t.base === undefined || t.mid || !by(t, t.r * 1.3 + 70)) continue;       // the University's is levelled below
    const td = townEdge(t, x, z);
    if (td < 70) {
      const flat = smooth(60, -t.r * 0.35, td);
      // a lawn goes down from its house to its gate
      const fall = t.lawn ? t.lawn * smooth(4, 58, (x - t.x) * Math.sin(t.faces) + (z - t.z) * Math.cos(t.faces)) : 0;
      h = h * (1 - flat) + (t.base - fall) * flat;
    }
  }
  const U = UNIVERSITY, cd = by(U.mid, U.foot) ? Math.hypot(x - U.mid.x, z - U.mid.z) : Infinity;
  if (cd < U.foot) {
    // asked for twice, before the rain and after it: two halves of one slope
    const hill = 1 - Math.sqrt(1 - smooth(U.foot, U.flat, cd));
    h = h * (1 - hill) + U.top * hill;
  }
  return trebonHills(x, z, h, d);
}

/* ============================================================
   The baked, eroded field
   ============================================================ */
const GRID_W = 2048, GRID_STEP = WORLD.halfX * 2 / (GRID_W - 1);     // cells across, and metres to a cell
const GRID_H = Math.ceil(WORLD.halfZ * 2 / GRID_STEP) + 1;
const X0 = -WORLD.halfX, Z0 = -(GRID_H - 1) * GRID_STEP / 2;         // its top left corner

/** Re-impose what has to be there whatever the water did: the flat places,
    and the coast where it was drawn. `d` is metres in from the shore. */
function carveLandmarks(x, z, h, d) {
  h = levelled(x, z, h, d);

  /* The ring in the Eld stands on dry ground. Only ever raises. */
  const rd = Math.hypot(x - FAE_RING.x, z - FAE_RING.z);
  if (rd < 70) h = Math.max(h, 5 * smooth(70, 22, rd));

  /* The rain fills bays and cuts pits, and neither is on the map. So the
     water is where the map has water and nowhere else. */
  return d > 0 ? Math.max(h, WORLD.seaLevel + 0.35 + Math.min(0.5, d * 0.03)) : Math.min(h, seabed(-d));
}

/* The lightning tree's hill and the brook cut into the far side of it. After the
   rain, like the docks, so that the rest of the world is where it was. The field
   has a cell every four metres, so the bed is wider than the water in it. */
function raiseTree(f) {
  const T = LIGHTNING, R = 52;
  let sum = 0;
  for (let i = 0; i < 24; i++) sum += sampleField(f, T.x + Math.cos(i * TAU / 24) * (i & 1 ? 30 : 14), T.z + Math.sin(i * TAU / 24) * (i & 1 ? 30 : 14));
  T.level = Math.max(4, sum / 24);
  for (let j = Math.floor((T.z - R - Z0) / GRID_STEP); j <= (T.z + R - Z0) / GRID_STEP; j++) {
    for (let i = Math.floor((T.x - R - X0) / GRID_STEP); i <= (T.x + R - X0) / GRID_STEP; i++) {
      const u = X0 + i * GRID_STEP - T.x, v = Z0 + j * GRID_STEP - T.z, d = Math.hypot(u, v), k = j * GRID_W + i, flat = smooth(R, 36, d);
      if (!flat) continue;
      let h = T.level + T.high * smooth(24, 3, d);
      const cut = smooth(6.4, 2.6, Math.abs(v - brookLine(u))) * smooth(T.reach + 4, T.reach - 3, Math.abs(u));
      h += (brookTop(u) - 0.6 - h) * cut;
      f[k] += (h - f[k]) * flat;
      ROADW[k] = Math.max(ROADW[k], flat * 200 | 0);
    }
  }
}

/* Levinshir and Haert are laid after the rain as well, so that no drop falls
   anywhere new. The ground under each is made one even slope, as near to the lie
   of the land as `lean` allows, and runs out into what was there. */
function settle(f, shore, flow) {
  for (const t of TOWNS) {
    if (!t.lean) continue;
    const A = t.r * t.hw, B = t.r * t.hd, OUT = 60;
    let n = 0, mean = 0, su = 0, sv = 0, uu = 0, vv = 0;
    for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) {
      const u = i / 6 * A, v = j / 6 * B, h = sampleField(f, t.x + u, t.z + v);
      n++; mean += h; su += u * h; sv += v * h; uu += u * u; vv += v * v;
    }
    const [[u0, u1], [v0, v1]] = t.lean, gu = Math.max(u0, Math.min(u1, su / uu)), gv = Math.max(v0, Math.min(v1, sv / vv));
    const lie = t.lie = { gu, gv, level: Math.max(mean / n, 6 + Math.abs(gu) * A + Math.abs(gv) * B) };
    const plane = (u, v) => lie.level + gu * u + gv * v;
    for (let j = Math.floor((t.z - B - OUT - Z0) / GRID_STEP); j <= (t.z + B + OUT - Z0) / GRID_STEP; j++) {
      for (let i = Math.floor((t.x - A - OUT - X0) / GRID_STEP); i <= (t.x + A + OUT - X0) / GRID_STEP; i++) {
        if (i < 0 || j < 0 || i >= GRID_W || j >= GRID_H) continue;
        const x = X0 + i * GRID_STEP, z = Z0 + j * GRID_STEP, k = j * GRID_W + i, w = smooth(OUT, 0, townEdge(t, x, z)) * smooth(2, 26, shore[k]);
        if (!w) continue;
        const u = x - t.x, v = z - t.z, h = t.name === 'HAERT' ? haertGround(u, v, plane) : plane(u, v);
        f[k] += (h - f[k]) * w;
        flow[k] *= 1 - w;
        ROADW[k] = Math.max(ROADW[k], w * 190 | 0);
      }
    }
  }
}
/* The hill at Haert: level at each door, heaped up behind each house, and a
   hollow with a bank round it for the sword tree. */
function haertGround(u, v, plane) {
  const T = HAERT.tree, r = Math.hypot(u - T.u, v - T.v), near = HAERT.homes.filter(q => Math.abs(u - q.u) < 34 && Math.abs(v - q.v) < 34).map(q => [q, ...fromHome(q, u, v)]);
  let up = 0;
  for (const [q, a, b] of near) if (q.bank) up = Math.max(up, q.bank * smooth(1 - q.d / 2, -3.5 - q.d / 2, b) * smooth(-19 - q.d / 2, -8 - q.d / 2, b) * smooth(q.w / 2 + 9, q.w / 2 + 1, Math.abs(a)));
  if (r < T.r + 16) {
    const turn = Math.atan2(u - T.u, v - T.v) - T.way, shut = smooth(0.95, 0.3, Math.cos(turn));
    up += 3.4 * smooth(T.r - 2, T.r + 5, r) * smooth(T.r + 16, T.r + 7, r) * shut - 3.0 * smooth(T.r, T.r - 9, r);
  }
  let h = plane(u, v) + up;
  for (const [q, a, b] of near) {
    const w = smooth(-3 - q.d / 2, 1 - q.d / 2, b) * smooth(q.d / 2 + 7, q.d / 2 + 2.5, b) * smooth(q.w / 2 + 5, q.w / 2 + 1.5, Math.abs(a));
    if (w) h += (plane(q.u + Math.sin(q.yaw) * (q.d / 2 + 1), q.v + Math.cos(q.yaw) * (q.d / 2 + 1)) - h) * w;
  }
  return h;
}

/* The docks go in after the rain, and not before it: one more metre of dry land
   and every drop in the world would fall somewhere else. Gives the cells
   that were made up, and how much. */
function layQuay(f, shore) {
  const D = DOCKS, R = 90, made = [];
  for (let j = Math.floor((D.z - R - Z0) / GRID_STEP); j <= (D.z + R - Z0) / GRID_STEP; j++) {
    for (let i = Math.floor((D.x - R - X0) / GRID_STEP); i <= (D.x + R - X0) / GRID_STEP; i++) {
      const x = X0 + i * GRID_STEP, z = Z0 + j * GRID_STEP, k = j * GRID_W + i, d = quayShore(x, z, shore[k]);
      if (d < 0 && d < shore[k]) f[k] = Math.min(f[k], seabed(-d));
      shore[k] = d;
      const w = quayGround(x, z, d);
      if (w > 0) { f[k] += (D.top - f[k]) * w; made.push([k, w]); }
    }
  }
  return made;
}

/** Bake the analytic field, then run water and gravity over it. */
/** 0 on turf, 1 in the bare bed of a gully. The line is bent and its edge
    broken up, because water on a real hillside goes round things the
    height field is too coarse to hold. */
export function washAt(x, z) {
  const bx = fbm(n1, x + 311, z - 97, 2, 0.022) * 13, bz = fbm(n3, x - 173, z + 251, 2, 0.022) * 13;
  const flow = flowAt(x + bx, z + bz);
  if (flow < 0.46) return 0;
  return Math.max(0, Math.min(1, (flow - 0.67 + fbm(n4, x, z, 2, 0.09) * 0.22) / 0.2));
}

export async function bakeTerrain(hydraulic, thermal, flowMap, onStep) {
  const tick = onStep || (() => {});
  const breathe = () => new Promise(r => setTimeout(r, 0));
  const f = new Float32Array(GRID_W * GRID_H), shore = new Float32Array(GRID_W * GRID_H);
  /* A new seed is a new land: the height a town is levelled to is taken from
     the ground it stands on, before there is a town in it. */
  for (const t of TOWNS) delete t.base;
  delete TREBON.floor;               // the ground as it was before any of this
  for (const t of TOWNS) {
    let sum = 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) sum += rawHeight(t.x + a * t.r * 0.7, t.z + b * t.r * 0.7);
    t.level = t.mid ? UNIVERSITY.top : Math.max(6, Math.min(t.highest ?? Infinity, sum / 9));
  }
  for (const t of TOWNS) if (!t.lean) t.base = t.level;
  {
    const T = TREBON, mean = (p, r) => { let q = 0; for (let i = 0; i < 12; i++) q += rawHeight(p.x + Math.sin(i * TAU / 12) * r, p.z + Math.cos(i * TAU / 12) * r); return q / 12; };
    const barrow = mean(T.farm, 45) + 13, knoll = mean(T.stone, 30) + 9;
    Object.assign(T, { floor: TOWNS.find(t => t.name === 'TREBON').base, barrow, knoll });
  }

  tick('laying down the bedrock');
  let dry = 0;
  for (let j = 0; j < GRID_H; j++) {
    const z = Z0 + j * GRID_STEP;
    for (let i = 0; i < GRID_W; i++) {
      const x = X0 + i * GRID_STEP, k = j * GRID_W + i;
      shore[k] = shoreAt(x, z);
      f[k] = rawHeight(x, z, shore[k]);
      if (shore[k] > 0) dry++;
    }
    if (j % 200 === 199) await breathe();
  }
  await breathe();

  // run the rain in slices so the loading bar keeps moving and the tab
  // never looks hung. An eighth of a drop to every cell of land
  const SLICES = 12, PER = Math.round(dry * 0.122 / SLICES);
  const rand = mulberry(WORLD.seed ^ 0x51ed270b);
  for (let s = 0; s < SLICES; s++) {
    tick('letting the rain cut it');
    hydraulic(f, GRID_W, {
      droplets: PER, lifetime: 38, radius: 3.0, sea: WORLD.seaLevel,
      erodeRate: 0.34, depositRate: 0.28, capacityFactor: 3.6, rand,
    });
    await breathe();
  }

  tick('letting the slopes fall');
  thermal(f, GRID_W, { iterations: 9, talus: 0.70, rate: 0.5, cell: GRID_STEP * 0.22 });
  await breathe();

  // the flat places and the coast have to survive the weather
  for (let j = 0; j < GRID_H; j++) {
    const z = Z0 + j * GRID_STEP;
    for (let i = 0; i < GRID_W; i++) {
      const k = j * GRID_W + i;
      f[k] = carveLandmarks(X0 + i * GRID_STEP, z, f[k], shore[k]);
    }
  }
  const quay = layQuay(f, shore);
  SHORE = shore;

  // after the landmarks: read before them, a carved hill wore the streams
  // of the ground it replaced
  tick('finding where the water runs');
  const flow = flowMap(f, GRID_W);
  let fmax = 1;
  for (let i = 0; i < flow.length; i++) if (flow[i] > fmax) fmax = flow[i];

  tick('cutting the road through');
  gradeRoads(f);
  raiseTree(f);
  settle(f, shore, flow);
  for (const [k, w] of quay) ROADW[k] = Math.max(ROADW[k], w * 255 | 0);     // laid level, like a road
  await breathe();

  FIELD = f; FLOW = flow; FLOW_MAX = fmax;
  tick('the land has settled');
  FLIGHT = null;
}

/* ============================================================
   Levelling a building site

   A building on a hillside with a collar around it to hide the gap is a
   building with a buttress, and nothing in the world has one. What
   people actually do before they build is dig. So this cuts a flat pad
   into the baked field, the way `carveLandmarks` already levels the
   ground under a town, and the building's own foundation covers the few
   centimetres left over at the rim.

   The pad takes the **median** of the ground it covers, not the
   highest or the lowest, so the cut and the fill are about equal and
   the terrace reads as dug rather than as dropped on or sunk into.

   This has to run after `bakeTerrain`, because the sites are chosen
   from the eroded land, and after `gradeRoad`, because a pad beside
   the road must not lift the carriageway. Anything holding a height
   sampled before it is stale — `levelSites` hands back the new ones.
   ============================================================ */
export function levelSites(sites) {
  if (!FIELD) return;
  const samples = [];
  for (const site of sites) {
    const { x, z } = site;
    /* The flat has to be wider than the building, and not only because
       people clear ground around what they build. A cell of the field is
       four metres: a pad the size of a
       five-metre slab spans barely one of them, and bilinear sampling
       between a levelled cell and its un-levelled neighbour puts the
       slope straight back inside the footprint. Flat to 1.3x, blended
       out to 2.1x — enough cells to hold a level, and no more ground
       disturbed than someone clearing a site would actually turn. */
    const r = Math.max(2, site.r) * 1.3;
    const rim = r * 1.6;                  // where the pad has blended back

    // what is under it now, sampled on a disc
    samples.length = 0;
    for (let ring = 0; ring <= 3; ring++) {
      const rr = (ring / 3) * site.r;      // the building, not the terrace
      const steps = ring === 0 ? 1 : ring * 6;
      for (let a = 0; a < steps; a++) {
        const th = (a / steps) * Math.PI * 2;
        const h = sampleField(FIELD, x + Math.cos(th) * rr, z + Math.sin(th) * rr);
        if (h !== null) samples.push(h);
      }
    }
    if (!samples.length) continue;
    samples.sort((a, b) => a - b);
    const level = samples[samples.length >> 1];
    site.y = level;

    // cut and fill
    const i0 = Math.max(0, Math.floor((x - rim - X0) / GRID_STEP));
    const i1 = Math.min(GRID_W - 1, Math.ceil((x + rim - X0) / GRID_STEP));
    const j0 = Math.max(0, Math.floor((z - rim - Z0) / GRID_STEP));
    const j1 = Math.min(GRID_H - 1, Math.ceil((z + rim - Z0) / GRID_STEP));
    for (let j = j0; j <= j1; j++) {
      const gz = Z0 + j * GRID_STEP;
      for (let i = i0; i <= i1; i++) {
        const gx = X0 + i * GRID_STEP;
        const d = Math.hypot(gx - x, gz - z);
        if (d >= rim) continue;
        const w = smooth(rim, r, d);       // 1 on the pad, 0 at the rim
        const k = j * GRID_W + i;
        FIELD[k] = FIELD[k] * (1 - w) + level * w;
      }
    }
  }
  FLIGHT = null;
}

function mulberry(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleField(grid, x, z) {
  const fx = (x - X0) / GRID_STEP;
  const fz = (z - Z0) / GRID_STEP;
  if (fx < 0 || fz < 0 || fx >= GRID_W - 1 || fz >= GRID_H - 1) return null;
  const i = fx | 0, j = fz | 0;
  const tx = fx - i, tz = fz - j;
  const k = j * GRID_W + i;
  return grid[k] * (1 - tx) * (1 - tz) + grid[k + 1] * tx * (1 - tz)
       + grid[k + GRID_W] * (1 - tx) * tz + grid[k + GRID_W + 1] * tx * tz;
}

/* ============================================================
   Grading the Great Stone Road

   A road is not a stripe painted over whatever the water left. It is
   surveyed: the engineers pick a line, hold it to a grade a loaded cart
   can take, and then make the ground agree — cutting a notch through the
   spur, banking across the hollow. Laying the road over the absolute
   grade of the mountains, which is what it used to do, gives you a
   carriageway at forty degrees and a world that reads as painted-on.

   So: sample the eroded land along the centreline, smooth it into a
   surveyor's line, limit it to a walkable gradient, then blend the grid
   toward that line over a width that grows with the depth of the cut.
   Deep cuts therefore open out into a pass with real side slopes.
   ============================================================ */
const ROAD_GRADE = 0.085;     // the steepest rise a cart is asked to take
const ROAD_FILL_MAX = 11;     // metres of embankment before we stop banking
const STATION = 6;            // metres between survey points

/** Moving average of half-width r, clamped at the ends. */
function boxBlur(a, r) {
  const n = a.length;
  const pre = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) pre[i + 1] = pre[i] + a[i];
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const lo = Math.max(0, i - r), hi = Math.min(n - 1, i + r);
    out[i] = (pre[hi + 1] - pre[lo]) / (hi - lo + 1);
  }
  return out;
}

/* What a line of road is held to on its way: `y` at `s`, level for `r`
   metres either side: the length of the town, or its `front` if that is
   all it shows the road. Beyond that it may stray by no more than the grade,
   up or down. Clamping between two slopes of ROAD_GRADE cannot make a
   steeper one, so the grade still holds exactly. The fill cap does not: a
   town above its country is reached up a longer bank. */
function gradeRoads(f) {
  ROADW = new Uint8Array(GRID_W * GRID_H);
  const pins = ROADS.map(road => TOWNS.filter(t => t.meetsRoad === road.name)
    .map(t => ({ s: road.project(t.x, t.z).s, y: t.base, r: t.front ?? t.r })));
  // the bridge is flat, and both banks come up to it
  const [main, lane] = ROADS;
  pins[0].push({ s: BRIDGE.s, y: BRIDGE.deck, r: BRIDGE.half + 6, over: true });
  SURVEYS = [survey(f, main, pins[0])];
  // the lane leaves the road at whatever height the road is there
  const from = main.project(...lane.line[lane.line.length - 1]).s;
  pins[1].push({ s: lane.length, y: roadHeightAt(from), r: 8 });
  SURVEYS.push(survey(f, lane, pins[1]));
  SURVEYS.forEach((q, i) => dig(f, ROADS[i], q));
}

/** The height a road will sit at, all the way along, and how wide the works are. */
function survey(f, road, pins) {
  const n = Math.ceil(road.length / STATION) + 1;
  const ds = road.length / (n - 1);
  const ground = new Float32Array(n);   // what the water left
  const prof = new Float32Array(n);     // what the road will sit at

  for (let i = 0; i < n; i++) {
    const pt = road.at(i * ds);
    // average across the carriageway: one gully under the verge should
    // not decide the height of the road
    let sum = 0, c = 0;
    for (let k = -1; k <= 1; k++) {
      const h = sampleField(f, pt.x - pt.dz * k * 5, pt.z + pt.dx * k * 5);
      if (h !== null) { sum += h; c++; }
    }
    ground[i] = c ? sum / c : 20;
    prof[i] = ground[i];
  }

  /* The surveyor's line: a wide moving average, run three times, which
     carries a couple of hundred metres of context instead of the ten a
     neighbour-smoothing pass manages. Wider and the road loses its swells. */
  let line = prof;
  // a road that crosses on a bridge takes no notice of the drop beneath it
  for (const pin of pins) if (pin.over) for (let i = 0; i < n; i++) {
    if (Math.abs(i * ds - pin.s) <= pin.r) line[i] = ground[i] = pin.y;
  }
  for (let pass = 0; pass < 3; pass++) line = boxBlur(line, 7);
  prof.set(line);

  // an embankment is earth somebody had to carry up there: cap it
  for (let i = 0; i < n; i++) prof[i] = Math.min(prof[i], ground[i] + ROAD_FILL_MAX);

  /* Hold it to grade — exactly, in two sweeps. Each station may sit no
     higher than its neighbour plus one step, which is the whole of the
     rule; lowering only, so the cap above survives it and a spur is cut
     through rather than climbed. */
  const step = ROAD_GRADE * ds;
  for (let i = 1; i < n; i++) if (prof[i] > prof[i - 1] + step) prof[i] = prof[i - 1] + step;
  for (let i = n - 2; i >= 0; i--) if (prof[i] > prof[i + 1] + step) prof[i] = prof[i + 1] + step;

  for (const pin of pins) for (let i = 0; i < n; i++) {
    const slack = Math.max(0, Math.abs(i * ds - pin.s) - pin.r) * ROAD_GRADE;
    prof[i] = Math.max(pin.y - slack, Math.min(pin.y + slack, prof[i]));
  }

  /* How far the earthworks reach either side, measured per station so the
     width changes smoothly along the road instead of per cell. */
  const reach = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const depth = Math.abs(prof[i] - ground[i]);
    reach[i] = ROAD_EDGE + Math.min(130, 9 + depth * 1.9);
    // past the bridge the works run out toward the University as a ramp, not a bank
    if (road === MAIN) reach[i] += 40 * Math.max(0, 1 - i * ds / 40);
  }

  return { n, ds, prof, reach };
}

/** Bring the ground to the road. */
function dig(f, road, { n, ds, prof, reach }) {
  // widest the works ever get, so most of the grid can be skipped outright
  let far = 0;
  for (let i = 0; i < n; i++) if (reach[i] > far) far = reach[i];

  // a box around the whole route, so most of the grid is never projected
  let bx0 = Infinity, bx1 = -Infinity, bz0 = Infinity, bz1 = -Infinity;
  for (const [rx, rz] of road.line) {
    if (rx < bx0) bx0 = rx; if (rx > bx1) bx1 = rx;
    if (rz < bz0) bz0 = rz; if (rz > bz1) bz1 = rz;
  }
  bx0 -= far; bx1 += far; bz0 -= far; bz1 += far;

  for (let j = 0; j < GRID_H; j++) {
    const z = Z0 + j * GRID_STEP;
    if (z < bz0 || z > bz1) continue;
    for (let i = 0; i < GRID_W; i++) {
      const x = X0 + i * GRID_STEP, q = j * GRID_W + i;
      // water is crossed on a bridge and not on a bank
      if (x < bx0 || x > bx1 || SHORE[q] <= 0) continue;
      const near = road.project(x, z);
      if (near.dist > far) continue;
      if (road === MAIN && Math.abs(near.s - BRIDGE.s) < BRIDGE.half - 9) continue;   // stops under the abutment
      const k = near.s / ds;
      const a = Math.max(0, Math.min(n - 1, Math.floor(k)));
      const b = Math.min(n - 1, a + 1);
      const t = k - a;
      const target = prof[a] + (prof[b] - prof[a]) * t;
      const out = reach[a] + (reach[b] - reach[a]) * t;
      if (near.dist >= out) continue;
      const w = smooth(out, ROAD_EDGE, near.dist);
      f[q] = f[q] * (1 - w) + target * w;
      ROADW[q] = Math.max(ROADW[q], (w * 255) | 0);
    }
  }
}

/** How much of a cell is made road, 0..1 — used to keep detail noise off
    a surface that has been graded flat. */
function roadWeight(x, z) {
  if (!ROADW) return 0;
  const fx = (x - X0) / GRID_STEP, fz = (z - Z0) / GRID_STEP;
  if (fx < 0 || fz < 0 || fx >= GRID_W - 1 || fz >= GRID_H - 1) return 0;
  const i = fx | 0, j = fz | 0, tx = fx - i, tz = fz - j, k = j * GRID_W + i;
  return (ROADW[k] * (1 - tx) * (1 - tz) + ROADW[k + 1] * tx * (1 - tz)
    + ROADW[k + GRID_W] * (1 - tx) * tz + ROADW[k + GRID_W + 1] * tx * tz) / 255;
}

/** The baked land as it stands, for anything that wants it on the GPU. */
export function bakedField() {
  return { w: GRID_W, h: GRID_H, step: GRID_STEP, x0: X0, z0: Z0, data: FIELD, shore: SHORE };
}

/** The surveyed height of the carriageway `s` metres along the road. */
export function roadHeightAt(s) {
  if (!SURVEYS) return null;
  const { n, ds, prof } = SURVEYS[0];
  const k = Math.max(0, Math.min(n - 1, s / ds));
  const a = Math.floor(k), b = Math.min(n - 1, a + 1);
  return prof[a] + (prof[b] - prof[a]) * (k - a);
}

/* Severen is two cities with a cliff between them. The Sheer is two hundred feet
   of it, near enough upright inside the walls, and it fades into the hills on
   either side. The field cannot hold one, its cells are four metres wide, so
   it is worked out here, in the plan of the town: x across, z toward the gate.

   LINE is the edge of the cliff from west to east. The middle of it comes
   forward, and the Maer's house stands on that. RISE is the height, HALF where
   the walls of the town are and REAR its back. BACK is how far behind the edge the
   land is *drawn* going up, and WALK how far the paving up there lies over it.

   STAIRS are cut in the face to either side: `n` flights, each a strip `w` wide
   and each in front of the one above it, so that no flight is over another and the
   stair is a shape of the ground like any hill. `x` is where the first flight
   begins, `to` the far end of it, and LAND the length of a landing. LIFTS stand
   against the face between them and the Maer's rock. */
export const SHEER = {
  RISE: 60, BACK: 6.4, WALK: 0.11, HALF: 54, REAR: 62, LAND: 2.6,
  LINE: [[-54, -16], [-17, -16], [-17, 4], [-12, 9], [12, 9], [17, 4], [17, -16], [54, -16]],
  STAIRS: [{ x: -25, to: -52, n: 5, w: 2.4 }, { x: 52, to: 25, n: 5, w: 2.4 }],
  LIFTS: [{ kind: 'freight', x: -21, hw: 2.4, d: 4.6, speed: 3.6 }, { kind: 'horse', x: 21, hw: 1.7, d: 3.4, speed: 6 }],
};
let TIER = null;
function tierAt() {
  if (!TIER) {
    const t = TOWNS.find(q => q.tier), yaw = townGate(t).gateYaw;
    TIER = { x: t.x, z: t.z, c: Math.cos(yaw), s: Math.sin(yaw) };
  }
  return TIER;
}
/** Where a place in the world is in the plan of Severen, or null when it is far off. */
export function inSeveren(x, z) {
  const T = tierAt(), dx = x - T.x, dz = z - T.z;
  return Math.abs(dx) > 330 || Math.abs(dz) > 330 ? null : [dx * T.c - dz * T.s, dx * T.s + dz * T.c];
}
/* Beyond the walls nobody has dressed it and it wanders. */
const stray = px => { const o = Math.max(0, Math.abs(px) - SHEER.HALF); return smooth(0, 14, o) * (Math.sin(px * 0.13) * 2.6 + Math.sin(px * 0.31 + 1) * 1.2); };
/** Metres in from the edge of the Sheer, in the plan of the town: below zero at
    the foot of it. */
export function sheerIn(px, pz) {
  const L = SHEER.LINE, last = L.length - 1, z = pz - stray(px);
  let best = Infinity, edge = L[0][1];
  for (let i = 0; i < last; i++) {
    const ax = i ? L[i][0] : -1e4, az = L[i][1], bx = i + 1 < last ? L[i + 1][0] : 1e4, bz = L[i + 1][1], dx = bx - ax, dz = bz - az;
    const k = Math.max(0, Math.min(1, ((px - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(px - ax - dx * k, z - az - dz * k));
    if (dx > 0 && px >= ax && px < bx) edge = az + dz * (px - ax) / dx;
  }
  return z < edge ? best : -best;
}
function tierLift(x, z, back) {
  const q = inSeveren(x, z);
  if (!q) return 0;
  const S = SHEER, [px, pz] = q, out = Math.max(0, Math.abs(px) - S.HALF), rear = Math.max(0, -pz - S.REAR);
  if (pz > 30 || out > 190 || rear > 210) return 0;
  // the further out, the lower it is and the more it leans
  const d = sheerIn(px, pz) - back * smooth(6, 0, out) + 0.15 + out * 0.4, wide = 0.3 + Math.min(44, out * 0.8);
  return d <= 0 ? 0 : S.RISE * smooth(0, 1, d / wide) * smooth(190, 0, out) * smooth(210, 0, rear);
}

/** The height of the street at the foot of a stair and of the one at its head.
    The steps are cut between these two and nothing else, and a man on them walks
    the line over their noses: a stair was once built from a height read partway
    up it, stood a metre and a quarter proud of the slope he was walking, and
    swallowed him to the shoulders. */
export function flightEnds(i = 0) {
  if (!FLIGHT) {
    const T = tierAt(), S = SHEER, street = (px, pz) => groundAt(T.x + px * T.c + pz * T.s, T.z - px * T.s + pz * T.c), face = S.LINE[0][1];
    FLIGHT = S.STAIRS.map(q => {
      const way = Math.sign(q.to - q.x), top = q.n & 1 ? q.to - way * S.LAND / 2 : q.x + way * S.LAND / 2;
      return { foot: street(q.x + way * S.LAND / 2, face + q.n * q.w + 0.6), head: street(top, face - 0.6) + S.RISE + S.WALK };
    });
  }
  return FLIGHT[i];
}

/** How far up stair `q` a place in the plan is, from 0 at the foot to 1 at the
    head, or null off it. */
export function climbed(q, px, pz) {
  const S = SHEER, long = Math.abs(q.to - q.x), a = (px - q.x) * Math.sign(q.to - q.x), out = pz - S.LINE[0][1];
  if (a < 0 || a > long || out < 0 || out > q.n * q.w) return null;
  const k = q.n - 1 - Math.min(q.n - 1, Math.floor(out / q.w)), run = k & 1 ? long - a : a;       // which flight, counted from the bottom
  return (k + Math.max(0, Math.min(1, (run - S.LAND) / (long - 2 * S.LAND)))) / q.n;
}

/** The slope of a stair at (x, z), or null off them. */
export function flightAt(x, z) {
  const p = inSeveren(x, z);
  if (!p || Math.abs(p[1]) > 30) return null;
  for (let i = 0; i < SHEER.STAIRS.length; i++) {
    const k = climbed(SHEER.STAIRS[i], p[0], p[1]);
    if (k !== null) { const { foot, head } = flightEnds(i); return foot + (head - foot) * k; }
  }
  return null;
}

/* What a body feels of the ground beside the Sheer. Asked for in the usual way,
   a metre either side, the edge of a cliff is a hill nobody could walk along,
   and a man on the promenade would crawl. Inside the walls it is a wall. */
function besideSheer(x, z, e) {
  const p = inSeveren(x, z);
  if (!p || Math.abs(p[0]) > SHEER.HALF || p[1] > 14 || p[1] < -30) return null;
  const T = tierAt(), S = SHEER;
  for (const q of S.STAIRS) {
    const k = climbed(q, p[0], p[1]);
    if (k === null) continue;
    const flat = 1e-9, a = climbed(q, p[0] - 0.1, p[1]), b = climbed(q, p[0] + 0.1, p[1]), { foot, head } = flightEnds(S.STAIRS.indexOf(q));
    const g = a === null || b === null || Math.abs(b - a) < flat ? 0 : (b - a) * (head - foot) / 0.2, l = Math.hypot(g, 1);
    return { nx: -g * T.c / l, ny: 1 / l, nz: g * T.s / l, steep: 1 - 1 / l };
  }
  if (Math.abs(sheerIn(p[0], p[1])) > e * 1.5 + 0.5) return null;
  const nx = (groundAt(x - e, z) - groundAt(x + e, z)) / (2 * e), nz = (groundAt(x, z - e) - groundAt(x, z + e)) / (2 * e), l = Math.hypot(nx, 1, nz);
  return { nx: nx / l, ny: 1 / l, nz: nz / l, steep: 1 - 1 / l };
}

/** The ground the game runs on: eroded rock plus a breath of fine detail. */
export function heightAt(x, z) {
  if (FIELD) { const y = flightAt(x, z); if (y !== null) return y; }
  return groundAt(x, z) + (FIELD ? tierLift(x, z, 0) : 0);
}

function groundAt(x, z) {
  if (!FIELD) return rawHeight(x, z);
  let h = sampleField(FIELD, x, z);
  if (h === null) {
    // off the sheet nobody walks, but it can be seen: no step at the edge
    const ex = Math.max(X0, Math.min(-X0 - 0.01, x)), ez = Math.max(Z0, Math.min(-Z0 - 0.01, z));
    const k = smooth(0, 260, Math.hypot(x - ex, z - ez));
    return sampleField(FIELD, ex, ez) * (1 - k) + rawHeight(x, z) * k;
  }
  if (h < -12) return h;
  /* High-frequency relief the grid is too coarse to hold — but it has to
     die out at the waterline. Half a metre of jitter either side of zero
     re-cuts the coast into thousands of puddles after the water has
     already been resolved, which is exactly what it used to look like. */
  const nearSea = Math.min(1, Math.abs(h) / 2.2);
  // ...and off the road, which was graded flat on purpose
  const paved = 1 - roadWeight(x, z);
  return h + fbm(n4, x, z, 2, 0.055) * 0.5 * nearSea * nearSea * paved;
}

/* The land as it is drawn, which is the land as it is walked except along
   the foot of the Sheer. The mesh is a 2.4 m lattice: asked for a cliff
   it draws a bank three metres wide that comes out through the
   face of the rock. So the drawn step stands back behind it, and the town
   lays a stone walk over the difference. */
export function landAt(x, z) {
  return groundAt(x, z) + (FIELD ? tierLift(x, z, SHEER.BACK) : 0);
}

/** 0 at a ridge, 1 in a channel that carries real water. */
export function flowAt(x, z) {
  if (!FLOW) return 0;
  const v = sampleField(FLOW, x, z);
  if (v === null) return 0;
  return Math.min(1, Math.log(1 + v) / Math.log(1 + FLOW_MAX * 0.12));
}

/* finite-difference normal — cheap and smooth enough for shading and slopes */
export function slopeAt(x, z, e = 1.4) {
  const sheer = FIELD && besideSheer(x, z, e);
  if (sheer) return sheer;
  const hL = heightAt(x - e, z), hR = heightAt(x + e, z);
  const hD = heightAt(x, z - e), hU = heightAt(x, z + e);
  const nx = (hL - hR) / (2 * e), nz = (hD - hU) / (2 * e);
  const len = Math.hypot(nx, 1, nz);
  return { nx: nx / len, ny: 1 / len, nz: nz / len, steep: 1 - 1 / len };
}

/* ============================================================
   Biomes
   ============================================================ */
export const BIOME = {
  OCEAN: 0, BEACH: 1, FIELD: 2, FOREST: 3, HIGHLAND: 4, SNOW: 5, DESERT: 6, MARSH: 7, VOLCANO: 8,
};

/* ============================================================
   The nations

   A region mask, not a hope. Biomes used to be noise everywhere,
   which meant the Commonwealth came out desert on some seeds and
   Vintas came out tundra on others — the shape of the world changed
   with the dice. Each nation now nudges temperature and moisture
   toward what it is supposed to be, strongly at its heart and not at
   all past its edge, and the noise decides everything within that.

   `pull` is how hard it argues with the dice; `temp` and `moist` are
   what it argues for.
   ============================================================ */
export const NATION = {
  COMMONWEALTH: 'commonwealth', VINTAS: 'vintas', CEALD: 'ceald',
  ADEMRE: 'ademre', MODEG: 'modeg', YLL: 'yll',
  ATURAN: 'aturan', SMALL_KINGDOMS: 'small_kingdoms',
};

/* Ellipses round where each name is written on the map. Its borders are not
   drawn there, so how far each one reaches is this game's own guess. */
const nation = (id, u, v, ru, rv, pull, temp, moist) =>
  ({ id, ...onSheet(u, v), rx: ru * SHEET.scale, rz: rv * SHEET.scale, pull, temp, moist });
const NATIONS = [
  // temperate and green: the Commonwealth, Trebon to Tarbean
  nation(NATION.COMMONWEALTH, 470, 690, 430, 330, 0.8, 0.02, 0.14),
  // Ceald, up and to the left of it: drier, harder country
  nation(NATION.CEALD, 390, 280, 360, 300, 0.7, 0.08, -0.16),
  // the Aturan Empire takes the middle, with the road running the length of it
  nation(NATION.ATURAN, 1000, 540, 330, 350, 0.7, 0.08, 0.0),
  // Modeg, north and cold, over the top of the Eld
  nation(NATION.MODEG, 1340, 370, 330, 300, 0.7, -0.2, 0.05),
  // the Small Kingdoms: warm, wet, broken up, south of the Eld
  nation(NATION.SMALL_KINGDOMS, 1190, 850, 290, 190, 0.6, 0.16, 0.18),
  // Vintas is warmer and wetter still, down the south-east to the edge of the sheet
  nation(NATION.VINTAS, 1590, 960, 420, 400, 0.8, 0.16, 0.2),
  // Ademre, behind the northern arm of the Stormwal: high, cold and bare
  nation(NATION.ADEMRE, 1610, 170, 270, 290, 0.9, -0.26, -0.1),
  // Yll, across the Reft
  nation(NATION.YLL, 530, 1060, 270, 260, 0.8, 0.2, 0.3),
];

/** 1 at the heart of a nation, 0 at its edge and beyond. */
function nationWeight(n, x, z) {
  const dx = (x - n.x) / n.rx, dz = (z - n.z) / n.rz;
  return Math.max(0, 1 - Math.hypot(dx, dz));
}

/** Whose country this is, or null for the marches between them. */
export function nationAt(x, z) {
  let best = null, bw = 0.2;       // below this nobody really holds it
  for (const n of NATIONS) {
    const w = nationWeight(n, x, z);
    if (w > bw) { bw = w; best = n; }
  }
  return best ? best.id : null;
}

/* The green of each, over what the lie of the land has already made it: the
   grass and the ground under it both take this, or one shows through the other. */
const GREENS = {
  commonwealth: [1, 1, 1], ceald: [1.34, 1.05, 0.78], aturan: [1.10, 1.04, 0.80], modeg: [0.84, 0.94, 1.02],
  small_kingdoms: [0.88, 1.05, 0.78], vintas: [1.27, 1.05, 0.66], ademre: [1.22, 1.08, 1.05], yll: [0.72, 1.08, 0.80],
};

/* Whose plants grow here. Every place belongs to the country it is nearest to,
   the marches too, or the gaps between them would all look alike. */
const leaning = (x, z) => NATIONS.map(n => 1 - Math.hypot((x - n.x) / n.rx, (z - n.z) / n.rz));
/* Newarre is down in Vintas on this map, and it is a village of oaks and
   hedges in everybody's head. So the country round it is left as it was. */
const homely = (x, z) => { const t = TOWNS.find(q => q.name === 'NEWARRE'); return smooth(620, 380, Math.hypot(x - t.x, z - t.z)); };
/** The country a plant standing here belongs to, or 'eld'. Not a line on the
    ground: for a hundred metres or so either side, the two are mixed. */
export function floraAt(x, z) {
  const a = hash2(Math.round(x * 4), Math.round(z * 4), 1409);
  if (eldDepth(x, z) * 2.4 > a + 0.08) return 'eld';
  if (homely(x, z) > a) return NATION.COMMONWEALTH;
  const u = x + fbm(n2, x, z, 2, 0.004) * 140 + (a - 0.5) * 150, v = z + fbm(n4, x, z, 2, 0.004) * 140 + (hash2(Math.round(x * 4), Math.round(z * 4), 1423) - 0.5) * 150;
  let best = 0, most = -Infinity;
  leaning(u, v).forEach((w, i) => { if (w > most) { most = w; best = i; } });
  return NATIONS[best].id;
}
/** What the green of the place is multiplied by, turning slowly from one
    country's into the next. */
export function greenAt(x, z) {
  const near = leaning(x, z), most = Math.max(...near), home = homely(x, z), out = [0, 0, 0];
  let sum = 0;
  near.forEach((w, i) => {
    const k = Math.max(0, w - most + 0.14) * (1 - home) + (NATIONS[i].id === NATION.COMMONWEALTH ? home : 0);
    if (k > 0) { sum += k; for (let q = 0; q < 3; q++) out[q] += GREENS[NATIONS[i].id][q] * k; }
  });
  return out.map(q => q / sum);
}

export function climateAt(x, z) {
  let temp = fbm(n2, x + 9000, z - 4000, 3, 0.00044);
  let moist = fbm(n4, x - 6000, z + 7000, 3, 0.00058);
  for (const n of NATIONS) {
    const t = nationWeight(n, x, z);
    if (t <= 0) continue;
    const w = t * t * (3 - 2 * t) * n.pull;      // smoothstep, strongest at the heart
    temp += (n.temp - temp) * w * 0.75;
    moist += (n.moist - moist) * w * 0.75;
  }
  return { temp, moist };
}

/** How cold a place is, in metres up: a cold country counts as higher ground. */
export const frost = (h, temp) => h - Math.max(-0.3, Math.min(0.2, temp)) * 60;

/** How much of what falls on ground that cold is snow, 0 to 1, `cold` being
    how much of a winter it is. In summer that starts at 132 m; in the depth of
    winter it is snow down to the sea, in the warmest country there is. */
export function snowShare(frosty, cold) {
  const k = Math.max(0, Math.min(1, (frosty - 132 + cold * 190) / 24));
  return k * k * (3 - 2 * k);
}

/** The same for a place. All of it is snow by the height the ground stays
    white the year round. */
export const snowfallAt = (x, z, h = heightAt(x, z), cold = 0) => snowShare(frost(h, climateAt(x, z).temp), cold);

/** Whether the ground here is snow you would leave a mark in. `lying` is how
    much the weather has left on it. */
export const snowLies = (x, z, h = heightAt(x, z), lying = 0) => {
  const { steep } = slopeAt(x, z);
  return steep < 0.46 && (biomeAt(x, z, h, steep) === BIOME.SNOW || (lying > 0.4 && h > WORLD.seaLevel + 1)) && roadDist(x, z) > 5;
};

/** How deep it is there to wade through, 0 to 1. None on a road or in a town,
    where it is trodden or swept, and none where it is still a dusting. */
export function snowDeep(x, z, h, lying) {
  if (h < WORLD.seaLevel + 1 || (lying < 0.3 && h < 150)) return 0;
  const { steep } = slopeAt(x, z);
  if (steep > 0.46 || roadDist(x, z) < 5 || TOWNS.some(t => townEdge(t, x, z) < 0) || docksDist(x, z) < 0) return 0;
  const old = biomeAt(x, z, h, steep) === BIOME.SNOW ? 0.7 : 0;       // the tops never lose it
  return Math.max(old, Math.min(1, (lying - 0.3) / 0.6)) * (1 - ramp(0.30, 0.46, steep));
}

export function biomeAt(x, z, h, steep) {
  if (h === undefined) h = heightAt(x, z);
  // one waterline, the same one the water sheet and the swim test use
  if (h < WORLD.seaLevel) return BIOME.OCEAN;
  const { temp, moist } = climateAt(x, z);
  if (h < WORLD.seaLevel + 3.2) return BIOME.BEACH;
  /* The Eld is a place, not a roll of the dice. Without this the old
     forest only existed on seeds whose noise happened to put forest
     there. */
  if (h < 150 && eldDepth(x, z) > 0.22) return BIOME.FOREST;
  if (havenLawn(x, z) || fromTree(x, z) < LIGHTNING.open) return BIOME.FIELD;
  if (universityWood(x, z) > 0.3) return BIOME.FOREST;
  if (offCampus(x, z) < 112) return BIOME.FIELD;               // lawns, between the houses
  if (h < 112 && trebonWood(x, z) > 0.4) return wheatAt(x, z) > 0.5 ? BIOME.FIELD : BIOME.FOREST;
  if (h > 168) return BIOME.SNOW;
  if (temp > 0.42 && h > 90) return BIOME.VOLCANO;
  if (h > 112 || (steep !== undefined && steep > 0.30)) return BIOME.HIGHLAND;
  if (temp > 0.26 && moist < -0.08) return BIOME.DESERT;
  if (moist > 0.26 && h < 30) return BIOME.MARSH;
  if (moist > 0.05) return BIOME.FOREST;
  return BIOME.FIELD;
}

/* Palettes are pitched bright and slightly desaturated so the fog can
   wash distant land toward the sky, the way aerial perspective does. */
export const BIOME_COLOR = {
  [BIOME.OCEAN]: [0x8d8059, 0x7d7150],   // seabed silt, seen through the water
  [BIOME.BEACH]: [0xc6b88c, 0xbaac80],
  [BIOME.FIELD]: [0x6b8046, 0x758a4c],
  [BIOME.FOREST]: [0x566f3e, 0x607944],
  [BIOME.HIGHLAND]: [0x8a8470, 0x968f7c],
  [BIOME.SNOW]: [0xe8eef2, 0xdbe4ea],
  [BIOME.DESERT]: [0xd8c288, 0xcbb479],
  [BIOME.MARSH]: [0x5d7f4e, 0x6a8a58],
  [BIOME.VOLCANO]: [0x6b4a42, 0x5c3e38],
};
const ROCK = [0x8e8775, 0x7e7768];
const CLIFF = [0x9a917c, 0x857d6b];

/* `steep` is 1 - cos(angle), so these are smaller than they feel: soil
   starts to give out at 37 degrees and is gone by 47, a face is cliff from
   about 50, and snow lies on anything up to 55, or the peaks go grey. Written as
   if it were a gradient, bare rock waited for 65 degrees and covered half
   a percent of the land. */
const ramp = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export function colorAt(x, z, h, steep) {
  const b = biomeAt(x, z, h, steep);
  const jitter = hash2(Math.floor(x / 7), Math.floor(z / 7), 11) > 0.5 ? 1 : 0;
  let c = BIOME_COLOR[b][jitter];

  const bare = b === BIOME.SNOW ? ramp(0.42, 0.58, steep) : ramp(0.20, 0.32, steep);
  if (bare > 0) c = mixHex(c, mixHex(ROCK[jitter], CLIFF[jitter], ramp(0.34, 0.46, steep)), bare);

  // exposed rock is bedded, not uniform: bands of harder and softer stone
  // run level through it, and a cut hillside shows the edges of them
  if (bare > 0 && b !== BIOME.SNOW) {
    const band = Math.sin(h * 0.42 + fbm(n3, x, z, 2, 0.01) * 2.2);
    const k = 1 + band * 0.11 * bare;
    c = ((Math.min(255, ((c >> 16) & 255) * k) & 255) << 16)
      | ((Math.min(255, ((c >> 8) & 255) * k) & 255) << 8)
      | (Math.min(255, (c & 255) * (k + 0.02 * bare)) & 255);
  }

  // ground is never one colour over a hillside: patches dry out, moss takes
  // the damp hollows, and thin soil shows the stone under it
  if (b !== BIOME.SNOW && bare < 1) {
    const soil = 1 - bare;
    const patch = fbm(n2, x, z, 3, 0.021);
    const fine = fbm(n4, x, z, 2, 0.14);
    if (patch > 0.14) c = mixHex(c, 0x8a8464, Math.min(0.34, (patch - 0.14) * 1.4) * soil);  // dry
    else if (patch < -0.16) c = mixHex(c, 0x3c5a30, Math.min(0.42, (-patch - 0.16) * 1.8) * soil); // damp
    if (fine > 0.3) c = mixHex(c, 0x7d7362, Math.min(0.3, (fine - 0.3) * 0.9) * soil);       // soil
  }

  if (b === BIOME.FIELD || b === BIOME.FOREST || b === BIOME.MARSH || b === BIOME.HIGHLAND) {
    const g = greenAt(x, z), k = (b === BIOME.HIGHLAND ? 0.5 : 1) * (1 - bare), by = (sh, q) => Math.min(255, ((c >> sh) & 255) * (1 + (g[q] - 1) * k)) & 255;
    c = (by(16, 0) << 16) | (by(8, 1) << 8) | by(0, 2);
    /* Under the Eld there is no turf: moss, and the leaves of other years. */
    const old = smooth(0.1, 0.6, eldDepth(x, z)) * (1 - bare);
    if (old > 0) c = mixHex(c, mixHex(0x4c5c2a, 0x5a4428, ramp(-0.12, 0.2, fbm(n4, x, z, 2, 0.05))), old * 0.9);
  }

  /* the road: fitted stone down the middle, a gravel verge either side,
     and the whole thing only on ground dry enough to have been built on */
  if (h > 1.5) {
    const rd = pavedDist(x, z);
    if (rd < ROAD_EDGE) {
      const cobble = hash2(Math.floor(x / 1.6), Math.floor(z / 1.6), 83) > 0.5 ? 0x8a8378 : 0x767065;
      const verge = 0x877b61;
      if (rd < ROAD_W * 0.5) c = cobble;
      else c = mixHex(c, verge, 1 - (rd - ROAD_W * 0.5) / (ROAD_EDGE - ROAD_W * 0.5));
    }
  }

  if (h > 1.5 && Math.hypot(x - TREBON.x, z - TREBON.z) < 520) {
    const wheat = wheatAt(x, z), bare = 1 - offTrack(x, z);
    if (wheat > 0) c = mixHex(c, hash2(Math.floor(x / 3), Math.floor(z / 3), 5) > 0.5 ? 0xb3934c : 0xa88a48, wheat * 0.9);
    if (bare > 0) c = mixHex(c, hash2(Math.floor(x / 2), Math.floor(z / 2), 9) > 0.5 ? 0x86704f : 0x7a6547, bare * 0.95);
  }

  // where water runs it takes the turf off and leaves the earth, darker
  // and stonier as the channel grows
  if (h > WORLD.seaLevel + 1 && b !== BIOME.SNOW && b !== BIOME.BEACH) {
    // greener where it lingers, and the high ground is moor before it is stone
    const damp = Math.max(b === BIOME.HIGHLAND ? 0.4 : 0, Math.min(0.4, (flowAt(x, z) - 0.18) / 0.55));
    c = mixHex(c, 0x6a7a44, damp * 0.78 * (1 - bare * 0.6));
    const wash = washAt(x, z);
    if (wash > 0) c = mixHex(c, mixHex(0x8a7350, 0x6b5a42, wash), Math.min(0.85, wash * 1.3));
  }
  return c;
}

function mixHex(a, b, t) {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (((ar + (br - ar) * t) | 0) << 16) | (((ag + (bg - ag) * t) | 0) << 8) | ((ab + (bb - ab) * t) | 0);
}

/* ============================================================
   Points of interest
   Hash a coarse cell, nudge the result onto ground that will
   actually hold a building, and you get the same the Four Corners every time.
   ============================================================ */
export const POI = {
  WAYSTONE: 'waystone', DELVE: 'delve', CAMP: 'camp', CHEST: 'chest',
  RUNE: 'rune', BRIDGE: 'bridge', STATUE: 'statue', INN: 'inn', UNIVERSITY: 'university', TOWN: 'town',
  FAERING: 'faering', TREE: 'tree', FARM: 'farm', DOCKS: 'docks',
};

/* Waystones stand at the old crossroads of the Four Corners. Each one you
   wake draws its own stretch of country onto your map. */
/* Ten greystones, one at each place worth naming. The order is the
   `region` index a waystone carries, and `OLD_STONES` in `save.js` reads
   it too, so it is NOT free to change. Where each one stands is: move the
   place and move its stone. `here` keeps a stone by its place; the others
   go and find high ground near by. */
const WAYSTONE_SITES = [
  { ...onSheet(562.4, along(562.4) - 7.3), name: 'IMRE', here: true },      // between the bridge and the town
  { ...onSheet(890, along(890) - 7), name: 'THE GREAT STONE ROAD', here: true },   // between Anilin and Atur
  { ...onSheet(1225, 672), name: 'THE ELD' },
  { ...onSheet(514, 737), name: 'THE UNIVERSITY', here: true },
  { ...LEVINSHIR.stone, name: 'LEVINSHIR', here: true },            // in the field at the back of the town
  { ...onSheet(1640, 538), name: 'THE STORMWAL', here: true },     // where the road ends
  { ...onSheet(585, 797), name: 'TARBEAN', here: true },
  { ...onSheet(1566, 912), name: 'SEVEREN', here: true },
  { ...HAERT.stone, name: 'HAERT', here: true },                   // down the hill from it
  { ...TREBON.stone, name: 'TREBON', here: true },                 // on the bald hill north of the farm
];

/* ============================================================
   The names on the map

   Not every place is a greystone and not every place is a town. The
   rest are names with a position and nothing built on them yet: when
   one of them grows a town it moves to TOWNS and loses its entry here.

   `kind` is what the label is: a country, a city, a village, or a
   feature of the land. Countries are common knowledge and are drawn
   whether you have been there or not; everything else waits until
   you have walked within sight of it.
   ============================================================ */
const place = (name, kind, u, v) => ({ ...onSheet(u, v), name, kind });
export const PLACES = [
  // --- the countries, each where its name is written ---
  place('THE COMMONWEALTH', 'nation', 330, 675),
  place('CEALD', 'nation', 352, 306),
  place('THE ATURAN EMPIRE', 'nation', 1020, 452),
  place('MODEG', 'nation', 1365, 436),
  place('THE SMALL KINGDOMS', 'nation', 1215, 826),
  place('VINTAS', 'nation', 1685, 878),
  place('ADEMRE', 'nation', 1590, 134),
  place('YLL', 'nation', 505, 1116),

  // --- the land itself ---
  place('THE STORMWAL MTS.', 'range', 1745, 482),
  place('THE ELD', 'wood', 1245, 668),
  place('THE REFT', 'water', 452, 861),
  place('THE CENTHE SEA', 'water', 830, 1063),

  // --- places with names and nothing built on them yet ---
  place('ANILIN', 'city', 738, along(738) - 5),
  place('RENERE', 'city', 1494, 839),
  place('TINUË', 'city', 1552, 659),
  place('CERSHAEN', 'city', 1375, 354),
  place('RALIEN', 'city', 380, 394),
  place('HALLOWFELL', 'town', 207, 835),
  place('JUNPUI', 'town', 1040, 986),
];

/* What to call the ground underfoot. An island goes by its own name however
   near the mainland is. After that it is whatever named place is within
   `NEARBY`, then the old wood and the Stormwal, then the country, or in the
   marches the country that comes closest. Going by the nearest greystone alone
   called the whole of Yll Tarbean, because no stone stands on it. */
const NEARBY = 400;
const COUNTRY = {
  [NATION.COMMONWEALTH]: 'THE COMMONWEALTH', [NATION.VINTAS]: 'VINTAS', [NATION.CEALD]: 'CEALD',
  [NATION.ADEMRE]: 'ADEMRE', [NATION.MODEG]: 'MODEG',
  [NATION.ATURAN]: 'THE ATURAN EMPIRE', [NATION.SMALL_KINGDOMS]: 'THE SMALL KINGDOMS',
};
export function placeNameAt(x, z, pois) {
  const u = x / SHEET.scale + SHEET.w / 2, v = z / SHEET.scale + SHEET.h / 2;
  const island = islandAt(u, v);
  if (island) return island;
  if (Math.hypot(x - TREBON.farm.x, z - TREBON.farm.z) < 45) return 'THE MAUTHEN FARM';       // Haven is nearer it than Trebon is
  let best = null, bd = Infinity;
  const offer = q => {
    const d = Math.hypot(q.x - x, q.z - z);
    if (d < bd) { bd = d; best = q.name; }
  };
  for (const q of pois) if (q.kind === POI.WAYSTONE) offer(q);
  for (const q of TOWNS) offer(q);
  // Junpui is the island's own name, and does not reach across to the shore
  for (const q of PLACES) if ((q.kind === 'city' || q.kind === 'town') && q.name !== 'JUNPUI') offer(q);
  if (bd < NEARBY) return best;
  if (eldDepth(x, z) > 0) return 'THE ELD';
  // Yll was answered above. The first two ranges are the Stormwal and its shoulder
  if (RANGES.slice(0, 2).some(r => toLine(r.line, u, v) < r.half)) return 'THE STORMWAL';
  const off = n => Math.hypot((x - n.x) / n.rx, (z - n.z) / n.rz);
  return COUNTRY[NATIONS.filter(n => n.id !== NATION.YLL).reduce((a, b) => (off(b) < off(a) ? b : a)).id];
}

const CELL = 205;

/* ============================================================
   The roads

   The Great Stone Road is one straight line, as the map draws it, from
   the foot of the Stormwal to the bridge over the Omethi. The far bank
   is where it stops, at the foot of the University's hill, far enough on
   that a coach waiting to turn is not waiting on the bridge. Traffic runs on it
   and nowhere else.

   The other is a lane, and it is not on the map: a port has to have a way
   out of it, and Tarbean stands two hundred metres off the road.
   ============================================================ */
const xz = (u, v) => { const p = onSheet(u, v); return [p.x, p.z]; };
const TARBEAN = onSheet(561, 805);

/** A run of straight pieces that can be asked for a place along it, or for
    the nearest place on it. */
function makeRoad(name, line) {
  const run = [0];
  for (let i = 0; i < line.length - 1; i++) run.push(run[i] + Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]));
  const length = run[run.length - 1];
  return {
    name, line, length,
    at(s) {
      const d = Math.max(0, Math.min(length - 0.01, s));
      let i = 0;
      while (i < run.length - 2 && run[i + 1] <= d) i++;
      const [ax, az] = line[i], [bx, bz] = line[i + 1], seg = run[i + 1] - run[i], t = (d - run[i]) / seg;
      return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, dx: (bx - ax) / seg, dz: (bz - az) / seg };
    },
    project(x, z) {
      let best = Infinity, bestS = 0;
      for (let i = 0; i < line.length - 1; i++) {
        const [ax, az] = line[i], [bx, bz] = line[i + 1];
        const dx = bx - ax, dz = bz - az, seg = run[i + 1] - run[i];
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (seg * seg)));
        const d = Math.hypot(x - (ax + dx * t), z - (az + dz * t));
        if (d < best) { best = d; bestS = run[i] + t * seg; }
      }
      return { dist: best, s: bestS };
    },
  };
}
export const ROADS = [
  makeRoad('THE GREAT STONE ROAD', [xz(533, along(533)), xz(...STONE_ROAD[1])]),
  makeRoad('THE TARBEAN LANE', [[TARBEAN.x, TARBEAN.z], xz(580, along(580))]),
];
const MAIN = ROADS[0];
export const ROAD_LENGTH = MAIN.length;

/** A point and heading `s` metres along the Great Stone Road. */
export const roadPointAt = s => MAIN.at(s);
/** Nearest point on it: its distance and how far along it sits. */
export const roadProject = (x, z) => MAIN.project(x, z);
/** Distance from (x, z) to the nearest road of any kind. */
export function roadDist(x, z) {
  let best = Infinity;
  for (const road of ROADS) best = Math.min(best, road.project(x, z).dist);
  return best;
}

/* The Great Stone Bridge, where the road crosses the canyon of the Omethi.
   `half` is half its length, `deck` how high the paving is at either end,
   where the road is graded to it, and `crown` how much higher it stands in
   the middle. It climbs to a crest: straight up from either end, and rounded
   over the last `turn` metres. */
export const BRIDGE = (() => {
  const [x, z] = xz(548.4, along(548.4)), { s } = MAIN.project(x, z), { dx, dz } = MAIN.at(s);
  return { x, z, s, half: 40, deck: 36, crown: 12, turn: 26, yaw: Math.atan2(dx, dz) };
})();
const CLIMB = BRIDGE.crown / (BRIDGE.half - BRIDGE.turn / 2);
/** How far the paving stands above its ends, `t` metres from the crest. */
export function bridgeRise(t) {
  const a = Math.abs(t), { half, crown, turn } = BRIDGE;
  return a >= half ? 0 : a > turn ? CLIMB * (half - a) : crown - CLIMB * a * a / (2 * turn);
}
/** How steeply it climbs `s` metres along the road; flat off the bridge. */
export function bridgeGrade(s) {
  const t = s - BRIDGE.s;
  return Math.abs(t) < BRIDGE.half ? -CLIMB * Math.max(-1, Math.min(1, t / BRIDGE.turn)) : 0;
}
/** The slope a body feels on it: half of what it is, because the paving is cut to hold a foot and a wheel. */
export function bridgeSlope(s) {
  const up = bridgeGrade(s) / 2, { dx, dz } = MAIN.at(s), k = 1 / Math.hypot(1, up);
  return { nx: -up * dx * k, ny: k, nz: -up * dz * k, steep: 1 - k };
}

/* Trebon has no road, only tracks one cart wide: down to the end of the Great
   Stone Road, out to the Mauthens' and up Barrow Hill, and to the greystones.
   The last one is not Trebon's: it goes from the University to Haven.
   They are bare earth and nothing else: not graded, not in `ROADS`, and not on
   the map. Points are metres from the middle of the town. */
export const TRACKS = (() => {
  const end = xz(533.6, along(533.6)), T = TREBON, U = UNIVERSITY, H = HAVEN;
  const from = (p, yaw, [u, v]) => [p.x + u * Math.cos(yaw) + v * Math.sin(yaw) - T.x, p.z - u * Math.sin(yaw) + v * Math.cos(yaw) - T.z];
  return [
    [[0, 52], [-6, 84], [-16, 116], [6, 156], [16, 200], [54, 240], [72, 290], [122, 330], [end[0] - T.x, end[1] - T.z]],
    [[-52, 4], [-86, 4], [-118, 14], [-152, 22], [-178, 44], [-206, 70], [-240, 74], [-266, 60], [-266, 44], [-250, 40]],
    [[-26, -50], [-44, -84], [-82, -96], [-120, -94], [-158, -104], [-180, -128], [-176, -152], [-154, -157]],
    [...[[94, -72], [112, -92], [136, -98]].map(q => from(U, U.yaw, q)), ...[[14, 104], [-8, 74], [0, H.gate + 6]].map(q => from(H, H.yaw, q))],
  ].map(line => {
    // bent through its points, in pieces of about five metres
    const at = i => line[Math.max(0, Math.min(line.length - 1, i))], out = [];
    for (let i = 0; i + 1 < line.length; i++) {
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], n = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 5);
      for (let k = 0; k < n; k++) {
        const t = k / n, f = q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t);
        out.push([T.x + f(0), T.z + f(1)]);
      }
    }
    const e = line[line.length - 1]; out.push([T.x + e[0], T.z + e[1]]);
    const X = out.map(q => q[0]), Z = out.map(q => q[1]);
    return { line: out, x0: Math.min(...X) - 30, x1: Math.max(...X) + 30, z0: Math.min(...Z) - 30, z1: Math.max(...Z) + 30 };
  });
})();
/** Distance to the middle of the nearest track, or Infinity well away from one. */
export function trackDist(x, z) {
  let best = Infinity;
  for (const { line, x0, x1, z0, z1 } of TRACKS) {
    if (x < x0 || x > x1 || z < z0 || z > z1) continue;
    for (let i = 0; i + 1 < line.length; i++) {
      const [ax, az] = line[i], dx = line[i + 1][0] - ax, dz = line[i + 1][1] - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
    }
  }
  return best;
}
/** 0 in the middle of a cart track, 1 off it. The edge is ragged. */
export const offTrack = (x, z) => {
  const d = trackDist(x, z);
  return d > 6 ? 1 : smooth(1.3, 2.7, d + fbm(n4, x, z, 2, 0.16) * 0.9);
};

/** The straight pieces of road that lie on the ground: all but the bridge. */
export const PAVED = ROADS.flatMap(({ line }) => line.slice(1).map((b, i) => [line[i], b])).flatMap(([a, b], i) => {
  if (i) return [[a, b]];
  const p = MAIN.at(BRIDGE.s - BRIDGE.half), q = MAIN.at(BRIDGE.s + BRIDGE.half);
  return [[a, [p.x, p.z]], [[q.x, q.z], b]];
});
function pavedDist(x, z) {
  let best = Infinity;
  for (const [[ax, az], [bx, bz]] of PAVED) {
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}

/* `meetsRoad` names the road that is brought in at the level of the town's
   own floor. `highest` cuts a town into its hill where the hill is high.
   `faces` turns the gate of one no road goes to. */
export const TOWNS = [
  // the port, on the point below Imre. `highest` keeps it within a cart's climb of its own docks
  { ...TARBEAN, r: 78, name: 'TARBEAN', plan: 'grid', hw: 1.0, hd: 0.9, highest: 7, docks: true, meetsRoad: 'THE TARBEAN LANE' },
  // the Empire's own city, just north of the road
  { ...onSheet(1043, along(1043) - 22), r: 74, name: 'ATUR', plan: 'grid', hw: 0.95, hd: 0.95, highest: 60, meetsRoad: 'THE GREAT STONE ROAD' },
  // the Maer's city, looking back toward the road
  { ...onSheet(1590, 930), r: 72, name: 'SEVEREN', plan: 'terrace', hw: 0.85, hd: 1.0, tier: true, highest: 90, faces: -2.55 },
  /* A nowhere village: an inn, a few houses, and no reason for anyone to
     come. Nothing hunts you here. */
  { ...onSheet(1470, 1000), r: 52, name: 'NEWARRE', plan: 'ribbon', hw: 0.6, hd: 1.3, safe: true, highest: 90 },
  /* The city of the arts, over the bridge from the University. `highest` is
     as far as the road can have come down from the bridge when it gets here. */
  { ...IMRE, r: 62, name: 'IMRE', plan: 'court', hw: 0.85, hd: 0.85, highest: 31, meetsRoad: 'THE GREAT STONE ROAD', front: 12 },
  /* A hundred low houses in a bowl in the hills: half of it digs iron and the
     other half farms. No wall, and no road but a cart track. */
  { x: TREBON.x, z: TREBON.z, r: 66, name: 'TREBON', plan: 'bowl', hw: 0.92, hd: 0.92, highest: 24, faces: 0 },
  /* The streets round the University, on its own floor: round, and level to
     `r` from `mid`. Nothing hunts between the houses. */
  { x: UNIVERSITY.x, z: UNIVERSITY.z, r: 104, name: 'THE UNIVERSITY', plan: 'college', mid: UNIVERSITY.mid, quiet: true },
  /* The asylum: one great house in its own grounds, with nobody out on them.
     `lawn` is how far the grass comes down to the gate, `still` that there is
     no crowd. */
  { x: HAVEN.x, z: HAVEN.z, r: 50, name: 'HAVEN', plan: 'haven', highest: 26, faces: HAVEN.yaw, lawn: 3, quiet: true, still: true },
  /* One dirt road and the houses on it. `lean` is how far the ground of a town
     laid after the rain may slope, east and then south, up being more. */
  { x: LEVINSHIR.x, z: LEVINSHIR.z, r: 56, name: 'LEVINSHIR', plan: 'lane', hw: 0.62, hd: 1.2, faces: 0, quiet: true, lean: [[-0.03, 0.03], [-0.03, 0.03]] },
  /* No street, and no edge: `spread` says that grass grows between its houses. */
  { x: HAERT.x, z: HAERT.z, r: 74, name: 'HAERT', plan: 'haert', hw: 1, hd: 1, faces: 0, quiet: true, spread: [...HAERT.homes, { ...HAERT.yard, yaw: 0 }, ...HAERT.parks.map(([u, v, r]) => ({ u, v, yaw: 0, w: r * 1.5, d: r * 1.5 }))], lean: [[-0.03, 0.03], [0.05, 0.1]] },
];

/** Which way a town's gate looks, and where a road through it comes in. */
export function townGate(t) {
  let near = null;
  for (const road of ROADS) {
    const q = road.project(t.x, t.z);
    if (q.dist < t.r * 2.2 && (!near || q.dist < near.dist)) near = { road, ...q };
  }
  if (!near) return { gateYaw: t.faces || 0, through: null };
  const { road, s, dist } = near, toward = q => { const p = road.at(q); return Math.atan2(p.x - t.x, p.z - t.z); };
  // beside the road: look at it. On it: look along it, out of the town
  if (dist > t.r * 0.5) return { gateYaw: toward(s), through: null };
  const out = t.r * 1.5, on = s + out < road.length, back = s - out > 0;
  const gateYaw = toward(on ? s + out : s - out);
  /* A town the road runs through is entered from the other side as
     well, and the main gate can only face one of them. This is the
     bearing of the way in, in the plan's own space. */
  return { gateYaw, through: on && back ? toward(s - out) - gateYaw : null };
}

/* The docks of Tarbean, at the foot of Waterside, on the shore west of the town
   where the Omethi meets the Reft. (x, z) is the middle of the quay's edge and
   `yaw` looks out to sea, so in the docks' own frame u runs along the quay and v
   out from it: nought at the edge, below it on land. The quay lies along the shore
   as the map has it, a few metres out, and the ground is made up behind it.
   `half` is half its length, `apron` how far back it is level at `top`,
   `ramp` how far back the way up into Waterside begins, and `berth` how deep
   the water is kept beside it. */
export const DOCKS = (() => {
  const t = TOWNS[0], a = townGate(t).gateYaw, c = Math.cos(a), s = Math.sin(a), plan = { x: 118, z: -40, yaw: 1.993 }, { x, z } = plan;     // in the plan of the town
  return { plan, x: t.x + x * c + z * s, z: t.z - x * s + z * c, yaw: a + plan.yaw, half: 42, apron: 27, ramp: 54, wall: 5, top: 2.9, berth: 22 };
})();
/** Where (x, z) is on the docks: [along the quay, out from it]. */
export function onDocks(x, z) {
  const D = DOCKS, dx = x - D.x, dz = z - D.z, c = Math.cos(D.yaw), s = Math.sin(D.yaw);
  return [dx * c - dz * s, dx * s + dz * c];
}
/** Metres outside what is built there, below zero within it. */
export function docksDist(x, z) {
  const [u, v] = onDocks(x, z), a = Math.abs(u) - DOCKS.half - 1, b = Math.max(-DOCKS.ramp - v, v - 34);
  return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0);
}
/* How far in from the water a place is once the quay is there. The made ground
   stops `wall` metres short of the edge, because the field is too coarse to stand
   up straight: what you see and walk on out there is built (docks.js). In front
   the sea bed is dug out, which also keeps the surf off the stones. */
function quayShore(x, z, d) {
  const D = DOCKS, [u, v] = onDocks(x, z), side = Math.abs(u) - D.half;
  if (side > 20 || v < -D.apron || v > 62) return d;
  if (v <= -D.wall) return side < -D.wall ? Math.max(d, Math.min(-side, -v) - D.wall + 1) : d;
  const w = smooth(18, 0, side) * smooth(62, 34, v), deep = -(D.berth + Math.max(0, v));
  return Math.min(d, d * (1 - w) + deep * w);
}
/** How much of the ground at (x, z) is made up for the docks: 1 on the level,
    running out up the hill into Waterside and along the beach. */
function quayGround(x, z, d) {
  if (d <= 0) return 0;
  const D = DOCKS, [u, v] = onDocks(x, z);
  return smooth(24, 0, Math.abs(u) - D.half) * smooth(-D.ramp, -D.apron, v) * smooth(20, 0, v);
}

/* Distance to the edge of a town, measured against the shape of the town
   rather than a circle: a port laid out in blocks sits on a rectangular
   pad, a village strung along a road sits on a long thin one, and
   neither of them should flatten a disc of hillside. */
export function townEdge(t, x, z) {
  if (t.mid) return Math.hypot(x - t.mid.x, z - t.mid.z) - t.r;
  const dx = Math.abs(x - t.x) - t.r * (t.hw || 1);
  const dz = Math.abs(z - t.z) - t.r * (t.hd || 1);
  const ox = Math.max(dx, 0), oz = Math.max(dz, 0);
  return Math.hypot(ox, oz) + Math.min(Math.max(dx, dz), 0);
}

/* Out from the levelled pad, or from the walls where they reach past it. The
   pad is set square to the compass and the plan is turned to the road, so
   at Atur the corners of the city stand on ground the pad never covers. */
/** How far a plan is built out from its middle, across and along, in radii. */
/** Where the children of Newarre go to trade with Bast, a short walk south of the
    houses: a dead tree on a small hill `high` metres up, a greystone half fallen
    over at the foot of it on the village side, and a brook on the other that
    runs `reach` metres each way. `u` and `v` are metres from the tree. */
export const LIGHTNING = (() => {
  const { x, z } = TOWNS.find(t => t.name === 'NEWARRE');
  return { x: x + 30, z: z + 128, high: 5.2, stone: [-3, -25], reach: 31, open: 38, level: 0 };
})();
export const brookLine = u => 16 + Math.sin(u * 0.11) * 2.4 + Math.sin(u * 0.27 + 1) * 0.7;
/** How high the water stands there. It runs toward +u. */
export const brookTop = u => LIGHTNING.level - 0.95 - (u + LIGHTNING.reach) * 0.007;
const fromTree = (x, z) => Math.hypot(x - LIGHTNING.x, z - LIGHTNING.z);
const inBrook = (x, z) => { const u = x - LIGHTNING.x; return Math.abs(u) < LIGHTNING.reach + 2 && Math.abs(z - LIGHTNING.z - brookLine(u)) < 2.9; };

const WALLS = { grid: [0.837, 0.759], terrace: [0.75, 0.87], court: [0.75, 0.75], bowl: [0.92, 0.92], haven: [0.94, 0.86] };
export function townDist(x, z) {
  let best = docksDist(x, z);
  for (const t of TOWNS) {
    if (t.spread) {
      if (townEdge(t, x, z) > 12) continue;
      for (const q of t.spread) { const [a, b] = fromHome(q, x - t.x, z - t.z); best = Math.min(best, Math.hypot(Math.max(0, Math.abs(a) - q.w / 2), Math.max(0, Math.abs(b) - q.d / 2)) + 2.6); }
      continue;
    }
    best = Math.min(best, townEdge(t, x, z));
    if (!WALLS[t.plan]) continue;
    const [hw, hd] = WALLS[t.plan], w = t.walls || (t.walls = { yaw: townGate(t).gateYaw, hw: t.r * hw, hd: t.r * hd });
    const c = Math.cos(w.yaw), s = Math.sin(w.yaw), dx = x - t.x, dz = z - t.z;
    const u = Math.abs(dx * c - dz * s) - w.hw, v = Math.abs(dx * s + dz * c) - w.hd;
    best = Math.min(best, Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0));
  }
  return best;
}

const ROAD_W = 7.0;          // metres of carriageway
const ROAD_EDGE = 13.0;      // metres to the outside of the verge

/** All POIs, built once at load. */
/* ============================================================
   What the small places are called

   A map of seventy unnamed dots gives you nothing to say about where
   you were. Every delve, camp, inn and iron wheel gets a name made of
   the ground it stands on, picked by its own position so a file keeps
   the same names every time it is opened, and never used twice on one
   map. They are this game's own names, not the books'. They go in
   `title`, not `name`: `name` is for places the world knows about.
   ============================================================ */
const GROUND_WORDS = {
  [BIOME.BEACH]: ['Saltwind', 'Gull', 'Driftwood', 'Shingle', 'Wrack', 'Tidemark', 'Cockle'],
  [BIOME.FIELD]: ['Barley', 'Larkfield', 'Haycart', 'Clover', 'Stubble', 'Meadowsweet', 'Furrow', 'Thistle', 'Hedgerow', 'Plover'],
  [BIOME.FOREST]: ['Bracken', 'Rootbound', 'Foxfire', 'Hollow Oak', 'Mossback', 'Deadfall', 'Birchbark', 'Owlwood', 'Ivy', 'Badger'],
  [BIOME.HIGHLAND]: ['Slate', 'Windgap', 'Ravenstone', 'Scree', 'Goatspath', 'Cairn', 'Heather', 'Flint', 'Highstone', 'Kestrel'],
  [BIOME.SNOW]: ['Hoarfrost', 'Whitecap', 'Icemelt', 'Snowblind', 'Coldwater', 'Rime', 'Drift'],
  [BIOME.DESERT]: ['Dustbowl', 'Dry Gulch', 'Sunstruck', 'Redsand', 'Bleached Bone', 'Scorpion', 'Parched'],
  [BIOME.MARSH]: ['Reedbed', 'Heron', 'Mire', 'Peat', 'Bogwater', 'Willow', 'Midge'],
  [BIOME.VOLCANO]: ['Cinderfall', 'Black Glass', 'Ashbed', 'Smokehole', 'Clinker', 'Scorch', 'Soot'],
};
const SITE_WORDS = {
  [POI.DELVE]: ['Stair', 'Sink', 'Cistern', 'Undercroft', 'Drain', 'Well', 'Cellar'],
  [POI.CAMP]: ['Camp', 'Hideout', 'Lookout', 'Den', 'Roost', 'Burrow'],
  [POI.STATUE]: ['Wheel', 'Spoke', 'Rim'],
};
const INN_NAMES = ['The Lame Heron', 'The Copper Ladle', 'The Wet Boot', 'The Second Helping',
  'The Mended Kettle', 'The Sleeping Mule', 'The Crooked Chimney', 'The Warm Side',
  'The Three Spoons', 'The Honest Pint', 'The Last Lamp', 'The Dry Cloak',
  'The Burnt Loaf', 'The Patient Goose', 'The Upside Bucket', 'The Third Stair', 'The Quiet Ox',
  'The Bent Nail', 'The Late Supper', 'The Tin Whistle', 'The Borrowed Coat', 'The Salted Plum',
  'The Good Riddance', 'The Dented Cup', 'The Windfall', 'The Blind Hen', 'The Last Mile',
  'The Hob and Pot', 'The Wide Bed', 'The Fair Weather', 'The Broken Oar', 'The Lantern Room',
  'The Turned Card', 'The Barley Door', 'The Slow Horse', 'The Clean Plate'];

function nameSites(list) {
  const used = new Set();
  for (const poi of list) {
    let from;
    if (poi.kind === POI.INN) from = INN_NAMES;
    else if (SITE_WORDS[poi.kind]) {
      const ground = GROUND_WORDS[biomeAt(poi.x, poi.z, poi.y, 0)] || GROUND_WORDS[BIOME.FIELD];
      from = ground.flatMap(g => SITE_WORDS[poi.kind].map(s => g + ' ' + s));
    } else continue;
    const roll = hash2(Math.round(poi.x), Math.round(poi.z), 83);
    const pick = names => {
      const at = Math.floor(roll * names.length);
      for (let i = 0; i < names.length; i++) if (!used.has(names[(at + i) % names.length])) return names[(at + i) % names.length];
      return null;
    };
    // when a kind of country runs out of names it borrows from the others
    poi.title = pick(from) || pick(Object.values(GROUND_WORDS).flat().flatMap(g => (SITE_WORDS[poi.kind] || ['Inn']).map(s => g + ' ' + s))) || from[0];
    used.add(poi.title);
  }
}

export function buildPOIs() {
  const list = [];
  const push = (kind, x, z, extra) => {
    const h = heightAt(x, z);
    if (h < 3 && kind !== POI.RUNE) return;
    list.push({ kind, x, z, y: h, id: kind + ':' + Math.round(x) + ':' + Math.round(z), ...extra });
  };

  /* Waystones: nudge each onto the highest nearby spot so it reads as a
     landmark. The search widens in rings until it finds real ground. */
  const M = 90, off = (x, z) => Math.abs(x) > WORLD.halfX - M || Math.abs(z) > WORLD.halfZ - M;
  WAYSTONE_SITES.forEach((t, i) => {
    let bx = t.x, bz = t.z, bh = heightAt(t.x, t.z);
    for (let ring = 1; ring <= 12 && !(t.here && bh >= 3); ring++) {
      const r = ring * 60;
      for (let a = 0; a < 32; a++) {
        const th = (a / 32 + ring * 0.11) * Math.PI * 2;
        const x = t.x + Math.cos(th) * r, z = t.z + Math.sin(th) * r;
        if (off(x, z)) continue;
        const h = heightAt(x, z);
        if (h > bh && h < 200) { bh = h; bx = x; bz = z; }
      }
      // high enough to stand over the country around it: stop looking
      if (bh >= 14) break;
    }
    if (bh < 3) {
      console.warn('no ground for the waystone at', t.name);
      return;
    }
    push(POI.WAYSTONE, bx, bz, { name: t.name, region: i });
  });

  // it stands in the water, which `push` will not have
  list.push({ kind: POI.BRIDGE, x: BRIDGE.x, z: BRIDGE.z, y: BRIDGE.deck, id: 'bridge:stone', name: 'THE GREAT STONE BRIDGE', yaw: BRIDGE.yaw });
  push(POI.UNIVERSITY, UNIVERSITY.x, UNIVERSITY.z, { name: 'THE FOUR CORNERS UNIVERSITY' });
  // unmarked on any map: you find it by walking into it
  push(POI.FAERING, FAE_RING.x, FAE_RING.z, { name: 'A RING OF GREYSTONES' });
  push(POI.TREE, LIGHTNING.x, LIGHTNING.z, { name: 'THE LIGHTNING TREE', yaw: 0 });

  // the road has to run between somewhere and somewhere else
  /* A town is built with its gate on the plan's +z side, so the whole
     plan is turned to put that gate where the road actually leaves —
     otherwise the traffic walks in through the wall. */
  TOWNS.forEach((t, i) => {
    const { gateYaw, through } = townGate(t);
    push(POI.TOWN, t.x, t.z, {
      name: t.name, radius: t.r, seed: 101 + i * 37,
      plan: t.plan, safe: !!t.safe, gateYaw, through,
      // the middle of Severen is up on the Maer's rock, and the town is measured from its streets
      ...(t.tier ? { y: heightAt(t.x + Math.sin(gateYaw) * 40, t.z + Math.cos(gateYaw) * 40) } : null),
    });
  });

  // its edge stands in the water, as the bridge does
  list.push({ kind: POI.DOCKS, x: DOCKS.x, z: DOCKS.z, y: DOCKS.top, id: 'docks:tarbean', name: 'THE TARBEAN DOCKS', yaw: DOCKS.yaw });
  push(POI.FARM, TREBON.farm.x, TREBON.farm.z, { name: 'THE MAUTHEN FARM', r: 17 });

  const nx = Math.ceil(WORLD.halfX / CELL), nz = Math.ceil(WORLD.halfZ / CELL);
  for (let cz = -nz; cz <= nz; cz++) {
    for (let cx = -nx; cx <= nx; cx++) {
      const r0 = hash2(cx, cz, 7);
      const px = cx * CELL + (hash2(cx, cz, 13) - 0.5) * CELL * 0.8;
      const pz = cz * CELL + (hash2(cx, cz, 17) - 0.5) * CELL * 0.8;
      if (off(px, pz)) continue;
      const h = heightAt(px, pz);
      if (h < 3) continue;
      // a village that nothing hunts in cannot have a bandit camp in it
      if (TOWNS.some(t => (t.safe && townEdge(t, px, pz) < 80) || (t.lean && townEdge(t, px, pz) < 26))) continue;
      if (Math.hypot(px - FAE_RING.x, pz - FAE_RING.z) < FAE_RING.r * 3) continue;
      // clear of the carriageway, and nobody camps in the market square
      if (roadDist(px, pz) < 24 || townDist(px, pz) < 12) continue;
      if (list.some(p => p.kind === POI.WAYSTONE && Math.hypot(p.x - px, p.z - pz) < 14)) continue;
      // nor on Barrow Hill, in the wheat, or across a cart track
      if (Math.hypot(px - TREBON.farm.x, pz - TREBON.farm.z) < 62 || trackDist(px, pz) < 14 || wheatAt(px, pz) > 0) continue;
      const st = slopeAt(px, pz).steep;
      /* A building is five metres across and the default slope sample
         is one and a half, so it was being sited by ground it does not
         stand on — a slab can span a fold the fine sample never sees.
         Things with a flat base get judged at their own scale. */
      const bst = Math.max(st, slopeAt(px, pz, 5.5).steep);

      /* `steep` is 1 - cos(angle), which is a much smaller number than
         the angle feels like: 0.22 is a thirty-nine degree hillside,
         not a twenty-two degree one. The building thresholds were set
         as if it were a gradient and let slabs onto ground no slab
         could sit on. In degrees: GENTLE is about seventeen, EASY
         about twenty. Two fifths of the candidate ground is still
         under GENTLE, so this costs sites but not many.

         Holding delves to real ground cut them from 31 to 9, so their
         share of the roll goes up to pay for it — the honest fix for
         "there are too few" is more rolls, not putting them back on
         cliffs they cannot sit on. */
      const GENTLE = 0.045, EASY = 0.06;

      if (r0 < 0.16 && bst < EASY) push(POI.DELVE, px, pz, { variant: Math.floor(hash2(cx, cz, 23) * 4) });
      else if (r0 < 0.26 && st < 0.40) push(POI.CAMP, px, pz, { size: 2 + Math.floor(hash2(cx, cz, 29) * 3) });
      else if (r0 < 0.39 && st < 0.52) push(POI.CHEST, px, pz, { loot: Math.floor(hash2(cx, cz, 31) * 6) });
      else if (r0 < 0.44 && bst < GENTLE) push(POI.INN, px, pz, {});
      else if (r0 < 0.48 && bst < EASY) push(POI.STATUE, px, pz, {});

      // runes hide in the gaps between everything else
      for (let k = 0; k < 2; k++) {
        const kr = hash2(cx * 31 + k, cz * 17 - k, 41);
        if (kr > 0.42) continue;
        const kx = cx * CELL + (hash2(cx + k, cz, 53) - 0.5) * CELL;
        const kz = cz * CELL + (hash2(cx, cz + k, 59) - 0.5) * CELL;
        if (off(kx, kz)) continue;
        if (heightAt(kx, kz) < 2) continue;
        if (roadDist(kx, kz) < 9 || trackDist(kx, kz) < 5) continue;     // nobody hides a thing in the road
        if (Math.hypot(kx - TREBON.farm.x, kz - TREBON.farm.z) < 26 || Math.hypot(kx - HAVEN.x, kz - HAVEN.z) < 72) continue;
        if (fromTree(kx, kz) < LIGHTNING.open || TOWNS.some(t => t.lean && townEdge(t, kx, kz) < 4)) continue;
        push(POI.RUNE, kx, kz, { style: Math.floor(hash2(cx + k, cz + k, 61) * 3) });
      }
    }
  }
  nameSites(list);
  const oak = oakSite(list);
  if (oak) push(POI.CAMP, oak.x, oak.z, { title: 'The Camp Under the Oak', size: 4, oak: true, yaw: 0 });
  return list;
}

/* ============================================================
   Coarse heightmap — feeds the pause map, the water shader's
   shoreline, and the distance haze. One pass at load.
   ============================================================ */
export function buildHeightmap(w = 1024) {
  const step = WORLD.halfX * 2 / w, h = Math.ceil(WORLD.halfZ * 2 / step);
  const data = new Float32Array(w * h);
  const biome = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) {
    const z = -WORLD.halfZ + j * step;
    for (let i = 0; i < w; i++) {
      const x = -WORLD.halfX + i * step;
      const y = heightAt(x, z);
      data[j * w + i] = y;
      biome[j * w + i] = biomeAt(x, z, y, 0);
    }
  }
  return { w, h, step, halfX: WORLD.halfX, halfZ: WORLD.halfZ, data, biome };
}

/* ============================================================
   Flora density — what grows where, used by the scatterers
   ============================================================ */
/* The Eld is old forest — the one place in the Four Corners where the
   trees close over your head and nobody goes in without a reason. The
   road goes through it, and everyone warns you about that stretch. */
const DEEP = 70;                      // units in from its edge before it is as dark as it gets

/** 0 outside the Eld, 1 at its heart. */
export function eldDepth(x, z) {
  const u = x / SHEET.scale + SHEET.w / 2, v = z / SHEET.scale + SHEET.h / 2;
  if (u < 1100 || u > 1395 || v < 530 || v > 785) return 0;
  if (!WOOD) WOOD = new Shape(OLD_WOOD);
  return smooth(0, DEEP, WOOD.in(u, v));
}

/* Where the old forest is oldest there is a ring of greystones with
   nothing growing inside it, and the air is wrong. It is on no map. */
export const FAE_RING = { ...onSheet(1258, 702), r: 11 };
/** How far outside the ring a place is. */
export const inRing = (x, z) => Math.hypot(x - FAE_RING.x, z - FAE_RING.z) - FAE_RING.r;

/* The great oak, and the camp under it. It is the flattest ground there is some
   way off the road in the old wood, clear of the ring and of everything else
   that was put down there. Found after the rest, so that nothing else moves. */
export const OAK_OPEN = 15;                   // metres kept clear of other trees
export const OAK_AT = [0, -7.5];              // where it stands from the fire
function oakSite(list) {
  let best = null, least = Infinity;
  for (let r = 150; r <= 390; r += 30) for (let i = 0; i < 36; i++) {
    const a = i / 36 * Math.PI * 2, x = FAE_RING.x + Math.sin(a) * r, z = FAE_RING.z + Math.cos(a) * r;
    if (eldDepth(x, z) < 0.5 || roadDist(x, z) < 70) continue;
    const h = heightAt(x, z);
    if (h < 5 || h > 105) continue;
    const bad = Math.max(slopeAt(x, z, 5.5).steep, slopeAt(x + OAK_AT[0], z + OAK_AT[1], 4).steep, slopeAt(x, z, 11).steep);
    if (bad >= least || list.some(p => Math.hypot(p.x - x, p.z - z) < 26)) continue;
    least = bad; best = { x, z };
  }
  return OAK = best;
}
/** How far a place is from the middle of that camp. */
export const oakDist = (x, z) => (OAK ? Math.hypot(x - OAK.x, z - OAK.z) : Infinity);

/** How wild the country is: 0 within sight of a town, 1 a long way from any or
    deep in the Eld. What is met there is that much worse. */
export function wildness(x, z) {
  let d = Infinity;
  for (const t of TOWNS) if (!t.still) d = Math.min(d, townEdge(t, x, z));
  return Math.max(smooth(350, 1900, d), eldDepth(x, z));
}

/** The woods round the University and its town, which the Archives stand up out
    of: 1 in them, 0 in the streets and beyond. */
const offCampus = (x, z) => Math.hypot(x - UNIVERSITY.mid.x, z - UNIVERSITY.mid.z);
function universityWood(x, z) {
  const d = offCampus(x, z), e = Math.hypot(x - HAVEN.x, z - HAVEN.z);
  const wood = d > 260 ? 0 : smooth(106, 118, d) * smooth(260, 205, d);
  return e > 190 ? wood : Math.max(wood, smooth(190, 140, e) * smooth(100, 112, d));       // and on round Haven
}
/** 1 on the lawns of Haven, 0 outside the fence. */
const havenLawn = (x, z) => {
  const dx = x - HAVEN.x, dz = z - HAVEN.z, c = Math.cos(HAVEN.yaw), s = Math.sin(HAVEN.yaw);
  return Math.abs(dx) + Math.abs(dz) < 140 && Math.abs(dx * c - dz * s) < 46.5 && Math.abs(dx * s + dz * c - 2) < 41 ? 1 : 0;
};

/** The forest Trebon is cut out of: 1 in it, 0 well away. */
export function trebonWood(x, z) {
  const d = Math.hypot(x - TREBON.x, z - TREBON.z);
  return d > TREBON.wide ? 0 : smooth(TREBON.wide, 270, d);
}
/** 1 in a field of wheat, 0 out of it. */
export function wheatAt(x, z) {
  const dx = x - TREBON.x, dz = z - TREBON.z;
  if (Math.abs(dx) > 340 || Math.abs(dz) > 230) return 0;
  let best = 0;
  for (const [u, v, a, b] of TREBON.fields) {
    const p = (dx - u) / a, q = (dz - v) / b;
    if (Math.abs(p) < 1.2 && Math.abs(q) < 1.2) best = Math.max(best, smooth(1.06, 0.98, Math.pow(p * p * p * p + q * q * q * q, 0.25) + fbm(n4, x, z, 2, 0.05) * 0.05));
  }
  return best * offTrack(x, z);
}
/* The wind at Haert has never let a tree stand, but for one in a hollow. */
const inHaert = (x, z) => Math.abs(x - HAERT.x) < 84 && Math.abs(z - HAERT.z) < 84;
/** Ground nothing at all grows on round there, and ground kept clear of
    boulders and shrubs. */
/** Where they dug behind the house, across and along from the middle of the farm. */
export const DUG = [6.4, -14.6];
export const trodden = (x, z) => Math.hypot(x - TREBON.farm.x, z - TREBON.farm.z) < 15 || Math.hypot(x - TREBON.farm.x - DUG[0], z - TREBON.farm.z - DUG[1]) < 2.4 || offTrack(x, z) < 0.55 || fromTree(x, z) < 2.6 || inBrook(x, z);
export const tended = (x, z) => trackDist(x, z) < 4 || wheatAt(x, z) > 0 || Math.hypot(x - TREBON.farm.x, z - TREBON.farm.z) < 25 || fromTree(x, z) < LIGHTNING.open - 4
  || (inHaert(x, z) && (townDist(x, z) < 12 || Math.hypot(x - HAERT.x - HAERT.tree.u, z - HAERT.z - HAERT.tree.v) < HAERT.tree.r));

/** What is kept clear there: the tracks, the fields, the top of Barrow Hill
    and the bald knoll, which has a ring of trees round it. */
function trebonTrees(x, z) {
  const F = TREBON.farm, S = TREBON.stone;
  if (trackDist(x, z) < 4.5 || wheatAt(x, z) > 0) return 0;
  const f = Math.hypot(x - F.x, z - F.z), k = Math.hypot(x - S.x, z - S.z);
  // a stand of trees was left at the back of the yard; the rest of the hill is grass
  if (f < 66) return z < F.z - 24 && x < F.x + 6 && f > 30 ? 0.8 : f < 40 ? 0 : 0.06;
  return k < 19 ? 0 : k < 32 ? 1 : 0.86 * smooth(66, 84, Math.hypot(x - TREBON.x, z - TREBON.z));
}

/** The courtyard in Mains that everybody has forgotten: how far round from the
    doors of the Archives, and where the grate is in it. `inCourt` is the
    ground inside its walls, the only grass in the town that nobody mows. */
export const COURT = { turn: Math.PI / 2, grate: [5.4, 45.4] };
const court = (x, z) => {
  const a = UNIVERSITY.yaw + COURT.turn, dx = x - UNIVERSITY.x, dz = z - UNIVERSITY.z;
  return [dx * Math.cos(a) - dz * Math.sin(a), dx * Math.sin(a) + dz * Math.cos(a)];
};
/** The other way about: a place in the courtyard's own metres, in the world. */
export const courtAt = (u, v) => { const a = UNIVERSITY.yaw + COURT.turn, c = Math.cos(a), s = Math.sin(a); return [UNIVERSITY.x + u * c + v * s, UNIVERSITY.z - u * s + v * c]; };
export const inCourt = (x, z) => { const [u, v] = court(x, z); return Math.abs(u) < 7.6 && v > 39.4 && v < 52.6; };

/** 0 down the ride cut from the gate of the University's town toward the
    bridge, so that the doors of the Archives are seen from where you come in;
    1 everywhere else. */
export function outsideDoors(x, z) {
  const U = UNIVERSITY, dx = x - U.x, dz = z - U.z, along = dx * Math.sin(U.yaw) + dz * Math.cos(U.yaw);
  return along > 0 && along < 190 && Math.abs(dx * Math.cos(U.yaw) - dz * Math.sin(U.yaw)) < 9 ? 0 : 1;
}

export function treeDensity(x, z, h, b) {
  if (h < WORLD.seaLevel + 1.6 || h > 150) return 0;
  let d;
  switch (b) {
    case BIOME.FOREST: d = 1.0; break;
    case BIOME.MARSH: d = 0.58; break;
    case BIOME.FIELD: d = 0.22; break;
    case BIOME.HIGHLAND: d = 0.20; break;
    case BIOME.BEACH: d = 0.035; break;    // a few palms above the tideline
    case BIOME.DESERT: d = 0.015; break;   // and almost nothing out here
    case BIOME.SNOW: d = 0.14; break;
    case BIOME.VOLCANO: d = 0.05; break;
    default: d = 0.05;
  }
  // nothing holds above the treeline, wherever the biome says otherwise
  if (h > 120) d *= Math.max(0, 1 - (h - 120) / 40);
  /* The Eld closes over your head. Deep in it every candidate takes,
     and the crowns run together into one roof. */
  const eld = eldDepth(x, z);
  if (eld > 0) d = Math.min(1, d + eld * 1.1);
  const wood = trebonWood(x, z);
  if (havenLawn(x, z)) return 0;
  // a clearing is only a clearing if there are trees round it
  const out = fromTree(x, z);
  if (out < LIGHTNING.open + 24) return out < LIGHTNING.open ? 0 : Math.max(d, 0.7);
  if (wood > 0) d = d * (1 - wood) + trebonTrees(x, z) * wood;
  // the wood round Haven comes this far, and would stand in the Mauthens' yard
  if (trackDist(x, z) < 4 || inHaert(x, z) || Math.hypot(x - TREBON.farm.x, z - TREBON.farm.z) < 30) return 0;
  return Math.max(d, universityWood(x, z)) * outsideDoors(x, z);
}

export function grassDensity(x, z, h, b) {
  const [u, v] = court(x, z);
  if (Math.hypot(u - COURT.grate[0], v - COURT.grate[1]) < 2.3) return 0;          // somebody goes in and out here
  if (h < WORLD.seaLevel + 0.15) return 0;
  switch (b) {
    case BIOME.FIELD: return 1.0;
    case BIOME.FOREST: return 0.72 * (1 - 0.86 * smooth(0.1, 0.6, eldDepth(x, z)));     // it needs light
    case BIOME.MARSH: return 0.85;
    case BIOME.HIGHLAND: return 0.34;
    case BIOME.BEACH: return 0.05;     // marram in the dunes, not a lawn
    case BIOME.SNOW: return 0.04;
    case BIOME.DESERT: return 0.03;
    case BIOME.VOLCANO: return 0.04;
    default: return 0.2;
  }
}
