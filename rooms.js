/* ============================================================
   ROOMS — the insides of the places you can walk into

   THE EOLIAN     a round stage thrust out from one wall, a long bar
                  curving round to end at it, and two galleries on top of
                  each other, with spiral stairs up to both.
   THE PLAYHOUSE  eight sides, a yard of benches under canvas, a stage with
                  a painted front, and two galleries that stop short of it.
   EVERY INN      one low room with a hearth, a bar and tables, laid out by
                  the same hand and dressed for where it stands.

   A room is drawn with the masonry the towns are made of. It says what is
   underfoot for itself (`floor`), because there may be three floors one
   over the other, and which one is meant depends on who is asking. Nothing
   here moves: the people and what they do are in `indoors.js`.

   Angles go round from +z, where the door is, by way of +x.
   ============================================================ */

import { Mason, L, STEP_IN } from './masonry.js';
import { Hull } from './solids.js';
import { makeFire } from './fire.js';
import { COLLEGE_ROOMS, hangs } from './inns.js';
import { makeFishery } from './fishery.js';
import { makeMedica } from './medica.js';
import { makeHollows } from './hollows.js';
import { makeMains } from './mains.js';
import { makeCrucible } from './crucible.js';
import { makeDevi } from './devi.js';
import { makeMews } from './mews.js';

const THREE = window.THREE;
const PI = Math.PI, TAU = PI * 2, RAD = PI / 180;
const OAK = 0x7d6046, DARK = 0x54402f, IRON = 0x4a4c50, BRASS = 0xb99a55, MAHOGANY = 0x8a4030;
const SEEN = { visible: true };            // what a solid thing says of itself; none of these is ever hidden
const STRIDE = 0.62;                       // how far up a floor can be and still be the one you are on
const SEAT = 0.46, TALL = 0.74;
const lerp = (a, b, t) => a + (b - a) * t;

const at = (r, a, y = 0) => [Math.sin(a) * r, y, Math.cos(a) * r];
const between = (a, lo, hi) => { a = ((a - lo) % TAU + TAU) % TAU; return a <= hi - lo; };

/* Everything a room is collected in while it is being built. */
export function kit(seed) {
  const g = new THREE.Group(), m = new Mason(1e6);
  let s = (seed >>> 0) || 7;
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const k = {
    g, m, rnd, pick: a => a[(rnd() * a.length) | 0], bars: [], rounds: [], tris: [], lamps: [], lights: [], spots: [], flames: [], burners: [], panes: [],
    discs: [], levels: [], flights: [], ramps: [], spirals: [], fires: [],
  };
  /* A solid box or a solid post, between two heights. */
  k.solid = (x, z, hw, hd, rot = 0, lo = -1, hi = 9) => k.bars.push({ x, z, hw, hd, rot, lo, hi, mesh: SEEN });
  k.post = (x, z, r, lo = -1, hi = 9) => k.rounds.push([x, z, r, null, lo, hi]);
  /* Something the camera has to stay on this side of. In the mason's frame,
     like all he lays, so a thing can be built turned and still be right. */
  k.mind = (...c) => {
    const w = c.map(p => [m.o[0] + p[0] * m.c + p[2] * m.s, m.o[1] + p[1], m.o[2] - p[0] * m.s + p[2] * m.c]);
    for (const [a, b, d] of [[0, 1, 2], [0, 2, 3]]) k.tris.push(...w[a], ...w[b], ...w[d]);
  };
  k.wall = (a, b, c, d, lay, tint, o) => { m.quad(a, b, c, d, lay, tint, o); k.mind(a, b, c, d); };
  k.flame = (x, y, z, size = 0.035) => k.flames.push([m.o[0] + x * m.c + z * m.s, m.o[1] + y, m.o[2] - x * m.s + z * m.c, size]);
  k.burner = (x, y, z, size = 0.018) => { k.flame(x, y, z, size); k.burners.push(k.flames.pop()); };       // the same, burning gas
  k.light = (x, y, z, power, reach, color = 0xffc487) => k.lights.push([x, y, z, power, reach, color]);
  k.spot = (x, z, yaw, o = {}) => k.spots.push({ x, z, yaw, y: 0, ...o });

  /* ---------------- things in rooms ---------------- */
  k.mug = (x, y, z) => m.as('fine', () => m.turned(x, y, z, [[0.042, 0], [0.046, 0.11]], 8, L.PLANK, k.pick([0x9a7850, 0x7c8084, 0x8a6a48]), { lid: L.PLANK, lidTint: 0x4a3018 }));
  k.candle = (x, y, z, h = 0.09) => { m.as('fine', () => m.turned(x, y, z, [[0.05, 0], [0.05, 0.015], [0.018, 0.02], [0.016, h]], 7, L.PLASTER, 0xf2e6c8)); k.flame(x, y + h + 0.03, z, 0.022); };
  k.stool = (x, z, y = 0, tint = OAK) => {
    m.as('fine', () => { m.turned(x, y + SEAT - 0.05, z, [[0.17, 0], [0.18, 0.05]], 10, L.PLANK, tint, { lid: L.PLANK });
      for (let i = 0; i < 3; i++) { const [a, , b] = at(0.12, i * TAU / 3 + x); m.box(x + a, y + SEAT / 2 - 0.02, z + b, 0.045, SEAT, 0.045, L.BEAM, DARK, { skip: 'ud' }); } });
    k.post(x, z, 0.16, y - 1, y + 0.5);
  };
  /* One the height of a bar, with a rail for the feet. */
  k.tall = (x, z, tint = OAK) => {
    k.stool(x, z, TALL - SEAT, tint);
    m.as('fine', () => { for (let i = 0; i < 4; i++) { const a = (i + 0.5) * PI / 2; m.box(x + Math.cos(a) * 0.13, (TALL - SEAT) / 2, z + Math.sin(a) * 0.13, 0.05, TALL - SEAT, 0.05, L.BEAM, DARK, { skip: 'd' }); m.box(x + Math.cos(a - PI / 4) * 0.13, 0.24, z + Math.sin(a - PI / 4) * 0.13, i & 1 ? 0.22 : 0.04, 0.04, i & 1 ? 0.04 : 0.22, L.BEAM, DARK); } });
  };
  /* A round table with its stools, and a place at each for somebody to sit.
     Whoever sits there turns toward `see` if there is anything to look at. */
  k.table = (x, z, y = 0, r = 0.5, n = 3, turn = k.rnd() * 6, o = {}) => {
    m.as('trim', () => { m.turned(x, y + 0.7, z, [[r - 0.02, 0], [r, 0.02], [r, 0.055]], 14, L.PLANK, o.tint || OAK, { lid: L.PLANK }); });
    if (o.cask) k.barrel(x, y, z, 0.31, 0.72); else m.as('fine', () => m.turned(x, y, z, [[0.2, 0], [0.18, 0.05], [0.05, 0.12], [0.06, 0.7]], 8, L.BEAM, DARK));
    if (o.cloth) m.as('trim', () => m.turned(x, y + 0.752, z, [[r + 0.012, -0.16], [r + 0.008, 0], [r, 0.008]], 14, L.CLOTH, o.cloth, { lid: L.CLOTH, sh: [0.75, 1, 1] }));
    k.post(x, z, r, y - 1, y + 0.8);
    k.candle(x, y + 0.755, z);
    for (let i = 0; i < n; i++) {
      const a = turn + i * TAU / n, [sx, , sz] = at(r + 0.33, a), [mx, , mz] = at(r - 0.22, a + 0.25);
      k.stool(x + sx, z + sz, y, o.stool);
      k.spot(x + sx, z + sz, a + PI, { y, sit: SEAT, table: [o.cloth ? 0.76 : 0.755, 0.33] });
      if (rnd() < 0.8) k.mug(x + mx, y + 0.755, z + mz);
    }
  };
  /* A long table with a bench down either side. */
  k.board = (x, z, yaw, len = 2.2, o = {}) => m.at(x, 0, z, yaw, () => {
    m.as('trim', () => { m.box(0, 0.72, 0, len, 0.07, 0.78, L.PLANK, o.tint || OAK); for (const q of [-1, 1]) m.box(q * (len / 2 - 0.25), 0.35, 0, 0.1, 0.7, 0.6, L.BEAM, DARK, { skip: 'ud' }); });
    k.candle(0.1, 0.755, 0.05);
    const c = Math.cos(yaw), si = Math.sin(yaw), P = (a, b) => [x + a * c + b * si, z - a * si + b * c];
    k.solid(x, z, len / 2, 0.4, yaw, -1, 0.8);
    for (const q of [-1, 1]) {
      m.as('trim', () => { m.box(0, SEAT - 0.03, q * 0.72, len, 0.06, 0.3, L.PLANK, o.tint || OAK); for (const e of [-1, 1]) m.box(e * (len / 2 - 0.2), 0.21, q * 0.72, 0.07, 0.42, 0.26, L.BEAM, DARK, { skip: 'ud' }); });
      if (o.backs) m.as('trim', () => { m.box(0, 0.72, q * 0.9, len + 0.06, 1.44, 0.07, L.PLANK, o.tint || OAK); m.box(0, 1.0, q * 0.855, len - 0.12, 0.74, 0.04, L.CLOTH, o.backs); m.box(0, SEAT + 0.02, q * 0.71, len - 0.08, 0.05, 0.3, L.CLOTH, o.backs); });
      k.solid(...P(0, q * (o.backs ? 0.76 : 0.72)), len / 2, o.backs ? 0.19 : 0.15, yaw, -1, o.backs ? 1.45 : 0.5);
      for (let i = 0, n = Math.floor(len / 0.72); i < n; i++) { const e = (i + 0.5 - n / 2) * 0.74, [sx, sz] = P(e, q * 0.72); k.spot(sx, sz, yaw + (q > 0 ? PI : 0), { sit: SEAT, table: [0.755, 0.33] }); if (rnd() < 0.75) k.mug(e + 0.15, 0.755, q * 0.16); }
    }
  });
  k.barrel = (x, y, z, r = 0.3, h = 0.85) => { const t = k.pick([0x8a6a48, 0x7a5c40, 0x94744e]); m.turned(x, y, z, [[r * 0.8, 0], [r, h / 2], [r * 0.8, h]], 12, L.PLANK, t, { sh: [0.7, 1, 0.95], lid: L.PLANK }); for (const f of [0.16, 0.78]) m.turned(x, y + h * f, z, [[r * 0.95, 0], [r * 0.96, 0.06]], 12, L.IRON, IRON); };
  /* Barrels lying in a cradle with a tap in each, their ends toward +z. */
  k.casks = (x, y, z, n) => { for (let i = 0; i < n; i++) m.at(x + (i - (n - 1) / 2) * 0.66, y + 0.36, z, 0, () => {
    const R = 0.3, t = k.pick([0x8a6a48, 0x7a5c40]);
    for (let j = 0; j < 12; j++) { const a = j * TAU / 12, b = a + TAU / 12, P = (q, rr, zz) => [Math.cos(q) * rr, Math.sin(q) * rr, zz]; m.quad(P(a, R, 0.35), P(b, R, 0.35), P(b, R * 0.8, -0.35), P(a, R * 0.8, -0.35), L.PLANK, t, { sh: 0.8 }); m.quad([0, 0, 0.3], P(a, R, 0.35), P(b, R, 0.35), [0, 0, 0.3], L.PLANK, 0xa08058); }
    m.box(0, -0.18, 0.4, 0.05, 0.06, 0.14, L.IRON, BRASS); m.box(0, -0.36, 0, 0.6, 0.12, 0.5, L.BEAM, DARK);
  }); };
  /* Shelves on a wall with bottles standing along them. */
  k.shelves = (w, y0, rows, tint = DARK) => { for (let i = 0; i < rows; i++) {
    const y = y0 + i * 0.46;
    m.as('trim', () => m.box(0, y, 0.15, w, 0.05, 0.28, L.PLANK, tint));
    m.as('fine', () => { for (let e = -w / 2 + 0.14; e < w / 2 - 0.1; e += 0.13 + rnd() * 0.12) { const h = 0.17 + rnd() * 0.13, r = 0.035 + rnd() * 0.025; m.turned(e, y + 0.025, 0.14, [[r, 0], [r, h * 0.62], [r * 0.35, h * 0.8], [r * 0.4, h]], 7, L.GLASS, k.pick([0x4a6a4a, 0x7a5a2a, 0x5a3a3a, 0x8a9a9a, 0x3a4a6a]), { sh: 1 }); } });
  } };
  /* A lamp on a wall: a brass arm and a glass. */
  k.sconce = (x, y, z, size = 0.05) => { m.as('trim', () => { m.box(x, y - 0.12, z + 0.1, 0.03, 0.03, 0.2, L.IRON, BRASS); m.box(x, y - 0.1, z + 0.01, 0.1, 0.22, 0.02, L.IRON, BRASS); m.turned(x, y - 0.1, z + 0.19, [[0.05, 0], [0.06, 0.03]], 8, L.IRON, BRASS); }); k.flame(x, y, z + 0.19, size); };
  /* A ring of candles hung from the roof. */
  k.wheel = (x, y, z, r, n, top) => {
    m.as('trim', () => {
      m.turned(x, y, z, [[r + 0.04, 0], [r + 0.04, 0.1]], 24, L.IRON, BRASS); m.turned(x, y, z, [[r - 0.04, 0.1], [r - 0.04, 0]], 24, L.IRON, BRASS); m.turned(x, y, z, [[r + 0.04, 0.1], [r - 0.04, 0.1]], 24, L.IRON, BRASS);
      for (let i = 0; i < 2; i++) m.box(x, y + 0.05, z, r * 2, 0.05, 0.05, L.IRON, BRASS, { yaw: i * PI / 2 });
      m.box(x, (y + top) / 2, z, 0.035, top - y, 0.035, L.IRON, IRON, { skip: 'ud' });
    });
    for (let i = 0; i < n; i++) { const [a, , b] = at(r, i * TAU / n); k.candle(x + a, y + 0.1, z + b, 0.13); }
  };
  /* A hearth against a wall, in the wall's own frame. */
  k.hearth = (w, h, lay, tint, o = {}) => {
    const d = o.deep || 0.75, W = w / 2, J = o.jamb || 0.42, H = h;
    for (const q of [-1, 1]) m.box(q * (W - J / 2), H / 2, d / 2, J, H, d, lay, tint, { skip: 'bd' });
    m.box(0, H + 0.24, d / 2, w, 0.48, d, lay, tint, { skip: 'b' });
    m.as('trim', () => m.box(0, H + 0.53, d / 2 + 0.06, w + 0.24, 0.11, d + 0.16, L.BEAM, o.mantel || DARK));
    // the back of it stands clear of the wall's own boards, which came through it; black with soot, and blackest at the top
    m.quad([-W + J, 0, 0.12], [W - J, 0, 0.12], [W - J, H, 0.12], [-W + J, H, 0.12], L.BRICK, 0x3a2c26, { sh: [0.75, 0.75, 0.22, 0.22] });
    m.box(0, 0.03, d / 2 + 0.35, w + 0.1, 0.1, d + 0.7, L.FLAG, o.flag || 0x8a8478, { skip: 'd' });
    const c = o.ceiling || 3.6;                          // the breast goes on up to the ceiling, narrower
    m.quad([-W * 0.8, H + 0.58, d * 0.75], [W * 0.8, H + 0.58, d * 0.75], [W * 0.62, c, d * 0.55], [-W * 0.62, c, d * 0.55], lay, tint);
    m.quad([W * 0.8, H + 0.58, d * 0.75], [W * 0.8, H + 0.58, 0], [W * 0.62, c, 0], [W * 0.62, c, d * 0.55], lay, tint, { sh: 0.85 });
    m.quad([-W * 0.8, H + 0.58, 0], [-W * 0.8, H + 0.58, d * 0.75], [-W * 0.62, c, d * 0.55], [-W * 0.62, c, 0], lay, tint, { sh: 0.85 });
    k.mind([-W, 0, d], [W, 0, d], [W, c, d * 0.8], [-W, c, d * 0.8]); k.mind([W, 0, d], [W, 0, 0], [W, c, 0], [W, c, d]); k.mind([-W, 0, 0], [-W, 0, d], [-W, c, d], [-W, c, 0]);
    const wide = (W - J) * 1.24, z = d * 0.5;              // the fire, and the pair of irons it is laid across
    m.as('fine', () => { for (const q of [-1, 1]) { m.box(q * wide * 0.36, 0.115, z + 0.02, 0.03, 0.03, 0.62, L.IRON, 0x26241f); m.turned(q * wide * 0.36, 0.08, z + 0.33, [[0.03, 0], [0.018, 0.06], [0.018, 0.27], [0.034, 0.30], [0.03, 0.35], [0.001, 0.37]], 8, L.IRON, 0x26241f); } });
    k.fires.push([m.o[0] + z * m.s, m.o[1] + 0.08, m.o[2] + z * m.c, Math.atan2(m.s, m.c), wide]);
  };
  /* A window, looked at from inside: the light of the day in a frame. */
  k.window = (x, y, w, h, tint = DARK) => {
    const P = (a, b) => { const q = [x + a, y + b, 0.02]; return [m.o[0] + q[0] * m.c + q[2] * m.s, m.o[1] + q[1], m.o[2] - q[0] * m.s + q[2] * m.c]; };
    k.panes.push([P(-w / 2, 0), P(w / 2, 0), P(w / 2, h), P(-w / 2, h)]);
    m.as('trim', () => {
      for (const q of [-1, 1]) m.box(x + q * (w / 2 + 0.05), y + h / 2, 0.05, 0.12, h + 0.2, 0.12, L.BEAM, tint, { skip: 'b' });
      m.box(x, y - 0.06, 0.1, w + 0.34, 0.1, 0.24, L.BEAM, tint, { skip: 'b' }); m.box(x, y + h + 0.05, 0.05, w + 0.22, 0.12, 0.12, L.BEAM, tint, { skip: 'b' });
    });
    m.as('fine', () => { for (let i = 1; i < 3; i++) m.box(x + (i / 3 - 0.5) * w, y + h / 2, 0.03, 0.03, h, 0.03, L.IRON, IRON, { skip: 'bud' }); for (let i = 1; i < 3; i++) m.box(x, y + h * i / 3, 0.03, w, 0.03, 0.03, L.IRON, IRON, { skip: 'blr' }); });
  };
  /* A door from inside, in the wall's frame, `w` wide. */
  k.door = (w, h, tint = 0x7a4a30, leaves = 1) => {
    m.box(0, h / 2, 0.03, w, h, 0.08, L.PLANK, tint, { skip: 'b' });
    m.as('trim', () => {
      for (const q of [-1, 1]) m.box(q * (w / 2 + 0.09), h / 2, 0.08, 0.2, h, 0.18, L.BEAM, DARK, { skip: 'bd' });
      m.box(0, h + 0.1, 0.09, w + 0.56, 0.24, 0.22, L.BEAM, DARK, { skip: 'b' });
      if (leaves > 1) m.box(0, h / 2, 0.08, 0.05, h, 0.04, L.BEAM, DARK, { skip: 'b' });
      for (const y of [0.35, h - 0.35]) m.box(0, y, 0.085, w * 0.9, 0.07, 0.02, L.IRON, IRON, { skip: 'b' });
      m.box(w * (leaves > 1 ? 0.08 : 0.36), h * 0.47, 0.13, 0.05, 0.16, 0.06, L.IRON, BRASS);
    });
  };
  return k;
}

