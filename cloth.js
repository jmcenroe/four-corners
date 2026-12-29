/* ============================================================
   CLOTH — the hero's cloak, as cloth rather than as a tube.

   A net of points hung from the shoulders and moved by nothing but
   weight, air and what it runs into. It lives in world space, so it
   lags, swings wide on a turn and settles because the man in it moved,
   not because anything told it to. The points are drawn as a finer
   surface curved through them.

   One cloak, one draw call, about a hundred points. Too dear for a
   crowd and not meant for one.
   ============================================================ */

import { bodyMaterial } from './humanoid.js';
import { pushFromBox, pushFromRound } from './solids.js';

const THREE = window.THREE;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

const COLS = 13, ROWS = 10;             // the net
const FINE = 3;                         // drawn squares to one of its own
const HELD = 3;                         // rows that lie on the shoulders
const STEP = 1 / 120;

/* Where the held rows lie, in the space of the chest bone, as a share of
   the way round from the left edge to the right. The first is under the
   collar, the third is over the points of the shoulders. */
const YOKE = [
  { arc: 2.25, rx: 0.112, rz: 0.106, y: 0.216, z: -0.012 },
  { arc: 1.95, rx: 0.205, rz: 0.150, y: 0.204, z: -0.022 },
  { arc: 1.66, rx: 0.292, rz: 0.190, y: 0.125, z: -0.028 },
];
const DROP = 0.112;                     // between rows below that
const HEM = 1.55;                       // width at the bottom, in metres

export function makeCloak(chest, colors) {
  const N = COLS * ROWS;
  const at = new Float32Array(N * 3), was = new Float32Array(N * 3), pin = new Float32Array(HELD * COLS * 3);
  const id = (r, c) => r * COLS + c;

  for (let r = 0; r < HELD; r++) for (let c = 0; c < COLS; c++) {
    const y = YOKE[r], a = lerp(-y.arc, y.arc, c / (COLS - 1));
    pin.set([Math.sin(a) * y.rx, y.y - Math.abs(Math.sin(a)) * 0.012, y.z - Math.cos(a) * y.rz], (r * COLS + c) * 3);
  }

  // what holds the net together: along, down, across, and against folding flat
  const links = [];
  const width = r => {
    const last = YOKE[HELD - 1], w = Math.hypot(last.rx, last.rz) / Math.SQRT2 * last.arc * 2;
    return lerp(w, HEM, clamp((r - HELD + 1) / (ROWS - HELD), 0, 1)) / (COLS - 1);
  };
  const tie = (r, c, r2, c2, len, give) => { if (r2 < ROWS && c2 >= 0 && c2 < COLS && r2 >= HELD) links.push([id(r, c) * 3, id(r2, c2) * 3, len, give]); };
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    tie(r, c, r, c + 1, width(r), 1);
    if (r >= HELD - 1) {
      tie(r, c, r + 1, c, DROP, 1);
      const d = Math.hypot(DROP, width(r));
      tie(r, c, r + 1, c + 1, d, 0.35); tie(r, c, r + 1, c - 1, d, 0.35);
      tie(r, c, r + 2, c, DROP * 2, 0.10);
    }
    tie(r, c, r, c + 2, width(r) * 2, 0.045);
  }
  const A = new Uint16Array(links.map(l => l[0])), B = new Uint16Array(links.map(l => l[1]));
  const LEN = new Float32Array(links.map(l => l[2])), GIVE = new Float32Array(links.map(l => l[3]));

  /* The surface that is drawn: a curve through the points both ways, worked
     out once as four weights a side. */
  const W = (COLS - 1) * FINE + 1, H = (ROWS - 1) * FINE + 1;
  const pos = new Float32Array(W * H * 3), nor = new Float32Array(W * H * 3), col = new Float32Array(W * H * 3);
  const idx = [];
  const c0 = new THREE.Color(), light = new THREE.Color(colors.light), mid = new THREE.Color(colors.mid), dark = new THREE.Color(colors.dark);
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const v = r / (H - 1), edge = r >= H - 2 || c < 1 || c > W - 2;
    c0.copy(mid).lerp(light, Math.max(0, 0.7 - v * 4)).lerp(dark, v * 0.35);
    if (edge) c0.copy(colors.trim ? new THREE.Color(colors.trim) : dark);
    c0.multiplyScalar(0.96 + 0.08 * Math.abs(Math.sin(c * 12.9898 + r * 4.1)));
    c0.toArray(col, (r * W + c) * 3);
    if (r < H - 1 && c < W - 1) { const a = r * W + c; idx.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); }
  }
  const spline = (n) => {
    const m = (n - 1) * FINE + 1, at4 = new Uint16Array(m * 4), w4 = new Float32Array(m * 4);
    for (let i = 0; i < m; i++) {
      const k = Math.min(n - 2, Math.floor(i / FINE)), t = i / FINE - k, t2 = t * t, t3 = t2 * t;
      [k - 1, k, k + 1, k + 2].forEach((q, j) => { at4[i * 4 + j] = clamp(q, 0, n - 1); });
      w4.set([-0.5 * t3 + t2 - 0.5 * t, 1.5 * t3 - 2.5 * t2 + 1, -1.5 * t3 + 2 * t2 + 0.5 * t, 0.5 * t3 - 0.5 * t2], i * 4);
    }
    return [at4, w4];
  };
  const [cAt, cW] = spline(COLS), [rAt, rW] = spline(ROWS);

  const geo = new THREE.BufferGeometry();
  const P = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  const Q = new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', P); geo.setAttribute('normal', Q);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, bodyMaterial({ side: THREE.DoubleSide }));
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  mesh.userData.noOutline = true;       // it has no inside for a shell to hide behind

  return {
    mesh, chest, at, was, pin, A, B, LEN, GIVE, fresh: true, left: 0, home: new THREE.Vector3(),
    cAt, cW, rAt, rW, W, H, pos, nor, P, Q, rows: new Float32Array(ROWS * W * 3),
    solids: Array.from({ length: 10 }, () => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), r: 0.1 })),
  };
}

