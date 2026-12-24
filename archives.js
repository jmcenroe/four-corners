/* ============================================================
   ARCHIVES — the inside of the University's library

   One building's worth of rooms in one scene, laid out as numbers first:

     the porch room    stone doors behind, an ordinary pair ahead
     the front room    a desk, a scriv, and two pairs of doors
     Tomes             the reading room: long, high, lit by dozens of lamps
     the Stacks        cases past counting, and very few lamps
     the long stair    down from the far end of them
     the old rooms     a maze of them, and in one bare stretch of wall the
                       Four-Plate Door

   He comes in at z = 0 facing -z, and it all lies ahead of him. No two
   rooms are one above the other, so one height to a place is enough.

   The light is worked out once, at each corner of each stone, from every
   lamp in the room it is in. The scene has only a handful of real lights
   and a room with sixty lamps in it needs sixty; `lendLamps` moves the real
   ones along with him, for the people and for himself.
   ============================================================ */

import { solid } from './look.js';
import { Mason, L } from './masonry.js';
import { makeStudent, poseEnemy } from './actors.js';

const THREE = window.THREE;
const PI = Math.PI;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const glow = color => new THREE.MeshBasicMaterial({ color });

/* ------------------------------------------------------------
   The plan. x0..x1 by z0..z1 are inside faces, `y` the floor.
   ------------------------------------------------------------ */
export const DEEP = -7.2;
export const ROOMS = {
  porch: { x0: -3.4, x1: 3.4, z0: 0, z1: 9, y: 0, high: 5.4, name: 'THE ARCHIVES' },
  front: { x0: -9, x1: 9, z0: -13, z1: -0.8, y: 0, high: 6.2, name: 'THE ARCHIVES' },
  tomes: { x0: 1, x1: 27, z0: -50, z1: -14, y: 0, high: 11, name: 'TOMES' },
  stacks: { x0: -47, x1: -1, z0: -50, z1: -14, y: 0, high: 7.4, name: 'THE STACKS' },
  stair: { x0: -7.4, x1: -3.4, z0: -63.4, z1: -50.8, y: 0, high: 4.4, name: 'THE STACKS' },
  old: { x0: -18.4, x1: 7.6, z0: -97, z1: -64, y: DEEP, high: 5.6, name: 'THE OLD STACKS' },
};
const FLIGHT = { top: -51.4, foot: -62.8, steps: 36 };
export const START_IN = { x: 0, z: 2.4 };
export const WAY_OUT = { x: 0, z: 8.2 };
export const PLATES = { x: 7.6, z: -91.4, y: DEEP };          // flush with the east wall of the old rooms
const DESK = { x: 0, z: -9.4 };
const SIDE = { x: -18.6, z: -82.4 };            // a small door in the old rooms, for whoever sees to the air

/** The floor under a place. The stair is ridden along the noses of its steps. */
export function archiveFloor(x, z) {
  if (z >= FLIGHT.top) return 0;
  if (z <= FLIGHT.foot) return DEEP;
  return DEEP * (FLIGHT.top - z) / (FLIGHT.top - FLIGHT.foot);
}
export function archiveRoom(x, z) {
  for (const r of Object.values(ROOMS)) if (x > r.x0 - 0.5 && x < r.x1 + 0.5 && z > r.z0 - 0.5 && z < r.z1 + 0.5) return r;
  return null;
}

/* ------------------------------------------------------------
   Laying stone in pieces small enough to hold a shadow
   ------------------------------------------------------------ */
export class Fine extends Mason {
  quad(a, b, c, d, lay, tint, o = {}) {
    const len = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    const w = len(a, b), h = len(a, d), nu = Math.ceil(w / 1.8), nv = Math.ceil(h / 1.8);
    if (nu < 2 && nv < 2) return super.quad(a, b, c, d, lay, tint, o);
    const at = (i, j) => [0, 1, 2].map(k => {
      const lo = a[k] + (b[k] - a[k]) * i, hi = d[k] + (c[k] - d[k]) * i;
      return lo + (hi - lo) * j;
    });
    const sh = Array.isArray(o.sh) ? o.sh : [0, 0, 0, 0].fill(o.sh ?? 1);
    const dim = (i, j) => (sh[0] + (sh[1] - sh[0]) * i) * (1 - j) + (sh[3] + (sh[2] - sh[3]) * i) * j;
    const u0 = o.u0 ?? this.u, v0 = o.v0 ?? this.v;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const i0 = i / nu, i1 = (i + 1) / nu, j0 = j / nv, j1 = (j + 1) / nv;
      super.quad(at(i0, j0), at(i1, j0), at(i1, j1), at(i0, j1), lay, tint, {
        ...o, sh: [dim(i0, j0), dim(i1, j0), dim(i1, j1), dim(i0, j1)],
        u0: u0 + (o.turn ? j0 * h : i0 * w), v0: v0 + (o.turn ? i0 * w : j0 * h),
      });
    }
  }
}

/** What reaches a surface from the lamps of its own room, 0 to about 1.2. */
function lightAt(lamps, base, x, y, z, nx, ny, nz) {
  let e = base;
  for (const q of lamps) {
    const dx = q.x - x, dy = q.y - y, dz = q.z - z, dd = dx * dx + dy * dy + dz * dz;
    if (dd > q.reach * q.reach) continue;
    const d = Math.sqrt(dd) || 1e-3, face = Math.max(0, (dx * nx + dy * ny + dz * nz) / d);
    const out = 1 - d / q.reach;
    e += q.power * 0.7 * (0.25 + 0.75 * face) * out * out / (0.35 + dd * 0.06);
  }
  return e < 0.6 ? e : 0.6 + (1 - Math.exp(-(e - 0.6) / 0.4)) * 0.4;       // bright is not white
}

/* ------------------------------------------------------------
   Sympathy lamps. No flame: a cut piece of red glass that glows from
   inside, held in brass, with a still haze of light round it.
   ------------------------------------------------------------ */