/* ------------------------------------------------------------
   Round rooms: a floor, galleries round it, and the way up
   ------------------------------------------------------------ */

/** A room of `n` sides, `a` metres from the middle to the face of one. */
function hall(k, n, a) {
  const A = PI / n, { m } = k, wide = 2 * a * Math.tan(A);
  const H = { n, a, A, wide };
  /* How far the wall is from the middle on a bearing. */
  H.wallAt = q => { const d = ((q + A) % (2 * A) + 2 * A) % (2 * A) - A; return a / Math.cos(d); };
  /* Work on one side, standing in the room looking at it: +z is toward you. */
  H.side = (i, y, fn) => m.at(0, y, 0, i * 2 * A, () => m.at(0, 0, a, PI, fn));
  /* A flat piece of a ring between two bearings, facing up or down. */
  H.flat = (r0, r1, y, a0, a1, up, lay, tint, o) => {
    const p = [at(r1(a0), a0, y), at(r1(a1), a1, y), at(r0, a1, y), at(r0, a0, y)];
    m.quad(...(up ? p : [p[1], p[0], p[3], p[2]]), lay, tint, o);
  };
  /* An upright piece of a cylinder, facing the middle or away from it. */
  H.curve = (r, y0, y1, a0, a1, inward, lay, tint, o) => {
    const p = inward ? [a1, a0] : [a0, a1];
    m.quad(at(r, p[0], y0), at(r, p[1], y0), at(r, p[1], y1), at(r, p[0], y1), lay, tint, o);
  };
  const STEP = 5 * RAD;
  /* A rail along part of a ring, which can be leaned on, and jumped. */
  H.rail = (r, y, a0, a1, o = {}) => {
    const parts = Math.max(1, Math.round((a1 - a0) / STEP)), part = (a1 - a0) / parts;
    for (let i = 0; i < parts; i++) {
      const c = a0 + part * (i + 0.5), w = 2 * r * Math.tan(part / 2), [x, , z] = at(r, c);
      m.at(x, y, z, c, () => {
        m.as('trim', () => { m.box(0, 0.97, 0, w + 0.02, 0.08, 0.15, L.BEAM, o.tint || DARK, { skip: 'lr' }); m.box(0, 0.1, 0, w + 0.02, 0.1, 0.1, L.BEAM, o.tint || DARK, { skip: 'lr' }); });
        const many = Math.max(2, Math.round(w / 0.2));
        m.as('fine', () => { for (let i = 0; i < many; i++) m.turned((i + 0.5 - many / 2) * w / many, 0.14, 0, [[0.03, 0], [0.045, 0.2], [0.022, 0.42], [0.034, 0.8]], 6, L.BEAM, o.spindle || o.tint || OAK); });
      });
      k.solid(x, z, w / 2, 0.08, c, y - 0.3, y + 1);
    }
  };
  /* The galleries. `holes` are the stairs that come up through this one. */
  H.gallery = (y, inner, o = {}) => {
    const holes = k.flights.filter(f => f.y1 === y), thick = 0.3, gap = o.gap;
    k.levels.push({ y, inner, gap, holes });
    for (let q = 0; q < TAU - 1e-6; q += STEP) {
      const c = q + STEP / 2;
      if (gap && between(c, ...gap)) continue;
      const hole = holes.find(f => between(c, f.lo, f.hi)), out = hole ? () => hole.r0 : H.wallAt;
      const sh = { sh: [0.62, 0.62, 1, 1] };
      H.flat(inner, out, y, q, q + STEP, true, L.PLANK, o.floor || 0x9a7a58, sh);
      H.flat(inner, out, y - thick, q, q + STEP, false, L.PLANK, o.under || 0x8a6a4c, { sh: [0.5, 0.5, 0.9, 0.9] });
      H.curve(inner, y - thick - 0.08, y + 0.06, q, q + STEP, true, L.BEAM, o.beam || DARK);
      if (hole) H.curve(hole.r0, y - thick, y, q, q + STEP, false, L.BEAM, DARK);
      const e = Math.min(out(q), out(q + STEP));
      k.mind(at(inner, q, y), at(inner, q + STEP, y), at(e, q + STEP, y), at(e, q, y));
      k.mind(at(inner, q, y - thick), at(inner, q + STEP, y - thick), at(e, q + STEP, y - thick), at(e, q, y - thick));
      k.mind(at(inner, q, y - thick), at(inner, q + STEP, y - thick), at(inner, q + STEP, y), at(inner, q, y));
      // joists, coming out from the wall
      if (!hole) m.as('trim', () => { const [x, , z] = at((inner + H.a) / 2, c); m.box(x, y - thick - 0.07, z, 0.13, 0.16, H.a - inner, L.BEAM, o.beam || DARK, { yaw: c, skip: 'ufb' }); });
    }
    if (gap) { H.rail(inner + 0.08, y, gap[1], gap[0] + TAU, o); for (const e of gap) {                 // the ends, beside the stage
      const [x, , z] = at((inner + H.a) / 2, e), w = H.a - inner;
      m.at(x, y, z, e + PI / 2, () => { m.as('trim', () => { m.box(0, 0.97, 0, w, 0.08, 0.13, L.BEAM, DARK); m.box(0, 0.42, 0, w, 1.4, 0.1, L.PLANK, o.under || 0x8a6a4c); }); });
      k.solid(x, z, w / 2, 0.1, e + PI / 2, y - 0.3, y + 1);
    } } else if (o.doors) {                        // where a stair comes up to the edge of it
      const wide = 0.5 / inner;
      o.doors.forEach((q, i) => H.rail(inner + 0.08, y, q + wide, (o.doors[i + 1] ?? o.doors[0] + TAU) - wide, o));
    } else H.rail(inner + 0.08, y, 0, TAU, o);
    for (const f of holes) {
      const foot = f.a0, [x, , z] = at((f.r0 + H.a) / 2, foot), w = H.a - f.r0;
      m.at(x, y, z, foot + PI / 2, () => m.as('trim', () => { m.box(0, 0.97, 0, w, 0.08, 0.1, L.BEAM, DARK); for (let i = 0; i < 5; i++) m.box((i - 2) * w / 5, 0.5, 0, 0.05, 0.95, 0.05, L.BEAM, OAK, { skip: 'ud' }); }));
      k.solid(x, z, w / 2, 0.08, foot + PI / 2, y - 0.3, y + 1);
      H.rail(f.r0, y, f.lo, f.hi, o);
    }
  };
  /* A stair up the wall between two bearings: solid under, and railed. Say
     all of a storey's before its gallery, or the gallery has no hole in it. */
  H.flight = (y0, y1, a0, a1, r0, o = {}) => {
    const lo = Math.min(a0, a1), hi = Math.max(a0, a1), steps = Math.round((y1 - y0) / 0.185), d = (a1 - a0) / steps;
    const f = { y0, y1, a0, a1, lo, hi, r0 }, out = () => H.a / Math.cos(A);
    k.flights.push(f);
    for (let i = 0; i < steps; i++) {
      const p = a0 + d * i, q = p + d, [b, c] = d > 0 ? [p, q] : [q, p], y = y0 + (y1 - y0) * (i + 1) / steps, under = y - (y1 - y0) / steps;
      H.flat(r0, out, y, b, c, true, L.PLANK, 0xa88460, { sh: 0.95 });
      const e = [at(r0, p, under), at(out(), p, under), at(out(), p, y), at(r0, p, y)];
      m.quad(...(d > 0 ? [e[1], e[0], e[3], e[2]] : e), L.PLANK, 0x7a5c40);
      H.curve(r0, y0, y, b, c, true, L.PLANK, o.side || 0x9a7450, { sh: [0.7, 0.7, 0.95, 0.95] });
      if (i % 2 === 0) { const w = 2 * r0 * Math.tan(Math.abs(d)), [x, , z] = at(r0, p + d); m.at(x, y, z, p + d, () => m.as('trim', () => { m.box(0, 0.95, 0, w + 0.05, 0.07, 0.1, L.BEAM, DARK, { lean: (d > 0 ? 1 : -1) * Math.atan2(2 * (y1 - y0) / steps, w) }); m.box(0, 0.45, 0, 0.05, 0.95, 0.05, L.BEAM, OAK, { skip: 'ud' }); })); }
    }
    for (let i = 0; i < 6; i++) {
      const p = a0 + (a1 - a0) * i / 6, q = a0 + (a1 - a0) * (i + 1) / 6, h = t => y0 + (y1 - y0) * t / 6;
      k.mind(at(r0, p, y0), at(r0, q, y0), at(r0, q, h(i + 1)), at(r0, p, h(i))); k.mind(at(r0, p, h(i)), at(r0, q, h(i + 1)), at(out(), q, h(i + 1)), at(out(), p, h(i)));
      const c = (p + q) / 2, [x, , z] = at(r0, c);
      k.solid(x, z, r0 * Math.abs(q - p) / 2 + 0.02, 0.09, c, y0 - 0.3, y1);
    }
    // the back of it, where it is as high as a wall
    const [x, , z] = at((r0 + H.a) / 2, a1), w = H.a - r0, B = [at(r0, a1, y0), at(out(), a1, y0), at(out(), a1, y1 - 0.31), at(r0, a1, y1 - 0.31)];
    m.quad(...(d > 0 ? B : [B[1], B[0], B[3], B[2]]), L.PLANK, o.side || 0x9a7450, { sh: 0.75 });
    k.mind(...B);
    k.solid(x, z, w / 2, 0.08, a1 + PI / 2, y0 - 0.3, y1 - 0.6);
  };
  /* A stair that winds up round a post of its own, `r` of the way out on the
     bearing `q`, to a landing that a short bridge joins to the edge of a
     gallery. `turn` is how far round it goes, which settles where the foot
     is. One flight may stand on another: `on` says it does. */
  H.spiral = (r, q, y0, y1, edge, turn, o = {}) => {
    const R = 1.4, L = 25 * RAD, [cx, , cz] = at(r, q), n = Math.round((y1 - y0) / 0.185), d = turn / n, rise = (y1 - y0) / n, a0 = q - L - turn;
    const put = (rr, a) => { const [x, , z] = at(rr, a); return [cx + x, cz + z]; };
    const wedge = (b, c, y) => {
      const p = [at(R, b, y), at(R, c, y), at(0.1, c, y), at(0.1, b, y)], u = p.map(v => [v[0], y - 0.07, v[2]]);
      m.quad(...p, L.PLANK, 0xb08a60, { sh: 0.95 }); m.quad(u[1], u[0], u[3], u[2], L.PLANK, 0x8a6a4c, { sh: 0.7 });
      m.quad(u[0], p[0], p[3], u[3], L.PLANK, 0x7a5c40); m.quad(p[1], u[1], u[2], p[2], L.PLANK, 0x7a5c40);
      k.mind(...p);
    };
    const band = (b, c, yb, yc) => {                 // the board the ends of the treads are let into
      const p = [at(R, b, yb - 0.28), at(R, c, yc - 0.28), at(R, c, yc + 0.05), at(R, b, yb + 0.05)];
      m.quad(...p, L.BEAM, MAHOGANY); m.quad(p[1], p[0], p[3], p[2], L.BEAM, MAHOGANY, { sh: 0.75 });
    };
    const rail = (c, w, y, lean) => {
      const [x, , z] = at(R, c);
      m.at(x, y, z, c, () => m.as('trim', () => { m.box(0, 0.95, 0, w + 0.05, 0.07, 0.09, L.BEAM, MAHOGANY, { lean }); m.turned(0, 0.03, 0, [[0.028, 0], [0.042, 0.22], [0.022, 0.45], [0.03, 0.92]], 6, L.BEAM, 0xa87a4a); }));
    };
    m.at(cx, 0, cz, 0, () => {
      m.turned(0, y0, 0, [[0.13, 0], [0.13, y1 - y0 + 1.05], [0.19, y1 - y0 + 1.1], [0.15, y1 - y0 + 1.25], [0, y1 - y0 + 1.33]], 12, L.BEAM, DARK);
      for (let i = 0; i < n; i++) {
        const b = a0 + d * i, y = y0 + rise * (i + 1), w = 2 * R * Math.tan(d / 2);
        wedge(b, b + d, y); band(b, b + d, y - rise, y); rail(b + d / 2, w, y - rise / 2, Math.atan2(rise, w));
        const [x, z] = put(R, b + d / 2);
        k.solid(x, z, w / 2, 0.05, b + d / 2, !o.on && y - y0 < 2.1 ? y0 - 0.3 : y - 0.35, y + 1);
      }
      for (let i = 0; i < 4; i++) {
        const b = q - L + L * i / 2, c = b + L / 2, w = 2 * R * Math.tan(L / 4);
        wedge(b, c, y1); band(b, c, y1, y1);
        if (i === 0 || i === 3) { rail(i ? q + L : q - L, 0, y1, 0); }
      }
    });
    k.spirals.push({ x: cx, z: cz, r: R, a0, turn, y0, y1, n, lo: q - L, hi: q + L });
    k.post(cx, cz, 0.14, y0 - 0.3, y1 + 1.2);
    // nobody walks in under the low half of it
    if (!o.on) { const c = a0 + turn * 2 / (y1 - y0), [x, z] = put(R / 2, c); k.solid(x, z, R / 2, 0.05, c + PI / 2, y0 - 0.3, y0 + 1.7); }
    // the head of the stair, where there is nowhere further to climb
    if (o.last) {
      const c = q + L, [x, z] = put((R + 0.1) / 2, c); k.solid(x, z, R / 2, 0.05, c + PI / 2, y1 - 0.3, y1 + 1);
      m.at(x, y1, z, c + PI / 2, () => m.as('trim', () => { m.box(0, 0.95, 0, R - 0.1, 0.07, 0.09, L.BEAM, MAHOGANY); for (const e of [-0.35, 0, 0.35]) m.box(e, 0.48, 0, 0.045, 0.92, 0.045, L.BEAM, 0xa87a4a, { skip: 'ud' }); }));
    }
    // and the bridge
    const from = 1.0, len = edge + 0.1 - r - from, [bx, bz] = put(from, q), gone = edge - r - R;
    k.ramps.push({ x: bx, z: bz, yaw: q, len: len + 0.1, hw: 0.5, y0: y1, y1, steps: 1 });
    m.at(cx, y1, cz, q, () => {
      m.box(0, -0.045, from + len / 2, 1.0, 0.1, len, L.PLANK, 0xb08a60);
      if (gone > 0.2) for (const e of [-0.5, 0.5]) m.as('trim', () => { m.box(e, -0.1, R + gone / 2, 0.09, 0.3, gone + 0.1, L.BEAM, MAHOGANY); m.box(e, 0.95, R + gone / 2, 0.09, 0.07, gone + 0.2, L.BEAM, MAHOGANY); m.box(e, 0.48, R + gone / 2, 0.045, 0.92, 0.045, L.BEAM, 0xa87a4a, { skip: 'ud' }); });
    });
    if (gone > 0.2) for (const e of [-1, 1]) { const [x, z] = put(R + gone / 2, q); k.solid(x + Math.cos(q) * 0.5 * e, z - Math.sin(q) * 0.5 * e, 0.05, gone / 2 + 0.1, q, y1 - 0.3, y1 + 1); }
  };
  H.column = (r, q, y0, y1, tint = DARK) => {
    const [x, , z] = at(r, q);
    m.as('trim', () => m.turned(x, y0, z, [[0.2, 0], [0.2, 0.22], [0.13, 0.3], [0.115, y1 - y0 - 0.5], [0.2, y1 - y0 - 0.3], [0.2, y1 - y0]], 10, L.BEAM, tint));
    k.post(x, z, 0.17, y0 - 0.3, y1);
  };
  H.ground = (lay, tint) => { for (let i = 0; i < n; i++) { const a0 = (i * 2 - 1) * A, a1 = a0 + 2 * A, r = a / Math.cos(A); m.quad(at(r, a0), at(r, a1), [0, 0, 0], [0, 0, 0], lay, tint, { sh: [0.6, 0.6, 1, 1], u0: 0, v0: 0 }); } };
  /* A roof that comes to a point, or stops at a ring `r` across. */
  H.roof = (y0, r, y1, lay, tint, beam) => {
    for (let i = 0; i < n; i++) {
      const a0 = (i * 2 - 1) * A, a1 = a0 + 2 * A, R = a / Math.cos(A);
      k.wall(at(R, a1, y0), at(R, a0, y0), at(r, a0, y1), at(r, a1, y1), lay, tint, { sh: [0.6, 0.6, 0.85, 0.85] });
      m.as('trim', () => { const l = Math.hypot(R - r, y1 - y0), [x, , z] = at((R + r) / 2, a0); m.box(x, (y0 + y1) / 2 - 0.1, z, 0.2, 0.26, l, L.BEAM, beam, { yaw: a0, tip: Math.atan2(y1 - y0, R - r) }); });
    }
  };
  return H;
}

