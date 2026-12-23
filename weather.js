/* ============================================================
   WEATHER — rain and snow that come from somewhere and go on

   A handful of systems cross the sheet from the west, a mile or two wide.
   Where they are is worked out from the hour and the file's own land, so
   nothing is saved: the same day always had the same weather, and a file
   opened again finds the storm it was closed in.

   What falls is one question (`fallAt`), whether it is snow is another
   (`snowfallAt` in world.js), and what is left lying is `Lying`, a coarse
   sheet of the whole land that fills under a system and melts after it.
   Nothing here draws.
   ============================================================ */

import { WORLD, hash2, heightAt, climateAt, frost, snowShare } from './world.js';
import { yearAt, coldOf } from './season.js';

/** Days between one system and the next. */
const GAP = 0.29;
/** The way they go. The clouds and their shadows go the same way. */
const HEADING = Math.atan2(0.42, 0.91);
const ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

const known = new Map();
/** The `k`th system: where it is halfway through its life, and which way it goes. */
function system(k) {
  const key = WORLD.seed + ':' + k;
  let s = known.get(key);
  if (s) return s;
  const r = n => hash2(k, n, 7717);
  const a = HEADING + (r(1) - 0.5) * 0.7, wide = 1000 + r(2) * 900;
  s = {
    mid: (k + r(3)) * GAP, x: (r(4) * 2 - 1) * WORLD.halfX, z: (r(5) * 2 - 1) * WORLD.halfZ,
    ux: Math.cos(a), uz: Math.sin(a), pace: 9000 + r(6) * 3500,      // metres in a day
    wide, deep: wide * (0.65 + r(7) * 0.3), hard: 0.65 + r(8) * 0.35, ragged: r(9) * 6.28,
  };
  if (known.size > 400) known.clear();
  known.set(key, s);
  return s;
}

/** Every system anywhere near the sheet on day `t`, and where its middle is. */
export function systemsAt(t) {
  const out = [], over = 2 * (Math.hypot(WORLD.halfX, WORLD.halfZ) + 2000);
  const reach = Math.ceil(over / 9000 / GAP);
  for (let k = Math.floor(t / GAP) - reach; k <= Math.floor(t / GAP) + reach; k++) {
    const s = system(k), on = (t - s.mid) * s.pace, x = s.x + s.ux * on, z = s.z + s.uz * on;
    if (Math.abs(x) < WORLD.halfX + 2200 && Math.abs(z) < WORLD.halfZ + 2200) out.push({ s, x, z });
  }
  return out;
}

/** How hard one system is falling at x, z: nothing at its edge, all of it a
    third of the way in. */
function under({ s, x: cx, z: cz }, x, z) {
  const dx = x - cx, dz = z - cz;
  if (dx * dx + dz * dz > s.wide * s.wide * 1.45) return 0;
  const along = (dx * s.ux + dz * s.uz) / s.deep, across = (dz * s.ux - dx * s.uz) / s.wide;
  const a = Math.atan2(across, along);
  const rim = 1 + 0.13 * Math.sin(a * 3 + s.ragged) + 0.07 * Math.sin(a * 7 - s.ragged * 2);
  return ease((1 - Math.hypot(along, across) / rim) / 0.34) * s.hard;
}

/** How hard it is raining or snowing at x, z on day `t`, 0 to 1. */
export function fallAt(x, z, t, about = systemsAt(t)) {
  let most = 0;
  for (const q of about) most = Math.max(most, under(q, x, z));
  return most;
}

/** The nearest few systems he is not under, for the sky to show: which way,
    the cosine of half their width, and how plainly they are seen. */
