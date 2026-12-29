/* ============================================================
   GROW — the pieces every plant is put together from
   Cards of leaf cut out of the one atlas, tubes of bark swept along a
   path, and the three ways of filling a crown. What each tree is made of
   them is in flora.js and wilds.js.
   ============================================================ */

import { onAtlas } from './textures.js';

const THREE = window.THREE;

/** Deterministic noise, so a species always grows the same way. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- geometry helpers ---------- */
export function toNonIndexed(g) {
  if (!g.index) return g;
  const out = g.toNonIndexed();
  out.userData = g.userData;
  return out;
}

export function paint(g, hex) {
  const n = g.attributes.position.count;
  const c = new THREE.Color(hex);
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

export function mergeGeos(list, living = false) {
  const geos = list.map(toNonIndexed);
  let total = 0;
  for (const g of geos) total += g.attributes.position.count;
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const col = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  // for a tree: which leaf this is, 0 to 1, or -1 for wood; and whether it is fruit
  const leaf = living && new Float32Array(total * 2).fill(-1), dice = rng(0x1eaf);
  let o = 0;
  for (const g of geos) {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.color) col.set(g.attributes.color.array, o * 3);
    else col.fill(1, o * 3, (o + n) * 3);
    // anything that brought no place on the atlas of its own is solid stuff
    if (g.userData.atlas) uv.set(g.attributes.uv.array, o * 2);
    else for (let i = o; i < o + n; i++) { uv[i * 2] = PLAIN[0]; uv[i * 2 + 1] = PLAIN[1]; }
    if (living && g.userData.leafy) {
      const which = dice();
      for (let i = o; i < o + n; i++) { leaf[i * 2] = which; leaf[i * 2 + 1] = g.userData.fruit ? 1 : 0; }
    }
    o += n;
  }
  const out = new THREE.BufferGeometry();
  if (living) out.setAttribute('leaf', new THREE.BufferAttribute(leaf, 2));
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  return out;
}

/* Bark is solid all over, so the middle of it does for anything that is
   not a leaf at all. */
const PLAIN = onAtlas('bark', 0.5, 0.5);

/* Turn the hard edges off a solid whose corners are duplicated per face:
   find the corners that are the same corner and give them one normal.
   `crease` keeps that much of the flat face, for stone. */
export function soften(g, crease = 0) {
  if (g.index) g = g.toNonIndexed();
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, sum = new Map(), keys = [];
  for (let i = 0; i < p.count; i++) {
    const k = Math.round(p.getX(i) * 1e4) + ',' + Math.round(p.getY(i) * 1e4) + ',' + Math.round(p.getZ(i) * 1e4);
    keys.push(k);
    let a = sum.get(k);
    if (!a) sum.set(k, a = [0, 0, 0]);
    a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i);
  }
  for (let i = 0; i < p.count; i++) {
    const a = sum.get(keys[i]), l = Math.hypot(a[0], a[1], a[2]) || 1, w = 1 - crease;
    const x = a[0] / l * w + n.getX(i) * crease, y = a[1] / l * w + n.getY(i) * crease, z = a[2] / l * w + n.getZ(i) * crease;
    const m = Math.hypot(x, y, z) || 1;
    n.setXYZ(i, x / m, y / m, z / m);
  }
  return g;
}

/* One card of foliage: a picture of a spray of leaves on a bent sheet. The
   outline comes from the picture, so it is ragged at the size of a leaf
   for the price of two triangles. `along` runs from the twig outward. */
