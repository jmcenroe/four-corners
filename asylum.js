/* ============================================================
   ASYLUM — the inside of Haven, which the students call the Rookery

   One building's worth of rooms in one scene, laid out as numbers first:

     the hall        coloured glass, a vault, a floor like still water, a desk
     the stair       wide and white, up from the back of it
     the long hall   white, and a door every four metres
     the cross hall  at the end of that: one way to Whin, one to a corner
     room 247        padded all over, with a man on the floor of it
     past the corner a door made of copper, and the room it was made for

   He comes in at z = 0 facing -z, and it all lies ahead of him, as in the
   Archives. No two rooms are one above the other, so one height to a place
   is enough. The outside is `haven.js`. What the book says of each room and
   what it leaves open is in docs/interiors.md.

   The light is worked out once at each corner of each stone, by day and from
   the lamps apart; `amb` is turned down at night over the whole of it.
   ============================================================ */

import { solid } from './look.js';
import { Mason, L } from './masonry.js';
import { Fine, lampGlass } from './archives.js';
import { makePorter, makeEmmie, makeWhin, poseEnemy } from './actors.js';
import { poseOnFloor } from './indoors.js';

const THREE = window.THREE;
const PI = Math.PI;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;

/* ------------------------------------------------------------
   The plan. x0..x1 by z0..z1 are inside faces, `y` the floor.
   ------------------------------------------------------------ */
export const UP = 5;
export const HAVEN_ROOMS = {
  hall: { x0: -11, x1: 11, z0: -25.6, z1: 0, y: 0, high: 12, name: 'HAVEN' },
  long: { x0: -1.9, x1: 1.9, z0: -62.4, z1: -26.4, y: UP, high: 4.2, name: 'SECOND FLOOR' },
  spare: { x0: -8.7, x1: -2.7, z0: -36.8, z1: -30.6, y: UP, high: 3.6, name: 'AN EMPTY ROOM' },
  cross: { x0: -25.6, x1: 14, z0: -66, z1: -62.4, y: UP, high: 4.2, name: 'SECOND FLOOR' },
  whin: { x0: 14.8, x1: 21.4, z0: -67.6, z1: -60.8, y: UP, high: 3.9, name: 'ROOM 247' },
  turn: { x0: -25.6, x1: -22, z0: -62.4, z1: -50, y: UP, high: 4.2, name: 'PAST THE CORNER' },
  copper: { x0: -30.6, x1: -20.4, z0: -49.2, z1: -40, y: UP, high: 4.7, name: 'THE COPPER ROOM' },
};
const STAIR = { half: 2.6, foot: -12.6, top: -22, steps: 28 };
export const HAVEN_START = { x: 0, z: -2.6 };
export const HAVEN_OUT = { x: 0, z: -0.7 };
const DESK = { x: 5, z: -8.4 };
/** Doors along the long hall: [side, z, number]. The one with nobody in it stands open. */
export const HAVEN_DOORS = [];
for (let i = 0; i < 8; i++) for (const s of [-1, 1]) HAVEN_DOORS.push([s, -29.2 - 4.1 * i, 201 + i * 2 + (s > 0 ? 1 : 0)]);
const SPARE = 203;
const WHIN_DOOR = { x: 14.4, z: -64.2 }, COPPER_DOOR = { x: -23.8, z: -49.6 };
export const WHIN_AT = { x: 18.2, z: -66.95 };
const WINDOWS = [-41.9, -45.1], NEW_WALL = [-48.7, -46.7];         // in the west wall of the copper room, along z

/** The floor under a place. The stair is ridden along the noses of its steps. */
export function havenFloor(x, z, from, foot) {
  if (z <= STAIR.top) return UP;
  if (z >= STAIR.foot || Math.abs(x) > STAIR.half + 0.1) return 0;
  const t = (STAIR.foot - z) / (STAIR.foot - STAIR.top);
  return UP * (foot ? Math.ceil(t * STAIR.steps) / STAIR.steps : t);
}
export function havenRoom(x, z) {
  for (const r of Object.values(HAVEN_ROOMS)) if (x > r.x0 - 0.45 && x < r.x1 + 0.45 && z > r.z0 - 0.45 && z < r.z1 + 0.45) return r;
  return null;
}

/* ------------------------------------------------------------
   Pictures: marble, coloured glass, the numbers on the doors, and what is
   to be seen from a window. Each is painted once.
   ------------------------------------------------------------ */
const KEPT = new Map();
const picture = (name, w, h, paint, wrap) => {
  if (KEPT.has(name)) return KEPT.get(name);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  let s = 97;
  paint(c.getContext('2d'), () => (s = s * 16807 % 2147483647) / 2147483647);
  const t = new THREE.CanvasTexture(c);
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  KEPT.set(name, t);
  return t;
};
const TILE = 3;                              // metres to one picture of the floor: two squares by two
const marble = () => picture('marble', 512, 512, (x, rnd) => {
  for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    x.save(); x.beginPath(); x.rect(i * 256, j * 256, 256, 256); x.clip();
    x.fillStyle = (i + j) % 2 ? '#c9ccd0' : '#f1efea'; x.fillRect(i * 256, j * 256, 256, 256);
    for (let n = 0; n < 16; n++) {
      let a = i * 256 + rnd() * 256, b = j * 256 + rnd() * 256, d = 0.6 + rnd() * 0.6;
      x.strokeStyle = `rgba(${(i + j) % 2 ? '110,116,126' : '150,146,142'},${0.10 + rnd() * 0.22})`; x.lineWidth = 0.6 + rnd() * rnd() * 5;
      x.beginPath(); x.moveTo(a, b);
      for (let q = 0; q < 14; q++) { d += (rnd() - 0.5) * 0.9; a += Math.cos(d) * 22; b += Math.sin(d) * 22; x.lineTo(a, b); }
      x.stroke();
    }
    x.restore();
  }
  x.strokeStyle = 'rgba(96,94,92,.55)'; x.lineWidth = 2; x.strokeRect(0, 0, 256, 256); x.strokeRect(256, 256, 256, 256);
}, true);
const HUES = ['#4a6aa2', '#7d5aa0', '#c2964a', '#4a9480', '#b45c4a', '#86a8c8', '#d8c890'];
const stained = () => picture('stained', 512, 1024, (x, rnd) => {
  x.fillStyle = '#15161a'; x.fillRect(0, 0, 512, 1024);
  const pane = (pts, c) => { x.fillStyle = c; x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); x.fill(); x.strokeStyle = '#15161a'; x.lineWidth = 7; x.stroke(); };
  const W = 512 / 6, H = 1024 / 12;
  // a field of pale diamonds, a border of colour, and three roundels up the middle
  for (let j = -1; j < 13; j++) for (let i = -1; i < 7; i++) for (const o of [0, 0.5]) {
    const a = (i + o + 0.5) * W, b = (j + o + 0.5) * H;
    pane([[a, b - H / 2], [a + W / 2, b], [a, b + H / 2], [a - W / 2, b]], ['#dfe6e6', '#c8d8e0', '#e8e0c4', '#cfe0d4'][rnd() * 4 | 0]);
  }
  for (let j = 0; j < 16; j++) for (const e of [0, 1]) pane([[e * 456, j * 64], [e * 456 + 56, j * 64], [e * 456 + 56, j * 64 + 64], [e * 456, j * 64 + 64]], HUES[(j * 3 + e) % 5]);
  for (const [k, cy] of [200, 512, 824].entries()) for (const [r, n] of [[176, 16], [112, 8], [52, 8]]) for (let i = 0; i < n; i++) {
    const p = q => [256 + Math.cos(q) * r, cy + Math.sin(q) * r], a = i * 2 * PI / n;
    pane([[256, cy], p(a), p(a + PI / n), p(a + 2 * PI / n)], HUES[(i * 2 + k + (r > 150 ? 0 : r > 100 ? 3 : 5)) % HUES.length]);
  }
});
const NUMBERS = [...HAVEN_DOORS.map(d => d[2]), 247];
const numbers = () => picture('numbers', 1024, 256, x => {
  x.clearRect(0, 0, 1024, 256);
  x.font = '600 58px Georgia, "Times New Roman", serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#2c2a28';
  NUMBERS.forEach((n, i) => x.fillText(String(n), (i % 8 + 0.5) * 128, (Math.floor(i / 8) + 0.5) * 85));
});
const view = () => picture('view', 2048, 512, (x, rnd) => {
  const g = x.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#8fb4d8'); g.addColorStop(0.62, '#dbe6ea'); g.addColorStop(1, '#dbe6ea');
  x.fillStyle = g; x.fillRect(0, 0, 2048, 512);
  for (let i = 0; i < 60; i++) { const a = rnd() * 2048, b = 40 + rnd() * 190, r = 20 + rnd() * 60, c = x.createRadialGradient(a, b, 0, a, b, r); c.addColorStop(0, 'rgba(255,255,255,.35)'); c.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = c; x.fillRect(a - r, b - r, r * 2, r * 2); }
  for (const [y, tall, c] of [[372, 46, '#7d9890'], [404, 74, '#55745a'], [446, 104, '#3b5a3c']]) {
    x.fillStyle = c; x.fillRect(0, y, 2048, 512 - y);
    for (let a = -20; a < 2068; a += 5 + rnd() * 9) { const h = tall * (0.35 + rnd() * 0.65), w = 9 + rnd() * 15; x.beginPath(); x.ellipse(a, y + 6, w, h, 0, PI, 2 * PI); x.fill(); }
  }
});

/* ------------------------------------------------------------
   A door with one leaf, hinged at one end
   ------------------------------------------------------------ */
