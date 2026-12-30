/* ============================================================
   UNDER — the Underthing, built

   The plan is in `warren.js`. Here it is laid in stone: every room and
   passage from the inside only, since nobody sees the outside of a hole.
   The light is worked out once at each corner of each stone, as in the
   Archives: grey from the grates a long way up, and blue-green from the few
   small lamps somebody has hung where they are wanted. One of the five real
   lights is the lamp in his own hand.

   Nothing down here is hostile, and nothing turns any more.
   ============================================================ */

import { solid } from './look.js';
import { L } from './masonry.js';
import { Fine, Doors, oakLeaf, makeArchive, DEEP } from './archives.js';
import { makeShade } from './rooms.js';
import { recallUnder, underSpot } from './undermap.js';
import { makeAuri, poseEnemy } from './actors.js';
import { ROOMS, PASSAGES, TUNNELS, BLOCKED, STAIRS, FLIGHT, CRACKS, CANAL, BRIDGE, BANKS, FINDS, AURI_AT, START_IN, LADDER, LAST_DOOR, BACK_IN,
  TWELVE, LOW, THROUGH, BILLOW, side, roomAt, nameOf, underFloor, crackAt } from './warren.js';

const THREE = window.THREE;
const PI = Math.PI, TAU = PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const IRON = 0x5c5e66, RUST = 0x86502e, BRASS = 0xb08a4a, VERDIGRIS = 0x5f9a88, OLD_OAK = 0x6e5844, LEATHER = 0x4a3426;
const MOON = [0.62, 0.76, 1.0], GLASS = [0.46, 0.95, 0.86], WARM = [1.0, 0.72, 0.44];

/* What each kind of place is cut from: [walls, tint, floor, tint, roof]. */
const CUT = {
  pipes: [L.BRICK, 0xa59a8c, L.COBBLE, 0x8d877e, L.BRICK],
  halls: [L.ASHLAR, 0xb3aea6, L.FLAG, 0xa39d95, L.ASHLAR],
  canyon: [L.ASHLAR, 0xb9bcc0, L.FLAG, 0xb2b3b4, L.ASHLAR],
  leaves: [L.RUBBLE, 0xb0a898, L.FLAG, 0xa8a090, L.RUBBLE],
  home: [L.ASHLAR, 0xd0c6b4, L.FLAG, 0xc4b8a4, L.ASHLAR],
  water: [L.RUBBLE, 0x9ca39c, L.FLAG, 0x98a098, L.RUBBLE],
  props: [L.RUBBLE, 0xa89c8c, L.EARTH, 0x9a8c7a, L.RUBBLE],
  rubble: [L.RUBBLE, 0xb0a494, L.FLAG, 0xa0968a, L.RUBBLE],
  cracks: [L.ASHLAR, 0xaca8a2, L.FLAG, 0xa8a29a, L.ASHLAR],
  machines: [L.ASHLAR, 0x9c9a98, L.FLAG, 0x9a968f, L.ASHLAR],
  wind: [L.RUBBLE, 0xa8a094, L.EARTH, 0x9c9284, L.RUBBLE],
};

/** What reaches a place from every lamp near it, as red, green and blue. */
function shone(lamps, x, y, z, nx, ny, nz, out) {
  out[0] = out[1] = out[2] = 0;
  for (const q of lamps) {
    const dx = q.x - x, dy = q.y - y, dz = q.z - z, dd = dx * dx + dy * dy + dz * dz;
    if (dd > q.reach * q.reach) continue;
    const d = Math.sqrt(dd) || 1e-3, face = Math.max(0, (dx * nx + dy * ny + dz * nz) / d), k = 1 - d / q.reach;
    const e = q.power * (0.25 + 0.75 * face) * k * k / (q.far ? 1 : 0.35 + dd * 0.06);
    for (let i = 0; i < 3; i++) out[i] += e * q.tone[i];
  }
}

let SOFT = null;
function soft() {
  if (SOFT) return SOFT;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), f = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  f.addColorStop(0, 'rgba(255,255,255,.8)'); f.addColorStop(0.3, 'rgba(255,255,255,.22)'); f.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = f; x.fillRect(0, 0, 64, 64);
  return SOFT = new THREE.CanvasTexture(c);
}

/* ------------------------------------------------------------
   The building. `had` is what this file has found and given, `night` 0 to 1.
   ------------------------------------------------------------ */