const _at = [0, 0];
/* The floor at a place, from the nine points round him. */
function floorUnder(e, x, z) {
  const u = clamp((x - e.x) / e.span + 1, 0, 1.999), v = clamp((z - e.z) / e.span + 1, 0, 1.999);
  const i = u | 0, j = v | 0, f = u - i, g = v - j, F = e.floor, k = j * 3 + i;
  return (F[k] * (1 - f) + F[k + 1] * f) * (1 - g) + (F[k + 3] * (1 - f) + F[k + 4] * f) * g;
}
/* A wall or a post he is standing against: the cloth lies on it, and does
   not hang through it. */
const OFF = 0.045;
function offTheWalls(e, at, i) {
  _at[0] = at[i]; _at[1] = at[i + 2];
  const y = at[i + 1];
  let hit = false;
  for (const b of e.boxes) if (y > b.lo && y < b.hi) hit = pushFromBox(b, b.x, b.z, OFF, _at) || hit;
  for (const q of e.rounds) hit = pushFromRound(q[0], q[1], q[2] + OFF, _at) || hit;
  if (e.wall) for (let k = 0; k < 2; k++) if (Math.abs(_at[k]) > e.wall - OFF) { _at[k] = Math.sign(_at[k]) * (e.wall - OFF); hit = true; }
  if (hit) { at[i] = _at[0]; at[i + 2] = _at[1]; }
}

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _inv = new THREE.Matrix4();

/* What the cloth can run into: his back, his legs and his arms. */
function bodyOf(k, u) {
  const set = (i, a, b, r) => { k.solids[i].a.setFromMatrixPosition(a.matrixWorld); k.solids[i].b.setFromMatrixPosition(b.matrixWorld); k.solids[i].r = r; };
  set(0, u.hips, u.neck, 0.172);
  set(1, u.legL, u.kneeL, 0.115); set(2, u.legR, u.kneeR, 0.115);
  set(3, u.kneeL, u.footL, 0.095); set(4, u.kneeR, u.footR, 0.095);
  // the skirt of his tunic, which stands off his legs
  const o = k.solids[7]; o.a.copy(k.solids[0].a); o.b.copy(o.a).add(k.solids[1].b).add(k.solids[2].b).multiplyScalar(1 / 3); o.r = 0.225;
  set(5, u.armL, u.elbowL, 0.100); set(6, u.armR, u.elbowR, 0.100);
  set(8, u.elbowL, u.handL, 0.085); set(9, u.elbowR, u.handR, 0.085);
}

