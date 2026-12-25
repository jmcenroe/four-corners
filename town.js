/* ============================================================
   TOWNS — six of them, authored, and no two built alike.

   TARBEAN   a port. Tall houses leaning out over the street, tarred
             board and grey plaster by the water, brick and timber up
             the hill, slate on all of it and washing across the lanes.
   ATUR      the old Empire's city. Pale dressed stone and lime wash
             under low red tile, arches, and the Church over the roofs.
   SEVEREN   the Maer's. Trade below in timber and white plaster; above
             the Sheer, tall stone, steep slate, sapphire and ivory.
   NEWARRE   one street, deep thatch, gardens, and an inn too big for it.
   IMRE      the city of the arts. No wall round it: painted plaster, brown
             tile, more glass than anywhere, and one short street from the
             road into a cobbled court with the Eolian across the end.
   THE UNIVERSITY   grey halls, and a clean town round them.
   TREBON    low board houses and dirt streets round the iron-wheel church.
             It and the Mauthen farm are laid out in `trebon.js`.

   Every plan keeps the same promises: each building sits on the ground
   under it with a plinth down into it, every solid thing puts a box in
   `userData.blockers` with its top and bottom, and the carriageway from
   each gate runs clear.
   ============================================================ */

import { Mason, L, townFloor } from './masonry.js';
import { DOCKS, landAt, SHEER, flightEnds } from './world.js';
import { trebonPlan, farmPlan } from './trebon.js';
import { collegePlan } from './college.js';
import { havenPlan } from './haven.js';
import { docksPlan, fromQuay, waterside, watersideFloor } from './docks.js';

const THREE = window.THREE;
const PI = Math.PI;

/* What each trade hangs over its counter. The mark is a handful of boxes
   on the sign board, [x, y, w, h], because a carved silhouette reads at
   forty metres and a word does not. */
const SHOP = {
  smith: { cloth: 0x8a4a38, ink: 0x2b2b2e, mark: [[0, -0.12, 0.10, 0.44], [0, 0.16, 0.52, 0.18]] },                // a hammer
  apothecary: { cloth: 0x4a7a68, ink: 0x2e4a44, mark: [[0, -0.10, 0.36, 0.32], [0, 0.16, 0.12, 0.2]] },             // a flask
  provisioner: { cloth: 0x9a854a, ink: 0x4a3f28, mark: [[0, -0.08, 0.42, 0.36], [0, 0.17, 0.22, 0.12]] },           // a sack
  changer: { cloth: 0x5a5a86, ink: 0xb09a52, mark: [[0, 0.02, 0.05, 0.44], [0, 0.2, 0.6, 0.05],                     // a balance
    [-0.26, 0.02, 0.2, 0.05], [0.26, 0.02, 0.2, 0.05]] },
  bookseller: { cloth: 0x6a3a38, ink: 0x33241e, mark: [[-0.14, 0, 0.24, 0.4], [0.14, 0, 0.24, 0.4], [0, -0.02, 0.03, 0.46]] },   // a book, open
  tailor: { cloth: 0x3f6a4a, ink: 0x2c3e30, mark: [[0, -0.04, 0.05, 0.6], [0, 0.22, 0.2, 0.06], [0.14, -0.12, 0.05, 0.36]] },      // a needle and its thread
  glassblower: { cloth: 0x4a7a94, ink: 0x2a5a74, mark: [[0, -0.12, 0.32, 0.28], [0, 0.1, 0.1, 0.2], [0.04, 0.26, 0.2, 0.06]] },   // a flask on the end of a pipe
  baker: { cloth: 0xb8844a, ink: 0x7a4e24, mark: [[0, 0, 0.56, 0.24], [0, 0.1, 0.4, 0.16]] },                                       // a loaf
  bottles: { cloth: 0x5a3a5c, ink: 0x3a2440, mark: [[0, -0.1, 0.2, 0.4], [0, 0.18, 0.08, 0.22]] },                                  // a bottle
  pawnbroker: { cloth: 0x6a6048, ink: 0xb87a40, mark: [[-0.06, 0.02, 0.32, 0.36], [0.16, 0.14, 0.16, 0.12]] },                      // a coin with a bend in it
};

const OAK = 0x7d6046, DARK_OAK = 0x634c38, GREY_OAK = 0x7a6d5c, IRON = 0x4a4c50, LAMP = 0xffd9a0;

/* A way of building. `roof.pitch` is rise over half the span. */
const STYLES = {
  // Tarbean by the water
  dock: {
    walls: [[L.PLANK, 0x8a7862], [L.PLANK, 0x6f6458], [L.PLANK, 0x94836a], [L.PLASTER, 0xb5a78a], [L.PLANK, 0x5e5850]],
    base: [L.RUBBLE, 0xa09a8c], timber: 0x6e5e4e, frame: 'sparse', roof: { lay: L.SLATE, tints: [0x6c6860, 0x625f5a, 0x756654, 0x5c5c58], pitch: 1.05 },
    floors: [2, 3], storey: 2.6, jetty: 0.4, gable: 0.75, shutter: [0x5d6b62, 0x6a5546, 0x4e5a66], stack: [L.BRICK, 0xa8705a], lit: 0.5, step: 0x8a8476,
  },
  // Tarbean up the hill
  hill: {
    walls: [[L.PLASTER, 0xd8c49a], [L.PLASTER, 0xcfa983], [L.PLASTER, 0xdcd2b8], [L.PLASTER, 0xc0b48e], [L.BRICK, 0xb87a60], [L.PLASTER, 0xb9b8a4]],
    base: [L.BRICK, 0xa06a54], timber: 0x664e3a, frame: 'full', roof: { lay: L.SLATE, tints: [0x67655f, 0x726c62, 0x7a5e4c, 0x5f5f5e], pitch: 1.1 },
    floors: [2, 3], storey: 2.75, jetty: 0.45, gable: 0.6, shutter: [0x5a6f5e, 0x7c4a3c, 0x4c617a, 0x8a7a4a], stack: [L.BRICK, 0xa8644e], lit: 0.65, step: 0x8e887a,
  },
  atur: {
    walls: [[L.PLASTER, 0xe6d3a8], [L.PLASTER, 0xdcb688], [L.PLASTER, 0xe9dfc6], [L.ASHLAR, 0xdccdaa], [L.PLASTER, 0xd29c78], [L.PLASTER, 0xe2cc98]],
    base: [L.ASHLAR, 0xd6c8a8], quoin: 0xe2d6ba, roof: { lay: L.PANTILE, tints: [0xb4785a, 0xa86c50, 0xc08a68, 0xa87a5e], pitch: 0.52 },
    floors: [2, 3], storey: 2.95, gable: 0.12, arch: true, shutter: [0x4f7a72, 0x6d8a62, 0x7a4238, 0x527090], stack: [L.PLASTER, 0xdccca8], lit: 0.6, step: 0xb4a88c,
  },
  low: {   // Severen below the Sheer
    walls: [[L.PLASTER, 0xeee8d8], [L.PLASTER, 0xe4dcc6], [L.PLASTER, 0xe9e4dc], [L.PLASTER, 0xd9d3c2]],
    base: [L.RUBBLE, 0xc4c0b4], timber: 0x76593f, frame: 'full', roof: { lay: L.SLATE, tints: [0x6b7076, 0x646a70, 0x777a7c], pitch: 1.2 },
    floors: [2, 2], storey: 2.85, jetty: 0.35, gable: 0.45, shutter: [0x3f5f92, 0x4a6e8c, 0x6d6250], stack: [L.RUBBLE, 0xb8b4a8], lit: 0.7, box: 0.35, step: 0x9c978a,
  },
  high: {  // and above it
    walls: [[L.ASHLAR, 0xe4ded0], [L.ASHLAR, 0xdcd8cc], [L.ASHLAR, 0xebe4d2]],
    base: [L.ASHLAR, 0xbfbaae], quoin: 0xf0eadc, stone: true, roof: { lay: L.SLATE, tints: [0x5e6878, 0x646c78], pitch: 1.15 },
    floors: [3, 3], storey: 3.3, gable: 0, arch: true, dormers: true, stack: [L.ASHLAR, 0xd4cec0], lit: 0.8, step: 0xaaa494,
  },
  imre: {
    walls: [[L.PLASTER, 0xe9c79e], [L.PLASTER, 0xc3d0b8], [L.PLASTER, 0xeadcae], [L.PLASTER, 0xc2d0da], [L.PLASTER, 0xdfae9c], [L.PLASTER, 0xf0e8d8], [L.BRICK, 0xc48a6c]],
    base: [L.ASHLAR, 0xd6cab4], quoin: 0xf1e9da, roof: { lay: L.PANTILE, tints: [0x94604c, 0x865644, 0xa06c52, 0x7c5648], pitch: 1.15 },
    floors: [2, 3], storey: 2.95, gable: 0.7, arch: true, dormers: true, glaze: 1.28, shutter: [0x4a6a62, 0x6c4a5e, 0x4c5f86, 0x7a5a3a], stack: [L.BRICK, 0xa86c54], lit: 0.85, box: 0.4, step: 0xa8a090,
  },
  eolian: {
    walls: [[L.PLASTER, 0xf0d8a6]], base: [L.ASHLAR, 0xdcc6a2], timber: 0x4c3020, frame: 'full', lit: 1,
  },
  playhouse: {
    walls: [[L.PLASTER, 0xf0e6cc]], base: [L.BRICK, 0xa86c54], timber: 0x5c4030, frame: 'full', roof: { lay: L.THATCH, tints: [0xb8986a], pitch: 1 }, lit: 1, stack: [L.BRICK, 0xa86c54], step: 0xa8a090,
  },
  cot: {   // Newarre
    walls: [[L.PLASTER, 0xefe6cf], [L.PLASTER, 0xe8dcc0], [L.PLASTER, 0xf0ead8], [L.RUBBLE, 0xc4b89c], [L.PLASTER, 0xe6d2ac]],
    base: [L.RUBBLE, 0xa89c84], timber: OAK, frame: 'sparse', roof: { lay: L.THATCH, tints: [0xc6a468, 0xb89a68, 0xa99270, 0xcead70], pitch: 1.15 },
    floors: [1, 1], storey: 2.6, gable: 0, shutter: [0x5f7d5a, 0x8a5a44, 0x567890, 0x9a8450], stack: [L.RUBBLE, 0xa89c84], lit: 0.7, box: 0.6, hood: false, step: 0x9a907a,
  },
};

const mix = (a, b, t) => {
  const f = k => Math.round(((a >> k) & 255) + (((b >> k) & 255) - ((a >> k) & 255)) * t) << k;
  return f(16) | f(8) | f(0);
};

/* Letters as strokes, in a box one wide and one high. */
const STROKES = {
  A: [[0, 0, 0.5, 1], [1, 0, 0.5, 1], [0.2, 0.34, 0.8, 0.34]], E: [[0, 0, 0, 1], [0, 1, 1, 1], [0, 0.52, 0.8, 0.52], [0, 0, 1, 0]], F: [[0, 0, 0, 1], [0, 1, 1, 1], [0, 0.52, 0.8, 0.52]],
  H: [[0, 0, 0, 1], [1, 0, 1, 1], [0, 0.5, 1, 0.5]], L: [[0, 0, 0, 1], [0, 0, 1, 0]], M: [[0, 0, 0, 1], [1, 0, 1, 1], [0, 1, 0.5, 0.4], [1, 1, 0.5, 0.4]],
  S: [[0, 1, 1, 1], [0, 0.5, 0, 1], [0, 0.5, 1, 0.5], [1, 0, 1, 0.5], [0, 0, 1, 0]], T: [[0, 1, 1, 1], [0.5, 0, 0.5, 1]], '-': [[0.1, 0.5, 0.9, 0.5]],
};

/* `through` is the bearing, in plan space, that a road comes in from when
   it passes through the town rather than ending there; null otherwise.
   `site` is where the plan is being laid: {x, z, y, yaw}, and `keep`,
   which is what the land already had standing there, [x, z, r] in plan
   space. The floor is cut on the same lattice as the land under it, so it
   needs to know; and a greystone was here before any house. */
