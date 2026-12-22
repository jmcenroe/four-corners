/* ============================================================
   MOTION — how a body gets from one place, or one pose, to another.

   Feet lead. A gait here is not a set of joint angles swung on a sine:
   it is the path a foot takes, down and back at exactly the speed of
   the ground, then up and forward to the next step. The joints are
   solved from that, so a knee can only fold the way it is built to and
   a planted foot stays planted at any speed.

   Swords are the same idea for a hand: a stroke is where the hand and
   the blade are at each beat, and the arm is solved to put them there.

   Conventions, for every rig: facing +z, limbs hang down -y, and a
   positive rotation.x swings a limb backwards.
   ============================================================ */

const THREE = window.THREE;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const ease = (a, b, v) => smooth((v - a) / (b - a));
const TAU = Math.PI * 2;

/* ============================================================
   Limbs
   ============================================================ */
/** Two bones to a point (z, y) from the root joint. `sign` is the way the
    middle joint folds: +1 a human knee or a horse's foreleg, -1 a hock. */
function reach2(U, F, z, y, sign = 1) {
  const r = clamp(Math.hypot(z, y), Math.abs(U - F) + 0.02, (U + F) * 0.9995);
  const fold = Math.PI - Math.acos(clamp((U * U + F * F - r * r) / (2 * U * F), -1, 1));
  const lead = Math.acos(clamp((U * U + r * r - F * F) / (2 * U * r), -1, 1));
  return { root: Math.atan2(-z, -y) - sign * lead, mid: sign * fold };
}

/** What a two-legged rig is made of, read off it once. */
function frame(u) {
  if (u.frame) return u.frame;
  const thigh = -u.kneeL.position.y;
  const shin = u.footL ? -u.footL.position.y : u.shin;
  const leg = thigh + shin, hip = u.hips.position.y;
  return (u.frame = {
    thigh, shin, leg, k: leg / 0.84,
    // hips low enough that a nearly straight leg reaches the ground
    drop: Math.max(0, hip - leg * 0.985),
    stand: Math.min(hip, leg * 0.985),
    side: Math.abs(u.legL.position.x),
    upper: -u.elbowR.position.y, fore: -u.handR.position.y,
    shoulder: u.armR.position.clone(),
  });
}

/* ============================================================
   Two legs
   ============================================================ */
/* Stride length grows more slowly than speed: going faster is partly
   longer steps and partly quicker ones. `k` is leg length against the
   hero's, so short people take short quick steps. */
const strideLength = (v, k = 1) => k * Math.pow(Math.max(v, 0.05) / Math.sqrt(k), 0.58);

/** Radians of stride a second. One turn is two steps; 0 is the L foot landing. */
export function strideRate(v, k = 1) {
  return v < 0.05 ? 0 : TAU * v / strideLength(v, k);
}

/* Where one foot is, `c` of the way round its own cycle.
   z ahead of the hip, y above the ground, tilt toe-down. */
function footPath(c, g) {
  const { A, duty, run, k } = g;
  const rise = lerp(0.06, 0.10, run) * k;
  if (c < duty) {
    // down: carried straight back with the ground, heel first, off the toe
    const s = c / duty;
    return {
      z: A * (1 - 2 * s),
      y: rise * smooth((s - 0.58) / 0.42),
      tilt: lerp(-0.28, -0.05, run) * (1 - smooth(s / 0.2)) + lerp(0.55, 0.8, run) * smooth((s - 0.55) / 0.45),
    };
  }
  // up: a walk skims through, a run folds the heel toward the seat
  const s = (c - duty) / (1 - duty);
  const kick = Math.sin(Math.PI * clamp(s / 0.45, 0, 1)) * lerp(0.02, 0.10, run) * k;
  const cast = Math.sin(Math.PI * clamp((s - 0.6) / 0.4, 0, 1)) * lerp(0.01, 0.06, run) * k;
  return {
    z: lerp(-A, A, smooth(s)) - kick + cast,
    y: rise * (1 - s) * (1 - s)
      + Math.pow(Math.sin(Math.PI * Math.pow(s, 0.85)), 1.25) * lerp(0.05, 0.26 + 0.12 * g.fast, run) * k,
    tilt: lerp(lerp(0.55, 0.8, run), lerp(-0.28, -0.05, run), ease(0.25, 0.95, s)),
  };
}

