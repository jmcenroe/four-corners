/* ============================================================
   TREBON, and what is left of the Mauthen farm.

   A hundred or so low houses of rough board under cedar shingle, in a bowl
   in the hills. Half the town digs iron and the other half grows wheat. The
   streets are packed earth and none of them is straight. Round the square:
   the Church, three storeys of cut stone with a great iron wheel bolted up
   over its doors and an oak in front of it; the town hall, with an open
   cistern on its flat roof; the inn, which is the only plaster and the only
   red tile in the place; and the two shops.

   It is the week after the wedding, and nobody will talk about it. The
   shamble-men put out for harvest are still standing at the doors.

   Both plans are laid by `makeTown` in town.js, which hands over its kit.
   x and z are plan space, in metres, with +z the way out of the town.
   ============================================================ */

import { L } from './masonry.js';
import { DUG } from './world.js';

const PI = Math.PI;
const SHINGLES = [0x8a6a50, 0x7c6350, 0x94765a, 0x74604f, 0x86705c];

const STYLES = {
  board: {
    walls: [[L.PLANK, 0x8c7558], [L.PLANK, 0x7a6650], [L.PLANK, 0x9a8263], [L.PLANK, 0x6f6152], [L.PLANK, 0x867a68]],
    base: [L.RUBBLE, 0x6c6a68], timber: 0x5e4c3a, frame: 'sparse', roof: { lay: L.SLATE, tints: SHINGLES, pitch: 0.92 },
    floors: [1, 1], storey: 2.45, gable: 0.5, shutter: [0x6a5a44, 0x5a6250, 0x75543e], stack: [L.RUBBLE, 0x74716c], lit: 0.7, hood: false, step: 0x7c7872,
  },
  church: {
    walls: [[L.ASHLAR, 0xb4b2aa]], base: [L.ASHLAR, 0xa3a19a], quoin: 0xcac7bc, roof: { lay: L.SLATE, tints: [0x5c6066], pitch: 0.46 },
    floors: [3, 3], storey: 3.9, gable: 1, arch: true, glaze: 1.35, lit: 0.8, step: 0x8f8d86,
  },
  hall: {
    walls: [[L.RUBBLE, 0xa09c92]], base: [L.RUBBLE, 0x8c8880], quoin: 0xb6b2a6, roof: { lay: L.SLATE, tints: [0x6a665e], pitch: 0.3 },
    floors: [2, 2], storey: 3.0, gable: 0, lit: 0.7, shutter: [0x5c4a38], step: 0x8a867e,
  },
  inn: {
    walls: [[L.PLASTER, 0xeadfc6]], base: [L.RUBBLE, 0x8c8880], timber: 0x5a4636, frame: 'sparse', roof: { lay: L.PANTILE, tints: [0xb0583e], pitch: 0.72 },
    floors: [2, 2], storey: 2.85, gable: 0, shutter: [0x5c7050], stack: [L.RUBBLE, 0x8c8880], lit: 1, box: 0.4, hood: false, step: 0x9a907a,
  },
};

const OAK = 0x7d6046, IRON = 0x4a4c50, RUST = 0x8a4c2c, CHAR = 0x2a2522, STRAW = 0xc8a862;

/* The streets, corner by corner, and half the width of each. The first three
   go out to the cart tracks, so their ends are where `TRACKS` in world.js
   begins. */
const STREETS = [
  [2.6, [[0, 12], [3, 23], [-3, 36], [1, 48], [-1, 61]]],
  [2.5, [[-9, 12], [-21, 14.5], [-31, 10], [-42, 3], [-60, 4]]],
  [2.3, [[-9, -6], [-13, -17], [-10, -30], [-18, -40], [-27, -52], [-32, -61]]],
  [2.2, [[10, -9], [14, -21], [20, -31], [21, -44], [29, -56]]],
  [2.2, [[11, -9], [24, -12.5], [36, -5], [46, -8], [56, -5]]],
  [2.2, [[11, 14.5], [21, 17], [30, 25], [37, 36], [44, 48], [50, 56]]],
  [1.8, [[-42, 3], [-45, -14], [-36, -27], [-18, -40]]],
  [1.8, [[-18, -40], [-2, -43], [21, -44]]],
  [1.8, [[21, -44], [37, -33], [42, -18], [36, -5]]],
  [1.8, [[36, -5], [42, 10], [30, 25]]],
  [1.8, [[30, 25], [15, 37], [-3, 36]]],
  [1.8, [[-3, 36], [-19, 34], [-31, 24], [-31, 10]]],
  [1.8, [[-42, 3], [-49, 18], [-45, 32], [-31, 41], [-19, 34]]],
  [1.7, [[-31, 41], [-38, 51], [-52, 54]]],
];

/** How far a place is from the nearest piece of street, less its half width. */
function streetGap(x, z) {
  let best = 99;
  for (const [half, line] of STREETS) for (let i = 0; i + 1 < line.length; i++) {
    const [ax, az] = line[i], dx = line[i + 1][0] - ax, dz = line[i + 1][1] - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t) - half);
  }
  return best;
}
/* The square is wider than it is deep and has no straight side. */
const squareGap = (x, z) => (Math.hypot(x / 14.5, (z - 3) / 12.5) - 1) * 12.5 + Math.sin(x * 0.4) * 0.6;

/* ============================================================
   The town
   ============================================================ */
