/* ============================================================
   SOLIDS — what a body or a lens cannot be inside

   Two answers to one question. `Hull` is the triangles themselves,
   filed by the square metre they stand on, so "is anything here?" and
   "what does this line meet first?" are exact and cost a few dozen
   triangles instead of a hundred thousand. The camera asks it. Boxes
   are what people are stopped by: smooth to slide along, and there is
   no corner of a window sill to snag on.

   Nothing here knows about three, so the checks can run it.
   ============================================================ */

/* ------------------------------------------------------------
   Triangles
   ------------------------------------------------------------ */

/** Squared distance from a point to a triangle at `i` in the flat list T. */
function toTriangle(T, i, px, py, pz) {
  const ax = T[i], ay = T[i + 1], az = T[i + 2];
  const abx = T[i + 3] - ax, aby = T[i + 4] - ay, abz = T[i + 5] - az;
  const acx = T[i + 6] - ax, acy = T[i + 7] - ay, acz = T[i + 8] - az;
  const apx = px - ax, apy = py - ay, apz = pz - az;
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  let v = 0, w = 0;
  if (!(d1 <= 0 && d2 <= 0)) {
    const ab = abx * abx + aby * aby + abz * abz, ac = acx * acx + acy * acy + acz * acz;
    const bc = abx * acx + aby * acy + abz * acz;
    const d3 = d1 - ab, d4 = d2 - bc, d5 = d1 - bc, d6 = d2 - ac;
    const vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4;
    if (d3 >= 0 && d4 <= d3) v = 1;
    else if (d6 >= 0 && d5 <= d6) w = 1;
    else if (vc <= 0 && d1 >= 0 && d3 <= 0) v = d1 / (d1 - d3);
    else if (vb <= 0 && d2 >= 0 && d6 <= 0) w = d2 / (d2 - d6);
    else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); v = 1 - w; }
    else { const k = 1 / (va + vb + vc); v = vb * k; w = vc * k; }
  }
  const x = apx - abx * v - acx * w, y = apy - aby * v - acy * w, z = apz - abz * v - acz * w;
  return x * x + y * y + z * z;
}

/** How far along (0 to `far`) a line meets a triangle, or Infinity. */
function alongTriangle(T, i, o, d, far) {
  const e1x = T[i + 3] - T[i], e1y = T[i + 4] - T[i + 1], e1z = T[i + 5] - T[i + 2];
  const e2x = T[i + 6] - T[i], e2y = T[i + 7] - T[i + 1], e2z = T[i + 8] - T[i + 2];
  const px = d.y * e2z - d.z * e2y, py = d.z * e2x - d.x * e2z, pz = d.x * e2y - d.y * e2x;
  const det = e1x * px + e1y * py + e1z * pz;
  if (Math.abs(det) < 1e-9) return Infinity;
  const tx = o.x - T[i], ty = o.y - T[i + 1], tz = o.z - T[i + 2];
  const u = (tx * px + ty * py + tz * pz) / det;
  if (u < 0 || u > 1) return Infinity;
  const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
  const v = (d.x * qx + d.y * qy + d.z * qz) / det;
  if (v < 0 || u + v > 1) return Infinity;
  const t = (e2x * qx + e2y * qy + e2z * qz) / det;
  return t >= 0 && t <= far ? t : Infinity;
}

const WALL = 0.5;      // m²: smaller than this is a post or a pot, and you can see past it

