/* ============================================================
   THE FOUR CORNERS FIELD — the land itself
   Seeded simplex noise, the height field, biomes, and the
   deterministic scatter that decides where waystones, delves,
   camps, chests and runes stand.
   ============================================================ */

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
let FLOW = null;       // how much water passes through each cell
let FLOW_MAX = 1;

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
  radius: 1850,          // playable land radius, metres
  extent: 4200,          // total square the map covers
  seaLevel: 0,
  maxHeight: 260,
};

let n1, n2, n3, n4;

/** Point the whole world generator at a different number. Everything that
    reads the land — heights, biomes, POI placement — goes through these. */
export function reseed(seed) {
  SEED = (seed >>> 0) || 1;
  FIELD = null; FLOW = null;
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
const smooth = (a, b, t) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); };

/* ---- fixed landmarks the terrain bends around ---- */
export const UNIVERSITY = { x: 40, z: -520 };      // the University and its Archives
export const PLATEAU = { x: -120, z: 760, r: 300 };   // the hill road above Imre, where you start

/* ============================================================
   Height field

   rawHeight() is the analytic field: continents, ranges, rolling
   detail. It is only ever the starting point. The land the player
   actually walks is baked once into a grid and then eroded, because
   water and gravity are what turn noise into landforms.
   ============================================================ */
function rawHeight(x, z) {
  const d = Math.hypot(x, z) / WORLD.radius;
  const coast = smooth(1.12, 0.52, d);                 // 1 inland, 0 out at sea
  if (coast <= 0.001) return -34;

  // continental shape
  let base = (fbm(n1, x, z, 4, 0.00052) * 0.5 + 0.5);
  let land = base * coast - 0.30;
  let h = land * 300;

  // mountain ranges, strongest where the continent is already high
  const mMask = smooth(28, 110, h);
  if (mMask > 0.002) {
    const r = ridged(n2, x, z, 5, 0.00115);
    h += r * r * 300 * mMask;
  }

  // rolling detail
  h += fbm(n3, x, z, 4, 0.0036) * 16;
  h += fbm(n4, x, z, 3, 0.019) * 2.6;

  // the open country south of the University, kept walkable
  const fd = Math.hypot(x - 10, z - 120) / 620;
  const field = smooth(1.0, 0.25, fd);
  if (field > 0) h = h * (1 - field * 0.72) + (14 + fbm(n3, x, z, 3, 0.004) * 6) * field * 0.72;

  // the hill above Imre: a flat shelf with steep sides
  const pd = Math.hypot(x - PLATEAU.x, z - PLATEAU.z);
  if (pd < PLATEAU.r + 130) {
    const top = smooth(PLATEAU.r + 55, PLATEAU.r - 20, pd);
    h = h * (1 - top) + (92 + fbm(n4, x, z, 3, 0.006) * 5) * top;
  }

  // the Archives stand on their own rise
  for (const t of TOWNS) {
    const td = Math.hypot(x - t.x, z - t.z);
    if (td < t.r + 70) {
      const flat = smooth(t.r + 60, t.r * 0.55, td);
      if (flat > 0) {
        if (t.base === undefined) t.base = Math.max(6, h);
        h = h * (1 - flat) + t.base * flat;
      }
    }
  }

  const cd = Math.hypot(x - UNIVERSITY.x, z - UNIVERSITY.z);
  if (cd < 240) {
    const spire = smooth(235, 70, cd);
    h = h * (1 - spire) + (150 + 46 * smooth(150, 0, cd)) * spire;
  }

  return h;
}

/* ============================================================
   The baked, eroded field
   ============================================================ */
const GRID = 1024;                       // cells across the playable square
const GRID_HALF = 2100;                  // metres from centre to grid edge
const GRID_STEP = (GRID_HALF * 2) / (GRID - 1);