export function makeTown(seed = 1, radius = 74, plan = 'grid', ground = null, through = null, site = null) {
  let s = seed >>> 0 || 7;
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const some = p => rnd() < p, pick = a => a[(rnd() * a.length) | 0], span = (a, b) => a + (b - a) * rnd();
  const at = ground || (() => 0);

  const g = new THREE.Group();
  const m = new Mason();
  const blockers = [], lights = [], shops = [];
  const block = (x, z, hw, hd, rot, lo = 0, hi = 0) => blockers.push({ x, z, hw, hd, rot, lo, hi });
  /* Whatever `fn` stands up can be broken, all of it at once: every vertex it
     lays and every box it blocks go together. It must not hold a tread, a
     lamp or a wall. Kinds are in `KINDS` in wreck.js. */
  const frails = [];
  const frail = (kind, fn) => {
    const from = blockers.length, mark = m.mark();
    fn();
    const f = { kind, spans: m.since(mark) };
    for (const b of blockers.slice(from)) b.of = f;
    if (f.spans.length && blockers.length > from) frails.push(f);
  };
  /* Doors that open. A venue is where one is, which way it looks and what is
     behind it: `indoors.js` has the rooms. */
  const homes = [], venues = [], haunts = [], over = [], posts = [];      // `haunts` is where people go; `posts`, where one stands who has no counter; `over`, what a plan had no room for
  const ajar = [];                        // the leaves of open doors: solid, but not there while the town is laid out
  /* A place that can be gone into, by its door, which stands open. That is how
     it is told from the houses either side of it. `side` hangs the leaf. */
  const opens = (x, z, yaw, kind, name, side = -1) => {
    venues.push({ x, z, yaw, kind, name });
    const h = homes.find(q => { const c = Math.cos(q.face), si = Math.sin(q.face); return Math.hypot(q.x + q.dx * c + q.front * si - x, q.z - q.dx * si + q.front * c - z) < 0.8; });
    if (!h) return;                       // the two music houses have doors of their own
    const { w, h: high, deep, leaf } = h.door;
    m.unlay(leaf);
    m.place(h.x, h.z);
    m.at(h.x, h.floor, h.z, h.face, () => m.at(h.dx, 0, h.front, 0, () => { within(w, high, -deep); swung(side * w / 2, side, w, high, (a, b, c) => m.box(a, b, c, w - 0.05, high - 0.18, 0.07, L.PLANK, h.door.tint)); }));
    const c = Math.cos(h.face), si = Math.sin(h.face), a = h.dx + side * (w / 2 + 0.08), b = h.front + w / 2;
    ajar.push({ x: h.x + a * c + b * si, z: h.z - a * si + b * c, hw: 0.09, hd: w / 2, rot: h.face + side * 0.16, lo: h.floor - 1, hi: h.floor + high });
  };
  /* What is seen through an open door `w` wide: boards, a warm wall, and a
     lamp on it. The room itself is somewhere else altogether. */
  const within = (w, h, z) => {
    const W = w / 2 + 0.55, D = z - 1.7, T = h + 0.25, F = 0.135, glow = -0.5;
    m.quad([-W, F, z], [W, F, z], [W, F, D], [-W, F, D], L.PLANK, 0x9a7650, { glow: glow * 0.4 });
    m.quad([-W, F, D], [W, F, D], [W, 1.1, D], [-W, 1.1, D], L.PLANK, 0x7a5236, { glow: glow * 0.7 });
    m.quad([-W, 1.1, D], [W, 1.1, D], [W, T, D], [-W, T, D], L.PLASTER, 0xf0d8a4, { glow, sh: [1, 1, 0.8, 0.8] });
    m.quad([-W, F, z], [-W, F, D], [-W, T, D], [-W, T, z], L.PLASTER, 0xd8b888, { glow: glow * 0.5 });
    m.quad([W, F, D], [W, F, z], [W, T, z], [W, T, D], L.PLASTER, 0xd8b888, { glow: glow * 0.5 });
    m.quad([-W, T, D], [W, T, D], [W, T, z], [-W, T, z], L.PLANK, 0x6a4e38, { glow: glow * 0.2 });
    // the back of the wall the door is in, seen past the edges of it by nobody; the lamp is what draws the eye
    m.as('trim', () => { m.box(0, 1.1, D + 0.04, W * 2, 0.07, 0.08, L.BEAM, DARK_OAK, { skip: 'blr' }); m.box(0, 1.62, D + 0.1, 0.16, 0.26, 0.16, L.GLASS, 0xffe0a0, { glow: -2.2, taper: 1.2 }); m.box(0, 1.8, D + 0.1, 0.22, 0.05, 0.22, L.IRON, IRON); });
  };
  /* A leaf hung at `x` and swung out into the street, a little past square.
     `side` is -1 when it hangs on the left. `fn` lays it, about its middle. */
  const swung = (x, side, w, h, fn) => m.at(x, 0, 0.02, side * (PI / 2 + 0.16), () => {
    fn(-side * w / 2, h / 2 + 0.07, 0);
    m.as('fine', () => { for (const f of [0.18, 0.78]) m.box(-side * w * 0.46, h * f + 0.06, 0, w * 0.8, 0.07, 0.11, L.IRON, IRON); m.box(-side * w * 0.86, h * 0.48, 0, 0.06, 0.14, 0.2, L.IRON, 0x8a7a50); });
  });
  const SILL = 0.15;                      // sills, shutters and doorsteps stand proud of a wall

  /* Is this plot free? `way` is a second road through the town, a ray from
     the middle; nothing may stand within a coach's width of it. */
  let way = null;
  const gapTo = (x, z, hw, hd, px, pz) => Math.hypot(Math.max(0, Math.abs(px - x) - hw), Math.max(0, Math.abs(pz - z) - hd));
  const fits = (x, z, hw, hd) => {
    for (const [px, pz, r] of (site && site.keep) || []) if (gapTo(x, z, hw, hd, px, pz) < r) return false;
    if (way) for (let k = 0; k <= way.run; k++) if (gapTo(x, z, hw, hd, way.dx * k, way.dz * k) < 4.6) return false;
    return true;
  };
  const clear = (x, z, r) => fits(x, z, r, r);
  const offWay = (x, z) => {
    if (!way) return 99;
    const k = Math.max(0, x * way.dx + z * way.dz);
    return Math.hypot(x - way.dx * k, z - way.dz * k);
  };

  /* Stand something on the ground at x, z facing `yaw`. */
  const stand = (x, z, yaw, fn) => { m.place(x, z); m.at(x, at(x, z), z, yaw, fn); };

  /* Imre is near enough the University to burn sympathy lamps in its
     streets, and those are redder than a candle and never flicker. */
  const LAMPS = plan === 'court' || plan === 'college' || plan === 'haven' ? { glass: 0xffb09a, cast: 0xff9c6c } : { glass: LAMP, cast: 0xffb060 };
  const light = (x, y, z, power, reach) => {
    const l = new THREE.PointLight(LAMPS.cast, power, reach, 1.6);
    l.position.set(x, y, z);
    l.userData.full = power;                   // lamps are for the dark; see renderWorld
    g.add(l); lights.push(l);
  };

  /* ============================================================
     Pieces of a building. All of these are laid in the frame of one
     wall: x along it, y up, +z out into the street.
     ============================================================ */

  /* How the light falls off down a wall and up under the eaves. */
  const SHADE = (y, h) => y < 0.02 ? 0.66 : y < 0.6 ? 0.92 : y > h - 0.02 ? 0.70 : 1;

  /* One storey of wall `w` wide with real holes in it for `holes`
     ({x, y, w, h, deep}), so a window has a depth to be in shadow. */
  const panel = (w, h, holes, lay, tint, sill = true) => {
    const X = [-w / 2, w / 2];
    for (const o of holes) X.push(o.x - o.w / 2, o.x + o.w / 2);
    X.sort((a, b) => a - b);
    const sh = y => sill ? SHADE(y, h) : (y > h - 0.02 ? 0.72 : 1);
    for (let i = 0; i + 1 < X.length; i++) {
      const a = X[i], b = X[i + 1];
      if (b - a < 0.01) continue;
      const mid = (a + b) / 2, hole = holes.find(o => Math.abs(mid - o.x) < o.w / 2);
      const Y = [0, h - 0.5, h];
      if (sill) Y.push(0.5);
      if (hole) Y.push(hole.y, hole.y + hole.h);
      Y.sort((p, q) => p - q);
      for (let j = 0; j + 1 < Y.length; j++) {
        const lo = Y[j], hi = Y[j + 1];
        if (hi - lo < 0.01) continue;
        if (hole && (lo + hi) / 2 > hole.y && (lo + hi) / 2 < hole.y + hole.h) continue;
        m.quad([a, lo, 0], [b, lo, 0], [b, hi, 0], [a, hi, 0], lay, tint,
          { u0: m.u + a, v0: m.v + lo, sh: [sh(lo), sh(lo), sh(hi), sh(hi)] });
      }
    }
    for (const o of holes) {
      const l = o.x - o.w / 2, r = o.x + o.w / 2, b = o.y, t = o.y + o.h, z = -o.deep;
      m.quad([l, b, 0], [l, b, z], [l, t, z], [l, t, 0].slice(), lay, tint, { sh: 0.62 });
      m.quad([r, b, z], [r, b, 0], [r, t, 0], [r, t, z], lay, tint, { sh: 0.62 });
      m.quad([l, t, z], [r, t, z], [r, t, 0], [l, t, 0], lay, tint, { sh: 0.45 });
      m.quad([l, b, 0], [r, b, 0], [r, b, z], [l, b, z], lay, tint, { sh: 0.85 });
    }
  };

  /* A ring of cut stones round the head of an opening. */
  const archStones = (x, y, r, lay, tint, n = 7, out = 0.24, proud = 0.07) => {
    for (let i = 0; i < n; i++) {
      const a0 = PI * i / n + 0.012, a1 = PI * (i + 1) / n - 0.012, key = i === (n >> 1), R = r + out * (key ? 1.35 : 1), p = proud * (key ? 1.7 : 1);
      const P = (a, q, z) => [x + Math.cos(a) * q, y + Math.sin(a) * q, z];
      m.quad(P(a0, r, p), P(a0, R, p), P(a1, R, p), P(a1, r, p), lay, tint, { sh: 0.94 + (i % 3) * 0.05 });
      m.quad(P(a0, R, p), P(a0, R, 0), P(a1, R, 0), P(a1, R, p), lay, tint, { sh: 0.9 });
      m.quad(P(a1, r, p), P(a1, r, -0.16), P(a0, r, -0.16), P(a0, r, p), lay, tint, { sh: 0.6 });
    }
  };

  const windowAt = (S, o, tint) => {
    const { x, y, w, h } = o, glow = some(S.lit) ? 0.6 + rnd() * 0.7 : 0;
    // the pane, set back in the wall, with the lead running across it
    m.quad([x - w / 2, y, -o.deep], [x + w / 2, y, -o.deep], [x + w / 2, y + h, -o.deep], [x - w / 2, y + h, -o.deep],
      L.GLASS, glow ? 0x8fa0a4 : 0x6d7f88, { glow, sh: [1, 1, 0.7, 0.7] });
    m.as('trim', () => {
      if (S.stone || S.quoin) {
        const q = S.quoin || 0xd8d2c4;
        if (o.arch) archStones(x, y + h, w / 2, L.ASHLAR, q, 5, 0.16, 0.05);
        else m.box(x, y + h + 0.11, 0.05, w + 0.42, 0.22, 0.14, L.ASHLAR, q, { skip: 'b' });
        for (const sx of [-1, 1]) m.box(x + sx * (w / 2 + 0.08), y + h / 2, 0.025, 0.16, h, 0.07, L.ASHLAR, q, { skip: 'bud' });
        m.box(x, y - 0.07, 0.08, w + 0.46, 0.14, 0.24, L.ASHLAR, q, { skip: 'b' });
        m.box(x, y + h / 2, -o.deep + 0.03, 0.06, h, 0.05, L.BEAM, 0xcfc6b0, { skip: 'budlr' });
        m.box(x, y + h * 0.64, -o.deep + 0.03, w, 0.06, 0.05, L.BEAM, 0xcfc6b0, { skip: 'blr' });
      } else {
        const t = S.timber || DARK_OAK;
        for (const sx of [-1, 1]) m.box(x + sx * (w / 2 + 0.03), y + h / 2, 0.02, 0.11, h + 0.1, 0.12, L.BEAM, t, { skip: 'bud' });
        m.box(x, y + h + 0.05, 0.03, w + 0.26, 0.13, 0.16, L.BEAM, t, { skip: 'b' });
        m.box(x, y - 0.05, 0.07, w + 0.34, 0.10, 0.24, L.BEAM, t, { skip: 'b' });
        m.box(x, y + h / 2, -o.deep + 0.03, 0.055, h, 0.05, L.BEAM, t, { skip: 'bud' });
      }
    });
    if (o.arch) {   // the head of it, blind, under the ring of stones
      const n = 5, r = w / 2 - 0.01, P = a => [x + Math.cos(a) * r, y + h + Math.sin(a) * r, 0.012];
      for (let i = 0; i < n; i += 1) m.quad([x, y + h, 0.012], P(PI * i / n), P(PI * (i + 1) / n), [x, y + h, 0.012], L.PLASTER, mix(tint, 0x8a7a60, 0.35), { sh: 0.75 });
    }
    m.as('fine', () => {
      if (S.shutter && some(0.78)) {
        const c = S.tone, open = span(0.04, 0.28), sw = w * 0.52;
        for (const sx of [-1, 1]) {
          if (some(0.06)) continue;                     // one gone, and nobody has got round to it
          const cx = x + sx * (w / 2 + 0.09 + sw / 2 * Math.cos(open)), cz = 0.09 + sw / 2 * Math.sin(open);
          m.box(cx, y + h / 2, cz, sw, h + 0.04, 0.045, L.PLANK, c, { yaw: -sx * open, skip: 'b' });
          for (const f of [0.2, 0.8]) m.box(cx, y + h * f, cz + 0.03, sw * 0.96, 0.07, 0.03, L.PLANK, mix(c, 0x302820, 0.2), { yaw: -sx * open, skip: 'bud' });
        }
      }
      if (S.box && some(S.box)) {
        m.box(x, y - 0.18, 0.26, w * 0.96, 0.2, 0.24, L.PLANK, OAK, { skip: 'b' });
        const hue = pick([0xd8505a, 0xe8b040, 0xe6e0f0, 0xb060b8, 0xe07838]);
        for (let i = 0; i < 4; i++) {
          const fx = x + (i - 1.5) * w * 0.24;
          m.card(fx, y + 0.05, 0.30, 0.40, 0.36, span(-0.5, 0.5), -0.5, 0x6f9a4a, 1, [0, 0.7, 0.7]);
          m.card(fx + 0.04, y + 0.14, 0.36, 0.20, 0.18, span(-0.6, 0.6), -0.3, hue, 1.1, [0, 0.7, 0.7]);
        }
      }
    });
  };

  const doorAt = (S, o, tint) => {
    const { x, w, h } = o, c = S.door || S.tone || 0x6a4c34, z = -o.deep, tone = mix(c, 0x4a3828, 0.35);
    let mark = m.mark();
    m.quad([x - w / 2, 0, z], [x + w / 2, 0, z], [x + w / 2, h, z], [x - w / 2, h, z], L.PLANK, tone, { sh: [0.8, 0.8, 0.75, 0.75] });
    const leaf = m.since(mark);
    m.as('trim', () => {
      if (S.quoin) {
        for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) {
          const long = i & 1 ? 0.3 : 0.2;
          m.box(x + sx * (w / 2 + long / 2), h * (i + 0.5) / 5, 0.04, long, h / 5 - 0.02, 0.1, L.ASHLAR, S.quoin, { skip: 'b' });
        }
        if (o.arch) archStones(x, h, w / 2, L.ASHLAR, S.quoin, 7);
        else m.box(x, h + 0.16, 0.08, w + 0.8, 0.3, 0.2, L.ASHLAR, S.quoin, { skip: 'b' });
      } else {
        const t = S.timber || DARK_OAK;
        for (const sx of [-1, 1]) m.box(x + sx * (w / 2 + 0.07), h / 2, 0.04, 0.18, h, 0.18, L.BEAM, t, { skip: 'bud' });
        m.box(x, h + 0.10, 0.05, w + 0.46, 0.22, 0.2, L.BEAM, t, { skip: 'b' });
      }
      m.box(x, -0.16, 0.3, w + 0.5, 0.34, 0.62, S.stone || S.quoin ? L.FLAG : L.ASHLAR, S.step, { skip: 'bd' });
    });
    if (o.arch) {
      const n = 6, r = w / 2 - 0.01, P = a => [x + Math.cos(a) * r, h + Math.sin(a) * r, 0.012];
      for (let i = 0; i < n; i++) m.quad([x, h, 0.012], P(PI * i / n), P(PI * (i + 1) / n), [x, h, 0.012], L.PLANK, mix(c, 0x4a3828, 0.45), { sh: 0.75 });
    }
    mark = m.mark();
    m.as('fine', () => {
      for (const f of [0.18, 0.78]) m.box(x - w * 0.06, h * f, z + 0.03, w * 0.8, 0.07, 0.025, L.IRON, IRON, { skip: 'b' });
      m.box(x + w * 0.34, h * 0.48, z + 0.05, 0.06, 0.14, 0.06, L.IRON, 0x8a7a50, { skip: 'b' });
    });
    leaf.push(...m.since(mark));
    m.as('fine', () => {
      if (S.hood ?? some(0.35)) {                     // a little roof of its own
        const y = h + (o.arch ? w / 2 + 0.36 : 0.52);
        m.box(x, y, 0.36, w + 0.7, 0.07, 0.86, S.roof.lay === L.THATCH ? L.PLANK : S.roof.lay, S.roof.tints[0], { tip: 0.5, skip: '' });
        for (const sx of [-1, 1]) m.box(x + sx * (w / 2 + 0.2), y - 0.28, 0.24, 0.08, 0.62, 0.08, L.BEAM, S.timber || DARK_OAK, { tip: 0.75 });
      }
    });
    return { w, h, deep: o.deep, tint: tone, leaf };
  };

  /* The carpenter's frame over a storey of plaster: a plate top and
     bottom, posts beside every opening, and braces where there is room. */
  const framing = (S, w, h, holes, dense) => {
    const t = S.timber, T = 0.05, W = 0.17, jig = () => span(-0.03, 0.03);
    m.as('trim', () => {
      m.brace(-w / 2, 0.09, w / 2, 0.09 + jig(), 0, 0.20, T + 0.02, L.BEAM, t);
      m.brace(-w / 2, h - 0.09, w / 2, h - 0.09 + jig(), 0, 0.20, T + 0.02, L.BEAM, t, 0.85);
      const posts = [-w / 2 + W / 2, w / 2 - W / 2];
      for (const o of holes) posts.push(o.x - o.w / 2 - 0.17, o.x + o.w / 2 + 0.17);
      posts.sort((a, b) => a - b);
      const kept = posts.filter((x, i) => i === 0 || x - posts[i - 1] > 0.18);
      for (const x of kept) m.brace(x, 0.18, x + jig(), h - 0.18, 0, W, T, L.BEAM, t);
      for (let i = 0; i + 1 < kept.length; i++) {
        const a = kept[i] + W / 2, b = kept[i + 1] - W / 2, gap = b - a, c = (a + b) / 2;
        const hole = holes.find(o => o.x > a && o.x < b);
        if (hole) {                                      // under the sill, a cross or a pair of studs
          if (dense && hole.y > 0.7) {
            m.brace(a, hole.y - 0.2, a + gap, 0.2, 0, 0.12, T - 0.012, L.BEAM, t);
            m.brace(a, 0.2, a + gap, hole.y - 0.2, 0, 0.12, T - 0.022, L.BEAM, t);
          }
          continue;
        }
        if (gap < 0.5) continue;
        if (gap > 2.2) { m.brace(c, 0.18, c, h - 0.18, 0, W, T, L.BEAM, t); }
        const halves = gap > 2.2 ? [[a, c - W / 2], [c + W / 2, b]] : [[a, b]];
        halves.forEach(([p, q], k) => {
          const up = (i + k) & 1;
          m.brace(p, up ? 0.2 : h - 0.2, q, up ? h - 0.2 : 0.2, 0, 0.14, T - 0.012, L.BEAM, t);
          if (dense && q - p > 0.7) m.brace(p, h * 0.52, q, h * 0.52, 0, 0.13, T - 0.02, L.BEAM, t);
        });
      }
    });
  };

  /* Corner stones, long and short by turns. */
  const quoins = (w, h, y0, tint) => m.as('trim', () => {
    const n = Math.round(h / 0.42);
    for (const sx of [-1, 1]) for (let i = 0; i < n; i++) {
      const l = i & 1 ? 0.52 : 0.32;
      m.box(sx * (w / 2 - l / 2 + 0.03), y0 + h * (i + 0.5) / n, 0.01, l, h / n - 0.025, 0.08, L.ASHLAR, tint, { skip: 'b', foot: 0.95 + (i % 3) * 0.04 });
    }
  });

  /* A pitched roof, ridge along x. It sags, because it is old, and no edge
     of it is ruled. `hip` draws the ends of the ridge in by that much. */
  const roof = (S, w, d, y, tint, o = {}) => {
    const { lay, pitch } = S.roof, thatch = lay === L.THATCH, over = o.over ?? (thatch ? 0.55 : 0.36), verge = o.verge ?? 0.22;
    const rise = d / 2 * (o.pitch ?? pitch), hip = o.hip || 0, thick = thatch ? 0.36 : 0.11, slope = rise / (d / 2);
    const nx = Math.max(3, Math.round(w / 1.5)), sag = Math.min(0.24, w * 0.016) * (S.stone ? 0.25 : 1), half = w / 2 + verge;
    const lift = thick * Math.hypot(1, slope);
    // from the ridge down: how far out, how high
    const prof = thatch
      ? [[0, rise + 0.30], [0.16, rise + 0.24], [d * 0.2, rise * 0.62 + lift], [d * 0.36, rise * 0.29 + lift], [d / 2 + over * 0.7, -over * 0.62 * slope + lift * 0.94], [d / 2 + over, -over * slope + lift * 0.45], [d / 2 + over * 0.9, -over * slope + 0.02]]
      : [[0, rise + lift], [d * 0.17, rise * 0.66 + lift], [d * 0.34, rise * 0.32 + lift - 0.03], [d / 2 + over, -over * slope * 0.72 + lift]];
    const nk = prof.length, sides = [];
    const wob = Array.from({ length: nx + 1 }, () => Array.from({ length: nk }, () => span(-1, 1)));
    for (const sgn of [1, -1]) {
      const P = [];
      for (let i = 0; i <= nx; i++) {
        const t = i / nx * 2 - 1, row = [];
        for (let k = 0; k < nk; k++) {
          const [out, up] = prof[k], fr = Math.max(0, 1 - out / (d / 2 + over));
          const wk = wob[sgn > 0 ? i : nx - i][k] * (k === 0 ? 0 : thatch ? 0.05 : 0.022);
          const x = t * (half - hip * fr);
          row.push([sgn * x, y + up - sag * (1 - t * t) * (0.5 + fr * 0.5) + wk, sgn * (out + (k === nk - 1 ? wk : 0))]);
        }
        P.push(row);
      }
      sides.push(P);
      m.skin(P, lay, tint, { sh: (i, k) => k === 0 ? 1.06 : thatch && k === nk - 1 ? 0.5 : thatch && k === nk - 2 ? 0.8 : 1, along: p => sgn * p[0], down: true });
      if (!thatch) for (let i = 0; i < nx; i++) {      // the butts of the bottom course
        const a = P[i][nk - 1], b = P[i + 1][nk - 1], D = q => [q[0], q[1] - thick, q[2] - sgn * 0.02];
        m.quad(D(a), D(b), b, a, lay, tint, { sh: 0.62 });
      }
      const e0 = P[0][nk - 1], e1 = P[nx][nk - 1], drop = thatch ? 0 : thick, inx = sgn * (w / 2 - 0.05);   // what you see looking up
      m.quad([-inx * 1.0, y + 0.06, sgn * (d / 2 - 0.1)], [inx, y + 0.06, sgn * (d / 2 - 0.1)], [e1[0], e1[1] - drop, e1[2]], [e0[0], e0[1] - drop, e0[2]], L.PLANK, 0x6a5a48, { sh: 0.42 });
    }
    // the two ends: a hip is more roof, a verge is only the thickness of it
    for (const e of [0, 1]) {
      const A = sides[0][e ? nx : 0], B = sides[1][e ? 0 : nx];          // same end, front and back
      if (hip) {
        const P = [];
        for (let j = 0; j <= 4; j++) P.push(A.map((a, k) => { const b = B[k], f = j / 4; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; }));
        if (!e) P.reverse();
        m.skin(P, lay, tint, { along: p => p[2], down: true, sh: (i, k) => thatch && k === nk - 1 ? 0.5 : 0.97 });
        if (!thatch) { const a = A[nk - 1], b = B[nk - 1], D = q => [q[0], q[1] - thick, q[2]]; if (e) m.quad(D(a), D(b), b, a, lay, tint, { sh: 0.62 }); else m.quad(D(b), D(a), a, b, lay, tint, { sh: 0.62 }); }
        const a = A[nk - 1], b = B[nk - 1], q = [a, b, [(e ? 1 : -1) * (w / 2 - 0.1), y + 0.06, b[2]], [(e ? 1 : -1) * (w / 2 - 0.1), y + 0.06, a[2]]];
        if (e) q.reverse();
        m.quad(q[0], q[1], q[2], q[3], L.PLANK, 0x6a5a48, { sh: 0.42 });
        continue;
      }
      for (const [side, P] of [[1, A], [-1, B]]) for (let k = 0; k + 1 < nk; k++) {
        const a = P[k], b = P[k + 1], q = [[b[0], b[1] - (thatch ? 0.36 : thick * 1.2), b[2]], [a[0], a[1] - (thatch ? 0.44 : thick * 1.5), a[2]], a, b];
        if (thatch && k >= nk - 3) { q[0] = [b[0], P[nk - 1][1], Math.min(Math.abs(b[2]), d / 2 + over * 0.8) * side]; if (k > nk - 3) q[1] = [a[0], P[nk - 1][1], Math.min(Math.abs(a[2]), d / 2 + over * 0.8) * side]; }
        if ((side > 0) === (e === 1)) m.quad(q[1], q[0], q[3], q[2], lay, tint, { sh: 0.8 }); else m.quad(q[0], q[1], q[2], q[3], lay, tint, { sh: 0.8 });
      }
      if (S.timber && !thatch) m.as('trim', () => {      // barge boards
        const x = (e ? 1 : -1) * (half + 0.02), a = A[0], b = A[nk - 1];
        m.at(x, 0, 0, e ? PI / 2 : -PI / 2, () => {
          for (const q of [1, -1]) m.brace(0, a[1] - 0.18, q * b[2], b[1] - 0.18, 0, 0.22, 0.05, L.BEAM, mix(S.timber, 0x9a8a70, 0.25));
        });
      });
    }
    m.as('trim', () => {                                 // the ridge
      const P = sides[0];
      for (let i = 0; i < nx; i++) {
        const a = P[i][0], b = P[i + 1][0];
        if (thatch) { for (const q of [-1, 1]) m.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.10, q * 0.2, b[0] - a[0] + 0.02, 0.05, 0.5, lay, mix(tint, 0x6a5030, 0.45), { tip: q * 0.62, skip: 'dlr', lean: Math.atan2(b[1] - a[1], b[0] - a[0]) }); }
        else m.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.02, 0, b[0] - a[0] + 0.02, 0.12, 0.26, lay === L.PANTILE ? L.PLASTER : L.IRON, lay === L.PANTILE ? mix(tint, 0xc08060, 0.3) : mix(tint, 0x707880, 0.3), { skip: 'dlr', lean: Math.atan2(b[1] - a[1], b[0] - a[0]) });
      }
    });
    return { rise, slope, lift };
  };

  const chimney = (S, x, z, y0, y1, w = 0.7, d = 0.62) => {
    const [lay, tint] = S.stack;
    m.box(x, (y0 + y1) / 2, z, w, y1 - y0, d, lay, tint, { skip: 'd', taper: lay === L.RUBBLE ? 0.86 : 1, head: 0.9 });
    m.box(x, y1 - 0.12, z, w + 0.16, 0.14, d + 0.16, lay, tint, { head: 1 });
    m.box(x, y1 + 0.05, z, w + 0.05, 0.12, d + 0.05, L.PLASTER, 0x5a5048, { skip: 'd' });
    m.as('fine', () => { for (const q of w > 0.8 ? [-1, 1] : [0]) m.turned(x + q * w * 0.24, y1 + 0.1, z, [[0.15, 0], [0.12, 0.36], [0.15, 0.4]], 7, L.PLASTER, 0xb0694a, { lid: L.IRON, lidTint: 0x201c1a }); });
  };

  /* A window in the slope of a roof, with a gable over it. */
  const dormer = (S, x, z, y, w, h, back, tint, wall) => m.at(x, y, z, 0, () => {
    const deep = 0.12, hole = { x: 0, y: 0.2, w: w * 0.62, h: h * 0.72, deep };
    panel(w, h, [hole], wall[0], wall[1], false);
    windowAt({ ...S, shutter: null, box: 0 }, hole, wall[1]);
    for (const q of [-1, 1]) {
      const a = [q * w / 2, 0, 0], b = [q * w / 2, h, 0], c = [q * w / 2, h, -back], e = [q * w / 2, 0, -0.1];
      if (q > 0) m.quad(a, e, c, b, wall[0], wall[1], { sh: 0.8 }); else m.quad(e, a, b, c, wall[0], wall[1], { sh: 0.8 });
    }
    const r = w * 0.55, H = h + r, o = 0.16;
    m.quad([-w / 2, h, 0], [w / 2, h, 0], [0, H, 0], [0, H, 0], wall[0], wall[1], { sh: 0.9 });
    for (const q of [-1, 1]) {
      const a = [q * (w / 2 + o), h - o * 0.9, o], b = [0, H + 0.1, o], c = [0, H + 0.1, -back - r / S.roof.pitch], e = [q * (w / 2 + o), h - o * 0.9, -back - 0.1];
      if (q > 0) m.quad(a, e, c, b, S.roof.lay, tint); else m.quad(e, a, b, c, S.roof.lay, tint);
    }
  });

  const ivy = (w, h, y = 0) => {
    const x0 = span(-w * 0.3, w * 0.3), n = Math.round(w * h * 1.1);
    for (let i = 0; i < n; i++) {
      const up = Math.pow(rnd(), 0.8), x = x0 + (rnd() - 0.5) * w * (0.75 - up * 0.35), s = span(0.5, 0.95);
      if (Math.abs(x) > w / 2 - 0.1) continue;
      m.card(x, y + up * h, 0.07 + rnd() * 0.12, s, s, span(-0.45, 0.45), span(-0.35, 0.1), mix(0x4f7a38, 0x86a050, rnd()), 0.72 + up * 0.34, [x - x0, 0.6, 1.6]);
    }
  };

  /* ============================================================
     A building. x, z is the middle of its footprint and `face` the way
     its front looks. `o.left` / `o.right` / `o.back` say what is on that
     side: 'open' to be looked at, 'wall' for a blind one, 'none' where
     nobody will ever stand.
     ============================================================ */
  const house = (x, z, face, w, d, S0, o = {}) => {
    m.place(x, z);
    const S = { ...S0, tone: pick(S0.shutter || [0x5a4a38]) };
    const c = Math.cos(face), si = Math.sin(face);
    const G = (a, b) => at(x + a * c + b * si, z - a * si + b * c);
    let lo = Infinity, hi = -Infinity;
    for (const a of [-0.5, 0, 0.5]) for (const b of [-0.5, 0, 0.5]) { const q = G(a * w, b * d); lo = Math.min(lo, q); hi = Math.max(hi, q); }
    /* The floor is level with the street at the door. A house on a slope
       is dug in behind and stands on its plinth in front, never the other
       way round, and the plinth goes down past the lowest corner. */
    const dx = o.doorX ?? span(-0.28, 0.28) * w, floor = Math.max(G(dx, d / 2 + 0.3), hi - 1.3) + 0.12;
    const n = o.floors ?? Math.round(span(S.floors[0] - 0.49, S.floors[1] + 0.49)), wall = o.wall || pick(S.walls), low = S.baseWall === false ? wall : S.base;
    const jet = n > 1 ? (o.jetty ?? S.jetty ?? 0) : 0, fh = Array.from({ length: n }, (_, i) => S.storey * (o.tall || 1) * (i ? 0.95 : 1.04) + span(-0.1, 0.16));
    const eave = fh.reduce((a, b) => a + b, 0), tint = o.roofTint || pick(S.roof.tints), left = o.left || 'open', right = o.right || 'open', back = o.back || 'wall';
    const dTop = d + jet * (n - 1), zTop = jet * (n - 1) / 2;
    const gable = o.gable ?? some(S.gable);
    let top = eave, door = null;

    m.at(x, floor, z, face, () => {
      // down into the hillside
      const sink = floor - lo + 3.2;
      m.box(0, 0.12 - sink / 2, 0, w + 0.18, sink, d + 0.18, L.RUBBLE, mix(low[1], 0x7a7468, 0.5), { skip: 'd', head: 0.86, foot: 0.8 });

      let y = 0;
      for (let f = 0; f < n; f++) {
        const h = fh[f], zf = d / 2 + jet * f, dd = d + jet * f, zc = jet * f / 2, first = f === 0;
        const [lay, tone] = first && (n > 1 || S.lowBase) && !o.oneWall ? low : wall;
        const framed = S.timber && S.frame && (lay === L.PLASTER || (lay === L.PLANK && S.frame === 'sparse'));
        /* one wall of this storey. what: front, open or wall */
        const side = (len, what) => {
          if (what === 'none') return;
          const holes = [];
          if (what === 'front' && first && !o.shop) {
            const dw = S.quoin ? 1.15 : 1.02, arch = S.arch && some(0.75);
            holes.push({ x: dx, y: 0, w: dw, h: arch ? 1.95 : 2.05, deep: 0.2, door: true, arch });
          }
          if (what !== 'wall') {
            const pane = S.glaze || 1, ww = (S.quoin ? 0.95 : 0.86) * pane, wh = (S.stone ? 1.75 : S.quoin ? 1.3 : 1.05) * pane, arch = S.arch && (S.stone ? f === 1 : some(0.15));
            const k = what === 'front' ? Math.max(1, Math.round((len - 0.5) / (S.stone ? 2.2 : 2.35))) : Math.max(1, Math.round(len / 3.4));
            for (let i = 0; i < k; i++) {
              const wx = (i + 0.5 - k / 2) * (len - 0.5) / k + (S.stone ? 0 : span(-0.12, 0.12)), wy = (first ? 0.98 : 0.86);
              if (o.shop && first && what === 'front') continue;
              if (o.bare && what === 'front' && Math.abs(wx) < o.bare + ww / 2) continue;      // kept for something hung there
              if (holes.some(q => Math.abs(q.x - wx) < (q.w + ww) / 2 + 0.36)) continue;
              if (what !== 'front' && some(0.25)) continue;
              holes.push({ x: wx, y: wy, w: ww, h: Math.min(wh, h - wy - (arch ? 0.8 : 0.42)), deep: 0.16, arch });
            }
          }
          if (o.shop && first && what === 'front') holes.push({ x: 0, y: 1.0, w: w - 2.2, h: 1.35, deep: 0.5, dark: true });
          panel(len, h, holes, lay, tone, first);
          if (framed && what !== 'wall') framing(S, len, h, holes, S.frame === 'full');
          for (const q of holes) {
            if (q.dark) m.quad([q.x - q.w / 2, q.y, -0.5], [q.x + q.w / 2, q.y, -0.5], [q.x + q.w / 2, q.y + q.h, -0.5], [q.x - q.w / 2, q.y + q.h, -0.5], L.PLANK, 0x4a3826, { glow: 0, sh: 0.5 });
            else if (q.door) door = doorAt(S, q, tone); else windowAt(S, q, tone);
          }
          if (what !== 'wall' && (S.stone || (S.quoin && lay !== L.ASHLAR))) quoins(len, h, 0, S.quoin);
          if (what === 'front' && first && !o.shop && !framed && o.ivy) ivy(len, eave * span(0.5, 0.95));
        };
        m.at(0, y, zf, 0, () => side(w, 'front'));
        m.at(0, y, -d / 2, PI, () => side(w, back));
        m.at(-w / 2, y, zc, -PI / 2, () => side(dd, left));
        m.at(w / 2, y, zc, PI / 2, () => side(dd, right));
        if (jet && f) {                                  // the floor above leans out on its joists
          m.quad([-w / 2, y, zf - jet - 0.02], [w / 2, y, zf - jet - 0.02], [w / 2, y, zf], [-w / 2, y, zf], L.PLANK, 0x5a4a3a, { sh: 0.5 });
          m.as('trim', () => {
            for (let i = 0, k = Math.round(w / 0.62); i <= k; i++) m.box((i / k - 0.5) * (w - 0.2), y - 0.08, zf - jet / 2 + 0.05, 0.13, 0.15, jet + 0.14, L.BEAM, S.timber || DARK_OAK, { skip: 'bu' });
            for (const q of [-1, 1]) m.box(q * (w / 2 - 0.12), y - 0.36, zf - jet * 0.62, 0.14, 0.75, 0.13, L.BEAM, S.timber || DARK_OAK, { tip: 0.62 });
          });
        } else if (f && (S.quoin || S.stone)) m.as('trim', () => {        // a string course
          m.box(0, y, zc, w + 0.16, 0.16, dd + 0.16, L.ASHLAR, S.quoin, { skip: 'd' });
        });
        y += h;
      }

      // the roof, and whatever fills the ends of it
      const gw = gable ? w : dTop, rl = gable ? dTop : w, hip = o.hip ?? (S.hipped || 0);
      if (o.flat) {                                      // leads, and a parapet round them
        top = eave + 0.55;
        m.quad([-w / 2, eave, d / 2], [w / 2, eave, d / 2], [w / 2, eave, -d / 2], [-w / 2, eave, -d / 2], L.FLAG, tint, { sh: 0.85 });
        for (const e of [-1, 1]) {
          m.box(0, eave + 0.2, e * (d / 2 - 0.12), w + 0.1, 0.62, 0.34, wall[0], wall[1], { skip: 'd' }); m.box(e * (w / 2 - 0.12), eave + 0.2, 0, 0.34, 0.62, d + 0.1, wall[0], wall[1], { skip: 'd' });
          m.as('trim', () => { m.box(0, eave + 0.55, e * (d / 2 - 0.12), w + 0.3, 0.12, 0.5, L.ASHLAR, S.quoin); m.box(e * (w / 2 - 0.12), eave + 0.55, 0, 0.5, 0.12, d + 0.3, L.ASHLAR, S.quoin); });
        }
      } else m.at(0, 0, zTop, gable ? -PI / 2 : 0, () => {
        const q = Math.min(1, 6.4 / gw), R = roof(S, rl, gw, eave, tint, { hip, pitch: S.roof.pitch * q, verge: o.verge ?? (S.timber ? 0.26 : 0.14), over: gable ? 0.24 : undefined });
        top = eave + R.rise;
        if (S.quoin || S.stone) m.as('trim', () => { for (const e of [-1, 1]) m.box(0, eave - 0.1, e * (gw / 2 + 0.06), rl, 0.24, 0.24, L.ASHLAR, S.quoin, { skip: 'lr' }); });
        if (!hip) for (const e of [1, -1]) m.at(e * rl / 2, eave, 0, e * PI / 2, () => {
          const [lay, tone] = wall, H = R.rise + 0.04;
          m.quad([-gw / 2, 0, 0], [gw / 2, 0, 0], [0, H, 0], [0, H, 0], lay, tone, { u0: m.u - gw / 2, v0: m.v, sh: [0.95, 0.95, 0.72, 0.72] });
          const seen = gable ? e > 0 : (e > 0 ? right : left) === 'open';
          if (!seen) return;
          if (S.timber && S.frame && lay === L.PLASTER) m.as('trim', () => {
            m.brace(-gw / 2 + 0.1, 0.05, gw / 2 - 0.1, 0.05, 0, 0.2, 0.07, L.BEAM, S.timber);
            m.brace(0, 0.12, 0, H - 0.3, 0, 0.15, 0.05, L.BEAM, S.timber);
            const yy = H * 0.52, xx = gw / 2 * (1 - 0.52) - 0.12;
            m.brace(-xx, yy, xx, yy, 0, 0.14, 0.045, L.BEAM, S.timber);
            for (const q2 of [-1, 1]) m.brace(q2 * gw * 0.26, 0.14, q2 * gw * 0.14, yy, 0, 0.13, 0.04, L.BEAM, S.timber);
          });
          if (H > 1.9) {
            const wy = H * 0.16, gx = S.timber && lay === L.PLASTER ? gw * 0.115 : 0;
            m.at(gx, wy, 0.015, 0, () => {
              const lit = some(S.lit * 0.6) ? 0.9 : 0;
              m.quad([-0.26, 0, 0], [0.26, 0, 0], [0.26, 0.66, 0], [-0.26, 0.66, 0], L.GLASS, 0x6d7f88, { glow: lit, sh: 0.8 });
              m.as('trim', () => { for (const q2 of [-1, 1]) m.box(q2 * 0.29, 0.33, 0.03, 0.09, 0.76, 0.1, L.BEAM, S.timber || 0x8a7a64, { skip: 'b' }); m.box(0, 0.7, 0.03, 0.66, 0.09, 0.11, L.BEAM, S.timber || 0x8a7a64, { skip: 'b' }); m.box(0, -0.04, 0.05, 0.7, 0.08, 0.15, L.BEAM, S.timber || 0x8a7a64, { skip: 'b' }); });
            });
          }
        });
        if (!gable && (S.dormers || (n > 1 && S.timber && some(0.4)))) {
          const k = Math.max(1, Math.round(rl / 3.4) - (hip ? 1 : 0));
          for (let i = 0; i < k; i++) {
            const h = 1.15, up = 0.3, zz = gw / 2 - (up + 0.12) / R.slope;
            dormer(S, (i + 0.5 - k / 2) * (rl - hip * 1.6) / k, zz, eave + up, 1.25, h, h / R.slope, tint, S.stone ? [L.ASHLAR, wall[1]] : wall[0] === L.PLANK ? wall : [L.PLASTER, wall[1]]);
          }
        }
        if (o.stack !== false) {
          const cx = (some(0.5) ? 1 : -1) * (rl / 2 - 0.7 - hip), cz = -span(0.2, 0.9);
          chimney(S, cx, cz, eave + 0.3, eave + R.rise + span(0.75, 1.25), S.stone ? 1.15 : span(0.6, 0.85));
          if (S.stone) chimney(S, -cx, cz, eave + 0.3, eave + R.rise + 1.0, 1.15);
        }
      });
      if (o.extra) o.extra({ S, eave, top, wall, tint, dx });
    });
    block(x, z, w / 2 + SILL, d / 2 + SILL, face, lo - 1, floor + eave + (top - eave) * 0.5);
    if (!o.shop) homes.push({ x, z, face, floor, dx, w, front: d / 2, jet, up: fh[0], eave, door });
    return { x, z, floor, eave, top, dx };
  };

  /* ============================================================
     Walls, gates and towers
     ============================================================ */

  /* A run of wall from a to b. `out: 1` puts the battlement on the +x side of the run.
     The top follows a smoothed line of the land, so it climbs with a hill
     instead of going up it in steps. `teeth` is the battlement. */
  const cityWall = (ax, az, bx, bz, h, thick, lay, tint, o = {}) => {
    const len = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.round(len / 4)), yaw = Math.atan2(bx - ax, bz - az), sg = len / n;
    const gy = [];
    for (let i = -2; i <= n + 2; i++) { const t = Math.max(0, Math.min(1, i / n)), r = o.ref || 0; gy.push(at(ax + (bx - ax) * t + r * Math.cos(yaw), az + (bz - az) * t - r * Math.sin(yaw))); }
    const T = [];
    for (let i = 0; i <= n; i++) { let q = 0; for (let k = 0; k < 5; k++) q += gy[i + k]; T.push(Math.max(q / 5, gy[i + 2] - 0.8) + h); }
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n, x = ax + (bx - ax) * f, z = az + (bz - az) * f;
      m.place(x, z); m.u = i * sg;
      const y = Math.min(gy[i + 2], gy[i + 3]), lo = y - 4, t0 = T[i], t1 = T[i + 1], a = -sg / 2 - 0.01, b = sg / 2 + 0.01, H = thick / 2;
      m.at(x, 0, z, yaw, () => {
        const kerb = 0.9, bat = o.batter ?? 0.3;
        for (const q of [1, -1]) {                       // both faces, with a batter at the foot
          const E = (zz, yy, out) => [q * (H + out), yy, zz], g0 = q > 0 ? gy[i + 2] : gy[i + 2], g1 = gy[i + 3];
          const row = (y0a, y0b, o0, y1a, y1b, o1, s0, s1) => {
            const p = [E(b, y0b, o0), E(a, y0a, o0), E(a, y1a, o1), E(b, y1b, o1)];
            if (q < 0) { p.reverse(); m.quad(p[2], p[3], p[0], p[1], lay, tint, { sh: [s0, s0, s1, s1], u0: m.u, v0: 0 }); } else m.quad(p[0], p[1], p[2], p[3], lay, tint, { sh: [s0, s0, s1, s1], u0: -m.u, v0: 0 });
          };
          row(lo, lo, bat, g0 + 0.05, g1 + 0.05, bat, 0.62, 0.62);
          row(g0 + 0.05, g1 + 0.05, bat, g0 + kerb, g1 + kerb, 0, 0.66, 0.96);
          row(g0 + kerb, g1 + kerb, 0, t0, t1, 0, 0.96, 1);
        }
        m.quad([-H, t0, a], [-H, t1, b], [H, t1, b], [H, t0, a], L.FLAG, tint, { sh: 0.9 });
        if (o.teeth) {
          const k = 2, out = o.out ?? 1;
          m.box(out * (H + 0.02), (t0 + t1) / 2 + 0.22, 0, 0.42, 0.5, sg + 0.02, lay, tint, { tip: -Math.atan2(t1 - t0, sg), skip: 'dfb' });
          for (let j = 0; j < k; j++) {
            const zz = ((j + 0.5) / k - 0.5) * sg, yy = t0 + (t1 - t0) * (zz / sg + 0.5);
            m.box(out * (H + 0.02), yy + 0.82, zz, 0.44, 0.8, sg / k * 0.56, lay, tint, { skip: 'd' });
            m.as('trim', () => m.box(out * (H + 0.02), yy + 1.26, zz, 0.6, 0.1, sg / k * 0.62, L.ASHLAR, mix(tint, 0xffffff, 0.12), { skip: 'd' }));
          }
          m.as('trim', () => m.box(out * (H + 0.08), (t0 + t1) / 2 - 0.12, 0, 0.24, 0.18, sg + 0.02, L.ASHLAR, mix(tint, 0xffffff, 0.1), { tip: -Math.atan2(t1 - t0, sg), skip: 'fb' }));
        } else if (o.cope) for (let j = 0; j < 9; j++) {        // stones on edge along the top
          const zz = ((j + 0.5) / 9 - 0.5) * sg, yy = t0 + (t1 - t0) * (zz / sg + 0.5);
          m.box(0, yy + 0.08, zz, thick * 0.95, span(0.24, 0.38), sg / 9 * 0.86, lay, mix(tint, 0xb0a890, rnd() * 0.5), { lean: span(-0.1, 0.1), tip: span(-0.16, 0.16), skip: 'd' });
        }
        if (o.buttress && i % 2 === 0) m.box(-H - 0.3, (y + t0) / 2 - 1, 0, 0.9, t0 - y + 1.4, 1.1, lay, tint, { taper: 0.72, skip: 'd' });
        if (o.rail) m.as('trim', () => {
          const tip = -Math.atan2(t1 - t0, sg), my = (t0 + t1) / 2, pale = mix(tint, 0xffffff, 0.35);
          m.box(-H + 0.2, my + 0.1, 0, 0.44, 0.2, sg + 0.02, lay, pale, { tip, skip: 'dfb' }); m.box(-H + 0.2, my + 1.0, 0, 0.42, 0.18, sg + 0.02, lay, pale, { tip, skip: 'fb' });
          for (let j = 0; j < 6; j++) { const zz = ((j + 0.5) / 6 - 0.5) * sg; m.box(-H + 0.2, my + (t1 - t0) * zz / sg + 0.55, zz, 0.2, 0.74, 0.2, lay, pale, { skip: 'du' }); }
        });
      });
      const out = o.batter ?? 0.3;
      block(x, z, H + out * 0.7, sg / 2 + 0.05, yaw, y - 1, (t0 + t1) / 2 + (o.teeth || o.rail ? 0.8 : 0));
      if (o.buttress && i % 2 === 0) block(x - Math.cos(yaw) * (H + 0.3), z + Math.sin(yaw) * (H + 0.3), 0.45, 0.55, yaw, y - 1, t0 - 0.3);
    }
  };

  const tower = (x, z, r, h, S, o = {}) => stand(x, z, o.yaw || 0, () => {
    const [lay, tint] = S.wall, trim = S.trim || mix(tint, 0xffffff, 0.15);
    let lo = 0; for (let i = 0; i < 6; i++) lo = Math.min(lo, at(x + Math.sin(i) * r, z + Math.cos(i) * r) - at(x, z));
    if (o.round) {
      const n = 16;
      m.turned(0, 0, 0, [[r * 1.12, lo - 4], [r * 1.12, 0], [r, 1.2], [r, h], [r * 1.14, h + 0.5], [r * 1.14, h + 1.0]], n, lay, tint, { sh: [0.7, 0.7, 0.95, 1, 0.8, 1], lid: L.FLAG });
      if (o.cone) {
        m.turned(0, h + 0.95, 0, [[r * 1.42, -0.15], [r * 1.32, 0.1], [r * 0.62, o.cone * 0.55], [0.03, o.cone]], n, L.SLATE, S.roof, { sh: [0.6, 1, 1, 1.05] });
        m.as('trim', () => { m.turned(0, h + 0.8 + o.cone, 0, [[0.05, 0], [0.04, 1.6], [0.0, 1.7]], 5, L.IRON, IRON); if (o.flag) flag(0, h + 2.1 + o.cone, 0, o.flag); });
      } else for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; m.box(Math.sin(a) * r * 1.06, h + 1.4, Math.cos(a) * r * 1.06, r * 0.42, 0.9, 0.4, lay, tint, { yaw: a, skip: 'd' }); }
      m.as('trim', () => { for (let k = 0; k < 3; k++) for (let i = 0; i < 4; i++) { const a = i * PI / 2 + k * 0.8, y = 2.6 + k * (h - 3) / 3; if (y < h - 1) m.at(Math.sin(a) * r, y, Math.cos(a) * r, a, () => { m.quad([-0.13, 0, 0.02], [0.13, 0, 0.02], [0.13, 0.95, 0.02], [-0.13, 0.95, 0.02], L.GLASS, 0x3a4248, { glow: o.cone ? 0.8 : 0.3 }); m.box(0, 1.03, 0.03, 0.5, 0.16, 0.14, L.ASHLAR, trim, { skip: 'b' }); m.box(0, -0.06, 0.03, 0.5, 0.12, 0.16, L.ASHLAR, trim, { skip: 'b' }); }); } });
    } else {
      m.box(0, lo - 2 + (0.6 - lo + 2) / 2 , 0, r * 2 + 0.6, 2.6 - lo, r * 2 + 0.6, lay, tint, { skip: 'du', foot: 0.7, head: 0.85 });
      for (let k = 0; k < 4; k++) m.at(0, 0, 0, k * PI / 2, () => {
        m.at(0, 0, r, 0, () => { panel(r * 2, h, [], lay, tint); quoins(r * 2, h, 0, trim);
          m.as('trim', () => { for (let j = 0; j < 2; j++) m.at(0, 2.8 + j * (h - 3) / 2, 0, 0, () => { m.quad([-0.13, 0, 0.02], [0.13, 0, 0.02], [0.13, 1.0, 0.02], [-0.13, 1.0, 0.02], L.GLASS, 0x3a4248, { glow: 0.4 }); m.box(0, 1.08, 0.03, 0.5, 0.16, 0.14, L.ASHLAR, trim, { skip: 'b' }); });
            for (let j = 0; j < 5; j++) m.box((j - 2) * r * 0.46, h - 0.22, 0.2, 0.24, 0.42, 0.42, L.ASHLAR, trim, { skip: 'bu' }); }); });
      });
      m.box(0, h + 0.35, 0, r * 2 + 0.8, 0.7, r * 2 + 0.8, lay, tint, { head: 1 });
      if (o.cap) m.at(0, 0, 0, 0, () => roof({ roof: { lay: o.capLay ?? L.SLATE, pitch: o.cap }, stone: true }, r * 2 + 0.3, r * 2 + 0.3, h + 0.7, S.roof, { hip: r + 0.35, over: 0.5, verge: 0.5 }));
      else for (let k = 0; k < 4; k++) m.at(0, 0, 0, k * PI / 2, () => { for (const q of [-1, 0, 1]) m.box(q * (r * 0.8), h + 1.1, r + 0.18, r * 0.44, 0.85, 0.44, lay, tint, { skip: 'd' }); });
    }
    if (o.solid !== false) block(x, z, o.round ? r * 1.06 : r + 0.24, o.round ? r * 1.06 : r + 0.24, o.yaw || 0, at(x, z) + lo - 1, at(x, z) + h);
  });

  /* Words on a board: strokes of paint, `high` tall, about (x, y) on whatever
     faces +z at `z`. Only the letters somebody has needed are cut. */
  const letters = (text, x, y, z, high, tint) => {
    const w = high * 0.62, step = high * 0.90, t = high * 0.17;
    let left = x - (text.length * step - (step - w)) / 2;
    for (const c of text) {
      for (const [a, b, p, q] of STROKES[c] || []) {
        const dx = (p - a) * w, dy = (q - b) * high;
        m.box(left + (a + p) / 2 * w, y + ((b + q) / 2 - 0.5) * high, z, t, Math.hypot(dx, dy) + t, 0.03, L.PLASTER, tint, { skip: 'b', lean: -Math.atan2(dx, dy) });
      }
      left += step;
    }
  };

  const flag = (x, y, z, c, w = 1.5, h = 0.7) => {
    const P = [], Q = [];
    for (let i = 0; i <= 4; i++) { const f = i / 4, zz = Math.sin(f * 5) * 0.16 * f; P.push([[x + 0.05 + f * w, y + f * f * -0.12, z + zz], [x + 0.05 + f * w, y + h * (1 - f * 0.4) - f * f * 0.12, z + zz]]); }
    m.skin(P, L.CLOTH, c, { sh: i => 0.86 + (i & 1) * 0.2 });
    for (let i = 4; i >= 0; i--) Q.push(P[i].map(p => [p[0], p[1], p[2] - 0.01]));
    m.skin(Q, L.CLOTH, c, { sh: i => 0.8 + (i & 1) * 0.2 });
  };
  /* A long banner hanging down a wall, in the wall's frame. */
  const banner = (x, y, w, h, c, edge) => m.as('trim', () => {
    m.box(x, y + 0.05, 0.22, w + 0.3, 0.07, 0.07, L.BEAM, DARK_OAK);
    m.quad([x - w / 2, y - h, 0.14], [x + w / 2, y - h, 0.14], [x + w / 2, y, 0.22], [x - w / 2, y, 0.22], L.CLOTH, c, { sh: [0.85, 0.95, 1, 0.92] });
    m.quad([x, y - h - w * 0.55, 0.13], [x + w / 2, y - h, 0.14], [x - w / 2, y - h, 0.14], [x - w / 2, y - h, 0.14], L.CLOTH, c, { sh: 0.86 });
    if (edge) { for (const q of [-1, 1]) m.quad([x + q * w * 0.42 - 0.05, y - h, 0.155], [x + q * w * 0.42 + 0.05, y - h, 0.155], [x + q * w * 0.42 + 0.05, y, 0.235], [x + q * w * 0.42 - 0.05, y, 0.235], L.CLOTH, edge);
      m.box(x, y - h * 0.5, 0.20, w * 0.42, w * 0.42, 0.03, L.CLOTH, edge, { lean: PI / 4, skip: 'b' }); }
  });

  /* A way in: two towers and an arch between them wide and high enough for
     a coach, the leaves standing open. */
  const gate = (x, z, face, wide, S, o = {}) => {
    const [lay, tint] = S.wall, trim = S.trim || mix(tint, 0xffffff, 0.15), c = Math.cos(face), si = Math.sin(face), r = o.r || 1.7, H = o.h || 8.4, T = 1.5;
    for (const q of [-1, 1]) { const f = q * (wide / 2 + r); tower(x + c * f, z - si * f, r, H, S, { round: o.round, yaw: o.round ? 0 : face, cap: o.cap, capLay: o.capLay, cone: o.cone, flag: o.flag }); }
    stand(x, z, face, () => {
      const R = wide / 2, spring = o.spring ?? 3.0, n = 10, top = o.top || 7.6, e = o.flat ?? 0.8;
      const A = i => { const a = PI * i / n; return [Math.cos(a) * R, spring + Math.sin(a) * R * e]; };
      for (let i = 0; i < n; i++) {
        const [x0, y0] = A(i), [x1, y1] = A(i + 1);
        m.quad([x1, y1, T], [x0, y0, T], [x0, top, T], [x1, top, T], lay, tint, { u0: m.u + x1, v0: m.v + y1, sh: 0.96 });
        m.quad([x0, y0, -T], [x1, y1, -T], [x1, top, -T], [x0, top, -T], lay, tint, { u0: m.u - x0, v0: m.v + y0, sh: 0.96 });
        m.quad([x0, y0, T], [x1, y1, T], [x1, y1, -T], [x0, y0, -T], lay, tint, { sh: 0.55 });
      }
      for (const f of [T, -T]) m.at(0, 0, f, f > 0 ? 0 : PI, () => m.as('trim', () => {
        for (let i = 0; i < 13; i++) {
          const a0 = PI * i / 13 + 0.01, a1 = PI * (i + 1) / 13 - 0.01, k = i === 6, R2 = R + (k ? 0.75 : 0.5), pr = k ? 0.2 : 0.1, P = (a, q, zz) => [Math.cos(a) * q, spring + Math.sin(a) * (q - R + R * e), zz];
          m.quad(P(a0, R, pr), P(a0, R2, pr), P(a1, R2, pr), P(a1, R, pr), L.ASHLAR, trim, { sh: 0.92 + (i % 2) * 0.08 });
          m.quad(P(a0, R2, pr), P(a0, R2, 0), P(a1, R2, 0), P(a1, R2, pr), L.ASHLAR, trim, { sh: 0.9 });
        }
        m.box(0, top - 0.1, 0.1, wide + 0.2, 0.26, 0.3, L.ASHLAR, trim, { skip: 'b' });
        for (let i = 0; i < 4; i++) m.box((i - 1.5) * wide / 4, top + 0.75, -0.2, wide / 4 * 0.58, 0.85, 0.42, lay, tint, { skip: 'd' });
        m.box(0, top + 0.18, -0.2, wide + 0.2, 0.4, 0.42, lay, tint, { skip: 'd' });
        if (o.banner) for (const q of [-1, 1]) banner(q * (R + r), H - 1.4, 1.2, 3.4, o.banner[0], o.banner[1]);
      }));
      m.quad([-R - 0.1, top, T], [R + 0.1, top, T], [R + 0.1, top, -T], [-R - 0.1, top, -T], L.FLAG, tint, { sh: 0.85 });
      // the leaves, folded back inside the arch
      for (const q of [-1, 1]) {
        m.box(q * (R - 0.16), 1.95, -T - 1.0, 0.16, 3.9, 2.0, L.PLANK, 0x6a4e34);
        m.as('fine', () => { for (const yy of [0.7, 2.0, 3.3]) m.box(q * (R - 0.27), yy, -T - 1.0, 0.05, 0.14, 1.9, L.IRON, IRON, { skip: 'du' }); });
        lantern(q * (R + 0.35), 3.2, T + 0.35, true);
      }
    });
    for (const q of [-1, 1]) {
      const lx = q * (wide / 2 - 0.18), lz = -2.5;
      block(x + c * lx + si * lz, z - si * lx + c * lz, 0.12, 1.02, face, at(x, z), at(x, z) + 3.9);
    }
    const gy = at(x, z);
    light(x + si * 2.2, gy + 3.4, z + c * 2.2, 1.6, 26);
  };

  /* ============================================================
     Things in the street
     ============================================================ */
  const lantern = (x, y, z, wall) => m.as('trim', () => {
    if (wall) m.box(x, y + 0.42, z - 0.22, 0.06, 0.06, 0.5, L.IRON, IRON);
    m.box(x, y, z, 0.2, 0.32, 0.2, L.GLASS, LAMPS.glass, { glow: 1.5, skip: 'ud', taper: 1.2, foot: 1, head: 1 });
    m.turned(x, y + 0.16, z, [[0.19, 0], [0.03, 0.2]], 4, L.IRON, IRON, { from: PI / 4, to: PI * 2.25 });
    m.box(x, y - 0.18, z, 0.2, 0.05, 0.2, L.IRON, IRON);
  });
  const lamp = (x, z, yaw = 0) => {
    stand(x, z, yaw, () => {
      m.box(0, 0.15, 0, 0.42, 0.7, 0.42, L.ASHLAR, 0xa8a294, { taper: 0.8 });
      m.turned(0, 0.4, 0, [[0.09, 0], [0.065, 3.4]], 7, L.BEAM, DARK_OAK);
      m.box(0, 3.62, 0.24, 0.08, 0.08, 0.72, L.BEAM, DARK_OAK);
      lantern(0, 3.22, 0.48);
    });
    block(x, z, 0.2, 0.2, yaw, at(x, z), at(x, z) + 3.4);
    light(x + Math.sin(yaw) * 0.5, at(x, z) + 3.3, z + Math.cos(yaw) * 0.5, 1.5, 30);
  };
  const barrel = (x, z, h = 0.95) => m.as('fine', () => {
    const t = pick([0x8a6a48, 0x7a5c40, 0x94744e]);
    m.turned(x, 0, z, [[0.27, 0], [0.34, h * 0.5], [0.27, h]], 10, L.PLANK, t, { sh: [0.7, 1, 0.95], lid: L.PLANK, lidTint: mix(t, 0x3a2c20, 0.3) });
    for (const f of [0.2, 0.8]) m.turned(x, h * f - 0.03, z, [[0.325, 0], [0.33, 0.07]], 10, L.IRON, IRON);
  });
  const crate = (x, y, z, w, yaw) => m.as('fine', () => {
    const t = pick([0xa08058, 0x8e7250, 0xb0905e]);
    m.box(x, y + w / 2, z, w, w, w, L.PLANK, t, { yaw, foot: 0.8, skip: 'd' });
    m.at(x, y + w / 2, z, yaw, () => { for (let k = 0; k < 4; k++) m.at(0, 0, 0, k * PI / 2, () => { for (const q of [-1, 1]) m.box(q * (w / 2 - 0.05), 0, w / 2 + 0.015, 0.1, w, 0.04, L.BEAM, mix(t, 0x503c28, 0.35), { skip: 'bud' }); }); });
  });
  const sack = (x, z, r = 0.3, c = 0xbfa880) => m.as('fine', () => m.turned(x, 0, z, [[r * 0.9, 0], [r * 1.1, r * 0.7], [r * 0.85, r * 1.6], [r * 0.3, r * 2.0], [r * 0.42, r * 2.3]], 8, L.CLOTH, c, { sh: [0.6, 0.95, 1, 0.8, 1], lid: L.CLOTH }));
  /* A shouldered jar with a narrow neck and a clay stopper, waist high. */
  const jar = (x, z, k, c) => m.as('fine', () => m.turned(x, 0, z, [[0.12 * k, 0], [0.23 * k, 0.26 * k], [0.25 * k, 0.44 * k], [0.1 * k, 0.64 * k], [0.1 * k, 0.7 * k], [0.14 * k, 0.75 * k]], 10, L.PLASTER, c, { sh: [0.62, 0.9, 1, 0.82, 0.9, 1], lid: L.CLOTH, lidTint: 0x8a7658 }));
  /* Logs lie along z: a disc for each end, laid flat to the front. */
  const logs = (w, h, d) => {
    m.box(0, h / 2 - 0.05, d / 2 - 0.05, w - 0.12, h - 0.02, d - 0.1, L.BEAM, 0x8a6c4c, { skip: 'bd', foot: 0.6, head: 0.9 });
    m.as('fine', () => {
      for (let y = 0.12, j = 0; y < h; y += 0.2, j++) for (let x = -w / 2 + 0.12 + (j & 1) * 0.1; x < w / 2 - 0.05; x += 0.22) {
        const r = span(0.085, 0.115), t = pick([0xcaa878, 0xb89468, 0xd4b488]), z = d + span(-0.06, 0.06);
        for (let k = 0; k < 3; k++) { const a = k * PI / 3 + 0.3, b = a + PI / 3, P = q => [x + Math.cos(q) * r, y + Math.sin(q) * r, z]; m.quad(P(a), P(b), P(a + PI), P(b + PI), L.BEAM, t, { sh: 0.95 }); }
      }
    });
  };
  const cart = (x, z, yaw) => frail('cart', () => {
    stand(x, z, yaw, () => {
      m.box(0, 0.78, 0, 1.2, 0.08, 2.1, L.PLANK, 0x8a6c4a, { tip: 0.1 });
      for (const q of [-1, 1]) {
        m.box(q * 0.6, 0.98, 0, 0.05, 0.36, 2.1, L.PLANK, 0x7c6042, { tip: 0.1 });
        m.box(q * 0.45, 0.62, 1.7, 0.07, 0.07, 1.6, L.BEAM, 0x6a5038, { tip: 0.1 });
        m.at(q * 0.74, 0.55, -0.2, PI / 2, () => {
          for (let k = 0; k < 12; k++) { const a = k * PI / 6, b = a + PI / 6, P = (t, r, zz) => [Math.cos(t) * r, Math.sin(t) * r, zz]; for (const f of [1, -1]) { const zz = f * 0.04; if (f > 0) m.quad(P(a, 0.46, zz), P(a, 0.55, zz), P(b, 0.55, zz), P(b, 0.46, zz), L.BEAM, 0x5c4632); else m.quad(P(b, 0.46, zz), P(b, 0.55, zz), P(a, 0.55, zz), P(a, 0.46, zz), L.BEAM, 0x5c4632); } m.quad(P(a, 0.55, 0.04), P(a, 0.55, -0.04), P(b, 0.55, -0.04), P(b, 0.55, 0.04), L.IRON, IRON); }
          for (let k = 0; k < 4; k++) m.box(0, 0, 0, 0.05, 0.96, 0.05, L.BEAM, 0x6a5038, { lean: k * PI / 4 });
        });
      }
      crate(0.15, 0.84, -0.4, 0.5, 0.3);
    });
    block(x, z, 0.82, 1.15, yaw, at(x, z), at(x, z) + 1.2);
    block(x + Math.sin(yaw) * 1.8, z + Math.cos(yaw) * 1.8, 0.5, 0.72, yaw, at(x, z), at(x, z) + 1);        // the shafts
  });
  const trough = (x, z, yaw, tint = 0xa8a294) => {
    stand(x, z, yaw, () => {
      for (const q of [-1, 1]) { m.box(0, 0.25, q * 0.36, 2.0, 0.6, 0.12, L.ASHLAR, tint, { foot: 0.7 }); m.box(q * 0.95, 0.25, 0, 0.12, 0.6, 0.62, L.ASHLAR, tint, { foot: 0.7 }); }
      m.quad([-0.9, 0.44, 0.32], [0.9, 0.44, 0.32], [0.9, 0.44, -0.32], [-0.9, 0.44, -0.32], L.IRON, 0x46585c);
    });
    block(x, z, 1.05, 0.45, yaw, at(x, z), at(x, z) + 0.6);
  };
  const bench = (x, z, yaw, t = OAK) => frail('bench', () => {
    stand(x, z, yaw, () => m.as('trim', () => {
      m.box(0, 0.46, 0, 1.6, 0.08, 0.38, L.PLANK, t);
      for (const q of [-1, 1]) m.box(q * 0.6, 0.2, 0, 0.1, 0.5, 0.32, L.BEAM, t, { skip: 'u' });
    }));
    block(x, z, 0.8, 0.19, yaw, at(x, z), at(x, z) + 0.5);
  });
  /* A round-headed tree in a tub, or a cypress in the ground. */
  const tub = (x, z, kind) => {
    stand(x, z, rnd() * 6, () => {
      if (kind !== 'cypress') m.turned(0, 0, 0, [[0.34, 0], [0.42, 0.3], [0.46, 0.55], [0.5, 0.62]], 10, L.PLASTER, 0xc07a52, { sh: [0.65, 0.9, 1, 1], lid: L.EARTH, lidTint: 0x6a5238 });
      const tall = kind === 'cypress' ? span(5.5, 7.5) : 1.9, foot = kind === 'cypress' ? 0.3 : 1.1;
      m.turned(0, 0.1, 0, [[0.09, 0], [0.05, tall * 0.7]], 6, L.BEAM, 0x6a5840);
      const n = kind === 'cypress' ? 46 : 16;
      for (let i = 0; i < n; i++) {
        const f = (i + 0.5) / n, a = i * 2.4, r = kind === 'cypress' ? 0.62 * Math.pow(Math.sin(PI * (0.10 + f * 0.86)), 0.7) : 0.5 * Math.sin(PI * (0.15 + f * 0.75)), y = foot + f * (tall - foot);
        const nn = [Math.sin(a), 0.35 + f * 0.4, Math.cos(a)];
        m.card(Math.sin(a) * r * 0.7, y, Math.cos(a) * r * 0.7, kind === 'cypress' ? 0.8 : 0.75, kind === 'cypress' ? 1.15 : 0.75, a, 0.1, kind === 'cypress' ? 0x3f5e34 : 0x5f8442, 0.68 + f * 0.36, nn);
      }
    });
    block(x, z, 0.42, 0.42, 0, at(x, z), at(x, z) + 1);
  };
  /* Washing, strung from wall to wall over the heads of the traffic. */
  const washing = (ax, ay, az, bx, by, bz) => m.as('trim', () => {
    m.place((ax + bx) / 2, (az + bz) / 2);
    const n = 9, len = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(-(bz - az), bx - ax);
    const P = i => { const f = i / n; return [f * len, ay + (by - ay) * f - Math.sin(f * PI) * len * 0.07, 0]; };
    m.at(ax, 0, az, yaw, () => {
      for (let i = 0; i < n; i++) {
        const a = P(i), b = P(i + 1);
        m.brace(a[0], a[1], b[0], b[1], 0, 0.03, 0.01, L.CLOTH, 0x8a7a60);
        if (i === 0 || i === n - 1 || some(0.25)) continue;
        const w = b[0] - a[0], h = span(0.5, 1.15), c = pick([0xd8d0bc, 0xb8a890, 0x8a98a8, 0xa87868, 0xc8c4b4, 0x9a9468]), x0 = a[0] + w * 0.1, x1 = b[0] - w * 0.12, sw = span(-0.12, 0.12);
        const q = [[x0, a[1] - h, sw], [x1, b[1] - h * span(0.9, 1.05), sw * 0.6], [x1, b[1], 0.02], [x0, a[1], 0.02]];
        m.quad(q[0], q[1], q[2], q[3], L.CLOTH, c, { sh: [0.85, 1, 1, 0.9] });
        m.quad(q[1], q[0], q[3], q[2], L.CLOTH, c, { sh: [0.95, 0.8, 0.85, 0.95] });
      }
    });
  });
  const well = (x, z, S) => {
    stand(x, z, 0.3, () => {
      m.turned(0, 0, 0, [[1.1, -2], [1.1, 0], [1.02, 0.8]], 16, L.RUBBLE, S.base[1], { sh: [0.6, 0.72, 1] });
      m.turned(0, 0.8, 0, [[1.12, 0], [1.14, 0.14], [0.78, 0.15]], 16, L.ASHLAR, mix(S.base[1], 0xffffff, 0.2));
      m.turned(0, 0.4, 0, [[0.02, 0.0], [0.8, 0.02]].reverse(), 12, L.IRON, 0x1c2628);
      for (const q of [-1, 1]) { m.box(q * 0.96, 1.7, 0, 0.16, 1.9, 0.16, L.BEAM, S.timber || OAK); m.as('trim', () => m.box(q * 0.7, 2.4, 0, 0.09, 0.8, 0.09, L.BEAM, S.timber || OAK, { lean: q * 0.8 })); }
      m.box(0, 1.95, 0, 1.9, 0.18, 0.18, L.BEAM, 0x7a5c40);
      m.as('fine', () => { m.box(0.1, 1.6, 0, 0.03, 0.6, 0.03, L.CLOTH, 0xa89060); m.turned(0.1, 1.05, 0, [[0.13, 0], [0.17, 0.3]], 8, L.PLANK, 0x8a6a48); });
      roof({ ...S, roof: { ...S.roof, pitch: 0.8 }, timber: null }, 2.2, 1.7, 2.6, S.roof.tints[0], { over: 0.3, verge: 0.2 });
    });
    block(x, z, 1.15, 1.15, 0.3, at(x, z), at(x, z) + 1.1);
  };
  const fountain = (x, z) => {
    stand(x, z, 0, () => {
      const t = 0xdccfae;
      m.turned(0, 0, 0, [[2.5, -2], [2.5, 0.22], [2.2, 0.24], [2.2, 0.75], [2.36, 0.82], [2.36, 0.92], [2.0, 0.93], [1.98, 0.6]], 8, L.ASHLAR, t, { sh: [0.6, 0.9, 0.95, 0.9, 1, 1, 1, 0.6] });
      m.turned(0, 0.72, 0, [[2.05, 0], [0.01, 0.01]], 16, L.IRON, 0x5d8288);
      m.turned(0, 0.4, 0, [[0.5, 0], [0.32, 0.5], [0.26, 1.2], [0.42, 1.36], [1.05, 1.62], [1.08, 1.72], [0.9, 1.7], [0.2, 1.66], [0.18, 2.3], [0.3, 2.42], [0, 2.75]], 14, L.ASHLAR, t);
    });
    block(x, z, 2.35, 2.35, 0, at(x, z), at(x, z) + 1);
  };
  const stall = (x, z, rot, i) => {
    stand(x, z, rot, () => {
      const c = [0xb8564a, 0x4a7a9a, 0xb89a4c, 0x6a8a50, 0x8e5a90][i % 5], pale = 0xe6dcc4;
      m.box(0, 0.92, 0, 2.5, 0.09, 1.2, L.PLANK, 0x94744e);
      m.box(0, 0.5, 0.56, 2.4, 0.72, 0.05, L.PLANK, 0x7c6042, { skip: 'b' });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(sx * 1.2, 1.15, sz * 0.56, 0.09, 2.3 + (sz < 0 ? 0.35 : 0), 0.09, L.BEAM, OAK, { skip: 'd' });
      // striped cloth, dipping between the poles
      const n = 8;
      for (let k = 0; k < n; k++) {
        const X = f => (f / n - 0.5) * 2.8, dip = f => -0.10 * Math.sin(PI * f / n), t = k & 1 ? pale : c;
        const a = [X(k), 2.28 + dip(k), 0.86], b = [X(k + 1), 2.28 + dip(k + 1), 0.86], e = [X(k + 1), 2.72 + dip(k + 1) * 0.6, -0.72], f = [X(k), 2.72 + dip(k) * 0.6, -0.72];
        m.quad(a, b, e, f, L.CLOTH, t); m.quad(b, a, f, e, L.CLOTH, t, { sh: 0.62 });
        const lo = 0.26, md = [(a[0] + b[0]) / 2, a[1] - lo - 0.08, 0.88];
        m.quad([a[0], a[1] - lo, 0.88], md, b, a, L.CLOTH, t, { sh: 0.92 }); m.quad(md, [b[0], b[1] - lo, 0.88], b, b, L.CLOTH, t, { sh: 0.92 });
      }
      m.as('fine', () => {
        for (let k = 0; k < 4; k++) {
          const gx = -0.9 + k * 0.6;
          m.box(gx, 1.03, 0.1, 0.5, 0.14, 0.62, L.PLANK, 0xa88858, { tip: 0.14, skip: 'd' });
          const fruit = pick([0xc0502e, 0xd8a040, 0x7a9a48, 0xb8784a, 0xd8c8a0]);
          for (let j = 0; j < 5; j++) m.turned(gx + (j % 3 - 1) * 0.15, 1.07 + (j % 2) * 0.03, 0.02 + ((j / 3) | 0) * 0.2, [[0.05, 0], [0.09, 0.07], [0.0, 0.15]], 6, L.CLOTH, fruit, { sh: 1 });
        }
      });
    });
    block(x, z, 1.25, 0.62, rot, at(x, z), at(x, z) + 1);
  };

  /* A lime tree in flower, tall enough to walk under. */
  const lime = (x, z, tall = 6.4) => {
    stand(x, z, rnd() * 6, () => {
      m.turned(0, 0, 0, [[0.3, -0.6], [0.24, 0.1], [0.17, 1.4], [0.13, tall * 0.62]], 8, L.BEAM, 0x7c6a56);
      const n = 74, foot = 2.4;
      for (let i = 0; i < n; i++) {
        const f = (i + 0.5) / n, a = i * 2.4, r = 2.75 * Math.pow(Math.sin(PI * (0.16 + f * 0.8)), 0.7) * span(0.66, 1), y = foot + f * (tall - foot), out = [Math.sin(a), 0.2 + f * 0.9, Math.cos(a)];
        m.card(Math.sin(a) * r * 0.72, y, Math.cos(a) * r * 0.72, 1.5, 1.35, a + span(-0.4, 0.4), 0.1, mix(0x6d9144, 0x93ab52, rnd()), 0.62 + f * 0.42, out);
        for (let k = 0; k < 3; k++) { const b = a + span(-0.5, 0.5), q = r * 0.86 + 0.2; m.card(Math.sin(b) * q, y + span(-0.2, 0.2), Math.cos(b) * q, 0.26, 0.22, b, 0.1, 0xf2eab8, 1, out); }
      }
    });
    block(x, z, 0.24, 0.24, 0, at(x, z), at(x, z) + 2.6);
  };
  /* A round limb along `path`, whose points are [x, y, z, thickness]. It
     bends across z, so that is the way its rings are squared. */
  const carved = (path, tint) => m.skin(path.map(([x, y, z, r], i) => {
    const p = path[Math.max(0, i - 1)], q = path[Math.min(path.length - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const ax = (q[1] - p[1]) / l, ay = -(q[0] - p[0]) / l;
    return Array.from({ length: 8 }, (_, k) => { const a = k / 7 * PI * 2; return [x - ax * Math.sin(a) * r, y - ay * Math.sin(a) * r, z + Math.cos(a) * r]; });
  }), L.PLASTER, tint);
  /* A carved figure in marble, about life size, in one piece from hem to
     crown. The one without skirts is the satyr. `arms` is a lean for each. */
  const figure = (x, y, z, yaw, skirts, arms) => m.at(x, y, z, yaw, () => {
    const t = 0xf2eee4, body = [[0.13, 0.84], [0.125, 0.96], [0.175, 1.14], [0.17, 1.27], [0.07, 1.36], [0.055, 1.42], [0.10, 1.50], [0.105, 1.59], [0.06, 1.69], [0, 1.71]];
    m.turned(0, 0, 0, [...(skirts ? [[0.40, 0], [0.33, 0.14], [0.27, 0.42], [0.20, 0.68]] : [[0.02, 0.60], [0.19, 0.70]]), ...body], 12, L.PLASTER, t);
    if (skirts) m.turned(0, 1.55, -0.1, [[0.02, 0], [0.075, 0.05], [0.02, 0.13]], 8, L.PLASTER, t);
    else for (const q of [-1, 1]) {
      carved([[q * 0.08, 0.86, 0, 0.1], [q * 0.1, 0.6, q * 0.07, 0.095], [q * 0.11, 0.4, q * 0.17, 0.06], [q * 0.11, 0.2, q * 0.13, 0.05], [q * 0.11, 0, q * 0.2, 0.06]], t);
      m.box(q * 0.075, 1.74, 0.03, 0.04, 0.17, 0.04, L.PLASTER, t, { lean: -q * 0.4, taper: 0.3 });
    }
    // an arm leans out from the shoulder: 0 hangs, 3 is straight up. It bends a little at the elbow
    arms.forEach((a, i) => {
      const q = i ? 1 : -1, c = a + 0.45, ex = 0.12 + 0.27 * Math.sin(a), ey = 1.25 - 0.27 * Math.cos(a);
      const on = (d, z, r) => [q * (ex + d * Math.sin(c)), ey - d * Math.cos(c), z, r];
      carved([[q * 0.1, 1.25, 0, 0.055], [q * (0.12 + 0.13 * Math.sin(a)), 1.25 - 0.13 * Math.cos(a), 0.01, 0.05], [q * ex, ey, 0.03, 0.04], on(0.12, 0.06, 0.038), on(0.23, 0.08, 0.026), on(0.28, 0.09, 0.034), on(0.35, 0.09, 0.012)], t);
    });
  });
  /* The fountain at the heart of Imre: a satyr after some nymphs, who are
     in no great hurry. */
  const chase = (x, z) => {
    stand(x, z, 0, () => {
      const t = 0xe9e4d8;
      m.turned(0, 0, 0, [[3.7, -2], [3.7, 0.18], [3.3, 0.2], [3.2, 0.62], [3.42, 0.7], [3.42, 0.82], [3.05, 0.83], [3.0, 0.5]], 20, L.ASHLAR, t, { sh: [0.6, 0.9, 0.95, 0.9, 1, 1, 1, 0.6] });
      m.turned(0, 0.64, 0, [[3.1, 0], [0.01, 0.01]], 20, L.IRON, 0x5d8288);
      m.turned(0, 0.4, 0, [[1.75, 0], [1.6, 0.5], [1.75, 0.7], [1.5, 0.85]], 14, L.ASHLAR, t, { lid: L.ASHLAR });
      m.turned(0, 1.2, 0, [[0.62, 0], [0.5, 0.35], [0.22, 0.6], [0.1, 0.72], [0.07, 1.0], [0, 1.02]], 9, L.PLASTER, 0xd8d2c4);
      const ring = [[true, [2.3, 0.5]], [true, [1.9, 2.5]], [true, [0.7, 2.2]], [false, [1.5, 1.1]]];
      ring.forEach(([skirts, arms], i) => { const a = 0.4 + i * 1.5; figure(Math.sin(a) * 1.22, 1.24, Math.cos(a) * 1.22, a - PI / 2, skirts, arms); });
    });
    for (const k of [0, PI / 4]) block(x, z, 3.5, 1.5, k, at(x, z) - 1, at(x, z) + 1.2);
    for (const k of [0, PI / 4]) block(x, z, 1.5, 3.5, k, at(x, z) - 1, at(x, z) + 1.2);
  };
  /* A playhouse: eight sides of timber round an open yard, thatched, with a
     flag up. `a` is from the middle to the face of a side, and `door` which
     side the door is in, in eighths of a turn. */
  const playhouse = (x, z, a, door) => {
    const S = STYLES.playhouse, w = 2 * a * Math.tan(PI / 8), R = a / Math.cos(PI / 8), H = 2.9;
    let lo = Infinity, hi = -Infinity;
    for (let k = 0; k < 8; k++) { const q = at(x + Math.sin(k * PI / 4) * a, z + Math.cos(k * PI / 4) * a); lo = Math.min(lo, q); hi = Math.max(hi, q); }
    const floor = hi + 0.12;
    m.place(x, z);
    m.at(x, floor, z, 0, () => {
      m.turned(0, 0, 0, [[R + 0.1, lo - floor - 3], [R + 0.1, 0.1]], 8, L.BRICK, 0xa06850, { from: PI / 8, to: PI * 2.125, sh: [0.7, 0.9] });
      for (let k = 0; k < 8; k++) m.at(0, 0, 0, k * PI / 4, () => m.at(0, 0, a, 0, () => {
        for (let f = 0; f < 3; f++) m.at(0, f * H, 0, 0, () => {
          const way = k === door && !f, holes = way ? [{ x: 0, y: 0, w: 1.9, h: 2.3, deep: 0.25 }] : f ? [-1, 1].map(q => ({ x: q * w * 0.25, y: 1.0, w: 0.8, h: 1.1, deep: 0.16 })) : [];
          panel(w, H, holes, L.PLASTER, 0xf0e6cc, !f); framing(S, w, H, holes, true);
          for (const q of holes) if (way) {
            within(1.9, 2.3, -0.25);
            for (const e of [-1, 1]) swung(e * 0.95, e, 0.95, 2.3, (p, q, r) => m.box(p, q, r, 0.93, 2.14, 0.07, L.PLANK, 0x7c3a30));
            m.as('trim', () => { m.box(0, 2.44, 0.12, 2.5, 0.26, 0.3, L.BEAM, DARK_OAK); });
          } else windowAt(S, q, 0xf0e6cc);
        });
        if (Math.min((k - door + 8) % 8, (door - k + 8) % 8) === 1) banner(0, H * 2.9, 1.3, 4.6, k > door ? 0x9a3e3a : 0x3c5c8a, 0xe8d8a8);
      }));
      const T = H * 3, o = { from: PI / 8, to: PI * 2.125 };
      m.turned(0, T, 0, [[R + 0.55, -0.42], [R + 0.6, -0.1], [R * 0.82, 1.5], [R * 0.62, 2.75], [R * 0.58, 2.7]], 8, L.THATCH, 0xb8986a, { ...o, sh: [0.5, 0.95, 1, 1.05, 0.7] });
      m.turned(0, T, 0, [[R - 0.1, 0.05], [R + 0.55, -0.42]], 8, L.PLANK, 0x6a5a48, { ...o, sh: 0.45 });
      m.turned(0, T, 0, [[R * 0.58, 2.7], [R * 0.56, 0.6]], 8, L.PLASTER, 0xcabfa4, { ...o, sh: [0.8, 0.5], lid: L.PLANK, lidTint: 0x4a3c2c });
      // the hut over the stage, and its flag: there is a play today
      m.at(-R * 0.3, T, -R * 0.3, PI / 4, () => {
        m.box(0, 2.3, 0, 3.0, 3.6, 2.6, L.PLASTER, 0xe6d8b4);
        roof({ ...S, timber: null }, 3.0, 2.6, 4.1, 0xb8986a);
        m.turned(0, 5.2, 0, [[0.06, 0], [0.04, 3.4]], 6, L.BEAM, DARK_OAK); flag(0, 7.7, 0, 0xc04a3c, 2.0, 0.95);
      });
      m.at(0, 0, 0, door * PI / 4, () => { for (const q of [-1, 1]) lantern(q * 1.6, 2.5, a + 0.42, true); });
    });
    for (let k = 0; k < 4; k++) block(x, z, w / 2 + 0.15, a + 0.15, k * PI / 4, lo - 1, floor + H * 3);
    const f = a + 1.2, d = door * PI / 4;
    for (const e of [-1, 1]) { const p = e * 1.03, q = a + 0.48; ajar.push({ x: x + p * Math.cos(d) + q * Math.sin(d), z: z - p * Math.sin(d) + q * Math.cos(d), hw: 0.09, hd: 0.46, rot: d + e * 0.16, lo: floor - 1, hi: floor + 2.3 }); }
    light(x + Math.sin(d) * f, floor + 2.8, z + Math.cos(d) * f, 1.5, 24);
  };
  /* The Eolian: a round hall, because what is inside it is a round stage with
     galleries about it. Twelve sides, stone below and timber above, and the
     smallest gallery stands up through the roof as a ring of windows. `a` is
     from the middle to the face of a side. The doors look along +z. */
  const musicHall = (x, z, a) => {
    const N = 12, A = PI / N, S = STYLES.eolian, low = { quoin: 0xf6ecd8, lit: 1 }, round = { from: A, to: A + PI * 2 };
    const H1 = 3.6, H2 = 3.2, eave = H1 + H2, b = a * 0.6, up = eave + 3.2, H3 = 2.5, top = up + H3, R = q => q / Math.cos(A), wide = q => 2 * q * Math.tan(A);
    const GREEN = 0x2f5a4a, GOLD = 0xd8b45c, OAKEN = S.timber, STONE = low.quoin, TILE = 0x86664c, [plaster, cream] = S.walls[0], [stone, warm] = S.base;
    let lo = Infinity, hi = -Infinity;
    for (let k = 0; k < N; k++) { const q = at(x + Math.sin(k * A * 2) * a, z + Math.cos(k * A * 2) * a); lo = Math.min(lo, q); hi = Math.max(hi, q); }
    const floor = hi + 0.1, w = wide(a), v = wide(b);
    m.place(x, z);
    m.at(x, floor, z, 0, () => {
      m.turned(0, 0, 0, [[R(a) + 0.12, lo - floor - 3], [R(a) + 0.12, 0.34], [R(a), 0.42]], N, stone, mix(warm, 0x8a8070, 0.3), { ...round, sh: [0.65, 0.92, 1] });
      for (let k = 0; k < N; k++) m.at(0, 0, 0, k * A * 2, () => {
        m.at(0, 0, a, 0, () => {
          const g = k ? [-1, 1].map(q => ({ x: q * w * 0.24, y: 1.05, w: 1.05, h: 1.45, deep: 0.2, arch: true })) : [{ x: 0, y: 0, w: 2.6, h: 2.6, deep: 0.25 }];
          panel(w, H1, g, stone, warm, true);
          if (k) for (const q of g) windowAt(low, q, warm); else within(2.6, 2.6, -0.25);
          m.at(0, H1, 0, 0, () => {
            const f = k ? [-1, 1].map(q => ({ x: q * w * 0.25, y: 0.95, w: 1.15, h: 1.4, deep: 0.16 })) : [];
            panel(w, H2, f, plaster, cream, false); framing(S, w, H2, f, true);
            for (const q of f) windowAt(S, q, cream);
          });
          if (k === 1 || k === N - 1) banner(0, eave - 0.25, 1.0, 4.3, GREEN, GOLD);
        });
        // the third gallery, all window
        m.at(0, up - 0.5, b, 0, () => {
          const f = [{ x: 0, y: 1.0, w: v - 1.0, h: 1.5, deep: 0.16 }];
          panel(v, H3 + 0.5, f, plaster, cream, false); framing(S, v, H3 + 0.5, f, false); windowAt(S, f[0], cream);
        });
      });
      const ring = (q, y, h, out) => m.as('trim', () => m.turned(0, y, 0, [[R(q) - 0.02, 0], [R(q) + out, 0.03], [R(q) + out, h - 0.03], [R(q) - 0.02, h]], N, L.BEAM, OAKEN, { ...round, sh: [0.6, 0.9, 1, 1] }));
      ring(a, H1 - 0.14, 0.28, 0.16); ring(b, up - 0.02, 0.2, 0.12);
      // the two roofs, flared at the eaves, and the lantern that lets the heat out
      m.turned(0, 0, 0, [[R(a) + 0.7, eave - 0.32], [R(a) + 0.72, eave - 0.16], [R(b) - 0.05, up + 0.05]], N, L.SLATE, TILE, { ...round, sh: [0.55, 0.95, 0.95] });
      m.turned(0, 0, 0, [[R(a) - 0.05, eave - 0.02], [R(a) + 0.7, eave - 0.32]], N, L.PLANK, 0x6a5a48, { ...round, sh: 0.45 });
      m.turned(0, 0, 0, [[R(b) + 0.62, top - 0.3], [R(b) + 0.64, top - 0.15], [1.0, top + 4.5]], N, L.SLATE, TILE, { ...round, sh: [0.55, 0.95, 1.04] });
      m.turned(0, 0, 0, [[R(b) - 0.05, top - 0.02], [R(b) + 0.62, top - 0.3]], N, L.PLANK, 0x6a5a48, { ...round, sh: 0.45 });
      const c = top + 4.35;
      m.turned(0, c, 0, [[1.12, 0], [1.12, 0.3], [0.98, 0.34]], 6, L.BEAM, OAKEN, { lid: L.PLANK });
      m.turned(0, c + 0.3, 0, [[0.78, 0], [0.78, 1.15]], 6, L.GLASS, 0x9aa49a, { glow: 0.9 });
      for (let k = 0; k < 6; k++) { const q = k * PI / 3; m.box(Math.sin(q) * 0.88, c + 0.9, Math.cos(q) * 0.88, 0.14, 1.25, 0.14, L.BEAM, OAKEN); }
      m.turned(0, c + 1.42, 0, [[1.3, -0.08], [1.3, 0.04], [0.09, 1.7]], 6, L.SLATE, TILE, { sh: [0.6, 1, 1] });
      m.turned(0, c + 3.0, 0, [[0.05, 0], [0.05, 0.4], [0.2, 0.58], [0.05, 0.78], [0.04, 2.3]], 8, L.IRON, GOLD); flag(0, c + 4.5, 0, GREEN, 1.7, 0.8);

      m.at(0, 0, a, 0, () => {
        // two doors under one oak lintel, and both of them open
        m.box(0, 2.72, 0.08, 3.1, 0.24, 0.16, L.BEAM, OAKEN, { skip: 'b' });
        for (const q of [-1, 1]) {
          m.box(q * 1.42, 1.3, 0.08, 0.26, 2.6, 0.16, L.BEAM, OAKEN, { skip: 'b' });
          swung(q * 1.3, q, 1.28, 2.6, (e, y, f) => {
            m.box(e, y, f, 1.26, 2.44, 0.08, L.PLANK, 0x7a4028);
            m.as('trim', () => { m.box(e, y + 0.45, f, 0.76, 1.1, 0.1, L.GLASS, 0xa0a08c, { glow: 1.1 }); m.box(e, y + 0.45, f, 0.05, 1.1, 0.13, L.BEAM, OAKEN); m.box(e, y + 0.45, f, 0.76, 0.05, 0.13, L.BEAM, OAKEN); });
          });
        }
        // a porch on four oak posts, where Deoch stands when it rains
        const out = 2.7, y = 3.35, W = 3.45, T = 2.8;
        for (const q of [-1, 1]) for (const e of [1.95, 3.2]) {
          m.box(q * e, 0.1, out - 0.25, 0.5, 1.0, 0.5, L.ASHLAR, STONE, { foot: 0.7 }); m.box(q * e, 1.95, out - 0.25, 0.27, 2.8, 0.27, L.BEAM, OAKEN);
        }
        for (const q of [-1, 1]) { m.box(q * 3.2, y - 0.14, 0.9, 0.24, 0.28, out + 1.3, L.BEAM, OAKEN); m.brace(q * 1.95, y - 0.95, q * 1.25, y - 0.2, out - 0.25, 0.16, 0.16, L.BEAM, OAKEN); m.brace(q * 2.05, y - 0.8, q * 2.6, y - 0.2, out - 0.25, 0.14, 0.14, L.BEAM, OAKEN); }
        m.box(0, y - 0.12, out - 0.25, W * 2, 0.3, 0.32, L.BEAM, OAKEN);
        // over it a gable, with a set of pipes on it, which is what people come here to win
        m.quad([-W, y, out - 0.1], [W, y, out - 0.1], [0, y + T, out - 0.1], [0, y + T, out - 0.1], plaster, cream);
        const run = W + 0.4, foot = y - 0.1, tip = y + T + 0.24, zf = out + 0.32;
        for (const q of [-1, 1]) {
          const p = [q * run, foot, zf], r = [0, tip, zf], s = [0, tip, -0.2], e = [q * run, foot, -1.4];
          if (q > 0) { m.quad(p, e, s, r, L.SLATE, TILE); m.quad(e, p, r, s, L.PLANK, 0x6a5a48, { sh: 0.45 }); } else { m.quad(e, p, r, s, L.SLATE, TILE); m.quad(p, e, s, r, L.PLANK, 0x6a5a48, { sh: 0.45 }); }
          m.brace(q * run, foot - 0.06, 0, tip - 0.08, zf - 0.06, 0.26, 0.12, L.BEAM, OAKEN);
        }
        const d = out - 0.08, my = y + 1.12;
        for (let i = 0; i < 16; i++) { const P = k => [Math.cos(k * PI / 8) * 1.3, my + Math.sin(k * PI / 8) * 1.02, d]; m.quad([0, my, d], P(i), P(i + 1), [0, my, d], L.PLASTER, 0x24463a); }
        m.as('trim', () => { for (let i = 0; i < 6; i++) { const h = 1.55 - i * 0.17; m.turned((i - 2.5) * 0.31, my + 0.68 - h, d + 0.13, [[0.13, 0], [0.13, h]], 8, L.IRON, 0xe4e9ee, { lid: L.IRON, lidTint: 0x30343a }); } m.box(0, my + 0.26, d + 0.22, 2.0, 0.15, 0.2, L.IRON, GOLD); });
        for (const q of [-1, 1]) { lantern(q * 1.95, 2.35, 0.42, true); lantern(q * 2.58, 2.62, out - 0.25); }
      });
    });
    for (let k = 0; k < N / 2; k++) block(x, z, w / 2 + 0.12, a + 0.2, k * A * 2, lo - 1, floor + eave);
    for (const q of [-1, 1]) for (const e of [1.95, 3.2]) block(x + q * e, z + a + 2.45, 0.27, 0.27, 0, lo - 1, floor + 3.4);
    block(x, z + a + 0.2, 1.6, 0.24, 0, lo - 1, floor + 3);              // the doors stand proud
    for (const q of [-1, 1]) ajar.push({ x: x + q * 1.4, z: z + a + 0.65, hw: 0.1, hd: 0.64, rot: q * 0.16, lo: floor - 1, hi: floor + 2.6 });
    light(x, floor + 2.8, z + a + 2.9, 2.4, 34);
  };
  /* A platform for whoever has something to perform: boards on trestles, a
     cloth behind, and two steps up at the side. */
  const booth = (x, z, yaw) => {
    const up = 0.9, W = 6.2, D = 4.2, c = Math.cos(yaw), si = Math.sin(yaw);
    stand(x, z, yaw, () => {
      m.box(0, up - 0.06, 0, W, 0.12, D, L.PLANK, 0xa88458);
      m.tread([-W / 2, up, D / 2], [W / 2, up, D / 2], [W / 2, up, -D / 2], [-W / 2, up, -D / 2]);
      m.box(0, 0.3, D / 2 - 0.12, W - 0.1, 1.1, 0.06, L.CLOTH, 0x7c3a44, { skip: 'b', foot: 0.7 });
      for (const q of [-1, 1]) { m.box(q * (W / 2 - 0.08), 0.3, 0, 0.06, 1.1, D - 0.2, L.PLANK, 0x7c6042, { foot: 0.7 }); m.box(q * (W / 2 - 0.1), 2.0, -D / 2 + 0.1, 0.13, 4.4, 0.13, L.BEAM, OAK); }
      m.box(0, 4.1, -D / 2 + 0.1, W + 0.3, 0.12, 0.12, L.BEAM, OAK);
      for (let i = 0; i < 9; i++) {
        const X = k => (k / 9 - 0.5) * (W - 0.3), t = i & 1 ? 0xeadfc4 : 0x3f6a72, za = -D / 2 + 0.1 + (i & 1 ? 0.1 : 0), zb = -D / 2 + 0.1 + (i & 1 ? 0 : 0.1);
        const q = [[X(i), up, za], [X(i + 1), up, zb], [X(i + 1), 4.05, zb], [X(i), 4.05, za]];
        m.quad(...q, L.CLOTH, t); m.quad(q[1], q[0], q[3], q[2], L.CLOTH, t, { sh: 0.75 });
      }
      m.box(W / 2 + 0.3, 0.2, 0.6, 0.6, 0.5, 1.2, L.PLANK, 0x8a6c48);
      m.at(-1.7, up, 0.3, 0.4, () => { for (const [q, e] of [[-1, -1], [1, -1], [0, 1]]) m.box(q * 0.14, 0.22, e * 0.14, 0.05, 0.46, 0.05, L.BEAM, OAK); m.turned(0, 0.44, 0, [[0.2, 0], [0.2, 0.05]], 10, L.PLANK, OAK, { lid: L.PLANK }); });
    });
    block(x, z, W / 2, D / 2, yaw, at(x, z) - 1, at(x, z) + up - 0.05);
    block(x - si * (D / 2 - 0.1), z - c * (D / 2 - 0.1), W / 2, 0.12, yaw, at(x, z), at(x, z) + 4.2);
    const sx = W / 2 + 0.3; block(x + c * sx + si * 0.6, z - si * sx + c * 0.6, 0.3, 0.6, yaw, at(x, z), at(x, z) + 0.45);
  };

  /* A shop: a house with its shutter down. A counter projects into the
     street under an awning, and there is no door to stand in, so the
     blocker boxes never have to leave a hole in a wall. */
  const shopfront = (x, z, face, kind, S, o = {}) => {
    const K = SHOP[kind], D = 6.5, c = Math.cos(face), si = Math.sin(face), ahead = out => ({ x: x + si * out, z: z + c * out });
    const H = house(x, z, face, 7.5, D, S, { shop: true, doorX: 0, gable: o.gable, floors: o.floors, left: o.left, right: o.right, jetty: 0, wall: o.wall });
    const sill = ahead(4.1), sy = at(sill.x, sill.z);
    stand(sill.x, sill.z, face, () => {
      m.box(0, 1.0, 0, 5.0, 0.12, 1.0, L.PLANK, 0x9a7a54);
      m.box(0, 0.46, 0.32, 4.7, 0.98, 0.08, L.PLANK, mix(K.cloth, 0x6a5038, 0.55), { foot: 0.7 });
      for (const q of [-1, 1]) { m.box(q * 2.3, 0.45, 0, 0.12, 1.0, 0.86, L.PLANK, 0x7c6042, { foot: 0.7 }); }
      m.as('fine', () => {
        const T = 1.06;
        if (kind === 'smith') {
          for (let i = 0; i < 3; i++) m.box(-1.7 + i * 0.5, T + 0.03, 0, 0.12, 0.04, 0.8, L.IRON, 0x8a9098, { yaw: 0.2 });
          m.box(0.6, T + 0.16, 0, 0.5, 0.2, 0.24, L.IRON, 0x55585e); m.box(0.6, T + 0.05, 0, 0.3, 0.12, 0.2, L.IRON, 0x4a4c52); m.box(1.7, T + 0.05, 0, 0.7, 0.06, 0.06, L.BEAM, OAK, { yaw: 0.5 }); m.box(1.95, T + 0.08, -0.13, 0.12, 0.12, 0.26, L.IRON, 0x5a5d64, { yaw: 0.5 });
        } else if (kind === 'apothecary') {
          for (let i = 0; i < 9; i++) m.turned(-2 + i * 0.5, T, span(-0.25, 0.25), [[0.1, 0], [0.11, 0.16], [0.04, 0.24], [0.05, 0.3]], 8, L.GLASS, pick([0x7ab0a0, 0xb08050, 0x6a88b0, 0xa8b060]), { lid: L.CLOTH, lidTint: 0xb09870 });
        } else if (kind === 'provisioner') {
          for (let i = 0; i < 4; i++) m.at(-1.8 + i * 1.2, T, 0, 0, () => { if (i & 1) sack(0, 0, 0.22); else { m.turned(0, 0, 0, [[0.2, 0], [0.28, 0.2]], 10, L.CLOTH, 0xa88850); for (let j = 0; j < 5; j++) m.turned(Math.sin(j * 1.3) * 0.13, 0.15, Math.cos(j * 1.3) * 0.13, [[0.06, 0], [0.09, 0.07], [0, 0.15]], 6, L.CLOTH, i ? 0xc8a060 : 0xb84a30); } });
        } else if (kind === 'bookseller') {
          for (let i = 0; i < 11; i++) { const h = span(0.24, 0.36); m.box(-1.9 + i * 0.13, T + h / 2, -0.1, span(0.06, 0.11), h, 0.24, L.CLOTH, pick([0x6a3430, 0x34506a, 0x4a5a3a, 0x7a5a34, 0x3a3038]), { lean: i > 8 ? 0.2 : 0 }); }
          for (let i = 0; i < 7; i++) m.box(0.5 + span(-0.04, 0.04), T + 0.05 + i * 0.075, 0, 0.34, 0.07, 0.26, L.CLOTH, pick([0x6a3430, 0x34506a, 0x4a5a3a, 0x7a5a34]), { yaw: span(-0.3, 0.3) });
          for (const q of [-1, 1]) m.box(1.6 + q * 0.16, T + 0.05, 0.08, 0.32, 0.05, 0.42, L.PLASTER, 0xe8dfc8, { lean: q * 0.12 });
        } else if (kind === 'tailor') {
          for (let i = 0; i < 6; i++) m.at(-1.9 + i * 0.42, T + 0.1, 0, 0, () => m.box(0, 0, 0, 0.36, 0.2, 0.8, L.CLOTH, [0x3f6a4a, 0x7a3038, 0x2c3a5c, 0xc8b88a, 0x4a4650, 0x8a6a3c][i]));
          m.turned(1.7, T, 0, [[0.1, 0], [0.04, 0.06], [0.04, 0.2], [0.17, 0.26], [0.13, 0.44], [0.2, 0.62], [0.05, 0.7]], 10, L.CLOTH, 0x3f6a4a);
        } else if (kind === 'glassblower') {
          for (let i = 0; i < 8; i++) { const k = span(0.8, 1.3); m.turned(-2 + i * 0.56, T, span(-0.2, 0.2), pick([[[0.05, 0], [0.13, 0.08], [0.13, 0.16], [0.03, 0.24], [0.03, 0.4]], [[0.08, 0], [0.02, 0.03], [0.02, 0.16], [0.09, 0.2], [0.1, 0.32]], [[0.09, 0], [0.09, 0.3], [0.04, 0.34], [0.05, 0.38]]]).map(([a, b]) => [a * k, b * k]), 10, L.GLASS, pick([0x9ac4c8, 0xb8d4d8, 0x7aa8b8, 0xa8c8a0, 0xd8b878])); }
        } else if (kind === 'baker') {
          for (let i = 0; i < 12; i++) m.box(-1.9 + (i % 6) * 0.44, T + 0.08, i < 6 ? -0.22 : 0.18, 0.34, 0.17, 0.22, L.CLOTH, pick([0xb8803c, 0xa06a30, 0xc8944c]), { yaw: span(-0.3, 0.3), taper: 0.7 });
          m.turned(1.5, T, 0, [[0.3, 0], [0.32, 0.05]], 14, L.PLANK, 0x9a7a54, { lid: L.CLOTH, lidTint: 0xc89048, dome: 0.12 });
        } else if (kind === 'bottles') {
          for (let i = 0; i < 12; i++) { const h = span(0.9, 1.15); m.turned(-2 + i * 0.36, T, span(-0.24, 0.24), [[0.075, 0], [0.08, 0.2 * h], [0.03, 0.29 * h], [0.032, 0.38 * h]], 8, L.GLASS, pick([0x3a5a3a, 0x5a3420, 0x2c4a5a, 0x6a2c30]), { lid: L.CLOTH, lidTint: 0xb09870 }); }
        } else if (kind === 'pawnbroker') {
          m.box(-1.6, T + 0.12, 0, 0.5, 0.24, 0.3, L.PLANK, 0x6a4a30); m.turned(-0.8, T, 0, [[0.14, 0], [0.05, 0.05], [0.04, 0.3], [0.1, 0.36]], 9, L.IRON, 0xb09a52);
          m.turned(-0.1, T, 0.1, [[0.1, 0], [0.17, 0.06], [0.11, 0.16], [0.03, 0.2]], 10, L.IRON, 0x9a9ca0); m.box(0.7, T + 0.04, 0, 0.9, 0.06, 0.09, L.IRON, 0x8a9098, { yaw: 0.3 });
          m.box(1.7, T + 0.05, 0.05, 0.36, 0.09, 0.28, L.CLOTH, 0x34506a, { yaw: 0.3 }); m.box(1.7, T + 0.14, 0.05, 0.3, 0.09, 0.24, L.CLOTH, 0x6a3430, { yaw: -0.2 });
        } else {
          m.turned(0, T, 0, [[0.16, 0], [0.03, 0.06], [0.03, 0.62]], 8, L.IRON, 0xb09a52); m.box(0, T + 0.6, 0, 0.8, 0.04, 0.04, L.IRON, 0xb09a52);
          for (const q of [-1, 1]) { m.turned(q * 0.38, T + 0.28, 0, [[0.06, 0], [0.15, 0.05]], 8, L.IRON, 0xb09a52, { lid: L.IRON }); m.box(q * 0.38, T + 0.46, 0, 0.015, 0.3, 0.015, L.IRON, 0xb09a52); }
          for (let i = 0; i < 7; i++) m.turned(-1.9 + i * 0.24 + (i > 3 ? 1.9 : 0), T, span(-0.2, 0.2), [[0.07, 0], [0.07, span(0.04, 0.2)]], 8, L.IRON, i & 1 ? 0xc8c8d0 : 0xb87a40, { lid: L.IRON });
        }
      });
    });
    block(sill.x, sill.z, 2.5, 0.5, face, sy, sy + 1.1);

    // the awning: striped, off the wall and down over the counter
    m.at(x, H.floor, z, face, () => {
      const n = 9, W = 6.2, z0 = D / 2, z1 = 4.75, y0 = 3.05, y1 = 2.42 + Math.max(0, sy - H.floor);
      for (let i = 0; i < n; i++) {
        const X = f => (f / n - 0.5) * W, t = i & 1 ? 0xe2d8c0 : K.cloth, sg = f => -0.07 * Math.sin(PI * ((f * 3 / n) % 1));
        const a = [X(i), y1 + sg(i), z1], b = [X(i + 1), y1 + sg(i + 1), z1], e = [X(i + 1), y0, z0], f = [X(i), y0, z0], md = [(a[0] + b[0]) / 2, y1 - 0.34, z1 + 0.02];
        m.quad(a, b, e, f, L.CLOTH, t, { sh: [1, 1, 0.8, 0.8] }); m.quad(b, a, f, e, L.CLOTH, t, { sh: 0.6 });
        m.quad([a[0], y1 - 0.24, z1 + 0.02], md, b, a, L.CLOTH, t, { sh: 0.9 }); m.quad(md, [b[0], y1 - 0.24, z1 + 0.02], b, b, L.CLOTH, t, { sh: 0.9 });
      }
      for (const q of [-1, 1]) { m.box(q * W * 0.48, y1 / 2, z1 - 0.06, 0.08, y1 + 0.3, 0.08, L.BEAM, OAK); }
      // the sign on its bracket: a board with the trade's mark, because nobody out here reads
      const sx = W / 2 + 0.25;
      m.as('trim', () => {
        m.box(sx, 3.86, z0 + 0.7, 0.07, 0.07, 1.4, L.IRON, IRON);
        m.box(sx, 3.55, z0 + 0.3, 0.05, 0.05, 0.75, L.IRON, IRON, { tip: 0.8 });
        m.at(sx, 3.3, z0 + 0.95, PI / 2, () => {
          m.box(0, 0, 0, 0.86, 0.82, 0.07, L.PLANK, 0xd0b88a);
          for (const q of [-1, 1]) m.box(q * 0.3, 0.46, 0, 0.03, 0.16, 0.03, L.IRON, IRON);
          for (const [mx, my, mw, mh] of K.mark) m.box(mx, my, 0, mw, mh, 0.12, L.IRON, K.ink);
        });
      });
    });
    for (const q of [-1, 1]) { const px = q * 6.2 * 0.48, a = ahead(4.69), ax = a.x + c * px, az = a.z - si * px; block(ax, az, 0.05, 0.05, face, at(ax, az), at(ax, az) + 2.6); }
    const st = ahead(5.2);                 // where the keeper waits, street side
    shops.push({ kind, x: st.x, z: st.z, yaw: face + PI });
  };

  /* Things that end up against the front of a house. */
  const clutter = (x, z, face, w, d, H, kinds) => {
    if (!H) return;
    const q = H.dx > 0 ? -1 : 1, c = Math.cos(face), si = Math.sin(face), ox = q * (w / 2 - 0.65), oz = d / 2 + 0.42;
    const px = x + ox * c + oz * si, pz = z - ox * si + oz * c;
    let what = pick(kinds);
    if (!what) return;
    /* Half the flower pots and sacks are oil jars instead. Which half is told
       by where they stand, and the dice are rolled as often as they were, so
       every house after this one is the house it always was. */
    const spare = what === 'pots' ? 15 : 0;
    if ((what === 'pots' || what === 'sack') && (Math.floor(px * 3) + Math.floor(pz * 5)) & 1) {
      what = 'jar';
      for (let i = 0; i < spare; i++) rnd();
    }
    let hw = 0.36, hd = 0.36, hi = 1;
    frail(what, () => {
    stand(px, pz, face, () => {
      if (what === 'barrel') { barrel(0, 0); if (some(0.5)) { barrel(-q * 0.72, 0.04); hw = 0.75; } }
      else if (what === 'crate') { crate(0, 0, 0, 0.72, span(-0.2, 0.2)); if (some(0.5)) crate(0.05, 0.72, 0, 0.5, span(-0.5, 0.5)); if (some(0.4)) sack(-q * 0.7, 0.05); }
      else if (what === 'sack') { sack(0, 0); sack(-q * 0.55, 0.08, 0.26, 0xa89878); }
      else if (what === 'bench') { m.box(0, 0.46, -0.05, 1.3, 0.08, 0.36, L.PLANK, OAK); for (const r of [-1, 1]) m.box(r * 0.5, 0.2, -0.05, 0.1, 0.5, 0.3, L.BEAM, OAK, { skip: 'u' }); hw = 0.65; hi = 0.5; }
      else if (what === 'pots') { for (let i = 0; i < 3; i++) { const r = span(0.14, 0.24), xx = -q * i * 0.5; m.turned(xx, 0, span(-0.05, 0.1), [[r * 0.7, 0], [r, r * 1.3], [r * 1.1, r * 1.5]], 8, L.PLASTER, 0xb87450, { lid: L.EARTH, lidTint: 0x5a4632 }); for (let k = 0; k < 3; k++) m.card(xx, r * 1.5 + 0.2, 0, 0.5, 0.5, k * 1.05, 0, pick([0x6f9a4a, 0x86a850, 0xc85a6a]), 1, [0, 1, 0.3]); } hw = 0.6; }
      else if (what === 'jar') { for (let i = 0; i < 3; i++) { jar(-q * i * 0.52, [0.02, 0.1, -0.04][i], [1.12, 0.86, 1][(i + (px & 1)) % 3], [0xb87450, 0xa8653f, 0xc48a60][(i + (pz & 1)) % 3]); } hw = 0.6; }
      else if (what === 'logs') { m.at(0, 0, -0.36, 0, () => logs(1.5, span(0.7, 1.2), 0.6)); hw = 0.75; }
    });
    block(px, pz, hw, hd, face, at(px, pz), at(px, pz) + hi);
    });
  };

  /* A row of houses shoulder to shoulder along z from z0 to z1, fronts on
     the line x = `line`, looking along `dir` (+1 is +x). `fits` can refuse
     a plot that stands in a road. */
  const row = (line, dir, z0, z1, deep, S, o = {}) => {
    const face = dir > 0 ? PI / 2 : -PI / 2, len = z1 - z0, n = Math.max(1, Math.round(len / (o.plot || 5.6)));
    const cut = [0]; for (let i = 0; i < n; i++) cut.push(1 + span(-0.16, 0.16));
    const sum = cut.reduce((a, b) => a + b, 0); let run = z0; const put = [];
    for (let i = 1; i <= n; i++) { const w = cut[i] / sum * len; put.push([run + w / 2, w]); run += w; }
    const cx = line - dir * deep / 2, ok = put.map(([z, w]) => fits(cx, z, deep / 2 + 0.4, w / 2));
    put.forEach(([z, w], i) => {
      const dd = deep + span(-0.25, 0.1);
      const x = line - dir * dd / 2;
      if (!ok[i]) return;
      // which neighbour is on its left depends which way it looks
      const lo = i > 0 && ok[i - 1] ? 'wall' : (o.ends || 'open'), hi = i < n - 1 && ok[i + 1] ? 'wall' : (o.ends || 'open');
      const H = house(x, z, face, w - 0.02, dd, S, { left: dir > 0 ? hi : lo, right: dir > 0 ? lo : hi, back: o.back || 'wall', ivy: o.ivy && some(o.ivy), verge: 0.1, ...(o.house || {}) });
      if (o.clutter && some(o.clutterP ?? 0.6)) clutter(x, z, face, w, dd, H, o.clutter);
      if (o.each) o.each(H, w, dd, i);
    });
  };

  /* An ordinary house of the town with a sign over its door and a lamp by
     it: the one nearest (px, pz) whose door has nothing standing in front.
     It takes a house that was going to be there anyway and rolls no dice, so
     a town with a tavern is the same town. */
  const tavern = (px, pz, kind, name, [ground, ink, mark], outside) => {
    const front = (h, out) => { const c = Math.cos(h.face), si = Math.sin(h.face), b = h.front + out; return [h.x + h.dx * c + b * si, h.z - h.dx * si + b * c]; };
    const open = h => [0.7, 1.5, 2.3].every(out => {
      const [x, z] = front(h, out);
      return !blockers.some(b => { const c = Math.cos(b.rot), si = Math.sin(b.rot), dx = x - b.x, dz = z - b.z; return Math.abs(dx * c - dz * si) < b.hw + 0.5 && Math.abs(dx * si + dz * c) < b.hd + 0.5; });
    });
    const h = homes.filter(open).sort((a, b) => Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz))[0];
    if (!h) return;
    const q = h.dx > 0 ? -1 : 1, zf = h.front + h.jet;
    m.place(h.x, h.z);
    m.at(h.x, h.floor, h.z, h.face, () => {
      m.as('trim', () => {
        if (mark) m.at(h.dx + q * 1.05, h.up + 0.62, zf, 0, () => {
          m.box(0, 0.62, 0.62, 0.07, 0.07, 1.3, L.IRON, IRON); m.box(0, 0.3, 0.3, 0.05, 0.05, 0.85, L.IRON, IRON, { tip: 0.8 });
          for (const e of [0.42, 1.0]) m.box(0, 0.5, e, 0.03, 0.2, 0.03, L.IRON, IRON);
          m.box(0, 0, 0.71, 0.07, 0.84, 0.98, L.PLANK, ground); m.box(0, 0.45, 0.71, 0.1, 0.08, 1.06, L.BEAM, DARK_OAK); m.box(0, -0.44, 0.71, 0.1, 0.06, 1.06, L.BEAM, DARK_OAK);
          for (const [mz, my, w, hh] of mark) m.box(0, my, 0.71 + mz, 0.1, hh, w, L.PLASTER, ink);
        });
        // and a brighter door than its neighbours have
        m.box(h.dx, 0.08, h.front + 0.42, 1.5, 0.12, 0.7, L.FLAG, 0x9a9284);
      });
      lantern(h.dx + q * 0.86, 1.95, h.front + 0.3, true);
    });
    const [lx, lz] = front(h, 1.0), [x, z] = front(h, 0.3);
    light(lx, h.floor + 2.3, lz, 1.3, 20);
    opens(x, z, h.face, kind, name, -q);
    if (outside) outside(h);
  };

  /* ============================================================
     The floor of the place

     Cut on the land's own lattice, 2.4 m squares set to the compass, so
     the two surfaces are the same planes and one can lie an inch over the
     other without cutting through it. `paint(x, z)` answers in plan space:
     {edge, stone, lay, tint}, or null for no floor.
     ============================================================ */
  const floorOf = (reach, paint, lift = 0) => {
    const st = 2.4, S = site || { x: 0, z: 0, y: 0, yaw: 0 }, c = Math.cos(S.yaw), si = Math.sin(S.yaw), N = Math.ceil(reach / st);
    const ox = Math.floor(S.x / st), oz = Math.floor(S.z / st), side = 2 * N + 1, id = new Int32Array(side * side).fill(-1), info = [];
    const pos = [], nor = [], col = [], tile = [], tan = [], idx = [];
    const high = (wx, wz) => site ? landAt(wx, wz) - S.y : at(wx * c - wz * si, wx * si + wz * c);
    // how near the foot of something solid: where the mud and the shadow gather
    const near = (x, z) => {
      let best = 9;
      for (const b of blockers) {
        const dx = x - b.x, dz = z - b.z;
        if (Math.abs(dx) > 9 || Math.abs(dz) > 9) continue;
        const cb = Math.cos(b.rot), sb = Math.sin(b.rot), u = Math.abs(dx * cb - dz * sb) - b.hw, v = Math.abs(dx * sb + dz * cb) - b.hd;
        best = Math.min(best, Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(0, Math.max(u, v)));
      }
      return best;
    };
    for (let j = -N; j <= N; j++) for (let i = -N; i <= N; i++) {
      const wx = (ox + i) * st, wz = (oz + j) * st, dx = wx - S.x, dz = wz - S.z;
      const x = dx * c - dz * si, z = dx * si + dz * c, p = paint(x, z);
      if (!p) continue;
      const y = high(wx, wz), e = 1.2, nx = high(wx - e, wz) - high(wx + e, wz), nz = high(wx, wz - e) - high(wx, wz + e);
      const nl = Math.hypot(nx, 2 * e, nz), a = nx / nl, b = 2 * e / nl, q = nz / nl, k = near(x, z);
      const sh = 0.62 + 0.38 * Math.min(1, Math.max(0, k) / 2.2), T = p.tint;
      id[(j + N) * side + i + N] = pos.length / 3;
      info.push([p.lay, p.scale || 2.2]);
      pos.push(x, y + 0.05 + lift, z); nor.push(a * c - q * si, b, a * si + q * c); tan.push(1, 0, 0, p.stone - (k < 1.3 ? 0.35 * (1.3 - Math.max(0, k)) : 0));
      col.push(((T >> 16) & 255) / 255 * sh, ((T >> 8) & 255) / 255 * sh, (T & 255) / 255 * sh); tile.push(x / (p.scale || 2.2), z / (p.scale || 2.2), p.lay, p.edge);
    }
    for (let j = 0; j < side - 1; j++) for (let i = 0; i < side - 1; i++) {
      const a = id[j * side + i], b = id[j * side + i + 1], d = id[(j + 1) * side + i], e = id[(j + 1) * side + i + 1];
      if (a < 0 || b < 0 || d < 0 || e < 0) continue;
      const [lay, scale] = info[a];
      if (info[b][0] === lay && info[d][0] === lay && info[e][0] === lay) { idx.push(a, d, b, b, d, e); continue; }
      /* Between two pavings the number of the layer would run through every
         surface that lies between them. The square is all of one, with corners of its own. */
      const [A, B, C, E] = [a, b, d, e].map(q => {
        const n = pos.length / 3;
        for (const list of [pos, nor, col]) list.push(list[q * 3], list[q * 3 + 1], list[q * 3 + 2]);
        tan.push(1, 0, 0, tan[q * 4 + 3]); tile.push(pos[n * 3] / scale, pos[n * 3 + 2] / scale, lay, tile[q * 4 + 3]);
        return n;
      });
      idx.push(A, C, B, B, C, E);
    }
    const G = new THREE.BufferGeometry(), F = (a, k) => new THREE.Float32BufferAttribute(a, k);
    G.setAttribute('position', F(pos, 3)); G.setAttribute('normal', F(nor, 3)); G.setAttribute('color', F(col, 3)); G.setAttribute('aTile', F(tile, 4)); G.setAttribute('aTan', F(tan, 4));
    G.setIndex(idx); G.computeBoundingSphere();
    for (const i of idx) m.treads.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
    const f = new THREE.Mesh(G, townFloor());
    f.receiveShadow = true; f.castShadow = false; f.userData.grade = 'floor'; f.matrixAutoUpdate = false;
    g.add(f);
  };
  const ramp = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  /* How far inside a rectangle, with soft edges. */
  const inside = (x, z, x0, z0, x1, z1, soft = 2) => ramp(-soft, soft, Math.min(x - x0, x1 - x, z - z0, z1 - z));

  /* ============================================================
     The plans
     ============================================================ */
  if (plan === 'ribbon') {
    /* NEWARRE. One road, a handful of buildings either side of it, the
       Waystone Inn at the top end and a field wall where the fields
       start. Nothing here is defended because nothing here is worth it. */
    const D = radius * 1.5, S = STYLES.cot, plots = [];
    /* A village supports a smith and somebody who sells string. It does
       not support a money-changer, which is why carrying the wrong coin
       out here is a real problem. */
    const cottage = (x, z, face, w, d) => {
      const H = house(x, z, face, w, d, S, { hip: some(0.6) ? 1.3 : 0, back: 'open', ivy: some(0.5), oneWall: true });
      plots.push([x, z, face, w, d, H]);
      if (some(0.75)) clutter(x, z, face, w, d, H, ['logs', 'barrel', 'bench', 'pots', 'pots']);
    };
    for (let i = 0; i < 5; i++) {
      const z = -D * 0.34 + i * (D * 0.17);
      if (i === 1) shopfront(-11.0, z + 1.5, PI / 2, 'smith', { ...S, base: S.walls[3] }, { floors: 1, wall: S.walls[3], gable: false });
      else cottage(-10.6 - rnd() * 1.6, z + rnd() * 2, PI / 2, span(6.4, 8), span(5.2, 6.2));
      if (i < 4) {
        if (i === 2) shopfront(11.0, z + 6.5, -PI / 2, 'provisioner', S, { floors: 1, gable: false });
        else cottage(10.6 + rnd() * 1.6, z + 5 + rnd() * 2, -PI / 2, span(6.4, 8), span(5.2, 6.2));
      }
    }
    // the inn: two storeys, a porch, stone below and timber above
    const iz = -D * 0.46, inn = { ...S, floors: [2, 2], frame: 'full', storey: 2.95, jetty: 0, base: [L.RUBBLE, 0xb8ac94], roof: { lay: L.SLATE, tints: [0x7a6a5a], pitch: 1.0 }, lit: 1, box: 0.5, hood: false, tone: 0x5f7d5a };
    house(0, iz, 0, 14, 8, inn, { wall: [L.PLASTER, 0xe8dcc0], back: 'open', gable: false, doorX: 0, roofTint: 0x7c6c5c, extra: ({ eave, S: T }) => {
      m.at(0, 0, 4, 0, () => {                         // the porch
        for (const q of [-2.1, 2.1]) m.box(q, 1.2, 1.7, 0.2, 2.6, 0.2, L.BEAM, OAK);
        m.box(0, 2.6, 1.7, 4.8, 0.2, 0.22, L.BEAM, OAK);
        m.box(0, 2.84, 0.95, 5.2, 0.12, 2.3, L.SLATE, 0x7c6c5c, { tip: 0.28 });
        lantern(-0.95, 1.95, 0.3, true); lantern(0.95, 1.95, 0.3, true);
        // the bracket and its board
        m.as('trim', () => { m.box(5.6, 4.6, 0.8, 0.1, 0.1, 1.6, L.IRON, IRON); m.box(5.6, 4.25, 0.35, 0.06, 0.06, 0.9, L.IRON, IRON, { tip: 0.8 }); m.box(5.6, 3.9, 1.05, 0.08, 1.15, 0.95, L.PLANK, 0x8a6a48); for (const q of [-1, 1]) m.box(5.6, 4.52, 1.05 + q * 0.3, 0.03, 0.14, 0.03, L.IRON, IRON); });
      });
      m.at(-7, 0, 0, -PI / 2, () => chimney({ stack: [L.RUBBLE, 0xb0a48c] }, 0, 0.45, -1, eave + 4.9, 2.0, 1.1));
    } });
    block(-2.1, iz + 5.7, 0.15, 0.15, 0, at(-2.1, iz + 5.7), at(0, iz) + 3); block(2.1, iz + 5.7, 0.15, 0.15, 0, at(2.1, iz + 5.7), at(0, iz) + 3);
    block(-7.4, iz, 0.6, 1.05, 0, at(-7.4, iz) - 1, at(0, iz) + 9);
    opens(0, iz + 4.3, 0, 'newarre', 'THE WAYSTONE INN');
    bench(-4.6, iz + 4.7, 0); bench(4.0, iz + 4.7, 0);
    lamp(6.8, iz + 6.6, PI); lamp(-6, -6, PI / 2);
    trough(9.4, iz + 5.2, PI / 2, 0x9a907c);
    well(-5.5, D * 0.08, { ...S, timber: OAK });

    // a garden behind or beside each cottage: beds, bean rows, a wattle fence
    for (const [x, z, face, w, d] of plots) {
      const out = x < 0 ? -1 : 1, gx = x + out * (d / 2 + 2.2);
      if (Math.abs(gx) > 15.4) continue;
      stand(gx, z, 0, () => { for (let i = 0; i < 3; i++) for (let k = 0; k < 6; k++) m.card((i - 1) * 0.9, 0.22, (k - 2.5) * 0.8, 0.6, 0.55, rnd() * 3, 0, pick([0x6f9a4a, 0x88a850, 0x5c8a48]), 0.95, [0, 1, 0]); });
    }
    const fence = (ax, az, bx, bz) => {
      const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / 1.6)), yaw = Math.atan2(-(bz - az), bx - ax);
      for (let i = 0; i < n; i++) {
        const f = (i + 0.5) / n, x = ax + (bx - ax) * f, z = az + (bz - az) * f, a = at(ax + (bx - ax) * i / n, az + (bz - az) * i / n) - at(x, z), b = at(ax + (bx - ax) * (i + 1) / n, az + (bz - az) * (i + 1) / n) - at(x, z);
        stand(x, z, yaw, () => m.as('trim', () => {
          const h = len / n / 2; m.box(-h, a + 0.4, 0, 0.1, 1.3, 0.1, L.BEAM, GREY_OAK, { lean: span(-0.06, 0.06) });
          for (const y of [0.4, 0.78]) { m.box(0, (a + b) / 2 + y + span(-0.04, 0.04), 0.05, h * 2 + 0.14, 0.1, 0.06, L.BEAM, GREY_OAK, { lean: Math.atan2(b - a, h * 2) }); }
        }));
      }
      block((ax + bx) / 2, (az + bz) / 2, len / 2, 0.08, yaw, at(ax, az), at(ax, az) + 0.9);
    };
    fence(-6.6, D * 0.27, -6.6, D * 0.40); fence(6.6, D * 0.16, 6.6, D * 0.24); fence(6.6, D * 0.32, 6.6, D * 0.40);
    // hay, for somebody's cow
    for (const [hx, hz] of [[-13.6, D * 0.375], [13.4, -D * 0.37]]) {
      stand(hx, hz, 0, () => m.turned(0, 0, 0, [[1.35, -0.4], [1.5, 0.5], [1.25, 1.5], [0.6, 2.3], [0.05, 2.7]], 12, L.THATCH, 0xd0b070, { sh: [0.6, 0.85, 1, 1, 1] }));
      block(hx, hz, 1.32, 1.32, 0, at(hx, hz), at(hx, hz) + 2.2);
    }

    // drystone down each side, open where the road runs, and a field gate
    const W = (a, b, c, d) => cityWall(a, b, c, d, 1.05, 0.55, L.RUBBLE, 0xaaa28e, { cope: true, batter: 0.08 });
    W(-16, -D * 0.30, -16, D * 0.42); W(16, -D * 0.24, 16, D * 0.42);
    W(-16, D * 0.42, -4.6, D * 0.42); W(4.6, D * 0.42, 16, D * 0.42);
    for (const q of [-1, 1]) {
      stand(q * 4.4, D * 0.42, 0, () => {
        m.box(0, 0.4, 0, 0.8, 2.6, 0.8, L.RUBBLE, 0xb0a890, { taper: 0.92, foot: 0.7 }); m.box(0, 1.78, 0, 0.96, 0.18, 0.96, L.ASHLAR, 0xbcb49c);
        lantern(0, 2.12, 0);
        m.at(-q * 0.4, 0, -0.2, q > 0 ? 2.1 : PI - 2.1, () => { for (let k = 0; k < 4; k++) m.box(1.75, 0.35 + k * 0.28, 0, 3.4, 0.1, 0.06, L.BEAM, GREY_OAK); for (const e of [0.1, 3.4]) m.box(e, 0.75, 0, 0.12, 1.3, 0.09, L.BEAM, GREY_OAK); m.box(1.75, 0.78, 0.04, 3.4, 0.09, 0.05, L.BEAM, GREY_OAK, { lean: 0.25 }); });
      });
      const swung = q > 0 ? 2.1 : PI - 2.1, gx = q * 4 + Math.cos(swung) * 1.75, gz = D * 0.42 - 0.2 - Math.sin(swung) * 1.75;
      block(gx, gz, 1.72, 0.06, swung, at(gx, gz), at(gx, gz) + 1.4);
      block(q * 4.4, D * 0.42, 0.42, 0.42, 0, at(q * 4.4, D * 0.42), at(q * 4.4, D * 0.42) + 2);
    }
    light(4.4, at(4.4, D * 0.42) + 2.2, D * 0.42 + 0.6, 1.4, 22);

    floorOf(D * 0.62, (x, z) => {
      const lane = 4.4 + Math.sin(z * 0.21) * 0.5, yard = inside(x, z, -9, iz + 3, 9, iz + 13, 2.5), street = ramp(-D * 0.46, -D * 0.40, z) * (1 - ramp(D * 0.47, D * 0.53, z)) * (1 - ramp(lane - 1.2, lane + 2.6, Math.abs(x)));
      let e = Math.max(yard, street);
      for (const [px, pz, f, w, d] of plots) if (Math.abs(z - pz) < 2.6 && Math.sign(px) === Math.sign(x) && Math.abs(x) < Math.abs(px)) e = Math.max(e, 0.62);
      if (e <= 0 && Math.abs(x) > 14) return null;
      const rut = Math.exp(-Math.pow((Math.abs(x) - 0.95) / 0.5, 2));
      return { edge: e, stone: -1, lay: L.COBBLE, tint: mix(0xc8b490, 0x9a8464, rut * 0.5) };
    });

  } else if (plan === 'bowl' || plan === 'farm') {
    (plan === 'farm' ? farmPlan : trebonPlan)({ m, at, stand, house, block, frail, some, span, pick, mix, clear, fits, light, lantern, lamp, barrel, crate, sack, logs, cart, trough, bench,
      shopfront, clutter, opens, wheel, archStones, floorOf, ramp, chimney });

  } else if (plan === 'haven') {
    havenPlan({ m, at, stand, house, block, span, pick, mix, light, lantern, lamp, bench, fountain, lime, floorOf, ramp });

  } else if (plan === 'docks') {
    /* It stands over the water, so its boxes are asked how high they are, and
       a house's own top and bottom are too fine for that: a man stands a little
       above the foot of a crate and is stopped by it all the same. */
    const loose = (x, z, hw, hd, rot, lo, hi) => block(x, z, hw, hd, rot, lo - 0.6, hi + 1.5);
    over.rig = docksPlan({ m, g, at, stand, house, block: loose, solid: block, frail, some, span, pick, mix, light, lantern, lamp, barrel, crate, sack, logs, cart, bench, roof, flag, floorOf, ramp, haunts, posts, styles: STYLES });

  } else if (plan === 'college') {
    collegePlan({ m, at, stand, house, block, some, span, pick, mix, clear, fits, light, lantern, lamp, barrel, crate, sack, logs, cart, trough, bench,
      shopfront, tavern, clutter, floorOf, ramp, flag, roof, lime, washing, haunts, posts, over });

  } else if (plan === 'wayside') {
    /* AN INN ON THE ROAD, by itself, with a stable lean-to at one end: stone
       below and timber above, like Newarre's, for a third of the custom. */
    const S = { ...STYLES.cot, floors: [2, 2], frame: 'full', storey: 2.7, jetty: 0.3, base: [L.RUBBLE, 0xb4a890], pitch: 1, lit: 1, box: 0.5, tone: 0x5f7d5a };
    const roofs = [0xc6a468, 0xb89a68, 0xa99270], tint = pick(roofs), wall = [L.PLASTER, pick([0xe8dcc0, 0xe6d2ac, 0xefe6cf])];
    house(0, 0, 0, 9.4, 6.4, S, { wall, back: 'open', gable: false, doorX: 0, roofTint: tint, hip: 1.1, extra: ({ eave }) => {
      m.at(0, 0, 3.2, 0, () => {
        lantern(-0.95, 1.95, 0.3, true); lantern(0.95, 1.95, 0.3, true);
        m.as('trim', () => { m.box(0, 0.02, 0.5, 2.2, 0.16, 0.9, L.FLAG, 0x9a907a);
          // the board, and a jug on it
          m.box(3.0, 4.1, 1.05, 0.09, 0.09, 1.5, L.IRON, IRON); m.box(3.0, 3.72, 0.72, 0.05, 0.05, 0.9, L.IRON, IRON, { tip: 0.8 });
          m.box(3.0, 3.5, 1.15, 0.08, 0.92, 0.95, L.PLANK, 0x6a4a34); m.box(3.0, 3.42, 1.1, 0.12, 0.46, 0.34, L.PLASTER, 0xe8d8b0); m.box(3.0, 3.48, 1.36, 0.12, 0.22, 0.08, L.PLASTER, 0xe8d8b0); m.box(3.0, 3.7, 1.1, 0.12, 0.08, 0.42, L.PLASTER, 0xe8d8b0);
        });
      });
      m.at(-4.7, 0, 0, -PI / 2, () => chimney({ stack: [L.RUBBLE, 0xb0a48c] }, 0, 0.35, -1, eave + 3.2, 1.5, 0.9));
      m.at(4.7, 0, -0.5, PI / 2, () => {                     // the stable: three walls, a manger and a lean of thatch
        const D = 2.7, W = 4.8;
        for (const q of [-1, 1]) m.box(q * (W / 2 - 0.1), 1.15, D - 0.1, 0.18, 2.6, 0.18, L.BEAM, OAK);
        m.box(0, 2.42, D - 0.1, W, 0.16, 0.18, L.BEAM, OAK);
        m.box(-W / 2 + 0.05, 1.0, D / 2, 0.1, 2.5, D, L.PLANK, 0x8a7862);
        const e = [-W / 2 - 0.25, 2.42, D + 0.35], f = [W / 2 + 0.25, 2.42, D + 0.35], h = [W / 2 + 0.25, 3.7, 0], k = [-W / 2 - 0.25, 3.7, 0];
        m.quad(e, f, h, k, L.THATCH, tint); m.quad(f, e, k, h, L.PLANK, 0x5a4a3a, { sh: 0.5 });
        m.quad([e[0], 2.26, e[2]], [f[0], 2.26, f[2]], f, e, L.THATCH, tint, { sh: 0.7 });
        m.as('trim', () => { m.box(0, 0.75, 0.32, W - 0.6, 0.1, 0.5, L.PLANK, 0x94836a); m.box(0, 0.95, 0.56, W - 0.6, 0.3, 0.06, L.PLANK, 0x94836a); });
      });
    } });
    block(-5.1, 0, 0.42, 0.85, 0, -1, 9);
    block(4.7 + 1.35, -0.5 + 2.35, 1.35, 0.12, 0, -1, 2.6);         // the stable's side,
    block(4.7 + 0.35, -0.5, 0.35, 2.2, 0, -1, 1.2);                  // its manger
    block(4.7 + 2.6, -0.5 - 2.3, 0.16, 0.16, 0, -1, 2.6); block(4.7 + 2.6, -0.5 + 2.3, 0.16, 0.16, 0, -1, 2.6);
    bench(-2.9, 3.85, 0); stand(2.6, 3.7, 0, () => barrel(0, 0)); block(2.6, 3.7, 0.33, 0.33, 0, 0, 1);
    light(0, 2.6, 4.4, 1.6, 26);
    opens(0, 3.5, 0, 'wayside', null);

  } else if (plan === 'terrace') {
    /* SEVEREN. Two tiers on a hillside, split by the Sheer with a stair
       through it: trade below, the Maer's people above, and his own house
       across the top of everything. */
    const W = radius * 1.25, D = radius * 1.5, split = -D * 0.06, lo = STYLES.low, hi = STYLES.high;
    const SAPPHIRE = 0x3a5cae, IVORY = 0xf0e6cc, w2 = W * 0.6, d2 = D * 0.58, cc = 12, white = 0xcdc7b6;
    const cl = ['barrel', 'crate', 'pots', 'bench', 'pots', 'sack'];

    /* Below: two rows look at each other across a market street, with the
       shops at the gate end where the carts stop, and a second pair
       behind them back to back. */
    const end = D * 0.40 - 3.76, F = 14;
    for (const q of [-1, 1]) {
      row(q * F, -q, 1.5, end, 6.6, lo, { plot: 6.4, clutter: cl, ivy: 0.2 });
      row(q * 27.2, q, 1.5, end, 6.4, lo, { plot: 7.0, clutter: cl, ivy: 0.35 });
      row(q * 34.6, -q, 3, D * 0.40, 6.6, lo, { plot: 7.4, clutter: cl, ivy: 0.3, back: 'open' });
      for (let i = 0; i < 4; i++) if (clear(q * 46.5, 6 + i * 11, 1)) tub(q * 46.5, 6 + i * 11, 'cypress');
    }
    const sx = F + 3.25;
    shopfront(-sx, D * 0.40, PI / 2, 'smith', lo, { floors: 2, right: 'wall', left: 'wall', gable: false }); shopfront(sx, D * 0.40, -PI / 2, 'apothecary', lo, { floors: 2, left: 'wall', right: 'wall', gable: false });
    shopfront(-sx, D * 0.40 + 7.52, PI / 2, 'provisioner', lo, { floors: 2, right: 'wall', gable: true }); shopfront(sx, D * 0.40 + 7.52, -PI / 2, 'changer', lo, { floors: 2, left: 'wall', gable: true });
    for (let i = 0; i < 6; i++) { const q = i < 3 ? -1 : 1, z = D * 0.10 + (i % 3) * 6.2; if (clear(q * 7.6, z, 1.4)) stall(q * 7.6, z, -q * PI / 2 + span(-0.1, 0.1), i); }
    if (clear(0, 17.5, 2.6)) fountain(0, 17.5);
    for (const [x, z] of [[-5.4, 6], [5.4, 6], [-5.4, D * 0.34], [5.4, D * 0.34]]) if (clear(x, z, 0.4)) lamp(x, z, x < 0 ? PI / 2 : -PI / 2);
    if (clear(-10.4, D * 0.31, 1.4)) cart(-10.6, D * 0.31, 0.2);
    for (const [x, z, y] of [[-3.4, 13.4, 0.6], [3.4, 13.4, -0.6], [-3.4, 21.6, 2.4], [3.4, 21.6, -2.4]]) if (clear(x, z, 0.9)) bench(x, z, y);
    for (const x of [-9.4, 9.4]) for (const z of [-0.5, D * 0.37]) if (clear(x, z, 0.6)) tub(x, z);

    /* The Sheer: buttressed white stone with a rail along the top. The land
       really does step up behind it (`tierLift` in world.js), and the
       lattice the land is drawn on cannot turn so sharp a corner, so the
       first few metres of the upper town are a built walk. */
    const { RISE, BACK, STAIR, RUN, STEPS, WALK } = SHEER, lowAt = x => at(x, split + 2.2), wx = w2 - 0.4;
    const walk = (a, b, from) => {
      const n = Math.max(1, Math.round((b - a) / 2.4)), z0 = split - from, z1 = split - BACK - 3.8;
      m.place((a + b) / 2, split - 4);
      for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) {      // the last edge goes to ground, or it flickers with the paving
        const X = j => a + (b - a) * j / n, Z = j => z0 + (z1 - z0) * j / 4, P = (p, q) => [X(p), at(X(p), Math.min(Z(q), split - RUN - 0.1)) + (q > 3 ? -0.12 : WALK), Z(q)];
        m.quad(P(i, k), P(i + 1, k), P(i + 1, k + 1), P(i, k + 1), L.FLAG, 0x9a9484, { u0: X(i), v0: k * (z0 - z1) / 4 });
        m.tread(P(i, k), P(i + 1, k), P(i + 1, k + 1), P(i, k + 1));
        if (!k) {                      // its front edge, or you look in under the paving
          const e = P(i, 0), f = P(i + 1, 0), low = p => [p[0], p[1] - 1.2, p[2]];
          m.quad(low(e), low(f), f, e, L.ASHLAR, white, { u0: X(i), v0: 0, sh: [0.7, 0.7, 1, 1] });
        }
      }
    };
    const sheer = (a, b) => {
      cityWall(a, split, b, split, RISE, 1.4, L.ASHLAR, white, { buttress: true, batter: 0.2, ref: -2.2, rail: true });
      walk(a, b, 0.6);
    };
    sheer(-wx, -STAIR - 0.7); sheer(STAIR + 0.7, wx); walk(-STAIR - 0.75, STAIR + 0.75, RUN);
    /* The stair. Each step is a solid block from under the ground up to its
       tread. What carries you is the slope that lies along their noses
       (`flightAt` in world.js), so no step ever stands above it, and your
       feet find the treads for themselves. The first is the street. */
    const ends = site ? flightEnds() : { foot: lowAt(0), head: lowAt(0) + RISE }, base = site ? site.y : 0;
    const lowY = ends.foot - base, up = (ends.head - ends.foot) / STEPS, going = RUN * 2 / STEPS;
    for (let i = 1; i < STEPS; i++) {
      const z = split + RUN - (i + 0.5) * going, t = lowY + i * up, hgt = t - lowY + 4, X = STAIR + 0.05, a = z + going / 2, b = z - going / 2 - 0.02;
      m.tread([-X, t, a], [X, t, a], [X, t, b], [-X, t, b]);
      m.place(0, split);
      m.box(0, t - hgt / 2, z, STAIR * 2 + 0.1, hgt, going + 0.02, L.ASHLAR, 0xa39d8f, { skip: 'dlr', u0: i * 0.7, v0: i });
      m.as('trim', () => m.box(0, t - 0.045, z + going / 2 - 0.03, STAIR * 2 + 0.1, 0.09, 0.09, L.ASHLAR, white, { skip: 'blr' }));
    }
    for (const q of [-1, 1]) {
      m.place(q * STAIR, split);
      m.at(q * (STAIR + 0.35), 0, split, 0, () => {     // the cheeks, stepping down with it
        for (let k = 0; k < 4; k++) {
          const z = RUN - (k + 0.5) * RUN / 2, t = lowY + (k + 1) * RISE / 4 + 0.55;
          m.box(0, (t + lowY - 3) / 2, z, 0.7, t - lowY + 3, RUN / 2 + 0.02, L.ASHLAR, white, { skip: 'd' });
          m.as('trim', () => m.box(0, t + 0.07, z, 0.86, 0.16, RUN / 2 + 0.1, L.ASHLAR, mix(white, 0xffffff, 0.35)));
        }
        const f = lowY + RISE / 4 + 0.71;
        m.box(0, f + 0.5, RUN - 0.45, 0.8, 1.0, 0.8, L.ASHLAR, white); lantern(0, f + 1.3, RUN - 0.45);
      });
      m.at(q * (STAIR + 0.98), 0, split, 0, () => {      // a pier to end the wall, which is hollow
        const t = lowAt(q * (STAIR + 0.98)) + RISE + 1.15;
        m.box(0, (t + lowY - 2) / 2, 0, 0.62, t - lowY + 2, 1.62, L.ASHLAR, white, { skip: 'd' });
        m.as('trim', () => m.box(0, t + 0.08, 0, 0.8, 0.16, 1.8, L.ASHLAR, mix(white, 0xffffff, 0.35)));
      });
      block(q * (STAIR + 0.98), split, 0.4, 0.9, 0, lowY - 1, lowY + RISE + 1.2);
      block(q * (STAIR + 0.35), split, 0.36, RUN, 0, lowY - 1, lowY + RISE * 0.7);
      // on the first length of wall that has no buttress to stand in front of it
      const many = Math.max(2, Math.round((wx - STAIR - 0.7) / 4)), length = (wx - STAIR - 0.7) / many, k = q > 0 || many % 2 ? 1 : 0;
      m.at(q * (STAIR + 0.7 + (k + 0.5) * length), lowY, split + 0.72, 0, () => banner(0, RISE - 0.5, 1.0, 2.7, SAPPHIRE, IVORY));
    }
    light(STAIR + 0.35, lowY + 3.2, split + RUN + 0.3, 0.9, 24);

    /* Above. Four houses in a court with the palace closing the end. */
    for (const q of [-1, 1]) {
      const face = q > 0 ? -PI / 2 : PI / 2;
      for (const [zz, w, x] of [[-19.5, 11.5, 22.5], [-34.5, 12.5, 22.5]]) {
        if (fits(q * x, zz, 4.9, w / 2)) house(q * x, zz, face, w, 9, hi, { back: 'open', hip: 3.2, verge: 0.36, doorX: 0, ivy: some(0.6), floors: 2 });
      }
      if (fits(q * 39, -26, 4.6, 7)) house(q * 39, -26, face, 14, 8.5, hi, { back: 'open', hip: 3.0, verge: 0.36, doorX: 0, floors: 2, ivy: true });
      for (const zz of [-26.5, -42.5]) if (clear(q * 15.4, zz, 0.6)) tub(q * 15.4, zz);
      for (const [a, b] of [[10, -15.5], [31, -17], [31, -36], [44, -44]]) if (clear(q * a, b, 0.7)) tub(q * a, b, 'cypress');
    }
    let pz = -53.5;
    while (pz < -49 && !fits(0, pz, 13.5, 4.75)) pz += 0.5;      // a greystone can stand behind it
    const pal = { ...hi, storey: 3.7, lit: 1 };
    house(0, pz, 0, 27, 9.5, pal, { floors: 3, hip: 4.2, verge: 0.36, doorX: 0, back: 'wall', extra: ({ eave }) => m.at(0, 0, 4.75, 0, () => {
      // a frontispiece, two banners, and steps up to the door
      for (const q of [-1, 1]) { banner(q * 5.4, eave - 0.9, 1.5, 6.2, SAPPHIRE, IVORY); for (const e of [2.2, 3.1]) m.turned(q * e, 0, 0.45, [[0.32, 0], [0.32, 0.3], [0.25, 0.36], [0.22, 4.6], [0.34, 4.9]], 10, L.PLASTER, 0xf0eadc, { sh: 1 }); }
      m.box(0, 5.2, 0.5, 7.4, 0.55, 1.2, L.ASHLAR, 0xf0eadc, { skip: 'b' });
      m.quad([-3.7, 5.47, 1.0], [3.7, 5.47, 1.0], [0, 7.0, 1.0], [0, 7.0, 1.0], L.ASHLAR, 0xe6e0d0); for (const q of [-1, 1]) { const a = [q * 3.9, 5.45, 1.15], b = [0, 7.15, 1.15], c = [0, 7.15, 0], e = [q * 3.9, 5.45, 0]; if (q > 0) m.quad(a, e, c, b, L.SLATE, 0x606a7a); else m.quad(e, a, b, c, L.SLATE, 0x606a7a); }
    }) });
    for (const x of [-3.1, -2.2, 2.2, 3.1]) block(x, pz + 5.2, 0.3, 0.3, 0, at(x, pz + 5.2), at(x, pz + 5.2) + 5);
    for (const q of [-1, 1]) tower(q * 14.6, pz + 2.6, 2.5, 14.5, { wall: [L.ASHLAR, 0xe4ded0], roof: 0x5a6880 }, { round: true, cone: 7, flag: q > 0 ? SAPPHIRE : IVORY });
    tavern(-14, 24, 'severen', 'THE UNDER STAIR', [0xe9e2d0, 0x3a5cae, [[-0.27, -0.24, 0.18, 0.14], [-0.09, -0.16, 0.18, 0.3], [0.09, -0.08, 0.18, 0.46], [0.27, 0, 0.18, 0.62]]]);
    for (const [x, z] of [[-7.4, -20], [7.4, -20], [-7.4, -40], [7.4, -40]]) if (clear(x, z, 0.4)) lamp(x, z, x < 0 ? PI / 2 : -PI / 2);

    // the wall round it: a rectangle with the corners cut, gate at the low end
    const CW = (a, b, c, d) => cityWall(a, b, c, d, 4.6, 1.2, L.ASHLAR, 0xccc6b8, { teeth: true, out: 1 });
    const ring = [[-5 - 1.5, d2], [-w2 + cc, d2], [-w2, d2 - cc], [-w2, -d2 + cc], [-w2 + cc, -d2], [w2 - cc, -d2], [w2, -d2 + cc], [w2, d2 - cc], [w2 - cc, d2], [5 + 1.5, d2]];
    for (let i = 0; i + 1 < ring.length; i++) CW(...ring[i], ...ring[i + 1]);
    for (let i = 1; i + 1 < ring.length; i++) tower(...ring[i], 1.9, 6.6, { wall: [L.ASHLAR, 0xd2ccbe], roof: 0x5a6880 }, { round: true, cone: i % 2 ? 4.2 : 0 });
    gate(0, d2, 0, 7, { wall: [L.ASHLAR, 0xd8d2c4], roof: 0x5a6880, trim: 0xf0eadc }, { round: true, cone: 4.6, h: 9, banner: null, flag: SAPPHIRE, r: 1.9 });

    floorOf(Math.hypot(w2, d2), (x, z) => {
      const cut = w2 + d2 - cc, e = ramp(0, 5, Math.min(w2 - Math.abs(x), d2 - Math.abs(z), (cut - Math.abs(x) - Math.abs(z)) * 0.7)), out = Math.max(e, (1 - ramp(4, 7, Math.abs(x))) * inside(x, z, -9, d2 - 6, 9, d2 + 5, 2));
      if (out <= 0) return Math.hypot(Math.max(0, Math.abs(x) - w2), Math.max(0, Math.abs(z) - d2)) < 4 ? { edge: 0, stone: 0, lay: L.COBBLE, tint: 0xb8b2a4 } : null;
      const up = z < split;
      if (up) return { edge: out * inside(x, z, -34, -60, 34, 20, 4), stone: inside(x, z, -16, -49, 16, 20, 2) * 1.4 - 0.1, lay: L.FLAG, scale: 4, tint: 0x9a9484 };
      const lane = Math.max(inside(x, z, -14.5, -8, 14.5, d2 + 8, 2), inside(Math.abs(x), z, 27, -8, 34.8, D * 0.44, 1) * 0.75);
      return { edge: Math.max(out * Math.max(lane, inside(x, z, -48, -8, 48, D * 0.44, 4)), 0), stone: lane * 1.25 - 0.1, lay: L.COBBLE, tint: 0x9c9484 };
    });

  } else if (plan === 'court') {
    /* IMRE. The street comes off the Great Stone Road between shops and
       opens into a cobbled court: the fountain in the middle, a playhouse
       to one side, and the Eolian across the far end, so its doors are the
       first thing you see from the road. */
    const S = STYLES.imre, H2 = 46, cl = ['pots', 'pots', 'bench', 'barrel'], deck = { plot: 6.8, clutter: cl, clutterP: 0.45, ivy: 0.25 };

    // the street, with a shop on each side where the carts stop
    for (const q of [-1, 1]) {
      row(q * 7.25, -q, 12.5, 23.2, 6.8, S, deck); row(q * 7.25, -q, 30.9, 44, 6.8, S, deck);
      shopfront(q * 10.5, 27.05, -q * PI / 2, q < 0 ? 'smith' : 'provisioner', S, { floors: 2, left: 'wall', right: 'wall', gable: false });
    }
    row(20.6, 1, 12.5, 44, 6.4, S, deck);
    row(26.6, -1, 12.5, 44, 6.4, S, deck); row(39.6, 1, 12.5, 40, 6.4, S, { ...deck, back: 'open' });
    row(-20.6, -1, 12.5, 44, 6.4, S, deck);

    // the west side of the court, and the streets behind it
    row(-18, 1, -19, -10.3, 6.8, S, deck); row(-18, 1, 4.9, 8, 6.8, S, deck);
    shopfront(-21.25, -6.5, PI / 2, 'apothecary', S, { floors: 3, left: 'wall', right: 'wall', gable: false });
    shopfront(-21.25, 1.1, PI / 2, 'changer', S, { floors: 2, left: 'wall', right: 'wall', gable: false });
    row(-31.4, -1, -19, 8, 6.4, S, deck); row(-37.4, 1, -34, 8, 6.4, S, { ...deck, back: 'open' });
    row(39, -1, -35, 6, 6.4, S, { ...deck, back: 'open' });
    house(21.5, -29, 0, 9.5, 7.4, S, { doorX: 0, back: 'open', ivy: true }); house(31, -27, 0, 7.4, 6.8, S, { back: 'open' });

    /* The butcher's, by the alley: whoever lives over it has her own way in,
       up a stair on the outside. */
    house(-21.6, -28.6, 0, 8, 7, { ...S, dormers: false }, { floors: 2, gable: true, oneWall: true, wall: [L.BRICK, 0xb07a60], back: 'open', extra: ({ eave }) => m.at(4, 0, 0, PI / 2, () => {
      const up = eave / 2 + 0.1, n = 13;
      for (let i = 0; i < n; i++) { const t = up * (i + 1) / n; m.box(-2.9 + i * 0.32, t - 0.05, 0.55, 0.34, 0.09, 1.0, L.PLANK, 0x8a6c4a); }
      m.brace(-3.0, 0.0, 1.2, up - 0.1, 1.04, 0.26, 0.05, L.BEAM, DARK_OAK); m.brace(-3.0, 0.95, 1.2, up + 0.95, 1.02, 0.09, 0.06, L.BEAM, DARK_OAK);
      m.box(2.2, up - 0.05, 0.55, 2.2, 0.1, 1.0, L.PLANK, 0x8a6c4a); m.box(2.2, up + 0.92, 1.02, 2.2, 0.08, 0.08, L.BEAM, DARK_OAK);
      for (const e of [1.2, 2.2, 3.25]) m.box(e, up / 2 + 0.4, 1.02, 0.11, up + 1.1, 0.11, L.BEAM, DARK_OAK);
      m.box(2.3, up + 1.0, 0.04, 0.95, 2.0, 0.1, L.PLANK, 0x5c4a62); m.box(2.3, up + 2.08, 0.06, 1.25, 0.18, 0.16, L.BEAM, DARK_OAK); lantern(1.45, up + 1.6, 0.34, true);
    }) });
    block(-17.05, -28.6, 0.6, 3.35, 0, at(-17, -28.6) - 1, at(-17, -28.6) + 4.4);

    musicHall(0, -29.4, 9.4);
    opens(0, -29.4 + 9.4 + 0.45, 0, 'eolian', 'THE EOLIAN');

    playhouse(27.6, -7, 7.6, 6);
    opens(27.6 - 7.6 - 0.3, -7, -PI / 2, 'playhouse', 'THE PLAYHOUSE');
    // the court itself
    chase(0, -5);
    for (const [x, z] of [[-11, -13], [11, -13], [-11, 3.5], [11, 3.5], [16.2, -15.5], [16.2, 2.2]]) lime(x, z);
    for (const [x, z, y] of [[-7.4, -5, PI / 2], [7.4, -5, -PI / 2], [-5.4, 1.8, 2.4], [5.4, 1.8, -2.4], [-12.8, -5, PI / 2]]) bench(x, z, y);
    for (const [x, z, y] of [[-7.6, -13.5, PI / 2], [7.6, -13.5, -PI / 2], [-15.4, 7, PI / 2], [14.6, 6.4, -PI / 2], [-5.6, 21, PI / 2], [5.6, 34.5, -PI / 2], [23.6, 11, 0], [-23.6, 30, -PI / 2], [-34.4, -10, PI / 2], [-14.6, -21.5, PI / 2]]) lamp(x, z, y);
    [[14.4, 9.6, 0], [-13.2, 9.6, 1], [-34.4, 9.6, 2]].forEach(([x, z, i]) => stall(x, z, PI, i));

    /* The green: limes, benches, and a stage nobody has to be asked onto. */
    booth(-38.5, 27, PI / 2);
    for (const [x, z] of [[-27.5, 15.5], [-36, 15.5], [-43.5, 18.5], [-27.5, 41], [-36, 41.5], [-43.5, 37]]) lime(x, z, 7.2);
    for (const [z, x] of [[23, -30.6], [27, -30], [31, -30.6]]) bench(x, z, -PI / 2);
    // and a garden behind the Eolian
    for (const [x, z] of [[-11, -40.5], [-3.6, -42], [3.8, -42], [11, -40.5]]) lime(x, z);
    bench(-7.4, -40, 0); bench(7.4, -40, 0);

    // two piers where the street leaves the road, since there is no gate
    for (const q of [-1, 1]) {
      const px = q * 6.2, pz = H2 + 1.4;
      stand(px, pz, 0, () => { m.box(0, 1.1, 0, 1.0, 3.4, 1.0, L.ASHLAR, 0xe2d6c0, { foot: 0.7 }); m.box(0, 2.9, 0, 1.24, 0.22, 1.24, L.ASHLAR, 0xf6ecd8); lantern(0, 3.24, 0); });
      block(px, pz, 0.62, 0.62, 0, at(px, pz) - 1, at(px, pz) + 3.4);
    }
    light(6.2, at(6.2, H2 + 1.4) + 3.3, H2 + 2.2, 1.5, 26);
    tavern(-10, 28, 'imre', 'THE SPARE STRING', [0x3c4f6a, 0xe8dcb8, [[-0.12, 0, 0.03, 0.62], [0, 0, 0.03, 0.62], [0.12, 0, 0.03, 0.62], [0.25, -0.12, 0.03, 0.38]]]);

    floorOf(74, (x, z) => {
      const street = (1 - ramp(6.2, 8.4, Math.abs(x))) * inside(x, z, -9, 6, 9, 61, 2), yard = inside(x, z, -18.5, -21.5, 20.5, 12, 1.6);
      const lanes = Math.max(inside(x, z, -45, 7.6, 40, 12.8, 1.2), inside(x, z, 20, 7, 27, 46, 1.2), inside(x, z, -25, 7, -20.2, 46, 1.2), inside(x, z, -38, -36, -31, 12, 1.2), inside(x, z, 32, -36, 39.4, 12, 1.2), inside(x, z, -38, -25.4, 39, -19, 1.2), inside(x, z, -18, -36, -11, -19, 1.2));
      const e = Math.max(street, yard, lanes, inside(x, z, -34, 21, -31, 33, 1.6) * 0.6, inside(x, z, -14, -38.6, 14, -34, 2) * 0.7);
      if (e <= 0 && !(Math.abs(x) < 47 && z > -47 && z < 63)) return null;
      const broad = Math.max(yard, street);
      return { edge: e, stone: broad > 0.3 ? 1.25 : 0.75 * lanes - 0.05, lay: street > 0.5 && z > 12 ? L.FLAG : L.COBBLE, scale: street > 0.5 && z > 12 ? 4 : 2.2, tint: 0xa89f8e };
    });

  } else {
    /* The grid: Tarbean, a port, and Atur, an old city beside the Great
       Stone Road. Blocks of houses back to back in
       rows, packed against a rectangular wall. The same bones, and
       nothing else the same. */
    const W = radius * 1.35, D = radius * 1.15, w2 = W * 0.62, d2 = D * 0.66, old = !!site && site.name === 'ATUR';
    const SPAN = 9;

    /* The second way in: where the road from `through` meets the wall. A
       bearing that lands on the front wall is left to the main gate. */
    if (through !== null) {
      const dx = Math.sin(through), dz = Math.cos(through);
      const tx = w2 / Math.max(1e-6, Math.abs(dx)), tz = d2 / Math.max(1e-6, Math.abs(dz));
      const side = tx < tz ? (dx < 0 ? 'left' : 'right') : (dz < 0 ? 'back' : null), run = Math.min(tx, tz);
      if (side) way = { dx, dz, side, run, x: dx * run, z: dz * run };
    }
    /* Which side of town this is. Tarbean's gate end is the hill; its far
       end is the water, and poorer. */
    const styleAt = z => old ? STYLES.atur : z > 0 ? STYLES.hill : STYLES.dock;
    const cl = old ? ['pots', 'pots', 'barrel', 'bench', 'sack'] : ['barrel', 'crate', 'crate', 'barrel', 'sack', 'logs'];
    const F = 7.25, edgeX = Math.min(w2 - 5.6, 56), rowsZ = [[-(d2 - 7), -31], [-26, -6.8], [6.8, 26], [31, d2 - 7]];
    const strings = [];
    const church = old ? { q: way && way.dx > 0 ? -1 : 1 } : null;
    for (const q of [-1, 1]) for (const [z0, z1] of rowsZ) {
      const S = styleAt(z0 + 1), base = { plot: old ? 7.2 : 5.4, clutter: cl, clutterP: 0.55, ivy: old ? 0.25 : 0 };
      const inner = Math.abs(z0 + z1) < 40;
      const each = (H, w, d) => strings.push([H.x, H.z, H.floor + H.eave * 0.72]);
      // along the main street, leaving the shop's own plot
      if (inner) {
        const sz = Math.sign(z0) * 18;
        row(F * q, -q, z0, sz - 3.76, 6.5, S, base); row(F * q, -q, sz + 3.76, z1, 6.5, S, base);
      } else row(F * q, -q, z0, z1, 6.5, S, base);
      if (church && q === church.q && z0 === -26) continue;
      row(20.4 * q, q, z0, z1, 6.0, S, { ...base, each });
      row(25.8 * q, -q, z0, z1, 6.2, S, { ...base, each });
      row(38.6 * q, q, z0, z1, 6.0, S, base);
      row(44.2 * q, -q, z0, z1, Math.min(6.4, edgeX - 44.2), S, { ...base, back: 'wall' });
    }
    const K = old ? ['smith', 'changer', 'apothecary', 'provisioner'] : ['smith', 'changer', 'apothecary', 'provisioner'];
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b], i) => shopfront(a * (F + 3.25), b * 18, -a * PI / 2, K[i], styleAt(b), { floors: 2, left: 'wall', right: 'wall', gable: false }));

    if (old) {
      /* The Church, on a square of its own: a nave, and a bell tower that
         stands over every roof in the city with an iron wheel on it. */
      const q = church.q, cx = q * 27, cz = -16.5, stone = [L.ASHLAR, 0xe8dcbe];
      if (fits(cx, cz, 9, 6)) {
        const C = { ...STYLES.atur, walls: [stone], stone: true, quoin: 0xf2e8d0, storey: 6.4, lit: 1, dormers: false, stack: [L.ASHLAR, 0xe8dcbe] };
        house(cx, cz, 0, 13, 15, C, { floors: 1, wall: stone, gable: true, doorX: 0, back: 'open', stack: false, verge: 0.2, extra: ({ eave, top }) => m.at(0, 0, 7.5, 0, () => {
          m.as('trim', () => wheel(0, eave + 1.5, 0.12, 1.15));
          for (const e of [-1, 1]) m.box(e * 5.9, 3.2, 0.3, 1.0, 6.6, 0.9, L.ASHLAR, 0xe8dcbe, { taper: 0.8, skip: 'b' });
        }) });
        tower(cx + q * 9.2, cz + 3.2, 2.5, 19, { wall: stone, trim: 0xf2e8d0, roof: 0xb4785a }, { cap: 0.75, capLay: L.PANTILE });
        stand(cx + q * 9.2, cz + 3.2, 0, () => { m.as('trim', () => { for (let k = 0; k < 4; k++) m.at(0, 0, 0, k * PI / 2, () => m.at(0, 14.6, 2.52, 0, () => { m.quad([-0.75, 0, 0], [0.75, 0, 0], [0.75, 2.2, 0], [-0.75, 2.2, 0], L.PLANK, 0x2c2620, { sh: 0.5 }); archStones(0, 2.2, 0.75, L.ASHLAR, 0xf2e8d0, 7); })); wheel(0, 23.2, 0, 0.9); m.box(0, 22, 0, 0.1, 1.8, 0.1, L.IRON, IRON); }); });
        for (const e of [-1, 1]) block(cx + e * 5.9, cz + 7.8, 0.52, 0.47, 0, at(cx, cz + 7.8) - 1, at(cx, cz + 7.8) + 6.5);
        for (const e of [-1, 1]) if (clear(cx + e * 8.6 - q * 1.5, cz + 11, 1)) tub(cx + e * 7.6 - q * 1.2, cz + 10.4, 'cypress');
      }
      const fx = -church.q * 0 + W * 0.14 * church.q, fz = 0;
      if (clear(fx, fz, 2.6)) fountain(fx, fz); else if (clear(-fx, fz, 2.6)) fountain(-fx, fz);
    } else well(W * 0.14, 0, { ...STYLES.hill, base: [L.RUBBLE, 0xb0a898] });

    /* Stalls along the cross street, clear of the carriageway that comes
       down from the gate and of the one that goes out the other side. */
    let ns = 0;
    for (const x of [-37, -30, -20, 21, 28, 35]) { const z = x % 2 ? 3.9 : -3.9; if (clear(x, z, 1.4)) stall(x, z, (z > 0 ? PI : 0) + span(-0.08, 0.08), ns++); }
    for (const [x, z, y] of [[-F + 0.7, 6.0, PI / 2], [F - 0.7, -6.0, -PI / 2], [-W * 0.3, 5.6, PI], [W * 0.3, -5.6, 0], [F - 0.7, 28.5, -PI / 2], [-F + 0.7, -28.5, PI / 2], [23.1, 28.5, 0], [-23.1, -28.5, 0]]) if (clear(x, z, 0.4)) lamp(x, z, y);
    if (clear(-23.2, 12, 1)) cart(-23.0, 28.6, 0.4); if (clear(30, 28.4, 1)) trough(31, 28.4, 0);
    if (!old) {
      for (const q of [-1, 1]) for (const z of [-44, -36, -21, -13, 11, 17, 37, 45]) {     // over the back lanes
        if (some(0.25)) continue;
        const a = strings.find(h => Math.sign(h[0]) === q && Math.abs(h[0]) < 22 && Math.abs(h[1] - z) < 4), b = strings.find(h => Math.sign(h[0]) === q && Math.abs(h[0]) > 22 && Math.abs(h[1] - z) < 4);
        if (a && b) washing(q * 20.6, Math.max(a[2], b[2] - 1), a[1], q * 25.6, Math.max(b[2], a[2] - 1), b[1]);
      }
    } else for (const [x, z] of [[-11, 5.2], [11, 5.2], [-11, -5.2], [11, -5.2], [-41.4, 28.5], [41.4, 28.5], [41.4, -28.5], [-41.4, -28.5]]) if (clear(x, z, 0.7)) tub(x, z, Math.abs(x) > 20 ? 'cypress' : null);

    if (old) {
      const M = { wall: [L.ASHLAR, 0xd6c8a6], trim: 0xeadfc4, roof: 0xb4785a }, g2 = { cap: 0.75, capLay: L.PANTILE, h: 9.2, r: 2.0 };
      /* Walked with the outside on the +x side of the run. */
      const run = (ax, az, bx, bz) => cityWall(ax, az, bx, bz, 5.2, 1.3, M.wall[0], M.wall[1], { teeth: true, out: 1 });
      const side = (name, ax, az, bx, bz, face) => {
        if (!way || way.side !== name) { run(ax, az, bx, bz); return; }
        /* The road meets this wall at a slant, so its gate is wider than
           the main one to pass the same traffic. */
        const HALF = SPAN / 2 + g2.r * 1.6, len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len;
        run(ax, az, way.x - ux * HALF, way.z - uz * HALF); run(way.x + ux * HALF, way.z + uz * HALF, bx, bz);
        gate(way.x, way.z, face, SPAN, M, { ...g2, flat: 0.62 });
      };
      const gm = 3.5 + g2.r * 1.6;
      side('back', -w2, -d2, w2, -d2, PI); side('left', -w2, d2, -w2, -d2, -PI / 2); side('right', w2, -d2, w2, d2, PI / 2);
      run(-gm, d2, -w2, d2); run(w2, d2, gm, d2);
      gate(0, d2, 0, 7, M, g2);
      // corner towers, because a walled city has them, and one midway along each long side
      for (const a of [-1, 1]) for (const b of [-1, 1]) tower(a * w2, b * d2, 2.7, 10.5, M, { cap: g2.cap, capLay: g2.capLay });
      for (const a of [-1, 1]) if (!way || way.side !== (a < 0 ? 'left' : 'right') || Math.abs(way.z) > 12) tower(a * w2, 0, 2.1, 8.4, M, {});
    } else {
      /* Tarbean is not a fortress. Hillside has a low stone wall to keep carts
         and pigs out of its gardens, open wherever a lane comes to it, and
         Waterside has nothing: it runs down to the quay. */
      const post = (x, z, h = 2.5, lit = false) => {
        stand(x, z, 0, () => {
          m.box(0, h / 2 - 1, 0, 0.8, h + 2, 0.8, L.RUBBLE, 0xb4a992, { foot: 0.7 });
          m.as('trim', () => { m.box(0, h + 0.07, 0, 1.0, 0.16, 1.0, L.ASHLAR, 0xc8bea8); m.turned(0, h + 0.15, 0, [[0.34, 0], [0.26, 0.1], [0.02, 0.32]], 8, L.ASHLAR, 0xc8bea8); });
          if (lit) lantern(-Math.sign(x) * 0.55, h - 0.35, 0.45, true);
        });
        block(x, z, 0.44, 0.44, 0, at(x, z) - 1, at(x, z) + h);
        if (lit) light(x, at(x, z) + h - 0.3, z + 1, 1.3, 20);
      };
      const low = (ax, az, bx, bz) => { cityWall(ax, az, bx, bz, 2.1, 0.5, L.RUBBLE, 0xb4a992, { cope: true, batter: 0.1 }); for (const [x, z] of [[ax, az], [bx, bz]]) post(x, z, 2.55); };
      for (const q of [-1, 1]) {
        low(q * 7.6, d2, q * 20.6, d2); low(q * 25.6, d2, q * 38.8, d2); low(q * 44, d2, q * w2, d2);
        low(q * w2, d2, q * w2, 31.4); post(q * 5.4, d2 + 0.4, 3.2, true);
      }
      haunts.push([0, 50], [0, 36], [0, 18], [0, 2], [0, -16], [0, -34], [0, -48], [23, 1], [-23, 1], [36, -1], [-36, 1], [23, 28.5], [-23, 28.5], [23, -28.5], [-23, -28.5], [41, -28.5], [-41, 28.5], [41.4, 12], [-41.4, 12], [41.4, -14]);
      waterside({ at, house, some, span, pick, lamp, washing, clutter, blockers, fits, clear, haunts, styles: STYLES, beach: site ? DOCKS.top - 0.6 - site.y : -99 });
    }

    if (site && site.name === 'ATUR') tavern(-9, 13, 'atur', 'THE THIRD BELL', [0x7a3a2c, 0xe2c078, [[0, 0.05, 0.34, 0.3], [0, -0.14, 0.48, 0.08], [0, -0.23, 0.1, 0.1], [0, 0.25, 0.1, 0.1]]]);
    else {
      // one row back from the quay, behind the harbour office
      tavern(...fromQuay(4, -36), 'dock', 'THE HALF-MAST', [0x23404e, 0xf4ead0, null], h => {
        /* J could not find it, and wants the sign on the house itself: its name
           and mark on a board across the front, and a big sign on a bracket at
           the corner on the street, square to the quay. */
        const INK = 0xf4ead0, BOARD = 0x3a6a80, side = h.w / 2, zf = h.front + h.jet;
        const mark = (x, y, z, k) => {                 // a ship with her stays up, and the flag halfway down the mast
          const line = (a, b, c, d, t) => m.box(x + (a + c) / 2 * k, y + (b + d) / 2 * k, z, t * k, Math.hypot(c - a, d - b) * k, 0.03, L.PLASTER, INK, { skip: 'b', lean: -Math.atan2(c - a, d - b) });
          line(0, -0.3, 0, 0.5, 0.06); line(0, 0.47, -0.42, -0.24, 0.025); line(0, 0.47, 0.42, -0.24, 0.025);
          m.quad([x - 0.34 * k, y - 0.5 * k, z + 0.015], [x + 0.34 * k, y - 0.5 * k, z + 0.015], [x + 0.5 * k, y - 0.26 * k, z + 0.015], [x - 0.5 * k, y - 0.26 * k, z + 0.015], L.PLASTER, INK);
          m.box(x + 0.17 * k, y + 0.04 * k, z + 0.01, 0.3 * k, 0.2 * k, 0.03, L.PLASTER, 0xd84a30, { skip: 'b' });
        };
        m.place(h.x, h.z);
        m.at(h.x, h.floor, h.z, h.face, () => m.as('trim', () => {
          const wide = h.w - 0.3, high = Math.min(0.5, (wide - 1.3) / 8.1), y = h.up + 0.2;
          m.box(0, y, zf + 0.09, wide, 0.86, 0.1, L.PLANK, BOARD);
          for (const e of [-1, 1]) m.box(0, y + e * 0.45, zf + 0.1, wide + 0.08, 0.07, 0.16, L.BEAM, DARK_OAK);
          mark(-wide / 2 + 0.46, y, zf + 0.15, 0.74); letters('HALF-MAST', 0.4, y, zf + 0.15, high, INK);
          // the one on the bracket
          const x = side + 1.12, Y = h.up + 0.95, z = zf - 0.45;
          if (h.eave < Y + 1.8) m.box(side + 0.1, Y + 0.3, z, 0.16, 3.1, 0.16, L.BEAM, DARK_OAK);      // a low house: a timber up its corner to hang it from
          m.box(side + 1.0, Y + 1.12, z, 2.1, 0.09, 0.09, L.IRON, IRON); m.brace(side, Y + 0.35 + 1.4, side + 1.5, Y + 1.14, z, 0.05, 0.05, L.IRON, IRON);
          for (const e of [-0.6, 0.6]) m.box(x + e, Y + 1.0, z, 0.03, 0.24, 0.03, L.IRON, IRON);
          m.box(x, Y, z, 1.66, 1.8, 0.09, L.PLANK, BOARD); for (const e of [-1, 1]) m.box(x, Y + e * 0.92, z, 1.76, 0.08, 0.15, L.BEAM, DARK_OAK);
          for (const q of [0, PI]) m.at(x, 0, z, q, () => { mark(0, Y + 0.24, 0.06, 1.14); letters('HALF-MAST', 0, Y - 0.62, 0.06, 0.19, INK); });
        }));
      });
      tavern(10, 34, 'hill', 'THE TALLOW WICK', [0x8a6a34, 0xf4e6c0, [[0, -0.12, 0.16, 0.46], [0, 0.2, 0.08, 0.16]]]);
    }

    const reach = old ? Math.hypot(w2, d2) + 4 : 122;
    floorOf(reach, (x, z) => {
      const e = Math.max(ramp(-0.2, 3.5, Math.min(w2 - Math.abs(x), d2 - Math.abs(z))), (1 - ramp(3.2, 6, Math.abs(x))) * inside(x, z, -9, d2 - 6, 9, d2 + 5, 2), way ? (1 - ramp(3.4, 6.5, offWay(x, z))) * (1 - ramp(Math.hypot(way.x, way.z) + 3, Math.hypot(way.x, way.z) + 7, x * way.dx + z * way.dz)) : 0);
      const shore = old ? null : watersideFloor(x, z, ramp), out = Math.abs(x) > w2 || Math.abs(z) > d2;
      if (e <= 0 && !shore && (Math.abs(x) > w2 + 5 || Math.abs(z) > d2 + 8)) return null;
      const lane = Math.max(1 - ramp(6.4, 8.4, Math.abs(x)), 1 - ramp(5, 8, Math.abs(z)), way ? 1 - ramp(3.6, 6.2, offWay(x, z)) : 0, inside(Math.abs(x), z, 20, -d2, 26, d2, 1) * 0.72, inside(Math.abs(x), z, 38.4, -d2, 44.4, d2, 1) * 0.62, inside(x, Math.abs(z), -w2, 25.6, w2, 31.4, 1) * 0.7);
      if (old) return { edge: e, stone: lane * 1.4 - 0.05, lay: Math.abs(x) < 8.4 || Math.abs(z) < 8 || (way && offWay(x, z) < 7) ? L.FLAG : L.COBBLE, scale: Math.abs(x) < 8.4 || Math.abs(z) < 8 || (way && offWay(x, z) < 7) ? 4 : 2.2, tint: 0xae9f7e };
      return { edge: Math.max(e, shore ? shore.edge : 0), stone: Math.max(out ? 0 : lane * 1.2, shore ? shore.stone : 0) - 0.05 - (z < 0 ? 0.12 : 0), lay: L.COBBLE, tint: z < -28 ? 0x837b6e : 0x968c7a };
    });
  }

  /* The iron wheel of the Church, flat to the street. */
  function wheel(x, y, z, r) {
    for (let k = 0; k < 14; k++) {
      const a = k * PI / 7, b = a + PI / 7, P = (t, q, zz) => [x + Math.cos(t) * q, y + Math.sin(t) * q, z + zz];
      for (const f of [1, -1]) { const p = [P(a, r * 0.86, f * 0.07), P(a, r, f * 0.07), P(b, r, f * 0.07), P(b, r * 0.86, f * 0.07)]; if (f < 0) p.reverse(); m.quad(p[0], p[1], p[2], p[3], L.IRON, 0x54565c); }
      m.quad(P(a, r, 0.07), P(a, r, -0.07), P(b, r, -0.07), P(b, r, 0.07), L.IRON, 0x54565c);
    }
    for (let k = 0; k < 3; k++) m.box(x, y, z, 0.1, r * 1.8, 0.08, L.IRON, 0x54565c, { lean: k * PI / 3 });
  }

  blockers.push(...ajar);
  m.finish(g);
  for (const f of frails) f.spans = f.spans.map(([h, a, b]) => [h.mesh, a, b]);
  g.userData = { town: plan !== 'wayside', lit: true, lights, blockers, shops, venues, haunts, posts, over, frails, collide: 0, treads: new Float32Array(m.treads) };
  if (plan === 'docks') Object.assign(g.userData, { span: true, level: true, rig: over.rig, rounds: [over.rig.round] });
  return g;
}
