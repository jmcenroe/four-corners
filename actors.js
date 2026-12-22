/* ============================================================
   ACTORS — rigs built from capsules, animated procedurally,
   wrapped in an inverted-hull outline so they read as drawn
   rather than rendered.
   ============================================================ */

import { buildHumanoid, setHumanoidGradient, bodyMaterial } from './humanoid.js';
import { buildBody, skinnedOutline, inked } from './skin.js';
import { solid } from './look.js';
import {
  walk, brace, strideRate, legScale, stepOn, settle, strike, guard, windUp, whirl, drawBow, swim,
  gallopAlong, horseRate,
} from './motion.js';
export { strideRate };

const THREE = window.THREE;

// renamed in r154; support both so the rim survives a three upgrade
const OUTPUT_CHUNK = parseInt((THREE.REVISION || '160'), 10) >= 154
  ? '#include <opaque_fragment>' : '#include <output_fragment>';

let GRADIENT = null;
export function setActorGradient(g) { GRADIENT = g; setHumanoidGradient(g); }

const matCache = new Map();
function toon(color, kind = 'cloth', opts = {}) {
  const key = color + ':' + kind + JSON.stringify(opts);
  if (!matCache.has(key)) matCache.set(key, solid(color, kind, opts));
  return matCache.get(key);
}

const OUTLINE_VERT = `
uniform float uThick;
void main() {
  vec3 p = position + normalize(normal) * uThick;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const OUTLINE_FRAG = `