export function frontsFrom(x, z, t, out, about = systemsAt(t)) {
  const seen = [];
  for (const q of about) {
    const dx = q.x - x, dz = q.z - z, d = Math.hypot(dx, dz), r = (q.s.wide + q.s.deep) * 0.42;
    const plain = ease((d / r - 0.75) / 0.5) * ease((r + 3600 - d) / 2600) * q.s.hard;
    if (plain > 0.01) seen.push([dx / d, dz / d, Math.cos(Math.asin(Math.min(0.96, r / d))), plain]);
  }
  seen.sort((a, b) => b[3] - a[3]);
  out.forEach((v, i) => (seen[i] ? v.set(...seen[i]) : v.set(0, 0, 1, 0)));
}

/* ---------------- what is left lying ---------------- */
const STEPS = 48;              // to a day: a step is twenty odd seconds
const BACK = 7;                // days back it is worked out from: what fell before has settled to nothing much
const FILL = 6.5, SETTLE = 0.45, MELT = 6;     // a day, at the full
const W = 128, H = Math.round(W * WORLD.halfZ / WORLD.halfX);

export class Lying {
  constructor() {
    this.w = W; this.h = H;
    this.bytes = new Uint8Array(W * H);        // what the shaders read
    this.was = new Float32Array(W * H);
    this.now = new Float32Array(W * H);
    this.frost = new Float32Array(W * H);
    this.newLand();
  }

  /** The land has changed: ask how cold each part of it is again. */
  newLand() {
    this.step = null;
    this.any = false;
    this.ready = false;
  }

  _survey() {
    this.ready = true;
    for (let j = 0, i = 0; j < H; j++) for (let c = 0; c < W; c++, i++) {
      const x = ((c + 0.5) / W * 2 - 1) * WORLD.halfX, z = ((j + 0.5) / H * 2 - 1) * WORLD.halfZ;
      this.frost[i] = frost(Math.max(WORLD.seaLevel, heightAt(x, z)), climateAt(x, z).temp);
    }
  }

  _advance(n) {
    const t = n / STEPS, cold = coldOf(yearAt(0, t)), about = systemsAt(t), { now, frost: f } = this;
    this.was.set(now);
    for (let j = 0, i = 0; j < H; j++) {
      const z = ((j + 0.5) / H * 2 - 1) * WORLD.halfZ;
      for (let c = 0; c < W; c++, i++) {
        const share = snowShare(f[i], cold);
        if (share === 0 && now[i] === 0) continue;
        const fall = share > 0 ? fallAt(((c + 0.5) / W * 2 - 1) * WORLD.halfX, z, t, about) * share : 0;
        now[i] = Math.max(0, Math.min(1, now[i] + (fall * FILL - 0.02 - now[i] * SETTLE - (1 - share) * MELT) / STEPS));
      }
    }
  }

  /** Bring the ground up to day `t`. True when the bytes have changed. */
  update(t) {
    if (!this.ready) this._survey();
    const want = Math.floor(t * STEPS) + 1;
    if (this.step === null || want < this.step || want - this.step > BACK * STEPS) {
      this.now.fill(0);
      this.step = want - BACK * STEPS;
      this.shown = null;
    }
    while (this.step < want) this._advance(++this.step);
    const k = Math.round((t * STEPS - want + 1) * 64) / 64, show = want + k;
    if (show === this.shown) return false;
    this.shown = show;
    let any = 0;
    for (let i = 0; i < this.bytes.length; i++) {
      any |= this.bytes[i] = (this.was[i] + (this.now[i] - this.was[i]) * k) * 255 + 0.5;
    }
    this.any = any > 0;
    return true;
  }

  /** How much is lying at x, z, 0 to 1, as the shaders read it. */
  at(x, z) {
    const u = Math.max(0, Math.min(W - 1.001, (x / WORLD.halfX + 1) / 2 * W - 0.5));
    const v = Math.max(0, Math.min(H - 1.001, (z / WORLD.halfZ + 1) / 2 * H - 0.5));
    const c = Math.floor(u), j = Math.floor(v), a = u - c, b = v - j, i = j * W + c, d = this.bytes;
    return ((d[i] * (1 - a) + d[i + 1] * a) * (1 - b) + (d[i + W] * (1 - a) + d[i + W + 1] * a) * b) / 255;
  }
}
