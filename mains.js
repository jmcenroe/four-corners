/* ============================================================
   MAINS — the inside of the oldest hall of the University, and who is in it

     the hall         the day's lectures on a slate, and the desk where you sign
     a crooked way    through from there, for no reason anybody remembers
     the long way     ends in a wall where there used to be a door
     the theatre      a stage a long way down, and seats going up round it
     the workroom     behind the stage, with a stair of its own back up
     a small room     somebody going over it again with six students
     the old hall     a lecture hall with a high window, and a courtyard behind it

   What the book says of it and what is ours is in LORE.md. The rooms are laid
   by `halls.js`; hearing a lecture is `student.js`. In here it is given: an
   hour of the day has a master on the stage, and if he sits down to one it is
   that one's master who is there when he looks up.

   He comes in at +z looking toward -z. `MAINS` is what `indoors.js` asks of a
   room that is not an inn.
   ============================================================ */

import { L, STEP_IN } from './masonry.js';
import { kit, finish, floorOf } from './rooms.js';
import { shell, baseOf, roomAt, clean, painted, followLamps, DARK, BRASS } from './halls.js';
import { makeScholar, makeStudent, makeGiller } from './actors.js';
import { CRAFT } from './physickers.js';
import { work, clasp } from './artificers.js';
import { mastersOut } from './masters.js';
import { COURSES, boardFor, nextOf, heardOf } from './student.js';
import { courtAt } from './world.js';

const PI = Math.PI, RAD = PI / 180;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const within = (h, [a, b]) => h >= a && h < b;

const LOW = -2.1;                                      // how far down the stage is
const STONE = 0xa39c8e, OLD = 0x8f887a, LIME = [L.PLASTER, 0xb8ad96], OAK = 0x7a5c42;
/* The theatre. Its middle is the front of the stage, and the rows go up round
   that: `rows` of them, each `deep`, from `r0` out. */
export const T = { x: 0, z: -12.9, r0: 3.4, deep: 1.2, rows: 5, rise: -LOW / 5, half: 76 * RAD, aisle: 24 * RAD, way: 0.62, stage: 5.4, step: 0.5 };
const RIM = T.r0 + T.deep * T.rows;
/** How high the theatre is under a place, for whoever could step to `top`. */
export function rise(x, z, top = 1e9, foot = false) {
  const dx = x - T.x, dz = z - T.z, r = Math.hypot(dx, dz), a = Math.abs(Math.atan2(dx, dz));
  if (dz < 0 && Math.abs(dx) < T.stage) return LOW + T.step;
  for (let i = 0; i < 2; i++) if (dz < 0 && Math.abs(dx) < T.stage + 0.36 * (i + 1) && z > T.z - 1.5) return LOW + T.step * (2 - i) / 3;
  if (r < T.r0 || a > T.half) return LOW;
  if (r >= RIM) return 0;
  if (Math.abs(a - T.aisle) * r < T.way) { const t = (r - T.r0) / (T.deep / 2); return LOW + T.rise / 2 * (foot ? Math.ceil(t) : t); }
  return LOW + T.rise * Math.floor((r - T.r0) / T.deep);
}

export const ROOMS = {
  hall: { x0: -5, x1: 5, z0: 7, z1: 14, high: 4.6, low: [L.ASHLAR, STONE], dado: 1.4, wall: LIME, floor: [L.FLAG, 0x9a9484], beams: 0x5a4432, name: 'MAINS' },
  crook: { x0: -4.4, x1: -2.2, z0: 1.8, z1: 6.8, high: 2.9, wall: [L.RUBBLE, 0xa8a090], floor: [L.FLAG, 0x8c8678], roof: 0x9a9284, name: 'A CROOKED WAY' },
  long: { x0: -9, x1: 13, z0: -0.8, z1: 1.6, high: 3.4, low: [L.PLANK, 0x6e543e], wall: LIME, floor: [L.PLANK, 0x86694e], name: 'THE LONG WAY' },
  small: { x0: -2, x1: 7.4, z0: 1.8, z1: 6.8, high: 3.6, low: [L.PLANK, 0x5e6a5a], wall: LIME, floor: [L.PLANK, 0x94785a], beams: 0x5a4432, name: 'A SMALL ROOM' },
  old: { x0: -16.4, x1: -9.2, z0: -4.4, z1: 5, high: 4.8, wall: [L.ASHLAR, OLD], floor: [L.FLAG, 0x857f72], beams: 0x46382c, name: 'AN OLD LECTURE HALL' },
  theatre: { x0: -9, x1: 9, z0: -17, z1: -1, y: LOW, high: 7.9, low: [L.PLANK, 0x6e543e], dado: 3.2, wall: LIME, floor: null, roof: 0xb8ae9a, rise, beams: 0x5a4432, name: 'THE LECTURE THEATRE' },
  back: { x0: 9.2, x1: 11.2, z0: -8.6, z1: -1, y: LOW, high: 3 - LOW, wall: [L.RUBBLE, 0xa8a090], floor: [L.FLAG, 0x8c8678], name: 'A BACK STAIR' },
  workroom: { x0: 9.2, x1: 15.2, z0: -17, z1: -8.8, y: LOW, high: 3.3, low: [L.ASHLAR, STONE], wall: LIME, floor: [L.FLAG, 0x8f897c], beams: 0x5a4432, name: 'THE WORKROOM' },
};
export const DOORS = [
  ['z', 6.9, -3.3, 1.4], ['z', 6.9, 3.4, 1.2], ['z', 1.7, -3.3, 1.4], ['z', 1.7, 4.6, 1.2], ['x', -9.1, 0.4, 1.4],
  ['z', -0.9, -4.2, 1.5], ['z', -0.9, 4.2, 1.5], ['z', -0.9, 10.2, 1.3], ['z', -8.7, 10.2, 1.3, LOW], ['x', 9.1, -14.9, 1.2, LOW],
];
export const mainsRoom = (x, z) => roomAt(ROOMS, x, z);
/** Where he stands to hear one: at the rail, at the top of the way down. */
export const RAIL = { x: 0, z: T.z + RIM + 0.55 };
/** The window in the oldest room, and the bench under it. */
export const WINDOW = { x: -16.4, z: 0.6 };

/* ------------------------------------------------------------
   The rooms
   ------------------------------------------------------------ */