/* Which way is up from a place, for whoever is `from` high already. `base` is
   the lowest floor there, where that is not the ground. */
export function floorOf(k, base) {
  return (x, z, from, foot) => {
    const top = from + STRIDE, r = Math.hypot(x, z), a = Math.atan2(x, z);
    let y = base ? base(x, z, top, foot) : 0;
    const up = h => { if (h <= top && h > y) y = h; };
    for (const q of k.discs) if (Math.hypot(x - q.x, z - q.z) < q.r) up(q.y);
    for (const q of k.slabs || []) if (Math.abs(x - q.x) < q.hw && Math.abs(z - q.z) < q.hd) up(q.y);
    for (const q of k.ramps) {
      const dx = x - q.x, dz = z - q.z, along = dx * Math.sin(q.yaw) + dz * Math.cos(q.yaw), across = dx * Math.cos(q.yaw) - dz * Math.sin(q.yaw);
      if (Math.abs(across) > q.hw || along < 0 || along > q.len) continue;
      const t = along / q.len; up(q.y0 + (q.y1 - q.y0) * (foot ? Math.ceil(t * q.steps) / q.steps : t));
    }
    for (const l of k.levels) if (r > l.inner && !(l.gap && between(a, ...l.gap)) && !l.holes.some(f => r > f.r0 && between(a, f.lo, f.hi))) up(l.y);
    for (const f of k.flights) {
      if (r < f.r0 || !between(a, f.lo, f.hi)) continue;
      const q = ((a - f.lo) % TAU + TAU) % TAU / (f.hi - f.lo), t = f.a1 > f.a0 ? q : 1 - q, n = Math.round((f.y1 - f.y0) / 0.185);
      up(f.y0 + (f.y1 - f.y0) * (foot ? Math.ceil(t * n) / n : t));
    }
    for (const f of k.spirals) {
      const dx = x - f.x, dz = z - f.z;
      if (Math.hypot(dx, dz) > f.r) continue;
      const b = Math.atan2(dx, dz);
      if (between(b, f.lo, f.hi)) up(f.y1);
      for (let q = ((b - f.a0) % TAU + TAU) % TAU; q <= f.turn; q += TAU) up(f.y0 + (f.y1 - f.y0) * (foot ? Math.ceil(q / f.turn * f.n) / f.n : q / f.turn));
    }
    return y;
  };
}