const FACETS = [[0.25, -1.75], [0.80, -1.05], [1.0, 0.15], [0.74, 1.15], [0.40, 1.5]];   // how wide at what height, times the lamp's size
const HEART = new THREE.Color(0xf4a47c), GLASS = new THREE.Color(0xe65a36), EDGE = new THREE.Color(0xc42e1c);
const BRASS = 0x9a7040;
let HAZE = null;
function haze() {
  if (HAZE) return HAZE;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'), f = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  f.addColorStop(0, 'rgba(255,255,255,0.75)'); f.addColorStop(0.22, 'rgba(255,255,255,0.32)');
  f.addColorStop(0.55, 'rgba(255,255,255,0.08)'); f.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = f; x.fillRect(0, 0, 64, 64);
  return HAZE = new THREE.CanvasTexture(c);
}
/** The glass of every lamp in `list` ([x, y, z, size]), in two draws. */
export function lampGlass(list) {
  const P = [], C = [], n = 6, tone = new THREE.Color();
  for (const [x, y, z, r] of list) {
    const at = (k, i) => { const a = PI * 2 * i / n; return [x + Math.sin(a) * FACETS[k][0] * r, y + FACETS[k][1] * r, z + Math.cos(a) * FACETS[k][0] * r]; };
    for (let k = 0; k + 1 < FACETS.length; k++) for (let i = 0; i < n; i++) {
      const side = (i * 5 + k * 3) % 4 / 3, mid = k === 1 || k === 2;       // no two facets beside each other alike
      for (const [q, j] of [[k, i], [k, i + 1], [k + 1, i + 1], [k, i], [k + 1, i + 1], [k + 1, i]]) {
        P.push(...at(q, j));
        tone.copy(GLASS).lerp(mid ? HEART : EDGE, mid ? (q === 2 ? 0.85 : 0.35) * (0.45 + side * 0.55) : 0.25 + side * 0.55);
        C.push(tone.r, tone.g, tone.b);
      }
    }
    for (const [k, up] of [[0, 0], [FACETS.length - 1, 1]]) for (let i = 0; i < n; i++) {
      P.push(x, y + FACETS[k][1] * r, z, ...at(k, i + (up ? 0 : 1)), ...at(k, i + (up ? 1 : 0)));
      for (let j = 0; j < 3; j++) C.push(EDGE.r, EDGE.g, EDGE.b);
    }
  }
  const g = new THREE.Group(), cut = new THREE.BufferGeometry(), air = new THREE.BufferGeometry();
  cut.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  cut.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.add(new THREE.Mesh(cut, new THREE.MeshBasicMaterial({ vertexColors: true })));
  air.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(q => q.slice(0, 3)), 3));
  g.add(new THREE.Points(air, new THREE.PointsMaterial({
    map: haze(), color: 0xff5a34, size: 1.5, sizeAttenuation: true, transparent: true, opacity: 0.55, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
  })));
  for (const o of g.children) { o.userData.noOutline = true; o.castShadow = false; }
  return g;
}

/* ------------------------------------------------------------
   Books, by the shelf
   ------------------------------------------------------------ */
const SHELF = 0.62, SHEET_W = 4.1, SHEET_H = 6 * SHELF;       // metres: a shelf, and what one sheet of spines covers
let SPINES = null;
function spines() {
  if (SPINES) return SPINES;
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 1024;
  const x = c.getContext('2d'), rows = 6, deep = c.height / rows;
  let s = 41;
  const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  x.fillStyle = '#0d0a08'; x.fillRect(0, 0, c.width, c.height);
  for (let r = 0; r < rows; r++) {
    const foot = Math.round((r + 1) * deep);
    for (let at = 0; at < c.width;) {
      if (rnd() < 0.045) { at += 8 + rnd() * 26; continue; }           // somebody has it out
      const w = Math.min(7 + rnd() * rnd() * 20, c.width - at), h = deep * (0.50 + rnd() * 0.30);
      const hue = [16, 24, 32, 40, 100, 212, 352][rnd() * 7 | 0], light = 38 + rnd() * 34, sat = 18 + rnd() * 30;
      const g = x.createLinearGradient(at, 0, at + w, 0);              // a spine is round
      g.addColorStop(0, `hsl(${hue} ${sat}% ${light * 0.45}%)`);
      g.addColorStop(0.4, `hsl(${hue} ${sat}% ${light * 1.15}%)`);
      g.addColorStop(1, `hsl(${hue} ${sat}% ${light * 0.4}%)`);
      x.fillStyle = g; x.fillRect(at, foot - h, w, h);
      if (w > 9 && rnd() < 0.6) {
        x.fillStyle = rnd() < 0.5 ? 'rgba(212,176,104,.6)' : 'rgba(10,6,4,.5)';
        for (const k of [0.90, 0.72, 0.16]) x.fillRect(at + 1, foot - h * k, w - 2, 2);
        if (rnd() < 0.5) { x.fillStyle = 'rgba(214,196,156,.5)'; x.fillRect(at + 2, foot - h * 0.62, w - 4, h * 0.18); }
      }
      at += w + 0.6;
    }
  }
  SPINES = new THREE.CanvasTexture(c);
  SPINES.wrapS = SPINES.wrapT = THREE.RepeatWrapping;
  SPINES.anisotropy = 8;
  return SPINES;
}

/** Every face of books in the place, as one shape. */
class Books {
  constructor() { this.p = []; this.n = []; this.t = []; this.i = []; this.c = []; }
  /** A face `w` wide and `rows` shelves high, its middle at (x, z), looking along yaw. */
  face(x, y, z, yaw, w, rows, seed) {
    const c = Math.cos(yaw), s = Math.sin(yaw), n = Math.max(1, Math.round(w / 1.8)), off = seed * 0.381966 % 1, lift = seed % 6;
    const first = this.p.length / 3;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) {
      const a = (i / n - 0.5) * w;
      this.p.push(x + a * c, y + j * SHELF, z - a * s); this.n.push(s, 0, c);
      this.t.push(off + i / n * w / SHEET_W, (j + lift) / 6);
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
      const a = first + j * (n + 1) + i, b = a + 1, d = a + n + 1;
      this.i.push(a, b, d + 1, a, d + 1, d);
    }
  }
  mesh() {
    const g = new THREE.BufferGeometry(), F = THREE.Float32BufferAttribute;
    g.setAttribute('position', new F(this.p, 3)); g.setAttribute('normal', new F(this.n, 3));
    g.setAttribute('uv', new F(this.t, 2)); g.setAttribute('color', new F(new Float32Array(this.p.length).fill(1), 3));
    g.setIndex(this.i);
    return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: spines(), vertexColors: true }));
  }
}

/* ------------------------------------------------------------
   Words cut in stone
   ------------------------------------------------------------ */
const CUT = new Map();
/** A plane with letters sunk in it: dark in the cut, light on the lower lip. */
export function carved(text, w, h, px = 62) {
  if (!CUT.has(text)) CUT.set(text, letters(text, w, h, px));
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), CUT.get(text));
  m.userData.noOutline = true;
  return m;
}
function letters(text, w, h, px) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = Math.round(1024 * h / w);
  const t = c.getContext('2d'), mid = c.height / 2;
  t.font = `600 ${px}px Georgia, "Times New Roman", serif`; t.textAlign = 'center'; t.textBaseline = 'middle';
  t.fillStyle = 'rgba(236,226,208,.5)'; t.fillText(text, 512, mid + 3, 990);
  t.fillStyle = '#1d1a17'; t.fillText(text, 512, mid, 990);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  return new THREE.MeshBasicMaterial({ map: tex, transparent: true });
}

/* ------------------------------------------------------------
   Doors that open

   A pair of leaves in the XY plane of a wall. `swing` is the solid half of
   it: each leaf is a box that turns with what is drawn, so an open door can
   be walked round and a closing one pushes whoever stands in it.
   ------------------------------------------------------------ */
