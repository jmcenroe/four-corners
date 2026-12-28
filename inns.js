/* ============================================================
   INNS — the twelve houses round the University that are not Anker's

   Each has a room of its own, and most of what is in it comes off the
   board outside: a horse on a plinth at the Golden Pony, a tree through
   the roof at the Royal Oak, a stone dog in a wall. The books give the
   names and say which are the dear ones, and nothing of the insides; all
   of this is ours.

   A row says what the room is made of and where the furniture stands, and
   `fit` puts in whatever no other house has. `makeTaproom` in `rooms.js`
   builds it. Places are in metres from the middle of the floor: the door
   is at +z, the bar is down the +x side and the stair to the beds is in
   the corner behind it. Where `side` is -1 the room is the other way
   round, and `fit` asks `X` for every x.
   ============================================================ */

import { L } from './masonry.js';

const PI = Math.PI, TAU = PI * 2;
const OAK = 0x7d6046, DARK = 0x54402f, IRON = 0x4a4c50, GILT = 0xe2b650, MAHOGANY = 0x8a4030;

/* ---------------- shapes that boxes cannot make ---------------- */
/** A limb, a neck, a bough: a round thing through a list of [x, y, z, r]. */
function limb(m, pts, lay, tint, n = 8, sh = 1) {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const far = sub(pts[pts.length - 1], pts[0]), ref = Math.abs(unit(far)[1]) > 0.8 ? [0, 0, 1] : [0, 1, 0];
  m.skin(pts.map((p, i) => {
    const t = unit(sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)])), s = unit(cross(t, ref)), u = cross(s, t);
    return Array.from({ length: n + 1 }, (_, k) => { const a = k / n * TAU, c = Math.cos(a) * p[3], d = Math.sin(a) * p[3]; return [0, 1, 2].map(j => p[j] + s[j] * c + u[j] * d); });
  }), lay, tint, { sh: () => sh });
}

/* A horse looking along +z with its feet at 0, 1.7 m to the ears, `s` times
   that. `step` puts each foot forward or back: near fore, off fore, hinds. */
function horse(m, s, lay, tint, step = [0, 0, 0, 0]) {
  const L1 = pts => limb(m, pts.map(p => p.map(v => v * s)), lay, tint);
  L1([[0, 1.05, -0.66, 0.02], [0, 1.09, -0.58, 0.18], [0, 1.06, -0.36, 0.25], [0, 1.02, 0, 0.24], [0, 1.05, 0.32, 0.25], [0, 1.1, 0.5, 0.17], [0, 1.12, 0.6, 0.02]]);
  L1([[0, 1.02, 0.34, 0.2], [0, 1.28, 0.54, 0.17], [0, 1.5, 0.7, 0.12], [0, 1.64, 0.76, 0.05]]);
  L1([[0, 1.66, 0.7, 0.03], [0, 1.62, 0.78, 0.105], [0, 1.5, 0.92, 0.085], [0, 1.38, 1.04, 0.06], [0, 1.34, 1.08, 0.02]]);
  L1([[0, 1.7, 0.68, 0.03], [0, 1.5, 0.58, 0.06], [0, 1.3, 0.42, 0.05], [0, 1.24, 0.3, 0.01]]);
  L1([[0, 1.18, -0.58, 0.05], [0, 1.06, -0.78, 0.075], [0, 0.7, -0.86, 0.07], [0, 0.4, -0.84, 0.01]]);
  for (const q of [-1, 1]) L1([[q * 0.055, 1.66, 0.74, 0.03], [q * 0.07, 1.8, 0.75, 0.006]]);
  step.forEach((f, i) => {
    const fore = i < 2, x = (i % 2 ? 1 : -1) * 0.13, z = fore ? 0.36 : -0.44, lift = Math.max(0, f) * 0.5;
    L1([[x, 1.0, z, 0.13], [x, 0.74, z + f * 0.35, 0.085], [x, 0.5 + lift * 0.4, z + f * 0.7 + (fore ? 0.02 : -0.05), 0.055], [x, 0.16 + lift, z + f * (f > 0 ? 0.75 : 1.2), 0.042], [x, 0.08 + lift, z + f * (f > 0 ? 0.75 : 1.25) + 0.02, 0.06], [x, lift, z + f * (f > 0 ? 0.75 : 1.25) + 0.03, 0.068]]);
  });
}

/* Branching horns, rooted at (x, y, z) and going out to the side `q`. */
function antler(m, x, y, z, q, s, lay, tint) {
  const P = (a, b, c, r) => [x + q * a * s, y + b * s, z + c * s, r * s];
  limb(m, [P(0, 0, 0, 0.026), P(0.12, 0.16, -0.08, 0.024), P(0.28, 0.36, -0.1, 0.021), P(0.34, 0.6, -0.02, 0.017), P(0.28, 0.82, 0.08, 0.005)], lay, tint, 6);
  for (const [a, b, c, d, e, f] of [[0.05, 0.07, -0.03, 0.1, 0.2, 0.2], [0.2, 0.26, -0.1, 0.3, 0.32, 0.12], [0.32, 0.48, -0.06, 0.48, 0.66, 0.02], [0.33, 0.64, 0, 0.46, 0.84, 0.0]]) limb(m, [P(a, b, c, 0.018), P((a + d) / 2 + 0.02, (b + e) / 2 - 0.02, (c + f) / 2, 0.015), P(d, e, f, 0.004)], lay, tint, 5);
}

/* A shield of wood on a wall with something mounted on it. */
const shield = (m, y, w, h, tint = DARK) => { m.box(0, y, 0.05, w, h, 0.08, L.PLANK, tint, { skip: 'b' }); m.box(0, y - h / 2 - 0.08, 0.05, w * 0.6, 0.18, 0.07, L.PLANK, tint, { skip: 'b' }); };

function hartsHead(m, y, s, tint = 0xf4f0e6) {
  shield(m, y, 0.62 * s, 0.86 * s);
  const l = pts => limb(m, pts.map(p => [p[0] * s, y + p[1] * s, p[2] * s, p[3] * s]), L.PLASTER, tint, 10);
  l([[0, -0.2, 0.06, 0.24], [0, 0, 0.24, 0.19], [0, 0.2, 0.38, 0.13], [0, 0.32, 0.42, 0.04]]);
  l([[0, 0.38, 0.3, 0.02], [0, 0.35, 0.38, 0.12], [0, 0.26, 0.56, 0.095], [0, 0.15, 0.74, 0.06], [0, 0.12, 0.8, 0.045], [0, 0.11, 0.83, 0.01]]);
  l([[0, 0.15, 0.80, 0.035], [0, 0.145, 0.835, 0.03], [0, 0.14, 0.85, 0.005]]);
  for (const q of [-1, 1]) {
    l([[q * 0.1, 0.38, 0.34, 0.03], [q * 0.22, 0.42, 0.3, 0.055], [q * 0.32, 0.42, 0.28, 0.005]]);
    m.turned(q * 0.1 * s, y + 0.27 * s, 0.5 * s, [[0.004, 0], [0.022 * s, 0.02 * s], [0.004, 0.04 * s]], 6, L.IRON, 0x1c1614);
    antler(m, q * 0.06 * s, y + 0.44 * s, 0.34 * s, q, s * 1.05, L.PLASTER, 0xe8dcc0);
  }
}