/* Candle flames and daylight, which light themselves. */
const FLAME = new THREE.SphereGeometry(1, 7, 6).scale(1, 1.7, 1);
/* The lens passes closer to a lamp than anybody stands, and a flame the size
   of a thumb then covers a quarter of the picture. So it dwindles to nothing
   over the last metre before the eye. */
const FLAMELIGHT = new THREE.MeshBasicMaterial({ color: 0xffd48c });      // one for every room; `letGo` leaves it be
const GASLIGHT = new THREE.MeshBasicMaterial({ color: 0x7cb4ff });
GASLIGHT.onBeforeCompile = FLAMELIGHT.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <project_vertex>',
    'transformed *= smoothstep(0.35, 1.0, length((modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz));\n#include <project_vertex>');
};
let BLOT = null;
/** `n` soft shadows on the floor, in one draw. `put(i, x, y, z, rx, rz, yaw)`
    lays one down. */
export function makeShade(n) {
  if (!BLOT) {
    const S = 64, d = new Uint8Array(S * S * 4);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const r = Math.hypot(i - S / 2 + 0.5, j - S / 2 + 0.5) / (S / 2), q = Math.max(0, 1 - r);
      d[(j * S + i) * 4 + 3] = 255 * q * q * (3 - 2 * q);
    }
    const t = new THREE.DataTexture(d, S, S); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    BLOT = new THREE.MeshBasicMaterial({ map: t, color: 0x000000, transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  }
  const s = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), BLOT, Math.max(1, n)), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), by = new THREE.Vector3();
  s.frustumCulled = false; s.renderOrder = 1; s.count = n;
  s.userData.put = (i, x, y, z, rx, rz, yaw = 0) => { s.setMatrixAt(i, M.compose(at.set(x, y + 0.012, z), Q.setFromAxisAngle(up, yaw), by.set(rx, 1, rz))); s.instanceMatrix.needsUpdate = true; };
  return s;
}

export function finish(k, o) {
  const { g, m } = k;
  m.finish(g);
  for (const [list, light] of [[k.flames, FLAMELIGHT], [k.burners, GASLIGHT]]) {
    if (!list.length) continue;
    const f = new THREE.InstancedMesh(FLAME, light, list.length), M = new THREE.Matrix4();
    list.forEach(([x, y, z, s], i) => f.setMatrixAt(i, M.makeScale(s, s, s).setPosition(x, y, z)));
    f.frustumCulled = false; g.add(f);
  }
  /* No sun comes in to throw a shadow, so whatever stands on a floor is given
     a soft dark place to stand in. Without it the furniture floats. */
  const shade = [];
  for (const [x, z, r, , lo] of k.rounds) if (r < 1.2) shade.push([x, lo || 0, z, r * 1.75, r * 1.75, 0]);
  for (const b of k.bars) if (b.hw < 4 && b.hd < 4 && !b.bare) shade.push([b.x, b.lo || 0, b.z, b.hw * 1.12 + 0.28, b.hd * 1.12 + 0.28, b.rot]);
  const under = makeShade(shade.length);
  shade.forEach((q, i) => under.userData.put(i, ...q));
  g.add(under);
  let panes = null;
  if (k.panes.length) {
    const p = [], b = new THREE.BufferGeometry();
    for (const [a, c, d, e] of k.panes) p.push(...a, ...c, ...d, ...a, ...d, ...e);
    b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    panes = new THREE.Mesh(b, new THREE.MeshBasicMaterial({ color: 0xbfd4e6, side: THREE.DoubleSide }));
    g.add(panes);
  }
  const fires = k.fires.map(([x, y, z, yaw, wide, where], i) => { const f = makeFire(where || 'hearth', wide, i + 1); f.position.set(x, y, z); f.rotation.y = yaw; g.add(f); return f; });
  /* As many lamps as a delve has, so that shaders already written will do. */
  const lights = [];
  for (let i = 0; i < 5; i++) {
    const [x, y, z, power, reach, color] = k.lights[i] || [0, 2, 0, 0, 1, 0xffffff], l = new THREE.PointLight(color, power, reach, 1.4);
    l.position.set(x, y, z); l.userData.full = power; g.add(l); lights.push(l);
  }
  g.userData = {
    pieces: { walls: [], plates: [], balls: [], crackedWall: null }, frails: [], altar: null,
    indoors: true, hull: new Hull(new Float32Array(k.tris)), rounds: k.rounds, bars: k.bars, lamps: k.lamps, spots: k.spots,
    floor: floorOf(k), lights, panes, fires, ...o,
  };
  return g;
}
const sidesOf = (n, a) => Array.from({ length: n }, (_, i) => [Math.sin(i * TAU / n), Math.cos(i * TAU / n), a]);

/* ------------------------------------------------------------
   THE EOLIAN
   ------------------------------------------------------------ */
