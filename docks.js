/* ============================================================
   THE DOCKS OF TARBEAN

   At the foot of Waterside, where the Omethi meets the Reft. The books say only
   that the city has docks, that the quarter round them is called Dockside,
   and that the great walled Temple is near by. The quay, the jetties, the
   ships and every word said on them are this game's own.

   The plan is laid by `makeTown` in town.js, which hands over its kit. It is
   in the docks' own frame: x runs along the quay, z out to sea from its edge,
   and nought is the height of the made ground (`DOCKS` in world.js), two
   metres over the water. The land stops short of the edge, so the last strip
   of the quay and the jetties are built, and `deckAt` says where they are.
   ============================================================ */

import { L } from './masonry.js';
import { DOCKS } from './world.js';

const THREE = window.THREE;
const PI = Math.PI;
export const HALF = DOCKS.half, DECK = 0.1;
/** The waterline, and a depth that is under the sea bed everywhere. */
export const TIDE = 0.9 - DOCKS.top, BED = -8;
/** Two jetties: where along the quay, half as wide, and how far out. */
export const JETTIES = [{ x: -26, hw: 2, out: 29 }, { x: 32, hw: 1.8, out: 24 }];
/** The steps down into the water: along the quay from the top one to the last. */
export const STEPS = { from: 17.6, to: 25.2, wide: 2, foot: TIDE - 1.3 };
/** The way up into Waterside, and the derrick that is always at work. */
export const STREET = { x: 11.1, hw: 4 };
export const DERRICK = { x: 6.5, z: -3.4, tall: 8.2, reach: 6.4, tip: 7.4, foot: 0.92, barge: 0, quay: 1.25 };
const INLAND = -11.6, ENDS = -20, BACKS = -29;                     // how far back the built strip goes, and at either end of it

/** The height of what is built at (x, z), or null where there is only ground. */
export function deckAt(x, z) {
  const a = Math.abs(x);
  if (z <= 0 && a <= HALF && (z >= INLAND || (a > HALF - 11 && z >= ENDS))) return DECK;
  for (const j of JETTIES) if (Math.abs(x - j.x) <= j.hw && z > 0 && z <= j.out) return DECK;
  return null;
}

const OAK = 0x7d6046, GREY = 0x8a7c6a, TAR = 0x4a3c30, DARK = 0x5a4836, IRON = 0x4a4c50, ROPE = 0xb09a70, CANVAS = 0xd8ccb0, STONE = 0xa39c8c, WEED = 0x5c6650;

/* One turn of the derrick: up out of the barge, round, down onto the quay, and
   back empty. Said as seconds, so the gang and the load agree. A heave is one
   bar of the hauling song, which goes at 100 beats a minute. */
const HAUL = 2.4, PULLS = 8, UP = HAUL * PULLS, TURN = 5, DOWN = 6, WAIT = 4;
const ROUND = UP + TURN + DOWN + WAIT + DOWN * 0.7 + TURN + DOWN * 0.8;
const ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
/** Where it is at time `t`: how far round, how high the load hangs, whether
    there is one, and what the men are doing: `pull` runs 0 to 1 through each
    heave and is null when they are only letting the rope out. */
export function derrickAt(t) {
  const D = DERRICK, low = TIDE + 1.5, high = 3.6, set = DECK + 0.75;
  let q = ((t % ROUND) + ROUND) % ROUND;
  if (q < UP) { const n = Math.floor(q / HAUL), k = q / HAUL - n; return { turn: D.barge, y: low + (high - low) * (n + ease((k - 0.3) / 0.6)) / PULLS, full: true, pull: k }; }
  q -= UP; if (q < TURN) return { turn: D.barge + (D.quay - D.barge) * ease(q / TURN), y: high, full: true, pull: null };
  q -= TURN; if (q < DOWN) return { turn: D.quay, y: high + (set - high) * ease(q / DOWN), full: true, pull: null };
  q -= DOWN; if (q < WAIT) return { turn: D.quay, y: set, full: q < WAIT * 0.6, pull: null };
  q -= WAIT; if (q < DOWN * 0.7) return { turn: D.quay, y: set + (high - set) * ease(q / (DOWN * 0.7)), full: false, pull: null };
  q -= DOWN * 0.7; if (q < TURN) return { turn: D.quay + (D.barge - D.quay) * ease(q / TURN), y: high, full: false, pull: null };
  q -= TURN; return { turn: D.barge, y: high + (low - high) * ease(q / (DOWN * 0.8)), full: false, pull: null };
}