function boarsHead(m, y, s) {
  shield(m, y, 0.8 * s, 0.8 * s, 0x6a4a34);
  const HIDE = 0x3c3028, l = (pts, t = HIDE, lay = L.CLOTH) => limb(m, pts.map(p => [p[0] * s, y + p[1] * s, p[2] * s, p[3] * s]), lay, t, 10);
  l([[0, 0.02, 0.05, 0.34], [0, 0.04, 0.28, 0.32], [0, 0.02, 0.48, 0.24], [0, -0.05, 0.68, 0.145], [0, -0.1, 0.86, 0.11], [0, -0.11, 0.9, 0.1]]);
  l([[0, -0.11, 0.895, 0.115], [0, -0.11, 0.93, 0.11], [0, -0.11, 0.935, 0.01]], 0x8a5a50, L.PLASTER);
  l([[0, 0.36, 0.05, 0.05], [0, 0.37, 0.26, 0.055], [0, 0.26, 0.48, 0.02]], 0x201814);
  for (const q of [-1, 1]) {
    l([[q * 0.16, 0.24, 0.34, 0.06], [q * 0.22, 0.4, 0.32, 0.05], [q * 0.23, 0.5, 0.34, 0.005]]);
    l([[q * 0.09, -0.18, 0.76, 0.03], [q * 0.17, -0.12, 0.82, 0.026], [q * 0.19, 0.02, 0.82, 0.004]], 0xf0e8d0, L.PLASTER);
    m.turned(q * 0.17 * s, y + 0.07 * s, 0.56 * s, [[0.004, 0], [0.024 * s, 0.022 * s], [0.004, 0.044 * s]], 6, L.IRON, 0x100c0a);
  }
}

/* A dog sitting up, as somebody once cut it out of a block, looking along +z. */
function stoneDog(m, s, tint) {
  const l = (pts, t = tint, n = 9) => limb(m, pts.map(p => p.map(v => v * s)), L.RUBBLE, t, n);
  l([[0, 0.02, -0.26, 0.1], [0, 0.18, -0.22, 0.2], [0, 0.4, -0.06, 0.18], [0, 0.6, 0.06, 0.155], [0, 0.78, 0.1, 0.11], [0, 0.9, 0.1, 0.06]]);
  l([[0, 0.95, -0.02, 0.03], [0, 0.95, 0.06, 0.125], [0, 0.93, 0.18, 0.115], [0, 0.88, 0.28, 0.07], [0, 0.86, 0.42, 0.055], [0, 0.86, 0.45, 0.01]]);
  l([[0, 0.89, 0.425, 0.03], [0, 0.885, 0.46, 0.036], [0, 0.88, 0.475, 0.005]], 0xf0e6d0);                     // rubbed pale by everybody who has gone by it
  for (const q of [-1, 1]) {
    l([[q * 0.09, 0.62, 0.1, 0.07], [q * 0.1, 0.3, 0.17, 0.055], [q * 0.1, 0.05, 0.18, 0.05], [q * 0.1, 0.03, 0.27, 0.05], [q * 0.1, 0.03, 0.31, 0.01]]);
    l([[q * 0.14, 0.24, -0.2, 0.13], [q * 0.18, 0.18, -0.02, 0.12], [q * 0.18, 0.05, 0.06, 0.06], [q * 0.18, 0.03, 0.14, 0.01]]);
    l([[q * 0.09, 1.02, 0.03, 0.05], [q * 0.16, 0.98, 0.07, 0.05], [q * 0.17, 0.86, 0.1, 0.01]]);
  }
}

/* ---------------- things a room is dressed with ---------------- */
/** One garment without sleeves on a rod, and what is sewn on the front of it. */
function tabard(m, x, y, ground, ink, charge) {
  m.box(x, y + 0.62, 0.1, 1.3, 0.045, 0.045, L.BEAM, DARK);
  const cut = (a, b, c, d) => m.box(a, b, 0.09, c, d, 0.035, L.CLOTH, ground, { skip: 'b' });
  cut(x, y - 0.05, 0.74, 1.14); for (const q of [-1, 1]) { cut(x + q * 0.47, y + 0.34, 0.3, 0.42); m.box(x + q * 0.47, y + 0.12, 0.092, 0.3, 0.05, 0.04, L.CLOTH, ink, { skip: 'b' }); }
  m.box(x, y - 0.6, 0.092, 0.74, 0.07, 0.04, L.CLOTH, ink, { skip: 'b' });
  const sew = (a, b, c, d, lean = 0) => m.box(x + a, y + b, 0.112, c, d, 0.02, L.CLOTH, ink, { skip: 'b', lean });
  if (charge === 'cross') { sew(0, 0, 0.13, 0.8); sew(0, 0.12, 0.62, 0.13); }
  if (charge === 'bend') sew(0, 0, 0.16, 0.95, 0.7);
  if (charge === 'tower') { sew(0, -0.08, 0.32, 0.44); for (const q of [-1, 0, 1]) sew(q * 0.15, 0.2, 0.09, 0.14); }
  if (charge === 'bars') for (const b of [-0.32, 0, 0.32]) sew(0, b, 0.72, 0.13);
  if (charge === 'lozenge') for (const b of [-0.24, 0.16]) sew(0, b, 0.26, 0.26, PI / 4);
  if (charge === 'chevron') for (const q of [-1, 1]) sew(q * 0.16, 0, 0.5, 0.12, -q * 0.7);
}

/** A bough hung along a wall or a beam, from (x0, y) to (x1, y), sagging. */
function garland(k, x0, x1, y, z, berries, tint = 0x4a7a42) {
  const { m, rnd } = k, n = Math.max(3, Math.round(Math.abs(x1 - x0) / 0.24));
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = x0 + (x1 - x0) * t, sag = Math.sin(t * PI * Math.max(1, Math.round(n / 9))), yy = y - Math.abs(sag) * 0.2;
    m.card(x, yy, z + rnd() * 0.05, 0.46, 0.4, (rnd() - 0.5) * 0.8, (rnd() - 0.5) * 0.6, tint, 0.8 + rnd() * 0.4, [0, 0.4, 1]);
    if (berries && i % 2) for (let b = 0; b < 3; b++) { const a = x + (rnd() - 0.5) * 0.18, c = yy + (rnd() - 0.5) * 0.14, r = 0.022 + rnd() * 0.01; m.turned(a, c, z + 0.13, [[0.002, -r], [r, 0], [0.002, r]], 6, L.PLASTER, 0xc8282c); }
  }
}