export function makeUnder(had, night = 0) {
  const g = new THREE.Group(), m = new Fine(24);
  const bars = [], rounds = [], lamps = [], bulbs = [], shafts = [], shade = [];
  let s = 90210;
  const rnd = (a = 0, b = 1) => { s = s * 16807 % 2147483647; return a + (b - a) * s / 2147483647; };
  const block = (x, z, hw, hd, rot, lo, hi) => bars.push({ x, z, hw, hd, rot, lo, hi });
  const post = (x, z, r, lo, hi) => rounds.push([x, z, r, null, lo, hi]);
  /* The lens is stopped only by what is of some size, and stone is laid in
     small pieces: so the walls are given again, whole, for it alone. */
  const whole = [], mind = (a, b, c, d) => whole.push(...a, ...b, ...c, ...a, ...c, ...d);
  const under = (x, y, z, rx, rz = rx, yaw = 0) => shade.push([x, y, z, rx, rz, yaw]);

  /* ---- light ---- */
  const lamp = (x, y, z, power, reach, tone = GLASS, o = {}) => { lamps.push({ x, y, z, power, reach, tone, ...o }); if (!o.bare) bulbs.push([x, y, z, tone]); };
  /** One of her lamps: a drop of glass in a twist of wire. */
  const hung = (x, y, z, power = 0.9, reach = 9, wire = 0.5) => {
    m.as('fine', () => { m.box(x, y + 0.1 + wire / 2, z, 0.012, wire, 0.012, L.IRON, IRON, { skip: 'ud' }); m.turned(x, y + 0.07, z, [[0.05, 0], [0.02, 0.05]], 7, L.IRON, BRASS); });
    lamp(x, y, z, power, reach);
  };
  const day = 1 - night, sky = MOON.map((c, i) => c * (1 - day) + [1.0, 0.97, 0.88][i] * day);
  /** A grate a long way up, and what comes down from it. */
  const grating = (x, top, z, r, floor, power) => {
    m.as('trim', () => { for (let i = -2; i <= 2; i++) m.box(x + i * r * 0.36, top - 0.12, z, 0.07, 0.1, r * 2, L.IRON, IRON); m.box(x, top - 0.12, z, r * 2, 0.1, 0.07, L.IRON, IRON); });
    shafts.push({ x, z, top, floor, r });
    lamps.push({ x, y: top - 0.6, z, power: power * (0.8 + day * 0.5), reach: (top - floor) * 1.7, tone: sky, far: true, bare: true });
    lamps.push({ x, y: floor + 1.6, z, power: power * 0.35, reach: 7, tone: sky });
  };

  /* ---- walls, floors and roofs, from inside ---- */
  const topOf = q => q.h + q.rise, ARCH = 8;
  const arc = (q, i) => { const t = PI * i / ARCH; return [Math.cos(t) * q.w / 2, q.h + Math.sin(t) * q.rise]; };
  /** A wall from a to b, left to right as you look at it, with ways through:
      { t: metres from a, y, w, h, rise }. */
  const face = (a, b, y0, y1, ways, lay, tint, dim = 0.7) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len;
    const P = (t, y) => [a[0] + dx * t, y, a[1] + dz * t], tall = y1 - y0;
    const sh = y => dim + (1 - dim) * Math.min(1, (y - y0) / Math.min(tall, 3));
    const piece = (t0, t1, lo, hi) => {
      if (t1 - t0 < 0.01 || hi - lo < 0.01) return;
      mind(P(t0, lo), P(t1, lo), P(t1, hi), P(t0, hi));
      m.quad(P(t0, lo), P(t1, lo), P(t1, hi), P(t0, hi), lay, tint, { sh: [sh(lo), sh(lo), sh(hi), sh(hi)], u0: t0, v0: lo });
    };
    // and what is solid behind it, clear of the hole
    const stop = (t0, t1, lo, hi) => { if (t1 - t0 > 0.01) block(a[0] + dx * (t0 + t1) / 2 + dz * 0.4, a[1] + dz * (t0 + t1) / 2 - dx * 0.4, 0.4, (t1 - t0) / 2, Math.atan2(dx, dz), lo, hi); };
    let from = 0;
    for (const q of [...ways].sort((p, r) => p.t - r.t)) {
      const l = q.t - q.w / 2, r = q.t + q.w / 2, lid = q.y + topOf(q);
      piece(from, l, y0, y1); stop(from ? from : -0.4, l, y0 - 0.4, y1);
      piece(l, r, y0, q.y); if (q.y - y0 > 0.5) stop(l, r, y0 - 0.4, q.y);
      piece(l, r, lid, y1);
      if (q.rise) for (let i = 0; i < ARCH; i++) {
        const [p0, h0] = arc(q, i), [p1, h1] = arc(q, i + 1);
        m.quad(P(q.t + p1, q.y + h1), P(q.t + p0, q.y + h0), P(q.t + p0, lid), P(q.t + p1, lid), lay, tint, { u0: 0, v0: 0 });
      }
      // a course of dressed stone round it
      m.as('trim', () => { for (const e of [-1, 1]) { const c = P(q.t + e * (q.w / 2 + 0.1), q.y + q.h / 2); m.box(c[0], c[1], c[2], 0.2, q.h, 0.16, L.ASHLAR, 0xc4beb4, { yaw: Math.atan2(-dz, dx) }); } });
      from = r;
    }
    piece(from, len, y0, y1); stop(from ? from : -0.4, len + 0.4, y0 - 0.4, y1);
  };

  /* Every hole is where a passage says it is. */
  const holes = Object.fromEntries(Object.keys(ROOMS).map(k => [k, []]));
  for (const q of TUNNELS) {
    holes[q.a].push({ x: q.ax, z: q.az, nx: q.dx, nz: q.dz, y: q.y0, w: q.w, h: q.h, rise: q.rise });
    if (q.b) holes[q.b].push({ x: q.bx, z: q.bz, nx: -q.dx, nz: -q.dz, y: q.y1, w: q.w, h: q.h, rise: q.rise });
  }
  for (const [name, r] of Object.entries(ROOMS)) {
    const [lay, tint, ground, dirt, roof] = CUT[r.kind], top = r.y + r.high, n = r.of, bed = name === 'through' ? CANAL.y : name === 'vaults' ? LOW - 12 : r.y;
    const corner = [];
    for (let k = 0; k < 8; k += 8 / n) {
      const q = side(r, k), hw = n === 8 ? r.hx * Math.tan(PI / 8) : Math.abs(q.nx) > 0.5 ? r.hz : r.hx, rx = -q.nz, rz = q.nx;
      const a = [q.x - rx * hw, q.z - rz * hw], b = [q.x + rx * hw, q.z + rz * hw];
      const ways = holes[name].filter(h => h.nx * q.nx + h.nz * q.nz > 0.99).map(h => ({ ...h, t: (h.x - a[0]) * rx + (h.z - a[1]) * rz }));
      face(a, b, r.y, top, ways, lay, tint);
      corner.push(a);
    }
    if (bed === r.y) {
      if (n === 4) m.quad([r.x - r.hx, r.y, r.z + r.hz], [r.x + r.hx, r.y, r.z + r.hz], [r.x + r.hx, r.y, r.z - r.hz], [r.x - r.hx, r.y, r.z - r.hz], ground, dirt);
      else for (let i = 0; i < 8; i++) { const b = corner[i], a = corner[(i + 7) % 8]; m.quad([a[0], r.y, a[1]], [b[0], r.y, b[1]], [r.x, r.y, r.z], [r.x, r.y, r.z], ground, dirt, { sh: [0.72, 0.72, 1, 1], u0: 0, v0: 0 }); }
    }
    if (n === 4) m.quad([r.x - r.hx, top, r.z - r.hz], [r.x + r.hx, top, r.z - r.hz], [r.x + r.hx, top, r.z + r.hz], [r.x - r.hx, top, r.z + r.hz], roof, tint, { sh: 0.7 });
    else for (let i = 0; i < 8; i++) { const b = corner[i], a = corner[(i + 7) % 8], up = top + (r.high < 5 ? 0.7 : 0); m.quad([b[0], top, b[1]], [a[0], top, a[1]], [r.x, up, r.z], [r.x, up, r.z], roof, tint, { sh: 0.75, u0: 0, v0: 0 }); }
  }

  /** In a passage: `t` along, `u` across to the right, `y` up from its floor. */
  const inside = (q, t, u, y) => [q.ax + q.dx * t - q.dz * u, q.y0 + (q.y1 - q.y0) * t / q.len + y, q.az + q.dz * t + q.dx * u];
  for (const q of TUNNELS) {
    const [lay, tint, ground, dirt, roof] = CUT[q.kind], W = q.w / 2, len = q.len, P = (t, u, y) => inside(q, t, u, y), drop = q.y0 - q.y1;
    const flat = Math.abs(drop) < 0.3, lo = flat ? 0 : -0.35, opt = { sh: [0.7, 0.7, 1, 1] };
    m.quad(P(0, -W, lo), P(len, -W, lo), P(len, -W, q.h), P(0, -W, q.h), lay, tint, opt);
    m.quad(P(len, W, lo), P(0, W, lo), P(0, W, q.h), P(len, W, q.h), lay, tint, opt);
    for (const e of [-1, 1]) mind(P(0, e * W, lo), P(len, e * W, lo), P(len, e * W, q.h), P(0, e * W, q.h));
    const bow = q.rise ? [0, 2, 4, 6, 8].map(i => arc(q, i)) : [[W, q.h], [-W, q.h]];
    for (let i = 0; i + 1 < bow.length; i++) mind(P(0, ...bow[i]), P(0, ...bow[i + 1]), P(len, ...bow[i + 1]), P(len, ...bow[i]));
    if (q.rise) for (let i = 0, v = q.h; i < ARCH; i++) {
      const [u0, h0] = arc(q, i), [u1, h1] = arc(q, i + 1), step = Math.hypot(u1 - u0, h1 - h0);
      v += step;                                      // the courses run along it, and carry on from one strip to the next
      m.quad(P(0, u1, h1), P(len, u1, h1), P(len, u0, h0), P(0, u0, h0), roof, tint, { sh: 0.85, u0: 0, v0: -v });
    } else m.quad(P(0, W, q.h), P(0, -W, q.h), P(len, -W, q.h), P(len, W, q.h), roof, tint, { sh: 0.75 });
    const yaw = Math.atan2(q.dx, q.dz);
    if (flat) m.quad(P(0, -W, 0), P(0, W, 0), P(len, W, 0), P(len, -W, 0), ground, dirt, { sh: 0.95 });
    else {
      const n = Math.round(Math.abs(drop) / 0.18), run = len / n;
      for (let i = 0; i < n; i++) { const c = P(run * (i + 0.5), 0, 0); m.box(c[0], q.y0 - drop * (i + (drop > 0 ? 1 : 0)) / n - 0.25, c[2], q.w, 0.5, run, L.FLAG, dirt, { yaw, skip: 'dlr', head: i % 2 ? 1 : 0.94 }); }
    }
    for (const e of [-1, 1]) { const c = P(len / 2, e * (W + 0.4), 0); block(c[0], c[2], 0.4, len / 2, yaw, Math.min(q.y0, q.y1) - 0.6, Math.max(q.y0, q.y1) + topOf(q)); }
  }

  /* ---- things made of iron ---- */
  /** A pipe from a to b, round. */
  const pipe = (a, b, r, tint, n = 10) => {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), X = new THREE.Vector3(0, 1, 0);
    if (Math.abs(d.y) > 0.9) X.set(1, 0, 0);
    const Y = new THREE.Vector3().crossVectors(d, X).normalize(); X.crossVectors(Y, d);
    const at = i => { const t = TAU * i / n, c = Math.cos(t), k = Math.sin(t); return [X.x * c + Y.x * k, X.y * c + Y.y * k, X.z * c + Y.z * k]; };
    const on = (p, v) => [p[0] + v[0] * r, p[1] + v[1] * r, p[2] + v[2] * r];
    for (let i = 0; i < n; i++) { const u = at(i), v = at(i + 1); m.quad(on(a, u), on(a, v), on(b, v), on(b, u), L.IRON, tint, { n: [u, v, v, u], u0: 0, v0: 0 }); if (r > 0.3) { m.quad(on(a, v), on(a, u), a, a, L.IRON, tint, { sh: 0.6 }); m.quad(on(b, u), on(b, v), b, b, L.IRON, tint, { sh: 0.6 }); } }
  };
  const collar = (p, d, r, tint) => pipe([p[0] - d[0] * 0.09, p[1] - d[1] * 0.09, p[2] - d[2] * 0.09], [p[0] + d[0] * 0.09, p[1] + d[1] * 0.09, p[2] + d[2] * 0.09], r, tint);
  /** Pipes down one passage: [across, up, radius, tint]. Each comes out of the
      wall at one end and goes back into it at the other. */
  const plumb = (q, list) => {
    for (const [u, y, r, tint] of list) {
      const e = Math.sign(u), t0 = r + 0.12, t1 = q.len - r - 0.12, wall = e * (q.w / 2 + 0.05);
      m.as(r > 0.2 ? 'body' : 'trim', () => {
        const a = inside(q, t0, u, y), b = inside(q, t1, u, y);
        pipe(a, b, r, tint, r > 0.2 ? 12 : 7);
        for (const [t, p] of [[t0, a], [t1, b]]) { pipe(p, inside(q, t, wall, y), r, tint, r > 0.2 ? 12 : 7); m.turned(p[0], p[1] - r * 1.12, p[2], [[r * 0.3, 0], [r * 1.02, r * 0.5], [r * 1.12, r * 1.12], [r * 1.02, r * 1.75], [r * 0.3, r * 2.24]], 10, L.IRON, tint); }
      });
      if (r > 0.1) m.as('trim', () => { for (let t = 1.6; t < q.len - 1; t += 2.4) collar(inside(q, t, u, y), [q.dx, 0, q.dz], r * 1.16, tint); });
      if (y - r < 1.2 && r > 0.2) { const c = inside(q, q.len / 2, e * (q.w / 2 - (q.w / 2 - Math.abs(u) + r) / 2), 0); block(c[0], c[2], (q.w / 2 - Math.abs(u) + r) / 2, q.len / 2, Math.atan2(q.dx, q.dz), Math.min(q.y0, q.y1) - 0.4, Math.max(q.y0, q.y1) + y + r); }
    }
  };
  const way = (a, b) => PASSAGES.find(q => q.a === a && q.b === b);
  const BLACK = 0x4a4c54, COPPER = 0x9a5e3c;
  plumb(way('grate', 'fork'), [[-0.86, 1.9, 0.14, BLACK], [0.98, 1.75, 0.035, BRASS], [0.98, 1.60, 0.035, BRASS]]);
  plumb(way('fork', 'bend'), [[-0.98, 0.46, 0.42, BLACK], [-1.24, 1.35, 0.13, RUST], [1.28, 1.7, 0.04, BRASS], [1.28, 1.55, 0.03, BRASS], [1.1, 2.15, 0.16, BLACK]]);
  plumb(way('fork', 'valves'), [[0.86, 0.42, 0.38, BLACK], [-1.12, 1.6, 0.1, COPPER], [-1.2, 1.3, 0.035, BRASS]]);
  plumb(way('bend', 'stair1'), [[0.86, 0.42, 0.38, RUST], [-1.16, 1.75, 0.09, BLACK], [-1.22, 1.5, 0.03, BRASS]]);
  plumb(way('stair1', 'stair2'), [[1.0, 1.8, 0.14, BLACK], [-1.12, 1.5, 0.03, BRASS]]);

  /* Turned to any angle: o is the middle, and X, Y, Z its axes. */
  const set = (x, y, z, rx, ry, rz) => {
    const M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z), v = new THREE.Vector3();
    return (a, b, c) => v.set(a, b, c).applyMatrix4(M).toArray();
  };
  const slab = (P, x0, x1, y0, y1, z0, z1, lay, tint) => {
    for (const q of [[[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]],
      [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]],
      [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]]) m.quad(...q.map(p => P(...p)), lay, tint);
  };
  /** A flat ring about local z, from angle a0 to a1. */
  const hoop = (P, r0, r1, z0, z1, n, lay, tint, a0 = 0, a1 = TAU) => {
    const at = (r, i, z) => { const t = a0 + (a1 - a0) * i / n; return P(Math.cos(t) * r, Math.sin(t) * r, z); };
    for (let i = 0; i < n; i++) {
      m.quad(at(r0, i, z1), at(r1, i, z1), at(r1, i + 1, z1), at(r0, i + 1, z1), lay, tint);
      m.quad(at(r1, i, z0), at(r0, i, z0), at(r0, i + 1, z0), at(r1, i + 1, z0), lay, tint);
      m.quad(at(r1, i, z1), at(r1, i, z0), at(r1, i + 1, z0), at(r1, i + 1, z1), lay, tint);
      m.quad(at(r0, i, z0), at(r0, i, z1), at(r0, i + 1, z1), at(r0, i + 1, z0), lay, tint);
    }
  };
  /** A cog `R` across the teeth. `part` is how much of it there still is. */
  const cog = (P, R, thick, teeth, tint, part = 1) => {
    const t = thick / 2, a1 = TAU * part, n = Math.round(teeth * part);
    hoop(P, R * 0.70, R * 0.90, -t, t, n, L.IRON, tint, 0, a1);
    hoop(P, R * 0.08, R * 0.22, -t * 1.4, t * 1.4, 12, L.IRON, tint);
    for (let i = 0; i < n; i++) {
      const a = TAU * (i + 0.5) / teeth, c = Math.cos(a), k = Math.sin(a), w = R * TAU / teeth * 0.24;
      slab((x, y, z) => P(x * c - y * k, x * k + y * c, z), R * 0.89, R, -w, w, -t, t, L.IRON, tint);
    }
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.2; if (a > a1) continue; const c = Math.cos(a), k = Math.sin(a); slab((x, y, z) => P(x * c - y * k, x * k + y * c, z), R * 0.2, R * 0.72, -R * 0.05, R * 0.05, -t * 0.6, t * 0.6, L.IRON, tint); }
  };
  /** Fallen stone. */
  const heap = (x, y, z, r, h, n = 14, lay = L.RUBBLE, tint = 0xa09688, stop = true) => {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, TAU), d = r * Math.sqrt(rnd()), k = 1 - d / r, q = rnd(0.24, 0.62) * (0.7 + k * 0.6);
      m.box(x + Math.sin(a) * d, y + k * h * rnd(0.5, 0.95), z + Math.cos(a) * d, q * rnd(0.9, 1.6), q * rnd(0.6, 1), q * rnd(0.9, 1.4), lay, tint, { yaw: rnd(0, 3), tip: rnd(-0.5, 0.5), lean: rnd(-0.5, 0.5) });
    }
    if (stop) { m.turned(x, y - 0.05, z, [[r * 0.95, 0], [r * 0.62, h * 0.42], [r * 0.2, h * 0.8]], 9, lay, tint, { lid: lay, sh: 0.8 }); post(x, z, r * 0.8, y - 0.4, y + h * 0.8); }
    under(x, y, z, r * 1.3);
  };
  const beam = (a, b, w, tint = OLD_OAK) => {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d);
    m.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, w, w, l, L.BEAM, tint, { yaw: Math.atan2(d[0], d[2]), tip: -Math.asin(d[1] / l) });
  };

  /* ---- the grate, and the ladder under it ---- */
  grating(0, 7, 0, 1.0, 0, 1.0);
  m.as('trim', () => {
    for (const e of [-0.24, 0.24]) m.box(e, 3.4, 2.44, 0.05, 6.9, 0.05, L.IRON, IRON);
    for (let y = 0.35; y < 6.8; y += 0.34) m.box(0, y, 2.44, 0.48, 0.035, 0.035, L.IRON, IRON);
  });
  hung(0, 2.35, -17.4, 0.8, 9, 1.8); hung(-13.3, 2.3, -30.7, 0.7, 9, 1.8);
  // the valves: a great wheel on a pipe nobody has turned in a hundred years
  { const { x, z } = ROOMS.valves;
    pipe([x + 1.6, 0, z - 1.9], [x + 1.6, 4.4, z - 1.9], 0.5, BLACK, 14); post(x + 1.6, z - 1.9, 0.55, -0.4, 4.4);
    pipe([x - 0.6, 0, z - 2.1], [x - 0.6, 4.4, z - 2.1], 0.3, RUST, 12); post(x - 0.6, z - 2.1, 0.34, -0.4, 4.4);
    for (const y of [1.0, 2.6]) collar([x + 1.6, y, z - 1.9], [0, 1, 0], 0.62, BLACK);
    const P = set(x + 1.6, 1.8, z - 1.2, 0, 0, 0.3); m.as('trim', () => { hoop(P, 0.36, 0.44, -0.04, 0.04, 18, L.IRON, RUST); for (let i = 0; i < 3; i++) { const Q = set(x + 1.6, 1.8, z - 1.2, 0, 0, i * PI / 3); slab(Q, -0.38, 0.38, -0.03, 0.03, -0.03, 0.03, L.IRON, RUST); } pipe([x + 1.6, 1.8, z - 1.6], [x + 1.6, 1.8, z - 1.1], 0.06, BLACK, 7); });
    for (let i = 0; i < 6; i++) m.as('trim', () => pipe([x - 3.6, 2.4 + i * 0.16, z + 2.9 - i * 0.05], [x + 3.6, 2.4 + i * 0.16, z + 2.9 - i * 0.05], 0.04, i % 3 ? BRASS : COPPER, 7));
    hung(x, 2.5, z, 0.7, 8, 1.8); }

  /* ---- three iron stairs ---- */
  for (const c of STAIRS) m.at(c.x, 0, c.z, 0, () => {
    const R = FLIGHT.r, n = FLIGHT.steps, d = c.turn / n, rise = FLIGHT.drop / n, ring = (r, a, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
    const out = (r, a) => [c.x + Math.sin(a) * r, c.z + Math.cos(a) * r];
    const tread = (a, b, y) => {                       // seen from above it runs from b round to a
      const p = [ring(R, a, y), ring(R, b, y), ring(0.1, b, y), ring(0.1, a, y)], u = p.map(v => [v[0], y - 0.05, v[2]]);
      m.quad(p[0], p[1], p[2], p[3], L.IRON, IRON); m.quad(u[1], u[0], u[3], u[2], L.IRON, IRON, { sh: 0.6 });
      m.quad(u[0], u[1], p[1], p[0], L.IRON, IRON); m.quad(u[3], u[0], p[0], p[3], L.IRON, IRON); m.quad(u[1], u[2], p[2], p[1], L.IRON, IRON);
    };
    m.as('trim', () => {
      m.turned(0, c.y0, 0, [[0.11, 0], [0.11, FLIGHT.drop + 1.1], [0.16, FLIGHT.drop + 1.15], [0, FLIGHT.drop + 1.35]], 10, L.IRON, IRON);
      for (let i = 0; i < n; i++) {
        const b = c.top - d * i, a = b - d, y = c.y1 - rise * i, mid = (a + b) / 2, w = 2 * R * Math.tan(d / 2);
        tread(a, b, y - rise * 0.5);
        const [x, , z] = ring(R, mid, 0);
        m.box(x, y + 0.42, z, 0.025, 0.95, 0.025, L.IRON, IRON, { yaw: mid, skip: 'ud' });
        m.box(x, y + 0.9 - rise / 2, z, Math.hypot(w, rise) + 0.03, 0.05, 0.05, L.IRON, IRON, { yaw: mid, lean: Math.atan2(rise, w) });
        const [wx, wz] = out(R, mid);
        if (y - c.y0 > 0.75) block(wx, wz, w / 2 + 0.02, 0.05, mid, y - c.y0 < 2.2 ? c.y0 - 0.3 : y - 0.4, y + 1);
      }
      for (let i = 0; i < 4; i++) tread(c.top + FLIGHT.half * i / 2, c.top + FLIGHT.half * (i + 1) / 2, c.y1);
    });
    post(c.x, c.z, 0.14, c.y0 - 0.3, c.y1 + 1.3);
    // under the low half of it there is no room to stand
    { const a = c.top - c.turn * (1 - 2.0 / FLIGHT.drop), [x, z] = out(R / 2, a); block(x, z, R / 2, 0.05, a - PI / 2, c.y0 - 0.3, c.y0 + 1.6); }
    // the landing's far edge, and the bridge from the door
    { const a = c.at + FLIGHT.half, [x, z] = out(R / 2, a); block(x, z, R / 2, 0.05, a - PI / 2, c.y1 - 0.3, c.y1 + 1); m.as('trim', () => m.box(x - c.x, c.y1 + 0.9, z - c.z, R - 0.1, 0.05, 0.05, L.IRON, IRON, { yaw: a - PI / 2 })); }
    m.at(0, c.y1, 0, c.at, () => {
      const from = 1.0, len = c.out - from + 0.05, gone = c.out - R;
      m.box(0, -0.03, from + len / 2, 1.5, 0.06, len, L.IRON, IRON);
      m.as('trim', () => { for (const e of [-1, 1]) { m.box(e * 0.74, 0.9, R + gone / 2, 0.05, 0.05, gone + 0.2, L.IRON, IRON); for (const k of [0.15, 0.85]) m.box(e * 0.74, 0.45, R + gone * k, 0.03, 0.9, 0.03, L.IRON, IRON); } });
    });
    for (const e of [-1, 1]) {
      const [x, z] = out(R + (c.out - R) / 2, c.at), cx = Math.cos(c.at) * e, cz = -Math.sin(c.at) * e;
      block(x + cx * 0.78, z + cz * 0.78, 0.05, (c.out - R) / 2 + 0.1, c.at, c.y1 - 0.3, c.y1 + 1);
      const a = c.at + e * (FLIGHT.half + 0.36) / 2 , [ex, ez] = out(R, a); block(ex, ez, 0.09, 0.05, a, c.y1 - 0.3, c.y1 + 1);
    }
    lamp(-Math.sin(c.at) * (c.out - 0.2) + c.x, c.y0 + 2.5, -Math.cos(c.at) * (c.out - 0.2) + c.z, 0.85, 9);
  });

  /* ---- the Grey Twelve ---- */
  { const r = ROOMS.twelve, top = TWELVE + r.high;
    for (const [x, z, p] of [[-27, -72, 1.0], [-24, -86, 1.25], [-27.2, -99, 1.0]]) grating(x, top, z, 1.3, TWELVE, p);
    // the walls come in by ledges, and there were windows in them once
    for (const e of [-1, 1]) {
      for (const y of [6.2, 12.6]) m.as('trim', () => m.box(r.x + e * (r.hx - 0.15), TWELVE + y, r.z, 0.5, 0.4, r.hz * 2, L.ASHLAR, 0xc4c6c8, { skip: e > 0 ? 'rbf' : 'lbf' }));
      for (let i = 0; i < 6; i++) {
        const z = r.z - 16.5 + i * 6.6;
        m.box(r.x + e * (r.hx - 0.12), TWELVE + 3.1 + (r.high - 3.1) / 2, z + 3.3, 0.5, r.high - 3.1, 0.9, L.ASHLAR, 0xbcc0c4, { skip: (e > 0 ? 'r' : 'l') + 'u' });
        for (const y of [8.6, 15.2]) {
          const f = r.x + e * (r.hx - 0.01), lo = TWELVE + y, a = z - e * 0.6, b = z + e * 0.6;
          m.quad([f, lo, a], [f, lo, b], [f, lo + 2.2, b], [f, lo + 2.2, a], L.BRICK, 0x3a3c42, { u0: 0, v0: 0 });
        }
      }
    }
    // a pillar broken off short, and what has moved in on top of it
    const px = -25.6, pz = -86.2;
    m.turned(px, TWELVE, pz, [[1.05, 0], [1.05, 0.3], [0.78, 0.4], [0.74, 3.0], [0.6, 3.25]], 14, L.ASHLAR, 0xc6c8ca, { lid: L.RUBBLE }); post(px, pz, 1.0, TWELVE - 0.4, TWELVE + 3.2);
    for (let i = 0; i < 26; i++) { const a = i * 2.4; m.as('fine', () => m.box(px + Math.sin(a) * 0.42, TWELVE + 3.25 + (i % 5) * 0.05, pz + Math.cos(a) * 0.42, 0.6, 0.03, 0.03, L.BEAM, 0x9a8468, { yaw: a + rnd(-0.4, 0.4), lean: rnd(-0.2, 0.2) })); }
    under(px, TWELVE, pz, 1.7);
    heap(-22.2, TWELVE, -92.6, 1.5, 1.0); heap(-29.3, TWELVE, -76.2, 1.2, 0.8); heap(-21.6, TWELVE, -70, 1.0, 0.7);
    m.turned(-23.4, TWELVE + 0.32, -88.8, [[0.7, 0]], 3, L.ASHLAR, 0xc6c8ca);
    pipe([-22.6, TWELVE + 0.42, -80.6], [-20.6, TWELVE + 0.44, -83.4], 0.46, 0xb4b6b8, 14); block(-21.6, -82, 1.7, 0.45, Math.atan2(2.8, 2.0), TWELVE - 0.4, TWELVE + 1.0); }

  /* ---- Downings ---- */
  grating(-8, TWELVE + 9, -76, 1.2, TWELVE, 1.1);
  heap(-11.4, TWELVE, -73.0, 0.8, 0.5);

  /* ---- her own room: small, warm, and everything in it in its place ---- */
  { const { x, z } = ROOMS.mantle, y = TWELVE;
    m.box(x + 2.35, y + 0.22, z + 0.9, 1.0, 0.44, 2.2, L.PLANK, 0x9a7650); m.box(x + 2.35, y + 0.5, z + 0.9, 0.96, 0.14, 2.1, L.CLOTH, 0xb9a88c); m.box(x + 2.35, y + 0.6, z + 1.25, 1.04, 0.05, 1.5, L.CLOTH, 0x5a7a8a); m.box(x + 2.35, y + 0.64, z + 0.12, 0.7, 0.14, 0.4, L.CLOTH, 0xe4dccb);
    block(x + 2.35, z + 0.9, 0.52, 1.12, 0, y - 0.4, y + 0.7); under(x + 2.35, y, z + 0.9, 0.75, 1.35);
    m.box(x - 0.6, y + 1.35, z - 2.42, 3.0, 0.05, 0.32, L.PLANK, 0x9a7650); m.box(x - 0.6, y + 1.9, z - 2.42, 3.0, 0.05, 0.32, L.PLANK, 0x9a7650);
    m.as('fine', () => { const T = [0x4a7ab0, 0xb0603a, 0xd8c48a, 0x7aa07a, 0x8a5a8a, 0xc8c0b0]; for (let i = 0; i < 15; i++) { const up = i % 2, px = x - 1.95 + i * 0.19 + (i > 6 ? 0.1 : 0), h = 0.08 + (i * 7 % 5) * 0.035; m.turned(px, y + (up ? 1.925 : 1.375), z - 2.42, [[0.045, 0], [0.05, h * 0.6], [0.02, h]], 8, i % 3 ? L.PLASTER : L.IRON, T[i % 6], { lid: L.PLASTER }); } });
    m.turned(x - 1.5, y, z + 1.4, [[0.26, 0], [0.08, 0.1], [0.07, 0.5], [0.42, 0.55], [0.42, 0.6]], 14, L.PLANK, 0xa8845c, { lid: L.PLANK }); post(x - 1.5, z + 1.4, 0.4, y - 0.4, y + 0.6); under(x - 1.5, y, z + 1.4, 0.6);
    m.as('fine', () => { m.turned(x - 1.42, y + 0.6, z + 1.35, [[0.05, 0], [0.05, 0.07]], 9, L.PLASTER, 0xe8e2d4); m.turned(x - 1.7, y + 0.6, z + 1.5, [[0.05, 0], [0.05, 0.07]], 9, L.PLASTER, 0xe8e2d4); });
    m.box(x - 0.2, y + 0.012, z - 0.1, 2.0, 0.024, 1.5, L.CLOTH, 0x8a5048);
    lamp(x - 0.6, y + 2.2, z - 2.1, 0.42, 7, WARM); lamp(x + 2.3, y + 1.9, z - 1.6, 0.3, 6); }

  /* ---- Cricklet ---- */
  const wet = ROOMS.cricklet;
  hung(wet.x + 1.5, TWELVE + 2.0, wet.z + 1.6, 0.8, 8, 0.7); hung(wet.x - 4.2, TWELVE + 2.0, wet.z, 0.55, 7, 0.7);
  m.box(wet.x - 1, TWELVE + 0.12, wet.z - 2.2, 4.4, 0.24, 0.12, L.ASHLAR, 0xb0b8b0);
  for (const e of [-1, 1]) m.box(wet.x - 1 + e * 2.2, TWELVE + 0.12, wet.z - 2.4, 0.12, 0.24, 0.5, L.ASHLAR, 0xb0b8b0);
  block(wet.x - 1, wet.z - 2.35, 2.26, 0.26, 0, TWELVE - 0.4, TWELVE + 0.4);
  // what grows where there is water and hardly any light
  m.as('fine', () => { for (let i = 0; i < 26; i++) { const x = wet.x - 3.6 + rnd(0, 5.4), h = rnd(0.05, 0.16); m.turned(x, TWELVE, wet.z - 1.9 + rnd(-0.1, 0.35), [[0.012, 0], [0.012, h], [0.05, h * 1.02], [0.03, h * 1.25], [0, h * 1.35]], 7, L.PLASTER, 0xcfe0c8); } });

  /* ---- Woods ---- */
  { const r = ROOMS.woods, y = TWELVE, top = y + r.high;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) {
      if ((i * 5 + j * 3) % 7 === 0) continue;
      const x = r.x - 7.5 + i * 5 + rnd(-0.5, 0.5), z = r.z - 9 + j * 4.5 + rnd(-0.5, 0.5), out = rnd(-0.6, 0.6);
      beam([x + out, y - 0.1, z + rnd(-0.4, 0.4)], [x, top - 0.3, z], 0.36, 0x7a6450); post(x + out * 0.6, z, 0.3, y - 0.4, top); under(x + out, y, z, 0.6);
      if ((i + j) % 2) beam([x, top - 1.1, z], [x + 1.3, top - 0.3, z], 0.2);
    }
    for (let j = 0; j < 5; j++) m.box(r.x, top - 0.16, r.z - 9 + j * 4.5, r.hx * 2, 0.34, 0.38, L.BEAM, 0x74604c, { skip: 'u', lean: rnd(-0.01, 0.01) });
    beam([r.x + 9.4, y, r.z + 9.5], [r.x + 5.2, top - 0.3, r.z + 9.6], 0.34); beam([r.x - 9.6, y, r.z - 7], [r.x - 8.8, top, r.z - 2], 0.3);
    heap(r.x - 8, y, r.z + 8.4, 2.0, 1.6); heap(r.x + 7.8, y, r.z - 8.6, 1.9, 1.5); heap(r.x - 8.4, y, r.z - 1, 1.2, 0.8); heap(r.x + 3.6, y, r.z + 3.2, 0.7, 0.4, 8, L.RUBBLE, 0xa09688, false);
    hung(r.x + 1.4, y + 2.7, r.z + 5, 0.9, 11, 1.5); hung(r.x - 4.4, y + 2.7, r.z - 5.6, 0.7, 10, 1.5); hung(r.x + 7, y + 2.7, r.z - 2, 0.7, 10, 1.5); }

  /* ---- a room with windows, bricked up, fifty feet down ---- */
  { const r = ROOMS.bricked, y = TWELVE, E = r.x + r.hx;
    for (const z of [r.z - 3.2, r.z, r.z + 3.2]) {
      m.quad([E - 0.02, y + 1.1, z - 0.7], [E - 0.02, y + 1.1, z + 0.7], [E - 0.02, y + 2.9, z + 0.7], [E - 0.02, y + 2.9, z - 0.7], L.BRICK, 0xc08a70);
      m.as('trim', () => { for (const e of [-1, 1]) m.box(E - 0.06, y + 2, z + e * 0.8, 0.16, 2.1, 0.2, L.ASHLAR, 0xd0c8bc); m.box(E - 0.1, y + 1.0, z, 0.26, 0.16, 1.9, L.ASHLAR, 0xd0c8bc); m.box(E - 0.06, y + 3.02, z, 0.18, 0.24, 1.8, L.ASHLAR, 0xd0c8bc); });
    }
    const table = (x, z, yaw, tip) => { m.box(x, y + 0.72, z, 2.2, 0.08, 0.9, L.PLANK, 0x6a5a4a, { yaw, lean: tip }); m.at(x, y, z, yaw, () => { for (const a of [-1, 1]) for (const b of [-1, 1]) m.box(a * 0.95, 0.34, b * 0.35, 0.09, 0.68, 0.09, L.BEAM, 0x5a4a3c); }); block(x, z, 1.1, 0.45, yaw, y - 0.4, y + 0.8); under(x, y, z, 1.4, 0.7, yaw); };
    table(FINDS.bottle.x, FINDS.bottle.z, 0.12, 0); table(-5.6, -121.6, -0.7, 0.14);
    const chair = (x, z, yaw, tip) => { const P = set(x, y + (tip ? 0.25 : 0), z, tip, yaw, 0); for (const a of [-0.2, 0.2]) for (const b of [-0.2, 0.2]) slab(P, a - 0.025, a + 0.025, 0, b < 0 ? 0.95 : 0.45, b - 0.025, b + 0.025, L.BEAM, 0x5a4a3c); slab(P, -0.23, 0.23, 0.42, 0.47, -0.23, 0.23, L.PLANK, 0x6a5a4a); slab(P, -0.2, 0.2, 0.7, 0.85, -0.22, -0.18, L.PLANK, 0x6a5a4a); };
    m.as('trim', () => { chair(-1.2, -126.0, 2.6, 0); chair(-3.4, -122.4, 1.1, -1.5); chair(-6.8, -120.0, 0.4, 1.5); });
    heap(-8.2, y, -119.9, 1.5, 1.9); heap(0.8, y, -119.6, 1.0, 0.6);
    hung(-3.2, y + 2.5, -125, 0.8, 9, 1.4); }

  /* ---- Vaults ---- */
  { const r = ROOMS.vaults, x0 = r.x - r.hx, x1 = r.x + r.hx, [, , ground, dirt] = CUT.cracks, at = (c, e, x) => c.z + c.skew * (x - r.x) + e * c.wide / 2;
    let a = [r.z + r.hz, r.z + r.hz];
    const floor = (p, q) => m.quad([x0, LOW, p[0]], [x1, LOW, p[1]], [x1, LOW, q[1]], [x0, LOW, q[0]], ground, dirt);
    for (const c of CRACKS) {
      const near = [at(c, 1, x0), at(c, 1, x1)], far = [at(c, -1, x0), at(c, -1, x1)], deep = LOW - 12, dark = { sh: [0.02, 0.02, 0.8, 0.8] };
      floor(a, near); a = far;
      m.quad([x1, deep, near[1]], [x0, deep, near[0]], [x0, LOW, near[0]], [x1, LOW, near[1]], L.RUBBLE, 0xa8a098, dark);
      m.quad([x0, deep, far[0]], [x1, deep, far[1]], [x1, LOW, far[1]], [x0, LOW, far[0]], L.RUBBLE, 0xa8a098, dark);
      m.quad([x0, deep, near[0]], [x0, deep, far[0]], [x0, LOW, far[0]], [x0, LOW, near[0]], L.RUBBLE, 0xa8a098, dark);
      m.quad([x1, deep, far[1]], [x1, deep, near[1]], [x1, LOW, near[1]], [x1, LOW, far[1]], L.RUBBLE, 0xa8a098, dark);
      // the break is not clean: blocks hang over the edge of it
      for (const [e, line] of [[1, near], [-1, far]]) for (let i = 0; i < 7; i++) { const t = (i + 0.5) / 7, z = line[0] + (line[1] - line[0]) * t; m.box(x0 + (x1 - x0) * t, LOW - 0.16, z - e * rnd(0.02, 0.16), 0.5, 0.3, 0.4, L.FLAG, dirt, { yaw: rnd(-0.2, 0.2) }); }
      block(x0 - 0.4, c.z, 0.4, c.wide, 0, LOW - 40, LOW); block(x1 + 0.4, c.z, 0.4, c.wide, 0, LOW - 40, LOW);
    }
    floor(a, [r.z - r.hz, r.z - r.hz]);
    for (const z of [-149.4, -157, -164.6, -174]) { m.as('trim', () => { for (const e of [-1, 1]) m.box(r.x + e * (r.hx - 0.1), LOW + 2.6, z, 0.3, 5.2, 0.5, L.ASHLAR, 0xc2bdb5); m.box(r.x, LOW + 4.95, z, 3.6, 0.5, 0.5, L.ASHLAR, 0xc2bdb5, { skip: 'u' }); }); hung(r.x + 1.1, LOW + 2.7, z + 0.6, 0.75, 8, 2.4); } }

  /* ---- Throughbottom ---- */
  const T = ROOMS.through;
  { const y = THROUGH, b = CANAL.y, { z0, z1, x0, x1 } = CANAL, [, , ground, dirt] = CUT.machines;
    const N = T.z - T.hz, S = T.z + T.hz;
    m.quad([x0, y, S], [x1, y, S], [x1, y, z1], [x0, y, z1], ground, dirt); m.quad([x0, y, z0], [x1, y, z0], [x1, y, N], [x0, y, N], ground, dirt);
    m.quad([x0, b, z1], [x1, b, z1], [x1, b, z0], [x0, b, z0], L.COBBLE, 0x8a857c);
    face([x0, z0], [x1, z0], b, y, [], L.ASHLAR, 0x98958f); face([x1, z1], [x0, z1], b, y, [], L.ASHLAR, 0x98958f);
    face([x1, z0], [x1, z1], b, y, [], L.ASHLAR, 0x98958f); face([x0, z1], [x0, z0], b, y, [], L.ASHLAR, 0x98958f);
    m.as('trim', () => { for (const z of [z0 - 0.35, z1 + 0.35]) m.box(T.x, y + 0.02, z, 45, 0.1, 0.7, L.ASHLAR, 0xb4b0a8, { skip: 'dlr' }); });
    // the bridge is the side of something that fell over
    m.box(BRIDGE.x, y - 0.17, (z0 + z1) / 2, BRIDGE.hw * 2, 0.34, z1 - z0 + 1.2, L.IRON, RUST); m.as('trim', () => { for (const e of [-1, 1]) m.box(BRIDGE.x + e * (BRIDGE.hw - 0.08), y - 0.3, (z0 + z1) / 2, 0.16, 0.5, z1 - z0 + 1.2, L.IRON, IRON); });
    for (const q of BANKS) {
      const n = 20, step = (q.foot - q.head) / n, mid = (q.z0 + q.z1) / 2;
      for (let i = 0; i < n; i++) {
        const lo = b + CANAL.bed * i / n, x = q.foot - step * (i + 0.5);
        m.box(x, (b + lo) / 2 + CANAL.bed / n / 2 - 0.05, mid, step + 0.02, lo - b + CANAL.bed / n + 0.1, q.z1 - q.z0, L.RUBBLE, 0xa49c90, { yaw: 0, skip: 'dl' });
        if (i % 2) m.box(x, lo + 0.12, mid + rnd(-0.7, 0.7), rnd(0.3, 0.6), 0.3, rnd(0.3, 0.6), L.RUBBLE, 0xb0a89c, { yaw: rnd(0, 3) });
        block(x, mid, step / 2, (q.z1 - q.z0) / 2, 0, b - 0.4, lo + 0.05);
      }
      m.box((x0 + q.head) / 2, (b + y) / 2, mid, q.head - x0, y - b, q.z1 - q.z0, L.RUBBLE, 0xa49c90, { skip: 'dl' }); block((x0 + q.head) / 2, mid, (q.head - x0) / 2, 1, 0, b - 0.4, y);
    }
    // three pillars gone green
    for (const x of [-41, -25.5, -10]) {
      m.turned(x, y, -230, [[2.1, 0], [2.1, 0.5], [1.55, 0.8], [1.4, 1.2], [1.3, 12], [1.3, T.high]], 20, L.IRON, VERDIGRIS);
      m.as('trim', () => { for (const h of [4.5, 9]) m.turned(x, y + h, -230, [[1.34, 0], [1.52, 0.08], [1.52, 0.4], [1.34, 0.48]], 20, L.IRON, 0x4c8474); });
      post(x, -230, 2.0, y - 0.4, y + T.high); under(x, y, -230, 3.2);
    }
    // the wheel, down in the canal where it came to rest
    const W = set(-14.5, b + 5.2, -218.2, 0, 0.05, 0.1), lean = (px, py, pz) => W(px, py, pz + py * 0.16);
    for (const z of [-1.1, 1.1]) hoop(lean, 4.7, 5.3, z - 0.12, z + 0.12, 28, L.BEAM, 0x6e5a48);
    for (let i = 0; i < 28; i++) { if ([4, 5, 11, 19, 20, 21].includes(i)) continue; const a = i * TAU / 28, c = Math.cos(a), k = Math.sin(a); slab((x, yy, z) => lean(x * c - yy * k, x * k + yy * c, z), 4.4, 5.6, -0.05, 0.05, -1.0, 1.0, L.PLANK, 0x7a6450); }
    for (const z of [-1.1, 1.1]) for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + 0.1, c = Math.cos(a), k = Math.sin(a); slab((x, yy, zz) => lean(x * c - yy * k, x * k + yy * c, zz), 0.3, 4.8, -0.14, 0.14, z - 0.1, z + 0.1, L.BEAM, 0x64503e); }
    pipe(lean(0, 0, -2.6), lean(0, 0, 2.4), 0.36, RUST, 12);
    block(-14.5, -218.2, 5.4, 1.5, 0, b - 0.4, y - 0.4); under(-14.5, b, -218.2, 6, 2);
    // cogs taller than he is
    const lost = (x, z, R, yaw, tip, tint, part, sunk = 0) => { cog(set(x, y + R * Math.cos(tip) - sunk, z, tip, yaw, 0.4), R, 0.4, Math.round(R * 9), tint, part); block(x, z, R * 0.92, 0.3 + Math.abs(Math.sin(tip)) * R * 0.8, yaw, y - 0.4, y + R * 1.8 - sunk); under(x, y, z, R * 1.05, 0.7, yaw); };
    lost(-34.5, -238.4, 2.6, 0.5, -0.16, RUST, 1); lost(-19.2, -204.5, 2.0, -0.9, 0.2, IRON, 0.72, 0.5); lost(-44.2, -206, 3.3, 1.35, 0.12, RUST, 0.86, 0.9); lost(-6.4, -205.4, 1.7, 2.2, -0.24, BRASS, 1, 0.2);
    cog(set(-20.8, y + 0.24, -238.6, -PI / 2 + 0.05, 0, 0), 2.3, 0.4, 20, IRON, 0.9); post(-20.8, -238.6, 0.6, y - 0.4, y + 0.7); under(-20.8, y, -238.6, 2.7);
    // a block of iron the size of a cottage
    m.box(-10.5, y + 2.4, -238.6, 6.4, 4.8, 4.8, L.IRON, 0x9a5a34, { foot: 0.8 }); m.box(-10.5, y + 5.2, -238.6, 4.2, 0.9, 3.2, L.IRON, 0x8a4e2c); m.as('trim', () => { for (const e of [-1, 1]) { m.box(-10.5 + e * 2.2, y + 2.4, -236.1, 0.4, 4.8, 0.3, L.IRON, 0x7a4426); m.box(-10.5 + e * 2.2, y + 2.4, -241.1, 0.4, 4.8, 0.3, L.IRON, 0x7a4426); } });
    block(-10.5, -238.6, 3.3, 2.6, 0, y - 0.4, y + 5); under(-10.5, y, -238.6, 4.1, 3.3);
    pipe([-13.7, y + 3.4, -239], [-20.2, y + 7.4, -249.6], 0.5, BLACK, 12); pipe([-7.4, y + 3.8, -238], [-3, y + 3.8, -238], 0.6, BLACK, 12); collar([-5.4, y + 3.8, -238], [1, 0, 0], 0.76, BLACK);
    // great beams, burst with white fungus
    const rot = (a, c, w) => { beam(a, c, w, 0x5e4c3c); const n = 9; for (let i = 0; i < n; i++) { const t = rnd(0.1, 0.9), h = rnd(0.12, 0.34); m.as('trim', () => m.turned(a[0] + (c[0] - a[0]) * t + rnd(-w, w) * 0.5, a[1] + (c[1] - a[1]) * t + w * 0.42, a[2] + (c[2] - a[2]) * t + rnd(-w, w) * 0.5, [[h * 0.7, 0], [h, h * 0.25], [h * 0.6, h * 0.6], [0, h * 0.75]], 9, L.PLASTER, 0xf0ece0)); } };
    rot([-46.5, y + 0.3, -194], [-35.6, y + 1.3, -200.6], 0.8); block(-41, -197.3, 6.4, 0.45, Math.atan2(6.6, 10.9), y - 0.4, y + 1.6); under(-41, y, -197.3, 6.6, 0.9, Math.atan2(6.6, 10.9));
    rot([-27.6, y + 0.4, -246.4], [-31.8, y + 7.4, -249.8], 0.7); block(-28.6, -247.2, 0.9, 0.9, 0.7, y - 0.4, y + 2.5);
    // straps gone hard as wood
    for (const [x, z, h] of [[-36.2, -237.2, 3.4], [-18.4, -205.6, 2.2], [-8.4, -235.9, 4.4], [-12.4, -235.9, 4.4]]) m.box(x, y + h / 2, z, 0.3, h, 0.03, L.CLOTH, LEATHER, { lean: rnd(-0.06, 0.06) });
    heap(-45.4, y, -246.6, 2.2, 1.7); heap(-6, y, -193.6, 2.0, 1.5); heap(-30, y, -207.4, 0.9, 0.5);
    for (const [x, h, z, p] of [[-25.5, 3.2, -193.2, 1.1], [-33.4, 3.0, -212.6, 1.3], [-33.4, 3.0, -223.4, 1.3], [-40, 3.0, -247.2, 1.2], [-13.8, 3.2, -243.6, 1.2], [-22, 3.4, -234, 1.0], [-43.6, 3.0, -212, 0.9], [-8, 3.0, -211.4, 0.9]]) {
      m.as('trim', () => m.box(x, y + (h + 0.5) / 2, z, 0.05, h + 0.5, 0.05, L.IRON, IRON)); post(x, z, 0.12, y - 0.4, y + h); lamp(x + 0.16, y + h, z, p, 15); }
    lamp(-14.5, b + 1.8, -214.6, 0.9, 12); lamp(-39, b + 2, -218, 0.8, 11); }

  /* ---- Billows, and the ways that are stopped ---- */
  for (const [i, j] of [[0, 0], [0, 2], [1, 2], [1, 3], [2, 3], [3, 3], [2, 0], [3, 1]]) { const r = ROOMS['b' + i + j]; hung(r.x, BILLOW + 2.0, r.z, 0.8, 9, 1.3); }
  for (const q of BLOCKED) {
    const at = 1.4, P = (t, u, y) => inside(q, t, u, y), yaw = Math.atan2(q.dx, q.dz), W = q.w / 2, top = topOf(q), c = P(at, 0, 0);
    m.quad(P(q.len, -W, 0), P(q.len, W, 0), P(q.len, W, top), P(q.len, -W, top), L.EARTH, 0x101010);
    block(c[0], c[2], W, 0.3, yaw, q.y0 - 0.4, q.y0 + top);
    if (q.by === 'bars') m.as('trim', () => { for (let i = -3; i <= 3; i++) { const p = P(at, i * W / 3.5, top / 2); m.box(p[0], p[1], p[2], 0.05, top, 0.05, L.IRON, i % 2 ? RUST : IRON, { yaw }); } for (const h of [0.5, 1.7]) { const p = P(at, 0, h); m.box(p[0], p[1], p[2], q.w, 0.06, 0.08, L.IRON, IRON, { yaw }); } });
    else if (q.by === 'narrow') for (const e of [-1, 1]) { const p = P(at + 1.1, e * (W / 2 + 0.06), top / 2); m.box(p[0], p[1], p[2], W, top, 2.2, L.RUBBLE, 0xa09688, { yaw: yaw + e * 0.02 }); }
    else for (let i = 0; i < 26; i++) { const p = P(at + rnd(0, 1.6), rnd(-W, W), 0), z = rnd(0, 1); m.box(p[0], q.y0 + z * top * 0.9, p[2], rnd(0.4, 0.8), rnd(0.35, 0.7), rnd(0.4, 0.8), L.RUBBLE, 0xa09688, { yaw: rnd(0, 3), tip: rnd(-0.4, 0.4), lean: rnd(-0.4, 0.4) }); }
  }
  // the door at the end of it
  const last = new THREE.Group(); g.add(last);
  const shut = new Doors(last, { x: LAST_DOOR.x - 0.02, y: BILLOW, z: LAST_DOOR.z, yaw: PI / 2, w: 1.5, h: 2.3, leaf: oakLeaf });
  m.as('trim', () => { for (const e of [-1, 1]) m.box(LAST_DOOR.x, BILLOW + 1.2, LAST_DOOR.z + e * 0.88, 0.3, 2.4, 0.26, L.ASHLAR, 0xcfc8bc); m.box(LAST_DOOR.x, BILLOW + 2.5, LAST_DOOR.z, 0.34, 0.34, 2.1, L.ASHLAR, 0xcfc8bc); });
  hung(ROOMS.door.x - 0.4, BILLOW + 2.2, ROOMS.door.z + 1.2, 0.8, 7, 0.7);

  const shell = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(whole, 3)));
  shell.visible = false; shell.userData.noOutline = true; g.add(shell);

  /* ---- light it, and put it up ---- */
  m.finish(g);
  const e = [0, 0, 0], base = { pipes: 0.20, canyon: 0.26, machines: 0.34, wind: 0.21, home: 0.30 };
  const LEFT = [0.86, 0.96, 1.08];                    // what is there with no lamp near
  g.traverse(o => {
    if (!o.isMesh || !o.geometry.attributes.aTile) return;
    const { position: P, normal: N, color: C } = o.geometry.attributes, S = o.geometry.boundingSphere;
    const near = lamps.filter(q => Math.hypot(q.x - S.center.x, q.y - S.center.y, q.z - S.center.z) < q.reach + S.radius);
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), r = roomAt(x + nx * 0.4, z + nz * 0.4);
      shone(near, x, y, z, nx, ny, nz, e);
      const b = (r && base[r.kind]) || 0.21;
      C.setXYZ(i, ...[C.getX(i), C.getY(i), C.getZ(i)].map((c, k) => { const v = b * LEFT[k] + e[k]; return c * (v < 0.6 ? v : 0.6 + (1 - Math.exp(-(v - 0.6) / 0.4)) * 0.4); }));
    }
  });
  const plain = o => { o.userData.noOutline = true; o.castShadow = false; g.add(o); return o; };
  { // the glass of the lamps, and the haze round each
    const M = new THREE.Matrix4(), tone = new THREE.Color(), one = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6).scale(1, 1.4, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), bulbs.length);
    bulbs.forEach(([x, y, z, t], i) => { one.setMatrixAt(i, M.makeScale(0.055, 0.055, 0.055).setPosition(x, y, z)); one.setColorAt(i, tone.setRGB(...t.map(c => 0.35 + c * 0.65))); });
    one.frustumCulled = false; plain(one);
    const air = new THREE.BufferGeometry();
    air.setAttribute('position', new THREE.Float32BufferAttribute(bulbs.flatMap(q => q.slice(0, 3)), 3));
    air.setAttribute('color', new THREE.Float32BufferAttribute(bulbs.flatMap(q => q[3]), 3));
    plain(new THREE.Points(air, new THREE.PointsMaterial({ map: soft(), vertexColors: true, size: 1.3, transparent: true, opacity: 0.6, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })));
  }
  { // light with dust in it
    const p = [], c = [], tone = sky, n = 14;
    for (const q of shafts) {
      const h = q.top - q.floor, at = (i, low) => { const a = TAU * i / n, r = q.r * (low ? 1.55 : 0.8); return [q.x + Math.sin(a) * r + (low ? 0.8 : 0), low ? q.floor + 0.05 : q.top - 0.2, q.z + Math.cos(a) * r]; };
      const k = 0.17 * (0.75 + day * 0.4), hi = tone.map(v => v * k), lo = tone.map(v => v * k * (h > 12 ? 0.10 : 0.2));
      for (let i = 0; i < n; i++) for (const [j, low] of [[i, 0], [i, 1], [i + 1, 1], [i, 0], [i + 1, 1], [i + 1, 0]]) { p.push(...at(j, low)); c.push(...(low ? lo : hi)); }
      for (let i = 0; i < n; i++) for (const j of [null, i + 1, i]) { p.push(...(j === null ? [q.x, q.top - 0.02, q.z] : [q.x + Math.sin(TAU * j / n) * q.r, q.top - 0.02, q.z + Math.cos(TAU * j / n) * q.r])); c.push(...tone.map(v => v * 0.9)); }
    }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); b.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    plain(new THREE.Mesh(b, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })));
  }
  for (const q of rounds) if (q[2] < 0.5 && q[2] > 0.13) under(q[0], q[4] + 0.4, q[1], q[2] * 1.8);
  const feet = plain(makeShade(shade.length + 1)); shade.forEach((q, i) => feet.userData.put(i, ...q));

  /* The trickle down the wall in Cricklet, and what it has filled. */
  const run = document.createElement('canvas'); run.width = 32; run.height = 128;
  { const c = run.getContext('2d'); for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(214,236,240,${rnd(0.05, 0.4)})`; c.fillRect(rnd(0, 31), rnd(-10, 128), rnd(0.6, 2.4), rnd(6, 40)); } }
  const flow = new THREE.CanvasTexture(run); flow.wrapS = flow.wrapT = THREE.RepeatWrapping; flow.repeat.set(1, 0.6);
  const water = new THREE.MeshBasicMaterial({ map: flow, color: 0x9cc8cc, transparent: true, opacity: 0.8, depthWrite: false });
  { const a = plain(new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.6), water)); a.position.set(wet.x - 1, TWELVE + 1.4, wet.z - wet.hz + 0.03);
    const b = plain(new THREE.Mesh(new THREE.PlaneGeometry(4.3, 0.36), new THREE.MeshBasicMaterial({ color: 0x4f7c80 }))); b.rotation.x = -PI / 2; b.position.set(wet.x - 1, TWELVE + 0.17, wet.z - 2.42); }

  /* Leaves, going round and round in Downings. */
  const LEAVES = 90, leaves = plain(new THREE.InstancedMesh(new THREE.CircleGeometry(0.07, 5).scale(1, 1.5, 1), new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }), LEAVES));
  leaves.frustumCulled = false;
  { const c = new THREE.Color(); for (let i = 0; i < LEAVES; i++) leaves.setColorAt(i, c.setHex([0xb8803a, 0x9a5a2c, 0xc8a048, 0x7a5a34][i % 4])); }
  /* Dust, on the wind in Billows. Each mote is kept near him and wrapped round. */
  const MOTES = 110, motes = new THREE.BufferGeometry();
  motes.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(MOTES * 3).map(() => rnd(0, 1)), 3));
  const dust = plain(new THREE.Points(motes, new THREE.PointsMaterial({ map: soft(), color: 0xd8c8a4, size: 0.07, transparent: true, opacity: 0.55, depthWrite: false })));
  dust.frustumCulled = false; dust.visible = false;

  /* The owl. */
  const owl = new THREE.Group(), head = new THREE.Group(), plume = solid(0x8a7a64, 'cloth'), pale = solid(0xd8ccb4, 'cloth');
  const ball = (to, r, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), mat); o.position.set(x, y, z); o.scale.set(sx, sy, sz); to.add(o); return o; };
  ball(owl, 0.17, plume, 0, 0.2, 0, 0.9, 1.3, 0.9); ball(owl, 0.13, pale, 0, 0.18, 0.065, 0.85, 1.25, 0.8);
  for (const k of [-1, 1]) { ball(owl, 0.12, plume, k * 0.12, 0.19, -0.02, 0.4, 1.35, 0.9); ball(head, 0.07, pale, k * 0.05, 0.01, 0.085, 1, 1, 0.45); ball(head, 0.034, new THREE.MeshBasicMaterial({ color: 0xe8a838 }), k * 0.05, 0.015, 0.108, 1, 1, 0.5); ball(head, 0.018, new THREE.MeshBasicMaterial({ color: 0x0c0a08 }), k * 0.05, 0.015, 0.124, 1, 1, 0.5); }
  ball(head, 0.125, plume, 0, 0, 0, 1.05, 0.9, 0.95); ball(head, 0.02, solid(0x3a3024, 'cloth'), 0, -0.02, 0.13, 0.7, 1.4, 1);
  head.position.y = 0.47; owl.add(head); owl.position.set(-25.6, TWELVE + 3.42, -86.2); owl.scale.setScalar(1.35); g.add(owl);

  /* What there is to find. */
  const finds = {};
  const glint = new THREE.SpriteMaterial({ map: soft(), color: 0xffe0a0, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
  for (const [k, f] of Object.entries(FINDS)) {
    const o = new THREE.Group(); o.position.set(f.x, f.y, f.z);
    if (k === 'gear') { const b = new THREE.MeshLambertMaterial({ color: 0xd8a850, emissive: 0x3a2810 }), r = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.035, 6, 18), b); o.add(r); for (let i = 0; i < 9; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.06), b); t.position.set(Math.cos(i * TAU / 9) * 0.16, Math.sin(i * TAU / 9) * 0.16, 0); t.rotation.z = i * TAU / 9; o.add(t); } for (const q of o.children) q.position.y += 0.18; o.rotation.y = 0.6; o.rotation.x = -0.1; }
    else if (k === 'bottle') { const b = new THREE.MeshLambertMaterial({ color: 0x3a78d8, emissive: 0x102850 }); o.add(new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.06, 0], [0.065, 0.02], [0.065, 0.13], [0.022, 0.18], [0.022, 0.23], [0.032, 0.235], [0.032, 0.25]].map(q => new THREE.Vector2(...q)), 14), b)); }
    else { const b = new THREE.MeshLambertMaterial({ color: 0xc8c0b0, emissive: 0x24221e, side: THREE.DoubleSide }), s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.09, 0.16, 0.03, 0.42); s.quadraticCurveTo(0, 0.48, -0.03, 0.42); s.quadraticCurveTo(-0.07, 0.16, 0, 0); const q = new THREE.Mesh(new THREE.ShapeGeometry(s, 8), b); q.rotation.set(-1.35, 0, 0.5); q.position.y = 0.05; o.add(q); }
    const star = new THREE.Sprite(glint); star.position.y = 0.16; star.scale.setScalar(0.7); o.add(star);
    o.visible = !(had.found || {})[k]; o.traverse(q => { q.userData.noOutline = true; });
    g.add(o); finds[k] = o;
  }

  /* As many real lights as a delve has. The first is the one he carries. */
  const lent = Array.from({ length: 5 }, (_, i) => { const l = new THREE.PointLight(i ? 0x8ceadc : 0xffd2a0, 0, i ? 9 : 13, 1.3); g.add(l); return l; });

  const auri = makeAuri(), home = had.met ? AURI_AT.home : AURI_AT.first;
  auri.position.set(home.x, TWELVE, home.z); auri.rotation.y = home.yaw; g.add(auri);
  const held = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft(), color: 0x7ef0dc, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
  held.scale.setScalar(0.3); auri.add(held);
  const where = [home.x, home.z, 0.3, null, TWELVE - 0.4, TWELVE + 1.6]; rounds.push(where);
  const rec = { obj: auri, wx: home.x, wz: home.z, heading: home.yaw, yaw: home.yaw, home, held, round: where, height: auri.userData.height, look: 0 };

  g.userData = {
    under: true, levels: true, pieces: { walls: [], plates: [], balls: [], crackedWall: null }, altar: g,
    lamps: [], lit: lamps.filter(q => !q.bare), lent, rounds, bars, doors: [], people: [rec], auri: rec, frails: [], finds, feet, shades: shade.length, leaves, dust, flow, owl: head, shut,
    floor: underFloor, own: true,
    amb: [0xb4c4d4, 0.80], key: [0x9fc0e0, 0.18, [5, 14, 9]], fog: [0x070a0c, 14, 74],
    fixed: o => o.userData.grade === 'body' || o === shell,
  };
  return g;
}

/* ------------------------------------------------------------
   Auri. Everything she says is written for this.
   ------------------------------------------------------------ */
const HELLO = 'Oh. You came down the careful way. The other way is falling. I am Auri, and you may stay until the light moves off that stone.';
const ASKS = 'Things go missing down here and are very sad about it. If you meet one, bring it to me and I will find where it belongs. I live just there, past the low door.';
const HINTS = {
  feather: 'She has dropped something soft, up there on her broken stone. She is too proud to ask for it.',
  bottle: 'There is a room with windows that look at nothing. Something blue is waiting on the table there, and it has been so patient.',
  gear: 'Behind the big sleeping iron in Throughbottom there is one tooth of a smile. Jump the cracks. One, two, three, and do not count them out loud.',
};
const GIVES = [
  { say: 'Oh, look at it. It is exactly itself. This is for you. It opens the last door in Billows, and on the other side everybody whispers.', what: 'A KEY', note: 'IT IS FOR A DOOR IN BILLOWS', gain: f => { f.under.key = 1; } },
  { say: 'It was lonely, and now it has a shelf. Here. I put the end of a morning in each of these. Drink it when you are at the end of something else.', what: 'TWO DRAUGHTS OF ALAR', note: 'IN VERY SMALL BOTTLES', gain: f => { f.draughts = (f.draughts || 0) + 2; } },
  { say: 'That is all of them, and now the whole place is sitting up straight. You should have something that will not fit in a pocket. Hold still.', what: 'AN IRON SPOKE', note: '', gain: f => { f.orbs++; } },
];
const TALK = [
  'You are allowed to hum in here, but only in this corner.',
  'The pipes were talking all night. It was mostly gossip.',
  'I do not go up when the sky is that big.',
  'Cricklet is in good voice. I told them you might visit.',
  'The leaves in Downings are never the same leaves. I have checked.',
  'You smell of roads. It is all right. Roads are only long rooms.',
  'Nothing in Throughbottom turns now. It has earned a rest.',
];

const _M = new THREE.Matrix4(), _E = new THREE.Euler(), _Q = new THREE.Quaternion(), _P = new THREE.Vector3(), _S = new THREE.Vector3(1, 1, 1);
const turnBy = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/* ------------------------------------------------------------
   What the game does down here. `game.js` takes these on as its own.
   ------------------------------------------------------------ */
export const Under = {
  /** The places in the courtyard and at the Archives, in the world. */
  placeAt({ poi, obj }, [x, z]) {
    const yaw = this.yawOf(poi), c = Math.cos(yaw), s = Math.sin(yaw);
    return [poi.x + x * c + z * s, poi.z - x * s + z * c];
  },

  /** The grate in the forgotten courtyard, from above. */
  grateInteraction(node) {
    const at = node.obj.userData.grate, p = this.p;
    if (!at) return false;
    const [x, z] = this.placeAt(node, at);
    if (Math.hypot(x - p.x, z - p.z) > 2.4) return false;
    this.ui.setPrompt('LIFT THE GRATE', 'KeyE');
    if (this.input.hit('KeyE', 'Pad_a')) this.enterUnder(node);
    return true;
  },

  /** Down, by the ladder or, with `back`, by the door out of the Archives. */
  enterUnder(node, back) {
    const f = this.f, u = f.under = { found: {}, given: {}, ...f.under };
    recallUnder(u);
    this._underSteps = [];
    this.delveId = node.poi.id;
    this.inArchive = false; this.inUnder = true; this._leaving = false;
    this.ui.clearSpeech();
    this.audio.sfx(back ? 'door_oak' : 'iron');
    this.audio.setPlace(back ? 'wind' : 'pipes');
    this.audio.setMood('under', true);
    this.ui.flash('#05080a', 0.9);
    const room = makeUnder(u, this.sky.uniforms.uNight.value), at = back ? BACK_IN : START_IN;
    this.stepInto(room, at.x, at.z, back ? -PI / 2 : PI, this.placeAt(node, node.obj.userData.grate));
    this.p.y = this.p.fallFrom = back ? BILLOW : 0;
    this.p.drawn = false;
    this.dressRoom(room.userData);
    this._underName = ''; this._edge = null;
    this.ui.bigTitle('THE UNDERTHING', 'NOT EVERYBODY WHO COMES HERE IS LOST');
  },

  /** Through the last door in Billows, into the oldest of the Stacks. */
  outOfBillows() {
    const node = this.propNodes.get(this.delveId), room = makeArchive(this.f.boxOpened);
    this.inUnder = false; this.inArchive = true; this._leaving = false; this._archiveRoom = '';
    this.ui.clearSpeech();
    this.audio.setWeather(0, 0.4);
    this.audio.sfx('door_oak');
    this.audio.setMood('archives', true);
    this.ui.flash('#0a0604', 0.9);
    this.stepInto(room, room.userData.side.x + 1.3, room.userData.side.z, PI / 2, node ? this.archiveDoors(node) : this.savedOverworldPos);
    this.p.y = this.p.fallFrom = DEEP;
    this.dressRoom(room.userData);
  },

  /** A frame of it: her, the owl, the leaves, the wind, and his lamp. */
  updateUnder(dt) {
    const u = this.delveRoom.userData, p = this.p, t = this.time;
    // the five real lights: his own, and the four lamps nearest him
    const hand = u.lent[0], fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
    hand.position.set(p.x + fx * 0.7 - fz * 0.4, p.y + 1.7, p.z + fz * 0.7 + fx * 0.4); hand.intensity = 0.8;
    const near = u.lit.map(q => ({ q, d: Math.hypot(q.x - p.x, q.y - p.y - 1.2, q.z - p.z) })).sort((a, b) => a.d - b.d), edge = near[4].d;
    for (let i = 1; i < 5; i++) { const { q, d } = near[i - 1], l = u.lent[i]; l.position.set(q.x, q.y, q.z); l.color.setRGB(...q.tone); l.intensity = q.power * 0.5 * clamp((edge - d) / 2.5, 0, 1); }

    const name = nameOf(p.x, p.z), room = roomAt(p.x, p.z);
    if (name !== this._underName) { if (this._underName && name !== 'THE UNDERTHING') this.ui.toast(name); this._underName = name; }

    // what he has stood in goes on his map, and the last hundred and eighty metres of how he came
    const spot = underSpot(p.x, p.z), steps = this._underSteps, n = steps.length;
    if (spot) this.f.under.seen[spot] = 1;
    if (!n || Math.hypot(p.x - steps[n - 2], p.z - steps[n - 1]) > 1.2) { steps.push(p.x, p.z); if (n > 300) steps.splice(0, 2); }

    /* Down a crack in Vaults: he catches something on the way and is back on
       the edge he left, a little the worse for it. It never kills him. */
    if (p.grounded && p.y > LOW - 0.5 && room === ROOMS.vaults && !crackAt(p.x, p.z)) this._edge = [p.x, p.z];
    if (room === ROOMS.vaults && p.y < LOW - 7) {
      const [x, z] = this._edge || [ROOMS.vaults.x, -146.5];
      if (this.f.hearts > 0.5) this.damagePlayer(2, x, z, true);
      p.x = x; p.z = z; p.y = p.fallFrom = LOW; p.vx = p.vy = p.vz = 0; p.grounded = true;
      this.ui.flash('#050505', 0.9);
      this.ui.toast('YOU CATCH A LEDGE, AND CLIMB');
    }

    this.stirAuri(u, dt);
    // in a passage the tune stays as the last room had it
    this.audio.setPlace(room && room.kind, clamp(1.25 - Math.hypot(p.x - u.auri.wx, p.y - TWELVE, p.z - u.auri.wz) / 10, 0, 1));
    const o = u.owl, toward = Math.atan2(p.x + 25.6, p.z + 86.2);
    if (Math.hypot(p.x + 25.6, p.z + 86.2) < 22) o.rotation.y += clamp(turnBy(o.rotation.y, clamp(turnBy(0, toward), -2.4, 2.4)), -3 * dt, 3 * dt);

    const D = ROOMS.downings;
    if (Math.hypot(p.x - D.x, p.z - D.z) < 24) {
      for (let i = 0; i < u.leaves.count; i++) {
        const k = i * 0.61803 % 1, lift = Math.max(0, Math.sin(t * 0.35 + i * 1.7)) ** 3, a = i * 2.4 + t * (0.25 + k * 0.4) * (0.2 + lift), r = 0.7 + k * 3.7;
        _Q.setFromEuler(_E.set(-PI / 2 + lift * Math.sin(t * 2 + i) * 1.3, a, lift * Math.cos(t * 2.6 + i)));
        u.leaves.setMatrixAt(i, _M.compose(_P.set(D.x + Math.sin(a) * r, TWELVE + 0.03 + (i % 5) * 0.006 + lift * (0.4 + k * 2.4), D.z + Math.cos(a) * r), _Q, _S));
      }
      u.leaves.instanceMatrix.needsUpdate = true;
    }
    /* The wind in Billows comes out from the last door, all the way back. */
    const deep = p.y < THROUGH - 3 && p.z < -250 ? 1 : 0;
    u.dust.visible = !!deep;
    if (deep) {
      const P = u.dust.geometry.attributes.position, wx = -4.5, wz = 2.2;
      for (let i = 0; i < P.count; i++) {
        let x = P.getX(i) + wx * dt, y = P.getY(i) + Math.sin(t * 3 + i) * dt * 0.3, z = P.getZ(i) + wz * dt;
        x = p.x - 7 + (((x - p.x + 7) % 14) + 14) % 14; z = p.z - 7 + (((z - p.z + 7) % 14) + 14) % 14; y = p.y + (((y - p.y) % 2.6) + 2.6) % 2.6;
        P.setXYZ(i, x, y, z);
      }
      P.needsUpdate = true;
    }
    this._gust = (this._gust || 0) + ((deep ? 1 : 0.1) - (this._gust || 0)) * Math.min(1, dt * 1.2);
    this.audio.setWeather(0, this._gust * (2.2 + Math.sin(t * 0.6) * 0.5));
    u.flow.offset.y = (t * 0.55) % 1;
    const wet = Math.hypot(p.x - ROOMS.cricklet.x, p.z - ROOMS.cricklet.z);
    if (wet < 20 && Math.random() < dt * 2.4) this.audio.sfx('cricket', { vol: clamp(1.2 - wet / 18, 0.05, 1) });
    if (Math.random() < dt * (wet < 9 ? 1.6 : 0.12)) this.audio.sfx('drip', { vol: wet < 9 ? 0.7 : 0.3 });
    u.feet.userData.put(u.shades, p.x, underFloor(p.x, p.z, p.y), p.z, 0.42, 0.42);
  },

  /** She stands with her hands cupped round a light, and turns to whoever is near. */
  stirAuri(u, dt) {
    const a = u.auri, p = this.p, far = Math.hypot(p.x - a.wx, p.z - a.wz), had = this.f.under;
    // once you have met she goes home, when nobody is looking
    if (had.met && a.home !== AURI_AT.home && far > 24) {
      a.home = AURI_AT.home; a.wx = a.home.x; a.wz = a.home.z; a.heading = a.yaw = a.home.yaw;
      a.round[0] = a.wx; a.round[1] = a.wz; a.obj.position.set(a.wx, TWELVE, a.wz);
    }
    if (far > 40 && a.posed) return;
    a.posed = true;
    a.look = Math.max(0, a.look - dt);
    const want = far < 7 ? Math.atan2(p.x - a.wx, p.z - a.wz) : a.home.yaw;
    a.heading += clamp(turnBy(a.heading, want), -2.6 * dt, 2.6 * dt);
    a.obj.rotation.y = a.heading;
    const b = a.obj.userData, t = this.time, bob = Math.sin(clamp((a.look - 3.6) / 0.9, 0, 1) * PI);
    poseEnemy(a.obj, { t, dt, speed: 0, phase: 0, yaw: 0, attack: 0, alert: false, squash: 0 });
    // a small step to one side and down, for good manners
    b.body.position.y -= bob * 0.07; b.body.position.x += bob * 0.05;
    for (const s of ['L', 'R']) {
      const e = s === 'L' ? -1 : 1;
      b['arm' + s].rotation.set(-0.62, 0, e * 0.02); b['elbow' + s].rotation.set(-1.35, 0, -e * 0.62); b['hand' + s].rotation.set(-0.3, 0, 0);
      b['leg' + s].rotation.x -= bob * 0.3; b['knee' + s].rotation.x += bob * 0.55;
    }
    b.head.rotation.set(-0.06 + Math.sin(t * 0.7) * 0.03, Math.sin(t * 0.37) * 0.12, Math.sin(t * 0.51) * 0.10);
    b.handR.getWorldPosition(_P); a.obj.worldToLocal(_P); const x = _P.x, y = _P.y, z = _P.z;
    b.handL.getWorldPosition(_P); a.obj.worldToLocal(_P);
    a.held.position.set((x + _P.x) / 2, (y + _P.y) / 2 + 0.05, (z + _P.z) / 2 + 0.03);
    a.held.material.opacity = 0.75 + Math.sin(t * 1.7) * 0.08;
  },

  /** The one thing in reach that is nearest. */
  underInteractions() {
    const u = this.delveRoom.userData, p = this.p, had = this.f.under, can = [];
    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
    const offer = (x, y, z, reach, label, run) => {
      const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
      if (d < reach && Math.abs(y - p.y) < 1.6) can.push({ d: d - (dx * fx + dz * fz) / (d || 1) * 0.6, label, run });
    };
    offer(LADDER.x, 0, LADDER.z, 1.9, 'CLIMB OUT', () => this.exitDelve());
    offer(LAST_DOOR.x, BILLOW, LAST_DOOR.z, 2.3, had.open ? 'GO THROUGH' : had.key ? 'TURN THE KEY' : 'TRY THE DOOR', () => {
      if (!had.open && !had.key) { this.audio.sfx('error'); this.ui.toast('LOCKED. SOMEBODY DOWN HERE WILL HAVE THE KEY'); return; }
      const first = !had.open; had.open = 1;
      this.outOfBillows();
      if (first) { this.ui.toast('A WAY BETWEEN THE UNDERTHING AND THE STACKS'); this.save(); }
    });
    for (const [k, f] of Object.entries(FINDS)) if (!had.found[k]) offer(f.x, f.y, f.z, 1.9, 'PICK UP  ·  ' + f.name, () => {
      had.found[k] = 1; u.finds[k].visible = false;
      this.audio.sfx('chest'); this.ui.bigTitle(f.name, f.note); this.save();
    });
    if (!this.ui.say) offer(u.auri.wx, TWELVE, u.auri.wz, 2.6, had.met ? 'AURI' : 'SAY HELLO', () => this.talkToAuri());
    if (!can.length) return;
    const best = can.sort((a, b) => a.d - b.d)[0];
    this.ui.setPrompt(best.label, 'KeyE');
    if (this.input.hit('KeyE', 'Pad_a')) best.run();
  },

  /** She takes one thing at a time, and always gives one back. */
  talkToAuri() {
    const f = this.f, had = f.under, a = this.delveRoom.userData.auri, say = text => this.ui.speech(a, had.met ? 'AURI' : 'A GIRL WITH A LIGHT IN HER HANDS', text);
    a.look = 4.5;
    if (!had.met) { say(HELLO); had.met = 1; this.save(); return; }
    const has = Object.keys(FINDS).find(k => had.found[k] && !had.given[k]);
    if (has) {
      const gift = GIVES[Object.keys(had.given).length];
      had.given[has] = 1; gift.gain(f);
      say(gift.say);
      this.audio.sfx(gift.what === 'AN IRON SPOKE' ? 'orb' : 'chest');
      this.ui.bigTitle(gift.what, gift.note || 'YOU HAVE ' + f.orbs);
      this.save();
      return;
    }
    const n = had.talks = (had.talks || 0) + 1, lost = Object.keys(FINDS).filter(k => !had.found[k]);
    say(n === 1 ? ASKS : lost.length && n % 2 === 0 ? HINTS[lost[(n / 2 - 1) % lost.length]] : TALK[(n >> 1) % TALK.length]);
  },
};