export function card(q, w, l, at, along, side, sag = 0, segs = 1) {
  const pos = [], uv = [], idx = [];
  for (let s = 0; s <= segs; s++) {
    const t = s / segs, drop = sag * t * t * l;
    for (const e of [-0.5, 0.5]) {
      pos.push(at[0] + along[0] * l * t + side[0] * w * e,
        at[1] + along[1] * l * t + side[1] * w * e - drop,
        at[2] + along[2] * l * t + side[2] * w * e);
      uv.push(...onAtlas(q, e + 0.5, t));
    }
    if (s > 0) { const k = s * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.userData.atlas = true;
  g.userData.leafy = true;
  return g;
}

export const unit = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** A card facing any way at all, centred on `at`. */
export function looseCard(rnd, q, size, at) {
  const a = rnd() * Math.PI * 2, y = rnd() * 1.5 - 0.6;
  const along = unit([Math.cos(a), y, Math.sin(a)]);
  const side = unit(cross(along, [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]));
  return card(q, size, size,
    [at[0] - along[0] * size / 2, at[1] - along[1] * size / 2, at[2] - along[2] * size / 2], along, side);
}

/* Light a crown as one round mass rather than as the hundred flat cards it
   is made of: every corner faces away from the middle, and the middle and
   the underside are dark because the rest of the tree is in the way. */
export function roundOff(parts, centre, reach, deep = 0.42) {
  const c = new THREE.Color();
  for (const g of parts) {
    if (!g.userData.leafy) continue;
    const p = g.attributes.position, nor = [], col = [];
    c.setHex(g.userData.hex);
    for (let i = 0; i < p.count; i++) {
      const v = [(p.getX(i) - centre[0]) / reach[0], (p.getY(i) - centre[1]) / reach[1], (p.getZ(i) - centre[2]) / reach[0]];
      const out = Math.min(1, Math.hypot(v[0], v[1], v[2]));
      let n = unit([v[0], v[1] + 0.25, v[2]]), lobe = 1;
      const h = g.userData.heart;
      if (h) {
        // a big crown is a heap of smaller ones, each with its own light side
        const m = unit([p.getX(i) - h[0], p.getY(i) - h[1], p.getZ(i) - h[2]]);
        n = unit([n[0] + m[0] * 0.8, n[1] + m[1] * 0.8, n[2] + m[2] * 0.8]);
        lobe = 0.86 + 0.20 * m[1];
      }
      nor.push(n[0], n[1], n[2]);
      const k = lobe * g.userData.tone * (deep + (1 - deep) * out * out) * (0.80 + 0.20 * Math.max(-1, Math.min(1, v[1])));
      col.push(c.r * k, c.g * k, c.b * k);
    }
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  }
}
export function crownOf(parts) {
  const box = new THREE.Box3(), v = new THREE.Vector3();
  for (const g of parts) if (g.userData.leafy) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) box.expandByPoint(v.fromBufferAttribute(p, i));
  }
  const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
  // the middle of the mass is low: a crown is a dome, not a ball
  return [[c.x, c.y - s.y * 0.14, c.z], [(s.x + s.z) / 4, s.y * 0.60]];
}

/* One limb: a tapered tube swept along a curving axis. Branches bend
   as they rise — a straight limb is the other thing that gives away a
   generated tree. */