function gaitOf(v, k) {
  const L = strideLength(v, k);
  const A = Math.min(0.31 * L, 0.40 * k);
  return {
    k, A, duty: 2 * A / L,
    // people break into a run at about the same leg-relative speed
    run: ease(1.9, 3.4, v / Math.sqrt(k)),
    fast: ease(6, 12, v / Math.sqrt(k)),
    go: clamp(v / 0.7, 0, 1),
  };
}

/* Put both feet at given spots and stand the body over them. `feet` is
   [L, R], each { z, x, y, tilt }; `py` moves the hips. `lift`, if given,
   says how far the ground at a spot stands above the ground at the body. */
function stand(u, feet, py, s) {
  const f = frame(u);
  const lift = s.plant && s.lift;
  const g = feet.map((ft, i) => lift ? clamp(lift((i ? 1 : -1) * f.side + (ft.x || 0), ft.z), -0.4, 0.4) : 0);
  // the hips go down to whichever foot is lower; the other knee folds to suit
  const low = Math.min(0, g[0], g[1]) - (s.crouch || 0) + py;
  u.body.position.y = low - f.drop + (s.hop || 0);
  const slope = lift ? Math.atan(s.pitch || 0) : 0;
  feet.forEach((ft, i) => {
    const hip = i ? u.legR : u.legL, knee = i ? u.kneeR : u.kneeL, foot = i ? u.footR : u.footL;
    const y = -f.stand + ft.y + g[i] - low;
    const j = reach2(f.thigh, f.shin, ft.z, y);
    const x = (ft.x || 0) + (i ? 1 : -1) * 0.012;
    hip.rotation.set(j.root, 0, Math.atan2(x, -y));
    knee.rotation.set(j.mid, 0, 0);
    if (foot) foot.rotation.set(clamp(ft.tilt - slope - j.root - j.mid, -0.7, 0.9), 0, 0);
  });
}

/** Walking, running and standing still, for anything on two legs. */
export function walk(u, s, dt) {
  const f = frame(u), v = s.speed;
  const g = gaitOf(v, f.k);
  const c = (((s.phase / TAU) % 1) + 1) % 1, t = s.t;
  const { run, go, A } = g;
  // which way the body is travelling against the way it faces
  const fwd = s.fwd ?? 1, side = s.side || 0;

  const feet = [c, (c + 0.5) % 1].map((ci, i) => {
    const p = footPath(ci, g);
    // standing: feet under the hips, one a touch ahead
    return {
      z: p.z * fwd * go + (1 - go) * (i ? -0.035 : 0.04) * f.k,
      x: p.z * side * go * 0.8 + (i ? -1 : 1) * run * f.side * 0.45,   // a runner's feet fall nearly in line
      y: p.y * go,
      tilt: p.tilt * go * lerp(-0.4, 1, clamp(fwd * 2 + 0.5, 0, 1)),
    };
  });

  /* The hips. Walking they ride over a stiff leg, lowest with both feet
     down; running they sink onto a bent one and are thrown between steps. */
  const span = f.leg - Math.sqrt(f.leg * f.leg - A * A);
  const wv = Math.cos(2 * TAU * c), rv = -Math.cos(2 * TAU * (c - g.duty / 2));
  const py = go * lerp(-span * (0.62 + 0.32 * wv), -span * 0.95 - 0.015 * f.k + rv * 0.042 * f.k, run)
    + (1 - go) * Math.sin(t * 1.9) * 0.004;
  stand(u, feet, py, s);

  // hips turn with the leading leg, shoulders against them, head stays level
  const sw = Math.cos(TAU * c) * go * fwd, sway = Math.sin(TAU * c) * go;
  const lean = s.lean ?? lerp(0.03, lerp(0.13, 0.22, g.fast), run) * go;
  const bank = s.bank || 0;
  u.hips.rotation.set(0, sw * lerp(0.09, 0.15, run), sway * lerp(0.045, 0.03, run));
  u.chest.rotation.set((s.hunch || 0.03) + lean + Math.sin(t * 1.9) * 0.014 * (1 - go),
    -sw * lerp(0.17, 0.38, run), -sway * lerp(0.06, 0.04, run) - bank);
  u.body.position.x = -sway * 0.022 * (1 - run) * f.k + Math.sin(t * 0.7) * 0.008 * (1 - go);
  u.neck.rotation.set(-lean * 0.75 + (s.nod || 0), sw * lerp(0.08, 0.22, run) + (s.headYaw || 0), bank * 0.6);

  /* Arms go with the opposite leg. Walking they hang and swing from the
     shoulder; running the elbow closes to a right angle and drives. */
  const amp = lerp(0.40, lerp(0.72, 0.95, g.fast), run) * go;
  for (const i of [0, 1]) {
    const back = (i ? -1 : 1) * Math.cos(TAU * c + 0.15) * clamp(fwd * 3, -1, 1);
    const arm = i ? u.armR : u.armL, elbow = i ? u.elbowR : u.elbowL, o = i ? 1 : -1;
    arm.rotation.set(back * amp - lerp(0.03, -0.12, run) * go + 0.02, -o * 0.28 * run, o * lerp(0.13, 0.17, run));
    elbow.rotation.set(-lerp(0.20 + 0.22 * go * (0.5 - back * 0.5), 1.55 - back * 0.32, run), 0, 0);
  }
  u.handL.rotation.set(0, 0, 0); u.handR.rotation.set(0, 0, 0);

  // a staff or a spear is carried upright, not swung about like the arm
  if (u.pole) {
    u.armR.rotation.x = u.armR.rotation.x * 0.45 - 0.25;
    u.elbowR.rotation.x = -0.95;
    u.handR.rotation.x = -(u.armR.rotation.x + u.elbowR.rotation.x) - 0.06 - lean;
  }
}

