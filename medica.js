/* ============================================================
   THE MEDICA — the inside of it, on the ground floor

     the hall        benches, a hearth, a basin, and the desk with the accounts
     the ward        six beds under the windows, and tall counters
     a quiet room    two beds, for whoever needs a door shut
     the passage     long, and at the end of it
     the theatre     Master Arwyl's table, and a step for students to watch from
     his study       off that
     the linen room  a copper that is always boiling, and sheets on lines
     the dispensary  everything that comes in a jar

   What the book says of it and what is ours is in LORE.md. This file is the
   rooms and nothing that moves; who is in them is in `physickers.js`.

   He comes in at +z looking toward -z, so -x is on his right. No room is over
   another. `ROOMS` are inside faces and `DOORS` the ways between them, and the
   walls, what stops him and what stops the camera are all worked out from those.
   ============================================================ */

import { L, STEP_IN } from './masonry.js';
import { kit, finish } from './rooms.js';

const PI = Math.PI, TAU = PI * 2;
const W = 15, D = 14, OPEN = 2.35;
const LIME = 0xf2efe4, TILE = 0xc9d2cc, RAIL = 0x47594f, WOOD = 0x9a7a58, DARK = 0x5a4432, IRON = 0x44474c, STEEL = 0x9aa2a8, COPPER = 0xb8734a, BRASS = 0xb99a55, LINEN = 0xf2ede0;

export const ROOMS = {
  hall: { x0: -6.5, x1: 6.5, z0: 5, z1: 14, high: 4.3, name: 'THE MEDICA' },
  ward: { x0: -15, x1: -6.7, z0: -5, z1: 14, high: 4.3, name: 'THE WARD' },
  store: { x0: 6.7, x1: 15, z0: 5, z1: 14, high: 3.9, name: 'THE DISPENSARY' },
  pass: { x0: -1.7, x1: 1.7, z0: -5, z1: 4.8, high: 3.5, name: 'THE MEDICA' },
  quiet: { x0: -6.5, x1: -1.9, z0: -5, z1: 4.8, high: 3.5, name: 'A QUIET ROOM' },
  linen: { x0: 1.9, x1: 10, z0: -5, z1: 4.8, high: 3.9, name: 'THE LINEN ROOM' },
  theatre: { x0: -6.5, x1: 6.5, z0: -14, z1: -5.2, high: 5.4, name: 'THE THEATRE' },
  study: { x0: 6.7, x1: 15, z0: -14, z1: -5.2, high: 3.7, name: 'MASTER ARWYL\'S STUDY' },
};
/* The wall a door is in (`x` or `z`), where that wall is, where along it, how wide. */
export const DOORS = [
  ['x', -6.6, 8.6, 2.2], ['x', 6.6, 9.2, 1.5], ['z', 4.9, 0, 2.4], ['x', -1.8, 0.4, 1.3], ['x', 1.8, 0.4, 1.4],
  ['z', -5.1, 0, 1.6], ['x', 6.6, -9.4, 1.3], ['x', -6.6, -2.4, 1.3], ['z', 4.9, 8.4, 1.3],
];
/** Which room a place is in; in a doorway, the nearer. */
export const medicaRoom = (x, z) => Object.keys(ROOMS).find(n => { const r = ROOMS[n]; return x > r.x0 - 0.1 && x < r.x1 + 0.1 && z > r.z0 - 0.1 && z < r.z1 + 0.1; }) || 'hall';
/* Where a bed's middle is, and which way whoever is in it has his feet. */
const NEAR = 1.16;                                     // from the wall behind the pillow
export const BEDS = [
  ...[12.3, 9.5, 6.7, 3.9, 1.1, -1.7].map(z => ({ x: -W + NEAR, z, yaw: PI / 2 })),
  { x: -5.4, z: 4.8 - NEAR, yaw: PI, quiet: true }, { x: -3.2, z: 4.8 - NEAR, yaw: PI, quiet: true },
];
export const TABLE = { x: -0.4, z: -9.6, y: 0.92, long: 2.1, deep: 0.76 };
const STEP = { x0: -6.5, x1: -4.8, z0: -14, z1: -7.0, y: 0.26 };
export const MATTRESS = 0.60;

