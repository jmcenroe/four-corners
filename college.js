/* ============================================================
   THE UNIVERSITY, and the town that grew up round it.

   Fifteen or so grey buildings that do not look alike, with the Archives
   standing windowless in the middle of them, and past those a small clean
   town of wide streets that lives off the students: three apothecaries, four
   booksellers, two binders, two glassblowers, and more places to drink than
   anybody has counted.

   The Archives themselves are a prop of their own (`makeUniversity` in
   props.js), because they are seen from much further off than the rest, and so
   is the walled courtyard Mains has forgotten about. This file goes round both.

   The plan is laid by `makeTown` in town.js, which hands over its kit. x and z
   are plan space, in metres from the middle of the Archives, with +z the way
   to the Great Stone Bridge and +x very nearly north.
   ============================================================ */

import { L, drips } from './masonry.js';

const PI = Math.PI;
const OAK = 0x7d6046, IRON = 0x4a4c50, TAR = 0x2a2724;
/* The ground everything has to stand on: level this far from its middle, as
   `UNIVERSITY` in world.js has it. */
const MID = [12, -22], ROOM = 103;

/* ---- how things are built here ---- */
const GREYS = [[L.ASHLAR, 0xa5a49e], [L.ASHLAR, 0x979791], [L.RUBBLE, 0xa29f97], [L.ASHLAR, 0xaeaba2]];
const hall = o => ({
  walls: GREYS, base: [L.ASHLAR, 0x8a8983], quoin: 0xbdbab0, roof: { lay: L.SLATE, tints: [0x565c64, 0x5f646a], pitch: 0.85 },
  floors: [3, 3], storey: 3.1, gable: 0.3, arch: true, glaze: 1.15, stack: [L.ASHLAR, 0x8f8d86], lit: 0.75, hood: false, step: 0x8c8a84, ...o,
});
const TARRED = { lay: L.PLANK, tints: [0x33302e], pitch: 0.3 }, TIN = { lay: L.IRON, tints: [0x99a3a8], pitch: 0.5 }, TILED = { lay: L.PANTILE, tints: [0xa8583f], pitch: 0.8 };
const S = {
  hall: hall(), tarred: hall({ roof: TARRED }), tin: hall({ roof: TIN }), tiled: hall({ roof: TILED }),
  works: hall({ walls: [[L.RUBBLE, 0x8e8a82]], base: [L.RUBBLE, 0x7c7872], roof: { lay: L.SLATE, tints: [0x4c4e52], pitch: 0.6 }, storey: 4.2, arch: true, lit: 1, glaze: 1.4 }),
  stained: hall({ walls: [[L.ASHLAR, 0x8c8b78]], base: [L.ASHLAR, 0x6e6d5c], quoin: 0x9a9684, storey: 3.4 }),
  // the town: small, clean and looked after
  town: {
    walls: [[L.PLASTER, 0xe9e2cf], [L.PLASTER, 0xdfd6bf], [L.PLASTER, 0xd6dccb], [L.PLASTER, 0xe8d7b6], [L.BRICK, 0xb8836a], [L.RUBBLE, 0xb3ada0], [L.PLASTER, 0xcfd6d8]],
    base: [L.RUBBLE, 0xa9a59a], timber: 0x6b523d, frame: 'sparse', roof: { lay: L.SLATE, tints: [0x5f656b, 0x6b6e6e, 0x74665a, 0x566066], pitch: 1.05 },
    floors: [2, 2], storey: 2.7, jetty: 0.25, gable: 0.5, shutter: [0x4c6a5c, 0x5a6f8c, 0x7a4e42, 0x8a7a4e, 0x55586a], stack: [L.BRICK, 0xa06a56], lit: 0.8, box: 0.5, step: 0x9a968a,
  },
  // cedar boards, put up one at a time as the money comes in
  cedar: {
    walls: [[L.PLANK, 0xa4764f]], base: [L.RUBBLE, 0x9a948a], timber: 0x6a4a34, roof: { lay: L.SLATE, tints: [0x7d6450], pitch: 1.0 },
    floors: [2, 2], storey: 2.75, gable: 1, shutter: [0x5a6a52], stack: [L.BRICK, 0x9a6450], lit: 1, box: 0.2, hood: true, step: 0x938d82,
  },
  // where people stay whose fathers are paying
  fine: {
    walls: [[L.ASHLAR, 0xd8cfb8], [L.ASHLAR, 0xcfcabb], [L.PLASTER, 0xeee6d2]], base: [L.ASHLAR, 0xb8b09e], quoin: 0xece4d2, roof: { lay: L.SLATE, tints: [0x4f5a66, 0x5a6068], pitch: 1.0 },
    floors: [3, 3], storey: 3.0, gable: 0, arch: true, dormers: true, glaze: 1.2, shutter: [0x3c4f6a, 0x5a3c3c, 0x3f5a48], stack: [L.ASHLAR, 0xbab2a0], lit: 0.95, box: 0.7, hood: false, step: 0xa8a294,
  },
  stable: {
    walls: [[L.PLANK, 0x86705a]], base: [L.RUBBLE, 0x8c8880], timber: 0x5e4c3a, frame: 'sparse', roof: { lay: L.SLATE, tints: [0x6c665c], pitch: 0.8 },
    floors: [1, 1], storey: 3.0, gable: 0, shutter: [0x5a4a38], stack: [L.RUBBLE, 0x8c8880], lit: 0.4, step: 0x8a867c,
  },
};

/* The inns and taverns on this side of the river, by the books' own names but
   for one. `kind` is the room behind the door, in rooms.js. The board is its
   ground, its ink, and boxes for the picture: [along, up, wide, high]. */