class Leaf {
  constructor(root, { x, y, z, yaw, w, h, label, draw }) {
    Object.assign(this, { x, y, z, yaw, w, h, label, ajar: 0, want: 0 });
    const g = this.g = new THREE.Group();
    this.hx = x - Math.cos(yaw) * w / 2; this.hz = z + Math.sin(yaw) * w / 2;
    g.position.set(this.hx, y, this.hz);
    draw(g, w, h);
    root.add(g);
    this.bars = [{ x: 0, z: 0, hw: w / 2, hd: 0.06, rot: 0, lo: y, hi: y + h, mesh: g }];
    this.lay();
  }
  get open() { return this.want > 0; }
  push() { this.want = this.want ? 0 : 1; }
  tick(dt) {
    if (this.ajar === this.want) return;
    this.ajar = this.want > this.ajar ? Math.min(1, this.ajar + dt / 1.1) : Math.max(0, this.ajar - dt / 1.1);
    this.lay();
  }
  lay() {
    const k = this.ajar, a = this.g.rotation.y = this.yaw - k * k * (3 - 2 * k) * 1.72, b = this.bars[0];
    b.x = this.hx + Math.cos(a) * this.w / 2; b.z = this.hz - Math.sin(a) * this.w / 2; b.rot = a;
  }
}
const part = (g, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
const cube = (w, h, d) => new THREE.BoxGeometry(w, h, d);

/* ------------------------------------------------------------
   The building
   ------------------------------------------------------------ */
const WHITE = 0xf6f4ee, WARM = 0xeee9de, SHADE = 0xdcdad4, GREY = 0xa6a4a0, OAK = 0x9a6f48, DARK = 0x5e442e, IRON = 0x4c4e52, COPPER = 0xb07048, BRASS = 0x9a7040;
const box = (x, z, hw, hd, lo, hi, rot = 0) => ({ x, z, hw, hd, rot, lo, hi });

export function makeAsylum() {
  const g = new THREE.Group(), bars = [], rounds = [], lamps = [], bulbs = [], glass = [], panes = [], doors = [], people = [], plates = [];
  /* Four heaps: the hall, what is marble in it, the halls upstairs, and the
     rooms off them. All but the last are drawn again upside down, under a floor that can be seen
     into, which is what a polished floor is. */
  const below = new Fine(400), veined = new Fine(400), above = new Fine(400), rooms = new Fine(400);
  let m = below;
  const R = HAVEN_ROOMS, T = 0.8;

  const day = (room, x, y, z, power, reach) => lamps.push({ room, x, y, z, power, reach, day: true });
  const onWall = (room, x, y, z, nx, nz, power = 0.5, reach = 8, r = 0.09) => {
    m.as('fine', () => {
      m.box(x + nx * 0.04, y - 0.1, z + nz * 0.04, nx ? 0.05 : 0.18, 0.4, nz ? 0.05 : 0.18, L.PLASTER, BRASS);
      m.box(x + nx * 0.15, y - 0.2, z + nz * 0.15, nx ? 0.2 : 0.045, 0.045, nz ? 0.2 : 0.045, L.PLASTER, BRASS);
      m.turned(x + nx * 0.25, y - 0.22, z + nz * 0.25, [[0.02, 0], [0.1, 0.03], [0.09, 0.07]], 10, L.PLASTER, BRASS);
    });
    lamps.push({ room, x: x + nx * 0.25, y, z: z + nz * 0.25, power, reach }); bulbs.push([x + nx * 0.25, y, z + nz * 0.25, r]);
  };

  /** A wall along x or z between two faces, with ways through it: [middle, width, height, sill]. */
  const wall = (along, a0, a1, b0, b1, y0, y1, ways = [], tint = WHITE, lay = L.PLASTER) => {
    const far = (b0 + b1) / 2, deep = b1 - b0;
    const lump = (p, q, lo, hi, solidToo) => {
      if (q - p < 0.01 || hi - lo < 0.01) return;
      const mid = (p + q) / 2, len = q - p;
      if (along === 'x') m.box(mid, (lo + hi) / 2, far, len, hi - lo, deep, lay, tint); else m.box(far, (lo + hi) / 2, mid, deep, hi - lo, len, lay, tint);
      if (solidToo) bars.push(along === 'x' ? box(mid, far, len / 2, deep / 2, lo, hi) : box(far, mid, deep / 2, len / 2, lo, hi));
    };
    let from = a0;
    for (const [at, w, h, sill = 0] of [...ways].sort((p, q) => p[0] - q[0])) {
      lump(from, at - w / 2, y0, y1, true);
      lump(at - w / 2, at + w / 2, y0 + sill + h, y1, false);
      if (sill) { lump(at - w / 2, at + w / 2, y0, y0 + sill, false); bars.push(along === 'x' ? box(at, far, w / 2, deep / 2, y0, y1) : box(far, at, deep / 2, w / 2, y0, y1)); }
      from = at + w / 2;
    }
    lump(from, a1, y0, y1, true);
  };
  /* Work on the face of a wall, standing in the room and looking at it. */
  const FACE = { n: 0, s: PI, w: PI / 2, e: -PI / 2 };
  const on = (side, x, y, z, fn) => m.at(x, y, z, FACE[side], fn);
  const out = (x, y, z) => [m.o[0] + x * m.c + z * m.s, m.o[1] + y, m.o[2] - x * m.s + z * m.c];
  /** The round head of a window or a doorway, `w` wide, springing from `y`. */
  const head = (x, y, w, thick, deep, tint, lay = L.PLASTER) => {
    const n = 10, r = w / 2 + thick / 2;
    for (let i = 0; i < n; i++) { const a = PI * i / n, b = PI * (i + 1) / n; m.brace(x + Math.cos(a) * r, y + Math.sin(a) * r, x + Math.cos(b) * r, y + Math.sin(b) * r, 0, thick, deep, lay, tint); }
  };
  /** Glass laid on a wall, with a round head. `list` says which sort. */
  const light = (list, x, y, w, h) => {
    const r = w / 2, foot = h - r, P = (a, b) => [...out(x + a, y + b, 0.05), a / w + 0.5, b / h];
    const tri = (...p) => p.forEach(q => list.push(q));
    tri(P(-r, 0), P(r, 0), P(r, foot), P(-r, 0), P(r, foot), P(-r, foot));
    for (let i = 0; i < 12; i++) { const c = k => P(Math.cos(PI * k / 12) * r, foot + Math.sin(PI * k / 12) * r); tri(P(0, foot), c(i), c(i + 1)); }
    m.as('trim', () => {
      for (const q of [-1, 1]) m.box(x + q * (r + 0.11), y + foot / 2, 0.08, 0.22, foot, 0.2, L.PLASTER, WHITE, { skip: 'b' });
      head(x, y + foot, w, 0.22, 0.18, WHITE);
      m.box(x, y - 0.09, 0.14, w + 0.7, 0.18, 0.32, L.PLASTER, WHITE, { skip: 'b' });
    });
    m.as('fine', () => { m.box(x, y + h / 2, 0.07, 0.05, h, 0.05, L.IRON, IRON, { skip: 'bud' }); for (let k = 1; k < h / 1.1; k++) m.box(x, y + k * 1.1, 0.07, w, 0.04, 0.04, L.IRON, IRON, { skip: 'blr' }); });
  };
  /** A skirting along the foot of a wall and a moulding along the top. */
  const trims = (x, y, z, side, w, high, gaps = []) => on(side, x, y, z, () => m.as('trim', () => {
    if (high) m.box(0, high - 0.12, 0.09, w, 0.24, 0.18, L.PLASTER, WHITE, { skip: 'blr' });
    let from = -w / 2;
    for (const [at, gw] of [...gaps, [w / 2 + 9, 18]]) { const to = at - gw / 2; if (to - from > 0.05) m.box((from + to) / 2, 0.11, 0.03, to - from, 0.22, 0.06, L.PLASTER, SHADE, { skip: 'bd' }); from = at + gw / 2; }
  }));

  /* ================ the hall ================ */
  const H = R.hall, SPRING = 7.6, NAVE = 7.2, BAYS = [-3.6, -9.2, -14.8, -20.4];
  wall('x', -11.8, 11.8, 0, T, 0, 12.4); wall('x', -11.8, 11.8, -26.4, -25.6, 0, 12.4, [[0, 2.8, 3.1 + UP]]);
  m.box(0, UP / 2 - 0.1, -26, 2.8, UP - 0.2, 0.8, L.PLASTER, WHITE, { skip: 'dlr' });
  wall('z', -26.4, T, -11.8, -11, 0, 9); wall('z', -26.4, T, 11, 11.8, 0, 9);
  // a vault down the middle, and a lower one over each side
  const vault = (cx, half, y, rise, n, z0, z1, tint) => {
    const P = (i, z) => { const a = PI * i / n; return [cx + Math.cos(a) * half, y + Math.sin(a) * rise, z]; };
    for (let i = 0; i < n; i++) m.quad(P(i, z0), P(i, z1), P(i + 1, z1), P(i + 1, z0), L.PLASTER, tint);
  };
  const rib = (cx, half, y, rise, n, z, w = 0.42) => m.as('trim', () => {
    const P = (i, k, e) => { const a = PI * i / n; return [cx + Math.cos(a) * (half - k), y + Math.sin(a) * (rise - k), z + e]; }, q = 0.2, e = w / 2;
    for (let i = 0; i < n; i++) {
      m.quad(P(i, q, -e), P(i, q, e), P(i + 1, q, e), P(i + 1, q, -e), L.PLASTER, WHITE);
      m.quad(P(i, q, e), P(i, 0, e), P(i + 1, 0, e), P(i + 1, q, e), L.PLASTER, WARM); m.quad(P(i, 0, -e), P(i, q, -e), P(i + 1, q, -e), P(i + 1, 0, -e), L.PLASTER, WARM);
    }
  });
  vault(0, NAVE, SPRING, 4.2, 14, H.z0, H.z1, WARM);
  for (const s of [-1, 1]) {
    vault(s * 9.1, 1.9, SPRING, 0.85, 6, H.z0, H.z1, WARM);
    m.box(s * NAVE, SPRING - 0.3, (H.z0 + H.z1) / 2, 0.7, 0.6, -H.z0, L.PLASTER, WHITE, { skip: 'fb' });
    m.as('trim', () => m.box(s * NAVE, SPRING - 0.64, (H.z0 + H.z1) / 2, 0.86, 0.1, -H.z0, L.PLASTER, WHITE, { skip: 'fb' }));
    for (const z of BAYS) {
      rib(s * 9.1, 1.9, SPRING, 0.85, 6, z);
      veined.turned(s * NAVE, 0, z, [[0.62, 0], [0.62, 0.24], [0.5, 0.36], [0.54, 0.46], [0.42, 0.58], [0.40, 3.4], [0.36, 6.3], [0.44, 6.44], [0.4, 6.52], [0.6, 6.86], [0.6, 6.98]], 18, L.PLASTER, WHITE);
      rounds.push([s * NAVE, z, 0.56]);
    }
  }
  for (const z of BAYS) rib(0, NAVE, SPRING, 4.2, 14, z);
  // the front: the great window over the door, and one in each side aisle
  on('s', 0, 0, 0, () => {
    light(glass, 0, 4.7, 3.6, 5.6);
    for (const q of [-1, 1]) light(glass, q * 9.1, 2.4, 1.7, 4.4);
    // the door from inside: two thick leaves, and the lock is on the other face
    m.box(0, 1.65, 0.08, 2.7, 3.3, 0.16, L.PLANK, 0x6e4a30, { skip: 'bd' });
    m.as('trim', () => {
      for (const q of [-1, 1]) m.box(q * 1.55, 1.75, 0.14, 0.4, 3.5, 0.28, L.PLASTER, WHITE, { skip: 'bd' });
      m.box(0, 3.62, 0.17, 3.9, 0.44, 0.34, L.PLASTER, WHITE, { skip: 'b' }); m.box(0, 1.65, 0.17, 0.07, 3.3, 0.05, L.BEAM, DARK, { skip: 'b' });
      for (const y of [0.55, 1.65, 2.75]) m.box(0, y, 0.18, 2.6, 0.12, 0.03, L.IRON, IRON, { skip: 'b' });
    });
  });
  for (const s of ['w', 'e']) on(s, s === 'w' ? H.x0 : H.x1, 0, 0, () => { for (const z of [-6.4, -12, -17.6]) light(glass, s === 'w' ? -z : z, 2.6, 1.7, 4.2); });
  day(H, 0, 7.4, -1.4, 1.1, 17); for (const s of [-1, 1]) { day(H, s * 9, 4.6, -1.6, 0.6, 9); for (const z of [-6.4, -12, -17.6]) day(H, s * 9.8, 5, z, 0.55, 10); }
  day(H, 0, 9.4, -15, 0.7, 14); day(H, 0, 9, -23.4, 0.7, 11);
  // the way up, white, and wide enough for five
  m = veined;
  const rise = UP / STAIR.steps, run = (STAIR.foot - STAIR.top) / STAIR.steps;
  for (let i = 0; i < STAIR.steps; i++) {
    const z = STAIR.foot - run * i, y = rise * (i + 1);
    m.box(0, y / 2, z - run / 2, STAIR.half * 2, y, run, L.PLASTER, 0xe9e7e2, { skip: 'dlrub' });
    m.box(0, y - 0.03, z - run / 2 + 0.02, STAIR.half * 2 + 0.1, 0.06, run + 0.05, L.PLASTER, WHITE, { skip: 'db' });
  }
  for (const s of [-1, 1]) {
    const x = s * (STAIR.half + 0.14), q = [[x + s * 0.14, 0, STAIR.foot + 0.1], [x + s * 0.14, 0, STAIR.top], [x + s * 0.14, UP + 0.1, STAIR.top], [x + s * 0.14, 0.15, STAIR.foot + 0.1]];
    m.quad(...(s > 0 ? q : [q[1], q[0], q[3], q[2]]), L.PLASTER, WARM);
    const slope = Math.atan2(UP, STAIR.foot - STAIR.top), len = Math.hypot(UP, STAIR.foot - STAIR.top);
    m.box(x, UP / 2 + 0.14, (STAIR.foot + STAIR.top) / 2, 0.34, 0.24, len, L.PLASTER, WHITE, { tip: slope });
    m.as('trim', () => m.box(x, UP / 2 + 1.06, (STAIR.foot + STAIR.top) / 2, 0.26, 0.13, len, L.PLASTER, WHITE, { tip: slope }));
    m.as('fine', () => { for (let i = 0; i < STAIR.steps; i++) m.turned(x, rise * (i + 0.5) + 0.12, STAIR.foot - run * (i + 0.5), [[0.07, 0], [0.1, 0.16], [0.09, 0.3], [0.045, 0.62], [0.08, 0.86]], 8, L.PLASTER, WHITE); });
    m.turned(x, 0, STAIR.foot + 0.3, [[0.3, 0], [0.3, 0.2], [0.23, 0.3], [0.23, 1.15], [0.31, 1.25], [0.31, 1.35], [0.14, 1.42], [0.2, 1.56], [0.16, 1.74], [0.001, 1.8]], 14, L.PLASTER, WHITE);
    rounds.push([x, STAIR.foot + 0.3, 0.3]);
    bars.push(box(x, (STAIR.foot + STAIR.top) / 2, 0.17, (STAIR.foot - STAIR.top) / 2, 0, UP + 1));
    // the edge of the landing, either side of the head of it
    const mid = s * (STAIR.half + H.x1) / 2, w = H.x1 - STAIR.half;
    m.box(mid, UP / 2, STAIR.top - 0.15, w, UP, 0.3, L.PLASTER, WARM, { skip: 'dlrbu' });
    m.as('trim', () => { m.box(mid, UP - 0.06, STAIR.top - 0.06, w, 0.32, 0.34, L.PLASTER, WHITE, { skip: 'lr' }); m.box(mid, UP + 0.98, STAIR.top - 0.1, w, 0.13, 0.26, L.PLASTER, WHITE, { skip: 'lr' }); });
    m.as('fine', () => { for (let i = 0; i < 22; i++) m.turned(mid + ((i + 0.5) / 22 - 0.5) * w, UP + 0.1, STAIR.top - 0.1, [[0.07, 0], [0.1, 0.14], [0.09, 0.28], [0.045, 0.58], [0.08, 0.84]], 8, L.PLASTER, WHITE); });
    bars.push(box(mid, STAIR.top - 0.1, w / 2, 0.2, 0, UP + 1));
  }
  m = below;
  on('n', 0, UP, H.z0, () => m.as('trim', () => { for (const q of [-1, 1]) m.box(q * 1.58, 1.55, 0.1, 0.36, 3.1, 0.24, L.PLASTER, WHITE, { skip: 'bd' }); m.box(0, 3.3, 0.12, 3.9, 0.4, 0.3, L.PLASTER, WHITE, { skip: 'b' }); }));
  for (const s of [-1, 1]) { onWall(H, s * 2.6, UP + 2.2, H.z0, 0, 1, 0.5, 8); onWall(H, s * 2.4, 2.3, 0, 0, -1, 0.5, 8); for (const z of BAYS.slice(0, 3)) onWall(H, s * 11, 2.3, z, -s, 0, 0.4, 7); }
  /* The desk, a big one, with a ledger open on it and a case of them behind. */
  m.at(DESK.x, 0, DESK.z, 0, () => {
    m.box(0, 1.02, 0, 3.6, 0.09, 1.1, L.PLANK, OAK); m.box(0, 0.49, 0.36, 3.4, 0.98, 0.08, L.PLANK, DARK, { skip: 'd' });
    for (const q of [-1, 1]) m.box(q * 1.42, 0.49, -0.06, 0.6, 0.98, 0.86, L.PLANK, DARK, { skip: 'd' });
    m.as('trim', () => { for (let i = -2; i <= 2; i++) m.box(i * 0.66, 0.54, 0.41, 0.52, 0.66, 0.03, L.PLANK, OAK); m.box(0, 0.08, 0.41, 3.5, 0.16, 0.06, L.PLANK, OAK); });
    m.as('fine', () => {
      m.at(-0.1, 1.07, -0.08, PI + 0.08, () => { m.box(0, 0.012, 0, 0.8, 0.024, 0.5, L.CLOTH, 0x3a4a3e); for (const q of [-1, 1]) m.box(q * 0.19, 0.045, 0, 0.36, 0.04, 0.46, L.PLASTER, 0xf0e8d2, { lean: q * 0.06 }); });
      m.turned(0.62, 1.065, 0.1, [[0.05, 0], [0.055, 0.05], [0.03, 0.08]], 10, L.IRON, 0x2a3040);
      m.box(-1.2, 1.11, -0.1, 0.3, 0.09, 0.4, L.CLOTH, 0x6a3a2a, { yaw: 0.2 });
      m.turned(1.3, 1.065, 0, [[0.13, 0], [0.12, 0.05], [0.035, 0.08], [0.035, 0.26]], 12, L.PLASTER, BRASS);
    });
  });
  lamps.push({ room: H, x: DESK.x + 1.3, y: 1.5, z: DESK.z, power: 0.4, reach: 5 }); bulbs.push([DESK.x + 1.3, 1.52, DESK.z, 0.09]);
  bars.push(box(DESK.x, DESK.z, 1.8, 0.56, 0, 1.1));
  const shelf = (x, y, z, side, w, rows, full) => on(side, x, y, z, () => {
    const h = rows * 0.44 + 0.1;
    for (const q of [-1, 1]) m.box(q * (w / 2 - 0.03), h / 2, 0.2, 0.06, h, 0.4, L.PLANK, OAK, { skip: 'd' });
    m.box(0, h / 2, 0.02, w, h, 0.04, L.PLANK, DARK); m.box(0, h, 0.2, w + 0.08, 0.06, 0.44, L.PLANK, OAK);
    m.as('trim', () => { for (let i = 0; i < rows; i++) m.box(0, 0.06 + i * 0.44, 0.2, w - 0.1, 0.05, 0.36, L.PLANK, OAK, { skip: 'lrb' }); });
    if (full) m.as('fine', () => { for (let i = 0; i < rows; i++) for (let a = -w / 2 + 0.12, n = i; a < w / 2 - 0.14; n++) { const t = 0.07 + (n * 7 % 5) * 0.012; m.box(a + t / 2, 0.085 + i * 0.44 + 0.16, 0.2, t, 0.32 - (n * 3 % 4) * 0.015, 0.26, L.CLOTH, [0x3a4a3e, 0x6a3a2a, 0x3c465a, 0x5e5236][n * 5 % 4], { skip: 'bd' }); a += t + 0.008; } });
  });
  shelf(DESK.x, 0, -11.9, 'n', 2.7, 4, true); bars.push(box(DESK.x, -11.7, 1.4, 0.24, 0, 1.9));
  m.box(DESK.x, 0.93, -11.94, 2.7, 1.86, 0.05, L.PLANK, DARK, { skip: 'dlrf' });
  const bench = (x, y, z, side, w) => { on(side, x, y, z, () => { m.box(0, 0.46, 0.24, w, 0.07, 0.42, L.PLANK, OAK); m.as('trim', () => { for (const q of [-1, 1]) m.box(q * (w / 2 - 0.2), 0.21, 0.24, 0.08, 0.42, 0.34, L.PLANK, DARK, { skip: 'ud' }); }); }); const e = FACE[side], c = [x + Math.sin(e) * 0.24, z + Math.cos(e) * 0.24], flat = Math.abs(Math.sin(e)) > 0.5; bars.push(box(...c, flat ? 0.22 : w / 2, flat ? w / 2 : 0.22, y, y + 0.5)); };
  for (const s of [-1, 1]) bench(s * 11, 0, -9.2, s < 0 ? 'w' : 'e', 2.4);
  // clipped trees in pots, which are the only things in here that move
  for (const [x, z] of [[-4.6, -13.2], [-9.6, -20.6], [9.6, -20.6], [-3.4, -1.3], [3.4, -1.3]]) {
    m.turned(x, 0, z, [[0.24, 0], [0.34, 0.1], [0.36, 0.5], [0.42, 0.56], [0.42, 0.64]], 14, L.PLASTER, 0xd8d0c0, { lid: L.EARTH, lidTint: 0x5a4630 });
    m.as('fine', () => m.turned(x, 0.6, z, [[0.035, 0], [0.028, 0.75]], 7, L.BEAM, 0x6a5238));
    for (let i = 0; i < 34; i++) { const a = i * 2.4, u = 1 - 2 * (i + 0.5) / 34, r = Math.sqrt(1 - u * u); m.card(x + Math.cos(a) * r * 0.3, 1.62 + u * 0.32, z + Math.sin(a) * r * 0.3, 0.42, 0.42, PI / 2 - a, u * 0.9, i % 3 ? 0x4c6e3a : 0x3e5f34, 0.85 + u * 0.2, [Math.cos(a) * r, u, Math.sin(a) * r]); }
    rounds.push([x, z, 0.42]);
  }
  for (const s of ['w', 'e']) trims(s === 'w' ? H.x0 : H.x1, 0, STAIR.top / 2, s, -STAIR.top, 0);

  /* ================ upstairs: the long hall, and the one across the end ================ */
  m = above;
  const N = R.long, C = R.cross, Q = R.turn, top = UP + N.high;
  wall('z', N.z0, N.z1, N.x1, N.x1 + T, UP, top); wall('z', N.z0, N.z1, N.x0 - T, N.x0, UP, top, [[HAVEN_DOORS.find(d => d[2] === SPARE)[1], 1.2, 2.35]]);
  wall('x', N.x1 + T, C.x1 + T, C.z1, C.z1 + T, UP, top); wall('x', Q.x1, N.x0 - T, C.z1, C.z1 + T, UP, top);
  wall('x', C.x0 - T, C.x1 + T, C.z0 - T, C.z0, UP, top);
  wall('z', C.z0, C.z1, C.x1, C.x1 + T, UP, top, [[WHIN_DOOR.z, 1.3, 2.35]]);
  wall('z', C.z0, Q.z1, Q.x0 - T, Q.x0, UP, top); wall('z', C.z1 + T, Q.z1, Q.x1, Q.x1 + T, UP, top);
  /* A shallow vault over each, and a rib every eight metres. */
  const barrel = (along, mid, half, a0, a1) => {
    const n = 6, P = (i, q) => { const a = PI * i / n, c = mid + Math.cos(a) * half, y = top - 0.75 + Math.sin(a) * 0.72; return along === 'z' ? [c, y, q] : [q, y, -c]; };
    for (let i = 0; i < n; i++) m.quad(P(i, a0), P(i, a1), P(i + 1, a1), P(i + 1, a0), L.PLASTER, WHITE);
  };
  barrel('z', 0, 1.9, N.z0 - 0.4, N.z1); barrel('z', (Q.x0 + Q.x1) / 2, 1.8, C.z1 - 0.4, Q.z1);
  barrel('x', -(C.z0 + C.z1) / 2, 1.8, C.x0, C.x1);
  // and what stands over the lower vault where a higher one runs into it
  m.box(0, top - 0.35, N.z0 - 0.42, 3.8, 0.9, 0.04, L.PLASTER, WHITE, { skip: 'b' }); m.box((Q.x0 + Q.x1) / 2, top - 0.35, C.z1 - 0.42, 3.6, 0.9, 0.04, L.PLASTER, WHITE, { skip: 'b' });
  for (let z = -30.2; z > N.z0; z -= 8.2) rib(0, 1.9, top - 0.75, 0.72, 6, z - 1.05, 0.3);
  const sides = { long: HAVEN_DOORS.map(([s, z]) => [s, z]) };
  for (const s of [-1, 1]) {
    const w = N.z1 - N.z0, mid = (N.z0 + N.z1) / 2, gaps = sides.long.filter(d => d[0] === s).map(d => [(d[1] - mid) * s, 1.4]).sort((a, b) => a[0] - b[0]);
    trims(s * 1.9, UP, mid, s < 0 ? 'w' : 'e', w, 3.5, gaps);
  }
  trims((C.x0 + C.x1) / 2, UP, C.z0, 'n', C.x1 - C.x0, 3.5);
  trims((N.x1 + C.x1) / 2, UP, C.z1, 's', C.x1 - N.x1, 3.5); trims((Q.x1 + N.x0) / 2, UP, C.z1, 's', N.x0 - Q.x1, 3.5);
  trims(Q.x0, UP, (C.z0 + Q.z1) / 2, 'w', Q.z1 - C.z0, 3.5); trims(Q.x1, UP, (C.z1 + Q.z1) / 2, 'e', Q.z1 - C.z1, 3.5);
  /* A door like all the others: pale wood, a panel at the height of a man's
     eyes, a bolt on this side of it, and a number. */
  const facing = (w, h) => m.as('trim', () => { for (const q of [-1, 1]) m.box(q * (w / 2 + 0.09), h / 2, 0.05, 0.18, h, 0.14, L.PLASTER, WHITE, { skip: 'bd' }); m.box(0, h + 0.1, 0.06, w + 0.44, 0.2, 0.17, L.PLASTER, WHITE, { skip: 'b' }); });
  const plate = n => {                       // beside the door, white on brass and small
    const i = NUMBERS.indexOf(n), u0 = i % 8 / 8, v1 = 1 - Math.floor(i / 8) * 85 / 256, v0 = v1 - 85 / 256;
    m.as('fine', () => m.box(0.98, 1.72, 0.02, 0.34, 0.2, 0.03, L.PLASTER, 0xd8b878, { skip: 'b' }));
    const p = (a, b, u, v) => [...out(0.98 + a, 1.72 + b, 0.04), u, v];
    plates.push(p(-0.17, -0.1, u0, v0), p(0.17, -0.1, u0 + 0.125, v0), p(0.17, 0.1, u0 + 0.125, v1), p(-0.17, -0.1, u0, v0), p(0.17, 0.1, u0 + 0.125, v1), p(-0.17, 0.1, u0, v1));
  };
  for (const [s, z, n] of HAVEN_DOORS) on(s < 0 ? 'w' : 'e', s * 1.9, UP, z, () => {
    facing(1.2, 2.35); plate(n);
    if (n === SPARE) return;
    m.box(0, 1.17, 0.02, 1.2, 2.34, 0.08, L.PLANK, 0xb08a60, { skip: 'bd' });
    m.as('trim', () => {
      m.box(0, 1.62, 0.07, 0.46, 0.2, 0.03, L.IRON, IRON, { skip: 'b' }); m.box(0, 1.62, 0.09, 0.36, 0.12, 0.03, L.IRON, 0x7a7c80, { skip: 'b' });
      m.box(-0.42, 1.12, 0.09, 0.34, 0.07, 0.05, L.IRON, IRON, { skip: 'b' }); m.box(-0.5, 0.98, 0.09, 0.05, 0.16, 0.08, L.PLASTER, BRASS);
      for (const y of [0.3, 2.05]) m.box(0.2, y, 0.07, 0.8, 0.07, 0.02, L.IRON, IRON, { skip: 'b' });
    });
  });
  HAVEN_DOORS.forEach(([s, z], i) => { if ((i >> 1) % 2 === (s > 0 ? 1 : 0) && z > -56) onWall(N, s * 1.9, UP + 2.35, z - 2.05, -s, 0, 0.42, 7); });
  onWall(C, 8, UP + 2.35, C.z0, 0, 1, 0.42, 7); onWall(C, -9, UP + 2.35, C.z0, 0, 1, 0.42, 7); onWall(C, -18, UP + 2.35, C.z1, 0, -1, 0.42, 7);
  onWall(Q, Q.x0, UP + 2.35, -56, 1, 0, 0.42, 7);
  // tall windows at the ends of things
  on('n', 0, UP, C.z0, () => light(panes, 0, 0.8, 1.6, 2.6)); on('n', Q.x0 + 1.8, UP, C.z0, () => light(panes, 0, 0.8, 1.5, 2.5)); on('n', 5, UP, C.z0, () => light(panes, 0, 0.8, 1.3, 2.4));
  on('n', -13.5, UP, C.z0, () => light(panes, 0, 0.8, 1.3, 2.4));
  for (const x of [0, Q.x0 + 1.8, 5, -13.5]) day(C, x, UP + 2.2, C.z0 + 0.9, 0.75, 9);
  day(N, 0, UP + 2.4, N.z0 + 0.6, 0.7, 13); day(N, 0, UP + 2.2, N.z1 - 0.4, 0.6, 10); for (const z of [-34, -42, -50]) day(N, 0, UP + 3.0, z, 0.32, 7);
  day(Q, Q.x0 + 1.8, UP + 2.6, C.z1, 0.5, 11);
  bench(N.x1, UP, -44.0 - 2.05 + 0.35, 'e', 1.3);
  // a trolley with folded linen on it, left by the wall
  m.at(-1.4, UP, -51.85, PI / 2, () => { m.box(0, 0.78, 0, 1.1, 0.05, 0.6, L.PLANK, 0xc8b898); m.box(0, 0.3, 0, 1.1, 0.05, 0.6, L.PLANK, 0xc8b898); m.as('fine', () => { for (const a of [-0.5, 0.5]) for (const b of [-0.25, 0.25]) m.box(a, 0.42, b, 0.04, 0.8, 0.04, L.IRON, IRON); for (let i = 0; i < 4; i++) for (const q of [-0.26, 0.26]) m.box(q, 0.84 + i * 0.07, 0, 0.44, 0.06, 0.42, L.CLOTH, i % 2 ? 0xf2f0ea : 0xe4e6e8); }); });
  bars.push(box(-1.5, -51.85, 0.3, 0.55, UP, UP + 1.1));

  /* ================ the rooms ================ */
  m = rooms;
  const room = (r, tint, floorLay, floorTint, lay = L.PLASTER) => {
    const x = (r.x0 + r.x1) / 2, z = (r.z0 + r.z1) / 2, w = r.x1 - r.x0, d = r.z1 - r.z0;
    m.quad([r.x0, r.y, r.z1], [r.x1, r.y, r.z1], [r.x1, r.y, r.z0], [r.x0, r.y, r.z0], floorLay, floorTint);
    m.box(x, r.y + r.high + 0.2, z, w + 0.2, 0.4, d + 0.2, lay, tint, { skip: 'ulrfb' });
  };
  const bed = (x, y, z, yaw, w, len, posts, sheet = 0xf2f0ea) => m.at(x, y, z, yaw, () => {
    m.box(0, 0.32, 0, w, 0.16, len, L.PLANK, DARK); for (const a of [-1, 1]) for (const b of [-1, 1]) m.box(a * (w / 2 - 0.05), (posts || (b < 0 ? 0.95 : 0.6)) / 2, b * (len / 2 - 0.05), 0.1, posts || (b < 0 ? 0.95 : 0.6), 0.1, L.BEAM, DARK, { skip: 'd' });
    m.box(0, posts ? 0.8 : 0.66, -len / 2 + 0.05, w - 0.1, posts ? 0.9 : 0.5, 0.06, L.PLANK, OAK);
    m.box(0, 0.5, 0.02, w - 0.1, 0.22, len - 0.14, L.CLOTH, sheet); m.box(0, 0.66, -len / 2 + 0.36, w * 0.66, 0.14, 0.38, L.CLOTH, 0xfbfaf6);
  });
  const chairAt = (x, y, z, yaw, cloth = 0x8a4a3a) => { m.at(x, y, z, yaw, () => m.as('trim', () => chair((a, b, c, w, h, d, t) => m.box(a, b, c, w, h, d, t === 'cloth' ? L.CLOTH : L.PLANK, t === 'cloth' ? cloth : OAK)))); rounds.push([x, z, 0.27]); };

  /* One that nobody is in: made up, and the straps hanging. */
  const S = R.spare;
  wall('x', S.x0 - T, S.x1, S.z0 - T, S.z0, UP, UP + S.high); wall('x', S.x0 - T, S.x1, S.z1, S.z1 + T, UP, UP + S.high); wall('z', S.z0, S.z1, S.x0 - T, S.x0, UP, UP + S.high);
  room(S, WHITE, L.PLANK, 0xb89a74);
  const SPARE_Z = HAVEN_DOORS.find(d => d[2] === SPARE)[1];
  m.quad([S.x1, UP + 0.004, SPARE_Z + 0.6], [N.x0, UP + 0.004, SPARE_Z + 0.6], [N.x0, UP + 0.004, SPARE_Z - 0.6], [S.x1, UP + 0.004, SPARE_Z - 0.6], L.PLANK, 0xb89a74);
  bed(S.x0 + 1.2, UP, S.z0 + 1.2, 0, 1.1, 2.1); bars.push(box(S.x0 + 1.2, S.z0 + 1.2, 0.55, 1.05, UP, UP + 0.7));
  m.at(S.x0 + 1.2, UP, S.z0 + 1.2, 0, () => m.as('fine', () => { for (const z of [-0.45, 0.1, 0.7]) for (const q of [-1, 1]) { m.box(q * 0.57, 0.36, z, 0.025, 0.5, 0.09, L.CLOTH, 0x6a4a30); m.box(q * 0.57, 0.13, z, 0.04, 0.07, 0.11, L.PLASTER, BRASS); } }));
  on('w', S.x0, UP, -33.7, () => light(panes, 0, 1.1, 1.2, 1.9)); day(S, S.x0 + 0.9, UP + 2.2, -33.7, 1.2, 8);
  m.at(S.x0 + 0.5, UP, S.z1 - 0.8, PI / 2, () => { m.box(0, 0.74, 0, 0.9, 0.05, 0.55, L.PLANK, OAK); m.as('trim', () => { for (const q of [-1, 1]) m.box(q * 0.38, 0.36, 0, 0.06, 0.72, 0.45, L.PLANK, DARK, { skip: 'ud' }); }); m.as('fine', () => { m.turned(0.15, 0.765, 0, [[0.1, 0], [0.17, 0.08], [0.18, 0.1]], 14, L.PLASTER, 0xe8ecee); m.turned(-0.2, 0.765, 0.04, [[0.06, 0], [0.09, 0.1], [0.05, 0.2], [0.06, 0.25]], 12, L.PLASTER, 0xe8ecee); }); });
  bars.push(box(S.x0 + 0.5, S.z1 - 0.8, 0.28, 0.45, UP, UP + 0.8)); chairAt(S.x0 + 2.4, UP, S.z1 - 1.0, 2.6);
  m.at(S.x1 - 0.05, UP, SPARE_Z - 0.62, PI + 0.12, () => { m.box(0.58, 1.17, 0, 1.16, 2.32, 0.07, L.PLANK, 0xb08a60); m.as('trim', () => { for (const q of [-1, 1]) m.box(0.58, 1.62, q * 0.045, 0.46, 0.2, 0.03, L.IRON, IRON); }); });
  bars.push(box(S.x1 - 0.62, SPARE_Z - 0.56, 0.58, 0.07, UP, UP + 2.4, 0.12));

  /* Room 247. Every face of it padded, floor and roof as well, so that what
     comes in from the hall comes in as nothing. */
  const W = R.whin;
  wall('x', W.x0 - T, W.x1 + T, W.z0 - T, W.z0, UP, UP + W.high); wall('x', W.x0 - T, W.x1 + T, W.z1, W.z1 + T, UP, UP + W.high); wall('z', W.z0, W.z1, W.x1, W.x1 + T, UP, UP + W.high);
  wall('z', W.z0, C.z0 - T, W.x0 - T, W.x0, UP, UP + W.high); wall('z', C.z1 + T, W.z1, W.x0 - T, W.x0, UP, UP + W.high);
  m.quad([W.x0 - T, UP + 0.004, WHIN_DOOR.z + 0.65], [W.x0, UP + 0.004, WHIN_DOOR.z + 0.65], [W.x0, UP + 0.004, WHIN_DOOR.z - 0.65], [W.x0 - T, UP + 0.004, WHIN_DOOR.z - 0.65], L.PLASTER, SHADE);
  /* `o` is one corner, `u` and `v` its edges; it swells toward u x v. */
  const quilt = (o, u, v, deep = 0.11) => {
    const lu = Math.hypot(...u), lv = Math.hypot(...v), nu = Math.max(1, Math.round(lu / 0.8)), nv = Math.max(1, Math.round(lv / 0.8)), K = 4, P = [];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]].map(q => q / lu / lv), swell = (i, j) => Math.sqrt(Math.abs(Math.sin(PI * i / K) * Math.sin(PI * j / K)));
    for (let i = 0; i <= nu * K; i++) { const row = []; for (let j = 0; j <= nv * K; j++) { const h = 0.03 + deep * swell(i, j); row.push([0, 1, 2].map(k => o[k] + u[k] * i / nu / K + v[k] * j / nv / K + n[k] * h)); } P.push(row); }
    m.skin(P, L.CLOTH, 0xfaf8f2, { sh: (i, j) => 0.74 + 0.26 * swell(i, j) });
    m.as('fine', () => { for (let i = 1; i < nu; i++) for (let j = 1; j < nv; j++) { const c = [0, 1, 2].map(k => o[k] + u[k] * i / nu + v[k] * j / nv + n[k] * 0.04); m.box(...c, 0.02, 0.02, 0.02, L.CLOTH, 0xc8c4ba); } });
  };
  const wx = W.x1 - W.x0, wz = W.z1 - W.z0, wh = W.high, dz0 = WHIN_DOOR.z - 0.65, dz1 = WHIN_DOOR.z + 0.65;
  quilt([W.x0, UP, W.z1], [wx, 0, 0], [0, 0, -wz], 0.04); quilt([W.x0, UP + wh, W.z0], [wx, 0, 0], [0, 0, wz]);
  quilt([W.x0, UP, W.z0], [wx, 0, 0], [0, wh, 0]); quilt([W.x1, UP, W.z1], [-wx, 0, 0], [0, wh, 0]); quilt([W.x1, UP, W.z0], [0, 0, wz], [0, wh, 0]);
  quilt([W.x0, UP, W.z1], [0, 0, dz1 - W.z1], [0, wh, 0]); quilt([W.x0, UP, dz0], [0, 0, W.z0 - dz0], [0, wh, 0]); quilt([W.x0, UP + 2.35, dz1], [0, 0, dz0 - dz1], [0, wh - 2.35, 0]);
  on('e', W.x1 - 0.12, UP, 0, () => { for (const z of [-62.7, -65.7]) light(panes, z, 1.0, 1.3, 2.4); });
  for (const z of [-62.7, -65.7]) day(W, W.x1 - 1, UP + 2.4, z, 1.1, 9); day(W, 18, UP + 1.9, -64, 0.7, 7);
  bed(W.x1 - 1.2, UP + 0.04, W.z1 - 1.45, 0, 1.3, 2.2); bars.push(box(W.x1 - 1.2, W.z1 - 1.45, 0.65, 1.1, UP, UP + 0.75));      // the blankets are off it
  m.at(16.3, UP + 0.04, W.z1 - 1.1, 0, () => { m.box(0, 0.75, 0, 1.2, 0.06, 0.75, L.PLANK, OAK); m.as('trim', () => { for (const a of [-1, 1]) for (const b of [-1, 1]) m.box(a * 0.52, 0.37, b * 0.3, 0.07, 0.74, 0.07, L.PLANK, DARK, { skip: 'ud' }); }); m.as('fine', () => { m.turned(0.2, 0.78, 0.05, [[0.08, 0], [0.15, 0.06]], 12, L.PLASTER, 0xe8e4d8); m.turned(-0.2, 0.78, -0.1, [[0.04, 0], [0.045, 0.11]], 10, L.PLANK, 0x9a7850); }); });
  bars.push(box(16.3, W.z1 - 1.1, 0.6, 0.38, UP, UP + 0.8)); chairAt(16.3, UP + 0.04, W.z1 - 2.0, 0); chairAt(17.35, UP + 0.04, W.z1 - 1.0, -PI / 2);
  m = above; on('e', C.x1, UP, WHIN_DOOR.z, () => { facing(1.3, 2.35); plate(247); }); m = rooms;
  const whinDoor = new Leaf(g, { x: WHIN_DOOR.x + 0.3, y: UP, z: WHIN_DOOR.z, yaw: PI / 2, w: 1.28, h: 2.33, label: 'ROOM 247', draw: (q, w, h) => {
    const oak = solid(0x8a6844, 'wood'), dark = solid(0x5e442e, 'wood'), iron = solid(0x3c3e42, 'metal'), pad = solid(0xeceae2, 'cloth');
    part(q, cube(w, h, 0.08), oak, w / 2, h / 2, 0); part(q, cube(0.44, 0.18, 0.03), iron, w / 2, 1.62, -0.05); part(q, cube(0.34, 0.1, 0.03), solid(0x8a8c90, 'metal'), w / 2 + 0.05, 1.62, -0.07);
    for (const y of [0.3, 2.0]) part(q, cube(w - 0.15, 0.08, 0.02), iron, w / 2, y, -0.05);
    part(q, cube(0.06, 0.16, 0.12), dark, w - 0.14, 1.08, -0.07);
    for (let i = 0; i < 3; i++) part(q, cube(w - 0.1, h / 3 - 0.06, 0.09), pad, w / 2, h * (i + 0.5) / 3, 0.07);
  } });
  doors.push(whinDoor);

  /* ---- the copper door, and what is behind it ----
     Wedged with a sock, as he leaves it: he never shuts himself in. */
  const K = R.copper, ways = WINDOWS.map(z => [z, 2.3, 3.2, 0.7]);
  wall('x', K.x0 - T, K.x1 + T, Q.z1, Q.z1 + T, UP, UP + K.high + 0.3, [[COPPER_DOOR.x, 1.5, 2.6]], GREY, L.ASHLAR);
  wall('x', K.x0 - T, K.x1 + T, K.z1, K.z1 + T, UP, UP + K.high, [], GREY, L.ASHLAR); wall('z', K.z0, K.z1, K.x1, K.x1 + T, UP, UP + K.high, [], GREY, L.ASHLAR);
  wall('z', K.z0, K.z1, K.x0 - T, K.x0, UP, UP + K.high, ways, GREY, L.ASHLAR);
  room(K, GREY, L.FLAG, 0x9c9a96, L.ASHLAR);
  m.quad([COPPER_DOOR.x - 0.75, UP + 0.004, K.z0], [COPPER_DOOR.x + 0.75, UP + 0.004, K.z0], [COPPER_DOOR.x + 0.75, UP + 0.004, Q.z1], [COPPER_DOOR.x - 0.75, UP + 0.004, Q.z1], L.PLASTER, COPPER);
  const sheath = (w, h) => m.as('trim', () => { for (const q of [-1, 1]) m.box(q * (w / 2 + 0.08), h / 2, 0.04, 0.2, h, 0.14, L.PLASTER, COPPER, { skip: 'bd' }); m.box(0, h + 0.09, 0.04, w + 0.36, 0.18, 0.14, L.PLASTER, COPPER, { skip: 'b' }); });
  on('s', COPPER_DOOR.x, UP, Q.z1, () => sheath(1.5, 2.6)); on('n', COPPER_DOOR.x, UP, K.z0, () => sheath(1.5, 2.6));
  const AJAR = 1.32;                          // how far it stands open: hinged on his right as he comes, against nothing
  const hinge = [COPPER_DOOR.x + 0.74, K.z0 + 0.06], dir = PI - AJAR;
  m.at(hinge[0], UP, hinge[1], -dir, () => {
    m.box(0.74, 1.3, 0, 1.46, 2.56, 0.12, L.PLASTER, COPPER);
    m.as('trim', () => { for (const f of [-1, 1]) { for (const y of [0.12, 2.44]) m.box(0.74, y, f * 0.07, 1.46, 0.16, 0.03, L.PLASTER, 0xc8845c); for (const x of [0.1, 1.38]) m.box(x, 1.3, f * 0.07, 0.14, 2.3, 0.03, L.PLASTER, 0xc8845c); } });
  });
  const leafAt = d => [hinge[0] + Math.cos(dir) * d, hinge[1] + Math.sin(dir) * d];
  bars.push(box(...leafAt(0.74), 0.73, 0.07, UP, UP + 2.6, -dir));
  { const [sx, sz] = leafAt(1.42); m.as('fine', () => { m.turned(sx - 0.02, UP + 0.005, sz + 0.1, [[0.05, 0], [0.085, 0.04], [0.07, 0.09], [0.001, 0.12]], 9, L.CLOTH, 0x6a5a86); m.box(sx - 0.14, UP + 0.03, sz + 0.13, 0.22, 0.045, 0.08, L.CLOTH, 0x6a5a86, { yaw: 0.5 }); m.box(sx + 0.05, UP + 0.03, sz + 0.2, 0.09, 0.04, 0.12, L.CLOTH, 0x6a5a86, { yaw: 0.9 }); }); }
  // the windows: copper round them, and a clear way of seeing what he could not get to
  on('w', K.x0, UP, 0, () => { for (const z of WINDOWS) m.as('trim', () => {
    for (const q of [-1, 1]) m.box(-z + q * 1.12, 2.3, -0.1, 0.16, 3.3, 0.4, L.PLASTER, COPPER); for (const y of [0.72, 3.88]) m.box(-z, y, -0.1, 2.4, 0.16, 0.4, L.PLASTER, COPPER);
    m.box(-z, 2.3, -0.16, 0.07, 3.1, 0.07, L.PLASTER, COPPER); m.box(-z, 2.8, -0.16, 2.2, 0.07, 0.07, L.PLASTER, COPPER);
  }); });
  /* The piece of the wall that has had to be built again: paler, the joints
     finer, and copper drawn through it like threads. */
  const mid = (NEW_WALL[0] + NEW_WALL[1]) / 2, half = (NEW_WALL[1] - NEW_WALL[0]) / 2;
  on('w', K.x0, UP, mid, () => {
    m.box(0, 1.6, 0.02, half * 2, 3.2, 0.05, L.PLASTER, 0xc6c8ca, { skip: 'bd' });
    m.as('fine', () => { let s = 5; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 9; i++) { let x = -half + 0.1 + rnd() * half * 1.8, y = 0.05, a = PI / 2 + (rnd() - 0.5); for (let k = 0; k < 9 && y < 3.1; k++) { a = clamp(a + (rnd() - 0.5) * 1.1, 0.5, 2.6); const nx = clamp(x + Math.cos(a) * 0.36, -half + 0.03, half - 0.03), ny = Math.min(3.15, y + Math.sin(a) * 0.36); m.brace(x, y, nx, ny, 0.045, 0.014, 0.006, L.PLASTER, 0xd8854c); x = nx; y = ny; } } });
  });
  for (const z of WINDOWS) day(K, K.x0 + 0.9, UP + 2.4, z, 1.3, 11); day(K, -25, UP + 2.4, -44.6, 0.35, 9);
  // a four-post bed with its curtains, a couch, a bookcase with nothing in it, a table and its chairs
  bed(K.x1 - 1.35, UP, K.z1 - 1.5, PI, 1.9, 2.4, 2.5, 0x9a4a44);
  m.at(K.x1 - 1.35, UP, K.z1 - 1.5, PI, () => {
    m.box(0, 2.52, 0, 2.0, 0.12, 2.5, L.PLANK, DARK);
    const drape = (x, z, w, yaw) => m.at(x, 0.12, z, yaw, () => { const P = []; for (let i = 0; i <= 14; i++) { const a = (i / 14 - 0.5) * w, f = Math.sin(i * 1.7) * 0.05; P.push([[a, 0, f + 0.02], [a, 1.2, f], [a * 0.94, 2.35, f * 0.4]]); } m.skin(P, L.CLOTH, 0x7a3438, { sh: i => 0.8 + Math.sin(i * 1.7) * 0.2 }); m.skin(P.map(r => r.map(p => [p[0], p[1], p[2] - 0.012])).reverse(), L.CLOTH, 0x7a3438, { sh: () => 0.7 }); });
    for (const q of [-1, 1]) { drape(q * 0.98, -0.85, 0.6, q * PI / 2); drape(q * 0.98, 0.95, 0.45, q * PI / 2); drape(q * 0.72, 1.22, 0.45, 0); }
  });
  bars.push(box(K.x1 - 1.35, K.z1 - 1.5, 1.0, 1.25, UP, UP + 2.6));
  m.at(-26.2, UP, K.z1 - 0.75, PI, () => {
    m.box(0, 0.26, 0.05, 2.2, 0.3, 0.8, L.CLOTH, 0x5a6a4a, { skip: 'd' }); m.box(0, 0.62, -0.38, 2.2, 0.78, 0.28, L.CLOTH, 0x5a6a4a, { tip: -0.12 });
    for (const q of [-1, 1]) { m.box(q * 1.12, 0.42, 0.02, 0.3, 0.6, 0.9, L.CLOTH, 0x52624a); m.box(q * 0.52, 0.48, 0.1, 1.0, 0.2, 0.7, L.CLOTH, 0x66784f); }
    m.as('fine', () => m.box(-0.7, 0.68, -0.08, 0.42, 0.36, 0.14, L.CLOTH, 0xb08a4a, { tip: -0.3 }));
  });
  bars.push(box(-26.2, K.z1 - 0.75, 1.28, 0.55, UP, UP + 1));
  shelf(K.x1, UP, -46.3, 'e', 2.4, 5, false); bars.push(box(K.x1 - 0.2, -46.3, 0.22, 1.2, UP, UP + 2.3));
  const TB = { x: -26.4, z: -44.4 };
  m.at(TB.x, UP, TB.z, 0, () => { m.box(0, 0.75, 0, 2.2, 0.08, 1.2, L.PLANK, OAK); m.as('trim', () => { for (const a of [-1, 1]) for (const b of [-1, 1]) m.turned(a * 0.95, 0, b * 0.46, [[0.05, 0], [0.07, 0.12], [0.045, 0.3], [0.07, 0.6], [0.06, 0.72]], 8, L.PLANK, DARK); }); });
  bars.push(box(TB.x, TB.z, 1.1, 0.6, UP, UP + 0.8));
  for (const [dx, dz, yaw] of [[-0.55, 0.95, PI], [0.55, 0.98, PI + 0.15], [1.45, 0, -PI / 2]]) chairAt(TB.x + dx, UP, TB.z + dz, yaw);
  // one from some other visit, in the corner where it was swept
  m.at(K.x0 + 0.6, UP, K.z1 - 0.7, 0.4, () => m.as('trim', () => { for (const [x, y, z, l, a, b] of [[0, 0.04, 0, 0.9, 0.3, 0], [0.1, 0.1, 0.1, 0.7, 1.4, 0.1], [-0.1, 0.06, -0.12, 0.5, 2.2, 0], [0.2, 0.14, 0, 0.45, 0.9, 0.3]]) m.box(x, y, z, l, 0.06, 0.06, L.PLANK, OAK, { yaw: a, lean: b }); m.box(0, 0.16, 0.05, 0.46, 0.08, 0.44, L.CLOTH, 0x8a4a3a, { yaw: 0.6, lean: 0.3 }); }));
  /* The chair that can still be thrown. */
  const cast = { obj: new THREE.Group(), bits: [], at: [TB.x + 0.1, TB.z - 1.0], t: -1, done: false, round: null };
  { const wood = solid(0x7a5636, 'wood'), cloth = solid(0x8a4a3a, 'cloth'); chair((x, y, z, w, h, d, t) => cast.bits.push(part(cast.obj, cube(w, h, d), t === 'cloth' ? cloth : wood, x, y, z))); }
  cast.obj.position.set(cast.at[0], UP, cast.at[1]); g.add(cast.obj);
  cast.round = [...cast.at, 0.27, cast.obj]; rounds.push(cast.round);
  onWall(K, -28.4, UP + 2.4, K.z0, 0, 1, 0.45, 8); onWall(K, K.x1, UP + 2.4, -43.6, -1, 0, 0.45, 8);

  /* ================ what lies outside those windows ================ */
  const lawn = new Mason(400); m = lawn;
  const bx = K.x0 - T, low = UP - 7.4;
  m.box(bx - 1.0, UP - 0.32, -44.8, 2.0, 0.3, 9.6, L.ASHLAR, WHITE); m.box(bx - 1.9, UP + 0.82, -44.8, 0.28, 0.15, 9.6, L.PLASTER, WHITE);
  for (const z of [-49.5, -40.1]) m.box(bx - 1.0, UP + 0.82, z, 2.0, 0.15, 0.28, L.PLASTER, WHITE);
  for (let i = 0; i < 22; i++) m.turned(bx - 1.9, UP - 0.17, -49.3 + i * 0.44, [[0.07, 0], [0.11, 0.26], [0.055, 0.6], [0.09, 0.92]], 7, L.PLASTER, WHITE);
  m.box(bx - 6.6, UP - 2.4, -45, 9.4, 0.4, 16, L.FLAG, 0xb8bcc0); m.box(bx - 11.2, UP - 2.0, -45, 0.4, 0.8, 16, L.ASHLAR, WARM);
  m.quad([-110, low, 30], [bx - 6, low, 30], [bx - 6, low, -120], [-110, low, -120], L.CLOTH, 0x7d9c52);
  m.quad([-110, low + 0.03, -43], [bx - 8, low + 0.03, -43], [bx - 8, low + 0.03, -46], [-110, low + 0.03, -46], L.EARTH, 0xd8c8a0);
  for (const s of [-1, 1]) for (const d of [5, 15]) for (const x of [-50, -64]) { m.box(x, low + 0.6, -44.5 + s * d, 11, 1.2, 1.0, L.THATCH, 0x5a7a42); if (d === 5) m.box(x, low + 0.18, -44.5 + s * (d - 0.9), 10, 0.36, 0.6, L.THATCH, 0xc88aa8); }
  for (const s of [-1, 1]) m.turned(-57, low, -44.5 + s * 10, [[2.6, 0], [2.7, 0.6], [2.3, 0.62], [2.2, 0.4], [0.3, 0.4], [0.25, 1.4], [1.1, 1.7], [1.0, 1.75], [0.2, 1.7], [0.15, 2.4], [0.001, 2.5]], 18, L.ASHLAR, WHITE);
  for (let i = 0; i < 60; i++) m.box(-92, low + 1.4, -100 + i * 2, 0.06, 2.8, 0.06, L.IRON, 0x2e3034, { skip: 'ud' }); m.box(-92, low + 2.6, -41, 0.07, 0.07, 120, L.IRON, 0x2e3034);

  /* ================ put it up ================ */
  const heap = (mason, name) => { const q = new THREE.Group(); mason.finish(q); q.userData.name = name; g.add(q); return q; };
  const hallG = heap(below), marbleG = heap(veined), upG = heap(above), roomG = heap(rooms), lawnG = heap(lawn);
  const all = Object.values(R), at = (x, z) => all.find(r => x > r.x0 - 0.45 && x < r.x1 + 0.45 && z > r.z0 - 0.45 && z < r.z1 + 0.45);
  const by = new Map(all.map(r => [r, lamps.filter(q => q.room === r)]));
  const shine = o => {
    const { position: P, normal: V, color: Cc } = o.geometry.attributes;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = V.getX(i), ny = V.getY(i), nz = V.getZ(i), r = at(x + nx * 0.5, z + nz * 0.5) || at(x, z);
      let d = 0.50, l = 0;
      for (const q of r ? by.get(r) : []) {
        const dx = q.x - x, dy = q.y - y, dz = q.z - z, dd = dx * dx + dy * dy + dz * dz;
        if (dd > q.reach * q.reach) continue;
        const n = Math.sqrt(dd) || 1e-3, face = Math.max(0, (dx * nx + dy * ny + dz * nz) / n), far = 1 - n / q.reach, e = q.power * 0.6 * (0.3 + 0.7 * face) * far * far / (0.4 + dd * 0.05);
        if (q.day) d += e; else l += e;
      }
      const soft = v => v < 0.7 ? v : 0.7 + (1 - Math.exp(-(v - 0.7) / 0.3)) * 0.3;         // bright is not white
      Cc.setXYZ(i, Cc.getX(i) * soft(d * 0.98 + l), Cc.getY(i) * soft(d + l * 0.86), Cc.getZ(i) * soft(d * 1.02 + l * 0.74));
    }
  };
  for (const q of [hallG, marbleG, upG, roomG]) q.traverse(o => { if (o.isMesh && o.geometry.attributes.aTile) shine(o); });
  /* The plaster of the towns has damp in it. This is washed every morning: so
     every corner of it reads the one clean spot of the sheet. */
  for (const q of [hallG, upG, roomG]) q.traverse(o => { const a = o.isMesh && o.geometry.attributes.aTile; if (a) for (let i = 0; i < a.count; i++) if (a.getZ(i) === L.PLASTER) a.setXY(i, 0.31, 0.62); });

  /* A polished floor: the room again, hanging upside down below it, and the
     marble laid over that thin enough to see it through. */
  const mirror = (from, y) => {
    const q = new THREE.Group();
    q.scale.y = -1; q.position.y = 2 * y;
    from.traverse(o => { if (o.isMesh && o.userData.grade !== 'leaf') { const c = new THREE.Mesh(o.geometry, o.material); c.matrixAutoUpdate = false; c.userData.noOutline = true; q.add(c); } });
    g.add(q);
    return q;
  };
  mirror(hallG, 0); mirror(marbleG, 0); mirror(upG, UP);
  const flat = (list, mat) => {
    const p = [], n = [], t = [], b = new THREE.BufferGeometry(), F = THREE.Float32BufferAttribute;
    for (const [x0, x1, z0, z1, y] of list) for (const [x, z] of [[x0, z1], [x1, z1], [x1, z0], [x0, z1], [x1, z0], [x0, z0]]) { p.push(x, y, z); n.push(0, 1, 0); t.push(x / TILE, z / TILE); }
    b.setAttribute('position', new F(p, 3)); b.setAttribute('normal', new F(n, 3)); b.setAttribute('uv', new F(t, 2));
    const o = new THREE.Mesh(b, mat); o.userData.noOutline = o.userData.solid = true; g.add(o);
    return o;
  };
  const polish = new THREE.MeshLambertMaterial({ map: marble(), transparent: true, opacity: 0.72 });
  flat([[H.x0, H.x1, STAIR.top, H.z1, 0], [N.x0, N.x1, C.z1, N.z1, UP], [C.x0, C.x1, C.z0, C.z1, UP], [Q.x0, Q.x1, C.z1, Q.z1, UP]], polish);
  flat([[H.x0, H.x1, H.z0 - T, STAIR.top, UP]], new THREE.MeshLambertMaterial({ map: marble() }));

  /* Glass, which lights itself: `day` is how bright it is out there. */
  const sheet = (list, mat) => {
    const b = new THREE.BufferGeometry(), F = THREE.Float32BufferAttribute;
    b.setAttribute('position', new F(list.flatMap(q => q.slice(0, 3)), 3)); b.setAttribute('uv', new F(list.flatMap(q => q.slice(3)), 2));
    const o = new THREE.Mesh(b, mat); o.userData.noOutline = true; g.add(o);
    return o;
  };
  const side = THREE.DoubleSide;
  const tinted = sheet(glass, new THREE.MeshBasicMaterial({ map: stained(), side })), clear = sheet(panes, new THREE.MeshBasicMaterial({ color: 0xdce8f0, side }));
  sheet(plates, new THREE.MeshBasicMaterial({ map: numbers(), transparent: true, side }));
  // what the great window lays on the floor, leaning in from the south
  const pool = [];
  for (const [x, w, z0, z1] of [[0, 3.6, -3.4, -9.6], [-9.1, 1.7, -2.4, -6.6], [9.1, 1.7, -2.4, -6.6]]) { const p = (a, z, v) => [x + a * w / 2 + (z - z0) * 0.12, 0.015, z, a / 2 + 0.5, v]; pool.push(p(-1, z0, 0), p(1, z0, 0), p(1, z1, 1), p(-1, z0, 0), p(1, z1, 1), p(-1, z1, 1)); }
  const cast2 = sheet(pool, new THREE.MeshBasicMaterial({ map: stained(), side, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending }));
  cast2.renderOrder = 2;
  // the copper room's own: thicker than usual, with a faint red thread in it
  const thick = new THREE.Mesh(new THREE.PlaneGeometry(6, 3.2), new THREE.MeshBasicMaterial({ color: 0xd8886a, transparent: true, opacity: 0.10, side, depthWrite: false }));
  thick.position.set(K.x0 - 0.2, UP + 2.3, -43.5); thick.rotation.y = PI / 2; thick.userData.noOutline = thick.userData.solid = true; g.add(thick);
  const beyond = new THREE.Mesh(new THREE.CylinderGeometry(72, 72, 46, 40, 1, true, PI, PI), new THREE.MeshBasicMaterial({ map: view(), side: THREE.BackSide, fog: false }));
  beyond.position.set(-33, low + 18, -45); beyond.userData.noOutline = true; g.add(beyond);
  g.add(lampGlass(bulbs));

  const lent = Array.from({ length: 5 }, () => { const l = new THREE.PointLight(0xffb08c, 0, 8, 1.4); g.add(l); return l; });

  /* ================ people ================ */
  const person = (obj, x, y, z, yaw, role, more = {}) => {
    obj.traverse(o => { if (o.isMesh) o.castShadow = true; });
    obj.position.set(x, y, z); obj.rotation.y = yaw; g.add(obj);
    const rec = { obj, wx: x, wz: z, y, heading: yaw, face: yaw, role, seed: people.length * 1.7, height: obj.userData.height, look: 0, round: [x, z, 0.36], phase: 0, pace: 0, ...more };
    rounds.push(rec.round); people.push(rec);
    return rec;
  };
  person(makeEmmie(), DESK.x, 0, DESK.z - 1.0, 0, 'desk');
  const tim = person(makePorter(3), 12.5, UP, -63.0, -PI / 2, 'timothy');
  giveBook(tim.obj.userData);
  person(makePorter(1), 0.8, UP, -40, 0, 'rounds', { walk: [-30, -58], way: 1 });
  person(makeWhin(), WHIN_AT.x, UP + 0.05, WHIN_AT.z, 0, 'whin', { floor: true });

  const u = g.userData = {
    pieces: { walls: [], plates: [], balls: [], crackedWall: null }, altar: g, lamps: [], lit: lamps.filter(q => !q.day), lent, rounds,
    bars: [...bars, ...doors.flatMap(d => d.bars)], doors, people, frails: [], cast, floor: havenFloor, own: true,
    glows: [tinted, clear, cast2, beyond], amb: [0xf4f6fa, 0.72], key: [0xfff6e8, 0.22, [-5, 14, 9]], fog: [0xc8ced2, 40, 160],
    fixed: o => !!o.userData.solid || (!!o.geometry.attributes.aTile && !o.userData.noOutline && o.userData.grade !== 'fine'),
  };
  return g;
}