export class Hull {
  /** T is nine numbers to a triangle, in the world. */
  constructor(T, cell = 1) {
    const n = T.length / 9;
    this.T = T; this.cell = cell; this.n = n;
    this.big = new Uint8Array(n);
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < T.length; i += 3) {
      if (T[i] < x0) x0 = T[i]; if (T[i] > x1) x1 = T[i];
      if (T[i + 1] < y0) y0 = T[i + 1]; if (T[i + 1] > y1) y1 = T[i + 1];
      if (T[i + 2] < z0) z0 = T[i + 2]; if (T[i + 2] > z1) z1 = T[i + 2];
    }
    if (!n) x0 = z0 = y0 = x1 = z1 = y1 = 0;
    this.x0 = x0; this.z0 = z0; this.x1 = x1; this.z1 = z1; this.y0 = y0; this.y1 = y1;
    const W = this.W = Math.floor((x1 - x0) / cell) + 1, H = this.H = Math.floor((z1 - z0) / cell) + 1;
    /* Counted, then filed: one flat list, and where each square's part of
       it begins. */
    const at = this.at = new Uint32Array(W * H + 1);
    const each = fn => {
      for (let k = 0; k < n; k++) {
        const i = k * 9;
        const a = Math.floor((Math.min(T[i], T[i + 3], T[i + 6]) - x0) / cell), b = Math.floor((Math.max(T[i], T[i + 3], T[i + 6]) - x0) / cell);
        const c = Math.floor((Math.min(T[i + 2], T[i + 5], T[i + 8]) - z0) / cell), d = Math.floor((Math.max(T[i + 2], T[i + 5], T[i + 8]) - z0) / cell);
        for (let q = c; q <= d; q++) for (let p = a; p <= b; p++) fn(q * W + p, k);
      }
    };
    each(s => { at[s + 1]++; });
    for (let s = 0; s < W * H; s++) at[s + 1] += at[s];
    const next = at.slice(), list = this.list = new Uint32Array(at[W * H]);
    each((s, k) => { list[next[s]++] = k; });
    for (let k = 0; k < n; k++) {
      const i = k * 9, ux = T[i + 3] - T[i], uy = T[i + 4] - T[i + 1], uz = T[i + 5] - T[i + 2];
      const vx = T[i + 6] - T[i], vy = T[i + 7] - T[i + 1], vz = T[i + 8] - T[i + 2];
      if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2 > WALL) this.big[k] = 1;
    }
  }

  /** Take out every triangle standing wholly inside one of these boxes, since
      what it belonged to has been broken. They are folded up far below the
      world, where no line or ball meets them. Returns what `restore` needs
      to put them back. */
  remove(boxes, slack = 0.3) {
    const { T } = this, was = [];
    const within = (i, b, c, s) => {
      const dx = T[i] - b.x, dz = T[i + 2] - b.z;
      return T[i + 1] > b.lo - slack && T[i + 1] < b.hi + slack
        && Math.abs(dx * c - dz * s) < b.hw + slack && Math.abs(dx * s + dz * c) < b.hd + slack;
    };
    for (const b of boxes) {
      const c = Math.cos(b.rot), s = Math.sin(b.rot), far = b.hw + b.hd + slack * 2;
      const col = (v, lo, n) => Math.max(0, Math.min(n - 1, Math.floor((v - lo) / this.cell)));
      for (let q = col(b.z - far, this.z0, this.H); q <= col(b.z + far, this.z0, this.H); q++) {
        for (let p = col(b.x - far, this.x0, this.W); p <= col(b.x + far, this.x0, this.W); p++) {
          const at = q * this.W + p;
          for (let e = this.at[at]; e < this.at[at + 1]; e++) {
            const i = this.list[e] * 9;         // one already folded up is not within anything
            if (!within(i, b, c, s) || !within(i + 3, b, c, s) || !within(i + 6, b, c, s)) continue;
            was.push([i, T.slice(i, i + 9)]);
            T.fill(-1e6, i, i + 9);
          }
        }
      }
    }
    return was;
  }
  restore(was) { for (const [i, t] of was) this.T.set(t, i); }

  /** Is anything within `r` of this point? */
  touch(x, y, z, r) {
    const { T, cell, W, H } = this;
    if (x + r < this.x0 || x - r > this.x1 || z + r < this.z0 || z - r > this.z1 || y - r > this.y1 || y + r < this.y0) return false;
    const a = Math.max(0, Math.floor((x - r - this.x0) / cell)), b = Math.min(W - 1, Math.floor((x + r - this.x0) / cell));
    const c = Math.max(0, Math.floor((z - r - this.z0) / cell)), d = Math.min(H - 1, Math.floor((z + r - this.z0) / cell));
    for (let q = c; q <= d; q++) for (let p = a; p <= b; p++) {
      const s = q * W + p;
      for (let e = this.at[s]; e < this.at[s + 1]; e++) {
        const i = this.list[e] * 9;
        if (T[i + 1] > y + r && T[i + 4] > y + r && T[i + 7] > y + r) continue;
        if (T[i + 1] < y - r && T[i + 4] < y - r && T[i + 7] < y - r) continue;
        if (toTriangle(T, i, x, y, z) < r * r) return true;
      }
    }
    return false;
  }

  /** How far a line from `o` along the unit vector `d` runs before it meets
      something you could not see past; `far` if it meets nothing. */
  cast(o, d, far) {
    const { cell, W, H } = this;
    // the part of the line that is over the plan at all
    let t0 = 0, t1 = far;
    for (const [p, v, lo, hi] of [[o.x, d.x, this.x0, this.x1], [o.z, d.z, this.z0, this.z1]]) {
      if (Math.abs(v) < 1e-9) { if (p < lo || p > hi) return far; continue; }
      const a = (lo - p) / v, b = (hi - p) / v;
      t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
    }
    if (t0 > t1) return far;
    let i = Math.min(W - 1, Math.max(0, Math.floor((o.x + d.x * t0 - this.x0) / cell)));
    let j = Math.min(H - 1, Math.max(0, Math.floor((o.z + d.z * t0 - this.z0) / cell)));
    const si = d.x > 0 ? 1 : -1, sj = d.z > 0 ? 1 : -1;
    const ti = Math.abs(d.x) < 1e-9 ? Infinity : cell / Math.abs(d.x), tj = Math.abs(d.z) < 1e-9 ? Infinity : cell / Math.abs(d.z);
    let ni = ti === Infinity ? Infinity : (this.x0 + (i + (si > 0 ? 1 : 0)) * cell - o.x) / d.x;
    let nj = tj === Infinity ? Infinity : (this.z0 + (j + (sj > 0 ? 1 : 0)) * cell - o.z) / d.z;
    let best = far;
    while (i >= 0 && j >= 0 && i < W && j < H) {
      const s = j * W + i;
      for (let e = this.at[s]; e < this.at[s + 1]; e++) {
        const k = this.list[e];
        if (this.big[k]) best = Math.min(best, alongTriangle(this.T, k * 9, o, d, best));
      }
      const out = Math.min(ni, nj);
      if (out > best || out > t1) break;
      if (ni < nj) { i += si; ni += ti; } else { j += sj; nj += tj; }
    }
    return best;
  }

  /** The highest thing under (x, z) between `lo` and `hi`, or -Infinity. */
  top(x, z, lo, hi) {
    const { T, cell, W, H } = this, i = Math.floor((x - this.x0) / cell), j = Math.floor((z - this.z0) / cell);
    let best = -Infinity;
    if (i < 0 || j < 0 || i >= W || j >= H) return best;
    const s = j * W + i;
    for (let e = this.at[s]; e < this.at[s + 1]; e++) {
      const k = this.list[e] * 9;
      const ax = T[k], az = T[k + 2], bx = T[k + 3] - ax, bz = T[k + 5] - az, cx = T[k + 6] - ax, cz = T[k + 8] - az;
      const det = bx * cz - bz * cx;
      if (Math.abs(det) < 1e-9) continue;
      const u = ((x - ax) * cz - (z - az) * cx) / det, v = (bx * (z - az) - bz * (x - ax)) / det;
      if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
      const y = T[k + 1] + (T[k + 4] - T[k + 1]) * u + (T[k + 7] - T[k + 1]) * v;
      if (y > best && y >= lo && y <= hi) best = y;
    }
    return best;
  }
}

