/* ============================================================
   TEXTURES — drawn at load, never downloaded.

   Nothing can be fetched here, so every map is generated into a
   canvas at startup: value noise summed over octaves for the height,
   a Sobel pass over that for the normal, and a palette lookup for the
   albedo. Each is tileable, because the noise lattice wraps.

   This is the cheapest realism there is. Surface detail that would
   otherwise have to be geometry — pebbles, soil grain, the bedding in
   a cliff face — becomes a normal map sampled per fragment, which
   costs a texture read instead of a few thousand triangles.
   ============================================================ */

import { ROAD, WORLD } from './world.js';

const THREE = window.THREE;

/* The road as shader uniforms: padded to a fixed length so the loop can
   be unrolled. */
const ROAD_UNIFORM = (() => {
  const pts = ROAD.slice(0, 8).map(([x, z]) => new THREE.Vector2(x, z));
  while (pts.length < 8) pts.push(pts[pts.length - 1].clone());
  return pts;
})();

/* Tileable value noise: the lattice wraps at `period`, so the texture
   can repeat forever without a visible seam. */
function makeNoise(seed) {
  const P = new Uint8Array(512);
  let s = seed >>> 0 || 1;
  const rnd = () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 256; i++) P[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = (rnd() * (i + 1)) | 0;
    const t = P[i]; P[i] = P[j]; P[j] = t;
  }
  for (let i = 0; i < 256; i++) P[256 + i] = P[i];

  const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  const hash = (x, y) => P[(P[x & 255] + y) & 255] / 255;

  return (x, y, period) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const x0 = ((xi % period) + period) % period;
    const y0 = ((yi % period) + period) % period;
    const x1 = (x0 + 1) % period, y1 = (y0 + 1) % period;
    const u = fade(xf), v = fade(yf);
    const a = hash(x0, y0), b = hash(x1, y0), c = hash(x0, y1), d = hash(x1, y1);
    return (a + (b - a) * u) + ((c + (d - c) * u) - (a + (b - a) * u)) * v;
  };
}

/** Sum octaves of the wrapping noise into a height field. */
export function heightField(size, seed, { octaves = 5, base = 4, gain = 0.5, warp = 0 } = {}) {
  const n = makeNoise(seed);
  const n2 = makeNoise(seed ^ 0x9e37);
  const out = new Float32Array(size * size);
  let min = Infinity, max = -Infinity;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let amp = 1, freq = base, sum = 0, norm = 0;
      let sx = x / size, sy = y / size;
      if (warp > 0) {
        // domain warp breaks the grid feel that straight fBm has
        sx += (n2(x / size * base, y / size * base, base) - 0.5) * warp;
        sy += (n2(y / size * base + 7.3, x / size * base - 3.1, base) - 0.5) * warp;
      }
      for (let o = 0; o < octaves; o++) {
        sum += amp * n(sx * freq, sy * freq, freq);
        norm += amp;
        amp *= gain;
        freq *= 2;
      }
      const v = sum / norm;
      out[y * size + x] = v;
      if (v < min) min = v;
      if (v > max) max = v;
    }
  }
  const span = Math.max(1e-6, max - min);
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - min) / span;
  return out;
}

