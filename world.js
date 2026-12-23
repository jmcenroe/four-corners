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
let FLIGHT = null;      // the two ends of Severen's stair, see flightEnds
let FLOW = null;       // how much water passes through each cell
let FLOW_MAX = 1;
let ROADW = null;      // 0..255 — how much a cell belongs to the graded road
let ROAD_PROF = null;  // the surveyed height of the road, station by station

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
  /* Where the water is.

     It was 0, and nothing honoured it. The coast falloff puts the
     open ocean out past d = 1.12, which is 2072 m — beyond the 1850 m
     you can walk — so inside the playable world the field never went
     below zero at all: measured, exactly 0.00 minimum over 97,000
     samples. What the land does have is a continental shelf of flat
     ground between 0 and about a metre, 93% of it around the rim and
     99% of it one connected body. That shelf is the sea. It was
     simply never drawn as one, because the water sheet discards
     anything shallower than 0.45 m *below* zero.

     So the waterline moves up to meet the land instead of the land
     being dug down to meet it, and everything reads this one number:
     the sheet, the biome, the map, and whether you are swimming. */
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
  FIELD = null; FLOW = null; ROADW = null; ROAD_PROF = null; FLIGHT = null;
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
/* ============================================================
   THE FOUR CORNERS, AS THE BOOKS DRAW IT

   The compression, decided once rather than per-place: the real Four
   Corners is continental and this is a 4.2 km square with an 1850 m
   playable radius, so **one kilometre of map stands for roughly two
   hundred of world**. Everything below is placed to keep the
   *relationships* true — what is near what, what is on which side of
   what, what you have to cross to get there — and nothing is placed
   to keep a distance true, because at this scale no distance can be.

   North is -z, east is +x, which is the handedness the compass and
   the minimap arrow already use.

       -z  N        RALIEN · CEALD        CERSHAEN · MODEG
            TREBON                                  ADEMRE · HAERT
     -x W  HALLOWFELL  UNIVERSITY·IMRE   ATUR   THE ELD   TINUE   E +x
                  ANILIN            LEVINSHIR        STORMWAL
                   the start           SMALL KINGDOMS   SEVEREN
                 TARBEAN (coast)   JUNPUI        RENERE · VINTAS
       +z  S        YLL · the Centhe Sea          NEWARRE
   ============================================================ */
/* The mountain wall down the EAST of the map — the far edge of the
   Four Corners, with Ademre and Haert high in it and everything else
   in front of it to the west. It stood in the west for a long time,
   which put Ademre on the wrong side of the world and left Vintas
   with no eastern wall at all. */
export const STORMWAL = { x: 1420, z: -420, halfWidth: 270, halfLength: 800, height: 215, apron: 560, southReach: 1180 };
export const UNIVERSITY = { x: -380, z: -560 };    // the University and its Archives
export const IMRE = { x: -170, z: -470 };          // across the Omethi from it
export const PLATEAU = { x: -205, z: 240, r: 300 };   // the hill road below Imre, where you start

/* ============================================================
   Height field

   rawHeight() is the analytic field: continents, ranges, rolling
   detail. It is only ever the starting point. The land the player
   actually walks is baked once into a grid and then eroded, because
   water and gravity are what turn noise into landforms.
   ============================================================ */
/** The larger of two heights, with the corner between them rounded off. */
const blendMax = (a, b, k) => {
  const t = Math.max(0, k - Math.abs(a - b)) / k;
  return Math.max(a, b) + t * t * k * 0.25;
};

/* The Stormwal: the wall Ademre lives behind, and the reason Ademre
   is a different country and not a different county. Noise alone gave
   it fourteen metres of hill, which is not a barrier anyone would
   name. It is raised before the rain so the rain cuts valleys in it.

   It was a straight box laid over the land with `max`: ruled edges, a
   square end, and its northern third standing in open sea. So now the
   crest wanders, the edge is bent by noise, both ends run down, and
   the ground is lifted a long way out in front of it. That apron is
   what joins it to the country: without it the coast comes in behind
   the range on some seeds. It goes in before the towns, so Severen is
   levelled into the foothills rather than buried under them. */