/** A bush in a tub, clipped round. */
function tub(k, x, z, h, berries) {
  const { m, rnd } = k;
  m.turned(x, 0, z, [[0.24, 0], [0.32, 0.45], [0.3, 0.46]], 12, L.PLANK, 0x7a5438, { lid: L.EARTH, lidTint: 0x5a4632 });
  for (const f of [0.1, 0.34]) m.turned(x, f, z, [[0.262 + f * 0.17, 0], [0.265 + f * 0.17, 0.05]], 12, L.IRON, IRON);
  m.turned(x, 0.4, z, [[0.035, 0], [0.03, h * 0.5]], 6, L.BEAM, DARK);
  for (let i = 0; i < 46; i++) {
    const a = rnd() * TAU, u = rnd() * 2 - 1, r = 0.42, c = Math.sqrt(1 - u * u), n = [Math.sin(a) * c, u, Math.cos(a) * c];
    m.card(x + n[0] * r, 0.5 + h * 0.5 + u * h * 0.42, z + n[2] * r, 0.42, 0.38, a, (rnd() - 0.5) * 0.9, 0x3f7440, 0.72 + u * 0.25 + rnd() * 0.2, n);
    if (berries && i % 3 === 0) m.turned(x + n[0] * (r + 0.1), 0.5 + h * 0.5 + u * h * 0.46, z + n[2] * (r + 0.1), [[0.002, -0.03], [0.03, 0], [0.002, 0.03]], 6, L.PLASTER, 0xc8282c);
  }
  k.post(x, z, 0.4, -1, 1.6);
}

/** A bench that goes round something, facing out, with a place every so often. */
function ringBench(k, x, z, r, n, tint) {
  k.m.as('trim', () => { k.m.turned(x, 0.4, z, [[r - 0.17, 0], [r + 0.17, 0], [r + 0.17, 0.06], [r - 0.17, 0.06]], 24, L.PLANK, tint); });
  k.m.as('fine', () => { for (let i = 0; i < n * 2; i++) { const a = i * PI / n; k.m.box(x + Math.sin(a) * r, 0.2, z + Math.cos(a) * r, 0.24, 0.4, 0.07, L.BEAM, DARK, { yaw: a + PI / 2, skip: 'ud' }); } });
  k.post(x, z, r + 0.16, -1, 0.5);
  for (let i = 0; i < n; i++) { const a = (i + 0.5) * TAU / n; k.spot(x + Math.sin(a) * (r + 0.02), z + Math.cos(a) * (r + 0.02), a, { sit: 0.46 }); }
}

/** A spear hung slantwise, from its butt to where the head goes on. */
const spear = (m, x0, y0, x1, y1, z) => { m.brace(x0, y0, x1, y1, z, 0.045, 0.045, L.BEAM, 0x9a7a54); const a = Math.atan2(y1 - y0, x1 - x0); m.brace(x1, y1, x1 + Math.cos(a) * 0.3, y1 + Math.sin(a) * 0.3, z, 0.1, 0.03, L.IRON, 0xb4b8bc); };

/* ============================================================
   The rows. `seats` is the furniture: ['table', x, z, r, stools],
   ['board', x, z, yaw, length], ['booth', x, z, yaw, length], which has
   high backs to it. `hang` is what the light comes from.
   ============================================================ */