/** Sobel the height field into a tangent-space normal map. */
function normalFromHeight(h, size, strength) {
  const data = new Uint8Array(size * size * 4);
  const at = (x, y) => h[(((y % size) + size) % size) * size + (((x % size) + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      // the normal of a height field is (-dx, -dy, 1), normalised
      const len = Math.hypot(dx, dy, 1);
      const k = (y * size + x) * 4;
      data[k] = ((-dx / len) * 0.5 + 0.5) * 255;
      data[k + 1] = ((-dy / len) * 0.5 + 0.5) * 255;
      data[k + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      data[k + 3] = 255;
    }
  }
  return data;
}

/* Set once at boot from the device; every texture built here reads it. */
let ANISO = 16;
export function setTextureAniso(n) { ANISO = n; }

function dataTexture(bytes, size, srgb) {
  const t = new THREE.DataTexture(bytes, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  /* Ground planes seen at grazing angles, so anisotropy earns its keep —
     but 16x taps are 16 texture fetches per pixel and a phone pays that in
     memory bandwidth, which is the one thing a tile-based GPU has least of.
     4x covers most of the visible difference at phone resolution. */
  t.anisotropy = ANISO;
  if (srgb && 'colorSpace' in t) t.colorSpace = THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

/* ---- the surfaces themselves ---- */

function soil(size) {
  // two scales of lump: coarse clods, fine grit over the top
  const coarse = heightField(size, 0x51a7, { octaves: 4, base: 5, gain: 0.55, warp: 0.25 });
  const grit = heightField(size, 0x2bf1, { octaves: 3, base: 26, gain: 0.5 });
  const h = new Float32Array(size * size);
  for (let i = 0; i < h.length; i++) h[i] = coarse[i] * 0.72 + grit[i] * 0.28;

  const alb = new Uint8Array(size * size * 4);
  for (let i = 0; i < h.length; i++) {
    const v = h[i];
    // dark damp earth in the hollows, dry pale crumb on the high points
    const t = Math.min(1, Math.max(0, (v - 0.25) / 0.6));
    const r = 74 + t * 96, g = 68 + t * 86, b = 54 + t * 62;
    const k = i * 4;
    alb[k] = r; alb[k + 1] = g; alb[k + 2] = b; alb[k + 3] = 255;
  }
  return { albedo: dataTexture(alb, size, true), normal: dataTexture(normalFromHeight(h, size, 2.6), size) };
}

function stone(size) {
  // bedding planes, then fracture across them
  const bed = new Float32Array(size * size);
  const n = makeNoise(0x7c31);
  const rough = heightField(size, 0x3f12, { octaves: 5, base: 7, gain: 0.52, warp: 0.4 });
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const wob = n(x / size * 3, y / size * 3, 3) * 0.22;
      const band = Math.sin((y / size + wob) * Math.PI * 2 * 7);
      bed[y * size + x] = rough[y * size + x] * 0.7 + (band * 0.5 + 0.5) * 0.3;
    }
  }
  const alb = new Uint8Array(size * size * 4);
  for (let i = 0; i < bed.length; i++) {
    const v = bed[i];
    const t = Math.min(1, Math.max(0, (v - 0.2) / 0.65));
    const g0 = 86 + t * 92;
    const k = i * 4;
    alb[k] = g0 * 1.04; alb[k + 1] = g0; alb[k + 2] = g0 * 0.93; alb[k + 3] = 255;
  }
  return { albedo: dataTexture(alb, size, true), normal: dataTexture(normalFromHeight(bed, size, 3.4), size) };
}

/* The ground a field is made of.

   Isotropic blob noise gives a mottle, and a mottle is what the sward
   used to be — fine from two metres up, nothing like grass from twenty.
   What reads as grass at range is thousands of fine directional strokes
   that comb together in slow-turning swathes, because that is what you
   actually see: not individual plants, but the grain of a surface made
   of them.

   The scattered blade geometry only reaches twenty metres. Everything
   past that is this texture, so this is what most of a field IS.
*/
function sward(size) {
  const mask = size - 1;                  // size is a power of two
  /* One whole turn of the comb per tile. Any other rate leaves the blades
     pointing two ways where the map meets itself, and that drew a grid of
     dashed lines two metres square across every field in the world. */
  const turn = Math.PI * 2 / size;
  const h = new Float32Array(size * size);
  const tone = new Float32Array(size * size);

  // broad patchiness: where the sward is thick, thin, or gone to straw
  const clump = heightField(size, 0x9e3b, { octaves: 4, base: 6, gain: 0.52, warp: 0.5 });

  let seed = 0x51ab7c3;
  const rnd = () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  /* One stroke per few pixels. Drawn with wraparound so the map still
     tiles, and brightest-wins so blades overlap rather than smear. */
  const strokes = Math.round(size * size * 0.55);
  for (let i = 0; i < strokes; i++) {
    const x0 = rnd() * size, y0 = rnd() * size;
    // the comb: a slow direction field, plus a little scatter per blade
    const comb = Math.sin(x0 * turn) * 1.5 + Math.cos(y0 * turn) * 1.5;
    const ang = comb + (rnd() - 0.5) * 1.3;
    const len = 3.5 + rnd() * 9.0;
    const bright = 0.30 + rnd() * 0.70;
    const dx = Math.cos(ang), dy = Math.sin(ang);
    const steps = Math.max(2, Math.ceil(len));
    for (let t = 0; t <= steps; t++) {
      const f = t / steps;
      const px = ((x0 + dx * len * f) | 0) & mask;
      const py = ((y0 + dy * len * f) | 0) & mask;
      const k = py * size + px;
      const v = bright * (1 - f * 0.55);        // tips are lighter and thinner
      if (v > h[k]) { h[k] = v; tone[k] = f; }
    }
  }

  // a touch of blur so a stroke is a blade and not a row of lit pixels
  const blur = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const k = y * size + x;
      blur[k] = (h[k] * 2
        + h[y * size + ((x + 1) & mask)] + h[y * size + ((x - 1) & mask)]
        + h[((y + 1) & mask) * size + x] + h[((y - 1) & mask) * size + x]) / 6;
    }
  }

  /* Fine strokes are gone by ten metres — a 5 cm blade in a 2.4 m tile
     is below the mip level the ground is sampled at. What survives
     minification, and what you actually read a field by from across a
     valley, is metre-scale banding. So smear the patchiness along the
     same comb the blades follow: the result is swathes of lighter and
     darker grass lying in the direction the field is brushed. */
  const swathe = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const ang = Math.sin(x * turn) * 1.5 + Math.cos(y * turn) * 1.5;
      const dx = Math.cos(ang) * 7, dy = Math.sin(ang) * 7;
      let acc = 0;
      for (let t = -3; t <= 3; t++) {
        const sx = ((x + dx * t) | 0) & mask, sy = ((y + dy * t) | 0) & mask;
        acc += clump[sy * size + sx];
      }
      swathe[y * size + x] = acc / 7;
    }
  }

  const alb = new Uint8Array(size * size * 4);
  for (let i = 0; i < blur.length; i++) {
    const v = blur[i];
    const c = swathe[i] * 0.78 + clump[i] * 0.22;
    // base green, shifted toward straw where the patch is thin and
    // toward deep shade where it is thick
    /* Banding wide enough to survive the mips, but gentle: at full
       strength whole hillsides went to straw and the verge beside the
       road read as a wheatfield. */
    const dry = Math.min(1, Math.max(0, (c - 0.60) / 0.32));
    const lush = Math.min(1, Math.max(0, (0.44 - c) / 0.30));
    let r = 84, g = 112, b = 52;
    r += dry * 46; g += dry * 34; b += dry * 14;
    r -= lush * 26; g -= lush * 15; b -= lush * 9;
    /* The blades themselves: lighter than the floor they stand on, and
       lighter again toward the tip. The gap between them is the shade
       down in the thatch, which is what gives a field its depth. */
    const lift = v * 96 + tone[i] * 30;
    const floorShade = (1 - Math.min(1, v * 2.2)) * 46;
    r = r + lift - floorShade;
    g = g + lift * 1.12 - floorShade;
    b = b + lift * 0.55 - floorShade * 0.7;
    const k = i * 4;
    alb[k] = Math.max(0, Math.min(255, r));
    alb[k + 1] = Math.max(0, Math.min(255, g));
    alb[k + 2] = Math.max(0, Math.min(255, b));
    alb[k + 3] = 255;
  }
  return {
    albedo: dataTexture(alb, size, true),
    normal: dataTexture(normalFromHeight(blur, size, 2.6), size),
  };
}