/** Feet set apart and still: `sink` is how far the knees give. A body that
    is already walking keeps its own feet. */
export function brace(u, s, ahead, behind, sink) {
  if (s.stepping) return;
  const k = frame(u).k;
  stand(u, [
    { z: ahead * k, x: -0.02 * k, y: 0, tilt: 0 },
    { z: -behind * k, x: 0.03 * k, y: behind > 0.15 ? 0.03 * k : 0, tilt: behind > 0.15 ? 0.3 : 0 },
  ], -sink * k, s);
}

/* ============================================================
   Hands and blades
   ============================================================ */
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
const _d = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion();
const _m = new THREE.Matrix4(), _n = new THREE.Matrix4();

/** Bend an arm so its hand is at `at`, in the chest's own space, with the
    elbow toward `pole`. */
export function reachHand(arm, elbow, hand, at, pole) {
  const U = -elbow.position.y, F = -hand.position.y;
  _d.copy(at).sub(arm.position);
  const r = clamp(_d.length(), Math.abs(U - F) + 0.03, (U + F) * 0.995);
  _d.normalize();
  const fold = Math.PI - Math.acos(clamp((U * U + F * F - r * r) / (2 * U * F), -1, 1));
  // the hand as the bent arm sees it, before the shoulder turns
  const hy = -(U + F * Math.cos(fold)) / r, hz = F * Math.sin(fold) / r;
  _x.crossVectors(_d, pole);
  if (_x.lengthSq() < 1e-6) _x.set(1, 0, 0);
  _x.normalize();
  _z.crossVectors(_x, _d);
  _m.makeBasis(_x, _d, _z);
  // local x, the local hand direction, and their cross
  _n.makeBasis(_y.set(1, 0, 0), _p.set(0, hy, hz), new THREE.Vector3(0, -hz, hy));
  arm.quaternion.setFromRotationMatrix(_m.multiply(_n.transpose()));
  elbow.rotation.set(-fold, 0, 0);
}

/** Turn a hand so the thing in it points along `dir` (chest space) with
    its edge leading toward `edge`. `along` and `flat` are how it sits in the hand. */
function aimBlade(arm, elbow, hand, dir, edge, along, flat) {
  _y.copy(dir).normalize();
  _z.copy(edge).addScaledVector(_y, -edge.dot(_y));
  if (_z.lengthSq() < 1e-6) _z.set(0, 0, 1).addScaledVector(_y, -_y.z);
  _z.normalize();
  _x.crossVectors(_y, _z);
  _m.makeBasis(_x, _y, _z);
  _d.copy(along).normalize(); _p.copy(flat).addScaledVector(_d, -flat.dot(_d)).normalize();
  _n.makeBasis(new THREE.Vector3().crossVectors(_d, _p), _d, _p);
  _q.setFromRotationMatrix(_m.multiply(_n.transpose()));
  _r.copy(arm.quaternion).multiply(elbow.quaternion).invert();
  hand.quaternion.copy(_r.multiply(_q));
}