export function docksPlan(K) {
  const { m, g, at, stand, house, block, solid, frail, span, pick, mix, light, lantern, lamp, barrel, crate, sack, cart, bench, roof, flag, letters, floorOf, ramp, haunts, posts, styles } = K;
  const S = styles.dock;

  /* A thing with two ends, anywhere: a rope, a stay, a spar. */
  const line = (a, b, t, lay = L.CLOTH, tint = ROPE) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], h = Math.hypot(dx, dz);
    m.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, Math.hypot(h, dy), t, t, lay, tint, { yaw: Math.atan2(-dz, dx), lean: Math.atan2(dy, h), skip: t < 0.08 ? 'lr' : '' });
  };
  /* A slack one, in pieces. */
  const slack = (a, b, sag, t = 0.05) => {
    const P = f => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - Math.sin(f * PI) * sag, a[2] + (b[2] - a[2]) * f];
    m.as('trim', () => { for (let i = 0; i < 5; i++) line(P(i / 5), P((i + 1) / 5), t); });
  };
  const slab = (x0, x1, z0, z1, y, lay, tint, o) => {
    m.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], lay, tint, { u0: x0, v0: -z1, ...o });
  };

  /* ---------------- the quay ---------------- */
  const paveStrip = (x0, x1, z0, z1) => {
    const nx = Math.round((x1 - x0) / 3.2), nz = Math.max(1, Math.round((z1 - z0) / 3.2));
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      const a = x0 + (x1 - x0) * i / nx, b = x0 + (x1 - x0) * (i + 1) / nx, c = z0 + (z1 - z0) * k / nz, d = z0 + (z1 - z0) * (k + 1) / nz;
      m.place((a + b) / 2, (c + d) / 2);
      slab(a, b, c, d, DECK, L.FLAG, 0x837b6d);
    }
    m.tread([x0, DECK, z1], [x1, DECK, z1], [x1, DECK, z0], [x0, DECK, z0]);
  };
  paveStrip(-HALF, HALF, INLAND, -0.9);
  for (const q of [-1, 1]) paveStrip(q < 0 ? -HALF : HALF - 11, q < 0 ? -HALF + 11 : HALF, ENDS, INLAND);
  m.tread([-HALF, DECK, 0], [HALF, DECK, 0], [HALF, DECK, -0.9], [-HALF, DECK, -0.9]);

  /* The face of it, in courses that go green where the tide reaches. `run` is
     laid along x, looking out along +z. */
  const face = (x, z, yaw, len) => {
    const n = Math.round(len / 4);
    m.at(x, 0, z, yaw, () => {
      for (let i = 0; i < n; i++) {
        const a = -len / 2 + len * i / n, b = a + len / n, W = (y0, y1, tint, s0, s1, out = 0) => m.quad([a, y0, out], [b, y0, out], [b, y1, out], [a, y1, out], L.ASHLAR, tint, { u0: a, v0: y0, sh: [s0, s0, s1, s1] });
        W(BED, TIDE - 0.2, WEED, 0.45, 0.6); W(TIDE - 0.2, TIDE + 0.55, mix(WEED, STONE, 0.35), 0.6, 0.8); W(TIDE + 0.55, DECK - 0.32, STONE, 0.86, 0.98);
        // the coping: one long stone to every two metres
        for (const e of [0, 1]) m.box(a + (e + 0.5) * len / n / 2, DECK - 0.17, -0.38, len / n / 2 - 0.03, 0.35, 1.0, L.ASHLAR, mix(0xb6ae9c, 0x9c9484, span(0, 1)), { foot: 0.75, skip: 'b' });
      }
    });
  };
  m.place(-HALF / 2, 0); face(-HALF / 2, 0, 0, HALF); m.place(HALF / 2, 0); face(HALF / 2, 0, 0, HALF);
  for (const q of [-1, 1]) { m.place(q * HALF, ENDS / 2); face(q * HALF, ENDS / 2, q * PI / 2, -ENDS); }
  // solid to a swimmer from the bed up, and to nobody who is standing on it
  for (const [a, b] of [[-HALF, STEPS.from], [STEPS.from, HALF]]) solid((a + b) / 2, -0.75, (b - a) / 2, 0.75, 0, BED, DECK - 0.35);
  for (const q of [-1, 1]) solid(q * (HALF - 0.75), ENDS / 2, 0.75, -ENDS / 2, 0, BED, DECK - 0.35);

  // timbers for a hull to lie against, and bollards to tie it to
  const clearOfSteps = x => x < STEPS.from - 0.6 || x > STEPS.to + 0.6;
  const clearOfJetty = x => JETTIES.every(j => Math.abs(x - j.x) > j.hw + 0.4);
  for (let x = -HALF + 2; x < HALF; x += 4) if (clearOfSteps(x) && clearOfJetty(x)) { m.place(x, 0); m.as('trim', () => m.box(x, (DECK + BED) / 2 - 0.3, 0.13, 0.3, DECK - BED - 0.4, 0.26, L.BEAM, TAR, { skip: 'bd' })); }
  const bollard = (x, z) => {
    m.place(x, z);
    m.as('trim', () => { m.turned(x, DECK, z, [[0.24, -0.1], [0.2, 0.12], [0.16, 0.5], [0.25, 0.6], [0.25, 0.7], [0.14, 0.76]], 10, L.IRON, 0x3c3e42, { lid: L.IRON }); m.turned(x, DECK + 0.26, z, [[0.2, 0], [0.24, 0.06], [0.24, 0.14], [0.18, 0.2]], 10, L.CLOTH, ROPE); });
    block(x, z, 0.24, 0.24, 0, DECK, DECK + 0.76);
  };
  const BOLLARDS = [-38, -32, -16, -8, 0.6, 15, 28, 37.5];
  for (const x of BOLLARDS) bollard(x, -0.75);

  /* The steps down into the water, against the face of the quay. A swimmer
     finds the bottom of them with his feet. */
  {
    const { from, to, wide, foot } = STEPS, n = 16, going = (to - from) / n, fall = (DECK - foot) / n;
    m.place((from + to) / 2, 1);
    for (let i = 0; i < n; i++) {
      const y = DECK - (i + 1) * fall, wet = y < TIDE + 0.5;
      m.box(from + (i + 0.5) * going, (y + BED) / 2, wide / 2, going + 0.01, y - BED, wide, L.ASHLAR, wet ? mix(WEED, STONE, 0.3) : mix(STONE, 0xb6ae9c, span(0, 1)), { skip: 'bdl' });
    }
    m.tread([from - 0.3, DECK, wide], [to, foot, wide], [to, foot, 0], [from - 0.3, DECK, 0]);
    // stone where the steps are still above a swimmer's head
    for (let i = 0; i < 3; i++) { const a = from + i * 1.2; solid(a + 0.6, wide / 2, 0.6, wide / 2, 0, BED, DECK - (i + 1) * 1.2 / (to - from) * (DECK - foot) - 0.4); }
  }

  /* ---------------- the jetties ---------------- */
  const pile = (x, z, top = DECK + 0.5) => {
    m.turned(x, 0, z, [[0.2, BED], [0.2, TIDE - 0.2], [0.19, TIDE + 0.5], [0.18, top]], 8, L.BEAM, TAR, { sh: [0.5, 0.6, 0.95, 1], lid: L.BEAM, lidTint: GREY });
    solid(x, z, 0.2, 0.2, 0, BED, top + 1.5);
  };
  for (const { x, hw, out } of JETTIES) {
    const n = Math.round(out / 0.44);
    for (let i = 0; i < n; i++) {
      const z = (i + 0.5) * out / n; m.place(x, z);
      m.box(x + span(-0.05, 0.05), DECK - 0.05, z, hw * 2 + 0.16, 0.1, out / n - 0.035, L.PLANK, mix(GREY, 0x9c8e7a, span(0, 1)), { foot: 0.7, skip: 'd' });
    }
    m.tread([x - hw, DECK, out], [x + hw, DECK, out], [x + hw, DECK, 0], [x - hw, DECK, 0]);
    for (const q of [-1, 0, 1]) { m.place(x, out / 2); m.box(x + q * (hw - 0.25), DECK - 0.24, out / 2, 0.22, 0.28, out, L.BEAM, DARK, { foot: 0.7 }); }
    const bays = Math.round(out / 4.6);
    for (let i = 1; i <= bays; i++) {
      const z = out * i / bays - 0.3; m.place(x, z);
      for (const q of [-1, 1]) pile(x + q * (hw + 0.12), z, DECK + (i === bays ? 1.0 : i & 1 ? 0.55 : -0.1));
      m.as('trim', () => { m.box(x, DECK - 0.5, z, hw * 2 + 0.7, 0.26, 0.24, L.BEAM, DARK); line([x - hw, TIDE - 0.3, z], [x + hw, DECK - 0.6, z], 0.15, L.BEAM, TAR); line([x + hw, TIDE - 0.3, z + 0.18], [x - hw, DECK - 0.6, z + 0.18], 0.15, L.BEAM, TAR); });
    }
    // a lamp at the end, for whoever is late
    const z = out - 0.55, lx = x + hw - 0.35;
    m.place(x, out);
    stand(lx, z, 0, () => { m.turned(0, 0, 0, [[0.11, -0.1], [0.08, 3.5]], 7, L.BEAM, DARK); m.box(-0.28, 3.4, 0, 0.74, 0.08, 0.08, L.BEAM, DARK); lantern(-0.56, 3.0, 0); });
    solid(lx, z, 0.12, 0.12, 0, DECK - 1, DECK + 4);
    light(lx - 0.6, DECK + 3.1, z, 1.6, 30);
  }

  /* ---------------- hulls ----------------
     Every one is the same shape bent by a few numbers. It lies along z with
     its bow at +z, and nought is the waterline. `side(t)` is how wide it is at
     t, -1 at the stern and 1 at the bow; `sheer(t)` how high its deck is. */
  const hull = (x, z, yaw, o) => m.at(x, TIDE, z, yaw, () => {
    const { long, beam, draft, deck, bul, fat = 0.62, n = 16 } = o, tint = o.tint || TAR, c = Math.cos(yaw), si = Math.sin(yaw);
    const side = t => Math.max(0.05, beam / 2 * (t > 0 ? Math.pow(1 - Math.pow(t, 2.4), 0.72) : 1 - (1 - fat) * t * t));
    const sheer = t => deck + (o.rise ?? 0.8) * (t > 0 ? t * t : t * t * 0.6), rail = t => sheer(t) + bul + (o.castle && t < o.castle.t ? o.castle.up : 0);
    const T = i => i / n * 2 - 1, Z = (t, f) => long / 2 * t - Math.max(0, t) ** 3 * (1 - f) * (o.rake ?? 1.6) + Math.min(0, t) ** 2 * (1 - f) * 0.5;
    const half = long / 2;
    // from the keel up: how much of the width, and how high (0 keel, 1 rail)
    const rows = [[0.04, () => -draft, 0], [0.5, () => -draft * 0.86, 0.12], [0.84, () => -draft * 0.42, 0.3], [0.96, () => 0.12, 0.55], [1.0, t => sheer(t) * 0.75, 0.8], [1.02, sheer, 0.9], [1.0, rail, 1]];
    const at3 = (q, k, t) => { const [w, y, f] = rows[k]; return [q * side(t) * w, y(t), Z(t, f)]; };
    const strake = (from, to, tone, grow = 0) => {
      for (const q of [1, -1]) {
        const P = [];
        for (let k = from; k <= to; k++) { const row = []; for (let i = 0; i <= n; i++) { const p = at3(q, k, T(q > 0 ? i : n - i)); p[0] += q * grow; row.push(p); } P.push(row); }
        m.skin(P, L.PLANK, tone, { sh: k => k + from < 3 ? 0.6 : 0.95, along: p => p[1] });
      }
    };
    strake(0, 3, mix(tint, 0x20201c, 0.35)); strake(3, 5, tint); strake(5, 6, o.band || mix(tint, 0xb09060, 0.4));
    // the stern, flat across
    for (let k = 0; k + 1 < rows.length; k++) { const [a, b, d, e] = [at3(1, k, -1), at3(-1, k, -1), at3(-1, k + 1, -1), at3(1, k + 1, -1)]; m.quad(a, b, d, e, L.PLANK, k > 4 ? o.band || mix(tint, 0xb09060, 0.4) : tint, { sh: k < 3 ? 0.6 : 0.95, turn: true }); }
    // inside the rail, and the rail
    const inner = bul > 0 ? 0.12 : 0;
    for (const q of [1, -1]) {
      const P = [[], []], R = [[], []];
      for (let i = 0; i <= n; i++) {
        const t = T(q > 0 ? n - i : i), w = Math.max(0.02, side(t) - inner), zz = Z(t, 0.95);
        P[0].push([q * w, sheer(t) - 0.02, zz]); P[1].push([q * w, rail(t), Z(t, 1)]);
      }
      m.skin(P, L.PLANK, mix(tint, 0xa08a68, 0.45), { sh: k => k ? 0.95 : 0.6, along: p => p[1] });
      for (let i = 0; i <= n; i++) { const t = T(q > 0 ? n - i : i), w = side(t); R[0].push([q * Math.max(0.01, w - inner - 0.05), rail(t) + 0.03, Z(t, 1)]); R[1].push([q * (w + 0.07), rail(t) + 0.03, Z(t, 1) + 0.04]); }
      R.reverse(); m.skin(R, L.BEAM, o.cap || 0x8a6c4a, { along: p => p[0] });
      // its outer lip, so it is not a sheet of paper
      const E = R[0].map(p => [p[0], p[1] - 0.12, p[2]]); m.skin([R[0], E], L.BEAM, o.cap || 0x8a6c4a, { along: p => p[1], sh: () => 0.75 });
    }
    // the deck, or the boards in the bottom of a boat
    const planks = (t0, t1, up, tone, lift = 0) => {
      const k = Math.max(1, Math.round((t1 - t0) * n / 2));
      for (let i = 0; i < k; i++) {
        const a = t0 + (t1 - t0) * i / k, b = t0 + (t1 - t0) * (i + 1) / k, wa = side(a) - inner, wb = side(b) - inner, za = Z(a, 0.95), zb = Z(b, 0.95), ya = up(a) + lift, yb = up(b) + lift;
        const q = [[-wb, yb, zb], [wb, yb, zb], [wa, ya, za], [-wa, ya, za]];
        m.quad(...q, L.PLANK, tone, { sh: 0.95 });
        if (o.board) m.tread(...q);
      }
    };
    planks(-1, 1, sheer, o.planks || 0xa08c6c);
    const put = (px, pz, hw, hd, lo, hi, rot = 0) => solid(x + px * c + pz * si, z - px * si + pz * c, hw, hd, yaw + rot, TIDE + lo, TIDE + hi);
    // what it is to run into: the hull in short lengths, then the rail, which on a `low` one is stepped down over
    const head = o.low ? 0 : 1.6;
    for (let i = 0; i < n; i += 2) {
      const a = T(i), b = T(i + 2), mid = (a + b) / 2, za = Z(a, 1), zb = Z(b, 1), w = Math.max(side(a), side(b));
      put(0, (za + zb) / 2, w, (zb - za) / 2, BED, o.board ? sheer(mid) - 0.35 : rail(mid) + 1.4);
      if (!o.board) continue;
      for (const q of [-1, 1]) {
        if (o.gap && q === o.gap.side && zb > o.gap.z - o.gap.hw && za < o.gap.z + o.gap.hw) {     // where the plank comes aboard
          for (const [g0, g1] of [[za, o.gap.z - o.gap.hw], [o.gap.z + o.gap.hw, zb]]) if (g1 - g0 > 0.1) put(q * (side(mid) - 0.06), (g0 + g1) / 2, 0.14, (g1 - g0) / 2, sheer(mid) - 0.8, rail(mid) + head);
          continue;
        }
        const wa = side(a) - 0.06, wb = side(b) - 0.06, len = Math.hypot(zb - za, wb - wa);
        put(q * (wa + wb) / 2, (za + zb) / 2, 0.14, len / 2, sheer(mid) - 0.8, rail(mid) + head, Math.atan2(q * (wb - wa), zb - za));
      }
    }
    // stem and sternpost
    m.as('trim', () => { line([0, -draft, Z(1, 0) + 0.02], [0, rail(1) + 0.35, half + 0.08], 0.22, L.BEAM, DARK); m.box(0, 0, -half - 0.12, 0.12, draft * 2, 0.5, L.BEAM, DARK); });
    if (o.fit) o.fit({ side, sheer, rail, Z, put, planks, half });
  });

  /* A sail rolled up on its yard and tied every so often. */
  const furled = (y, z, w, t = 0.17) => {
    m.box(0, y, z, w, 0.14, 0.14, L.BEAM, OAK);
    const P = [], n = 14;
    for (let i = 0; i <= n; i++) { const f = i / n, r = t * (0.55 + 0.45 * Math.sin(f * PI)) * (i % 3 ? 1 : 0.72), row = []; for (let k = 0; k <= 7; k++) { const a = k / 7 * PI * 2; row.push([(f - 0.5) * w * 0.94, y - 0.12 - r * 0.5 + Math.sin(a) * r, z + Math.cos(a) * r]); } P.push(row); }
    m.skin(P, L.CLOTH, CANVAS, { sh: (i, k) => (i % 3 ? 1 : 0.7) * (k > 3 ? 0.72 : 1) });
  };
  const mast = (z, foot, tall, r = 0.2) => m.turned(0, foot, z, [[r, -0.2], [r * 0.9, tall * 0.5], [r * 0.45, tall]], 9, L.BEAM, 0x9a7c56, { sh: [0.8, 1, 1] });

  /* A trader out of the Reft, bow to the sea, taking on cargo. You can go
     aboard, up the plank from the first jetty. */
  const SHIP = { x: JETTIES[0].x + JETTIES[0].hw + 0.95 + 3.3, z: 15.5 };
  const PLANK = { z: 1.2, hw: 0.75 };
  hull(SHIP.x, SHIP.z, 0, { long: 23, beam: 6.6, draft: 2.0, deck: 2.1, bul: 0.95, rise: 0.75, fat: 0.66, tint: 0x5c4a38, band: 0x8c4a3a, board: true, castle: { t: -0.56, up: 1.85 }, gap: { side: -1, ...PLANK },
    fit: ({ side, sheer, rail, Z, put, planks, half }) => {
      // the high deck aft, over a cabin, with a ladder up to it
      const { t, up } = { t: -0.56, up: 1.85 }, zf = Z(t, 0.95), w = side(t) - 0.12, y = sheer(t);
      planks(-1, t, sheer, 0xa08c6c, up);
      m.quad([-w, y - 0.1, zf], [w, y - 0.1, zf], [w, y + up, zf], [-w, y + up, zf], L.PLANK, 0x7a624a, { turn: true, sh: [0.7, 0.7, 1, 1] });
      m.as('trim', () => {
        m.box(0, y + up + 0.02, zf + 0.04, w * 2 + 0.1, 0.16, 0.16, L.BEAM, 0x8a6c4a);
        m.box(-0.9, y + 0.86, zf + 0.04, 0.95, 1.72, 0.08, L.PLANK, 0x4a5a52); m.box(-0.62, y + 0.86, zf + 0.1, 0.06, 0.14, 0.06, L.IRON, 0x9a8a50);
        for (const [a, b] of [[-w, 1.1], [2.1, w]]) { m.box((a + b) / 2, y + up + 0.9, zf, b - a, 0.09, 0.12, L.BEAM, 0x8a6c4a); for (let i = 0, k = Math.round((b - a) / 0.55); i <= k; i++) m.box(a + (b - a) * i / k, y + up + 0.45, zf, 0.08, 0.9, 0.08, L.BEAM, 0x8a6c4a); }
        // windows in the stern, with a light in them
        for (const q of [-1, 0, 1]) m.box(q * 1.05, sheer(-1) + 0.95, -half - 0.03, 0.72, 0.6, 0.08, L.GLASS, 0x9ab0a8, { glow: 0.8 });
        m.box(0, sheer(-1) + 0.58, -half - 0.05, 3.6, 0.1, 0.14, L.BEAM, 0xb8944a); m.box(0, sheer(-1) + 1.32, -half - 0.05, 3.6, 0.1, 0.14, L.BEAM, 0xb8944a);
        lantern(0, rail(-1) + 0.55, -half + 0.1); m.box(0, rail(-1) + 0.12, -half + 0.1, 0.07, 0.5, 0.07, L.IRON, IRON);
      });
      for (const [a, b] of [[-w, 1.1], [2.1, w]]) put((a + b) / 2, zf, (b - a) / 2, 0.12, y - 0.8, y + up + 2.2);
      put(1.6, zf - 0.1, 0.5, 0.12, y - 0.8, y + up - 0.8);
      const run = 2.1, k = 8;
      for (let i = 0; i < k; i++) m.box(1.6, y + up * (i + 0.5) / k + 0.05, zf + run * (1 - (i + 0.5) / k), 0.9, 0.07, 0.3, L.PLANK, 0x9a8260);
      m.as('trim', () => { for (const e of [1.12, 2.08]) line([e, y, zf + run + 0.05], [e, y + up, zf], 0.1, L.BEAM, 0x6a5038); });
      m.tread([1.1, y, zf + run + 0.1], [2.1, y, zf + run + 0.1], [2.1, y + up, zf], [1.1, y + up, zf]);
      // two masts, sails rolled, and the stays that hold them up
      const masts = [[-1.4, 14.2, 7.6], [5.6, 11.6, 6.2]];
      for (const [z, tall, w2] of masts) {
        const b = sheer(z / half); mast(z, b, tall, 0.24); put(0, z, 0.26, 0.26, b - 0.6, b + 4);
        furled(b + tall * 0.56, z + 0.3, w2); furled(b + tall * 0.84, z + 0.26, w2 * 0.66, 0.12);
        m.turned(0, b + tall * 0.66, z, [[0.2, 0], [0.62, 0.12], [0.66, 0.5]], 10, L.PLANK, 0x8a6c4a, { lid: L.PLANK });
        m.as('trim', () => { for (const q of [-1, 1]) for (const e of [-0.9, 0, 0.9]) { const zz = z - 0.5 + e; line([q * side(zz / half), rail(zz / half), zz], [q * 0.12, b + tall * 0.66, z], 0.045, L.CLOTH, 0x5c4c38); } });
      }
      m.as('trim', () => {
        const [a, b] = masts, ta = sheer(0) + a[1] * 0.96, tb = sheer(0.4) + b[1] * 0.96;
        line([0, tb, b[0]], [0, rail(1) + 1.5, half + 3.4], 0.045, L.CLOTH, 0x5c4c38); line([0, ta, a[0]], [0, tb * 0.7, b[0]], 0.045, L.CLOTH, 0x5c4c38); line([0, ta, a[0]], [0, rail(-1) + 0.1, -half + 0.4], 0.045, L.CLOTH, 0x5c4c38);
        line([0, rail(1) - 0.2, half - 1.2], [0, rail(1) + 1.6, half + 3.6], 0.22, L.BEAM, 0x9a7c56);        // the bowsprit
        flag(0, ta + 0.1, a[0], 0x3f6a72, 1.8, 0.8);
      });
      // the hatch, open, with somebody's barrels going into it; and a windlass
      const hy = sheer(0.16);
      m.box(0, hy + 0.2, 1.9, 2.3, 0.5, 2.6, L.PLANK, 0x7a624a, { skip: 'd' }); m.box(0, hy + 0.46, 1.9, 2.0, 0.03, 2.3, L.IRON, 0x1c1a18, { skip: 'dlrfb' });
      m.as('trim', () => { for (let i = 0; i < 5; i++) m.box(0, hy + 0.5, 1.0 + i * 0.45, 2.1, 0.06, 0.09, L.BEAM, 0x8a6c4a); });
      put(0, 1.9, 1.15, 1.3, hy - 0.6, hy + 1.9);
      const wy = sheer(0.72); m.box(0, wy + 0.42, 8.3, 2.2, 0.34, 0.34, L.BEAM, OAK); for (const q of [-1, 1]) m.box(q * 1.0, wy + 0.35, 8.3, 0.18, 0.8, 0.5, L.BEAM, DARK); put(0, 8.3, 1.15, 0.3, wy - 0.6, wy + 1.9);
      m.at(-1.7, sheer(-0.3), -3.9, 0, () => { barrel(0, 0); barrel(0.05, 0.72); }); put(-1.7, -3.55, 0.36, 0.72, sheer(-0.3) - 0.6, sheer(-0.3) + 2.2);
    } });
  // the plank, and the ropes she lies to
  {
    const a = JETTIES[0].x + JETTIES[0].hw - 0.5, b = SHIP.x - 2.5, y = DECK + 0.09, z = SHIP.z + PLANK.z;
    m.place(a, z); m.box((a + b) / 2, y - 0.04, z, b - a, 0.08, 1.1, L.PLANK, 0xa89066); m.as('trim', () => { for (let i = 0; i < 6; i++) m.box(a + (b - a) * (i + 0.5) / 6, y + 0.02, z, 0.06, 0.05, 1.0, L.BEAM, DARK); });
    m.tread([a, y, z + 0.6], [b, y + 0.05, z + 0.6], [b, y + 0.05, z - 0.6], [a, y, z - 0.6]);
    slack([SHIP.x + 2, DECK + 1.6, SHIP.z - 11.3], [-16, DECK + 0.5, -0.75], 0.5); slack([SHIP.x - 1.2, DECK + 1.7, SHIP.z + 9.8], [JETTIES[0].x + JETTIES[0].hw + 0.12, DECK + 0.6, JETTIES[0].out - 0.3], 0.3);
  }

  /* A river barge off the Omethi, under the derrick, with an open hold. */
  hull(6.6, 3.1, PI / 2, { long: 15, beam: 4.4, draft: 0.8, deck: 0.75, bul: 0.3, rise: 0.35, fat: 0.8, rake: 0.8, tint: 0x54605a, band: 0x9a8a5a, board: true, low: true, fit: ({ sheer, put }) => {
    const y = sheer(0);
    for (const [z, d] of [[-4.6, 1.7], [3.6, 1.6]]) { m.at(0, y, z, 0, () => { for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) sack((i - 1) * 0.72, (k - 0.5) * 0.7, 0.32, pick([0xbfa880, 0xa89878, 0xb8a070])); }); put(0, z, 1.15, d / 2, y - 0.8, y + 2); }
    m.at(-1.1, y, 1.4, 0.2, () => crate(0, 0, 0, 0.9, 0)); put(-1.1, 1.4, 0.5, 0.5, y - 0.8, y + 2);
    m.box(0, y + 0.02, -0.1, 3.0, 0.06, 2.4, L.CLOTH, 0x8a7a60, { skip: 'd' });
  } });
  slack([-0.7, TIDE + 1.2, 2.2], [0.6, DECK + 0.5, -0.75], 0.2); slack([13.7, TIDE + 1.2, 2.2], [15, DECK + 0.5, -0.75], 0.2);

  /* Fishing boats, one mast each, and two to row out to them in. */
  const smack = (x, z, yaw, tint, band) => hull(x, z, yaw, { long: 8.4, beam: 2.7, draft: 0.7, deck: 0.5, bul: 0.4, rise: 0.5, fat: 0.6, rake: 0.9, n: 12, tint, band, fit: ({ sheer, rail, side }) => {
    mast(0.7, sheer(0), 6.4, 0.12);
    m.as('trim', () => { line([0, sheer(0) + 1.5, 0.6], [0, sheer(0) + 1.75, -3.4], 0.1, L.BEAM, OAK); for (const q of [-1, 1]) line([q * side(0.1), rail(0.1), 0.4], [0, sheer(0) + 5.8, 0.7], 0.035, L.CLOTH, 0x5c4c38); line([0, rail(1), 4.1], [0, sheer(0) + 6, 0.7], 0.035, L.CLOTH, 0x5c4c38); });
    m.at(0, sheer(0) + 1.5, -1.3, PI / 2, () => furled(0.2, 0, 3.6, 0.17));
    m.box(0, sheer(0) + 0.2, -2.0, 1.4, 0.42, 1.0, L.PLANK, 0x9a8260, { skip: 'd' });
    m.at(0.3, sheer(0), 2.1, 0, () => coil(0, 0, 0.36, 3));
  } });
  const skiff = (x, z, yaw, tint) => hull(x, z, yaw, { long: 4.2, beam: 1.5, draft: 0.3, deck: 0.24, bul: 0.34, rise: 0.22, fat: 0.62, rake: 0.4, n: 8, tint, fit: ({ sheer, side }) => {
    for (const q of [-1.1, 0.1, 1.1]) m.box(0, sheer(0) + 0.2, q, side(q / 2.1) * 2 - 0.2, 0.05, 0.26, L.PLANK, 0xa89066);
    m.as('trim', () => { for (const q of [-1, 1]) line([q * 0.3, sheer(0) + 0.26, -1.5], [q * 0.42, sheer(0) + 0.3, 1.2], 0.06, L.BEAM, 0xb09a70); });
  } });
  const coil = (x, z, r, n) => m.as('fine', () => { for (let i = 0; i < n; i++) m.turned(x, i * 0.09, z, [[r * 0.55, 0.05], [r * 0.8, 0], [r, 0.045], [r * 0.8, 0.09], [r * 0.55, 0.05]], 12, L.CLOTH, mix(ROPE, 0x8a744c, i / n)); });
  const J = JETTIES[1];
  smack(J.x - J.hw - 2.0, 8.8, 0, 0x4a6a72, 0xd8c890); smack(J.x + J.hw + 2.0, 13.6, PI, 0x7a4a3a, 0xc8b888);
  skiff(J.x + J.hw + 1.4, 4.6, 0.12, 0x8a7a58); skiff(-9.4, 2.0, PI / 2 + 0.1, 0x6a7a60);
  skiff(-34, 2.2, PI / 2 - 0.12, 0x7a6a50);

  /* ---------------- lifting things ---------------- */
  /* The great crane: a timber house on a stone drum, with a wheel on each side
     that men walk round in. It is not at work today. */
  {
    const x = -10.5, z = -3.9, y = DECK, tall = 7.6;
    m.place(x, z);
    m.at(x, y, z, 0, () => {
      m.turned(0, 0, 0, [[2.0, -0.3], [2.0, 0.2], [1.8, 0.4], [1.7, 2.4], [1.95, 2.6], [1.95, 2.9]], 14, L.RUBBLE, STONE, { sh: [0.6, 0.7, 0.9, 1, 1, 1], lid: L.PLANK });
      m.at(0, 2.9, 0, 0, () => {
        m.box(0, 1.9, -0.2, 2.7, 3.8, 3.3, L.PLANK, 0x84705a, { foot: 0.8 });
        m.as('trim', () => { for (const q of [-1, 1]) for (const e of [-1.8, 1.4]) m.box(q * 1.32, 1.9, e, 0.22, 3.8, 0.22, L.BEAM, DARK); for (const e of [0.1, 2.0, 3.7]) m.box(0, e, -0.2, 2.9, 0.18, 3.5, L.BEAM, DARK, { skip: 'ud' }); });
        roof({ ...S, roof: { ...S.roof, pitch: 1.2 } }, 2.7, 3.3, 3.8, S.roof.tints[0], { over: 0.35, verge: 0.25 });
        for (const q of [-1, 1]) m.at(q * 1.75, 1.6, -0.5, PI / 2, () => {      // the wheels
          for (const e of [-0.42, 0.42]) for (let k = 0; k < 16; k++) { const a = k * PI / 8, b = a + PI / 8, P = (t, r) => [Math.cos(t) * r, Math.sin(t) * r, e]; m.quad(P(a, 1.55), P(a, 1.75), P(b, 1.75), P(b, 1.55), L.BEAM, OAK); m.quad(P(b, 1.55), P(b, 1.75), P(a, 1.75), P(a, 1.55), L.BEAM, OAK); }
          for (let k = 0; k < 20; k++) { const a = k * PI / 10; m.box(Math.cos(a) * 1.64, Math.sin(a) * 1.64, 0, 0.05, 0.4, 0.84, L.PLANK, 0x9a8260, { lean: a }); }
          for (let k = 0; k < 4; k++) m.box(0, 0, 0, 0.1, 3.3, 0.1, L.BEAM, DARK, { lean: k * PI / 4 });
        });
      });
      // the jib, out over the water, and its hook
      const a = [0, 5.4, 1.2], b = [0, tall + 3.6, 7.4];
      for (const q of [-0.5, 0.5]) line([q, a[1], a[2]], [q * 0.4, b[1], b[2]], 0.26, L.BEAM, DARK);
      for (let k = 1; k < 6; k++) { const f = k / 6; m.box(0, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, 1.0 - f * 0.55, 0.14, 0.14, L.BEAM, OAK); }
      m.as('trim', () => { line([0, 9.4, -0.2], b, 0.07); line([0, b[1] - 0.1, b[2]], [0, 3.0, b[2]], 0.05); m.turned(0, b[1] - 0.3, b[2], [[0.1, 0], [0.24, 0.1], [0.24, 0.3], [0.1, 0.4]], 8, L.IRON, IRON); m.box(0, 2.85, b[2], 0.12, 0.34, 0.12, L.IRON, IRON); m.box(0.1, 2.62, b[2], 0.26, 0.1, 0.1, L.IRON, IRON); });
    });
    solid(x, z, 1.75, 1.75, 0, y - 1, y + 9); solid(x, z, 1.75, 1.75, PI / 4, y - 1, y + 9);
  }
  /* The derrick: a stayed mast, and a boom that swings. The boom, its rope and
     what hangs from it move, so they are not part of the stone; `tickDocks`
     has them. */
  const rig = {};
  {
    const D = DERRICK, y = DECK;
    m.place(D.x, D.z);
    m.at(D.x, y, D.z, 0, () => {
      m.box(0, 0.16, 0, 1.5, 0.36, 1.5, L.BEAM, DARK, { foot: 0.7 }); m.turned(0, 0.2, 0, [[0.24, 0], [0.2, D.tall * 0.6], [0.15, D.tall]], 10, L.BEAM, 0x9a7c56, { lid: L.BEAM });
      for (const f of [0.9, 1.6, D.tall - 0.7]) m.turned(0, f, 0, [[0.27, 0], [0.27, 0.12]], 10, L.IRON, IRON);
      m.as('trim', () => {
        line([0, D.tall - 0.4, 0], [0, 0.0, -7.4], 0.05); line([0, D.tall - 0.4, 0], [-5.4, 0.0, -5.0], 0.05); line([0, D.tall - 0.4, 0], [4.0, 0.0, -6.6], 0.05);
        for (const [a, b] of [[0, -7.4], [-5.4, -5.0], [4.0, -6.6]]) m.turned(a, 0, b, [[0.13, -0.1], [0.1, 0.1], [0.16, 0.18]], 8, L.IRON, IRON, { lid: L.IRON });
        // the rope comes down the mast, round a block at the foot, and along to the men
        line([-0.3, D.tall - 0.5, 0], [-0.3, D.foot, 0], 0.045); m.turned(-0.3, D.foot - 0.14, 0, [[0.06, 0], [0.15, 0.06], [0.15, 0.22], [0.06, 0.28]], 8, L.IRON, IRON);
        line([-0.3, D.foot, 0], [-7.6, D.foot - 0.05, 0], 0.045); line([-7.6, D.foot - 0.05, 0], [-8.3, 0.1, 0.1], 0.045);
      });
      m.at(-8.5, 0, 0.15, 0, () => coil(0, 0, 0.5, 4));
    });
    solid(D.x, D.z, 0.75, 0.75, 0, y - 1, y + 5);
    // the moving part, in the same surfaces, laid by a mason of its own
    const boom = rig.boom = new THREE.Group(); boom.position.set(D.x, y, D.z);
    const part = (parent, fn) => { const h = new m.constructor(999), was = new THREE.Group(); fn(h); h.finish(was); for (const c of [...was.children]) { c.userData.noOutline = true; c.castShadow = true; parent.add(c); } };
    const long = Math.hypot(D.reach, D.tip - 1.4);
    part(boom, h => {
      h.box(0, (1.4 + D.tip) / 2, D.reach / 2 + 0.1, 0.2, 0.2, long, L.BEAM, 0x9a7c56, { tip: -Math.atan2(D.tip - 1.4, D.reach) });
      const dy = D.tall - 0.3 - D.tip, l = Math.hypot(D.reach, dy);
      h.box(0, D.tip + dy / 2, D.reach / 2, 0.05, 0.05, l, L.CLOTH, ROPE, { tip: Math.atan2(dy, D.reach) });
      h.turned(0, D.tip - 0.34, D.reach, [[0.08, 0], [0.18, 0.08], [0.18, 0.28], [0.08, 0.36]], 8, L.IRON, IRON);
    });
    const drop = rig.drop = new THREE.Group(); drop.position.set(0, 0, D.reach); boom.add(drop);
    part(drop, h => h.box(0, -0.5, 0, 0.045, 1, 0.045, L.CLOTH, ROPE, { skip: 'ud' }));      // one metre of rope, stretched to fit
    const hook = rig.hook = new THREE.Group(); hook.position.set(0, 0, D.reach); boom.add(hook);
    part(hook, h => { h.box(0, -0.08, 0, 0.11, 0.24, 0.11, L.IRON, IRON); h.box(0.08, -0.22, 0, 0.24, 0.08, 0.08, L.IRON, IRON); });
    const load = rig.load = new THREE.Group(); hook.add(load);
    part(load, h => {                                      // sacks in a rope sling
      for (let i = 0; i < 5; i++) { const a = i * PI * 0.4, r = i < 4 ? 0.32 : 0; h.turned(Math.sin(a) * r, -1.42 + (i < 4 ? 0 : 0.36), Math.cos(a) * r, [[0.26, 0], [0.34, 0.2], [0.28, 0.44], [0.1, 0.56]], 8, L.CLOTH, [0xbfa880, 0xa89878, 0xb8a070, 0xc8b490, 0xb09870][i], { sh: [0.6, 0.95, 1, 0.9], lid: L.CLOTH }); }
      for (let k = 0; k < 4; k++) { const a = k * PI / 2 + 0.4, X = Math.sin(a) * 0.62, Z = Math.cos(a) * 0.62; h.box(X / 2, -0.72, Z / 2, 0.035, 1.18, 0.035, L.CLOTH, ROPE, { yaw: a, tip: -0.52 }); h.box(X * 0.98, -1.28, Z * 0.98, 0.9, 0.04, 0.04, L.CLOTH, ROPE, { yaw: a }); }
    });
    g.add(boom);
    // solid only while it is down on the quay
    const stop = rig.stop = new THREE.Object3D(); stop.visible = false; g.add(stop);
    rig.round = [D.x + Math.sin(D.quay) * D.reach, D.z + Math.cos(D.quay) * D.reach, 0.72, stop];
    for (let i = 0; i < 4; i++) posts.push({ name: 'haul', x: D.x - 1.9 - i * 1.45, z: D.z + (i & 1 ? 0.2 : -0.2), yaw: PI / 2 });
    posts.push({ name: 'bosun', x: D.x - 1.2, z: D.z - 2.4, yaw: 0.5 });
  }

  /* ---------------- behind the quay ---------------- */
  const store = { ...S, floors: [2, 2], storey: 3.1, jetty: 0, lit: 0.35 };
  /* A warehouse: gable to the water, big doors below, and a loading door above
     them under a beam with a hook on it. */
  const warehouse = (x, w, wall, open) => {
    const z = -21, d = 11;
    house(x, z, 0, w, d, store, { floors: 2, gable: true, wall, oneWall: true, bare: 1.75, doorX: w / 2 - 0.95, back: 'open', stack: false, extra: ({ eave, top }) => m.at(0, 0, d / 2, 0, () => {
      m.as('trim', () => {
        const big = (y, bw, bh, tone) => {
          m.box(0, y + bh / 2, 0.03, bw, bh, 0.1, L.PLANK, tone, { skip: 'b', foot: 0.85 }); m.box(0, y + bh + 0.1, 0.08, bw + 0.5, 0.22, 0.2, L.BEAM, DARK, { skip: 'b' });
          for (const q of [-1, 1]) { m.box(q * (bw / 2 + 0.1), y + bh / 2, 0.06, 0.2, bh, 0.16, L.BEAM, DARK, { skip: 'b' }); m.brace(q * 0.12, y + 0.15, q * (bw / 2 - 0.12), y + bh - 0.15, 0.08, 0.16, 0.05, L.BEAM, mix(tone, 0x302820, 0.3)); for (const f of [0.14, 0.86]) m.box(q * bw / 4, y + bh * f, 0.1, bw / 2 - 0.1, 0.13, 0.05, L.BEAM, mix(tone, 0x302820, 0.3), { skip: 'b' }); }
          m.box(0, y + bh / 2, 0.09, 0.05, bh, 0.03, L.IRON, 0x2a2622, { skip: 'b' });
        };
        big(0, 2.9, 2.75, open); big(3.35, 1.9, 1.9, mix(open, 0x201c18, 0.2));
        m.box(0, eave + 0.5, 0.9, 0.24, 0.26, 2.4, L.BEAM, DARK); line([0, eave + 0.4, 1.9], [0, 2.9, 1.9], 0.045); m.box(0, 2.8, 1.9, 0.1, 0.26, 0.1, L.IRON, IRON); m.turned(0, eave + 0.1, 1.9, [[0.06, 0], [0.16, 0.06], [0.16, 0.2], [0.06, 0.26]], 8, L.IRON, IRON);
      });
      lantern(-1.95, 2.9, 0.36, true);
    }) });
    light(x - 1.9, 3.0, z + d / 2 + 0.9, 1.2, 20);
  };
  const doors = [0x5d6b62, 0x7a4a3a, 0x4e5a66, 0x6a5a3a];
  warehouse(-35.6, 10, [L.PLANK, 0x8a7862], doors[0]);
  warehouse(-24, 10.4, [L.BRICK, 0xa8745e], doors[1]);
  warehouse(-12.2, 10, [L.PLANK, 0x6f6458], doors[2]);
  warehouse(21.8, 10, [L.PLANK, 0x94836a], doors[3]);
  // the harbour office: brick, and a mast to tell the ships what the tide is doing
  house(0.6, -20.4, 0, 9.4, 8.4, styles.hill, { floors: 2, gable: false, wall: [L.BRICK, 0xb87a60], oneWall: true, doorX: 0, back: 'open', jetty: 0, extra: ({ eave, top }) => {
    m.at(0, 0, 4.2, 0, () => { lantern(-0.95, 2.0, 0.3, true); lantern(0.95, 2.0, 0.3, true); m.as('trim', () => { m.box(2.9, 1.7, 0.1, 1.3, 1.1, 0.08, L.PLANK, 0x6a5038); for (let i = 0; i < 5; i++) m.box(2.55 + (i % 3) * 0.36, 1.95 - (i / 3 | 0) * 0.44, 0.15, 0.26, 0.34, 0.02, L.PLASTER, 0xe8dfc8, { lean: span(-0.08, 0.08) }); }); });
    m.turned(3.2, eave - 0.6, 0, [[0.1, 0], [0.06, 7.4]], 7, L.BEAM, 0xd8ccb0); m.box(3.2, eave + 4.8, 0, 2.4, 0.1, 0.1, L.BEAM, 0xd8ccb0); flag(3.2, eave + 6.0, 0, 0x3a5a7a, 1.5, 0.75);
    m.as('trim', () => { m.turned(2.2, eave + 3.95, 0, [[0.28, 0], [0.34, 0.3], [0, 0.6]], 8, L.CLOTH, 0x2a2826); line([2.2, eave + 4.5, 0], [2.2, eave + 4.8, 0], 0.03); });
  } });
  light(0.6, 2.4, -15.2, 1.2, 20);
  // which way the tavern is: a post at the corner of the office, and an arrow up the street
  stand(6.5, -14.4, 0, () => {
    m.turned(0, -1, 0, [[0.1, 0], [0.08, 4.1]], 7, L.BEAM, 0xd8ccb0); m.box(0, 2.62, 0.1, 3.1, 0.62, 0.07, L.PLANK, 0x23404e);
    m.as('trim', () => {
      letters('HALF-MAST', -0.25, 2.62, 0.15, 0.28, 0xf4ead0);
      m.box(1.25, 2.58, 0.15, 0.06, 0.34, 0.03, L.PLASTER, 0xf4ead0, { skip: 'b' }); for (const q of [-1, 1]) m.box(1.25 + q * 0.085, 2.71, 0.15, 0.06, 0.24, 0.03, L.PLASTER, 0xf4ead0, { skip: 'b', lean: q * 0.78 });
    });
  });
  solid(6.5, -14.4, 0.14, 0.14, 0, -1, 4);
  // the fish hall: a roof on posts, and the morning's catch
  {
    const x = 33, z = -21, w = 8.6, d = 9;
    m.place(x, z);
    m.at(x, 0, z, 0, () => {
      for (const q of [-1, 0, 1]) for (const e of [-1, 1]) { m.box(q * (w / 2 - 0.2), 1.6, e * (d / 2 - 0.2), 0.28, 3.6, 0.28, L.BEAM, DARK, { foot: 0.7 }); solid(x + q * (w / 2 - 0.2), z + e * (d / 2 - 0.2), 0.16, 0.16, 0, -1, 4); m.as('trim', () => { for (const k of [-1, 1]) if (Math.abs(q + k) < 2) m.brace(q * (w / 2 - 0.2), 2.5, q * (w / 2 - 0.2) + k * 0.8, 3.3, e * (d / 2 - 0.2), 0.14, 0.12, L.BEAM, DARK); }); }
      for (const e of [-1, 1]) m.box(0, 3.3, e * (d / 2 - 0.2), w, 0.26, 0.26, L.BEAM, DARK); for (const q of [-1, 0, 1]) m.box(q * (w / 2 - 0.2), 3.3, 0, 0.24, 0.24, d, L.BEAM, DARK);
      roof({ ...S, roof: { ...S.roof, pitch: 0.75 } }, w, d, 3.4, S.roof.tints[2], { over: 0.6, verge: 0.4 });
      for (const [tx, tz] of [[-2.1, 0.6], [2.1, 0.6], [0, -2.9]]) {
        m.box(tx, 0.84, tz, tz < 0 ? 5.4 : 1.4, 0.1, tz < 0 ? 1.2 : 4.6, L.PLANK, 0x9a8c74); m.box(tx, 0.4, tz, tz < 0 ? 4.8 : 1.0, 0.8, tz < 0 ? 0.8 : 4.0, L.PLANK, 0x6a5c4a, { skip: 'ud' });
        solid(x + tx, z + tz, tz < 0 ? 2.7 : 0.7, tz < 0 ? 0.6 : 2.3, 0, -1, 2.6);
        m.as('fine', () => { for (let i = 0; i < 16; i++) { const a = span(-0.45, 0.45), b = span(0.92, 0.98), run = (i / 15 - 0.5) * (tz < 0 ? 4.6 : 3.9), fx = tx + (tz < 0 ? run : a * 0.9), fz = tz + (tz < 0 ? a * 0.8 : run), tone = pick([0x9aa8b0, 0xb0b8b8, 0x7a8a92, 0xb89a88]), y = span(0, PI); m.box(fx, b, fz, 0.46, 0.08, 0.13, L.IRON, tone, { yaw: y, taper: 0.6 }); m.box(fx + Math.cos(y) * 0.27, b, fz - Math.sin(y) * 0.27, 0.1, 0.03, 0.2, L.IRON, tone, { yaw: y }); } });
      }
    });
  }
  for (const [x, z, y] of [[STREET.x - 3.9, -29, PI / 2], [STREET.x + 3.9, -14.2, -PI / 2], [-5.4, -13.6, 0], [-29.4, -13.6, 0], [28.2, -14, 0]]) lamp(x, z, y);

  /* ---------------- what lies about ---------------- */
  const stack = (x, z, yaw) => frail('crate', () => {
    stand(x, z, yaw, () => { crate(0, 0, 0, 1.0, span(-0.12, 0.12)); crate(1.12, 0, 0.08, 0.92, span(-0.2, 0.2)); crate(0.5, 0.98, 0, 0.84, span(-0.3, 0.3)); });
    block(x + Math.cos(yaw) * 0.55, z - Math.sin(yaw) * 0.55, 1.1, 0.55, yaw, at(x, z), at(x, z) + 1.8);
  });
  const casks = (x, z, yaw) => frail('barrel', () => {
    stand(x, z, yaw, () => { for (const q of [-0.72, 0, 0.72]) barrel(q, 0); m.at(0, 0.95, 0, 0, () => { barrel(-0.36, 0); barrel(0.36, 0.02); }); });
    block(x, z, 1.06, 0.36, yaw, at(x, z), at(x, z) + 1.9);
  });
  const sacks = (x, z, yaw) => { stand(x, z, yaw, () => { for (let i = 0; i < 6; i++) sack((i % 3 - 1) * 0.62, (i / 3 | 0) * 0.56 - 0.28, span(0.27, 0.33), pick([0xbfa880, 0xa89878, 0xb8a070])); }); block(x, z, 0.95, 0.6, yaw, at(x, z), at(x, z) + 0.8); };
  stack(-39.4, -5.4, 0.1); stack(-31.4, -10.6, PI / 2); casks(-20.2, -3.6, 0.1); stack(-19.6, -12.2, 0); casks(-14.6, -13.4, 0); sacks(-6.0, -11.6, 0.2); stack(18.2, -6.4, 0.3); casks(24.6, -12.6, 0); casks(23.2, -4.2, 0.5); stack(38.6, -8.4, PI / 2); sacks(36.4, -13.6, 0);
  sacks(15, -5.4, 0.6); sacks(18.4, -12.6, 0.1);              // what the derrick has landed so far
  cart(6.4, -11.8, 1.5); cart(-37.4, -11.8, 0.3);
  bench(-1.8, -14.9, 0); bench(3.2, -14.9, 0);
  for (const [x, z] of [[-34, -3.2], [28.6, -4.6], [-26.9, 14.5], [31.2, 17]]) { m.place(x, z); stand(x, z, 0, () => coil(0, 0, 0.44, 3)); }
  // timber out of the north, squared and stacked
  for (const x of [-34.6]) { m.place(x, -7.6); stand(x, -7.8, 0, () => { for (let k = 0; k < 3; k++) for (let i = 0; i < 4 - k; i++) m.box(0, 0.2 + k * 0.38, (i - (3 - k) / 2) * 0.44, 4.6, 0.36, 0.4, L.BEAM, mix(0xb89468, 0x9a7a54, span(0, 1)), {}); }); block(x, -7.8, 2.3, 0.9, 0, DECK, DECK + 1.3); }
  // an anchor nobody has come back for
  m.place(-16.4, -4.4); stand(-16.4, -4.4, 0.7, () => { line([0, 0.12, -1.0], [0, 0.34, 1.1], 0.15, L.IRON, 0x5a4a42); line([-0.8, 0.5, 1.0], [0.8, 0.1, 1.0], 0.15, L.BEAM, DARK); for (const q of [-1, 1]) line([0, 0.12, -1.0], [q * 0.75, 0.22 + q * 0.12, -0.45], 0.14, L.IRON, 0x5a4a42); }); block(-16.4, -4.4, 0.8, 1.1, 0.7, DECK, DECK + 0.4);
  // nets hung up to dry
  for (const [x, z] of [[37.4, -4.2], [-41, -14.4]]) {
    const yaw = x > 0 ? 0 : PI / 2; m.place(x, z);
    stand(x, z, yaw, () => {
      for (const q of [-1.6, 0, 1.6]) m.box(q, 0.95, 0, 0.09, 2.0, 0.09, L.BEAM, GREY); m.box(0, 1.85, 0, 3.5, 0.08, 0.08, L.BEAM, GREY);
      m.as('trim', () => {
        for (let i = 0; i <= 18; i++) { const f = i / 18 * 3.3 - 1.65; line([f, 1.85, 0.05], [f + Math.sin(i * 1.7) * 0.1, 0.45 + Math.abs(Math.sin(i * 0.9)) * 0.35, 0.16], 0.02, L.CLOTH, 0x7a6a4a); }
        for (let k = 0; k < 6; k++) line([-1.65, 1.6 - k * 0.2, 0.08], [1.65, 1.62 - k * 0.2 - (k & 1) * 0.06, 0.1], 0.02, L.CLOTH, 0x7a6a4a);
        for (let i = 0; i < 7; i++) m.turned(-1.5 + i * 0.5, 1.76, 0.1, [[0.02, 0], [0.08, 0.06], [0.02, 0.13]], 6, L.PLANK, 0xb8844a);
      });
    });
    block(x, z, 1.7, 0.12, yaw, DECK, DECK + 1.9);
  }

  // where people go, and who stands still
  haunts.push([-36, -13.4], [-26, -9.4], [-22, -7.4], [-26, 5], [-26, 20], [-14.6, -9.6], [-5.6, -8.2], [1, -11.6], [11, -9], [11, -22], [20, -10.4], [21.8, -14], [30, -8.6], [32, 6], [32, 18], [33, -15.2], [33, -19.6]);
  posts.push({ name: 'tally', x: 12.8, z: -7.2, yaw: 0.7 }, { name: 'fishwife', x: 33, z: -22.2, yaw: 0 }, { name: 'skipper', x: SHIP.x - 1.2, z: SHIP.z + 4.2, yaw: -1.2 });

  /* The ground, back from the built strip as far as the backs of the warehouses,
     where `waterside` takes over. Its paving is setts, worn pale up the middle of
     the street, and it gives out into earth and shingle. */
  floorOf(66, (x, z) => {
    // it runs in a little way under the flags, being cut in squares set to the compass
    if (z > INLAND + 4 || (Math.abs(x) > HALF - 7 && z > ENDS + 4 && Math.abs(x) < HALF - 1) || Math.abs(x) > HALF + 6 || z < BACKS) return null;
    const yard = ramp(HALF + 5, HALF - 1, Math.abs(x)), street = ramp(STREET.hw + 2.6, STREET.hw - 0.4, Math.abs(x - STREET.x));
    return { edge: yard, stone: Math.max(street * 1.25, yard * (z > -15 ? 0.95 : 0.55)) - 0.1, lay: L.COBBLE, tint: 0x857c6e };
  }, 0.02);
  return rig;
}