function cliffRock(size) {
  /* Rock is not a swirl. Ridged noise laid over smooth noise — which is
     what this used to be — makes concentric rings, and a mountain
     covered in them reads as contour lines or a fingerprint.

     What a cliff actually shows is two things: bedding, the level
     layers it was laid down in, and jointing, the straight cracks it
     broke along. So build those directly — strata as warped horizontal
     bands, joints as the edges of an angular cell pattern — and keep
     the noise for grain inside the blocks. */
  const mask = size - 1;
  const h = new Float32Array(size * size);
  const warp = heightField(size, 0x5c17, { octaves: 3, base: 2, gain: 0.5 });
  const grain = heightField(size, 0x8e22, { octaves: 4, base: 22, gain: 0.52 });

  // --- bedding: level layers, thickness varying down the face ---
  const strata = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const k = y * size + x;
      // the bed line wanders, so the layers are not ruled with a pen
      const yy = y + (warp[k] - 0.5) * 26;
      const band = Math.sin(yy * Math.PI * 2 * 8 / size) * 0.5 + 0.5;    // whole waves, or it does not tile
      const hard = Math.sin(yy * Math.PI * 2 * 2 / size + 1.7) * 0.5 + 0.5;   // harder courses
      strata[k] = band * 0.55 + hard * 0.45;
    }
  }

  /* --- jointing: an angular cell pattern. Cell centres are jittered on
     a coarse grid; the distance between the nearest two centres gives a
     crack that runs straight between blocks instead of curling. --- */
  /* Blocks are wider than they are tall, because bedding decides where
     rock breaks: squash the grid vertically and the cells stop reading
     as crazy paving and start reading as courses of stone. */
  const COLS = 6, ROWS = 21, CELL = size / COLS, SQUASH = COLS / ROWS;
  const joints = new Float32Array(size * size);
  const jit = (cx, cy, o) => {
    const n = Math.sin((cx * 127.1 + cy * 311.7 + o * 74.7)) * 43758.5453;
    return n - Math.floor(n);
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const ys = y / SQUASH;
      const gx = Math.floor(x / CELL), gy = Math.floor(ys / CELL);
      let d1 = 1e9, d2 = 1e9;
      for (let j = -1; j <= 1; j++) {
        for (let i = -1; i <= 1; i++) {
          const cx = gx + i, cy = gy + j;
          // wrap the grid so the map still tiles
          const wx = (cx + COLS) % COLS, wy = (cy + ROWS) % ROWS;
          const px = (cx + jit(wx, wy, 1)) * CELL;
          const py = (cy + jit(wx, wy, 2)) * CELL;
          const dx = px - x, dy = (py - ys) * SQUASH;
          const d = Math.hypot(dx, dy);
          if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
        }
      }
      // d2 - d1 is small only along the line between two blocks
      joints[y * size + x] = Math.min(1, (d2 - d1) / 5);
    }
  }

  /* A second, coarser set of joints. One grid alone gives an even
     honeycomb; overlaying a bigger one groups the blocks into masses
     the way a real face breaks — a few big slabs, cracked across. */
  const BCOLS = 3, BROWS = 9, BIG = size / BCOLS, BSQ = BCOLS / BROWS;
  const big = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const ys = y / BSQ;
      const gx = Math.floor(x / BIG), gy = Math.floor(ys / BIG);
      let d1 = 1e9, d2 = 1e9;
      for (let j = -1; j <= 1; j++) {
        for (let i = -1; i <= 1; i++) {
          const cx = gx + i, cy = gy + j;
          const wx = (cx + BCOLS) % BCOLS, wy = (cy + BROWS) % BROWS;
          const px = (cx + jit(wx, wy, 5)) * BIG;
          const py = (cy + jit(wx, wy, 6)) * BIG;
          const dx = px - x, dy = (py - ys) * BSQ;
          const d = Math.hypot(dx, dy);
          if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
        }
      }
      big[y * size + x] = Math.min(1, (d2 - d1) / 9);
    }
  }

  for (let i = 0; i < h.length; i++) {
    // blocks stand proud, joints are cut into them, grain on the faces
    h[i] = strata[i] * 0.46 + joints[i] * 0.22 + big[i] * 0.21 + grain[i] * 0.11;
  }

  const lich = heightField(size, 0x2a93, { octaves: 3, base: 9, gain: 0.5, warp: 0.4 });
  const alb = new Uint8Array(size * size * 4);
  for (let i = 0; i < h.length; i++) {
    // courses differ in colour as well as in hardness
    /* Bedding has to show in the colour, not just the relief — a cliff
       read at distance is stripes of lighter and darker stone, and the
       joints only matter close to. */
    const course = strata[i];
    let r = 86 + course * 72, g = 83 + course * 68, b = 78 + course * 58;
    const crack = (1 - joints[i]) * 0.6 + (1 - big[i]) * 0.7;
    r -= crack * 46; g -= crack * 44; b -= crack * 39;      // shadow in the joint
    const gr = (grain[i] - 0.5) * 26;
    r += gr; g += gr; b += gr * 0.9;
    const moss = Math.max(0, lich[i] - 0.62) * 1.9 * joints[i];
    r += moss * -26; g += moss * 16; b += moss * -20;        // lichen in the cracks
    const k = i * 4;
    alb[k] = Math.max(0, Math.min(255, r));
    alb[k + 1] = Math.max(0, Math.min(255, g));
    alb[k + 2] = Math.max(0, Math.min(255, b));
    alb[k + 3] = 255;
  }
  return {
    albedo: dataTexture(alb, size, true),
    normal: dataTexture(normalFromHeight(h, size, 2.2), size),
  };
}

let CACHE = null;

/** Build every map once. Takes a few hundred milliseconds at 256px. */
export function buildTextures(size = 256) {
  if (CACHE) return CACHE;
  CACHE = { soil: soil(size), stone: stone(size), sward: sward(size), cliff: cliffRock(size) };
  return CACHE;
}

export function textures() { return CACHE; }

/* ============================================================
   The leaf atlas

   Squares, four across and three down: a spray of broad leaves, a bough of
   needles, small leaves on open twigs, a willow's strands; bark, a palm
   frond, a pine's tufts, the pale bark of a birch; bare twigs, and room for
   three more. Ask `onAtlas` where one is. Everything that grows is cut out of this with an alpha test.

   The mips are made by hand. Averaging alpha shrinks what passes the test
   a little at every level, so a wood thins out to bare poles as it goes
   away; each level here is scaled until as much of it is leaf as there was
   in the first. The chain stops at eight pixels a square,
   before they run together.
   ============================================================ */
let ATLAS = null;
const SQUARE = {
  leaf: [0, 0], needle: [1, 0], spray: [2, 0], strand: [3, 0],
  bark: [0, 1], frond: [1, 1], tuft: [2, 1], pale: [3, 1],
  twig: [0, 2], berry: [1, 2],
};
/** Where a point of one of the squares is on the whole sheet. Kept in from
    the edges, or the small mips bleed one square into the next. */
