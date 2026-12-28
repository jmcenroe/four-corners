/* ============================================================
   HAERT, in Ademre: a town that does not look like one.

   Low stone buildings a long way apart on an open hillside, most of them dug
   into the hill behind so that the wind goes over. No street, no square, no
   wall and no timber. The one place they stand together is the school, round
   a yard. Below it are the baths, and in a hollow to one side, where nobody
   would find it who was not shown, is the sword tree.

   That much is the second book's. The plan is ours, and so is every
   distance in it. Where each house stands is `HAERT` in world.js, because the
   hill is shaped to them; this lays what is built, with the kit in `town.js`.
   ============================================================ */

import { L } from './masonry.js';
import { HAERT } from './world.js';

const PI = Math.PI;
const STONES = [[L.RUBBLE, 0xa8a498], [L.RUBBLE, 0x9c998f], [L.RUBBLE, 0xb0aa9a], [L.RUBBLE, 0x96958f]];
const TURF = [0x77854e, 0x6c7b48, 0x808a55], IRON = 0x3c3e42, PALE = 0xb8b4a8;

/* Close-fitted stone, small tight windows, and turf or stone on the roof. */
const LOW = {
  walls: STONES, base: [L.RUBBLE, 0x8e8b82], quoin: PALE, roof: { lay: L.THATCH, tints: TURF, pitch: 0.36 },
  floors: [1, 1], storey: 2.25, gable: 0, stack: [L.RUBBLE, 0x8a8880], glaze: 0.82, lit: 0.75, hood: false, step: 0x8e8b84, door: 0x5c5248,
};
const SLAB = { ...LOW, roof: { lay: L.FLAG, tints: [0x8a8880, 0x7e7d78], pitch: 0.34 } };

/** Where people go in Haert: [x, z], in front of doors and between them. */
export const HAERT_WALKS = [[4, -8], [-3, -17], [12, -17], [-26, 24], [-30, -54], [44, -45], [8, -30], [-22, -24], [32, -22], [54, -4], [32, 0], [50, 28], [14, 22]];
const YARD = { x: HAERT.yard.u, z: HAERT.yard.v, hw: HAERT.yard.w / 2, hd: HAERT.yard.d / 2 };