/* ============================================================
   WATERSIDE

   The poor end of Tarbean, and all of the ground between it and the quay. No
   wall and no gate: the streets of the town run on, get crooked, and come out
   among the warehouses. This is in the plan of the town, not of the docks.
   ============================================================ */

/** A place on the docks, in the plan of the town. */
export const fromQuay = (u, v) => {
  const P = DOCKS.plan, c = Math.cos(P.yaw), s = Math.sin(P.yaw);
  return [P.x + u * c + v * s, P.z - u * s + v * c];
};
/** The lanes: half as wide as they are, and the bends in them. The first three are the
    ways down to the water, wide enough for a cart. */
export const LANES = [
  [3.2, [[50, -28.5], [66, -29.5], fromQuay(STREET.x, -42), fromQuay(STREET.x, -27)]],
  [2.8, [[50, 0], [72, 2.5], fromQuay(-20, -33), fromQuay(-5.7, -26)]],
  [2.6, [fromQuay(-20, -33), fromQuay(-36, -31.5), fromQuay(-45.6, -30), fromQuay(-45.6, -22)]],
  [2.0, [fromQuay(-20, -33), fromQuay(-4, -34), fromQuay(STREET.x, -32), fromQuay(30, -31), fromQuay(44, -33)]],
  [1.7, [[61, 1], [58.5, -13], [62, -29], [59, -44], [62, -57]]],
  [1.6, [[76, 2], [74, -13], [78, -31]]],
  [1.6, [[62, 1], [60, 13], [66, 22]]],
  [1.8, [[62, -57], [40, -57.5], [23, -56], [0, -58], [-23, -56], [-44, -57.5], [-60, -55]]],
  [1.7, [[-60, -55], [-58, -42], [-61, -28.5], [-58, -13], [-60, 3]]],
];
/** Metres from the edge of the nearest lane, below zero in one. */
export function laneGap(x, z) {
  let best = 99;
  for (const [half, pts] of LANES) for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], dx = pts[i + 1][0] - ax, dz = pts[i + 1][1] - az, k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - dx * k, z - az - dz * k) - half);
  }
  return best;
}