export const COLLEGE_ROOMS = {
  /* The best house this side of the river, and it was a coaching house once. */
  horse: {
    w: 16.5, d: 12.5, tall: 4.6, rich: true, fire: 'back', wide: 3.0, tiles: [0xd8d0c0, 0x5c6474], posts: false,
    wall: [L.PLASTER, 0xf0e4c8], low: [L.PLANK, 0x2f4468], floor: [L.FLAG, 0xd0c8b8], hearth: [L.ASHLAR, 0xe6dfd0], bar: MAHOGANY, cloth: 0x2f4a7a,
    seats: [['booth', -6.95, 3.7, 0, 1.9], ['booth', -6.95, 1.2, 0, 1.9], ['booth', -6.95, -1.3, 0, 1.9], ['table', -2.9, 2.5, 0.62, 4], ['table', 2.2, 2.0, 0.62, 4], ['table', 2.4, -1.5, 0.62, 4], ['table', -2.4, -1.0, 0.62, 3]],
    hang: [['wheel', -2.6, 0.8, 1.0, 12], ['wheel', 2.4, 0.3, 1.0, 12]],
    fit(k, R) {
      const { m } = k;
      // four horses, going flat out along the chimney breast
      R.back(() => m.at(R.fx, 0, 0, 0, () => {
        m.as('trim', () => { m.box(0, 2.62, 0.62, 3.4, 0.98, 0.12, L.PLANK, 0x25344e); for (const y of [2.12, 3.12]) m.box(0, y, 0.66, 3.5, 0.07, 0.16, L.IRON, GILT); });
        for (let i = 0; i < 4; i++) m.at(-1.32 + i * 0.8, 2.22, 0.78 + (i & 1) * 0.05, PI / 2, () => horse(m, 0.44, L.IRON, GILT, i & 1 ? [0.6, 0.35, -0.4, -0.55] : [0.3, 0.65, -0.55, -0.3]));
      }));
      // and a wheel off the coach they pulled
      R.left(() => m.as('trim', () => {
        const y = 3.05, r = 1.1;
        for (let i = 0; i < 24; i++) { const a = i * TAU / 24, b = a + TAU / 24; m.brace(Math.cos(a) * r, y + Math.sin(a) * r, Math.cos(b) * r, y + Math.sin(b) * r, 0.06, 0.13, 0.1, L.BEAM, 0x9a4034); m.brace(Math.cos(a) * (r + 0.08), y + Math.sin(a) * (r + 0.08), Math.cos(b) * (r + 0.08), y + Math.sin(b) * (r + 0.08), 0.06, 0.04, 0.12, L.IRON, IRON); }
        for (let i = 0; i < 12; i++) { const a = i * TAU / 12; m.brace(Math.cos(a) * 0.12, y + Math.sin(a) * 0.12, Math.cos(a) * r, y + Math.sin(a) * r, 0.07, 0.06, 0.06, L.BEAM, 0xb8903c); }
        m.box(0, y, 0.14, 0.32, 0.32, 0.2, L.BEAM, DARK, { lean: PI / 4 });
      }));
      R.stage(-6.6, -4.5, 1.25);                         // for a musician, when they next have one they like
    },
  },

  /* A gilded pony in the middle of the floor, and everybody sits round it. */
  pony: {
    w: 14.5, d: 11.5, tall: 4.0, rich: true, side: -1, posts: false,
    wall: [L.PLASTER, 0xf0dca8], low: [L.PLANK, 0x2f5442], floor: [L.PLANK, 0xa87c4c], hearth: [L.ASHLAR, 0xdccda8], bar: 0x7a4a2c, wide: 2.6, cloth: 0x2f5a46,
    seats: [['table', -4.4, 3.9, 0.55, 3], ['table', -4.4, -3.7, 0.55, 3], ['table', -1.3, -4.2, 0.55, 3], ['table', 2.5, 3.2, 0.55, 3], ['table', -2.1, 4.0, 0.5, 2]],
    hang: [['wheel', -0.8, 0, 1.45, 14]],
    fit(k, R) {
      const { m } = k, x = R.X(-0.8);
      m.turned(x, 0, 0, [[0.95, 0], [0.95, 0.16], [0.82, 0.2], [0.82, 0.86], [0.94, 0.92], [0.94, 1.02]], 20, L.ASHLAR, 0xe6dcc6, { lid: L.ASHLAR, sh: [0.6, 0.8, 0.85, 0.95, 1, 1] });
      m.at(x, 1.02, 0, R.X(1) * 0.7, () => { horse(m, 0.86, L.IRON, 0xf2c04e, [0.55, 0, -0.05, 0.12]); });
      k.post(x, 0, 0.95, -1, 2.6);
      ringBench(k, x, 0, 1.35, 8, 0x2f5442);
      R.back(() => { for (const q of [-4.6, -2.0]) m.as('trim', () => { m.box(R.X(q), 2.2, 0.04, 1.5, 1.5, 0.07, L.IRON, GILT, { skip: 'b' }); m.box(R.X(q), 2.2, 0.06, 1.3, 1.3, 0.07, L.CLOTH, 0x2f5442, { skip: 'b' }); for (let i = 0; i < 9; i++) { const a = PI * (0.12 + 0.76 * i / 8) + PI; m.box(R.X(q) + Math.cos(a) * 0.38, 2.28 + Math.sin(a) * 0.46, 0.11, 0.15, 0.15, 0.05, L.IRON, GILT, { lean: a }); } }); });      // horseshoes
    },
  },

  /* White stone and red cloth, horns overhead, and a fiddler of its own. */
  hart: {
    w: 14, d: 11, tall: 3.9, rich: true, fire: 'back', wide: 2.6, plays: 'fiddle', music: true, spot: [-5.65, 4.1], posts: false,
    wall: [L.ASHLAR, 0xece8de], low: [L.PLANK, 0x6a2c34], floor: [L.FLAG, 0xb8b0a4], hearth: [L.ASHLAR, 0xf4f0e6], bar: 0x6a3430, cloth: 0x7c2e3a,
    seats: [['booth', -5.7, 0.9, 0, 1.9], ['booth', -5.7, -1.7, 0, 1.9], ['table', -1.9, 1.7, 0.55, 3], ['table', 1.2, -0.4, 0.55, 3], ['table', 1.9, 2.9, 0.55, 3], ['table', -1.7, -1.3, 0.55, 3]],
    hang: [['horn', -2.4, 0.2], ['horn', 1.6, 1.2]],
    fit(k, R) {
      const { m } = k;
      R.back(() => m.at(R.fx, 0, 0.6, 0, () => hartsHead(m, 2.72, 1.25)));
      R.left(() => { for (const q of [-3.1, 0.4, 3.1]) for (const e of [-1, 1]) antler(m, q + e * 0.03, 2.3, 0.1, e, 0.62, L.PLASTER, 0xe8dcc0); });
      R.back(() => { for (const q of [-5.9, 0.4]) m.as('trim', () => { m.box(R.X(q), 2.3, 0.04, 0.9, 2.3, 0.03, L.CLOTH, 0x7c2e3a, { skip: 'b' }); m.box(R.X(q), 3.45, 0.06, 1.05, 0.06, 0.06, L.IRON, GILT); m.box(R.X(q), 1.22, 0.06, 0.9, 0.08, 0.03, L.CLOTH, 0xe8dcc0); }); });
    },
  },

  /* A crown for a lamp, and one end of the room a step up from the rest. */
  crown: {
    w: 15, d: 11, tall: 4.3, rich: true, side: -1, fire: 'back', wide: 2.4, plays: 'flute', music: true, spot: [0.9, -4.2], posts: false,
    wall: [L.PLASTER, 0xe6dcea], low: [L.PLANK, 0x46346a], floor: [L.PLANK, 0x6e4a3a], hearth: [L.ASHLAR, 0xd8d0dc], bar: 0x5a3440, cloth: 0x4c3a76,
    seats: [['table', -1.6, 2.7, 0.6, 4], ['table', 2.0, 2.6, 0.6, 3], ['table', 1.7, -1.1, 0.6, 3], ['table', -1.7, -0.6, 0.6, 4]],
    hang: [['crown', 0.1, 0.7]],
    fit(k, R) {
      const { m, rnd } = k, W = R.W, x = -W + 1.55, w = 3.1, l = 7.4, up = 0.32;
      // the high end: a floor of its own, a long table, and the one chair with a back to it
      m.box(R.X(x), up / 2, 0.6, w, up, l, L.PLANK, 0x8a6248, { skip: 'd' });
      k.ramps.push({ x: R.X(x), z: 0.6 - l / 2, yaw: 0, len: l, hw: w / 2, y0: up, y1: up, steps: 1 });
      m.box(R.X(x + w / 2 + 0.17), up / 4, 0.6, 0.34, up / 2, l, L.PLANK, 0x9a7050, { skip: 'd' });
      k.ramps.push({ x: R.X(x + w / 2 + 0.17), z: 0.6 - l / 2, yaw: 0, len: l, hw: 0.17, y0: up / 2, y1: up / 2, steps: 1 });
      const tx = R.X(x + 0.2);
      m.as('trim', () => { m.box(tx, up + 0.72, 0.6, 0.86, 0.08, 5.4, L.PLANK, 0x5a3440); m.box(tx, up + 0.766, 0.6, 0.5, 0.015, 5.5, L.CLOTH, 0x4c3a76); for (const q of [-2.3, 0, 2.3]) m.box(tx, up + 0.35, 0.6 + q, 0.6, 0.7, 0.12, L.BEAM, DARK); });
      k.solid(tx, 0.6, 0.43, 2.7, 0, 0, up + 0.8);
      for (const q of [-1.9, 1.9]) k.candle(tx, up + 0.77, 0.6 + q, 0.2);
      for (const q of [-2.0, -1.0, 1.0, 2.0]) { k.stool(R.X(x - 0.59), 0.6 + q, up, 0x5a3440); k.spot(R.X(x - 0.59), 0.6 + q, R.X(1) * PI / 2, { y: up, sit: 0.46, table: [0.775, 0.36] }); if (rnd() < 0.8) k.mug(tx, up + 0.77, 0.6 + q); }
      m.at(R.X(x - 0.7), up, 0.6, R.X(1) * PI / 2, () => { m.box(0, 0.24, 0, 0.7, 0.48, 0.56, L.PLANK, 0x5a3440); m.box(0, 1.05, -0.27, 0.74, 1.9, 0.1, L.PLANK, 0x5a3440); m.box(0, 1.2, -0.21, 0.54, 1.2, 0.04, L.CLOTH, 0x4c3a76); for (const q of [-1, 1]) { m.box(q * 0.34, 0.66, 0.02, 0.08, 0.08, 0.5, L.BEAM, GILT); m.turned(q * 0.33, 2.0, -0.27, [[0.05, 0], [0.09, 0.08], [0.05, 0.17], [0.005, 0.24]], 8, L.IRON, GILT); } });
      k.solid(R.X(x - 0.7), 0.6, 0.3, 0.36, 0, 0, 2);
      // over it a cloth of state
      R.left(() => m.as('trim', () => { const z = -R.X(0.6) * 0 - 0.6 * R.X(1); m.box(z, 2.75, 0.05, 2.5, 2.3, 0.04, L.CLOTH, 0x4c3a76, { skip: 'b' }); m.box(z, 3.92, 0.5, 2.7, 0.14, 1.0, L.CLOTH, 0x5c478c); m.box(z, 3.82, 1.02, 2.7, 0.1, 0.05, L.IRON, GILT);
        for (const [a, h] of [[-0.5, 0.42], [-0.25, 0.3], [0, 0.55], [0.25, 0.3], [0.5, 0.42]]) { m.box(z + a, 2.75 + h / 2, 0.09, 0.1, h, 0.03, L.IRON, GILT, { taper: 0.4 }); } m.box(z, 2.68, 0.09, 1.16, 0.2, 0.03, L.IRON, GILT); }));
    },
  },

  /* They built the room round the tree. */
  oak: {
    w: 14.5, d: 12, tall: 4.1, rich: true, posts: false, beams: false,
    wall: [L.PLASTER, 0xe2e0bc], low: [L.PLANK, 0x8a6a44], floor: [L.PLANK, 0x8a6c48], hearth: [L.RUBBLE, 0xb0a890], bar: 0x7a5a38, wide: 2.6, cloth: 0x4a6a3a,
    seats: [['table', -4.5, 4.2, 0.55, 3], ['table', -4.4, -4.0, 0.55, 3], ['table', 2.4, 3.3, 0.55, 3], ['table', -1.6, -4.4, 0.55, 3], ['table', -2.2, 4.3, 0.5, 2]],
    hang: [['pot', -3.3, 1.4], ['pot', 1.4, 1.6], ['pot', 0.8, -2.2], ['pot', -3.2, -1.8]],
    fit(k, R) {
      const { m, rnd } = k, x = R.X(-0.9), z = -0.2, H = R.H, BARK = 0x8a7258;
      m.turned(x, 0, z, [[1.0, 0], [0.74, 0.18], [0.6, 0.6], [0.55, 1.4], [0.56, 2.3], [0.68, 3.0], [0.62, 3.6], [0.55, H]], 14, L.BEAM, BARK, { sh: [0.6, 0.8, 0.95, 1, 1, 0.9, 0.8, 0.7] });
      for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + 0.3; limb(m, [[x + Math.sin(a) * 0.45, 0.45, z + Math.cos(a) * 0.45, 0.2], [x + Math.sin(a) * 0.85, 0.12, z + Math.cos(a) * 0.85, 0.15], [x + Math.sin(a) * 1.25, 0.0, z + Math.cos(a) * 1.25, 0.06]], L.BEAM, BARK, 7, 0.85); }
      k.post(x, z, 0.95, -1, 9);
      ringBench(k, x, z, 1.5, 9, 0x9a7a50);
      // the boughs hold the ceiling up, and are still in leaf
      for (let i = 0; i < 9; i++) {
        const a = i * TAU / 9 + 0.2, far = 4.3 + (i % 3) * 0.8, P = (r, y, w, b = 0) => [x + Math.sin(a + b) * r, y, z + Math.cos(a + b) * r, w], bend = (rnd() - 0.5) * 0.3;
        const end = P(far, H - 0.16, 0.07, bend), inside = Math.min(1, (R.W - 0.3) / Math.max(1, Math.abs(end[0])), (R.D - 0.3) / Math.max(1, Math.abs(end[2])));
        limb(m, [P(0.3, 2.7, 0.24), P(1.1, 3.35, 0.19), P(far * 0.6 * inside, H - 0.34, 0.13, bend * 0.6), P(far * inside, H - 0.16, 0.06, bend)], L.BEAM, BARK, 8, 0.85);
        for (let j = 0; j < 12; j++) { const r = (0.35 + rnd() * 0.65) * far * inside, b = bend * r / far + (rnd() - 0.5) * 0.5; m.card(...P(r, H - 0.32 - rnd() * 0.42, 0, b).slice(0, 3), 0.75, 0.62, rnd() * TAU, (rnd() - 0.5) * 1.4, 0x7a9a48, 0.7 + rnd() * 0.4, [0, -0.6, 0.3]); }
      }
    },
  },

  /* Green and red, and more windows than wall. */
  holly: {
    w: 13.5, d: 10.5, tall: 3.6, rich: true, side: -1, fire: 'back', wide: 2.3,
    wall: [L.PLASTER, 0xf4f0e2], low: [L.PLANK, 0x35603f], floor: [L.PLANK, 0xb08c60], hearth: [L.BRICK, 0xa8564a], bar: 0x35603f, cloth: 0xa03038,
    seats: [['table', -5.0, 2.7, 0.55, 2], ['table', -5.0, 0.0, 0.55, 2], ['table', -5.0, -2.6, 0.55, 2], ['table', -2.4, 1.4, 0.55, 3], ['table', 1.1, 2.4, 0.55, 3], ['table', 1.0, -1.0, 0.55, 3]],
    hang: [['wheel', -2.2, 0.2, 0.62, 8], ['wheel', 1.4, 0.8, 0.62, 8]],
    fit(k, R) {
      const { m } = k;
      R.back(() => garland(k, -R.W + 0.3, R.W - 0.3, R.H - 0.3, 0.14, true)); R.left(() => garland(k, -R.D + 0.3, R.D - 0.3, R.H - 0.3, 0.14, true));
      m.at(0, 0, R.D, PI, () => garland(k, -R.W + 0.3, R.W - 0.3, R.H - 0.3, 0.14, true));
      R.back(() => m.at(R.fx, 0, 0, 0, () => garland(k, -1.2, 1.2, 1.86, 1.0, true)));
      // a seat all down the windows, with red cushions on it
      R.left(() => { m.box(0, 0.23, 0.26, 8.4, 0.46, 0.5, L.PLANK, 0x35603f, { skip: 'bd' }); for (const q of [-2.8, 0, 2.8]) m.box(q, 0.5, 0.27, 2.5, 0.09, 0.46, L.CLOTH, 0xa03038, { skip: 'bd' }); });
      k.solid(R.X(-R.W + 0.26), 0, 0.26, 4.2, 0, -1, 0.5);
      for (const z of [-2.6, 0, 2.7]) k.spot(R.X(-R.W + 0.42), z, R.X(1) * PI / 2, { sit: 0.52, cup: true });
      for (const [x, z] of [[1.9, R.D - 0.6], [-1.9, R.D - 0.6], [-R.W + 0.6, R.D - 0.6]]) tub(k, R.X(x), z, 1.7, true);
    },
  },

  /* Low, and white, and warm: two settles face each other across the fire. */
  shepherd: {
    w: 12, d: 10, tall: 2.95, wide: 3.3, side: -1,
    wall: [L.PLASTER, 0xf2ecdc], low: [L.RUBBLE, 0xc4baa4], floor: [L.FLAG, 0xa89c88], hearth: [L.RUBBLE, 0xc8bea8], bar: 0x8a7050, cloth: 0xe8e2d2,
    seats: [['board', -2.6, 3.4, 0, 2.3], ['table', 1.2, -0.9, 0.5, 3], ['board', -2.4, -3.6, 0, 2.3]],
    hang: [['lantern', -1.6, 0], ['lantern', 1.4, 1.6]],
    fit(k, R) {
      const { m, rnd } = k;
      for (const q of [-1, 1]) {
        const x = R.X(-R.W + 2.15), z = q * 1.35;
        m.at(x, 0, z, q > 0 ? PI : 0, () => { m.box(0, 0.22, 0, 1.9, 0.44, 0.44, L.PLANK, OAK); m.box(0, 0.85, -0.25, 1.94, 1.7, 0.07, L.PLANK, OAK); for (const e of [-1, 1]) m.box(e * 0.97, 0.8, -0.06, 0.06, 1.6, 0.46, L.PLANK, OAK); for (const e of [-0.45, 0.45]) { m.box(e, 0.48, 0.02, 0.82, 0.09, 0.5, L.CLOTH, 0xf4eedf); m.box(e, 0.86, -0.19, 0.8, 0.7, 0.07, L.CLOTH, 0xf4eedf); } });
        k.solid(x, z + q * 0.04, 0.98, 0.26, 0, -1, 1.7);
        for (const e of [-0.45, 0.45]) k.spot(x + e, z, q > 0 ? PI : 0, { sit: 0.52 });
      }
      // crooks on the wall, and a row of bells that have all lost their sheep
      R.back(() => { for (const x of [-4.4, -3.9, -3.4]) { const s = R.X(1); limb(m, [[s * x, 0.4, 0.12, 0.022], [s * x, 2.0, 0.09, 0.022], [s * x + 0.03, 2.2, 0.09, 0.022], [s * x + 0.12, 2.32, 0.09, 0.02], [s * x + 0.23, 2.24, 0.09, 0.02], [s * x + 0.22, 2.1, 0.09, 0.012]], L.BEAM, 0xb09468, 7); }
        m.box(R.X(-1.2), 2.3, 0.1, 2.9, 0.09, 0.09, L.BEAM, DARK); for (let i = 0; i < 8; i++) { const s = 0.7 + rnd() * 0.6; m.turned(R.X(-2.5 + i * 0.37), 2.24 - 0.22 * s, 0.12, [[0.09 * s, 0], [0.075 * s, 0.05 * s], [0.055 * s, 0.17 * s], [0.012, 0.21 * s]], 9, L.IRON, i % 3 ? 0xb08c4c : 0x7a7268); } });
      // a hurdle, to keep the draught of the door off
      for (const q of [-1, 1]) { const x = q * 1.75, z = R.D - 1.35; m.at(x, 0, z, PI / 2, () => { for (let i = 0; i < 6; i++) m.box(-0.9 + i * 0.36, 0.62, 0, 0.06, 1.24, 0.06, L.BEAM, 0x8a7454); for (let j = 0; j < 9; j++) for (let i = 0; i < 5; i++) m.box(-0.72 + i * 0.36, 0.16 + j * 0.12, ((i + j) & 1 ? 1 : -1) * 0.035, 0.38, 0.08, 0.035, L.BEAM, 0xa88e66); }); k.solid(x, z, 0.08, 0.95, 0, -1, 1.25); }
    },
  },

  /* Red brick and two long tables, and the reason for the name over the fire. */
  boar: {
    w: 12.5, d: 10.5, tall: 3.5, fire: 'back', wide: 3.0,
    wall: [L.BRICK, 0xb48e7c], low: [L.PLANK, 0x4a3228], floor: [L.FLAG, 0x8a8074], hearth: [L.BRICK, 0x96685a], bar: 0x5a3a28, posts: false,
    seats: [['board', -3.9, 0.9, PI / 2, 4.4], ['board', -0.6, 0.6, PI / 2, 3.8]],
    hang: [['wheel', -2.3, 0.6, 0.7, 8]],
    fit(k, R) {
      const { m } = k;
      R.back(() => m.at(R.fx, 0, 0, 0, () => {
        m.at(0, 0, 0.52, 0, () => boarsHead(m, 2.55, 1.15));
        // and what the other end of one comes to
        m.as('trim', () => { for (const q of [-1, 1]) { m.box(q * 1.32, 0.6, 1.02, 0.07, 1.2, 0.07, L.IRON, IRON); m.box(q * 1.32, 0.04, 1.02, 0.4, 0.06, 0.3, L.IRON, IRON); } m.box(0, 1.0, 1.02, 2.95, 0.045, 0.045, L.IRON, IRON); m.box(1.56, 0.88, 1.02, 0.04, 0.28, 0.04, L.IRON, IRON); });
        limb(m, [[-0.72, 1.0, 1.02, 0.02], [-0.62, 1.0, 1.02, 0.15], [-0.25, 1.0, 1.02, 0.21], [0.25, 1.0, 1.02, 0.2], [0.6, 1.0, 1.02, 0.12], [0.72, 1.0, 1.02, 0.02]], L.PLASTER, 0x9a5228, 10);
      }));
      k.solid(R.X(R.fx), -R.D + 1.0, 1.5, 0.25, 0, -1, 1.2);
      R.left(() => m.as('trim', () => { spear(m, -1.5, 1.35, 1.2, 2.9, 0.06); spear(m, 1.5, 1.35, -1.2, 2.9, 0.12); m.box(0, 2.12, 0.18, 0.7, 0.8, 0.06, L.PLANK, 0x7a3a2c); m.box(0, 2.12, 0.23, 0.14, 0.14, 0.08, L.IRON, 0x9a9ca0, { lean: PI / 4 }); }));
    },
  },

  /* Nobody knows who put it there, or whether there is any more of it further in. */
  dog: {
    w: 11.5, d: 10.5, tall: 3.05, fire: 'back', wide: 2.2, side: -1,
    wall: [L.RUBBLE, 0xb4aca0], low: [L.RUBBLE, 0x948c82], floor: [L.FLAG, 0x8c867c], hearth: [L.RUBBLE, 0x8a8278], bar: 0x5c4634,
    seats: [['booth', -4.45, 3.2, 0, 1.9], ['booth', -4.45, -3.0, 0, 1.9], ['table', -1.3, 1.6, 0.5, 3], ['table', 1.0, -1.6, 0.5, 3]],
    hang: [['lantern', -1.2, 0.2], ['lantern', 1.5, 1.2]],
    fit(k, R) {
      const { m } = k;
      // the niche: two piers and a round head built out from the wall, and the dog sat in it
      R.left(() => {
        for (const q of [-1, 1]) m.box(q * 0.86, 1.1, 0.32, 0.5, 2.2, 0.64, L.RUBBLE, 0xa0988c, { skip: 'bd' });
        m.box(0, 0.4, 0.32, 1.3, 0.8, 0.62, L.RUBBLE, 0xa89f92, { skip: 'bd' }); m.box(0, 0.83, 0.36, 1.26, 0.08, 0.76, L.FLAG, 0xb8b0a4);
        m.box(0, 2.42, 0.32, 2.3, 0.5, 0.68, L.RUBBLE, 0xa0988c, { skip: 'b' });
        m.quad([-0.62, 0.8, 0.06], [0.62, 0.8, 0.06], [0.62, 2.2, 0.06], [-0.62, 2.2, 0.06], L.RUBBLE, 0x6a635a, { sh: [1, 1, 0.6, 0.6] });
        m.at(0, 0.87, 0.36, 0, () => stoneDog(m, 1.0, 0xc2bbae));
        k.candle(-0.48, 0.87, 0.62, 0.12); k.candle(0.46, 0.87, 0.6, 0.07); k.candle(0.53, 0.87, 0.46, 0.15);
      });
      k.solid(R.X(-R.W + 0.34), 0, 0.36, 1.13, 0, -1, 9);
      // walls you could sit behind and not be found
      for (const z of [1.75, -1.55]) { m.box(R.X(-R.W + 1.1), 0.85, z, 2.2, 1.7, 0.34, L.RUBBLE, 0xa49c90, { skip: 'd', foot: 0.7 }); m.box(R.X(-R.W + 1.1), 1.73, z, 2.28, 0.09, 0.42, L.FLAG, 0xb0a89c); k.solid(R.X(-R.W + 1.1), z, 1.12, 0.19, 0, -1, 1.8); }
    },
  },

  /* You sit inside the barrel. */
  staves: {
    w: 12.5, d: 10, tall: 4.1, roof: 'staves', posts: false, beams: false, wide: 2.2,
    wall: [L.PLANK, 0xa8845c], low: [L.PLANK, 0x7a5a3c], floor: [L.PLANK, 0x8e7048], hearth: [L.BRICK, 0x9a6a54], bar: 0x6a4a2e, cask: true,
    seats: [['table', -3.9, 3.4, 0.5, 3], ['table', -1.4, 2.6, 0.5, 3], ['table', 1.2, 0.9, 0.5, 3], ['table', -3.8, -3.3, 0.5, 3], ['table', -1.2, -1.2, 0.5, 3]],
    hang: [['pot', -2.4, 0.5], ['pot', 1.2, -0.6], ['pot', 1.3, 2.6]],
    fit(k, R) {
      const { m } = k;
      // the head of a tun, set in the end wall, with a tap you could put a fist in
      R.back(() => m.at(R.X(-1.6), 1.75, 0, 0, () => {
        const r = 1.5, n = 28, P = (a, q, z) => [Math.cos(a) * q, Math.sin(a) * q, z];
        for (let i = 0; i < n; i++) { const a = i * TAU / n, b = a + TAU / n; m.quad([0, 0, 0.16], P(a, r, 0.16), P(b, r, 0.16), [0, 0, 0.16], L.PLANK, 0xb48c5c); m.quad(P(a, r, 0.02), P(b, r, 0.02), P(b, r, 0.34), P(a, r, 0.34), L.PLANK, 0x6a4c30, { sh: 0.7 }); m.quad(P(a, r, 0.34), P(a, r + 0.13, 0.34), P(b, r + 0.13, 0.34), P(b, r, 0.34), L.BEAM, 0x8a6844); m.quad(P(a, r + 0.13, 0.34), P(a, r + 0.17, 0.02), P(b, r + 0.17, 0.02), P(b, r + 0.13, 0.34), L.IRON, IRON); }
        for (const y of [-0.62, 0.62]) m.box(0, y, 0.2, Math.sqrt(r * r - y * y) * 2 - 0.05, 0.2, 0.07, L.BEAM, 0x7a5838);
        m.box(0, -1.0, 0.36, 0.12, 0.14, 0.36, L.IRON, 0xb99a55); m.box(0, -0.86, 0.46, 0.3, 0.05, 0.06, L.IRON, 0xb99a55);
      }));
      R.left(() => { for (const q of [-3.4, 3.4]) for (let i = 0; i < 3; i++) m.at(q + (i - 1) * 0.42, 0, 0.12, 0, () => m.box(0, 0.95, 0, 0.13, 1.9, 0.045, L.PLANK, k.pick([0xc09a68, 0xa8845c, 0x94744e]), { tip: -0.06 })); });      // staves, leant up to season
    },
  },

  /* Hung from end to end with coats that belonged to other people. */
  tabard: {
    w: 13.5, d: 9.5, tall: 3.7, side: -1, wide: 2.3,
    wall: [L.PLASTER, 0xe8d8b0], low: [L.PLANK, 0x7a4a34], floor: [L.PLANK, 0x9a7850], hearth: [L.ASHLAR, 0xc4b89c], bar: 0x74463a, posts: false, beams: false,
    seats: [['board', -3.3, 3.0, 0, 2.6], ['board', 1.0, 0.5, PI / 2, 2.8], ['board', -1.4, -0.4, PI / 2, 2.8], ['table', -4.3, -3.4, 0.5, 3]],
    hang: [['wheel', -2.6, 1.0, 0.6, 6], ['wheel', 1.4, -0.4, 0.6, 6]],
    fit(k, R) {
      const { m } = k, COATS = [[0x8a3038, 0xe8c860, 'cross'], [0x2f4a7a, 0xe8e0cc, 'bend'], [0xd8b040, 0x2a2420, 'tower'], [0x3a6048, 0xe8e0cc, 'chevron'], [0xe4dcc8, 0x8a3038, 'lozenge'], [0x4c3a66, 0xd8b84c, 'bars']];
      R.back(() => { for (let i = 0; i < 5; i++) tabard(m, R.X(-R.W + 1.3 + i * 1.5), 2.2, ...COATS[i]); });
      R.left(() => { for (const [q, i] of [[-3.7, 5], [3.7, 1]]) tabard(m, q, 2.35, ...COATS[i]); });
      m.at(0, 0, R.D, PI, () => { for (const [q, i] of [[-R.W + 1.1, 3], [R.W - 1.1, 0]]) tabard(m, q, 2.2, ...COATS[i]); });
      // and the ceiling is cloth too: long stripes of it, let hang between the beams
      const n = 9, st = R.S.w / n, H = R.H;
      for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) {
        const x0 = -R.W + i * st, z0 = -R.D + j * R.S.d / 4, P = [];
        for (let a = 0; a <= 1; a++) { P.push([]); for (let b = 0; b <= 6; b++) P[a].push([x0 + a * st, H - 0.06 - Math.sin(b / 6 * PI) * 0.34, z0 + b / 6 * R.S.d / 4]); }
        m.skin(P, L.CLOTH, i & 1 ? 0xe8d8b0 : 0x9a3a40, { down: false, sh: (_, b) => 0.62 + Math.sin(b / 6 * PI) * 0.3 });
      }
      for (let j = 1; j < 4; j++) m.box(0, H - 0.12, -R.D + j * R.S.d / 4, R.S.w, 0.2, 0.18, L.BEAM, DARK, { skip: 'ulr' });
    },
  },

  /* No sympathy: tallow, and one lamp in a cage as a warning to the others. */
  nosympathy: {
    w: 11.5, d: 10.5, tall: 3.2,
    wall: [L.PLASTER, 0xccc4b0], low: [L.PLANK, 0x4e4a46], floor: [L.FLAG, 0x948e84], hearth: [L.ASHLAR, 0x7a7672], bar: 0x5a4636, posts: false,
    seats: [['board', -1.4, 0.9, PI / 2, 4.6], ['table', -3.9, 3.8, 0.5, 2], ['table', -3.8, -3.8, 0.5, 2]],
    hang: [['wheel', -1.4, 0.9, 0.55, 8], ['wheel', 1.9, -1.2, 0.45, 6]],
    fit(k, R) {
      const { m, rnd } = k;
      R.back(() => {
        // shelves of candle ends: one for every night they have been open, by the look of it
        for (const y of [1.45, 1.95, 2.45]) { m.box(R.X(-3.0), y, 0.13, 3.9, 0.05, 0.24, L.PLANK, 0x4e4a46); for (let x = -1.8; x < 1.85; x += 0.17 + rnd() * 0.1) { const h = 0.05 + rnd() * 0.22; if (rnd() < 0.22) k.candle(R.X(-3.0) + x, y + 0.025, 0.13, h); else m.turned(R.X(-3.0) + x, y + 0.025, 0.13, [[0.045, 0], [0.03, 0.02], [0.024, h]], 6, L.PLASTER, 0xe8dcb8, { lid: L.PLASTER }); } }
      });
      // the lamp, put out with a hammer and hung up in irons
      m.at(R.X(1.0), 2.35, R.D - 2.9, 0.3, () => { m.box(0, 0.68, 0, 0.03, 0.34, 0.03, L.IRON, IRON); m.turned(0, -0.16, 0, [[0.1, 0], [0.13, 0.1], [0.1, 0.24]], 7, L.GLASS, 0x3a2628, { from: 0.8, to: 5.2 }); m.turned(0, -0.24, 0, [[0.14, 0], [0.08, 0.08]], 8, L.IRON, 0x8a7040); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; m.box(Math.sin(a) * 0.24, 0.05, Math.cos(a) * 0.24, 0.022, 0.72, 0.022, L.IRON, IRON); } for (const y of [-0.3, 0.05, 0.4]) m.turned(0, y, 0, [[0.25, 0], [0.25, 0.035]], 12, L.IRON, IRON); m.turned(0, 0.4, 0, [[0.25, 0], [0.02, 0.14]], 8, L.IRON, IRON); });
    },
  },
};