/** A shut book in the left hand: the cover on the palm, the fingertips round the
    spine and the thumb over the top edge. `palm` is the right hand's, and the
    left is its mirror; used as it stood, the book lay on the back of his hand. */
function giveBook(u) {
  const W = 0.19, H = 0.27, T = 0.046, C = 0.006, k = u.palm.y / -0.066, b = new THREE.Group();
  const boards = new THREE.Shape([[0, 0], [T, 0], [T, W], [T - C, W], [T - C, C], [C, C], [C, W], [0, W]].map(q => new THREE.Vector2(...q)));
  part(b, new THREE.ExtrudeGeometry(boards, { depth: H, bevelEnabled: false }), solid(0x5a2a2a, 'cloth'), 0, 0, 0);
  part(b, cube(T - C * 2, W - C * 2, H - 0.014), solid(0xe8dfc8, 'cloth'), T / 2, W / 2, H / 2);
  b.position.set(-u.palm.x * 0.9, -0.080 * k, 0.036 * k - H);
  u.handL.add(b);
}
/** And the arm that has it, across his chest. */
export function holdBook(u) {
  u.armL.rotation.set(-0.42, 0, -0.10); u.elbowL.rotation.set(-1.45, 0, 0.95); u.handL.rotation.set(0, 0, 0);
}