/** Fill Waterside with houses, wherever the town has left room for one. `beach` is
    the lowest ground a house may stand on. */
export function waterside(K) {
  const { at, house, some, span, pick, lamp, washing, clutter, blockers, fits, clear, haunts, styles, beach } = K;
  const S = styles.dock, homes = [];
  /* Two turned boxes with at least `gap` between them, by the four ways they
     can be told apart. */
  const apart = (a, b, gap) => {
    const dx = b.x - a.x, dz = b.z - a.z;
    for (const r of [a.rot, b.rot]) for (const [ux, uz] of [[Math.cos(r), -Math.sin(r)], [Math.sin(r), Math.cos(r)]]) {
      const half = q => q.hw * Math.abs(Math.cos(q.rot) * ux - Math.sin(q.rot) * uz) + q.hd * Math.abs(Math.sin(q.rot) * ux + Math.cos(q.rot) * uz);
      if (Math.abs(dx * ux + dz * uz) > half(a) + half(b) + gap) return true;
    }
    return false;
  };
  const [qx, qz] = fromQuay(0, 0), quay = { x: qx, z: qz, hw: DOCKS.half + 1.5, hd: 27, rot: DOCKS.plan.yaw };
  const place = (x, z, yaw, w, d, o) => {
    const c = Math.cos(yaw), s = Math.sin(yaw), box = { x, z, hw: w / 2, hd: d / 2, rot: yaw };
    let lo = Infinity, hi = -Infinity;
    for (const a of [-0.5, 0, 0.5]) for (const b of [-0.5, 0, 0.5]) {
      const px = x + a * w * c + b * d * s, pz = z - a * w * s + b * d * c, y = at(px, pz);
      if (laneGap(px, pz) < 0.3 || y < beach) return null;
      lo = Math.min(lo, y); hi = Math.max(hi, y);
    }
    if (hi - lo > 2) return null;
    if (!apart(box, quay, 0) || !blockers.every(b => apart(box, b, 0.12)) || !fits(x, z, Math.max(w, d) / 2 + 0.6, Math.max(w, d) / 2 + 0.6)) return null;
    const H = house(x, z, yaw, w, d, S, { back: 'open', verge: 0.16, ...o });
    homes.push({ x, z, yaw, w, d, H });
    return H;
  };
  LANES.forEach(([half, pts], n) => {
    for (const side of [1, -1]) {
      let need = 3;
      for (let i = 0; i + 1 < pts.length; i++) {
        const [ax, az] = pts[i], dx = pts[i + 1][0] - ax, dz = pts[i + 1][1] - az, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len;
        while (need < len) {
          const w = span(4.6, 6.6), d = span(4.6, 5.8), nx = -uz * side, nz = ux * side, back = half + span(0.5, 1.0) + d / 2;
          const x = ax + ux * need + nx * back, z = az + uz * need + nz * back, yaw = Math.atan2(-nx, -nz) + span(-0.06, 0.06);
          // the further from the wide ways, the lower and the meaner
          const low = some(n < 4 ? 0.12 : 0.45);
          need += place(x, z, yaw, w, d, low ? { floors: 1, tall: 0.94, wall: pick(S.walls.filter(q => q[0] === S.walls[0][0])), stack: some(0.6) ? undefined : false } : { floors: some(0.25) ? 3 : 2 }) ? w / 2 + span(2.7, 3.5) : 0.9;
        }
        need = Math.max(0, need - len);
      }
    }
  });
  for (const q of homes) if (some(0.5)) clutter(q.x, q.z, q.yaw, q.w, q.d, q.H, ['barrel', 'crate', 'sack', 'logs', 'barrel', 'crate']);

  // washing over the lanes, between two houses that look at each other
  let hung = 0;
  homes.forEach((a, i) => {
    if (hung > 9 || a.H.eave < 4) return;
    const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw);
    const b = homes.find((q, k) => k > i && q.H.eave > 4 && Math.cos(q.yaw - a.yaw) < -0.8 && Math.abs((q.x - a.x) * fz - (q.z - a.z) * fx) < 2.4 && Math.hypot(q.x - a.x, q.z - a.z) < 11);
    if (!b) return;
    const h = q => q.H.floor + q.H.eave * 0.78, e = q => q.d / 2 + 0.25, y = Math.max(Math.max(h(a), h(b)) - 0.8, at((a.x + b.x) / 2, (a.z + b.z) / 2) + 3.4);
    washing(a.x + fx * e(a), y, a.z + fz * e(a), b.x + Math.sin(b.yaw) * e(b), y + 0.2, b.z + Math.cos(b.yaw) * e(b)); hung++;
  });

  // a lamp here and there on the ways the carts take, and none anywhere else
  const lit = fromQuay(STREET.x, -29);                    // the docks have one of their own there
  for (const [half, pts] of LANES.slice(0, 4)) for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i], pts[i + 1]], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 12 || Math.hypot((a[0] + b[0]) / 2 - lit[0], (a[1] + b[1]) / 2 - lit[1]) < 14) continue;
    const nx = -(b[1] - a[1]) / len, nz = (b[0] - a[0]) / len, x = (a[0] + b[0]) / 2 + nx * (half - 0.1), z = (a[1] + b[1]) / 2 + nz * (half - 0.1);
    if (laneGap(x, z) > -0.4 && clear(x, z, 0.4) && blockers.every(q => apart({ x, z, hw: 0.3, hd: 0.3, rot: 0 }, q, 0.3))) lamp(x, z, Math.atan2(-nx, -nz));
  }
  for (const [half, pts] of LANES) for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i], pts[i + 1]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 14));
    for (let k = 0; k < n; k++) haunts.push([a[0] + (b[0] - a[0]) * (k + 0.5) / n, a[1] + (b[1] - a[1]) * (k + 0.5) / n]);
  }
  return homes;
}