/** What the light comes from, over (x, z). `top` is the ceiling. */
export function hangs(k, [what, x, z, r = 0.6, n = 6], top) {
  const { m } = k, y = Math.min(top - 0.95, 3.1);
  const chain = (from, w = 0.03) => m.box(x, (from + top) / 2, z, w, top - from, w, L.IRON, IRON, { skip: 'ud' });
  if (what === 'wheel') k.wheel(x, y, z, r, n, top);
  else if (what === 'horn') {
    chain(y + 0.2);
    m.turned(x, y - 0.05, z, [[0.02, -0.1], [0.12, 0], [0.14, 0.2], [0.05, 0.32]], 10, L.BEAM, DARK);
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6; m.at(x + Math.sin(a) * 0.12, y, z + Math.cos(a) * 0.12, a - PI / 2, () => antler(m, 0, 0, 0, 1, 0.95, L.PLASTER, 0xe4d8bc)); const b = a + 0.12; k.candle(x + Math.sin(b) * 0.46, y + 0.42, z + Math.cos(b) * 0.46, 0.13); }
  } else if (what === 'crown') {
    const R = 1.05; chain(y + 1.0, 0.045);
    m.turned(x, y, z, [[R, 0], [R + 0.03, 0.02], [R + 0.03, 0.3], [R, 0.32]], 28, L.IRON, GILT); m.turned(x, y, z, [[R - 0.03, 0.3], [R - 0.03, 0.02]], 28, L.IRON, GILT);
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8, tall = i & 1 ? 0.34 : 0.56, c = [Math.sin(a) * R, Math.cos(a) * R];
      m.at(x + c[0], y + 0.3, z + c[1], a, () => { m.box(0, tall / 2, 0, 0.3, tall, 0.05, L.IRON, GILT, { taper: 0.18 }); m.turned(0, tall - 0.02, 0, [[0.005, 0], [0.06, 0.06], [0.005, 0.12]], 8, L.IRON, i & 1 ? 0xf0ead8 : 0xb04050); });
      if (!(i & 1)) limb(m, [[x + c[0], y + 0.5, z + c[1], 0.03], [x + c[0] * 0.7, y + 0.95, z + c[1] * 0.7, 0.03], [x, y + 1.05, z, 0.03]], L.IRON, GILT, 6);
      m.at(x, y, z, 0, () => k.candle(Math.sin(a + TAU / 16) * (R - 0.12), 0.06, Math.cos(a + TAU / 16) * (R - 0.12), 0.18));
    }
  } else if (what === 'lantern') {
    const b = Math.min(top - 0.72, 2.3); chain(b + 0.3);
    m.box(x, b, z, 0.24, 0.36, 0.24, L.GLASS, 0xffd890, { glow: -1.6, skip: 'ud', taper: 0.8 }); m.box(x, b - 0.2, z, 0.3, 0.05, 0.3, L.IRON, IRON); m.turned(x, b + 0.18, z, [[0.22, 0], [0.03, 0.18]], 4, L.IRON, IRON, { from: PI / 4, to: PI * 2.25 }); k.flame(x, b - 0.02, z, 0.04);
  } else {                                             // a pot of lit oil in a ring
    const b = Math.min(y, 2.65); chain(b + 0.36, 0.02);
    for (let i = 0; i < 3; i++) { const a = i * TAU / 3; limb(m, [[x + Math.sin(a) * 0.15, b, z + Math.cos(a) * 0.15, 0.008], [x, b + 0.38, z, 0.008]], L.IRON, IRON, 5); }
    m.turned(x, b - 0.12, z, [[0.03, 0], [0.13, 0.05], [0.17, 0.13], [0.14, 0.14]], 12, L.IRON, 0xa8783c, { lid: L.IRON, lidTint: 0x3a2818 }); k.flame(x, b + 0.08, z, 0.05);
  }
}
