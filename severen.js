/* ============================================================
   SEVEREN, the Maer's city, on both sides of a cliff.

   What the second book gives, as people who have read it set it down (LORE.md
   says who): a sheer face two hundred feet high called the Sheer, with the small
   part where the rich live on top of it and everybody's daily business at the
   bottom; the Maer's house out on a neck of rock, with gardens; a stone wall
   with three gates, all watched; and three ways up. Two stairs that zigzag, cut
   in the rock and free. A freight lift made by two men from the University,
   a penny up and a halfpenny down, that plenty of people will not set foot in.
   And a horse lift, a box with open sides and a brass rail drawn up by twenty
   horses, for whoever can pay and wants to be seen.

   Where any of that stands, every street and house, and every word said, is
   ours. `makeTown` in town.js hands over its kit: x and z are metres from the
   middle of the town, with +z the way to the main gate. The cliff itself, the
   slope of the stairs and the places of the lifts are in `SHEER` in world.js,
   because the ground has to know them.
   ============================================================ */

import { L } from './masonry.js';
import { SHEER, sheerIn, flightEnds, colorAt } from './world.js';
import { surface } from './look.js';

const PI = Math.PI;
const ROCK = 0xe2dac8, CUT = 0xd2ccbd, PALE = 0xe6e0d2, SAPPHIRE = 0x3a5cae, IVORY = 0xf0e6cc, IRON = 0x4a4c50, WOOD = 0x8a6c4c, DARK = 0x5c4634, BRASS = 0xc8a24c, ROPE = 0xb8a27a;
const FACE = SHEER.LINE[0][1], HALF = SHEER.HALF, GATE = 62.6, CORNER = 12, RAIL = 1.05;

/** The streets below, half as wide as they are. The first is the way in from the
    main gate, the second the yard at the foot of the Maer's rock, the fifth
    runs between the two gates at the sides. */
export const STREETS = [
  [4, [[0, 62], [-2, 47], [3, 33], [0, 20]]],
  [4.6, [[-15, 16.5], [15, 16.5]]],
  [3, [[-15, 16.5], [-23, 9], [-24, 0], [-38, 0], [-51, 1]]],
  [3, [[15, 16.5], [23, 9], [24, 0], [38, 0], [51, 1]]],
  [3.2, [[-54, 33], [-37, 30], [-17, 33.5], [2, 36], [18, 31.5], [37, 34], [54, 30]]],
  [1.8, [[-37, 0], [-35, 14], [-38, 30], [-34, 46], [-37, 58]]],
  [1.8, [[37, 0], [40, 15], [36, 34], [39, 46], [35, 58]]],
  [1.7, [[-34, 47], [-19, 49.5], [-2, 47]]],
  [1.7, [[38, 46], [20, 48], [-2, 47]]],
];
/** And above. */
export const HIGH = [
  [3, [[-50, -19.6], [-20, -19.6]]], [3, [[28, -19.6], [50, -19.6]]],
  [3.4, [[-51, -38], [51, -38]]],
  [2.4, [[-20.6, -19.6], [-20.6, -38]]], [1.4, [[25.6, -19.6], [25.6, -38]]],
  [2.4, [[-50.6, -19.6], [-50.6, -38]]], [2.4, [[50.6, -19.6], [50.6, -38]]],
  [3, [[0, -38], [0, -62]]],
];
export const SIDE_GATES = [[-HALF, 33], [HALF, 30]];
/** Metres from the edge of the nearest of a list of streets, below zero in one. */
export function wayGap(list, x, z) {
  let best = 99;
  for (const [half, pts] of list) for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], dx = pts[i + 1][0] - ax, dz = pts[i + 1][1] - az, k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - dx * k, z - az - dz * k) - half);
  }
  return best;
}
/* Two turned boxes with at least `gap` between them. */
const apart = (a, b, gap) => {
  const dx = b.x - a.x, dz = b.z - a.z;
  for (const r of [a.rot, b.rot]) for (const [ux, uz] of [[Math.cos(r), -Math.sin(r)], [Math.sin(r), Math.cos(r)]]) {
    const half = q => q.hw * Math.abs(Math.cos(q.rot) * ux - Math.sin(q.rot) * uz) + q.hd * Math.abs(Math.sin(q.rot) * ux + Math.cos(q.rot) * uz);
    if (Math.abs(dx * ux + dz * uz) > half(a) + half(b) + gap) return true;
  }
  return false;
};
/* Smooth noise on a line and on a sheet, the same every time. */
const hash = (a, b) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); };
const noise = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v);
  return (hash(i, j) * (1 - s) + hash(i + 1, j) * s) * (1 - t) + (hash(i, j + 1) * (1 - s) + hash(i + 1, j + 1) * s) * t;
};

/** Where the stairs come out at the top, as [from, to] along the edge. */
export const HEADS = SHEER.STAIRS.map(q => { const way = Math.sign(q.to - q.x), a = q.n & 1 ? q.to - way * SHEER.LAND : q.x, b = q.n & 1 ? q.to : q.x + way * SHEER.LAND; return [Math.min(a, b), Math.max(a, b)]; });
/** Where somebody stands to take a lift, below and above. */
export const footOfLift = q => [q.x, FACE + q.d + 1.3];
export const headOfLift = q => [q.x, FACE - 1.35];