/** A high-backed chair, as boxes: fn(x, y, z, w, h, d, what). */
function chair(fn) {
  for (const a of [-1, 1]) { fn(a * 0.2, 0.22, 0.2, 0.05, 0.44, 0.05); fn(a * 0.2, 0.6, -0.2, 0.05, 1.2, 0.05); }
  fn(0, 0.45, 0, 0.46, 0.05, 0.46); fn(0, 0.5, 0.01, 0.42, 0.07, 0.42, 'cloth'); fn(0, 0.9, -0.2, 0.36, 0.5, 0.05, 'cloth'); fn(0, 1.18, -0.2, 0.46, 0.08, 0.06);
}

/* ------------------------------------------------------------
   What is said in there
   ------------------------------------------------------------ */
const NAMES = {
  desk: ['EMMIE', '<b>KEEPS THE LEDGER AT HAVEN</b>'], timothy: ['TIMOTHY', '<b>LOOKS AFTER THE SECOND FLOOR</b>'],
  rounds: ['AN ATTENDANT', '<b>ON THE ROUNDS</b>'], whin: ['ALDER WHIN', '<b>A FULL ARCANIST</b> · <b>GOES WHERE HE LIKES</b>'],
};
export const HAVEN_SAYS = {
  timothy: [
    'Mr Whin is in there. You may go in. Keep your voice down, and let him speak first.',
    'His door is not locked. It was, once, and a master came and explained to me why it would not be again.',
    'I read to them, the ones who like it. They mostly like the ends of things, so I start there.',
    'I lift them if they fall and I hold them if they fight. The rest of the work is sitting down.',
  ],
  rounds: [
    'If you hear shouting, it is not at you.',
    'There are three floors. This is the quiet one.',
    'We go up and down all night. They sleep better when they can hear somebody walking.',
    'You are a student, are you? Eat properly. Sleep. I mean it.',
  ],
  whin: [
    'You walk quietly. Thank you.',
    'I was well. Then there were dogs, and carts, and everybody talking at the same time.',
    'I like the floor. There is nothing inside it. The bed is full of wire and nails.',
    'Elodin says he will come back. He does come back. He forgets his shoes, but he comes.',
    'You did not bring any thunder in with you? Good. Leave it outside.',
    'I taught, for a while. I was good at it. Then I listened to something for too long.',
  ],
};
/* What comes through the doors, one to each. */
export const HAVEN_HEARD = [
  'Somebody is counting under their breath. They get as far as nineteen, and go back to one.',
  'Somebody is crying, a long way back from the door. It stops when the floor creaks under you.',
  'There is no sound at all. Then a voice, close to the wood, says: not today, thank you.',
  'Two people are arguing. After a while you notice that both of them have the same voice.',
  'A young man is shouting that there is something inside him. Somebody else is in there, talking to him slowly, and does not stop.',
  'Somebody is going through the steps of a binding, out loud. They get the last number wrong every time.',
  'Chalk on a wall, quick and steady. It sounds like somebody who has nearly found the answer.',
  'A woman is laughing. She laughs for much too long.',
  'Somebody is snoring.',
  'A man is telling a story to nobody. It is quite a good story.',
];