export function makeEolian() {
  const k = kit(0x2e01), { m } = k, A = 12, H = hall(k, 12, A), [Y1, Y2, EAVE] = [3.7, 7.2, 10.2], R1 = 8.2, R2 = 8.9;
  const WALL = 0xe6c993, PANEL = 0x7a4a30, GREEN = 0x2f5a4a, SILVER = 0xdfe6ec, g = d => d * RAD;
  H.ground(L.PLANK, 0x9a7450);

  // the walls: oak to the waist, plaster over it, posts at every corner
  for (let i = 0; i < 12; i++) for (const [y, h] of [[0, Y1 - 0.3], [Y1, Y2 - Y1 - 0.3], [Y2, EAVE - Y2]]) H.side(i, y, () => {
    const w = H.wide / 2;
    m.quad([-w, 0, 0.03], [w, 0, 0.03], [w, 1.1, 0.03], [-w, 1.1, 0.03], L.PLANK, PANEL, { sh: [0.7, 0.7, 1, 1] });
    m.quad([-w, 1.1, 0], [w, 1.1, 0], [w, h + 0.3, 0], [-w, h + 0.3, 0], L.PLASTER, WALL, { sh: [1, 1, 0.75, 0.75] });
    m.as('trim', () => {
      m.box(0, 1.12, 0.06, w * 2, 0.09, 0.1, L.BEAM, DARK, { skip: 'blr' });
      m.box(-w, h / 2 + 0.15, 0.03, 0.26, h + 0.3, 0.2, L.BEAM, DARK, { skip: 'bud' });
      for (const q of [-0.5, 0, 0.5]) if (y) m.box(q * w * 1.2, 1.1 + (h - 0.8) / 2, 0.02, 0.1, h - 0.8, 0.06, L.BEAM, DARK, { skip: 'bud' });
    });
    if (y && i % 2 && y !== Y1) k.window(0, 1.35, 1.5, 1.2);
    const lit = y === 0 ? i % 10 === 1 || i === 10 : y === Y1 ? i % 3 === 0 : i % 4 === 2;
    if (lit) for (const q of [-1, 1]) k.sconce(q * w * 0.62, 1.75, 0.03);
  });
  H.side(0, 0, () => k.door(2.6, 2.6, 0x7a4028, 2));

  /* The stairs wind up out of the room itself and are met by the galleries at
     their edge, so no floor has a hole in it and nothing comes down behind the
     bar. Two go all the way up; the one by the bar stops at the first. */
  const S1 = g(38), S2 = g(322), S3 = g(135), RC = 6.75, up = g(310);
  for (const q of [S1, S2]) { H.spiral(RC, q, 0, Y1, R1, up); H.spiral(RC, q, Y1, Y2, R2, up, { on: true, last: true }); }
  H.spiral(RC, S3, 0, Y1, R1, g(490), { last: true });
  H.gallery(Y1, R1, { floor: 0x94704e, tint: MAHOGANY, spindle: 0xa87a4a, doors: [S1, S3, S2] });
  H.gallery(Y2, R2, { floor: 0x94704e, tint: MAHOGANY, spindle: 0xa87a4a, doors: [S1, S2] });
  for (let i = 0; i < 8; i++) { const q = g(22.5 + i * 45); if (i !== 5 && i !== 6) H.column(R1 + 0.12, q, 0, Y1 - 0.3); H.column(R1 + 0.5, q, Y1, Y2 - 0.3); H.column(R2 + 0.12, q, Y2, EAVE + 0.35); }
  for (const q of [238, 302]) H.column(R1 + 0.12, g(q), 0, Y1 - 0.3);
  H.roof(EAVE, 1.3, 13.6, L.PLANK, 0x8a6848, DARK);
  m.quad(at(1.4, PI * 1.25, 13.55), at(1.4, PI * 0.75, 13.55), at(1.4, PI * 0.25, 13.55), at(1.4, PI * 1.75, 13.55), L.PLANK, 0x4a3828);
  k.wheel(0, 7.3, 0, 1.9, 14, 13.5); k.lamps.push([0, 7.35, 0, 1.0]);

  /* The stage: round, and thrust out from the wall where the bar ends. The
     cloth behind it has the pipes on it that people come here to win. */
  const sx = -8.2, SR = 3.2, SY = 0.85;
  m.turned(sx, 0, 0, [[SR - 0.05, 0], [SR - 0.05, SY - 0.12]], 32, L.PLANK, PANEL, { sh: [0.6, 0.95] });
  m.as('trim', () => m.turned(sx, SY - 0.12, 0, [[SR - 0.05, 0], [SR + 0.05, 0.03], [SR + 0.05, 0.12]], 32, L.BEAM, MAHOGANY, { lid: L.PLANK, lidTint: 0xb08a60 }));
  k.discs.push({ x: sx, z: 0, r: SR, y: SY }); k.post(sx, 0, SR - 0.05, -1, SY);
  for (let i = 0; i < 9; i++) { const [x, , z] = at(SR - 0.2, g(50 + i * 10)); k.candle(sx + x, SY, z, 0.1); }
  {
    const q = g(30), [x, , z] = at(SR + 1.0, q);
    k.ramps.push({ x: sx + x, z, yaw: q + PI, len: 1.3, hw: 0.7, y0: 0, y1: SY, steps: 4 });
    for (let i = 0; i < 4; i++) m.at(sx + x, 0, z, q + PI, () => m.box(0, SY * (i + 1) / 8, 0.16 + i * 0.27 + (3 - i) * 0.0, 1.4, SY * (i + 1) / 4, 0.3, L.PLANK, 0x9a7450, { skip: 'd' }));
  }
  const BACK = -10.9;
  m.at(BACK, SY, 0, PI / 2, () => {
    const fold = [];
    for (let i = 0; i <= 44; i++) { const u = (i / 44 - 0.5) * 5.2, w = Math.sin(i * 1.25) * 0.07; fold.push([[u, 0.02, w + 0.05], [u, 1.3, w * 0.9], [u, 2.52, w * 0.4]]); }
    m.skin(fold, L.CLOTH, GREEN, { sh: (i, j) => 0.82 + Math.sin(i * 1.25) * 0.16 + j * 0.02 });
    k.mind([-2.6, 0, 0], [2.6, 0, 0], [2.6, 2.5, 0], [-2.6, 2.5, 0]);
    m.as('trim', () => {
      m.box(0, 2.5, 0.05, 5.6, 0.12, 0.14, L.BEAM, MAHOGANY);
      for (let i = 0; i < 6; i++) { const h = 0.95 - i * 0.1; m.turned((i - 2.5) * 0.19, 1.95 - h, 0.2, [[0.075, 0], [0.075, h]], 10, L.IRON, SILVER, { lid: L.IRON, lidTint: 0x30343a }); }
      m.box(0, 1.62, 0.2, 1.2, 0.09, 0.2, L.IRON, BRASS);
    });
  });
  k.solid(BACK - 0.3, 0, 0.35, 2.7, 0, -1, Y1);

  /* The bar, bent to the wall, with a man's room behind it. It begins across
     from the stage and comes round the back of the room to end against it. */
  const b0 = g(62), b1 = g(246), n = 38, RB = 8.55;
  for (let i = 0; i < n; i++) {
    const p = b0 + (b1 - b0) * i / n, q = b0 + (b1 - b0) * (i + 1) / n, c = (p + q) / 2, deep = 0.62;
    H.curve(RB, 0, 1.06, p, q, true, L.PLANK, MAHOGANY, { sh: [0.6, 0.6, 1, 1] });
    H.curve(RB + deep, 0, 1.06, p, q, false, L.PLANK, PANEL);
    H.flat(RB - 0.12, () => RB + deep + 0.04, 1.13, p, q, true, L.PLANK, 0xa85038);
    m.as('trim', () => { H.curve(RB - 0.12, 1.04, 1.13, p, q, true, L.BEAM, 0xa85038); H.flat(RB - 0.12, () => RB, 1.04, p, q, false, L.BEAM, DARK); if (i % 2) H.curve(RB - 0.02, 0.1, 1.0, c - 0.012, c + 0.012, true, L.BEAM, DARK); });
    const [x, , z] = at(RB + deep / 2, c); k.solid(x, z, RB * (q - p) / 2 + 0.05, deep / 2 + 0.06, c, -1, 1.15);
    if (i % 3 === 1) { const [cx, , cz] = at(RB + 0.42, c); k.candle(cx, 1.13, cz, 0.14); } else if (i % 3 === 2) { const [cx, , cz] = at(RB + 0.2, c); k.mug(cx, 1.13, cz); }
  }
  for (const [e, x] of [[b0, -1], [b1, 1]]) { const p = [at(RB, e, 0), at(RB + 0.62, e, 0), at(RB + 0.62, e, 1.1), at(RB, e, 1.1)]; m.quad(...(x > 0 ? p : [p[1], p[0], p[3], p[2]]), L.PLANK, MAHOGANY, { sh: 0.85 }); }
  for (const i of [3, 4, 5, 6, 7]) H.side(i, 0, () => { k.shelves(5.4, 1.35, 4); m.at(0, 0, 0.42, 0, () => k.casks(0, 0.2, 0, 7)); });
  for (const q of [90, 120, 150, 180, 210]) { const [x, , z] = at(11.5, g(q)); k.solid(x, z, 3, 0.5, g(q), -1, 3); }
  for (const q of [73, 82, 91, 101, 113, 157, 166, 175, 186, 195, 211, 220]) { const [x, , z] = at(8.05, g(q)); k.tall(x, z, MAHOGANY); k.spot(x, z, g(q), { sit: TALL + 0.02, table: [1.13, 0.38], bar: true }); }

  { const [x, , z] = at(8.05, g(238)); k.tall(x, z, MAHOGANY); }                // Stanchion's own, at the stage end

  // tables on the floor, and benches let into the wall of the first gallery
  for (const [x, z, c] of [[-2.9, -2.6, 3], [-2.7, 2.7, 4], [-0.2, 0.2, 4], [-0.3, -4.9, 4], [0.5, 4.4, 3], [3.1, -2.0, 3], [3.4, 2.1, 4], [-3.5, -4.9, 3], [6.1, 0.4, 3]]) k.table(x, z, 0, 0.5, c);
  for (const i of [3, 4]) {
    H.side(i, Y1, () => { m.box(0, 0.23, 0.35, 4.4, 0.46, 0.62, L.PLANK, PANEL, { skip: 'bd' }); m.box(0, 0.49, 0.36, 4.4, 0.06, 0.6, L.CLOTH, GREEN, { skip: 'bd' }); m.as('trim', () => { for (const q of [-1, 1]) m.box(q * 2.3, 1.5, 0.35, 0.22, 3.0, 0.66, L.BEAM, DARK, { skip: 'bd' }); m.box(0, 2.75, 0.35, 4.6, 0.3, 0.6, L.BEAM, DARK, { skip: 'b' }); }); });
    const c = i * 2 * H.A, [x, , z] = at(11.65, c); k.solid(x, z, 2.45, 0.36, c, Y1 - 0.2, Y1 + 0.5);
    for (const e of [-1.5, -0.5, 0.6, 1.6]) { const [px, , pz] = at(11.55, c); k.spot(px + Math.cos(c) * e, pz - Math.sin(c) * e, c + PI, { y: Y1, sit: 0.52 }); }
  }
  // and up in the galleries, tables back from the rail and people along it
  for (const [q, c] of [[80, 3], [104, 2], [196, 3], [0, 3], [262, 2], [282, 2]]) { const [x, , z] = at(q > 70 && q < 140 ? 9.6 : 10.1, g(q)); k.table(x, z, Y1, 0.4, c); }
  for (const q of [70, 118, 152, 172, 14, 345, 248]) { const [x, , z] = at(R1 + 0.5, g(q)); k.spot(x, z, g(q) + PI, { y: Y1, lean: true }); }
  for (const [q, c] of [[120, 2], [60, 3], [330, 2]]) { const [x, , z] = at(10.6, g(q)); k.table(x, z, Y2, 0.4, c); }
  for (const q of [95, 140, 184, 0, 78]) { const [x, , z] = at(R2 + 0.5, g(q)); k.spot(x, z, g(q) + PI, { y: Y2, lean: true }); }

  k.light(-5.4, 4.8, 0, 2.4, 9, 0xffd9a4); k.light(0, 7.0, 0, 0.8, 26, 0xffb878);
  k.light(8.8, 2.7, 0, 0.9, 9, 0xffa860); k.light(1, 2.7, 8.6, 0.75, 9, 0xffa860); k.light(1, 2.7, -8.6, 0.75, 9, 0xffa860);
  const [kx, , kz] = at(10.0, g(100)), [tx, , tz] = at(7.75, g(232));
  return finish(k, {
    kind: 'eolian', sides: sidesOf(12, A), high: 14, start: [0, 9.6, PI], out: [0, 11.4], see: [-6.6, 0],
    stage: { x: -6.5, y: SY, z: 0, yaw: PI / 2, from: [-10.3, 0], players: 'music' }, bar: [kx, kz, g(100) + PI], counter: { r: RB, a0: b0, a1: b1 },
    /* The way Stanchion goes: from his stool, round the front of the stage and
       up the steps. Then a place beside him for whoever he brings back, and
       the way out between the tables. */
    walk: [[-5.15, -3.9], [-4.5, -2.0], [-4.35, 0], [-4.6, 2.1], [-5.55, 4.05], [-6.1, 3.64], [-6.8, 2.43]],
    beside: [-5.5, -5.35, g(228)], leave: [[-5.15, -3.9], [-4.5, -2.0], [-4.2, -0.2], [-2.3, 0.7], [-1.2, 2.4], [-1.4, 4.8], [-0.7, 8.0], [0, 10.8]],
    host: [tx, tz, Math.atan2(-6.5 - tx, -tz) + 0.35], view: { from: [-0.6, 3.2, 3.6], at: [-6.4, 1.9, 0] },
    amb: [0xd8b8a8, 0.30], key: [0xffe0b8, 0.10, [4, 14, 5]], fog: [0x1a100a, 18, 60],
  });
}