/* A stroke, beat by beat. Each row: when, the hand, the way the blade
   points, how far the shoulders are wound (+ winds the sword side back),
   how far the chest is folded forward, and how deep the lunge is.
   0.34 is when it bites, for every stroke: the game's clock says so.

   The three run into each other: the first finishes low across the body,
   the second is lifted from there and brought straight down, the third
   comes back up out of where that ended to where the first begins. */
const GUARD = [0.20, -0.12, 0.30, -0.15, 0.72, 0.62, 0.12, 0.05, 0.15];
const STROKES = {
  1: [   // down across the body from the sword side
    [0.00, ...GUARD],
    [0.15, 0.34, 0.36, -0.10, 0.30, 0.62, -0.72, 0.62, -0.05, 0.10],
    [0.34, 0.04, 0.02, 0.50, -0.30, 0.10, 0.95, -0.10, 0.20, 0.85],
    [0.50, -0.30, -0.26, 0.26, -0.80, -0.48, 0.20, -0.62, 0.30, 1.00],
    [0.66, -0.32, -0.28, 0.20, -0.82, -0.38, 0.02, -0.66, 0.26, 0.90],
    [1.00, ...GUARD],
  ],
  2: [   // overhead, and heavy
    [0.00, -0.10, -0.10, 0.30, -0.45, 0.35, 0.60, -0.25, 0.12, 0.30],
    [0.17, 0.12, 0.52, -0.02, 0.02, 0.42, -0.90, 0.30, -0.24, 0.05],
    [0.34, 0.05, 0.05, 0.50, -0.02, 0.22, 0.97, -0.05, 0.30, 1.00],
    [0.48, 0.00, -0.20, 0.42, -0.06, -0.50, 0.86, -0.14, 0.46, 1.15],
    [0.68, 0.00, -0.22, 0.38, -0.10, -0.42, 0.88, -0.14, 0.40, 1.05],
    [1.00, ...GUARD],
  ],
  0: [   // back up and across, from low on the far side
    [0.00, -0.12, -0.20, 0.30, -0.50, -0.10, 0.70, -0.30, 0.20, 0.35],
    [0.15, -0.27, -0.20, 0.18, -0.82, -0.36, -0.30, -0.70, 0.22, 0.25],
    [0.34, 0.12, 0.05, 0.50, 0.10, 0.16, 0.96, 0.05, 0.12, 0.85],
    [0.50, 0.44, 0.28, 0.12, 0.72, 0.62, -0.18, 0.58, -0.02, 0.95],
    [0.66, 0.44, 0.30, 0.06, 0.66, 0.66, -0.34, 0.62, -0.02, 0.80],
    [1.00, ...GUARD],
  ],
  thrust: [
    [0.00, 0.22, -0.10, 0.12, 0.00, 0.10, 1.00, 0.20, 0.05, 0.20],
    [0.15, 0.26, 0.02, -0.16, -0.05, 0.02, 1.00, 0.70, -0.05, 0.00],
    [0.34, 0.06, 0.06, 0.52, -0.04, 0.02, 1.00, -0.45, 0.26, 1.10],
    [0.48, 0.05, 0.05, 0.54, -0.04, 0.00, 1.00, -0.50, 0.28, 1.15],
    [1.00, 0.22, -0.10, 0.12, 0.00, 0.10, 1.00, 0.20, 0.05, 0.20],
  ],
};

/** The row between the beats, on a curve that passes through every one. */
const _row = new Float32Array(9), _ahead = new Float32Array(9);
function beat(rows, t, out) {
  let i = 0;
  while (i < rows.length - 2 && t > rows[i + 1][0]) i++;
  const a = rows[Math.max(0, i - 1)], b = rows[i], c = rows[i + 1], d = rows[Math.min(rows.length - 1, i + 2)];
  const w = c[0] - b[0], s = clamp((t - b[0]) / w, 0, 1), s2 = s * s, s3 = s2 * s;
  for (let j = 0; j < 9; j++) {
    const m0 = i === 0 ? 0 : (c[j + 1] - a[j + 1]) / (c[0] - a[0]) * w;
    const m1 = i === rows.length - 2 ? 0 : (d[j + 1] - b[j + 1]) / (d[0] - b[0]) * w;
    out[j] = (2 * s3 - 3 * s2 + 1) * b[j + 1] + (s3 - 2 * s2 + s) * m0 + (3 * s2 - 2 * s3) * c[j + 1] + (s3 - s2) * m1;
  }
  return out;
}