export const onAtlas = (q, u, v) => [(SQUARE[q][0] + 0.06 + u * 0.88) / 4, (SQUARE[q][1] + 0.06 + v * 0.88) / 3];
export function leafAtlas() {
  if (ATLAS) return ATLAS;
  const S = 1024, Q = S / 4, H = Q * 3, px = new Float32Array(S * H * 4);
  let seed = 0x1eaf;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  /* One leaf: a pointed oval with a rib down it, laid over what is there. */
  const leaf = (ox, oy, x, y, ang, len, wid, tone) => {
    const c = Math.cos(ang), s = Math.sin(ang), r = len / 2 + 2;
    for (let j = Math.floor(y - r); j <= y + r; j++) {
      for (let i = Math.floor(x - r); i <= x + r; i++) {
        if (i < 3 || j < 3 || i >= Q - 3 || j >= Q - 3) continue;
        const u = ((i - x) * c + (j - y) * s) / (len / 2), v = (-(i - x) * s + (j - y) * c) / (wid / 2);
        if (Math.abs(u) >= 1) continue;
        const edge = (1 - u * u) * (1 - u * 0.25) - Math.abs(v);
        if (edge <= 0) continue;
        const k = ((oy + j) * S + ox + i) * 4;
        const lit = tone * (0.90 + 0.10 * u) * (Math.abs(v) < 0.12 ? 1.10 : 1) * (v > 0 ? 1 : 0.90);
        px[k] = lit * 1.10; px[k + 1] = lit; px[k + 2] = lit * 0.74;   // warm: the sky adds the blue
        px[k + 3] = Math.max(px[k + 3], Math.min(1, edge * wid * 0.5));
      }
    }
  };

  // broad leaves: dark ones first and further in, light ones over the top
  for (let i = 0; i < 230; i++) {
    const t = i / 230, a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * Q * 0.41;
    leaf(0, 0, Q / 2 + Math.cos(a) * d, Q / 2 + Math.sin(a) * d, a + (rnd() - 0.5) * 2.0,
      24 + rnd() * 14, 12 + rnd() * 6, 0.52 + t * 0.34 + rnd() * 0.12);
  }
  // needles: a stem up the middle, twigs off it getting shorter toward the
  // tip, and every twig a ragged brush
  for (let i = 0; i < 13; i++) {
    const t = i / 13, y = 8 + t * (Q - 60), l = Q * (0.47 - t * 0.36) * (0.86 + rnd() * 0.14);
    for (const d of [-1, 1]) {
      const ang = 0.62 + t * 0.35 + (rnd() - 0.5) * 0.16, n = Math.round(l / 3.2);
      for (let k = 0; k < n; k++) {
        const f = k / n, x = Q / 2 + d * Math.cos(ang) * l * f, yy = y + Math.sin(ang) * l * f;
        const a = d > 0 ? ang : Math.PI - ang, up = k % 2 ? 1 : -1;
        const na = a + up * (0.55 + rnd() * 0.3), nl = 24 * (1 - f * 0.45);
        leaf(Q, 0, x + Math.cos(na) * nl * 0.42, yy + Math.sin(na) * nl * 0.42, na, nl, 5.5,
          0.50 + f * 0.34 + rnd() * 0.14);
      }
    }
  }
  for (let k = 0; k < 90; k++) {
    const y = 6 + k / 90 * (Q - 36), na = Math.PI / 2 + (k % 2 ? 1 : -1) * (0.5 + rnd() * 0.4);
    leaf(Q, 0, Q / 2 + Math.cos(na) * 9, y + 9, na, 24, 5.5, 0.6 + rnd() * 0.2);
  }
  // a frond: leaflets off one rib, longest in the middle
  for (let i = 0; i < 64; i++) {
    const t = i / 64, y = 8 + t * (Q - 40), l = Q * 0.44 * Math.sin(Math.PI * (0.12 + t * 0.80));
    for (const d of [-1, 1]) {
      leaf(Q, Q, Q / 2 + d * l * 0.46, Q / 2 * 0 + y + l * 0.22, d > 0 ? 0.5 : Math.PI - 0.5, l, 6.5, 0.68 + rnd() * 0.24);
    }
  }
  for (let y = 4; y < Q - 14; y++) for (let x = -2; x <= 2; x++) {
    const k = ((Q + y) * S + Q + Q / 2 + x) * 4;
    px[k] = 0.9; px[k + 1] = 0.85; px[k + 2] = 0.7; px[k + 3] = 1;
  }
  // bark: long plates with dark between them
  const wob = heightField(Q, 0x6a21, { octaves: 4, base: 4, gain: 0.5 });
  const fine = heightField(Q, 0x31c7, { octaves: 3, base: 24, gain: 0.5 });
  for (let y = 0; y < Q; y++) for (let x = 0; x < Q; x++) {
    const w = wob[y * Q + x], plate = Math.abs(Math.sin(x / Q * Math.PI * 14 + w * 4.5));
    const v = 0.50 + Math.min(1, plate * 1.7) * 0.34 + (fine[y * Q + x] - 0.5) * 0.24;
    const k = ((Q + y) * S + x) * 4;
    px[k] = v; px[k + 1] = v * 0.98; px[k + 2] = v * 0.95; px[k + 3] = 1;
  }
  /* The second four. A birch, a willow and an oak in the same leaves are
     the same tree at three widths, whatever is done to the trunk. */
  // a spray: small leaves with daylight between them, on twigs you can see
  const twig = (ox, oy, x0, y0, x1, y1, w, pale = 0) => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
    for (let i = 0; i <= n; i++) {
      const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n);
      for (let a = 0; a < w; a++) {
        if (x + a < 3 || y < 3 || x + a >= Q - 3 || y >= Q - 3) continue;
        const k = ((oy + y) * S + ox + x + a) * 4;
        px[k] = pale || 0.46; px[k + 1] = pale || 0.36; px[k + 2] = pale || 0.27; px[k + 3] = 1;
      }
    }
  };
  for (let i = 0; i < 15; i++) {
    const a = 0.15 + i / 14 * 2.84 + (rnd() - 0.5) * 0.2, l = Q * (0.66 + rnd() * 0.24) * (0.62 + 0.38 * Math.sin(a));
    const ex = Q / 2 + Math.cos(a) * l * 0.62, ey = 8 + Math.sin(a) * l;
    twig(Q * 2, 0, Q / 2, 8, ex, ey, 2);
    for (let k = 3; k < 15; k++) {
      const f = k / 14, la = a + (k % 2 ? 0.8 : -0.8) + (rnd() - 0.5) * 0.6;
      leaf(Q * 2, 0, Q / 2 + (ex - Q / 2) * f + Math.cos(la) * 9, 8 + (ey - 8) * f + Math.sin(la) * 9,
        la, 20 + rnd() * 7, 12 + rnd() * 4, 0.60 + f * 0.24 + rnd() * 0.16);
    }
  }
  // strands: whips hung in a curtain, with a long narrow leaf each side
  for (let i = 0; i < 9; i++) {
    const x = 20 + i / 8 * (Q - 40), l = Q * (0.70 + rnd() * 0.27), sway = (rnd() - 0.5) * 22;
    for (let k = 0; k < 30; k++) {
      const f = k / 30, d = k % 2 ? 1 : -1, xx = x + sway * f * f, y = 4 + f * l;
      if (k) twig(Q * 3, 0, xx, y - l / 30, xx, y, 2);
      leaf(Q * 3, 0, xx + d * 5, y + 9, Math.PI / 2 - d * (0.32 + rnd() * 0.16), 30 * (1 - f * 0.3), 7.5,
        0.56 + f * 0.26 + rnd() * 0.16);
    }
  }
  // tufts: needles in bursts at the ends of twigs, which is a pine's way
  for (let i = 0; i < 17; i++) {
    const a = i * 2.4, d = Math.sqrt((i + 0.3) / 17) * Q * 0.36, x = Q / 2 + Math.cos(a) * d, y = Q / 2 + Math.sin(a) * d;
    twig(Q * 2, Q, Q / 2, Q / 2, x, y, 2);
    for (let k = 0; k < 34; k++) {
      const na = k / 34 * Math.PI * 2 + rnd() * 0.2, nl = 27 + rnd() * 12;
      leaf(Q * 2, Q, x + Math.cos(na) * nl * 0.45, y + Math.sin(na) * nl * 0.45, na, nl, 5.0, 0.52 + rnd() * 0.36);
    }
  }
  // pale bark: paper with dark dashes across it
  for (let y = 0; y < Q; y++) for (let x = 0; x < Q; x++) {
    const v = 0.90 + (fine[y * Q + x] - 0.5) * 0.12 + (wob[y * Q + x] - 0.5) * 0.12, k = ((Q + y) * S + Q * 3 + x) * 4;
    px[k] = v; px[k + 1] = v * 0.98; px[k + 2] = v * 0.93; px[k + 3] = 1;
  }
  for (let i = 0; i < 85; i++) {
    const cx = rnd() * Q, cy = rnd() * Q, big = i < 9, hw = big ? 16 + rnd() * 16 : 5 + rnd() * 17, hh = big ? 6 + rnd() * 5 : 1.2 + rnd() * 1.5;
    for (let j = Math.floor(-hh); j <= hh; j++) for (let q = Math.floor(-hw); q <= hw; q++) {
      const e = 1 - (q / hw) ** 2 - (j / hh) ** 2, y = Math.floor(cy + j);
      if (e <= 0 || y < 0 || y >= Q) continue;
      const k = ((Q + y) * S + Q * 3 + ((Math.floor(cx + q) + Q) % Q)) * 4, m = 1 - Math.min(1, e * 2.4) * 0.72;
      px[k] *= m; px[k + 1] *= m; px[k + 2] *= m;
    }
  }
  /* bare twigs, for a wood in winter: one stem forking up and out. Pale,
     so that each tree can stain it the colour of its own bark. */
  const fork = (x, y, a, l, w) => {
    const ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l;
    twig(0, Q * 2, x, y, ex, ey, w, 0.80 + rnd() * 0.2);
    if (l < 16) return;
    fork(ex, ey, a + 0.12 + rnd() * 0.42, l * (0.74 + rnd() * 0.12), Math.max(2, w - 1));
    fork(ex, ey, a - 0.12 - rnd() * 0.42, l * (0.70 + rnd() * 0.12), Math.max(2, w - 1));
  };
  for (const a of [0.75, 1.25, 1.75, 2.35]) fork(Q / 2, 5, a, 50, 5);

  /* a bunch of berries, each a round thing with a light side. Pale, because
     the same bunch is flower in spring. Cut out of leaves and dyed red it
     was a branch turned early, on a tree in the middle of summer. */
  for (let i = 0; i < 46; i++) {
    const a = i * 2.39996, d = Math.sqrt((i + 0.4) / 46) * Q * 0.40, r = 10 + rnd() * 4;
    const x = Q / 2 + Math.cos(a) * d, y = Q / 2 + Math.sin(a) * d;
    if (i % 3 === 0) twig(Q, Q * 2, Q / 2, 6, x, y, 2);
    for (let j = Math.floor(y - r); j <= y + r; j++) for (let q = Math.floor(x - r); q <= x + r; q++) {
      const e = 1 - Math.hypot(q - x, j - y) / r;
      if (e <= 0 || q < 3 || j < 3 || q >= Q - 3 || j >= Q - 3) continue;
      const k = ((Q * 2 + j) * S + Q + q) * 4, lit = 0.62 + 0.38 * Math.min(1, e * 1.6) + ((j - y) - (q - x)) / r * 0.10;
      px[k] = px[k + 1] = px[k + 2] = lit; px[k + 3] = Math.min(1, e * r * 0.5);
    }
  }

  // under the holes, the colour of a leaf, so an edge does not go dark
  for (let i = 0; i < S * H; i++) if (px[i * 4 + 3] === 0) { px[i * 4] = 0.79; px[i * 4 + 1] = 0.72; px[i * 4 + 2] = 0.53; }

  const covered = (a, n, qx, qy, k) => {
    let c = 0; const h = n / 4;
    for (let j = 0; j < h; j++) for (let i = 0; i < h; i++) if (a[((qy * h + j) * n + qx * h + i) * 4 + 3] * k >= 0.5) c++;
    return c / (h * h);
  };
  const want = [];
  for (let qy = 0; qy < 3; qy++) for (let qx = 0; qx < 4; qx++) want.push([qx, qy, covered(px, S, qx, qy, 1)]);
  const mips = [];
  for (let n = S, a = px; n >= 32; n /= 2) {
    const out = new Uint8Array(n * n * 0.75 * 4);
    for (const [qx, qy, goal] of want) {
      let lo = 0.5, hi = 6;
      for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; if (covered(a, n, qx, qy, m) < goal) lo = m; else hi = m; }
      const k = n === S ? 1 : Math.max(1, hi), h = n / 4;   // never less, or bark goes with it
      for (let j = qy * h; j < qy * h + h; j++) for (let i = qx * h; i < qx * h + h; i++) {
        const o = (j * n + i) * 4;
        for (let c = 0; c < 3; c++) out[o + c] = Math.min(255, a[o + c] * 255);
        out[o + 3] = Math.min(255, a[o + 3] * k * 255);
      }
    }
    mips.push({ data: out, width: n, height: n * 0.75 });
    const half = new Float32Array(n * n * 0.75);
    for (let j = 0; j < n * 0.375; j++) for (let i = 0; i < n / 2; i++) for (let c = 0; c < 4; c++) {
      const p = (x, y) => a[((j * 2 + y) * n + i * 2 + x) * 4 + c];
      half[(j * n / 2 + i) * 4 + c] = (p(0, 0) + p(1, 0) + p(0, 1) + p(1, 1)) / 4;
    }
    a = half;
  }
  const t = new THREE.DataTexture(mips[0].data, S, H, THREE.RGBAFormat);
  t.mipmaps = mips;
  t.generateMipmaps = false;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = Math.min(4, ANISO);
  t.needsUpdate = true;
  return (ATLAS = t);
}