const WIDE = 100 * PI / 180;
export class Doors {
  /** `w` and `h` are the whole opening; `leaf(group, w, h, side)` draws one. */
  constructor(root, { x, y = 0, z, yaw = 0, w, h, thick = 0.12, pace = 1.1, label, leaf }) {
    Object.assign(this, { x, y, z, yaw, w, h, pace, label, ajar: 0, want: 0, way: 1, moving: false });
    this.leaves = [-1, 1].map(side => {
      const g = new THREE.Group();
      g.position.set(x + Math.cos(yaw) * side * w / 2, y, z - Math.sin(yaw) * side * w / 2);
      g.rotation.y = yaw;
      leaf(g, w / 2, h, side);
      root.add(g);
      return { g, side, bar: { x: 0, z: 0, hw: w / 4, hd: thick / 2, rot: 0, lo: y, hi: y + h, mesh: g } };
    });
    this.lay();
  }
  get bars() { return this.leaves.map(q => q.bar); }
  get open() { return this.want > 0; }
  /** How far (x, z) is from the middle of the doorway. */
  from(x, z) { return Math.hypot(x - this.x, z - this.z); }
  /** Push them. They go away from whoever pushes. */
  push(px, pz) {
    if (this.ajar < 0.02) this.way = (px - this.x) * Math.sin(this.yaw) + (pz - this.z) * Math.cos(this.yaw) > 0 ? 1 : -1;
    this.want = this.want ? 0 : 1;
  }
  tick(dt) {
    this.moving = this.ajar !== this.want;
    if (!this.moving) return false;
    const step = dt / this.pace;
    this.ajar = this.want > this.ajar ? Math.min(1, this.ajar + step) : Math.max(0, this.ajar - step);
    this.lay();
    return true;
  }
  /** Set them all the way open or shut at once. */
  put(k, way = this.way) { this.ajar = this.want = k; this.way = way; this.lay(); }
  lay() {
    const k = this.ajar, eased = k * k * (3 - 2 * k) * WIDE;
    for (const { g, side, bar } of this.leaves) {
      const a = g.rotation.y = this.yaw - side * eased * this.way;
      // the leaf runs from its hinge toward the middle of the doorway
      bar.x = g.position.x - Math.cos(a) * side * this.w / 4;
      bar.z = g.position.z + Math.sin(a) * side * this.w / 4;
      bar.rot = a;
    }
  }
}