/* ------------------------------------------------------------
   Boxes: {x, z, hw, hd, rot, lo, hi}, turned as `rotation.y = rot`
   ------------------------------------------------------------ */

/* Put down exactly on the edge of a thing, half the time he is a hair inside
   it by the arithmetic. That is touching, and is not to be pushed again: it
   was, for ever, and whoever asked was told there was no room there. */
const TOUCH = 1e-7;

/** Push a circle out of one box whose middle is at (bx, bz). Writes the
    place into `at` and says whether it had to. */
export function pushFromBox(b, bx, bz, r, at) {
  const dx = at[0] - bx, dz = at[1] - bz, far = b.hw + b.hd + r;
  if (Math.abs(dx) > far || Math.abs(dz) > far) return false;
  // into the box's own frame: the inverse of rotation.y = rot
  const c = Math.cos(b.rot), s = Math.sin(b.rot);
  let lx = dx * c - dz * s, lz = dx * s + dz * c;
  const ox = Math.abs(lx) - b.hw, oz = Math.abs(lz) - b.hd;
  if (ox >= r - TOUCH || oz >= r - TOUCH) return false;
  if (ox > 0 && oz > 0) {                       // off a corner, and round it
    const d = Math.hypot(ox, oz);
    if (d >= r - TOUCH) return false;
    lx = Math.sign(lx) * (b.hw + ox / d * r); lz = Math.sign(lz) * (b.hd + oz / d * r);
  } else if (ox > oz) lx = (lx < 0 ? -1 : 1) * (b.hw + r);
  else lz = (lz < 0 ? -1 : 1) * (b.hd + r);
  at[0] = bx + lx * c + lz * s; at[1] = bz + lz * c - lx * s;
  return true;
}

/** Push a circle at `at` out of a round thing. */
export function pushFromRound(x, z, r, at) {
  const dx = at[0] - x, dz = at[1] - z, d = Math.hypot(dx, dz);
  if (d >= r - TOUCH) return false;
  if (d < 1e-4) { at[0] = x + r; return true; }
  at[0] = x + dx / d * r; at[1] = z + dz / d * r;
  return true;
}

