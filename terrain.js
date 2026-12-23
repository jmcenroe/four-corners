/* ============================================================
   TERRAIN — a three-level clipmap of chunks around the player,
   plus the sea that fills everything below zero.
   Each level's grid is aligned so the coarser ring always has a
   whole number of chunks to drop out, and every chunk wears a
   skirt so LOD seams never show daylight.
   ============================================================ */

import { landAt, colorAt, WORLD } from './world.js';
import { surface, AIR, AIR_GLSL } from './look.js';

const THREE = window.THREE;

const LEVELS = [
  { size: 96, segs: 40 },
  { size: 192, segs: 32 },
  { size: 384, segs: 26 },
  { size: 768, segs: 20 },
];

/** The land as the finest mesh draws it: flat triangles 2.4 m wide, up to
    0.36 m under `heightAt` in a dip. What has to look planted sits on
    whichever of the two is lower. */
export function drawnAt(x, z) {
  const s = LEVELS[0].size / LEVELS[0].segs;
  const i = Math.floor(x / s), j = Math.floor(z / s);
  const u = x / s - i, v = z / s - j;
  const h = (a, b) => landAt((i + a) * s, (j + b) * s);
  const b = h(1, 0), d = h(0, 1);
  if (u + v < 1) { const a = h(0, 0); return a + (b - a) * u + (d - a) * v; }
  const e = h(1, 1);
  return e + (d - e) * (1 - u) + (b - e) * (1 - v);
}

const SPAN = 6;        // chunks per side at each level
const RIM = 3;         // samples taken past the edge of a chunk
const SKIRT = 26;      // metres the skirt drops below the edge