const part = (g, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
/** Oak planks on two rails, strapped with iron, a ring to pull. */
export function oakLeaf(g, w, h, side) {
  const oak = solid(0x452e1c, 'wood'), dark = solid(0x322214, 'wood'), iron = solid(0x2c2a29, 'metal'), x = -side * w / 2;
  const n = 5;
  for (let i = 0; i < n; i++) part(g, new THREE.BoxGeometry((w - 0.03) / n - 0.012, h - 0.04, 0.09), oak, x + (i - (n - 1) / 2) * (w - 0.03) / n, h / 2, 0);
  part(g, new THREE.BoxGeometry(w - 0.05, h - 0.06, 0.05), dark, x, h / 2, 0);
  for (const y of [0.45, h / 2, h - 0.45]) for (const k of [-1, 1]) part(g, new THREE.BoxGeometry(w - 0.12, 0.11, 0.02), iron, x, y, k * 0.052);
  for (const k of [-1, 1]) part(g, new THREE.TorusGeometry(0.11, 0.018, 6, 18), iron, -side * (w - 0.2), 1.12, k * 0.085);
}
/** One slab of stone, two panels cut in each face. */
export function stoneLeaf(g, w, h, side) {
  const slab = solid(0x5f5b55, 'rock'), pale = solid(0x8d8578, 'rock'), iron = solid(0x2c2a29, 'metal'), x = -side * w / 2;
  part(g, new THREE.BoxGeometry(w - 0.02, h - 0.02, 0.3), slab, x, h / 2, 0);
  for (const f of [-1, 1]) {
    for (const [y, t] of [[h * 0.23, h * 0.32], [h * 0.70, h * 0.46]]) for (const k of [-1, 1]) {
      part(g, new THREE.BoxGeometry(w * 0.72, 0.12, 0.1), pale, x, y + k * t / 2, f * 0.17);
      part(g, new THREE.BoxGeometry(0.12, t, 0.1), pale, x + k * w * 0.33, y, f * 0.17);
    }
    part(g, new THREE.TorusGeometry(0.2, 0.04, 6, 18), iron, -side * (w - 0.3), h * 0.43, f * 0.25);
  }
}

/* ------------------------------------------------------------
   The building
   ------------------------------------------------------------ */
const STONE = 0xe2dfda, DARKER = 0xcbc8c4, FLAGS = 0xcfcac4, OAK = 0xc08e60, DARK_OAK = 0x96694a;
const box = (x, z, hw, hd, lo, hi) => ({ x, z, hw, hd, rot: 0, lo, hi });

export function makeArchive(open) {
  const g = new THREE.Group(), m = new Fine(24), books = new Books();
  const bars = [], rounds = [], lamps = [], doors = [], people = [], bulbs = [];
  let seed = 3;

  /* A lamp: `lit` is the room it shines in, `real` one that a real light may
     be lent to. They burn red and never flicker. */
  const lamp = (room, x, y, z, power, reach, r = 0.11) => {
    lamps.push({ room, x, y, z, power, reach });
    bulbs.push([x, y, z, r]);
    // what holds the glass: a cap, a cup under it, and three ribs between
    m.as('fine', () => {
      m.turned(x, y, z, [[r * 1.25, r * 1.3], [r * 1.15, r * 1.65], [r * 0.45, r * 2.2]], 12, L.IRON, BRASS);
      m.turned(x, y, z, [[r * 0.15, -r * 2.05], [r * 0.7, -r * 1.75], [r * 0.95, -r * 1.35]], 12, L.IRON, BRASS);
      for (let i = 0; i < 3; i++) {
        const a = PI * 2 * (i + 0.5) / 3;
        m.box(x + Math.sin(a) * r * 1.12, y, z + Math.cos(a) * r * 1.12, r * 0.13, r * 2.8, r * 0.13, L.IRON, BRASS, { skip: 'ud' });
      }
    });
  };
  const hung = (room, x, z, y, power, reach) => {
    const top = room.y + room.high;
    m.as('fine', () => {
      m.box(x, (y + 0.24 + top) / 2, z, 0.03, top - y - 0.24, 0.03, L.IRON, 0x3a3634, { skip: 'ud' });
    });
    lamp(room, x, y, z, power, reach);
  };
  const onWall = (room, x, y, z, nx, nz, power, reach) => {
    m.as('fine', () => {
      m.box(x + nx * 0.05, y - 0.1, z + nz * 0.05, nx ? 0.06 : 0.2, 0.44, nz ? 0.06 : 0.2, L.IRON, 0x3a3634);
      m.box(x + nx * 0.17, y - 0.2, z + nz * 0.17, nx ? 0.24 : 0.05, 0.05, nz ? 0.24 : 0.05, L.IRON, 0x3a3634);
    });
    lamp(room, x + nx * 0.27, y - 0.04, z + nz * 0.27, power, reach, 0.10);
  };

  /** A wall along x or z between two faces, with doorways: [middle, width, height]. */
  const wall = (along, a0, a1, b0, b1, y0, y1, ways = [], tint = STONE) => {
    const lump = (p, q, lo, hi, solidToo) => {
      if (q - p < 0.01 || hi - lo < 0.01) return;
      const mid = (p + q) / 2, far = (b0 + b1) / 2, len = q - p, deep = b1 - b0;
      if (along === 'x') m.box(mid, (lo + hi) / 2, far, len, hi - lo, deep, L.ASHLAR, tint, { foot: 0.86 });
      else m.box(far, (lo + hi) / 2, mid, deep, hi - lo, len, L.ASHLAR, tint, { foot: 0.86 });
      if (solidToo) bars.push(along === 'x' ? box(mid, far, len / 2, deep / 2, lo, hi) : box(far, mid, deep / 2, len / 2, lo, hi));
    };
    let from = a0;
    for (const [at, w, h] of [...ways].sort((p, q) => p[0] - q[0])) {
      lump(from, at - w / 2, y0, y1, true);
      lump(at - w / 2, at + w / 2, y0 + h, y1, false);
      from = at + w / 2;
      // and the floor goes through under it
      const sill = (b0 + b1) / 2, deep = b1 - b0 + 0.1;
      if (along === 'x') m.box(at, y0 - 0.302, sill, w, 0.6, deep, L.FLAG, FLAGS, { skip: 'dlrfb' });
      else m.box(sill, y0 - 0.302, at, deep, 0.6, w, L.FLAG, FLAGS, { skip: 'dlrfb' });
      // a dressed frame, proud of the wall on both sides
      const t = b1 - b0 + 0.24, far = (b0 + b1) / 2;
      const post = (p, y, l, hh) => along === 'x' ? m.box(p, y, far, l, hh, t, L.ASHLAR, 0xf2eee8) : m.box(far, y, p, t, hh, l, L.ASHLAR, 0xf2eee8);
      m.as('trim', () => {
        for (const s of [-1, 1]) post(at + s * (w / 2 + 0.17), y0 + h / 2, 0.34, h);
        post(at, y0 + h + 0.32, w + 0.9, 0.64);
      });
    }
    lump(from, a1, y0, y1, true);
  };
  const slab = (r, up = true) => {
    const w = r.x1 - r.x0, d = r.z1 - r.z0, x = (r.x0 + r.x1) / 2, z = (r.z0 + r.z1) / 2;
    m.box(x, r.y - 0.3, z, w + 0.8, 0.6, d + 0.8, L.FLAG, FLAGS, { skip: 'dlrfb' });
    if (up) m.box(x, r.y + r.high + 0.3, z, w + 0.8, 0.6, d + 0.8, L.ASHLAR, DARKER, { skip: 'ulrfb' });
  };

  /* A case of shelves, books on the sides named: its middle at (x, z), `w`
     long, along x if `yaw` is 0. Boards stand proud of the spines, so
     the light rakes across them. */
  const bookcase = (x, y, z, yaw, w, rows, both = true, tint = DARK_OAK) => {
    const deep = both ? 1.1 : 0.56, h = rows * SHELF + 0.22, sides = both ? [0, PI] : [0];
    m.at(x, y, z, yaw, () => {
      m.as('body', () => {
        for (const s of [-1, 1]) m.box(s * (w / 2 - 0.04), h / 2, 0, 0.08, h, deep, L.PLANK, tint);
        m.box(0, h + 0.05, 0, w + 0.14, 0.1, deep + 0.12, L.PLANK, tint);
        m.box(0, 0.07, 0, w, 0.14, deep, L.PLANK, tint, { skip: 'd' });
        if (!both) m.box(0, h / 2, -deep / 2 + 0.03, w, h, 0.06, L.PLANK, tint, { skip: 'f' });
      });
      m.as('trim', () => {
        for (let i = 1; i < rows; i++) m.box(0, 0.14 + i * SHELF - 0.015, 0, w - 0.16, 0.03, deep, L.PLANK, tint, { skip: 'lr' });
        const posts = Math.round(w / 2.3);
        for (let i = 1; i < posts; i++) for (const a of sides) m.box((i / posts - 0.5) * w, h / 2, (a ? -1 : 1) * (deep / 2 - 0.05), 0.06, h, 0.1, L.PLANK, tint, { skip: 'ud' });
      });
    });
    for (const a of sides) {
      const f = yaw + a, out = deep / 2 - 0.17;
      books.face(x + Math.sin(f) * out, y + 0.14, z + Math.cos(f) * out, f, w - 0.16, rows, seed++);
    }
    const flat = Math.abs(Math.sin(yaw)) > 0.5;
    bars.push(box(x, z, flat ? deep / 2 : w / 2, flat ? w / 2 : deep / 2, y, y + h));
  };
  /** An open book, and a closed one. */
  const openBook = (x, y, z, yaw, k = 1) => m.at(x, y, z, yaw, () => m.as('fine', () => {
    m.box(0, 0.012 * k, 0, 0.50 * k, 0.024 * k, 0.35 * k, L.CLOTH, 0x5a3424);
    for (const s of [-1, 1]) m.box(s * 0.118 * k, 0.042 * k, 0, 0.225 * k, 0.036 * k, 0.32 * k, L.PLASTER, 0xe9dfc4, { lean: s * 0.05 });
  }));
  const shutBook = (x, y, z, yaw, tint, t = 0.06) => m.at(x, y, z, yaw, () => m.as('fine', () => {
    m.box(0, t / 2, 0, 0.21, t * 0.7, 0.29, L.PLASTER, 0xd9cba8);
    for (const e of [0.06, 0.94]) m.box(0, t * e, 0, 0.23, t * 0.14, 0.31, L.CLOTH, tint);
    m.box(-0.112, t / 2, 0, 0.014, t, 0.31, L.CLOTH, tint);
  }));
  const LEATHER = [0x7a3a26, 0x3f5a48, 0x3a4a6a, 0x6a5a34, 0x5a2a34];

  const R = ROOMS, T = 0.8;

  /* ---- the porch room ---- */
  slab(R.porch); slab(R.front);
  wall('z', 0, 9.8, -4.4, -3.4, 0, 5.4); wall('z', 0, 9.8, 3.4, 4.4, 0, 5.4);
  wall('x', -4.4, 4.4, 9, 9.8, 0, 5.4, [[0, 3.8, 4.2]]);
  onWall(R.porch, -3.4, 2.9, 4.6, 1, 0, 0.75, 9); onWall(R.porch, 3.4, 2.9, 4.6, -1, 0, 0.75, 9);
  doors.push(new Doors(g, { x: 0, z: 9.2, w: 3.8, h: 4.2, thick: 0.3, pace: 1.5, label: 'STONE', leaf: stoneLeaf }));
  // black beyond them, for the moment they stand open
  part(g, new THREE.PlaneGeometry(9, 6), glow(0x05060a), 0, 2.6, 11.4).rotation.y = PI;

  /* ---- the front room ---- */
  wall('x', -9.8, 9.8, -T, 0, 0, 6.2, [[0, 2.8, 3.3]]);
  wall('z', -13, 0, -9.8, -9, 0, 6.2); wall('z', -13, 0, 9, 9.8, 0, 6.2);
  doors.push(new Doors(g, { x: 0, z: -0.4, w: 2.8, h: 3.3, label: 'WOOD', leaf: oakLeaf }));
  for (const x of [-9, 9]) for (const z of [-3.6, -9.4]) onWall(R.front, x, 2.9, z, x < 0 ? 1 : -1, 0, 0.72, 10);
  for (const x of [-2.4, 2.4]) onWall(R.front, x, 2.9, -13, 0, 1, 0.62, 9);
  m.as('trim', () => { for (const z of [-4, -7.4, -10.8]) m.box(0, 5.98, z, 18, 0.44, 0.5, L.BEAM, DARK_OAK, { skip: 'u' }); });
  // the desk, and what is on it
  m.at(DESK.x, 0, DESK.z, 0, () => {
    m.box(0, 0.98, 0, 3.6, 0.09, 1.25, L.PLANK, OAK);
    m.box(0, 0.47, 0.42, 3.3, 0.94, 0.08, L.PLANK, DARK_OAK);
    for (const s of [-1, 1]) m.box(s * 1.4, 0.47, -0.05, 0.62, 0.94, 0.98, L.PLANK, DARK_OAK);
    m.as('trim', () => { for (let i = -3; i <= 3; i++) m.box(i * 0.5, 0.5, 0.475, 0.06, 0.8, 0.03, L.PLANK, OAK); });
  });
  openBook(-0.95, 1.025, DESK.z + 0.1, PI + 0.12, 1.5); openBook(0.05, 1.025, DESK.z - 0.08, PI - 0.05, 1.6); openBook(1.05, 1.025, DESK.z + 0.12, PI - 0.16, 1.5);
  for (let i = 0; i < 3; i++) shutBook(1.55, 1.025 + i * 0.075, DESK.z - 0.36, 0.1 + i * 0.2, LEATHER[i], 0.075);
  lamp(R.front, -1.55, 1.46, DESK.z - 0.3, 0.45, 6, 0.10);
  m.as('fine', () => m.turned(-1.55, 1.025, DESK.z - 0.3, [[0.13, 0], [0.12, 0.05], [0.035, 0.08], [0.035, 0.25]], 12, L.IRON, BRASS));
  bars.push(box(DESK.x, DESK.z, 1.8, 0.64, 0, 1.05));
  // benches to wait on
  const bench = (x, y, z, yaw, w) => {
    m.at(x, y, z, yaw, () => {
      m.box(0, 0.45, 0, w, 0.07, 0.36, L.PLANK, OAK);
      m.as('trim', () => { for (const s of [-1, 1]) m.box(s * (w / 2 - 0.25), 0.21, 0, 0.08, 0.42, 0.3, L.PLANK, DARK_OAK); });
    });
    const flat = Math.abs(Math.sin(yaw)) > 0.5;
    bars.push(box(x, z, flat ? 0.18 : w / 2, flat ? w / 2 : 0.18, y, y + 0.5));
  };
  bench(-8.6, 0, -6.4, PI / 2, 2.6); bench(8.6, 0, -6.4, PI / 2, 2.6);

  /* ---- the wall with the two ways on ---- */
  wall('x', -47.8, 27.8, -14, -13, 0, 11, [[-5.4, 3, 3.5], [5.4, 3, 3.5]]);
  for (const [x, word] of [[-5.4, 'STACKS'], [5.4, 'TOMES']]) {
    doors.push(new Doors(g, { x, z: -13.5, w: 3, h: 3.5, label: word, leaf: oakLeaf }));
    const s = carved(word, 2.6, 0.5, 170);
    s.position.set(x, 3.82, -12.865); g.add(s);
  }

  /* ---- Tomes ---- */
  slab(R.tomes);
  wall('z', -50, -14, 27, 27.8, 0, 11); wall('z', -50, -14, -1, 1, 0, 11);
  wall('x', -1, 27.8, -50.8, -50, 0, 11);
  // piers up the walls and an arch of stone over from each to the one across
  for (const z of [-20, -26, -32, -38, -44]) {
    for (const s of [-1, 1]) {
      const x = s < 0 ? 1.3 : 26.7;
      m.box(x, 4.1, z, 0.6, 8.2, 0.9, L.ASHLAR, 0xeeeae4);
      m.as('trim', () => m.box(x, 8.3, z, 0.8, 0.3, 1.1, L.ASHLAR, 0xf4f0ea));
      bars.push(box(x, z, 0.3, 0.45, 0, 8));
    }
    const N = 14, rib = i => { const a = PI * i / N; return [14 - Math.cos(a) * 12.4, 8.3 + Math.sin(a) * 2.7]; };
    for (let i = 0; i < N; i++) {
      const [x0, y0] = rib(i), [x1, y1] = rib(i + 1);
      m.quad([x0, y0, z + 0.35], [x1, y1, z + 0.35], [x1, 11.05, z + 0.35], [x0, 11.05, z + 0.35], L.ASHLAR, 0xe6e2dc);
      m.quad([x1, y1, z - 0.35], [x0, y0, z - 0.35], [x0, 11.05, z - 0.35], [x1, 11.05, z - 0.35], L.ASHLAR, 0xe6e2dc);
      m.quad([x0, y0, z - 0.35], [x1, y1, z - 0.35], [x1, y1, z + 0.35], [x0, y0, z + 0.35], L.ASHLAR, 0xd8d4ce);
    }
  }
  // the long tables, a bench down each side, lamps over them in pairs
  const sat = [], spots = [];
  for (const x of [9.2, 15.2, 21.2]) for (const z of [-22.6, -32.2, -41.8]) {
    m.box(x, 0.76, z, 1.5, 0.08, 7.4, L.PLANK, OAK);
    m.as('trim', () => {
      for (const s of [-1, 0, 1]) { m.box(x, 0.36, z + s * 3.1, 1.0, 0.72, 0.12, L.PLANK, DARK_OAK); }
      m.box(x, 0.22, z, 0.1, 0.1, 6.2, L.BEAM, DARK_OAK);
    });
    bars.push(box(x, z, 0.75, 3.7, 0, 0.8));
    for (const s of [-1, 1]) {
      bench(x + s * 1.18, 0, z, PI / 2, 7);
      for (const k of [-2.6, -0.9, 0.9, 2.6]) spots.push([x + s * 1.18, z + k, s < 0 ? PI / 2 : -PI / 2, x + s * 0.42]);
    }
    for (const k of [-2.2, 2.2]) hung(R.tomes, x, z + k, 3.5, 0.62, 9);
  }
  for (const z of [-17, -23, -29, -35, -41, -47]) onWall(R.tomes, 27, 3.1, z, -1, 0, 0.6, 9);
  for (const z of [-17, -41, -47]) onWall(R.tomes, 1, 3.1, z, 1, 0, 0.6, 9);
  for (const x of [6, 11, 17, 22]) onWall(R.tomes, x, 3.1, -50, 0, 1, 0.6, 9);
  // the one long section of shelving, beside the door, and a stand to read at
  for (const z of [-23, -29, -35]) bookcase(1.62, 0, z, PI / 2, 4.9, 4, false, OAK);
  for (const z of [-26, -32]) hung(R.tomes, 3.8, z, 3.2, 0.5, 8);          // so the spines can be read
  const reading = { x: 2, z: -29, spots: [-23, -29, -35] };
  // who is where: scattered, no two elbow to elbow
  const taken = [1, 6, 11, 20, 25, 30, 35, 40, 47, 54, 59, 66];
  taken.forEach((k, i) => {
    const [x, z, yaw, page] = spots[k];
    openBook(page, 0.8, z, yaw + PI, 0.95);
    if (i % 3 !== 1) for (let j = 0; j <= i % 3; j++) shutBook(page + (yaw > 0 ? 0.1 : -0.1), 0.8 + j * 0.06, z + 0.5, i + j * 0.3, LEATHER[(i + j) % 5]);
    sat.push([x, z, yaw, i]);
  });
  for (const k of [3, 14, 22, 33, 44, 50, 62, 69]) shutBook(spots[k][3], 0.8, spots[k][1], k, LEATHER[k % 5]);

  /* ---- the Stacks ---- */
  slab(R.stacks);
  wall('z', -50.8, -14, -47.8, -47, 0, 7.4);
  wall('x', -47.8, -1, -50.8, -50, 0, 7.4, [[-5.4, 3.2, 3.6]]);
  for (let i = 0; i < 8; i++) {
    const z = -18.2 - i * 4.1;
    for (const [x, w] of [[-12.5, 9.6], [-26.2, 11.6], [-40.2, 11.2]]) bookcase(x, 0, z, 0, w, 9);
    if (i % 2 === 0) hung(R.stacks, -5.4, z - 2, 3.7, 0.42, 9);
    if (i % 3 === 1) { hung(R.stacks, -18.9, z - 2, 3.7, 0.4, 9); hung(R.stacks, -33.3, z + 2.1, 3.7, 0.4, 9); }
  }
  for (const z of [-17, -24, -31, -38, -45]) bookcase(-1.3, 0, z, -PI / 2, 5.4, 9, false);
  // ladders, left where they were last wanted
  const ladder = (x, z, s) => m.at(x, 0, z, 0, () => m.as('trim', () => {
    for (const k of [-0.24, 0.24]) m.box(k, 2.2, s * 0.42, 0.06, 4.5, 0.08, L.BEAM, OAK, { tip: -s * 0.18 });
    for (let i = 1; i < 11; i++) m.box(0, i * 0.4, s * (0.42 + (2.2 - i * 0.4) * 0.182), 0.46, 0.05, 0.05, L.BEAM, OAK);
  }));
  for (const [x, i, s] of [[-14.2, 1, 1], [-24, 4, -1], [-38, 2, 1], [-10.4, 5, 1]]) {
    const z = -18.2 - i * 4.1 + s * 0.62;
    ladder(x, z, s); bars.push(box(x, z + s * 0.4, 0.3, 0.42, 0, 3));
  }
  // a table in the dark with a lamp somebody will come back for
  m.box(-44.6, 0.76, -48.6, 1.6, 0.07, 0.9, L.PLANK, OAK);
  m.as('trim', () => { for (const s of [-1, 1]) m.box(-44.6 + s * 0.65, 0.36, -48.6, 0.1, 0.72, 0.7, L.PLANK, DARK_OAK); });
  openBook(-44.6, 0.8, -48.5, 0.1); shutBook(-44.0, 0.8, -48.7, 0.5, LEATHER[2]); lamp(R.stacks, -45.1, 0.99, -48.8, 0.5, 6, 0.09);
  m.as('fine', () => m.turned(-45.1, 0.795, -48.8, [[0.12, 0], [0.10, 0.03], [0.05, 0.05]], 12, L.IRON, BRASS));
  bars.push(box(-44.6, -48.6, 0.8, 0.45, 0, 0.8));

  /* ---- the long stair ---- */
  const run = (FLIGHT.top - FLIGHT.foot) / FLIGHT.steps, rise = -DEEP / FLIGHT.steps;
  const { x0, x1 } = R.stair, mid = (x0 + x1) / 2, wide = x1 - x0;
  m.box(mid, -0.3, -51.1, wide + 0.4, 0.6, 0.62, L.FLAG, FLAGS, { skip: 'd' });
  for (let i = 0; i < FLIGHT.steps; i++) {
    m.box(mid, -rise * (i + 1) - 0.25, FLIGHT.top - run * (i + 0.5), wide + 0.2, 0.5, run, L.FLAG, 0xd6d2cc, { skip: 'dlr', head: i % 2 ? 1 : 0.95 });
  }
  m.box(mid, DEEP - 0.3, -63.4, wide + 0.4, 0.6, 1.3, L.FLAG, FLAGS, { skip: 'd' });
  wall('z', -64, -50.4, x0 - 0.8, x0, DEEP - 0.4, 4.4); wall('z', -64, -50.4, x1, x1 + 0.8, DEEP - 0.4, 4.4);
  // the roof comes down with it
  const roof = (z0, y0, z1, y1) => m.quad([x0, y1, z1], [x1, y1, z1], [x1, y0, z0], [x0, y0, z0], L.ASHLAR, DARKER);
  roof(-50.4, 4.2, -52, 4.2); roof(-52, 4.2, -63, DEEP + 4.6); roof(-63, DEEP + 4.6, -64.2, DEEP + 4.6);
  onWall(R.stair, x0, 1.4, -52.6, 1, 0, 0.4, 7); onWall(R.stair, x1, -2.2, -57.4, -1, 0, 0.4, 7); onWall(R.stair, x0, DEEP + 2.6, -62.6, 1, 0, 0.4, 7);

  /* ---- the old rooms ---- */
  slab(R.old);
  const D = DEEP, top = D + R.old.high;
  wall('x', -19.2, 8.4, -64, -63.4, D, top, [[-5.4, wide, 4.2]], DARKER);
  wall('z', -97.8, -63.4, -19.2, -18.4, D, top, [[SIDE.z, 1.5, 2.3]], DARKER);
  wall('x', -19.2, 8.4, -97.8, -97, D, top, [], DARKER);
  /* Books from the stair to the far wall, and no straight way through them:
     the middle aisle runs into a case, and the rows beyond it do not line up.
     [middle, z, length] */
  for (const z of [-68.2, -72.4, -76.6, -80.4]) for (const [x, w] of [[-12.9, 7.8], [1.9, 7]]) bookcase(x, D, z, 0, w, 6);
  for (const [x, z, w] of [[-5.9, -84.6, 14.2], [-10, -88.8, 12.8], [2.6, -88.8, 5.6], [-3.3, -94, 17.4]]) bookcase(x, D, z, 0, w, 6);
  // and round the walls, but for one piece of the east one
  for (const [z, w] of [[-67.4, 5.6], [-73.2, 5.6], [-88.2, 5.2], [-93.8, 5.2]]) bookcase(-18.12, D, z, PI / 2, w, 7, false);
  for (const [z, w] of [[-67.6, 6], [-73.8, 6], [-80, 6], [-85.8, 5.2]]) bookcase(7.32, D, z, -PI / 2, w, 7, false);
  for (const [x, w] of [[-14.8, 6], [-8.6, 6], [-2.4, 6], [3.8, 6]]) bookcase(x, D, -96.72, 0, w, 7, false);
  for (const [x, w] of [[-12.9, 9], [2.2, 8.6]]) bookcase(x, D, -64.28, PI, w, 7, false);
  { const small = new Doors(g, { x: SIDE.x - 0.1, y: D, z: SIDE.z, yaw: PI / 2, w: 1.5, h: 2.3, leaf: oakLeaf });
    bars.push(...small.bars); }
  onWall(R.old, -18.4, D + 2.7, SIDE.z + 1.9, 1, 0, 0.34, 6);
  for (const [x, z] of [[-5.4, -69.6], [-5.4, -78.2], [-10.6, -86.7]]) hung(R.old, x, z, D + 3.4, 0.5, 10);
  hung(R.old, 4.3, -90, D + 3.3, 1.1, 9);           // and one that somebody saw fit to hang by the door
  for (const z of [-74, -82.4, -90.2]) m.as('trim', () => m.box(-5.4, top - 0.25, z, 26, 0.5, 0.7, L.ASHLAR, STONE, { skip: 'u' }));

  /* The door. J, from the book: come on by chance among the shelves, in the
     one piece of wall with no books against it. One slab of the wall's own
     grey in a frame eight inches wide, all of it flush, so that a hand would
     hardly find the lines. No hinge and no handle; four plates of copper, a
     round hole in each, and the word between them. */
  const DW = 2.3, DH = 3.5, FRAME = 0.2, LINE = 0.014, half = DW / 2 + FRAME;
  wall('z', -97.8, -63.4, 7.6, 8.4, D, top, [], DARKER);         // whole: the door is laid on it by millimetres, so no joint gives it away
  const SAME = 0xb4aea6;                            // smooth stone, to match dressed stone beside it
  m.at(PLATES.x, D, PLATES.z, -PI / 2, () => {
    const face = (x, y, w, h, lay, tint, out = 0.006) => m.quad([x - w / 2, y - h / 2, out], [x + w / 2, y - h / 2, out], [x + w / 2, y + h / 2, out], [x - w / 2, y + h / 2, out], lay, tint);
    face(0, (DH + FRAME) / 2, half * 2, DH + FRAME, L.PLASTER, 0x141210, 0.003);       // the dark in the cracks
    for (const s of [-1, 1]) face(s * (DW / 2 + FRAME / 2), DH / 2, FRAME - LINE, DH, L.PLASTER, SAME);
    face(0, DH + FRAME / 2, half * 2 - LINE, FRAME - LINE, L.PLASTER, SAME);
    face(0, DH / 2, DW - LINE, DH - LINE, L.PLASTER, SAME);
    for (const x of [-1, 1]) for (const y of [0.95, 2.55]) face(x * 0.68, y, 0.46, 0.46, L.PLASTER, 0xffa468, 0.009);
  });
  const door = new THREE.Group(), dark = glow(0x050403);
  door.position.set(PLATES.x, D, PLATES.z); door.rotation.y = -PI / 2;
  g.add(door);
  for (const x of [-1, 1]) for (const y of [0.95, 2.55]) part(door, new THREE.CircleGeometry(0.045, 16), dark, x * 0.68, y, 0.012).castShadow = false;
  const word = carved('VALARITAS', 1.72, 0.32, 150);
  word.position.set(0, 1.75, 0.012); door.add(word);
  // what shows round the edge of it once it is no longer holding
  const seam = new THREE.Group();
  for (const [x, y, w, h] of [[-DW / 2, DH / 2, 0.035, DH], [DW / 2, DH / 2, 0.035, DH], [0, DH, DW, 0.035]]) {
    part(seam, new THREE.PlaneGeometry(w, h), glow(0xfff4d8), x, y, 0.014).castShadow = false;
  }
  seam.visible = !!open;
  door.add(seam);

  /* ---- light it, and put it up ---- */
  m.finish(g);
  const pages = books.mesh();
  g.add(pages);
  const base = { porch: 0.14, front: 0.17, tomes: 0.14, stacks: 0.18, stair: 0.16, old: 0.17 };
  const rooms = Object.entries(R).map(([k, r]) => ({ r, base: base[k], lamps: lamps.filter(q => q.room === r) }));
  const roomOf = (x, y, z) => rooms.find(({ r }) => x > r.x0 - 0.45 && x < r.x1 + 0.45 && z > r.z0 - 0.45 && z < r.z1 + 0.45);
  const shine = (mesh, k = 1) => {
    const { position: P, normal: N, color: C } = mesh.geometry.attributes;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i);
      const at = roomOf(x + nx * 0.5, y, z + nz * 0.5) || roomOf(x, y, z);
      const e = k * (at ? lightAt(at.lamps, at.base, x, y, z, nx, ny, nz) : 0.05);
      // toward red as it fades: the last of the light from such a lamp is the colour of embers
      C.setXYZ(i, C.getX(i) * Math.min(1, e), C.getY(i) * Math.min(1, e * (0.71 + e * 0.12)), C.getZ(i) * Math.min(1, e * (0.60 + e * 0.16)));
    }
  };
  g.traverse(o => { if (o.isMesh && o.geometry.attributes.aTile) shine(o); });
  shine(pages, 1.9);                               // dyed leather is dark already: without this the shelves look empty

  g.add(lampGlass(bulbs));

  /* As many real lights as a delve has, so that the shaders already
     written for one will do for this. */
  const lent = Array.from({ length: 5 }, () => { const l = new THREE.PointLight(0xff9468, 0, 9, 1.4); g.add(l); return l; });

  /* ---- people ---- */
  const person = (x, z, yaw, kind, role, seat) => {
    const obj = makeStudent(kind);
    obj.traverse(o => { if (o.isMesh) o.castShadow = true; });
    const y = seat ? 0.49 - obj.userData.hips.position.y + 0.06 : 0;
    obj.position.set(x, y, z); obj.rotation.y = yaw;
    g.add(obj);
    rounds.push([x, z, 0.34]);
    people.push({ obj, wx: x, wz: z, heading: yaw, role, seat, seed: kind * 1.7, height: obj.userData.height, look: 0, kind });
  };
  person(DESK.x + 0.1, DESK.z - 1.15, 0, 3, 'scriv', false);
  for (const [x, z, yaw, i] of sat) person(x, z, yaw, i, 'reader', true);
  person(-16.4, -24.6, PI, 6, 'shelver', false);

  g.userData = {
    archive: true, pieces: { walls: [], plates: [], balls: [], crackedWall: null }, altar: g, seam,
    lamps: [], lit: lamps, lent, rounds, bars: [...bars, ...doors.flatMap(d => d.bars)], doors, people, reading, side: SIDE, frails: [],
    // what a room has that is not the size of a delve: its own floor, and its own walls
    floor: archiveFloor, own: true,
    amb: [0xffe6da, 0.68], key: [0xffc8ae, 0.2, [5, 14, 9]], fog: [0x100c0a, 18, 90],
    fixed: o => !!o.geometry.attributes.aTile || o === pages || o.parent === door,
  };
  return g;
}