/* ------------------------------------------------------------
   THE PLAYHOUSE
   ------------------------------------------------------------ */
export function makePlayhouse() {
  const k = kit(0x9b7), { m } = k, A = 10.8, H = hall(k, 8, A), [Y1, Y2, EAVE] = [3.3, 6.4, 9.4], R1 = 7.4, R2 = 7.9, g = d => d * RAD;
  const CREAM = 0xf0e6cc, RED = 0x9a3e3a, BLUE = 0x3c5c8a, GOLD = 0xd8b45c, gap = [g(145), g(215)];
  H.ground(L.EARTH, 0xb8a078);
  for (let i = 0; i < 8; i++) for (const [y, h] of [[0, Y1 - 0.3], [Y1, Y2 - Y1 - 0.3], [Y2, EAVE - Y2]]) H.side(i, y, () => {
    const w = H.wide / 2;
    m.quad([-w, 0, 0], [w, 0, 0], [w, h + 0.3, 0], [-w, h + 0.3, 0], y ? L.PLASTER : L.BRICK, y ? CREAM : 0xb8806a, { sh: [0.8, 0.8, 0.7, 0.7] });
    m.as('trim', () => { for (const q of [-1, -0.5, 0.5]) m.box(q * w, h / 2 + 0.15, 0.03, 0.24, h + 0.3, 0.16, L.BEAM, DARK, { skip: 'bud' }); m.box(0, h - 0.25, 0.04, w * 2, 0.16, 0.12, L.BEAM, DARK, { skip: 'blr' }); });
    if (y && i !== 4) { k.window(0, 1.0, 1.0, 1.1); } else if (i !== 4 && i) k.sconce(w * 0.5, 1.8, 0.1);
  });
  H.side(0, 0, () => k.door(2.2, 2.4, 0x7c3a30, 2));
  H.flight(0, Y1, g(35), g(70), 9.35); H.flight(0, Y1, g(325), g(290), 9.35);
  H.gallery(Y1, R1, { gap, tint: RED, spindle: CREAM, floor: 0xa08058 });
  H.flight(Y1, Y2, g(95), g(130), 9.35); H.flight(Y1, Y2, g(265), g(230), 9.35);
  H.gallery(Y2, R2, { gap, tint: BLUE, spindle: CREAM, floor: 0xa08058 });
  for (let i = 0; i < 8; i++) { const q = g(22.5 + i * 45); if (between(q, ...gap)) continue; H.column(R1 + 0.12, q, 0, Y1 - 0.3, 0x8a6a4c); H.column(R1 + 0.5, q, Y1, Y2 - 0.3, 0x8a6a4c); H.column(R2 + 0.12, q, Y2, EAVE + 0.4, 0x8a6a4c); }
  /* Thatch over the galleries and canvas across the middle, with the day
     coming through it. */
  H.roof(EAVE, 6.4, 10.6, L.PLANK, 0x9a7a58, DARK);
  for (let i = 0; i < 8; i++) { const a0 = (i * 2 - 1) * H.A, a1 = a0 + 2 * H.A; k.panes.push([at(6.45, a1, 10.6), at(6.45, a0, 10.6), [0, 11.3, 0], [0, 11.3, 0]]); k.mind(at(6.45, a1, 10.55), at(6.45, a0, 10.55), [0, 11.2, 0], [0, 11.2, 0]); }
  m.as('trim', () => { for (let i = 0; i < 8; i++) { const [x, , z] = at(3.2, (i * 2 - 1) * H.A); m.box(x, 10.86, z, 0.07, 0.07, 6.5, L.IRON, 0x8a7a5c, { yaw: (i * 2 - 1) * H.A, tip: Math.atan2(0.7, 6.4) }); } });
  // bunting from gallery to gallery
  m.as('fine', () => { for (const [q, c] of [[60, RED], [100, BLUE], [20, GOLD]]) for (let i = 0; i < 18; i++) {
    const t = (i + 0.5) / 18, P = f => { const [x, , z] = at(7.6 * (1 - 2 * f), g(q)); return [x, 9.6 - Math.sin(f * PI) * 0.8, z]; }, a = P(t - 0.018), b = P(t + 0.018), lo = [(a[0] + b[0]) / 2, a[1] - 0.32, (a[2] + b[2]) / 2], col = i % 2 ? c : CREAM;
    m.quad(lo, lo, b, a, L.CLOTH, col); m.quad(lo, lo, a, b, L.CLOTH, col); } });

  /* The stage: a man's chest high, out from the painted front of the house
     the players dress in. */
  const SY = 1.15, HW = 4.2, Z0 = -7.7, Z1 = -3.4, zc = (Z0 + Z1) / 2;
  m.box(0, SY / 2, zc, HW * 2, SY, Z1 - Z0, L.PLANK, 0x8a6a4c, { skip: 'dbu' });
  m.quad([-HW, SY, Z1], [HW, SY, Z1], [HW, SY, Z0], [-HW, SY, Z0], L.PLANK, 0xc09a6c);
  m.as('trim', () => { m.box(0, SY - 0.06, Z1 + 0.03, HW * 2 + 0.1, 0.14, 0.1, L.BEAM, RED); for (let i = 0; i < 9; i++) m.box((i - 4) * 1.02, SY / 2 - 0.05, Z1 + 0.03, 0.09, SY, 0.05, L.BEAM, DARK); });
  k.slabs = [{ x: 0, z: zc, hw: HW, hd: (Z1 - Z0) / 2, y: SY }];
  k.solid(0, zc, HW, (Z1 - Z0) / 2, 0, -1, SY);
  k.ramps.push({ x: HW + 1.45, z: -4.6, yaw: -PI / 2, len: 1.55, hw: 0.65, y0: 0, y1: SY, steps: 5 });
  for (let i = 0; i < 5; i++) m.box(HW + 1.3 - i * 0.29, SY * (i + 1) / 10, -4.6, 0.3, SY * (i + 1) / 5, 1.3, L.PLANK, 0x9a7450, { skip: 'd' });
  for (let i = 0; i < 9; i++) k.candle((i - 4) * 0.95, SY, Z1 - 0.18, 0.1);
  m.at(0, 0, Z0, 0, () => {
    const W = HW + 0.5, T = 5.0;
    m.quad([-W, SY, 0], [W, SY, 0], [W, T, 0], [-W, T, 0], L.PLASTER, 0xe8d6ae);
    m.quad([-W, T, 0], [W, T, 0], [W, 9.3, -0.4], [-W, 9.3, -0.4], L.PLASTER, 0xb8c6cc, { sh: [0.9, 0.9, 0.6, 0.6] });
    for (const q of [-1, 1]) m.quad(q > 0 ? [W, 0, 0] : [-W, 0, -3], q > 0 ? [W, 0, -3] : [-W, 0, 0], q > 0 ? [W, 9.3, -3] : [-W, 9.3, 0], q > 0 ? [W, 9.3, 0] : [-W, 9.3, -3], L.PLASTER, 0xd8c69e, { sh: 0.75 });
    k.mind([-W, 0, 0], [W, 0, 0], [W, 9.3, 0], [-W, 9.3, 0]); for (const q of [-1, 1]) k.mind([q * W, 0, 0], [q * W, 0, -3], [q * W, 9.3, -3], [q * W, 9.3, 0]);
    // a curtain in the middle and a door each side
    const fold = [];
    for (let i = 0; i <= 26; i++) { const u = (i / 26 - 0.5) * 2.5, w = Math.sin(i * 1.3) * 0.06; fold.push([[u, SY + 0.02, w + 0.1], [u, SY + 1.2, w + 0.09], [u, SY + 2.35, w * 0.4 + 0.08]]); }
    m.skin(fold, L.CLOTH, RED, { sh: i => 0.85 + Math.sin(i * 1.3) * 0.16 });
    for (const q of [-1, 1]) m.at(q * 2.95, SY, 0, 0, () => k.door(1.0, 2.05, BLUE));
    m.as('trim', () => {
      for (const x of [-W + 0.15, -1.55, 1.55, W - 0.15]) m.turned(x, SY, 0.2, [[0.17, 0], [0.17, 0.2], [0.12, 0.28], [0.11, 2.5], [0.2, 2.75]], 12, L.PLASTER, x * x > 9 ? RED : GOLD);
      m.box(0, SY + 2.88, 0.18, W * 2, 0.26, 0.5, L.BEAM, GOLD); m.box(0, T, 0.1, W * 2, 0.2, 0.3, L.BEAM, DARK);
      // a sun over the curtain, which is the sign of the house
      for (let i = 0; i < 16; i++) { const a = i * TAU / 16, b = a + TAU / 16, r = 0.42, c = (a + b) / 2, P = (q, rr) => [Math.cos(q) * rr, SY + 3.42 + Math.sin(q) * rr, 0.06]; m.quad([0, SY + 3.42, 0.06], P(a, r), P(b, r), [0, SY + 3.42, 0.06], L.PLASTER, GOLD); if (i % 2) m.quad(P(a, r + 0.03), P(c, r + 0.32), P(b, r + 0.03), P(b, r + 0.03), L.PLASTER, RED); }
    });
  });
  k.solid(0, Z0 - 1.5, HW + 0.55, 1.5, 0, -1, 12);

  // benches in the yard with an aisle down them, and people along the galleries
  for (let i = 0; i < 4; i++) for (const q of [-1, 1]) {
    const z = -1.0 + i * 1.5, w = 3.4 - (i === 3 ? 0.5 : 0), x = q * (0.95 + w / 2);
    m.as('trim', () => { m.box(x, SEAT - 0.03, z, w, 0.07, 0.36, L.PLANK, OAK); for (const e of [-1, 1]) m.box(x + e * (w / 2 - 0.25), 0.21, z, 0.08, 0.42, 0.3, L.BEAM, DARK, { skip: 'ud' }); });
    k.solid(x, z, w / 2, 0.18, 0, -1, 0.5);
    for (let e = 0; e < 4; e++) k.spot(x + (e - 1.5) * w / 4.2, z, PI, { sit: SEAT });
  }
  for (const [y, r, list] of [[Y1, R1, [78, 88, 112, 125, 15, 350, 338, 272, 258, 236]], [Y2, R2, [60, 84, 30, 330, 300, 280]]]) for (const q of list) { const [x, , z] = at(r + 0.5, g(q)); k.spot(x, z, g(q) + PI, { y, lean: true }); }
  // a woman who sells nuts and small beer, by the door
  m.at(-3.4, 0, 8.2, PI * 0.86, () => { m.box(0, 0.5, 0, 1.5, 1.0, 0.6, L.PLANK, 0x9a7450, { skip: 'd' }); k.barrel(1.2, 0, -0.2, 0.32, 0.9); k.candle(-0.4, 1.0, 0); k.mug(0.2, 1.0, 0.1); k.mug(0.38, 1.0, -0.06); });
  k.solid(-3.4, 8.2, 0.78, 0.32, PI * 0.86, -1, 1.05); k.post(-4.4, 7.9, 0.35, -1, 1);

  k.light(0, 4.6, -3.2, 1.3, 11, 0xffdca8); k.light(0, 8.6, 1.5, 0.45, 24, 0xffe6c8);
  k.light(7.5, 2.6, 3, 0.45, 9); k.light(-7.5, 2.6, 3, 0.45, 9); k.light(0, 2.6, 8.4, 0.45, 9);
  return finish(k, {
    kind: 'playhouse', sides: sidesOf(8, A), high: 11.4, start: [0, 8.6, PI], out: [0, 10.2], see: [0, -5],
    stage: { x: 0, y: SY, z: -4.8, yaw: 0, from: [0, -7.1], players: 'play' }, bar: [-3.75, 9.1, PI * 0.86],
    amb: [0xe6e2e0, 0.30], key: [0xfff0dc, 0.34, [2, 14, 6]], fog: [0x14110e, 20, 60], open: true,
  });
}