const _at = new THREE.Vector3(), _dir = new THREE.Vector3(), _edge = new THREE.Vector3(), _pole = new THREE.Vector3();
// the strokes are written for the hero's arm; anyone else's is scaled to fit
const HERO = { x: 0.205, y: 0.132, arm: 0.58 };
function place(u, r) {
  const f = frame(u), k = (f.upper + f.fore) / HERO.arm;
  _at.set((r[0] - HERO.x) * k + f.shoulder.x, (r[1] - HERO.y) * k + f.shoulder.y, r[2] * k + f.shoulder.z);
  _dir.set(r[3], r[4], r[5]);
  // elbow out and down, and coming round in front as the hand goes overhead
  const up = ease(-0.15, 0.30, r[1]);
  _pole.set(0.8, lerp(-0.7, 0, up), lerp(-0.45, 0.55, up));
}

/** `grip` is how a weapon sits in the hand: the way it points, and its edge. */
export function strike(u, s, which, t, grip) {
  const rows = STROKES[which] || STROKES[1];
  const r = beat(rows, t, _row), n = beat(rows, Math.min(1, t + 0.03), _ahead);
  _edge.set(n[0] - r[0] + (n[3] - r[3]) * 0.8, n[1] - r[1] + (n[4] - r[4]) * 0.8, n[2] - r[2] + (n[5] - r[5]) * 0.8);
  /* The edge leads, but where the blade slows and turns back there is no way
     it is going, and it would spin in the hand. It has two edges, so take
     whichever is nearer to how he had it, and come round to it. */
  const held = u.edge || (u.edge = new THREE.Vector3(0, -0.6, 0.8));
  const sure = clamp(_edge.length() * 4, 0, 1);
  _edge.normalize();
  if (_edge.dot(held) < 0) _edge.negate();
  held.lerp(_edge, 1 - Math.exp(-22 * sure * (s.dt || 1 / 60)));
  _edge.copy(held).normalize();
  place(u, r);
  brace(u, s, 0.10 + r[8] * 0.24, 0.10 + r[8] * 0.20, 0.02 + r[8] * 0.07);
  // the turn starts in the hips and the shoulders carry it further
  if (!s.stepping) u.hips.rotation.set(0, r[6] * 0.38, 0);
  u.chest.rotation.set(r[7], r[6] * 0.62, 0);
  u.neck.rotation.set(-r[7] * 0.6, -r[6] * 0.8, 0);
  reachHand(u.armR, u.elbowR, u.handR, _at, _pole);
  aimBlade(u.armR, u.elbowR, u.handR, _dir, _edge, grip.along, grip.edge);
  // the off arm goes the other way and keeps him over his feet
  u.armL.rotation.set(0.15 - r[6] * 0.5, 0, -0.55 - r[8] * 0.2);
  u.elbowL.rotation.set(-1.05, 0, 0);
  u.handL.rotation.set(0, 0, 0);
}

/** Sword drawn and nobody hit yet: point up and forward, rocking with the step. */
export function guard(u, s, grip) {
  const c = s.phase, m = clamp(s.speed / 4, 0, 1), run = ease(4, 9, s.speed);
  const r = _row;
  for (let j = 0; j < 9; j++) r[j] = GUARD[j];
  r[0] += 0.05 * run; r[1] += Math.sin(c * 2) * 0.018 * m - 0.10 * run; r[2] += Math.cos(c) * 0.05 * m - 0.10 * run;
  r[4] = lerp(r[4], -0.15, run); r[5] = lerp(r[5], 0.95, run);
  place(u, r);
  reachHand(u.armR, u.elbowR, u.handR, _at, _pole);
  aimBlade(u.armR, u.elbowR, u.handR, _dir, _edge.set(0, -0.6, 0.8), grip.along, grip.edge);
  if (u.edge) u.edge.copy(_edge);
}

/** Wound up and holding it. */
export function windUp(u, s, t, grip) {
  strike(u, s, 1, 0.15, grip);
  u.armR.rotation.x += Math.sin(t * 40) * 0.012;
}

