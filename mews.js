/* ============================================================
   MEWS — the inside of the house where students sleep

     the well          eight sides, a rose in the floor, the steward's desk,
                       and one stair that goes once round the wall
     the baths         on the ground floor, to the north
     the west wing     one floor up: single beds, for the Arcanum
     a passage         two floors up, to the south: Simmon's room, Wilem's,
                       a room for two, and a room to have to yourself
     the east wing     at the very top: bunks, for everybody else

   The wings go out like the points of a compass, so no room here is over
   another, and only the stair has to know how high he is. North is +x and
   east, where the door is, is +z. What the books say of it and what is ours
   is in LORE.md; who is in it is `lodgers.js`; what a bed costs is
   `student.js`. The rooms are laid by `halls.js`.
   ============================================================ */

import { L, STEP_IN } from './masonry.js';
import { kit, finish, floorOf } from './rooms.js';
import { shell, baseOf, roomAt, clean, OPEN, DARK, BRASS } from './halls.js';

const PI = Math.PI, TAU = PI * 2, RAD = PI / 180;
const OAK = 0x7d6046, PINE = 0x9a7a54, IRON = 0x3a3c40, LIME = 0xc6bda6, SHEET = 0xece6d6, COPPER = 0xb8734a;

/* ---------------- the stair ----------------
   Angles go round from the door by way of north. The ring is everything
   further out than IN; a landing is SILL either side of each wing's middle. */
const A = 5.6, IN = 4.15, UP = 2.8, SILL = 13.5 * RAD, STEPS = 14;
const EIGHTH = PI / 4;
/** How far out a place is, square to whichever of the eight walls it faces. */
const outward = (x, z) => { const a = Math.atan2(x, z), n = Math.round(a / EIGHTH) * EIGHTH; return x * Math.sin(n) + z * Math.cos(n); };
/** A point on the ring, `d` out, at an angle. */
const ring = (a, d) => { const n = Math.round(a / EIGHTH) * EIGHTH, r = d / Math.cos(a - n); return [Math.sin(a) * r, Math.cos(a) * r]; };
export function stairAt(x, z, top, foot) {
  if (outward(x, z) < IN) return 0;
  const a = ((Math.atan2(x, z) + SILL) % TAU + TAU) % TAU - SILL;         // so the last landing is at none, and the foot at a quarter
  let y = 0;
  if (a <= SILL) y = 3 * UP;
  else for (let i = 0; i < 3; i++) {
    const a0 = PI / 2 * (i + 1) + SILL, a1 = PI / 2 * (i + 2) - SILL;
    if (a > a0 && a < a1) { const t = (a - a0) / (a1 - a0); y = UP * (i + (foot ? Math.ceil(t * STEPS) / STEPS : t)); }
    else if (a >= a1 && a <= a1 + 2 * SILL) y = UP * (i + 1);
  }
  return y <= top ? y : 0;
}

const WOODEN = [L.PLANK, 0x8c6c4c], CREAM = [L.PLASTER, LIME];
export const ROOMS = {
  hub: { x0: -A, x1: A, z0: -A, z1: A, high: 12.4, low: [L.ASHLAR, 0x9c978a], dado: 1.4, wall: CREAM, floor: [L.FLAG, 0x97928a], roof: null, rise: stairAt, name: 'MEWS' },
  baths: { x0: 5.8, x1: 13.4, z0: -4.2, z1: 4.2, high: 3.5, low: [L.ASHLAR, 0x9aa6a4], dado: 1.7, wall: [L.PLASTER, 0xb8bcb0], floor: [L.FLAG, 0x8a8c88], beams: 0x5a4a38, name: 'THE BATHS' },
  west: { x0: -4.9, x1: 4.9, z0: -20.3, z1: -5.8, y: UP, high: 3.3, low: [L.PLANK, 0x7a5e44], dado: 1.0, wall: CREAM, floor: WOODEN, beams: 0x5a4432, name: 'THE WEST WING' },
  south: { x0: -15.2, x1: -5.8, z0: -0.95, z1: 0.95, y: 2 * UP, high: 2.9, low: [L.PLANK, 0x7a5e44], dado: 1.0, wall: CREAM, floor: WOODEN, name: 'THE THIRD FLOOR' },
  sim: { x0: -10.3, x1: -5.8, z0: 1.15, z1: 4.75, y: 2 * UP, high: 2.9, wall: [L.PLASTER, 0xc9bc94], floor: WOODEN, beams: 0x5a4432, name: 'SIMMON\'S ROOM' },
  wil: { x0: -15.2, x1: -10.5, z0: 1.15, z1: 4.75, y: 2 * UP, high: 2.9, wall: [L.PLASTER, 0xb9b8b0], floor: WOODEN, beams: 0x5a4432, name: 'WILEM\'S ROOM' },
  own: { x0: -10.3, x1: -5.8, z0: -4.75, z1: -1.15, y: 2 * UP, high: 2.9, wall: CREAM, floor: WOODEN, beams: 0x5a4432, name: 'A ROOM FOR ONE' },
  shared: { x0: -15.2, x1: -10.5, z0: -4.75, z1: -1.15, y: 2 * UP, high: 2.9, wall: CREAM, floor: WOODEN, beams: 0x5a4432, name: 'A ROOM FOR TWO' },
  east: { x0: -4.2, x1: 4.2, z0: 5.8, z1: 18.8, y: 3 * UP, high: 3.0, wall: CREAM, floor: WOODEN, beams: 0x5a4432, name: 'THE EAST WING' },
};
export const DOORS = [
  ['x', A + 0.1, 0, 1.4], ['z', -A - 0.1, 0, 1.4, UP], ['x', -A - 0.1, 0, 1.4, 2 * UP], ['z', A + 0.1, 0, 1.4, 3 * UP],
  ['z', 1.05, -7.2, 1.0, 2 * UP], ['z', 1.05, -11.9, 1.0, 2 * UP], ['z', -1.05, -7.2, 1.0, 2 * UP], ['z', -1.05, -11.9, 1.0, 2 * UP],
];
export const mewsRoom = (x, z) => roomAt(ROOMS, x, z);