/* ------------------------------------------------------------
   What the game does in here. `game.js` takes these on as its own.
   ------------------------------------------------------------ */
export const Asylum = {
  /** In by the front door. `v` is the venue: where it is, and which way it looks. */
  enterHaven(v) {
    const room = makeAsylum();
    this.inArchive = false; this.inHaven = true; this.delveId = ''; this._havenDoor = v; this._havenRoom = 'HAVEN'; this._hush = 0;
    this.stepInto(room, HAVEN_START.x, HAVEN_START.z, PI, [v.x + Math.sin(v.yaw) * 1.3, v.z + Math.cos(v.yaw) * 1.3, this.p.y]);
    this.p.drawn = false;
    this.dressRoom(room.userData);
    this.havenLight(room.userData);
    this.audio.sfx('door');
    this.audio.setMood('haven');
    this.ui.flash('#f4f2ec', 0.9);
    this.ui.bigTitle('HAVEN', 'VERY QUIET, FOR SO MANY');
  },

  /** Day goes out of the windows, and the lamps are left. */
  havenLight(u) {
    const p = this.p, night = this.sky.uniforms.uNight.value, { amb, key, scene } = this.under, v = lerp(1, 0.10, night);
    amb.color.setHex(u.amb[0]).lerp(_dusk, night); amb.intensity = u.amb[1] * lerp(1, 0.46, night); key.intensity = u.key[1] * lerp(1, 0.25, night);
    scene.fog.color.setHex(u.fog[0]).multiplyScalar(lerp(1, 0.08, night)); scene.background.copy(scene.fog.color);
    const [tinted, clear, pool, beyond] = u.glows;
    tinted.material.color.setRGB(v, v, v); clear.material.color.setRGB(0.86 * v, 0.91 * v, 0.95 * v); beyond.material.color.setRGB(v * 0.96, v * 0.98, v); pool.material.opacity = 0.3 * (1 - night);
    // the few real lights go to the lamps nearest him, and the last of them dims before it is moved
    const near = u.lit.map(q => ({ q, d: Math.hypot(q.x - p.x, q.y - p.y - 1.2, q.z - p.z) })).sort((a, b) => a.d - b.d), edge = near[u.lent.length].d;
    u.lent.forEach((l, i) => { const { q, d } = near[i]; l.position.set(q.x, q.y, q.z); l.intensity = q.power * lerp(0.35, 1.1, night) * clamp((edge - d) / 2.5, 0, 1); });
  },

  updateHaven(dt) {
    const u = this.delveRoom.userData, p = this.p, t = this.time;
    this.sky.update(dt, this.camera.position, t);
    this.havenLight(u);
    for (const d of u.doors) d.tick(dt);
    this.flyChair(u.cast, dt);
    for (const rec of u.people) {
      const dx = p.x - rec.wx, dz = p.z - rec.wz, d = Math.hypot(dx, dz);
      rec.look = Math.max(0, rec.look - dt);
      if (rec.walk) {                          // up one side and down the other, and he waits for whoever is in his way
        const to = rec.walk[rec.way > 0 ? 1 : 0], dir = Math.sign(to - rec.wz), side = -dir * 0.75, stop = rec.look > 0 || (d < 1.5 && dz * dir > 0);
        rec.pace = lerp(rec.pace, stop ? 0 : 1.15, 1 - Math.exp(-5 * dt));
        rec.wz += dir * rec.pace * dt; rec.wx += clamp(side - rec.wx, -0.5 * dt, 0.5 * dt) * (rec.pace > 0.3 ? 1 : 0);
        if (Math.abs(rec.wz - to) < 0.1) rec.way = -rec.way;
        rec.heading = dir < 0 ? PI : 0;
        rec.round[0] = rec.wx; rec.round[1] = rec.wz; rec.phase += dt * (0.6 + rec.pace * 2.8);
      }
      if (rec.posed && d > 40) continue;
      rec.posed = true;
      if (rec.floor) { poseWhin(rec, t, dt, d < 6 ? Math.atan2(dx, dz) : 0); continue; }
      const want = rec.look > 0 || (!rec.walk && d < 4) ? Math.atan2(dx, dz) : rec.heading, turn = Math.atan2(Math.sin(want - rec.face), Math.cos(want - rec.face));
      rec.face += turn * (1 - Math.exp(-6 * dt));
      rec.obj.position.set(rec.wx, rec.y, rec.wz); rec.obj.rotation.y = rec.face;
      poseEnemy(rec.obj, { t: t + rec.seed, dt, speed: rec.pace, phase: rec.phase, yaw: 0, attack: 0, alert: false, squash: 0 });
      if (rec.role === 'timothy') holdBook(rec.obj.userData);
    }
    const here = havenRoom(p.x, p.z);
    if (here && here.name !== this._havenRoom) {
      this._havenRoom = here.name;
      if (here === HAVEN_ROOMS.copper) this.ui.toast('THE AIR IS HEAVY IN HERE'); else if (here !== HAVEN_ROOMS.hall) this.ui.toast(here.name);
    }
    // he does not like to be run at
    this._hush = Math.max(0, this._hush - dt);
    if (here === HAVEN_ROOMS.whin && p.speed > 4.2 && !this._hush) { this._hush = 9; this.ui.bark(u.people.find(q => q.role === 'whin'), 'Slowly. Please. Slowly.', 3); }
  },

  /** Up, across, and against the glass, which is stronger than it looks. */
  flyChair(c, dt) {
    if (c.t < 0 || c.done) return;
    c.t += dt;
    const [x, z] = c.at, gx = HAVEN_ROOMS.copper.x0 + 0.45, gz = WINDOWS[1], up = clamp(c.t / 0.45, 0, 1), go = clamp((c.t - 0.45) / 0.38, 0, 1), o = c.obj;
    if (go < 1) {
      o.position.set(lerp(x, gx, go), UP + up * up * 1.1 + Math.sin(go * PI) * 0.35, lerp(z, gz, go)); o.rotation.set(go * 2.2, up * 1.2, go * 1.4);
      return;
    }
    if (!c.hit) {
      c.hit = true;
      this.audio.sfx('smash_wood'); this.cam.shake = 0.15;
      this.ui.toast('THE CHAIR BREAKS  ·  THE GLASS DOES NOT');
      o.position.set(0, 0, 0); o.rotation.set(0, 0, 0);
      c.bits.forEach((b, i) => { b.position.set(gx + (i % 3) * 0.12, UP + 1.3 + (i % 4) * 0.2, gz - 0.35 + (i % 5) * 0.17); Object.assign(b.userData, { vx: 0.7 + (i * 0.37 % 1) * 1.7, vy: 0.6 + (i * 0.61 % 1), vz: ((i * 0.53 % 1) - 0.5) * 2.4, spin: (i % 2 ? 1 : -1) * (3 + i % 4) }); });
    }
    let still = true;
    for (const b of c.bits) {
      const v = b.userData, rest = UP + 0.05;
      if (b.position.y <= rest && v.vy <= 0) { b.position.y = rest; b.rotation.x = b.rotation.z = 0; if (b.geometry.parameters.height > 0.2) b.rotation.z = PI / 2; continue; }
      still = false; v.vy -= 9.8 * dt;
      b.position.x += v.vx * dt; b.position.y = Math.max(rest, b.position.y + v.vy * dt); b.position.z += v.vz * dt; b.rotation.x += v.spin * dt; b.rotation.y += v.spin * 0.6 * dt;
    }
    if (still) c.done = true;
  },

  havenInteractions() {
    const u = this.delveRoom.userData, p = this.p, can = [], fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
    const offer = (x, z, reach, label, run) => {
      const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
      if (d < reach) can.push({ d: d - (dx * fx + dz * fz) / (d || 1) * 0.8, label, run });
    };
    offer(HAVEN_OUT.x, HAVEN_OUT.z, 1.9, 'STEP OUTSIDE', () => this.exitDelve());
    for (const d of u.doors) offer(d.x, d.z, 2.1, (d.open ? 'CLOSE  ·  ' : 'OPEN  ·  ') + d.label, () => { d.push(); this.audio.sfx('door_oak'); });
    HAVEN_DOORS.forEach(([s, z, n], i) => {
      if (n === SPARE) return;
      offer(s * 1.9, z, 1.7, 'LISTEN  ·  ROOM ' + n, () => this.ui.dialog('ROOM ' + n, HAVEN_HEARD[(i * 7 + this.sky.day) % HAVEN_HEARD.length]));
    });
    const say = (rec, text) => { rec.look = 5; this.ui.speech(rec, NAMES[rec.role][0], text, NAMES[rec.role][1]); };
    if (!this.ui.say) for (const rec of u.people) offer(rec.wx, rec.wz, rec.role === 'desk' ? 3.4 : 2.1, rec.role === 'desk' ? 'ASK AT THE DESK' : rec.role === 'whin' ? 'SPEAK SOFTLY' : 'SPEAK', () => {
      if (rec.role === 'desk') { this.askEmmie(rec, say); return; }
      const pool = HAVEN_SAYS[rec.role]; rec.said = ((rec.said ?? -1) + 1) % pool.length; say(rec, pool[rec.said]);
    });
    const x0 = HAVEN_ROOMS.copper.x0, c = u.cast;
    for (const z of WINDOWS) offer(x0 + 0.4, z, 1.7, 'LOOK AT THE WINDOW', () => this.ui.dialog('THE WINDOW', 'The frame is copper, and there are thin red threads all through the glass. Outside there is a balcony, and no door to it. You can see the trees moving. You cannot hear them.'));
    offer(x0 + 0.3, (NEW_WALL[0] + NEW_WALL[1]) / 2, 1.7, 'TOUCH THE WALL', () => this.ui.choice('A NEWER PIECE OF WALL', 'This part is paler than the rest, and the size of a barn door. Whoever built it again ran copper through the stone.', [
      { label: 'TELL IT TO BREAK', run: () => this.ui.toast('IT DOES NOT  ·  YOU DO NOT KNOW ITS NAME') }, { label: 'LEAVE IT', run: () => {} }]));
    offer(COPPER_DOOR.x + 0.4, COPPER_DOOR.z + 1.4, 1.5, 'LOOK AT THE DOOR', () => this.ui.dialog('THE COPPER DOOR', 'It is copper all the way through. There is no handle on the inside, and no keyhole either. Somebody has wedged it open with a knotted sock. You decide not to move the sock.'));
    if (c.t < 0) offer(...c.at, 1.3, 'THROW THE CHAIR AT THE WINDOW', () => { c.t = 0; c.round[2] = 0; });
    if (!can.length) return;
    const best = can.sort((a, b) => a.d - b.d)[0];
    this.ui.setPrompt(best.label, 'KeyE');
    if (this.input.hit('KeyE', 'Pad_a')) best.run();
  },

  askEmmie(rec, say) {
    const n = 318 + (this.sky.day * 7) % 34;
    this.ui.choice('EMMIE', 'Good day. Please sign here, and please do not run on the stairs. What can I do for you?', [
      { label: 'HOW MANY PEOPLE ARE HERE?', run: () => say(rec, `${n} this morning. We could take another hundred and fifty, and I hope we never have to.`) },
      { label: 'WHERE IS ALDER WHIN?', run: () => say(rec, 'Second floor, room 247. Up the stair, down to the end of the long hall, and turn right. Do go in quietly.') },
      { label: 'WHY IS NOBODY OUTSIDE?', run: () => say(rec, 'They have been restless all day. It is like that before a storm, and when the moon is nearly full.') },
      { label: 'WHAT IS BEHIND THE COPPER DOOR?', run: () => say(rec, 'An empty room. Left at the end of the long hall, and round the corner. Master Elodin has the key. He visits it, and I do not ask him why.') },
      { label: 'NOTHING, THANK YOU', run: () => {} }]);
  },
};
const _dusk = new THREE.Color(0xd8b8a8);

/** On the floor with his back to the wall, his knees up and a blanket round
    him. He looks at whoever comes in, and rocks a very little. */
function poseWhin(rec, t, dt, toward) {
  const { obj } = rec, u = obj.userData;
  rec.eye = lerp(rec.eye || 0, clamp(toward, -0.9, 0.9), 1 - Math.exp(-2 * dt));
  poseOnFloor(obj, { t, dt, own: 0.8, look: rec.eye });
  obj.position.y = rec.y + (0.085 - u.hips.position.y) * obj.scale.y;
  u.neck.rotation.x = -0.02; u.chest.rotation.x += 0.03 * Math.sin(t * 0.9);
}
