/* ============================================================
   MASONRY — what the towns are made of, and the tool that lays it.

   Three things live here:

   the sheets    one array texture, a layer to each building material,
                 drawn at load like everything else;
   townSurface   the one material every wall, roof and beam wears. The
                 layer, the colour and the light behind a window ride on
                 the vertices, so a whole street is one draw call;
   Mason         a builder that writes quads straight into buffers. No
                 plank is ever a mesh of its own.

   A wall here has real texture coordinates in metres, so it costs one
   reading of a map where the triplanar stone costs up to three.
   ============================================================ */

import { surfaceRaw, style } from './look.js';
import { heightField, leafAtlas, onAtlas } from './textures.js';

const THREE = window.THREE;

/** How far in from the wall he stands when he comes through a door: room
    enough behind him for the camera to look along the room, not down at him. */
export const STEP_IN = 2.2;

export const L = {
  PLASTER: 0, RUBBLE: 1, ASHLAR: 2, PLANK: 3, BEAM: 4, SLATE: 5, PANTILE: 6, THATCH: 7,
  COBBLE: 8, EARTH: 9, GLASS: 10, CLOTH: 11, IRON: 12, BRICK: 13, FLAG: 14,
};
const LAYERS = 15;
/** How many metres one repeat of each sheet covers. */
const METRES = [3.4, 2.4, 3.2, 1.6, 1.0, 2.0, 2.0, 1.8, 2.2, 3.6, 1.0, 0.8, 1.2, 1.8, 4.0];

/** 0 by day, 1 by night: how brightly the windows burn. */
export const TOWNLIGHT = { value: 0 };

/* ------------------------------------------------------------
   The sheets
   ------------------------------------------------------------ */