/** Bring the few real lights to the lamps nearest him. The last in line dims
    as it comes to be replaced, so nothing snaps on or off. */
export function lendLamps(u, x, y, z) {
  const here = archiveRoom(x, z);
  const near = u.lit.map(q => ({ q, d: Math.hypot(q.x - x, q.y - y, q.z - z) + (q.room === here ? 0 : 6) })).sort((a, b) => a.d - b.d);
  const edge = near[u.lent.length].d;
  u.lent.forEach((l, i) => {
    const { q, d } = near[i];
    l.position.set(q.x, q.y, q.z);
    l.intensity = q.power * 0.6 * clamp((edge - d) / 2.5, 0, 1);
  });
}

/** Reading, writing, or standing about. Every joint is written every frame. */
export function poseScholar(rec, t, dt) {
  const { obj, seed } = rec, u = obj.userData;
  if (!rec.seat) {
    poseEnemy(obj, { t, dt, speed: 0, phase: 0, yaw: 0, attack: 0, alert: false, squash: 0 });
    if (rec.role === 'shelver') { u.armR.rotation.x = -1.7 + Math.sin(t * 0.7) * 0.25; u.elbowR.rotation.x = -0.5; u.neck.rotation.x = -0.15; }
    return;
  }
  poseEnemy(obj, { t, dt, seat: true });
  const slow = Math.sin(t * 0.31 + seed * 2.1), breath = Math.sin(t * 1.3 + seed) * 0.012;
  for (const s of ['L', 'R']) {
    const m = s === 'L' ? -1 : 1;
    u['leg' + s].rotation.set(-1.5, 0, m * 0.10); u['knee' + s].rotation.x = 1.45;
    u['arm' + s].rotation.set(-0.72, 0, m * 0.10); u['elbow' + s].rotation.set(-0.95, 0, -m * 0.35);
  }
  u.chest.rotation.x = 0.20 + breath + (seed % 3) * 0.04; u.neck.rotation.x = 0.22;
  u.head.rotation.set(0.20 + slow * 0.05, slow * 0.10, 0);
  const turn = (t * 0.07 + seed * 0.37) % 1;
  if (rec.kind % 4 === 2) {                          // a chin in a hand
    u.armL.rotation.set(-1.15, 0, -0.05); u.elbowL.rotation.set(-1.95, 0, 0.1); u.chest.rotation.x += 0.06;
  } else if (rec.kind % 4 === 1) u.elbowR.rotation.z += Math.sin(t * 7 + seed) * 0.03;      // writing
  else if (turn < 0.10) {                            // and a page goes over
    const k = Math.sin(turn / 0.10 * PI);
    u.armR.rotation.x -= 0.18 * k; u.elbowR.rotation.z += 0.7 * k;
  }
  if (rec.look > 0) u.head.rotation.set(-0.1, clamp(rec.gaze || 0, -1.1, 1.1), 0);
}