/* ------------------------------------------------------------
   Going round
   ------------------------------------------------------------ */

const WIDEST = 100 * Math.PI / 180, SHY = 60 * Math.PI / 180, STEP = 5 * Math.PI / 180;

/** Which way to go, asked to go along the unit vector (dx, dz): the turn, in
    radians, that takes a circle of radius `r` past what is in its way, or 0
    if nothing is or nothing would.

    `rounds` are [x, z, radius] and `boxes` as above. The first `wild` rounds
    are trees and stones: seen `far` metres off, and gone round however square
    he meets them. The rest was built by somebody, and he may well mean to walk
    up to it, so it is left until `near` and only ever gone past at a slant.
    `side` (1, -1 or 0) is the way he is already going round, which is kept to
    unless the other is much shorter: halfway round is no time to change. */
export function wayRound(x, z, r, dx, dz, { rounds, boxes, wild, far, near, side }) {
  let first = Infinity, square = false;
  const blocked = (ux, uz, k, note) => {
    let hit = false;
    const meet = (d, isWild) => {
      if (d >= (isWild ? far : near) * k) return;
      hit = true;
      if (note && d < first) { first = d; square = isWild; }
    };
    for (let i = 0; i < rounds.length; i++) {
      const q = rounds[i], R = q[2] + r, ox = q[0] - x, oz = q[1] - z, along = ox * ux + oz * uz;
      if (along <= 0) continue;
      const D = ox * ox + oz * oz, off = D - along * along;
      if (D <= R * R) { if (along > 0.1 * Math.sqrt(D)) meet(0, i < wild); }   // against it: only in is no good
      else if (off < R * R) meet(along - Math.sqrt(R * R - off), i < wild);
      if (hit && !note) return true;
    }
    for (const b of boxes) {
      const c = Math.cos(b.rot), s = Math.sin(b.rot), px = x - b.x, pz = z - b.z;
      const lx = px * c - pz * s, lz = px * s + pz * c, vx = ux * c - uz * s, vz = ux * s + uz * c;
      const ex = b.hw + r, ez = b.hd + r, gx = Math.abs(lx) - ex, gz = Math.abs(lz) - ez;
      if (gx <= 0 && gz <= 0) {
        if ((gx > gz ? -Math.sign(lx) * vx : -Math.sign(lz) * vz) > 0.1) meet(0, false);
      } else {
        let t0 = 0, t1 = near * k;
        for (const [p, v, e] of [[lx, vx, ex], [lz, vz, ez]]) {
          if (Math.abs(v) < 1e-6) { if (Math.abs(p) >= e) t1 = -1; continue; }
          const a = (-e - p) / v, w = (e - p) / v;
          t0 = Math.max(t0, Math.min(a, w)); t1 = Math.min(t1, Math.max(a, w));
        }
        if (t0 < t1) meet(t0, false);
      }
      if (hit && !note) return true;
    }
    return hit;
  };
  const at = (a, k) => blocked(dx * Math.cos(a) + dz * Math.sin(a), dz * Math.cos(a) - dx * Math.sin(a), k);
  if (!blocked(dx, dz, 1, true)) return 0;
  const most = square ? WIDEST : SHY;
  // in a thicket nothing is clear for long, so then he looks less far
  for (const k of [1, 0.55, 0.25]) {
    if (k < 1 && !at(0, k)) return 0;
    let best = 0, cost = Infinity;
    for (const way of side < 0 ? [-1, 1] : [1, -1]) {
      for (let a = STEP; a <= most; a += STEP) {
        if (at(way * a, k)) continue;
        let lo = a - STEP, hi = a;
        for (let i = 0; i < 4; i++) { const m = (lo + hi) / 2; if (at(way * m, k)) lo = m; else hi = m; }
        const c = hi + (side && way !== side ? 0.7 : 0);
        if (c < cost) { cost = c; best = way * hi; }
        break;
      }
    }
    if (best) return best;
  }
  return 0;
}

/** How far (x, z) is from the side of a box, and the nearest place on it. */
export function nearestOn(b, x, z) {
  const c = Math.cos(b.rot), s = Math.sin(b.rot), dx = x - b.x, dz = z - b.z;
  const u = Math.max(-b.hw, Math.min(b.hw, dx * c - dz * s)), v = Math.max(-b.hd, Math.min(b.hd, dx * s + dz * c));
  const px = b.x + u * c + v * s, pz = b.z - u * s + v * c;
  return { x: px, z: pz, d: Math.hypot(px - x, pz - z) };
}