let SHEETS = null;
function sheets() {
  if (SHEETS) return SHEETS;
  const S = 256, M = S - 1, PX = S * S;
  const alb = new Uint8Array(PX * 4 * LAYERS), nrm = new Uint8Array(PX * 4 * LAYERS);
  const broad = heightField(S, 0x71c3, { octaves: 4, base: 4, gain: 0.52, warp: 0.3 });
  const mid = heightField(S, 0x2d19, { octaves: 3, base: 14, gain: 0.5 });
  const fine = heightField(S, 0x6b07, { octaves: 2, base: 60, gain: 0.5 });
  const N = (f, x, y) => f[(y & M) * S + (x & M)];
  const hash = (a, b, c) => { const n = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return n - Math.floor(n); };
  const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

  /* `fn(x, y, out)` fills out with r, g, b, gloss, height, all 0..1.
     y runs up the wall, or up the slope of a roof. */
  const out = [0, 0, 0, 0, 0], h = new Float32Array(PX);
  const layer = (l, relief, fn) => {
    const o = l * PX * 4;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x, k = o + i * 4;
      fn(x, y, out);
      alb[k] = clamp(out[0]) * 255; alb[k + 1] = clamp(out[1]) * 255; alb[k + 2] = clamp(out[2]) * 255;
      alb[k + 3] = clamp(out[3]) * 255; h[i] = out[4];
    }
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const k = o + (y * S + x) * 4;
      const dx = (N(h, x + 1, y) - N(h, x - 1, y)) * relief, dy = (N(h, x, y + 1) - N(h, x, y - 1)) * relief;
      const n = 1 / Math.hypot(dx, dy, 1);
      nrm[k] = (-dx * n * 0.5 + 0.5) * 255; nrm[k + 1] = (-dy * n * 0.5 + 0.5) * 255;
      nrm[k + 2] = (n * 0.5 + 0.5) * 255; nrm[k + 3] = 255;
    }
  };
  const put = (o, v, r, g, b, gloss, high) => { o[0] = v * r; o[1] = v * g; o[2] = v * b; o[3] = gloss; o[4] = high; };

  /* Stones laid by hand: jittered centres on a wrapped grid. Gives how far
     this point is from the nearest joint, and which stone it is on. */
  const cell = { edge: 0, id: 0 };
  const stones = (x, y, cols, rows, jit, salt) => {
    const cw = S / cols, ch = S / rows, gx = Math.floor(x / cw), gy = Math.floor(y / ch);
    let d1 = 1e9, d2 = 1e9, id = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const wx = (gx + i + cols) % cols, wy = (gy + j + rows) % rows;
      const off = (gy + j) & 1 ? 0.5 : 0;
      const px = gx + i + 0.5 * off + 0.25 + (hash(wx, wy, salt) - 0.5) * jit + 0.25, py = gy + j + 0.5 + (hash(wx, wy, salt + 1) - 0.5) * jit;
      const dx = Math.abs(px - x / cw), dy = Math.abs(py - y / ch);
      // between a circle and a square, so stones have corners but not points
      const d = Math.pow(dx * dx * dx + dy * dy * dy, 1 / 3);
      if (d < d1) { d2 = d1; d1 = d; id = hash(wx, wy, salt + 2); } else if (d < d2) d2 = d;
    }
    cell.edge = d2 - d1; cell.id = id;
  };
  /* Blocks cut square and laid in courses, no two quite the same length. */
  const blocks = (x, y, cols, rows, salt, uneven) => {
    const ch = S / rows, r = Math.floor(y / ch), fy = y / ch - r;
    const u = x / S * cols + (r & 1) * 0.5 + (hash(r, 3, salt) - 0.5) * 0.3;
    let c = Math.floor(u), fx = u - c;
    const cut = k => (hash(((k % cols) + cols) % cols, r, salt) - 0.5) * uneven;
    const a = cut(c), b = cut(c + 1);
    if (fx < a) { c--; fx += 1; } else if (fx > 1 + b) { c++; fx -= 1; }
    const lo = cut(c), hi = 1 + cut(c + 1);
    cell.edge = Math.min((fx - lo) * S / cols, (hi - fx) * S / cols, fy * ch, (1 - fy) * ch);   // in pixels
    cell.id = hash(((c % cols) + cols) % cols, r, salt + 5);
    cell.fy = fy;
  };

  layer(L.PLASTER, 1.3, (x, y, o) => {
    const b = N(broad, x, y), m = N(mid, x, y), f = N(fine, x, y);
    // trowel marks, and the damp that comes through in patches
    const damp = step(0.62, 0.9, b), v = 0.86 + (m - 0.5) * 0.10 + (f - 0.5) * 0.06 - damp * 0.13;
    put(o, v, 1, 0.985 - damp * 0.02, 0.96 - damp * 0.05, 0.05, m * 0.5 + f * 0.16);
  });
  layer(L.RUBBLE, 3.6, (x, y, o) => {
    stones(x + (N(mid, x, y) - 0.5) * 7, y + (N(mid, x + 77, y) - 0.5) * 7, 6, 10, 0.55, 11);
    const s = step(0.03, 0.22, cell.edge), f = N(fine, x, y), id = cell.id;
    const v = (0.58 + id * 0.30 + (f - 0.5) * 0.16) * (0.52 + 0.48 * s) + (1 - s) * 0.10;
    put(o, v, 1 + (id - 0.5) * 0.08, 0.98, 0.93 - (id - 0.5) * 0.10, 0.08, Math.sqrt(s) * (0.8 + id * 0.3) + f * 0.16 + N(mid, x, y) * 0.25);
  });
  layer(L.ASHLAR, 2.6, (x, y, o) => {
    blocks(x, y, 5, 8, 23, 0.28);
    const s = step(0.4, 2.6, cell.edge), f = N(fine, x, y), id = cell.id;
    const v = (0.78 + id * 0.13 + (f - 0.5) * 0.07 + (N(broad, x, y) - 0.5) * 0.10) * (0.66 + 0.34 * s);
    put(o, v, 1, 0.985, 0.945 + id * 0.03, 0.08, s * 0.8 + f * 0.10 + N(mid, x, y) * 0.12);
  });
  layer(L.PLANK, 3.0, (x, y, o) => {
    const c = Math.floor(x / 32), fx = x % 32, id = hash(c, 1, 31);
    // a board stops somewhere, and the next one starts
    const end = Math.abs(((y - id * S + S) % S) - 128) < 1.2 ? 1 : 0;
    const gap = (fx < 1.6 || fx > 30.6 ? 1 : 0) || end;
    const grain = N(mid, x * 5 + c * 57, (y >> 2) + c * 31), g2 = N(fine, x * 3 + c * 19, (y >> 3));
    const v = (0.62 + id * 0.26 + (grain - 0.5) * 0.30 + (g2 - 0.5) * 0.12) * (gap ? 0.30 : 1);
    put(o, v, 1, 0.97, 0.92, 0.08, (gap ? 0 : 0.8 + id * 0.15) + grain * 0.28);
  });
  layer(L.BEAM, 1.7, (x, y, o) => {
    const wob = (N(broad, x, y) - 0.5) * 26;
    const grain = N(mid, Math.round(x * 4 + wob), y >> 3), g2 = N(fine, x * 2 + (wob | 0), y >> 2);
    const split = Math.abs(N(broad, x * 3, (y >> 2) + 60) - 0.5) < 0.018 ? 1 : 0;
    put(o, 0.76 + (grain - 0.5) * 0.26 + (g2 - 0.5) * 0.12 - split * 0.18, 1, 0.97, 0.92, 0.08, grain * 0.6 + g2 * 0.2 - split * 0.6);
  });
  const courses = (x, y, cols, rows, salt) => {
    const ch = S / rows, r = Math.floor(y / ch), u = x / S * cols + (r & 1) * 0.5, c = Math.floor(u);
    cell.id = hash(((c % cols) + cols) % cols, r, salt);
    cell.fx = u - c;
    // the bottom edge of a slate is never quite in line with its neighbours
    cell.fy = y / ch - r - (hash(((c % cols) + cols) % cols, r, salt + 3) - 0.5) * 0.14;
    if (cell.fy < 0) cell.fy += 1;
  };
  layer(L.SLATE, 3.4, (x, y, o) => {
    courses(x, y, 9, 9, 41);
    const side = Math.min(cell.fx, 1 - cell.fx) < 0.045 ? 1 : 0, under = step(0.80, 1.0, cell.fy), f = N(fine, x, y);
    const v = (0.66 + cell.id * 0.30 + (f - 0.5) * 0.12) * (1 - side * 0.45) * (1 - under * 0.62) + (cell.fy < 0.07 ? 0.10 : 0);
    const moss = step(0.66, 0.86, N(broad, x + 30, y)) * 0.5;
    put(o, v, 1 - moss * 0.16, 1 + moss * 0.05, 1.0 - moss * 0.34, 0.26 * (1 - moss), (1 - cell.fy) * 1.0 - side * 0.5 + f * 0.12);
  });
  layer(L.PANTILE, 3.2, (x, y, o) => {
    courses(x, y, 9, 6, 53);
    // the row does not stagger: the rolls run true from ridge to eave
    const u = x / S * 9, c = Math.floor(u), roll = Math.sin((u - c) * Math.PI), r = Math.floor(y / S * 6);
    const id = hash(c, r, 57), fy = y / S * 6 - r, under = step(0.84, 1.0, fy), f = N(fine, x, y);
    const v = (0.60 + id * 0.24 + (f - 0.5) * 0.14) * (0.42 + 0.62 * roll) * (1 - under * 0.5) + (N(broad, x, y) - 0.5) * 0.12;
    put(o, v, 1.08, 1.0, 0.94, 0.10, roll * 1.6 + (1 - fy) * 0.4 + f * 0.1);
  });
  layer(L.THATCH, 3.0, (x, y, o) => {
    const lean = (N(broad, x, y) - 0.5) * 18;
    const s = N(mid, Math.round(x * 6 + lean), y >> 2), s2 = N(fine, Math.round(x * 3 + lean), y >> 2);
    // laid in lifts, each one's butts showing over the last
    const lift = (y % 64) / 64, under = step(0.86, 1.0, lift + (s - 0.5) * 0.12);
    const v = 0.66 + (s - 0.5) * 0.46 + (s2 - 0.5) * 0.24 - under * 0.20 + (N(broad, x + 60, y + 9) - 0.5) * 0.14;
    put(o, v, 1.03, 0.98, 0.86, 0.02, s * 0.9 + s2 * 0.5 + (1 - lift) * 0.4);
  });
  layer(L.COBBLE, 4.0, (x, y, o) => {
    stones(x + (N(mid, x, y) - 0.5) * 4, y + (N(mid, x + 50, y) - 0.5) * 4, 10, 12, 0.34, 67);
    const s = step(0.05, 0.42, cell.edge), f = N(fine, x, y), id = cell.id;
    const v = (0.62 + id * 0.20 + (f - 0.5) * 0.14) * (0.68 + 0.32 * s);
    put(o, v, 1 + (id - 0.5) * 0.06, 0.98, 0.94, 0.16 * s, Math.sqrt(s) * 0.7 + f * 0.10);
  });
  layer(L.EARTH, 3.0, (x, y, o) => {
    stones(x, y, 21, 21, 0.9, 71);
    const b = N(broad, x, y), m = N(mid, x, y), f = N(fine, x, y), stone = cell.id > 0.80 ? step(0.18, 0.5, cell.edge) : 0;
    put(o, 0.66 + (b - 0.5) * 0.30 + (m - 0.5) * 0.18 + (f - 0.5) * 0.14 + stone * 0.22, 1, 0.97 + stone * 0.02, 0.92 + stone * 0.05,
      0.04, b * 0.7 + m * 0.5 + f * 0.2 + stone * 0.7);
  });
  layer(L.GLASS, 2.0, (x, y, o) => {
    // small panes held in lead, set on the diamond, each at its own tilt
    const a = (x + y) / 32, b = (x - y + S) / 32, fa = a - Math.floor(a), fb = b - Math.floor(b);
    const lead = Math.min(fa, 1 - fa, fb, 1 - fb) < 0.075 ? 1 : 0;
    const id = hash(Math.floor(a) % 8, Math.floor(b) % 8, 83);
    if (lead) put(o, 0.30, 1, 1, 1, 0.12, 0.9);
    else put(o, 0.50 + id * 0.38 + (N(mid, x, y) - 0.5) * 0.12, 0.92, 1.0, 1.02, 0.9, fa * (id - 0.5) * 0.8 + fb * (hash(a | 0, b | 0, 89) - 0.5) * 0.8);
  });
  layer(L.CLOTH, 1.6, (x, y, o) => {
    const w = ((x >> 1) + (y >> 1)) & 1, f = N(fine, x, y), b = N(broad, x, y);
    put(o, 0.80 + w * 0.05 + (f - 0.5) * 0.12 + (b - 0.5) * 0.16, 1, 1, 0.99, 0.02, w * 0.12 + b * 1.2);
  });
  layer(L.IRON, 1.6, (x, y, o) => {
    const m = N(mid, x, y), f = N(fine, x, y), rust = step(0.6, 0.85, N(broad, x, y));
    put(o, 0.74 + (m - 0.5) * 0.22 + (f - 0.5) * 0.1, 1 + rust * 0.22, 1, 1 - rust * 0.18, 0.5 - rust * 0.3, m * 0.6 + f * 0.2);
  });
  layer(L.BRICK, 2.8, (x, y, o) => {
    blocks(x, y, 7, 22, 97, 0.10);
    const s = step(0.3, 1.8, cell.edge), f = N(fine, x, y), id = cell.id;
    const v = (0.62 + id * 0.30 + (f - 0.5) * 0.14) * s + (1 - s) * 0.66;
    put(o, v, 1, 0.96 + (1 - s) * 0.08, 0.92 + (1 - s) * 0.14, 0.05, s * 0.8 + f * 0.14);
  });
  layer(L.FLAG, 2.4, (x, y, o) => {
    blocks(x, y, 4, 5, 101, 0.42);
    const s = step(0.4, 3.0, cell.edge), f = N(fine, x, y), id = cell.id;
    const v = (0.70 + id * 0.20 + (f - 0.5) * 0.08 + (N(broad, x, y) - 0.5) * 0.18) * (0.64 + 0.36 * s);
    put(o, v, 1, 0.985, 0.95, 0.10, s * 0.9 + f * 0.1 + N(mid, x, y) * 0.2);
  });

  const array = data => {
    const t = new THREE.DataArrayTexture(data, S, S, LAYERS);
    t.format = THREE.RGBAFormat;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  };
  return (SHEETS = { alb: array(alb), nrm: array(nrm) });
}

