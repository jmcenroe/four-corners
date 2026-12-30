/* ============================================================
   HOLLOWS — the inside of it, and who is in there

     the hall        coloured glass over the door, and a line when the masters sit
     the theatre     dark, but for a circle of light and nine chairs above it
     the passage     a side way out of the theatre, to an office nobody uses
     the steward     Jamison, who keeps the names
     the hearing     a room with no windows and a table with two horns
     the stair       down to the counting room, and the bursar behind his bars

   What the book says of it and what is ours is in LORE.md. The rooms are laid
   by `halls.js`. What can be done here is `student.js` and `rival.js`: this
   file only says where he has to stand to do it.

   He comes in at +z looking toward -z. `HOLLOWS` is what `indoors.js` asks of
   a room that is not an inn.
   ============================================================ */

import { L, STEP_IN } from './masonry.js';
import { kit, finish, floorOf } from './rooms.js';
import { shell, baseOf, roomAt, clean, painted, followLamps, WOOD, DARK, BRASS } from './halls.js';
import { makeScholar, makeStudent, makeChild, makeNoble } from './actors.js';
import { CRAFT } from './physickers.js';
import { work } from './artificers.js';
import { mastersOut } from './masters.js';
import { readyForRank, canBeRelar, heardOf } from './student.js';

const THREE = window.THREE;
const PI = Math.PI, RAD = PI / 180;
const lerp = (a, b, t) => a + (b - a) * t;
const within = (h, [a, b]) => h >= a && h < b;

const PANEL = [L.PLANK, 0x5e4433], LIME = [L.PLASTER, 0xb3a892], NIGHT = [L.PLANK, 0x4a3a30], RED = 0x5a2f28;
const DOWN = -3;                                       // how far down the bursar is
export const ROOMS = {
  hall: { x0: -5, x1: 5, z0: 5, z1: 13.4, high: 5.4, low: PANEL, dado: 1.5, wall: LIME, floor: [L.FLAG, 0x948f84], beams: 0x5a4432, name: 'HOLLOWS' },
  steward: { x0: -13, x1: -5.2, z0: 5, z1: 13.4, high: 3.6, low: PANEL, wall: LIME, floor: [L.PLANK, 0x8a6e52], beams: 0x5a4432, name: 'THE STEWARD\'S OFFICE' },
  hearing: { x0: -19, x1: -8.2, z0: -8, z1: 4.8, high: 4.4, low: PANEL, dado: 2.2, wall: [L.PLASTER, 0xa89c88], floor: [L.PLANK, 0x6e5644], beams: 0x46342a, name: 'THE HEARING ROOM' },
  theatre: { x0: -8, x1: 8, z0: -12, z1: 4.8, high: 7, wall: NIGHT, floor: [L.PLANK, 0x5c4a3c], roof: 0x4a4038, roofed: L.PLANK, beams: 0x33271f, name: 'BEFORE THE MASTERS' },
  stair: { x0: 5.2, x1: 7.4, z0: 5, z1: 13.4, y: DOWN, high: 3.4 - DOWN, wall: [L.ASHLAR, 0xa8a296], floor: [L.FLAG, 0x8a857a], name: 'THE STAIR' },
  counting: { x0: 7.6, x1: 16, z0: 5, z1: 13.4, y: DOWN, high: 2.75, wall: [L.ASHLAR, 0xa09a8e], floor: [L.FLAG, 0x8a857a], roof: 0x8e8779, roofed: L.ASHLAR, name: 'THE COUNTING ROOM' },
  passage: { x0: 8.2, x1: 10, z0: -6, z1: 4.8, high: 3, low: PANEL, wall: LIME, floor: [L.PLANK, 0x7a6048], name: 'THE SIDE PASSAGE' },
  elodin: { x0: 10.2, x1: 16, z0: -6, z1: 1.4, high: 3.4, low: PANEL, wall: LIME, floor: [L.PLANK, 0x94795c], beams: 0x5a4432, name: 'AN OFFICE' },
};
export const DOORS = [
  ['z', 4.9, 0, 2.0], ['x', -5.1, 8.0, 1.4], ['z', 4.9, -11, 1.6], ['x', 5.1, 12.3, 1.3], ['x', 7.5, 5.8, 1.2, DOWN], ['x', 8.1, 3.2, 1.2], ['x', 10.1, -2.6, 1.2],
];
export const hollowsRoom = (x, z) => roomAt(ROOMS, x, z);

/* The two crescents. Where the middle of each is, how far out the table is and
   the chairs behind it, and how high it all stands. The masters look at +z. */
export const TABLE = { x: 0, z: -5.0, r0: 4.35, r1: 5.05, seat: 5.45, y: 1.05, light: 3.0, step: 0.24 };
export const HORNS = { x: -13.6, z: -2.4, r0: 3.15, r1: 3.8, seat: 4.2, y: 0 };
const BESIDE = 15 * RAD;                               // from one chair to the next
/* The book has Hemme at the Chancellor's left hand, and Brandeur and Arwyl each at an end. */
export const ORDER = ['brandeur', 'mandrag', 'kilvin', 'lorren', 'herma', 'hemme', 'dal', 'elodin', 'arwyl'];
/** Where each of the nine sits at a table. */
export const chairsAt = T => ORDER.map((who, i) => { const a = PI + (4 - i) * BESIDE; return { who, x: T.x + Math.sin(a) * T.seat, z: T.z + Math.cos(a) * T.seat, y: T.y, yaw: a - PI, sit: 0.47, table: [0.80, 0.36] }; });
/** Places he does something at. */
export const LISTEN = { x: -4.4, z: 4.05 }, STAND = { x: HORNS.x, z: 0.2 }, STEWARD_TABLE = { x: -17.3, z: 2.7 };
const LINE = i => [2.05, 6.4 + i * 1.05];