export function haertPlan(K) {
  const { m, at, stand, house, block, some, span, pick, mix, fits, light, shopfront, floorOf, ramp, haunts, posts } = K;
  const T = HAERT.tree;

  /* The flue of an iron stove: there is no hearth in the town. */
  const flue = (x, y, z) => m.as('trim', () => {
    m.turned(x, y, z, [[0.13, -0.5], [0.11, 0], [0.11, 1.0], [0.13, 1.02]], 8, L.IRON, IRON);
    m.turned(x, y + 1.16, z, [[0.24, 0], [0.03, 0.14]], 8, L.IRON, IRON);
    for (const q of [-1, 1]) m.box(x + q * 0.11, y + 1.1, z, 0.02, 0.2, 0.02, L.IRON, IRON);
  });
  /* A long stone on two short ones. */
  const seat = (x, z, yaw, w = 1.7) => {
    stand(x, z, yaw, () => {
      m.box(0, 0.42, 0, w, 0.16, 0.46, L.ASHLAR, 0xaaa79c);
      for (const q of [-1, 1]) m.box(q * (w / 2 - 0.3), 0.14, 0, 0.3, 0.5, 0.38, L.RUBBLE, 0x94918a, { skip: 'u', foot: 0.7 });
    });
    block(x, z, w / 2, 0.25, yaw, at(x, z), at(x, z) + 0.5);
  };

  for (const q of HAERT.homes) {
    const { u, v, yaw, w, d, kind } = q;
    if (!fits(u, v, w / 2, d / 2)) continue;
    if (kind === 'smith') { shopfront(u, v, yaw, 'smith', SLAB, { floors: 1, gable: false, awning: [0x7e7c74, 0x77756e] }); continue; }
    const big = kind !== 'home', S = big ? { ...SLAB, storey: kind === 'school' ? 2.75 : kind === 'baths' ? 2.6 : 2.4 } : some(0.7) ? LOW : SLAB;
    house(u, v, yaw, w, d, S, {
      back: q.bank ? 'none' : 'open', stack: false, verge: big ? 0.3 : 0.42, hip: big ? 0 : span(0.7, 1.3), gable: false, doorX: big ? 0 : undefined, oneWall: true,
      extra: ({ eave, dx }) => {
        const n = big ? 2 : 1, high = d / 2 * S.roof.pitch;
        for (let i = 0; i < n; i++) flue((n > 1 ? (i - 0.5) * w * 0.6 : (dx > 0 ? -1 : 1) * w * 0.24), eave + high * 0.75 + 0.35, -d * 0.12);
        if (kind === 'home') m.as('trim', () => {              // boots off here, and wood kept dry
          const e = dx > 0 ? -1 : 1;
          m.box(e * w * 0.3, 0.2, d / 2 + 0.32, 1.3, 0.4, 0.42, L.ASHLAR, 0xa3a096, { foot: 0.7 });
        });
        if (kind === 'baths') m.at(0, 0, d / 2, 0, () => m.as('trim', () => {      // light for the pools, along under the eave
          for (const e of [-1, 1]) for (let i = 0; i < 2; i++) m.quad([e * (3.2 + i * 3) - 0.9, 1.95, 0.02], [e * (3.2 + i * 3) + 0.9, 1.95, 0.02], [e * (3.2 + i * 3) + 0.9, 2.3, 0.02], [e * (3.2 + i * 3) - 0.9, 2.3, 0.02], L.GLASS, 0x8fa0a4, { glow: 0.8 });
        }));
      },
    });
    const s = Math.sin(yaw), c = Math.cos(yaw), out = d / 2 + 1.4;
    haunts.push([u + s * (out + 1), v + c * (out + 1)]);
    if (big || some(0.4)) light(u + s * out, at(u + s * out, v + c * out) + 2.2, v + c * out, big ? 1.5 : 1.0, big ? 24 : 15);
  }

  /* The yard of the school, where they practise: flagged, and swept. */
  for (const [x, z, yaw] of [[-4.2, -14.4, 0], [12.4, -14.4, 0], [4, -15.2, 0]]) seat(x, z, yaw, 2.0);
  // whoever has a post stands a step and a half to one side of it (folk.js)
  for (const [name, x, z, yaw] of [['shehyn', 1.9, -2.2, PI], ['vashet', 9.0, -10.4, -2.0]]) posts.push({ name, x: x + Math.cos(yaw) * 1.5, z: z - Math.sin(yaw) * 1.5, yaw });

  /* Small parks: a ring of low stones, a bench or two and something that grows. */
  for (const [x, z, r] of HAERT.parks) {
    const n = Math.round(r * 3.6), way = 1.1 + x;
    for (let i = 0; i < n; i++) {
      const a = i / n * PI * 2;
      if (Math.cos(a - way) > 0.86) continue;                       // the way in
      const px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r, h = span(0.35, 0.6);
      stand(px, pz, a + span(-0.2, 0.2), () => m.box(0, h / 2 - 0.12, 0, span(1.1, 1.5), h + 0.2, span(0.4, 0.55), L.RUBBLE, mix(0x9a978d, 0xb0aca0, span(0, 1)), { taper: 0.84, foot: 0.7 }));
      block(px, pz, 0.62, 0.26, a, at(px, pz), at(px, pz) + h);
    }
    for (const e of [-1, 1]) seat(x + Math.sin(way + PI + e * 0.75) * (r - 1.1), z + Math.cos(way + PI + e * 0.75) * (r - 1.1), way + PI + e * 0.75);
    // one stone set on end, and heather about its foot
    stand(x, z, way, () => {
      m.box(0, 0.6, 0, 0.5, 1.5, 0.34, L.RUBBLE, 0x8d8b84, { taper: 0.66, lean: 0.07, foot: 0.7 });
      for (let i = 0; i < 9; i++) { const a = i * 0.7; m.card(Math.sin(a) * 0.55, 0.16, Math.cos(a) * 0.55, 0.5, 0.42, a, -0.3, i % 3 ? 0x6f7d4a : 0x9a6f92, 0.95, [Math.sin(a), 0.8, Math.cos(a)]); }
    });
    block(x, z, 0.3, 0.22, way, at(x, z), at(x, z) + 1.3);
    haunts.push([x + Math.sin(way) * 1.6, z + Math.cos(way) * 1.6]);
  }

  /* The sword tree. Tall and wide, and its boughs hang: long thin leaves that
     turn on their stems, and an edge on every one. */
  const G = 1.5;
  stand(T.u, T.v, 0.4, () => {
    m.turned(0, 0, 0, [[1.0, -1], [0.72, 0.1], [0.46, 1.2], [0.4, 3.2], [0.44, 4.2], [0.26, 5.4]].map(q => q.map(k => k * G)), 12, L.BEAM, 0x8b8478, { sh: [0.6, 0.75, 1, 0.95, 0.85, 0.75] });
    const leaf = (x, y, z, w, h, yaw, lean, tint, sh, n) => m.card(x * G, y * G, z * G, w, h, yaw, lean, tint, sh, n, 1);
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4, y0 = 3.4 + (i % 4) * 0.5, r = span(3.0, 4.6), y1 = y0 + span(1.4, 2.6);
      m.at(0, 0, 0, a - PI / 2, () => m.brace(0, y0 * G, r * G, y1 * G, -0.09, 0.3, 0.26, L.BEAM, 0x857d70, 0.85));
      for (let k = 0; k < 42; k++) {                                // strings of leaf off the end of each bough
        const f = 0.4 + 0.6 * (k % 6) / 5, b = a + span(-0.42, 0.42), q = r * f + span(-0.3, 0.5), y = y0 + (y1 - y0) * f + 0.7 - Math.floor(k / 6) * 0.5 + span(-0.15, 0.15);
        leaf(Math.sin(b) * q, y, Math.cos(b) * q, 0.52, 1.15, b + span(-0.9, 0.9), span(-0.15, 0.15), mix(0x6f8f52, 0xa9b884, span(0, 1)), 0.66 + (y - 2) * 0.05, [Math.sin(b), 0.5, Math.cos(b)]);
      }
    }
    for (let k = 0; k < 150; k++) {                                 // and the crown of it
      const f = (k + 0.5) / 150, b = k * 2.4, q = 3.1 * Math.sqrt(1 - f) + 0.2, y = 5.6 + f * 2.9;
      leaf(Math.sin(b) * q, y, Math.cos(b) * q, 0.85, 1.3, b + span(-0.6, 0.6), span(-0.2, 0.2), mix(0x7c9a58, 0xb4c08c, span(0, 1)), 0.8 + f * 0.25, [Math.sin(b), 0.6 + f, Math.cos(b)]);
    }
  });
  block(T.u, T.v, 0.74, 0.74, 0.4, at(T.u, T.v) - 1, at(T.u, T.v) + 5);
  for (const e of [-0.7, 0, 0.7]) seat(T.u + Math.sin(T.way + PI + e) * 10.2, T.v + Math.cos(T.way + PI + e) * 10.2, T.way + PI + e, 1.9);
  haunts.push([T.u + Math.sin(T.way) * 10, T.v + Math.cos(T.way) * 10]);
  haunts.push(...HAERT_WALKS);

  /* Stones that came down the hill, and were left where they lay. */
  for (let i = 0; i < 40; i++) {
    const x = span(-70, 70), z = span(-70, 70), r = span(0.35, 0.9);
    if (HAERT.homes.some(q => Math.hypot(x - q.u, z - q.v) < Math.max(q.w, q.d) / 2 + 5) || Math.hypot(x - T.u, z - T.v) < T.r + 3 || Math.abs(x - YARD.x) < 22 && Math.abs(z - YARD.z) < 14
      || HAERT.parks.some(([a, b, q]) => Math.hypot(x - a, z - b) < q + 2.5) || haunts.some(([a, b]) => Math.hypot(x - a, z - b) < 2.6) || posts.some(q => Math.hypot(x - q.x, z - q.z) < 3)) continue;
    stand(x, z, span(-PI, PI), () => m.turned(0, 0, 0, [[r * 1.1, -0.4], [r, r * 0.25], [r * 0.72, r * 0.62], [r * 0.2, r * 0.8]], 7, L.RUBBLE, mix(0x8d8a82, 0xa5a196, span(0, 1)), { sh: [0.6, 0.85, 1, 1], lid: L.RUBBLE }));
    block(x, z, r * 0.8, r * 0.8, 0, at(x, z), at(x, z) + r * 0.7);
  }

  /* Flags in the yard, a worn threshold at each door, and nothing between. */
  floorOf(80, (x, z) => {
    const y = Math.max(Math.abs(x - YARD.x) - YARD.hw, Math.abs(z - YARD.z) - YARD.hd);
    if (y < 5) return { edge: 1 - ramp(-0.4, 2.4, y), stone: 0.9 * (1 - ramp(-0.8, 0.6, y)), lay: L.FLAG, tint: 0x9a978e };
    let e = 0, by = false;                               // a square with a corner left out is not laid, so it has to fade out first
    for (const q of HAERT.homes) {
      const dx = x - q.u, dz = z - q.v;
      if (Math.abs(dx) > 15 || Math.abs(dz) > 15) continue;
      const c = Math.cos(q.yaw), s = Math.sin(q.yaw), a = Math.abs(dx * c - dz * s), b = dx * s + dz * c - q.d / 2;
      by ||= b > -3 && b < 7 && a < 8;
      if (b > -1) e = Math.max(e, (1 - ramp(1.2, q.kind === 'home' ? 2.8 : 4.6, a)) * (1 - ramp(1.4, 3.8, b)) * 0.8);
    }
    for (const [a, b, r] of HAERT.parks) by ||= Math.hypot(x - a, z - b) < r + 4, e = Math.max(e, 0.7 * (1 - ramp(r - 1.4, r + 0.6, Math.hypot(x - a, z - b))));
    return by ? { edge: e, stone: -1, lay: L.EARTH, tint: 0x9d8f74 } : null;
  });
}