export function makeMains(seed = 17) {
  const k = kit(seed), { m, rnd } = k, H = shell(k, ROOMS, DOORS, { room: 'hall', side: 'front', u: 0, w: 1.8 });
  const { on, look, job, lamp, box, world } = H, desks = [];
  const at = (r, a, y) => [T.x + Math.sin(a) * r, y, T.z + Math.cos(a) * r];

  /* ---------------- the hall ---------------- */
  on('hall', 'back', 0.1, () => { m.box(0, 2.0, 0.03, 2.9, 1.75, 0.05, L.BEAM, DARK, { skip: 'b' }); m.box(0, 1.08, 0.10, 2.9, 0.05, 0.14, L.PLANK, DARK, { skip: 'b' }); m.as('fine', () => { for (const x of [-0.4, 0.3, 0.36]) m.box(x, 1.115, 0.12, 0.07, 0.018, 0.018, L.PLASTER, 0xf0eee6); }); });
  m.at(-3.4, 0, 10.9, PI / 2, () => {                             // Ledgers and Lists
    H.desk(2.0, 0.85, OAK, 0.82); m.as('fine', () => { H.ledger(-0.2, 0.82, -0.02); H.ink(0.36, 0.82, 0.1); H.papers(0.72, 0.82, 0, 7); H.books(-0.80, 0.82, 0, 3); }); k.candle(0.55, 0.82, -0.25, 0.13);
    H.chair(-0.1, -0.78, 0x5a4030); job('write', -0.1, -0.78, 0, { named: 'lists', high: 0.83, sit: 0.46 });
  });
  on('hall', 'left', 10.9, () => { m.at(0, 1.2, 0, 0, () => { for (const y of [0.35, 0.8, 1.25]) { m.as('trim', () => m.box(0, y, 0.14, 2.6, 0.04, 0.26, L.PLANK, OAK, { skip: 'b' })); m.as('fine', () => { for (let i = 0; i < 12; i++) if (rnd() < 0.85) m.box(-1.18 + i * 0.21, y + 0.15, 0.13, 0.14, 0.26, 0.20, L.CLOTH, [0x5a3a2c, 0x3a4a3c, 0x6a5a3a, 0x3a3f52][i % 4], { skip: 'bd' }); }); } }); });
  on('hall', 'right', 10.8, () => H.settle(4.2, OAK)); for (const u of [-3.3, 3.3]) on('hall', 'front', u, () => k.window(0, 1.7, 1.2, 1.9, DARK));

  /* ---------------- the ways about ---------------- */
  on('crook', 'left', 4.4, () => k.door(0.9, 2.05, 0x5a4636)); look(-4.1, 4.4, 1.2, 'A NARROW DOOR', 'You open it. There is a wall behind it, a hand\'s breadth away, and the wall is older than the door.\n\nYou shut it again.', 'MAINS');
  // where a door was: the frame is still there, and the bricks are newer than the wall
  on('long', 'right', 0.4, () => {
    m.box(0, 1.08, 0.02, 1.1, 2.16, 0.05, L.BRICK, 0x9a6a56, { skip: 'b' }); m.as('trim', () => { for (const q of [-1, 1]) m.box(q * 0.64, 1.1, 0.05, 0.18, 2.2, 0.12, L.BEAM, DARK, { skip: 'b' }); m.box(0, 2.27, 0.05, 1.46, 0.18, 0.12, L.BEAM, DARK, { skip: 'b' }); });
    m.as('fine', () => { m.box(0.1, 0.08, 0.34, 0.24, 0.02, 0.24, L.PLASTER, 0xd8d4c4); m.box(0.1, 0.12, 0.34, 0.12, 0.06, 0.07, L.PLASTER, 0xc89a5a); });
    look(0, 0.4, 1.4, 'WHERE A DOOR WAS', 'Somebody has bricked it up. The story is that there was a class in there at the time, and that on quiet nights you can hear them complaining about the food.\n\nThere is a plate on the floor with a piece of bread on it. The bread is today\'s.', 'THE LONG WAY');
  });
  on('long', 'front', 9.6, () => H.settle(2.6, OAK)); on('long', 'front', -6.6, () => H.settle(2.6, OAK));
  on('long', 'back', 7.3, () => { m.box(0, 1.75, 0.03, 1.1, 1.3, 0.03, L.PLANK, 0x4a3628, { skip: 'b' }); m.as('fine', () => { m.box(0, 1.75, 0.05, 0.94, 1.14, 0.006, L.PLASTER, 0xe8dfc6, { skip: 'b' }); const S = (a, b, c, d, w = 0.02, t = 0x5a4a3c) => m.brace(a, 1.75 + b, c, 1.75 + d, 0.054, w, 0.002, L.PLASTER, t);
      for (const [a, b, c, d] of [[-0.35, 0.42, 0.1, 0.42], [0.1, 0.42, 0.1, 0.1], [0.1, 0.1, 0.36, 0.1], [0.36, 0.1, 0.36, -0.44], [0.36, -0.44, -0.12, -0.44], [-0.12, -0.44, -0.12, -0.12], [-0.12, -0.12, -0.35, -0.12], [-0.35, -0.12, -0.35, 0.42]]) S(a, b, c, d); for (const [a, b, c, d] of [[-0.12, 0.42, -0.12, 0.12], [-0.12, 0.12, 0.1, 0.12], [0.1, -0.1, 0.1, -0.44], [0.1, -0.24, 0.36, -0.24], [-0.35, 0.16, -0.12, 0.16]]) S(a, b, c, d, 0.01); S(-0.02, -0.1, 0.26, 0.26, 0.016, 0x9a3a2c); });
    look(0, 0.4, 1.3, 'A PLAN OF MAINS', 'It was drawn sixty years ago, and people have been correcting it ever since. One of them has written NO beside the stair. Another has written YES, BUT ONLY ON THE WAY DOWN.\n\nThe middle of the plan is blank. Somebody has drawn a small apple there.', 'THE LONG WAY'); });

  /* ---------------- the theatre ---------------- */
  const { theatre } = ROOMS, D = 4 * RAD, hOf = i => LOW + T.rise * i;
  const xz = (r, a) => { const [x, , z] = at(r, a, 0); return [clamp(x, theatre.x0, theatre.x1), Math.min(z, theatre.z1)]; };
  const ring = (r0, r1, y, a, b, tint, sh = 1) => { const c = [[r0, a], [r0, b], [r1, b], [r1, a]].map(([r, q]) => { const [x, z] = xz(r, q); return [x, y, z]; }); m.quad(c[3], c[2], c[1], c[0], L.PLANK, tint, { sh }); };
  const riser = (r, y0, y1, a, b, tint) => { const [p, q] = [xz(r, a), xz(r, b)]; m.quad([q[0], y0, q[1]], [p[0], y0, p[1]], [p[0], y1, p[1]], [q[0], y1, q[1]], L.PLANK, tint, { sh: [0.62, 0.62, 0.95, 0.95] }); };
  m.quad([-9, LOW, T.z + 4], [9, LOW, T.z + 4], [9, LOW, -17], [-9, LOW, -17], L.PLANK, 0x7a6048, { sh: 0.95 });
  for (let a = -T.half; a < T.half - 1e-6; a += D) {
    const b = Math.min(T.half, a + D);
    for (let i = 0; i < T.rows; i++) { const r = T.r0 + T.deep * i; if (i) { ring(r, r + T.deep, hOf(i), a, b, 0x8a6c50, [0.75, 0.75, 1, 1]); riser(r, hOf(i - 1), hOf(i), a, b, 0x6a5038); } }
    riser(RIM, hOf(T.rows - 1), 0, a, b, 0x6a5038);
    // and the floor at the top, out to the walls
    const c = [xz(RIM, a), xz(RIM, b)], far = [a, b].map(q => { const s = Math.min(Math.abs(Math.sin(q)) > 1e-6 ? 9 / Math.abs(Math.sin(q)) : 99, Math.cos(q) > 1e-6 ? (theatre.z1 - T.z) / Math.cos(q) : 99); return xz(Math.max(RIM, s), q); });
    m.quad([far[0][0], 0, far[0][1]], [far[1][0], 0, far[1][1]], [c[1][0], 0, c[1][1]], [c[0][0], 0, c[0][1]], L.PLANK, 0x86694e);
  }
  for (const q of [-1, 1]) {
    // the corners at the top, which a round thing in a square room leaves over
    m.quad([q * 9, 0, -1], [q * 9, 0, -1.001], [q * 6.9, 0, -1.001], [q * 6.9, 0, -1], L.PLANK, 0x86694e);
    { const a = Math.atan2(9, theatre.z1 - T.z), i = Math.floor((a + T.half) / D), p = -T.half + D * i, s = p + D, f = q2 => { const v = Math.min(9 / Math.sin(q2), (theatre.z1 - T.z) / Math.cos(q2)); const [x, z] = xz(v, q2); return [q * x, 0, z]; }, A = f(p), B = f(s), C = [q * 9, 0, -1]; m.quad(...(q > 0 ? [A, C, B, B] : [B, C, A, A]), L.PLANK, 0x86694e); }
    // the end of the rows: a boarded side, going up as they do
    const e = q * T.half, c = Math.cos(e), s = Math.sin(e), out = Math.min(RIM, 9 / Math.abs(s));
    for (let i = 0; i < T.rows; i++) {
      const r = T.r0 + T.deep * i, r2 = Math.min(out, r + T.deep), top = hOf(i) + 0.95; if (r2 <= r) continue;
      const A = at(r, e, LOW), B = at(r2, e, LOW), C = at(r2, e, top), F = at(r, e, top);
      m.quad(...(q > 0 ? [A, B, C, F] : [B, A, F, C]), L.PLANK, 0x6e543e, { sh: 0.85 }); m.quad(...(q > 0 ? [B, A, F, C] : [A, B, C, F]), L.PLANK, 0x6e543e, { sh: 0.75 }); k.mind(A, B, C, F);
      m.at(T.x + s * (r + r2) / 2, top, T.z + c * (r + r2) / 2, e, () => m.as('trim', () => m.box(0, 0.02, 0, 0.10, 0.07, r2 - r + 0.08, L.BEAM, DARK)));
      k.solid(T.x + s * (r + r2) / 2, T.z + c * (r + r2) / 2, 0.06, (r2 - r) / 2, e, LOW, top); k.bars[k.bars.length - 1].bare = true;
    }
    // the ways down: a half step in the middle of each
    for (let i = 0; i < T.rows; i++) for (const n of [0, 1]) {
      const r = T.r0 + T.deep * (i + n / 2), y = hOf(i) + T.rise / 2 * (n + 1), w = T.way * 2;
      m.at(T.x + Math.sin(q * T.aisle) * (r + T.deep / 4), 0, T.z + Math.cos(q * T.aisle) * (r + T.deep / 4), q * T.aisle, () => m.box(0, y - T.rise / 2, 0, w, T.rise, T.deep / 2 + 0.02, L.PLANK, 0x9a7a5a, { skip: 'df' }));
    }
  }
  /* The rows. What a man writes on is a shelf on the back of the seat below. */
  for (let i = 0; i < T.rows; i++) {
    const r = T.r0 + T.deep * i, y = hOf(i);
    for (const [e0, e1] of [[-T.half + 0.10 / r * 1.2, -T.aisle - (T.way + 0.06) / r], [-T.aisle + (T.way + 0.06) / r, T.aisle - (T.way + 0.06) / r], [T.aisle + (T.way + 0.06) / r, T.half - 0.12 / r]]) {
      const n = Math.max(1, Math.round((e1 - e0) / (9 * RAD))), d = (e1 - e0) / n;
      for (let j = 0; j < n; j++) {
        const c = e0 + d * (j + 0.5), w = q => 2 * q * Math.tan(d / 2) + 0.015;
        m.at(T.x + Math.sin(c) * r, y, T.z + Math.cos(c) * r, c, () => {
          m.as('trim', () => { m.box(0, 0.75, 0.22, w(r + 0.22), 0.05, 0.38, L.PLANK, 0xa07a54); m.box(0, 0.40, 0.06, w(r + 0.06), 0.70, 0.04, L.PLANK, OAK, { skip: 'dlr' }); m.box(0, 0.44, 0.76, w(r + 0.76), 0.05, 0.32, L.PLANK, 0x94704e); m.box(0, 0.21, 0.88, w(r + 0.88) * 0.96, 0.42, 0.04, L.PLANK, DARK, { skip: 'dlr' }); });
          box(0, 0.22, w(r) / 2, 0.19, 0.85); box(0, 0.78, w(r + 0.6) / 2, 0.15, 0.5);
          if (rnd() < 0.55) m.as('fine', () => H.paper((rnd() - 0.5) * 0.7, 0.777, 0.22, (rnd() - 0.5) * 0.4));
        });
      }
      const s = r + 0.76, many = Math.max(1, Math.floor((e1 - e0) * s / 0.98));
      for (let j = 0; j < many; j++) { const a = e0 + (e1 - e0) * (j + 0.5) / many, [x, , z] = at(s, a, 0); if (Math.abs(x) < 8.65) desks.push({ x, y, z, yaw: a + PI, sit: 0.47, row: i, table: [0.775, 0.36] }); }
    }
  }
  // a rail along the top, between the ways down, to lean on
  for (const [e0, e1] of [[-T.aisle + 0.09, T.aisle - 0.09]]) { const n = 6, d = (e1 - e0) / n; for (let j = 0; j < n; j++) { const c = e0 + d * (j + 0.5), w = 2 * RIM * Math.tan(d / 2); m.at(T.x + Math.sin(c) * (RIM + 0.05), 0, T.z + Math.cos(c) * (RIM + 0.05), c, () => { m.as('trim', () => { m.box(0, 0.98, 0, w + 0.03, 0.07, 0.10, L.BEAM, DARK); for (const e of [-0.3, 0, 0.3]) m.box(e * w, 0.48, 0, 0.045, 0.96, 0.045, L.BEAM, OAK, { skip: 'ud' }); }); box(0, 0, w / 2, 0.05, 1.0); k.bars[k.bars.length - 1].bare = true; }); } }

  // the stage
  m.at(0, LOW, 0, 0, () => {
    const S = T.stage, y = T.step, z0 = theatre.z0, zc = (T.z + z0) / 2, deep = T.z - z0;
    m.quad([-S, y, T.z], [S, y, T.z], [S, y, z0], [-S, y, z0], L.PLANK, 0xa88460); m.quad([-S, 0, T.z], [S, 0, T.z], [S, y, T.z], [-S, y, T.z], L.PLANK, OAK, { sh: [0.6, 0.6, 0.95, 0.95] });
    for (const q of [-1, 1]) { m.quad(...(q > 0 ? [[S, 0, T.z], [S, 0, z0], [S, y, z0], [S, y, T.z]] : [[-S, 0, z0], [-S, 0, T.z], [-S, y, T.z], [-S, y, z0]]), L.PLANK, OAK, { sh: 0.8 }); for (let i = 0; i < 2; i++) m.box(q * (S + 0.18 + 0.36 * i), y * (2 - i) / 6, T.z - 0.75, 0.36, y * (2 - i) / 3, 1.5, L.PLANK, 0x94704e, { skip: 'd' }); }
    m.at(0, y, zc - 0.25, 0, () => {                            // the worktable: one piece of black stone, on drawers
      m.box(0, 0.42, 0, 2.7, 0.84, 0.76, L.PLANK, 0x5e4433, { skip: 'd', foot: 0.7 }); m.box(0, 0.88, 0, 2.94, 0.09, 0.94, L.FLAG, 0x3c3e42); box(0, 0, 1.47, 0.47, 1.0);
      m.as('fine', () => {
        for (let i = 0; i < 5; i++) for (const j of [0, 1, 2]) { m.box((i - 2) * 0.52, 0.18 + j * 0.24, 0.385, 0.47, 0.20, 0.02, L.PLANK, 0x6e5240, { skip: 'b' }); m.turned((i - 2) * 0.52, 0.17 + j * 0.24, 0.40, [[0.016, 0], [0.016, 0.025]], 6, L.IRON, BRASS, { lid: L.IRON }); }
        for (const [x, h] of [[-1.15, 0.16], [-1.02, 0.12]]) k.candle(x, 0.925, 0.05, h); m.box(-0.55, 0.96, 0.08, 0.06, 0.06, 0.26, L.GLASS, 0xc8dce4, { yaw: 0.5 }); m.turned(0.55, 0.925, 0.1, [[0.05, 0], [0.055, 0.05], [0.02, 0.11], [0.02, 0.17]], 9, L.IRON, 0x8a8e92, { lid: L.IRON }); m.turned(0.85, 0.925, 0.05, [[0.04, 0], [0.04, 0.07]], 9, L.IRON, BRASS, { lid: L.IRON }); H.papers(1.15, 0.925, 0.1, 3);
      });
    });
    m.at(-3.3, y, zc + 0.1, 0, () => {                            // a brazier, with its bellows lying by it
      m.turned(0, 0.62, 0, [[0.06, 0], [0.30, 0.10], [0.36, 0.26], [0.33, 0.27], [0.24, 0.16]], 14, L.IRON, 0x3c3a38, { lid: L.EARTH, lidTint: 0x2c2622 }); m.as('trim', () => { for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3; m.box(Math.sin(a) * 0.2, 0.34, Math.cos(a) * 0.2, 0.035, 0.68, 0.035, L.IRON, 0x3c3a38, { yaw: a, tip: -0.16 }); } });
      m.as('fine', () => { for (let i = 0; i < 9; i++) { const a = i * 2.4; m.box(Math.sin(a) * 0.05 * (i % 4 + 1), 0.82, Math.cos(a) * 0.05 * (i % 4 + 1), 0.07, 0.06, 0.06, L.EARTH, i % 3 ? 0x3a2c26 : 0xe07030, { yaw: a, glow: i % 3 ? 0 : 1 }); } m.box(0.55, 0.05, 0.15, 0.30, 0.08, 0.46, L.PLANK, 0x7a5238, { yaw: 0.7, taper: 0.8 }); });
      const [x, h, z] = world(0, 0, 0); k.post(x, z, 0.36, h, h + 1);
    });
    m.at(3.2, y, zc + 0.6, PI + 0.35, () => { m.box(0, 0.55, 0, 0.12, 1.1, 0.12, L.BEAM, DARK, { skip: 'd' }); m.box(0, 0.05, 0, 0.5, 0.1, 0.5, L.PLANK, DARK, { skip: 'd' }); m.box(0, 1.15, 0, 0.62, 0.05, 0.46, L.PLANK, OAK, { tip: -0.30 }); m.as('fine', () => m.box(0, 1.20, 0, 0.42, 0.03, 0.30, L.PLASTER, 0xf0e8d0, { tip: -0.30 })); const [x, h, z] = world(0, 0, 0); k.post(x, z, 0.28, h, h + 1.2); });
  });
  on('theatre', 'back', 0, () => { m.box(0, 2.15, 0.03, 5.1, 2.1, 0.05, L.BEAM, DARK, { skip: 'b' }); m.box(0, 1.06, 0.10, 5.1, 0.05, 0.16, L.PLANK, DARK, { skip: 'b' }); });
  for (const x of [-3.8, 3.8]) k.wheel(x, 3.2, -7.4, 0.8, 10, LOW + theatre.high);
  k.wheel(0, 2.9, -14.0, 0.8, 10, LOW + theatre.high);
  for (const u of [-9.0, -5.4]) { on('theatre', 'left', u, () => m.at(0, -LOW, 0, 0, () => k.window(0, 1.9, 1.5, 2.9, DARK))); }

  /* ---------------- the workroom, and the stair out of it ---------------- */
  {
    const { x0, x1, z0, z1 } = ROOMS.back, x = (x0 + x1) / 2, foot = -7.0, head = -2.3, n = 11, d = (head - foot) / n, up = -LOW / n, F = L.FLAG;
    k.ramps.push({ x, z: foot, yaw: 0, len: head - foot, hw: (x1 - x0) / 2 + 0.01, y0: LOW, y1: 0, steps: n });
    k.slabs = [{ x, z: (head + z1) / 2, hw: (x1 - x0) / 2 + 0.01, hd: (z1 - head) / 2 + 0.01, y: 0 }];
    for (let i = 0; i < n; i++) { const y = LOW + up * (i + 1), z = foot + d * i; m.quad([x1, y - up, z], [x0, y - up, z], [x0, y, z], [x1, y, z], F, 0x7c776c, { sh: 0.7 }); m.quad([x0, y, z + d], [x1, y, z + d], [x1, y, z], [x0, y, z], F, 0x9a9488, { sh: [0.7, 0.7, 1, 1] }); }
    m.quad([x0, 0, z1], [x1, 0, z1], [x1, 0, head], [x0, 0, head], F, 0x948f84); k.mind([x0, LOW, foot], [x1, LOW, foot], [x1, 0, head], [x0, 0, head]); k.mind([x0, 0, head], [x1, 0, head], [x1, 0, z1], [x0, 0, z1]);
  }
  m.at(12.6, LOW, -12.4, 0, () => {
    m.box(0, 0.88, 0, 2.6, 0.07, 1.0, L.PLANK, 0x8a6a4c); m.as('trim', () => { for (const a of [-1, 1]) for (const b of [-1, 1]) m.box(a * 1.2, 0.43, b * 0.4, 0.1, 0.86, 0.1, L.BEAM, DARK, { skip: 'ud' }); }); box(0, 0, 1.32, 0.52, 1);
    m.as('fine', () => {
      // seven brass balls in a frame, a wheel, a pair of scales: what he shows them next
      for (const q of [-1, 1]) for (const e of [-1, 1]) m.box(-0.75 + q * 0.3, 1.18, e * 0.13, 0.02, 0.54, 0.02, L.IRON, BRASS, { skip: 'd' }); for (const e of [-1, 1]) m.box(-0.75, 1.45, e * 0.13, 0.62, 0.02, 0.02, L.IRON, BRASS);
      for (let i = 0; i < 5; i++) m.turned(-0.91 + i * 0.08, 1.00, 0, [[0.012, 0], [0.034, 0.02], [0.038, 0.04], [0.034, 0.06], [0.012, 0.08]], 9, L.IRON, 0xb0b4b8);
      m.turned(0.5, 0.915, 0.1, [[0.16, 0], [0.16, 0.02]], 14, L.PLANK, OAK, { lid: L.PLANK }); m.box(0.5, 1.15, 0.1, 0.03, 0.46, 0.03, L.IRON, BRASS); m.box(0.5, 1.37, 0.1, 0.5, 0.016, 0.016, L.IRON, BRASS); H.papers(0.0, 0.915, -0.2, 5); H.books(1.0, 0.915, -0.15, 3); });
    look(0, 0.5, 1.5, 'WHAT IS SHOWN NEXT', 'Brass weights, a prism, a jar of iron filings, and five steel balls on threads. A card says: BRANDEUR, FOURTH BELL. DO NOT PLAY WITH THE BALLS.\n\nThe balls are still swinging a little.', 'THE WORKROOM');
  });
  on('workroom', 'back', 12.2, () => H.shelf(4.6, [0.12, 0.6, 1.08, 1.56, 2.04], { full: 0.8, wood: OAK })); on('workroom', 'right', -11.0, () => H.shelf(2.8, [0.12, 0.6, 1.08, 1.56], { full: 0.6, wood: OAK }));

  /* ---------------- the small room ---------------- */
  m.at(2.9, 0, 4.3, 0, () => {
    m.box(0, 0.745, 0, 3.6, 0.06, 1.05, L.PLANK, 0x8a6a4c); m.as('trim', () => { for (const a of [-1, 1]) for (const b of [-1, 1]) m.box(a * 1.65, 0.36, b * 0.42, 0.1, 0.72, 0.1, L.BEAM, DARK, { skip: 'ud' }); }); box(0, 0, 1.82, 0.54, 0.85);
    m.as('fine', () => { for (const x of [-1.2, 0, 1.2]) for (const q of [-1, 1]) { H.paper(x + 0.1, 0.775, q * 0.28, q * 0.1); if (x) H.ink(x - 0.25, 0.775, q * 0.18); } H.books(0.55, 0.775, 0, 2); }); k.candle(-0.55, 0.775, 0, 0.14);
    for (const x of [-1.2, 0, 1.2]) for (const q of [-1, 1]) { const z = q * 0.86; const [a, , b] = world(x, 0, z); k.stool(x, z); k.rounds.pop(); k.post(a, b, 0.17, 0, 0.5); job('sits', x, z, q > 0 ? PI : 0, { sit: 0.46, small: true, high: 0.78, table: [0.775, 0.34] }); }
  });
  on('small', 'left', 4.3, () => { m.box(0, 1.75, 0.03, 2.3, 1.35, 0.05, L.BEAM, DARK, { skip: 'b' }); job('teach', 0.95, 0.62, 0, { named: 'tutor' }); });

  /* ---------------- the oldest room ---------------- */
  for (let i = 0; i < 3; i++) m.at(-12.0, 0, 3.0 - i * 1.9, 0, () => { m.as('trim', () => { m.box(0, 0.44, 0, 3.2, 0.06, 0.36, L.PLANK, 0x6a5442); for (const e of [-1, 1]) m.box(e * 1.35, 0.21, 0, 0.09, 0.42, 0.3, L.BEAM, DARK, { skip: 'ud' }); }); box(0, 0, 1.6, 0.18, 0.5); });
  on('old', 'back', -12.6, () => { m.as('trim', () => { m.box(0, 1.9, 0.02, 3.4, 2.2, 0.06, L.ASHLAR, 0x7c7668, { skip: 'b' }); m.box(0, 3.1, 0.05, 3.7, 0.2, 0.14, L.ASHLAR, 0x9a9484, { skip: 'b' }); }); for (const [i, t] of [0x6e6656, 0x7a7060, 0x665e50].entries()) m.box(-1 + i, 1.75, 0.07, 0.62, 1.6, 0.05, L.ASHLAR, t, { skip: 'b', head: 0.8 });
    look(0, 0.7, 1.7, 'A CARVING', 'Three figures, so worn that you cannot say what they are doing. Reading, perhaps. The stone was here before the room was, and the room was here before the University.\n\nSomebody has given the middle one a moustache, in ink.', 'THE OLDEST ROOM'); });
  on('old', 'left', WINDOW.z, () => {
    k.window(0, 1.75, 1.5, 1.7, 0x7c7668); m.box(0, 0.24, 0.42, 1.9, 0.48, 0.50, L.PLANK, 0x6a5442, { skip: 'bd', foot: 0.7 }); box(0, 0.42, 0.95, 0.26, 0.55); const [x, , z] = world(0, 0, 0.42); (k.slabs || (k.slabs = [])).push({ x, z, hw: 0.26, hd: 0.95, y: 0.48 });
  });

  /* ---------------- the light ---------------- */
  lamp('hall', 'back', -1.9, 0.9, 2.3); lamp('hall', 'back', 2.0, 0.9, 2.3); lamp('hall', 'left', 8.4, 0.8); lamp('hall', 'right', 8.0, 0.8); lamp('hall', 'right', 13.3, 0.6);
  lamp('crook', 'right', 4.2, 0.6, 2.0); lamp('long', 'back', -6.6, 0.8); lamp('long', 'back', -1.9, 0.8); lamp('long', 'back', 1.9, 0.8); lamp('long', 'front', 7.2, 0.8); lamp('long', 'back', 12.2, 0.5);
  lamp('small', 'back', 0.8, 0.8); lamp('small', 'front', 5.4, 0.8); lamp('small', 'right', 4.3, 0.8); lamp('old', 'right', 3.6, 0.7); lamp('old', 'right', -2.6, 0.7); lamp('old', 'front', -14.4, 0.6);
  lamp('back', 'right', -2.0, 0.7, 4.2); lamp('back', 'left', -7.8, 0.6, 2.1); lamp('workroom', 'front', 13.4, 0.9); lamp('workroom', 'left', -12.2, 0.8); lamp('workroom', 'back', 14.9, 0.7, 2.5);
  for (const x of [-3.8, 3.8]) H.lamps.push({ x, y: 3.0, z: -7.4, power: 1.5, reach: 13, color: 0xffcf96, room: 'theatre' });
  for (const u of [-2.0, 2.0]) lamp('theatre', 'front', u, 0.7, 2.3 - LOW);
  k.light(0, 2.4, -13.6, 1.9, 11, 0xffdcae);                    // the stage, and then four that go about with him
  for (let i = 0; i < 4; i++) k.light(0, 2.2, 10, 0.8, 12, 0xffcf96);

  const g = clean(finish(k, {
    kind: 'mains', sides: [[1, 0, 15.2], [-1, 0, 16.4], [0, 1, 14], [0, -1, 17]], high: 5.7, start: [0, 14 - STEP_IN, PI], out: [0, 14 - 0.5], open: true, stage: null, bar: [0, 99, 0],
    amb: [0xe2dccf, 0.25], key: [0xe4ecf4, 0.13, [4, 14, 6]], fog: [0x1a1713, 26, 70], floor: floorOf(k, baseOf(ROOMS, DOORS)),
    jobs: H.jobs, looks: H.looks, lit: H.lamps, seats: H.seats, desks,
  }));
  const u = g.userData;
  u.board = painted(2.7, 1.55, 260, 0.1, 2.02, 7.062, 0); u.slate = painted(4.9, 1.9, 180, 0, LOW + 2.18, -16.94, 0); u.sums = painted(2.1, 1.15, 180, -1.938, 1.78, 4.3, PI / 2);
  g.add(u.board, u.slate, u.sums);
  u.sums.userData.set('sums', (c, w, h) => { slate(c, w, h); chalk(c, w, h, FIGURES.brandeur); });
  return g;
}