export function moveCloak(k, rig, dt, s) {
  const u = rig.userData, { at, was, pin, A, B, LEN, GIVE } = k;
  rig.updateWorldMatrix(true, true);
  const root = _v.setFromMatrixPosition(rig.matrixWorld);
  // carried somewhere else, or let go of for a while: start again from rest
  const jumped = root.distanceTo(k.home) > 2.5 + dt * 60;
  const near = s.near || null;            // what stands round him, from `roundHisCloak`
  // on a lift the air in the car goes with him, or the cloak is over his head all the way down
  if (near && near.seated && !jumped) for (let i = 0; i < at.length; i++) { const d = root.getComponent(i % 3) - k.home.getComponent(i % 3); at[i] += d; was[i] += d; }
  else if (near && near.carried && !jumped) { const up = root.y - k.home.y; for (let i = 1; i < at.length; i += 3) { at[i] += up; was[i] += up; } }
  k.home.copy(root);
  const m = k.chest.matrixWorld, floor = root.y + 0.03;
  const swim = s.state === 'swim', surface = root.y + 0.03;
  if (k.fresh || jumped) {
    for (let i = 0; i < COLS * ROWS; i++) {
      const r = Math.floor(i / COLS), h = Math.min(r, HELD - 1) * COLS + i % COLS;
      _w.fromArray(pin, h * 3).applyMatrix4(m);
      _w.y -= Math.max(0, r - HELD + 1) * DROP * 0.98;
      _w.toArray(at, i * 3); _w.toArray(was, i * 3);
    }
    k.fresh = false; k.left = STEP * 30;
  }
  bodyOf(k, u);

  // the shoulders go to where they are now over the whole of the frame
  const held = HELD * COLS;
  const from = k.from || (k.from = new Float32Array(held * 3)), to = k.to || (k.to = new Float32Array(held * 3));
  from.set(at.subarray(0, held * 3));
  for (let i = 0; i < held; i++) { _w.fromArray(pin, i * 3).applyMatrix4(m); _w.toArray(to, i * 3); }

  k.left = Math.min(k.left + dt, STEP * 8);
  const n = Math.floor(k.left / STEP);
  k.left -= n * STEP;
  const fall = (swim ? -1.2 : -9.8) * STEP * STEP, t = s.t;
  const keep = Math.exp(-(swim ? 5 : 1.1) * STEP), air = swim ? 5.5 : 1.7;
  // a breath of wind, never quite steady
  const wx = Math.sin(t * 0.31) * 0.7 + Math.sin(t * 1.7) * 0.25, wz = Math.cos(t * 0.23) * 0.7 + Math.sin(t * 2.3) * 0.2;

  /* Thrown over his head or round his front it would lie there, on his own
     shoulders, until something shook it off. So past those two it is drawn
     back where it belongs, harder the further it has gone. */
  const me = m.elements, ux = me[4], uy = me[5], uz = me[6], fx = me[8], fy = me[9], fz = me[10];

  for (let step = 1; step <= n; step++) {
    const f = step / n;
    for (let i = 0; i < held * 3; i++) { was[i] = at[i]; at[i] = from[i] + (to[i] - from[i]) * f; }

    for (let r = HELD; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const i = (r * COLS + c) * 3;
      let vx = (at[i] - was[i]) * keep, vy = (at[i + 1] - was[i + 1]) * keep, vz = (at[i + 2] - was[i + 2]) * keep;
      /* Air pushes on the flat of the cloth and slides along it. That one
         rule is what lifts a cloak behind a running man and lets it fall
         when he stops. */
      const l = (r * COLS + Math.max(0, c - 1)) * 3, g = (r * COLS + Math.min(COLS - 1, c + 1)) * 3;
      const a = i - COLS * 3, b = Math.min(ROWS - 1, r + 1) * COLS * 3 + c * 3;
      const ex = at[g] - at[l], ey = at[g + 1] - at[l + 1], ez = at[g + 2] - at[l + 2];
      const dx = at[b] - at[a], dy = at[b + 1] - at[a + 1], dz = at[b + 2] - at[a + 2];
      let nx = ey * dz - ez * dy, ny = ez * dx - ex * dz, nz = ex * dy - ey * dx;
      const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
      const gust = Math.sin(t * 9 + r * 1.1 + c * 0.7) * 0.5 + Math.sin(t * 15.7 - r * 0.8 + c * 1.9) * 0.3;
      const rx = vx - wx * STEP, ry = vy, rz = vz - wz * STEP;
      const fast = Math.hypot(rx, ry, rz) / STEP;
      const push = (rx * nx + ry * ny + rz * nz) * (1 + gust * 0.8) * Math.min(0.5, air * (0.40 + fast * 0.040) * STEP * 2);
      vx -= nx * push + rx * air * 0.05 * STEP; vy -= ny * push; vz -= nz * push + rz * air * 0.05 * STEP;
      was[i] = at[i]; was[i + 1] = at[i + 1]; was[i + 2] = at[i + 2];
      at[i] += vx; at[i + 1] += vy + fall; at[i + 2] += vz;
    }

    for (let pass = 0; pass < 4; pass++) {
      for (let j = 0; j < A.length; j++) {
        const a = A[j], b = B[j];
        const dx = at[b] - at[a], dy = at[b + 1] - at[a + 1], dz = at[b + 2] - at[a + 2];
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
        // cloth goes slack; it does not push back much
        const e = (d - LEN[j]) / d * GIVE[j] * (d < LEN[j] ? 0.35 : 1);
        if (a < held * 3) { at[b] -= dx * e; at[b + 1] -= dy * e; at[b + 2] -= dz * e; }
        else { const h = e * 0.5; at[a] += dx * h; at[a + 1] += dy * h; at[a + 2] += dz * h; at[b] -= dx * h; at[b + 1] -= dy * h; at[b + 2] -= dz * h; }
      }
      if (pass % 2 === 0) continue;
      for (let i = held * 3; i < at.length; i += 3) {
        const gx = at[i] - me[12], gy = at[i + 1] - me[13], gz = at[i + 2] - me[14];
        const over = (gx * ux + gy * uy + gz * uz - 0.17) * 0.16, past = (gx * fx + gy * fy + gz * fz - 0.05) * 0.10;
        if (over > 0) { at[i] -= ux * over; at[i + 1] -= uy * over; at[i + 2] -= uz * over; }
        if (past > 0) { at[i] -= fx * past; at[i + 1] -= fy * past; at[i + 2] -= fz * past; }
        // it floats, but it lies on his back before it lies on the water
        if (swim && at[i + 1] > surface) at[i + 1] = surface;
        for (let q = 0; q < 10; q++) {
          const o = k.solids[q], bx = o.b.x - o.a.x, by = o.b.y - o.a.y, bz = o.b.z - o.a.z;
          const px = at[i] - o.a.x, py = at[i + 1] - o.a.y, pz = at[i + 2] - o.a.z;
          const h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1);
          const qx = px - bx * h, qy = py - by * h, qz = pz - bz * h, d2 = qx * qx + qy * qy + qz * qz;
          if (d2 < o.r * o.r && d2 > 1e-8) {
            const e = o.r / Math.sqrt(d2) - 1;
            at[i] += qx * e; at[i + 1] += qy * e; at[i + 2] += qz * e;
          }
        }
        if (near) {
          offTheWalls(near, at, i);
          if (!swim) { const g = floorUnder(near, at[i], at[i + 2]) + 0.03; if (at[i + 1] < g) at[i + 1] = g; }
        } else if (!swim && s.ground !== false && at[i + 1] < floor) at[i + 1] = floor;
      }
    }
  }
  if (!n) at.set(to);
  draw(k, rig);
}