/* ------------------------------------------------------------
   The materials
   ------------------------------------------------------------ */
function layHooks(m, ground) {
  const tex = sheets();
  m.onBeforeCompile = s => {
    s.uniforms.uSheet = { value: tex.alb };
    s.uniforms.uRelief = { value: tex.nrm };
    s.uniforms.uTownNight = TOWNLIGHT;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aTile; attribute vec4 aTan;
        varying vec4 vTile; varying vec4 vTan; varying vec3 vTownPos;`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vTile = aTile;
        vTan = vec4(normalMatrix * aTan.xyz, aTan.w);
        vTownPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform mediump sampler2DArray uSheet, uRelief; uniform float uTownNight;
        varying vec4 vTile; varying vec4 vTan; varying vec3 vTownPos;
        vec4 sheet; float mudded = 0.0;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float lay = floor(vTile.z + 0.5);
          sheet = texture(uSheet, vec3(vTile.xy, lay));
          /* The same sheet read again a dozen metres wide: weather, which
             does not repeat every third metre the way the mason does. */
          float worn = texture(uSheet, vec3((vTownPos.xz + vTownPos.y * vec2(0.6, 0.8)) * 0.021, 9.0)).g;
          ${ground ? `
          /* Stone where it is kept up and mud where it is not. The taller
             setts come through first, so there is never a ruled line
             between the two, and the outer edge gives out the same way. */
          vec4 mud = texture(uSheet, vec3(vTownPos.xz / 3.6, 9.0));
          float proud = dot(sheet.rgb, vec3(0.45));
          if (vTile.w + (mud.g - 0.62) * 1.1 + (worn - 0.62) * 0.5 < 0.5) discard;
          mudded = 1.0 - smoothstep(-0.10, 0.10, vTan.w + (proud - 0.62) * 0.8 + (worn - 0.62) * 0.9 - 0.5);
          sheet = mix(sheet, vec4(mud.rgb * vec3(0.94, 0.84, 0.70), 0.05), mudded);` : ''}
          diffuseColor.rgb *= sheet.rgb * (0.80 + worn * 0.62);
        }`)
      .replace('#include <roughnessmap_fragment>', `
        float roughnessFactor = mix(0.97, 0.22, sheet.a);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          // read outside the branch: the gradients have to be defined
          vec3 r = texture(uRelief, vec3(vTile.xy, floor(vTile.z + 0.5))).xyz * 2.0 - 1.0;
          float far = 1.0 - smoothstep(18.0, 55.0, length(vViewPosition));
          if (far > 0.0) {
            vec3 t = vTan.xyz - normal * dot(vTan.xyz, normal);
            t /= max(length(t), 1e-4);
            vec3 b = cross(normal, t)${ground ? '' : ' * (vTan.w < 0.0 ? -1.0 : 1.0)'};
            normal = normalize(normal * r.z + (t * r.x + b * r.y) * far * (1.0 - mudded * 0.7));
          }
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${ground ? '' : `totalEmissiveRadiance += vec3(1.0, 0.56, 0.20) * (vTile.w < 0.0
          ? -vTile.w * sheet.r * mix(0.55, 1.0, uTownNight)          // a room with a fire in it, which burns by day as well
          : sheet.a * vTile.w * uTownNight * (0.55 + sheet.r));`}`);
  };
  m.customProgramCacheKey = () => ground ? 'townfloor' : 'town';
  if (ground) { m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -4; }
}

