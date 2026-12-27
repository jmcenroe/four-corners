/* ============================================================
   HAVEN, the University's asylum, which the students call the Rookery and the
   Crockery.

   What the book gives: north of the University, at the end of a road through
   the forest; a huge manor with a red tile roof, high windows, arched doorways
   and pillars, up a wide lawn with fountains, flowers and hedges, inside an
   iron fence nearly ten feet tall; men on the gate and on the door. One of the
   upper rooms has copper round its window, a balcony, and a wall that has had
   to be built again.

   This is the outside of it; the inside is `asylum.js`. The plan is laid by
   `makeTown` in town.js, which hands over its kit: x and z are metres from the
   middle of the grounds, with +z the way to the gate.
   ============================================================ */

import { L } from './masonry.js';

const PI = Math.PI;
const IRON = 0x2e3034, COPPER = 0xb8683e, TRIM = 0xeee8d8;
/** Half the width of the grounds, how far back they go, and where the gate is. */
export const GROUNDS = { x: 45, back: -37, gate: 41 };
/** Where the front door is. */
export const DOOR = [0, -5.4];

const manor = {
  walls: [[L.PLASTER, 0xf0e6cc]], base: [L.ASHLAR, 0xbdb5a2], quoin: TRIM, roof: { lay: L.PANTILE, tints: [0xb0523a], pitch: 1.45 },
  floors: [3, 3], storey: 3.7, gable: 0, arch: true, glaze: 1.35, stack: [L.ASHLAR, 0xc4bca8], lit: 0.7, hood: false, step: 0xb4ac9a,
};