function buildChunkGeometry(ox, oz, size, segs) {
  const n = segs + 1;
  const step = size / segs;
  // sample wider than the chunk, so its edges are shaded like its middle
  const wide = n + 2 * RIM;
  const hs = new Float32Array(wide * wide);
  for (let j = -RIM; j < n + RIM; j++) {
    for (let i = -RIM; i < n + RIM; i++) {
      hs[(j + RIM) * wide + (i + RIM)] = landAt(ox + i * step, oz + j * step);
    }
  }
  const H = (i, j) => hs[(j + RIM) * wide + (i + RIM)];
  /* How much sky a place sees, near enough: a fold in the land is lower
     than what stands round it and a brow is higher. Worked out once, while
     the chunk is made, and it costs nothing to draw. */
  const sky = (i, j, y) => {
    const round = (H(i - RIM, j) + H(i + RIM, j) + H(i, j - RIM) + H(i, j + RIM)) / 4;
    return Math.max(0.62, Math.min(1.12, 1 - (round - y) / (step * RIM) * 1.5));
  };

  const vCount = n * n + segs * 4 * 2;            // grid + four skirt strips
  const pos = new Float32Array(vCount * 3);
  const nor = new Float32Array(vCount * 3);
  const col = new Float32Array(vCount * 3);
  const idx = [];
  const c = new THREE.Color();
  let v = 0;

  const put = (x, y, z, nx, ny, nz, hex, lit = 1) => {
    pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z;
    nor[v * 3] = nx; nor[v * 3 + 1] = ny; nor[v * 3 + 2] = nz;
    c.setHex(hex);
    col[v * 3] = c.r * lit; col[v * 3 + 1] = c.g * lit; col[v * 3 + 2] = c.b * lit;
    return v++;
  };

  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = ox + i * step, z = oz + j * step, y = H(i, j);
      let nx = (H(i - 1, j) - H(i + 1, j)) / (2 * step);
      let nz = (H(i, j - 1) - H(i, j + 1)) / (2 * step);
      const len = Math.hypot(nx, 1, nz);
      nx /= len; nz /= len;
      const ny = 1 / len;
      put(x, y, z, nx, ny, nz, colorAt(x, z, y, 1 - ny), sky(i, j, y));
    }
  }
  for (let j = 0; j < segs; j++) {
    for (let i = 0; i < segs; i++) {
      const a = j * n + i, b = a + 1, d = a + n, e = d + 1;
      idx.push(a, d, b, b, d, e);
    }
  }

  // skirts: duplicate each edge vertex, drop it, and bridge the gap
  const edge = (gi, gj) => gj * n + gi;
  const addSkirt = (cells, flip) => {
    const start = v;
    for (const [gi, gj] of cells) {
      const base = edge(gi, gj);
      put(pos[base * 3], pos[base * 3 + 1] - SKIRT, pos[base * 3 + 2], 0, 1, 0,
        colorAt(pos[base * 3], pos[base * 3 + 2], 0, 0.9));
    }
    for (let k = 0; k < cells.length - 1; k++) {
      const t0 = edge(cells[k][0], cells[k][1]), t1 = edge(cells[k + 1][0], cells[k + 1][1]);
      const b0 = start + k, b1 = start + k + 1;
      if (flip) idx.push(t0, b0, t1, t1, b0, b1);
      else idx.push(t0, t1, b0, t1, b1, b0);
    }
  };
  const north = [], south = [], west = [], east = [];
  for (let i = 0; i < n; i++) { north.push([i, 0]); south.push([i, n - 1]); }
  for (let j = 0; j < n; j++) { west.push([0, j]); east.push([n - 1, j]); }
  addSkirt(north, false); addSkirt(south, true);
  addSkirt(west, true); addSkirt(east, false);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, v * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor.subarray(0, v * 3), 3));
  g.setAttribute('color', new THREE.BufferAttribute(col.subarray(0, v * 3), 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

export class Terrain {
  constructor(scene, toonGradient) {
    this.scene = scene;
    this.chunks = new Map();
    this.queue = [];
    this.material = surface({ vertexColors: true, kind: 'ground' });
    this.group = new THREE.Group();
    scene.add(this.group);
    this.lastCell = null;
  }

  _wanted(px, pz) {
    const want = new Map();
    let holeMinX = Infinity, holeMinZ = Infinity, holeMaxX = -Infinity, holeMaxZ = -Infinity;
    for (let l = 0; l < LEVELS.length; l++) {
      const { size, segs } = LEVELS[l];
      // snap the centre cell to an even index so the coarser ring drops a whole 3x3
      let c0x = Math.floor(px / size); if (c0x & 1) c0x -= 1;
      let c0z = Math.floor(pz / size); if (c0z & 1) c0z -= 1;
      const minX = (c0x - 2) * size, minZ = (c0z - 2) * size;
      for (let j = 0; j < SPAN; j++) {
        for (let i = 0; i < SPAN; i++) {
          const ox = minX + i * size, oz = minZ + j * size;
          if (l > 0 && ox >= holeMinX && ox + size <= holeMaxX && oz >= holeMinZ && oz + size <= holeMaxZ) continue;
          if (Math.hypot(ox + size / 2, oz + size / 2) > WORLD.extent * 0.62) continue;
          want.set(l + ':' + ox + ':' + oz, { l, ox, oz, size, segs });
        }
      }
      holeMinX = minX; holeMinZ = minZ;
      holeMaxX = minX + SPAN * size; holeMaxZ = minZ + SPAN * size;
    }
    return want;
  }

  /** Recompute the chunk set when the player crosses a cell, then build a
      couple per frame so a long run never drops a frame. */
  update(px, pz, budget = 2) {
    const cell = Math.floor(px / 64) + ':' + Math.floor(pz / 64);
    if (cell !== this.lastCell) {
      this.lastCell = cell;
      const want = this._wanted(px, pz);
      for (const [key, mesh] of this.chunks) {
        if (!want.has(key)) {
          this.group.remove(mesh);
          mesh.geometry.dispose();
          this.chunks.delete(key);
        }
      }
      this.queue = [];
      for (const [key, spec] of want) if (!this.chunks.has(key)) this.queue.push([key, spec]);
      // nearest first, so the ground under your feet is never missing
      this.queue.sort((a, b) =>
        Math.hypot(a[1].ox - px, a[1].oz - pz) - Math.hypot(b[1].ox - px, b[1].oz - pz));
    }
    let made = 0;
    while (this.queue.length && made < budget) {
      const [key, spec] = this.queue.shift();
      if (this.chunks.has(key)) continue;
      const geo = buildChunkGeometry(spec.ox, spec.oz, spec.size, spec.segs);
      const m = new THREE.Mesh(geo, this.material);
      m.receiveShadow = true;
      m.castShadow = spec.l === 0;
      this.chunks.set(key, m);
      this.group.add(m);
      made++;
    }
    return this.queue.length;
  }

  /** Throw away every chunk. Used when the land itself changes under us. */
  rebuild() {
    for (const [, mesh] of this.chunks) {
      this.group.remove(mesh);
      mesh.geometry.dispose();
    }
    this.chunks.clear();
    this.queue = [];
    this.lastCell = null;
  }

  /** Build everything the player can see before the first frame is shown. */
  prime(px, pz) {
    this.lastCell = null;
    this.update(px, pz, 0);
    const total = this.queue.length;
    while (this.queue.length) this.update(px, pz, 8);
    return total;
  }
}

/* ============================================================
   Sea — one plane that follows the camera, shaded by depth
   ============================================================ */

/* How the water lies, in one place, because the sheet is lifted by it and the
   pixels are shaded by it. Two things move it.

   The swell is open water: three long trains, dying out over the shelf.

   The surf is ruled by the shore instead. `shore` is the distance out from the
   waterline, so a line of equal `shore` runs along the beach whatever shape
   the beach is, and a wave that travels down it comes in square to the sand
   everywhere. `open` keeps it off ponds and out of narrow inlets. */
const SWELL = [[0.24, 0.13, 0.95, 0.120], [-0.17, 0.33, -1.25, 0.075], [0.41, -0.38, 1.80, 0.045]];
const SWELL_DEPTH = 5, SURF = 9.5, SURF_T = 5.6;
const f1 = n => n.toFixed(4);
const WATER_LIE = `
uniform sampler2D uField;   // height, metres out from the shore, openness
uniform float uTime, uHalf, uRange, uTexel, uSea;
// half a texel in: a sample sits at the middle of its texel, and without
// this the sea bed lay four metres off to one side of the shore
vec3 seaField(vec2 p) {
  vec2 uv = (p + uHalf) / uRange + uTexel * 0.5;
  vec3 f = texture2D(uField, uv).rgb;
  vec2 off = step(vec2(0.0), uv) * step(uv, vec2(1.0));
  return mix(vec3(uSea - 60.0, 60.0, 1.0), f, off.x * off.y);
}
// whole part counts the waves, the rest is how long since one went by
float surfPhase(vec2 p, float shore) {
  float bend = sin(p.x * 0.047 + sin(p.y * 0.031) * 1.3) * 0.30 + sin(p.y * 0.053 + 1.7) * 0.22;
  return shore / ${f1(SURF)} + uTime / ${f1(SURF_T)} + bend;
}
// how much of a wave there is, here: it builds, runs in and is spent, and no
// wave breaks along its whole length at once
float surfSize(vec2 p, float shore, float open, float id) {
  float gap = smoothstep(-0.55, 0.75, sin(dot(p, vec2(0.061, 0.049)) + id * 2.39) + 0.45 * sin(dot(p, vec2(-0.117, 0.142)) + id * 4.1));
  return gap * open * (1.0 - smoothstep(9.0, 25.0, shore)) * smoothstep(0.5, 4.0, shore);
}
// the last of each wave running up the sand and draining back
float swash(float f, float shore, float open) {
  return 0.15 * open * smoothstep(0.0, 0.22, f) * (1.0 - smoothstep(0.24, 1.0, f))
    * (1.0 - smoothstep(2.0, 8.0, shore));
}`;

const WATER_VERT = `
varying vec3 vWorld;
varying vec3 vSwell;        // slope across, slope along, height
uniform vec3 uCam;
uniform vec4 uBody;
${WATER_LIE}
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vec2 p = wp.xz;
  vec3 field = seaField(p);
  float near = 1.0 - smoothstep(120.0, 420.0, distance(p, uCam.xz));
  float deep = smoothstep(0.0, ${f1(SWELL_DEPTH)}, uSea - field.r);
  vec3 s = vec3(0.0);
  ${SWELL.map(([kx, kz, w, a]) => `{ float ph = ${f1(kx)} * p.x + ${f1(kz)} * p.y + uTime * ${f1(w)};
    s += vec3(vec2(${f1(kx)}, ${f1(kz)}) * cos(ph), sin(ph)) * ${f1(a)}; }`).join('\n  ')}
  vSwell = s * deep * near;
  float phase = surfPhase(p, field.g), f = fract(phase);
  // steep in front, long behind
  float up = max(exp(-f * 5.5) * surfSize(p, field.g, field.b, floor(phase)),
    smoothstep(0.88, 1.0, f) * surfSize(p, field.g, field.b, floor(phase) + 1.0));
  // it parts round a man standing in it, who would otherwise be gone from sight
  vec2 him = p - uBody.xy;
  float part = 1.0 - 0.85 * uBody.z * exp(-dot(him, him) * 0.12);
  wp.y += vSwell.z + (up * 0.24 * part + swash(f, field.g, field.b)) * near;
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const RINGS = 12;
const WATER_FRAG = `
precision highp float;
varying vec3 vWorld;
varying vec3 vSwell;
uniform sampler2D uWaves;   // slope across, slope along, lace, drifting patches
uniform float uRain;
uniform vec3 uScatter, uDeep, uFoam, uKey, uLit, uFogColor, uZenith;
uniform float uFogNear, uFogFar;
uniform vec3 uCam;
${AIR_GLSL}
${WATER_LIE}
uniform vec4 uBody;        // x, z, how much of him is in it, how fast he goes
uniform vec2 uBodyDir;
uniform vec4 uRing[RINGS]; // x, z, seconds old, strength

float hash(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }

void main() {
  vec2 p = vWorld.xz;
  float t = uTime;
  /* Every map is read before anything branches: a derivative taken inside a
     branch is undefined. They carry their own mips, so what is smaller than
     a pixel averages itself away and nothing has to be faded by hand. */
  vec3 field = seaField(p);
  vec4 wide = texture2D(uWaves, p / 27.0 + t * vec2(0.020, 0.013));
  vec4 mid = texture2D(uWaves, vec2(p.x * 0.80 - p.y * 0.60, p.x * 0.60 + p.y * 0.80) / 9.1 + t * vec2(-0.041, 0.030));
  vec2 lp = vec2(p.x * 0.28 + p.y * 0.96, p.y * 0.28 - p.x * 0.96);
  float lace = texture2D(uWaves, lp / 5.2 + (wide.rg - 0.5) * 0.035 + t * vec2(0.006, -0.009)).b;
  lace = lace * 0.74 + mid.b * 0.30;
#ifdef FINE
  float patches = texture2D(uWaves, p / 210.0 + t * 0.0016).a;
  vec4 small = texture2D(uWaves, lp / 2.9 + t * vec2(0.09, -0.07));
#else
  float patches = 0.25 + 0.5 * wide.a;
#endif

  // a ragged edge: the ground under it is only known every four metres
  float depth = vWorld.y - field.r + (lace - 0.5) * 0.10 * (1.0 - smoothstep(0.0, 0.5, uSea - field.r));
  if (depth <= 0.0) discard;

  vec3 ray = uCam - vWorld;
  float dist = length(ray);
  vec3 view = ray / dist;
  float far = smoothstep(20.0, 260.0, dist);

  // wind lies on it in patches: ruffled here, slick there
  float ruffle = (0.55 + 0.9 * patches) * (1.0 + uRain * 0.5);
  vec2 slope = vSwell.xy * 1.6;
  slope += ((wide.rg - 0.5) * 0.62 * (1.0 - 0.65 * smoothstep(120.0, 700.0, dist)) + (mid.rg - 0.5) * 0.50 * (1.0 - 0.8 * smoothstep(60.0, 400.0, dist))) * ruffle;
#ifdef FINE
  slope += (small.rg - 0.5) * 0.36 * ruffle;
#endif

  /* ---- foam ---- */
  // the edge itself, brightest while it is running up
  // (not round a lump of sea bed that just breaks the surface: that is no shore)
  float edge = (1.0 - smoothstep(0.02, 0.13, depth)) * (1.0 - smoothstep(1.5, 4.0, field.g)), froth = edge * 0.42, face = 0.0;
  if (field.g < 25.0 && field.b > 0.0) {
    // the line of it wanders, or it is a ribbon laid along the beach
    float phase = surfPhase(p, field.g) + (wide.a - 0.5) * 0.10 + (mid.b - 0.4) * 0.07, f = fract(phase), id = floor(phase);
    // the wave that has gone by, and the one behind it standing up
    float size = surfSize(p, field.g, field.b, id), next = surfSize(p, field.g, field.b, id + 1.0);
    float inshore = 1.0 - smoothstep(3.0, 15.0, field.g);
    // the lip as it goes over, then what it leaves, thinning until the next one
    float lip = max(smoothstep(0.90, 0.985, f) * next, (1.0 - smoothstep(0.02, 0.16, f)) * size);
    float wake = exp(-f * 3.4);
    froth = max(edge * (0.42 + 0.40 * field.b * (1.0 - f)), lip * (0.42 + 0.62 * inshore) + size * wake * (0.22 + 0.36 * inshore));
    froth = max(froth, (1.0 - smoothstep(0.0, 6.0, field.g)) * 0.40 * wake * field.b);
    // the face under the lip, before it goes over: steep, and lit from behind
    face = next * smoothstep(0.70, 0.90, f) * (1.0 - smoothstep(0.92, 0.99, f));
  }
  // white horses, out where there is room for them
  froth = max(froth, smoothstep(0.075, 0.20, vSwell.z) * smoothstep(0.52, 0.80, patches + uRain * 0.25) * 0.55);

  float rings = 0.0, thin = 0.0;
  vec2 rel = p - uBody.xy;
  if (uBody.z > 0.0 && dot(rel, rel) < 400.0) {
    // running out from every hand, foot and splash
    for (int i = 0; i < RINGS; i++) {
      vec4 q = uRing[i];
      vec2 o = p - q.xy;
      float r2 = dot(o, o), front = 0.15 + q.z * (1.3 + q.w * 0.6), most = front + 1.4 + q.z;
      if (q.w <= 0.0 || r2 > most * most) continue;
      float r = sqrt(r2);
      float env = q.w * exp(-q.z * 1.5) * exp(-pow((r - front) * (2.6 / (1.0 + q.z)), 2.0));
      float s = sin((r - front) * 11.0);
      slope -= o / max(r, 0.05) * s * env * 0.8;
      rings += max(s, 0.0) * env;
      // and the white it leaves where it went in, which spreads and is gone
      float bed = (0.16 + 0.62 * q.w) * (1.0 - 0.75 * exp(-q.z * 4.0));
      froth = max(froth, min(q.w * 1.25, 1.0) * (1.0 - smoothstep(bed * 0.45, bed, r)) * (1.0 - q.z / 2.6));
    }
    // where the water breaks round him, drawn out behind as he goes
    float back = -dot(rel, uBodyDir), across = dot(rel, vec2(uBodyDir.y, -uBodyDir.x));
    float reach = 0.55 + min(uBody.w, 9.0) * 0.30;
    float len = back > 0.0 ? back / reach : -back / (0.5 + uBody.w * 0.10);
    float body = 1.0 - smoothstep(0.50, 1.0, length(vec2(across / (0.40 + max(back, 0.0) * 0.18), len)));
    froth = max(froth, body * uBody.z * (0.34 + min(uBody.w, 9.0) * 0.055));
    // clear over him: it is only as deep as he is under it
    thin = uBody.z * (1.0 - smoothstep(0.6, 2.1, length(rel)));
  }
  // rain: a ring a drop, each in its own square foot
  if (uRain > 0.01 && dist < 32.0) {
    vec2 cell = floor(p * 2.6), o = fract(p * 2.6) - 0.5;
    float h = hash(cell), age = fract(t * 1.3 + h * 7.0);
    o += (vec2(h, fract(h * 57.0)) - 0.5) * 0.4;
    float r = length(o);
    rings += (1.0 - smoothstep(0.0, 0.07, abs(r - age * 0.36))) * (1.0 - age) * uRain * 0.5 * (1.0 - dist / 32.0);
  }
  froth *= 1.0 - 0.9 * thin;
  /* The lace is a height, and the froth is how far it has been flooded: a
     little shows only the threads, a lot closes over. */
  float foam = smoothstep(1.02 - froth, 1.30 - froth, lace + 0.10) * step(0.001, froth);
#ifdef FINE
  float bubble = small.b;
#else
  float bubble = mid.b;
#endif
  // never a flat white: it is bubbles, and there are holes in it
  foam *= 0.72 + 0.28 * smoothstep(0.15, 0.55, bubble + froth * 0.25);
  foam = max(foam, min(rings * 0.30, 0.5));

  /* ---- light ---- */
  vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));
  float ndv = max(dot(n, view), 0.03);
  /* Fresnel for a rough sea and not for a mirror. Every pixel far out is a
     whole field of small waves, most of them tipped to face you, so even at
     the horizon it gives back less than half the sky. The mirror's curve
     goes to all of it there, which was the white glare and the stripes. */
  float rough = 0.10 + 0.07 * ruffle;
  float fres = 0.02 + 0.98 * pow(1.0 - ndv, 5.0 * exp(-2.69 * rough)) / (1.0 + 22.7 * pow(rough, 1.5));

  vec3 bounce = reflect(-view, n);
  float up = clamp(abs(bounce.y) + 0.05, 0.0, 1.0);
  vec3 sky = mix(uFogColor, uZenith, smoothstep(0.0, 0.75, up));
  float toward = max(dot(bounce, uAirSun), 0.0);
  sky += uAirGlow * (toward * toward * 0.35 + pow(toward, 8.0) * 0.65) * pow(1.0 - up, 4.0);

  /* The sun on it. Near, the map has every wavelet and each throws its own
     spark; far off they are smaller than a pixel, so the spread of them is
     the width of the highlight instead. */
  vec3 hv = normalize(uAirSun + view);
  float nh = max(dot(n, hv), 0.05), nh2 = nh * nh;
  float s2 = mix(0.006, 0.022, far);
  float glint = exp((nh2 - 1.0) / (nh2 * s2)) / (nh2 * nh2);
  vec3 sun = uKey * glint * mix(2.2, 1.35, far) * (0.12 + fres);

  /* What comes back up through it. How much of the bed is lost depends on
     how far the light went through the water, so it is clear at your feet
     and closes over as you look out. */
  float path = depth * (1.0 + 0.9 / max(view.y, 0.16));
  float seen = exp(-0.40 * path);
  seen = max(seen, thin * 0.86);
  vec3 through = mix(uScatter, uDeep, 1.0 - exp(-depth * 0.30));
  // a wave held up against the light glows green
  float back = pow(max(dot(-view, uAirSun), 0.0), 3.0);
  through += uScatter * (face * (0.22 + 1.1 * back) + max(vSwell.z, 0.0) * (0.6 + 2.4 * back)) * vec3(0.75, 1.1, 0.9);
  through += uScatter * (wide.a - 0.5) * 0.25;
  through *= uLit;

  float open = (1.0 - fres) * (1.0 - foam);
  vec3 col = (sky * fres + through * (1.0 - fres) * (1.0 - seen) + sun) * (1.0 - foam)
    + uFoam * uLit * foam * (0.70 + 0.20 * lace + 0.20 * bubble);
#ifdef FINE
  // sunlight gathered on the bed by the ripples over it
  float net = 1.0 - smoothstep(0.0, 0.16, abs(small.b - 0.62 + (mid.b - 0.5) * 0.4));
  col += uKey * net * seen * open * 0.10 * smoothstep(0.05, 0.5, depth) * (1.0 - far);
#endif
  float cover = 1.0 - seen * open;
  // it thins away to nothing at the very edge rather than stopping at a cut
  float film = smoothstep(0.0, 0.035, depth);

  col = throughAir(col, -ray, uCam.y, uFogColor, uFogNear, uFogFar);
  cover = mix(cover, 1.0, smoothstep(200.0, 900.0, dist));
  gl_FragColor = vec4(col * film, cover * film);
}`;

/* One tile holding everything the surface needs, made once. Red and green
   are the slope of a wind sea: fifty sines, each a whole number of turns
   across the tile so it repeats without a seam, most of them running with
   the wind. Blue is foam, the threads left between bubbles as it opens up.
   Alpha is slow cloud, for wind in patches. */
let WAVES = null;
function wavesTexture() {
  if (WAVES) return WAVES;
  const N = 256, M = N - 1, data = new Uint8Array(N * N * 4);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const TURN = Math.PI * 2 / N, cos = Float32Array.from({ length: N }, (_, i) => Math.cos(i * TURN));
  const sx = new Float32Array(N * N), sz = new Float32Array(N * N);
  let power = 0;
  for (let w = 0; w < 52; w++) {
    const k = 2 * Math.pow(17, Math.pow(rnd(), 0.8)), a = 0.6 + (rnd() + rnd() - 1) * 1.5;
    const kx = Math.round(Math.cos(a) * k), kz = Math.round(Math.sin(a) * k), off = Math.floor(rnd() * N);
    const len = Math.hypot(kx, kz);
    if (!len) continue;
    const amp = Math.pow(len, -0.45);              // of the slope, not the height
    power += amp * amp / 2;
    for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
      const c = cos[(kx * x + kz * y + off) & M] * amp;
      sx[i] += c * kx / len; sz[i] += c * kz / len;
    }
  }
  // cells: nearest and second nearest of a scatter of points, wrapped
  const cells = n => {
    const pts = Array.from({ length: n * n }, () => [rnd(), rnd()]);
    return (u, v) => {
      const x = u * n, y = v * n, cx = Math.floor(x), cy = Math.floor(y);
      let a = 9, b = 9;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const q = pts[((cy + j + n) % n) * n + (cx + i + n) % n];
        const d = Math.hypot(cx + i + q[0] - x, cy + j + q[1] - y);
        if (d < a) { b = a; a = d; } else if (d < b) b = d;
      }
      return Math.min(1, (b - a) * 1.5);
    };
  };
  const big = cells(7), fine = cells(19);
  const noise = n => {
    const g = Array.from({ length: n * n }, rnd);
    return (u, v) => {
      const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y);
      let fx = x - i, fy = y - j; fx *= fx * (3 - 2 * fx); fy *= fy * (3 - 2 * fy);
      const at = (a, b) => g[(b % n) * n + a % n];
      return (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy;
    };
  };
  const n1 = noise(4), n2 = noise(9), n3 = noise(23);
  const wrap = v => v - Math.floor(v), unit = 0.17 / Math.sqrt(power);
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    const u = x / N, v = y / N;
    const slow = n1(u, v) * 0.55 + n2(u, v) * 0.30 + n3(u, v) * 0.15;
    // pull the cells about so none of them is a neat polygon
    const wu = wrap(u + (n2(u, v) - 0.5) * 0.09), wv = wrap(v + (n2(v, u) - 0.5) * 0.09);
    const thread = Math.max(1 - big(wu, wv) * 1.25, (1 - fine(wu, wv) * 1.3) * 0.78);
    const lace = Math.max(0, thread) * 0.72 + n3(wv, wu) * 0.16 + slow * 0.16;
    data[i * 4] = 255 * Math.min(1, Math.max(0, 0.5 + sx[i] * unit));
    data[i * 4 + 1] = 255 * Math.min(1, Math.max(0, 0.5 + sz[i] * unit));
    data[i * 4 + 2] = 255 * Math.min(1, lace);
    data[i * 4 + 3] = 255 * Math.min(1, Math.max(0, (slow - 0.5) * 1.9 + 0.5));
  }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return (WAVES = tex);
}

/* Metres to the waterline from every point of the field, out to sea counted
   up and inland counted down, and how open the water is round about. */
function shoreField(data, N, step, sea) {
  const wet = i => data[i] < sea;
  const near = new Int32Array(N * N).fill(-1), dist = new Float32Array(N * N).fill(1e9);
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
    const i = y * N + x, w = wet(i);
    if (w === wet(i + 1) && w === wet(i - 1) && w === wet(i + N) && w === wet(i - N)) continue;
    // the line runs between samples, so say how far from this one
    let d = 1;
    for (const j of [i + 1, i - 1, i + N, i - N]) {
      if (wet(j) !== w) d = Math.min(d, (sea - data[i]) / (data[j] - data[i]));
    }
    near[i] = i; dist[i] = Math.max(0, d);
  }
  const own = Float32Array.from(dist);
  const pass = (i, x, y, j) => {
    const q = near[j];
    if (q < 0) return;
    const d = Math.hypot(x - q % N, y - (q / N | 0)) + own[q];
    if (d < dist[i]) { dist[i] = d; near[i] = q; }
  };
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
    const i = y * N + x;
    pass(i, x, y, i - 1); pass(i, x, y, i - N); pass(i, x, y, i - N - 1); pass(i, x, y, i - N + 1);
  }
  for (let y = N - 2; y > 0; y--) for (let x = N - 2; x > 0; x--) {
    const i = y * N + x;
    pass(i, x, y, i + 1); pass(i, x, y, i + N); pass(i, x, y, i + N + 1); pass(i, x, y, i + N - 1);
  }
  const blur = (src, r) => {
    const out = new Float32Array(N * N), tmp = new Float32Array(N * N);
    for (const [from, to, along, across] of [[src, tmp, 1, N], [tmp, out, N, 1]]) {
      for (let l = 0; l < N; l++) {
        const at = k => from[l * across + Math.min(N - 1, Math.max(0, k)) * along];
        let sum = 0;
        for (let k = -r; k <= r; k++) sum += at(k);
        for (let k = 0; k < N; k++) { to[l * across + k * along] = sum / (2 * r + 1); sum += at(k + r + 1) - at(k - r); }
      }
    }
    return out;
  };
  const metres = new Float32Array(N * N), open = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) {
    const m = Math.min(60, dist[i] * step);
    metres[i] = wet(i) ? m : -m;
    open[i] = wet(i) ? 1 : 0;
  }
  // corners in the line would send corners running up the beach
  const soft = blur(metres, 2), wide = blur(blur(open, 14), 9);
  const half = THREE.DataUtils.toHalfFloat, out = new Uint16Array(N * N * 4);
  for (let i = 0; i < N * N; i++) {
    out[i * 4] = half(data[i]);
    out[i * 4 + 1] = half(soft[i]);
    // a straight beach has water on one side of it: half
    out[i * 4 + 2] = half(Math.min(1, Math.max(0, (wide[i] - 0.20) / 0.25)));
    out[i * 4 + 3] = 0;
  }
  return out;
}

/* A sheet that is fine underfoot and coarse at the horizon, so there are
   vertices to lift where a wave can be seen and none wasted where it cannot. */
function sheet() {
  const ROUND = 120, OUT = 104, pos = [0, 0, 0], idx = [];
  for (let r = 0; r < OUT; r++) {
    const k = r / (OUT - 1), d = 0.6 + 60 * k + 5200 * Math.pow(k, 5.5);
    for (let a = 0; a < ROUND; a++) {
      const t = (a + (r % 2) * 0.5) / ROUND * Math.PI * 2;
      pos.push(Math.cos(t) * d, 0, Math.sin(t) * d);
    }
  }
  const at = (r, a) => 1 + r * ROUND + (a % ROUND);
  for (let a = 0; a < ROUND; a++) idx.push(0, at(0, a + 1), at(0, a));
  for (let r = 0; r < OUT - 1; r++) for (let a = 0; a < ROUND; a++) {
    const o = r % 2;
    idx.push(at(r, a), at(r, a + 1), at(r + 1, a + o), at(r + 1, a + o), at(r, a + 1), at(r + 1, a + 1 + o));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  return geo;
}

/* Spray: one set of points for every splash there is, and not drawn at all
   when there is none in the air. Two sorts share it. Drops are small, bright
   and drawn out along the way they are going; puffs are the torn white water
   between them, which is most of what a big splash looks like. */
const DROPS = 720, SIZE = new THREE.Vector2();
function makeDrops(scene, u) {
  const at = new Float32Array(DROPS * 4), go = new Float32Array(DROPS * 4), age = new Float32Array(DROPS), last = new Float32Array(DROPS);
  const geo = new THREE.BufferGeometry();
  const attr = new THREE.BufferAttribute(at, 4), gone = new THREE.BufferAttribute(go, 4);
  attr.setUsage(THREE.DynamicDrawUsage); gone.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DROPS * 3), 3));
  geo.setAttribute('drop', attr);          // where, and how big
  geo.setAttribute('go', gone);            // how fast, and how spent: drops 0..1, puffs 1..2
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: { uFoam: u.uFoam, uLit: u.uLit, uWaves: u.uWaves, uTall: { value: 900 } },
    vertexShader: `attribute vec4 drop, go; uniform float uTall;
      varying vec2 vAlong; varying float vLong, vAge, vPuff, vSeed;
      void main() {
        vec4 v = viewMatrix * vec4(drop.xyz, 1.0);
        gl_Position = drop.w > 0.0 ? projectionMatrix * v : vec4(0.0, 0.0, 2.0, 1.0);
        vPuff = step(1.0, go.w); vAge = go.w - vPuff; vSeed = fract(float(gl_VertexID) * 0.618);
        vec2 s = (viewMatrix * vec4(go.xyz, 0.0)).xy;
        float sp = length(s);
        vAlong = sp > 0.01 ? vec2(s.x, -s.y) / sp : vec2(0.0, 1.0);
        vLong = 1.0 + (1.0 - vPuff) * min(sp * 0.38, 2.4);
        gl_PointSize = clamp(drop.w * vLong * uTall / -v.z, 1.5, 120.0);
      }`,
    fragmentShader: `precision highp float; uniform vec3 uFoam, uLit; uniform sampler2D uWaves;
      varying vec2 vAlong; varying float vLong, vAge, vPuff, vSeed;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float torn = texture2D(uWaves, gl_PointCoord * 0.13 + vec2(vSeed, vSeed * 7.3)).b;
        vec2 q = vec2(dot(c, vAlong), dot(c, vec2(-vAlong.y, vAlong.x)) * vLong);
        float r = length(q) * 2.0;
        float a = mix((1.0 - smoothstep(0.55, 1.0, r)) * 0.92,
          smoothstep(0.30, 0.75, torn + 0.42 - r * 0.62 - vAge * 0.55) * 0.62 * (1.0 - vAge * vAge), vPuff);
        if (a < 0.02) discard;
        gl_FragColor = vec4(uFoam * uLit * (0.86 + 0.16 * (1.0 - gl_PointCoord.y)), a);
      }`,
    transparent: true, depthWrite: false, fog: false,
  }));
  points.frustumCulled = false;
  points.renderOrder = 2;
  points.visible = false;
  points.onBeforeRender = (renderer, _s, camera) => {
    points.material.uniforms.uTall.value = renderer.getDrawingBufferSize(SIZE).y * camera.projectionMatrix.elements[5] / 2;
  };
  scene.add(points);
  let next = 0;
  const add = (x, y, z, vx, vy, vz, size, life, puff) => {
    const i = next, k = i * 4; next = (next + 1) % DROPS;
    at[k] = x; at[k + 1] = y; at[k + 2] = z; at[k + 3] = size;
    go[k] = vx; go[k + 1] = vy; go[k + 2] = vz; go[k + 3] = puff;
    age[i] = 0; last[i] = life;
  };
  const R = Math.random;
  return {
    points,
    /* `size` 1 is a man jumping in. `vx, vz` is how he is moving, and the
       water takes some of it, or at a sprint he would be gone before any of
       it was up. A foot drives water out ahead and to both sides of it; a
       `crown` stands up all round. */
    throwUp(x, z, size, vx, vz, crown) {
      const y = WORLD.seaLevel + 0.03, up = Math.sqrt(size);
      const n = Math.round(6 + size * 150), m = Math.round(size * 64);
      for (let k = 0; k < n + m; k++) {
        const puff = k >= n;
        let a = R() * Math.PI * 2, out, rise;
        if (!crown) {
          // either side of the way ahead, more forward than back
          const side = (k & 1 ? 1 : -1) * (0.35 + R() * 1.25);
          a = Math.atan2(vz, vx) + side;
          out = (0.5 + R()) * (0.4 + up * 2.6);
          rise = (0.45 + R() * R() * 0.95) * (0.6 + up * 4.7);
        } else {
          // most of it leaves the rim together; a little goes straight up
          const jet = k % 6 === 0;
          out = jet ? R() * 0.5 : (0.65 + R() * 0.5) * up * 2.1;
          rise = (jet ? 0.8 + R() * 0.45 : 0.45 + R() * 0.5) * (0.9 + up * 5.0);
        }
        const r = (0.04 + 0.22 * up) * (0.4 + R() * 0.6), c = Math.cos(a), s = Math.sin(a), carry = 0.25 + R() * 0.4;
        const ox = c * out + vx * carry, oz = s * out + vz * carry;
        if (puff) add(x + c * r, y, z + s * r, ox * 0.8, rise * 0.8, oz * 0.8, (0.10 + R() * 0.16) * (0.5 + up * 0.8), 0.40 + R() * 0.3 * up, 1);
        else add(x + c * r, y, z + s * r, ox, rise, oz, 0.012 + R() * R() * 0.030 * (0.7 + up * 0.5), 3, 0);
      }
      points.visible = true;
    },
    update(dt) {
      if (!points.visible) return;
      let live = 0;
      for (let i = 0; i < DROPS; i++) {
        const k = i * 4;
        if (at[k + 3] <= 0) continue;
        const puff = go[k + 3] >= 1, thick = Math.exp(-(puff ? 2.6 : 0.35) * dt);
        go[k + 1] -= 9.8 * dt;
        for (let j = 0; j < 3; j++) { go[k + j] *= thick; at[k + j] += go[k + j] * dt; }
        age[i] += dt;
        if (puff) { go[k + 3] = 1 + Math.min(0.999, age[i] / last[i]); at[k + 3] *= 1 + dt * 1.7; }
        if (at[k + 1] < WORLD.seaLevel - (puff ? 0.1 : 0) || age[i] > last[i]) at[k + 3] = 0; else live++;
      }
      attr.needsUpdate = gone.needsUpdate = true;
      points.visible = live > 0;
    },
  };
}

export class Sea {
  constructor(scene, heightmap) {
    const size = heightmap.size;
    /* Metres, in half floats. Bytes spread over the height of the mountains
       come out more than a metre to a step, and the whole shelf this sea
       lies on is only a few deep. */
    const tex = new THREE.DataTexture(shoreField(heightmap.data, size, heightmap.step, WORLD.seaLevel),
      size, size, THREE.RGBAFormat, THREE.HalfFloatType);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    this.map = heightmap;

    this.uniforms = {
      uField: { value: tex },
      uWaves: { value: wavesTexture() },
      uTime: { value: 0 },
      uHalf: { value: heightmap.half },
      uRange: { value: heightmap.step * size },
      uTexel: { value: 1 / size },
      ...AIR,
      uSea: { value: WORLD.seaLevel },
      uRain: { value: 0 },
      uScatter: { value: new THREE.Color(0x2a8f96) },
      uDeep: { value: new THREE.Color(0x0b3a5c) },
      uFoam: { value: new THREE.Color(0xf4fbff) },
      uKey: { value: new THREE.Color(0xfff4e0) },      // the sun or moon, as bright as it is
      uLit: { value: new THREE.Color(1, 1, 1) },       // all the light there is, on something white
      uFogColor: { value: new THREE.Color(0xbcd9f2) },
      uZenith: { value: new THREE.Color(0x3f86d6) },
      uFogNear: { value: 260 },
      uFogFar: { value: 1600 },
      uCam: { value: new THREE.Vector3() },
      uBody: { value: new THREE.Vector4(0, 0, 0, 0) },
      uBodyDir: { value: new THREE.Vector2(0, 1) },
      uRing: { value: Array.from({ length: RINGS }, () => new THREE.Vector4(0, 0, 0, 0)) },
    };
    this.nextRing = 0;
    this.body = { amount: 0, speed: 0 };
    this.drops = makeDrops(scene, this.uniforms);

    this.mesh = new THREE.Mesh(sheet(), new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: WATER_VERT,
      fragmentShader: WATER_FRAG,
      defines: { RINGS, FINE: 1 },
      transparent: true,
      // reflection and sparkle are added on top; only the bed is dimmed
      premultipliedAlpha: true,
      fog: false,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    scene.add(this.mesh);
  }

  /** The low tiers go without the smallest ripples and the light on the bed. */
  setQuality(tier) {
    // reading along the slant is most of what the maps cost
    const reach = [1, 2, 2, 4, 4][tier], tex = this.uniforms.uWaves.value;
    if (tex.anisotropy !== reach) { tex.anisotropy = reach; tex.needsUpdate = true; }
    const d = this.mesh.material.defines, fine = tier > 1;
    if (fine === !!d.FINE) return;
    if (fine) d.FINE = 1; else delete d.FINE;
    this.mesh.material.needsUpdate = true;
  }

  /** Something to compile the water of a tier with, before it is wanted. */
  shape(tier) {
    const mat = this.mesh.material.clone();
    if (tier > 1) mat.defines.FINE = 1; else delete mat.defines.FINE;
    return new THREE.Mesh(this.mesh.geometry, mat);
  }

  /** How far the swell has lifted the water here, for things afloat on it. */
  swell(x, z, depth) {
    const t = this.uniforms.uTime.value, k = Math.min(1, Math.max(0, depth / SWELL_DEPTH));
    let h = 0;
    for (const [kx, kz, w, a] of SWELL) h += Math.sin(kx * x + kz * z + t * w) * a;
    return h * k * k * (3 - 2 * k);
  }

  /** Where the hero is in it, `amount` 0 for not at all. */
  setBody(x, z, yaw, amount, speed) {
    this.body.amount = amount; this.body.speed = speed;
    this.uniforms.uBody.value.x = x; this.uniforms.uBody.value.y = z;
    this.uniforms.uBodyDir.value.set(Math.sin(yaw), Math.cos(yaw));
  }

  /** One ring, running out and dying. */
  ripple(x, z, strength) {
    this.uniforms.uRing.value[this.nextRing].set(x, z, 0, strength);
    this.nextRing = (this.nextRing + 1) % RINGS;
  }

  /** A ring, the white it leaves, and the water thrown up with it. 1 is a man
      jumping in; `vx, vz` how fast he is going, `crown` for all round him. */
  splash(x, z, size, vx = 0, vz = 0, crown = false) {
    this.ripple(x, z, Math.min(1.5, 0.22 + size));
    this.drops.throwUp(x, z, size, vx, vz, crown);
  }

  dispose(scene) {
    for (const m of [this.mesh, this.drops.points]) {
      scene.remove(m);
      m.geometry.dispose();
      m.material.dispose();
    }
    this.uniforms.uField.value.dispose();
  }

  update(dt, camPos, sky, wallTime) {
    const u = this.uniforms;
    for (const q of u.uRing.value) if (q.w > 0 && (q.z += dt) > 2.6) q.w = 0;
    this.drops.update(dt);
    const b = u.uBody.value;
    b.z += (this.body.amount - b.z) * (1 - Math.exp(-5 * dt));
    b.w += (this.body.speed - b.w) * (1 - Math.exp(-4 * dt));
    // the foam goes when he does; the rings he left still have a second to run
    if (b.z < 0.002 && !this.body.amount) b.z = 0;
    u.uTime.value = wallTime;
    u.uCam.value.copy(camPos);
    u.uFogColor.value.copy(sky.fog.color);
    // rolled off the way the dome rolls it off, or the two do not meet
    const z = u.uZenith.value.copy(sky.uniforms.uZenith.value), k = u.uKey.value.copy(sky.sun.color).multiplyScalar(sky.sun.intensity);
    for (const c of ['r', 'g', 'b']) {
      z[c] = z[c] / (z[c] + 0.9) * 1.9;
      u.uLit.value[c] = Math.min(1, sky.fog.color[c] * 0.42 + k[c] * 0.85);
    }
    u.uFogNear.value = sky.fog.near;
    u.uFogFar.value = sky.fog.far;
    u.uRain.value = sky.rain;
    // every wave is worked out from where it is in the world, so the sheet
    // may slide about under the camera as it likes
    this.mesh.position.set(camPos.x, WORLD.seaLevel, camPos.z);
  }
}

/* A 3-step ramp is what gives everything the painted, banded falloff. */
export function makeToonGradient(steps = 5) {
  const data = new Uint8Array(steps * 4);
  // five bands, weighted so the shadow-to-light step lands mid-form; that
  // edge is what gives a rounded shape its read
  const ramp = [0.43, 0.56, 0.74, 0.89, 1.0];
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const v = Math.round(255 * (ramp[i] !== undefined ? ramp[i] : 0.43 + 0.57 * Math.pow(t, 0.72)));
    data[i * 4] = v; data[i * 4 + 1] = v; data[i * 4 + 2] = v; data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, steps, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/* ============================================================
   FOOTPRINTS
   A ring of flat marks laid on the drawn land, each at a real footfall. One
   draw for all of them, and nothing to do between steps: the shader reads a
   mark's age off a clock, which runs quicker while it snows.
   ============================================================ */
const PRINTS = 180, PRINT_LIFE = 150;
export class Footprints {
  constructor(scene) {
    const g = new THREE.PlaneGeometry(1, 1);
    g.rotateX(-Math.PI / 2);
    this.born = new THREE.InstancedBufferAttribute(new Float32Array(PRINTS).fill(-1e4), 1);
    g.setAttribute('born', this.born);
    this.uniforms = { uNow: { value: 0 } };
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.MultiplyBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      vertexShader: `
        attribute float born; uniform float uNow;
        varying vec2 vAt; varying float vA;
        void main() {
          vAt = position.xz * 2.0;
          vec4 v = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          vA = (1.0 - smoothstep(${(PRINT_LIFE * 0.35).toFixed(1)}, ${PRINT_LIFE.toFixed(1)}, uNow - born)) * (1.0 - smoothstep(26.0, 44.0, -v.z));
          gl_Position = vA > 0.0 ? projectionMatrix * v : vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      // +z is the toe and +x the outside of the foot
      fragmentShader: `
        varying vec2 vAt; varying float vA;
        void main() {
          float sole = length((vAt - vec2(0.06, 0.32)) / vec2(0.76, 0.64));
          float heel = length((vAt - vec2(-0.04, -0.52)) / vec2(0.60, 0.44));
          float in_ = 1.0 - smoothstep(0.60, 1.0, min(sole, heel));
          gl_FragColor = vec4(mix(vec3(1.0), vec3(0.60, 0.67, 0.77), in_ * vA), 1.0);
        }`,
    }), PRINTS);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.next = 0;
    this.last = -1e4;
    this._m = new THREE.Matrix4();
    this._x = new THREE.Vector3(); this._y = new THREE.Vector3(); this._z = new THREE.Vector3();
    scene.add(this.mesh);
  }
  /** One foot down at x, z, heading `yaw`; `side` is 1 or -1. */
  press(x, z, yaw, side) {
    const e = 0.2, h = drawnAt(x, z), { _x: X, _y: Y, _z: Z } = this;
    Y.set(drawnAt(x - e, z) - drawnAt(x + e, z), e * 2, drawnAt(x, z - e) - drawnAt(x, z + e)).normalize();
    Z.set(Math.sin(yaw), 0, Math.cos(yaw)).addScaledVector(Y, -(Math.sin(yaw) * Y.x + Math.cos(yaw) * Y.z)).normalize();
    X.crossVectors(Y, Z);
    this._m.makeBasis(X.multiplyScalar(0.17 * side), Y, Z.multiplyScalar(0.36))
      .setPosition(x + Y.x * 0.02, h + Y.y * 0.02, z + Y.z * 0.02);
    this.mesh.setMatrixAt(this.next, this._m);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.born.array[this.next] = this.last = this.uniforms.uNow.value;
    this.born.needsUpdate = true;
    this.next = (this.next + 1) % PRINTS;
  }
  /** `snow` is how hard it is snowing, 0 to 1. */
  update(dt, snow) {
    this.uniforms.uNow.value += dt * (1 + snow * 3);
    this.mesh.visible = this.uniforms.uNow.value - this.last < PRINT_LIFE;
  }
  /** Another file, another land. */
  forget() { this.born.array.fill(-1e4); this.born.needsUpdate = true; this.last = -1e4; }
}