/* ------------------------------------------------------------
   The rooms
   ------------------------------------------------------------ */
export function makeHollows(seed = 13) {
  const k = kit(seed), { m, rnd } = k, H = shell(k, ROOMS, DOORS, { room: 'hall', side: 'front', u: 0, w: 1.7 });
  const { on, look, job, lamp, box, world } = H, signs = [];
  const sign = (name, side, u, text, y = 2.86) => on(name, side, u, () => { m.box(0, y, 0.03, 1.6, 0.30, 0.04, L.PLANK, 0x3a2c22, { skip: 'b' }); const [x, h, z] = world(0, y, 0.056); signs.push([text, x, h, z, Math.atan2(m.s, m.c)]); });

  /* ---------------- the hall ---------------- */
  sign('hall', 'back', 0, 'THE MASTERS'); sign('hall', 'left', 8.0, 'THE STEWARD'); sign('hall', 'right', 12.3 - 0.0, 'THE BURSAR');
  on('hall', 'left', 11.4, () => H.settle(3.2, 0x6e5038)); on('hall', 'right', 8.6, () => H.settle(3.6, 0x6e5038));
  for (const u of [-3.4, 3.4]) on('hall', 'front', u, () => k.window(0, 1.9, 1.2, 2.2, DARK));
  on('hall', 'back', -3.3, () => {
    m.box(0, 1.85, 0.03, 1.5, 1.15, 0.03, L.PLANK, 0x4a3628, { skip: 'b' });
    m.as('fine', () => { for (const [x, y, w, h] of [[-0.42, 2.05, 0.44, 0.58], [0.12, 1.92, 0.40, 0.72], [0.52, 2.12, 0.26, 0.36], [0.52, 1.62, 0.26, 0.34], [-0.42, 1.52, 0.40, 0.26]]) { m.box(x, y, 0.05, w, h, 0.006, L.PLASTER, 0xe8dfc6, { skip: 'b', lean: (rnd() - 0.5) * 0.05 }); for (let i = 0; i < h / 0.07 - 1; i++) m.box(x - 0.02, y + h / 2 - 0.06 - i * 0.06, 0.055, w * (0.62 + (i * 5 % 3) * 0.09), 0.014, 0.002, L.PLASTER, 0x5a4a3c, { skip: 'b' }); } });
    look(0, 0.5, 1.4, 'THE NOTICES', 'ADMISSIONS. The masters see new students at any time in the term, and everybody else on the last day of the season. Stand in the light. Say your name. Answer what you are asked.\n\nTUITION is paid to the bursar, down the stair, and to nobody else.\n\nCOMPLAINTS. See the steward. Bring it in writing.');
  });
  m.at(-1.0, 0, 9.0, 0, () => {                                 // a table with a sloped top, where people read over what they know
    m.box(0, 0.50, 0, 1.5, 0.05, 0.72, L.PLANK, 0x6e5038); m.box(0, 1.02, 0, 1.6, 0.06, 0.80, L.PLANK, 0x7a5a40, { tip: 0.16 }); m.as('trim', () => { for (const a of [-1, 1]) for (const b of [-1, 1]) m.box(a * 0.68, 0.5, b * 0.3, 0.08, 1.0, 0.08, L.BEAM, DARK, { skip: 'ud' }); });
    m.as('fine', () => { m.box(-0.3, 1.075, 0.02, 0.34, 0.03, 0.26, L.PLASTER, 0xf0e8d0, { tip: 0.16 }); m.box(0.35, 1.08, -0.04, 0.24, 0.05, 0.30, L.CLOTH, 0x5a3a2c, { tip: 0.16, yaw: 0.3 }); });
    box(0, 0, 0.8, 0.4, 1.1);
  });

  /* ---------------- the theatre ---------------- */
  const at = (T, r, a, y) => [T.x + Math.sin(a) * r, y, T.z + Math.cos(a) * r];
  /* A crescent table on whatever it stands on, and the nine chairs. */
  const crescent = (T, half, front) => {
    const n = 18, d = 2 * half / n, top = T.y + 0.80;
    for (let i = 0; i < n; i++) {
      const p = PI - half + d * i, q = p + d, c = (p + q) / 2, [x, , z] = at(T, (T.r0 + T.r1) / 2, c, 0);
      m.quad(at(T, T.r0, q, 0), at(T, T.r0, p, 0), at(T, T.r0, p, top - 0.06), at(T, T.r0, q, top - 0.06), L.PLANK, front, { sh: [0.55, 0.55, 1, 1] });
      k.mind(at(T, T.r0, q, 0), at(T, T.r0, p, 0), at(T, T.r0, p, top), at(T, T.r0, q, top));
      m.quad(at(T, T.r1 - 0.1, p, T.y), at(T, T.r1 - 0.1, q, T.y), at(T, T.r1 - 0.1, q, top - 0.06), at(T, T.r1 - 0.1, p, top - 0.06), L.PLANK, front, { sh: 0.6 });
      m.quad(at(T, T.r0 - 0.06, p, top), at(T, T.r0 - 0.06, q, top), at(T, T.r1, q, top), at(T, T.r1, p, top), L.PLANK, 0x8a5a3e, { sh: 1 });
      m.as('trim', () => { m.quad(at(T, T.r0 - 0.06, q, top - 0.08), at(T, T.r0 - 0.06, p, top - 0.08), at(T, T.r0 - 0.06, p, top), at(T, T.r0 - 0.06, q, top), L.BEAM, 0x74482f); m.quad(at(T, T.r1, p, top - 0.08), at(T, T.r1, q, top - 0.08), at(T, T.r1, q, top), at(T, T.r1, p, top), L.BEAM, 0x74482f);
        const [bx, , bz] = at(T, T.r0 - 0.02, p, 0); m.box(bx, (top - 0.08) / 2, bz, 0.12, top - 0.08, 0.06, L.BEAM, DARK, { yaw: p, skip: 'ud' }); });
      if (!T.y) k.solid(x, z, (T.r0 + T.r1) / 2 * d / 2 + 0.03, (T.r1 - T.r0) / 2 + 0.03, c, 0, 0.9);
    }
    for (const [e, s] of [[PI - half, 1], [PI + half, -1]]) { const a = at(T, T.r0, e, 0), b = at(T, T.r1 - 0.1, e, 0), c = at(T, T.r1 - 0.1, e, top - 0.06), f = at(T, T.r0, e, top - 0.06); m.quad(...(s > 0 ? [a, b, c, f] : [b, a, f, c]), L.PLANK, front, { sh: 0.8 }); }
    for (const [i, s] of chairsAt(T).entries()) {
      m.at(s.x, T.y, s.z, s.yaw, () => { H.chair(0, 0, 0x3c2a20, i === 4 ? 1.55 : 1.3); });
      m.as('fine', () => { const [x, , z] = at(T, (T.r0 + T.r1) / 2, s.yaw + PI, 0); if (i % 2 === 0) H.papers(x, top, z, 1 + i % 3); if (i % 3 === 1) H.ink(x + 0.2, top, z); });
    }
  };
  {
    const T = TABLE, half = 68 * RAD, far = 7.0, n = 16, d = 2 * (half + 0.08) / n;
    crescent(T, half, 0x4e3427);
    for (let i = 0; i < n; i++) {                              // the floor the masters sit on
      const p = PI - half - 0.08 + d * i, q = p + d, c = (p + q) / 2, [x, , z] = at(T, 5.65, c, 0);
      m.quad(at(T, T.r0, p, T.y), at(T, T.r0, q, T.y), at(T, far, q, T.y), at(T, far, p, T.y), L.PLANK, 0x5c4a3c, { sh: 0.9 });
      m.quad(at(T, far, p, 0), at(T, far, q, 0), at(T, far, q, T.y), at(T, far, p, T.y), L.PLANK, 0x3c2e26);
      k.solid(x, z, 5.65 * d / 2 + 0.05, 1.32, c, 0, 2.4); k.bars[k.bars.length - 1].bare = true;
    }
    for (const [e, s] of [[PI - half - 0.08, 1], [PI + half + 0.08, -1]]) { const a = at(T, T.r0, e, 0), b = at(T, far, e, 0), c = at(T, far, e, T.y), f = at(T, T.r0, e, T.y); m.quad(...(s > 0 ? [a, b, c, f] : [b, a, f, c]), L.PLANK, 0x3c2e26); }
    // where he stands: a low round stage, pale from being stood on
    m.turned(T.x, 0, T.z, [[T.light, 0], [T.light, T.step - 0.05], [T.light + 0.04, T.step - 0.04], [T.light + 0.04, T.step]], 40, L.PLANK, 0x6a5240, { sh: 0.8, lid: L.PLANK, lidTint: 0xc09c70 });
    k.discs.push({ x: T.x, z: T.z, r: T.light + 0.04, y: T.step });
    k.wheel(T.x, 5.3, T.z, 1.15, 14, ROOMS.theatre.high);
    // four rows to sit in and wait, and nobody in them
    for (let i = 0; i < 4; i++) for (const q of [-1, 1]) m.at(q * 3.55, 0, 3.3 - i * 1.4, 0, () => {
      m.as('trim', () => { m.box(0, 0.44, 0, 5.1, 0.05, 0.40, L.PLANK, 0x5e4636); m.box(0, 0.82, 0.21, 5.1, 0.34, 0.04, L.PLANK, 0x5e4636); for (const e of [-1, 0, 1]) m.box(e * 2.4, 0.45, 0.05, 0.07, 0.9, 0.42, L.BEAM, 0x3c2e24, { skip: 'd' }); });
      box(0, 0.03, 2.55, 0.24, 1.0);
    });
    on('theatre', 'back', 0, () => { m.as('trim', () => { for (const q of [-1, 1]) m.box(q * 2.9, 3.6, 0.08, 0.34, 7.0, 0.16, L.BEAM, 0x33271f, { skip: 'bd' }); }); m.quad([-2.6, 1.2, 0.04], [2.6, 1.2, 0.04], [2.6, 6.0, 0.04], [-2.6, 6.0, 0.04], L.CLOTH, RED, { sh: [0.8, 0.8, 0.45, 0.45] }); });
  }

  /* ---------------- the steward ---------------- */
  m.at(-9.6, 0, 9.4, PI / 2, () => {
    H.desk(1.9, 0.9, 0x7a5238); m.as('fine', () => { H.ledger(-0.3, 0.79, -0.05); H.papers(0.62, 0.79, 0.12, 9); H.ink(0.30, 0.79, 0.16); }); k.candle(0.78, 0.79, -0.24, 0.13);
    H.chair(-0.1, -0.80, 0x5a4030); job('write', -0.1, -0.80, 0, { named: 'jamison', high: 0.80, sit: 0.46 });
  });
  on('steward', 'left', 9.4, () => k.hearth(1.6, 1.0, L.BRICK, 0x9a7a68, { ceiling: ROOMS.steward.high, mantel: DARK }));
  k.solid(-12.62, 9.4, 0.40, 0.82, 0, 0, 9);
  for (const u of [-11.6, -7.2]) on('steward', 'front', u, () => k.window(0, 1.35, 1.2, 1.6, DARK));
  on('steward', 'back', -7.2, () => H.shelf(2.4, [0.12, 0.55, 0.98, 1.41, 1.84], { full: 0.96 }));
  on('steward', 'left', 12.3, () => H.shelf(1.3, [0.12, 0.55, 0.98, 1.41], { full: 0.8 }));
  on('steward', 'right', 11.2, () => {                         // the keys of the place, every one on a nail with a number
    m.box(0, 1.65, 0.03, 1.7, 1.0, 0.04, L.PLANK, 0x4a3628, { skip: 'b' });
    m.as('fine', () => { for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) if ((i * 7 + j * 5) % 6) { const x = -0.72 + i * 0.18, y = 2.02 - j * 0.23; m.box(x, y - 0.07, 0.065, 0.014, 0.12, 0.01, L.IRON, (i + j) % 3 ? 0x6a6c70 : BRASS); m.box(x + 0.012, y - 0.115, 0.065, 0.03, 0.025, 0.008, L.IRON, 0x6a6c70); m.turned(x, y - 0.012, 0.06, [[0.022, 0], [0.022, 0.01]], 7, L.IRON, BRASS); } });
    look(0, 0.4, 1.4, 'THE KEYS', 'Kitchens, laundry, stables, stockrooms. Every key has a number and none of them has a name, so that nobody can steal the one they want.\n\nOne nail has a card on it: MASTER ELODIN HAS THIS KEY. HE HAS HAD IT SINCE THE SPRING. ASK HIM. DO NOT EXPECT MUCH.');
  });

  /* ---------------- the hearing room ---------------- */
  crescent(HORNS, 70 * RAD, 0x5a3a2a);
  m.at(STEWARD_TABLE.x, 0, STEWARD_TABLE.z, PI * 0.75, () => {
    m.box(0, 0.75, 0, 1.0, 0.05, 0.62, L.PLANK, 0x6e5038); m.as('trim', () => { for (const a of [-1, 1]) for (const b of [-1, 1]) m.box(a * 0.44, 0.37, b * 0.26, 0.06, 0.74, 0.06, L.BEAM, DARK, { skip: 'ud' }); });
    m.as('fine', () => { H.papers(-0.05, 0.775, 0.02, 4); H.ink(0.3, 0.775, 0.1); }); box(0, 0, 0.52, 0.33, 0.9);
    H.chair(0, -0.62, 0x5a4030); job('write', 0, -0.62, 0, { named: 'pen', high: 0.78, sit: 0.46 });
  });
  on('hearing', 'front', -16.4, () => H.settle(2.6, 0x5a4030)); on('hearing', 'front', -9.2, () => H.settle(1.3, 0x5a4030));
  look(STAND.x, STAND.z, 1.5, 'WHERE YOU STAND', 'The boards are worn here, in two places a few feet apart. One is for whoever brings the charge, and the other is for whoever is charged. They are both worn to the same depth.', 'THE HEARING ROOM');
  on('hearing', 'left', -4.6, () => { for (const x of [-1.7, 1.7]) { m.quad([x - 0.7, 1.0, 0.05], [x + 0.7, 1.0, 0.05], [x + 0.7, 3.7, 0.05], [x - 0.7, 3.7, 0.05], L.CLOTH, RED, { sh: [0.95, 0.95, 0.6, 0.6] }); m.as('trim', () => m.box(x, 3.74, 0.06, 1.6, 0.07, 0.07, L.BEAM, DARK)); } });

  /* ---------------- the stair, and the bursar ---------------- */
  {
    const { x0, x1, z1 } = ROOMS.stair, x = (x0 + x1) / 2, w = x1 - x0, foot = 6.6, head = 11.4, n = 16, d = (head - foot) / n, up = -DOWN / n;
    k.ramps.push({ x, z: foot, yaw: 0, len: head - foot, hw: w / 2 + 0.01, y0: DOWN, y1: 0, steps: n });
    k.slabs = [{ x, z: (head + z1) / 2, hw: w / 2 + 0.01, hd: (z1 - head) / 2 + 0.01, y: 0 }];
    for (let i = 0; i < n; i++) { const y = DOWN + up * (i + 1), z = foot + d * i; m.quad([x0, y - up, z], [x1, y - up, z], [x1, y, z], [x0, y, z], L.FLAG, 0x7c776c, { sh: 0.7 }); m.quad([x1, y - up, z], [x0, y - up, z], [x0, y, z], [x1, y, z], L.FLAG, 0x7c776c, { sh: 0.7 }); m.quad([x0, y, z + d], [x1, y, z + d], [x1, y, z], [x0, y, z], L.FLAG, 0x9a9488, { sh: [0.7, 0.7, 1, 1] }); }
    m.quad([x0, 0, z1], [x1, 0, z1], [x1, 0, head], [x0, 0, head], L.FLAG, 0x948f84); k.mind([x0, DOWN, foot], [x1, DOWN, foot], [x1, 0, head], [x0, 0, head]); k.mind([x0, 0, head], [x1, 0, head], [x1, 0, z1], [x0, 0, z1]);
    m.as('trim', () => { const l = Math.hypot(head - foot, DOWN), tip = Math.atan2(DOWN, head - foot); m.box(x0 + 0.09, DOWN / 2 + 0.95, (foot + head) / 2, 0.06, 0.07, l, L.BEAM, DARK, { tip }); });
  }
  {
    const { x0, x1, z1 } = ROOMS.counting, zc = 8.7, wide = x1 - x0;
    m.at((x0 + x1) / 2, DOWN, zc, PI, () => {                   // seen from his side of it: +z is toward whoever is paying
      m.box(0, 0.53, 0, wide, 1.06, 0.56, L.PLANK, 0x5a4030, { skip: 'dlr', foot: 0.7 }); m.box(0, 1.09, 0.02, wide, 0.07, 0.74, L.PLANK, 0x74523a, { skip: 'lr' }); box(0, 0, wide / 2, 0.30, 9);
      m.as('fine', () => { for (let i = 0; i < 41; i++) { const x = (i - 20) * 0.205; if (Math.abs(x + 0.55) > 0.46) m.box(x, 1.95, 0, 0.022, 1.62, 0.022, L.IRON, 0x3a3c40, { skip: 'ud' }); else m.box(x, 2.28, 0, 0.022, 0.96, 0.022, L.IRON, 0x3a3c40, { skip: 'ud' }); } });
      m.as('trim', () => { m.box(-0.55, 1.80, 0, 0.96, 0.04, 0.05, L.IRON, 0x3a3c40); m.box(0, 2.35, 0, wide, 0.04, 0.05, L.IRON, 0x3a3c40, { skip: 'lr' }); for (const q of [-1, 1]) m.box(-0.55 + q * 0.46, 1.46, 0, 0.04, 0.68, 0.05, L.IRON, 0x3a3c40); });
      m.as('fine', () => {
        H.ledger(-0.55, 1.125, -0.02);
        for (const [x, z, h] of [[0.28, -0.12, 6], [0.36, -0.06, 9], [0.45, -0.14, 4], [0.54, -0.07, 7], [0.30, -0.02, 3]]) m.turned(x, 1.125, z, [[0.017, 0], [0.017, h * 0.007]], 9, L.IRON, h % 2 ? 0xa8a8ac : 0xb4764a, { lid: L.IRON });
        m.turned(1.05, 1.125, -0.02, [[0.08, 0], [0.03, 0.02], [0.02, 0.30]], 9, L.IRON, BRASS); m.box(1.05, 1.42, -0.02, 0.36, 0.014, 0.014, L.IRON, BRASS); for (const q of [-1, 1]) { m.box(1.05 + q * 0.17, 1.35, -0.02, 0.004, 0.14, 0.004, L.IRON, BRASS); m.turned(1.05 + q * 0.17, 1.265, -0.02, [[0.02, 0], [0.07, 0.014]], 10, L.IRON, BRASS, { lid: L.IRON }); }
      });
      k.candle(-1.25, 1.125, -0.05, 0.14); k.candle(1.65, 1.125, -0.05, 0.12);
      job('write', -0.55, -0.72, 0, { named: 'riem', high: 1.12 });
    });
    on('counting', 'front', 10.2, () => H.shelf(3.0, [0.12, 0.55, 0.98, 1.41, 1.84], { full: 0.97 }));
    on('counting', 'front', 14.0, () => { m.box(0, 1.02, 0.05, 1.1, 2.04, 0.1, L.IRON, 0x45484d, { skip: 'b' }); m.as('trim', () => { for (const y of [0.3, 1.02, 1.74]) m.box(0, y, 0.11, 1.0, 0.09, 0.03, L.IRON, 0x5c6066); for (const q of [-1, 1]) m.box(q * 0.62, 1.05, 0.05, 0.14, 2.1, 0.14, L.ASHLAR, 0x8a857a, { skip: 'b' }); m.box(0.34, 1.02, 0.14, 0.12, 0.2, 0.06, L.IRON, BRASS); }); });
    for (const [x, z, y] of [[15.4, 10.2, 0], [15.4, 11.2, 0], [15.4, 10.7, 0.5]]) m.at(x, DOWN + y, z, 0, () => { m.box(0, 0.24, 0, 0.6, 0.48, 0.86, L.PLANK, 0x5a4634, { skip: 'd' }); m.as('trim', () => { for (const q of [-0.3, 0.3]) m.box(0, 0.24, q, 0.63, 0.50, 0.06, L.IRON, 0x45484d, { skip: 'd' }); }); });
    on('counting', 'back', 13.0, () => H.settle(3.2, 0x5a4634));
    on('counting', 'right', 6.6, () => { m.box(0, 1.6, 0.02, 0.8, 0.9, 0.02, L.PLASTER, 0xe8dfc6, { skip: 'b' }); m.as('fine', () => { for (let i = 0; i < 9; i++) m.box(-0.05 + (i % 3) * 0.03, 1.94 - i * 0.08, 0.032, 0.52 + (i * 5 % 4) * 0.04, 0.02, 0.002, L.PLASTER, 0x5a4a3c, { skip: 'b' }); }); look(0, 0.5, 1.3, 'A CARD ON THE WALL', 'NO CREDIT.\n\nNo part payments. No promises. No letters from your father.\n\nCount it before you come to the window. I will count it again.', 'THE BURSAR'); });
  }

  /* ---------------- the passage, and the office at the end of it ---------------- */
  on('passage', 'back', 9.1, () => k.door(1.0, 2.1, 0x4e3a2c));
  look(9.1, -5.7, 1.3, 'A SHUT DOOR', 'It is locked. Somebody has pushed a note under it, and somebody has pushed it back out.\n\n"HEMME. You are in the wrong room again. This one is a cupboard."', 'THE PASSAGE');
  m.at(13.6, 0, -3.4, 0, () => {
    H.desk(1.9, 0.9, 0x7a5238); m.as('fine', () => { H.ink(0.6, 0.79, 0.1); m.box(-0.2, 0.795, 0.02, 0.6, 0.008, 0.44, L.CLOTH, 0x4a4a3a); }); H.chair(0, -0.8, 0x5a4030);
    look(0, 0.4, 1.5, 'THE DESK', 'There is dust on the desk, the chair and the ink bottle. The ink bottle has never been opened.\n\nMaster Elodin was given this office when he was made a master. He came to look at it once. The steward has the date written down.', 'MASTER ELODIN\'S OFFICE');
  });
  on('elodin', 'right', -2.4, () => k.window(0, 1.2, 1.3, 1.8, DARK)); on('elodin', 'back', 12.4, () => H.shelf(2.6, [0.12, 0.55, 0.98, 1.41, 1.84], { full: 0.0 }));
  on('elodin', 'front', 14.4, () => { m.as('trim', () => { m.box(0, 1.5, 0.05, 0.9, 0.07, 0.07, L.BEAM, DARK); for (const e of [-0.3, 0, 0.3]) m.box(e, 1.46, 0.12, 0.03, 0.03, 0.1, L.IRON, BRASS); }); });

  /* ---------------- the light ---------------- */
  lamp('hall', 'back', -1.55, 0.9, 2.3); lamp('hall', 'back', 1.55, 0.9, 2.3); lamp('hall', 'left', 9.6, 0.7, 2.2); lamp('hall', 'right', 6.0, 0.7, 2.2); lamp('hall', 'right', 11.0, 0.7, 2.2);
  lamp('steward', 'back', -9.0, 0.9); lamp('steward', 'right', 6.4, 0.7); lamp('steward', 'front', -9.4, 0.8);
  lamp('hearing', 'back', -16.4, 1.0, 2.6); lamp('hearing', 'back', -10.8, 1.0, 2.6); lamp('hearing', 'right', 1.0, 0.9, 2.6); lamp('hearing', 'left', 0.2, 0.9, 2.6); lamp('hearing', 'front', -13.8, 0.8, 2.6);
  lamp('theatre', 'front', -2.2, 0.28, 2.3); lamp('theatre', 'right', 1.2, 0.22, 2.3); lamp('theatre', 'left', -1.4, 0.18, 2.3);
  lamp('stair', 'right', 11.9, 0.8, 4.9); lamp('stair', 'back', 6.0, 0.7, 2.0);
  lamp('counting', 'back', 10.8, 0.9, 2.1); lamp('counting', 'right', 8.0, 0.7, 2.1); lamp('counting', 'front', 12.6, 0.9, 2.2); lamp('counting', 'left', 10.6, 0.7, 2.1);
  lamp('passage', 'right', 0.8, 0.7); lamp('passage', 'left', -4.4, 0.4); lamp('elodin', 'left', -4.6, 0.35);
  k.light(TABLE.x, 4.9, TABLE.z, 2.4, 11, 0xffe2b4);           // the circle, and then four that go about with him
  for (let i = 0; i < 4; i++) k.light(0, 2.2, 10, 0.8, 12, 0xffcf96);

  const g = clean(finish(k, {
    kind: 'hollows', sides: [[1, 0, 16], [-1, 0, 19], [0, 1, 13.4], [0, -1, 12]], high: 6.9, start: [0, 13.4 - STEP_IN, PI], out: [0, 13.4 - 0.5], open: true, stage: null, bar: [0, 99, 0],
    amb: [0xd4d2d0, 0.21], key: [0xe4ecf4, 0.08, [4, 14, 6]], fog: [0x14110f, 24, 70], floor: floorOf(k, baseOf(ROOMS, DOORS)),
    jobs: H.jobs, looks: H.looks, lit: H.lamps, seats: H.seats,
  }));
  for (const [text, x, y, z, yaw] of signs) { const s = painted(1.5, 0.24, 240, x, y, z, yaw); s.userData.set(text, (c, w, h) => { c.fillStyle = '#3a2c22'; c.fillRect(0, 0, w, h); c.fillStyle = '#d8b878'; c.font = '600 38px Georgia, "Times New Roman", serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, h / 2 + 2); }); g.add(s); }
  g.userData.glass = glass(g);
  return g;
}

/* The window over the door, from behind: a man standing in the mouth of a
   cave with his shoes off, and people sitting on the grass to listen. By day it also lies on the floor, long and faint. */
function glass(g) {
  const P = [], C = [], tone = new THREE.Color(), S = 1.5;
  const pane = (x, y, w, h, t, z = 0) => { tone.setHex(t); const q = [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]]; for (const i of [0, 1, 2, 0, 2, 3]) { P.push(q[i][0] * S, q[i][1] * S, z); C.push(tone.r, tone.g, tone.b); } };
  const sky = [0x3f6a9a, 0x4a7aa8, 0x6a5a8a, 0x8a5a4a, 0x6a5a8a, 0x4a7aa8, 0x3f6a9a], gold = new THREE.Color(0xd8b060);
  for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) pane((i - 3) * 0.29, (j - 2) * 0.29, 0.268, 0.268, j ? tone.setHex(sky[i]).lerp(gold, j * 0.12).getHex() : 0x5a7a48);
  // the cave, and him: robe, head, beard, and two bare feet
  for (const [x, y, w, h] of [[0, -0.30, 1.0, 0.36], [0, -0.02, 0.86, 0.30], [0, 0.22, 0.60, 0.22]]) pane(x, y, w, h, 0x2a2030, 0.006);
  for (const [x, y, w, h, t] of [[0, -0.13, 0.22, 0.46, 0xc8b070], [0.17, 0.02, 0.18, 0.08, 0xc8b070], [0.29, 0.03, 0.07, 0.07, 0xd8a880], [0, 0.19, 0.14, 0.16, 0xd8a880], [0, 0.11, 0.12, 0.10, 0xe4e0d8], [-0.06, -0.39, 0.08, 0.06, 0xd8a880], [0.06, -0.39, 0.08, 0.06, 0xd8a880],
    ...[[-0.82, 0x7a3a34], [-0.58, 0x34507a], [-0.34, 0x5a4a78], [0.40, 0x7a3a34], [0.64, 0x3a6a5a], [0.88, 0x34507a]].flatMap(([x, t], i) => [[x, -0.55, 0.19, 0.24, t], [x, -0.38, 0.10, 0.11, i % 2 ? 0x4a3020 : 0x8a5a30]])]) pane(x, y, w, h, t, 0.012);
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); b.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  const lead = new THREE.Mesh(new THREE.PlaneGeometry(2.09 * S + 0.12, 1.45 * S + 0.12), new THREE.MeshBasicMaterial({ color: 0x15161a }));
  const w = new THREE.Mesh(b, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  lead.rotation.y = w.rotation.y = PI; lead.position.set(0, 3.98, 13.385); w.position.set(0, 3.98, 13.37);
  const cast = new THREE.Mesh(b, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }));
  cast.rotation.set(-PI / 2, 0, PI, 'YXZ'); cast.scale.set(1.1, 1.5, 1); cast.position.set(0, 0.02, 9.6);
  g.add(lead, w, cast);
  return { w, cast };
}

