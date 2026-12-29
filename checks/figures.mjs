/* Everybody in the game, built for real and looked at from all round, one dot
   to the centimetre, without a browser. `bodies.test.mjs` asks the questions.

   A new `make…` in actors.js is in the line-up by itself. If it takes
   something other than a number, say what in `ASKED`. */
import { existsSync } from 'node:fs';

const at = new URL('../standalone/node_modules/three/build/three.module.js', import.meta.url);
/* The one check that needs an install: `npm --prefix standalone ci`. */
export const ready = existsSync(at);

let THREE, A, H;
if (ready) {
  THREE = { ...await import(at) };
  globalThis.window = Object.assign(globalThis.window || {}, { THREE });
  const any = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : any, set: () => true, apply: () => any, construct: () => any });
  globalThis.document = { createElement: () => any };
  A = await import('../actors.js');
  H = await import('../humanoid.js');
}
export { THREE, A, H };

const count = n => Array.from({ length: n }, (_, i) => [i]);
/* What to ask a builder for, where it is not simply 0 to 4. */
const ASKED = ready ? {
  makePlayer: [[0]], makeScholar: A.SCHOLAR_KEYS.map(k => [k]), makePatient: count(8), makePorter: count(4), makeElder: count(2), makeHouseholder: count(2), makeGiller: count(6),
  makeTraveller: [...count(5), [1, true], [2, false, true]], makeArtificer: count(4), makeStudent: count(4), makeDocker: count(6), makeChild: count(12),
} : {};
/** [name, builder] for everybody on two legs. */
export function everybody() {
  const out = [];
  for (const [name, make] of Object.entries(A)) {
    if (!/^make[A-Z]/.test(name)) continue;
    const one = make(...(ASKED[name] || [[0]])[0]).userData;
    if (!one || !one.handR) continue;
    const list = ASKED[name] || (make.length || /^\w*\s*\w+\(\w+ = /.test(String(make)) ? count(5) : [[]]);
    for (const args of list) out.push([`${name}(${args.join(', ')})`, () => make(...args)]);
  }
  return out;
}

/** Put somebody in the pose the game would, a second into it. */
export function pose(obj, speed = 0, phase = 0, more = {}) {
  const u = obj.userData, n = 30;
  for (let i = 0; i < n; i++) {
    const s = { t: i / 60, dt: 1 / 60, speed, phase: phase - (n - 1 - i) * 0.02, yaw: 0, attack: 0, alert: false, squash: 0, ...more };
    if (u.sword) A.posePlayer(obj, { state: 'ground', hasSword: true, drawn: false, vy: 0, ...s }); else { u.stride = s.phase; A.poseEnemy(obj, s); }
  }
}

/** Every triangle of somebody as they stand: { P: corners, T: [what, one-sided, colour] of each }. */
export function surface(obj) {
  obj.updateMatrixWorld(true);
  const P = [], T = [], v = new THREE.Vector3(), col = new THREE.Color(), u = obj.userData, under = (o, top) => { for (; o; o = o.parent) if (o === top) return true; return false; };
  obj.traverse(m => {
    if (!m.isMesh || m.userData.isShell || m.material.isShaderMaterial || m.material.transparent) return;
    for (let o = m; o; o = o.parent) if (!o.visible) return;
    const g = m.geometry, pos = g.attributes.position, ix = g.index, all = ix ? Math.min(ix.count, g.drawRange.count) : pos.count, X = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i); if (m.isSkinnedMesh) m.applyBoneTransform(i, v);
      v.applyMatrix4(m.matrixWorld).toArray(X, i * 3);
    }
    const made = m.isSkinnedMesh && g.userData.made, one = m.material.side === THREE.FrontSide;
    const what = under(m, u.handR) || under(m, u.handL) ? 'held' : under(m, u.crown) ? 'hat' : 'gear';
    const paint = g.attributes.color; let k = -1;
    for (let i = 0; i < all; i += 3) {
      while (made && k + 1 < made.length && made[k + 1][1] <= i) k++;
      for (let c = 0; c < 3; c++) { const j = (ix ? ix.getX(i + c) : i + c) * 3; P.push(X[j], X[j + 1], X[j + 2]); }
      const hue = paint ? col.fromBufferAttribute(paint, ix ? ix.getX(i) : i) : m.material.color || col.set(0);
      T.push([made ? made[k][0] || 'body' : what, one, [hue.r, hue.g, hue.b]]);
    }
  });
  return { P, T };
}

/** Look at a surface from `turn` round it and `high` up, both in radians.
    `each` is given, for every dot, what is there from the front to the back:
    [depth, what, 'front' or, if it is not drawn from this side, 'back', colour]. */
export function look({ P, T }, turn, high, each, dot = 0.01) {
  const ct = Math.cos(turn), st = Math.sin(turn), ch = Math.cos(high), sh = Math.sin(high), dots = new Map(), q = new Float64Array(9);
  for (let t = 0; t < T.length; t++) {
    for (let c = 0; c < 3; c++) {
      const x = P[t * 9 + c * 3], y = P[t * 9 + c * 3 + 1], z = P[t * 9 + c * 3 + 2], d = x * st + z * ct;
      q[c * 3] = (x * ct - z * st) / dot; q[c * 3 + 1] = (y * ch - d * sh) / dot; q[c * 3 + 2] = -(d * ch + y * sh);
    }
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = q, area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (Math.abs(area) < 1e-6) continue;
    const x1 = Math.max(ax, bx, cx), y1 = Math.max(ay, by, cy);
    for (let y = Math.ceil(Math.min(ay, by, cy)); y <= y1; y++) for (let x = Math.ceil(Math.min(ax, bx, cx)); x <= x1; x++) {
      const a = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / area, b = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / area, c = 1 - a - b;
      if (a < 0 || b < 0 || c < 0) continue;
      const k = (y + 2048) * 4096 + x + 2048, hit = [a * az + b * bz + c * cz, T[t][0], area > 0 || !T[t][1] ? 'front' : 'back', T[t][2]];
      const was = dots.get(k); if (was) was.push(hit); else dots.set(k, [hit]);
    }
  }
  for (const [k, hits] of dots) { hits.sort((p, r) => p[0] - r[0]); each(hits, (k % 4096 - 2048) * dot, (Math.floor(k / 4096) - 2048) * dot); }
  return dots.size;
}

/** Roll the same dice every time from here on, so that a check either always
    fails or never does. What is made once and kept rolls them as well, so the
    first time everybody on the road is made and put away. Each file of checks
    runs by itself, so nobody else gets these dice. */
let made = false;
export function dice(Folk, seed) {
  const roll = n => { let a = n | 0; Math.random = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  if (!made) {
    roll(1);
    const g = Object.assign(Object.create(Folk), { scene: { add() {} } });
    for (let i = 0; i < 150; i++) g.makeRoadParty(500);
    made = true;
  }
  roll(seed);
}