/** Arm and blade straight out while the whole body goes round. */
export function whirl(u, s, grip) {
  brace(u, s, 0.16, 0.20, 0.10);
  u.hips.rotation.set(0, -0.15, 0);
  u.chest.rotation.set(0.16, -0.35, -0.06);
  u.neck.rotation.set(-0.05, -0.3, 0);
  place(u, WHIRL);
  reachHand(u.armR, u.elbowR, u.handR, _at, _pole);
  aimBlade(u.armR, u.elbowR, u.handR, _dir, _edge.set(-0.3, 0, 1), grip.along, grip.edge);
  u.armL.rotation.set(0.2, 0, -1.25);
  u.elbowL.rotation.set(-0.5, 0, 0);
}
const WHIRL = [0.72, 0.02, 0.18, 0.98, -0.06, 0.2];

/** Bow arm out, string hand from the grip to the jaw. Returns where the
    string hand is, so the string can follow it. */
export function drawBow(u, s, draw) {
  brace(u, s, 0.20, 0.17, 0.03);
  if (!s.stepping) u.hips.rotation.set(0, 0.35, 0);
  u.chest.rotation.set(0.02, 0.85 - u.hips.rotation.y, 0);
  u.neck.rotation.set(0, -0.8, 0);
  // straight ahead, as the turned chest sees it
  const c = Math.cos(0.85), n = Math.sin(0.85);
  const out = (x, y, z, v) => v.set(x * c - z * n, y, x * n + z * c);
  const L = u.armL.position;
  reachHand(u.armL, u.elbowL, u.handL, _at.copy(L).add(out(0, 0.02, 0.57, _dir)), _pole.set(-0.5, -1, 0));
  const gx = _at.x, gy = _at.y, gz = _at.z;
  out(0, 0, 1, _dir);
  aimBlade(u.armL, u.elbowL, u.handL, _dir, _edge.set(0, 1, 0), ALONG_ARM, UP_ARM);
  const back = lerp(0.26, 0.52, smooth(draw));
  _at.set(gx, gy, gz).addScaledVector(_dir, -back);
  reachHand(u.armR, u.elbowR, u.handR, _at, _pole.set(0.6, 0.25, -0.8));
  u.handR.rotation.set(0, 0, 0);
  return back;
}
const ALONG_ARM = new THREE.Vector3(0, -1, 0), UP_ARM = new THREE.Vector3(0, 0, 1);

/* ============================================================
   In the water
   ============================================================ */
/** Upright and treading with nowhere to go; laid out in a front crawl the
    moment there is. The root is at the surface, and the body hangs off it. */
export function swim(u, s) {
  const f = frame(u), hip = u.hips.position.y, c = s.phase;
  const go = ease(0.4, 2.2, s.speed);
  const cyc = o => (((c / TAU + o) % 1) + 1) % 1;

  /* One arm, round and round: hand in ahead, drawn down and back under
     him, out by the hip and over the top. More than half of it is spent
     pulling. */
  const crawl = o => {
    const k = cyc(o);
    if (k < 0.56) {
      const q = k / 0.56;
      return { x: lerp(-Math.PI, -0.05, smooth(q)), bend: -0.15 - Math.sin(Math.PI * q) * 0.95, up: 0 };
    }
    const q = (k - 0.56) / 0.44;
    return { x: lerp(-0.05, Math.PI, smooth(q)), bend: -0.15 - Math.sin(Math.PI * Math.min(1, q * 1.2)) * 1.25, up: Math.sin(Math.PI * q) };
  };
  const L = crawl(0), R = crawl(0.5);
  const roll = (L.up - R.up) * 0.5 * go;          // over onto the arm that is pulling

  const tilt = lerp(0.22, 1.40, go);
  const deep = lerp(0.60, 0.17, go) * f.k + Math.sin(c) * lerp(0.035, 0.015, go);
  u.body.rotation.set(tilt, roll, 0);
  // turn about the hips, and hang them `deep` below the surface
  _p.set(0, hip, 0).applyQuaternion(u.body.quaternion);
  u.body.position.set(-_p.x, -deep - _p.y, -_p.z);

  // legs: a flutter from the hip, or the round kick that holds a man up
  [[u.legL, u.kneeL, u.footL, 0, -1], [u.legR, u.kneeR, u.footR, Math.PI, 1]].forEach(([leg, knee, foot, o, m]) => {
    const beat = Math.sin(c * 3 + o), late = Math.sin(c * 3 + o - 1.1);
    const e = c + o;
    leg.rotation.set(lerp(-0.55 + Math.sin(e) * 0.28, 0.02 + beat * 0.24, go), 0,
      m * lerp(0.30 + Math.cos(e) * 0.16, 0.03, go));
    knee.rotation.set(lerp(1.05 + Math.cos(e) * 0.45, 0.14 + late * 0.14, go), 0, 0);
    if (foot) foot.rotation.set(lerp(0.3, 0.75, go), 0, 0);
  });
  u.hips.rotation.set(0, -roll * 0.35, 0);
  u.chest.rotation.set(lerp(0.05, -0.10, go), roll * 0.25, 0);

  // arms: the crawl, or sculling flat just under the surface
  const scull = Math.sin(c * 1.5);
  const arm = (a, e, h, k, m) => {
    a.rotation.set(k.x, 0, m * (0.10 + k.up * 0.30));
    e.rotation.set(k.bend, 0, 0);
    if (go < 1) {
      _q.setFromEuler(_e.set(-0.75, m * (0.2 + scull * 0.45), m * 0.95));
      a.quaternion.slerp(_q, 1 - go);
      e.rotation.x = lerp(-0.75, k.bend, go);
    }
    h.rotation.set(0, 0, 0);
  };
  arm(u.armL, u.elbowL, u.handL, L, -1);
  arm(u.armR, u.elbowR, u.handR, R, 1);

  // face down but looking ahead, and round to the side for air as one arm comes over
  const air = Math.pow(R.up, 1.5) * go;
  u.neck.rotation.set(lerp(-0.18, -0.62, go) + air * 0.25, -roll + air * 0.75 + (s.headYaw || 0) * (1 - go), 0);
}
const _e = new THREE.Euler();