/* What is on the shelves in Tomes, a few lines at a time. */
export const VOLUMES = [
  ['ON THE BINDING OF LIKE TO LIKE', 'The first hundred pages say that two halves of one coin remember each other. The rest are about what it costs you to remind them.'],
  ['A SURVEY OF STANDING STONES', 'The author walked nine hundred miles and measured every greystone he met. He gives heights, weights and bearings. On the last page he has written, smaller: they are not markers, they are hinges.'],
  ['THE HABITS OF THE COMMON DRACCUS', 'It eats wood, it minds its own business, and it will sit on any fire it can see. The drawing is by somebody who was running.'],
  ['ROADS OF THE FOUR CORNERS', 'A stone road outlasts whoever paid for it. Three pages on the Great Stone Road, and a whole chapter complaining about the inns.'],
  ['AN ACCOUNT OF COINAGES', 'Cealdish money is good anywhere and Vintish money is good in Vintas. The author seems to have learned this in Vintas.'],
  ['NURSERY RHYMES, COLLECTED', 'Someone has gone through with a pencil and underlined every line about a blue flame. There are more of them than you would expect.'],
  ['PLANTS OF THE NORTHERN WOODS', 'Selas is a climbing flower that sulks if it is moved. The page for it has been cut out, neatly, with a very sharp knife.'],
  ['THE KEEPING OF LEDGERS', 'It is exactly as dull as it sounds. Four other people have taken it out this month, and all of them were scrivs.'],
];
export const SAYS = {
  scriv: [
    'Name in the ledger, please. No, the other ledger.',
    'Tomes is through there, for reading. Stacks is through there, for getting lost.',
    'No flame past this desk. No candle, no pipe, no torch. I will know.',
    'If you take a book down, leave it on a table. Do not put it back. You will put it back wrong.',
    'The stair at the far end of Stacks goes a long way down. Nobody asks me to fetch anything from there twice.',
    'How many books? They have been counting since before my grandmother was born. They are not close.',
    'A door with no handle? People do ask. I tell them we lend books, not doors.',
  ],
  reader: [
    'Shh.', 'I have read this page four times.', 'Admissions are in six days. Please go away.',
    'If you are looking for a seat, that one wobbles.', 'Is it still light out?', 'Somebody has written in this. It is better than the book.',
    'Do not tell me what day it is.', 'I came in for one fact. That was this morning.',
  ],
  shelver: [
    'Two catalogues ago this was all in order of colour.', 'Mind the ladder. It does not mind you.',
    'I shelve until my lamp starts to bother me, then I find my way back. Mostly.', 'This one belongs three floors away. They all do.',
  ],
};