export function havenPlan(K) {
  const { m, at, stand, house, block, span, pick, mix, light, lantern, lamp, bench, fountain, lime, opens, floorOf, ramp } = K;
  const G = GROUNDS;

  /* ---- the house: a middle, two wings that come forward of it, and a low
     flat-roofed range on the end of one ---- */
  const wall = manor.walls[0];
  house(0, -14, 0, 30, 15, manor, { floors: 3, doorX: 0, bare: 5, hip: 4.5, wall, back: 'open', gable: false, stack: false, extra: ({ eave }) => {
    m.at(0, 0, 7.5, 0, () => {
      // coloured glass over the door, and stone round it
      const hues = [0x4a6a9a, 0x7a5a9a, 0xb8904a, 0x4a8a7a, 0xa85a4a];
      for (let i = -2; i <= 2; i++) for (let j = 0; j < 6; j++) {
        if (j === 5 && Math.abs(i) === 2) continue;
        m.quad([i * 0.62 - 0.3, 4.3 + j * 0.62, 0.06], [i * 0.62 + 0.3, 4.3 + j * 0.62, 0.06], [i * 0.62 + 0.3, 4.9 + j * 0.62, 0.06], [i * 0.62 - 0.3, 4.9 + j * 0.62, 0.06], L.GLASS, hues[(i + 2 + j * 2) % 5], { glow: 0.3 });
      }
      for (const q of [-1, 1]) m.box(q * 1.8, 6.1, 0.1, 0.36, 4.2, 0.3, L.ASHLAR, TRIM, { skip: 'b' });
      m.box(0, 8.2, 0.1, 4.2, 0.36, 0.34, L.ASHLAR, TRIM, { skip: 'b' });
      /* The door, a thick one with the lock on the outside of it. One leaf stands
         open, as every door does that can be gone in by. The case it hangs in
         stands out from the wall, and what is seen in there is drawn to look
         deeper than it is: white walls, a marble floor, the foot of a stair. */
      const OUT = 0.85, B = 0.07, HI = 3.1, HW = 1.25;
      for (const q of [-1, 1]) m.box(q * (HW + 0.17), HI / 2 + 0.05, OUT / 2, 0.34, HI + 0.1, OUT, L.ASHLAR, TRIM, { skip: 'b' });
      m.box(0, HI + 0.3, OUT / 2, HW * 2 + 0.9, 0.5, OUT + 0.1, L.ASHLAR, TRIM, { skip: 'b' });
      m.quad([-HW, 0.12, OUT], [HW, 0.12, OUT], [HW, 0.8, B], [-HW, 0.8, B], L.FLAG, 0xe8e8e6, { glow: -0.16 });
      m.quad([-HW, 0.8, B], [HW, 0.8, B], [HW, HI, B], [-HW, HI, B], L.PLASTER, 0xf4efe4, { glow: -0.3 });
      for (let i = 0; i < 6; i++) m.quad([0.32 - i * 0.02, 0.86 + i * 0.13, B + 0.02], [1.18, 0.86 + i * 0.13, B + 0.02], [1.18, 0.96 + i * 0.13, B + 0.02], [0.32 - i * 0.02, 0.96 + i * 0.13, B + 0.02], L.PLASTER, 0xffffff, { glow: -0.38 });
      const leaf = () => {
        m.box(HW / 2, HI / 2 + 0.06, 0, HW - 0.03, HI - 0.12, 0.13, L.PLANK, 0x4c3424);
        for (const y of [0.6, 1.6, 2.6]) m.box(HW / 2, y, 0, HW - 0.1, 0.13, 0.17, L.IRON, IRON);
      };
      m.at(-HW, 0, OUT - 0.1, 0, leaf);
      m.at(HW, 0, OUT - 0.02, PI - 1.75, () => { leaf(); m.box(HW - 0.16, 1.35, -0.1, 0.26, 0.34, 0.1, L.IRON, 0x74767a); });
      // the porch: six pillars two floors high, and a gable on top of them
      const out = 3.6;
      m.box(0, -0.45, out / 2 + 0.3, 13.6, 1.1, out + 1.2, L.ASHLAR, 0xc9c1ae, { skip: 'd' });
      m.tread([-6.8, 0.1, out + 0.9], [6.8, 0.1, out + 0.9], [6.8, 0.1, 0], [-6.8, 0.1, 0]);
      for (const x of [-6, -3.9, -1.9, 1.9, 3.9, 6]) m.turned(x, 0.1, out, [[0.56, 0], [0.56, 0.3], [0.42, 0.42], [0.36, 6.7], [0.5, 6.95], [0.54, 7.2]], 12, L.ASHLAR, TRIM, { sh: [0.7, 0.8, 0.95, 1, 0.9, 1] });
      m.box(0, 7.75, out / 2 + 0.05, 13.4, 0.95, out + 1.0, L.ASHLAR, TRIM);
      const h = 2.6, z = out + 0.5, w = 6.9, y = 8.2;
      m.quad([-w, y, z], [w, y, z], [0, y + h, z], [0, y + h, z], L.PLASTER, 0xf0e6cc, { sh: 0.95 });
      m.quad([-w - 0.2, y - 0.05, z + 0.25], [0, y + h + 0.12, z + 0.25], [0, y + h + 0.12, 0], [-w - 0.2, y - 0.05, 0], L.PANTILE, 0xb0523a);
      m.quad([0, y + h + 0.12, z + 0.25], [w + 0.2, y - 0.05, z + 0.25], [w + 0.2, y - 0.05, 0], [0, y + h + 0.12, 0], L.PANTILE, 0xb0523a);
      for (const q of [-1, 1]) { m.brace(q * (w + 0.1), y, 0, y + h, z + 0.1, 0.34, 0.2, L.ASHLAR, TRIM); lantern(q * 2.3, 2.5, 0.4, true); }
    });
    // chimneys, and all of them capped with a grille
    for (const x of [-9, 9]) { m.box(x, eave + 3.4, -2, 1.5, 4.6, 1.2, L.ASHLAR, 0xc4bca8); m.as('trim', () => m.box(x, eave + 5.8, -2, 1.7, 0.2, 1.4, L.IRON, IRON)); }
  } });
  opens(0, DOOR[1], 0, 'haven', 'HAVEN');
  for (const q of [-1, 1]) block(q * 1.42, -6.05, 0.18, 0.45, 0, at(0, -6) - 1, at(0, -6) + 4);
  for (const x of [-6, -3.9, -1.9, 1.9, 3.9, 6]) block(x, -2.9, 0.44, 0.44, 0, at(x, -3) - 1, at(x, -3) + 7);
  light(0, at(0, -2) + 3, -2, 1.5, 24);

  const wing = q => house(q * 21, -10, 0, 12.6, 24, manor, { floors: 3, storey: manor.storey, doorX: 0, hip: 3.6, wall, left: 'open', right: 'open', back: 'open', gable: false, stack: false, extra: ({ eave }) => {
    m.box(q * 2, eave + 2.6, -4, 1.4, 4.4, 1.2, L.ASHLAR, 0xc4bca8);
    if (q > 0) return;
    /* The room somebody walked out of, high up on the outside wall: copper
       round the window, a balcony, and a piece of newer stone beside it. It is
       on the west wing, because Whin is on the east and it is not in the same one. */
    m.at(-6.3, eave - 3.3, 3, -PI / 2, () => {
      m.quad([-1.0, 0.3, 0.07], [1.0, 0.3, 0.07], [1.0, 2.6, 0.07], [-1.0, 2.6, 0.07], L.GLASS, 0x96685c, { glow: 0.15 });
      m.box(3.1, 1.3, 0.03, 3.1, 2.9, 0.1, L.PLASTER, 0xc9c6bd, { skip: 'b' });
      m.as('trim', () => {
        for (const x of [-1.06, 1.06]) m.box(x, 1.45, 0.1, 0.16, 2.6, 0.12, L.IRON, COPPER, { skip: 'b' });
        for (const y of [0.24, 2.68]) m.box(0, y, 0.1, 2.28, 0.16, 0.12, L.IRON, COPPER, { skip: 'b' });
        m.box(0, 1.45, 0.09, 0.07, 2.4, 0.06, L.IRON, COPPER, { skip: 'b' });
        m.box(1.4, -0.12, 0.8, 7.2, 0.24, 1.6, L.ASHLAR, TRIM);
        for (let i = 0; i < 13; i++) m.turned(-2 + i * 0.57, 0, 1.45, [[0.09, 0], [0.13, 0.28], [0.07, 0.6], [0.1, 0.84]], 6, L.ASHLAR, TRIM);
        m.box(1.4, 0.92, 1.45, 7.2, 0.14, 0.28, L.ASHLAR, TRIM);
      });
    });
  } });
  wing(-1); wing(1);
  house(-32.6, -7, 0, 10, 14, manor, { floors: 1, tall: 1.55, flat: true, roofTint: 0x8c8a84, doorX: 0, wall, left: 'open', right: 'wall', back: 'open', stack: false });

  /* ---- the fence: too tall to climb and with nothing on it to stand on ---- */
  const corners = [[-3.2, G.gate], [-G.x, G.gate], [-G.x, G.back], [G.x, G.back], [G.x, G.gate], [3.2, G.gate]];
  const pier = (x, z, tall = 3.3) => {
    stand(x, z, 0, () => {
      m.box(0, tall / 2 - 0.5, 0, 0.8, tall + 1, 0.8, L.ASHLAR, 0xc9c1ae, { skip: 'd', foot: 0.75 });
      m.as('trim', () => m.box(0, tall + 0.1, 0, 1.04, 0.24, 1.04, L.ASHLAR, TRIM));
    });
    block(x, z, 0.42, 0.42, 0, at(x, z) - 1, at(x, z) + tall);
  };
  const rail = (ax, az, bx, bz) => {
    const len = Math.hypot(bx - ax, bz - az), n = Math.round(len / 5), sg = len / n, yaw = Math.atan2(-(bz - az), bx - ax);
    for (let i = 0; i < n; i++) {
      const x0 = ax + (bx - ax) * i / n, z0 = az + (bz - az) * i / n, x1 = ax + (bx - ax) * (i + 1) / n, z1 = az + (bz - az) * (i + 1) / n, y0 = at(x0, z0), y1 = at(x1, z1);
      m.place((x0 + x1) / 2, (z0 + z1) / 2);
      m.at(x0, 0, z0, yaw, () => m.as('trim', () => {
        m.brace(0, y0 + 0.3, sg, y1 + 0.3, 0, 0.07, 0.06, L.IRON, IRON); m.brace(0, y0 + 2.6, sg, y1 + 2.6, 0, 0.07, 0.06, L.IRON, IRON);
        m.box(0, y0 + 1.3, 0, 0.12, 3.4, 0.12, L.IRON, IRON, { skip: 'd' });
        for (let k = 1; k < 20; k++) {
          const x = sg * k / 20, y = y0 + (y1 - y0) * k / 20;
          m.box(x, y + 1.4, 0, 0.035, 2.9, 0.035, L.IRON, IRON, { skip: 'ud' });
        }
      }));
      const x = (x0 + x1) / 2, z = (z0 + z1) / 2;
      block(x, z, sg / 2 + 0.05, 0.12, yaw, Math.min(y0, y1) - 1, Math.max(y0, y1) + 3);
    }
  };
  for (let i = 0; i + 1 < corners.length; i++) rail(...corners[i], ...corners[i + 1]);
  corners.forEach(([x, z], i) => pier(x, z, i === 0 || i === 5 ? 3.9 : 3.3));
  // the gate, standing open while there is somebody there to watch it
  for (const q of [-1, 1]) {
    stand(q * 2.75, G.gate - 0.2, q * 1.3, () => m.as('trim', () => {
      for (const y of [0.25, 1.5, 2.7]) m.box(-q * 1.3, y, 0, 2.5, 0.09, 0.07, L.IRON, IRON);
      for (let k = 0; k < 11; k++) m.box(-q * (0.08 + k * 0.245), 1.55 + Math.sin(k / 10 * PI / 2) * 0.12, 0, 0.045, 3.0, 0.045, L.IRON, IRON, { skip: 'd' });
    }));
    block(q * 2.4, G.gate - 1.5, 0.1, 1.25, 0, at(q * 2.4, G.gate) - 1, at(q * 2.4, G.gate) + 3);
    stand(q * 3.2, G.gate, 0, () => lantern(0, 4.25, 0, false));
  }
  light(0, at(0, G.gate) + 3.6, G.gate, 1.5, 22);

  /* ---- the grounds: a drive, a walk across it, clipped hedges with flowers
     along the foot of them, and a fountain on either side ---- */
  const hedge = (ax, az, bx, bz) => {
    const len = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(-(bz - az), bx - ax), n = Math.round(len / 0.42);
    const x = (ax + bx) / 2, z = (az + bz) / 2;
    m.place(x, z);
    for (let i = 0; i <= n; i++) {
      const f = i / n, px = ax + (bx - ax) * f, pz = az + (bz - az) * f;
      m.at(px, at(px, pz), pz, yaw, () => {
        for (const [y, zz, tip] of [[0.42, 0.26, 0.1], [0.42, -0.26, -0.1], [0.86, 0, 1.35]])
          m.card(span(-0.06, 0.06), y, zz, 0.86, 0.86, span(-0.35, 0.35) + (zz < 0 ? PI : 0), tip, mix(0x3f5f30, 0x5b7c3e, span(0, 1)), y > 0.6 ? 1.05 : 0.8, [0, 0.8, zz > 0 ? 0.6 : zz < 0 ? -0.6 : 0]);
        if (i % 2) m.as('trim', () => m.card(0, 0.2, 0.72, 0.5, 0.42, span(-0.5, 0.5), -0.3, pick([0xe8e4f0, 0xb8a0d8, 0xe6c860, 0xd86a78]), 1.05, [0, 0.9, 0.4]));
      });
    }
    block(x, z, len / 2 + 0.2, 0.4, yaw, at(x, z) - 1, at(x, z) + 1.1);
  };
  const [FX, FZ] = [19, 19];
  for (const q of [-1, 1]) {
    fountain(q * FX, FZ);
    hedge(q * 4.6, 33, q * 4.6, 23); hedge(q * 4.6, 15, q * 4.6, 5);
    hedge(q * 9, 33, q * 32, 33); hedge(q * 32, 29, q * 32, 9);
    hedge(q * 10, 5, q * 27, 5);
    bench(q * 13, 19, q * -PI / 2, 0xb4b0a4); bench(q * 25, 19, q * PI / 2, 0xb4b0a4);
    lamp(q * 3.6, 36, q > 0 ? -PI / 2 : PI / 2); lamp(q * 3.6, 9, q > 0 ? -PI / 2 : PI / 2);
    lime(q * 39, 30, 7.4); lime(q * 39, 14, 6.8); lime(q * 40, -26, 7.6);
    for (const [x, z] of [[39, 30], [39, 14], [40, -26]]) block(q * x, z, 0.3, 0.3, 0, at(q * x, z) - 1, at(q * x, z) + 3);
  }

  floorOf(62, (x, z) => {
    const drive = Math.max(Math.abs(x) - 2.7, z - G.gate - 7, -1.5 - z), across = Math.max(Math.abs(z - FZ) - 1.7, Math.abs(x) - FX), court = Math.max(Math.abs(x) - 9, Math.abs(z) - 2.6);
    const ring = Math.hypot(Math.abs(x) - FX, z - FZ) - 4.6, d = Math.min(drive, across, court, ring);
    if (d > 2.6) return null;
    return { edge: 1 - ramp(-0.2, 1.3, d), stone: 0.9 - ramp(-0.4, 0.8, d), lay: L.COBBLE, scale: 2, tint: 0xc4b89c };
  });
}