/* ------------------------------------------------------------
   INNS AND TAVERNS

   One plan: door in the +z wall, hearth on the left, bar on the right, a
   stair to the beds in the far corner. What it is made of, how big it is
   and who drinks there is the difference between them.
   ------------------------------------------------------------ */
const INNS = {
  wayside: { w: 11, d: 9, wall: [L.PLASTER, 0xe2d2ae], low: [L.PLANK, 0x8a6a4c], floor: [L.PLANK, 0x94785a], hearth: [L.RUBBLE, 0xa89c88], bar: 0x7d5a3c, boards: 1, tables: 3 },
  newarre: { w: 15, d: 11, wall: [L.PLASTER, 0xe6dcc6], low: [L.PLANK, 0x7a5c44], floor: [L.PLANK, 0x8a7058], hearth: [L.ASHLAR, 0x3c3a3c], bar: MAHOGANY, boards: 0, tables: 5, few: true, wide: 2.8, board: true },
  dock: { w: 12.5, d: 10, wall: [L.PLANK, 0x8a7a64], low: [L.PLANK, 0x5e5448], floor: [L.PLANK, 0x7a6a56], hearth: [L.BRICK, 0x9a6450], bar: 0x5c4a3a, boards: 3, tables: 2, nets: true, teller: true },
  hill: { w: 12.5, d: 10, wall: [L.PLASTER, 0xd8bc8c], low: [L.PLANK, 0x6a4a34], floor: [L.PLANK, 0x927252], hearth: [L.BRICK, 0xa8644e], bar: MAHOGANY, boards: 2, tables: 3, candles: true, music: true },
  atur: { w: 13, d: 10.5, wall: [L.PLASTER, 0xecdfc0], low: [L.ASHLAR, 0xd0bf98], floor: [L.FLAG, 0xb8a684], hearth: [L.ASHLAR, 0xd6c8a8], bar: 0x7a5a3a, boards: 2, tables: 3, arches: true, music: true },
  severen: { w: 13, d: 10.5, wall: [L.PLASTER, 0xeee8da], low: [L.PLANK, 0x54688a], floor: [L.FLAG, 0x9a9a96], hearth: [L.ASHLAR, 0xd8d4c8], bar: 0x6a4a3a, boards: 1, tables: 5, banners: [0x3a5cae, 0xf0e6cc], music: true },
  imre: { w: 13, d: 10.5, wall: [L.PLASTER, 0xc6d2ba], low: [L.PLANK, 0x7a4a34], floor: [L.PLANK, 0xa07c56], hearth: [L.BRICK, 0xa86c54], bar: MAHOGANY, boards: 1, tables: 5, lutes: true, music: true },
  // Anker's, by the University; the other twelve there are in `inns.js`
  anker: { w: 12.5, d: 10, wall: [L.PLANK, 0xa8764e], low: [L.PLANK, 0x6e4a32], floor: [L.PLANK, 0x8a6a4a], hearth: [L.RUBBLE, 0x948a7c], bar: MAHOGANY, boards: 2, tables: 3, music: true },
  trebon: { w: 13, d: 10.5, wall: [L.PLASTER, 0xe2d6bc], low: [L.PLANK, 0x6a523c], floor: [L.PLANK, 0x86694c], hearth: [L.RUBBLE, 0x7c7872], bar: 0x6a4e36, boards: 2, tables: 4 },
  levinshir: { w: 11.5, d: 9.5, wall: [L.PLASTER, 0xe8dcc0], low: [L.PLANK, 0x806448], floor: [L.PLANK, 0x9a7e5e], hearth: [L.RUBBLE, 0x9a9282], bar: 0x7a5c40, boards: 1, tables: 4 },
  ...COLLEGE_ROOMS,
};
/* The roads have thirty inns on them. Which of these one is goes by where it stands. */
const WAYSIDES = [
  {},
  { wall: [L.RUBBLE, 0xb8ae9a], low: [L.PLANK, 0x6a5640], hearth: [L.BRICK, 0xa06a54], bar: 0x6a4a34, boards: 2, tables: 1, tall: 3.1, candles: true },
  { wall: [L.PLANK, 0xa88a64], low: [L.PLANK, 0x5a4636], floor: [L.FLAG, 0x98907f], hearth: [L.RUBBLE, 0x8c8478], bar: 0x8a6a44, boards: 0, tables: 4, wide: 2.8 },
  { wall: [L.PLASTER, 0xd8b484], low: [L.PLANK, 0x4a6452], floor: [L.PLANK, 0xa8885e], hearth: [L.ASHLAR, 0xc8bca4], bar: MAHOGANY, boards: 1, tables: 2, tall: 3.8, lutes: true },
];
export const INN_KINDS = Object.keys(INNS);