/** Re-impose the places that have to stay flat whatever the water did. */
function carveLandmarks(x, z, h) {
  const fd = Math.hypot(x - 10, z - 120) / 620;
  const field = smooth(1.0, 0.25, fd);
  if (field > 0) h = h * (1 - field * 0.5) + (14 + fbm(n3, x, z, 3, 0.004) * 6) * field * 0.5;

  const pd = Math.hypot(x - PLATEAU.x, z - PLATEAU.z);
  if (pd < PLATEAU.r + 130) {
    const top = smooth(PLATEAU.r + 55, PLATEAU.r - 20, pd);
    h = h * (1 - top) + (92 + fbm(n4, x, z, 3, 0.006) * 5) * top;
  }

  for (const t of TOWNS) {
    const td = Math.hypot(x - t.x, z - t.z);
    if (td < t.r + 70) {
      const flat = smooth(t.r + 60, t.r * 0.55, td);
      if (flat > 0) {
        if (t.base === undefined) t.base = Math.max(6, h);
        h = h * (1 - flat) + t.base * flat;
      }
    }
  }

  const cd = Math.hypot(x - UNIVERSITY.x, z - UNIVERSITY.z);
  if (cd < 240) {
    const spire = smooth(235, 70, cd);
    h = h * (1 - spire) + (150 + 46 * smooth(150, 0, cd)) * spire;
  }
  return h;
}

/** Bake the analytic field, then run water and gravity over it. */
export async function bakeTerrain(hydraulic, thermal, flowMap, onStep, resolveWater) {
  const tick = onStep || (() => {});
  const f = new Float32Array(GRID * GRID);

  tick('laying down the bedrock');
  for (let j = 0; j < GRID; j++) {
    const z = -GRID_HALF + j * GRID_STEP;
    for (let i = 0; i < GRID; i++) {
      f[j * GRID + i] = rawHeight(-GRID_HALF + i * GRID_STEP, z);
    }
  }
  await new Promise(r => setTimeout(r, 0));

  // run the rain in slices so the loading bar keeps moving and the tab
  // never looks hung
  const SLICES = 8, PER = 16000;
  const rand = mulberry(WORLD.seed ^ 0x51ed270b);
  for (let s = 0; s < SLICES; s++) {
    tick('letting the rain cut it');
    hydraulic(f, GRID, {
      droplets: PER, lifetime: 38, radius: 3.0,
      erodeRate: 0.34, depositRate: 0.28, capacityFactor: 3.6, rand,
    });
    await new Promise(r => setTimeout(r, 0));
  }

  tick('letting the slopes fall');
  thermal(f, GRID, { iterations: 9, talus: 0.70, rate: 0.5, cell: GRID_STEP * 0.22 });
  await new Promise(r => setTimeout(r, 0));

  tick('letting the water find the sea');
  resolveWater(f, GRID, { sea: 0, minLake: 240, lift: 0.8 });
  await new Promise(r => setTimeout(r, 0));

  tick('finding where the water runs');
  const flow = flowMap(f, GRID);
  let fmax = 1;
  for (let i = 0; i < flow.length; i++) if (flow[i] > fmax) fmax = flow[i];

  // the flat places have to survive the weather
  for (let j = 0; j < GRID; j++) {
    const z = -GRID_HALF + j * GRID_STEP;
    for (let i = 0; i < GRID; i++) {
      const k = j * GRID + i;
      f[k] = carveLandmarks(-GRID_HALF + i * GRID_STEP, z, f[k]);
    }
  }

  FIELD = f; FLOW = flow; FLOW_MAX = fmax;
  tick('the land has settled');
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
  const fx = (x + GRID_HALF) / GRID_STEP;
  const fz = (z + GRID_HALF) / GRID_STEP;
  if (fx < 0 || fz < 0 || fx >= GRID - 1 || fz >= GRID - 1) return null;
  const i = fx | 0, j = fz | 0;
  const tx = fx - i, tz = fz - j;
  const k = j * GRID + i;
  return grid[k] * (1 - tx) * (1 - tz) + grid[k + 1] * tx * (1 - tz)
       + grid[k + GRID] * (1 - tx) * tz + grid[k + GRID + 1] * tx * tz;
}