/* ============================================================
   Four legs
   ============================================================ */
/* When each hoof lands, as a fraction of the stride, in the order the
   legs are built: near fore, off fore, near hind, off hind. A walk is
   four even beats, hind then fore on the same side; a trot is two, on
   the diagonals; a canter is three and then a moment with none down. */
const WALK = [0.25, 0.75, 0.00, 0.50];
const TROT = [0.50, 1.00, 0.00, 0.50];
const CANTER = [0.62, 1.32, 0.32, 0.00];

const horseStride = v => 1.25 * Math.pow(Math.max(v, 0.1), 0.55);
export function horseRate(v) { return v < 0.05 ? 0 : TAU * v / horseStride(v); }

export function gallopAlong(u, s) {
  const v = s.speed, c = s.phase / TAU, t = s.t;
  const L = horseStride(v), A = Math.min(0.31 * L, 0.43), duty = 2 * A / L;
  const go = clamp(v / 0.8, 0, 1), trot = ease(1.9, 2.9, v), canter = ease(6.2, 7.6, v);
  /* The back: level at a walk, up twice a stride at a trot, rocking end
     to end at a canter. */
  const bob = go * (lerp(0.010, 0.035, trot) * -Math.cos(2 * TAU * (c - duty / 2)) * (1 - canter)
    + canter * 0.06 * Math.sin(TAU * (c - 0.1)));
  const rock = canter * 0.09 * Math.sin(TAU * (c + 0.12)) + go * (1 - trot) * 0.012 * Math.sin(2 * TAU * c);
  u.lift = bob;
  u.torso.position.y = 1.08 + bob;
  u.torso.rotation.x = rock;
  u.torso.rotation.z = Math.sin(TAU * c) * 0.022 * go * (1 - trot);

  u.legs.forEach((l, i) => {
    const at = lerp(lerp(WALK[i], TROT[i], trot), CANTER[i], canter);
    const ci = (((c - at) % 1) + 1) % 1;
    let z, y, curl;
    if (ci < duty) {
      const q = ci / duty;
      z = A * (1 - 2 * q); y = 0.05 * smooth((q - 0.8) / 0.2);
      curl = 0.5 * smooth((q - 0.75) / 0.25);
    } else {
      const q = (ci - duty) / (1 - duty);
      z = lerp(-A, A, smooth(q)) - Math.sin(Math.PI * clamp(q / 0.4, 0, 1)) * 0.05;
      y = 0.05 * (1 - q) * (1 - q) + Math.sin(Math.PI * q) * lerp(0.10, l.front ? 0.26 : 0.20, trot);
      curl = 0.5 * (1 - q) + Math.sin(Math.PI * q) * lerp(0.7, 1.1, trot);
    }
    z *= go; y *= go; curl *= go;
    // resting a hind leg, as a standing horse does
    const root = l.leg.position.y;
    const j = reach2(l.upper, l.lowerLen, z + (l.front ? 0 : -0.04), -(root - l.sole) + y, l.front ? 1 : -1);
    l.leg.rotation.x = j.root;
    l.lower.rotation.x = j.mid;
    // the hoof stands flat, and folds back under as the leg comes through
    l.foot.rotation.x = -(j.root + j.mid) + curl;
  });

  // the head nods once a step at a walk, holds steady at a trot, pumps at a canter
  const nod = go * (lerp(0.07, 0.015, trot) * Math.sin(2 * TAU * c + 0.6) * (1 - canter) + canter * 0.13 * Math.sin(TAU * c - 0.5));
  const stretch = lerp(0, 0.28, canter);
  const graze = (1 - go) * (0.05 + Math.sin(t * 0.5 + s.seed) * 0.05);
  u.neck.rotation.x = 0.62 + stretch + nod + graze - rock;
  u.head.rotation.x = 0.35 - nod * 0.6 - stretch * 0.5;
  u.neck.rotation.y = Math.sin(t * 0.37 + s.seed) * 0.08 * (1 - go);

  // the tail hangs, swings with the hips, and streams when there is wind of going
  u.tail.forEach((n, i) => {
    n.rotation.x = (i ? 0.04 : 0.32) + go * trot * 0.14 + canter * 0.16
      + Math.sin(TAU * c * 2 - i * 0.7) * 0.03 * go;
    n.rotation.z = Math.sin(t * 1.3 + s.seed - i * 0.6) * 0.09 + Math.sin(TAU * c - i * 0.6) * 0.08 * go;
  });
}