export function trebonPlan(K) {
  const { m, at, stand, house, block, frail, some, span, pick, mix, clear, fits, light, lantern, lamp, barrel, crate, sack, logs, cart, trough, bench,
    shopfront, clutter, opens, wheel, archStones, floorOf, ramp, chimney } = K;
  const S = STYLES, lots = [];                 // what stands where, as turned boxes: [x, z, half wide, half deep, yaw]
  const lot = (x, z, hw, hd, yaw = 0) => lots.push([x, z, hw, hd, yaw]);
  /* Two turned boxes clear of each other by `gap`? */
  const apart = (a, b, gap) => {
    for (const [p, q] of [[a, b], [b, a]]) {
      const c = Math.cos(p[4]), s = Math.sin(p[4]), dx = q[0] - p[0], dz = q[1] - p[1], t = q[4] - p[4], C = Math.abs(Math.cos(t)), N = Math.abs(Math.sin(t));
      if (Math.abs(dx * c - dz * s) > p[2] + q[2] * C + q[3] * N + gap) return true;
      if (Math.abs(dx * s + dz * c) > p[3] + q[2] * N + q[3] * C + gap) return true;
    }
    return false;
  };

  /* ---- the Church ---- */
  const CZ = -20.5, CD = 16, CW = 11.5, front = CZ + CD / 2;
  house(0, CZ, 0, CW, CD, S.church, { floors: 3, back: 'open', bare: 1.75, doorX: 0, stack: false, verge: 0.3, extra: ({ eave }) => {
    m.at(0, 0, CD / 2, 0, () => {
      // a pair of doors in a deep stone frame
      m.box(0, 1.55, 0.14, 2.7, 3.3, 0.16, L.PLANK, 0x5a4230, { skip: 'bd' });
      m.box(0, 1.55, 0.23, 0.05, 3.3, 0.03, L.IRON, 0x201c1a, { skip: 'bd' });
      for (const q of [-1, 1]) {
        m.box(q * 1.62, 1.55, 0.2, 0.56, 3.3, 0.5, L.ASHLAR, 0xd0cdc2, { skip: 'bd' });
        for (const y of [0.6, 1.7, 2.8]) m.box(q * 0.68, y, 0.25, 1.1, 0.12, 0.05, L.IRON, IRON, { skip: 'b' });
        m.turned(q * 0.2, 1.42, 0.27, [[0.1, -0.03], [0.1, 0.03]], 8, L.IRON, IRON, { lid: L.IRON });
      }
      const n = 8, R = 1.35, P = a => [Math.cos(a) * R, 3.2 + Math.sin(a) * R, 0.22];
      for (let i = 0; i < n; i++) m.quad([0, 3.2, 0.22], P(PI * i / n), P(PI * (i + 1) / n), [0, 3.2, 0.22], L.PLANK, 0x4e3a2c, { sh: 0.85 });
      archStones(0, 3.2, 1.35, L.ASHLAR, 0xd0cdc2, 9, 0.5, 0.4);
      for (let i = 0; i < 3; i++) m.box(0, 0.02 - i * 0.17, 0.75 + i * 0.36, 5.4 + i * 0.9, 0.18, 1.5, L.FLAG, 0x9c9a92, { skip: 'bd' });
      /* The wheel: ten feet of cold iron with six spokes, held off the wall by
         a bolt at the end of each. */
      const y = 7.6;
      wheel(0, y, 0.40, 1.55); wheel(0, y, 0.3, 1.5);
      m.turned(0, y, 0.26, [[0.3, 0], [0.3, 0.01]], 6, L.IRON, 0x54565c);
      m.box(0, y, 0.36, 0.5, 0.5, 0.22, L.IRON, 0x5a5c62, { lean: 0.4 });
      for (let k = 0; k < 6; k++) { const a = k * PI / 3 + PI / 2; m.box(Math.cos(a) * 1.44, y + Math.sin(a) * 1.44, 0.17, 0.14, 0.14, 0.4, L.IRON, 0x3c3e42, { skip: 'b' }); }
      // ledges under the windows that a man could sit on, and the light of candles
      for (const f of [1, 2]) for (const q of [-1, 1]) m.box(q * 4.4, 3.9 * (f === 1 ? 1.06 : 2.03) + 0.72, 0.3, 2.3, 0.2, 0.7, L.ASHLAR, 0xc6c3b8, { skip: 'b' });
      m.box(0, eave + 0.05, 0.1, CW + 0.5, 0.34, 0.4, L.ASHLAR, 0xc6c3b8, { skip: 'b' });
      for (const q of [-1, 1]) lantern(q * 2.35, 2.5, 0.55, true);
    });
    for (const q of [-1, 1]) for (let i = 0; i < 4; i++) {              // buttresses down the sides
      const z = (i - 1.5) * 4.6;
      m.box(q * (CW / 2 + 0.42), 3.4, z, 0.85, 7.2, 0.8, L.ASHLAR, 0xa9a79f, { foot: 0.7 });
      m.box(q * (CW / 2 + 0.36), 7.1, z, 0.95, 0.24, 0.95, L.ASHLAR, 0xc6c3b8, { lean: -q * 0.45 });
    }
  } });
  for (const q of [-1, 1]) block(q * (CW / 2 + 0.42), CZ, 0.45, 7.4, 0, at(0, CZ) - 1, at(0, CZ) + 7);
  block(0, front + 0.25, 1.95, 0.3, 0, at(0, front) - 1, at(0, front) + 4);
  lot(0, CZ, CW / 2 + 1.1, CD / 2 + 0.6);
  light(0, at(0, front + 2) + 3, front + 1.6, 1.9, 30);

  /* The oak before the doors. It was here first. Set to one side of them, so
     that whoever comes in by the south street sees the wheel. */
  const OX = 7.6, OZ = -6.2;
  stand(OX, OZ, 0.4, () => {
    m.turned(0, 0, 0, [[1.25, -0.8], [0.95, 0.15], [0.68, 1.1], [0.62, 2.8], [0.7, 3.6], [0.4, 4.4]], 11, L.BEAM, 0x6a5a48, { sh: [0.6, 0.75, 1, 0.95, 0.8, 0.7] });
    for (let i = 0; i < 6; i++) {                                    // boughs
      const a = i * PI / 3 + span(-0.2, 0.2), r = span(2.2, 3.1), y0 = span(2.7, 3.6), y1 = y0 + span(1.4, 2.6);
      m.at(Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3, a - PI / 2, () => { m.brace(0, y0, r, y1, -0.14, 0.3, 0.28, L.BEAM, 0x66563f, 0.8); m.at(0, 0, 0, PI, () => m.brace(0, y0, -r, y1, -0.14, 0.3, 0.28, L.BEAM, 0x66563f, 0.75)); });
    }
    const n = 150, foot = 3.3, tall = 10.6;
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n, a = i * 2.4, r = 5.0 * Math.pow(Math.sin(PI * (0.14 + f * 0.8)), 0.6) * span(0.55, 1), y = foot + f * (tall - foot) + span(-0.4, 0.4);
      const out = [Math.sin(a), 0.1 + f, Math.cos(a)];
      for (let k = 0; k < 2; k++) m.card(Math.sin(a + k * 0.3) * (r - k * 0.9), y - k * 0.3, Math.cos(a + k * 0.3) * (r - k * 0.9), 2.0, 1.7, a + span(-0.5, 0.5) + k * 1.1, span(-0.1, 0.3), mix(0x4f7034, 0x7c9648, span(0, 1)), (0.55 + f * 0.48) * (k ? 0.78 : 1), out);
    }
  });
  block(OX, OZ, 0.78, 0.78, 0.4, at(OX, OZ) - 1, at(OX, OZ) + 4.4);
  lot(OX, OZ, 1.4, 1.4);

  /* ---- the town hall: a flat roof with the town's water standing on it ---- */
  const HX = 21.5, HZ = 0.2;
  house(HX, HZ, -PI / 2, 10.5, 9, S.hall, { floors: 2, flat: true, back: 'open', doorX: 0, stack: false, extra: ({ eave }) => {
    m.at(0, eave + 1.3, -0.4, 0, () => {
      for (const a of [-1, 0, 1]) for (const b of [-1, 1]) m.box(a * 2.2, -0.65, b * 2, 0.26, 1.4, 0.26, L.BEAM, 0x5e4c3a, { skip: 'd' });
      const W = 5.2, D = 4.6, H = 1.7;                               // the cistern, on bearers
      for (const q of [-1.8, 0, 1.8]) m.box(q, 0.14, 0, 0.26, 0.3, D + 0.4, L.BEAM, 0x5e4c3a);
      for (const q of [-1, 1]) { m.box(0, 0.3 + H / 2, q * D / 2, W, H, 0.12, L.PLANK, 0x7c6a54, { foot: 0.6 }); m.box(q * W / 2, 0.3 + H / 2, 0, 0.12, H, D, L.PLANK, 0x7c6a54, { foot: 0.6 }); }
      for (const a of [-1, 1]) for (const b of [-1, 1]) m.box(a * W / 2, 0.35 + H / 2, b * D / 2, 0.24, H + 0.2, 0.24, L.BEAM, 0x5e4c3a);
      m.as('trim', () => { for (const y of [0.7, 1.6]) for (const q of [-1, 1]) { m.box(0, y, q * (D / 2 + 0.08), W + 0.2, 0.1, 0.05, L.IRON, 0x5a4638); m.box(q * (W / 2 + 0.08), y, 0, 0.05, 0.1, D + 0.2, L.IRON, 0x5a4638); } });
      m.quad([-W / 2, H, D / 2], [W / 2, H, D / 2], [W / 2, H, -D / 2], [-W / 2, H, -D / 2], L.IRON, 0x4c6266);
    });
    m.as('trim', () => {
      // a ladder up the side, and pipes down two corners to the butts
      m.at(5.25, 0, 1.6, PI / 2, () => { for (const q of [-1, 1]) m.box(q * 0.24, eave / 2 + 0.75, 0.2, 0.07, eave + 1.9, 0.07, L.BEAM, OAK); for (let y = 0.3; y < eave + 1.5; y += 0.34) m.box(0, y, 0.2, 0.46, 0.05, 0.05, L.BEAM, OAK); });
      for (const q of [-1, 1]) { m.turned(q * 4.75, 0.9, 4.62, [[0.08, 0], [0.08, eave - 0.7]], 6, L.IRON, 0x5a4a40); m.box(q * 4.75, eave + 0.1, 4.45, 0.3, 0.24, 0.5, L.IRON, 0x5a4a40); }
      m.box(0, 2.86, 4.58, 2.4, 0.5, 0.08, L.PLANK, 0x6a4f38); m.box(0, 2.86, 4.63, 0.5, 0.08, 0.04, L.IRON, IRON); m.box(0, 2.86, 4.63, 0.08, 0.36, 0.04, L.IRON, IRON);
    });
    for (const q of [-1, 1]) barrel(q * 4.75, 4.95, 1.0);
    lantern(-1.0, 2.1, 4.85, true);
  } });
  for (const q of [-1, 1]) block(HX - 4.95, HZ + q * 4.75, 0.36, 0.36, 0, at(HX - 5, HZ) - 0.2, at(HX - 5, HZ) + 1);
  lot(HX, HZ, 5.3, 5.8);
  light(HX - 5.6, at(HX - 5.6, HZ) + 2.6, HZ, 1.2, 20);

  /* ---- the inn: plaster, red tile, and a post for the horses ---- */
  const IX = -21, IZ = 3;
  house(IX, IZ, PI / 2, 12.5, 8, S.inn, { floors: 2, oneWall: true, back: 'open', gable: false, doorX: 0, hip: 1.6, extra: () => {
    m.at(0, 0, 4, 0, () => {
      for (const q of [-1, 1]) lantern(q * 0.95, 1.95, 0.3, true);
      m.as('trim', () => {
        m.box(0, 0.02, 0.6, 2.4, 0.16, 1.1, L.FLAG, 0x8c8880);
        // the board, with a pick and a wheatsheaf crossed on it: both halves of the custom
        m.box(4.2, 4.0, 0.8, 0.09, 0.09, 1.6, L.IRON, IRON); m.box(4.2, 3.6, 0.45, 0.05, 0.05, 1.0, L.IRON, IRON, { tip: 0.8 });
        m.box(4.2, 3.4, 1.0, 0.08, 0.95, 0.95, L.PLANK, 0x54604c);
        for (const e of [-1, 1]) m.box(4.2, 3.4, 1.0, 0.12, 0.74, 0.07, L.PLASTER, e > 0 ? 0xd8b868 : 0xb8bcc0, { tip: e * 0.7 });
        m.box(4.2, 3.66, 0.78, 0.13, 0.08, 0.36, L.PLASTER, 0xb8bcc0, { tip: 0.5 });
      });
    });
  } });
  lot(IX, IZ, 4.4, 6.6);
  opens(IX + 4.3, IZ, PI / 2, 'trebon', 'THE TREBON INN');
  light(IX + 5.2, at(IX + 5, IZ) + 2.6, IZ, 1.6, 26);
  /* A rail between two posts, and a trough beside it. */
  const rail = (x, z, yaw, len) => {
    stand(x, z, yaw, () => { for (const q of [-1, 1]) m.box(q * len / 2, 0.45, 0, 0.17, 1.4, 0.17, L.BEAM, 0x66503a); m.box(0, 0.98, 0, len + 0.3, 0.12, 0.12, L.BEAM, 0x7a6048); });
    block(x, z, len / 2 + 0.1, 0.1, yaw, at(x, z), at(x, z) + 1.1);
  };
  rail(-14.6, 7.6, PI / 2, 2.8); trough(-14.8, -1.6, PI / 2, 0x7c7a76);
  lot(-14.7, 3, 1.0, 7);

  /* ---- the two shops, across from the inn ---- */
  const wood = { ...S.board, storey: 2.7 };
  shopfront(22, 11.2, -PI / 2, 'provisioner', wood, { floors: 1, gable: true }); lot(20.4, 11.2, 5, 4);
  shopfront(-9.5, 23.6, PI, 'smith', { ...wood, base: [L.RUBBLE, 0x6c6a68] }, { floors: 1, wall: [L.RUBBLE, 0x7a7874], gable: false }); lot(-9.5, 22, 4, 5);

  /* ---- the square: wood stacked for the harvest fire, and nobody has lit it ---- */
  const FX = -6.5, FZ = 7;
  stand(FX, FZ, 0, () => {
    for (let k = 0; k < 15; k++) {
      const a = k * PI * 2 / 15 + span(-0.1, 0.1), h = span(3.0, 4.2), r = span(1.25, 1.6), t = pick([0x8a7058, 0x74604c, 0x9a8468]);
      m.at(Math.sin(a) * r * 0.55, 0, Math.cos(a) * r * 0.55, a, () => m.box(0, h / 2 - 0.1, 0, span(0.14, 0.22), h, 0.16, L.BEAM, t, { tip: -Math.atan2(r * 1.05, h) }));
    }
    m.turned(0, 0, 0, [[1.25, -0.2], [1.2, 0.35], [0.8, 1.2], [0.25, 1.9]], 10, L.THATCH, 0xb0935a, { sh: [0.5, 0.7, 0.85, 0.9] });
  });
  block(FX, FZ, 1.35, 1.35, 0, at(FX, FZ), at(FX, FZ) + 3); lot(FX, FZ, 2, 2);
  for (const [x, z, y] of [[4.8, 9.6, -0.5], [-8.6, 0.6, 2.2]]) if (clear(x, z, 0.9)) bench(x, z, y);
  if (clear(7.2, 3.6, 1.4)) cart(7.2, 3.6, 0.7);
  for (const [x, z, y] of [[-8.2, -4.2, 0.8], [11.6, 6.0, -1.2]]) if (clear(x, z, 0.5)) lamp(x, z, y);

  /* A shamble-man: straw on a stake in somebody's old trousers and a straw
     hat, set up at a door in harvest to keep worse things from it. */
  const shamble = (x, z, yaw) => frail('shamble', () => {
    stand(x, z, yaw, () => {
      const lean = span(-0.08, 0.08), arms = span(-0.25, 0.25), cloth = pick([0x8a7a5c, 0x75684e, 0x6a6658, 0x94815c]);
      m.box(0, 0.85, -0.05, 0.08, 2.1, 0.08, L.BEAM, 0x6a563e, { lean });
      for (const q of [-1, 1]) m.turned(q * 0.13, 0.12, 0, [[0.09, 0], [0.12, 0.35], [0.14, 0.75]], 7, L.CLOTH, cloth, { sh: [0.7, 0.9, 1] });
      m.turned(0, 0.8, 0, [[0.24, 0], [0.25, 0.2], [0.17, 0.32], [0.27, 0.7], [0.2, 0.86], [0.09, 0.92]], 9, L.THATCH, STRAW, { sh: [0.7, 0.85, 0.7, 1, 1, 0.8] });
      m.box(0, 1.5, 0, 1.45, 0.14, 0.14, L.THATCH, STRAW, { lean: arms }); m.box(0, 1.5, 0, 1.0, 0.2, 0.2, L.THATCH, 0xb89a58, { lean: arms });
      m.as('fine', () => { for (const q of [-1, 1]) m.box(q * 0.78, 1.5 + q * 0.78 * Math.tan(arms), 0, 0.22, 0.24, 0.05, L.THATCH, 0xd6b870, { lean: arms }); m.box(0, 1.1, 0.02, 0.4, 0.06, 0.42, L.CLOTH, 0x5a4a36); });
      m.turned(0, 1.72, 0.02, [[0.1, 0], [0.15, 0.12], [0.13, 0.28]], 8, L.CLOTH, 0xb09a70, { lid: L.CLOTH });
      m.turned(0, 1.93, 0.02, [[0.36, 0], [0.34, 0.03], [0.17, 0.06], [0.13, 0.22], [0.02, 0.25]], 10, L.THATCH, 0xd8bc74, { sh: [0.5, 1, 1, 1, 1] });
    });
    block(x, z, 0.26, 0.2, yaw, at(x, z), at(x, z) + 1.8);
  });

  /* ---- the houses. Each street is walked down both sides, and a house goes
     up wherever there is room for one, near enough square to it ---- */
  const homes = [];
  const place = (x, z, yaw, w, d, o = {}) => {
    const c = Math.cos(yaw), s = Math.sin(yaw), box = [x, z, w / 2, d / 2, yaw];
    for (const a of [-0.5, 0, 0.5]) for (const b of [-0.5, 0, 0.5]) {
      const px = x + a * w * c + b * d * s, pz = z - a * w * s + b * d * c;
      if (Math.max(Math.abs(px), Math.abs(pz)) > 60 || Math.hypot(px, pz) > 74) return null;
      if (streetGap(px, pz) < 0.55 || squareGap(px, pz) < 0.5) return null;
    }
    if (!lots.every(q => apart(box, q, 1.05)) || !fits(x, z, Math.max(w, d) / 2 + 0.6, Math.max(w, d) / 2 + 0.6)) return null;
    lot(...box);
    const H = house(x, z, yaw, w, d, S.board, { back: 'open', verge: 0.24, ...o });
    homes.push([x, z, yaw, w, d, H]);
    return H;
  };
  const line = (half, pts, from) => {
    for (const side of [1, -1]) {
      let need = from;
      for (let i = 0; i + 1 < pts.length; i++) {
        const [ax, az] = pts[i], dx = pts[i + 1][0] - ax, dz = pts[i + 1][1] - az, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len;
        while (need < len) {
          const w = span(5.4, 7.6), d = span(4.5, 5.6), nx = -uz * side, nz = ux * side, back = half + span(0.9, 1.7) + d / 2;
          const x = ax + ux * need + nx * back, z = az + uz * need + nz * back, yaw = Math.atan2(-nx, -nz) + span(-0.12, 0.12);
          const tall = some(0.07);
          need += place(x, z, yaw, w, d, tall ? { floors: 2 } : {}) ? w / 2 + 3.6 : 1.3;
        }
        need = Math.max(0, need - len);
      }
    }
  };
  STREETS.forEach(([half, pts], i) => line(half, pts, i < 6 ? 2 : 4));
  /* And behind them the lanes go on: sheds and cots with their backs to things. */
  for (let i = 0; i < 260; i++) {
    const x = span(-56, 56), z = span(-56, 56), gap = streetGap(x, z);
    if (gap > 6 && gap < 17) place(x, z, span(-PI, PI), span(4, 5.2), span(3.6, 4.4), { stack: some(0.5) ? undefined : false });
  }

  homes.forEach(([x, z, yaw, w, d, H], i) => {
    const c = Math.cos(yaw), s = Math.sin(yaw), q = H.dx > 0 ? 1 : -1, near = streetGap(x, z) < 6;
    if (near && i % 3 === 0) {                                       // at the door, on the side the latch is
      const a = H.dx - q * 1.25, b = d / 2 + 0.62, sx = x + a * c + b * s, sz = z - a * s + b * c;
      if (clear(sx, sz, 0.3)) shamble(sx, sz, yaw + span(-0.3, 0.3));
    } else if (some(0.6)) clutter(x, z, yaw, w, d, H, ['logs', 'barrel', 'logs', 'crate', 'sack', 'bench']);
  });

  /* What a mining town leaves lying about: ore in tubs, and dark spoil. */
  for (const [x, z, y] of [[-24.5, -33, 0.5], [27.5, -38, -0.7], [48, 2, 1.4], [-52, -6, 0.2]]) {
    if (!lots.every(q => apart([x, z, 2.2, 1.6, y], q, 0.2)) || !clear(x, z, 2)) continue;
    lot(x, z, 2.2, 1.6, y);
    stand(x, z, y, () => {
      m.turned(-0.9, 0, 0, [[1.25, -0.3], [0.9, 0.5], [0.3, 1.0], [0.05, 1.08]], 9, L.RUBBLE, 0x5a4a44, { sh: [0.6, 0.9, 1, 1] });
      m.box(1.2, 0.62, 0, 1.0, 0.7, 1.4, L.PLANK, 0x6a5644); m.box(1.2, 0.98, 0, 0.9, 0.16, 1.3, L.RUBBLE, 0x6a4a40, { skip: 'd' });
      for (const e of [-1, 1]) for (const f of [-1, 1]) m.at(1.2 + e * 0.55, 0.22, f * 0.42, e * PI / 2, () => m.box(0, 0, 0, 0.34, 0.34, 0.08, L.IRON, 0x5a4438, { lean: 0.6 }));
    });
    block(x, z, 1.9, 0.9, y, at(x, z) - 0.2, at(x, z) + 1);
  }

  floorOf(72, (x, z) => {
    const gap = streetGap(x, z);
    let e = Math.max(1 - ramp(-0.2, 2.4, gap), 1 - ramp(0.5, 5, squareGap(x, z)), 0.5 * (1 - ramp(5, 9, gap)) * ramp(-0.5, 0.6, Math.sin(x * 0.27 + z * 0.11) + Math.sin(z * 0.33 - x * 0.09)));
    if (e < 1) {                                                     // and the trodden ground before each door
      for (const [hx, hz, yaw, w, d] of homes) {
        const dx = x - hx, dz = z - hz;
        if (Math.abs(dx) > 7 || Math.abs(dz) > 7) continue;
        const a = Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)) - w / 2, b = dx * Math.sin(yaw) + dz * Math.cos(yaw);
        if (b > -d / 2 - 1) e = Math.max(e, (1 - ramp(0, 1.8, a)) * (1 - ramp(d / 2 + 1.6, d / 2 + 3.4, b)) * 0.8);
      }
    }
    if (e <= 0 && (Math.max(Math.abs(x), Math.abs(z)) > 63 || gap > 9)) return null;
    return { edge: e, stone: -1, lay: L.EARTH, tint: mix(0xb0946c, 0x8c7352, 0.5 + 0.5 * Math.sin(x * 0.31 + Math.sin(z * 0.23) * 2)) };
  });
}