/* ------------------------------------------------------------
   What the game does in here. `game.js` takes these on as its own.
   ------------------------------------------------------------ */
export const Archive = {
  /** A frame of it: doors on their hinges, people at their books, lamps. */
  updateArchive(dt) {
    const u = this.delveRoom.userData, p = this.p;
    for (const d of u.doors) d.tick(dt);
    lendLamps(u, p.x, p.y + 1.2, p.z);
    for (const rec of u.people) {
      const dx = p.x - rec.wx, dz = p.z - rec.wz;
      if (rec.look > 0) {
        rec.look -= dt;
        rec.gaze = Math.atan2(Math.sin(Math.atan2(dx, dz) - rec.heading), Math.cos(Math.atan2(dx, dz) - rec.heading));
      }
      // nobody poses for an empty room
      if (rec.posed && Math.hypot(dx, dz) > 45) continue;
      rec.posed = true;
      poseScholar(rec, this.time, dt);
    }
    const here = archiveRoom(p.x, p.z);
    if (here && here.name !== this._archiveRoom) {
      this._archiveRoom = here.name;
      if (here.name !== 'THE ARCHIVES') this.ui.toast(here.name);
    }
    // the stone doors stand open, and he is through them
    if (this._leaving && u.doors[0].ajar === 1) { this._leaving = false; this.exitDelve(); }
  },

  /** The one thing in reach that is nearest: a door, a person, a shelf. */
  archiveInteractions() {
    const u = this.delveRoom.userData, p = this.p, can = [];
    if (this._leaving) return;
    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
    /* What he faces counts for more than what is behind him. */
    const offer = (x, z, reach, label, run) => {
      const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
      if (d < reach) can.push({ d: d - (dx * fx + dz * fz) / (d || 1) * 0.8, label, run });
    };
    const [out, ...inner] = u.doors;
    offer(WAY_OUT.x, WAY_OUT.z, 2.4, 'GO OUT', () => {
      out.want = 1; out.way = -1; this._leaving = true; this.audio.sfx('door_stone');
    });
    for (const d of inner) {
      const name = d.label === 'WOOD' ? 'THE DOORS' : d.label;
      offer(d.x, d.z, 2.7, (d.open ? 'CLOSE  ·  ' : 'OPEN  ·  ') + name, () => { d.push(p.x, p.z); this.audio.sfx('door_oak'); });
    }
    offer(SIDE.x, SIDE.z, 2.3, this.f.under.open ? 'GO THROUGH  ·  BILLOWS' : 'A SMALL DOOR', () => {
      const node = this.propNodes.get(this.delveId);
      if (this.f.under.open && node) this.enterUnder(node, true);
      else { this.audio.sfx('error'); this.ui.toast('LOCKED, AND THERE IS WIND UNDER IT'); }
    });
    offer(PLATES.x, PLATES.z, 2.6, 'THE FOUR-PLATE DOOR', () => this.fourPlateDoor());
    for (const z of u.reading.spots) offer(u.reading.x, z, 2.1, 'TAKE DOWN A BOOK', () => {
      const i = this._volume = ((this._volume ?? Math.floor(Math.random() * VOLUMES.length)) + 1) % VOLUMES.length;
      this.ui.dialog(...VOLUMES[i]);
    });
    if (!this.ui.say) for (const rec of u.people) {
      offer(rec.wx, rec.wz, rec.role === 'scriv' ? 3.4 : 1.9, rec.role === 'reader' ? 'WHISPER' : 'TALK', () => {
        const pool = SAYS[rec.role];
        rec.said = ((rec.said ?? (rec.role === 'reader' ? rec.kind * 3 : -1)) + 1) % pool.length;
        rec.look = 5;
        this.ui.speech(rec, rec.role === 'reader' ? 'A STUDENT' : 'A SCRIV', pool[rec.said]);
      });
    }
    if (!can.length) return;
    const best = can.sort((a, b) => a.d - b.d)[0];
    this.ui.setPrompt(best.label, 'KeyE');
    if (this.input.hit('KeyE', 'Pad_a')) best.run();
  },
};