export function limbGeo(len, r0, r1, sides, bend, segs = 4) {
  const pos = [], idx = [], nor = [], uv = [], ring = sides + 1;     // one more, to close the bark
  let px = 0, py = 0, pz = 0;
  let ax = bend.x, ay = 1, az = bend.z;
  for (let s = 0; s <= segs; s++) {
    const t = s / segs;
    const r = r0 + (r1 - r0) * t;
    // the axis curves a little more with every segment
    const cx = ax * t * t, cz = az * t * t;
    const dirLen = Math.hypot(cx, 1, cz);
    const ux = cx / dirLen, uy = 1 / dirLen, uz = cz / dirLen;
    /* A frame square to the axis. The axis is exactly vertical at the
       base of every limb (the bend grows as t²), so -uz and ux are
       both zero there and this frame collapses — which made the first
       ring a single point and every branch a spike tapering to
       nothing. Fall back to a fixed frame when there is no lean to
       take one from. */
    let sx = -uz, sy = 0, sz = ux;
    let sl = Math.hypot(sx, sz);
    if (sl < 1e-5) { sx = 1; sz = 0; sl = 1; }
    sx /= sl; sz /= sl;
    const tx = uy * sz - uz * sy, ty = uz * sx - ux * sz, tz = ux * sy - uy * sx;
    const bx = px + cx * len * 0.5, by = py + t * len, bz = pz + cz * len * 0.5;
    for (let k = 0; k < ring; k++) {
      const a = k / sides * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const nx = sx * ca + tx * sa, ny = sy * ca + ty * sa, nz = sz * ca + tz * sa;
      pos.push(bx + nx * r, by + ny * r, bz + nz * r);
      nor.push(nx, ny, nz);
      uv.push(...onAtlas('bark', k / sides, t));
    }
    if (s > 0) {
      const b0 = (s - 1) * ring, b1 = s * ring;
      for (let k = 0; k < sides; k++) {
        const n = k + 1;
        idx.push(b0 + k, b1 + k, b0 + n, b0 + n, b1 + k, b1 + n);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.userData.atlas = true;
  // where the limb ends, so the caller can hang the next one off it
  const tipX = ax * len * 0.5, tipZ = az * len * 0.5;
  g.userData.tip = [tipX, len, tipZ];
  g.userData.dir = [ax, 1, az];
  return g;
}

/* A limb through given points: for anything that does not go more or less
   straight up. The bark runs up and back down the atlas from ring to ring,
   so a long trunk is not wearing one stretched copy of it. */
export function tube(pts, r0, r1, sides, hex, bark = 'bark') {
  const pos = [], nor = [], uv = [], idx = [], n = pts.length - 1, ring = sides + 1;
  const whole = unit([pts[n][0] - pts[0][0], pts[n][1] - pts[0][1], pts[n][2] - pts[0][2]]);
  const ref = Math.abs(whole[1]) > 0.7 ? [1, 0, 0] : [0, 1, 0];
  for (let s = 0; s <= n; s++) {
    const a = pts[Math.max(0, s - 1)], b = pts[Math.min(n, s + 1)], r = r0 + (r1 - r0) * s / n;
    const dir = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    const u = unit(cross(dir, ref)), v = cross(dir, u);
    for (let k = 0; k < ring; k++) {
      const t = k / sides * Math.PI * 2, c = Math.cos(t), d = Math.sin(t);
      const m = [u[0] * c + v[0] * d, u[1] * c + v[1] * d, u[2] * c + v[2] * d];
      pos.push(pts[s][0] + m[0] * r, pts[s][1] + m[1] * r, pts[s][2] + m[2] * r);
      nor.push(...m);
      uv.push(...onAtlas(bark, k / sides, s % 2));
    }
    if (s) for (let k = 0; k < sides; k++) {
      const p = (s - 1) * ring + k, q = p + ring;
      idx.push(p, p + 1, q, p + 1, q + 1, q);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.userData.atlas = true;
  return paint(g, hex);
}

/** Points from a to b, bowed by `sag` in the middle and knocked about a bit. */
export function limbPath(a, b, sag, n, rnd, jog = 0) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, w = 4 * t * (1 - t), j = i && i < n ? jog : 0;
    out.push([a[0] + (b[0] - a[0]) * t + (rnd() - 0.5) * j,
      a[1] + (b[1] - a[1]) * t - sag * w, a[2] + (b[2] - a[2]) * t + (rnd() - 0.5) * j]);
  }
  return out;
}
export const along = (path, y) => {        // where a trunk is at a given height
  for (let i = 1; i < path.length; i++) if (path[i][1] >= y) {
    const a = path[i - 1], b = path[i], t = Math.max(0, (y - a[1]) / (b[1] - a[1]));
    return [a[0] + (b[0] - a[0]) * t, y, a[2] + (b[2] - a[2]) * t];
  }
  return path[path.length - 1];
};

/* What makes one tree not another is where the leaves are, seen from far
   enough off that no leaf can be made out. So a species is an outline first:
   `shape(t)` is how wide the crown is from its bottom (0) to its top (1),
   and it is filled with clumps, each on a bough that comes off the trunk at
   the angle that kind of tree grows them (`rise`: metres the bough climbs on
   its way out, negative for one that hangs).

   The far tree is the same call with `far` set: the same clumps from the
   same dice, in fewer and bigger cards, with the small wood left off. */
export function crown(parts, far, cfg) {
  const { seed, trunk, lo, hi, shape, clumps, cards, size, q = 'leaf', hexes, rise = 1, inner = 0.55,
    bough = 0.09, bark = 'bark', barkHex, lay = 'loose', drop = 0.2, squash = 0.7 } = cfg;
  for (let i = 0; i < clumps; i++) {
    const rnd = rng(seed + i * 7919);
    const t = (i + 0.5) / clumps, y = lo + (hi - lo) * t;
    // the golden angle, so no two clumps in a row share a side
    const a = i * 2.39996 + rnd() * 0.5, r = shape(t) * (inner + (1 - inner) * Math.sqrt(rnd()));
    const stem = along(trunk, Math.max(lo * 0.72, y - rise));
    const at = [stem[0] + Math.cos(a) * r, y + (rnd() - 0.5) * 0.4, stem[2] + Math.sin(a) * r];
    if (bough && r > 0.5 && (!far || i % 2 === 0)) {
      parts.push(tube(limbPath(stem, at, rise > 0 ? r * 0.10 : -r * 0.12, far ? 1 : 2, rnd, 0.12),
        bough, bough * 0.35, 3, barkHex, bark));
    }
    const n = far ? Math.max(1, Math.round(cards * 0.4)) : cards, big = size * (far ? 1.34 : 1);
    const hex = hexes[(rnd() * hexes.length) | 0], tone = 0.86 + rnd() * 0.26;
    for (let k = 0; k < n; k++) {
      const s = big * (0.82 + rnd() * 0.36), j = s * 0.42;
      let g;
      if (lay === 'loose') {
        g = looseCard(rnd, q, s, [at[0] + (rnd() - 0.5) * j * 2, at[1] + (rnd() - 0.5) * j * 2 * squash, at[2] + (rnd() - 0.5) * j * 2]);
      } else {
        // 'flat' lies out along the bough; 'hang' falls from it; 'up' stands
        const b = a + (rnd() - 0.5) * (lay === 'flat' ? 1.6 : 6.3), out = [Math.cos(b), 0, Math.sin(b)];
        const dir = lay === 'flat' ? unit([out[0], 0.18 - rnd() * 0.3, out[2]])
          : lay === 'hang' ? unit([out[0] * 0.10, -1, out[2] * 0.10]) : unit([out[0] * 0.32, 1, out[2] * 0.32]);
        const flat = [-out[2], lay === 'flat' ? (rnd() - 0.5) * 0.9 : 0, out[0]];
        const len = lay === 'hang' ? cfg.fall * (0.55 + rnd() * 0.65) * Math.min(1, (at[1] - 0.5) / cfg.fall) : s;
        const root = lay === 'flat' ? [at[0] - out[0] * s * 0.5, at[1], at[2] - out[2] * s * 0.5]
          : lay === 'hang' ? [at[0] + out[0] * s * 0.35, at[1] + 0.25, at[2] + out[2] * s * 0.35]
            : [at[0], at[1] - s * 0.5, at[2]];
        g = card(q, s, len, root, dir, unit(flat), lay === 'hang' ? 0 : drop, lay === 'flat' && !far ? 2 : 1);
      }
      g.userData.fruit = cfg.fruit;
      g.userData.hex = hex; g.userData.tone = tone * (0.94 + rnd() * 0.12); g.userData.heart = at;
      parts.push(g);
    }
  }
}
export const treeOf = (parts, deep) => { const [c, r] = crownOf(parts); roundOff(parts, c, r, deep); return mergeGeos(parts, true); };

/* A conifer: one leader and tiers of boughs off it, long and level low
   down, short and lifted toward the top. */
export function tiered({ far, seed, tall, tiers, boughs, wide, from, reach, lift, cross2, bark, hexes, q = 'needle', deep = 0.4, girth = tall * 0.026, dress }) {
  const parts = [], rnd = rng(seed), sides = far ? 4 : 7;
  parts.push(tube([[0, dress ? -1.4 : -0.3, 0], [0.05, tall * 0.33, 0], [0, tall * 0.66, 0.04], [0, tall, 0]], girth, 0.025, sides, bark));
  if (dress) dress(parts, rnd);
  const add = (g, hex, tone) => { g.userData.hex = hex; g.userData.tone = tone; parts.push(g); };
  for (let w = 0; w < tiers; w++) {
    const t = w / (tiers - 1), y = from + (1 - (1 - t) ** 1.25) * (tall - from - 0.35);     // closer together as they get shorter
    const span = reach * (1 - t) ** 0.85 + 0.42, n = Math.max(3, Math.round(boughs * (1 - t * 0.45)));
    for (let i = 0; i < n; i++) {
      const a = (i + (w % 2) * 0.5 + (rnd() - 0.5) * 0.4) / n * Math.PI * 2;
      const l = span * (0.78 + rnd() * 0.42), up = lift[0] + t * (lift[1] - lift[0]);
      const dir = unit([Math.cos(a), up, Math.sin(a)]);
      const side = unit([-Math.sin(a), rnd() * 0.5 - 0.25, Math.cos(a)]);
      const hex = hexes[(rnd() * hexes.length) | 0], tone = 0.84 + rnd() * 0.32;
      add(card(q, l * wide, l, [0, y, 0], dir, side, 0.22, far ? 1 : 2), hex, tone);
      // a second sheet on edge, so a bough seen from its own level is not a line
      if (cross2) add(card(q, l * 0.62, l, [0, y, 0], dir, unit(cross(dir, side)), 0.22, 1), hex, tone);
    }
  }
  // the leader is dressed to its tip, or the tree ends in a bare stick
  for (let i = 0; i < 2; i++) add(card(q, 0.5, 1.0, [0, tall - 0.6, 0], [0, 1, 0], i ? [1, 0, 0] : [0, 0, 1]), hexes[0], 0.9);
  roundOff(parts, [0, from + 0.6, 0], [reach + 0.1, (tall - from) * 0.78], deep);
  return mergeGeos(parts, true);
}