/* ---------------- the beds ----------------
   `yaw` is which way his feet point. `top` is how high he lies. */
const LOW = 0.47, HIGH = 1.66, SINGLE = 0.52;
const wall = (name, left, z, o = {}) => ({ room: name, x: left ? ROOMS[name].x0 + 1.05 : ROOMS[name].x1 - 1.05, y: ROOMS[name].y, z, yaw: left ? PI / 2 : -PI / 2, ...o });
export const BUNKS = [0, 1, 2, 3, 4, 5].flatMap(i => [true, false].map(left => wall('east', left, 7.15 + i * 2.1)));
export const SINGLES = [0, 1, 2, 3, 4].flatMap(i => [true, false].map(left => wall('west', left, -6.75 - i * 2.8, { top: SINGLE })));
const IN_ROOMS = {
  sim: { ...wall('sim', true, 4.15), top: SINGLE }, wil: { ...wall('wil', true, 4.15), top: SINGLE }, own: { ...wall('own', true, -4.15), top: SINGLE },
  shared: { ...wall('shared', true, -4.15), top: SINGLE }, other: { ...wall('shared', true, -1.75), top: SINGLE },
};
/** Everywhere that somebody can lie down. `his` is what the steward calls it. */
export const BEDS = [
  ...BUNKS.flatMap((b, i) => [{ ...b, top: LOW, bunk: i }, { ...b, top: HIGH, bunk: i, ...(i === BUNKS.length - 1 ? { his: 'bunk' } : {}) }]),
  ...SINGLES.map((b, i) => (i === SINGLES.length - 1 ? { ...b, his: 'west' } : b)),
  { ...IN_ROOMS.sim, whose: 'simmon' }, { ...IN_ROOMS.wil, whose: 'wilem' }, { ...IN_ROOMS.own, his: 'own' }, { ...IN_ROOMS.shared, his: 'shared' }, { ...IN_ROOMS.other, whose: 'mate' },
];
export const bedOf = his => BEDS.find(b => b.his === his);
/** Beside a bed, where he stands to get in and where he is in the morning. */
export const besideBed = b => b.room === 'east' || b.room === 'west' ? { x: b.x + Math.sin(b.yaw) * (b.room === 'west' ? 2.0 : 1.5), y: b.y, z: b.z } : { x: b.x + 0.3, y: b.y, z: b.z - Math.sign(b.z) * 0.95 };
export const TUBS = [[7.9, -2.6], [10.2, -2.6], [12.3, -0.4]].map(([x, z]) => ({ x, z }));
export const DESK = { x: -2.35, z: 1.5 };                     // the steward's
export const READING = { x: -7.0, z: -3.75 };
export const NOTES = { x: -11.7, z: -3.75 };      // before the desks in the two rooms he can have

const BLANKET = [0x5f7480, 0x6e7a62, 0x7c6a58, 0x64697c, 0x7a5450];