function raiseStormwal(x, z, h) {
  const S = STORMWAL;
  if (x < S.x - S.apron - 400) return h;
  const along = (z - S.z) / S.halfLength;               // -1 north end, 1 south end
  if (along < -1.6 || along > 2.4) return h;
  const crestX = S.x - 190 * smooth(0.3, 1.2, -along) - 70 * smooth(0.5, 1.2, along)
    + fbm(n1, 731, z, 2, 0.0021) * 110;
  const across = x - crestX + fbm(n2, x, z, 3, 0.0034) * 130;
  const end = Math.abs(along) + fbm(n4, x, z, 2, 0.0026) * 0.16;

  // the country in front of it, rising toward its foot
  const near = across < 0 ? smooth(S.apron, 90, -across) : smooth(S.halfWidth + 60, 60, across);
  // carried on south past the last peak, or Newarre is an island
  const reach = along > 0 ? end * S.halfLength / S.southReach : end;
  const lift = near * smooth(1.32, 0.8, reach);
  if (lift <= 0) return h;
  h = blendMax(h, -34 + 72 * lift + fbm(n3, x, z, 4, 0.0052) * 20 * lift, 26);

  // and the range itself, added to that ground rather than laid over it
  const rock = smooth(across < 0 ? S.halfWidth * 1.25 : S.halfWidth, 0, Math.abs(across))
    * smooth(1.12, 0.5, end);
  if (rock > 0) {
    const r = ridged(n3, x, z, 5, 0.0026);
    h = blendMax(h, 30 + S.height * rock * (0.5 + r * 0.85), 30);
  }
  return h;
}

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

  h = raiseStormwal(x, z, h);

  // the Archives stand on their own rise
  for (const t of TOWNS) {
    const td = townEdge(t, x, z);
    if (td < 70) {
      const flat = smooth(60, -t.r * 0.35, td);
      if (flat > 0) {
        if (t.base === undefined) t.base = Math.max(6, Math.min(t.highest ?? Infinity, h));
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
    const td = townEdge(t, x, z);
    if (td < 70) {
      const flat = smooth(60, -t.r * 0.35, td);
      if (flat > 0) {
        if (t.base === undefined) t.base = Math.max(6, Math.min(t.highest ?? Infinity, h));
        h = h * (1 - flat) + t.base * flat;
      }
    }
  }

  const cd = Math.hypot(x - UNIVERSITY.x, z - UNIVERSITY.z);
  if (cd < 240) {
    const spire = smooth(235, 70, cd);
    h = h * (1 - spire) + (150 + 46 * smooth(150, 0, cd)) * spire;
  }

  /* The ring in the Eld stands on dry ground. Where the sea had taken its
     hollow it was dropped from the world without a word, one seed in
     twelve. Only ever raises, so a ring that was already dry is unmoved. */
  const rd = Math.hypot(x - FAE_RING.x, z - FAE_RING.z);
  if (rd < 70) h = Math.max(h, 5 * smooth(70, 22, rd));

  /* Give the sea a floor that goes somewhere.

     Measured over 20,000 water cells, 99% sat at exactly 0.00 — the
     shelf inside the playable radius is a dead-flat slab, because the
     coast falloff puts the real ocean out past 2072 m and everything
     inside it was filled level. Water of one depth everywhere reads
     as a flooded floor however well it is shaded.

     So the seabed shelves away: a hand's depth at the tideline,
     deepening with distance out. That is also what makes the shallows
     legible as shallows and gives the water colour something to work
     with. Only ground already under the waterline is touched, and it
     goes here rather than in rawHeight so the rain does not fill it
     straight back in. */
  if (h < WORLD.seaLevel) {
    const out = smooth(0.70, 1.12, Math.hypot(x, z) / WORLD.radius);
    h = Math.min(h, WORLD.seaLevel - 0.35 - out * out * 24);
  }
  return h;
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

export async function bakeTerrain(hydraulic, thermal, flowMap, onStep, resolveWater) {
  const tick = onStep || (() => {});
  const f = new Float32Array(GRID * GRID);
  // a new seed is a new land: the levelled height under each town has to
  // be measured again rather than carried over from the last world
  for (const t of TOWNS) delete t.base;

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

  // the flat places have to survive the weather
  for (let j = 0; j < GRID; j++) {
    const z = -GRID_HALF + j * GRID_STEP;
    for (let i = 0; i < GRID; i++) {
      const k = j * GRID + i;
      f[k] = carveLandmarks(-GRID_HALF + i * GRID_STEP, z, f[k]);
    }
  }

  // after the landmarks: read before them, a carved hill wore the streams
  // of the ground it replaced
  tick('finding where the water runs');
  const flow = flowMap(f, GRID);
  let fmax = 1;
  for (let i = 0; i < flow.length; i++) if (flow[i] > fmax) fmax = flow[i];

  tick('cutting the road through');
  gradeRoad(f);
  await new Promise(r => setTimeout(r, 0));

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
    /* A rectangular site is levelled as a rectangle, turned to match
       the thing that will stand on it. A delve's slab is five metres
       by six and it is rigid, so it needs that ledge flat — but a disc
       big enough to contain it also flattens the hillside either side,
       which is the ground the stair is supposed to be cut into. Level
       the ledge; leave the hill. */
    if (site.hw) { levelRect(site, samples); continue; }
    /* The flat has to be wider than the building, and not only because
       people clear ground around what they build. The field is a 1024
       grid over 4.2 km, so a cell is four metres: a pad the size of a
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
    const i0 = Math.max(0, Math.floor((x - rim + GRID_HALF) / GRID_STEP));
    const i1 = Math.min(GRID - 1, Math.ceil((x + rim + GRID_HALF) / GRID_STEP));
    const j0 = Math.max(0, Math.floor((z - rim + GRID_HALF) / GRID_STEP));
    const j1 = Math.min(GRID - 1, Math.ceil((z + rim + GRID_HALF) / GRID_STEP));
    for (let j = j0; j <= j1; j++) {
      const gz = -GRID_HALF + j * GRID_STEP;
      for (let i = i0; i <= i1; i++) {
        const gx = -GRID_HALF + i * GRID_STEP;
        const d = Math.hypot(gx - x, gz - z);
        if (d >= rim) continue;
        const w = smooth(rim, r, d);       // 1 on the pad, 0 at the rim
        const k = j * GRID + i;
        FIELD[k] = FIELD[k] * (1 - w) + level * w;
      }
    }
  }
  FLIGHT = null;
}

/* The oriented-rectangle case of levelSites. Same median-of-the-ground
   rule; the only difference is the shape of the weight. */
function levelRect(site, samples) {
  const { x, z, yaw } = site;
  const c = Math.cos(yaw || 0), si = Math.sin(yaw || 0);
  const hw = Math.max(2, site.hw), hd = Math.max(2, site.hd);
  const RIM = 1.75;                        // blended back by here
  const reach = Math.hypot(hw, hd) * RIM;

  samples.length = 0;
  for (let a = -1; a <= 1; a++) {
    for (let b = -1; b <= 1; b++) {
      const lx = a * hw * 0.85, lz = b * hd * 0.85;
      const h = sampleField(FIELD, x + lx * c + lz * si, z - lx * si + lz * c);
      if (h !== null) samples.push(h);
    }
  }
  if (!samples.length) return;
  samples.sort((p, q) => p - q);
  const level = samples[samples.length >> 1];
  site.y = level;

  const i0 = Math.max(0, Math.floor((x - reach + GRID_HALF) / GRID_STEP));
  const i1 = Math.min(GRID - 1, Math.ceil((x + reach + GRID_HALF) / GRID_STEP));
  const j0 = Math.max(0, Math.floor((z - reach + GRID_HALF) / GRID_STEP));
  const j1 = Math.min(GRID - 1, Math.ceil((z + reach + GRID_HALF) / GRID_STEP));
  for (let j = j0; j <= j1; j++) {
    const gz = -GRID_HALF + j * GRID_STEP;
    for (let i = i0; i <= i1; i++) {
      const gx = -GRID_HALF + i * GRID_STEP;
      const dx = gx - x, dz = gz - z;
      // into the site's own frame, then a rounded-rectangle falloff
      const lx = Math.abs(dx * c - dz * si) / hw;
      const lz = Math.abs(dx * si + dz * c) / hd;
      const q = Math.max(lx, lz);
      if (q >= RIM) continue;
      const w = smooth(RIM, 1, q);         // 1 on the ledge, 0 at the rim
      const k = j * GRID + i;
      FIELD[k] = FIELD[k] * (1 - w) + level * w;
    }
  }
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

function gradeRoad(f) {
  const n = Math.ceil(ROAD_LENGTH / STATION) + 1;
  const ds = ROAD_LENGTH / (n - 1);
  const ground = new Float32Array(n);   // what the water left
  const prof = new Float32Array(n);     // what the road will sit at

  for (let i = 0; i < n; i++) {
    const pt = roadPointAt(i * ds);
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
     carries a quarter-kilometre of context instead of the ten metres a
     neighbour-smoothing pass manages. */
  let line = prof;
  for (let pass = 0; pass < 3; pass++) line = boxBlur(line, 11);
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

  /* Bring the road into a town at the level of the town's own floor.

     The town was flattened before this ran, and the surveyor's line
     knows nothing about that, so it went through Tarbean as a trench
     or a bank. Across the footprint the line is held to the pad;
     beyond it the line may stray from the pad by no more than the
     grade allows, up or down. Clamping between two slopes of
     ROAD_GRADE cannot make a steeper one, so the grade still holds
     exactly. The fill cap does not: a town above its country is
     reached up a longer bank. */
  for (const t of TOWNS) {
    if (!t.meetsRoad) continue;
    const at = roadProject(t.x, t.z).s;
    for (let i = 0; i < n; i++) {
      const slack = Math.max(0, Math.abs(i * ds - at) - t.r) * ROAD_GRADE;
      prof[i] = Math.max(t.base - slack, Math.min(t.base + slack, prof[i]));
    }
  }

  /* How far the earthworks reach either side, measured per station so the
     width changes smoothly along the road instead of per cell. */
  const reach = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const depth = Math.abs(prof[i] - ground[i]);
    reach[i] = ROAD_EDGE + Math.min(130, 9 + depth * 1.9);
  }

  ROAD_PROF = { n, ds, prof, ground, reach };

  // widest the works ever get, so most of the grid can be skipped outright
  let far = 0;
  for (let i = 0; i < n; i++) if (reach[i] > far) far = reach[i];

  // a box around the whole route, so most of a 1024 grid is never projected
  let bx0 = Infinity, bx1 = -Infinity, bz0 = Infinity, bz1 = -Infinity;
  for (const [rx, rz] of ROAD) {
    if (rx < bx0) bx0 = rx; if (rx > bx1) bx1 = rx;
    if (rz < bz0) bz0 = rz; if (rz > bz1) bz1 = rz;
  }
  bx0 -= far; bx1 += far; bz0 -= far; bz1 += far;

  const mask = new Uint8Array(GRID * GRID);
  for (let j = 0; j < GRID; j++) {
    const z = -GRID_HALF + j * GRID_STEP;
    if (z < bz0 || z > bz1) continue;
    for (let i = 0; i < GRID; i++) {
      const x = -GRID_HALF + i * GRID_STEP;
      if (x < bx0 || x > bx1) continue;
      const near = roadProject(x, z);
      if (near.dist > far) continue;
      const k = near.s / ds;
      const a = Math.max(0, Math.min(n - 1, Math.floor(k)));
      const b = Math.min(n - 1, a + 1);
      const t = k - a;
      const target = prof[a] + (prof[b] - prof[a]) * t;
      const out = reach[a] + (reach[b] - reach[a]) * t;
      if (near.dist >= out) continue;
      const w = smooth(out, ROAD_EDGE, near.dist);
      const q = j * GRID + i;
      f[q] = f[q] * (1 - w) + target * w;
      mask[q] = (w * 255) | 0;
    }
  }
  ROADW = mask;
}

/** How much of a cell is made road, 0..1 — used to keep detail noise off
    a surface that has been graded flat. */
function roadWeight(x, z) {
  if (!ROADW) return 0;
  const fx = (x + GRID_HALF) / GRID_STEP, fz = (z + GRID_HALF) / GRID_STEP;
  if (fx < 0 || fz < 0 || fx >= GRID - 1 || fz >= GRID - 1) return 0;
  const i = fx | 0, j = fz | 0, tx = fx - i, tz = fz - j, k = j * GRID + i;
  return (ROADW[k] * (1 - tx) * (1 - tz) + ROADW[k + 1] * tx * (1 - tz)
    + ROADW[k + GRID] * (1 - tx) * tz + ROADW[k + GRID + 1] * tx * tz) / 255;
}

/** The baked land as it stands, for anything that wants it on the GPU. */
export function bakedField() {
  return { size: GRID, step: GRID_STEP, half: GRID_HALF, data: FIELD };
}

/** The surveyed height of the carriageway `s` metres along the road. */
export function roadHeightAt(s) {
  if (!ROAD_PROF) return null;
  const { n, ds, prof } = ROAD_PROF;
  const k = Math.max(0, Math.min(n - 1, s / ds));
  const a = Math.floor(k), b = Math.min(n - 1, a + 1);
  return prof[a] + (prof[b] - prof[a]) * (k - a);
}

/* Severen is two tiers: the Sheer is a cliff with a city on either side of
   it. The field cannot hold one, its cells are four metres wide, so the
   step is worked out here from the plan: up behind the wall, up the stair
   through the middle of it, and running out into the hill beyond the walls.
   RISE is the height of it, STAIR the half width of the stair, RUN how far
   the stair reaches to either side of the wall, and WALK how far the paving
   along the top of it lies over the land. */
export const SHEER = { RISE: 5, BACK: 6.4, STAIR: 5, RUN: 4.4, STEPS: 20, WALK: 0.11 };
let TIER = null;
function tierAt() {
  if (!TIER) {
    const t = TOWNS.find(q => q.tier), r = t.r;
    const yaw = townGate(t).gateYaw;
    TIER = { x: t.x, z: t.z, c: Math.cos(yaw), s: Math.sin(yaw), at: -r * 1.5 * 0.06, w: r * 1.25 * 0.6, d: r * 1.5 * 0.58 };
  }
  return TIER;
}
function tierLift(x, z, back) {
  const T = tierAt(), dx = x - T.x, dz = z - T.z;
  if (Math.abs(dx) > 135 || Math.abs(dz) > 135) return 0;
  const px = Math.abs(dx * T.c - dz * T.s), up = T.at - (dx * T.s + dz * T.c);     // metres behind the face
  const out = Math.max(0, px - T.w), S = SHEER;
  if (!back && px < S.STAIR + 0.35) return S.RISE * Math.max(0, Math.min(1, (up + S.RUN) / (2 * S.RUN)));
  const wide = 0.3 + Math.min(30, out * 2.2);
  return S.RISE * smooth(0, 1, (up - back + 0.15 + out * 0.6) / wide) * smooth(34, 2, out) * smooth(34, 2, up + T.at - T.d);
}

/** The height of the street at the foot of the stair and of the one at its
    head. The steps are cut between these two and nothing else, and a man on
    them walks the line over their noses: the stair was once built from a
    height read partway up it, stood a metre and a quarter proud of the
    slope he was walking, and swallowed him to the shoulders. */
export function flightEnds() {
  if (!FLIGHT) {
    const T = tierAt(), S = SHEER;
    const street = v => { const z = T.at - v; return groundAt(T.x + z * T.s, T.z + z * T.c); };
    FLIGHT = { foot: street(-S.RUN - 0.6), head: street(S.RUN + 0.6) + S.RISE + S.WALK };
  }
  return FLIGHT;
}

/** The slope of the stair at (x, z), or null off it. */
export function flightAt(x, z) {
  const T = tierAt(), dx = x - T.x, dz = z - T.z, S = SHEER;
  if (Math.abs(dx * T.c - dz * T.s) > S.STAIR + 0.35) return null;
  const up = T.at - (dx * T.s + dz * T.c);
  if (Math.abs(up) > S.RUN) return null;
  const { foot, head } = flightEnds();
  return foot + (head - foot) * (up + S.RUN) / (2 * S.RUN);
}

/** The ground the game runs on: eroded rock plus a breath of fine detail. */
export function heightAt(x, z) {
  if (FIELD) { const y = flightAt(x, z); if (y !== null) return y; }
  return groundAt(x, z) + (FIELD ? tierLift(x, z, 0) : 0);
}

function groundAt(x, z) {
  if (!FIELD) return rawHeight(x, z);
  const h = sampleField(FIELD, x, z);
  if (h === null) return rawHeight(x, z);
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
   the foot of the Sheer. The mesh is a 2.4 m lattice: asked for a five
   metre step it draws a bank three metres wide that comes out through the
   face of the wall. So the drawn step stands back behind it, and the town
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

/* Ellipses, not discs: the Commonwealth is long north to south —
   Trebon at the top of it, Tarbean on the coast at the bottom — and a
   disc wide enough to hold both would swallow half the map. */
/* West to east, the way the books lay them out: open water, then the
   Commonwealth, then Atur, then the Eld with Modeg over it and the
   Small Kingdoms under it, then Vintas, and the Stormwal closing the
   whole thing off with Ademre in it. */
const NATIONS = [
  // temperate and green: the Commonwealth, Trebon to Tarbean
  { id: NATION.COMMONWEALTH, x: -480, z: -120, rx: 860, rz: 1760, pull: 0.8, temp: 0.02, moist: 0.14 },
  // Ceald sits north of the Commonwealth: drier, harder country
  { id: NATION.CEALD, x: -140, z: -1300, rx: 680, rz: 540, pull: 0.7, temp: 0.08, moist: -0.16 },
  /* The Aturan Empire takes the middle, between the Commonwealth and
     the Eld, with the Great Stone Road running the length of it. It
     was missing entirely, which left the road crossing four hundred
     miles of nobody's country. */
  { id: NATION.ATURAN, x: 420, z: -340, rx: 480, rz: 980, pull: 0.7, temp: 0.08, moist: 0.0 },
  // Modeg, north and cold, over the top of the Eld
  { id: NATION.MODEG, x: 860, z: -1180, rx: 600, rz: 520, pull: 0.7, temp: -0.2, moist: 0.05 },
  // the Small Kingdoms: warm, wet, broken up, south of the Eld
  { id: NATION.SMALL_KINGDOMS, x: 620, z: 640, rx: 520, rz: 440, pull: 0.6, temp: 0.16, moist: 0.18 },
  // Vintas is warmer and wetter still, and holds the Eld and Severen
  { id: NATION.VINTAS, x: 1120, z: 420, rx: 820, rz: 1150, pull: 0.8, temp: 0.16, moist: 0.2 },
  /* Ademre *is* the Stormwal — high in the range at the eastern edge
     of everything, which is what makes it a different country rather
     than a different county. High, cold and bare. */
  { id: NATION.ADEMRE, x: 1440, z: -680, rx: 400, rz: 720, pull: 0.9, temp: -0.26, moist: -0.1 },
  // Yll, out in the Centhe to the south-west
  { id: NATION.YLL, x: -1450, z: 1100, rx: 520, rz: 520, pull: 0.8, temp: 0.2, moist: 0.3 },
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

/** How much of what falls here falls as snow, 0 to 1. All of it by the
    height the ground goes white, and lower down in a cold country. */
export function snowfallAt(x, z, h = heightAt(x, z)) {
  const off = Math.hypot(x - UNIVERSITY.x, z - UNIVERSITY.z);
  if (off < 260) return 0;                    // the hill `biomeAt` keeps green
  const k = Math.max(0, Math.min(1, (h - Math.max(-0.3, Math.min(0.2, climateAt(x, z).temp)) * 60 - 132) / 24));
  return k * k * (3 - 2 * k) * Math.min(1, (off - 260) / 40);
}

/** Whether the ground here is snow you would leave a mark in. */
export const snowLies = (x, z, h = heightAt(x, z)) => {
  const { steep } = slopeAt(x, z);
  return steep < 0.46 && biomeAt(x, z, h, steep) === BIOME.SNOW && roadDist(x, z) > 5;
};

export function biomeAt(x, z, h, steep) {
  if (h === undefined) h = heightAt(x, z);
  // one waterline, the same one the water sheet and the swim test use
  if (h < WORLD.seaLevel) return BIOME.OCEAN;
  const { temp, moist } = climateAt(x, z);
  if (h < WORLD.seaLevel + 3.2) return BIOME.BEACH;
  /* The Eld is a place, not a roll of the dice. Without this the old
     forest only existed on seeds whose noise happened to put forest
     there — on this one its heart came out desert. */
  if (h < 150 && eldDepth(x, z) > 0.22) return BIOME.FOREST;
  /* The University stands on a carved hill nearly two hundred metres
     up, which trips the snow line — and a snowbound University is not
     a place in any book. Its own hill is exempt, the way the Eld is. */
  if (Math.hypot(x - UNIVERSITY.x, z - UNIVERSITY.z) < 260) return BIOME.HIGHLAND;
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

  /* the road: fitted stone down the middle, a gravel verge either side,
     and the whole thing only on ground dry enough to have been built on */
  if (h > 1.5) {
    const rd = roadDist(x, z);
    if (rd < ROAD_EDGE) {
      const cobble = hash2(Math.floor(x / 1.6), Math.floor(z / 1.6), 83) > 0.5 ? 0x8a8378 : 0x767065;
      const verge = 0x877b61;
      if (rd < ROAD_W * 0.5) c = cobble;
      else c = mixHex(c, verge, 1 - (rd - ROAD_W * 0.5) / (ROAD_EDGE - ROAD_W * 0.5));
    }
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
  RUNE: 'rune', STATUE: 'statue', INN: 'inn', UNIVERSITY: 'university', TOWN: 'town',
  FAERING: 'faering',
};

/* Waystones stand at the old crossroads of the Four Corners. Each one you
   wake draws its own stretch of country onto your map. */
/* The Four Corners, compressed to four kilometres. Relative position is
   kept where it can be: Imre across the river from the University, the
   road running from Tarbean on the southern coast to Severen's gate in
   Vintas, and Ademre high in the Stormwal at the eastern edge of
   everything. */
/* Ten greystones, one at each place worth naming. The order is the
   `region` index a waystone carries, so it is NOT free to change — but
   a site's coordinates are not load-bearing in the same way. Index 7
   is index 7 whatever x and z say, so a stone may be moved to follow
   the place it is named for, and two have had to be: when the road was
   rerouted and Severen moved, index 1 was left 466 m off the road it
   is named after and index 7 was left 102 m from Newarre and 242 m
   from its own city. A stone that names a place it is not at is worse
   than no stone. */
const WAYSTONE_SITES = [
  { x: -170, z: -470, name: 'IMRE' },
  { x: 50, z: -333, name: 'THE GREAT STONE ROAD' },   // on the Imre-Anilin leg
  { x: 880, z: 20, name: 'THE ELD' },
  { x: -380, z: -560, name: 'THE UNIVERSITY' },
  { x: 820, z: -600, name: 'LEVINSHIR' },
  { x: 1360, z: -260, name: 'THE STORMWAL' },
  { x: -250, z: 1240, name: 'TARBEAN' },
  { x: 1120, z: 380, name: 'SEVEREN' },     // with its city, as Tarbean's stone is
  { x: 1440, z: -800, name: 'HAERT' },
  { x: -700, z: -1040, name: 'TREBON' },
];

/* ============================================================
   The names on the map

   Not every place is a greystone and not every place is a town. The
   rest are names with a position and nothing built on them yet — the
   map draws them, `regionName` can reach for them, and when one of
   them grows a town it moves to TOWNS and loses its entry here.

   `kind` is what the label is: a country, a city, a village, or a
   feature of the land. Countries are common knowledge and are drawn
   whether you have been there or not; everything else waits until
   you have walked within sight of it.
   ============================================================ */
export const PLACES = [
  // --- the countries, west to east ---
  { x: -480, z: -120, name: 'THE COMMONWEALTH', kind: 'nation' },
  { x: -140, z: -1300, name: 'CEALD', kind: 'nation' },
  { x: 420, z: -340, name: 'THE ATURAN EMPIRE', kind: 'nation' },
  { x: 860, z: -1180, name: 'MODEG', kind: 'nation' },
  { x: 620, z: 640, name: 'THE SMALL KINGDOMS', kind: 'nation' },
  { x: 1120, z: 420, name: 'VINTAS', kind: 'nation' },
  { x: 1440, z: -680, name: 'ADEMRE', kind: 'nation' },
  { x: -1450, z: 1100, name: 'YLL', kind: 'nation' },

  // --- the land itself ---
  { x: 1430, z: 260, name: 'THE STORMWAL MTS.', kind: 'range' },
  { x: 880, z: 20, name: 'THE ELD', kind: 'wood' },
  { x: -620, z: 1560, name: 'THE CENTHE SEA', kind: 'water' },

  // --- places with names and nothing built on them yet ---
  { x: 165, z: -249, name: 'ANILIN', kind: 'city' },
  { x: 1340, z: 360, name: 'RENERE', kind: 'city' },
  { x: 1180, z: 40, name: 'TINUË', kind: 'city' },
  { x: 840, z: -1230, name: 'CERSHAEN', kind: 'city' },
  { x: -180, z: -1380, name: 'RALIEN', kind: 'city' },
  { x: -980, z: -600, name: 'HALLOWFELL', kind: 'town' },
  { x: 380, z: 1180, name: 'JUNPUI', kind: 'town' },
];

const CELL = 205;

/* ============================================================
   The Great Stone Road

   It was a name with nothing under it. The road is a polyline
   through the crossroads the waystones mark; everything near it
   is paved rather than grown, and nothing is planted on it.
   ============================================================ */
/* Tarbean up its coast to Imre, across to the crossroads, past the
   edge of the Eld and on into Vintas. The University is deliberately
   *not* on it: it sits across the Omethi from Imre, and the only way
   over is the bridge — which is the next thing to build. */
export const ROAD = [
  [-250, 1240],   // Tarbean, the port at the south end of it
  [-200, 340],
  [-170, -470],   // Imre, across the Omethi from the University
  /* From Imre it is one straight line to Severen, aimed at the middle of
     the city. It used to dip at Anilin and turn sixty-six degrees at Atur,
     for no reason the land gave. Move either end and the places between
     have to be put back on the line. */
  [165, -249],    // Anilin, where the Commonwealth gives out
  [449, -62],     // Atur, and the Aturan Empire around it
  /* The road stops at Severen's gate, not in the middle of Severen.

     gradeRoad runs after the town flatten and cuts the carriageway
     through whatever it crosses, so a line ending at a town centre
     trenches that town's own floor. 162 m short, on the side the road
     comes from, the town keeps its floor: 6.7 to 8.3 m of fall across it
     on four seeds, where stopping due north of it left up to 36. What it
     does not do is bring the road to the town's level: the ground between
     the two is as steep as it falls. Tarbean and Atur are graded to meet
     the road instead; see `meetsRoad`. */
  [985, 291],     // the gate of Severen, the eastern end of the road
];
/* The road runs between places, so there have to be places at the ends
   of it. Both termini carry a town; the terrain is levelled under them
   and nothing is planted inside the walls. */
export const TOWNS = [
  /* The port at the south end of the road, on the Centhe coast.
     `meetsRoad` has gradeRoad bring the carriageway in at the level of
     the pad. Severen may not carry it: it stands up to 118 m above Atur
     with 640 m of road between, and the grade can climb 48 of that. */
  { x: -250, z: 1240, r: 78, name: 'TARBEAN', plan: 'grid', hw: 1.0, hd: 0.9, meetsRoad: true },
  /* Atur, halfway along the road: the Empire's own city, walled and
     laid out in blocks, and the only thing between the Commonwealth
     and the Eld. `highest` cuts it into the hill where the hill is high:
     on the default seed it stood at 152 m, in the snow. */
  { x: 449, z: -62, r: 74, name: 'ATUR', plan: 'grid', hw: 0.95, hd: 0.95, meetsRoad: true, highest: 125 },
  /* Tinue was built here and should not have been. Measured across
     four seeds its footprint fell 120 m on one and 94 m on another —
     a terrace plan laid on a mountainside, with no flat ground under
     it at all on half of them: 4 m² of pad, the centre sitting 22 to
     30 m below its own terrace.

     That is this layout's own doing. Moving the Stormwal to the
     eastern edge, where the books put it, filled the country east of
     the Eld with mountain. Every site in the eastern half that clears
     the pad floor on all four seeds was searched and the flattest
     still fell 52 m across a footprint, against Severen's 6. There is
     no fifth town to be had out here, so Tinue is a name on the map
     in PLACES and the road ends at Severen, the way it used to. */
  /* Severen, the Maer's city, and the road's eastern terminus. It was
     moved north when Newarre came inland to 1170, 720: at 1150, 620
     the two sat 102 m apart with their pads overlapping, which is not
     a city and a nowhere village, it is one town with two names.
     1120, 380 is 344 m from Newarre, never meets the 6 m pad floor on
     any seed tried, and its pad measures 108-128 m by 148-162 m on
     all four. */
  { x: 1120, z: 380, r: 72, name: 'SEVEREN', plan: 'terrace', hw: 0.85, hd: 1.0, tier: true },
  /* A nowhere village off the road in the east of Vintas: an inn, a few
     houses, and no reason for anyone to come. Nothing hunts you here.

     It stood at 1420, 1020 and was an island. That is 1748 m out, 94.5%
     of the playable radius, on ground below the 6 m floor that
     `carveLandmarks` holds a town pad to — so the pad was lifted to
     exactly 6.00 m while the seabed shelf in the same function pushed
     everything around it to -8.8 m. The result was a 2.9 ha islet with
     a 160-180 m strait round it: swimmable, but no road party and none
     of its own townsfolk could ever walk there. Tarbean and Severen sit
     high enough to take their real ground and never meet that floor.

     Moved 391 m inland onto the mainland. The ground here is 29.8 m and
     falls 8.4 m across the footprint, so the pad cuts a terrace rather
     than sitting flat — which is the flattest honest site that keeps it
     off the road (301 m) and out of the Eld. */
  { x: 1170, z: 720, r: 52, name: 'NEWARRE', plan: 'ribbon', hw: 0.6, hd: 1.3, safe: true },
];

/** Which way a town's gate looks, and where a road through it comes in. */
export function townGate(t) {
  let gateYaw = 0, through = null, best = Infinity, k = -1;
  for (let j = 0; j < ROAD.length; j++) {
    const d = Math.hypot(ROAD[j][0] - t.x, ROAD[j][1] - t.z);
    if (d < best) { best = d; k = j; }
  }
  if (best < t.r * 2.2) {
    const nxt = ROAD[k === ROAD.length - 1 ? k - 1 : k + 1];
    gateYaw = Math.atan2(nxt[0] - t.x, nxt[1] - t.z);
    /* A town the road runs through is entered from the other side as
       well, and the main gate can only face one of them. This is the
       bearing of the way in, in the plan's own space. */
    if (k > 0 && k < ROAD.length - 1) {
      through = Math.atan2(ROAD[k - 1][0] - t.x, ROAD[k - 1][1] - t.z) - gateYaw;
    }
  }
  return { gateYaw, through };
}

/* Distance to the edge of a town, measured against the shape of the town
   rather than a circle: a port laid out in blocks sits on a rectangular
   pad, a village strung along a road sits on a long thin one, and
   neither of them should flatten a disc of hillside. */
export function townEdge(t, x, z) {
  const dx = Math.abs(x - t.x) - t.r * (t.hw || 1);
  const dz = Math.abs(z - t.z) - t.r * (t.hd || 1);
  const ox = Math.max(dx, 0), oz = Math.max(dz, 0);
  return Math.hypot(ox, oz) + Math.min(Math.max(dx, dz), 0);
}

/* Out from the levelled pad, or from the walls where they reach past it. The
   pad is set square to the compass and the plan is turned to the road, so
   at Atur the corners of the city stand on ground the pad never covers. */
export function townDist(x, z) {
  let best = Infinity;
  for (const t of TOWNS) {
    best = Math.min(best, townEdge(t, x, z));
    if (t.plan === 'ribbon') continue;
    const w = t.walls || (t.walls = { yaw: townGate(t).gateYaw, hw: t.r * (t.plan === 'grid' ? 0.837 : 0.75), hd: t.r * (t.plan === 'grid' ? 0.759 : 0.87) });
    const c = Math.cos(w.yaw), s = Math.sin(w.yaw), dx = x - t.x, dz = z - t.z;
    const u = Math.abs(dx * c - dz * s) - w.hw, v = Math.abs(dx * s + dz * c) - w.hd;
    best = Math.min(best, Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0));
  }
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
  [POI.STATUE]: ['Wheel'],
};
const INN_NAMES = ['The Lame Heron', 'The Copper Ladle', 'The Wet Boot', 'The Second Helping',
  'The Mended Kettle', 'The Sleeping Mule', 'The Crooked Chimney', 'The Warm Side',
  'The Three Spoons', 'The Honest Pint', 'The Last Lamp', 'The Dry Cloak'];

function nameSites(list) {
  const used = new Set();
  for (const poi of list) {
    let from;
    if (poi.kind === POI.INN) from = INN_NAMES;
    else if (SITE_WORDS[poi.kind]) {
      const ground = GROUND_WORDS[biomeAt(poi.x, poi.z, poi.y, 0)] || GROUND_WORDS[BIOME.FIELD];
      from = ground.flatMap(g => SITE_WORDS[poi.kind].map(s => g + ' ' + s));
    } else continue;
    const at = Math.floor(hash2(Math.round(poi.x), Math.round(poi.z), 83) * from.length);
    for (let i = 0; i < from.length && !poi.title; i++) {
      const t = from[(at + i) % from.length];
      if (!used.has(t)) poi.title = t;
    }
    if (!poi.title) poi.title = from[at];       // more sites than names: repeat one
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
     landmark. The search widens in rings until it finds real ground —
     a fixed three-ring sweep dropped any region whose coast the erosion
     happened to put under water that seed, and a missing greystone is a
     door that can never be opened. */
  WAYSTONE_SITES.forEach((t, i) => {
    let bx = t.x, bz = t.z, bh = heightAt(t.x, t.z);
    for (let ring = 1; ring <= 12; ring++) {
      const r = ring * 60;
      for (let a = 0; a < 32; a++) {
        const th = (a / 32 + ring * 0.11) * Math.PI * 2;
        const x = t.x + Math.cos(th) * r, z = t.z + Math.sin(th) * r;
        if (Math.hypot(x, z) > WORLD.radius * 0.97) continue;
        const h = heightAt(x, z);
        if (h > bh && h < 200) { bh = h; bx = x; bz = z; }
      }
      // high enough to stand over the country around it: stop looking
      if (bh >= 14) break;
    }
    if (bh < 4) {
      console.warn('no ground for the waystone at', t.name);
      return;
    }
    push(POI.WAYSTONE, bx, bz, { name: t.name, region: i });
  });

  push(POI.UNIVERSITY, UNIVERSITY.x, UNIVERSITY.z, { name: 'THE FOUR CORNERS UNIVERSITY' });
  // unmarked on any map: you find it by walking into it
  push(POI.FAERING, FAE_RING.x, FAE_RING.z, { name: 'A RING OF GREYSTONES' });

  // the road has to run between somewhere and somewhere else
  /* A town is built with its gate on the plan's +z side, so the whole
     plan is turned to put that gate where the road actually leaves —
     otherwise the traffic walks in through the wall. */
  TOWNS.forEach((t, i) => {
    const { gateYaw, through } = townGate(t);
    push(POI.TOWN, t.x, t.z, {
      name: t.name, radius: t.r, seed: 101 + i * 37,
      plan: t.plan, safe: !!t.safe, gateYaw, through,
    });
  });

  const n = Math.ceil(WORLD.radius * 2 / CELL);
  for (let cz = -n; cz <= n; cz++) {
    for (let cx = -n; cx <= n; cx++) {
      const r0 = hash2(cx, cz, 7);
      const px = cx * CELL + (hash2(cx, cz, 13) - 0.5) * CELL * 0.8;
      const pz = cz * CELL + (hash2(cx, cz, 17) - 0.5) * CELL * 0.8;
      if (Math.hypot(px, pz) > WORLD.radius * 0.97) continue;
      const h = heightAt(px, pz);
      if (h < 3) continue;
      // a village that nothing hunts in cannot have a bandit camp in it
      if (TOWNS.some(t => t.safe && townEdge(t, px, pz) < 80)) continue;
      if (Math.hypot(px - FAE_RING.x, pz - FAE_RING.z) < FAE_RING.r * 3) continue;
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

      if (r0 < 0.40 && bst < EASY) push(POI.DELVE, px, pz, { variant: Math.floor(hash2(cx, cz, 23) * 4) });
      else if (r0 < 0.50 && st < 0.40) push(POI.CAMP, px, pz, { size: 2 + Math.floor(hash2(cx, cz, 29) * 3) });
      else if (r0 < 0.63 && st < 0.52) push(POI.CHEST, px, pz, { loot: Math.floor(hash2(cx, cz, 31) * 6) });
      else if (r0 < 0.68 && bst < GENTLE) push(POI.INN, px, pz, {});
      else if (r0 < 0.72 && bst < EASY) push(POI.STATUE, px, pz, {});

      // runes hide in the gaps between everything else
      for (let k = 0; k < 2; k++) {
        const kr = hash2(cx * 31 + k, cz * 17 - k, 41);
        if (kr > 0.42) continue;
        const kx = cx * CELL + (hash2(cx + k, cz, 53) - 0.5) * CELL;
        const kz = cz * CELL + (hash2(cx, cz + k, 59) - 0.5) * CELL;
        if (Math.hypot(kx, kz) > WORLD.radius * 0.97) continue;
        if (heightAt(kx, kz) < 2) continue;
        if (roadDist(kx, kz) < 9) continue;     // nobody hides a thing in the road
        push(POI.RUNE, kx, kz, { style: Math.floor(hash2(cx + k, cz + k, 61) * 3) });
      }
    }
  }
  nameSites(list);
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
/* The Eld is old forest — the one place in the Four Corners where the
   trees close over your head and nobody goes in without a reason. */
/* The old wood lies between Severen and Levinshir — the stretch of
   road everyone warns you about. FAE_RING hangs off this, so moving
   the forest moves the door with it. */
export const ELD = { x: 880, z: 20, r: 520 };

/** 0 outside the Eld, 1 at its heart. */
export function eldDepth(x, z) {
  const d = Math.hypot(x - ELD.x, z - ELD.z);
  if (d >= ELD.r) return 0;
  const t = 1 - d / ELD.r;
  return t * t * (3 - 2 * t);
}

/* Where the old forest is oldest there is a ring of greystones with
   nothing growing inside it, and the air is wrong. */
export const FAE_RING = { x: ELD.x + 80, z: ELD.z - 80, r: 11 };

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
  return d;
}

export function grassDensity(x, z, h, b) {
  if (h < WORLD.seaLevel + 0.15) return 0;
  switch (b) {
    case BIOME.FIELD: return 1.0;
    case BIOME.FOREST: return 0.72;
    case BIOME.MARSH: return 0.85;
    case BIOME.HIGHLAND: return 0.34;
    case BIOME.BEACH: return 0.05;     // marram in the dunes, not a lawn
    case BIOME.SNOW: return 0.04;
    case BIOME.DESERT: return 0.03;
    case BIOME.VOLCANO: return 0.04;
    default: return 0.2;
  }
}