export const COLLEGE_INNS = {
  anker: { name: "ANKER'S", kind: 'anker', S: 'cedar', w: 10, d: 7.6, floors: 2, board: [0x6a4a30, 0xe8dcc0, [[0, 0, 0.08, 0.6], [0, -0.26, 0.5, 0.08], [0, 0.24, 0.3, 0.07], [-0.22, -0.18, 0.08, 0.16], [0.22, -0.18, 0.08, 0.16]]] },     // an anchor
  horse: { name: 'THE HORSE AND FOUR', kind: 'horse', S: 'fine', w: 12, d: 8.4, floors: 3, board: [0x25344e, 0xe0c070, [[-0.1, 0.02, 0.44, 0.18], [0.2, 0.18, 0.12, 0.3], [-0.26, -0.18, 0.06, 0.26], [0.06, -0.18, 0.06, 0.26], [0, 0.34, 0.5, 0.05]]] },
  pony: { name: 'THE GOLDEN PONY', kind: 'pony', S: 'fine', w: 11, d: 8, floors: 3, board: [0x2f4a3a, 0xe6b84c, [[0, -0.02, 0.4, 0.17], [0.22, 0.14, 0.12, 0.26], [-0.14, -0.2, 0.06, 0.22], [0.12, -0.2, 0.06, 0.22]]] },
  hart: { name: 'THE WHITE HART', kind: 'hart', S: 'fine', w: 10.5, d: 7.8, floors: 3, board: [0x4a2a30, 0xf2eee4, [[0, -0.06, 0.38, 0.16], [0.2, 0.1, 0.1, 0.22], [0.14, 0.28, 0.05, 0.2], [0.28, 0.28, 0.05, 0.2], [-0.13, -0.24, 0.05, 0.24], [0.1, -0.24, 0.05, 0.24]]] },
  crown: { name: "THE QUEEN'S CROWN", kind: 'crown', S: 'fine', w: 10.5, d: 7.8, floors: 3, board: [0x3a2c54, 0xe4c264, [[0, -0.14, 0.52, 0.14], [-0.22, 0.06, 0.08, 0.28], [0, 0.1, 0.08, 0.36], [0.22, 0.06, 0.08, 0.28]]] },
  oak: { name: 'THE ROYAL OAK', kind: 'oak', S: 'fine', w: 10.5, d: 7.8, floors: 3, board: [0xe4dcc4, 0x3f5e34, [[0, 0.12, 0.56, 0.38], [0, -0.2, 0.12, 0.34]]] },
  holly: { name: 'THE HOLLYBUSH', kind: 'holly', S: 'fine', w: 10, d: 7.6, floors: 3, board: [0xeae2cc, 0x2f5a3c, [[0, 0, 0.5, 0.42], [-0.14, 0.02, 0.1, 0.1], [0.12, 0.26, 0.3, 0.16]]] },
  shepherd: { name: "THE SHEPHERD'S REST", kind: 'shepherd', S: 'town', w: 9.5, d: 7, floors: 2, board: [0x5a6a48, 0xeee6cc, [[-0.1, 0, 0.06, 0.66], [0.0, 0.3, 0.22, 0.06], [0.1, 0.2, 0.06, 0.18]]] },
  boar: { name: "THE BOAR'S HEAD", kind: 'boar', S: 'town', w: 9.5, d: 7, floors: 2, board: [0x7a3a2c, 0x1f1c1a, [[0, 0, 0.44, 0.38], [0.24, -0.08, 0.16, 0.16], [-0.12, 0.24, 0.12, 0.16]]] },
  dog: { name: 'THE DOG IN THE WALL', kind: 'dog', S: 'town', w: 9, d: 7, floors: 2, board: [0x8c8a84, 0x4a3420, [[0.02, 0, 0.28, 0.32], [-0.16, 0.12, 0.08, 0.22], [0.2, 0.12, 0.08, 0.22]]] },
  staves: { name: 'THE STAVES INN', kind: 'staves', S: 'town', w: 9, d: 7, floors: 2, board: [0x3a4a5a, 0xd8c08a, [[-0.18, 0, 0.07, 0.64], [0, 0, 0.07, 0.64], [0.18, 0, 0.07, 0.64]]] },
  tabard: { name: 'THE TABARD', kind: 'tabard', S: 'town', w: 9, d: 7, floors: 2, board: [0xe0d4b4, 0x8a3038, [[0, -0.04, 0.32, 0.5], [0, 0.14, 0.56, 0.16]]] },
  candle: { name: 'THE COLD CANDLE', kind: 'nosympathy', S: 'town', w: 9, d: 7, floors: 2, board: [0x2a3038, 0xf0e8d0, [[0, -0.1, 0.14, 0.42], [0, 0.22, 0.05, 0.1]]] },
};

/* The streets, corner by corner, and half the width of each: [half, points,
   what stands down one side in order, and down the other]. Whatever finds no
   room goes on to the next street, and where the list ends there are houses. */
const STREETS = [
  [3.6, [[0, 47], [0, 80]], ['inn:horse', 'shop:changer'], ['shop:apothecary', 'inn:hart']],
  // north about, from the gate round behind Mains
  [3.0, [[0, 62], [24, 64], [46, 56], [66, 42], [82, 22], [90, 0], [90, -24], [82, -46]],
    ['shop:tailor', 'inn:pony', 'h', 'shop:glassblower', 'shop:bookseller', 'work:binder', 'inn:crown', 'h', 'shop:provisioner', 'inn:staves', 'h', 'work:laundry', 'h', 'shop:bottles', 'inn:tabard'],
    ['shop:bookseller', 'h', 'shop:bottles', 'h', 'work:printer', 'inn:oak', 'h', 'h', 'house:garden', 'inn:holly']],
  // and south about, which is the cheaper half
  [3.0, [[0, 62], [-24, 60], [-44, 50], [-60, 34], [-70, 14], [-74, -10], [-70, -34], [-58, -54]],
    ['shop:pawnbroker', 'h', 'inn:boar', 'shop:apothecary', 'shop:bookseller', 'h', 'inn:shepherd'],
    ['shop:tailor', 'inn:anker', 'shop:baker', 'inn:candle', 'shop:glassblower', 'work:cooper', 'h', 'shop:smith', 'inn:dog', 'house:step', 'h']],
  // close by the Archives, where anybody would want a bookshop
  [2.5, [[12, 39], [34, 40], [56, 32], [76, 30]], ['shop:bookseller', 'shop:apothecary', 'work:binder'], ['h', 'h']],
  [2.5, [[-30, 40], [-46, 39], [-57, 37]], ['work:livery'], ['h', 'h']],
  [2.2, [[34, 40], [38, 59]], [], []],
  [2.2, [[-30, 40], [-28, 59]], [], []],
];
/* The University's own walks. Nothing is let along these. */
const WALKS = [
  [1.9, [[19.2, 27], [19.2, -29]]], [1.9, [[-19.4, 27], [-19.4, -29]]],
  [2.6, [[-19.4, -29], [19.2, -29], [34, -37], [52, -44]]],
  [2.2, [[52, -44], [82, -46]]],
  [1.9, [[-19.4, -29], [-34, -44], [-58, -54]]],
  [1.6, [[82, -46], [90, -60], [95, -73]]],                          // to the edge of the trees, where the track to Haven begins
  [1.7, [[18.6, -31], [19, -62], [8, -74], [-16, -72], [-30, -66], [-46, -50]]],
];
/** The square with the pennant pole in it, longer than it is deep. */
const SQUARE = [-9, 37], squareGap = (x, z) => (Math.hypot((x - SQUARE[0]) / 20.5, (z - SQUARE[1]) / 11.8) - 1) * 11.8 + Math.sin(x * 0.7) * 0.4;

const gapTo = (list, x, z) => {
  let best = 99;
  for (const [half, line] of list) for (let i = 0; i + 1 < line.length; i++) {
    const [ax, az] = line[i], dx = line[i + 1][0] - ax, dz = line[i + 1][1] - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t) - half);
  }
  return best;
};

/* Capitals out of straight strokes, for the one sign in the place that has to
   be read. Each is four strokes or fewer across a box one wide, 1.5 high. */
const LETTERS = {
  A: [[0, 0, 0.5, 1.5], [0.5, 1.5, 1, 0], [0.2, 0.5, 0.8, 0.5]], H: [[0, 0, 0, 1.5], [1, 0, 1, 1.5], [0, 0.75, 1, 0.75]],
  M: [[0, 0, 0, 1.5], [0, 1.5, 0.5, 0.6], [0.5, 0.6, 1, 1.5], [1, 1.5, 1, 0]], N: [[0, 0, 0, 1.5], [0, 1.5, 1, 0], [1, 0, 1, 1.5]],
  O: [[0, 0, 0, 1.5], [1, 0, 1, 1.5], [0, 0, 1, 0], [0, 1.5, 1, 1.5]], P: [[0, 0, 0, 1.5], [0, 1.5, 1, 1.5], [1, 1.5, 1, 0.75], [0, 0.75, 1, 0.75]],
  S: [[0, 0, 1, 0], [1, 0, 1, 0.75], [0, 0.75, 1, 0.75], [0, 0.75, 0, 1.5], [0, 1.5, 1, 1.5]], T: [[0.5, 0, 0.5, 1.5], [0, 1.5, 1, 1.5]],
  Y: [[0, 1.5, 0.5, 0.75], [1, 1.5, 0.5, 0.75], [0.5, 0.75, 0.5, 0]], '!': [[0.5, 0.45, 0.5, 1.5], [0.5, 0, 0.5, 0.16]], ' ': [],
};