/** The ground the game runs on: eroded rock plus a breath of fine detail. */
export function heightAt(x, z) {
  if (!FIELD) return rawHeight(x, z);
  const h = sampleField(FIELD, x, z);
  if (h === null) return rawHeight(x, z);
  if (h < -12) return h;
  /* High-frequency relief the grid is too coarse to hold — but it has to
     die out at the waterline. Half a metre of jitter either side of zero
     re-cuts the coast into thousands of puddles after the water has
     already been resolved, which is exactly what it used to look like. */
  const nearSea = Math.min(1, Math.abs(h) / 2.2);
  return h + fbm(n4, x, z, 2, 0.055) * 0.5 * nearSea * nearSea;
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

export function climateAt(x, z) {
  return {
    temp: fbm(n2, x + 9000, z - 4000, 3, 0.00044),
    moist: fbm(n4, x - 6000, z + 7000, 3, 0.00058),
  };
}

export function biomeAt(x, z, h, steep) {
  if (h === undefined) h = heightAt(x, z);
  if (h < 0.2) return BIOME.OCEAN;
  const { temp, moist } = climateAt(x, z);
  if (h < 2.6) return BIOME.BEACH;
  if (h > 168) return BIOME.SNOW;
  if (temp > 0.42 && h > 90) return BIOME.VOLCANO;
  if (h > 112 || (steep !== undefined && steep > 0.62)) return BIOME.HIGHLAND;
  if (temp > 0.26 && moist < -0.08) return BIOME.DESERT;
  if (moist > 0.26 && h < 30) return BIOME.MARSH;
  if (moist > 0.05) return BIOME.FOREST;
  return BIOME.FIELD;
}

/* Palettes are pitched bright and slightly desaturated so the fog can
   wash distant land toward the sky, the way aerial perspective does. */
export const BIOME_COLOR = {
  [BIOME.OCEAN]: [0x8d8059, 0x7d7150],   // seabed silt, seen through the water
  [BIOME.BEACH]: [0xd9cc9a, 0xcbbd8a],
  [BIOME.FIELD]: [0x6d9a46, 0x7cab52],
  [BIOME.FOREST]: [0x4f7f3c, 0x5c8c44],
  [BIOME.HIGHLAND]: [0x8a8470, 0x968f7c],
  [BIOME.SNOW]: [0xe8eef2, 0xdbe4ea],
  [BIOME.DESERT]: [0xd8c288, 0xcbb479],
  [BIOME.MARSH]: [0x5d7f4e, 0x6a8a58],
  [BIOME.VOLCANO]: [0x6b4a42, 0x5c3e38],
};
const ROCK = [0x8e8775, 0x7e7768];
const CLIFF = [0x9a917c, 0x857d6b];

export function colorAt(x, z, h, steep) {
  const b = biomeAt(x, z, h, steep);
  const jitter = hash2(Math.floor(x / 7), Math.floor(z / 7), 11) > 0.5 ? 1 : 0;
  let c = BIOME_COLOR[b][jitter];

  if (steep > 0.58 && b !== BIOME.SNOW) c = (steep > 0.72 ? CLIFF : ROCK)[jitter];
  if (b === BIOME.SNOW && steep > 0.74) c = CLIFF[jitter];

  // exposed rock is bedded, not uniform: bands of harder and softer stone
  // run level through it, and a cut hillside shows the edges of them
  if (steep > 0.52 && b !== BIOME.SNOW) {
    const band = Math.sin(h * 0.42 + fbm(n3, x, z, 2, 0.01) * 2.2);
    const k = 1 + band * 0.11;
    c = ((Math.min(255, ((c >> 16) & 255) * k) & 255) << 16)
      | ((Math.min(255, ((c >> 8) & 255) * k) & 255) << 8)
      | (Math.min(255, (c & 255) * (k + 0.02)) & 255);
  }

  // ground is never one colour over a hillside: patches dry out, moss takes
  // the damp hollows, and thin soil shows the stone under it
  if (b !== BIOME.SNOW && steep < 0.62) {
    const patch = fbm(n2, x, z, 3, 0.021);
    const fine = fbm(n4, x, z, 2, 0.14);
    if (patch > 0.14) c = mixHex(c, 0x8a8464, Math.min(0.34, (patch - 0.14) * 1.4));  // dry
    else if (patch < -0.16) c = mixHex(c, 0x3c5a30, Math.min(0.42, (-patch - 0.16) * 1.8)); // damp
    if (fine > 0.3) c = mixHex(c, 0x7d7362, Math.min(0.3, (fine - 0.3) * 0.9));       // soil
  }

  /* the road: fitted stone down the middle, a gravel verge either side,
     and the whole thing only on ground dry enough to have been built on */
  if (h > 1.5) {
    const rd = roadDist(x, z);
    if (rd < ROAD_EDGE) {
      const cobble = hash2(Math.floor(x / 1.6), Math.floor(z / 1.6), 83) > 0.5 ? 0x8a8378 : 0x767065;
      const verge = 0x9a8f73;
      if (rd < ROAD_W * 0.5) c = cobble;
      else c = mixHex(c, verge, 1 - (rd - ROAD_W * 0.5) / (ROAD_EDGE - ROAD_W * 0.5));
    }
  }

  // where water collects it leaves its mark: silt, then green, then the
  // dark wet bed of a channel that still runs
  const flow = flowAt(x, z);
  if (flow > 0.18 && h > 0.5 && b !== BIOME.SNOW) {
    const t = Math.min(1, (flow - 0.18) / 0.55);
    const wet = flow > 0.62 ? 0x3f4c42 : 0x6a7a44;
    c = mixHex(c, wet, t * 0.78);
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
  RUNE: 'rune', STATUE: 'statue', INN: 'inn', UNIVERSITY: 'university', TOWN: 'town',
};

/* Waystones stand at the old crossroads of the Four Corners. Each one you
   wake draws its own stretch of country onto your map. */
const WAYSTONE_SITES = [
  { x: -120, z: 700, name: 'IMRE' },
  { x: 760, z: 300, name: 'THE GREAT STONE ROAD' },
  { x: -820, z: 240, name: 'THE ELD' },
  { x: 320, z: -180, name: 'THE UNIVERSITY' },
  { x: 1180, z: -520, name: 'VINTAS' },
  { x: -1120, z: -600, name: 'THE STORMWAL' },
  { x: -400, z: 1340, name: 'TARBEAN' },
  { x: 980, z: 1060, name: 'SEVEREN' },
  { x: -1380, z: 820, name: 'ADEMRE' },
  { x: 540, z: -1240, name: 'TREBON' },
];

const CELL = 205;

/* ============================================================
   The Great Stone Road

   It was a name with nothing under it. The road is a polyline
   through the crossroads the waystones mark; everything near it
   is paved rather than grown, and nothing is planted on it.
   ============================================================ */
export const ROAD = [
  [-400, 1340], [-120, 700], [320, -180], [760, 300], [980, 1060],
];
/* The road runs between places, so there have to be places at the ends
   of it. Both termini carry a town; the terrain is levelled under them
   and nothing is planted inside the walls. */
export const TOWNS = [
  { x: -400, z: 1340, r: 78, name: 'TARBEAN' },
  { x: 980, z: 1060, r: 72, name: 'SEVEREN' },
];

export function townDist(x, z) {
  let best = Infinity;
  for (const t of TOWNS) best = Math.min(best, Math.hypot(x - t.x, z - t.z) - t.r);
  return best;
}

const ROAD_W = 7.0;          // metres of carriageway
const ROAD_EDGE = 13.0;      // metres to the outside of the verge

/* Cumulative length along the road, so anything walking it can be
   placed by distance travelled rather than by segment bookkeeping. */
export const ROAD_RUN = (() => {
  const run = [0];
  for (let i = 0; i < ROAD.length - 1; i++) {
    run.push(run[i] + Math.hypot(ROAD[i + 1][0] - ROAD[i][0], ROAD[i + 1][1] - ROAD[i][1]));
  }
  return run;
})();
export const ROAD_LENGTH = ROAD_RUN[ROAD_RUN.length - 1];

/** A point and heading `s` metres along the road. */
export function roadPointAt(s) {
  const d = Math.max(0, Math.min(ROAD_LENGTH - 0.01, s));
  let i = 0;
  while (i < ROAD_RUN.length - 2 && ROAD_RUN[i + 1] <= d) i++;
  const [ax, az] = ROAD[i], [bx, bz] = ROAD[i + 1];
  const seg = ROAD_RUN[i + 1] - ROAD_RUN[i];
  const t = (d - ROAD_RUN[i]) / seg;
  const len = Math.hypot(bx - ax, bz - az);
  return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, dx: (bx - ax) / len, dz: (bz - az) / len };
}

/** Nearest point on the road: its distance and how far along it sits. */
export function roadProject(x, z) {
  let best = Infinity, bestS = 0;
  for (let i = 0; i < ROAD.length - 1; i++) {
    const [ax, az] = ROAD[i], [bx, bz] = ROAD[i + 1];
    const dx = bx - ax, dz = bz - az;
    const len2 = dx * dx + dz * dz;
    let t = ((x - ax) * dx + (z - az) * dz) / len2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const d = Math.hypot(x - (ax + dx * t), z - (az + dz * t));
    if (d < best) { best = d; bestS = ROAD_RUN[i] + t * Math.sqrt(len2); }
  }
  return { dist: best, s: bestS };
}

/** Distance from (x,z) to the nearest point on the road centreline. */
export function roadDist(x, z) {
  let best = Infinity;
  for (let i = 0; i < ROAD.length - 1; i++) {
    const [ax, az] = ROAD[i], [bx, bz] = ROAD[i + 1];
    const dx = bx - ax, dz = bz - az;
    const len2 = dx * dx + dz * dz;
    let t = ((x - ax) * dx + (z - az) * dz) / len2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = ax + dx * t, pz = az + dz * t;
    const d = Math.hypot(x - px, z - pz);
    if (d < best) best = d;
  }
  return best;
}

/** All POIs, built once at load. */
export function buildPOIs() {
  const list = [];
  const push = (kind, x, z, extra) => {
    const h = heightAt(x, z);
    if (h < 3 && kind !== POI.RUNE) return;
    list.push({ kind, x, z, y: h, id: kind + ':' + Math.round(x) + ':' + Math.round(z), ...extra });
  };

  // waystones: nudge each onto the highest nearby spot so they read as landmarks
  WAYSTONE_SITES.forEach((t, i) => {
    let bx = t.x, bz = t.z, bh = heightAt(t.x, t.z);
    for (let a = 0; a < 24; a++) {
      const th = a / 24 * Math.PI * 2, r = 60 + (a % 3) * 45;
      const x = t.x + Math.cos(th) * r, z = t.z + Math.sin(th) * r;
      const h = heightAt(x, z);
      if (h > bh && h < 200) { bh = h; bx = x; bz = z; }
    }
    if (bh < 4) return;
    push(POI.WAYSTONE, bx, bz, { name: t.name, region: i });
  });

  push(POI.UNIVERSITY, UNIVERSITY.x, UNIVERSITY.z, { name: 'THE FOUR CORNERS UNIVERSITY' });

  // the road has to run between somewhere and somewhere else
  TOWNS.forEach((t, i) => push(POI.TOWN, t.x, t.z, { name: t.name, radius: t.r, seed: 101 + i * 37 }));

  const n = Math.ceil(WORLD.radius * 2 / CELL);
  for (let cz = -n; cz <= n; cz++) {
    for (let cx = -n; cx <= n; cx++) {
      const r0 = hash2(cx, cz, 7);
      const px = cx * CELL + (hash2(cx, cz, 13) - 0.5) * CELL * 0.8;
      const pz = cz * CELL + (hash2(cx, cz, 17) - 0.5) * CELL * 0.8;
      if (Math.hypot(px, pz) > WORLD.radius * 0.97) continue;
      const h = heightAt(px, pz);
      if (h < 3) continue;
      const st = slopeAt(px, pz).steep;

      if (r0 < 0.26 && st < 0.44) push(POI.DELVE, px, pz, { variant: Math.floor(hash2(cx, cz, 23) * 4) });
      else if (r0 < 0.50 && st < 0.40) push(POI.CAMP, px, pz, { size: 2 + Math.floor(hash2(cx, cz, 29) * 3) });
      else if (r0 < 0.63 && st < 0.52) push(POI.CHEST, px, pz, { loot: Math.floor(hash2(cx, cz, 31) * 6) });
      else if (r0 < 0.68 && st < 0.34) push(POI.INN, px, pz, {});
      else if (r0 < 0.72 && st < 0.32) push(POI.STATUE, px, pz, {});

      // runes hide in the gaps between everything else
      for (let k = 0; k < 2; k++) {
        const kr = hash2(cx * 31 + k, cz * 17 - k, 41);
        if (kr > 0.42) continue;
        const kx = cx * CELL + (hash2(cx + k, cz, 53) - 0.5) * CELL;
        const kz = cz * CELL + (hash2(cx, cz + k, 59) - 0.5) * CELL;
        if (Math.hypot(kx, kz) > WORLD.radius * 0.97) continue;
        if (heightAt(kx, kz) < 2) continue;
        push(POI.RUNE, kx, kz, { style: Math.floor(hash2(cx + k, cz + k, 61) * 3) });
      }
    }
  }
  return list;
}

/* ============================================================
   Coarse heightmap — feeds the pause map, the water shader's
   shoreline, and the distance haze. One pass at load.
   ============================================================ */
export function buildHeightmap(size = 512) {
  const data = new Float32Array(size * size);
  const biome = new Uint8Array(size * size);
  const step = WORLD.extent / size;
  const half = WORLD.extent / 2;
  for (let j = 0; j < size; j++) {
    const z = -half + j * step;
    for (let i = 0; i < size; i++) {
      const x = -half + i * step;
      const h = heightAt(x, z);
      data[j * size + i] = h;
      biome[j * size + i] = biomeAt(x, z, h, 0);
    }
  }
  return { size, step, half, data, biome };
}

export function sampleHeightmap(hm, x, z) {
  const fx = (x + hm.half) / hm.step, fz = (z + hm.half) / hm.step;
  const i = Math.max(0, Math.min(hm.size - 1, Math.round(fx)));
  const j = Math.max(0, Math.min(hm.size - 1, Math.round(fz)));
  return hm.data[j * hm.size + i];
}

/* ============================================================
   Flora density — what grows where, used by the scatterers
   ============================================================ */
export function treeDensity(x, z, h, b) {
  if (h < 2.5 || h > 150) return 0;
  switch (b) {
    case BIOME.FOREST: return 0.85;
    case BIOME.MARSH: return 0.45;
    case BIOME.FIELD: return 0.16;
    case BIOME.HIGHLAND: return 0.10;
    case BIOME.DESERT: return 0.02;
    case BIOME.SNOW: return 0.12;
    default: return 0.04;
  }
}

export function grassDensity(x, z, h, b) {
  if (h < 1.0) return 0;
  switch (b) {
    case BIOME.FIELD: return 1.0;
    case BIOME.FOREST: return 0.72;
    case BIOME.MARSH: return 0.85;
    case BIOME.HIGHLAND: return 0.3;
    case BIOME.BEACH: return 0.12;
    case BIOME.SNOW: return 0.05;
    case BIOME.DESERT: return 0.08;
    default: return 0.2;
  }
}