export function makeMedica(seed = 11) {
  const k = kit(seed), { m, rnd, pick } = k, jobs = [], looks = [], lamps = [], seats = [], basins = [];
  const world = (x, y, z) => [m.o[0] + x * m.c + z * m.s, m.o[1] + y, m.o[2] - x * m.s + z * m.c];
  const box = (x, z, hw, hd, hi, yaw = 0) => { const [a, , b] = world(x, 0, z); k.solid(a, b, hw, hd, Math.atan2(m.s, m.c) + yaw, 0, hi); };
  const job = (what, x, z, yaw, o = {}) => { const [a, , b] = world(x, 0, z); jobs.push({ job: what, x: a, z: b, yaw: Math.atan2(m.s, m.c) + yaw, ...o }); };
  const look = (x, z, near, label, text, title = label) => { const [a, , b] = world(x, 0, z); looks.push({ x: a, z: b, near, label, title, text }); };
  /* Work on a wall of a room, standing in there and looking at it: +z is
     toward you, and `u` is where along it in the room's own metres. */
  const on = (name, side, u, fn) => {
    const r = ROOMS[name];
    if (side === 'back') m.at(u, 0, r.z0, 0, fn); else if (side === 'front') m.at(u, 0, r.z1, PI, fn);
    else if (side === 'left') m.at(r.x0, 0, u, PI / 2, fn); else m.at(r.x1, 0, u, -PI / 2, fn);
  };
  const lamp = (name, side, u, power = 0.9, y = 2.15) => on(name, side, u, () => { k.sconce(0, y, 0, 0.055); const [x, h, z] = world(0, y + 0.1, 0.5); lamps.push({ x, y: h, z, power, reach: 12, color: 0xffd9a4, room: name }); });

  /* ---------------- walls, floors and ceilings ---------------- */
  for (const [name, r] of Object.entries(ROOMS)) {
    const H = r.high;
    for (const side of ['back', 'front', 'left', 'right']) {
      const flat = side === 'back' || side === 'front', plane = { back: r.z0, front: r.z1, left: r.x0, right: r.x1 }[side], [a, b] = flat ? [r.x0, r.x1] : [r.z0, r.z1];
      const holes = DOORS.filter(d => (d[0] === 'z') === flat && Math.abs(d[1] - plane) < 0.15 && d[2] > a && d[2] < b).map(d => [d[2], d[3]]);
      if (name === 'hall' && side === 'front') holes.push([0, 1.7]);
      holes.sort((p, q) => p[0] - q[0]);
      const piece = (u0, u1, y0, y1) => {
        if (u1 - u0 < 0.01) return;
        on(name, side, (u0 + u1) / 2, () => {
          const h = (u1 - u0) / 2, dado = Math.min(1.3, y1);
          if (y0 < dado) { k.wall([-h, y0, 0], [h, y0, 0], [h, dado, 0], [-h, dado, 0], L.ASHLAR, TILE, { sh: [0.72, 0.72, 0.98, 0.98] }); m.as('trim', () => { m.box(0, 1.32, 0.02, h * 2, 0.08, 0.06, L.BEAM, RAIL, { skip: 'blr' }); m.box(0, 0.07, 0.015, h * 2, 0.14, 0.03, L.BEAM, RAIL, { skip: 'bdlr' }); }); }
          const lo = Math.max(y0, dado);
          if (y1 > lo) k.wall([-h, lo, 0], [h, lo, 0], [h, y1, 0], [-h, y1, 0], L.PLASTER, LIME, { sh: [1, 1, 0.82, 0.82] });
          if (y0 < 0.5) { const [x, , z] = world(0, 0, -0.05); k.solid(x, z, h, 0.05, Math.atan2(m.s, m.c), 0, 9); k.bars[k.bars.length - 1].bare = true; }
        });
      };
      let u = a;
      for (const [c, w] of holes) {
        piece(u, c - w / 2, 0, H); piece(c - w / 2, c + w / 2, OPEN, H); u = c + w / 2;
        on(name, side, c, () => {                              // the frame of it, and half the thickness of the wall
          for (const q of [-1, 1]) m.quad(...(q < 0 ? [[-w / 2, 0, 0], [-w / 2, 0, -0.1], [-w / 2, OPEN, -0.1], [-w / 2, OPEN, 0]] : [[w / 2, 0, -0.1], [w / 2, 0, 0], [w / 2, OPEN, 0], [w / 2, OPEN, -0.1]]), L.BEAM, RAIL, { sh: 0.8 });
          m.quad([-w / 2, OPEN, 0], [-w / 2, OPEN, -0.1], [w / 2, OPEN, -0.1], [w / 2, OPEN, 0], L.BEAM, RAIL, { sh: 0.6 });
          m.quad([-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, 0, -0.1], [-w / 2, 0, -0.1], L.FLAG, 0xa8a69c);
          m.as('trim', () => { for (const q of [-1, 1]) m.box(q * (w / 2 + 0.07), OPEN / 2, 0.03, 0.14, OPEN, 0.08, L.BEAM, RAIL, { skip: 'bd' }); m.box(0, OPEN + 0.08, 0.035, w + 0.34, 0.16, 0.1, L.BEAM, RAIL, { skip: 'b' }); });
        });
      }
      piece(u, b, 0, H);
    }
    // the floor, darker along the walls; scrubbed pale everywhere else
    const nx = Math.ceil((r.x1 - r.x0) / 1.4), nz = Math.ceil((r.z1 - r.z0) / 1.4), X = i => r.x0 + (r.x1 - r.x0) * i / nx, Z = j => r.z0 + (r.z1 - r.z0) * j / nz;
    const dim = (x, z) => 1 - 0.26 * Math.pow(1 - Math.min(1, Math.min(x - r.x0, r.x1 - x, z - r.z0, r.z1 - z) / 1.4), 2);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const c = [[X(i), Z(j + 1)], [X(i + 1), Z(j + 1)], [X(i + 1), Z(j)], [X(i), Z(j)]]; m.quad(...c.map(([x, z]) => [x, 0, z]), L.FLAG, 0xb9b6aa, { u0: X(i), v0: -Z(j + 1), sh: c.map(q => dim(...q)) }); }
    k.wall([r.x1, H, r.z1], [r.x0, H, r.z1], [r.x0, H, r.z0], [r.x1, H, r.z0], L.PLASTER, 0xe6e2d6, { sh: 0.8 });
    m.as('trim', () => { const wide = r.x1 - r.x0, n = Math.round((r.z1 - r.z0) / 2.4); if (name !== 'pass') for (let i = 0; i < n; i++) m.box((r.x0 + r.x1) / 2, H - 0.12, r.z0 + (i + 0.5) * (r.z1 - r.z0) / n, wide, 0.24, 0.2, L.BEAM, 0x7a6048, { skip: 'ulr' }); });
  }
  on('hall', 'front', 0, () => { const w = 0.85; k.mind([-w, 0, -0.1], [w, 0, -0.1], [w, OPEN, -0.1], [-w, OPEN, -0.1]); k.panes.push([world(-w, 0, -0.1), world(w, 0, -0.1), world(w, OPEN, -0.1), world(-w, OPEN, -0.1)]); });
  k.solid(0, D + 0.1, 0.9, 0.05, 0, 0, 9); k.bars[k.bars.length - 1].bare = true;

  /* ---------------- things there are several of ---------------- */
  const paper = (x, y, z, yaw = 0, w = 0.21, d = 0.29) => m.box(x, y + 0.004, z, w, 0.007, d, L.PLASTER, pick([0xf0e8d0, 0xe8dec4]), { yaw, skip: 'd' });
  const jar = (x, y, z, r, h, tint) => m.turned(x, y, z, [[r, 0], [r * 1.03, h * 0.72], [r * 0.8, h * 0.8], [r * 0.85, h * 0.86], [r * 0.85, h]], 8, L.PLASTER, tint, { lid: L.PLANK, lidTint: 0x8a6a48 });
  const bottle = (x, y, z, h, tint) => m.turned(x, y, z, [[h * 0.22, 0], [h * 0.23, h * 0.6], [h * 0.08, h * 0.78], [h * 0.1, h]], 7, L.GLASS, tint, { lid: L.PLANK });
  const GLASSES = [0x4a6a4a, 0x7a5a2a, 0x5a7a8a, 0x8a9a9a, 0x6a4a3a, 0x3a4a6a];
  const folded = (x, y, z, n, tint = LINEN, w = 0.42, d = 0.3) => { for (let i = 0; i < n; i++) m.box(x + (rnd() - 0.5) * 0.02, y + 0.03 + i * 0.06, z, w, 0.052, d, L.CLOTH, tint, { yaw: (rnd() - 0.5) * 0.08, skip: i ? 'd' : '' }); };
  const roll = (x, y, z, r = 0.035) => m.turned(x, y, z, [[r, 0], [r, 0.09]], 9, L.CLOTH, LINEN, { lid: L.CLOTH });
  /* A bed, with its head at the wall. Along z: the pillow is at -z. */
  const bed = ({ x, z, yaw }, i) => m.at(x, 0, z, yaw, () => {
    const w = 0.94, l = 1.98;
    m.as('trim', () => {
      for (const [e, h] of [[-1, 1.12], [1, 0.80]]) { for (const q of [-1, 1]) m.turned(q * w / 2, 0, e * l / 2, [[0.028, 0], [0.024, h], [0.036, h + 0.02], [0.02, h + 0.06]], 7, L.IRON, IRON); for (const f of [0.52, 0.98]) m.box(0, h * f, e * l / 2, w, 0.03, 0.03, L.IRON, IRON, { skip: 'lr' }); for (let j = 1; j < 5; j++) m.box((j / 5 - 0.5) * w, h * 0.75, e * l / 2, 0.016, h * 0.46, 0.016, L.IRON, IRON, { skip: 'ud' }); }
      m.box(0, 0.36, 0, w, 0.08, l, L.IRON, IRON, { skip: 'fb' });
    });
    m.box(0, 0.50, 0, w - 0.04, 0.20, l - 0.08, L.CLOTH, 0xe2dccb, { foot: 0.7 });
    m.box(0, MATTRESS + 0.045, -0.77, 0.62, 0.11, 0.34, L.CLOTH, 0xfaf6ea, { taper: 0.86 });
    box(0, 0, w / 2 + 0.03, l / 2 + 0.03, 1.0);
    // the board with his name on it, hung at the foot
    m.as('fine', () => { m.box(0.12, 0.60, l / 2 + 0.03, 0.24, 0.30, 0.015, L.PLANK, WOOD, { skip: 'b' }); m.quad([0.03, 0.47, l / 2 + 0.041], [0.21, 0.47, l / 2 + 0.041], [0.21, 0.71, l / 2 + 0.041], [0.03, 0.71, l / 2 + 0.041], L.PLASTER, 0xf0e8d0); });
    // a small cupboard beside the pillow, with a jug
    const s = i === 7 ? -1 : 1;
    m.at(s * 0.80, 0, -0.76, 0, () => { m.box(0, 0.33, 0, 0.40, 0.66, 0.38, L.PLANK, WOOD, { skip: 'd', foot: 0.7 }); m.as('fine', () => { m.turned(-0.06, 0.66, 0, [[0.05, 0], [0.075, 0.07], [0.045, 0.16], [0.055, 0.20]], 9, L.PLASTER, pick([0xd8d4c4, 0xb8c4c8]), { lid: L.IRON, lidTint: 0x5a6a70 }); m.turned(0.10, 0.66, 0.05, [[0.03, 0], [0.034, 0.08]], 8, L.PLASTER, 0xe0dccc, { lid: L.IRON, lidTint: 0x5a6a70 }); }); box(0, 0, 0.21, 0.20, 0.8); });
  });
  BEDS.forEach(bed);
  /* A tall counter with doors under it, backed on to a wall. */
  const counter = (len, o = {}) => {
    m.box(0, 0.50, 0.31, len, 1.0, 0.58, L.PLANK, o.tint || 0x7e8c80, { skip: 'bd', foot: 0.7 }); m.box(0, 1.03, 0.32, len + 0.06, 0.06, 0.68, L.FLAG, 0xd6d4ca, { skip: 'b' });
    m.as('fine', () => { const n = Math.max(1, Math.round(len / 0.62)); for (let i = 0; i < n; i++) { const x = (i + 0.5) / n * len - len / 2; m.box(x, 0.46, 0.605, len / n - 0.08, 0.76, 0.02, L.PLANK, 0x8c9a8c, { skip: 'b' }); m.turned(x + (i & 1 ? -1 : 1) * (len / n / 2 - 0.10), 0.55, 0.625, [[0.018, 0], [0.018, 0.03]], 6, L.IRON, BRASS, { lid: L.IRON }); } });
    box(0, 0.33, len / 2 + 0.03, 0.34, 1.1);
  };
  /* Shelves with jars and bottles in rows. */
  const shelf = (len, ys, o = {}) => { for (const y of ys) {
    m.as('trim', () => m.box(0, y, 0.15, len, 0.04, 0.30, L.PLANK, o.wood || WOOD, { skip: 'b' }));
    m.as('fine', () => { for (let e = -len / 2 + 0.10; e < len / 2 - 0.07;) {
      if (rnd() < (o.books || 0)) { const h = 0.20 + rnd() * 0.09, w = 0.03 + rnd() * 0.03; m.box(e, y + 0.02 + h / 2, 0.13, w, h, 0.17, L.CLOTH, pick([0x5a3a2c, 0x3a4a3c, 0x6a5a3a, 0x3a3f52, 0x7a4a38]), { skip: 'bd' }); e += w + 0.004; continue; }
      if (o.books) { e += 0.12; continue; }
      const r = 0.045 + rnd() * 0.035; if (rnd() < 0.55) jar(e, y + 0.02, 0.14, r, 0.14 + rnd() * 0.10, pick([0xe4e0d0, 0xd0c8b0, 0xb8c4c0, 0xc8b89a])); else bottle(e, y + 0.02, 0.14, 0.18 + rnd() * 0.09, pick(GLASSES)); e += r * 2 + 0.05 + rnd() * 0.05;
    } });
  } };
  /* Somewhere to wash: a stone bowl on a foot, a copper tap over it, a towel. */
  const basin = () => {
    m.turned(0, 0, 0.36, [[0.20, 0], [0.12, 0.10], [0.10, 0.62], [0.26, 0.80], [0.30, 0.92], [0.26, 0.93], [0.20, 0.84], [0.01, 0.80]], 18, L.ASHLAR, 0xdedbd0, { sh: [0.6, 0.8, 0.9, 0.9, 1, 1, 0.8, 0.7] });
    m.turned(0, 0.85, 0.36, [[0.225, 0], [0.01, 0.001]], 16, L.GLASS, 0x7a98a2);
    m.as('fine', () => { m.box(0, 1.22, 0.04, 0.045, 0.6, 0.045, L.IRON, COPPER, { skip: 'ud' }); m.box(0, 1.24, 0.17, 0.035, 0.035, 0.26, L.IRON, COPPER); m.box(0, 1.20, 0.29, 0.03, 0.07, 0.03, L.IRON, COPPER); m.box(0, 1.30, 0.10, 0.12, 0.02, 0.02, L.IRON, BRASS); m.box(0.48, 1.32, 0.06, 0.40, 0.025, 0.025, L.IRON, IRON); m.box(0.48, 1.06, 0.085, 0.30, 0.52, 0.02, L.CLOTH, LINEN); m.box(0.18, 0.95, 0.30, 0.08, 0.03, 0.05, L.PLASTER, 0xe8d8a0); });
    const [x, , z] = world(0, 0, 0.36); k.post(x, z, 0.31, 0, 1); basins.push({ x, z });
  };
  /* A screen of cloth in a frame, in three folds. */
  const screen = (x, z, yaw) => m.at(x, 0, z, yaw, () => { for (const i of [-1, 0, 1]) m.at(i * 0.52, 0, (i ? 0.08 : 0), i * 0.32 + (i ? 0 : -0.1), () => { m.as('trim', () => { for (const q of [-1, 1]) m.box(q * 0.27, 0.86, 0, 0.035, 1.72, 0.035, L.BEAM, WOOD, { skip: 'd' }); for (const y of [0.14, 1.68]) m.box(0, y, 0, 0.54, 0.035, 0.03, L.BEAM, WOOD, { skip: 'lr' }); }); m.box(0, 0.91, 0, 0.51, 1.5, 0.012, L.CLOTH, 0xdcdccc, { foot: 0.8 }); }); box(0, 0.04, 0.80, 0.10, 1.7); });
  const settle = (len, tint = WOOD) => {                      // a bench against a wall, and places on it
    m.as('trim', () => { m.box(0, 0.44, 0.28, len, 0.05, 0.40, L.PLANK, tint); m.box(0, 0.86, 0.06, len, 0.22, 0.04, L.PLANK, tint, { skip: 'b' }); for (const q of [-1, 0, 1]) m.box(q * (len / 2 - 0.15), 0.21, 0.28, 0.06, 0.42, 0.34, L.BEAM, DARK, { skip: 'ud' }); });
    box(0, 0.26, len / 2, 0.22, 0.6);
    for (let i = 0, n = Math.floor(len / 0.8); i < n; i++) { const [x, , z] = world((i + 0.5 - n / 2) * 0.8, 0, 0.30); seats.push({ x, z, yaw: Math.atan2(m.s, m.c), sit: 0.47 }); }
  };
  /* A man drawn front on, with the parts of him named in lines at the side. */
  const chart = (w = 0.86, h = 1.3) => {
    m.box(0, 1.95, 0.025, w, h, 0.02, L.PLASTER, 0xe9dfc2, { skip: 'b' }); m.as('fine', () => {
      for (const q of [-1, 1]) m.box(0, 1.95 + q * h / 2, 0.035, w + 0.08, 0.045, 0.045, L.BEAM, DARK, { skip: 'b' });
      const S = h / 1.9, INK = 0x4a3428, RED = 0x9a4436, L2 = (a, b, c, d, t = 0.022, tint = INK) => m.brace(a * S, 1.95 + b * S, c * S, 1.95 + d * S, 0.037, t, 0.003, L.PLASTER, tint);
      for (let i = 0; i < 12; i++) { const a = i * TAU / 12, b = a + TAU / 12; L2(Math.sin(a) * 0.09, 0.66 + Math.cos(a) * 0.115, Math.sin(b) * 0.09, 0.66 + Math.cos(b) * 0.115, 0.014); }
      L2(0, 0.54, 0, 0.02, 0.026); L2(-0.17, 0.46, 0.17, 0.46); L2(-0.10, 0.02, 0.10, 0.02, 0.04);
      for (let i = 0; i < 5; i++) for (const q of [-1, 1]) L2(0, 0.42 - i * 0.055, q * (0.14 - i * 0.008), 0.385 - i * 0.055, 0.012);
      for (const q of [-1, 1]) { L2(q * 0.17, 0.46, q * 0.23, 0.18); L2(q * 0.23, 0.18, q * 0.27, -0.08); L2(q * 0.08, 0.0, q * 0.10, -0.38, 0.026); L2(q * 0.10, -0.38, q * 0.10, -0.74); L2(q * 0.10, -0.74, q * 0.15, -0.77); }
      L2(0.03, 0.36, 0.05, 0.28, 0.06, RED); L2(0.04, 0.3, -0.06, -0.3, 0.007, RED); L2(0.04, 0.3, 0.08, -0.6, 0.007, RED);
      for (const [y, q] of [[0.6, 1], [0.3, 1], [0.1, -1], [-0.2, 1], [-0.5, -1]]) { L2(q * 0.12, y, q * 0.36, y + 0.03, 0.005); L2(q * 0.37, y + 0.05, q * 0.50, y + 0.05, 0.010); L2(q * 0.37, y + 0.02, q * 0.47, y + 0.02, 0.010); }
    });
  };

  /* ---------------- the hall ---------------- */
  on('hall', 'left', 12.0, () => k.hearth(1.8, 1.05, L.BRICK, 0xa88a78, { ceiling: ROOMS.hall.high, mantel: RAIL }));
  k.solid(-6.1, 12.0, 0.42, 0.92, 0, 0, 9);
  on('hall', 'front', 3.9, () => { settle(3.6); k.window(-0.9, 1.6, 1.0, 1.8, RAIL); k.window(0.9, 1.6, 1.0, 1.8, RAIL); });
  on('hall', 'front', -3.2, () => { settle(2.6); k.window(0, 1.6, 1.0, 1.8, RAIL); });
  on('hall', 'back', -4.0, () => settle(3.2)); on('hall', 'right', 12.2, () => settle(1.8));
  on('hall', 'left', 6.4, basin);
  m.at(3.9, 0, 7.5, 0, () => {                                 // the desk, and the book everybody is in
    m.box(0, 0.42, 0, 2.2, 0.84, 0.72, L.PLANK, WOOD, { skip: 'd', foot: 0.7 }); m.box(0, 0.87, 0, 2.34, 0.06, 0.84, L.PLANK, 0x84654a); m.as('fine', () => {
      for (const q of [-1, 1]) m.box(q * 0.17 - 0.1, 0.93, -0.08, 0.33, 0.05, 0.44, L.PLASTER, 0xf0e8d0, { lean: q * -0.05 }); m.box(-0.1, 0.905, -0.08, 0.72, 0.012, 0.48, L.CLOTH, 0x4a3428);
      for (let i = 0; i < 9; i++) for (const q of [-1, 1]) m.box(q * 0.17 - 0.1, 0.958, -0.24 + i * 0.04, 0.20 + (i * q * 7 % 5) * 0.012, 0.002, 0.008, L.PLASTER, 0x5a4a3c, { lean: q * -0.05, skip: 'dlrfb' });
      m.turned(0.62, 0.9, -0.1, [[0.035, 0], [0.04, 0.04], [0.02, 0.05]], 8, L.IRON, 0x2a2c30, { lid: L.IRON }); for (let i = 0; i < 3; i++) paper(-0.78 + i * 0.02, 0.90 + i * 0.008, 0.05, i * 0.2); m.turned(0.88, 0.9, 0.12, [[0.06, 0], [0.02, 0.02], [0.015, 0.16]], 8, L.IRON, BRASS); m.box(0.88, 1.06, 0.12, 0.26, 0.012, 0.012, L.IRON, BRASS); for (const q of [-1, 1]) { m.box(0.88 + q * 0.12, 1.02, 0.12, 0.004, 0.08, 0.004, L.IRON, BRASS); m.turned(0.88 + q * 0.12, 0.97, 0.12, [[0.01, 0], [0.045, 0.012]], 9, L.IRON, BRASS); } });
    box(0, 0, 1.12, 0.40, 1);
    job('write', -0.1, -0.74, 0, { named: 'clerk', high: 0.90 });
  });
  on('hall', 'back', 3.9, () => { shelf(2.6, [1.7, 2.1, 2.5], { books: 0.9 }); });
  on('hall', 'right', 6.4, () => { m.box(0, 1.85, 0.03, 0.95, 1.05, 0.03, L.PLANK, RAIL, { skip: 'b' }); m.as('fine', () => { for (let i = 0; i < 8; i++) m.box(-0.06 + (i % 3) * 0.04, 2.2 - i * 0.095, 0.048, 0.60 + (i * 5 % 4) * 0.05, 0.026, 0.003, L.PLASTER, 0xe8e4d4, { skip: 'b' }); }); look(0, 0.5, 1.5, 'A NOTICE', 'WASH YOUR HANDS.\n\nNobody is sent away for want of money. You are seen to first and you settle afterwards, in coin or in work.\n\nIf you feel faint, say so and sit on the floor. It is a shorter fall.'); });

  /* ---------------- the ward ---------------- */
  for (const z of [10.9, 8.1, 5.3, 2.5, -0.3]) on('ward', 'left', z, () => k.window(0, 1.65, 1.05, 1.85, RAIL));
  for (const x of [-12.9, -9.2]) on('ward', 'front', x, () => k.window(0, 1.65, 1.05, 1.85, RAIL));
  on('ward', 'right', 3.1, () => {
    counter(6.6); m.as('fine', () => {
      folded(-2.8, 1.06, 0.28, 4); folded(-2.3, 1.06, 0.28, 3, 0xd8dcd0); for (let i = 0; i < 5; i++) roll(-1.75 + (i % 3) * 0.085, 1.06, 0.22 + (i > 2 ? 0.09 : 0));
      paper(-0.1, 1.06, 0.40, 0.06); paper(0.34, 1.06, 0.30, -0.3); for (let i = 0; i < 6; i++) paper(0.72 + i * 0.004, 1.06 + i * 0.007, 0.26, i * 0.05); m.turned(0.20, 1.06, 0.18, [[0.03, 0], [0.034, 0.04], [0.018, 0.05]], 8, L.IRON, 0x2a2c30, { lid: L.IRON });
      m.turned(1.5, 1.06, 0.30, [[0.14, 0], [0.19, 0.08], [0.18, 0.085], [0.12, 0.02]], 14, L.IRON, COPPER, { lid: L.IRON, lidTint: 0x8aa0a4 }); for (let i = 0; i < 6; i++) bottle(2.05 + i * 0.14, 1.06, 0.18 + (i & 1) * 0.08, 0.20 + (i % 3) * 0.03, GLASSES[i]);
    });
    m.at(0.8, 0.75, 0, 0, () => shelf(3.4, [1.25, 1.65]));
    job('write', -0.1, 1.02, PI, { named: 'mola', high: 1.08 }); job('roll', -1.9, 1.02, PI, { high: 1.08 });
    look(0.8, 0.5, 1.45, 'A TREATMENT REPORT', 'BED FOUR. Fell off a roof. He says that he was pushed by the wind.\n\nTwo ribs, one wrist, and a good deal of pride. Bound the ribs, set the wrist, and left the rest alone.\n\nHe may go home when he can laugh without holding his side.');
  });
  on('ward', 'back', -9.3, () => { counter(3.2); m.as('fine', () => { m.turned(-0.9, 1.06, 0.3, [[0.10, 0], [0.13, 0.10], [0.08, 0.26], [0.09, 0.30]], 12, L.PLASTER, 0xd8d4c4, { lid: L.IRON, lidTint: 0x5a6a70 }); folded(0.2, 1.06, 0.3, 5); folded(0.8, 1.06, 0.3, 2, 0x8a9aa0); }); });
  on('ward', 'back', -13.2, () => k.door(1.1, 2.15, 0x5c6e62));        // the stair to the rest of it: shut, for they are asleep
  look(-13.2, -4.7, 1.5, 'A SHUT DOOR', 'A card is pinned to it.\n\nSTAIR TO THE UPPER WARDS. PEOPLE ARE ASLEEP UP THERE. IF YOU ARE NOT CARRYING ONE OF THEM, USE ANOTHER DOOR.', 'THE STAIR');
  on('ward', 'right', 12.6, basin);
  screen(-12.9, 5.35, 0); screen(-12.9, -3.2, 0.1);

  /* ---------------- the quiet room ---------------- */
  on('quiet', 'back', -4.2, () => { counter(3.4); m.as('fine', () => { bottle(-1.2, 1.06, 0.2, 0.24, 0x7a5a2a); bottle(-1.0, 1.06, 0.26, 0.19, 0x4a6a4a); m.turned(0.9, 1.06, 0.3, [[0.13, 0], [0.18, 0.08], [0.17, 0.085], [0.11, 0.02]], 14, L.PLASTER, 0xe6e2d4, { lid: L.IRON, lidTint: 0x8aa0a4 }); folded(0.2, 1.06, 0.28, 3); }); m.at(0, 0, 0, 0, () => shelf(2.4, [1.95])); });
  k.stool(-4.3, 1.9); k.stool(-2.4, 2.1);

  /* ---------------- the passage ---------------- */
  for (const z of [3.2, -2.8]) { on('pass', 'left', z, () => { m.box(0, 1.9, 0.03, 0.7, 0.9, 0.03, L.PLANK, WOOD, { skip: 'b' }); m.as('fine', () => { for (let i = 0; i < 4; i++) m.quad([-0.30 + (i & 1) * 0.31, 1.94 - (i >> 1) * 0.42, 0.05], [-0.02 + (i & 1) * 0.31, 1.94 - (i >> 1) * 0.42, 0.05], [-0.02 + (i & 1) * 0.31, 2.30 - (i >> 1) * 0.42, 0.05], [-0.30 + (i & 1) * 0.31, 2.30 - (i >> 1) * 0.42, 0.05], L.PLASTER, 0xf0e8d0); }); }); }
  look(-1.55, -2.8, 1.35, 'THE LIST', 'WHOSE TURN IT IS.\n\nRe\'lar are called in the order they are written here, for whatever comes through the door. Bring what the work needs. Do not bring what it does not need.\n\nOne name has a line through it and the word FAINTED.');

  /* ---------------- the linen room ---------------- */
  m.at(8.5, 0, -3.5, 0, () => {                                // the copper, bricked in, with its fire under it
    m.turned(0, 0, 0, [[0.98, 0], [0.96, 0.95], [0.86, 1.02], [0.80, 1.02], [0.76, 0.94], [0.70, 0.70]], 20, L.BRICK, 0x9a6a58, { sh: [0.6, 0.95, 1, 1, 0.8, 0.6] }); m.turned(0, 0.93, 0, [[0.79, 0.08], [0.86, 0.11], [0.86, 0.13], [0.77, 0.09], [0.76, -0.10]], 20, L.IRON, COPPER); m.turned(0, 0.87, 0, [[0.77, 0], [0.01, 0.01]], 18, L.GLASS, 0xb8c0ba, { glow: -0.1 });
    m.as('fine', () => { for (let i = 0; i < 7; i++) { const a = i * 2.4, r = 0.20 + (i * 0.37 % 1) * 0.36; m.box(Math.sin(a) * r, 0.885, Math.cos(a) * r, 0.30, 0.05, 0.16, L.CLOTH, LINEN, { yaw: a, lean: 0.12 }); } });
    m.box(0, 0.30, 0.93, 0.62, 0.50, 0.14, L.IRON, IRON, { skip: 'b' }); m.quad([-0.22, 0.14, 1.005], [0.22, 0.14, 1.005], [0.22, 0.44, 1.005], [-0.22, 0.44, 1.005], L.EARTH, 0xff9a48, { glow: -2.4, sh: [1.2, 1.2, 0.7, 0.7] });
    m.box(0.6, 2.4, -0.9, 0.5, 3.0, 0.5, L.BRICK, 0x9a6a58, { skip: 'ud' });
    const [x, , z] = world(0, 0, 0); k.post(x, z, 1.0, 0, 1.05);
    job('stir', -1.30, 0.0, PI / 2);
    look(-0.4, 0.7, 1.6, 'THE COPPER', 'It has a fire under it and it has not been cold for years. Linen goes in, and comes out when somebody has counted to six hundred.\n\nEverything that touches a wound has been in here first.');
  });
  for (const [z, off] of [[3.3, 0.2], [2.1, -0.3]]) {          // sheets on two lines, right across
    m.as('trim', () => m.box(6.2, 2.62, z, 7.4, 0.012, 0.012, L.CLOTH, 0x8a7a5a, { skip: 'lr' }));
    for (let i = 0; i < 3; i++) { const x = 4.2 + off + i * 1.75; if (x > 7.0) continue; const n = 7, w = 1.4; for (let j = 0; j < n; j++) { const a = x + (j / n - 0.5) * w, b = x + ((j + 1) / n - 0.5) * w, f = q => Math.sin(q * 5.1 + z) * 0.05, P = (q, y, kk) => [q, y, z + f(q) * kk]; for (const s of [1, -1]) m.quad(...(s > 0 ? [P(a, 0.95, 1), P(b, 0.95, 1), P(b, 2.62, 0.2), P(a, 2.62, 0.2)] : [P(b, 0.95, 1), P(a, 0.95, 1), P(a, 2.62, 0.2), P(b, 2.62, 0.2)]), L.CLOTH, 0xf4f0e4, { sh: [0.84, 0.84, 1, 1] }); } k.solid(x, z, w / 2, 0.06, 0, 0.9, 2.6); k.bars[k.bars.length - 1].bare = true; }
  }
  m.at(4.3, 0, -3.3, 0, () => {                                // where bandages are torn and rolled
    m.box(0, 0.86, 0, 2.6, 0.07, 1.0, L.PLANK, WOOD); m.as('trim', () => { for (const q of [-1, 1]) for (const e of [-1, 1]) m.box(q * 1.15, 0.41, e * 0.38, 0.09, 0.82, 0.09, L.BEAM, DARK, { skip: 'ud' }); }); box(0, 0, 1.3, 0.5, 0.95);
    m.as('fine', () => { for (let i = 0; i < 14; i++) roll(-1.05 + (i % 5) * 0.09, 0.895 + (i / 10 | 0) * 0.09, -0.12 + ((i / 5 | 0) % 2) * 0.09); folded(0.85, 0.895, 0.05, 6); folded(0.32, 0.895, -0.22, 3); });
    job('roll', -0.4, 0.86, PI, { high: 0.91 }); job('roll', 0.5, -0.86, 0, { high: 0.91, late: 1 });
  });
  for (const [x, z] of [[2.6, 4.1], [3.6, 4.2]]) { m.turned(x, 0, z, [[0.34, 0], [0.42, 0.42], [0.38, 0.42], [0.32, 0.30]], 14, L.PLANK, 0x8a6a48, { lid: L.CLOTH, lidTint: LINEN, sh: [0.6, 1, 0.9, 0.8] }); k.post(x, z, 0.42, 0, 0.6); }
  on('linen', 'right', 1.6, () => k.door(1.0, 2.1, 0x5c6e62));

  /* ---------------- the dispensary ---------------- */
  on('store', 'right', 9.5, () => { counter(7.6, { tint: 0x7a644c }); shelf(7.6, [1.45, 1.85, 2.25, 2.65]); });
  on('store', 'front', 10.4, () => { shelf(5.4, [0.35, 0.80, 1.25, 1.70, 2.15, 2.60]); box(0, 0.16, 2.7, 0.17, 2.8); });
  on('store', 'back', 12.0, () => {                            // a wall of small drawers
    m.box(0, 1.15, 0.22, 3.8, 2.3, 0.44, L.PLANK, 0x7a5a40, { skip: 'bd', foot: 0.7 }); m.as('fine', () => { for (let i = 0; i < 12; i++) for (let j = 0; j < 7; j++) { const x = (i - 5.5) * 0.31, y = 0.24 + j * 0.30; m.box(x, y, 0.445, 0.28, 0.26, 0.02, L.PLANK, 0x94704e, { skip: 'b' }); m.quad([x - 0.06, y + 0.02, 0.457], [x + 0.06, y + 0.02, 0.457], [x + 0.06, y + 0.08, 0.457], [x - 0.06, y + 0.08, 0.457], L.PLASTER, 0xf0e8d0); m.box(x, y - 0.05, 0.46, 0.03, 0.03, 0.02, L.IRON, BRASS); } }); box(0, 0.22, 1.9, 0.24, 2.4);
    look(0, 0.4, 1.6, 'THE DRAWERS', 'Eighty-four of them, each with a label. Nahlrout has four drawers to itself, because it is asked for the most.\n\nThe drawer marked TENNASIN has a lock on it. So does the one marked LAUDANUM.');
  });
  m.at(10.4, 0, 9.4, 0, () => {
    m.box(0, 0.90, 0, 2.4, 0.08, 1.0, L.FLAG, 0xd0cec4); m.as('trim', () => { for (const q of [-1, 1]) m.box(q * 1.0, 0.43, 0, 0.12, 0.86, 0.8, L.PLANK, DARK, { skip: 'ud' }); }); box(0, 0, 1.2, 0.5, 1);
    m.as('fine', () => { m.turned(0.35, 0.94, 0.30, [[0.07, 0], [0.05, 0.03], [0.095, 0.08], [0.11, 0.15], [0.095, 0.15], [0.05, 0.08]], 14, L.PLASTER, 0xe4e2da, { lid: L.EARTH, lidTint: 0x6a5a3a }); m.turned(-0.45, 0.94, -0.12, [[0.09, 0], [0.02, 0.03], [0.016, 0.26]], 10, L.IRON, BRASS); m.box(-0.45, 1.20, -0.12, 0.40, 0.014, 0.014, L.IRON, BRASS, { lean: 0.04 }); for (const q of [-1, 1]) { m.box(-0.45 + q * 0.19, 1.13, -0.12, 0.004, 0.13, 0.004, L.IRON, BRASS); m.turned(-0.45 + q * 0.19, 1.05, -0.12, [[0.01, 0], [0.06, 0.018]], 10, L.IRON, BRASS); } for (let i = 0; i < 5; i++) jar(-1.0 + i * 0.13, 0.94, 0.30, 0.045, 0.14, 0xe0dccc); paper(0.85, 0.94, -0.1, 0.2); for (let i = 0; i < 7; i++) m.turned(0.85 + (i % 4) * 0.09, 0.94, 0.25 + (i >> 2) * 0.09, [[0.02, 0], [0.024, 0.06], [0.012, 0.075]], 6, L.GLASS, 0x4a8a5a, { lid: L.PLANK }); });
    job('grind', 0.35, 0.80, PI, { high: 0.96 });
  });

  /* ---------------- the theatre ---------------- */
  { const { x, z, y, long, deep } = TABLE;
    m.at(x, 0, z, 0, () => {
      m.box(0, y - 0.045, 0, long, 0.09, deep, L.PLANK, 0xc8b08c); m.as('trim', () => { for (const q of [-1, 1]) for (const e of [-1, 1]) m.turned(q * (long / 2 - 0.16), 0, e * (deep / 2 - 0.12), [[0.05, 0], [0.04, 0.06], [0.055, 0.5], [0.04, 0.70], [0.06, y - 0.09]], 9, L.BEAM, DARK); m.box(0, 0.22, 0, long - 0.4, 0.05, 0.06, L.BEAM, DARK); });
      m.box(0, y + 0.012, 0, long - 0.1, 0.024, deep - 0.04, L.CLOTH, 0xf6f2e6); box(0, 0, long / 2, deep / 2, 1.0);
    });
    m.at(x + 1.55, 0, z + 0.55, 0, () => {                     // what is needed for a straight cut, on a small table
      m.box(0, 0.88, 0, 0.62, 0.05, 0.46, L.PLANK, WOOD); m.as('trim', () => { for (const q of [-1, 1]) for (const e of [-1, 1]) m.box(q * 0.26, 0.43, e * 0.18, 0.045, 0.86, 0.045, L.BEAM, DARK, { skip: 'ud' }); }); m.as('fine', () => { m.box(0, 0.911, 0, 0.56, 0.012, 0.40, L.CLOTH, 0xf6f2e6); for (let i = 0; i < 6; i++) m.box(-0.19 + i * 0.055, 0.922, 0.02, 0.012, 0.008, 0.17 - (i % 3) * 0.02, L.IRON, STEEL); bottle(0.18, 0.915, -0.10, 0.20, 0x7a4a1e); bottle(0.24, 0.915, 0.02, 0.18, 0xa8b8b8); roll(0.18, 0.915, 0.12); }); box(0, 0, 0.32, 0.24, 1);
      look(0, 0, 1.35, 'WHAT IS NEEDED', 'Boiled linen. A hooked needle. Gut. Alcohol, and iodine.\n\nThey are for a straight, shallow cut. There is no sympathy wax on the tray, because a straight, shallow cut does not need it.');
    });
  }
  { const { x0, x1, z0, z1, y } = STEP, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    m.box(cx, y / 2, cz, x1 - x0, y, z1 - z0, L.PLANK, 0x94785a, { skip: 'dlb' }); k.slabs = [{ x: cx, z: cz, hw: (x1 - x0) / 2, hd: (z1 - z0) / 2, y }];
    m.as('trim', () => { m.box(x1 - 0.06, y + 0.94, cz, 0.07, 0.06, z1 - z0 - 0.1, L.BEAM, RAIL); for (let i = 0; i <= 5; i++) m.box(x1 - 0.06, y + 0.46, z0 + 0.12 + i * (z1 - z0 - 0.24) / 5, 0.05, 0.92, 0.05, L.BEAM, RAIL, { skip: 'ud' }); });
    k.solid(x1 - 0.06, cz, 0.05, (z1 - z0) / 2, 0, 0, y + 1); k.bars[k.bars.length - 1].bare = true;
  }
  for (const x of [-4.4, -1.5, 1.5, 4.4]) on('theatre', 'back', x, () => k.window(0, 1.7, 1.3, 2.9, RAIL));
  on('theatre', 'back', 0.6, () => { counter(5.6); m.as('fine', () => { m.turned(-2.1, 1.06, 0.3, [[0.14, 0], [0.19, 0.08], [0.18, 0.085], [0.12, 0.02]], 14, L.IRON, COPPER, { lid: L.IRON, lidTint: 0x8aa0a4 }); folded(-1.3, 1.06, 0.3, 4); for (let i = 0; i < 6; i++) roll(-0.7 + (i % 3) * 0.09, 1.06, 0.22 + (i / 3 | 0) * 0.1); for (let i = 0; i < 5; i++) bottle(0.6 + i * 0.16, 1.06, 0.2, 0.22, GLASSES[i]); paper(1.8, 1.06, 0.36, 0.3); }); });
  on('theatre', 'right', -12.4, basin);
  on('theatre', 'right', -6.9, () => {                         // the cabinet, one door open and bottles to the back of it
    m.box(0, 1.1, 0.02, 1.4, 2.2, 0.04, L.PLANK, 0x5a4a3a, { skip: 'b' }); for (const q of [-1, 1]) m.box(q * 0.72, 1.1, 0.21, 0.05, 2.2, 0.42, L.PLANK, 0x7a5a40, { skip: 'bd' }); m.box(0, 2.22, 0.22, 1.56, 0.07, 0.48, L.PLANK, 0x7a5a40, { skip: 'b' }); m.box(0, 0.06, 0.21, 1.4, 0.12, 0.42, L.PLANK, 0x7a5a40, { skip: 'bd' });
    m.at(0, 0, 0.06, 0, () => shelf(1.38, [0.50, 0.92, 1.34, 1.76]));
    m.at(-0.72, 1.12, 0.42, -1.9, () => { m.box(0.34, 0, 0, 0.68, 2.08, 0.035, L.PLANK, 0x84644a); }); m.at(0.72, 1.12, 0.42, PI + 0.0, () => m.box(0.35, 0, 0, 0.68, 2.08, 0.035, L.PLANK, 0x84644a)); box(0, 0.22, 0.76, 0.24, 2.2);
    look(0, 0.4, 1.35, 'THE CABINET', 'It is full to the back. The bottles that numb are on the top shelf and the bottles that wake are on the bottom one, so that nobody can mix them up in a hurry.\n\nA slip of paper says: ASK WHAT HE HAS TAKEN ALREADY. HE WILL SAY NOTHING. SMELL HIS BREATH.');
  });
  on('theatre', 'left', -6.1, () => chart()); on('theatre', 'front', 3.6, () => chart());
  look(3.6, -5.5, 1.4, 'A CHART', 'A man drawn from the front, with his bones in brown and his blood in red. There is a name against every part.\n\nSomebody has written beside the head: OFTEN EMPTY. Somebody else has written: SEE ME. A.');
  for (let i = 0; i < 3; i++) jobs.push({ job: 'watch', x: -5.7, z: -8.4 - i * 1.5, y: STEP.y, yaw: PI / 2, class: true });
  for (const [x, z, yaw] of [[-2.2, -8.1, 2.3], [-2.4, -11.0, 0.95]]) jobs.push({ job: 'watch', x, z, yaw, class: true });
  jobs.push({ job: 'teach', x: 0.9, z: -8.55, yaw: PI + 0.9, named: 'arwyl' }, { job: 'stitch', x: -0.42, z: -8.78, yaw: PI, named: 'stitcher', high: 1.08 }, { job: 'fetch', x: 1.35, z: -5.9, yaw: PI + 0.35, named: 'geri' });

  /* ---------------- his study ---------------- */
  m.at(11.4, 0, -10.4, 0, () => {
    m.box(0, 0.76, 0, 2.0, 0.06, 0.95, L.PLANK, 0x7a5238); for (const q of [-1, 1]) m.box(q * 0.72, 0.37, 0, 0.46, 0.73, 0.80, L.PLANK, 0x6a4630, { skip: 'du', foot: 0.7 }); box(0, 0, 1.0, 0.48, 0.9);
    m.as('fine', () => { for (let i = 0; i < 5; i++) paper(-0.62 + i * 0.012, 0.79 + i * 0.008, 0.1, i * 0.07); paper(0.05, 0.79, -0.18, 0.05); for (let i = 0; i < 4; i++) m.box(0.68, 0.815 + i * 0.045, 0.12, 0.24, 0.04, 0.32, L.CLOTH, [0x5a3a2c, 0x3a4a3c, 0x6a5a3a, 0x3a3f52][i], { yaw: i * 0.13 }); m.turned(0.34, 0.79, 0.2, [[0.04, 0], [0.046, 0.09]], 9, L.PLASTER, 0xd8d4c4, { lid: L.PLANK, lidTint: 0x4a3018 }); });
    k.candle(-0.3, 0.79, 0.28, 0.12);
    job('write', 0.05, -0.78, 0, { named: 'desk', high: 0.80, sit: 0.46 }); { const [x, , z] = world(0.05, 0, -0.78); m.at(x, 0, z, 0, () => k.stool(0, 0, 0.001, 0x7a5238)); k.post(x, z, 0.17, 0, 0.5); }
    look(0.4, 0.3, 1.45, 'MASTER ARWYL\'S DESK', 'A letter to somebody\'s mother is lying where he left it. It says that her son is well, that the arm will be as good as new, and that he has asked the boy to write to her himself.\n\nBeside it are a cup of cold tea and a second pair of spectacles.');
  });
  for (const x of [8.8, 13.4]) on('study', 'back', x, () => { shelf(2.6, [0.12, 0.52, 0.92, 1.32, 1.72, 2.12], { books: 0.95, wood: DARK }); m.as('trim', () => { for (const q of [-1, 1]) m.box(q * 1.32, 1.25, 0.16, 0.06, 2.5, 0.32, L.PLANK, DARK, { skip: 'bd' }); m.box(0, 2.5, 0.16, 2.7, 0.07, 0.36, L.PLANK, DARK, { skip: 'b' }); }); box(0, 0.16, 1.35, 0.18, 2.5); });
  on('study', 'back', 11.1, () => k.window(0, 1.3, 1.2, 1.9, RAIL)); for (const z of [-11.8, -8.2]) on('study', 'right', z, () => k.window(0, 1.3, 1.1, 1.9, RAIL));
  on('study', 'front', 12.6, () => chart()); on('study', 'front', 9.4, () => settle(1.9, 0x7a5238));
  m.quad([8.9, 0.012, -7.0], [13.7, 0.012, -7.0], [13.7, 0.012, -9.4], [8.9, 0.012, -9.4], L.CLOTH, 0x7a4a42); m.quad([9.15, 0.016, -7.25], [13.45, 0.016, -7.25], [13.45, 0.016, -9.15], [9.15, 0.016, -9.15], L.CLOTH, 0x9a7a5a);

  /* ---------------- the light ---------------- */
  lamp('hall', 'back', -1.9); lamp('hall', 'back', 1.9); lamp('hall', 'front', -1.4); lamp('hall', 'front', 1.6); lamp('hall', 'right', 10.8);
  lamp('ward', 'right', 10.6); lamp('ward', 'right', 7.0); lamp('ward', 'right', -0.8); lamp('ward', 'back', -11.6); lamp('ward', 'left', 13.7, 0.6);
  lamp('pass', 'right', 3.0, 0.7); lamp('pass', 'right', -2.6, 0.7); lamp('quiet', 'left', 1.2, 0.6); lamp('quiet', 'right', -2.6, 0.6);
  lamp('linen', 'left', -3.2, 0.8); lamp('linen', 'left', 3.0, 0.7); lamp('store', 'left', 6.6, 0.8); lamp('store', 'left', 12.2, 0.8); lamp('store', 'back', 14.5, 0.6, 2.7);
  lamp('theatre', 'front', -1.6, 1.1, 2.5); lamp('theatre', 'front', 1.6, 1.1, 2.5); lamp('theatre', 'left', -12.6, 0.8, 2.5); lamp('theatre', 'right', -11.2, 0.9, 2.4); lamp('theatre', 'right', -5.6, 0.7, 2.4);
  lamp('study', 'left', -12.2, 0.8); lamp('study', 'left', -6.4, 0.8); lamp('study', 'front', 14.3, 0.7);
  k.light(-5.3, 0.9, 12.0, 1.3, 9, 0xff8a3c);                  // the hearth, and then four that `physickers.js` moves about
  for (let i = 0; i < 4; i++) k.light(0, 2.2, 10, 0.8, 12, 0xffd9a4);

  const g = finish(k, {
    kind: 'medica', sides: [[1, 0, W], [-1, 0, W], [0, 1, D], [0, -1, D]], high: 5.3, start: [0, D - STEP_IN, PI], out: [0, D - 0.5], open: true, stage: null, bar: [0, 99, 0],
    amb: [0xe6e6e2, 0.27], key: [0xe4ecf4, 0.13, [4, 14, 6]], fog: [0x1c1c1a, 26, 70],
    jobs, looks, lit: lamps, beds: BEDS, seats, basins,
  });
  // limewash with none of the damp the streets have: every wall is one clean spot of the sheet
  g.traverse(o => { const a = o.isMesh && o.geometry.attributes.aTile; if (a) for (let i = 0; i < a.count; i++) if (a.getZ(i) === L.PLASTER) a.setXY(i, 0.31, 0.62); });
  return g;
}