export function makeTaproom(kind, seed = 1) {
  const S = kind === 'wayside' ? { ...INNS.wayside, ...WAYSIDES[(seed >> 1) % WAYSIDES.length] } : INNS[kind];
  const k = kit(seed), { m } = k, W = S.w / 2, D = S.d / 2, H = S.tall || 3.5, [wl, wt] = S.wall, [ll, lt] = S.low;
  const flip = S.side || (kind === 'wayside' && seed % 2 ? -1 : 1);             // one in two is the other way round
  const X = x => x * flip, atBack = S.fire === 'back', fx = -W * 0.42;              // `fx` is how far along the end wall a hearth in it goes
  if (S.tiles) for (let i = 0; i < S.w; i++) for (let j = 0; j < S.d; j++) {
    const x0 = -W + i, x1 = Math.min(W, x0 + 1), z0 = -D + j, z1 = Math.min(D, z0 + 1);
    m.quad([x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0], S.floor[0], S.tiles[i + j & 1], { u0: x0 * 0.7, v0: z0 * 0.7 });
  } else m.quad([-W, 0, D], [W, 0, D], [W, 0, -D], [-W, 0, -D], S.floor[0], S.floor[1], { u0: 0, v0: 0 });
  /* Four walls, each worked on standing in the room and looking at it. */
  const wall = (x, z, yaw, w, fn) => m.at(x, 0, z, yaw, () => {
    m.quad([-w, 0, 0.03], [w, 0, 0.03], [w, 1.05, 0.03], [-w, 1.05, 0.03], ll, lt, { sh: [0.65, 0.65, 1, 1] });
    m.quad([-w, 1.05, 0], [w, 1.05, 0], [w, H, 0], [-w, H, 0], wl, wt, { sh: [1, 1, 0.72, 0.72] });
    m.as('trim', () => { m.box(0, 1.07, 0.05, w * 2, 0.08, 0.1, L.BEAM, DARK, { skip: 'blr' }); for (const q of [-1, 1]) m.box(q * (w - 0.06), H / 2, 0.06, 0.24, H, 0.22, L.BEAM, DARK, { skip: 'bud' }); });
    fn();
  });
  wall(0, D, PI, W, () => {
    k.door(1.15, 2.15, S.banners ? 0x44608e : 0x7a4a30);
    for (const q of [-1, 1]) { k.window(q * W * 0.56, 1.2, 1.5, 1.25); k.sconce(q * W * 0.25, 1.85, 0.02); }
  });
  wall(0, -D, 0, W, () => {
    if (S.nets) m.as('fine', () => { for (let i = 0; i < 11; i++) { m.brace(-3.6 + i * 0.36, 1.5, -2.6 + i * 0.3, 3.0, 0.03, 0.02, 0.02, L.CLOTH, 0xb0a080); m.brace(-2.6 + i * 0.36, 1.5, -3.6 + i * 0.3, 3.0, 0.03, 0.02, 0.02, L.CLOTH, 0xb0a080); } });
    if (S.banners) for (const q of [-1, 1]) m.as('trim', () => { m.quad([q * 1.5 - 0.4, 1.35, 0.05], [q * 1.5 + 0.4, 1.35, 0.05], [q * 1.5 + 0.4, 3.0, 0.05], [q * 1.5 - 0.4, 3.0, 0.05], L.CLOTH, S.banners[q > 0 ? 1 : 0]); m.box(q * 1.5, 3.02, 0.06, 0.95, 0.06, 0.06, L.BEAM, DARK); });
    if (S.lutes) for (const x of [-2.2, -0.9, 0.4]) m.as('fine', () => { m.at(x, 2.0, 0.1, 0, () => { m.turned(0, 0, -0.02, [[0.02, 0], [0.13, 0.08], [0.17, 0.2], [0.11, 0.38], [0.03, 0.5]], 12, L.PLANK, k.pick([0x9a6236, 0xb87c48, 0x7a4a2c])); m.box(0, 0.68, 0.05, 0.05, 0.5, 0.04, L.BEAM, 0x4a3020); m.box(0, 0.96, 0.02, 0.08, 0.15, 0.03, L.BEAM, 0x4a3020, { tip: -0.6 }); }); });
    if (S.arches) for (const x of [-3.0, 0]) m.as('trim', () => { m.box(x, 2.1, 0.02, 1.2, 1.4, 0.06, L.ASHLAR, 0xd6c8a8, { skip: 'b' }); m.box(x, 2.05, 0.05, 0.95, 1.2, 0.05, L.PLASTER, 0x9a4a38, { skip: 'b' }); m.box(x, 2.05, 0.08, 0.42, 0.42, 0.03, L.PLASTER, 0xe2c078, { skip: 'b', lean: PI / 4 }); });
    if (atBack) { m.at(X(fx), 0, 0, 0, fire); k.sconce(X(W * 0.1), 1.95, 0.02); } else k.sconce(X(-0.4 - W * 0.05), 1.95, 0.02);
  });
  const far = () => { if (!atBack) return fire(); for (const q of [-1, 0, 1]) if (q || !S.fit || kind === 'holly') k.window(q * D * 0.56, 1.25, 1.3, 1.2); };
  wall(-W, 0, PI / 2, D, () => { if (flip < 0) barWall(); else far(); });
  wall(W, 0, -PI / 2, D, () => { if (flip < 0) far(); else barWall(); });
  function fire() {
    k.hearth(S.wide || 2.3, 1.35, ...S.hearth, { ceiling: H, mantel: S.bar });
    const o = (S.wide || 2.3) / 2;
    m.as('fine', () => { for (const x of [-0.7, -0.3, 0.55]) m.turned(x, 1.93, 0.45, [[0.05, 0], [0.07, 0.1], [0.04, 0.2], [0.05, 0.24]], 8, L.PLASTER, k.pick([0x9a6a4a, 0x6a7a80, 0xc8b890])); });
    k.candle(0.1, 1.935, 0.45, 0.16);
    if (!atBack) for (const q of [-1, 1]) k.window(q * (o + 1.35), 1.25, 1.1, 1.15);
  }
  function barWall() {
    k.shelves(4.6, 1.35, 3);
    k.casks(0, 0.12, 0.42, 5);
    /* Somebody put up a mounting board behind this bar, good dark wood, and
       has never said what it is for. */
    if (S.board) m.as('trim', () => { m.box(0, 2.95, 0.06, 1.7, 0.3, 0.07, L.PLANK, 0x2a1814, { skip: 'b' }); for (const q of [-1, 1]) m.box(q * 0.5, 2.95, 0.13, 0.04, 0.12, 0.1, L.IRON, BRASS); });
  }
  if (atBack) { k.solid(X(fx), -D + 0.4, (S.wide || 2.3) / 2 + 0.05, 0.42, 0, -1, 9); k.post(X(fx), -D + 1.15, 0.3, -1, 0.3); } else {
    k.solid(X(-W + 0.4), 0, 0.42, (S.wide || 2.3) / 2 + 0.05, 0, -1, 9);
    k.post(X(-W + 1.15), 0, 0.3, -1, 0.3);
  }
  k.solid(X(W - 0.42), 0, 0.42, 2.4, 0, -1, 9);

  /* The bar: a counter out from the wall, and room behind it. */
  const bx = W - 2.05, BL = Math.min(D - 1.6, 3.0);
  m.at(X(bx), 0, 0, -PI / 2 * flip, () => {
    m.box(0, 0.52, 0, BL * 2, 1.04, 0.55, L.PLANK, S.bar, { skip: 'd', foot: 0.7 });
    m.as('trim', () => { m.box(0, 1.08, 0.04, BL * 2 + 0.16, 0.08, 0.76, L.PLANK, S.bar); m.box(0, 0.16, 0.42, BL * 2, 0.05, 0.05, L.IRON, BRASS); for (let i = 0; i < 6; i++) m.box((i - 2.5) * BL / 3, 0.55, 0.29, 0.08, 0.9, 0.04, L.BEAM, DARK); });
    k.candle(-BL * 0.8, 1.12, 0, 0.14); k.candle(BL * 0.75, 1.12, 0.05, 0.14); for (let i = 0; i < 5; i++) k.mug((k.rnd() - 0.5) * BL * 1.4, 1.12, 0.05 + k.rnd() * 0.15);
  });
  k.solid(X(bx), 0, 0.36, BL + 0.05, 0, -1, 1.15);
  for (const z of S.teller ? [-0.87, 0.87] : [-0.62, 0.1, 0.72]) { const e = [X(bx - 0.78), z * BL]; k.tall(...e, S.bar); k.spot(...e, X(1) * PI / 2, { sit: TALL + 0.02, table: [1.12, 0.36], bar: true }); }

  // the stair to the beds, boxed in, across the far corner on the bar side
  const n = 10, rise = 2.3 / n, zs = -D + 0.55;
  for (let i = 0; i < n; i++) m.box(X(W - 4.3 + i * 0.27), rise * (i + 1) / 2, zs, 0.28, rise * (i + 1), 1.0, L.PLANK, 0x94744e, { skip: 'd' });
  m.box(X(W - 0.8), 1.15, zs, 1.6, 2.3, 1.04, L.PLANK, lt, { skip: 'd' });
  m.as('trim', () => { m.at(X(W - 0.75), 2.3, -D, 0, () => { m.box(0, 0.6, 0.02, 0.9, 1.2, 0.06, L.PLANK, 0x5c4030); }); m.box(X(W - 3.0), 2.05, zs + 0.5, 3.2, 0.07, 0.07, L.BEAM, DARK, { lean: flip * Math.atan2(2.3, 2.7) }); m.box(X(W - 4.45), 0.6, zs + 0.5, 0.12, 1.2, 0.12, L.BEAM, DARK); m.box(X(W - 1.6), 2.85, zs + 0.5, 0.12, 1.2, 0.12, L.BEAM, DARK); });
  k.solid(X(W - 2.2), zs, 2.25, 0.56, 0, -1, 9);
  k.mind([X(W - 4.4), 0, zs + 0.5], [X(W - 1.5), 2.4, zs + 0.5], [X(W), 2.4, zs + 0.5], [X(W), 0, zs + 0.5]);

  // where the tables go: a grid of places clear of the door, the hearth and the bar
  const free = [];
  for (const x of [-W + 2.3, -W + 4.6, -W + 6.7]) for (const z of [-D + 1.5, -D + 3.9, D - 3.4, D - 1.5]) {
    if (x > bx - 1.7 || (S.teller && Math.hypot(x - bx + 0.8, z) < 4.6) || (Math.abs(z) < 1.3 && x < -W + 3) || (z > D - 3.0 && Math.abs(x) < 1.7) || (z < -D + 2 && x > W - 5.6)) continue;
    free.push([x, z]);
  }
  const stage = S.spot || (S.music ? [-W + 1.35, D - 1.35] : null);
  let boards = S.boards, tables = S.tables;
  const boardsAt = (x, z, r) => { m.as('trim', () => m.turned(X(x), 0, z, [[r, 0], [r, 0.16]], 18, L.PLANK, S.bar, { lid: L.PLANK, lidTint: 0xa88460 })); k.discs.push({ x: X(x), z, r, y: 0.16 }); };
  if (S.fit) {
    /* A house with a room of its own says where everything goes. */
    for (const [what, x, z, a, b] of S.seats) {
      if (what === 'table') k.table(X(x), z, 0, a, b, undefined, { cask: S.cask, cloth: S.rich && S.cloth, tint: S.bar, stool: S.bar });
      else k.board(X(x), z, a, b, { tint: S.bar, backs: what === 'booth' && (S.cloth || 0x7a5a3a) });
    }
    const [bx0, bz0, by0] = flip < 0 ? [W, 0, -PI / 2] : [-W, 0, PI / 2];
    S.fit(k, { S, W, D, H, X, fx: X(fx), back: fn => m.at(0, 0, -D, 0, fn), left: fn => m.at(bx0, 0, bz0, by0, fn), stage: boardsAt });
  } else for (const [x, z] of free) {
    if (stage && Math.hypot(x - stage[0], z - stage[1]) < 2.1) continue;
    const jx = X(x + (k.rnd() - 0.5) * 0.3), jz = z + (k.rnd() - 0.5) * 0.3;
    if (boards > 0 && Math.abs(z) > 1) { boards--; k.board(jx, jz, (k.rnd() - 0.5) * 0.12, 1.9); } else if (tables-- > 0) k.table(jx, jz, 0, 0.48, 2 + ((k.rnd() * 3) | 0));
  }
  if (stage) { boardsAt(...stage, 1.05); k.stool(X(stage[0]), stage[1], 0.16); }
  /* Whoever tells stories has the tall stool in the middle of the bar, his back
     to it and his cup at his elbow, and the floor in front of him is kept clear
     for the children. They leave a way in to him along the front of the bar. */
  let tale = null;
  if (S.teller) {
    const x = bx - 0.72, z = 0.1, circle = [];
    k.tall(X(x), z, S.bar);
    for (const [r, n] of [[1.2, 5], [1.75, 7], [2.3, 8]]) for (let i = 0; i < n; i++) {
      const a = lerp(-1.42, 0.85, (i + 0.5) / n) + (k.rnd() - 0.5) * 0.08, q = r + (k.rnd() - 0.5) * 0.14, cx = X(x - Math.cos(a) * q), cz = z + Math.sin(a) * q;
      circle.push([cx, cz, Math.atan2(X(x) - cx, z - cz)]);
    }
    tale = { x: X(x), z, circle, cup: [X(bx - 0.12), 1.12, z + 0.5], door: [[0, D - 0.7], [X(0.6), D - 2.3]] };
  }
  if (S.hang) for (const [what, x, ...rest] of S.hang) hangs(k, [what, X(x), ...rest], H);
  else if (S.candles) for (const [x, z] of [[-1.5, 0], [2, 1.5]]) k.wheel(X(x), 2.55, z, 0.55, 8, H);
  else k.wheel(X(-0.4), 2.6, 0.2, 0.6, 6, H);
  for (let i = 0; i < 3; i++) { k.barrel(X(W - 0.5), 0, D - 0.5 - i * 0.68, 0.3, 0.85); k.post(X(W - 0.5), D - 0.5 - i * 0.68, 0.32, -1, 0.9); }

  // the ceiling and what holds it up
  if (S.roof === 'staves') {
    /* Half a barrel, end to end: staves, and the hoops round them. */
    const n = 11, lo = 2.25, P = (i, z) => { const a = PI * i / n; return [Math.cos(a) * W, lo + Math.sin(a) * (H - lo), z]; };
    for (let i = 0; i < n; i++) {
      k.wall(P(i, -D), P(i, D), P(i + 1, D), P(i + 1, -D), L.PLANK, i & 1 ? 0xa8845c : 0x96744e, { turn: true, sh: 0.8 });
      m.as('trim', () => { for (let j = 0; j < 4; j++) { const z = -D + (j + 0.5) * S.d / 4, c = (q, w) => { const [x, y] = P(q, 0); return [x * 0.985, y - 0.05, z + w]; }; m.quad(c(i, -0.12), c(i, 0.12), c(i + 1, 0.12), c(i + 1, -0.12), L.IRON, 0x5c5e62); } });
    }
  } else m.quad([W, H, D], [-W, H, D], [-W, H, -D], [W, H, -D], L.PLANK, 0x7a604a, { sh: 0.75 });
  if (S.beams !== false) m.as('trim', () => { for (let i = 0; i < 6; i++) m.box(0, H - 0.13, -D + (i + 0.5) * S.d / 6, S.w, 0.24, 0.2, L.BEAM, DARK, { skip: 'ulr' }); m.box(X(-W * 0.12), H - 0.32, 0, 0.26, 0.28, S.d, L.BEAM, DARK, { skip: 'fb' }); });
  if (S.posts !== false) for (const z of [-D * 0.42, D * 0.42]) { const x = X(-W * 0.12); m.as('trim', () => { m.box(x, H / 2, z, 0.22, H, 0.22, L.BEAM, DARK, { skip: 'ud' }); }); k.solid(x, z, 0.13, 0.13); }

  k.light(atBack ? X(fx) : X(-W + 1.3), 1.0, atBack ? -D + 1.3 : 0, 1.6, 9, 0xff8a3c); k.light(X(-0.4), 2.4, 0.2, 0.85, 11, 0xffb878);
  k.light(X(bx + 0.9), 2.5, 0, 0.8, 9, 0xffb878); k.light(X(-W * 0.4), 2.4, D - 1.4, 0.45, 8, 0xffb878); k.light(X(W * 0.3), 2.4, -D + 1.6, 0.45, 8, 0xffb878);
  return finish(k, {
    kind, sides: [[1, 0, W], [-1, 0, W], [0, 1, D], [0, -1, D]], high: H - 0.05, start: [0, D - STEP_IN, tale ? Math.atan2(tale.x, tale.z - D + STEP_IN) : PI], out: [0, D - 0.5], see: null, tale, few: !!S.few, rich: !!S.rich, plays: S.plays,
    stage: stage ? { x: X(stage[0]), y: 0.16, z: stage[1], yaw: X(1) * 2.4, sit: SEAT, players: 'house' } : tale ? { x: tale.x, y: 0, z: tale.z, yaw: X(-1) * PI / 2, sit: TALL + 0.02, players: 'teller' } : null, bar: [X(bx + 0.72), tale ? 1.7 : 0, X(-1) * PI / 2],
    amb: [0xd8b8a0, 0.30], key: [0xffdcb0, 0.10, [3, 12, 5]], fog: [0x160e08, 14, 44],
  });
}

/** The room behind a door, by the kind the town gave it. */
export function makeRoom(kind, seed) {
  return kind === 'eolian' ? makeEolian() : kind === 'playhouse' ? makePlayhouse() : kind === 'fishery' ? makeFishery(seed) : kind === 'medica' ? makeMedica(seed) : kind === 'hollows' ? makeHollows(seed) : kind === 'mains' ? makeMains(seed) : kind === 'crucible' ? makeCrucible(seed) : kind === 'mews' ? makeMews(seed) : kind === 'devi' ? makeDevi(seed) : makeTaproom(kind, seed);
}