export function makeMews(seed = 41) {
  const k = kit(seed), { m, rnd, pick } = k, H = shell(k, ROOMS, DOORS, { room: 'hub', side: 'front', u: 0, w: 1.4, top: OPEN });
  const { on, look, job, box } = H, lamp = (room, side, u, power, y) => H.lamp(room, side, u, power * (room === 'hub' ? 1.1 : 1.35), y), see = (room, ...a) => m.at(0, ROOMS[room].y, 0, 0, () => look(...a)), fine = fn => m.as('fine', fn), trim = fn => m.as('trim', fn);
  let n = 0;

  /* ================ the well ================ */
  /* The four walls the shell knows nothing of, across the corners. */
  const half = A * Math.tan(PI / 8), facing = (a, fn, d = A, y = 0) => m.at(Math.sin(a) * d, y, Math.cos(a) * d, a + PI, fn), T = ROOMS.hub.high;
  for (let i = 0; i < 4; i++) facing((i * 2 + 1) * EIGHTH, () => {
    const dim = y => 1 - 0.24 * (y - 1.4) / (T - 1.4);
    k.wall([-half, 0, 0], [half, 0, 0], [half, 1.4, 0], [-half, 1.4, 0], L.ASHLAR, 0x9c978a, { sh: [0.68, 0.68, 0.98, 0.98] });
    k.wall([-half, 1.4, 0], [half, 1.4, 0], [half, T, 0], [-half, T, 0], L.PLASTER, LIME, { sh: [dim(1.4), dim(1.4), dim(T), dim(T)] });
    trim(() => m.box(0, 1.42, 0.02, half * 2, 0.08, 0.06, L.BEAM, DARK, { skip: 'blr' }));
    const [x, , z] = H.world(0, 0, -0.05); k.solid(x, z, half, 0.05, Math.atan2(m.s, m.c), -1, T + 4); k.bars[k.bars.length - 1].bare = true;
  });
  /* The roof is a cone of boards with a round light in the top of it. */
  for (let i = 0; i < 8; i++) {
    const a0 = (i - 0.5) * EIGHTH, a1 = a0 + EIGHTH, R = A / Math.cos(EIGHTH / 2), P = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
    k.wall(P(a1, R, T), P(a0, R, T), P(a0, 1.7, T + 2.6), P(a1, 1.7, T + 2.6), L.PLANK, 0x7c6248, { sh: [0.72, 0.72, 1, 1] });
    k.panes.push([P(a1, 1.7, T + 2.6), P(a0, 1.7, T + 2.6), P(a0, 0.001, T + 3.0), P(a1, 0.001, T + 3.0)]);
    m.at(0, 0, 0, a0, () => { trim(() => m.box(0, T + 1.24, (R + 1.7) / 2, 0.16, 0.2, Math.hypot(R - 1.7, 2.6), L.BEAM, 0x4e3a2a, { tip: Math.atan2(2.6, R - 1.7) })); fine(() => m.box(0, T + 2.76, 0.85, 0.06, 0.06, 1.75, L.BEAM, 0x4e3a2a, { tip: 0.23 })); });
  }
  /* The stair. Treads are laid out from the middle, so they are wider at the wall. */
  const quad = (a, b, c, d, y, lay, tint, o) => m.quad([a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], [d[0], y, d[1]], lay, tint, o);
  const at3 = (p, y) => [p[0], y, p[1]], RAILWOOD = 0x6a4a34;
  const post = (p, y, h, w = 0.05, lay = L.BEAM, tint = RAILWOOD) => m.box(p[0], y + h / 2, p[1], w, h, w, lay, tint, { skip: 'd' });
  const hand = (p, q, y0, y1, lo, hi) => {               // the rail from one place to the next, and what stops him there
    const dx = q[0] - p[0], dz = q[1] - p[1], len = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz), x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2;
    m.box(x, (y0 + y1) / 2, z, 0.07, 0.07, Math.hypot(len, y1 - y0) + 0.03, L.BEAM, RAILWOOD, { yaw, tip: -Math.atan2(y1 - y0, len) });
    k.solid(x, z, 0.05, len / 2 + 0.02, yaw, lo, hi); k.bars[k.bars.length - 1].bare = true;
  };
  const slab = (a0, a1, y, thick) => {                     // one flat piece of it
    const O0 = ring(a0, A), O1 = ring(a1, A), I0 = ring(a0, IN), I1 = ring(a1, IN);
    quad(O0, O1, I1, I0, y, L.PLANK, 0x8c6c4c, { sh: 0.94 });
    if (thick) { k.wall(at3(O1, y - thick), at3(O0, y - thick), at3(I0, y - thick), at3(I1, y - thick), L.PLANK, 0x6e543c, { sh: 0.62 }); m.quad(at3(I1, y - thick), at3(I0, y - thick), at3(I0, y), at3(I1, y), L.BEAM, 0x6a5038, { sh: 0.9 }); }
    return [I0, I1, O0, O1];
  };
  for (let i = 0; i < 3; i++) {
    const a0 = PI / 2 * (i + 1) + SILL, da = (PI / 2 - 2 * SILL) / STEPS, rise = UP / STEPS, base = i * UP;
    for (let j = 0; j < STEPS; j++) {
      const b0 = a0 + j * da, b1 = b0 + da, y = base + (j + 1) * rise, [I0, I1, O0, O1] = slab(b0, b1, y);
      m.quad(at3(I0, y - rise), at3(O0, y - rise), at3(O0, y), at3(I0, y), L.PLANK, 0x7a5c40, { sh: 0.78 });
      const lo0 = i ? y - rise - 0.24 : 0, lo1 = i ? y - 0.24 : 0;                 // the first of them is boarded in down to the floor
      m.quad(at3(I1, lo1), at3(I0, lo0), at3(I0, y), at3(I1, y), L.PLANK, 0x6a5038, { sh: [0.85, 0.85, 1, 1] });
      if (i) k.wall(at3(O1, lo1), at3(O0, lo0), at3(I0, lo0), at3(I1, lo1), L.PLANK, 0x6e543c, { sh: 0.6 });
      const p = ring(b0 + da / 2, IN + 0.06); fine(() => post(p, y, 0.92, 0.038));
      hand(ring(b0, IN + 0.06), ring(b1, IN + 0.06), y - rise / 2 + 0.92, y + rise / 2 + 0.92, i ? y - rise - 0.2 : -1, y + 1.0);
    }
    const c = PI / 2 * (i + 2), y = base + UP, [I0, I1, O0, O1] = slab(c - SILL, c, y, 0.24); const b = slab(c, c + SILL, y, 0.24);
    const P = [ring(c - SILL, IN + 0.06), ring(c, IN + 0.06), ring(c + SILL, IN + 0.06)];
    for (let j = 0; j < 2; j++) { hand(P[j], P[j + 1], y + 0.92, y + 0.92, y - 0.2, y + 1.0); fine(() => { for (let e = 0; e < 6; e++) post([P[j][0] + (P[j + 1][0] - P[j][0]) * (e + 0.5) / 6, P[j][1] + (P[j + 1][1] - P[j][1]) * (e + 0.5) / 6], y, 0.92, 0.038); }); }
    trim(() => { for (const q of [0, 2]) post(P[q], y - 0.24, 1.32, 0.12); });
    if (i === 0) {                                          // and boarded across at the back, where he would have hit his head
      const O = O0, I = I0; k.wall(at3(O, 0), at3(I, 0), at3(I, y - 0.24), at3(O, y - 0.24), L.PLANK, 0x6e543c, { sh: 0.8 });
      k.solid((O[0] + I[0]) / 2, (O[1] + I[1]) / 2, 0.05, Math.hypot(O[0] - I[0], O[1] - I[1]) / 2, Math.atan2(O[0] - I[0], O[1] - I[1]), -1, y - 0.3); k.bars[k.bars.length - 1].bare = true;
    }
    if (i === 2) {                                          // the end of it, which goes nowhere
      const O = ring(c + SILL, A), I = P[2]; hand(I, O, y + 0.92, y + 0.92, y - 0.2, y + 1.0); m.quad(at3(b[3], y - 0.24), at3(b[1], y - 0.24), at3(b[1], y), at3(b[3], y), L.BEAM, 0x6a5038);
      m.quad(at3(b[1], y - 0.24), at3(b[3], y - 0.24), at3(b[3], y), at3(b[1], y), L.BEAM, 0x6a5038);
      fine(() => { for (let e = 0; e < 6; e++) post([I[0] + (O[0] - I[0]) * (e + 0.5) / 6, I[1] + (O[1] - I[1]) * (e + 0.5) / 6], y, 0.92, 0.038); });
    }
  }
  { const I = ring(PI / 2 + SILL, IN + 0.06); trim(() => post(I, 0, 1.2, 0.14)); }

  /* The rose in the floor: eight points, and the long ones are the wings. */
  for (let i = 0; i < 8; i++) {
    const a = i * EIGHTH, r = i & 1 ? 1.75 : 2.6, b = 0.62, P = (q, d) => [Math.sin(q) * d, 0.006 + (i & 1 ? 0 : 0.004), Math.cos(q) * d];
    for (const q of [-1, 1]) { const tip = P(a, r), side = P(a + q * EIGHTH / 2, b), mid = [0, tip[1], 0]; if (q > 0) m.quad(mid, tip, side, mid, L.FLAG, 0x5a4a48); else m.quad(mid, side, tip, mid, L.FLAG, 0xc4baa0); }
  }
  for (let i = 0; i < 32; i++) { const a = i * TAU / 32, b = a + TAU / 32, P = (q, d) => [Math.sin(q) * d, 0.005, Math.cos(q) * d]; m.quad(P(a, 2.95), P(b, 2.95), P(b, 2.78), P(a, 2.78), L.FLAG, 0x5a4a48); }
  look(1.2, -1.4, 1.3, 'THE ROSE', 'Eight points of stone are let into the floor, one for each wing. The north one has been walked on so much that it is nearly gone.\n\nThat is the way to the baths.', 'MEWS');

  /* The steward: a desk, a board of keys, and the pigeonholes. */
  m.at(DESK.x, 0, DESK.z, PI / 2, () => {
    H.desk(1.7, 0.75, OAK); H.ledger(-0.2, 0.79, 0); H.ink(0.35, 0.79, -0.12); k.candle(0.62, 0.79, 0.05, 0.16);
    fine(() => { m.turned(-0.72, 0.79, 0.15, [[0.06, 0], [0.05, 0.02], [0.012, 0.03], [0.012, 0.05]], 10, L.IRON, BRASS); m.turned(-0.72, 0.84, 0.15, [[0.055, 0], [0.045, 0.035], [0.001, 0.055]], 10, L.IRON, BRASS); });
    H.chair(0, -0.72, DARK); job('write', 0, -0.68, 0, { named: 'mewsward', sit: 0.47, high: 0.79 });
  });
  const hatch = (a, tint, said, title, text, o = {}) => facing(a, () => {       // a door that is not for him
    trim(() => { for (const q of [-1, 1]) m.box(q * 0.72, 1.12, 0.05, 0.16, 2.24, 0.12, L.BEAM, DARK, { skip: 'bd' }); m.box(0, 2.3, 0.05, 1.64, 0.18, 0.14, L.BEAM, DARK, { skip: 'b' }); });
    m.box(0, 1.1, 0.035, 1.28, 2.2, 0.06, L.PLANK, tint, { skip: 'bd' });
    fine(() => { for (const y of [0.45, 1.8]) m.box(-0.14, y, 0.075, 0.9, 0.06, 0.02, L.IRON, IRON); m.turned(0.48, 1.02, 0.08, [[0.035, 0], [0.035, 0.05]], 8, L.IRON, BRASS); });
    if (said) { trim(() => m.box(0.0, 1.58, 0.075, 0.44, 0.34, 0.012, L.PLASTER, 0xefe6cc, { skip: 'b' })); fine(() => { for (let i = 0; i < 4; i++) m.box(0, 1.67 - i * 0.055, 0.083, 0.30 - (i * 7 % 3) * 0.04, 0.012, 0.002, L.PLASTER, 0x4a3a30, { skip: 'blrud' }); }); }
    look(0, 0.4, 1.35, title, text, 'MEWS');
  });
  hatch(EIGHTH, 0x5c4a5e, true, 'THE WOMEN\'S WING', 'NO MEN PAST THIS DOOR WITHOUT SOMEBODY WHO LIVES HERE.\nNONE AT ALL AFTER DARK.\n\nUnderneath, in a neat hand: We are not in. If we are in, we are busy.');
  hatch(7 * EIGHTH, 0x5a4a36, true, 'THE DRAUGHTY WING', 'It is a plain door, and cold air comes from under it. The notice says that rent in this wing is a jot less, because no candle in there has ever stayed alight.\n\nSomebody has written: we have tried it with the windows shut.');
  hatch(5 * EIGHTH, 0x4c5648, false, 'THE GILLERS\' WING', 'This door is locked. The people behind it have been here for ten years, and they would like to sleep.');
  on('hub', 'left', 0, () => {                               // letters, under the landing
    trim(() => { m.box(0, 1.45, 0.14, 1.9, 1.1, 0.28, L.PLANK, 0x6a5038, { skip: 'b' }); });
    fine(() => { for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { const x = -0.82 + i * 0.234, y = 1.05 + j * 0.262; m.quad([x - 0.1, y - 0.1, 0.283], [x + 0.1, y - 0.1, 0.283], [x + 0.1, y + 0.12, 0.283], [x - 0.1, y + 0.12, 0.283], L.PLANK, 0x2a2018); if (rnd() < 0.4) m.box(x + (rnd() - 0.5) * 0.04, y, 0.287, 0.05 + rnd() * 0.07, 0.17, 0.006, L.PLASTER, pick([0xf0e8d0, 0xe0d4b4, 0xe8dec4]), { lean: (rnd() - 0.5) * 0.5 }); } });
    look(0, 0.6, 1.4, 'THE LETTERS', 'There is a hole for every bed, and a letter in some of them. There is one from Vintas for Basil, with a wool merchant\'s seal on it.\n\nThere is nothing for you. You did not expect that there would be.', 'MEWS');
  });
  on('hub', 'back', 0, () => H.settle(1.9, OAK));
  /* Lamps up the whole height of it. */
  const bracket = (a, y, power = 0.95) => facing(a, () => { k.sconce(0, y, 0, 0.055); const [x, h, z] = H.world(0, y + 0.1, 0.5); H.lamps.push({ x, y: h, z, power, reach: 12, color: 0xffcf96, room: 'hub' }); });
  lamp('hub', 'front', 1.75, 1.0); lamp('hub', 'back', 1.65, 0.8, 1.95); bracket(EIGHTH - 0.3, 2.3); bracket(3 * EIGHTH, 3.6); lamp('hub', 'back', -1.6, 0.9, UP + 2.0); bracket(5 * EIGHTH, 6.6); lamp('hub', 'left', -1.6, 0.9, 2 * UP + 2.0); bracket(7 * EIGHTH, 9.4); lamp('hub', 'front', -1.6, 0.9, 3 * UP + 2.0);
  for (const a of [1, 3, 5, 7]) facing(a * EIGHTH, () => k.window(0, 10.1, 1.1, 1.7, DARK));
  for (const [a, y] of [[1, 3.4], [1, 6.2], [3, 6.2], [5, 6.4], [7, 3.4]]) facing(a * EIGHTH, () => k.window(0, y, 1.0, 1.6, DARK));
  /* A board round it at each floor, and over the door a hanging with the same rose on it. */
  for (let i = 0; i < 8; i++) for (const f of [1, 2, 3]) facing(i * EIGHTH, () => trim(() => m.box(0, f * UP - 0.12, 0.025, half * 2, 0.22, 0.05, L.BEAM, 0x5e4632, { skip: 'blr' })));
  facing(0, () => {
    const cloth = (w, y0, y1, z, tint) => m.quad([-w, y0, z], [w, y0, z], [w, y1, z], [-w, y1, z], L.CLOTH, tint, { sh: [0.82, 0.82, 1, 1] });
    cloth(1.25, 3.5, 7.5, 0.05, 0x6e2e30); cloth(1.08, 3.67, 7.33, 0.056, 0xb89a5a); cloth(1.02, 3.73, 7.27, 0.062, 0x34465e);
    for (let i = 0; i < 8; i++) { const a = i * EIGHTH, r = i & 1 ? 0.58 : 0.92, P = (q, d) => [Math.sin(q) * d, 5.5 + Math.cos(q) * d, i & 1 ? 0.068 : 0.072]; for (const q of [-1, 1]) { const mid = [0, 5.5, 0.07], tip = P(a, r), side = P(a + q * EIGHTH / 2, 0.24); if (q > 0) m.quad(mid, side, tip, mid, L.CLOTH, 0xb89a5a); else m.quad(mid, tip, side, mid, L.CLOTH, 0xe6d8b0); } }
    trim(() => m.box(0, 7.55, 0.08, 2.8, 0.07, 0.07, L.BEAM, DARK)); for (const q of [-1, 1]) m.turned(q * 1.42, 7.52, 0.08, [[0.01, 0], [0.06, 0.05], [0.01, 0.10]], 8, L.IRON, BRASS);
  });

  /* ================ beds, and what goes with them ================ */
  const linen = (y, tint, w = 0.92) => {                    // a mattress whose top is `y`, made up; the pillow is at -z
    m.box(0, y - 0.115, 0, w, 0.17, 1.94, L.CLOTH, 0xdcd4c0, { skip: 'd' });
    m.box(0, y - 0.035, 0.30, w + 0.006, 0.05, 1.36, L.CLOTH, tint); m.box(0, y - 0.030, -0.40, w + 0.01, 0.05, 0.16, L.CLOTH, SHEET, { skip: 'd' });
    m.box(0, y + 0.045, -0.76, 0.60, 0.10, 0.34, L.CLOTH, 0xf4efe2, { taper: 0.86 });
  };
  const trunk = (x, z, yaw = 0, tint = pick([0x5a4230, 0x4a4438, 0x6a4a34])) => { m.at(x, 0, z, yaw, () => { m.box(0, 0.18, 0, 0.66, 0.36, 0.40, L.PLANK, tint, { skip: 'd' }); m.box(0, 0.40, 0, 0.69, 0.08, 0.43, L.PLANK, tint, { taper: 0.95 }); fine(() => { for (const q of [-1, 1]) m.box(q * 0.22, 0.22, 0, 0.035, 0.45, 0.445, L.IRON, IRON, { skip: 'd' }); m.box(0, 0.33, 0.215, 0.07, 0.09, 0.02, L.IRON, BRASS); }); box(0, 0, 0.33, 0.2, 0.6); }); };
  const single = b => m.at(b.x, b.y, b.z, b.yaw, () => {
    trim(() => { for (const [e, h] of [[-1, 0.98], [1, 0.62]]) { for (const q of [-1, 1]) m.box(q * 0.47, h / 2, e * 0.99, 0.07, h, 0.07, L.BEAM, OAK, { skip: 'd' }); m.box(0, h - 0.16, e * 0.99, 0.88, 0.26, 0.035, L.PLANK, OAK); } for (const q of [-1, 1]) m.box(q * 0.475, 0.30, 0, 0.04, 0.16, 1.94, L.PLANK, OAK); });
    linen(SINGLE, BLANKET[n++ % 5]); box(0, 0, 0.50, 1.02, 0.9);
  });
  const wardrobe = () => { m.box(0, 0.95, 0.26, 0.62, 1.9, 0.50, L.PLANK, 0x6e5238, { skip: 'bd' }); trim(() => { m.box(0, 1.93, 0.27, 0.70, 0.07, 0.56, L.PLANK, 0x5a4230); m.box(0, 0.98, 0.515, 0.015, 1.7, 0.01, L.BEAM, 0x2e2218); }); fine(() => { for (const q of [-1, 1]) m.box(q * 0.05, 1.0, 0.525, 0.02, 0.09, 0.02, L.IRON, BRASS); }); box(0, 0.26, 0.32, 0.27, 2.0); };
  /* A desk against a wall, and somebody's place at it, looking at the wall. */
  const study = (w, busy = 1, o = {}) => m.at(0, 0, 0.33, PI, () => {
    H.desk(w, 0.6, o.tint || OAK); fine(() => { H.papers(-0.1 * w, 0.79, -0.05, 3 + (rnd() * 4 | 0)); if (busy) H.books(0.33 * w, 0.79, 0.06, 1 + (rnd() * 3 | 0)); H.ink(-0.34 * w, 0.79, 0.12); }); if (busy) k.candle(-0.36 * w, 0.79, -0.08, 0.12);
    H.chair(0, -0.66, DARK, 0.95); if (o.job) job('write', 0, -0.62, 0, { sit: 0.47, high: 0.79, ...o.job });
  });

  /* ================ the baths ================ */
  TUBS.forEach(({ x, z }, i) => {
    m.turned(x, 0, z, [[0.70, 0], [0.80, 0.30], [0.84, 0.72], [0.78, 0.72], [0.74, 0.58]], 18, L.PLANK, 0x94744e, { sh: [0.7, 1, 1, 1, 0.7] });
    m.turned(x, 0.575, z, [[0.76, 0]], 18, L.PLASTER, 0x6f949a, { lid: L.PLASTER, lidTint: [0x6f949a, 0x8aa6a2, 0x6f949a][i] });
    trim(() => { for (const y of [0.16, 0.56]) m.turned(x, y, z, [[0.79 + y * 0.075, 0], [0.80 + y * 0.075, 0.05]], 18, L.IRON, 0x5a5c5e); });
    m.box(x, 0.10, z + 1.02, 0.6, 0.2, 0.34, L.PLANK, PINE); box(x, z + 1.02, 0.3, 0.17, 0.3); k.post(x, z, 0.84, -1, 0.9);
    fine(() => { m.box(x + 0.55, 0.735, z + 0.55, 0.16, 0.035, 0.09, L.PLASTER, 0xd8cfa4, { yaw: 0.7 }); m.box(x - 0.6, 0.69, z + 0.5, 0.05, 0.02, 0.36, L.PLANK, OAK, { yaw: -0.8 }); });
  });
  on('baths', 'right', 2.5, () => {
    k.hearth(2.2, 1.15, L.BRICK, 0x8e5a48, { ceiling: 3.5, mantel: 0x6a5038 }); box(0, 0.55, 1.15, 0.6, 3.4);
    // the copper it heats, up on the mantel, and the pipe that comes out of it
    m.turned(0, 1.70, 0.62, [[0.40, 0], [0.55, 0.14], [0.55, 0.80], [0.30, 1.02], [0.07, 1.08]], 16, L.PLASTER, COPPER, { lid: L.PLASTER, sh: [0.7, 0.95, 1.05, 0.95, 0.85] }); trim(() => { for (const y of [1.88, 2.44]) m.turned(0, y, 0.62, [[0.555, 0], [0.555, 0.05]], 16, L.IRON, BRASS); }); trim(() => { m.box(0.70, 1.84, 0.70, 0.5, 0.06, 0.06, L.IRON, BRASS); m.box(0.95, 1.62, 0.92, 0.06, 0.5, 0.06, L.IRON, BRASS); m.box(0.95, 1.38, 0.98, 0.05, 0.05, 0.16, L.IRON, BRASS); });
    look(0, 1.4, 1.5, 'THE COPPER', 'It holds enough hot water for four baths, and there are three hundred people in this building. That is why everybody gets up so early.', 'THE BATHS');
  });
  on('baths', 'front', 8.0, () => { trim(() => { for (const y of [0.55, 1.05, 1.55]) m.box(0, y, 0.2, 2.2, 0.04, 0.38, L.PLANK, PINE); for (const q of [-1, 1]) m.box(q * 1.08, 0.9, 0.2, 0.05, 1.8, 0.38, L.PLANK, PINE); }); fine(() => { for (const y of [0.57, 1.07, 1.57]) for (let i = 0; i < 5; i++) if (rnd() < 0.8) for (let j = 0, c = 1 + (rnd() * 4 | 0); j < c; j++) m.box(-0.8 + i * 0.4, y + 0.03 + j * 0.055, 0.2, 0.33, 0.05, 0.28, L.CLOTH, pick([SHEET, 0xd8d0ba, 0xc8d0cc]), { yaw: (rnd() - 0.5) * 0.1 }); }); box(0, 0.2, 1.1, 0.2, 1.9);
    look(0, 0.9, 1.4, 'THE TOWELS', 'They are thin, and clean. Each one has MEWS sewn along the edge in red thread, so that you will feel bad about stealing it.', 'THE BATHS'); });
  on('baths', 'front', 11.1, () => H.settle(1.7, PINE));
  for (const x of [8.4, 11.2]) on('baths', 'back', x, () => k.window(0, 1.95, 0.7, 1.05, 0x5a4a38));
  lamp('baths', 'back', 9.8, 1.0); lamp('baths', 'left', 2.6, 0.9); lamp('baths', 'front', 9.6, 1.0);
  fine(() => { for (const x of [7.6, 10.0]) m.box(x, 0.006, 0.6, 0.5, 0.01, 0.5, L.IRON, 0x4a4c4e); });
  trim(() => { m.box(9.6, 0.012, 0.2, 5.4, 0.024, 0.6, L.PLANK, PINE); });

  /* ================ the west wing, for the Arcanum ================ */
  SINGLES.forEach((b, i) => {
    single(b); const left = !(i & 1), side = left ? 'left' : 'right';
    on('west', side, b.z - 1.08, () => study(0.92, i % 4 !== 3, { job: { desk: i, west: true } })); on('west', side, b.z - 1.92, wardrobe);
    m.at(0, UP, 0, 0, () => trunk(b.x + (left ? 1 : -1) * 1.36, b.z, left ? PI / 2 : -PI / 2));
    if (i % 4 < 2 || i > 7) on('west', side, b.z - 1.08, () => k.window(0, 1.55, 0.6, 1.2, DARK));
  });
  on('west', 'back', 0, () => { k.window(0, 0.95, 1.5, 1.7, DARK); H.settle(1.8, OAK); });
  see('west', 0, -8.4, 1.2, 'THE WEST WING', 'Ten beds in two rows, and each has a wardrobe, a desk and a trunk with a lock. Two or three of them are empty.\n\nNobody looks up. In the Arcanum you are somebody\'s rival before you are their neighbour.');
  for (const z of [-8.9, -14.5]) for (const s of ['left', 'right']) lamp('west', s, z - 0.4, 0.85); lamp('west', 'back', 2.4, 0.8); lamp('west', 'front', 1.8, 0.8);

  /* ================ the third floor, to the south ================ */
  on('south', 'left', 0, () => k.window(0, 0.9, 1.0, 1.6, DARK)); lamp('south', 'back', -9.5, 0.8, 1.95); lamp('south', 'front', -13.9, 0.8, 1.95);
  see('south', -9.5, 0, 0.9, 'THE DOORS', 'Four doors, and none of them has a name on it. Somebody has scratched NOT THIS ONE beside the first. Simmon gets a great many visitors who are looking for somebody else.', 'THE THIRD FLOOR');
  for (const key of ['sim', 'wil', 'own', 'shared', 'other']) single(IN_ROOMS[key]);
  on('sim', 'front', -6.95, () => { study(1.2, 1, { job: { named: 'simmon' } }); k.window(0, 1.15, 0.8, 1.2, DARK); });
  on('sim', 'right', 2.2, () => { H.shelf(1.2, [1.3, 1.7], { full: 0.8 }); });
  on('sim', 'left', 2.0, wardrobe);
  see('sim', -6.4, 3.3, 1.0, 'HIS VERSES', 'He has started the same poem nine times. The first line is very good. It is in Eld Vintic metre, and all nine of them stop where the lady\'s name should go.', 'SIMMON\'S DESK');
  lamp('sim', 'back', -9.2, 0.9, 1.95);
  on('wil', 'front', -11.65, () => { study(1.1, 1); k.window(0, 1.15, 0.7, 1.2, DARK); });
  m.at(0, 2 * UP, 0, 0, () => { H.chair(-13.7, 1.75, OAK, 1.0, 0.25); H.chair(-14.6, 2.2, OAK, 1.0, 0.9); job('watch', -13.7, 1.78, 0.25, { sit: 0.47, high: 0.6, named: 'wilem' }); job('watch', -14.58, 2.22, 0.9, { sit: 0.47, high: 0.6, second: true }); trunk(-10.85, 2.4, -PI / 2); });
  see('wil', -11.2, 3.2, 1.0, 'A STACK OF PAPER', 'It is a list of every book in the Archives that is on the wrong shelf. It has got as far as the letter C, and it is a hand deep.', 'WILEM\'S DESK');
  lamp('wil', 'back', -13.1, 0.9, 1.95);
  on('own', 'back', READING.x, () => { study(1.3, 1); k.window(0, 1.15, 0.8, 1.2, DARK); }); on('own', 'right', -2.2, () => H.shelf(1.2, [1.3, 1.7], { full: 0.25 })); m.at(0, 2 * UP, 0, 0, () => { trunk(-9.9, -2.2, PI / 2); }); lamp('own', 'front', -9.2, 0.9, 1.95);
  see('own', -8.9, -2.5, 1.1, 'A ROOM FOR ONE', 'A bed, a desk, a chair, and a window that opens. The door shuts, and when it is shut you are the only person in the room.\n\nThe steward lets it for three talents a term.');
  on('shared', 'back', NOTES.x, () => { study(1.3, 1); k.window(0, 1.15, 0.8, 1.2, DARK); }); m.at(0, 2 * UP, 0, 0, () => trunk(-14.9, -2.95, PI / 2)); lamp('shared', 'right', -2.6, 0.9, 1.95);
  see('shared', -13.1, -2.95, 0.8, 'A ROOM FOR TWO', 'There is a bed on either side, and a line of chalk down the middle of the floor. The other half is very tidy.\n\nThe steward lets this half for two talents a term.');
  m.at(0, 2 * UP, 0, 0, () => fine(() => m.box(-12.7, 0.004, -2.95, 3.6, 0.004, 0.03, L.PLASTER, 0xeeeae0, { skip: 'd' })));

  /* ================ the east wing, at the top ================ */
  const bunk = (b, i) => m.at(b.x, b.y, b.z, b.yaw, () => {
    trim(() => { for (const e of [-1, 1]) for (const q of [-1, 1]) m.box(q * 0.49, 1.0, e * 0.99, 0.08, 2.0, 0.08, L.BEAM, PINE, { skip: 'd' });
      for (const y of [LOW - 0.14, HIGH - 0.14]) for (const q of [-1, 1]) m.box(q * 0.49, y, 0, 0.045, 0.17, 1.92, L.PLANK, PINE); for (const q of [-1, 1]) m.box(q * 0.49, HIGH + 0.24, -0.45, 0.03, 0.08, 1.0, L.PLANK, PINE); m.box(0, HIGH + 0.2, -0.99, 0.9, 0.3, 0.03, L.PLANK, PINE);
      m.box(0, HIGH - 0.24, 0, 0.94, 0.03, 1.92, L.PLANK, 0x7a5e40); });
    fine(() => { const s = i & 1 ? -1 : 1; for (let j = 0; j < 4; j++) m.box(0.28 * s, 0.36 + j * 0.3, 1.03, 0.34, 0.04, 0.04, L.BEAM, PINE); });
    linen(LOW, BLANKET[(i * 3) % 5]); linen(HIGH, BLANKET[(i * 3 + 2) % 5]); box(0, 0, 0.53, 1.03, 2.0);
  });
  BUNKS.forEach((b, i) => {
    bunk(b, i); const left = !(i & 1), side = left ? 'left' : 'right';
    m.at(0, 3 * UP, 0, 0, () => { trunk(b.x - (left ? 0.62 : -0.62), b.z + 1.05, left ? PI / 2 : -PI / 2); trunk(b.x + (left ? 0.28 : -0.28), b.z + 1.05, left ? PI / 2 : -PI / 2); });
    if (i % 4 < 2) on('east', side, b.z + 1.05, () => k.window(0, 1.2, 0.42, 1.35, DARK));
  });
  on('east', 'front', 0, () => { k.window(0, 1.0, 1.0, 1.6, DARK); });
  m.at(0, 3 * UP, 12.0, 0, () => {                            // one table between all of them
    trim(() => { m.box(0, 0.72, 0, 0.8, 0.07, 2.4, L.PLANK, OAK); for (const e of [-1, 1]) m.box(0, 0.35, e * 0.95, 0.6, 0.7, 0.1, L.BEAM, DARK, { skip: 'ud' }); }); box(0, 0, 0.4, 1.2, 0.8);
    k.candle(0.08, 0.755, -0.3, 0.12); k.candle(-0.1, 0.755, 0.7, 0.07); fine(() => { H.books(0.1, 0.755, 0.35, 3); H.papers(-0.2, 0.757, 0.1, 4); H.papers(0.2, 0.757, -0.75, 2); H.ink(0.0, 0.755, -0.62); });
    for (const q of [-1, 1]) {
      trim(() => { m.box(q * 0.72, 0.43, 0, 0.3, 0.06, 2.4, L.PLANK, OAK); for (const e of [-1, 1]) m.box(q * 0.72, 0.2, e * 0.95, 0.26, 0.4, 0.07, L.BEAM, DARK, { skip: 'ud' }); }); box(q * 0.72, 0, 0.15, 1.2, 0.5);
      for (const z of [-0.8, 0, 0.8]) H.seats.push({ x: q * 0.72, y: 3 * UP, z: 12.0 + z, yaw: -q * PI / 2, sit: 0.46, table: [0.755, 0.33], board: true });
    }
  });
  see('east', 0, 17.6, 1.3, 'OUT OF THE WINDOW', 'You are as high up as the Mews goes. You can see the river, the bridge, and on the far side the lamps of Imre.\n\nThe baths are on the ground floor, in another wing. It is as far away from them as a bed can be.', 'THE EAST WING');
  for (const z of [6.2, 10.3, 14.5]) { lamp('east', 'left', z, 0.8, 2.0); lamp('east', 'right', z, 0.8, 2.0); }

  return clean(finish(k, {
    kind: 'mews', sides: [[1, 0, 13.4], [-1, 0, 15.2], [0, 1, 18.8], [0, -1, 20.3]], high: 14.5, start: [0, A - STEP_IN + 0.4, PI], out: [0, A - 0.5], open: true, stage: null, bar: [0, 99, 0],
    amb: [0xe2dccc, 0.35], key: [0xe8ecf0, 0.14, [4, 14, 6]], fog: [0x18150f, 26, 70], floor: floorOf(k, baseOf(ROOMS, DOORS)),
    jobs: H.jobs, looks: H.looks, lit: H.lamps, seats: H.seats,
  }));
}