/* ============================================================
   The farm

   A good stone house on a hill people had sense enough to leave alone. Every
   window is out and soot climbs the wall over each, but the roof only went
   where the chimney comes through. What did not burn has rotted, as though
   it had been left a hundred years, and what was iron is rust.
   ============================================================ */
export function farmPlan(K) {
  const { m, at, stand, block, some, span, pick, mix, floorOf, ramp } = K;
  const HX = 3.5, HZ = -4, W = 12, D = 7.4, LOW = 2.9, UP = 2.6, GREY = 0x9c9e9e, PALE = 0xb8bab6, WALL = 0xb5aa90;
  /* A wall with holes in it, given as a sheet that need not be flat. `bend`
     says where a point on it has got to. Soot goes up from every hole. */
  const burnt = (w, h, holes, lay, tint, bend = (x, y) => [x, y, 0]) => {
    const cut = (len, from, edges) => { const n = Math.max(1, Math.round(len / 0.75)), q = [...edges]; for (let i = 0; i <= n; i++) q.push(from + len * i / n); return [...new Set(q.map(v => +v.toFixed(3)))].sort((a, b) => a - b).filter((v, i, a) => !i || v - a[i - 1] > 0.02); };
    const X = cut(w, -w / 2, holes.flatMap(o => [o.x - o.w / 2, o.x + o.w / 2])), Y = cut(h, 0, holes.flatMap(o => [o.y, o.y + o.h]));
    const soot = (x, y) => {
      let k = y < 0.3 ? 0.75 : 1;
      for (const o of holes) { const up = y - o.y - o.h * 0.5, side = Math.max(0, Math.abs(x - o.x) - o.w * 0.42); if (up > -0.4) k = Math.min(k, 0.2 + 0.8 * Math.min(1, Math.hypot(Math.max(0, up - o.h * 0.5) / 2.1, side / 0.55))); }
      return k;
    };
    for (let i = 0; i + 1 < X.length; i++) for (let j = 0; j + 1 < Y.length; j++) {
      const a = X[i], b = X[i + 1], c = Y[j], d = Y[j + 1], mx = (a + b) / 2, my = (c + d) / 2;
      if (holes.some(o => Math.abs(mx - o.x) < o.w / 2 && my > o.y && my < o.y + o.h)) continue;
      m.quad(bend(a, c), bend(b, c), bend(b, d), bend(a, d), lay, tint, { u0: m.u + a, v0: m.v + c, sh: [soot(a, c), soot(b, c), soot(b, d), soot(a, d)] });
    }
    for (const o of holes) {                                         // how thick it is, and the dark behind
      const p = [[o.x - o.w / 2, o.y], [o.x + o.w / 2, o.y], [o.x + o.w / 2, o.y + o.h], [o.x - o.w / 2, o.y + o.h]], F = p.map(q => bend(...q)), B = F.map(q => [q[0], q[1], q[2] - 0.42]);
      for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; m.quad(F[k], F[n], B[n], B[k], lay, tint, { sh: 0.3 }); }
      m.quad(B[0], B[1], B[2], B[3], L.EARTH, 0x171412, { sh: 0.5 });
    }
  };
  stand(HX, HZ, 0, () => {
    m.box(0, -1.3, 0, W + 0.3, 2.9, D + 0.3, L.ASHLAR, 0x84868a, { skip: 'd', foot: 0.7, head: 0.85 });
    const win = (x, y = 0.95, w = 1.05, h = 1.15) => ({ x, y, w, h });
    const sides = [[0, D / 2, 0, W, [win(-4.2), { x: -0.6, y: 0.1, w: 1.35, h: 2.1 }, win(2.4), win(4.6)], [win(-3.6, 0.7), win(-0.4, 0.7), win(3.4, 0.7)]],
      [0, -D / 2, PI, W, [win(-3), win(2.8)], [win(-2.4, 0.7), win(3, 0.7)]],
      [-W / 2, 0, -PI / 2, D, [win(1)], [win(-1, 0.7)]], [W / 2, 0, PI / 2, D, [win(-1.4)], [win(1.2, 0.7)]]];
    for (const [x, z, yaw, len, low, up] of sides) m.at(x, 0, z, yaw, () => {
      burnt(len, LOW, low, L.ASHLAR, GREY);
      /* The floor above has let go of the middle of each wall, so the plaster
         hangs in toward the room and its top edge has come down. */
      const sag = (u, y) => { const f = Math.cos(PI * u / len), t = y / UP; return [u * (1 - 0.03 * t), LOW + y - 0.42 * f * t * t, -0.75 * f * t * t - 0.12 * t]; };
      burnt(len, UP, up, L.PLASTER, WALL, sag);
      m.box(0, LOW, 0.03, len + 0.12, 0.2, 0.16, L.ASHLAR, PALE, { skip: 'b', head: 0.7 });
      m.as('trim', () => {
        for (const e of [-1, 1]) for (let i = 0; i < 13; i++) { const l = i & 1 ? 0.6 : 0.36, y = (i + 0.5) * (LOW + UP) / 13; m.box(e * (len / 2 - l / 2 + 0.05), y, 0.02, l, 0.39, 0.1, L.ASHLAR, PALE, { skip: 'b', head: 0.8 + (i % 3) * 0.08 }); }
        for (let i = 0; i < Math.round(len / 1.5); i++) { const u = (i + 0.5) * 1.5 - len / 2; if (up.some(o => Math.abs(o.x - u) < 0.62)) continue; const a = sag(u, 0.05), b = sag(u, UP * 0.55); m.box(a[0], (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 + 0.04, 0.17, UP * 0.6, 0.12, L.BEAM, 0x4a4038, { tip: -0.09 }); }
        for (const o of low) if (o.h < 2) { m.box(o.x, o.y - 0.08, 0.1, o.w + 0.4, 0.15, 0.3, L.ASHLAR, PALE, { skip: 'b' }); if (some(0.6)) m.box(o.x + span(-0.3, 0.3), o.y + span(0.2, 0.7), -0.1, 0.08, o.h * 0.9, 0.06, L.BEAM, CHAR, { lean: span(-0.7, 0.7) }); }
      });
    });
    /* The roof, on a net that has gone down in the middle, with the squares
       round the chimney burnt out of it. */
    const nx = 14, nk = 6, E = LOW + UP, RISE = 3.3, CX = 2.9, over = 0.45;
    const P = (i, k, sg) => { const u = (i / nx - 0.5) * (W + 0.7), f = k / nk, mid = Math.cos(PI * u / (W + 0.7)); return [u, E + RISE * (1 - f) - 0.55 * mid * (1 - f * 0.4) - (f === 1 ? 0.16 : 0) + Math.sin(i * 2.1 + k * 1.7) * 0.05, sg * f * (D / 2 + over - 0.3 * mid)]; };
    const gone = (i, k, sg) => { const u = ((i + 0.5) / nx - 0.5) * (W + 0.7), z = sg * (k + 0.5) / nk * D / 2; return Math.hypot(u - CX, (z + 0.5) * 0.9) < 1.75 + Math.sin(i * 5 + k * 3) * 0.35; };
    for (const sg of [1, -1]) for (let i = 0; i < nx; i++) for (let k = 0; k < nk; k++) {
      if (gone(i, k, sg)) continue;
      const a = P(i, k + 1, sg), b = P(i + 1, k + 1, sg), c = P(i + 1, k, sg), d = P(i, k, sg), q = sg > 0 ? [a, b, c, d] : [b, a, d, c];
      const close = Math.hypot(((i + 0.5) / nx - 0.5) * W - CX, sg * (k + 0.5) / nk * D / 2) < 3 ? 0.42 : 1, t = mix(0x7a6250, 0x5e5044, ((i * 7 + k * 5) % 5) / 5);
      m.quad(...q, L.SLATE, t, { sh: close, u0: i * 0.9, v0: -k * 0.8 });
      const lo = q.map(p => [p[0], p[1] - 0.12, p[2]]); m.quad(lo[1], lo[0], lo[3], lo[2], L.PLANK, 0x2c2622, { sh: 0.6 });
      if (k === nk - 1) m.quad(lo[0], lo[1], q[1], q[0], L.SLATE, t, { sh: 0.5 });
    }
    m.quad([-W / 2, E - 0.7, D / 2 - 0.7], [W / 2, E - 0.7, D / 2 - 0.7], [W / 2, E - 0.7, -D / 2 + 0.7], [-W / 2, E - 0.7, -D / 2 + 0.7], L.EARTH, 0x1c1816, { sh: 0.6 });
    for (let i = 0; i < 5; i++) { const u = CX - 1.8 + i * 0.9; for (const sg of [1, -1]) if ((i + (sg > 0 ? 1 : 0)) % 4) m.at(u, 0, 0, sg > 0 ? -PI / 2 : PI / 2, () => m.brace(0.3, E + RISE - 0.95, 3.4, E + 0.1, -0.06, 0.16, 0.12, L.BEAM, CHAR)); }
    for (const e of [-1, 1]) m.at(e * W / 2, 0, 0, e * PI / 2, () => { const a = E - 0.05; m.quad([-D / 2, a, -0.1], [D / 2, a, -0.1], [0, E + RISE - 0.1, -0.05], [0, E + RISE - 0.1, -0.05], L.PLASTER, WALL, { sh: [0.8, 0.8, 0.45, 0.45] }); for (const q of [-1, 1]) m.brace(q * D * 0.22, a, q * D * 0.12, E + RISE * 0.45, -0.08, 0.15, 0.06, L.BEAM, 0x4a4038); });
    m.box(CX, E + 1.4, -0.3, 1.1, 5.4, 0.95, L.ASHLAR, 0x74726e, { skip: 'd', head: 0.35, foot: 0.8 });
    m.box(CX, E + 4.0, -0.3, 1.25, 0.2, 1.1, L.ASHLAR, 0x5c5a56);
    // what was the door, and a bench gone to punk
    m.box(-0.2, 0.12, 4.9, 1.2, 0.06, 2.0, L.PLANK, 0x3a3029, { yaw: 0.5, tip: 0.05 });
    m.box(-4.2, 0.2, 4.35, 1.7, 0.08, 0.36, L.PLANK, 0x5a5044, { lean: 0.22 });
  });
  const g0 = at(HX, HZ);
  block(HX, HZ, W / 2 + 0.2, D / 2 + 0.2, 0, g0 - 1, g0 + LOW + UP + 1.5);

  /* The barn has come down flat, one end of it still propped on the other. */
  const BX = -13, BZ = -6, by = 0.35;
  stand(BX, BZ, by, () => {
    m.turned(0, 0, 0, [[4.4, -0.5], [3.6, 0.5], [2.1, 1.15], [0.4, 1.4]], 9, L.THATCH, 0x5e5240, { sh: [0.5, 0.7, 0.8, 0.8] });
    const sheet = (x, y, z, w, d, yaw, tip, lean, lay, t) => m.box(x, y, z, w, 0.12, d, lay, t, { yaw, tip, lean, head: 0.9, foot: 0.4 });
    sheet(-1.2, 1.35, 0.8, 5.6, 3.6, 0.1, 0.42, 0.08, L.SLATE, 0x6a5848); sheet(1.6, 1.5, -1.0, 5.0, 3.4, -0.35, -0.5, -0.12, L.SLATE, 0x5c4e42);
    sheet(3.2, 0.7, 2.2, 3.2, 2.4, 0.6, 0.2, 0.3, L.PLANK, 0x54483c); sheet(-3.6, 0.6, -2.4, 3.0, 2.6, -0.2, -0.2, -0.24, L.PLANK, 0x4a4036);
    m.at(-4.4, 0, 0, -PI / 2 + 0.05, () => { for (let i = 0; i < 9; i++) { const h = [1.1, 2.4, 2.9, 3.6, 2.2, 4.1, 3.1, 1.6, 0.8][i]; m.box((i - 4) * 0.62, h / 2 - 0.2, 0, 0.56, h, 0.07, L.PLANK, mix(0x5e5246, CHAR, (i % 4) / 4), { lean: span(-0.05, 0.05), tip: -0.12 }); } });
    for (let i = 0; i < 13; i++) m.box(span(-3.8, 3.8), span(0.5, 1.9), span(-2.6, 2.6), span(2.2, 4.4), 0.2, 0.2, L.BEAM, some(0.6) ? CHAR : 0x4a3e34, { yaw: span(-PI, PI), lean: span(-0.5, 0.5) });
  });
  block(BX, BZ, 4.1, 2.7, by, at(BX, BZ) - 1, at(BX, BZ) + 1.7);
  block(BX - Math.cos(by) * 4.4, BZ + Math.sin(by) * 4.4, 0.25, 2.7, by, at(BX, BZ) - 1, at(BX, BZ) + 3);

  /* The windmill: a stub of a tower, three arms, and most of the slats gone. */
  const MX = 15.5, MZ = -13, my = 0.55, HUB = 8.0;
  stand(MX, MZ, my, () => {
    m.turned(0, 0, 0, [[2.5, -1.5], [2.35, 0.2], [2.0, 3.4]], 12, L.RUBBLE, 0x7c7a76, { sh: [0.6, 0.85, 0.8] });
    m.turned(0, 3.3, 0, [[2.05, 0], [1.75, 2.6], [1.5, 4.6]], 8, L.PLANK, 0x4c423a, { sh: [0.6, 0.7, 0.45] });
    m.turned(0, 7.8, 0, [[1.75, 0], [1.5, 0.5], [0.8, 1.3], [0.05, 1.6]], 8, L.SLATE, 0x4e443c, { sh: [0.4, 0.8, 0.8, 0.8] });
    m.quad([-0.5, 0.1, 2.36], [0.5, 0.1, 2.36], [0.45, 2.0, 2.2], [-0.45, 2.0, 2.2], L.EARTH, 0x14110f);
    m.box(0, HUB, 1.9, 0.3, 0.3, 1.5, L.BEAM, CHAR);
    m.at(0, HUB, 2.6, 0, () => {
      for (let k = 0; k < 3; k++) {
        const a = k * PI * 2 / 3 + 0.35, R = [5.2, 3.4, 4.8][k], c = Math.cos(a), s = Math.sin(a);
        m.brace(0, 0, c * R, s * R, -0.08, 0.2, 0.16, L.BEAM, CHAR); m.at(0, 0, 0, PI, () => m.brace(0, 0, -c * R, s * R, -0.08, 0.2, 0.16, L.BEAM, CHAR));
        for (let i = 0; i < 9; i++) {                                // slats, those that are left
          const r = 1.1 + i * 0.44; if (r > R - 0.2 || (i * 7 + k * 3) % 5 < 2) continue;
          const l = [1.0, 0.7, 1.05, 0.4][(i + k) % 4], x = c * r, y = s * r;
          m.brace(x, y, x - s * l, y + c * l, 0, 0.12, 0.04, L.PLANK, 0x3c332c); m.at(0, 0, 0, PI, () => m.brace(-x, y, -x + s * l, y + c * l, -0.04, 0.12, 0.04, L.PLANK, 0x3c332c));
        }
      }
      m.box(0, 0, 0.06, 0.5, 0.5, 0.3, L.IRON, RUST, { lean: 0.5 });
    });
  });
  block(MX, MZ, 1.75, 1.75, my, at(MX, MZ) - 1, at(MX, MZ) + 7); block(MX, MZ, 1.75, 1.75, my + PI / 4, at(MX, MZ) - 1, at(MX, MZ) + 7);

  /* The pump in the yard is iron as thick as a wrist, and rusted right through. */
  stand(-5.2, 5.6, 0.4, () => {
    m.turned(0, 0, 0, [[0.55, -0.3], [0.52, 0.1]], 10, L.FLAG, 0x8a8a86, { lid: L.FLAG });
    m.turned(0, 0.08, 0, [[0.13, 0], [0.1, 0.08], [0.09, 0.62], [0.11, 0.66], [0.05, 0.74]], 9, L.IRON, RUST, { sh: [0.7, 1, 1, 1.1, 0.5], lid: L.IRON, lidTint: 0x3a2018 });
    m.box(0.75, 0.13, 0.4, 1.0, 0.16, 0.16, L.IRON, RUST, { yaw: 0.6 }); m.box(0.95, 0.12, -0.25, 0.8, 0.05, 0.05, L.IRON, 0x7a3f24, { yaw: -0.5 });
    m.box(1.35, 0.2, 0.05, 0.26, 0.3, 0.24, L.IRON, 0x94532f, { yaw: 0.9, lean: 0.4 });
  });
  block(-5.2, 5.6, 0.3, 0.3, 0.4, at(-5.2, 5.6) - 0.2, at(-5.2, 5.6) + 0.8);
  stand(-7.4, 6.6, 0.2, () => { for (const q of [-1, 1]) m.box(0, 0.16, q * 0.34, 1.9, 0.4, 0.09, L.PLANK, 0x4e463c, { tip: q * 0.35, lean: q * 0.05 }); m.box(0.1, 0.05, 0, 1.6, 0.08, 0.5, L.PLANK, 0x3e382f, { lean: 0.05 }); });
  block(-7.4, 6.6, 0.95, 0.4, 0.2, at(-7.4, 6.6) - 0.2, at(-7.4, 6.6) + 0.4);

  // a fence round the yard, more of it down than up
  for (const [ax, az, bx, bz] of [[12, 9, 17, -2], [-17, 3, -14, 12], [-3, 14, 10, 13]]) {
    const n = 5, yaw = Math.atan2(-(bz - az), bx - ax), len = Math.hypot(bx - ax, bz - az) / n;
    for (let i = 0; i < n; i++) { const f = (i + 0.5) / n; stand(ax + (bx - ax) * f, az + (bz - az) * f, yaw, () => { m.box(-len / 2, 0.35, 0, 0.12, span(0.7, 1.3), 0.12, L.BEAM, 0x5a5046, { lean: span(-0.3, 0.3) }); if (some(0.6)) m.box(0, span(0.15, 0.7), 0.06, len, 0.1, 0.06, L.BEAM, 0x5a5046, { lean: span(-0.25, 0.25) }); }); }
  }
  /* The wall they never finished, behind the house, and at the end of it the
     side of a barrow they broke into. What came out of the hole is what all of
     this was about. Nothing here rolls the dice, so nothing else has moved. */
  const TX = 1.6, [PX, TZ] = DUG;
  stand(TX, TZ, 0, () => {
    for (let k = 0; k < 2; k++) for (let i = 0; i < 6 - k * 3; i++) m.box(-2.5 + i * 0.92 + k * 0.4, 0.16 + k * 0.36, Math.sin(i * 2.3) * 0.05, 0.86, 0.36, 0.62, L.RUBBLE, i & 1 ? 0x7c7a76 : 0x8a8884, { foot: k ? 0.9 : 0.6 });
    for (const [x, z, y] of [[-3.6, 1.0, 0.5], [-2.4, 1.3, 1.2], [0.2, 1.2, 0.2]]) m.box(x, 0.12, z, 0.8, 0.34, 0.5, L.RUBBLE, 0x84827e, { yaw: y, foot: 0.6 });
  });
  block(TX - 0.2, TZ, 2.8, 0.34, 0, at(TX, TZ) - 0.3, at(TX, TZ) + 0.6);
  stand(PX, TZ, 0, () => {
    m.turned(0, 0, 0, [[2.35, -0.35], [1.85, 0.24], [1.45, 0.44], [1.15, 0.36], [0.85, 0.22], [0.05, 0.18]], 14, L.EARTH, 0x5a4a3a, { sh: [0.8, 1, 0.95, 0.5, 0.3, 0.25] });
    m.turned(1.9, 0, -1.5, [[1.3, -0.3], [0.9, 0.42], [0.35, 0.8], [0.04, 0.86]], 10, L.EARTH, 0x64523f, { sh: [0.6, 0.9, 1, 1] });
    for (const [x, z, y] of [[-1.3, -1.2, 0.4], [0.1, -1.75, 1.5], [1.5, 0.9, 0.9]]) m.box(x, 0.24, z, 0.7, 0.5, 0.42, L.RUBBLE, 0x6e6a64, { yaw: y, lean: 0.2 });       // what the grave was lined with
  });
  block(PX + 1.9, TZ - 1.5, 0.75, 0.75, 0, at(PX, TZ) - 0.3, at(PX, TZ) + 0.8);

  // ash
  floorOf(26, (x, z) => {
    const house = Math.hypot(Math.max(0, Math.abs(x - HX) - W / 2), Math.max(0, Math.abs(z - HZ) - D / 2)), barn = Math.max(0, Math.hypot(x - BX, z - BZ) - 4), yard = Math.max(0, Math.hypot(x + 1, z - 5) - 5);
    const ash = 1 - ramp(0.5, 5, Math.min(house, barn)), e = Math.max(ash * 0.9, 1 - ramp(0, 5, yard));
    return e > 0 || Math.hypot(x, z) < 20 ? { edge: e, stone: -1, lay: L.EARTH, tint: mix(0x94805f, 0x4c4742, ash * 0.85) } : null;
  });
}