/* One of each for each look: a change of look swaps the ones already on
   meshes, and the next town built has to get the new kind too. */
const MATS = new Map();
const once = (name, make) => {
  const k = name + style();
  if (!MATS.has(k)) MATS.set(k, make());
  return MATS.get(k);
};
const PLAIN = { vertexColors: true, kind: 'default', grain: 0, outdoors: true };
export const townSurface = () => once('wall', () => surfaceRaw(PLAIN, m => layHooks(m, false)));
export const townFloor = () => once('floor', () => surfaceRaw({ ...PLAIN, trodden: true }, m => layHooks(m, true)));
export const townLeaves = () => once('leaf', () => surfaceRaw(
  { vertexColors: true, kind: 'foliage', side: THREE.DoubleSide }, m => {
    m.map = leafAtlas(); m.alphaTest = 0.5; m.shadowSide = THREE.DoubleSide;
  }));

/* ------------------------------------------------------------
   The builder
   ------------------------------------------------------------ */
class Heap {
  constructor(leaf) { this.leaf = leaf; this.nv = 0; this.ni = 0; this.grow(2048); this.ix = new Uint32Array(4096); }
  grow(n) {
    const up = (a, T, k) => { const b = new T(n * k); if (a) b.set(a); return b; };
    this.cap = n;
    this.p = up(this.p, Float32Array, 3); this.n = up(this.n, Int8Array, 4); this.c = up(this.c, Uint8Array, 4);
    this.t = up(this.t, Float32Array, this.leaf ? 2 : 4);
    if (!this.leaf) this.g = up(this.g, Int8Array, 4);
  }
  tri(a, b, c) {
    if (this.ni + 3 > this.ix.length) { const x = new Uint32Array(this.ix.length * 2); x.set(this.ix); this.ix = x; }
    this.ix[this.ni++] = a; this.ix[this.ni++] = b; this.ix[this.ni++] = c;
  }
  geometry() {
    const g = new THREE.BufferGeometry(), v = this.nv, A = THREE.BufferAttribute;
    g.setAttribute('position', new A(this.p.slice(0, v * 3), 3));
    g.setAttribute('normal', new A(this.n.slice(0, v * 4), 4, true));
    g.setAttribute('color', new A(this.c.slice(0, v * 4), 4, true));
    if (this.leaf) g.setAttribute('uv', new A(this.t.slice(0, v * 2), 2));
    else {
      g.setAttribute('aTile', new A(this.t.slice(0, v * 4), 4));
      g.setAttribute('aTan', new A(this.g.slice(0, v * 4), 4, true));
    }
    g.setIndex(new A(v > 65535 ? this.ix.slice(0, this.ni) : new Uint16Array(this.ix.subarray(0, this.ni)), 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/* Everything is laid in the frame set by `at`: metres, y up, +z the way a
   front faces. Four grades of work go to four heaps, because they are
   worth seeing from different distances:

     body   walls and roofs: seen from anywhere, and the only one that
            throws a shadow
     trim   beams, frames, sills
     fine   pegs, pots, straps and barrels
     leaf   anything that grows
*/
export class Mason {
  constructor(chunk = 46) {
    this.chunk = chunk; this.heaps = new Map(); this.stack = [];
    this.o = [0, 0, 0]; this.c = 1; this.s = 0;
    this.grade = 'body'; this.ck = '0,0';
    this.u = 0; this.v = 0; this.treads = [];
  }
  /* Which stretch of the town this belongs to, so the half behind you is
     thrown out whole. */
  place(x, z) { this.ck = Math.round(x / this.chunk) + ',' + Math.round(z / this.chunk) + (this.shelf ? '#' + this.shelf(x, z) : ''); this.u = x * 0.37; this.v = z * 0.29; }
  at(x, y, z, yaw, fn) {
    const { o, c, s } = this;
    this.o = [o[0] + x * c + z * s, o[1] + y, o[2] - x * s + z * c];
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    this.c = c * cy - s * sy; this.s = s * cy + c * sy;
    fn();
    this.o = o; this.c = c; this.s = s;
  }
  /* Something to stand on, for the feet of whoever crosses it. It draws
     nothing. The corners go round as they do in `quad`. */
  tread(a, b, c, d) {
    const { o, c: cc, s } = this;
    for (const p of [a, b, c, a, c, d]) this.treads.push(o[0] + p[0] * cc + p[2] * s, o[1] + p[1], o[2] - p[0] * s + p[2] * cc);
  }
  as(grade, fn) { const g = this.grade; this.grade = grade; fn(); this.grade = g; }
  /* What has been laid since `mark` was taken, as [heap, first vertex, end].
     A thing that can be broken keeps this, and `hideSpans` folds it up. */
  mark() { return new Map([...this.heaps.values()].map(h => [h, h.nv])); }
  since(mark) {
    const out = [];
    for (const h of this.heaps.values()) { const from = mark.get(h) || 0; if (h.nv > from) out.push([h, from, h.nv]); }
    return out;
  }
  /* Take away what a list from `since` holds, while it is still being laid. */
  unlay(spans) { for (const [h, a, b] of spans) for (let i = a + 1; i < b; i++) h.p.copyWithin(i * 3, a * 3, a * 3 + 3); }
  heap(leaf) {
    const k = (leaf ? 'leaf' : this.grade) + '|' + this.ck;
    let h = this.heaps.get(k);
    if (!h) this.heaps.set(k, h = new Heap(leaf));
    return h;
  }
  vert(h, p, n, tan, sign, u, v, lay, glow, tint, shade) {
    if (h.nv >= h.cap) h.grow(h.cap * 2);
    // a normal of no length comes out of the shader as NaN, and bloom spreads that over the screen
    if (!(n[0] * n[0] + n[1] * n[1] + n[2] * n[2] > 0.01)) n = [0, 1, 0];
    const i = h.nv++, { o, c, s } = this;
    h.p[i * 3] = o[0] + p[0] * c + p[2] * s; h.p[i * 3 + 1] = o[1] + p[1]; h.p[i * 3 + 2] = o[2] - p[0] * s + p[2] * c;
    h.n[i * 4] = (n[0] * c + n[2] * s) * 127; h.n[i * 4 + 1] = n[1] * 127; h.n[i * 4 + 2] = (-n[0] * s + n[2] * c) * 127;
    const b = k => Math.max(0, Math.min(255, k * shade));
    h.c[i * 4] = b((tint >> 16) & 255); h.c[i * 4 + 1] = b((tint >> 8) & 255); h.c[i * 4 + 2] = b(tint & 255); h.c[i * 4 + 3] = 255;
    if (h.leaf) { h.t[i * 2] = u; h.t[i * 2 + 1] = v; return i; }
    h.t[i * 4] = u; h.t[i * 4 + 1] = v; h.t[i * 4 + 2] = lay; h.t[i * 4 + 3] = glow;
    h.g[i * 4] = (tan[0] * c + tan[2] * s) * 127; h.g[i * 4 + 1] = tan[1] * 127; h.g[i * 4 + 2] = (-tan[0] * s + tan[2] * c) * 127;
    h.g[i * 4 + 3] = sign * 127;
    return i;
  }
  /* Four corners, anticlockwise seen from outside, starting bottom left.
     The sheet runs along the first edge and up from it; `turn` lays the
     grain along the first edge instead. */
  quad(a, b, c, d, lay, tint, o = {}) {
    const h = this.heap(false), M = METRES[lay];
    let e = sub(b, a), n = cross(e, sub(d, a));
    if (dot(n, n) < 1e-10) n = cross(sub(c, b), sub(d, b));
    if (dot(n, n) < 1e-10) return;
    n = unit(n);
    if (dot(e, e) < 1e-8) e = sub(c, d);
    const U = unit(e), V = cross(n, U);
    const u0 = (o.u0 ?? this.u), v0 = (o.v0 ?? this.v), sh = o.sh, one = typeof sh === 'number' ? sh : 1;
    const T = o.turn ? V : U, ids = [];
    let i = 0;
    for (const p of [a, b, c, d]) {
      const q = sub(p, a), uu = dot(q, U) + (o.turn ? v0 : u0), vv = dot(q, V) + (o.turn ? u0 : v0);
      const N = o.n ? o.n[i] : n;
      ids.push(this.vert(h, p, N, T, o.turn ? -1 : 1, (o.turn ? vv : uu) / M, (o.turn ? uu : vv) / M, lay, o.glow || 0, tint, Array.isArray(sh) ? sh[i] : one));
      i++;
    }
    h.tri(ids[0], ids[1], ids[2]); h.tri(ids[0], ids[2], ids[3]);
  }
  /* A box about its middle. `skip` names faces nobody will see: l r (−x +x),
     d u (−y +y), b f (−z +z). `tip` is a pitch about x and `lean` a roll
     about z, taken before the yaw. */
  box(x, y, z, w, hh, d, lay, tint, o = {}) {
    const X = w / 2, Y = hh / 2, Z = d / 2, skip = o.skip || '', yaw = o.yaw || 0, tip = o.tip || 0, lean = o.lean || 0;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), ct = Math.cos(tip), st = Math.sin(tip), cl = Math.cos(lean), sl = Math.sin(lean);
    const taper = o.taper ?? 1;
    const P = (i, j, k) => {
      let px = i * X * (j > 0 ? taper : 1), py = j * Y, pz = k * Z * (j > 0 ? taper : 1), t;
      t = px * cl - py * sl; py = px * sl + py * cl; px = t;
      t = py * ct - pz * st; pz = py * st + pz * ct; py = t;
      return [x + px * cy + pz * sy, y + py, z - px * sy + pz * cy];
    };
    const wood = lay === L.BEAM || lay === L.PLANK, big = Math.max(w, hh, d);
    const lo = o.foot ?? 1, hi = o.head ?? 1, wall = [lo, lo, hi, hi];
    const opt = (along, sh) => ({ turn: wood && along, sh, u0: o.u0, v0: o.v0, glow: o.glow });
    if (!skip.includes('f')) this.quad(P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1), lay, tint, opt(w === big, wall));
    if (!skip.includes('b')) this.quad(P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1), lay, tint, opt(w === big, wall));
    if (!skip.includes('r')) this.quad(P(1, -1, 1), P(1, -1, -1), P(1, 1, -1), P(1, 1, 1), lay, tint, opt(d === big, wall));
    if (!skip.includes('l')) this.quad(P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1), lay, tint, opt(d === big, wall));
    if (!skip.includes('u')) this.quad(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), lay, tint, opt(w === big, hi));
    if (!skip.includes('d')) this.quad(P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1), lay, tint, opt(w === big, lo * 0.7));
  }
  /* A timber between two points, `w` wide across the face it lies on and
     standing `t` proud of it. For framing, which lies in a plane facing +z. */
  brace(ax, ay, bx, by, z, w, t, lay, tint, sh = 1) {
    const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, ex = dx / l, ey = dy / l, h = w / 2;
    const nx = -ey * h, ny = ex * h, A = [ax - nx, ay - ny], B = [bx - nx, by - ny], C = [bx + nx, by + ny], D = [ax + nx, ay + ny];
    const f = (p, zz) => [p[0], p[1], zz], o = { turn: true, sh };
    this.quad(f(A, z + t), f(B, z + t), f(C, z + t), f(D, z + t), lay, tint, o);
    this.quad(f(A, z), f(B, z), f(B, z + t), f(A, z + t), lay, tint, { turn: true, sh: sh * 0.8 });
    this.quad(f(D, z + t), f(C, z + t), f(C, z), f(D, z), lay, tint, { turn: true, sh: sh * 0.95 });
  }
  /* Anything turned: a tower, a barrel, a column, a cone when r1 is 0.
     `ring` is a list of [radius, height] pairs from the bottom up. */
  turned(x, y, z, ring, n, lay, tint, o = {}) {
    const h = this.heap(false), M = METRES[lay], a0 = o.from || 0, a1 = o.to ?? Math.PI * 2;
    let run = 0; const rows = [], rim = Math.max(...ring.map(r => r[0]));
    const turns = Math.max(1, Math.round(rim * (a1 - a0) / M));           // whole repeats, so the back has no seam
    for (let k = 0; k < ring.length; k++) {
      const [r, yy] = ring[k], p = ring[Math.max(0, k - 1)], q = ring[Math.min(ring.length - 1, k + 1)];
      if (k) run += Math.hypot(r - p[0], yy - p[1]);
      const dr = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dr, dy) || 1, row = [];
      for (let i = 0; i <= n; i++) {
        const a = a0 + (a1 - a0) * i / n, ca = Math.sin(a), sa = Math.cos(a);
        row.push(this.vert(h, [x + ca * r, y + yy, z + sa * r], [ca * dy / l, -dr / l, sa * dy / l], [sa, 0, -ca], 1,
          i / n * turns, (run + this.v) / M, lay, o.glow || 0, tint, Array.isArray(o.sh) ? o.sh[k] : (o.sh ?? 1)));
      }
      rows.push(row);
    }
    for (let k = 0; k + 1 < rows.length; k++) for (let i = 0; i < n; i++) {
      h.tri(rows[k][i], rows[k][i + 1], rows[k + 1][i + 1]); h.tri(rows[k][i], rows[k + 1][i + 1], rows[k + 1][i]);
    }
    const top = ring[ring.length - 1];
    if (o.lid !== undefined && top[0] > 0.01) {
      const mid = this.vert(h, [x, y + top[1] + (o.dome || 0), z], [0, 1, 0], [1, 0, 0], 1, 0, 0, o.lid, 0, o.lidTint ?? tint, o.lidSh ?? 1);
      let prev = -1; const K = METRES[o.lid];
      for (let i = 0; i <= n; i++) {
        const a = a0 + (a1 - a0) * i / n, px = Math.sin(a) * top[0], pz = Math.cos(a) * top[0];
        const v = this.vert(h, [x + px, y + top[1], z + pz], [0, 1, 0], [1, 0, 0], 1, px / K, -pz / K, o.lid, 0, o.lidTint ?? tint, o.lidSh ?? 1);
        if (prev >= 0) h.tri(mid, prev, v);
        prev = v;
      }
    }
  }
  /* A sheet hung on a net of points, P[i][k], shaded smooth. Rows run along
     the first index; (i, k) to (i+1, k) is the way the sheet runs. `down`
     says the second index goes down the slope, as it does on a roof. */
  skin(P, lay, tint, o = {}) {
    const h = this.heap(false), M = METRES[lay], ni = P.length, nk = P[0].length, id = [];
    const pick = (i, k) => P[Math.max(0, Math.min(ni - 1, i))][Math.max(0, Math.min(nk - 1, k))];
    for (let i = 0; i < ni; i++) {
      const row = []; let run = 0;
      for (let k = 0; k < nk; k++) {
        const U = sub(pick(i + 1, k), pick(i - 1, k)), V = sub(pick(i, k + 1), pick(i, k - 1));
        if (k) run += Math.hypot(...sub(P[i][k], P[i][k - 1]));
        const n = unit(o.down ? cross(V, U) : cross(U, V)), t = unit(U);
        const u = o.along ? o.along(P[i][k]) : dot(P[i][k], unit(sub(P[ni - 1][0], P[0][0])));
        row.push(this.vert(h, P[i][k], n, t, 1, (u + this.u) / M, (o.down ? -run : run) / M, lay, 0, tint, o.sh ? o.sh(i, k) : 1));
      }
      id.push(row);
    }
    for (let i = 0; i + 1 < ni; i++) for (let k = 0; k + 1 < nk; k++) {
      const a = id[i][k], b = id[i + 1][k], c = id[i + 1][k + 1], d = id[i][k + 1];
      if (o.down) { h.tri(a, c, b); h.tri(a, d, c); } else { h.tri(a, b, c); h.tri(a, c, d); }
    }
  }
  /* A card cut from the leaf atlas. kind 0 is broad leaf, 1 needles. */
  card(x, y, z, w, h, yaw, tip, tint, sh = 1, n = null, kind = 0) {
    const H = this.heap(true), cy = Math.cos(yaw), sy = Math.sin(yaw), ct = Math.cos(tip), st = Math.sin(tip);
    const f = n ? unit(n) : unit([sy * ct, 0.6 + st, cy * ct]), id = [];
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const px = i * w / 2, py = j * h / 2 * ct, pz = -j * h / 2 * st;
      id.push(this.vert(H, [x + px * cy + pz * sy, y + py, z - px * sy + pz * cy], f, null, 0,
        ...onAtlas(kind ? 'needle' : 'leaf', (i + 1) / 2, (j + 1) / 2), 0, 0, tint, sh * (j < 0 ? 0.82 : 1)));
    }
    H.tri(id[0], id[1], id[2]); H.tri(id[0], id[2], id[3]);
  }
  /** Turn the heaps into meshes under `root`, one to a grade to a stretch. */
  finish(root) {
    for (const [k, h] of this.heaps) {
      if (!h.ni) continue;
      const grade = k.split('|')[0], m = new THREE.Mesh(h.geometry(), h.leaf ? townLeaves() : townSurface());
      m.castShadow = grade === 'body' || grade === 'leaf';
      m.receiveShadow = true;
      m.userData.grade = grade;
      m.userData.shelf = k.split('#')[1];        // which part of a town on a cliff, or nothing
      m.matrixAutoUpdate = false;
      h.mesh = m;
      root.add(m);
    }
    this.heaps.clear();
  }
}