uniform vec3 uColor;
void main() { gl_FragColor = vec4(uColor, 1.0); }`;

const outlineCache = new Map();
function outlineMaterial(thickness, color) {
  const key = thickness + ':' + color;
  if (!outlineCache.has(key)) {
    outlineCache.set(key, new THREE.ShaderMaterial({
      uniforms: { uThick: { value: thickness }, uColor: { value: new THREE.Color(color) } },
      vertexShader: OUTLINE_VERT, fragmentShader: OUTLINE_FRAG,
      side: THREE.BackSide, fog: false,
    }));
  }
  return outlineCache.get(key);
}

/** A back-face shell per mesh, inked in a very dark version of that part's own
    colour rather than a flat black — it reads as a drawn line, not a border. */
export function addOutline(root, thickness = 0.022) {
  if (root.userData && root.userData.skinned) return root;   // already has one, for the whole body
  const targets = [];
  root.traverse(o => { if (o.isMesh && !o.userData.noOutline) targets.push(o); });
  for (const m of targets) {
    const base = m.material && m.material.color ? m.material.color.getHex() : 0x202430;
    const ink = new THREE.Color(base).multiplyScalar(0.16).getHex();
    const mat = outlineMaterial(thickness, ink);
    const shell = new THREE.Mesh(m.geometry, mat);
    shell.position.copy(m.position);
    shell.rotation.copy(m.rotation);
    shell.scale.copy(m.scale);
    shell.renderOrder = -1;
    shell.userData.noOutline = true;
    shell.userData.isShell = true;
    m.parent.add(shell);
    m.userData.shell = shell;
  }
  return root;
}

/* ---------- primitive helpers ---------- */
function box(parent, w, h, d, color, x = 0, y = 0, z = 0, opts) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon(color, opts));
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}
function cap(parent, r, len, color, x = 0, y = 0, z = 0) {
  const g = new THREE.CapsuleGeometry(r, len, 4, 12);
  const m = new THREE.Mesh(g, toon(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}
function sphere(parent, r, color, x = 0, y = 0, z = 0, detail = 1) {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, Math.min(3, detail + 1)), toon(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}
function cone(parent, r, h, color, x = 0, y = 0, z = 0, seg = 7) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), toon(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}
/** A limb whose pivot is at the joint, hanging downward. */
function limb(parent, r, len, color, x, y, z) {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  parent.add(pivot);
  cap(pivot, r, len, color, 0, -(len / 2 + r), 0);
  pivot.userData.length = len + r * 2;
  return pivot;
}

/* ============================================================
   The hero
   ============================================================ */
/* Picked for value separation first, hue second: every part that touches
   another sits at a clearly different brightness, which is what makes a small
   figure legible at distance. */
const TUNIC = 0x414c59, TUNIC_DK = 0x2a323c, SKIN = 0xeec49b;
const HAIR = 0xa8502a, HAIR_DK = 0x76331a;
const BOOT = 0x4a3318, BOOT_CUFF = 0x7d5729;
const BELT = 0x53391e, BUCKLE = 0xe0bc57;
const PANT = 0xb9ae92, LINEN = 0xe7dec8;

export function makePlayer() {
  const h = buildHumanoid({
    hipY: 0.86, torso: 0.60, neckLen: 0.23, headR: 0.165,
    waist: 0.17, chest: 0.205, neckR: 0.085,
    shoulderX: 0.205, upper: 0.30, fore: 0.28, armR: 0.072,
    stance: 0.125, thigh: 0.44, shin: 0.40, legR: 0.1,
    skirt: true, head: 'human', ink: 0.021,
    hair: HAIR,
    sleeve: LINEN, cuff: LINEN,
    eyeIris: 0x2b3550,
    palette: {
      body: TUNIC, bodyDark: TUNIC_DK, limb: PANT, skin: SKIN,
      belt: BELT, boot: BOOT, accent: BOOT_CUFF, trim: LINEN,
    },
  });
  const b = h.bones;
  const root = h.root;
  root.userData = {};

  // hair: a fringe and side locks sitting on the skull
  const hair = new THREE.Group();
  b.head.add(hair);
  const fringe = new THREE.Mesh(new THREE.SphereGeometry(0.142, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.46), toon(HAIR));
  fringe.position.set(0, 0.036, -0.014);
  fringe.scale.set(1.02, 0.6, 1.14);
  fringe.userData.noOutline = true;
  hair.add(fringe);
  const nape = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), toon(HAIR_DK));
  nape.position.set(0, -0.055, -0.135);
  nape.rotation.x = 2.5;
  nape.scale.set(1.1, 0.95, 0.8);
  hair.add(nape);
  for (const s of [-1, 1]) {
    const lock = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.17, 6), toon(HAIR));
    lock.position.set(s * 0.135, -0.05, -0.02);
    lock.rotation.set(0.1, 0, -s * 0.2);
    lock.rotation.x = Math.PI;
    lock.userData.noOutline = true;
    hair.add(lock);
  }

  // hood, parented to the head so it rides with it
  const hat = new THREE.Group();
  hat.position.set(0, 0, -0.006);
  b.head.add(hat);
  const tailSegs = buildHood(hat);

  // the cloak itself: it hangs from the shoulders, not the head
  const cloakRoot = new THREE.Group();
  cloakRoot.position.set(0, 0.30, -0.02);
  b.chest.add(cloakRoot);
  const cloakSegs = buildCloak(cloakRoot);

  // gear
  const sheath = new THREE.Group();
  sheath.position.set(-0.04, 0.16, -0.17);
  sheath.rotation.set(0.25, 0, -0.5);
  b.chest.add(sheath);
  const sh = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.6, 0.05), toon(0x5c3e22));
  sh.position.y = 0.08;
  sheath.add(sh);

  const sword = new THREE.Group();
  sword.visible = false;
  b.handR.add(sword);
  buildSword(sword);

  const bow = new THREE.Group();
  bow.visible = false;
  b.handL.add(bow);
  buildBow(bow);

  const glider = new THREE.Group();
  glider.visible = false;
  h.body.add(glider);
  buildGlider(glider);

  root.userData = {
    skinned: true, mesh: h.mesh, body: h.body,
    hips: b.hips, chest: b.chest, neck: b.neck, head: b.head, hat, tailSegs,
    legL: b.hipL, legR: b.hipR, kneeL: b.kneeL, kneeR: b.kneeR,
    armL: b.shoulderL, armR: b.shoulderR, elbowL: b.elbowL, elbowR: b.elbowR,
    handL: b.handL, handR: b.handR, footL: b.footL, footR: b.footR,
    sword, bow, glider, sheath, cloak: cloakSegs,
  };
  return root;
}

/* The hood of a travelling cloak, not a hat: a cowl roll that frames the
   face, a crown that lies close to the skull, and a peak that falls back
   over the shoulders under its own weight. The peak is a short chain of
   segments on a damped spring, so it lags behind every turn and settles. */
const CLOAK = 0x4c4238, CLOAK_DK = 0x2f2822, CLOAK_LT = 0x635648;
const TAIL_SEGS = 4;

function buildHood(hat) {
  // The crown is swept up the y axis with a far shallower front depth than
  // back, which is what opens it over the face instead of enclosing it. The
  // peak is then swept backward along its own z axis, as the cross sections
  // have to stay square to the fall rather than to the world.
  const defs = [{ name: 'capRoot', pos: [0, 0, 0] }];
  const PEAK_X = 0, PEAK_Y = 0.20, PEAK_Z = -0.15;
  const L = 0.075;
  for (let i = 0; i < TAIL_SEGS; i++) {
    defs.push({
      name: 't' + i,
      parent: i === 0 ? 'capRoot' : 't' + (i - 1),
      pos: i === 0 ? [PEAK_X, PEAK_Y, PEAK_Z] : [0, 0, -L],
    });
  }
  const W = [['capRoot', 1]];

  // The skull is 0.135 across and 0.17 deep at its widest, so the cloth has
  // to clear both; the front depth stays small, which is what leaves the
  // face out in the open instead of walling it in.
  const shell = [
    { p: [0, -0.125, -0.02], rx: 0.148, rzF: 0.050, rzB: 0.178, c: CLOAK_DK, w: W, lobes: 4, lobeAmp: 0.012 },
    { p: [0, -0.060, -0.02], rx: 0.180, rzF: 0.062, rzB: 0.214, c: CLOAK_DK, w: W, lobes: 4, lobeAmp: 0.016 },
    { p: [0, 0.005, -0.02], rx: 0.194, rzF: 0.056, rzB: 0.232, c: CLOAK, w: W, lobes: 5, lobeAmp: 0.018 },
    { p: [0, 0.072, -0.02], rx: 0.197, rzF: 0.048, rzB: 0.236, c: CLOAK, w: W, lobes: 5, lobeAmp: 0.020 },
    { p: [0, 0.140, -0.024], rx: 0.186, rzF: 0.040, rzB: 0.226, c: CLOAK, w: W, lobes: 5, lobeAmp: 0.022 },
    { p: [0, 0.198, -0.034], rx: 0.156, rzF: 0.034, rzB: 0.198, c: CLOAK_LT, w: W, lobes: 4, lobeAmp: 0.020 },
    { p: [0, 0.248, -0.052], rx: 0.108, rzF: 0.028, rzB: 0.150, c: CLOAK_LT, w: W },
  ];

  // the peak, stacked backward along its own axis and blunt at the end
  const peak = [];
  for (let i = 0; i <= TAIL_SEGS; i++) {
    const t = i / TAIL_SEGS;
    const r = 0.104 * (1 - t * 0.74) - t * t * 0.014;   // tapers, never a needle
    const bone = 't' + Math.min(TAIL_SEGS - 1, i);
    const prev = 't' + Math.max(0, Math.min(TAIL_SEGS - 1, i - 1));
    peak.push({
      p: [PEAK_X, PEAK_Y, PEAK_Z - i * L],
      rx: r * 1.14, rz: r,
      c: i % 2 ? CLOAK : CLOAK_DK,
      w: [[prev, 0.3], [bone, 0.7]],
      lobes: i < TAIL_SEGS ? 3 : 0, lobeAmp: 0.028, lobePhase: i * 0.8,
    });
  }

  const { mesh, bones } = buildBody(defs, [
    { rings: shell, radial: 18, capLift: 0.02 },
    { rings: peak, radial: 12, axis: 'z', capLift: 0.016 },
  ], bodyMaterial());
  hat.add(mesh);
  hat.add(skinnedOutline(mesh, 0.008, new THREE.Color(CLOAK).multiplyScalar(0.14).getHex()));

  // it leaves the crown heading back and down, then lies along the shoulders
  const segs = [];
  for (let i = 0; i < TAIL_SEGS; i++) {
    const node = bones['t' + i];
    let rest;
    if (i === 0) rest = -0.46;
    else if (i === 1) rest = -0.40;
    else rest = -0.26;
    const restY = 0.015 + i * 0.006;
    node.rotation.set(rest, restY, 0);
    segs.push({ node, rest, restY, ax: rest, ay: restY, vx: 0, vy: 0 });
  }
  return segs;
}

/* The cloak proper. It hangs off the shoulders, wraps round the sides and
   falls to mid-thigh, open down the front so the arms stay free. Four bones
   down its length carry the weight, so it lags on a turn and lifts in a run. */
const CLOAK_SEGS = 4;

function buildCloak(anchor) {
  const defs = [{ name: 'clRoot', pos: [0, 0, 0] }];
  const SEG = 0.26;
  for (let i = 0; i < CLOAK_SEGS; i++) {
    defs.push({
      name: 'c' + i,
      parent: i === 0 ? 'clRoot' : 'c' + (i - 1),
      pos: i === 0 ? [0, -0.06, 0] : [0, -SEG, 0],
    });
  }

  // rzF stays small and rzB wide: the cloth closes behind and stops at the
  // collarbones, which is what leaves the front open instead of a sack
  const prof = [
    [0.10, 0.175, 0.075, 0.150],
    [0.02, 0.225, 0.105, 0.205],
    [-0.14, 0.250, 0.120, 0.240],
    [-0.38, 0.272, 0.132, 0.272],
    [-0.62, 0.300, 0.142, 0.300],
    [-0.86, 0.330, 0.152, 0.330],
    [-1.06, 0.352, 0.160, 0.352],
  ];
  const rings = prof.map(([y, rx, rzF, rzB], i) => {
    const t = (0.10 - y) / 1.16;                 // 0 at the collar, 1 at the hem
    const b0 = Math.min(CLOAK_SEGS - 1, Math.floor(t * CLOAK_SEGS));
    const b1 = Math.min(CLOAK_SEGS - 1, b0 + 1);
    const f = t * CLOAK_SEGS - b0;
    return {
      p: [0, y, -0.02], rx, rzF, rzB,
      c: i === 0 ? CLOAK_LT : i % 2 ? CLOAK : CLOAK_DK,
      w: [['c' + b0, 1 - f * 0.5], ['c' + b1, f * 0.5]],
      lobes: 6, lobeAmp: 0.016 + t * 0.022, lobePhase: i * 0.6,
    };
  });

  const { mesh, bones } = buildBody(defs, [{ rings, radial: 20, capLift: 0.01 }], bodyMaterial());
  mesh.userData.twoSided = true;
  anchor.add(mesh);
  anchor.add(skinnedOutline(mesh, 0.009, new THREE.Color(CLOAK).multiplyScalar(0.14).getHex()));

  const segs = [];
  for (let i = 0; i < CLOAK_SEGS; i++) {
    const node = bones['c' + i];
    const rest = i === 0 ? 0.02 : 0.015;
    node.rotation.set(rest, 0, 0);
    segs.push({ node, rest, ax: rest, ay: 0, vx: 0, vy: 0 });
  }
  return segs;
}

/* Cloth has no reason to stay still. Running drags the hem back, a hard turn
   throws it wide, and a breath of wind moves it even standing. */
function simulateCloak(segs, dt, s) {
  const step = Math.min(dt, 1 / 30);
  const run = Math.min(1, s.speed / 11);
  const swing = Math.max(-1, Math.min(1, -(s.turn || 0) * 2.0));
  const air = (s.state === 'air' || s.state === 'glide') ? 1 : 0;
  const swim = s.state === 'swim' ? 1 : 0;
  const breeze = Math.sin(s.t * 1.7) * 0.03 + Math.sin(s.t * 2.9 + 0.8) * 0.018;
  const bounce = s.speed > 1 ? Math.sin(s.phase * 2) * 0.05 * run : 0;

  for (let i = 0; i < segs.length; i++) {
    const g = segs[i];
    const k = (i + 1) / segs.length;
    // wet cloth trails along his back, or floats up round him while he treads
    const tx = swim ? lerp(0.55, 0.10, Math.min(1, run * 3)) * k + Math.sin(s.t * 2.6 - i * 0.9) * 0.10 * k
      : g.rest + (run * 0.62 + air * 0.34) * k + bounce * k + breeze * k;
    const ty = swing * 0.22 * k + breeze * k * 0.6;
    g.vx += (tx - g.ax) * 54 * step;
    g.vy += (ty - g.ay) * 54 * step;
    const d = Math.exp(-7.5 * step);
    g.vx *= d; g.vy *= d;
    g.ax += g.vx * step;
    g.ay += g.vy * step;
    g.node.rotation.x = g.ax;
    g.node.rotation.y = g.ay;
  }
}

/* A damped spring per segment. The drive comes from how fast the hero is
   moving and turning, so the tail streams out in a sprint, swings wide on a
   hard turn, and lifts in the air. */
function simulateCap(segs, dt, s) {
  const step = Math.min(dt, 1 / 30);
  const run = Math.min(1, s.speed / 12);
  const swing = Math.max(-1, Math.min(1, -(s.turn || 0) * 2.4));
  const airborne = (s.state === 'air' || s.state === 'glide') ? 1 : 0;
  const climbing = s.state === 'climb' ? 1 : 0;
  const swim = s.state === 'swim' ? 1 : 0;
  // Drag straightens the chain out behind rather than bending it further:
  // the faster you go, the less of the resting droop is left.
  const flat = Math.min(0.95, run * 0.82 + airborne * 0.4 + swim * 0.8);
  const breeze = Math.sin(s.t * 2.1) * 0.05 + Math.sin(s.t * 3.7 + 1.3) * 0.025;
  const bounce = s.speed > 1 ? Math.sin(s.phase * 2) * 0.035 * run : 0;

  for (let i = 0; i < segs.length; i++) {
    const g = segs[i];
    const k = (i + 1) / segs.length;
    const tx = g.rest * (1 - flat + climbing * 0.45) + bounce * k;
    const ty = g.restY * (1 - flat * 0.6) + swing * 0.16 * k + breeze * k * (1 + run);
    g.vx += (tx - g.ax) * 62 * step;
    g.vy += (ty - g.ay) * 62 * step;
    const d = Math.exp(-8.5 * step);
    g.vx *= d; g.vy *= d;
    g.ax += g.vx * step;
    g.ay += g.vy * step;
    g.node.rotation.x = g.ax;
    g.node.rotation.y = g.ay;
  }
}

/* ---------------- gear, built the same way the bodies are ----------------
   Each piece is one swept surface with vertex colours and a single ink line,
   so a sword reads as a sword rather than as four stacked blocks. */
const STEEL = 0xdfe7f2, STEEL_DK = 0x9aa6b8, IRON = 0x56514a, GRIP = 0x4a3524;
const WOOD = 0x7b5a34, WOOD_DK = 0x513a20;

const ring0 = (y, rx, rz, c) => ({ y, rx, rz, c });

/* How a thing sits in the hand: the way it points, and its leading edge. */
const GRIP_DOWN = { along: new THREE.Vector3(0, -1, 0), edge: new THREE.Vector3(1, 0, 0) };
const GRIP_UP = { along: new THREE.Vector3(0, 1, 0), edge: new THREE.Vector3(1, 0, 0) };

function gearMat() { return bodyMaterial(); }

function buildSword(g) {
  const rings = [
    ring0(-0.10, 0.028, 0.028, IRON),      // pommel
    ring0(-0.075, 0.046, 0.046, IRON),
    ring0(-0.055, 0.030, 0.030, GRIP),
    ring0(0.055, 0.026, 0.026, GRIP),      // grip
    ring0(0.085, 0.034, 0.034, IRON),
    ring0(0.105, 0.115, 0.034, IRON),      // crossguard flares wide, stays thin
    ring0(0.128, 0.105, 0.030, IRON),
    ring0(0.150, 0.042, 0.016, STEEL_DK),  // ricasso
    ring0(0.200, 0.050, 0.015, STEEL),
    ring0(0.620, 0.046, 0.013, STEEL),     // blade
    ring0(0.820, 0.038, 0.011, STEEL),
    ring0(0.935, 0.022, 0.008, STEEL),
    ring0(0.985, 0.004, 0.003, STEEL),     // point
  ];
  g.add(inked([{ rings, radial: 10 }], gearMat(), 0.006, 0x131722));
  // the hand's +y runs back up the forearm, so turn the blade out in front
  g.rotation.set(Math.PI * 0.56, 0, -0.12);
  g.userData.grip = {
    along: new THREE.Vector3(0, 1, 0).applyEuler(g.rotation),
    edge: new THREE.Vector3(1, 0, 0).applyEuler(g.rotation),
  };
}

/* A bow is two limbs that give, a string that goes where the hand takes it,
   and an arrow on the string. Built along y with its back to +z, the grip
   at the origin. */
const NOCK = 0.235;          // how far behind the grip the string rests
function buildBow(g) {
  const limbs = [1, -1].map(s => {
    const rings = [];
    for (let i = 0; i <= 8; i++) {
      const a = i / 8 * Math.PI * 0.56;
      const r = 0.022 - i * 0.0015;
      rings.push({ p: [0, s * Math.sin(a) * 0.44, (Math.cos(a) - 1) * 0.2], rx: r * 0.7, rz: r, c: i < 2 ? WOOD_DK : WOOD });
    }
    if (s < 0) rings.reverse();
    const n = new THREE.Group();
    n.add(inked([{ rings, radial: 7 }], gearMat(), 0.004, 0x1a1510));
    g.add(n);
    return n;
  });
  const cord = new THREE.CylinderGeometry(0.0035, 0.0035, 1, 4);
  const string = [1, -1].map(() => {
    const m = new THREE.Mesh(cord, toon(0xe8e4d2));
    g.add(m);
    return m;
  });
  const arrow = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.72, 5), toon(WOOD));
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.06, 5), toon(STEEL_DK));
  const fletch = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.10, 0.004), toon(LINEN));
  shaft.position.y = 0.36; head.position.y = 0.74; fletch.position.y = 0.07;
  arrow.add(shaft, head, fletch);
  arrow.rotation.x = Math.PI / 2;
  g.add(arrow);
  // the hand's -y runs on past the knuckles and its +z is up when the arm is out
  g.rotation.x = Math.PI / 2;
  g.userData = { limbs, string, arrow };
  bendBow(g, 0, false);
}

/** `back` is where the string hand is, behind the grip; 0 for nobody on it. */
function bendBow(g, back, nocked) {
  const { limbs, string, arrow } = g.userData;
  const at = -Math.max(NOCK, back), flex = (-at - NOCK) * 0.75;
  limbs[0].rotation.x = -flex; limbs[1].rotation.x = flex;
  const c = Math.cos(flex), n = Math.sin(flex);
  // the limb's tip, turned about the grip
  const y = 0.432 * c - 0.237 * n, z = -0.237 * c - 0.432 * n;
  string.forEach((m, i) => {
    const s = i ? -1 : 1, dz = z - at, len = Math.hypot(y, dz);
    m.position.set(0, s * y / 2, (z + at) / 2);
    m.scale.y = len;
    m.rotation.x = Math.atan2(s * dz, y);
  });
  arrow.visible = nocked;
  arrow.position.z = at;
}

function buildClub() {
  const rings = [
    ring0(-0.72, 0.03, 0.03, WOOD_DK),
    ring0(-0.66, 0.105, 0.105, 0x6b4a2e),
    ring0(-0.60, 0.135, 0.135, 0x6b4a2e),   // knot
    ring0(-0.52, 0.112, 0.112, 0x6b4a2e),
    ring0(-0.46, 0.07, 0.07, WOOD),
    ring0(-0.28, 0.046, 0.046, WOOD),
    ring0(-0.04, 0.038, 0.038, WOOD),
    ring0(0.03, 0.044, 0.044, WOOD_DK),     // bound grip end
  ];
  return inked([{ rings, radial: 8 }], gearMat(), 0.006, 0x14100a);
}

function buildSpear() {
  const rings = [
    ring0(-1.42, 0.022, 0.022, WOOD_DK),
    ring0(-1.2, 0.03, 0.03, WOOD),
    ring0(-0.2, 0.034, 0.034, WOOD),
    ring0(0.3, 0.032, 0.032, WOOD),
    ring0(0.38, 0.046, 0.046, WOOD_DK),     // binding
    ring0(0.44, 0.03, 0.022, STEEL_DK),
    ring0(0.52, 0.072, 0.03, STEEL),        // leaf blade
    ring0(0.66, 0.056, 0.024, STEEL),
    ring0(0.78, 0.006, 0.004, STEEL),
  ];
  return inked([{ rings, radial: 8 }], gearMat(), 0.006, 0x14100a);
}

function buildEnemyBlade() {
  const rings = [
    ring0(-0.78, 0.022, 0.022, WOOD_DK),
    ring0(-0.70, 0.034, 0.034, WOOD),
    ring0(-0.56, 0.026, 0.026, WOOD),
    ring0(-0.52, 0.085, 0.026, 0x6b5a3a),   // guard
    ring0(-0.49, 0.036, 0.014, STEEL_DK),
    ring0(-0.40, 0.044, 0.013, 0xcfd8e4),
    ring0(-0.12, 0.05, 0.012, 0xcfd8e4),    // widens toward the tip
    ring0(0.0, 0.04, 0.01, 0xcfd8e4),
    ring0(0.06, 0.005, 0.004, 0xcfd8e4),
  ];
  return inked([{ rings, radial: 8 }], gearMat(), 0.005, 0x14161f);
}





function buildGlider(g) {
  const cloth = new THREE.Group();
  cloth.position.y = 2.3;
  g.add(cloth);
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1;
    const panel = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.5, 4), toon(0x2f4a6e, { side: THREE.DoubleSide }));
    panel.rotation.z = s * 1.35;
    panel.rotation.x = Math.PI / 2;
    panel.scale.set(1, 0.9, 0.22);
    panel.position.set(s * 0.75, 0, 0);
    cloth.add(panel);
  }
  box(cloth, 2.5, 0.07, 0.07, 0x6b4a2e, 0, 0, 0);
  for (const s of [-1, 1]) {
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.0, 3), toon(0xcfc6a8));
    rope.position.set(s * 0.5, -0.5, 0);
    rope.rotation.z = s * 0.35;
    cloth.add(rope);
  }
}

/* ============================================================
   Enemies
   ============================================================ */
function humanoid(o) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const hips = new THREE.Group();
  hips.position.y = o.hip;
  body.add(hips);

  const legL = limb(hips, o.legR, o.legLen, o.skinDark, -o.stance, 0, 0);
  const legR = limb(hips, o.legR, o.legLen, o.skinDark, o.stance, 0, 0);
  const kneeL = new THREE.Group(); kneeL.position.y = -(o.legLen + o.legR * 2); legL.add(kneeL);
  const kneeR = new THREE.Group(); kneeR.position.y = -(o.legLen + o.legR * 2); legR.add(kneeR);
  cap(kneeL, o.legR * 0.85, o.legLen * 0.8, o.skinDark, 0, -o.legLen * 0.5, 0);
  cap(kneeR, o.legR * 0.85, o.legLen * 0.8, o.skinDark, 0, -o.legLen * 0.5, 0);

  const chest = new THREE.Group();
  hips.add(chest);
  const torso = cap(chest, o.chestR, o.chestLen, o.skin, 0, o.chestLen * 0.5 + o.chestR * 0.4, 0);
  torso.scale.set(1.12, 1, 0.9);
  box(chest, o.chestR * 2.35, o.chestR * 0.3, o.chestR * 1.95, o.skinDark, 0, o.chestR * 0.18, 0);
  if (o.belly) sphere(chest, o.chestR * 0.95, o.skinDark, 0, o.chestLen * 0.35, o.chestR * 0.45).scale.set(1, 0.9, 0.7);

  const shoulderY = o.chestLen + o.chestR * 0.5;
  const armL = limb(chest, o.armR, o.armLen, o.skin, -o.chestR * 1.25, shoulderY, 0);
  const armR = limb(chest, o.armR, o.armLen, o.skin, o.chestR * 1.25, shoulderY, 0);
  const elbowL = new THREE.Group(); elbowL.position.y = -(o.armLen + o.armR * 2); armL.add(elbowL);
  const elbowR = new THREE.Group(); elbowR.position.y = -(o.armLen + o.armR * 2); armR.add(elbowR);
  cap(elbowL, o.armR * 0.9, o.armLen * 0.9, o.skin, 0, -o.armLen * 0.55, 0);
  cap(elbowR, o.armR * 0.9, o.armLen * 0.9, o.skin, 0, -o.armLen * 0.55, 0);
  const handL = new THREE.Group(); handL.position.y = -(o.armLen + o.armR * 1.3); elbowL.add(handL);
  const handR = new THREE.Group(); handR.position.y = -(o.armLen + o.armR * 1.3); elbowR.add(handR);
  sphere(handL, o.armR * 1.15, o.skinDark);
  sphere(handR, o.armR * 1.15, o.skinDark);

  const neck = new THREE.Group();
  neck.position.y = shoulderY + o.chestR * 0.45;
  chest.add(neck);
  const head = new THREE.Group();
  neck.add(head);

  root.userData = {
    shin: o.legLen * 0.9 + o.legR * 0.85, grip: GRIP_DOWN,
    body, hips, chest, neck, head, legL, legR, kneeL, kneeR, armL, armR, elbowL, elbowR, handL, handR,
  };
  return root;
}

function banditGear(head, hr, cloth, leather) {
  // a strip of cloth wound over the nose and a flat leather cap: enough to
  // read as a man who does not want to be recognised
  const wrap = new THREE.Mesh(new THREE.CylinderGeometry(hr * 0.95, hr * 0.92, hr * 0.52, 12), toon(cloth));
  wrap.position.set(0, -hr * 0.22, hr * 0.06);
  wrap.scale.z = 0.95;
  head.add(wrap);
  const cap1 = new THREE.Mesh(new THREE.SphereGeometry(hr * 1.02, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), toon(leather));
  cap1.position.set(0, hr * 0.34, -hr * 0.06);
  cap1.scale.set(1, 0.72, 1.06);
  head.add(cap1);
  const brim = new THREE.Mesh(new THREE.TorusGeometry(hr * 0.96, hr * 0.1, 6, 14), toon(leather));
  brim.rotation.x = Math.PI / 2;
  brim.position.set(0, hr * 0.3, -hr * 0.04);
  head.add(brim);
}

export function makeBandit(tier = 0) {
  // road bandits: leather, dyed wool and whatever blade they came by
  const COATS = [0x6b4a33, 0x4a5366, 0x3b3a36, 0x6a5330];
  const CLOTHS = [0x8e6a47, 0x6d7585, 0x55524b, 0x8a7246];
  const coat = COATS[tier % 4];
  const rig = enemyBody(coat, {
    hipY: 0.80, torso: 0.50, neckLen: 0.14, headR: 0.17,
    waist: 0.18, chest: 0.21, neckR: 0.082,
    shoulderX: 0.19, upper: 0.26, fore: 0.25, armR: 0.07,
    stance: 0.13, thigh: 0.36, shin: 0.34, legR: 0.09,
    head: 'human', ink: 0.022, height: 1.62,
    weapon: 'club', skinTone: 0xe2b188,
    eyeWhite: 0xf4ece0, eyeIris: 0x3a2d22,
  });
  banditGear(rig.userData.head, 0.17, CLOTHS[tier % 4],
    new THREE.Color(coat).multiplyScalar(0.7).getHex());
  return rig;
}

/* ============================================================
   Travellers

   People on the road who are not there to fight: carters, pedlars,
   pilgrims walking between the towns the road connects. Same body
   as everyone else, plain clothes, a pack or a staff.
   ============================================================ */
const TRAVEL_COAT = [0x6d5f48, 0x4f5a62, 0x5e4b3c, 0x6a6453, 0x474f45];
const TRAVEL_CLOTH = [0x9a8f72, 0x7c8691, 0x8d7560, 0x97917c, 0x72806d];

const NOBLE_COAT = [0x6d2338, 0x23385e, 0x2d5240, 0x4a2a5e, 0x7a4a1c];
const NOBLE_TRIM = [0xd4b05a, 0xc9c2a8, 0xd8c070, 0xbfa6d0, 0xe0c080];

/** Someone with money on the road: deep dyes, trimmed collar, no pack. */
export function makeNoble(kind = 0) {
  const coat = NOBLE_COAT[kind % NOBLE_COAT.length];
  const trim = NOBLE_TRIM[kind % NOBLE_TRIM.length];
  const rig = enemyBody(coat, {
    hipY: 0.82, torso: 0.52, neckLen: 0.16, headR: 0.17,
    waist: 0.175, chest: 0.215, neckR: 0.08,
    shoulderX: 0.195, upper: 0.26, fore: 0.25, armR: 0.068,
    stance: 0.125, thigh: 0.37, shin: 0.35, legR: 0.088,
    head: 'human', ink: 0.022, height: 1.66,
    skinTone: 0xe6bb93, eyeWhite: 0xf4ece0, eyeIris: 0x2f3b4a,
  });
  const u = rig.userData;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.045, 6, 14), toon(trim, 'cloth'));
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.3;
  u.chest.add(collar);
  const sash = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.46, 0.24), toon(trim, 'cloth'));
  sash.position.set(0.07, 0.08, 0.1);
  sash.rotation.z = 0.32;
  u.chest.add(sash);
  // a brimmed hat with a band
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.29, 0.028, 14), toon(coat, 'cloth'));
  brim.position.y = 0.13;
  u.head.add(brim);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.2, 12), toon(coat, 'cloth'));
  crown.position.y = 0.24;
  u.head.add(crown);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.022, 6, 14), toon(trim, 'cloth'));
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.16;
  u.head.add(band);
  return rig;
}

export function makeTraveller(kind = 0) {
  const coat = TRAVEL_COAT[kind % TRAVEL_COAT.length];
  const rig = enemyBody(coat, {
    hipY: 0.80, torso: 0.50, neckLen: 0.15, headR: 0.17,
    waist: 0.185, chest: 0.21, neckR: 0.082,
    shoulderX: 0.19, upper: 0.26, fore: 0.25, armR: 0.07,
    stance: 0.13, thigh: 0.36, shin: 0.34, legR: 0.09,
    head: 'human', ink: 0.022, height: 1.62,
    skinTone: kind % 2 ? 0xe2b188 : 0xd3a07a,
    eyeWhite: 0xf4ece0, eyeIris: 0x3a2d22,
  });
  const u = rig.userData;
  const cloth = TRAVEL_CLOTH[kind % TRAVEL_CLOTH.length];

  // a hat or a hood, so they are not all bareheaded
  if (kind % 3 === 0) {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.03, 12), toon(cloth, 'cloth'));
    brim.position.y = 0.12;
    u.head.add(brim);
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), toon(cloth, 'cloth'));
    crown.position.y = 0.13;
    u.head.add(crown);
  }

  // what they are carrying: a pack high on the back, or a walking staff
  if (kind % 2 === 0) {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.32, 0.2), toon(cloth, 'cloth'));
    pack.position.set(0, 0.16, -0.22);
    pack.rotation.x = 0.12;
    u.chest.add(pack);
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.34, 8), toon(0x8d8266, 'cloth'));
    roll.rotation.z = Math.PI / 2;
    roll.position.set(0, 0.33, -0.22);
    u.chest.add(roll);
  } else {
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 1.5, 6), toon(0x6b5536, 'wood'));
    staff.position.y = -0.02;
    u.handR.add(staff);
    u.pole = true;
  }
  return rig;
}

/* ============================================================
   Horses, carts and coaches

   Everything on the road is built the same way as the rest of the
   world: swept and boxed primitives with vertex colours, no assets.
   A horse is a barrel on four jointed legs with a neck that carries
   the head forward; a wheel is a rim, a hub and spokes; a coach is
   a body on two axles with shafts running to the team.
   ============================================================ */
const HIDE_COATS = [0x5a4030, 0x2e2722, 0x7a5a38, 0x8d7a62, 0x3f3a36];

export function makeHorse(kind = 0) {
  const hide = HIDE_COATS[kind % HIDE_COATS.length];
  const dark = new THREE.Color(hide).multiplyScalar(0.6).getHex();
  const mane = new THREE.Color(hide).multiplyScalar(0.42).getHex();

  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const torso = new THREE.Group();
  torso.position.y = 1.08;
  body.add(torso);
  const barrel = sphere(torso, 0.46, hide, 0, 0, 0, 1);
  barrel.scale.set(0.82, 0.92, 1.65);
  const chest = sphere(torso, 0.40, hide, 0, 0.02, 0.52, 1);
  chest.scale.set(0.9, 0.95, 0.8);
  const rump = sphere(torso, 0.42, hide, 0, 0.04, -0.52, 1);
  rump.scale.set(0.92, 0.98, 0.85);

  // neck and head carried forward and down
  const neck = new THREE.Group();
  neck.position.set(0, 0.26, 0.74);
  neck.rotation.x = 0.62;
  torso.add(neck);
  cap(neck, 0.17, 0.5, hide, 0, 0.26, 0);
  const head = new THREE.Group();
  head.position.y = 0.54;
  neck.add(head);
  head.rotation.x = 0.35;
  const skull = sphere(head, 0.16, hide, 0, 0.04, 0.06, 1);
  skull.scale.set(0.85, 0.95, 1.15);
  const muzzle = cap(head, 0.09, 0.22, dark, 0, 0.02, 0.26);
  muzzle.rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) {
    const ear = cone(head, 0.04, 0.13, hide, s * 0.08, 0.18, -0.04, 5);
    ear.rotation.z = -s * 0.2;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), toon(0x17120e, 'skin'));
    eye.position.set(s * 0.13, 0.07, 0.12);
    head.add(eye);
  }
  // mane down the neck
  for (let i = 0; i < 6; i++) {
    const tuft = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.1), toon(mane, 'hair'));
    tuft.position.set(0, 0.08 + i * 0.09, -0.12);
    neck.add(tuft);
  }

  const legs = [];
  for (const [sx, sz, front] of [[-1, 1, 1], [1, 1, 1], [-1, -1, 0], [1, -1, 0]]) {
    const leg = new THREE.Group();
    // a foreleg stands straight; a hind leg is longer and stands bent at the hock
    const upper = front ? 0.46 : 0.48, lowerLen = front ? 0.42 : 0.48;
    leg.position.set(sx * 0.26, front ? 1.055 : 1.08, sz * 0.52);
    body.add(leg);
    cap(leg, front ? 0.085 : 0.10, upper - 0.10, hide, 0, -upper / 2, 0);
    const lower = new THREE.Group();
    lower.position.y = -upper;
    leg.add(lower);
    cap(lower, 0.055, lowerLen - 0.06, dark, 0, -lowerLen / 2, 0);
    // pastern and hoof hang off the end, so the foot can flex on its own
    const foot = new THREE.Group();
    foot.position.y = -lowerLen;
    lower.add(foot);
    cap(foot, 0.05, 0.1, dark, 0, -0.05, 0);
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.1, 8), toon(0x2a2520, 'leather'));
    hoof.position.y = -0.13;
    foot.add(hoof);
    legs.push({ leg, lower, foot, sz, front, upper, lowerLen, sole: 0.18 });
  }

  // tail: a chain, so it can hang, swing and stream
  const tail = [];
  let from = torso;
  for (let i = 0; i < 4; i++) {
    const n = new THREE.Group();
    n.position.set(0, i ? -0.18 : 0.20, i ? 0 : -0.90);
    from.add(n);
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.07 - i * 0.012, 0.055 - i * 0.012, 0.22, 6), toon(mane, 'hair'));
    seg.position.y = -0.1;
    n.add(seg);
    tail.push(n);
    from = n;
  }

  root.userData = { horse: true, body, torso, neck, head, legs, tail, seed: kind * 1.7, height: 1.9, saddle: torso };
  return root;
}

/** A spoked wheel standing in the XY plane, ready to spin on z. */
function wheelGeo(r, tyre, spokes = 8) {
  /* A torus is built in the XY plane, which stands a wheel across the
     cart like a paddle. The outer group turns it a quarter so its axle
     runs left to right; the inner group is what actually spins, so the
     turning is never fighting that orientation. */
  const outer = new THREE.Group();
  outer.rotation.y = Math.PI / 2;
  const g = new THREE.Group();
  outer.add(g);
  outer.userData.spin = g;

  const rim = new THREE.Mesh(new THREE.TorusGeometry(r, tyre, 6, 16), toon(0x4a4038, 'metal'));
  g.add(rim);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.14, 8), toon(0x3a3129, 'metal'));
  hub.rotation.x = Math.PI / 2;
  g.add(hub);
  for (let i = 0; i < spokes; i++) {
    const ang = i / spokes * Math.PI;         // a spoke is a full diameter
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.035, r * 2 - tyre, 0.035), toon(0x7b5a34, 'wood'));
    sp.rotation.z = ang;
    g.add(sp);
  }
  return outer;
}

/** A farm cart: two wheels, an open bed, shafts for one horse. */
export function makeCart(kind = 0) {
  const wood = [0x7a5c38, 0x6b5030, 0x836643][kind % 3];
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const bed = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.14, 2.0), toon(wood, 'wood'));
  bed.position.y = 0.86;
  body.add(bed);
  for (const [x, z, w, d] of [[0, -1.0, 1.3, 0.1], [-0.65, 0, 0.1, 2.0], [0.65, 0, 0.1, 2.0]]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(w, 0.44, d), toon(wood, 'wood'));
    side.position.set(x, 1.12, z);
    body.add(side);
  }
  // load: sacks and a barrel
  for (let i = 0; i < 3; i++) {
    const sack = sphere(body, 0.22, 0xa89468, (i - 1) * 0.36, 1.08, -0.3 + (i % 2) * 0.4, 1);
    sack.scale.set(1, 0.8, 1.1);
  }
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.46, 10), toon(0x6b4f2e, 'wood'));
  barrel.position.set(0.2, 1.16, 0.5);
  body.add(barrel);

  const wheels = [];
  for (const s of [-1, 1]) {
    const w = wheelGeo(0.52, 0.055);
    w.userData.r = 0.52;
    w.position.set(s * 0.78, 0.52, -0.2);
    body.add(w);
    wheels.push(w);
  }
  // shafts running forward to the horse
  for (const s of [-1, 1]) {
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 2.1), toon(wood, 'wood'));
    shaft.position.set(s * 0.42, 0.9, 1.6);
    body.add(shaft);
  }
  root.userData = { cart: true, body, wheels, height: 1.4 };
  return root;
}

/** A nobleman's coach: enclosed body, four wheels, a driver's bench. */
export function makeCoach(kind = 0) {
  const LIVERY = [0x5c2434, 0x1f3a5c, 0x24402e, 0x4a2f5c];
  const TRIM = [0xc8a24a, 0xd0b45e, 0xbfae72, 0xc9a05a];
  const hue = LIVERY[kind % LIVERY.length], trim = TRIM[kind % TRIM.length];

  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.25, 2.3), toon(hue, 'wood'));
  cab.position.y = 1.5;
  body.add(cab);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.12, 2.42), toon(0x2a2520, 'leather'));
  roof.position.y = 2.18;
  body.add(roof);
  // windows and a panel line in the livery trim
  for (const s of [-1, 1]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.5, 0.78), toon(0x14181e, 'metal'));
    win.position.set(s * 0.77, 1.72, 0.3);
    body.add(win);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.06, 2.26), toon(trim, 'metal'));
    band.position.set(s * 0.77, 1.12, 0);
    body.add(band);
  }
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.14), toon(trim, 'metal'));
  lamp.position.set(0.68, 1.95, 1.2);
  body.add(lamp);

  // driver's bench out front
  const bench = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 0.6), toon(0x3a2f26, 'wood'));
  bench.position.set(0, 1.46, 1.42);
  body.add(bench);

  const wheels = [];
  for (const [s, z, r] of [[-1, -0.85, 0.62], [1, -0.85, 0.62], [-1, 1.15, 0.44], [1, 1.15, 0.44]]) {
    const w = wheelGeo(r, 0.06, r > 0.5 ? 10 : 8);
    w.userData.r = r;
    w.position.set(s * 0.86, r, z);
    body.add(w);
    wheels.push(w);
  }
  for (const s of [-1, 1]) {
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 2.4), toon(0x4a3a2a, 'wood'));
    shaft.position.set(s * 0.5, 1.0, 2.6);
    body.add(shaft);
  }
  root.userData = { coach: true, body, wheels, height: 2.3 };
  return root;
}

/** Shared assembly for every two-legged enemy. */
function enemyBody(skin, o) {
  const dark = new THREE.Color(skin).multiplyScalar(0.56).getHex();
  const light = new THREE.Color(skin).multiplyScalar(1.3).getHex();
  const h = buildHumanoid({
    ...o,
    skirt: false,
    eyeIris: o.eyeIris || 0x1b1a24,
    eyeWhite: o.eyeWhite || 0xffe24a,
    palette: {
      body: skin, bodyDark: dark, limb: dark, skin: o.skinTone || light,
      belt: dark, boot: dark, accent: dark, trim: dark,
    },
  });
  const b = h.bones;
  const root = h.root;

  if (o.horn) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(o.headR * 0.22, o.headR * 1.3, 6), toon(0xe8ddc4));
    horn.position.set(0, o.headR * 0.95, o.headR * 0.1);
    horn.rotation.x = -0.35;
    b.head.add(horn);
  }
  if (o.tusks) {
    for (const s of [-1, 1]) {
      const t = new THREE.Mesh(new THREE.ConeGeometry(o.headR * 0.11, o.headR * 0.5, 5), toon(0xeee6d0));
      t.position.set(s * o.headR * 0.3, -o.headR * 0.1, o.headR * 1.35);
      t.rotation.x = Math.PI * 0.92;
      b.head.add(t);
    }
  }
  if (o.bones) {
    for (let i = 0; i < 3; i++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(o.chest * 0.95, 0.016, 5, 10, Math.PI), toon(0xf0ead6));
      rib.position.set(0, o.torso * (0.18 + i * 0.16), 0);
      rib.rotation.set(Math.PI / 2, 0, 0);
      rib.scale.set(1, 0.75, 1);
      b.spine.add(rib);
    }
  }
  if (o.tail) {
    const segs = [];
    let parent = new THREE.Group();
    parent.position.set(0, 0.02, -o.waist * 0.8);
    b.hips.add(parent);
    for (let i = 0; i < 5; i++) {
      const n = new THREE.Group();
      n.position.z = i === 0 ? 0 : -0.2;
      parent.add(n);
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.075 - i * 0.013, 0.09 - i * 0.013, 0.21, 8), toon(skin));
      seg.rotation.x = Math.PI / 2;
      seg.position.z = -0.1;
      n.add(seg);
      n.rotation.x = -0.1;
      segs.push(n);
      parent = n;
    }
    root.userData.tail = segs;
  }

  let weapon = null;
  if (o.weapon) {
    weapon = new THREE.Group();
    b.handR.add(weapon);
    weapon.add(o.weapon === 'club' ? buildClub() : o.weapon === 'spear' ? buildSpear() : buildEnemyBlade());
    if (o.weapon !== 'club' && o.weapon !== 'spear') {
      weapon.rotation.x = Math.PI;      // it is built point up; hold it by the other end
      weapon.position.y = -0.62;
    }
  }

  root.userData = {
    ...root.userData, skinned: true, mesh: h.mesh, body: h.body,
    hips: b.hips, chest: b.chest, neck: b.neck, head: b.head,
    legL: b.hipL, legR: b.hipR, kneeL: b.kneeL, kneeR: b.kneeR,
    armL: b.shoulderL, armR: b.shoulderR, elbowL: b.elbowL, elbowR: b.elbowR,
    handL: b.handL, handR: b.handR, footL: b.footL, footR: b.footR,
    weapon, grip: o.weapon === 'spear' ? GRIP_UP : GRIP_DOWN, pole: o.weapon === 'spear', height: o.height,
  };
  return root;
}

export function makeMercenary(tier = 0) {
  // hired swords: a head taller than a bandit, in mail, under an iron helm
  const MAIL = [0x6b6f78, 0x5a5f69, 0x74685a];
  const skin = MAIL[tier % 3];
  const dark = new THREE.Color(skin).multiplyScalar(0.56).getHex();
  const g = humanoid({
    hip: 1.5, legLen: 0.46, legR: 0.16, stance: 0.26,
    chestLen: 0.54, chestR: 0.38, armLen: 0.38, armR: 0.12,
    skin, skinDark: dark, belly: true,
  });
  const head = g.userData.head;
  const skull = sphere(head, 0.34, 0xe2b188, 0, 0.3, 0.02, 1);
  skull.scale.set(0.96, 1.08, 1.06);
  const jaw = sphere(head, 0.21, 0xd9a67c, 0, 0.14, 0.12, 1);
  jaw.scale.set(1, 0.8, 1.05);
  // the helm: a riveted bowl, a nasal bar and a short neck guard
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.37, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), toon(0x6d7079));
  bowl.position.set(0, 0.34, 0.0);
  bowl.scale.set(1, 0.92, 1.04);
  head.add(bowl);
  box(head, 0.07, 0.3, 0.05, 0x5a5d66, 0, 0.3, 0.35);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.355, 0.045, 6, 16), toon(0x53565e));
  rim.rotation.x = Math.PI / 2;
  rim.position.set(0, 0.33, 0);
  head.add(rim);
  const nape = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), toon(0x5a5d66));
  nape.position.set(0, 0.26, -0.14);
  nape.rotation.x = 2.6;
  nape.scale.set(1.05, 0.7, 0.7);
  head.add(nape);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), toon(0xf4ece0));
    eye.position.set(s * 0.12, 0.3, 0.3);
    head.add(eye);
  }
  const spear = new THREE.Group();
  g.userData.handR.add(spear);
  cap(spear, 0.035, 1.8, 0x7b5a34, 0, -0.12, 0);
  cone(spear, 0.09, 0.34, 0xdfe7f2, 0, 0.93, 0, 4);
  g.userData.weapon = spear;
  g.userData.pole = true;
  g.userData.grip = GRIP_UP;
  g.userData.height = 2.6;
  return g;
}

/* Scrael: nothing in it is built like a person. A low chitin body carried on
   four long jointed legs that end in points, a blunt eyeless head, and a
   ridge of plates down the back. It walks by swinging opposite pairs. */
export function makeScrael(tier = 0) {
  const SHELLS = [0x23201c, 0x2a2622, 0x332a22];
  const shell = SHELLS[tier % 3];
  const dark = new THREE.Color(shell).multiplyScalar(0.6).getHex();
  const light = new THREE.Color(shell).multiplyScalar(1.7).getHex();

  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // the carapace: a flattened pod slung between the legs
  const core = new THREE.Group();
  core.position.y = 0.78;
  body.add(core);
  const pod = sphere(core, 0.34, shell, 0, 0, 0, 1);
  pod.scale.set(1.05, 0.62, 1.35);
  const under = sphere(core, 0.26, dark, 0, -0.12, 0.02, 1);
  under.scale.set(1, 0.5, 1.2);
  // plates along the spine
  for (let i = 0; i < 4; i++) {
    const pl = cone(core, 0.09 - i * 0.012, 0.2, light, 0, 0.17 - i * 0.02, 0.22 - i * 0.17, 4);
    pl.rotation.x = -0.45;
  }
  // head: blunt, eyeless, with a pair of short cutting jaws
  const head = new THREE.Group();
  head.position.set(0, -0.02, 0.4);
  core.add(head);
  const skull = sphere(head, 0.17, dark, 0, 0, 0.05, 1);
  skull.scale.set(1, 0.78, 1.25);
  for (const s of [-1, 1]) {
    const jaw = cone(head, 0.04, 0.24, light, s * 0.08, -0.04, 0.22, 4);
    jaw.rotation.set(1.35, 0, -s * 0.3);
  }

  // four legs, each two joints and a point, set wide so the body hangs low
  const legs = [];
  const PLACE = [[-1, 0.26], [1, 0.26], [-1, -0.2], [1, -0.2]];
  for (let i = 0; i < PLACE.length; i++) {
    const [sx, sz] = PLACE[i];
    const hip = new THREE.Group();
    hip.position.set(sx * 0.3, 0.78, sz);
    body.add(hip);
    hip.rotation.z = -sx * 0.9;          // the femur goes up and out first
    cap(hip, 0.052, 0.46, shell, 0, -0.27, 0);
    const knee = new THREE.Group();
    knee.position.y = -0.52;
    hip.add(knee);
    knee.rotation.z = sx * 1.5;          // then the shin drops back down
    cap(knee, 0.04, 0.5, dark, 0, -0.29, 0);
    const foot = new THREE.Group();
    foot.position.y = -0.56;
    knee.add(foot);
    const point = cone(foot, 0.035, 0.22, light, 0, -0.1, 0, 4);
    point.rotation.x = Math.PI;
    legs.push({ hip, knee, a: i * Math.PI * 0.5, sx, sz, restZ: hip.rotation.z });
  }

  root.userData = {
    scrael: true, body, core, head, legs, height: 1.3,
  };
  return root;
}

export function makeCreeper(tier = 0) {
  const colors = [0x6fd6c8, 0xff7a4a, 0x7ab6ff, 0xffe24a];
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const blob = sphere(body, 0.46, colors[tier % 4], 0, 0.46, 0, 2);
  blob.material = solid(colors[tier % 4], 'chitin', { transparent: true, opacity: 0.86 });
  for (const s of [-1, 1]) {
    sphere(body, 0.07, 0x1b2230, s * 0.17, 0.56, 0.37, 1).userData.noOutline = true;
  }
  root.userData = { body, blob, height: 0.95 };
  return root;
}

export function makeNightwing(tier = 0) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  sphere(body, 0.17, 0x4a3560, 0, 0, 0, 1);
  const wingL = new THREE.Group(); wingL.position.x = -0.12; body.add(wingL);
  const wingR = new THREE.Group(); wingR.position.x = 0.12; body.add(wingR);
  for (const [w, s] of [[wingL, -1], [wingR, 1]]) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.5, 3), toon(0x3a2a50, { side: THREE.DoubleSide }));
    m.rotation.z = s * Math.PI / 2;
    m.position.x = s * 0.26;
    m.scale.set(1, 1, 0.1);
    w.add(m);
  }
  for (const s of [-1, 1]) {
    const e = sphere(body, 0.045, 0xff5a3a, s * 0.07, 0.03, 0.14, 1);
    e.userData.noOutline = true;
  }
  for (const s of [-1, 1]) cone(body, 0.05, 0.12, 0x4a3560, s * 0.08, 0.17, 0, 4);
  root.userData = { body, wingL, wingR, height: 0.4 };
  return root;
}

export function makeHusk(tier = 0) {
  const g = humanoid({
    hip: 0.74, legLen: 0.24, legR: 0.055, stance: 0.13,
    chestLen: 0.3, chestR: 0.15, armLen: 0.21, armR: 0.05,
    skin: 0xe6e0cc, skinDark: 0xcfc7ac,
  });
  const head = g.userData.head;
  const skull = sphere(head, 0.26, 0xf0ead6, 0, 0.18, 0, 1);
  skull.scale.set(1, 0.95, 1.1);
  const snout = cap(head, 0.1, 0.18, 0xf0ead6, 0, 0.1, 0.26);
  snout.rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) {
    const e = sphere(head, 0.06, 0x1a1a22, s * 0.11, 0.22, 0.2, 1);
    e.userData.noOutline = true;
    const glow = sphere(head, 0.03, 0x6fe0ff, s * 0.11, 0.22, 0.24, 1);
    glow.material = new THREE.MeshBasicMaterial({ color: 0x9ff0ff });
    glow.userData.noOutline = true;
  }
  for (let i = 0; i < 3; i++) box(g.userData.chest, 0.26, 0.03, 0.14, 0xe6e0cc, 0, 0.1 + i * 0.09, 0.06);
  const club = new THREE.Group();
  g.userData.handR.add(club);
  cap(club, 0.04, 0.5, 0x9a8d70, 0, -0.26, 0);
  sphere(club, 0.11, 0x8a7d60, 0, -0.52, 0, 0);
  g.userData.weapon = club;
  g.userData.height = 1.4;
  return g;
}

export function makeSympathist(tier = 0) {
  // a man in a scholar's robe working a binding: the heat comes off a wax
  // taper in his off hand, and the hand he points with is the dangerous one
  const ROBES = [0x2f3340, 0x3c3340, 0x343c38, 0x40382c];
  const c = ROBES[tier % 4];
  const trim = new THREE.Color(c).multiplyScalar(1.5).getHex();
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const robe = new THREE.Mesh(new THREE.ConeGeometry(0.44, 1.5, 10), toon(c));
  robe.position.y = 0.74; robe.castShadow = true; body.add(robe);
  const sash = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.045, 6, 12), toon(trim));
  sash.rotation.x = Math.PI / 2;
  sash.position.y = 1.16;
  body.add(sash);
  const chest = new THREE.Group();
  chest.position.y = 1.32;
  body.add(chest);
  const head = new THREE.Group();
  chest.add(head);
  sphere(head, 0.19, 0xe2b188, 0, 0.12, 0.02, 1);
  // the cowl throws the face into shadow; only the jaw catches any light
  const cowl = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), toon(c));
  cowl.position.set(0, 0.14, -0.03);
  cowl.scale.set(1.04, 1.15, 1.1);
  head.add(cowl);
  const shade = sphere(head, 0.15, 0x14161c, 0, 0.11, 0.1, 1);
  shade.scale.set(0.9, 0.85, 0.6);
  const armR = new THREE.Group();
  armR.position.set(0.28, 0.0, 0);
  chest.add(armR);
  cap(armR, 0.06, 0.3, c, 0, -0.17, 0);
  const wand = new THREE.Group();
  wand.position.y = -0.35;
  armR.add(wand);
  cap(wand, 0.02, 0.24, 0xe8e0cc, 0, -0.08, 0);     // the taper
  const orb = sphere(wand, 0.055, 0xffb44a, 0, -0.24, 0, 1);
  orb.material = new THREE.MeshBasicMaterial({ color: 0xffb44a });
  orb.userData.noOutline = true;
  const armL = new THREE.Group();
  armL.position.set(-0.28, 0.0, 0);
  chest.add(armL);
  cap(armL, 0.06, 0.3, c, 0, -0.17, 0);
  root.userData = { body, chest, head, armR, armL, wand, orb, height: 1.8, float: true };
  return root;
}

/* A clockwork sentry: a brass drum on four jointed legs, with a lens where
   a face would be. Somebody built it, and it has outlasted them. */
export function makeSentry() {
  const BRASS = 0x9c7a3e, BRASS_DK = 0x6d5428, IRON = 0x4e4a44;
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.56, 0.6, 14), toon(BRASS));
  drum.position.y = 1.0;
  drum.castShadow = true;
  body.add(drum);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.52, 0.2, 14), toon(BRASS_DK));
  lid.position.y = 1.34;
  body.add(lid);
  for (const y of [0.78, 1.22]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.055, 6, 16), toon(IRON));
    band.rotation.x = Math.PI / 2;
    band.position.y = y;
    body.add(band);
  }
  // rivets, which is most of what says machine at this size
  for (let i = 0; i < 8; i++) {
    const a2 = i / 8 * Math.PI * 2;
    sphere(body, 0.042, IRON, Math.cos(a2) * 0.54, 1.0, Math.sin(a2) * 0.54);
  }
  const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.22, 10), toon(IRON));
  housing.rotation.x = Math.PI / 2;
  housing.position.set(0, 1.0, 0.5);
  body.add(housing);
  const eye = sphere(body, 0.12, 0xff8a4a, 0, 1.0, 0.6, 1);
  eye.material = new THREE.MeshBasicMaterial({ color: 0xff8a4a });
  eye.userData.noOutline = true;
  const legs = [];
  for (let i = 0; i < 4; i++) {
    const a2 = i / 4 * Math.PI * 2 + 0.78;
    const leg = new THREE.Group();
    leg.position.set(Math.cos(a2) * 0.42, 0.95, Math.sin(a2) * 0.42);
    body.add(leg);
    cap(leg, 0.055, 0.5, BRASS_DK, 0, -0.3, 0);
    const knuckle = sphere(leg, 0.07, IRON, 0, -0.6, 0);
    const foot = new THREE.Group();
    foot.position.y = -0.6;
    leg.add(foot);
    cap(foot, 0.042, 0.4, IRON, 0, -0.22, 0);
    legs.push({ leg, foot, a: a2 });
  }
  root.userData = { body, eye, legs, height: 1.7, sentry: true };
  return root;
}

/* Draccus: a great lizard, nothing like a person. A long low body on four
   short heavy legs, a broad flat skull that leads from the front, and a tail
   as long again as the body. It lunges with the whole frame. */
export function makeDraccus() {
  const HIDE = 0x4c5340, HIDE_DK = 0x343a2c, BELLY = 0x7d7a58, HORN = 0x2b2620;
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // the barrel runs front to back, widest over the shoulders
  const torso = new THREE.Group();
  torso.position.set(0, 1.25, 0);
  body.add(torso);
  const trunk = sphere(torso, 0.78, HIDE, 0, 0, 0.1, 1);
  trunk.scale.set(0.95, 0.86, 1.75);
  const gut = sphere(torso, 0.6, BELLY, 0, -0.34, 0.06, 1);
  gut.scale.set(0.9, 0.52, 1.6);
  // a ridge of plates from the shoulders to the hips
  for (let i = 0; i < 8; i++) {
    const pl = cone(torso, 0.17 - i * 0.012, 0.42 - i * 0.02, HORN, 0, 0.6 - i * 0.015, 0.95 - i * 0.26, 5);
    pl.rotation.x = -0.25;
  }

  // the neck carries the skull low and forward
  const neck = new THREE.Group();
  neck.position.set(0, 0.2, 1.3);
  torso.add(neck);
  cap(neck, 0.34, 0.5, HIDE, 0, 0, 0.3).rotation.x = Math.PI / 2;
  const head = new THREE.Group();
  head.position.set(0, -0.04, 0.72);
  neck.add(head);
  const skull = sphere(head, 0.34, HIDE, 0, 0, 0.08, 1);
  skull.scale.set(1.05, 0.66, 1.5);
  const muzzle = cap(head, 0.17, 0.44, HIDE, 0, -0.03, 0.6);
  muzzle.rotation.x = Math.PI / 2;
  const jaw = sphere(head, 0.2, HIDE_DK, 0, -0.16, 0.42, 1);
  jaw.scale.set(0.95, 0.42, 1.7);
  for (const s of [-1, 1]) {
    const brow = cone(head, 0.07, 0.34, HORN, s * 0.19, 0.16, -0.04, 5);
    brow.rotation.set(-0.5, 0, -s * 0.45);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.058, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffc23a }));
    eye.position.set(s * 0.21, 0.07, 0.3);
    eye.userData.noOutline = true;
    head.add(eye);
    for (let i = 0; i < 4; i++) {
      const tooth = cone(head, 0.028, 0.12, 0xe8e0cc, s * 0.13, -0.1, 0.42 + i * 0.13, 4);
      tooth.rotation.x = Math.PI;
    }
  }

  // four short legs, splayed out the way a lizard's are
  const legs = [];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const leg = new THREE.Group();
    leg.position.set(sx * 0.66, 1.1, sz * 0.78);
    body.add(leg);
    leg.rotation.z = -sx * 0.55;
    cap(leg, 0.2, 0.42, HIDE, 0, -0.3, 0);
    const lower = new THREE.Group();
    lower.position.y = -0.6;
    leg.add(lower);
    lower.rotation.z = sx * 0.55;
    cap(lower, 0.14, 0.4, HIDE_DK, 0, -0.26, 0);
    const foot = new THREE.Group();
    foot.position.y = -0.5;
    lower.add(foot);
    box(foot, 0.34, 0.1, 0.42, HIDE_DK, 0, -0.04, 0.08);
    for (let i = -1; i <= 1; i++) {
      const claw = cone(foot, 0.035, 0.14, HORN, i * 0.11, -0.05, 0.3, 4);
      claw.rotation.x = -1.9;
    }
    legs.push({ leg, lower, sz, restZ: leg.rotation.z });
  }

  // the tail, five tapering segments that sway as it walks
  const tail = new THREE.Group();
  tail.position.set(0, 1.3, -1.25);
  body.add(tail);
  let seg = tail;
  const tailSegs = [];
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Group();
    s.position.z = i === 0 ? -0.1 : -0.52;
    cap(s, 0.34 - i * 0.055, 0.46, i % 2 ? HIDE : HIDE_DK, 0, 0, -0.26).rotation.x = Math.PI / 2;
    seg.add(s);
    tailSegs.push(s);
    seg = s;
  }

  root.userData = { draccus: true, body, torso, neck, head, legs, tail: tailSegs, height: 2.4, big: true };
  return root;
}

/* ============================================================
   Pose solvers — all procedural, no clips to load
   ============================================================ */
const lerp = (a, b, t) => a + (b - a) * t;

/* Walking, strokes and swimming live in motion.js. What is left here is
   the poses that are only a pose. Every one of them writes every joint:
   settle() reads whatever it finds as the pose, so a joint left over from
   the last frame would feed back on itself. */
const FIGURE = ['body', 'hips', 'chest', 'neck', 'armL', 'armR', 'elbowL', 'elbowR', 'handL', 'handR',
  'legL', 'legR', 'kneeL', 'kneeR', 'footL', 'footR'];
function rest(u) {
  for (const j of FIGURE) if (u[j]) u[j].rotation.set(0, 0, 0);
  u.body.position.set(0, 0, 0);
}

export function posePlayer(rig, s) {
  const u = rig.userData;
  const t = s.t, dt = s.dt || 1 / 60, blade = u.sword.userData.grip;
  let key = s.state, over = 0.2, string = 0;
  rest(u);
  u.glider.visible = s.state === 'glide';

  if (s.state === 'glide') {
    const sway = Math.sin(t * 1.4) * 0.07;
    u.armL.rotation.set(-2.9, 0, -0.32); u.armR.rotation.set(-2.9, 0, 0.32);
    u.elbowL.rotation.x = u.elbowR.rotation.x = -0.25;
    u.legL.rotation.set(0.35 + sway, 0, -0.06); u.legR.rotation.set(0.18 - sway, 0, 0.06);
    u.kneeL.rotation.x = 0.5 + sway; u.kneeR.rotation.x = 0.35 - sway;
    u.footL.rotation.x = u.footR.rotation.x = 0.5;
    u.chest.rotation.x = 0.18; u.neck.rotation.x = 0.1;
    u.body.rotation.set(0.25, 0, -(s.turn || 0) * 0.25);
  } else if (s.state === 'climb') {
    // hand over hand: one side reaches while the other pulls
    const c = Math.sin(s.phase);
    [[u.armL, u.elbowL, u.legL, u.kneeL, u.footL, c, -1], [u.armR, u.elbowR, u.legR, u.kneeR, u.footR, -c, 1]]
      .forEach(([arm, elbow, leg, knee, foot, k, m]) => {
        const up = k * 0.5 + 0.5;
        arm.rotation.set(lerp(-1.75, -2.85, up), 0, m * 0.28);
        elbow.rotation.x = lerp(-1.45, -0.3, up);
        leg.rotation.set(lerp(-1.25, -0.25, up), 0, m * 0.28);     // the foot under the high hand trails
        knee.rotation.x = lerp(1.7, 0.45, up);
        foot.rotation.x = -0.2;
      });
    u.hips.rotation.y = c * 0.12;
    u.chest.rotation.set(0.06, -c * 0.16, c * 0.10);
    u.neck.rotation.x = -0.45;
  } else if (s.state === 'swim') {
    swim(u, s);
    over = 0.35;
  } else if (s.state === 'attack') {
    strike(u, s, s.combo, s.attackT, blade);
    // it has to be exact by the time it bites, 0.14 s in
    key = 'attack' + s.combo; over = 0.11;
  } else if (s.state === 'spin') {
    whirl(u, s, blade);
    over = 0.11;
  } else if (s.state === 'charge' || s.state === 'bow') {
    // both can be done on the move
    s.stepping = s.speed > 0.4;
    if (s.stepping) walk(u, s, dt);
    if (s.state === 'charge') windUp(u, s, t, blade);
    else string = drawBow(u, s, s.draw || 0);
    key += s.stepping ? 1 : 0;
  } else if (s.state === 'block') {
    brace(u, s, 0.18, 0.18, 0.05);
    u.chest.rotation.set(0.16, 0.35, 0);
    u.armL.rotation.set(-1.3, 0.5, -0.2); u.elbowL.rotation.x = -1.2;
    u.armR.rotation.set(-0.35, 0, 0.35); u.elbowR.rotation.x = -0.9;
  } else if (s.state === 'air') {
    // up: driven off one leg, the other knee high. Down: legs reach for the ground
    const up = Math.max(0, Math.min(1, 0.5 + (s.vy || 0) / 9)), far = Math.max(0, Math.min(1, (-(s.vy || 0) - 9) / 9));
    u.legL.rotation.set(lerp(-0.35, -1.15, up), 0, -0.05);
    u.legR.rotation.set(lerp(-0.10, 0.30, up), 0, 0.05);
    u.kneeL.rotation.x = lerp(0.55, 1.45, up); u.kneeR.rotation.x = lerp(0.40, 0.55, up);
    u.footL.rotation.x = lerp(0.1, 0.35, up); u.footR.rotation.x = lerp(0.2, 0.7, up);
    const flail = Math.sin(t * 9) * 0.35 * far;
    u.armL.rotation.set(lerp(-0.45, 0.35, up) + flail, 0, lerp(-0.95, -0.35, up) - far * 0.5);
    u.armR.rotation.set(lerp(-0.45, -1.15, up) - flail, 0, lerp(0.95, 0.30, up) + far * 0.5);
    u.elbowL.rotation.x = u.elbowR.rotation.x = lerp(-0.55, -1.15, up);
    u.chest.rotation.set(lerp(0.16, 0.08, up), lerp(0, 0.18, up), 0);
    u.neck.rotation.x = lerp(0.18, -0.12, up);
  } else if (s.state === 'dodge') {
    // low and wide, the body thrown the way he is going
    const k = Math.sin(Math.PI * Math.min(1, s.attackT)), f = s.fwd ?? 1, d = s.side || 0;
    brace(u, s, 0.26, 0.26, 0.14 + 0.12 * k);
    u.legL.rotation.z -= 0.35 * Math.abs(d) * k; u.legR.rotation.z += 0.35 * Math.abs(d) * k;
    u.body.position.y += 0.16 * k;
    u.body.rotation.set(0.30 * f * k, 0, -0.34 * d * k);
    u.chest.rotation.x = 0.30;
    u.neck.rotation.set(-0.2 - 0.2 * f * k, s.headYaw || 0, 0.25 * d * k);
    u.armL.rotation.set(-0.5, 0, -0.7 - 0.3 * k); u.armR.rotation.set(-0.5, 0, 0.7 + 0.3 * k);
    u.elbowL.rotation.x = u.elbowR.rotation.x = -1.1;
    over = 0.09;
  } else if (s.state === 'hurt') {
    brace(u, s, 0.10, 0.30, 0.09);
    u.chest.rotation.set(-0.34, 0.25, 0.08);
    u.neck.rotation.set(0.35, 0.1, 0);
    u.armL.rotation.set(-0.7, 0, -0.75); u.armR.rotation.set(-0.4, 0, 0.85);
    u.elbowL.rotation.x = -0.9; u.elbowR.rotation.x = -0.7;
    over = 0.07;
  } else {
    walk(u, s, dt);
    const ready = s.drawn && s.hasSword && s.weapon === 'sword';
    if (ready) guard(u, s, blade);
    key = 'ground' + (ready ? 1 : 0);
  }
  settle(u, key, over, dt);
  if (u.bow.visible) bendBow(u.bow, string, string > 0);

  // the hood's peak and the cloak are simulated, not posed
  simulateCap(u.tailSegs, dt, s);
  simulateCloak(u.cloak, dt, s);

  // gear visibility
  u.sword.visible = s.hasSword && s.drawn && s.weapon === 'sword';
  u.bow.visible = s.weapon === 'bow' && (s.drawn || s.state === 'bow');
  u.sheath.visible = s.hasSword && !u.sword.visible;
}

export function poseEnemy(rig, s) {
  const u = rig.userData;
  if (!u) return;
  const t = s.t, run = Math.min(1, s.speed / 4);
  const stride = s.phase;

  if (u.blob) {               // creeper
    const sq = s.squash;
    u.blob.scale.set(1 + sq * 0.3, 1 - sq * 0.4, 1 + sq * 0.3);
    u.body.rotation.y = s.yaw;
    return;
  }
  if (u.wingL) {              // nightwing
    const f = Math.sin(t * 22) * 0.9;
    u.wingL.rotation.z = f; u.wingR.rotation.z = -f;
    u.body.rotation.x = Math.sin(t * 6) * 0.14;
    return;
  }
  if (u.sentry) {
    for (const l of u.legs) {
      l.leg.rotation.x = Math.sin(stride + l.a) * 0.4 * run;
      l.foot.rotation.x = 0.5 + Math.cos(stride + l.a) * 0.3 * run;
    }
    u.body.position.y = Math.sin(t * 2.4) * 0.07;
    if (u.eye) u.eye.material.color.setHex(s.alert ? 0xff3a2a : 0xff8a4a);
    return;
  }
  if (u.orb) {                // sympathist
    u.body.position.y = 0.3 + Math.sin(t * 1.6) * 0.14;
    u.body.rotation.y = Math.sin(t * 0.8) * 0.2;
    u.armR.rotation.x = s.attack > 0 ? -2.2 : -0.3 + Math.sin(t * 1.4) * 0.15;
    u.orb.material.color.setHex(s.attack > 0 ? 0xffffff : 0xffdd66);
    return;
  }
  if (u.scrael) {
    for (const l of u.legs) {
      const sw = Math.sin(stride + l.a) * run;
      l.hip.rotation.z = l.restZ + sw * 0.18;
      l.hip.rotation.x = sw * 0.42;
      l.knee.rotation.x = Math.max(0, -Math.cos(stride + l.a)) * 0.5 * run;
    }
    u.core.position.y = 0.78 + Math.sin(stride * 2) * 0.05 * run;
    u.core.rotation.x = 0.06 + s.attack * 0.35;
    u.head.rotation.x = Math.sin(t * 3.1) * 0.08 - s.attack * 0.5;
    u.body.rotation.y = s.yaw;
    return;
  }
  if (u.horse) {
    stepOn(u, s, horseRate(s.speed));
    gallopAlong(u, { speed: s.speed, phase: u.stride, t, seed: u.seed });
    return;
  }
  if (u.draccus) {
    for (const l of u.legs) {
      const sw = Math.sin(stride + (l.sz > 0 ? 0 : Math.PI));
      l.leg.rotation.x = sw * 0.5 * run;
      l.lower.rotation.x = Math.max(0, -Math.cos(stride + (l.sz > 0 ? 0 : Math.PI))) * 0.6 * run;
    }
    u.torso.position.y = 1.25 + Math.abs(Math.sin(stride)) * 0.08 * run;
    u.torso.rotation.y = Math.sin(stride) * 0.07 * run;
    u.neck.rotation.x = 0.1 - s.attack * 0.5;
    u.head.rotation.x = s.attack * 0.6;
    u.tail.forEach((t, i) => { t.rotation.y = Math.sin(stride - i * 0.5) * 0.14 * (0.5 + run); });
    u.body.rotation.y = s.yaw;
    return;
  }
  if (u.legs && u.torso) {    // (unused: older quadruped rigs)
    for (const l of u.legs) {
      l.leg.rotation.x = Math.sin(stride + (l.sz > 0 ? 0 : Math.PI)) * 0.55 * run;
      l.lower.rotation.x = Math.max(0, -Math.cos(stride + (l.sz > 0 ? 0 : Math.PI))) * 0.7 * run;
    }
    u.body.position.y = Math.abs(Math.sin(stride)) * 0.1 * run;
    u.torso.rotation.x = 0.08 + s.attack * 0.4;
    u.armR.rotation.x = s.attack > 0 ? lerp(-0.4, -2.5, s.attack) : -0.3 + Math.sin(stride) * 0.3 * run;
    u.armL.rotation.x = -0.3 - Math.sin(stride) * 0.3 * run;
    u.head.rotation.x = -0.1;
    return;
  }

  // anything on two legs
  if (s.seat) { rest(u); return; }        // seatPose has the rest of it
  const dt = stepOn(u, s, strideRate(s.speed, legScale(u)));
  const w = u.walking || (u.walking = {});
  w.t = t; w.dt = dt; w.speed = s.speed; w.phase = u.stride; w.fwd = s.fwd; w.side = s.side;
  w.hunch = (s.hunch || 0.05) + (s.alert ? 0.10 : 0);
  w.nod = s.alert ? -0.10 : 0;
  u.body.rotation.set(0, 0, 0);
  u.body.position.set(0, 0, 0);
  if (s.attack > 0) {
    /* The game lands an enemy's blow at 0.62 and a stroke bites at 0.34, so
       the time before it goes on the wind-up, which is the part you read. */
    const k = s.attack;
    if (k < (u.lastK || 0) || !u.lastK) u.blow = u.blow === 1 ? 2 : 1;
    u.lastK = k;
    const q = k < 0.45 ? k / 0.45 * 0.15 : k < 0.62 ? lerp(0.15, 0.34, (k - 0.45) / 0.17) : lerp(0.34, 1, (k - 0.62) / 0.38);
    strike(u, w, u.pole ? 'thrust' : u.blow, q, u.grip);
    settle(u, 'attack' + u.blow, 0.14, dt);
  } else {
    u.lastK = 0;
    walk(u, w, dt);
    settle(u, 'ground', 0.14, dt);
  }
  if (u.tail) {
    u.tail.forEach((seg, i) => {
      seg.rotation.y = Math.sin(t * 3 + i * 0.7) * 0.22;
      seg.rotation.x = Math.sin(t * 2 + i * 0.5) * 0.1;
    });
  }
}

export const ENEMY_BUILDERS = {
  bandit: makeBandit,
  mercenary: makeMercenary,
  scrael: makeScrael,
  creeper: makeCreeper,
  nightwing: makeNightwing,
  husk: makeHusk,
  sympathist: makeSympathist,
  sentry: makeSentry,
  draccus: makeDraccus,
};