/* ------------------------------------------------------------
   Who is in there
   ------------------------------------------------------------ */
export const STEWARDS = {
  riem: { key: 'riem', name: 'THE BURSAR', note: '<b>RIEM</b> · <b>COUNTS IT TWICE</b>', lines: [
    'Well? I have a column to finish.',
    'It is not that I dislike students. I dislike it when money leaves this room.',
    'I have heard that joke about my face. I have heard all of them.',
  ] },
  jamison: { key: 'jamison', name: 'JAMISON', note: '<b>THE STEWARD</b> · <b>KEEPS THE NAMES</b>', lines: [
    'Quietly, please. I am adding up soap.',
    'Kitchens, laundry, stables and stockrooms. If it is not a lecture, it is my problem.',
  ] },
  errand: { key: 'errand', name: 'AN ERRAND BOY', note: '<b>RUNS FOR THE STEWARD</b>', lines: [
    'I run notes for Jamison. I have been to the Mess and back nine times today.',
    'If you want the bursar, he is down the stair. If you do not want him, he is still down the stair.',
    'The masters are through there. It is dark. You walk until you get to the light, and then you stop.',
    'I took a note to Master Elodin once. He read it, and ate it, and gave me a pear.',
  ] },
};
export const LINE_LINES = {
  hopeful: [
    'I have been in this line since the bell. I keep forgetting my own name, and then remembering it.',
    'They asked the one before me how a lamp works. I know how a lamp works. I think I know.',
    'My brother says to look at the Chancellor and nobody else. He says it helps.',
    'Last term it was nine talents. If it is nine again, I will be going home to make cheese.',
    'The one with the black beard is not as bad as he looks. It is the thin quiet one that you have to watch.',
    'If you do not know, say so. I said that I knew once, and he asked me to go on.',
    'You can hear them from the back row, if you sit still. That is how I got through my first one.',
  ],
};
const HOURS = [7, 20];
const named = (who, s, more = {}) => ({ ...s, build: () => makeScholar(who), person: 'physicker', more: { fixed: true, named: who, bench: true, ...more } });