/* ============================================================
   Triplanar application

   The terrain has no UVs worth speaking of and a cliff face would
   smear anything projected straight down, so the maps are sampled
   three times — once down each world axis — and blended by the
   surface normal. Flat ground takes the Y projection, a vertical face
   takes X or Z, and the join between them is a smooth crossfade.
   ============================================================ */
/* Every triplanar material's injected uniforms, so the camera can be
   pushed to them once a frame. The built-in camera-position uniform
   was not
   reaching this fragment stage — a fade derived from it did nothing
   while a literal zero in the same place worked — so the distance the
   detail fades over is carried explicitly. */
const TRI_UNIFORMS = [];
export function setTriCamera(x, y, z) {
  for (const u of TRI_UNIFORMS) u.uCamPos.value.set(x, y, z);
}

export function triplanar(mat, kind) {
  const tex = buildTextures();
  const ground = kind === 'ground';
  // the ground blends turf into cliff rock by slope; a boulder or a
  // built prop is close-grained stone at its own scale
  const near = ground ? tex.sward : tex.stone;
  const cliff = ground ? tex.cliff : tex.stone;
  const soilT = tex.soil;

  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = s => {
    if (prev) prev(s);
      s.uniforms.uNearAlb = { value: near.albedo };
      s.uniforms.uNearNrm = { value: near.normal };
      s.uniforms.uCliffAlb = { value: cliff.albedo };
      s.uniforms.uCliffNrm = { value: cliff.normal };
      s.uniforms.uSoilAlb = { value: soilT.albedo };
      s.uniforms.uPaveAlb = { value: tex.stone.albedo };
      s.uniforms.uPaveNrm = { value: tex.stone.normal };
      s.uniforms.uScale = { value: ground ? 0.42 : 1.6 };
      s.uniforms.uRoad = { value: ROAD_UNIFORM };
      s.uniforms.uRoadN = { value: ROAD_UNIFORM.length - 1 };
      s.uniforms.uRoadOn = { value: ground ? 1.0 : 0.0 };
      s.uniforms.uTexAmt = { value: ground ? 0.92 : 0.62 };
      s.uniforms.uBumpAmt = { value: 0.7 };
      s.uniforms.uCamPos = { value: new THREE.Vector3() };
      TRI_UNIFORMS.push(s.uniforms);
      // a handle on the injected uniforms, so they can be poked at
      mat.userData.tri = s.uniforms;

      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>
          varying vec3 vTriPos; varying vec3 vTriNrm;`)
        .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
          vTriPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vTriNrm = normalize(mat3(modelMatrix) * objectNormal);`);

      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 vTriPos; varying vec3 vTriNrm;
          uniform sampler2D uNearAlb, uNearNrm, uCliffAlb, uCliffNrm, uSoilAlb, uPaveAlb, uPaveNrm;
          uniform float uScale, uTexAmt, uRoadOn, uBumpAmt;
          uniform vec3 uCamPos;
          uniform vec2 uRoad[8];
          uniform int uRoadN;

          /* Distance to the one built road. Four segments is nothing to
             evaluate per fragment, and it is exact — no mask texture and
             no guessing from the colour, which previously paved every
             grey rock in the world. */
          float roadDistance(vec2 p) {
            float best = 1e9;
            for (int i = 0; i < 7; i++) {
              if (i >= uRoadN) break;
              vec2 a = uRoad[i], b = uRoad[i + 1];
              vec2 ab = b - a;
              float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0);
              best = min(best, distance(p, a + ab * t));
            }
            return best;
          }

          /* Only the projections that show. On gentle ground two of the
             three carry a per cent or two between them, and reading them
             anyway was two thirds of the texture work in the frame.

             The gradients are passed in because these reads sit inside
             branches: an implicit derivative there is undefined, and the
             Direct3D compiler behind Windows browsers answers it by
             running both sides of the branch, which saves nothing. */
          vec3 triSample(sampler2D t, vec3 p, vec3 w, vec3 dx, vec3 dy) {
            vec3 c = vec3(0.0);
            if (w.x > 0.0) c += texture2DGradEXT(t, p.yz, dx.yz, dy.yz).rgb * w.x;
            if (w.y > 0.0) c += texture2DGradEXT(t, p.xz, dx.xz, dy.xz).rgb * w.y;
            if (w.z > 0.0) c += texture2DGradEXT(t, p.xy, dx.xy, dy.xy).rgb * w.z;
            return c;
          }

          // weights from the normal, with the invisible tail cut to zero
          vec3 triWeights(vec3 n) {
            vec3 w = pow(abs(n), vec3(4.0));
            w = max(w / (w.x + w.y + w.z) - 0.025, 0.0);
            return w / (w.x + w.y + w.z);
          }

          float phash(vec2 c) {
            return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453);
          }

          /* How much hand-cut detail is worth drawing at this range.
             Procedural setts have no mip chain, so past a certain
             distance every pixel covers whole courses of stone and the
             pattern turns into moire. Fade it out and let the stone
             read as stone. */
          float detailFade(float d) { return 1.0 - smoothstep(45.0, 150.0, d); }

          /* How much of one feature of size cell a single pixel
             covers, per axis — the footprint. Past about a feature per
             pixel there is nothing left to resolve, and carrying on
             drawing it is what produces the rings. Measured per axis
             because at a grazing angle the footprint is many features
             long and barely one wide. */
          float footprint(vec2 dx, vec2 dy, vec2 cell) {
            float fwx = length(vec2(dx.x, dy.x)) / cell.x;
            float fwy = length(vec2(dx.y, dy.y)) / cell.y;
            return max(fwx, fwy);
          }
          /* Colour tolerates a lot of minification — a mip chain averages
             it into something honest. Relief does not: a normal map needs
             several pixels per feature or the averaged normal tips the
             specular about and draws rings. Hence two thresholds. */
          float fadeColour(vec2 dx, vec2 dy, vec2 cell) {
            return 1.0 - smoothstep(0.30, 0.85, footprint(dx, dy, cell));
          }
          float fadeRelief(vec2 dx, vec2 dy, vec2 cell) {
            return 1.0 - smoothstep(0.05, 0.30, footprint(dx, dy, cell));
          }

          /* Setts: a course of stones, every other course offset, each one
             its own size and shade, with a mortar joint between. Returns
             the stone's tint in rgb and how close this fragment is to a
             joint in a. Without this a road is a flat grey stripe. */
          vec4 paving(vec2 world, vec2 dx, vec2 dy, float fade) {
            vec2 cell = vec2(0.40, 0.28);
            float row = floor(world.y / cell.y);
            float stagger = mod(row, 2.0) * 0.5;
            vec2 id = vec2(floor(world.x / cell.x + stagger), row);
            vec2 f = vec2(fract(world.x / cell.x + stagger), fract(world.y / cell.y));

            // each stone is cut a little differently
            float jx = (phash(id) - 0.5) * 0.16;
            float jy = (phash(id + 7.3) - 0.5) * 0.16;
            vec2 d = abs(f - 0.5 - vec2(jx, jy));
            float edge = max(d.x, d.y * (cell.x / cell.y));

            /* How much of a stone this one pixel covers, measured per
               axis in units of the cell. Taken from the world
               coordinate rather than from the edge value, which jumps
               at every cell border and would spike there. Per axis
               matters: looking along the road the footprint is many
               stones long and barely one wide, and an isotropic
               estimate under-blurs the stretched axis into bands. */
            float aa = clamp(footprint(dx, dy, cell) * 0.7, 0.0, 0.55);
            fade *= fadeColour(dx, dy, cell);
            float joint = smoothstep(0.30 - aa, 0.46 + aa, edge) * fade;

            float shade = mix(1.0, 0.80 + phash(id + 3.1) * 0.34, fade);
            vec3 tint = vec3(0.98, 0.97, 0.94) * shade;
            return vec4(tint, joint);
          }`)
        // albedo: ground cover on the flats, bare rock on anything steep
        .replace('#include <color_fragment>', `#include <color_fragment>
          {
            vec3 n = normalize(vTriNrm);
            vec3 w = triWeights(n);
            vec3 p = vTriPos * uScale;
            vec3 wdx = dFdx(vTriPos), wdy = dFdy(vTriPos);
            vec3 dx = wdx * uScale, dy = wdy * uScale;
            float camD = distance(vTriPos, uCamPos);
            float near1 = detailFade(camD);
            float rock = smoothstep(0.78, 0.42, n.y);
            /* A grey vertex colour means something was built here — the
               road — so it takes the stone map rather than the sward,
               otherwise paving reads as bare earth. */
            float paved = uRoadOn * (1.0 - smoothstep(3.0, 5.2, roadDistance(vTriPos.xz)));
            // turf where it is not all cliff, cliff where it is not all turf
            vec3 surf = vec3(0.0);
            if (rock < 1.0) {
              /* The same tile over and over is a grid once you can see
                 forty of them. A second reading at a scale of tens of
                 metres breaks it up, and past the point where a blade is
                 smaller than a pixel it is the only one worth paying for. */
              vec3 broad = triSample(uSoilAlb, p * 0.055, w, dx * 0.055, dy * 0.055);
              float fine = uRoadOn > 0.5 ? 1.0 - smoothstep(90.0, 220.0, camD) : 1.0;
              vec3 sward = vec3(0.45, 0.52, 0.30);
              if (fine > 0.0) sward = mix(sward, triSample(uNearAlb, p, w, dx, dy), fine);
              surf = sward * mix(1.0, 0.34 + broad.g * 1.05, uRoadOn) * (1.0 - rock);
            }
            if (rock > 0.0) {
              /* Beds a hand thick are ruled lines on a mountain a quarter of
                 a mile off. From there the beds are metres thick instead. */
              float face = uRoadOn > 0.5 ? 1.0 - smoothstep(40.0, 140.0, camD) : 1.0;
              vec3 stone = vec3(0.0);
              if (face > 0.0) stone = triSample(uCliffAlb, p * 0.7, w, dx * 0.7, dy * 0.7) * face;
              if (face < 1.0) stone += triSample(uCliffAlb, p * 0.05, w, dx * 0.05, dy * 0.05) * (1.0 - face);
              surf += stone * rock;
            }
            if (paved > 0.01) {
              vec4 pv = paving(vTriPos.xz, wdx.xz, wdy.xz, near1);
              /* The setts are cut from quarried stone, not from the turf
                 they were laid over — sample the paving map rather than
                 tinting whatever the ground happened to be. */
              vec3 quarried = triSample(uPaveAlb, p * 1.9, w, dx * 1.9, dy * 1.9);
              vec3 sett = quarried * pv.rgb;
              sett = mix(sett, quarried * 0.55, pv.a * 0.75);
              surf = mix(surf, sett, paved);
            }
            // the generated maps carry the detail; the vertex colour still
            // carries the biome, so modulate rather than replace
            /* And ease the whole texture off towards the horizon: the
               triplanar weights come from the interpolated normal, and
               on a distant clipmap ring those swing about enough to
               make a mountainside crawl. The vertex colour underneath
               is smooth, so leaning on it is the quiet answer. */
            /* Colour carries all the way out. The rings were the normal
               map, not this — fading the albedo with range only made
               distant fields into flat paint, and the grain of the
               sward is most of what a field looks like from far off. */
            vec3 lum = vec3(dot(surf, vec3(0.299, 0.587, 0.114)));

            /* The texture lends its grain everywhere and its *hue* only
               where the ground is green.

               This used to multiply the biome colour by the sward's
               chromaticity unconditionally, which meant snow came out
               green and so did sand: the map painted a white mountain
               top and a pale shore, the ground multiplied both by a
               grass hue, and the world showed neither. The vertex
               colour already knows what this ground is, so ask it —
               green-dominant is vegetation and takes the sward's
               colour; anything else keeps its own and takes only the
               light and shade. */
            /* Only the terrain carries a biome colour. Boulders and
               built props share this same triplanar injection and are
               compiled without USE_COLOR, so vColor does not exist
               for them — reading it there failed the whole shader and
               took every rock in the world with it. They are stone
               and want the texture's hue in full. */
            #ifdef USE_COLOR
              vec3 vc = max(vColor.rgb, vec3(1e-4));
              float vmax = max(vc.r, max(vc.g, vc.b));
              float green = clamp((vc.g - max(vc.r, vc.b)) / vmax * 6.0, 0.0, 1.0);
            #else
              float green = 1.0;
            #endif

            /* The re-application of luminance was compressing a 2:1
               range in the map down to 1.3:1, which is why a texture
               that plainly looks like grass on its own arrived as flat
               green on the ground. */
            /* A third of its hue, not all of it: green laid on green at
               full strength is no colour grass has ever been. */
            vec3 chroma = mix(vec3(1.0), surf / max(lum.r, 0.08), green * 0.35);
            diffuseColor.rgb *= mix(vec3(1.0), chroma * (0.22 + lum.r * 1.6), uTexAmt);
            // sand the sea has lately been over is dark
            diffuseColor.rgb *= 1.0 - 0.34 * uRoadOn * (1.0 - smoothstep(${(WORLD.seaLevel + 0.10).toFixed(3)}, ${(WORLD.seaLevel + 0.34).toFixed(3)}, vTriPos.y))
              * smoothstep(${(WORLD.seaLevel - 0.60).toFixed(3)}, ${(WORLD.seaLevel - 0.05).toFixed(3)}, vTriPos.y);
          }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          {
            vec3 gn = normalize(vTriNrm);
            vec3 wdx = dFdx(vTriPos), wdy = dFdy(vTriPos);
            float camD = distance(vTriPos, uCamPos);
            /* Relief is a near-field thing. Tuned against the artifact
               rather than against theory: at full strength the road
               drew heavy arcs across the middle distance, and this is
               where they stop. A normal map a pixel cannot resolve does
               not read as roughness, it reads as rings.

               It is settled first because past twenty-six metres it is
               zero, and nothing below it is worth reading. */
            float nFade = (1.0 - smoothstep(6.0, 26.0, camD))
              * fadeRelief(wdx.xz, wdy.xz, vec2(1.0 / uScale));
            if (nFade > 0.0) {
              vec3 w = triWeights(gn);
              vec3 p = vTriPos * uScale;
              vec3 dx = wdx * uScale, dy = wdy * uScale;
              float rock = smoothstep(0.78, 0.42, gn.y);
              vec3 bump = vec3(0.0);
              if (rock < 1.0) bump = (triSample(uNearNrm, p, w, dx, dy) * 2.0 - 1.0) * (1.0 - rock);
              if (rock > 0.0) {
                bump += (triSample(uCliffNrm, p * 0.7, w, dx * 0.7, dy * 0.7) * 2.0 - 1.0) * rock;
              }
              float pav = uRoadOn * (1.0 - smoothstep(3.0, 5.2, roadDistance(vTriPos.xz)));
              if (pav > 0.01) {
                /* The stone's own grain goes out with range as well, and
                   the setts are carried by colour. */
                float pfade = fadeRelief(wdx.xz, wdy.xz, vec2(1.0 / (uScale * 1.9)))
                  * (1.0 - smoothstep(10.0, 40.0, camD));
                bump = mix(bump, triSample(uPaveNrm, p * 1.9, w, dx * 1.9, dy * 1.9) * 2.0 - 1.0,
                  pav * 0.6 * pfade);
                /* The joint relief: how the mortar line changes from this
                   pixel to the next, enlarged. Stepped by hand,
                   since a derivative cannot be taken inside a branch. */
                vec2 q = vTriPos.xz;
                float j0 = paving(q, wdx.xz, wdy.xz, 1.0).a;
                vec2 g2 = vec2(paving(q + wdx.xz, wdx.xz, wdy.xz, 1.0).a - j0,
                               paving(q + wdy.xz, wdx.xz, wdy.xz, 1.0).a - j0) * 2.5;
                bump = mix(bump, vec3(g2, 1.0), pav * 0.55);
              }
              // perturb the shading normal, and keep it unit length
              normal = normalize(normal + vec3(bump.xy, 0.0) * uBumpAmt * nFade);
            }
          }`);
  };
  // three's default implementation reads `this.onBeforeCompile`, so the
  // previous key has to be called bound to the material, not detached
  const key = mat.customProgramCacheKey;
  mat.customProgramCacheKey = () => 'tri' + kind + (key ? key.call(mat) : '');
  return mat;
}