export function severenPlan(K) {
  const { m, g, at, stand, house, block, some, span, pick, mix, clear, fits, light, lantern, lamp, barrel, crate, sack, cart, trough, bench, stall, tub, lime, booth, fountain,
    banner, tower, gate, cityWall, shopfront, tavern, clutter, washing, floorOf, ramp, blockers, haunts, posts, styles, site, THREE } = K;
  const lifts = [], base = site ? site.y : 0;
  // somewhere people go, or beside it if there is a fountain on it
  const errand = (x, z) => { const q = [[0, 0], [2.6, 0], [-2.6, 0], [0, 2.6], [0, -2.6]].find(([a, b]) => clear(x + a, z + b, 0.7)); if (q) haunts.push([x + q[0], z + q[1]]); };
  // in heaps that can be left out one by one: see `hiddenShelves`
  m.shelf = (x, z) => { const d = sheerIn(x, z); return d < -2.6 ? 'low' : d < 5 || Math.abs(x) < 17 ? 'edge' : z < -43 ? 'back' : 'front'; };
  const LOW = { ...styles.low, floors: [2, 3] }, FINE = styles.high;

  /* ============================================================
     The Sheer
     ============================================================ */
  // dressed flat behind the stairs and the lifts, and left as it was everywhere else
  const worked = (x, z) => z < FACE + 6 && (SHEER.STAIRS.some(q => x > Math.min(q.x, q.to) - 0.6 && x < Math.max(q.x, q.to) + 0.6) || SHEER.LIFTS.some(q => Math.abs(x - q.x) < q.hw + (z > FACE + 0.1 ? 4.6 : 0.8)));
  const WILD = 7, LINE = [[-HALF - WILD, FACE], ...SHEER.LINE, [HALF + WILD, FACE]], REACH = 2.1;
  {
    // points along the edge, each with the way out from it
    const out = i => { const [a, b] = [LINE[i], LINE[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
    const pts = [];
    for (let i = 0; i + 1 < LINE.length; i++) {
      const [a, b] = [LINE[i], LINE[i + 1]], n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.5)), o = out(i), p = i ? out(i - 1) : o;
      for (let k = 0; k < n; k++) {
        const e = k ? o : (() => { const x = o[0] + p[0], z = o[1] + p[1], l = Math.hypot(x, z); return [x / l, z / l]; })();
        pts.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, ...e]);
      }
    }
    pts.push([...LINE.at(-1), 0, 1]);
    // beyond the walls the edge wanders: find it
    const edge = (x, z) => { let lo = z - 7, hi = z + 7; for (let i = 0; i < 16; i++) { const q = (lo + hi) / 2; if (sheerIn(x, q) > 0) lo = q; else hi = q; } return (lo + hi) / 2; };
    /* How far the rock stands out: great slabs parted by deep joints, and beds
       across them, some of which have fallen away from under the ones above. */
    const slab = (run, h, wide, tall, seed) => { const i = Math.floor(run / wide + noise(h / 19, seed) * 0.7), f = run / wide + noise(h / 19, seed) * 0.7 - i, j = Math.floor(h / tall + hash(i, seed) * 3), g = h / tall + hash(i, seed) * 3 - j; return [hash(i * 7 + seed, j), Math.min(f, 1 - f) * wide, Math.min(g, 1 - g) * tall]; };
    const ROWS = 40, CAP = [1.5, 4, 8.5], pos = [], col = [], idx = [], A = new THREE.Color(ROCK), B = new THREE.Color(0xa59c8a), C = new THREE.Color(0xcfbc94), c = new THREE.Color();
    const [sc, ss] = site ? [Math.cos(site.yaw || 0), Math.sin(site.yaw || 0)] : [1, 0];
    let run = 0;
    pts.forEach(([x0, z0, ox, oz], i) => {
      const x = x0, far = Math.max(0, Math.abs(x) - HALF), wild = far > 0.5, z = wild ? edge(x0, z0) : z0, flat = !wild && worked(x, z);
      if (i) run += Math.hypot(x - pts[i - 1][0], z0 - pts[i - 1][1]);
      const top = at(x - ox * 0.35, z - oz * 0.35), low = Math.min(at(x + ox * 3, z + oz * 3), top) - 3;
      for (let r = 0; r <= ROWS; r++) {
        const y = low + (top - low) * r / ROWS, h = y - low, [s1, e1] = slab(run, h, 8.5, 21, 3), [s2, e2, t2] = slab(run + 3, h, 3.4, 5.2, 8), bed = (h / 4.4 + noise(run / 15, 3) * 1.1) % 1;
        let d = 0.95 * s1 * Math.min(1, e1 / 0.9) + 0.7 * s2 * Math.min(1, Math.min(e2, t2) / 0.7) + 0.35 * (bed < 0.6 ? 1 : 0) + 0.7 * Math.max(0, 1 - h / 8) * noise(run / 2, 1);
        d = flat ? 0.02 : r === ROWS ? 0.12 : Math.min(REACH - 0.1, d) * (r === ROWS - 1 ? 0.7 : 1) * Math.max(0, 1 - far / WILD);
        pos.push(x + ox * d, y, z + oz * d);
        const stain = Math.max(0, noise(run / 1.6, h / 46) - 0.6) * 1.5;
        c.copy(A).lerp(B, 0.5 * noise(run / 6, h / 2.4) + 0.3 * (1 - s1)).lerp(C, 0.6 * noise(run / 16 + 9, h / 6)).multiplyScalar((1 - stain * 0.4) * (flat ? 1 : 0.8 + 0.2 * Math.min(1, e1 / 0.7)) * (1 - 0.18 * Math.max(0, 1 - h / 6)));
        col.push(c.r, c.g, c.b);
      }
      // out there the land is drawn further back than it is, and somebody has to turf the difference
      for (const w of CAP) {
        const px = x - ox * w, pz = z - oz * w, y = at(px, pz) + (wild || w < 2 ? 0.05 : -0.6), e = 1.5, nx = at(px - e, pz) - at(px + e, pz), nz = at(px, pz - e) - at(px, pz + e);
        pos.push(px, y, pz); c.set(colorAt(site ? site.x + px * sc + pz * ss : px, site ? site.z - px * ss + pz * sc : pz, base + y, 1 - 2 * e / Math.hypot(nx, 2 * e, nz))); col.push(c.r, c.g, c.b);
      }
      const N = ROWS + 1 + CAP.length;
      if (i) for (let r = 0; r < N - 1; r++) { if (r >= ROWS && !wild) continue; const a = (i - 1) * N + r, b = a + N; idx.push(a, b, b + 1, a, b + 1, a + 1); }
    });
    const G = new THREE.BufferGeometry();
    G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    G.setIndex(idx); G.computeVertexNormals(); G.computeBoundingSphere();
    const rock = new THREE.Mesh(G, surface({ vertexColors: true, kind: 'ground' }));
    rock.castShadow = rock.receiveShadow = true; rock.matrixAutoUpdate = false; rock.userData.sheer = true;
    g.add(rock);

    // what it stops, and the walk and the rail along the top of it inside the walls
    const miter = (i, w) => {                        // the corner i of the edge, `w` metres in
      const L0 = SHEER.LINE, p = L0[i], seg = k => { const a = L0[k], b = L0[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
      const a = seg(Math.max(0, i - 1)), b = seg(Math.min(L0.length - 2, i)), x = a[0] + b[0], z = a[1] + b[1], q = 2 / (x * x + z * z);
      return [p[0] - x * q * w, p[1] - z * q * w];
    };
    const inner = (x, z) => at(x, z) + SHEER.WALK, WIDE = 4.3;
    for (let i = 0; i + 1 < SHEER.LINE.length; i++) {
      const [ax, az] = SHEER.LINE[i], [bx, bz] = SHEER.LINE[i + 1], l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l, ox = -uz, oz = ux, rot = Math.atan2(-uz, ux);
      const a2 = miter(i, WIDE), b2 = miter(i + 1, WIDE), a1 = miter(i, 0.3), b1 = miter(i + 1, 0.3), n = Math.max(2, Math.round(l / 2.4));
      const P = (p, q, f) => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
      for (let k = 0; k < n; k++) {
        const f0 = k / n, f1 = (k + 1) / n, e0 = P(SHEER.LINE[i], SHEER.LINE[i + 1], f0), e1 = P(SHEER.LINE[i], SHEER.LINE[i + 1], f1), i0 = P(a1, b1, f0), i1 = P(a1, b1, f1), w0 = P(a2, b2, f0), w1 = P(a2, b2, f1);
        const y0 = inner(...i0), y1 = inner(...i1), v0 = inner(...w0) - 0.02, v1 = inner(...w1) - 0.02, mid = [(w0[0] + i0[0]) / 2, (w0[1] + i0[1]) / 2], mid1 = [(w1[0] + i1[0]) / 2, (w1[1] + i1[1]) / 2], h0 = inner(...mid), h1 = inner(...mid1);
        m.place(e0[0], e0[1]);
        const strip = (p, q, r, s) => { m.quad(p, q, r, s, L.FLAG, 0xa8a292); m.tread(p, q, r, s); };
        strip([e0[0], y0, e0[1]], [e1[0], y1, e1[1]], [mid1[0], h1, mid1[1]], [mid[0], h0, mid[1]]); strip([mid[0], h0, mid[1]], [mid1[0], h1, mid1[1]], [w1[0], v1, w1[1]], [w0[0], v0, w0[1]]);
      }
      // cut into lengths, open at the head of a stair
      const cuts = [0, l];
      if (ux > 0.99) for (const h of [...HEADS, ...SHEER.LIFTS.map(q => [q.x - q.hw, q.x + q.hw]), ...SHEER.STAIRS.map(q => [Math.min(q.x, q.to), Math.max(q.x, q.to)])]) for (const x of h) if (x > ax + 0.1 && x < bx - 0.1) cuts.push(x - ax);
      cuts.sort((p, q) => p - q);
      for (let j = 0; j + 1 < cuts.length; j++) {
        const s0 = cuts[j], s1 = cuts[j + 1], mid = (s0 + s1) / 2;
        if (s1 - s0 < 0.05) continue;
        const X = ax + ux * mid, Z = az + uz * mid;
        if (ux > 0.99 && az === FACE && HEADS.some(h => X > h[0] && X < h[1])) continue;
        const lift = ux > 0.99 && az === FACE ? SHEER.LIFTS.find(q => Math.abs(X - q.x) < q.hw) : null, reach = worked(X, Z) && ux > 0.99 ? 0.03 : REACH, k = Math.max(1, Math.round((s1 - s0) / 5));
        for (let e = 0; e < k; e++) {
          const s = s0 + (s1 - s0) * (e + 0.5) / k, half = (s1 - s0) / k / 2, x = ax + ux * s, z = az + uz * s, y = inner(x - ox * 0.4, z - oz * 0.4), o = (reach - 0.45) / 2;
          block(x + ox * o, z + oz * o, half + 0.02, (reach + 0.45) / 2, rot, y - SHEER.RISE - 4, y + RAIL);
          if (lift) continue;
          m.place(x, z);
          m.at(x - ox * 0.22, y, z - oz * 0.22, rot, () => {        // a stone rail on stout balusters
            m.box(0, 0.1, 0, half * 2 + 0.02, 0.24, 0.4, L.ASHLAR, CUT, { skip: 'd' });
            m.box(0, RAIL - 0.1, 0, half * 2 + 0.02, 0.2, 0.42, L.ASHLAR, PALE);
            m.box(-half + 0.2, 0.5, 0, 0.44, 1.0, 0.46, L.ASHLAR, PALE, { skip: 'd' });
            m.as('trim', () => { const c = Math.max(1, Math.round((half * 2 - 0.6) / 0.56)); for (let b = 0; b < c; b++) m.turned(-half + 0.62 + (half * 2 - 0.62) * (b + 0.5) / c, 0.2, 0, [[0.08, 0], [0.14, 0.2], [0.08, 0.62]], 5, L.PLASTER, PALE); });
          });
        }
      }
    }
  }

  /* ---- the stairs ----
     They were cut, not built, so the outside of each flight is the rock itself,
     left rough, with a dressed parapet along the top of it. */
  const crag = { pos: [], col: [], idx: [] };
  const hewn = (x0, z0, x1, z1, b0, b1, y0, y1) => {                             // from b up to y, seen from the left hand of somebody walking from 0 to 1
    const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / 1.3)), r = Math.max(1, Math.round(Math.max(y0 - b0, y1 - b1) / 1.5)), ox = -(z1 - z0) / l, oz = (x1 - x0) / l, first = crag.pos.length / 3, c = new THREE.Color(), B = new THREE.Color(0xa59c8a);
    for (let i = 0; i <= n; i++) for (let j = 0; j <= r; j++) {
      const f = i / n, g = j / r, x = x0 + (x1 - x0) * f, z = z0 + (z1 - z0) * f, b = b0 + (b1 - b0) * f, y = b + (y0 + (y1 - y0) * f - b) * g, u = x + z;
      const e = Math.min(1, (y0 + (y1 - y0) * f - y) / 1.2, i === 0 || i === n ? 0.3 : 1), d = 0.05 + 0.3 * e * noise(u / 1.9, y / 1.3);
      crag.pos.push(x + ox * d, y, z + oz * d); c.set(ROCK).lerp(B, 0.7 * noise(u / 5, y / 2.2)); crag.col.push(c.r, c.g, c.b);
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < r; j++) { const a = first + i * (r + 1) + j, b = a + r + 1; crag.idx.push(a, b, b + 1, a, b + 1, a + 1); }
  };
  SHEER.STAIRS.forEach((q, i) => {
    const { foot, head } = site ? flightEnds(i) : { foot: 0, head: SHEER.RISE }, way = Math.sign(q.to - q.x), long = Math.abs(q.to - q.x), S = SHEER.LAND, THICK = 0.32;
    const lev = t => foot - base + (head - foot) * t, X = a => q.x + way * a, N = 48;
    const hi = (k, a) => { const run = k & 1 ? long - a : a; return lev((k + Math.max(0, Math.min(1, (run - S) / (long - 2 * S)))) / q.n); };
    const wall = (x0, x1, y0, y1, b0, b1, z) => {                                 // a parapet along x, and the masonry under it: x0 < x1
      hewn(x0, z, x1, z, b0, b1, Math.max(b0, y0 - 1.05), Math.max(b1, y1 - 1.05));
      m.quad([x0, y0 - 1.1, z + 0.03], [x1, y1 - 1.1, z + 0.03], [x1, y1, z + 0.03], [x0, y0, z + 0.03], L.ASHLAR, CUT, { u0: x0, v0: y0 });
      m.quad([x1, y1 - 1.3, z - THICK], [x0, y0 - 1.3, z - THICK], [x0, y0, z - THICK], [x1, y1, z - THICK], L.ASHLAR, CUT, { u0: -x1, v0: y1, sh: 0.8 });
      m.quad([x0, y0, z + 0.05], [x1, y1, z + 0.05], [x1, y1, z - THICK - 0.05], [x0, y0, z - THICK - 0.05], L.ASHLAR, PALE);
      m.quad([x0, y0 - 0.16, z + 0.05], [x1, y1 - 0.16, z + 0.05], [x1, y1, z + 0.05], [x0, y0, z + 0.05], L.ASHLAR, PALE);
    };
    for (let k = 0; k < q.n; k++) {
      const zIn = FACE + (q.n - 1 - k) * q.w, zOut = zIn + q.w, zm = (zIn + zOut) / 2, A = run => k & 1 ? long - run : run;
      const slab = (r0, r1, y) => { const x0 = X(A(r0)), x1 = X(A(r1)), a = Math.min(x0, x1), b = Math.max(x0, x1); m.place(a, zm); m.box((a + b) / 2, y - 0.4, zm, b - a, 0.8, q.w, L.FLAG, 0xb8b1a1, { skip: 'dbf', u0: a, v0: k * 3, foot: 0.7 }); m.tread([a, y, zOut], [b, y, zOut], [b, y, zIn], [a, y, zIn]); };
      slab(0, S, hi(k, A(0)));
      for (let j = 0; j < N; j++) { const r0 = S + (long - 2 * S) * j / N, r1 = S + (long - 2 * S) * (j + 1) / N; slab(r0, r1, hi(k, A(r0))); }
      slab(long - S, long, hi(k, A(long)));
      // the outside of the flight, but for where the one below comes up onto it, and where it meets the street
      const cuts = [S]; for (let j = 1; j <= 6; j++) cuts.push(S + (long - 2 * S) * j / 6); cuts.push(long);
      for (let j = 0; j + 1 < cuts.length; j++) {
        const p = X(A(cuts[j])), r = X(A(cuts[j + 1])), x0 = Math.min(p, r), x1 = Math.max(p, r), a0 = (x0 - q.x) * way, a1 = (x1 - q.x) * way, y0 = hi(k, a0) + 1, y1 = hi(k, a1) + 1;
        const b0 = k ? hi(k - 1, a0) - 0.6 : lev(0) - 2.5, b1 = k ? hi(k - 1, a1) - 0.6 : lev(0) - 2.5;
        m.place((x0 + x1) / 2, zOut); wall(x0, x1, y0, y1, b0, b1, zOut);
        for (let e = 0; e < 3; e++) { const f = (e + 0.5) / 3; block(x0 + (x1 - x0) * f, zOut - THICK / 2 + 0.12, (x1 - x0) / 6 + 0.01, THICK / 2 + 0.12, 0, lev(0) - 2, y0 + (y1 - y0) * (e + 1) / 3 + (y0 > y1 ? (y0 - y1) / 3 : 0)); }
      }
      // both ends
      for (const a of [0, long]) {
        const x = X(a), o = Math.sign(x - X(long / 2)), y = hi(k, a) + 1;
        m.place(x, zm);
        m.at(x, 0, zm, o * PI / 2, () => {
          m.quad([-q.w / 2, y - 1.1, 0.03], [q.w / 2, y - 1.1, 0.03], [q.w / 2, y, 0.03], [-q.w / 2, y, 0.03], L.ASHLAR, CUT, { u0: zm * 3, v0: 0 });
          m.quad([q.w / 2, y - 1.2, -THICK], [-q.w / 2, y - 1.2, -THICK], [-q.w / 2, y, -THICK], [q.w / 2, y, -THICK], L.ASHLAR, CUT, { sh: 0.8 });
          m.box(0, y - 0.02, -THICK / 2, q.w + 0.06, 0.16, THICK + 0.1, L.ASHLAR, PALE);
          if (k && (a === 0) === !(k & 1)) lantern(0, y + 0.3, -THICK / 2);
        });
        if (o > 0) hewn(x, zOut, x, zIn, lev(0) - 2.5, lev(0) - 2.5, y - 1.05, y - 1.05); else hewn(x, zIn, x, zOut, lev(0) - 2.5, lev(0) - 2.5, y - 1.05, y - 1.05);
        if (k && (a === 0) === !(k & 1) && k % 2 === i) light(x - o * 0.8, y + 0.6, zm, 1.2, 24);
        block(x - o * THICK / 2, zm, THICK / 2, q.w / 2, 0, lev(0) - 2, y);
      }
    }
    // the way in from the street: two piers with lamps on them
    for (const a of [-0.1, S + 0.1]) {
      const x = X(a), z = FACE + q.n * q.w + 0.3, y = at(x, z);
      m.place(x, z); m.box(x, y + 0.7, z, 0.62, 3, 0.62, L.ASHLAR, CUT, { skip: 'd', foot: 0.7 }); m.box(x, y + 2.26, z, 0.8, 0.16, 0.8, L.ASHLAR, PALE); lantern(x, y + 2.55, z);
      block(x, z, 0.34, 0.34, 0, y - 1, y + 2.3);
    }
    light(X(S / 2), at(X(S / 2), FACE + q.n * q.w + 1.4) + 2.7, FACE + q.n * q.w + 1.4, 1.3, 22);
    // going up it is an errand like any other: a landing at a time
    haunts.push([X(S / 2), FACE + q.n * q.w + 1.8], [X(q.n & 1 ? long - S / 2 : S / 2), FACE - 1.9]);
    for (let k = 0; k < q.n; k++) for (const a of [S / 2, long - S / 2]) haunts.push([X(a), FACE + (q.n - k - 0.5) * q.w, 0.25]);
  });

  {
    const G = new THREE.BufferGeometry();
    G.setAttribute('position', new THREE.Float32BufferAttribute(crag.pos, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(crag.col, 3));
    G.setIndex(crag.idx); G.computeVertexNormals(); G.computeBoundingSphere();
    const rock = new THREE.Mesh(G, surface({ vertexColors: true, kind: 'ground' }));
    rock.castShadow = rock.receiveShadow = true; rock.matrixAutoUpdate = false; rock.userData.sheer = true;
    g.add(rock);
  }

  /* ---- the lifts ---- */
  const part = (parent, fn) => { const h = new m.constructor(999), was = new THREE.Group(); fn(h); h.finish(was); for (const c of [...was.children]) { c.userData.noOutline = true; c.castShadow = true; parent.add(c); } };
  SHEER.LIFTS.forEach(q => {
    const horse = q.kind === 'horse', z0 = FACE + 0.35, z1 = FACE + q.d + 0.25, low = at(q.x, z1 + 0.6), up = at(q.x, FACE - 0.6) + SHEER.WALK, W = q.hw + 0.32, tall = up + 4.6, T = horse ? 0.2 : 0.3, wood = horse ? DARK : WOOD;
    m.place(q.x, FACE);
    for (const e of [-1, 1]) {
      for (const z of [z0, z1]) m.box(q.x + e * W, (low - 2 + tall) / 2, z, T, tall - low + 2, T, L.BEAM, wood, { skip: 'd' });
      m.at(q.x + e * W, 0, (z0 + z1) / 2, e * PI / 2, () => {
        const w = (z1 - z0) / 2, n = Math.round((tall - low) / 5.4), h = (tall - low) / n;
        for (let i = 0; i < n; i++) {
          const y = low + i * h;
          m.box(0, y + h, 0, w * 2, T * 0.8, T * 0.8, L.BEAM, wood);
          m.brace(-w, y + (i & 1 ? h : 0.2), w, y + (i & 1 ? 0.2 : h), -0.05, T * 0.6, 0.1, L.BEAM, wood);
          m.brace(w, y + (i & 1 ? 0.2 : h), -w, y + (i & 1 ? h : 0.2), 0.05, T * 0.6, 0.02, L.BEAM, wood, 0.8);
        }
      });
      // held to the rock, so it does not lean out over the street
      for (let y = low + 8; y < up; y += 11) m.box(q.x + e * W, y, FACE + 0.1, 0.12, 0.12, 0.9, L.IRON, IRON);
      m.at(q.x + e * W, up, FACE - 0.3, 0, () => m.box(0, 1.6, 0, 0.26, 5.4, 0.26, L.BEAM, wood));
    }
    m.box(q.x, tall, z0, W * 2 + 0.8, 0.34, 0.34, L.BEAM, wood); m.box(q.x, tall, z1, W * 2 + 0.8, 0.34, 0.34, L.BEAM, wood);
    m.box(q.x, tall + 0.3, FACE + q.d / 2 - 0.8, 0.36, 0.36, q.d + 3.6, L.BEAM, wood);
    // its gates, which open for whoever is aboard
    for (const [y, z, f] of [[low, z1 + 0.05, 1], [up, FACE - 0.25, -1]]) m.as('trim', () => {
      for (const h of [0.25, 0.62, 1.0]) m.box(q.x, y + h, z, W * 2, 0.09, 0.07, horse && h === 1.0 ? L.IRON : L.BEAM, horse && h === 1.0 ? BRASS : wood);
      for (const e of [-1, 1]) lantern(q.x + e * W, y + 2.5, z + f * 0.32);
    });
    block(q.x, (FACE + z1) / 2 + 0.1, W + 0.25, (z1 - FACE) / 2 + 0.15, 0, low - 1, tall);
    light(q.x, low + 2.6, z1 + 1, 1.3, 22); light(q.x, up + 2.6, FACE - 1.2, 1.3, 22);

    const car = new THREE.Group(), rope = new THREE.Group(), wheel = new THREE.Group(), zc = (z0 + z1) / 2;
    car.position.set(q.x, low, zc); rope.position.set(q.x, tall, zc); wheel.position.set(q.x, tall + 0.3, zc);
    part(car, h => {
      const w = q.hw - 0.02, d = (z1 - z0) / 2 - 0.28, t = horse ? 0xa88458 : 0x94744e;
      h.box(0, 0.05, 0, w * 2, 0.14, d * 2, L.PLANK, t);
      for (const z of [-1, 1]) h.box(0, -0.1, z * d * 0.7, w * 2, 0.18, 0.2, L.BEAM, DARK);
      if (horse) {                                  // four posts, a canopy, a brass rail, and a curtain nobody draws
        for (const a of [-1, 1]) for (const b of [-1, 1]) { h.box(a * (w - 0.07), 1.25, b * (d - 0.07), 0.1, 2.4, 0.1, L.BEAM, DARK); h.turned(a * (w - 0.07), 0.95, b * (d - 0.07), [[0.09, 0], [0.09, 0.1]], 8, L.IRON, BRASS); }
        for (const b of [-1, 1]) { h.box(b * (w - 0.07), 1.0, 0, 0.06, 0.06, d * 2 - 0.2, L.IRON, BRASS); h.box(b * (w - 0.07), 0.55, 0, 0.04, 0.04, d * 2 - 0.2, L.IRON, BRASS); }
        h.box(0, 2.48, 0, w * 2 + 0.24, 0.12, d * 2 + 0.24, L.BEAM, DARK); h.turned(0, 2.54, 0, [[w * 1.35, 0], [w * 0.8, 0.34], [0.12, 0.7], [0.05, 0.95]], 4, L.CLOTH, SAPPHIRE, { from: PI / 4, to: PI * 2.25 });
        for (const [a, b, l, yaw] of [[0, d + 0.1, w, 0], [w + 0.1, 0, d, PI / 2], [-w - 0.1, 0, d, -PI / 2]]) h.at(a, 2.4, b, yaw, () => { for (let i = 0; i < 7; i++) { const x0 = (i / 7 - 0.5) * l * 2.1, x1 = ((i + 1) / 7 - 0.5) * l * 2.1; h.quad([(x0 + x1) / 2, -0.26, 0.02], [x1, 0, 0.02], [x0, 0, 0.02], [x0, 0, 0.02], L.CLOTH, i & 1 ? IVORY : SAPPHIRE); } });
        for (const a of [-1, 1]) for (const b of [-1, 1]) h.box(a * w * 0.5, 3.1, b * d * 0.5, 0.05, 1.7, 0.05, L.CLOTH, ROPE, { tip: -b * 0.62, lean: a * 0.62 });
      } else {                                       // bare planks, a rail, chains, and something humming in a box
        for (const b of [-1, 1]) { h.box(b * (w - 0.06), 0.62, 0, 0.09, 0.09, d * 2, L.BEAM, WOOD); h.box(b * (w - 0.06), 1.08, 0, 0.09, 0.09, d * 2, L.BEAM, WOOD); for (const z of [-1, 0, 1]) h.box(b * (w - 0.06), 0.6, z * (d - 0.06), 0.12, 1.1, 0.12, L.BEAM, DARK); }
        for (const a of [-1, 1]) for (const b of [-1, 1]) { const l = Math.hypot(w, d, 3.2); h.box(a * w * 0.5, 2.7, b * d * 0.5, 0.06, l, 0.06, L.IRON, IRON, { tip: -b * Math.atan2(d, 3.2), lean: a * Math.atan2(w, 3.2) }); }
        h.box(w - 0.5, 0.36, -d + 0.45, 0.62, 0.5, 0.5, L.PLANK, 0x6a5038); h.box(w - 0.5, 0.68, -d + 0.45, 0.2, 0.18, 0.2, L.GLASS, 0xff6a4a, { glow: -1.4 });
        for (let i = 0; i < 3; i++) h.box(-w + 0.55 + (i === 2 ? 0.1 : 0), i === 2 ? 0.95 : 0.41, -d + 0.5 + (i === 1 ? 0.72 : 0), 0.6, 0.58, 0.6, L.PLANK, [0xa08058, 0x8e7250, 0xb0905e][i], { yaw: i * 0.2 });
      }
    });
    part(rope, h => h.box(0, -0.5, 0, 0.07, 1, 0.07, L.CLOTH, ROPE, { skip: 'ud' }));       // a metre of it, stretched to fit
    part(wheel, h => { h.at(0, 0, 0, PI / 2, () => { for (let i = 0; i < 10; i++) { const a = i * PI / 5, r = horse ? 0.55 : 0.8; h.box(Math.sin(a) * r, Math.cos(a) * r, 0, r * 0.68, 0.12, 0.16, L.IRON, IRON, { lean: -a }); } for (let i = 0; i < 3; i++) h.box(0, 0, 0, 0.08, horse ? 1.05 : 1.55, 0.08, L.IRON, IRON, { lean: i * PI / 3 }); }); });
    for (const o of [car, rope, wheel]) g.add(o);
    lifts.push({ kind: q.kind, speed: q.speed, x: q.x, z: zc, low, up, car, rope, wheel, tall, hang: horse ? 3.85 : 4.3, stand: q.d * 0.27, foot: footOfLift(q), head: headOfLift(q) });
    posts.push({ name: q.kind + 'Low', x: q.x + (horse ? 1 : -1) * (W + 0.5), z: z1 + 1.7, yaw: horse ? -0.5 : 0.5 }, { name: q.kind + 'High', x: q.x + (horse ? 1 : -1) * (W + 0.6), z: FACE - 2.2, yaw: PI + (horse ? 0.5 : -0.5) });
  });
  {
    // the freight lift's shed, with the Artificery's red light in the window of it
    const x = -27.6, z = FACE - 2.4, y = at(x, z) + SHEER.WALK;
    m.place(x, z);
    m.at(x, y, z, 0, () => {
      m.box(0, 1.2, 0, 3.2, 2.7, 2.4, L.PLANK, 0x7c6248, { skip: 'd', foot: 0.7 }); m.box(0, 2.72, 0.75, 3.7, 0.1, 1.9, L.SLATE, 0x5e6878, { tip: 0.5 }); m.box(0, 2.72, -0.75, 3.7, 0.1, 1.9, L.SLATE, 0x5e6878, { tip: -0.5 });
      m.box(1.61, 1.5, 0, 0.06, 0.7, 0.9, L.GLASS, 0xff7a58, { glow: -1.3 }); m.box(0.2, 1.5, -1.21, 0.9, 0.7, 0.06, L.GLASS, 0xff7a58, { glow: -1.3 });
      m.box(3.6, 3.3, 0.6, 4.6, 0.08, 0.08, L.CLOTH, ROPE, { lean: 0.42 });
    });
    block(x, z, 1.65, 1.25, 0, y - 1, y + 3); light(x + 2.2, y + 1.6, z, 0.9, 14);
    // and the walk the team goes up and down, railed off so nobody is stepped on
    const ax = 18.9, bx = 23.2, zt = -20.4, zb = -34.6;
    const railing = (x0, z0, x1, z1) => {
      const l = Math.hypot(x1 - x0, z1 - z0), n = Math.round(l / 2.2), rot = Math.atan2(-(z1 - z0), x1 - x0);
      for (let i = 0; i < n; i++) { const f = (i + 0.5) / n, px = x0 + (x1 - x0) * f, pz = z0 + (z1 - z0) * f; stand(px, pz, rot, () => { for (const h of [0.6, 1.05]) m.box(0, h, 0, l / n, 0.1, 0.07, L.BEAM, WOOD); m.box(-l / n / 2, 0.55, 0, 0.13, 1.3, 0.13, L.BEAM, DARK); }); }
    };
    railing(ax, zt, bx, zt); railing(bx, zt, bx, zb); railing(bx, zb, ax, zb); railing(ax, zb, ax, zt);
    block((ax + bx) / 2, (zt + zb) / 2, (bx - ax) / 2 + 0.05, (zt - zb) / 2 + 0.05, 0, at(21, -27) - 1, at(21, -27) + 1.2);
    const horseLift = lifts.find(q => q.kind === 'horse');
    horseLift.team = { x: 21, near: -22.4, far: -28.4, gap: 0.75, pairs: 2, long: 2.9 };
    stand(21, zt + 0.35, 0, () => { for (const e of [-1, 1]) m.box(e * 0.5, 0.5, 0, 0.16, 1.2, 0.16, L.BEAM, DARK); m.turned(0, 0.3, 0, [[0.1, 0], [0.34, 0.06], [0.34, 0.26], [0.1, 0.32]], 10, L.IRON, IRON); });
  }

  /* ============================================================
     The Maer's house, out on the rock, with its garden behind it
     ============================================================ */
  const pal = { ...FINE, storey: 3.9, lit: 1 }, pz = -1.2;
  house(0, pz, PI, 21, 9.5, pal, { floors: 3, hip: 4.2, verge: 0.36, doorX: 0, back: 'open', extra: ({ eave }) => {
    m.at(0, 0, 4.75, 0, () => {                                       // columns and a pediment over the door
      for (const q of [-1, 1]) for (const e of [2.2, 3.1]) m.turned(q * e, 0, 0.45, [[0.32, 0], [0.32, 0.3], [0.25, 0.36], [0.22, 4.6], [0.34, 4.9]], 10, L.PLASTER, 0xf0eadc, { sh: 1 });
      m.box(0, 5.2, 0.5, 7.4, 0.55, 1.2, L.ASHLAR, 0xf0eadc, { skip: 'b' }); m.quad([-3.7, 5.47, 1.0], [3.7, 5.47, 1.0], [0, 7.0, 1.0], [0, 7.0, 1.0], L.ASHLAR, 0xe6e0d0);
      for (const q of [-1, 1]) { const a = [q * 3.9, 5.45, 1.15], b = [0, 7.15, 1.15], c = [0, 7.15, 0], e = [q * 3.9, 5.45, 0]; if (q > 0) m.quad(a, e, c, b, L.SLATE, 0x606a7a); else m.quad(e, a, b, c, L.SLATE, 0x606a7a); }
    });
    // and the side the city sees: his colours, as long as they can be hung
    m.at(0, 0, -4.75, PI, () => { for (const q of [-7.6, 0, 7.6]) banner(q, eave - 0.6, 1.7, 7.4, q ? SAPPHIRE : IVORY, q ? IVORY : SAPPHIRE); });
  } });
  for (const x of [-3.1, -2.2, 2.2, 3.1]) block(x, pz - 5.2, 0.3, 0.3, 0, at(x, pz - 5.2), at(x, pz - 5.2) + 5);
  const T = { wall: [L.ASHLAR, 0xe4ded0], roof: 0x5a6880 };
  for (const q of [-1, 1]) tower(q * 11.7, 2.2, 2.4, 17, T, { round: true, cone: 8, flag: q > 0 ? SAPPHIRE : IVORY });
  tower(-13.2, -8.6, 2.1, 21.5, T, { round: true, cone: 6.4 });        // where somebody has a red lamp burning at all hours, and will not say what he is making
  m.place(-13.2, -8.6); for (const a of [0, PI / 2, PI, -PI / 2]) m.at(-13.2, at(-13.2, -8.6), -8.6, a, () => m.box(0, 19.2, 2.1, 0.8, 1.3, 0.1, L.GLASS, 0xff7a58, { glow: -1.2, skip: 'b' }));

  // the garden: clipped hedges in quarters, selas in the beds, an ash by his window
  const hedge = (x, z, w, d, h = 1.15) => {
    const n = Math.max(1, Math.round(Math.max(w, d) / 0.62)), along = w > d;
    stand(x, z, 0, () => {
      m.box(0, h * 0.42, 0, w * 0.9, h * 0.95, d * 0.9, L.CLOTH, 0x35502a, { skip: 'd', foot: 0.7 });
      for (let i = 0; i < n; i++) { const f = ((i + 0.5) / n - 0.5) * (along ? w : d); for (const s of [-1, 1]) { const o = s * (along ? d : w) / 2; m.card(along ? f : o, h * 0.52, along ? o : f, 0.95, h * 1.1, along ? (s > 0 ? 0 : PI) : s * PI / 2, 0.05, mix(0x44682f, 0x5b8040, hash(i, x + s)), 0.86, along ? [0, 0.5, s] : [s, 0.5, 0]); } m.card(along ? f : 0, h * 0.98, along ? 0 : f, 0.95, 0.95, i, -1.2, 0x5f8644, 1, [0, 1, 0]); }
    });
    block(x, z, w / 2, d / 2, 0, at(x, z) - 1, at(x, z) + h);
  };
  for (const q of [-1, 1]) for (const z of [-14.6, -25]) {
    hedge(q * 3.4, z, 0.7, 6.6); hedge(q * 12.4, z, 0.7, 6.6); hedge(q * 7.9, z - 3.3, 8.2, 0.7); hedge(q * 9.6, z + 3.3, 4.8, 0.7);
    stand(q * 7.6, z, 0, () => { for (let i = 0; i < 34; i++) { const a = i * 2.4, r = 0.45 * Math.sqrt(i); m.card(Math.sin(a) * r, 0.32, Math.cos(a) * r, 0.7, 0.6, a, 0, mix(0x4a7038, 0x6d9448, hash(i, 5)), 0.9, [0, 1, 0.3]); if (i % 2) m.card(Math.sin(a) * r, 0.66, Math.cos(a) * r, 0.3, 0.26, a, 0.2, 0xb8242e, 1.15, [0, 1, 0.4]); } });     // selas: deep red
    haunts.push([q * 5.4, z + 3.2]);
  }
  fountain(0, -19.8); lime(-9.6, -10.4, 11); lime(9.8, -9.6, 9);
  for (const q of [-1, 1]) { bench(q * 1.9 + q * 0.4, -29.4, q > 0 ? -PI / 2 : PI / 2); lamp(q * 4.6, -9.2, PI); }
  haunts.push([0, -11.5], [0, -15.6], [0, -24.4], [0, -30.5], [-4.6, -19.8], [4.6, -19.8]);
  const low = (ax, az, bx, bz, h = 2.4) => cityWall(ax, az, bx, bz, h, 0.5, L.ASHLAR, 0xd8d2c4, { cope: true, batter: 0.06 });
  const pier = (x, z, h = 3) => {
    stand(x, z, 0, () => { m.box(0, h / 2 - 0.6, 0, 0.9, h + 1.2, 0.9, L.ASHLAR, PALE, { skip: 'd', foot: 0.75 }); m.box(0, h + 0.08, 0, 1.14, 0.18, 1.14, L.ASHLAR, 0xf0eadc); m.turned(0, h + 0.16, 0, [[0.16, 0], [0.36, 0.26], [0.36, 0.44], [0, 0.78]], 10, L.ASHLAR, 0xf0eadc); });
    block(x, z, 0.5, 0.5, 0, at(x, z) - 1, at(x, z) + h);
  };
  for (const q of [-1, 1]) {
    low(q * 16.7, -16.4, q * 16.7, -33); low(q * 16.7, -33, q * 3.2, -33); pier(q * 2.9, -33, 3.4); pier(q * 16.7, -33); pier(q * 16.7, -16.8);
    stand(q * 1.35, -32.7, q * 1.1, () => { for (let i = 0; i < 9; i++) m.box((i - 4) * 0.28, 1.35, 0, 0.05, 2.5 + (i % 2) * 0.24, 0.05, L.IRON, 0x2e3034); for (const y of [0.3, 1.2, 2.3]) m.box(0, y, 0, 2.4, 0.07, 0.07, L.IRON, 0x2e3034); });
    block(q * 1.95, -32.1, 0.08, 1.1, q * 0.47, at(0, -33) - 1, at(0, -33) + 2.7);
    posts.push({ name: 'maersman', x: q * 4.4, z: -34.6, yaw: PI });
  }
  light(0, at(0, -34) + 3, -34, 1.4, 24);

  /* ============================================================
     The rest of the top: not many houses, and none of them small
     ============================================================ */
  const big = (x, z, face, w, d, o = {}) => fits(x, z, w / 2, d / 2) && house(x, z, face, w, d, FINE, { back: 'open', hip: 3, verge: 0.36, doorX: 0, floors: 2, ivy: some(0.6), ...o });
  for (const [x, w] of [[-31, 11], [-43, 10.5], [33, 10.5], [44.2, 9]]) big(x, -29.3, 0, w, 8.4, { floors: x === -31 ? 3 : 2 });
  for (const [x, w] of [[-45, 11], [-31.5, 11.5], [-18, 11], [-7, 5.6], [7, 5.6], [18, 11], [31.5, 11.5], [45, 11]]) big(x, -51, 0, w, Math.abs(x) < 8 ? 7.4 : 9, { floors: Math.abs(x) === 18 ? 3 : 2, hip: Math.abs(x) < 8 ? 1.6 : 3 });
  for (const x of [-38, -24.8, 24.8, 38]) if (clear(x, -49, 0.8)) lime(x, -49, 7);
  for (const q of [-1, 1]) {
    low(q * HALF, FACE - 1.4, q * HALF, -59.6); low(q * HALF, -59.6, q * 4.4, -59.6); pier(q * 4.1, -59.6, 3.2); pier(q * HALF, -59.6); pier(q * (HALF - 0.1), FACE - 1.2);
    for (const x of [12, 26, 39]) if (clear(q * x, -34.7, 0.7) && x !== 12) tub(q * x, -42.4, 'cypress');
    for (const x of [10, 36]) lamp(q * x, -41.6, 0);
    lamp(q * 47.6, -23.2, 0);
  }
  // tables outside, by the head of the lift, for watching who comes up in it
  {
    const cloth = [0x3a5cae, 0xf0e6cc], zt = -23.0;
    [[-28.6, zt], [-32.4, zt - 0.2]].forEach(([x, z], k) => {
      stand(x, z, k * 0.4, () => {
        m.turned(0, 0, 0, [[0.3, 0], [0.06, 0.08], [0.06, 0.72], [0.58, 0.74], [0.58, 0.79]], 14, L.PLANK, 0xa88458, { lid: L.PLANK });
        m.as('fine', () => { m.turned(0.2, 0.79, 0.1, [[0.05, 0], [0.06, 0.13]], 8, L.IRON, 0xc8ccd4); m.turned(-0.18, 0.79, -0.08, [[0.07, 0], [0.09, 0.14], [0.03, 0.24], [0.04, 0.3]], 8, L.GLASS, 0x5a3420); });
        for (const a of [0.8, 3.9]) m.at(Math.sin(a) * 1.05, 0, Math.cos(a) * 1.05, a, () => { m.box(0, 0.45, 0, 0.44, 0.06, 0.42, L.PLANK, WOOD); m.box(0, 0.78, 0.2, 0.44, 0.62, 0.05, L.PLANK, WOOD); for (const e of [-1, 1]) for (const f of [-1, 1]) m.box(e * 0.18, 0.22, f * 0.17, 0.05, 0.46, 0.05, L.BEAM, DARK); });
      });
      block(x, z, 0.6, 0.6, 0, at(x, z), at(x, z) + 0.8); for (const a of [0.8, 3.9]) { const b = a + k * 0.4; block(x + Math.sin(b) * 1.05, z + Math.cos(b) * 1.05, 0.24, 0.24, b, at(x, z), at(x, z) + 1); }
    });
    const y = Math.max(at(-31, -24.6), at(-31, -22)); m.place(-31, -24);
    for (let i = 0; i < 12; i++) { const X = f => -35.6 + f * 0.78, a = [X(i), y + 2.6, -21.6], b = [X(i + 1), y + 2.6, -21.6], c = [X(i + 1), y + 3.3, -25.05], d = [X(i), y + 3.3, -25.05]; m.quad(a, b, c, d, L.CLOTH, cloth[i & 1]); m.quad(b, a, d, c, L.CLOTH, cloth[i & 1], { sh: 0.6 }); m.quad([a[0], y + 2.36, -21.58], [b[0], y + 2.36, -21.58], b, a, L.CLOTH, cloth[i & 1], { sh: 0.9 }); }
    for (const x of [-35.4, -26.5]) { m.box(x, y + 1.25, -21.7, 0.09, 2.8, 0.09, L.BEAM, DARK); block(x, -21.7, 0.07, 0.07, 0, y - 1, y + 2.6); }
  }
  for (const [half, pts] of HIGH) for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i], pts[i + 1]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 13));
    for (let k = 0; k < n; k++) errand(a[0] + (b[0] - a[0]) * (k + 0.5) / n, a[1] + (b[1] - a[1]) * (k + 0.5) / n);
  }

  /* ============================================================
     The city below
     ============================================================ */
  // the wall, and three gates in it
  const CW = (a, b, c, d) => cityWall(a, b, c, d, 5.2, 1.2, L.ASHLAR, 0xccc6b8, { teeth: true, out: 1 });
  const M = { wall: [L.ASHLAR, 0xd8d2c4], roof: 0x5a6880, trim: 0xf0eadc }, end = FACE + 1.6, [W, E] = SIDE_GATES, G = 5.8;
  CW(-6.5, GATE, -HALF + CORNER, GATE); CW(-HALF + CORNER, GATE, -HALF, GATE - CORNER); CW(-HALF, GATE - CORNER, -HALF, W[1] + G); CW(-HALF, W[1] - G, -HALF, end);
  CW(HALF, end, HALF, E[1] - G); CW(HALF, E[1] + G, HALF, GATE - CORNER); CW(HALF, GATE - CORNER, HALF - CORNER, GATE); CW(HALF - CORNER, GATE, 6.5, GATE);
  for (const q of [-1, 1]) { tower(q * (HALF - CORNER), GATE, 1.9, 7.4, M, { round: true, cone: 4.2 }); tower(q * HALF, GATE - CORNER, 1.9, 7.4, M, { round: true }); tower(q * HALF, 12, 1.8, 7.4, M, { round: true, cone: 4 }); }
  gate(0, GATE, 0, 7, M, { round: true, cone: 5, h: 9.6, r: 1.9, flag: SAPPHIRE, swing: true });
  gate(...W, -PI / 2, 5.4, M, { round: true, cone: 4.4, h: 8.6, r: 1.6, top: 6.8, spring: 2.8, swing: true }); gate(...E, PI / 2, 5.4, M, { round: true, cone: 4.4, h: 8.6, r: 1.6, top: 6.8, spring: 2.8, swing: true });
  // clear of the leaves, which come round as far as they are wide
  for (const [x, z, yaw] of [[-2.8, GATE - 6, PI / 2], [2.8, GATE - 6, -PI / 2], [W[0] + 5.4, W[1] + 2.3, PI], [E[0] - 5.4, E[1] - 2.2, 0]]) posts.push({ name: 'gateman', x, z, yaw });

  /* What stands at the side of a street: `f` of the way along piece `i` of it,
     with its front `off` metres back. */
  const beside = (n, i, f, side, deep, off) => {
    const [half, pts] = STREETS[n], [a, b] = [pts[i], pts[i + 1]], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), nx = -dz / l * side, nz = dx / l * side, r = half + off + deep / 2;
    return [a[0] + dx * f + nx * r, a[1] + dz * f + nz * r, Math.atan2(-nx, -nz)];
  };
  const shop = (n, i, f, side, kind, o = {}) => shopfront(...beside(n, i, f, side, 6.5, 1.1), kind, LOW, { floors: 2, ...o });
  shop(0, 0, 0.5, 1, 'smith'); shop(0, 0, 0.5, -1, 'provisioner', { gable: true });
  shop(0, 2, 0.62, -1, 'apothecary', { gable: true }); shop(0, 2, 0.62, 1, 'changer');
  shop(4, 1, 0.5, -1, 'tailor'); shop(4, 4, 0.5, -1, 'pawnbroker', { gable: true });

  if (clear(0, 16.8, 2.6)) fountain(0, 16.8);
  booth(-12.6, 13.2, 0.75);
  [[8.4, 13.4, -2.6], [12.2, 14.4, -2.2], [-3.2, 24.6, PI / 2], [-29, 3.6, PI], [30, -3.2, 0], [44, 3.6, PI]].forEach(([x, z, yaw], i) => { if (clear(x, z, 1.4)) stall(x, z, yaw + span(-0.1, 0.1), i); });
  cart(-17, 3.6, 0.3); trough(-19.4, -5.4, PI / 2);
  for (const [x, z, yaw] of [[-3.8, 13.0, 0.6], [4.2, 13.2, -0.6], [31, 3.7, PI], [-46, 4.3, PI]]) bench(x, z, yaw);
  for (const [x, z] of [[-5.2, 27.6], [6.2, 26.8], [-6, 41], [2.6, 48.4], [14.6, 20.4], [-14.4, 20.4], [-27.6, -2.6], [44, -2.4], [-44, 3.4], [26.6, 28.6], [-27, 35.2], [44.6, 35.8], [-45, 28]]) if (clear(x, z, 0.4) && blockers.every(b => apart({ x, z, hw: 0.3, hd: 0.3, rot: 0 }, b, 0.2))) lamp(x, z, Math.atan2(-x, 17 - z));
  // goods waiting for the lift
  stand(-16.2, -9, 0.2, () => { crate(0, 0, 0, 0.8, 0.1); crate(0.9, 0, 0.1, 0.7, -0.2); crate(0.3, 0.8, 0, 0.6, 0.4); sack(0.2, 0.95); sack(0.8, 0.9); barrel(-0.1, -0.95); }); block(-15.8, -9, 0.95, 1.1, 0.2, at(-16, -9), at(-16, -9) + 1.4);

  /* Houses go down both sides of every street, wherever one fits. */
  const homes = [], room = (px, pz) => Math.abs(px) < HALF - 1.6 && pz < GATE - 2 && Math.abs(px) + pz < HALF + GATE - CORNER - 2.4 && pz > 3.4 && sheerIn(px, pz) < -3;
  const place = (x, z, yaw, w, d, o) => {
    const c = Math.cos(yaw), s = Math.sin(yaw), box = { x, z, hw: w / 2, hd: d / 2, rot: yaw };
    for (const a of [-0.5, 0, 0.5]) for (const b of [-0.5, 0, 0.5]) { const px = x + a * w * c + b * d * s, pz2 = z - a * w * s + b * d * c; if (wayGap(STREETS, px, pz2) < 0.3 || !room(px, pz2)) return null; }
    if (!blockers.every(b => apart(box, b, 0.14)) || !fits(x, z, Math.max(w, d) / 2 + 0.4, Math.max(w, d) / 2 + 0.4)) return null;
    // no counter may have a house on top of whoever keeps it
    if (K.shops.some(q => !apart(box, { x: q.x, z: q.z, hw: 1, hd: 1, rot: 0 }, 0.3))) return null;
    const H = house(x, z, yaw, w, d, LOW, { back: 'open', verge: 0.18, ivy: some(0.25), ...o });
    homes.push({ x, z, yaw, w, d, H });
    return H;
  };
  STREETS.forEach(([half, pts], n) => {
    for (const side of [1, -1]) {
      let need = 3;
      for (let i = 0; i + 1 < pts.length; i++) {
        const [ax, az] = pts[i], dx = pts[i + 1][0] - ax, dz = pts[i + 1][1] - az, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len;
        while (need < len) {
          const w = span(5, 7), d = span(5, 6.2), nx = -uz * side, nz = ux * side, back = half + span(0.5, 0.8) + d / 2, x = ax + ux * need + nx * back, z = az + uz * need + nz * back, yaw = Math.atan2(-nx, -nz) + span(-0.03, 0.03);
          need += place(x, z, yaw, w, d, { floors: n < 5 ? (some(0.45) ? 3 : 2) : 2 }) ? w / 2 + span(2.8, 3.5) : 0.7;
        }
        need = Math.max(0, need - len);
      }
    }
  });
  for (const q of homes) if (some(0.5)) clutter(q.x, q.z, q.yaw, q.w, q.d, q.H, ['barrel', 'crate', 'pots', 'bench', 'pots', 'sack']);
  let hung = 0;
  homes.forEach((a, i) => {
    if (hung > 6) return;
    const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw), b = homes.find((q, k) => k > i && Math.cos(q.yaw - a.yaw) < -0.8 && Math.abs((q.x - a.x) * fz - (q.z - a.z) * fx) < 2.4 && Math.hypot(q.x - a.x, q.z - a.z) < 11);
    if (!b) return;
    const h = q => q.H.floor + q.H.eave * 0.78, e = q => q.d / 2 + 0.6, y = Math.max(Math.max(h(a), h(b)) - 0.8, at((a.x + b.x) / 2, (a.z + b.z) / 2) + 3.4);
    washing(a.x + fx * e(a), y, a.z + fz * e(a), b.x + Math.sin(b.yaw) * e(b), y + 0.2, b.z + Math.cos(b.yaw) * e(b)); hung++;
  });
  tavern(-30, 8, 'severen', 'THE UNDER STAIR', [0xe9e2d0, 0x3a5cae, [[-0.27, -0.24, 0.18, 0.14], [-0.09, -0.16, 0.18, 0.3], [0.09, -0.08, 0.18, 0.46], [0.27, 0, 0.18, 0.62]]]);
  for (const [half, pts] of STREETS) for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i], pts[i + 1]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 12));
    for (let k = 0; k < n; k++) errand(a[0] + (b[0] - a[0]) * (k + 0.5) / n, a[1] + (b[1] - a[1]) * (k + 0.5) / n);
  }

  /* ============================================================
     The two floors
     ============================================================ */
  floorOf(90, (x, z) => {
    if (sheerIn(x, z) > 4) return null;
    const in_ = Math.min(HALF - Math.abs(x), GATE - z, (HALF + GATE - CORNER - Math.abs(x) - z) * 0.7), gap = wayGap(STREETS, x, z);
    const outside = Math.max((1 - ramp(4, 7, Math.abs(x))) * ramp(GATE + 7, GATE + 1, z), ...SIDE_GATES.map(([gx, gz]) => (1 - ramp(3, 6, Math.abs(z - gz))) * ramp(HALF + 6, HALF, Math.abs(x)) * (x * gx > 0 ? 1 : 0)));
    const e = Math.max(ramp(-0.5, 2, in_), in_ < 2 ? outside : 0);
    if (e <= 0) return in_ > -5 ? { edge: 0, stone: 0, lay: L.COBBLE, tint: 0xb8b2a4 } : null;
    const paved = Math.max(ramp(1.2, -0.8, gap), z < 4 ? ramp(4.6, 2, z) : 0);
    return { edge: e, stone: 0.3 + paved * 0.95, lay: L.COBBLE, tint: mix(0x968d7c, 0xaaa392, paved) };
  });
  floorOf(92, (x, z) => {
    const d = sheerIn(x, z);
    if (d < 0.3 || Math.abs(x) > HALF + 3 || z < -65) return null;
    const gap = wayGap(HIGH, x, z), garden = Math.abs(x) < 16.4 && z > -32.6, path = garden ? Math.max(ramp(3, 2.4, Math.abs(x)), ramp(1.9, 1.2, Math.abs(z + 19.8)), z > -11 ? 1 : 0, ramp(3.8, 3.2, Math.hypot(x, z + 19.8))) : ramp(1.6, -0.2, gap), rim = ramp(7, 4.6, d);
    const e = ramp(-2.5, 0.5, Math.min(HALF - Math.abs(x), z + 60)) , k = Math.max(path, rim);
    // the land under the first few metres is a pit, so there the floor is whole
    return { edge: Math.max(d < 11.5 && Math.abs(x) < HALF ? 1 : 0, e * k), stone: k * 1.3 - 0.1, lay: L.FLAG, scale: 4, tint: garden && k < 0.5 ? 0x8a8a68 : 0xa49e8e };
  }, 0, true);
  return lifts;
}

/** Put a lift `k` of the way up. The rope is as long as it has to be. */
export function setLift(q, k, sway = 0) {
  const y = q.low + (q.up - q.low) * k, drop = q.tall - y - q.hang;
  q.k = k;
  q.car.position.y = y; q.car.rotation.z = sway;
  q.rope.scale.y = Math.max(0.1, drop); q.wheel.rotation.x = y / (q.kind === 'horse' ? 0.6 : 0.86);
}

/** Which parts of the city the Sheer is in the way of, for an eye at (x, z) in
    the plan and `y` over the street below. Half of it always is: from up there
    the roofs of Low are under the edge, and from the street the houses above are
    behind it. */
export function hiddenShelves(x, z, y) {
  const d = sheerIn(x, z), over = y - SHEER.RISE, out = {};
  if (d > 0 && over > 0) out.low = (HALF + 30) * over / d < SHEER.RISE - 24;
  if (d < 0 && over < 0) { out.back = 22 * -d < 20 * -over; out.front = 22 * -d < 5 * -over; }
  return out;
}