export const HOLLOWS = {
  subtitle: 'SHADOWY, AND COOL, AND QUIET',
  mood: 'university', talk: 0.08, hours: HOURS,

  /** Where the masters are: all nine at one table or the other, Herma on his
      own, or nobody. The hearing room is on the way through the steward's. */
  sitting(game, room) {
    const st = game.f.student, h = game.sky.hour, away = game.p && (room === 'steward' || room === 'hearing' || (room === 'hall' && game.p.x < -3));
    if (!within(h, HOURS)) return 'none';
    if (game.canCharge && away) return 'horns';
    if (game.sitsFor !== null || (game.enrolled && (readyForRank(st) || canBeRelar(st)))) return 'table';
    return mastersOut(game.sky.day, h).some(o => o.master.key === 'herma') ? 'none' : 'herma';
  },
  /** And those of them there are, for `seatGuests`. */
  bench(game, where) {
    if (where === 'none') return [];
    if (where === 'herma') return [named('herma', chairsAt(TABLE)[4])];
    const out = chairsAt(where === 'horns' ? HORNS : TABLE).map(s => named(s.who, s));
    if (where === 'horns') out.push({ x: HORNS.x + 3.3, z: -0.5, yaw: PI + 0.5, build: () => makeNoble(2, false, 'ambrose'), person: 'physicker', more: { fixed: true, bench: true, named: 'ambrose' } });
    return out;
  },

  crew(game, u) {
    const h = game.sky.hour, day = game.sky.day, tier = game.perfTier, out = [], where = u.sat = this.sitting(game, 'hall');
    if (!within(h, HOURS)) return out;
    const jobAt = (name, who = name) => { const j = u.jobs.find(q => q.named === name); out.push({ x: j.x, y: j.y, z: j.z, yaw: j.yaw, sit: j.sit, build: () => makeScholar(who), person: 'physicker', more: { fixed: true, named: who, work: j.job, high: j.high } }); };
    jobAt('jamison'); jobAt('riem');
    out.push({ x: -4.3, z: 6.6, yaw: 1.2, build: () => makeChild(7), person: 'child', more: { fixed: true, named: 'errand', bulk: 0.25 } });
    if (where === 'table') {
      for (let i = 0; i < Math.min(6, 2 + tier); i++) { const [x, z] = LINE(i); out.push({ x, z, yaw: PI + (i % 3 - 1) * 0.35, build: () => makeStudent(day + i * 2), person: 'hopeful', more: { fixed: true, title: 'SOMEBODY IN THE LINE' } }); }
      for (let i = 0; i < 1 + (tier >> 1); i++) { const s = u.seats.filter(q => q.z > 7 && q.x < 0 && q.x > -5)[i]; if (s) out.push({ ...s, build: () => makeStudent(day + i * 3 + 1), person: 'hopeful', more: { fixed: true, title: 'SOMEBODY WAITING' } }); }
    } else out.push({ ...u.seats.filter(q => q.z > 7 && q.x < 0 && q.x > -5)[1], build: () => makeStudent(day + 1), person: 'hopeful', more: { fixed: true, title: 'SOMEBODY WAITING' } });
    return [...out, ...this.bench(game, where)];
  },

  pose(game, g, dt, want) {
    if (!g.work) return false;
    work(game, g, dt, want, CRAFT);
    return true;
  },

  tick(game, dt) {
    const u = game.delveRoom.userData, p = game.p, room = hollowsRoom(p.x, p.z), day = 1 - game.sky.uniforms.uNight.value;
    /* The masters come and go while he is somewhere else. */
    const want = this.sitting(game, room), at = { horns: 'hearing', table: 'theatre', herma: 'theatre' };
    if (want !== u.sat && game.spots && !game.spots.length && room !== at[u.sat] && room !== at[want]) {
      for (const g of game.guests) if (g.bench) game.clearAway(g.obj, game.delveScene);
      game.guests = game.guests.filter(g => !g.bench);
      u.sat = want; game.spots.push(...this.bench(game, want));
    }
    if (Math.hypot(p.x - TABLE.x, p.z - TABLE.z) < TABLE.light + 0.6 || room === 'hearing') for (const g of game.guests) if (g.bench) g.look = Math.max(g.look || 0, 0.5);
    followLamps(u, p, room);
    /* The theatre is dark whatever the day is doing, and he gets used to it. */
    const dark = room === 'theatre' ? 0.42 : room === 'hearing' || room === 'counting' || room === 'stair' ? 0.8 : 1;
    u.dark = u.dark === undefined ? dark : lerp(u.dark, dark, 1 - Math.exp(-3 * dt));
    game.under.amb.intensity *= u.dark; game.under.key.intensity *= u.dark;
    u.lights[0].userData.full = room === 'theatre' ? 2.4 : room === 'hall' ? 1.2 : 0;
    u.glass.w.material.color.setScalar(0.10 + 0.95 * day); u.glass.cast.material.opacity = 0.40 * day;
  },

  touch(game, u, use) {
    const p = game.p, room = hollowsRoom(p.x, p.z), close = (q, r) => Math.hypot(q.x - p.x, q.z - p.z) < r, who = game.nearestPerson(2.3);
    if (room === 'theatre') {
      if (close(TABLE, TABLE.light)) {
        if (u.sat === 'none') { use('LOOK  ·  NINE EMPTY CHAIRS', () => { game.audio.sfx('text'); game.ui.dialog('THE THEATRE', 'Nine chairs, and nobody in them. Even so, you find that you are standing up straight.'); }); return true; }
        use(u.sat === 'table' ? 'SPEAK TO THE MASTERS' : 'SPEAK TO MASTER HERMA', () => { game.audio.sfx('text'); game.masters(); }); return true;
      }
      if (close(LISTEN, 1.5) && u.sat === 'table' && game.sitsFor !== null && !(game.f.student && game.f.student.sat)) { use('SIT AT THE BACK AND LISTEN', () => { game.audio.sfx('text'); game.listen(game.sitsFor); }); return true; }
    }
    if (room === 'hearing' && u.sat === 'horns' && game.canCharge && close(STAND, 1.7)) { use('BRING A CHARGE AGAINST AMBROSE', () => { game.audio.sfx('text'); game.bringCharge(); }); return true; }
    if (who && who.named === 'riem') { use('SPEAK TO THE BURSAR', () => { game.audio.sfx('text'); game.bursar(); }); return true; }
    if (who && who.named === 'jamison') { use('ASK THE STEWARD', () => { game.audio.sfx('text'); game.steward(); }); return true; }
    if (who) return false;
    if (heardOf(game.f.student) && close({ x: -1, z: 9 }, 1.5)) { use('READ OVER YOUR NOTES', () => { game.audio.sfx('text'); game.notes(); }); return true; }
    const it = u.looks.filter(q => close(q, q.near) && Math.abs(q.y - p.y) < 1.5).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (it) use('LOOK  ·  ' + it.label, () => { game.audio.sfx('text'); game.ui.dialog(it.title, it.text); });
    return !!it;
  },
};