/** The ground of Waterside at (x, z) in the town's plan, or null outside it: setts on
    the ways the carts take, and mud everywhere else. */
export function watersideFloor(x, z, ramp) {
  const gap = laneGap(x, z), P = DOCKS.plan, dx = x - P.x, dz = z - P.z, u = dx * Math.cos(P.yaw) - dz * Math.sin(P.yaw), v = dx * Math.sin(P.yaw) + dz * Math.cos(P.yaw);
  if (gap > 10 || (v > BACKS + 3 && Math.abs(u) < HALF - 2) || v > -8) return null;
  let wide = 99;
  for (const [half, pts] of LANES.slice(0, 4)) for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], ex = pts[i + 1][0] - ax, ez = pts[i + 1][1] - az, k = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez)));
    wide = Math.min(wide, Math.hypot(x - ax - ex * k, z - az - ez * k) - half);
  }
  return { edge: (1 - ramp(6.5, 9.8, gap)) * ramp(-9, -19, v), stone: Math.max(ramp(1.6, -0.6, wide) * 1.05, ramp(0.8, -0.8, gap) * 0.55) };
}

/** Move the derrick to where it is at `t`. */
export function tickDocks(rig, t) {
  const q = derrickAt(t), D = DERRICK, hang = q.y - DECK;
  rig.boom.rotation.y = q.turn + (q.pull === null ? 0 : Math.sin(q.pull * PI * 2) * 0.012);
  rig.hook.position.y = hang + 1.4;
  rig.drop.position.y = D.tip - 0.1; rig.drop.scale.y = Math.max(0.1, D.tip - 0.1 - rig.hook.position.y);
  rig.load.visible = q.full;
  rig.stop.visible = q.full && q.turn > D.quay - 0.1 && q.y < DECK + 2.6;
  return q;
}