/* ============================================================
   From one pose to the next
   ============================================================ */
/* Every state writes its pose outright, so changing state used to throw
   a joint across a hundred degrees between two frames. Blending the
   poses would mean running two at once and would drag behind a moving
   one. This keeps the difference instead: at the change, note how far
   the body is from where the new pose wants it, then let that gap close
   while the new pose plays at full speed on top. Nothing lags, and after
   `over` seconds the pose is exact again — which is what lets a stroke
   ease in and still land on its own frame. */
const JOINTS = ['body', 'hips', 'chest', 'neck', 'armL', 'armR', 'elbowL', 'elbowR', 'handL', 'handR',
  'legL', 'legR', 'kneeL', 'kneeR', 'footL', 'footR'];
const NONE = new THREE.Quaternion();

export function settle(u, key, over, dt) {
  let b = u.blend;
  if (!b) {
    const joints = JOINTS.filter(j => u[j]).map(j => u[j]);
    b = u.blend = {
      joints, key, t: 0, over: 0, at: new THREE.Vector3(), off: new THREE.Vector3(),
      seen: joints.map(() => new THREE.Quaternion()), gap: joints.map(() => new THREE.Quaternion()),
    };
  } else if (b.key !== key) {
    b.key = key; b.t = 0; b.over = over;
    b.joints.forEach((j, i) => b.gap[i].copy(b.seen[i]).multiply(_q.copy(j.quaternion).invert()));
    b.off.copy(b.at).sub(u.body.position);
  }
  b.t += dt;
  const left = b.t < b.over ? 1 - smooth(b.t / b.over) : 0;
  if (left > 0) {
    b.joints.forEach((j, i) => j.quaternion.premultiply(_q.copy(NONE).slerp(b.gap[i], left)));
    u.body.position.addScaledVector(b.off, left);
  }
  b.joints.forEach((j, i) => b.seen[i].copy(j.quaternion));
  b.at.copy(u.body.position);
}

/** Each figure keeps its own stride, so nobody's legs depend on how the
    thing that moves them happens to count. */
export function stepOn(u, s, rate) {
  const dt = s.dt ?? clamp(s.t - (u.posedAt ?? s.t), 0, 0.1);
  u.posedAt = s.t;
  if (u.stride === undefined) u.stride = (s.phase || 0) % TAU;
  u.stride = (u.stride + rate * dt) % (TAU * 64);
  return dt;
}
export const legScale = u => frame(u).k;