/** Fold a broken thing up to a point, where it covers no pixels, or unfold
    it. It is part of a mesh a street long, so this costs one small write to
    the graphics card and never another draw. `spans` are [mesh, from, to]. */
export function hideSpans(f, gone) {
  f.kept = f.kept || f.spans.map(([m, a, b]) => m.geometry.attributes.position.array.slice(a * 3, b * 3));
  f.spans.forEach(([m, a, b], i) => {
    const p = m.geometry.attributes.position, k = f.kept[i];
    if (gone) for (let v = a; v < b; v++) p.array.set(k.subarray(0, 3), v * 3);
    else p.array.set(k, a * 3);
    p.addUpdateRange(a * 3, (b - a) * 3);
    p.needsUpdate = true;
  });
}
export { METRES };

/** A stain down a wall: narrow runs side by side, no two as long as each other. */
export function drips(m, x, y, w, h, tint, z) {
  const n = 9;
  for (let i = 0; i < n; i++) {
    const c = x + ((i + 0.5) / n - 0.5) * w, e = w / n * 0.52, l = h * (0.35 + 0.65 * Math.abs(Math.sin(i * 2.7 + x * 5 + 0.6))) * (1 - 0.5 * Math.abs(i - 4) / 4.5);
    m.quad([c - e * 0.75, y - l * 0.55, z], [c + e * 0.75, y - l * 0.55, z], [c + e, y, z], [c - e, y, z], L.PLASTER, tint, { sh: [1, 1, 0.9, 0.9] });
    m.quad([c - e * 0.25, y - l, z], [c + e * 0.25, y - l, z], [c + e * 0.75, y - l * 0.55, z], [c - e * 0.75, y - l * 0.55, z], L.PLASTER, tint, { sh: [1.08, 1.08, 1, 1] });
  }
}
