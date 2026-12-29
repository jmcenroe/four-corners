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

/* Nobody walks like anybody else. Each figure gets a manner of its own:
   how far the arms go, how much bounce, how upright, which side leads. */
let born = 0;
const hash = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
function mannerOf(u) {
  if (u.manner) return u.manner;
  const n = ++born, q = k => hash(n * 7 + k) * 2 - 1;
  return (u.manner = {
    seed: n * 13.7, arms: 1 + q(1) * 0.28, bounce: 1 + q(2) * 0.30, lean: q(3) * 0.05,
    roll: 1 + q(4) * 0.45, odd: q(5) * 0.14, elbow: q(6) * 0.12, wide: q(7) * 0.02, pace: 1 + q(8) * 0.06,
  });
}
/** A value that goes somewhere, stays there a while, and goes somewhere
    else: how a person shifts his weight or looks about. -1 to 1. */
function drift(seed, t, every, quick = 3) {
  const i = Math.floor(t / every), f = t / every - i;
  return lerp(hash(seed + i), hash(seed + i + 1), smooth(f * quick)) * 2 - 1;
}

/** What a two-legged rig is made of, read off it once. */
function frame(u) {
  if (u.frame) return u.frame;
  const thigh = -u.kneeL.position.y;
  const shin = u.footL ? -u.footL.position.y : u.shin;
  const leg = thigh + shin, hip = u.hips.position.y;
  return (u.frame = {
    thigh, shin, leg, k: leg / 0.84,
    // hips low enough that a nearly straight leg stands on its sole, which is
    // as far below the ankle as the hip is higher than the leg is long
    drop: Math.max(0, Math.min(hip, leg) - leg * 0.985),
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
const strideLength = (v, k = 1) => {
  const q = Math.max(v, 0.05) / Math.sqrt(k);
  return k * Math.pow(q, 0.58) * lerp(0.92, 1, ease(1.9, 3.4, q));     // a walker does not reach for it
};

/** Radians of stride a second. One turn is two steps; 0 is the L foot landing. */
export function strideRate(v, k = 1) {
  return v < 0.05 ? 0 : TAU * v / strideLength(v, k);
}

/* Where one foot is, `c` of the way round its own cycle.
   z ahead of the hip, y above the ground, tilt toe-down. */
function footPath(c, g) {
  const { A, duty, run, k, trail } = g;
  const rise = lerp(0.06, 0.13, run) * k;
  if (c < duty) {
    // down: carried straight back with the ground, heel first, off the toe
    const s = c / duty;
    return {
      z: A * (1 - 2 * s) - trail,
      y: rise * smooth((s - 0.58) / 0.42),
      tilt: lerp(-0.28, -0.05, run) * (1 - smooth(s / 0.2)) + lerp(0.55, 0.8, run) * smooth((s - 0.55) / 0.45),
    };
  }
  // up: a walk skims through, a run folds the heel toward the seat
  const s = (c - duty) / (1 - duty);
  const kick = Math.sin(Math.PI * clamp(s / 0.45, 0, 1)) * lerp(0.02, 0.10, run) * k;
  const cast = Math.sin(Math.PI * clamp((s - 0.6) / 0.4, 0, 1)) * lerp(0.01, 0.06, run) * k;
  return {
    z: lerp(-A, A, smooth(s)) - trail - kick + cast,
    y: rise * (1 - s) * (1 - s)
      + Math.pow(Math.sin(Math.PI * Math.pow(s, 0.85)), 1.25) * lerp(0.05, 0.26 + 0.12 * g.fast, run) * k,
    tilt: lerp(lerp(0.55, 0.8, run), lerp(-0.28, -0.05, run), ease(0.25, 0.95, s)),
  };
}

function gaitOf(v, k) {
  const L = strideLength(v, k);
  const A = Math.min(0.31 * L, 0.40 * k);
  // people break into a run at about the same leg-relative speed
  const run = ease(1.9, 3.4, v / Math.sqrt(k));
  return {
    k, A, duty: 2 * A / L, run,
    // a runner lands close under himself and pushes off from far behind
    trail: 0.11 * k * run,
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
  const c = (((s.phase / TAU) % 1) + 1) % 1, t = s.t, my = mannerOf(u);
  const { run, go, A } = g;
  // which way the body is travelling against the way it faces
  const fwd = s.fwd ?? 1, side = s.side || 0;

  const lead = drift(my.seed, t, 6.5) * (1 - go);
  const feet = [c, (c + 0.5) % 1].map((ci, i) => {
    const p = footPath(ci, g);
    // standing: feet under the hips, one a touch ahead
    return {
      z: p.z * fwd * go + (1 - go) * (i ? -0.05 : 0.05) * f.k,
      // a runner's feet fall nearly in line, a walker's close, and a man standing
      // keeps his where they are while his weight goes over one and then the other
      x: p.z * side * go * 0.8 + (i ? -1 : 1) * (lerp(0.22 * go, 0.62, run) * f.side - my.wide) - lead * 0.042 * f.k,
      y: p.y * go,
      tilt: p.tilt * go * lerp(-0.4, 1, clamp(fwd * 2 + 0.5, 0, 1)),
    };
  });

  /* The hips. Walking they ride over a stiff leg, lowest with both feet
     down; running they sink onto a bent one and are thrown between steps, high
     enough that the leg behind is nearly straight when it leaves. Any lower
     and he runs on his haunches, which is most of what looks stiff. */
  const span = f.leg - Math.sqrt(f.leg * f.leg - A * A);
  const wv = Math.cos(2 * TAU * c), rv = -Math.cos(2 * TAU * (c - g.duty / 2));
  const bob = 0.032 * f.k * my.bounce, reach = f.leg * 0.985;
  const high = Math.sqrt(reach * reach - (A - g.trail) * (A - g.trail)) - f.stand + bob * Math.cos(TAU * g.duty);
  const py = go * lerp(-span * (0.50 + 0.42 * wv * my.bounce), high + rv * bob, run)
    - (1 - go) * (0.010 + Math.abs(lead) * 0.006) * f.k;
  stand(u, feet, py, s);

  /* The turn starts in the hips and goes up him late: shoulders after hips,
     arms after shoulders, elbows after arms and hands last of all. Moved
     all on the one beat, every joint right, he is still a puppet. */
  const wave = late => Math.cos(TAU * c - late) * go * fwd;
  const still = 1 - go, y = s.turn || 0;
  const sw = wave(0), sway = Math.sin(TAU * c) * go;
  const lean = (s.lean * 1.25 || lerp(0.03, lerp(0.13, 0.22, g.fast), run) * go) + my.lean * (1 - run);
  const bank = s.bank || 0, breath = Math.sin(t * 1.7 + my.seed);
  // standing, the weight goes onto one leg, that hip rides up and the shoulders level it
  const onto = drift(my.seed, t, 6.5) * still;
  u.hips.rotation.set(lean * 0.25, sw * lerp(0.12, 0.20, run) + onto * 0.12, sway * lerp(0.075, 0.055, run) * my.roll + onto * 0.085);
  u.chest.rotation.set((s.hunch || 0.03) + lean * 0.75 + breath * 0.012 * still + Math.cos(2 * TAU * c - 0.9) * lerp(0.012, 0.035, run) * go,
    -wave(0.30) * lerp(0.24, 0.50, run) - u.hips.rotation.y * 0.3 + y * 0.22 * go - onto * 0.09,
    -sway * lerp(0.095, 0.075, run) * my.roll - onto * 0.12 - bank);
  u.body.position.x = -sway * 0.026 * (1 - run * 0.6) * f.k * my.roll + onto * 0.042 * f.k;
  // the head stays with the road, a little behind what the body does, and turns before it
  const look = (drift(my.seed + 5, t, 4.1, 5) * 0.38 * drift(my.seed + 9, t, 9)) * lerp(0.5, 1, still);
  u.neck.rotation.set(-lean * 0.85 + (s.nod || 0) - Math.cos(2 * TAU * c - 1.5) * lerp(0.02, 0.045, run) * go + drift(my.seed + 3, t, 5.3) * 0.05 * still,
    wave(0.45) * lerp(0.13, 0.30, run) + (s.headYaw || 0) + clamp(y, -0.9, 0.9) * 0.45 + look,
    bank * 0.7 + sway * 0.03 - onto * 0.03);

  /* Arms go with the opposite leg. Walking they hang and swing from the
     shoulder; running the elbow closes and drives, the hand coming up and
     in toward the breastbone in front and past the hip behind. */
  const amp = lerp(0.42, lerp(0.70, 0.92, g.fast), run) * go * my.arms;
  for (const i of [0, 1]) {
    const o = i ? 1 : -1, dir = -o * clamp(fwd * 3, -1, 1), at = l => Math.cos(TAU * c - l) * dir;
    const back = at(0.22), late = at(0.75), last = at(1.25), front = 0.5 - back * 0.5;
    const arm = i ? u.armR : u.armL, elbow = i ? u.elbowR : u.elbowL, hand = i ? u.handR : u.handL;
    arm.rotation.set(back * amp * (1 + o * my.odd) - lerp(0.05, 0.02, run) * go + 0.03 + breath * 0.008 * still - onto * o * 0.05,
      -o * (lerp(0.10, 0.22, run) + front * lerp(0.12, 0.42, run) * go),
      o * (lerp(0.105, 0.20, run) + breath * 0.010 * still - (1 - front) * 0.05 * run + Math.cos(2 * TAU * c) * 0.03 * run) - onto * 0.05);
    const bend = lerp(0.20 + my.elbow * o + go * (0.10 + 0.38 * (0.5 - late * 0.5)), lerp(1.42, 1.66, g.fast) - late * 0.42, run);
    elbow.rotation.set(-Math.max(0.06, bend), 0, 0);
    // wrists loose, so the hand trails the arm and flicks over at each end
    hand.rotation.set(last * lerp(0.16, 0.24, run) * go - 0.10 - 0.12 * run, 0, o * (0.06 - 0.10 * go));
  }

  // a sack on the shoulder, and the arm up round it
  if (u.load) {
    _at.copy(u.armR.position).add(_dir.set(0.265, 0.13, 0.13));      // flat against the side of it, not in it
    reachHand(u.armR, u.elbowR, u.handR, _at, _pole.set(1, -0.7, 0.1));
    u.handR.rotation.set(0, 0, 0.25);
    u.chest.rotation.z += 0.07; u.neck.rotation.z += 0.10;
  }
  // a staff or a spear is carried upright, not swung about like the arm
  if (u.pole) {
    u.armR.rotation.x = u.armR.rotation.x * 0.45 - 0.25;
    u.elbowR.rotation.x = -0.95;
    u.armR.rotation.z += 0.10;
    /* Upright is judged from the ground and not from the arm. Left to the arm
       it leans in, and stands across his face. */
    _q.copy(u.hips.quaternion).multiply(u.chest.quaternion).invert();
    aimBlade(u.armR, u.elbowR, u.handR, _dir.set(0.03, 1, 0.06 + lean * 0.5).applyQuaternion(_q), _edge.set(1, 0, 0).applyQuaternion(_q), UPWARD, SIDEWAYS);
  } else if (u.weapon) u.handR.rotation.x -= 0.70 * still;       // let hang, a club stands in the ground
}

/** Feet set apart and still: `sink` is how far the knees give. A body that
    is already walking keeps its own feet. */
export function brace(u, s, ahead, behind, sink, over = 0) {
  if (s.stepping) return;
  const k = frame(u).k;
  stand(u, [
    { z: (ahead - over) * k, x: -0.02 * k, y: 0, tilt: 0 },
    { z: (-behind - over) * k, x: 0.03 * k, y: behind > 0.15 ? 0.03 * k : 0, tilt: behind > 0.15 ? 0.3 : 0 },
  ], -sink * k, s);
  u.body.position.z = over * k;             // the hips go over the front foot; the feet stay put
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

/** One of a gang on a rope that runs past his `side` hip, `high` off the ground.
    `pull` is how far through the heave: he reaches up the rope, leans back on
    it and comes upright again. Null, he is letting it out through his hands. */
export function haul(rig, s, pull, side, high) {
  const u = rig.userData, k = frame(u).k, slack = pull === null;
  const back = slack ? 0.35 + Math.sin(s.t * 0.9 + high) * 0.1 : pull < 0.3 ? 1 - smooth(pull / 0.3) : pull < 0.85 ? smooth((pull - 0.3) / 0.55) : 1;
  brace(u, s, 0.34, 0.36, 0.10 + back * 0.05, lerp(0.10, -0.16, back));
  u.hips.rotation.set(lerp(0.16, -0.12, back), -side * 0.12, 0);
  u.chest.rotation.set(lerp(0.30, -0.24, back), -side * lerp(0.05, 0.30, back), 0);
  u.neck.rotation.set(lerp(-0.34, 0.14, back), side * 0.2, 0);
  rig.updateWorldMatrix(true, false); u.body.updateWorldMatrix(true, false); u.chest.updateWorldMatrix(true, false);
  for (const i of [0, 1]) {
    // one hand over the other along the rope, and neither ever off it
    const first = (i ? 1 : -1) === side, z = lerp(0.56, 0.20, back) + (first ? 0 : 0.20);
    _at.set(side * 0.2, high, z * k); rig.localToWorld(_at); u.chest.worldToLocal(_at);
    reachHand(i ? u.armR : u.armL, i ? u.elbowR : u.elbowL, i ? u.handR : u.handL, _at, _pole.set((i ? 1 : -1) * 0.7, -1, -0.2));
    (i ? u.handR : u.handL).rotation.set(-0.4, 0, 0);
  }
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
  brace(u, s, 0.12 + r[8] * 0.24, 0.12 + r[8] * 0.18, 0.02 + r[8] * 0.06, (r[8] - 0.35) * 0.13);
  // the turn starts in the hips and the shoulders carry it further
  const fold = r[6] * 0.10 * clamp(r[4] + 0.6, 0, 1);         // side bent over the arm that is wound up
  if (!s.stepping) u.hips.rotation.set(r[7] * 0.25, r[6] * 0.45, 0);
  u.chest.rotation.set(r[7] * 0.85, r[6] * (s.stepping ? 1 : 0.62), -fold);
  u.neck.rotation.set(-r[7] * 0.6, -r[6] * 0.9, fold * 0.7);
  reachHand(u.armR, u.elbowR, u.handR, _at, _pole);
  aimBlade(u.armR, u.elbowR, u.handR, _dir, _edge, grip.along, grip.edge);
  // the off arm goes the other way and keeps him over his feet
  const swing = r[6] * 0.9, out = clamp(r[8], 0, 1.2);
  u.armL.rotation.set(0.10 - swing * 0.75, 0.25 + swing * 0.3, -0.42 - out * 0.40);
  u.elbowL.rotation.set(-0.75 - Math.max(0, swing) * 0.75, 0, 0);
  u.handL.rotation.set(-0.25 + swing * 0.2, 0, 0.2);
  if (which === 'thrust') onShaft(u);
}

const inChest = (arm, elbow, hand, v) => v.applyQuaternion(hand.quaternion).applyQuaternion(elbow.quaternion).applyQuaternion(arm.quaternion);

/* The other hand on the shaft of a spear, a forearm ahead of the first. */
function onShaft(u) {
  const f = frame(u), k = (f.upper + f.fore) / HERO.arm;
  _pole.set(-0.6, -0.8, 0);
  u.handL.rotation.set(0, 0, 0);
  if (u.palm) _at.add(inChest(u.armR, u.elbowR, u.handR, _p.copy(u.palm)));     // where the shaft runs
  _at.addScaledVector(_dir.normalize(), 0.40 * k);
  reachHand(u.armL, u.elbowL, u.handL, _at, _pole);
  if (!u.palm) return;
  // the arm is solved to the wrist; bring it back until the palm is there instead
  _at.sub(inChest(u.armL, u.elbowL, u.handL, _p.copy(u.palm).setX(-u.palm.x)));
  reachHand(u.armL, u.elbowL, u.handL, _at, _pole);
}
/** A spear brought level at whoever is in front of it. */
export function level(u, s, grip) {
  const c = s.phase, m = clamp(s.speed / 4, 0, 1), r = _row, a = STROKES.thrust[0];
  for (let j = 0; j < 9; j++) r[j] = a[j + 1];
  r[1] += Math.sin(c * 2) * 0.02 * m + Math.sin(s.t * 1.9) * 0.008; r[2] += Math.cos(c) * 0.04 * m;
  u.chest.rotation.y = 0.35 + u.chest.rotation.y * 0.4; u.neck.rotation.y -= 0.35;
  place(u, r); _dir.set(-0.36, 0.05, 1);         // the chest is turned; the point is not
  reachHand(u.armR, u.elbowR, u.handR, _at, _pole);
  aimBlade(u.armR, u.elbowR, u.handR, _dir, _edge.set(1, 0, 0), grip.along, grip.edge);
  onShaft(u);
}

/* Three ways of having a crossbow: at the shoulder, held low, and nose down to
   be spanned. Where the palm on the grip is, from between his shoulders and in
   the chest's own turning; which way the nose goes, across and down; how the
   chest is turned; where each elbow hangs; how far ahead the other palm is, and
   how far round the stock. These were searched for, with nothing of it inside
   him and his wrists nearly straight; a check looks at them again. */
export const CARRY = {
  aim: { at: [0.2, 0.05, 0.33], nose: [0, 0], turn: 0.58, pole: [0.04, -1, -0.62], other: [-0.97, -0.44, 0.57], far: 0.21, round: 1.7 },
  low: { at: [0.12, -0.12, 0.41], nose: [-0.42, -0.9], turn: 0.48, pole: [-0.05, -0.98, 0.14], other: [-0.69, -0.5, -0.05], far: 0.19, round: 1.32 },
  span: { at: [0.17, -0.06, 0.34], nose: [-0.56, -1.16], turn: 0.18, pole: [0.2, -0.32, -0.8], other: [-1.2, -0.14, -0.4], far: 0.27, round: 1.2 },
};
const _way = new THREE.Vector3(), _over = new THREE.Vector3(), _palm = new THREE.Vector3(), _fist = new THREE.Quaternion(), _back = new THREE.Quaternion(), _m2 = new THREE.Matrix4(), _u = new THREE.Vector3(), _w = new THREE.Vector3();
/* A fist on a bar. A bar lies across the fingers, the hand's own z, thumb end
   to `_way`; `round` is which side of it the palm is on. The hand is turned
   first and the arm brought to wherever that leaves the wrist. */
function fist(arm, elbow, hand, palm, at, round, pole) {
  _z.copy(_way).normalize(); _u.copy(_over).addScaledVector(_z, -_over.dot(_z)).normalize(); _w.crossVectors(_u, _z);
  _x.copy(_w).multiplyScalar(Math.cos(round)).addScaledVector(_u, Math.sin(round)); _y.crossVectors(_z, _x);
  _fist.setFromRotationMatrix(_m2.makeBasis(_x, _y, _z));
  _palm.copy(palm).applyQuaternion(_fist).negate().add(at);
  reachHand(arm, elbow, hand, _palm, pole);
  hand.quaternion.copy(_r.copy(arm.quaternion).multiply(elbow.quaternion).invert().multiply(_fist));
}
/** How far round the bar the palm of the hand it hangs from is. */
export const HELD = { round: 2.618 };
/** A crossbow. `up` is 0 with it held low and 1 with it at his shoulder;
    `k` is how far through a shot he is: the nose goes down while the other hand
    brings the string back, then up, and it kicks when it goes. */
export function shoulder(u, s, up, k) {
  const span = k > 0 ? smooth(k / 0.10) * (1 - smooth((k - 0.28) / 0.14)) : 0, kick = k > 0.62 ? Math.exp(-(k - 0.62) * 14) : 0;
  const { aim, low, span: down } = CARRY, sway = Math.sin(s.t * 1.7) * 0.004, mix = (f, i) => { const q = c => i === undefined ? c[f] : c[f][i]; return lerp(lerp(q(low), q(aim), up), q(down), span); };
  const f = frame(u), K = (f.upper + f.fore) / HERO.arm, steady = up * (1 - span);
  u.chest.rotation.set(u.chest.rotation.x + span * 0.16 - kick * 0.08, mix('turn'), 0);
  u.neck.rotation.set(u.neck.rotation.x + span * 0.16, -mix('turn'), steady * 0.06);
  // the way he faces, as his chest sees it
  _back.copy(u.hips.quaternion).multiply(u.chest.quaternion).invert();       // `limber` shares this out with the spine afterwards
  const a = mix('nose', 0), b = mix('nose', 1) + kick * 0.10 + sway;
  _way.set(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)).applyQuaternion(_back);
  _over.set(-Math.sin(a) * Math.sin(b), Math.cos(b), -Math.cos(a) * Math.sin(b)).applyQuaternion(_back);
  _at.set(mix('at', 0) * K, (mix('at', 1) + sway) * K, (mix('at', 2) - kick * 0.015) * K); _at.y += f.shoulder.y; _at.z += f.shoulder.z;
  fist(u.armR, u.elbowR, u.handR, u.palm, _at, HELD.round, _pole.set(mix('pole', 0), mix('pole', 1), mix('pole', 2)));
  // the other one on the stock, or bringing the string back up it
  const far = lerp(mix('far'), 0.13, k > 0 && k < 0.30 ? smooth((k - 0.10) / 0.16) : span * (k > 0.28 ? 1 : 0));
  _at.addScaledVector(_way, far);
  fist(u.armL, u.elbowL, u.handL, _dir.copy(u.palm).setX(-u.palm.x), _at, mix('round'), _pole.set(mix('other', 0), mix('other', 1), mix('other', 2)));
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
const UPWARD = new THREE.Vector3(0, 1, 0), SIDEWAYS = new THREE.Vector3(1, 0, 0);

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

  // the back gathers and stretches over a canter, and swings behind the hips at a walk
  if (u.croup) u.croup.rotation.set(canter * 0.13 * Math.sin(TAU * (c + 0.34)), Math.sin(TAU * c) * 0.05 * go * (1 - canter), Math.sin(TAU * c + 0.8) * 0.035 * go * (1 - trot));

  // the tail hangs, swings with the hips, and streams when there is wind of going
  u.tail.forEach((n, i) => {
    n.rotation.x = (i ? 0.04 : 0.32) + go * trot * 0.14 + canter * 0.16
      + Math.sin(TAU * c * 2 - i * 0.7) * 0.03 * go;
    n.rotation.z = Math.sin(t * 1.3 + s.seed - i * 0.6) * 0.09 + Math.sin(TAU * c - i * 0.6) * 0.08 * go;
  });
}

/* ============================================================
   Things that are not people or horses
   ============================================================ */
/** A foot's way round, for legs that only have to be put down and picked
    up: planted and carried back with the ground, then lifted over. */
function tread(c, duty, A, high) {
  c = ((c % 1) + 1) % 1;
  if (c < duty) return { z: A * (1 - 2 * c / duty), y: 0, up: 0 };
  const q = (c - duty) / (1 - duty), up = Math.sin(Math.PI * Math.pow(q, 0.8));
  return { z: lerp(-A, A, smooth(q)), y: up * high, up };
}

/* A scrael: eight legs bent up over the body and down to points. The point is
   what is placed, and the leg is folded to reach it, out sideways. */
export function crawl(u, s, dt) {
  const v = s.speed, L = 0.36 + v * 0.11, duty = lerp(0.68, 0.5, clamp(v / 4, 0, 1));
  stepOn(u, s, v < 0.05 ? 0 : TAU * v / L);
  const c = u.stride / TAU, go = clamp(v / 0.6, 0, 1), t = s.t, A = duty * L / 2, k = s.attack || 0;
  // gathers, springs at 0.62, and drops back
  const rear = k > 0 ? smooth(k / 0.42) * (1 - smooth((k - 0.52) / 0.12)) : 0;
  const bite = k > 0 ? smooth((k - 0.5) / 0.12) * (1 - smooth((k - 0.68) / 0.32)) : 0;
  const bob = Math.sin(2 * TAU * c) * 0.035 * go + Math.sin(t * 2.3) * 0.012 * (1 - go);
  const cy = 0.56 + bob + rear * 0.16 - bite * 0.10;
  u.core.position.set(Math.sin(TAU * c) * 0.03 * go, cy, bite * 0.42 - rear * 0.16);
  u.core.rotation.set(0.06 - rear * 0.62 + bite * 0.40, Math.cos(TAU * c) * 0.10 * go, Math.sin(TAU * c) * 0.07 * go);
  u.legs.forEach((l, i) => {
    // neighbours on a side, and pairs across, are never up together
    const front = l.row === 0, p = tread(c + ((l.row + (l.sx > 0 ? 1 : 0)) % 2 ? 0 : 0.5) + l.row * 0.04, duty, A, 0.18);
    const tap = (1 - go) * Math.pow(Math.max(0, drift(i * 3.1, t, 0.7, 6)), 3) * 0.10;     // never quite still
    let out = l.out + p.up * 0.06 * go, z = p.z * go + l.ahead, y = -0.60 + p.y * go + tap;
    if (front) { out -= rear * 0.10 + bite * 0.20; z += rear * 0.20 + bite * 0.46; y += rear * 0.80 + bite * 0.12; }
    const r = Math.hypot(out, z), U = 0.44, F = 0.62, d = clamp(Math.hypot(r, y), 0.3, U + F - 0.01);
    const at = Math.atan2(r, -y), rise = Math.acos(clamp((U * U + d * d - F * F) / (2 * U * d), -1, 1));
    const fold = Math.PI - Math.acos(clamp((U * U + F * F - d * d) / (2 * U * F), -1, 1));
    l.hip.rotation.set(0, -l.sx * Math.atan2(z, out), l.sx * (at + rise), 'YXZ');
    l.knee.rotation.set(0, 0, -l.sx * fold);
  });
}

/* A wolf. It walks, trots and runs on the horse's beats, but from a back that
   bends: at a run the hind feet come down ahead of where the fore feet were.
   Once it means it the head goes under the shoulders. */
export function lope(u, s, dt) {
  const v = s.speed, L = 0.42 + v * 0.30, t = s.t, k = s.attack || 0;
  stepOn(u, s, v < 0.05 ? 0 : TAU * v / L);
  const c = u.stride / TAU, go = clamp(v / 0.5, 0, 1), trot = ease(1.1, 1.8, v), run = ease(3.0, 3.9, v);
  const duty = lerp(lerp(0.64, 0.46, trot), 0.32, run), A = Math.min(0.27, duty * L / 2);
  u.low = lerp(u.low || 0, s.alert ? 1 : 0, 1 - Math.exp(-5 * dt));
  // sinks back on its haunches, is through the air at 0.62, and lands
  const sink = k > 0 ? smooth(k / 0.40) * (1 - smooth((k - 0.48) / 0.12)) : 0, leap = k > 0 ? smooth((k - 0.48) / 0.14) * (1 - smooth((k - 0.68) / 0.30)) : 0;
  const bend = run * Math.sin(TAU * (c + 0.30)), rock = run * 0.13 * Math.sin(TAU * (c + 0.08)), breath = Math.sin(t * 2.1) * 0.006;
  const bob = go * (trot * (1 - run) * -0.014 * Math.cos(2 * TAU * c) + run * 0.035 * Math.sin(TAU * (c - 0.1)));
  const y = bob + breath - u.low * 0.035 - sink * 0.13 + leap * 0.13;
  u.torso.position.set(0, 0.62 + y, leap * 0.18 - sink * 0.12);
  u.torso.rotation.set(rock + sink * 0.10 - leap * 0.22, 0, Math.sin(TAU * c) * 0.03 * go * (1 - run));
  u.croup.rotation.set(bend * 0.26 - sink * 0.08 + leap * 0.20, Math.sin(TAU * c) * 0.09 * go * (1 - run), 0);
  const calm = (1 - go) * (1 - u.low);
  u.neck.rotation.set(0.10 + u.low * 0.42 - rock * 0.8 + run * 0.12 - leap * 0.45 + sink * 0.15 + Math.sin(2 * TAU * c) * 0.03 * go, drift(u.seed, t, 2.6, 4) * 0.5 * calm, 0);
  u.head.rotation.set(0.05 - u.low * 0.34 - rock * 0.2 - run * 0.08 + leap * 0.10, drift(u.seed + 3, t, 1.9, 5) * 0.35 * calm, 0);
  u.jaw.rotation.x = 0.04 + Math.max(0, Math.sin(t * 7)) * 0.06 * go + u.low * 0.10 + sink * 0.25 + (k > 0 ? smooth((k - 0.44) / 0.08) * (1 - smooth((k - 0.60) / 0.05)) * 0.6 : 0);
  u.tail.forEach((n, i) => n.rotation.set((i ? 0.10 : -0.42) + u.low * (i ? -0.02 : 0.38) + run * 0.12 - bend * 0.08, Math.sin(TAU * c - i * 0.7) * 0.12 * go + Math.sin(t * 1.4 + u.seed - i * 0.6) * 0.07, 0));
  u.legs.forEach((l, i) => {
    // a run is two bounds: both hind feet, then both fore, each a little apart
    const at = run > 0.5 ? [0.50, 0.62, 0.00, 0.10][i] : lerp(WALK[i], TROT[i] % 1 + (TROT[i] === 1 ? 1 : 0), trot), p = tread(c - at, duty, A * lerp(1, 1.25, run), lerp(0.07, 0.13, trot));
    let z = p.z * go, up = p.y * go;
    if (l.front) { z += leap * 0.34 - sink * 0.02; up += leap * 0.26; } else { z -= leap * 0.26 - sink * 0.10; up += leap * 0.05; }
    // the leg hangs from the body, wherever that has got to
    l.leg.position.y = (l.hang ??= l.leg.position.y) + y + (l.front ? 1 : -1) * -rock * 0.30;
    l.leg.position.z = (l.sits ??= l.leg.position.z) + u.torso.position.z;
    z -= u.torso.position.z * (1 - leap);
    const j = reach2(l.upper, l.lowerLen, z - (l.front ? 0.01 : 0.05), -(l.leg.position.y - l.sole) + up, l.front ? 1 : -1);
    l.leg.rotation.x = j.root; l.lower.rotation.x = j.mid;
    l.foot.rotation.x = -(j.root + j.mid) + p.up * 0.8 * go + leap * 0.5;
  });
}

/* A draccus: four short legs under a great deal of lizard. It walks from
   the spine. The shoulders swing one way, the hips the other, and what is
   left of it goes down the tail. */
export function lumber(u, s, dt, scale = 1) {
  const v = s.speed / scale, L = 1.05 + v * 0.42, duty = lerp(0.70, 0.55, clamp(v / 3, 0, 1));
  stepOn(u, s, v < 0.03 ? 0 : TAU * v / L);
  const c = u.stride / TAU, go = clamp(v / 0.4, 0, 1), t = s.t, A = Math.min(0.46, duty * L / 2), k = s.attack || 0;
  const back = k > 0 ? smooth(k / 0.45) * (1 - smooth((k - 0.50) / 0.12)) : 0;
  const lunge = k > 0 && !s.breathing ? smooth((k - 0.50) / 0.12) * (1 - smooth((k - 0.70) / 0.30)) : 0;
  const breath = Math.sin(t * 1.1), w = l => Math.sin(TAU * c - l) * go;
  u.torso.position.set(w(0) * 0.05, 1.10 + Math.sin(2 * TAU * c + 0.6) * 0.045 * go + breath * 0.015 - lunge * 0.10 + back * 0.06, lunge * 0.34 - back * 0.22);
  u.torso.rotation.set(-back * 0.10 + lunge * 0.10 + Math.sin(2 * TAU * c) * 0.015 * go, w(0) * 0.13, w(0.6) * 0.06);
  u.croup.rotation.set(0, -w(0.3) * 0.26, -w(0.6) * 0.05);
  // the head is held level and swings against the shoulders, looking for you
  u.neck.rotation.set(0.10 - back * 0.55 + lunge * 0.28 + breath * 0.02, -w(0.5) * 0.16 + drift(2, t, 3.5, 4) * 0.30 * (1 - go) * (k > 0 ? 0 : 1), -w(0) * 0.05);
  u.head.rotation.set(back * 0.30 - lunge * 0.30 - breath * 0.02 + Math.sin(2 * TAU * c - 1) * 0.03 * go, -w(0.9) * 0.10, 0);
  const fire = s.breathing ? smooth((k - 0.42) / 0.08) * (1 - smooth((k - 0.88) / 0.10)) : 0;
  u.jaw.rotation.x = fire * 0.55 + 0.05 + Math.max(0, breath) * 0.05 + back * 0.62 + lunge * 0.10;
  u.tail.forEach((n, i) => n.rotation.set((i ? 0.045 : 0.13) - back * 0.05 + Math.sin(2 * TAU * c - i * 0.8) * 0.02 * go,
    w(0.9 + i * 0.62) * (0.15 + i * 0.03) + Math.sin(t * 0.9 - i * 0.7) * 0.07 * (1 - go * 0.6), 0));
  // near hind, near fore, off hind, off fore: a lizard's walk, one foot at a time
  const LAND = [0.25, 0.75, 0.00, 0.50];
  u.legs.forEach((l, i) => {
    const p = tread(c - LAND[i], duty, A, 0.24), front = l.sz > 0, U = 0.6 * Math.cos(l.restZ);
    const j = reach2(U, 0.5, p.z * go + (front ? 0.06 : -0.02) - lunge * (front ? -0.10 : 0.12), -0.96 + p.y * go, front ? -1 : 1);
    l.leg.rotation.set(j.root, 0, l.restZ);
    l.lower.rotation.set(j.mid, 0, -l.restZ);
    l.foot.rotation.set(-(j.root + j.mid) + p.up * 0.6 * go, 0, 0);
  });
}

/** Wings: down hard, up folded, the tips always behind the arms. */
export function flutter(u, s, dt) {
  const t = s.t * 17 + (u.seed || 0), dive = s.attack || 0, f = Math.sin(t), late = Math.sin(t - 1.0);
  const w = 0.15 + f * 0.80;
  for (const [a, b, m] of [[u.wingL, u.tipL, -1], [u.wingR, u.tipR, 1]]) {
    a.rotation.set(Math.cos(t) * 0.18, m * 0.12, m * w);
    b.rotation.set(0, 0, m * (late * 0.65 - Math.max(0, Math.cos(t)) * 0.45));
  }
  u.body.position.y = -f * 0.055;               // it is thrown up by every downstroke
  u.body.rotation.set(0.25 + Math.min(0.5, s.speed * 0.07) + dive * 0.5 + Math.sin(s.t * 2.7) * 0.08, 0, Math.sin(s.t * 1.9) * 0.16);
  if (u.head) u.head.rotation.x = -u.body.rotation.x * 0.7;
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

/* The last thing done to a figure, on top of whatever pose it is in.

   A back is not one hinge: what the pose asks of the chest is shared with
   the small of the back. And a body has weight. When whatever carries it
   speeds up, stops, turns or is hit, the top of it finds out late and
   comes back past the middle once before it settles. */
export function limber(u, s, dt, loose = 1) {
  const w = u.weight || (u.weight = { x: 0, vx: 0, z: 0, vz: 0, y: 0, vy: 0, speed: s.speed, yaw: s.facing || 0, hurt: 0 });
  const h = clamp(dt, 1e-3, 0.05);
  const gain = clamp((s.speed - w.speed) / h, -30, 30), turn = clamp((Math.atan2(Math.sin((s.facing || 0) - w.yaw), Math.cos((s.facing || 0) - w.yaw))) / h, -5, 5);
  w.speed = s.speed; w.yaw = s.facing || 0;
  const n = Math.ceil(h / 0.012), e = h / n;
  for (let i = 0; i < n; i++) {
    w.vx += (-gain * 1.5 - w.x * 95 - w.vx * 9) * e; w.x += w.vx * e;
    w.vy += (-turn * 5.5 - w.y * 70 - w.vy * 8) * e; w.y += w.vy * e;
    w.vz += (-turn * s.speed * 0.45 - w.z * 85 - w.vz * 9) * e; w.z += w.vz * e;
  }
  if (s.hurt > 0 && !w.hurt) { w.vx -= 5.5; w.vy += (hash(s.t) - 0.5) * 11; w.vz += (hash(s.t + 1) - 0.5) * 5; }
  w.hurt = s.hurt > 0;
  const x = clamp(w.x, -0.4, 0.4) * loose, y = clamp(w.y, -0.5, 0.5) * loose, z = clamp(w.z, -0.3, 0.3) * loose;
  if (u.chest.rotation) { u.chest.rotation.x += x * 0.7; u.chest.rotation.y += y * 0.45; u.chest.rotation.z += z * 0.6; }
  if (u.neck) { u.neck.rotation.x -= x * 0.35 - Math.abs(y) * 0.02; u.neck.rotation.z -= z * 0.4; }
  if (s.armsFree && u.armL) for (const a of [u.armL, u.armR]) { a.rotation.x += x * 1.3; a.rotation.z += y * 0.35 + z * 0.5; }
  if (u.spine) {
    _q.identity().slerp(u.chest.quaternion, 0.5);
    u.spine.quaternion.copy(_q);
    u.chest.quaternion.premultiply(_q.invert());
  }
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
export { mannerOf };
export const legScale = u => frame(u).k;