/* Out along the rows, then down the columns, then the way each spot faces. */
function draw(k, rig) {
  const { at, rows, cAt, cW, rAt, rW, W, H, pos, nor } = k;
  const e = _inv.copy(rig.matrixWorld).invert().elements;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < W; c++) {
    let x = 0, y = 0, z = 0;
    for (let j = 0; j < 4; j++) { const i = (r * COLS + cAt[c * 4 + j]) * 3, w = cW[c * 4 + j]; x += at[i] * w; y += at[i + 1] * w; z += at[i + 2] * w; }
    const o = (r * W + c) * 3;
    rows[o] = e[0] * x + e[4] * y + e[8] * z + e[12];
    rows[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
    rows[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
  }
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    let x = 0, y = 0, z = 0;
    for (let j = 0; j < 4; j++) { const i = (rAt[r * 4 + j] * W + c) * 3, w = rW[r * 4 + j]; x += rows[i] * w; y += rows[i + 1] * w; z += rows[i + 2] * w; }
    const o = (r * W + c) * 3;
    pos[o] = x; pos[o + 1] = y; pos[o + 2] = z;
  }
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const l = (r * W + Math.max(0, c - 1)) * 3, g = (r * W + Math.min(W - 1, c + 1)) * 3;
    const a = (Math.max(0, r - 1) * W + c) * 3, b = (Math.min(H - 1, r + 1) * W + c) * 3;
    const ex = pos[g] - pos[l], ey = pos[g + 1] - pos[l + 1], ez = pos[g + 2] - pos[l + 2];
    const dx = pos[b] - pos[a], dy = pos[b + 1] - pos[a + 1], dz = pos[b + 2] - pos[a + 2];
    const o = (r * W + c) * 3;
    let nx = ey * dz - ez * dy, ny = ez * dx - ex * dz, nz = ex * dy - ey * dx;
    const L = Math.hypot(nx, ny, nz) || 1;
    nor[o] = nx / L; nor[o + 1] = ny / L; nor[o + 2] = nz / L;
  }
  k.P.needsUpdate = true; k.Q.needsUpdate = true;
}