/* ------------------------------------------------------------
   What is on the slates
   ------------------------------------------------------------ */
export function slate(c, w, h) {
  c.fillStyle = '#23282a'; c.fillRect(0, 0, w, h);
  let s = 31; const r = () => (s = s * 16807 % 2147483647) / 2147483647;          // years of being wiped with a sleeve
  for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(200,205,200,${0.012 + r() * 0.02})`; c.beginPath(); c.ellipse(r() * w, r() * h, w * (0.05 + r() * 0.16), h * (0.03 + r() * 0.07), r() - 0.5, 0, 7); c.fill(); }
  c.strokeStyle = c.fillStyle = 'rgba(236,236,226,.88)'; c.lineCap = c.lineJoin = 'round'; c.lineWidth = Math.max(2, h * 0.009); c.textBaseline = 'middle';
}
/* Lines and rings in a square that is 0 to 1 each way, and a few words. */
const wheel = (x, y, r, n) => Array.from({ length: n }, (_, i) => ['l', x, y, x + Math.cos(i * PI * 2 / n) * r, y + Math.sin(i * PI * 2 / n) * r]);
const FIGURES = {
  dal: [['o', 0.22, 0.5, 0.17], ['o', 0.78, 0.5, 0.17], ['l', 0.39, 0.46, 0.61, 0.46], ['l', 0.61, 0.54, 0.39, 0.54], ['t', 0.22, 0.5, 'SOURCE'], ['t', 0.78, 0.5, 'LINK'], ['t', 0.5, 0.36, 'WHAT IS LOST?']],
  hemme: [['l', 0.5, 0.2, 0.5, 0.8], ['l', 0.16, 0.8, 0.84, 0.8], ['l', 0.2, 0.32, 0.8, 0.24], ['o', 0.2, 0.44, 0.10], ['o', 0.8, 0.36, 0.10], ['t', 0.5, 0.9, 'COPY THIS. DO NOT TALK.']],
  brandeur: [['l', 0.14, 0.78, 0.60, 0.78], ['l', 0.60, 0.78, 0.60, 0.22], ['l', 0.60, 0.22, 0.14, 0.78], ['l', 0.55, 0.78, 0.55, 0.71], ['l', 0.55, 0.71, 0.60, 0.71], ['t', 0.80, 0.30, '3 x 3 = 9'], ['t', 0.80, 0.44, '4 x 4 = 16'], ['l', 0.70, 0.52, 0.90, 0.52], ['t', 0.80, 0.62, '25']],
  arwyl: [['o', 0.5, 0.20, 0.10], ['l', 0.5, 0.30, 0.5, 0.64], ['l', 0.30, 0.44, 0.70, 0.44], ['l', 0.5, 0.64, 0.38, 0.90], ['l', 0.5, 0.64, 0.62, 0.90], ['t', 0.20, 0.24, 'LOOK'], ['t', 0.82, 0.24, 'WRITE'], ['t', 0.82, 0.70, 'FETCH']],
  elodin: [['o', 0.5, 0.5, 0.012], ['t', 0.5, 0.86, 'THIS IS NOT A STONE']],
  lorren: [['l', 0.2, 0.2, 0.2, 0.8], ['l', 0.8, 0.2, 0.8, 0.8], ['l', 0.2, 0.35, 0.8, 0.35], ['l', 0.2, 0.55, 0.8, 0.55], ['l', 0.2, 0.75, 0.8, 0.75], ['t', 0.5, 0.28, 'WHO WROTE IT'], ['t', 0.5, 0.48, 'WHEN'], ['t', 0.5, 0.68, 'WHY']],
  herma: [['o', 0.35, 0.5, 0.24], ['o', 0.65, 0.5, 0.24], ['t', 0.24, 0.5, 'TRUE'], ['t', 0.76, 0.5, 'USEFUL']],
  none: [...wheel(0.5, 0.5, 0.2, 6), ['o', 0.5, 0.5, 0.2]],
};
export function chalk(c, w, h, list) {
  c.textAlign = 'center'; c.font = `500 ${Math.round(h * 0.085)}px Georgia, "Times New Roman", serif`;
  const o = (w - h) / 2;                                 // a ring stays round on a long slate
  for (const [k, a, b, d, e] of list) {
    const X = v => o + v * h, Y = v => v * h;
    if (k === 't') { c.fillText(d, w / 2 + (a - 0.5) * h * 1.35, Y(b)); continue; }
    c.beginPath(); if (k === 'l') { c.moveTo(X(a), Y(b)); c.lineTo(X(d), Y(e)); } else c.arc(X(a), Y(b), d * h, 0, PI * 2); c.stroke();
  }
}

/* ------------------------------------------------------------
   Who is in there
   ------------------------------------------------------------ */
export const LISTS = {
  lists: { key: 'lists', name: 'LEDGERS AND LISTS', note: '<b>WRITES YOU DOWN</b>', lines: [
    'Name? Never mind. I have it. I have everybody.',
    'If you are not on the list you are not in the lecture, whatever chair you are sitting on.',
    'The theatre is through there: left, right, and down. If you come to some bricks, you have gone too far.',
    'Somebody asks me every day how to get out into the courtyard. There is no door. I have looked.',
    'People get lost in here. We found one last winter who had been to four lectures by mistake. He passed.',
  ] },
};
export const LECTURE_LINES = {
  listener: [
    'Shh. If you miss the first part, the second part makes no sense.',
    'Sit anywhere that is empty. The front row is empty because he asks the front row questions.',
    'I have written down every word. I will find out what it means tonight.',
    'I like it at the back. It is warm, and there is a good view of everybody else being asked.',
    'Is that the third sort of link or the fourth? I have two thirds, and no fourth.',
    'My ink froze in here once. I kept my place and drew in the frost.',
  ],
  lost: [
    'Is this the way to the Mess? It was yesterday.',
    'I had a lecture at second bell. I found the room at third bell. It was a cupboard.',
    'That end was shut for a year once. Somebody lost hold of a binding, and nobody could stand the smell.',
    'Do not take that turn. You come out where you started, and it takes a quarter of an hour.',
    'If you cut through the workroom you come out by the stage, with everybody looking at you. I only did it once.',
    'They say there is an apple tree in the middle of all this. I have been here two years and I have never seen it.',
  ],
};
const HOURS = [7, 19], SPELL = 3;
const TITLES = { sits: 'A STUDENT WITH A PEN', teach: 'AN E\'LIR, TEACHING' };
/* Two of them who cannot find the room: the way each goes, and which way he looks. */
export const ROUND = [
  [[[1.5, 9.4]], PI], [[[-2.6, 8.2], [-3.3, 6.4], [-3.3, 0.6], [-7.6, 0.3]], PI / 2], [[[-3.0, 0.3], [3.0, 0.3], [11.4, 0.3]], -PI / 2], [[[4.6, 0.6], [4.6, 2.2], [6.6, 2.6], [6.7, 5.9], [3.6, 6.1], [3.4, 8.2]], PI],
];

/* The one on the stage talks with his hands, a little. */
export const TALK = { ...CRAFT, uses: { ...CRAFT.uses, tells: [] }, lean: { ...CRAFT.lean, tells: 0.05 }, does: { ...CRAFT.does, tells(u, tools, s) {
  const a = Math.sin(s.t * 1.7), b = Math.sin(s.t * 0.83 + 1), k = s.busy;
  clasp(u, 'L', [-0.24 - 0.05 * b * k, 1.06 + (0.10 + 0.07 * a) * k, 0.33 + 0.04 * b], [0.4, 0.3, 1], [0.2, 0.2 + 0.3 * a * k, 1]);
  clasp(u, 'R', [0.20, 1.02 + 0.03 * b * k, 0.30], [-0.5, 0.2, 1], [-0.5, 0.1, 1]);
} } };

export const MAINS = {
  subtitle: 'OLDER THAN ANYBODY CAN PROVE',
  mood: 'university', talk: 0.16, hours: HOURS,

  /** Whose lecture it is: the one he sat down to, or the one the hour says.
      A master who is out on the grounds is not also in here. */
  onStage(game, u) {
    const h = game.sky.hour, day = game.sky.day;
    if (u.heard) return u.heard;
    if (!within(h, HOURS)) return null;
    const board = boardFor('mains', day), n = Math.floor((h - HOURS[0]) / SPELL), out = mastersOut(day, h).map(o => o.master.key);
    return [0, 1, 2, 3].map(i => board[(n + i) % board.length]).find(by => !out.includes(by)) || 'none';
  },

  crew(game, u) {
    const h = game.sky.hour, day = game.sky.day, tier = game.perfTier, out = [], by = this.onStage(game, u), fixed = { fixed: true };
    u.by = by;
    if (!by) { out.push({ ...u.desks.filter(d => d.row === 4)[3], build: () => makeStudent(day), person: 'lost', more: { ...fixed, title: 'SOMEBODY LEFT BEHIND' } }); return out; }
    const jobAt = (j, build, person, more = {}) => out.push({ x: j.x, y: j.y, z: j.z, yaw: j.yaw, sit: j.sit, table: j.table, build, person, more: { ...fixed, work: j.job === 'sits' ? undefined : j.job, high: j.high, title: TITLES[j.job], ...more } });
    out.push({ x: 0.5, y: LOW + T.step, z: -16.05, yaw: 0, build: by === 'none' ? () => makeGiller(day + 2) : () => makeScholar(by), person: 'listener', more: { ...fixed, work: 'tells', title: 'A RE\'LAR, READING FOR HIS MASTER', ...(by === 'none' ? {} : { named: by }) } });
    jobAt(u.jobs.find(j => j.named === 'lists'), () => makeGiller(4), 'listener', { named: 'lists' });
    // those who cannot find it
    for (let i = 0; i < Math.min(2, 1 + (tier >> 1)); i++) { const [path, yaw] = ROUND[i * 2], [x, z] = path[path.length - 1]; out.push({ x, z, yaw, build: () => makeStudent(day * 2 + i + 1), person: 'lost', more: { round: i * 2, pause: 3 + i * 4, title: 'SOMEBODY WHO IS LOST' } }); }
    jobAt(u.jobs.find(j => j.named === 'tutor'), () => makeStudent(day + 7), 'lost', { title: TITLES.teach });
    u.jobs.filter(j => j.small).filter((_, i) => i % 2 === day % 2 || tier > 1).slice(0, 2 + tier).forEach((j, i) => jobAt(j, () => makeStudent(day * 3 + i * 2 + 2), 'listener', i % 2 ? { work: 'write' } : {}));
    /* The class: the lower rows fill first, but never the front one. */
    const most = [10, 15, 21, 27, 32][tier], want = d => (d.row ? d.row : 5) + ((d.k * 37 + day * 11) % 17) / 5;
    u.desks.map((d, k) => ({ ...d, k })).sort((a, b) => want(a) - want(b)).slice(0, most).forEach(({ k, row, ...d }, i) => out.push({ ...d, build: () => makeStudent(day * 5 + k), person: 'listener', more: { ...fixed, title: 'SOMEBODY LISTENING', class: true, work: i % 3 ? undefined : 'write', high: 0.79 } }));
    return out;
  },

  pose(game, g, dt, want) {
    if (g.work) { work(game, g, dt, want, TALK); return true; }
    if (!g.class) return false;
    /* Everybody who is not writing looks at the stage, or at him if he speaks. */
    const near = g.look > 0, to = near ? want : Math.atan2(0.5 - g.x, -16 - g.z) - g.yaw, look = clamp(Math.atan2(Math.sin(to), Math.cos(to)) + 0.10 * Math.sin(game.time * 0.17 + g.own * 30), -1.3, 1.3);
    g.eye = (g.eye || 0) + (look - (g.eye || 0)) * (1 - Math.exp(-3 * dt)); g.wx = g.x; g.wz = g.z;
    g.obj.position.set(g.x, g.y + g.drop, g.z); g.obj.rotation.y = g.face = g.yaw;
    game.poseSeated(g.obj, { t: game.time, dt, own: g.own, sit: g.sit, table: g.table, floor: g.y, yaw: g.yaw, look: g.eye, up: -0.02 * g.y, clap: 0, drink: 0 });
    return true;
  },

  tick(game, dt) {
    const u = game.delveRoom.userData, p = game.p, room = mainsRoom(p.x, p.z), day = game.sky.day, st = game.f.student;
    for (const c of game.guests) if (c.round !== undefined) {
      if (c.route) { if (!(c.look > 0)) game.walkOn(c, dt); else c.pace = 0; } else if (!(c.look > 0) && (c.pause -= dt) <= 0) { c.round = (c.round + 1) % ROUND.length; c.pause = 6 + Math.random() * 9; game.sendOff(c, ...ROUND[c.round]); }
    }
    /* Thirty people cost more than the rest of it, and he can only see them from some of it. */
    const seen = room !== 'old' && (room !== 'hall' || (Math.abs(p.x + 3.3) < 2.4 && p.z < 11));
    for (const g of game.guests) if (g.class) { g.obj.visible = seen; g.away = !seen; }
    followLamps(u, p, room);
    u.lights[0].userData.full = room === 'theatre' ? 1.9 : room === 'long' ? 1.0 : 0;
    const list = boardFor('mains', day);
    u.board.userData.set(day + '|' + list.map(by => nextOf(st || { heard: {} }, by) ? 1 : 0), (c, w, h) => {
      slate(c, w, h); c.textAlign = 'center'; c.font = `600 ${Math.round(h * 0.10)}px Georgia, "Times New Roman", serif`; c.fillText('TODAY', w / 2, h * 0.12); c.beginPath(); c.moveTo(w * 0.36, h * 0.20); c.lineTo(w * 0.64, h * 0.20); c.stroke();
      list.forEach((by, i) => { const y = h * (0.32 + i * 0.165), size = Math.round(h * 0.075); c.font = `500 ${size}px Georgia, "Times New Roman", serif`; c.textAlign = 'left'; c.fillText(COURSES[by].name, w * 0.06, y, w * 0.52); c.textAlign = 'right'; c.fillText(COURSES[by].who.replace('MASTER ', ''), w * 0.94, y, w * 0.32); if (!nextOf(st || { heard: {} }, by)) { c.beginPath(); c.moveTo(w * 0.05, y); c.lineTo(w * 0.95, y); c.stroke(); } });
    });
    const by = u.by || 'none';
    u.slate.userData.set(by, (c, w, h) => { slate(c, w, h); chalk(c, w, h, FIGURES[by] || FIGURES.none); });
  },

  touch(game, u, use) {
    const p = game.p, room = mainsRoom(p.x, p.z), close = (q, r) => Math.hypot(q.x - p.x, q.z - p.z) < r, who = game.nearestPerson(2.2);
    const sit = label => use(label, () => { game.audio.sfx('text'); game.mains('mains'); });
    if (room === 'hall' && close({ x: 0.1, z: 7 }, 1.9)) { sit('READ THE BOARD'); return true; }
    if (room === 'old' && close({ x: WINDOW.x + 0.6, z: WINDOW.z }, 1.3) && this.court(game)) { use('CLIMB OUT OF THE WINDOW', () => this.climb(game)); return true; }
    if (who) return false;
    if (room === 'theatre' && u.by && p.y > -0.6) { sit('FIND A SEAT'); return true; }
    if (heardOf(game.f.student) && room === 'hall' && close({ x: 4.6, z: 10.8 }, 1.4)) { use('READ OVER YOUR NOTES', () => { game.audio.sfx('text'); game.notes(); }); return true; }
    const it = u.looks.filter(q => close(q, q.near) && Math.abs(q.y - p.y) < 1.5).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (it) use('LOOK  ·  ' + it.label, () => { game.audio.sfx('text'); game.ui.dialog(it.title, it.text); });
    return !!it;
  },

  /** He has sat through one: it is later, and he is on his feet at the back,
      with whoever gave it still on the stage. */
  attend(game, by) {
    const p = game.p;
    game.delveRoom.userData.heard = by;
    game.newFaces();
    p.x = RAIL.x; p.z = RAIL.z; p.y = p.fallFrom = 0; p.vx = p.vy = p.vz = 0; p.yaw = PI;
    game.aimCamera(0);
  },

  /** The grass on the other side of the window, in the world. */
  court(game) {
    for (const node of game.propNodes.values()) if (node.obj.userData.grate) return courtAt(-1.6, 47.8);
    return null;
  },
  climb(game) {
    const at = this.court(game);
    game.savedOverworldPos = [...at, game.p.y];
    game.audio.sfx('door');
    game.exitDelve();
    game.ui.bigTitle('A COURTYARD', 'THERE IS NO DOOR INTO IT FROM MAINS');
  },
};