export function collegePlan(K) {
  const { m, at, stand, house, block, some, span, pick, mix, clear, fits, light, lantern, lamp, barrel, crate, sack, logs, cart, trough, bench,
    shopfront, tavern, opens, clutter, floorOf, ramp, flag, roof, lime, washing, haunts, posts } = K;
  const lots = [];                             // what stands where, as turned boxes: [x, z, half wide, half deep, yaw]
  const lot = (x, z, hw, hd, yaw = 0) => lots.push([x, z, hw, hd, yaw]);
  const apart = (a, b, gap) => {
    for (const [p, q] of [[a, b], [b, a]]) {
      const c = Math.cos(p[4]), s = Math.sin(p[4]), dx = q[0] - p[0], dz = q[1] - p[1], t = q[4] - p[4], C = Math.abs(Math.cos(t)), N = Math.abs(Math.sin(t));
      if (Math.abs(dx * c - dz * s) > p[2] + q[2] * C + q[3] * N + gap) return true;
      if (Math.abs(dx * s + dz * c) > p[3] + q[2] * N + q[3] * C + gap) return true;
    }
    return false;
  };
  const free = (x, z, r) => clear(x, z, r) && lots.every(q => apart([x, z, r, r, 0], q, 0));
  const write = (text, x, y, z, high, ink) => {
    const u = high / 1.5, step = u * 1.42;
    [...text].forEach((ch, i) => { for (const [a, b, c, d] of LETTERS[ch]) m.brace(x + (i - (text.length - 0.3) / 2) * step + a * u, y + b * u, x + (i - (text.length - 0.3) / 2) * step + c * u, y + d * u, z, 0.055, 0.02, L.PLASTER, ink); });
  };
  /* A building of the University's own. */
  const grey = (x, z, yaw, w, d, style, o = {}) => {
    lot(x, z, w / 2 + 0.5, d / 2 + 0.5, yaw);
    return house(x, z, yaw, w, d, style, { back: 'open', stack: false, ...o });
  };

  /* What is already there: the Archives and its porch, and the courtyard. */
  lot(0, 0, 16, 16); lot(0, 20, 5.8, 6); lot(48, 0, 10.4, 12.4);

  /* ---- Mains: the oldest of it, built on to for three hundred years by
     people who did not ask what was there before. Every piece has whatever
     roof was cheapest that year. The first three close in the courtyard. ---- */
  grey(31, 0, -PI / 2, 24, 15.6, S.hall, { floors: 3, doorX: 0, gable: false, wall: GREYS[1], back: 'wall', extra: ({ top }) => {
    for (const q of [-1, 0, 1]) m.box(-5 + q * 1.7, top - 0.6, 1.5, 0.9, 5 + (q ? 0 : 0.7), 0.9, L.RUBBLE, pick([0xa89a84, 0x9a9184, 0xb0a48e]), { skip: 'd', head: 0.95 });     // three chimneys of fieldstone, for show
  } });
  opens(23, 0, -PI / 2, 'mains', 'MAINS', -1, true);
  grey(33, 18.2, 0, 21, 11.4, S.tiled, { floors: 2, doorX: 3, gable: false, wall: GREYS[2] });
  grey(49.6, 17.4, 0, 11.6, 9.6, S.tarred, { floors: 3, doorX: -2, gable: false, wall: GREYS[0] });
  grey(38, -18.6, PI, 25, 11.4, S.tin, { floors: 3, doorX: 4, gable: false, wall: GREYS[3] });
  grey(56, -18.4, PI, 10.6, 10, S.tiled, { floors: 2, doorX: 0, gable: true, wall: GREYS[1] });
  grey(67.4, -3, PI / 2, 22, 9.4, S.hall, { floors: 2, doorX: -3, gable: false, wall: GREYS[2] });
  grey(66.6, -20, PI / 2, 9.6, 9.4, S.tarred, { floors: 3, doorX: 0, gable: false, wall: GREYS[0] });

  /* ---- Hollows: square, short and plain, with coloured glass over the door
     and a pair of maples in front ---- */
  grey(-31, 5, 0, 14, 14, S.hall, { floors: 2, tall: 1.15, hip: 5.6, gable: false, doorX: 0, bare: 2.4, wall: GREYS[3], extra: ({ eave }) => m.at(0, eave * 0.54, 7, 0, () => {
    /* A teacher standing at the mouth of a cave with his shoes off, and those who came to listen. */
    const G = (x, y, w, h, t, lit = 1) => m.quad([x - w / 2, y - h / 2, 0.05], [x + w / 2, y - h / 2, 0.05], [x + w / 2, y + h / 2, 0.05], [x - w / 2, y + h / 2, 0.05], L.GLASS, t, { glow: 0.9 * lit });
    for (const [i, t] of [[-3, 0x3f6a9a], [-2, 0x4a7aa8], [-1, 0x6a5a8a], [0, 0x8a5a4a], [1, 0x6a5a8a], [2, 0x4a7aa8], [3, 0x3f6a9a]]) for (let j = 0; j < 5; j++) G(i * 0.46, j * 0.46 - 0.8, 0.44, 0.44, j ? mix(t, 0xd8b060, j * 0.12) : 0x5a7a48);
    m.quad([-0.85, -0.6, 0.06], [0.85, -0.6, 0.06], [0.5, 0.75, 0.06], [-0.5, 0.75, 0.06], L.GLASS, 0x241c2a, { glow: 0.2 });
    for (const [x, y, w, h, t] of [[0, 0.42, 0.21, 0.24, 0xd8a880], [0, 0.31, 0.17, 0.12, 0xe4e0d8], [0, -0.08, 0.34, 0.70, 0xc8b070], [0.27, 0.14, 0.26, 0.12, 0xc8b070], [0.44, 0.15, 0.11, 0.10, 0xd8a880], [-0.09, -0.47, 0.12, 0.09, 0xd8a880], [0.09, -0.47, 0.12, 0.09, 0xd8a880],
      ...[[-1.28, 0x7a3a34], [-0.92, 0x34507a], [-0.56, 0x5a4a78], [0.62, 0x7a3a34], [0.98, 0x3a6a5a], [1.34, 0x34507a]].flatMap(([x, t], i) => [[x, -0.80, 0.28, 0.36, t], [x, -0.55, 0.15, 0.17, i % 2 ? 0x4a3020 : 0x8a5a30]])]) m.quad([x - w / 2, y - h / 2, 0.075], [x + w / 2, y - h / 2, 0.075], [x + w / 2, y + h / 2, 0.075], [x - w / 2, y + h / 2, 0.075], L.GLASS, t, { glow: 1 });
    m.as('trim', () => {
      for (let i = -3.5; i <= 3.5; i++) m.box(i * 0.46, 0.12, 0.09, 0.04, 2.4, 0.05, L.IRON, 0x2c2c30, { skip: 'b' });
      for (let j = 0; j <= 5; j++) m.box(0, j * 0.46 - 1.03, 0.09, 3.3, 0.04, 0.05, L.IRON, 0x2c2c30, { skip: 'b' });
      for (const q of [-1, 1]) m.box(q * 1.78, 0.12, 0.12, 0.32, 2.7, 0.3, L.ASHLAR, 0xc6c3b8, { skip: 'b' });
      for (const y of [-1.2, 1.48]) m.box(0, y, 0.12, 3.9, 0.3, 0.34, L.ASHLAR, 0xc6c3b8, { skip: 'b' });
    });
  }) });
  opens(-31, 12.3, 0, 'hollows', 'HOLLOWS', -1, true);
  const maple = (x, z, tall = 9.5) => {
    stand(x, z, span(0, 6), () => {
      m.turned(0, 0, 0, [[0.7, -0.8], [0.46, 0.1], [0.34, 1.6], [0.3, tall * 0.55]], 9, L.BEAM, 0x7a6e62);
      const n = 105;
      for (let i = 0; i < n; i++) {
        const f = (i + 0.5) / n, a = i * 2.4, r = 3.7 * Math.pow(Math.sin(PI * (0.14 + f * 0.8)), 0.6) * span(0.55, 1), y = 2.9 + f * (tall - 2.9) + span(-0.3, 0.3);
        m.card(Math.sin(a) * r, y, Math.cos(a) * r, 1.9, 1.6, a + span(-0.5, 0.5), span(-0.1, 0.3), mix(0x557a38, 0x86a04c, span(0, 1)), 0.55 + f * 0.48, [Math.sin(a), 0.1 + f, Math.cos(a)]);
      }
    });
    block(x, z, 0.42, 0.42, 0, at(x, z) - 1, at(x, z) + 3); lot(x, z, 1.2, 1.2);
  };
  maple(-37, 16.4); maple(-25, 16.4, 8.6);

  /* ---- the Medica, on the far side of the Archives: Mains over again but
     taller and tidier, and the lamps are never out ---- */
  grey(-4, -47, 0, 27, 12, { ...S.hall, lit: 1 }, { floors: 4, doorX: 0, gable: false, wall: GREYS[3], extra: ({ dx }) => {
    m.at(dx, 0, 6, 0, () => {
      for (const q of [-1, 1]) { m.box(q * 1.9, 1.5, 1.4, 0.4, 3.0, 0.4, L.ASHLAR, 0xc6c3b8); lantern(q * 1.3, 2.2, 0.3, true); }
      m.box(0, 3.12, 0.9, 4.6, 0.3, 1.9, L.ASHLAR, 0xb4b1a6);
    });
  } });
  opens(-4, -40.7, 0, 'medica', 'THE MEDICA');
  for (const q of [-1, 1]) block(-4 + q * 1.9, -39.6, 0.22, 0.22, 0, at(-4, -40), at(-4, -40) + 3);
  grey(-14, -59, -PI / 2, 13, 10, { ...S.tin, lit: 1 }, { floors: 3, doorX: 0, gable: false, wall: GREYS[0] });
  grey(5, -59.5, 0.12, 12, 13, { ...S.hall, lit: 1 }, { floors: 3, back: 'open', gable: true, wall: GREYS[1] });
  light(-4, at(-4, -38) + 3, -37.6, 1.4, 24);

  /* ---- the Artificery, which everybody calls the Fishery: one great shop
     with a forge in it, and a chimney for every furnace ---- */
  grey(-46, -20, PI / 2, 25, 19, S.works, { floors: 2, storey: 4.2, doorX: 0, bare: 3, gable: false, gate: { w: 4.2, h: 3.6, tint: 0x5a4636, kind: 'fishery', name: 'THE FISHERY' }, extra: ({ eave }) => {
    m.at(0, 0, 9.5, 0, () => {                                       // doors a cart can go through, standing open, and the forge light behind
      for (const q of [-1, 1]) { m.box(q * 2.4, 2, 0.12, 0.56, 4.2, 0.34, L.ASHLAR, 0xa09d95, { skip: 'b' }); lantern(q * 3.4, 2.5, 0.3, true); }
      m.box(0, 3.92, 0.14, 5.6, 0.56, 0.4, L.ASHLAR, 0xa09d95, { skip: 'b' });
    });
    for (const [x, z, h, r] of [[-10, -4, 9, 0.9], [-6.5, -6.4, 7.6, 0.7], [-1, -5.5, 10.4, 1.1], [5, -6.4, 7.2, 0.7], [9.6, -4.5, 8.6, 0.85]]) m.turned(x, eave - 0.5, z, [[r, 0], [r * 0.82, h * 0.82], [r * 0.98, h * 0.85], [r * 0.98, h * 0.93], [r * 0.7, h]], 10, L.BRICK, 0x94604e, { sh: [0.8, 1, 0.8, 0.7, 0.5], lid: L.EARTH, lidTint: 0x14110f });
  } });
  for (const q of [-1, 1]) block(-35.6, -20 + q * 2.4, 1.0, 0.1, 0, at(-36, -20), at(-36, -20) + 3.6);
  light(-34, at(-34, -20) + 2.4, -20, 2.0, 26);
  for (const [x, z, y] of [[-33.6, -28.5, 0.2], [-33.8, -12.6, 1.4]]) { stand(x, z, y, () => { crate(0, 0, 0, 0.9, 0.1); crate(0.95, 0, 0.1, 0.7, 0.4); crate(0.2, 0.9, 0, 0.6, 0.6); barrel(-0.85, 0.1); }); block(x, z, 1.3, 0.55, y, at(x, z), at(x, z) + 1.4); lot(x, z, 1.4, 1.2); }

  /* ---- the Crucible, set well apart from everything, for a reason ---- */
  grey(-40, -64, 0.5, 13, 9.5, S.stained, { floors: 2, doorX: -2, gable: false, extra: ({ eave }) => {
    [0x6a8a5a, 0x8a6a94, 0xb89a4a].forEach((t, i) => m.turned(-3.6 + i * 3.4, eave, -1.4, [[0.75, 0], [0.62, 4.2 + i * 0.8], [0.8, 4.5 + i * 0.8], [0.6, 5 + i * 0.8]], 9, i & 1 ? L.BRICK : L.PLASTER, mix(t, 0x8a7a70, 0.45), { sh: [0.8, 1, 0.8, 0.5], lid: L.EARTH, lidTint: t }));
    /* and one for every burner, of any width and any height that was to hand */
    for (let i = 0; i < 26; i++) { const x = -5.9 + (i % 9) * 1.45 + (i * 7 % 5) * 0.12, z = [-3.4, 0.4, 2.4][i / 9 | 0] + (i * 5 % 7) * 0.14, r = 0.13 + (i * 11 % 6) * 0.03, h = 2.0 + (i * 13 % 9) * 0.26 + (z < 0.5 && z > 0 ? 1.0 : 0); m.turned(x, eave - 0.4, z, [[r, 0], [r * 0.9, h], [r * 1.3, h + 0.08], [r * 1.25, h + 0.26]], 7, i % 3 ? L.IRON : L.BRICK, [0x5a5f64, 0x6a6258, 0x8a6a58][i % 3], { sh: [0.8, 1, 0.9, 0.5], lid: L.EARTH, lidTint: 0x14110f }); }
    /* what has run down out of the windows over three hundred years */
    for (const [x, y, w, h, t] of [[-4.4, eave - 0.1, 1.5, 3.0, 0x6e7a62], [1.6, eave - 0.1, 1.1, 2.2, 0x7e7650], [4.6, eave - 0.1, 1.7, 3.6, 0x766a74]]) drips(m, x, y, w, h, t, 4.79);
  } });
  opens(-39.334, -58.61, 0.5, 'crucible', 'THE CRUCIBLE', -1, true);

  /* ---- Mews: a round middle and eight wings, like the rose on a map ---- */
  const [WX, WZ] = [58, -72], wing = 12.6;
  lot(WX, WZ, 21, 21); lot(WX, WZ, 21, 21, PI / 4);
  for (let k = 0; k < 8; k++) {
    const a = k * PI / 4, r = 7.2 + wing / 2;
    house(WX + Math.sin(a) * r, WZ + Math.cos(a) * r, a, 7.6, wing, S.hall, { floors: k & 1 ? 3 : 4, storey: 2.7, doorX: 0, back: 'none', gable: true, stack: k & 1 ? undefined : false, wall: GREYS[(k * 3) % 4] });
  }
  opens(WX, WZ + 7.2 + wing + 0.3, 0, 'mews', 'MEWS');
  stand(WX, WZ, 0, () => {
    m.turned(0, 0, 0, [[9.4, -3], [9.4, 0], [9.2, 0.6], [9.2, 14.2], [9.7, 14.5], [9.7, 15]], 16, L.ASHLAR, 0xa09e97, { sh: [0.7, 0.75, 0.9, 1, 0.9, 1] });
    m.turned(0, 14.9, 0, [[10.3, -0.2], [5.4, 3.6], [0.1, 7.2]], 16, L.SLATE, 0x565c64, { sh: [0.7, 1, 1.05] });
    m.as('trim', () => m.turned(0, 21.8, 0, [[0.09, 0], [0.06, 2.4], [0, 2.5]], 6, L.IRON, IRON));
  });
  block(WX, WZ, 9, 9, 0, at(WX, WZ) - 1, at(WX, WZ) + 15); block(WX, WZ, 9, 9, PI / 4, at(WX, WZ) - 1, at(WX, WZ) + 15);

  /* ---- the Mess, long and low, across the grass from it ---- */
  grey(6, -88, 0, 36, 10.5, { ...S.hall, lit: 1 }, { floors: 1, tall: 1.25, doorX: -4, gable: false, wall: GREYS[2], stack: undefined, extra: ({ eave }) => { for (const x of [-11, 9]) m.box(x, eave + 3.2, -0.8, 1.3, 4.6, 1.1, L.RUBBLE, 0x8f8b82, { skip: 'd' }); } });
  for (const x of [-9, 13, 19]) { bench(x, -79.6, 0); lot(x, -79.6, 1, 0.5); }

  /* ---- the belling tower ---- */
  const TX = 27, TZ = -46;
  stand(TX, TZ, 0, () => {
    m.box(0, 8.5, 0, 5, 23, 5, L.ASHLAR, 0xa3a19a, { skip: 'd', foot: 0.75 });
    m.box(0, 1.2, 0, 5.6, 3, 5.6, L.ASHLAR, 0x8f8d86, { skip: 'd', foot: 0.7 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) m.box(a * 2.05, 22, b * 2.05, 0.9, 4.2, 0.9, L.ASHLAR, 0xb4b2a8, { skip: 'd' });
    m.box(0, 24.3, 0, 5.6, 0.6, 5.6, L.ASHLAR, 0xbdbab0);
    m.turned(0, 24.5, 0, [[4.3, 0], [0.1, 5.2]], 4, L.SLATE, 0x565c64, { from: PI / 4, to: PI * 2.25 });
    m.turned(0, 21.1, 0, [[0.95, 0], [0.8, 0.25], [0.6, 1.1], [0.35, 1.55], [0.1, 1.65]], 14, L.IRON, 0x9a7a44);
    m.box(0, 23, 0, 4, 0.3, 0.3, L.BEAM, 0x4c3c2c);
    m.as('trim', () => { m.box(0, 20.1, 0, 5.5, 0.4, 5.5, L.ASHLAR, 0xc0bdb2); m.box(0, 11, 0, 5.3, 0.3, 5.3, L.ASHLAR, 0xb8b5aa); m.box(0, 1.1, 2.85, 1.3, 2.3, 0.1, L.PLANK, 0x4a3a2c, { skip: 'b' }); m.box(0, 2.4, 2.9, 2, 0.35, 0.2, L.ASHLAR, 0xc0bdb2, { skip: 'b' }); });
  });
  block(TX, TZ, 2.85, 2.85, 0, at(TX, TZ) - 1, at(TX, TZ) + 24); lot(TX, TZ, 3.4, 3.4);

  /* ---- stables ---- */
  grey(-23, -82, 0, 19, 6.8, S.stable, { floors: 1, doorX: -6, bare: 4.6, extra: () => m.at(0, 0, 3.4, 0, () => {
    for (let i = 0; i < 3; i++) { m.box(-2.2 + i * 3.1, 1.2, 0.03, 2.2, 2.4, 0.08, L.PLANK, 0x1c1612, { skip: 'bd' }); m.box(-2.2 + i * 3.1, 0.6, 0.12, 2.2, 1.2, 0.07, L.PLANK, 0x6e5640, { skip: 'b' }); }
  }) });
  if (free(-29.5, -76.2, 1.3)) { trough(-29.5, -76.2, 0); lot(-29.5, -76.2, 1.3, 0.8); }
  if (free(-15, -76, 1.8)) { cart(-15, -76, 1.2); lot(-15, -76, 2.6, 2); }

  /* ---- the square: a tarred pole as tall as a house with a pennant on it, a
     stone seat round the foot, and roads going off between the buildings. The
     wind gets in and cannot find the way out, so there are always leaves. ---- */
  const [PX, PZ] = [-12, 38];
  stand(PX, PZ, 0, () => {
    m.turned(0, 0, 0, [[0.2, -0.6], [0.19, 0.6], [0.1, 12]], 10, L.BEAM, TAR);
    m.turned(0, 12, 0, [[0.16, 0], [0.2, 0.12], [0.02, 0.32]], 10, L.IRON, 0xb09a52);
    flag(0, 10.4, 0, 0xf0ead8, 3.4, 1.3);
    m.turned(0, 0, 0, [[1.75, -0.6], [1.75, 0.36], [1.85, 0.4], [1.85, 0.52], [1.1, 0.53]], 16, L.ASHLAR, 0xb4b1a6, { sh: [0.6, 0.85, 0.9, 1, 1] });
    m.turned(0, 0, 0, [[1.15, 0.5], [1.05, 1.05], [0.2, 1.12]], 16, L.ASHLAR, 0xa19e94, { sh: [0.75, 1, 1] });
  });
  block(PX, PZ, 1.75, 0.8, 0, at(PX, PZ) - 1, at(PX, PZ) + 1.1); block(PX, PZ, 0.8, 1.75, 0, at(PX, PZ) - 1, at(PX, PZ) + 1.1); block(PX, PZ, 1.35, 1.35, PI / 4, at(PX, PZ) - 1, at(PX, PZ) + 1.1);
  lot(PX, PZ, 2.4, 2.4);
  for (let i = 0; i < 90; i++) {
    const a = i * 2.4, r = 2.4 + Math.sqrt(i / 90) * 15 + span(-1, 1), x = PX + Math.sin(a) * r * 1.1, z = PZ + Math.cos(a) * r * 0.62;
    if (squareGap(x, z) < -0.4 && Math.hypot(x, z - 24) > 5) m.at(x, at(x, z), z, 0, () => m.card(0, 0.1, 0, 0.24, 0.2, span(-3, 3), -1.35 + span(-0.2, 0.2), pick([0xb8923c, 0x9a6a30, 0xc8a850, 0x8a8a44]), 0.95, [0, 1, 0]));
  }
  for (const [x, z, y] of [[-23, 30, 0.9], [-26, 41, 1.9], [4, 44.6, PI + 0.3]]) if (free(x, z, 0.8)) { bench(x, z, y, 0x8a8478); lot(x, z, 1, 1); }

  /* ============================================================
     The town
     ============================================================ */
  const homes = [], fronts = [], WORK = {
    binder: { board: [0x5a3428, 0xe0c88a, [[0, 0, 0.44, 0.52], [-0.18, 0, 0.06, 0.56]]], out: (x, z) => { for (let i = 0; i < 6; i++) m.box(x + 0.1 * (i % 3), 0.5 + i * 0.09, z, 0.5, 0.08, 0.36, L.CLOTH, pick([0x6a3430, 0x34506a, 0x4a5a3a, 0x7a5a34]), { yaw: span(-0.3, 0.3) }); m.box(x, 0.23, z, 0.9, 0.46, 0.5, L.PLANK, OAK); } },
    printer: { board: [0xe6dcc4, 0x24242a, [[-0.14, 0.12, 0.18, 0.18], [0.14, 0.12, 0.18, 0.18], [-0.14, -0.14, 0.18, 0.18], [0.14, -0.14, 0.18, 0.18]]], out: (x, z) => { for (let i = 0; i < 3; i++) m.box(x - 0.7 + i * 0.7, 0.35, z, 0.6, 0.7, 0.5, L.CLOTH, 0xe4dcc8, { foot: 0.8 }); } },
    laundry: { board: [0x3a5a7a, 0xf0ece0, [[0, -0.1, 0.46, 0.26], [0, 0.18, 0.1, 0.2]]], out: (x, z) => { m.turned(x, 0, z, [[0.5, 0], [0.58, 0.55], [0.5, 0.56], [0.48, 0.4]], 12, L.PLANK, 0x9a7a56); m.turned(x + 1.2, 0, z, [[0.4, 0], [0.46, 0.5]], 12, L.CLOTH, 0xe8e2d4, { lid: L.CLOTH, dome: 0.2 }); } },
    cooper: { board: [0x8a6a44, 0x2e2620, [[0, 0, 0.36, 0.52], [0, 0.14, 0.44, 0.06], [0, -0.14, 0.44, 0.06]]], out: (x, z) => { barrel(x, z); barrel(x + 0.75, z + 0.1); barrel(x + 1.5, z, 0.8); } },
    livery: { board: [0x4a5a3a, 0xe2cc94, [[-0.18, 0.02, 0.09, 0.42], [0.18, 0.02, 0.09, 0.42], [0, 0.22, 0.36, 0.09]]], out: (x, z) => { for (let i = 0; i < 3; i++) m.box(x + (i % 2) * 0.9, 0.3 + (i > 1 ? 0.55 : 0), z, 0.85, 0.55, 0.5, L.THATCH, 0xc6a65c); } },
  };
  /* Room for a box this wide and deep? It must be clear of the streets, the
     walks, the square, everything built and the edge of the level ground. */
  const roomFor = (x, z, w, d, yaw, near, gap = 1.1) => {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (const a of [-0.5, 0, 0.5]) for (const b of [-0.5, 0, 0.5]) {
      const px = x + a * w * c + b * d * s, pz = z - a * w * s + b * d * c;
      if (Math.hypot(px - MID[0], pz - MID[1]) > ROOM - 1 || gapTo(STREETS, px, pz) < near || gapTo(WALKS, px, pz) < 0.6 || squareGap(px, pz) < 0.8) return false;
    }
    return lots.every(q => apart([x, z, w / 2, d / 2, yaw], q, gap)) && fits(x, z, Math.max(w, d) / 2 + 0.4, Math.max(w, d) / 2 + 0.4);
  };
  /* Somebody has a garden: two beds under the windows. */
  const garden = (x, z, yaw, w, d, dx) => {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (const q of [-1, 1]) for (let i = 0; i < 5; i++) {
      const a = q * (0.95 + i * 0.42) + dx, b = d / 2 + 0.55;
      if (Math.abs(a) > w / 2 - 0.1) continue;
      const px = x + a * c + b * s, pz = z - a * s + b * c;
      m.at(px, at(px, pz), pz, yaw, () => {
        m.card(0, 0.24, 0, 0.62, 0.56, span(-0.5, 0.5), -0.3, 0x68904a, 0.95, [0, 0.8, 0.5]);
        m.card(span(-0.1, 0.1), 0.42, 0.08, 0.3, 0.26, span(-0.6, 0.6), -0.3, pick([0xd8505a, 0xe8b040, 0xe6e0f0, 0xb060b8, 0xe8e4d0]), 1.1, [0, 0.8, 0.5]);
      });
    }
  };
  const build = (what, x, z, yaw) => {         // x, z is a point on the edge of the street, yaw looks across it
    const [sort, name] = what.split(':'), back = q => [x - Math.sin(yaw) * q, z - Math.cos(yaw) * q];
    if (sort === 'shop') {
      const [bx, bz] = back(3.9);                                    // the counter and its awning count as much as the house
      if (!roomFor(bx, bz, 8.2, 8.2, yaw, -0.5, 0.7)) return 0;
      const [hx, hz] = back(4.6);
      shopfront(hx, hz, yaw, name, S.town, { floors: 2, left: 'open', right: 'open' });
      lot(bx, bz, 4.1, 4.1, yaw); fronts.push([bx, bz, yaw]);
      const [kx, kz] = back(-1.4); haunts.push([kx, kz]);
      return 9.2;
    }
    if (sort === 'inn') {
      const I = COLLEGE_INNS[name], [hx, hz] = back(I.d / 2 + 1.5);
      if (!roomFor(hx, hz, I.w, I.d, yaw, 0.5)) return 0;
      lot(hx, hz, I.w / 2, I.d / 2, yaw);
      const [fx, fz] = back(0.2); lot(fx, fz, 1.4, 1.0, yaw);
      const H = house(hx, hz, yaw, I.w, I.d, S[I.S], { floors: I.floors, back: 'open', doorX: 0, jetty: 0, extra: name === 'candle' ? () => m.at(0, 2.68, I.d / 2 + 0.12, 0, () => {
        // nailed up over the door, by a man who had had enough of students
        m.box(0, 0.02, 0, 2.7, 0.86, 0.07, L.PLANK, 0xc0a070, { lean: 0.03 }); write('NO', 0, 0.12, 0.05, 0.24, 0x2a1c18); write('SYMPATHY!', 0, -0.28, 0.05, 0.24, 0x8a2420);
        for (const a of [-1.24, 1.24]) for (const b of [-0.32, 0.34]) m.box(a, b, 0.05, 0.07, 0.07, 0.05, L.IRON, IRON);
      }) : name === 'anker' ? ({ eave }) => {
        /* The way up to a certain attic: a rain barrel, a sill, a drainpipe. */
        m.at(I.w / 2, 0, 0, PI / 2, () => {
          m.turned(-2.4, 0, 0.2, [[0.07, 0], [0.07, eave]], 6, L.IRON, 0x5a4a40); for (const y of [0.8, 2.4, 4.4]) m.box(-2.4, y, 0.1, 0.24, 0.07, 0.24, L.IRON, IRON);
          barrel(-1.7, 0.42, 1.0);
          m.at(1.6, 0, 1.0, 0, () => { for (const q of [-1, 1]) m.box(q * 0.24, 2.2, -0.35, 0.07, 4.6, 0.07, L.BEAM, OAK, { tip: -0.22 }); for (let y = 0.3; y < 4.2; y += 0.36) m.box(0, y, 0.09 - y * 0.2, 0.46, 0.05, 0.05, L.BEAM, OAK); });
          for (let i = 0; i < 4; i++) m.box(0.4, 0.05 + i * 0.05, 1.0, 1.8, 0.04, 0.24, L.PLANK, 0xb8865c, { yaw: 0.1 + i * 0.05 });      // the next few boards of it
        });
      } : undefined });
      const [ground, ink, mark] = I.board;
      tavern(hx, hz, I.kind, I.name, [ground, ink, mark]);
      homes.push([hx, hz, yaw, I.w, I.d, H, 'inn']);
      const [ox, oz] = back(-1.6); haunts.push([ox, oz]);
      return I.w + (name === 'anker' ? 2.2 : 1.6);
    }
    /* The two houses nobody in the town mentions and everybody can find. Good
       stone, drawn curtains, a red lamp and no board: that is all there is to
       see, and there is somebody on the step to say so. */
    if (sort === 'house') {
      const [w, d] = [8.6, 7], [hx, hz] = back(d / 2 + 2);
      if (!roomFor(hx, hz, w, d, yaw, 0.6)) return 0;
      lot(hx, hz, w / 2, d / 2, yaw); lot(...back(0.6), 1.6, 1.2, yaw);
      const H = house(hx, hz, yaw, w, d, { ...S.fine, floors: [2, 2], lit: 1, dormers: false, shutter: [name === 'step' ? 0x5a2630 : 0x3a2c44] }, { floors: 2, back: 'open', doorX: 0, extra: () => m.at(0, 0, d / 2, 0, () => {
        for (const f of [0, 1]) for (const x of f ? [-2.7, 0, 2.7] : [-2.7, 2.7]) for (const q of [-1, 1]) m.box(x + q * 0.3, 1.78 + f * 2.98, -0.1, 0.52, 1.5, 0.04, L.CLOTH, name === 'step' ? 0x8a2e38 : 0x6a4a7a, { skip: 'b' });
        m.as('trim', () => {
          m.box(0, 2.72, 0.5, 2.3, 0.14, 1.1, L.ASHLAR, 0xece4d2, { skip: 'b' });
          m.box(1.15, 2.3, 0.36, 0.06, 0.06, 0.7, L.IRON, IRON);
          m.box(1.15, 1.98, 0.62, 0.24, 0.4, 0.24, L.GLASS, 0xff2a20, { glow: 0.45, taper: 1.15 }); m.box(1.15, 2.22, 0.62, 0.32, 0.07, 0.32, L.IRON, IRON); m.box(1.15, 1.75, 0.62, 0.26, 0.05, 0.26, L.IRON, IRON);
        });
      }) });
      const [lx, lz] = back(1); light(lx, H.floor + 2.1, lz, 0.9, 13);
      garden(hx, hz, yaw, w, d, 0);
      homes.push([hx, hz, yaw, w, d, H, sort]);
      const [px, pz] = back(2); posts.push({ name, x: px, z: pz, yaw });
      return w + 2.4;
    }
    const w = sort === 'work' ? 8 : span(6, 7.6), d = sort === 'work' ? 6.4 : span(5, 6), [hx, hz] = back(d / 2 + (sort === 'work' ? 1.6 : span(1.8, 2.6)));
    if (!roomFor(hx, hz, w, d, yaw, 0.6)) return 0;
    lot(hx, hz, w / 2, d / 2, yaw);
    const W = WORK[name], H = house(hx, hz, yaw, w, d, S.town, { back: 'open', doorX: W ? 0 : undefined, jetty: W ? 0 : undefined, floors: some(0.2) && !W ? 1 : 2, ivy: some(0.2), extra: W && (() => {
      m.at(2.0, 3.2, d / 2, 0, () => m.as('trim', () => {
        m.box(0, 0.62, 0.62, 0.07, 0.07, 1.3, L.IRON, IRON); m.box(0, 0.3, 0.3, 0.05, 0.05, 0.85, L.IRON, IRON, { tip: 0.8 });
        m.box(0, 0, 0.71, 0.07, 0.84, 0.98, L.PLANK, W.board[0]);
        for (const [a, y, ww, h] of W.board[2]) m.box(0, y, 0.71 + a, 0.1, h, ww, L.PLASTER, W.board[1]);
      }));
      m.as('fine', () => m.at(-2.6, 0, d / 2 + 0.6, 0, () => W.out(0, 0)));
    }) });
    if (W) { const c = Math.cos(yaw), s = Math.sin(yaw), a = -2.2, b = d / 2 + 0.6; block(hx + a * c + b * s, hz - a * s + b * c, 1.1, 0.4, yaw, at(hx, hz), at(hx, hz) + 0.9); }
    else if (some(0.65)) garden(hx, hz, yaw, w, d, H.dx); else clutter(hx, hz, yaw, w, d, H, ['pots', 'bench', 'barrel', 'pots', 'logs', 'sack']);
    homes.push([hx, hz, yaw, w, d, H, sort]);
    return w + (W ? 1.4 : 2.4);
  };
  let over = [];                               // what the last street had no room for
  const line = (half, pts, list, side, from) => {
    const todo = [...over, ...list]; over = [];
    let need = from;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, az] = pts[i], dx = pts[i + 1][0] - ax, dz = pts[i + 1][1] - az, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len;
      const nx = -uz * side, nz = ux * side, yaw = Math.atan2(-nx, -nz);
      while (need < len) {
        /* Take the first thing on the list there is room for here. */
        const x = ax + ux * need + nx * half, z = az + uz * need + nz * half;
        let took = 0;
        for (let k = 0; k < Math.min(3, todo.length) && !took; k++) if (todo[k] !== 'h' || !k) { took = build(todo[k], x, z, yaw); if (took) todo.splice(k, 1); }
        if (!took && !todo.length) took = build('h', x, z, yaw);
        need += took ? took * 0.5 + 3.9 : 0.8;
      }
      need = Math.max(0, need - len);
    }
    over = todo.filter(q => q !== 'h');
  };
  for (const [half, pts, one, two] of STREETS) { line(half, pts, one, 1, 5.5); line(half, pts, two, -1, 5.5); }
  K.over.push(...over);

  /* ---- what is planted: a pair of rows down the wide street, a walk of them to
     Mews, and one wherever the grass has room for it ---- */
  const tree = (x, z, tall, wide = 1.4) => { if (free(x, z, wide)) { lime(x, z, tall); lot(x, z, 0.5, 0.5); } };
  for (let z = 52; z < 82; z += 8) for (const q of [-1, 1]) if (gapTo(STREETS.slice(1), q * 5.2, z) > 0.4) tree(q * 5.2, z, 6.2, 0.6);
  for (const [half, pts] of [WALKS[2], WALKS[3]]) for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], dx = pts[i + 1][0] - ax, dz = pts[i + 1][1] - az, len = Math.hypot(dx, dz);
    for (let q = 4; q < len - 2; q += 8.5) for (const e of [-1, 1]) { const x = ax + dx / len * q - dz / len * e * (half + 1.3), z = az + dz / len * q + dx / len * e * (half + 1.3); if (gapTo(WALKS, x, z) > 0.8 && gapTo(STREETS, x, z) > 1) tree(x, z, span(6, 7.2), 0.7); }
  }
  for (let i = 0, n = 0; i < 160 && n < 24; i++) {
    const x = span(-88, 112), z = span(-122, 76);
    if (Math.hypot(x - MID[0], z - MID[1]) > ROOM - 3 || gapTo(STREETS, x, z) < 2 || gapTo(WALKS, x, z) < 2 || squareGap(x, z) < 2 || !free(x, z, 2.6)) continue;
    n++; tree(x, z, span(5.6, 8), 2.6);
  }

  /* ---- lamps, red and steady, and the iron gratings underfoot that go down to
     nobody quite knows where ---- */
  const beside = (list, every, fn) => {
    for (const [half, pts] of list) for (let i = 0, need = every * 0.6; i + 1 < pts.length; i++) {
      const [ax, az] = pts[i], dx = pts[i + 1][0] - ax, dz = pts[i + 1][1] - az, len = Math.hypot(dx, dz);
      for (; need < len; need += every) fn(ax + dx / len * need, az + dz / len * need, dx / len, dz / len, half);
      need -= len;
    }
  };
  let turn = 1;
  beside([...STREETS, ...WALKS], 25, (x, z, ux, uz, half) => {
    for (const side of [turn, -turn]) {
      const px = x - uz * side * (half + 0.35), pz = z + ux * side * (half + 0.35);
      if (gapTo(STREETS, px, pz) < 0.1 || gapTo(WALKS, px, pz) < 0.1 || !free(px, pz, 0.35)) continue;
      lamp(px, pz, Math.atan2(uz * side, -ux * side)); lot(px, pz, 0.3, 0.3);
      break;
    }
    turn = -turn;
  });
  for (const [x, z] of [[-24, 27.5], [5.6, 30.5], [-22, 45]]) if (free(x, z, 0.4)) { lamp(x, z, Math.atan2(PX - x, PZ - z)); lot(x, z, 0.3, 0.3); }
  beside([...STREETS.slice(0, 5), ...WALKS.slice(0, 3)], 33, (x, z, ux, uz, half) => {
    const px = x - uz * (half - 0.7), pz = z + ux * (half - 0.7);
    m.at(px, at(px, pz) + 0.075, pz, Math.atan2(ux, uz), () => m.as('fine', () => {
      m.quad([-0.45, 0, 0.6], [0.45, 0, 0.6], [0.45, 0, -0.6], [-0.45, 0, -0.6], L.EARTH, 0x0c0b0b);
      for (let i = 0; i < 6; i++) m.box(-0.4 + i * 0.16, 0.02, 0, 0.05, 0.03, 1.2, L.IRON, 0x3c3a3a, { skip: 'd' });
      for (const q of [-1, 1]) m.box(0, 0.02, q * 0.6, 0.98, 0.035, 0.08, L.IRON, 0x3c3a3a, { skip: 'd' });
    }));
    haunts.push([x, z]);
  });
  // washing behind the laundry and wherever else two houses stand close
  let hung = 0;
  homes.forEach(([x, z, yaw, w, d, H], i) => {
    const next = homes[i + 1];
    if (!next || hung > 5 || !H || !next[5]) return;
    const gap = Math.hypot(next[0] - x, next[1] - z);
    if (gap > 12 || gap < 6 || !some(0.5)) return;
    const c = Math.cos(yaw), s = Math.sin(yaw), a = ((next[0] - x) * c - (next[1] - z) * s) > 0 ? 1 : -1, C = Math.cos(next[2]), N = Math.sin(next[2]);
    hung++; washing(x + a * w / 2 * c, H.floor + 4.2, z - a * w / 2 * s, next[0] - a * next[3] / 2 * C, next[5].floor + 4.2, next[1] + a * next[3] / 2 * N);
  });

  haunts.push([-9, 31], [-19, 36], [-4, 42], [-17, 43], [2, 33], [-31, 15.4], [-32, -20], [-4, -36.5], [8, -78], [-6, -79], [40, -48], [58, -46.4], [19.2, 4], [-19.4, 6], [2, 56]);

  /* ---- by the door of Mews: two stone seats, and a tree in a corner between
     two wings, where somebody can sit and eat grapes. Last of all, so that
     nothing else on the grounds is dealt out differently for it. ---- */
  const seat = (x, z, yaw) => { stand(x, z, yaw, () => m.as('trim', () => { m.box(0, 0.43, 0, 1.7, 0.12, 0.46, L.ASHLAR, 0xb4b1a6); for (const q of [-1, 1]) m.box(q * 0.62, 0.15, 0, 0.24, 0.5, 0.38, L.ASHLAR, 0x9a978e, { skip: 'u' }); })); block(x, z, 0.85, 0.23, yaw, at(x, z), at(x, z) + 0.5); lot(x, z, 1, 0.5, yaw); };
  const [GX, GZ] = [WX + Math.sin(PI / 8) * 20.5, WZ + Math.cos(PI / 8) * 20.5];
  seat(WX - 2.6, WZ + 20.6, 0); lime(GX, GZ, 5.8); seat(GX + 1.4, GZ + 1.6, PI / 8);
  stand(GX, GZ, 0, () => m.as('trim', () => { for (let i = 0; i < 11; i++) { const a = PI * 0.62 + PI / 8 + i * 0.41; m.box(Math.sin(a) * 2.3, 0.10, Math.cos(a) * 2.3, 0.72, 0.34, 0.24, L.RUBBLE, [0x8f8b82, 0xa09c90, 0x84817a][i % 3], { yaw: a, skip: 'd' }); } }));

  /* ---- underfoot: flags in the streets, cobbles in the square, a cart's width of
     them up to the bridge, and grass for the rest ---- */
  floorOf(176, (x, z) => {
    if (z > 78) {                                                    // the way in, which comes down off the rim
      const w = Math.abs(x);
      return w > 8 || z > 172 ? null : { edge: 1 - ramp(3.2, 5.2, w), stone: 1.1 - ramp(2.8, 4.4, w), lay: L.COBBLE, tint: 0x9a958a };
    }
    if (Math.hypot(x - MID[0], z - MID[1]) > ROOM + 3) return null;
    const a = gapTo(STREETS, x, z), b = gapTo(WALKS, x, z), q = squareGap(x, z), porch = Math.max(Math.abs(x) - 5, Math.abs(z - 25) - 4), forge = Math.max(Math.abs(x + 30) - 7, Math.abs(z + 20) - 7);
    let e = Math.max(1 - ramp(-0.3, 1.5, a), 1 - ramp(-0.3, 1.2, b), 1 - ramp(0, 2, q), 1 - ramp(0, 2, porch), 1 - ramp(0, 2, forge));
    if (e < 1) for (const [hx, hz, yaw, w, d, H, sort] of homes) {   // and a step or two of it to each door
      const dx = x - hx, dz = z - hz;
      if (Math.abs(dx) > 9 || Math.abs(dz) > 9) continue;
      const u = Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw) - (sort === 'h' && H ? H.dx : 0)) - (sort === 'h' ? 0.7 : w / 2 - 0.5), v = dx * Math.sin(yaw) + dz * Math.cos(yaw);
      if (v > 0) e = Math.max(e, (1 - ramp(0, 1.2, u)) * (1 - ramp(d / 2 + 3, d / 2 + 5, v)));
    }
    if (e < 1) for (const [lx, lz, yaw] of fronts) {                 // shops stand on the paving, not beside it
      const dx = x - lx, dz = z - lz, u = Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)) - 4.1, v = Math.abs(dx * Math.sin(yaw) + dz * Math.cos(yaw)) - 4.1;
      if (u < 2 && v < 2) e = Math.max(e, (1 - ramp(-0.4, 1.4, u)) * (1 - ramp(-0.4, 1.4, v)));
    }
    if (e <= 0 && Math.min(a, b, q, porch, forge) > 6) return null;
    const cobbled = q < 1.4 || forge < 1;
    return { edge: e, stone: e * 1.35 - 0.12, lay: cobbled ? L.COBBLE : L.FLAG, scale: cobbled ? 2.2 : 3.4, tint: cobbled ? 0x9b968c : a < b ? 0xb0a996 : 0xa8a69c };
  });
}
