/* ============================================================
   ACTORS — rigs built from capsules, animated procedurally,
   wrapped in an inverted-hull outline so they read as drawn
   rather than rendered.
   ============================================================ */

import { buildHumanoid, palmOf, inHand, onSkull, onFace, looks, setHumanoidGradient, bodyMaterial } from './humanoid.js';
import { buildBody, skinnedOutline, inked, fuse, buildSolid } from './skin.js';
import { makeCloak, moveCloak } from './cloth.js';
import { makeLute } from './instruments.js';
import { solid, isInk } from './look.js';
import { haul,
  walk, brace, strideRate, legScale, stepOn, settle, strike, guard, windUp, whirl, drawBow, swim, limber,
  gallopAlong, horseRate, crawl, lope, shoulder, HELD, lumber, flutter, level,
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
    shell.visible = isInk();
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
   The hero: Kvothe, with true red hair and green eyes
   ============================================================ */
/* Picked for value separation first, hue second: every part that touches
   another sits at a clearly different brightness, which is what makes a small
   figure legible at distance. */
const TUNIC = 0x414c59, TUNIC_DK = 0x2a323c, SKIN = 0xf2bd92;
const HAIR = 0xa8340f, HAIR_DK = 0x6e220a;
const BOOT = 0x4a3318, BOOT_CUFF = 0x7d5729;
const BELT = 0x53391e, BUCKLE = 0xe0bc57;
const PANT = 0xb9ae92, LINEN = 0xe7dec8;

/* The hood of the cloak lies back on his shoulders: a roll of cloth round
   the neck, open at the throat, and the bag of it hanging behind. */
/* His cloak as it came, and what a tailor will make of it. */
export const CLOAKS = [
  { name: 'YOUR CLOAK, ROAD BROWN', cost: 30, mid: 0x5a4a3a, dark: 0x41352a, light: 0x766350, trim: 0x8a6f45 },
  { name: 'YOUR CLOAK, DYED GREEN', cost: 45, mid: 0x2f5238, dark: 0x213b29, light: 0x43704e, trim: 0xa08a4c },
  { name: 'YOUR CLOAK, DYED BURGUNDY', cost: 60, mid: 0x6a2430, dark: 0x4a1822, light: 0x8a3642, trim: 0xb0904e },
  { name: 'YOUR CLOAK, DYED BLUE', cost: 60, mid: 0x2c3f66, dark: 0x1e2c4a, light: 0x40588a, trim: 0xb8b4a4 },
  { name: 'YOUR CLOAK, DYED BLACK', cost: 75, mid: 0x26262c, dark: 0x1a1a1f, light: 0x3a3a42, trim: 0x5c5a62 },
  // the one he was given and no tailor made: see fae.js
  { name: 'YOUR CLOAK OF SHADOW', cost: 0, mid: 0x0d0d14, dark: 0x060609, light: 0x1a1a26, trim: 0x2a2a3a, given: true },
];
export const SHADOW = CLOAKS.length - 1;
const cowl = dye => y => {
  const { mid: CLOAK, dark: CLOAK_DK, light: CLOAK_LT } = dye;
  const w = [['chest', 1]], ny = y.yNeck;
  const roll = [], bag = [];
  for (let i = 0; i <= 12; i++) {
    const a = -2.55 + 5.1 * i / 12, back = 0.5 + 0.5 * Math.cos(a), fold = Math.sin(i * 2.3) * 0.006;
    roll.push({
      p: [Math.sin(a) * (0.118 + fold), ny - 0.048 + back * 0.034 - (1 - back) * 0.036, -0.012 - Math.cos(a) * 0.112],
      rx: 0.028 + 0.016 * back + fold, rz: 0.024 + 0.014 * back, c: i % 3 === 1 ? CLOAK_DK : i % 3 ? CLOAK : CLOAK_LT, w,
    });
  }
  for (const [dy, z, rx, rz, c] of [[0.030, -0.128, 0.105, 0.030, CLOAK_LT], [-0.015, -0.162, 0.138, 0.040, CLOAK], [-0.075, -0.186, 0.132, 0.042, CLOAK], [-0.135, -0.194, 0.092, 0.034, CLOAK_DK], [-0.185, -0.186, 0.030, 0.016, CLOAK_DK]])
    bag.push({ p: [0, ny + dy - 0.03, z], rx, rz, c, w, lobes: 5, lobeAmp: 0.05 });
  return [
    { path: true, across: [0, 1, 0], radial: 10, smooth: 2, capLift: 0.012, rings: roll },
    { path: true, radial: 16, smooth: 3, capLift: 0.01, rings: bag },
    // a brass clasp at the throat
    { w, c: BUCKLE, shape: new THREE.SphereGeometry(0.021, 10, 8), at: new THREE.Matrix4().makeTranslation(0.052, ny - 0.105, 0.128).multiply(new THREE.Matrix4().makeScale(1, 1, 0.5)) },
    { w, c: BUCKLE, shape: new THREE.SphereGeometry(0.021, 10, 8), at: new THREE.Matrix4().makeTranslation(-0.052, ny - 0.105, 0.128).multiply(new THREE.Matrix4().makeScale(1, 1, 0.5)) },
    // and one on the belt
    { w: [['hips', 0.8], ['spine', 0.2]], c: BUCKLE, shape: new THREE.TorusGeometry(0.026, 0.007, 6, 14), at: new THREE.Matrix4().makeTranslation(0, y.yHips + 0.057, 0.139) },
  ];
};

export function makePlayer(dye = 0) {
  const cloth = CLOAKS[dye] || CLOAKS[0];
  const h = buildHumanoid({
    fine: true,
    hipY: 0.86, torso: 0.60, neckLen: 0.205, headR: 0.142, faceWide: 0.96, faceLong: 1.0,
    face: { jaw: -0.1, chin: 0.2, chinWide: -0.3, cheek: 0.6, soft: 0.25, noseWide: -0.6, noseBig: -0.2, eyeBig: 0.75, eyeTilt: 0.4, browIn: 0.35, browHigh: 0.1, browThick: -0.15, lips: 0.2, smirk: 0.35, ridge: -0.3, flush: 0.35, weather: 0.05 },
    waist: 0.158, chest: 0.198, neckR: 0.062,
    shoulderX: 0.196, upper: 0.30, fore: 0.28, armR: 0.062,
    stance: 0.098, thigh: 0.44, shin: 0.40, legR: 0.098,
    skirt: 0.42, head: 'human', ink: 0.021,
    hair: HAIR, hairStyle: 'shaggy', browColor: 0x7c2c14,
    sleeve: LINEN, cuff: BOOT_CUFF,
    eyeIris: 0x35a04c,
    palette: {
      body: TUNIC, bodyDark: TUNIC_DK, limb: PANT, skin: SKIN,
      belt: BELT, boot: BOOT, accent: BOOT_CUFF, trim: LINEN,
    },
    extra: cowl(cloth),
  });
  const b = h.bones;
  const root = h.root;

  const cloak = makeCloak(b.chest, cloth);
  root.add(cloak.mesh);

  // gear
  const sheath = new THREE.Group();
  sheath.position.set(0.155, -0.02, -0.03);        // on the hip, where the cloak falls over it
  sheath.rotation.set(0.42, 0, 0.10);
  b.hips.add(sheath);
  sheath.add(inked([{
    radial: 10, smooth: 2, rings: [
      ring0(-0.62, 0.012, 0.010, IRON), ring0(-0.56, 0.026, 0.014, IRON), ring0(-0.54, 0.030, 0.015, 0x5c3e22),
      ring0(-0.10, 0.038, 0.018, 0x5c3e22), ring0(-0.02, 0.042, 0.021, BOOT_CUFF), ring0(0.02, 0.042, 0.021, BOOT_CUFF),
      ring0(0.03, 0.016, 0.014, GRIP), ring0(0.045, 0.075, 0.016, IRON), ring0(0.06, 0.016, 0.014, GRIP), ring0(0.17, 0.018, 0.016, GRIP), ring0(0.19, 0.026, 0.024, IRON), ring0(0.215, 0.012, 0.012, IRON),
    ],
  }], gearMat(), 0.005, 0x131722));

  const sword = new THREE.Group();
  sword.visible = false;
  inHand(b, 'R', sword, undefined, 0.062);
  buildSword(sword);
  buildBar(sword);

  // or the bar, pushed through his belt
  const tucked = barShape();
  tucked.position.y = -0.16; tucked.visible = false;
  sheath.add(tucked);

  const bow = new THREE.Group();
  bow.visible = false;
  inHand(b, 'L', bow, undefined, 0.062);
  buildBow(bow);

  const glider = new THREE.Group();
  glider.visible = false;
  h.body.add(glider);
  buildGlider(glider);

  root.userData = {
    skinned: true, mesh: h.mesh, body: h.body,
    hips: b.hips, spine: b.spine, chest: b.chest, neck: b.neck, head: b.head,
    legL: b.hipL, legR: b.hipR, kneeL: b.kneeL, kneeR: b.kneeR,
    armL: b.shoulderL, armR: b.shoulderR, elbowL: b.elbowL, elbowR: b.elbowR,
    handL: b.handL, handR: b.handR, footL: b.footL, footR: b.footR,
    sword, bow, glider, sheath, cloak, dye, wrist: 0.062,
  };
  return root;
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

/* A bar of pig iron: cast in a trench of sand, so it is rough, thick and square,
   and no use for anything but its weight. */
const PIG = 0x4d4a48, PIG_LT = 0x66615c;
const barShape = () => inked([{ radial: 6, rings: [
  ring0(-0.13, 0.020, 0.016, PIG), ring0(-0.12, 0.034, 0.026, PIG), ring0(0.06, 0.033, 0.027, PIG_LT), ring0(0.22, 0.038, 0.029, PIG), ring0(0.36, 0.036, 0.031, PIG_LT), ring0(0.47, 0.039, 0.030, PIG), ring0(0.485, 0.022, 0.018, PIG_LT),
] }], gearMat(), 0.005, 0x131722);
function buildBar(g) {
  const b = barShape();
  b.visible = false;
  g.add(b);
}
/** One lying about to be picked up. */
export function makeIronBar() {
  const g = new THREE.Group(), b = barShape();
  b.scale.setScalar(1.25); b.rotation.z = 1.2; b.position.x = 0.2;
  g.add(b);
  return g;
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

/* A length split off a log, square and going to splinters, bound with a strip of
   iron so that it holds together, and with nails put through the end. Flat
   at the end and no thicker than it is anywhere above the hand. */
function buildClub() {
  const SPLIT = 0x6e5236, BARK = 0x3a2a1c, W = [['base', 1]], at = (y, w, d, c, x = 0) => ({ p: [x, y, 0], rx: w, rz: d, c }), parts = [
    { path: true, radial: 4, across: [0.8, 0, 0.6], rings: [at(-0.745, 0.050, 0.036, 0x8a6c48, 0.006), at(-0.735, 0.060, 0.045, SPLIT, 0.006), at(-0.60, 0.062, 0.048, SPLIT, 0.004), at(-0.46, 0.056, 0.047, BARK, -0.002), at(-0.30, 0.050, 0.043, SPLIT), at(-0.17, 0.038, 0.034, SPLIT), at(-0.12, 0.030, 0.029, BARK)] },
    { path: true, radial: 7, rings: [at(-0.13, 0.031, 0.030, 0x4a3524), at(-0.05, 0.029, 0.028, 0x5a4230), at(0.03, 0.029, 0.028, 0x4a3524), at(0.06, 0.034, 0.033, WOOD_DK), at(0.075, 0.030, 0.029, WOOD_DK)] },
  ];
  for (const y of [-0.665, -0.50]) parts.push({ path: true, radial: 4, across: [0.8, 0, 0.6], rings: [at(y - 0.017, 0.055, 0.042, IRON, 0.004), at(y - 0.016, 0.067, 0.054, IRON, 0.004), at(y + 0.016, 0.067, 0.054, 0x6a645c, 0.004), at(y + 0.017, 0.055, 0.042, IRON, 0.004)] });
  [[-0.705, 0.4], [-0.62, 2.1], [-0.585, 3.9], [-0.55, 5.4], [-0.71, 3.2]].forEach(([y, a]) => {
    const x = Math.cos(a), z = Math.sin(a);
    parts.push({ path: true, radial: 5, across: [0, 1, 0], rings: [[0.02, 0.006], [0.072, 0.006], [0.098, 0.0015]].map(([r, k]) => ({ p: [x * r, y + (r - 0.02) * 0.15, z * r], rx: k, rz: k, c: 0x7a7268 })) });
  });
  return inked(parts.map(p => ({ ...p, rings: p.rings.map(q => ({ ...q, w: W })) })), gearMat(), 0.004, 0x14100a);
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
    ring0(-0.40, 0.044, 0.013, 0x8f918f),
    ring0(-0.12, 0.05, 0.012, 0xa3a7a8),    // widens toward the tip
    ring0(0.0, 0.04, 0.01, 0x9a9388),
    ring0(0.06, 0.005, 0.004, 0xa3a7a8),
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
/* Whoever turns up next has a face that has not been seen for a while. */
let turn = 0;
const nextFace = () => turn++;
/* A woman's frame, in inches off everybody's. */
const HER = { waist: 0.138, chest: 0.168, shoulderX: 0.164, armR: 0.050, legR: 0.076, neckR: 0.049 };
export function makeBandit(tier = 0, who = nextFace()) {
  // Men who live in the wood and take what they wear: see `ROUGH`. A strip of
  // cloth over the nose, now and then, and round the neck the rest of the time
  const CLOTHS = [0x6e3328, 0x4c5560, 0x5c5136, 0x55402c], kit = ROUGH[who % ROUGH.length], masked = who % 3 === 0, look = looks(who, 'outlaw'), cloth = CLOTHS[(tier + who) % 4];
  if (masked) { look.beard = look.goatee = 0; }
  const o = {
    ...FOLK_FRAME, ...look, chest: 0.20, armR: 0.064, skirt: 0.24, flare: 1.02, height: 1.62,
    pants: [0x463c30, 0x3a3833, 0x4e4230][who % 3], belt: 0x2a1e15, boot: 0x2a2019, trim: 0x4a4034,
    ...kit.cut, weapon: tier % 2 ? 'sword' : 'club',       // `bladeOn` in arms.js goes by this
    mask: masked ? cloth : 0, grime: 1,
  };
  o.extra = y => [...kit.wear(o, y, who), ...(masked || o.hood ? [] : neckcloth(o, y, cloth)), ...legWraps(o, y, who)];
  return enemyBody(kit.cut.shirt, o);
}

/* A crossbow lies along +y with the bolt on its +z side: butt, grip at the
   origin, nose. An iron bow across the nose, and a string that comes back. */
const SPAN = 0.30, NOSE_AT = 0.40;
function buildCrossbow() {
  const g = new THREE.Group(), IRON_BOW = 0x5d6068;
  const stock = [[-0.215, 0.024, 0.048], [-0.18, 0.025, 0.050], [-0.10, 0.021, 0.034], [0, 0.020, 0.026], [0.14, 0.024, 0.032], [0.36, 0.023, 0.030], [0.43, 0.018, 0.022]].map(([y, rx, rz], i) => ring0(y, rx, rz, i < 2 ? WOOD_DK : WOOD));
  const prod = [];
  for (let i = -6; i <= 6; i++) { const t = i / 6; prod.push({ p: [t * SPAN, NOSE_AT - t * t * 0.10, 0.022], rx: 0.017 - Math.abs(t) * 0.007, rz: 0.011 - Math.abs(t) * 0.004, c: IRON_BOW }); }
  const foot = [];
  for (let i = 0; i <= 10; i++) { const a = -0.35 + i / 10 * (Math.PI + 0.7); foot.push({ p: [Math.cos(a) * 0.052, 0.455 + Math.sin(a) * 0.055, 0], rx: 0.007, rz: 0.007, c: IRON_BOW }); }
  g.add(inked([{ rings: stock, radial: 10 }, { rings: prod, radial: 7, path: true, across: [0, 0, 1] }, { rings: foot, radial: 6, path: true, across: [0, 0, 1] }], gearMat(), 0.004, 0x14100a));
  const cord = new THREE.CylinderGeometry(0.0035, 0.0035, 1, 4), string = [1, -1].map(() => new THREE.Mesh(cord, toon(0xe8e4d2)));
  const bolt = new THREE.Group(), shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.30, 6), toon(WOOD)), head = new THREE.Mesh(new THREE.CylinderGeometry(0.001, 0.013, 0.055, 6), toon(STEEL_DK));
  shaft.position.y = 0.15; head.position.y = 0.325; bolt.add(shaft, head);
  g.add(...string, bolt);
  g.userData = { string, bolt, noOutline: true };
  spanCrossbow(g, 0, false);
  return g;
}
/** `back` is 0 with the string slack against the bow and 1 with it on the nut. */
export function spanCrossbow(g, back, loaded) {
  const { string, bolt } = g.userData, tip = NOSE_AT - 0.10, at = lerp(tip, 0.10, back);
  string.forEach((m, i) => {
    const x = (i ? -1 : 1) * SPAN * (1 - back * 0.06), dy = tip - at, len = Math.hypot(x, dy);
    m.position.set(x / 2, (tip + at) / 2, 0.034); m.scale.y = len; m.rotation.z = -Math.atan2(x, dy);
  });
  bolt.visible = loaded; bolt.position.set(0, at, 0.040);
}

/* ============================================================
   Travellers

   People on the road who are not there to fight: carters, pedlars,
   pilgrims walking between the towns the road connects. Same body
   as everyone else, plain clothes, a pack or a staff.
   ============================================================ */
/* An ordinary person, before clothes. */
const FOLK_FRAME = {
  hipY: 0.80, torso: 0.50, neckLen: 0.178, headR: 0.140,
  waist: 0.158, chest: 0.186, neckR: 0.058,
  shoulderX: 0.182, upper: 0.26, fore: 0.25, armR: 0.060,
  stance: 0.092, thigh: 0.40, shin: 0.36, legR: 0.088,
  head: 'human', ink: 0.022,
};
const HAIRS = [0x4a3422, 0x2a1f18, 0x7d5a34, 0x8f8a80, 0x5e3a22];

const TRAVEL_COAT = [0x6d5f48, 0x4f5a62, 0x5e4b3c, 0x6a6453, 0x474f45];
const TRAVEL_CLOTH = [0x9a8f72, 0x7c8691, 0x8d7560, 0x97917c, 0x72806d];

/* People with names who dress as nobles do. */
const NAMED = {
  // handsome, and knows it; the sneer is what you remember
  ambrose: { seed: 2, skinTone: 0xe8bd9c, eyeIris: 0x3a2d22, hair: 0x2a1c16, hairStyle: 'swept', browColor: 0x1e1410, faceWide: 1.0, faceLong: 1.0, beard: 0, face: { jaw: 0.7, cheek: 0.7, chin: 0.6, browIn: 0.6, browHigh: 0.4, hooded: 0.5, smirk: 1, lips: 0.6, noseWide: -0.3, flush: 0.35, weather: 0 } },
  // old money, and older than it looks
  bredon: { seed: 5, skinTone: 0xe2b496, eyeIris: 0x4a4238, hair: 0xb8b4ac, hairStyle: 'swept', beard: 0xc4c0b6, beardStyle: 'short', browColor: 0x9a968c, aged: 0.8, faceWide: 1.02, faceLong: 1.01, face: { cheek: 0.6, hook: 0.6, noseBig: 0.5, smirk: 0.5, hooded: 0.2, browHigh: 0.6, weather: 0.1 } },
};
const NOBLE_COAT = [0x6d2338, 0x23385e, 0x2d5240, 0x4a2a5e, 0x7a4a1c];
const NOBLE_TRIM = [0xd4b05a, 0xc9c2a8, 0xd8c070, 0xbfa6d0, 0xe0c080];

/** Someone with money on the road: deep dyes, trimmed collar, no pack. */
export function makeNoble(kind = 0, indoors = false, who = 0) {
  const coat = NOBLE_COAT[kind % NOBLE_COAT.length];
  const trim = NOBLE_TRIM[kind % NOBLE_TRIM.length];
  const her = !who && kind % 5 === 3;
  const rig = enemyBody(coat, {
    ...FOLK_FRAME, hipY: 0.82, torso: 0.52, thigh: 0.41, shin: 0.37, height: 1.66,
    chest: 0.19, ...(who ? NAMED[who] : looks(kind, 'noble', { woman: her })), ...(her ? HER : 0), skirt: her ? 1.0 : 0.62, bound: !indoors, trim,
    pants: 0x3a3430, boot: 0x2a201a, belt: trim, cuff: trim,
  });
  const u = rig.userData;
  if (indoors) return rig;
  // a brimmed hat with a band
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.29, 0.024, 28), toon(coat, 'cloth'));
  brim.position.y = 0.13;
  u.crown.add(brim);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.172, 0.2, 24), toon(coat, 'cloth'));
  crown.position.y = 0.24;
  u.crown.add(crown);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.018, 8, 28), toon(trim, 'cloth'));
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.16;
  u.crown.add(band);
  return rig;
}

/* ---------------- people the books describe ----------------
   Anyone with a description gets their own body rather than the nearest
   traveller. Chapter one for Bast, 21 for Trapis, 54 for Deoch. */
const TALL = {
  ...FOLK_FRAME, hipY: 0.86, torso: 0.57, neckLen: 0.19, headR: 0.142, waist: 0.150, chest: 0.186,
  shoulderX: 0.190, upper: 0.29, fore: 0.28, thigh: 0.44, shin: 0.38, height: 1.78,
};
/** A flat piece of cloth on the front of a body: `at(t)` gives [y, half the
    angle it goes round, across, deep, colour] from its top to its hem. */
const cloth = (w, cols, rows, at) => ({
  w, grid: { cols, rows, closed: false, at: (u, v) => {
    const [y, half, rx, rz, c] = at(v), phi = (1 - 2 * u) * half;
    return [Math.sin(phi) * rx, y, Math.cos(phi) * rz, c];
  } },
});

/** Bast: dark, slight and far too good-looking, in soft black boots. */
export function makeBast() {
  return enemyBody(0x26303f, {
    ...TALL, waist: 0.138, chest: 0.176, shoulderX: 0.182, armR: 0.055, legR: 0.080, height: 1.76,
    skinTone: 0xe8b792, eyeIris: 0x2f74c8, faceWide: 0.95, face: { cheek: 1.1, jaw: 0, chin: 0.3, chinWide: -0.6, noseWide: -0.8, eyeBig: 0.9, eyeTilt: 1.3, browHigh: 0.4, browIn: 0.6, lips: 0.6, smirk: 1.1, weather: 0 }, hair: 0x17120f, hairStyle: 'short', hairBody: 1.25, browColor: 0x17120f,
    sleeve: 0xe6e0d2, cuff: 0xe6e0d2, pants: 0x201d1f, belt: 0x141214, boot: 0x0f0e10, trim: 0xe6e0d2, skirt: 0.12,
  });
}

const shade = (hex, k) => new THREE.Color(hex).multiplyScalar(k).getHex();
const hash = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const smooth01 = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
/** Trapis: grey before his time, barefoot, in the one robe he owns, which is
    by now mostly patches. */
export function makeTrapis() {
  const SKIN_T = 0xd8a884, ROBE = 0x7d7263, w = 0.150, PATCH = [0x8f7a58, 0x5f6468, 0x94867a, 0x6a5546, 0x7e8570];
  const o = {
    ...FOLK_FRAME, waist: w, chest: 0.176, torso: 0.52, robe: 0.13, height: 1.64,
    skinTone: SKIN_T, eyeIris: 0x5a6a70, aged: 0.75, faceWide: 0.95, faceLong: 1.03, face: { hollow: 0.6, bags: 0.8, eyeTilt: -1, browIn: -0.9, noseBig: 0.3, frown: -0.8, weather: 0.6 }, beardStyle: 'long', hair: 0x9a968e, hairStyle: 'short', beard: 0x8d8880, browColor: 0x7a766e,
    pants: ROBE, belt: 0x4a4034, boot: SKIN_T, trim: 0x675d50,
    // sewn to the skirt of it, and as long as they are they stop short of the hem
    extra: y => [[0.35, 0.55, 0], [-0.80, 0.30, 1], [0.95, 0.18, 2], [-1.1, 0.66, 3], [0.06, 0.16, 4], [2.4, 0.45, 1], [-2.6, 0.22, 0], [3.0, 0.68, 2]].map(([phi, up, k]) => {
      const h = 0.085 + (k % 3) * 0.02, drop = y.yHips - o.robe, wide = h * 1.2 / (0.198 + 0.108 * Math.pow(1 - up, 0.8));
      return worn(4, 4, (u, v) => onSkirt(o, y, phi + (1 - 2 * u) * wide + (v - 0.5) * 0.08, Math.min(0.96, 1 - up + (v - 0.5) * 2 * h / drop), 0.010), () => PATCH[k]);
    }),
  };
  return enemyBody(ROBE, o);
}

/** Deoch: six and a half feet, sun-browned and built like a door, under a
    wide-brimmed hat. */
export function makeDeoch() {
  const rig = enemyBody(0x6b3f2c, {
    ...TALL, hipY: 0.93, torso: 0.64, neckLen: 0.20, headR: 0.148, waist: 0.176, chest: 0.236, neckR: 0.076,
    shoulderX: 0.232, upper: 0.32, fore: 0.30, armR: 0.082, stance: 0.108, thigh: 0.48, shin: 0.41, legR: 0.108, height: 1.98,
    skinTone: 0xb0764c, eyeIris: 0x3a2d22, faceWide: 1.04, face: { jaw: 1, chin: 0.8, chinWide: 0.9, cheek: 0.7, ridge: 0.5, smirk: 0.5, noseBig: 0.2, lips: 0.4, stubble: 0.5, weather: 0.4 }, bound: true, hair: 0x2a1c14, hairStyle: 'short', hairBody: 0.5,
    sleeve: 0xb0764c, cuff: 0x4a3220, pants: 0x3b342e, belt: 0x2a1f16, boot: 0x2c211a, trim: 0xd8ccb0, skirt: 0.16,
  });
  const felt = toon(0x3a2c22, 'cloth'), { crown } = rig.userData;
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.35, 0.022, 30), felt);
  brim.position.y = 0.12;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.178, 0.17, 24), felt);
  top.position.y = 0.21;
  crown.add(brim, top);
  return rig;
}

/** Count Threpe: short, grey-bearded and rosy, in the red he is known by. */
export function makeThrepe() {
  return enemyBody(0x9c2f30, {
    ...FOLK_FRAME, height: 1.60, waist: 0.188, chest: 0.186, skirt: 0.46, skinTone: 0xe8b496, eyeIris: 0x4a6272, aged: 0.7, faceWide: 1.10, faceLong: 0.95, face: { jowl: 0.9, soft: 0.6, snub: 0.4, noseWide: 0.6, noseBig: 0.5, flush: 0.85, frown: -1, browHigh: 0.8, eyeBig: 0.3 }, beardStyle: 'short',
    hair: 0xb0aca4, hairStyle: 'short', beard: 0xb8b4ac, browColor: 0x9a968e,
    pants: 0x33292a, belt: 0x2a1f18, boot: 0x241a16, trim: 0xe0c070, cuff: 0xe0c070,
  });
}

/** Nina, of Trebon: a girl of thirteen or so with mousy curls. */
export function makeNina() {
  const DRESS = 0x5d6b7c;
  return enemyBody(DRESS, {
    ...FOLK_FRAME, hipY: 0.76, thigh: 0.38, shin: 0.34, waist: 0.118, chest: 0.142, shoulderX: 0.146, armR: 0.045, legR: 0.064, neckR: 0.046, stance: 0.072, headR: 0.138, height: 1.47,
    skirt: 0.92, skinTone: 0xe4b594, eyeIris: 0x6a5a40, child: true, face: { noseLong: 0.4, jaw: 0.3, freckles: 1, eyeBig: -0.3, chin: 0.5 }, pants: 0xcfc4ac, boot: 0x4a382a, sleeve: 0xd6cdb8, cuff: 0xd6cdb8, belt: 0x8a7a5c, trim: 0xc8bda4,
    hair: 0x7d6549, hairStyle: 'curls', hairBody: 1.1, browColor: 0x6a543c,
  });
}

/** The two old men who have the running of Trebon, each with a stomach:
    0 the constable, 1 the mayor. */
export function makeElder(which) {
  const [coat, hair, trim] = which ? [0x4c4a3c, 0xc9c5bb, 0xa8925a] : [0x5a4632, 0x8c867c, 0x7a7e84];
  return enemyBody(coat, {
    ...FOLK_FRAME, hipY: 0.82, torso: 0.53, thigh: 0.41, shin: 0.37, height: which ? 1.62 : 1.70, waist: 0.212, chest: 0.198, shoulderX: 0.192, armR: 0.066,
    skirt: which ? 0.42 : 0.24, skinTone: which ? 0xe6b092 : 0xd49c78, eyeIris: 0x54606a, hair, hairStyle: which ? 'balding' : 'crop', beard: hair, beardStyle: which ? 'chops' : 'moustache', aged: which ? 0.9 : 0.65,
    faceWide: which ? 1.13 : 1.06, faceLong: which ? 0.95 : 1.02, face: which ? { jowl: 1.3, noseWide: 0.8, noseBig: 0.6, snub: 0.4, flush: 0.8, eyeBig: -0.6, frown: 0.5 } : { jaw: 1, chinWide: 0.8, ridge: 0.9, bend: 0.8, noseBig: 0.6, hooded: 0.4, weather: 0.8, browThick: 0.7 }, browColor: hair,
    pants: 0x3a332c, belt: 0x2a2018, boot: 0x2a211a, trim, cuff: trim,
  });
}

/** Schiem, who keeps pigs in the woods and smells of it. */
export function makeSwineherd() {
  return enemyBody(0x6e5d44, {
    ...FOLK_FRAME, height: 1.66, waist: 0.164, skirt: 0.30, skinTone: 0xc08860, eyeIris: 0x5a4a34, aged: 0.4, faceWide: 0.98, face: { noseBig: 0.9, noseWide: 0.9, bend: 1.2, eyeApart: -0.6, eyeBig: -0.5, ears: 1.2, weather: 1.2, browThick: 0.7, lips: 0.4 }, seed: 9, hair: 0x5a4a38, hairStyle: 'shaggy', beard: 0x64523e, beardStyle: 'long', browColor: 0x4c3e2e,
    pants: 0x54483a, belt: 0x8a7650, boot: 0x3c3026, trim: 0x54483a, sleeve: 0x8a7a60, cuff: 0x6e5d44,
  });
}

/** Stanchion, who has the music end of the Eolian: a round, bearded man in
    green and black, with something of a stomach. */
export function makeStanchion() {
  return enemyBody(0x1f4a38, {
    ...FOLK_FRAME, hipY: 0.83, torso: 0.53, thigh: 0.42, shin: 0.37, height: 1.70, waist: 0.206, chest: 0.202, shoulderX: 0.196, armR: 0.068,
    skirt: 0.30, skinTone: 0xe0a884, eyeIris: 0x4a5a3a, aged: 0.35, faceWide: 1.09, faceLong: 0.97, face: { jaw: 0.6, jowl: 0.6, noseWide: 0.6, noseBig: 0.5, cheek: 0.4, frown: -1, smirk: 0.3, flush: 0.7, browThick: 0.6, browHigh: 0.4 }, hair: 0x5a2418, hairStyle: 'short', beard: 0x6a2c1c, browColor: 0x5a2418,
    sleeve: 0x181a1c, cuff: 0xd0b060, pants: 0x1c1c20, belt: 0x141214, boot: 0x141214, trim: 0x181a1c,
  });
}

/** Skarpi: old, thin, white-haired and bearded and brown as a boot. */
export function makeSkarpi() {
  return enemyBody(0x5d5a52, {
    ...FOLK_FRAME, height: 1.64, waist: 0.136, chest: 0.166, shoulderX: 0.174, armR: 0.052, legR: 0.076, neckR: 0.050, skirt: 0.40, skinTone: 0xa8714c, eyeIris: 0x5f8fc0, aged: 1, faceWide: 0.93, faceLong: 1.04, face: { hook: 1.2, noseBig: 0.8, noseLong: 0.5, hollow: 0.8, cheek: 0.9, weather: 1, browThick: 0.9, eyeBig: 0.4, smirk: 0.5 },
    hair: 0xe8e4da, hairStyle: 'short', beard: 0xf0ece2, beardLong: true, browColor: 0xe8e4da,
    sleeve: 0x8a8272, pants: 0x4a463e, belt: 0x3a2a1c, boot: 0x33281e, trim: 0x8a8272,
  });
}

/** Whoever minds the Half-Mast: bald, broad and aproned. */
export function makeBarkeep() {
  const o = {
    ...FOLK_FRAME, height: 1.66, waist: 0.200, chest: 0.206, shoulderX: 0.200, armR: 0.070, skinTone: 0xd29a78, eyeIris: 0x3a2d22, faceWide: 1.10, face: { jaw: 1.1, chinWide: 0.7, ridge: 0.9, noseWide: 1, bend: 1, jowl: 0.5, ears: 0.7, stubble: 0.8, frown: 0.5, browThick: 0.8, weather: 0.7 }, hair: 0x4a3a2c, hairStyle: 'bald', browColor: 0x4a3a2c,
    pants: 0x3c362e, belt: 0xb8b09c, boot: 0x2c221a, trim: 0x8a7a62, sleeve: 0xd29a78, cuff: 0xd29a78,
    // the apron: a bib, and a skirt that hangs to the knee and goes with it
    extra: y => {
      const C = 0xc8c0ac, HEM = 0xb0a890;
      return [
        worn(9, 7, (u, v) => onTrunk(o, y, (1 - 2 * u) * 0.75, lerp(0.80, 0.02, v), 0.014), () => C),
        ...lined(12, 8, (u, v, out) => onSkirt(o, y, (1 - 2 * u) * 1.15, v, 0.026 + out, o.thigh * 0.9), (u, v) => v > 0.96 ? HEM : C),
      ];
    },
  };
  return enemyBody(0x8a7a62, o);
}

/* A child of eight or so. `scale` on the object makes them older or younger. */
const CHILD_FRAME = {
  hipY: 0.58, torso: 0.37, neckLen: 0.135, headR: 0.126, waist: 0.112, chest: 0.128, neckR: 0.040,
  shoulderX: 0.128, upper: 0.19, fore: 0.18, armR: 0.042, stance: 0.066, thigh: 0.29, shin: 0.26, legR: 0.060, head: 'human', ink: 0.018,
};
/* coat, skin, hair, long hair, how far the coat hangs, legs, shoes (none if 0) */
const CHILDREN = [
  [0x7a6a52, 0xd3a07a, 0x4a3422, 0, 0.42, 0x54493a, 0], [0x5f5a50, 0xe0b08a, 0x8a6a3c, 0, 0.55, 0x6a5c48, 0], [0x8a5a44, 0xc68d66, 0x2a1f18, 1, 0.98, 0x5c4a3e, 0], [0x3a4a6a, 0xe6b890, 0x7d5a34, 0, 0.45, 0x2c2a30, 0x2a1e16],
  [0x6a6e52, 0xb07850, 0x1e1612, 0, 0.36, 0x4a4438, 0], [0x7e3440, 0xe8bc98, 0xb08a4c, 1, 1.05, 0xd8ccb0, 0x33241a], [0x90826a, 0xd9a47c, 0x5e3a22, 0, 0.66, 0x6e6450, 0], [0x586a66, 0xdcaa84, 0x4a3422, 1, 0.92, 0x4c4a40, 0],
  [0x4e4238, 0xc99470, 0x6a4426, 0, 0.40, 0x3e3830, 0], [0x2f5046, 0xe2b188, 0x2a1f18, 0, 0.50, 0x3a3630, 0x2a1e16], [0x9a8a60, 0xe0ac86, 0xa07a40, 0, 0.44, 0x5c5446, 0], [0x6a5a6a, 0xcf9a74, 0x3a281c, 1, 0.96, 0x4a4048, 0],
];
/** A child of the docks, or one from up the hill who ought to be at home. */
export function makeChild(which = 0) {
  const [coat, skin, hair, long, skirt, legs, shoes] = CHILDREN[which % CHILDREN.length], size = 0.86 + (which * 7 % 10) * 0.036;
  const rig = enemyBody(coat, {
    ...CHILD_FRAME, height: 1.24 * size, skirt, child: true, seed: which, faceWide: [1, 1.07, 0.95, 1.03][which % 4], faceLong: [0.95, 0.93, 0.98][which % 3], skinTone: skin,
    face: { ears: hash(which) * 2 - 0.4, snub: hash(which + 20) * 1.4 - 0.6, eyeApart: hash(which + 40) * 2 - 1, noseWide: hash(which + 60) * 1.4 - 0.5, freckles: which % 3 === 1 ? 1 : 0, jaw: hash(which + 80) * 0.8 - 0.2, browIn: hash(which + 100) * 1.4 - 0.8, smirk: hash(which + 120) - 0.4, lips: hash(which + 140) - 0.4 }, eyeIris: [0x3a2d22, 0x4f6a7a, 0x4a5a34][which % 3], hair, hairStyle: long ? ['plait', 'long'][which % 2] : ['short', 'shaggy', 'bowl', 'curls'][which % 4], browColor: shade(hair, 0.8),
    pants: legs, belt: shoes ? 0x2a1e16 : 0x7a6a4c, boot: shoes || skin, trim: shoes ? 0xe0d8c4 : coat, sleeve: shoes || which % 3 ? coat : skin, cuff: shoes ? 0xe0d8c4 : which % 3 ? coat : skin,
  });
  rig.scale.setScalar(size);
  return rig;
}

/** A wide clay cup. It is made standing on its rim, which means empty. */
export function makeCup() {
  const pts = [[0.086, 0], [0.078, 0.035], [0.058, 0.066], [0.040, 0.076], [0.036, 0.088], [0, 0.088]].map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.Group(), clay = toon(0x9a5e40, 'wood').clone(); clay.side = THREE.DoubleSide;
  g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 18), clay)); return g;
}

/** Something to drink out of, with something in it. It is held by the handle,
    which is at the origin, and stands up along +z, as a fist does. */
export function giveMug(u) {
  const WOOD_M = 0x8a6a48, HOOP = 0x4a4540, ALE = 0x4a2408;
  const side = [[-0.055, 0.041, HOOP], [-0.043, 0.0415, HOOP], [-0.042, 0.040, WOOD_M], [0.030, 0.0435, WOOD_M], [0.031, 0.045, HOOP], [0.042, 0.0455, HOOP], [0.043, 0.044, WOOD_M], [0.056, 0.0445, WOOD_M], [0.056, 0.038, WOOD_M], [0.041, 0.037, ALE], [0.040, 0.034, ALE]];
  const mug = buildSolid([
    { radial: 14, rings: side.map(([y, r, c]) => ring0(y, r, r, c)) },
    { path: true, across: [0, 0, 1], radial: 6, smooth: 2, rings: [[0.040, 0.034], [0.062, 0.036], [0.074, 0.020], [0.074, -0.020], [0.062, -0.036], [0.040, -0.034]].map(([x, h]) => ({ p: [x, h, 0], rx: 0.0075, rz: 0.0075, c: WOOD_M })) },
  ], bodyMaterial({ kind: 'wood' }));
  mug.rotation.set(Math.PI / 2, 0, 0); mug.castShadow = false;
  u.mug = new THREE.Group(); u.mug.add(mug);
  u.mug.userData.rim = new THREE.Vector3(-0.066, 0.040, 0.056);      // the edge he drinks from, out of his palm
  inHand(u, 'R', u.mug, [-0.066, 0, 0]);
  return u.mug;
}

/* The same lute slung across the back, bowl outward, neck up over the shoulder. */
function luteOnBack(rig) {
  const lute = makeLute();
  lute.position.set(0, 0.02, -0.19); lute.rotation.z = 0.62;
  rig.userData.chest.add(lute);
}

/** `lute` makes a musician of them, and leaves the pack and staff at home.
    `indoors` leaves those by the door, and the hat with them. */
export function makeTraveller(kind = 0, lute = false, indoors = false) {
  const coat = TRAVEL_COAT[kind % TRAVEL_COAT.length], her = kind % 5 === 3 || kind > 4 && kind % 5 === 1, hatted = !indoors && kind % 3 === 0 && !her, look = looks(kind, 'folk', { woman: her });
  if (hatted) look.cap = 0;
  const rig = enemyBody(coat, {
    ...FOLK_FRAME, height: her ? 1.58 : 1.62, skirt: her ? 0.96 : [0.46, 0.38, 0.62, 0.80, 0.44][kind % 5],
    waist: [0.170, 0.150, 0.182, 0.150, 0.160][kind % 5], ...look, ...(her ? HER : 0), bound: hatted,
    pants: [0x4c4436, 0x5a5348, 0x3a352e, 0x4a3f38, 0x55503f][kind % 5], belt: 0x3a2a1c, boot: 0x3c2b1e, trim: 0xcfc4a8,
    hood: kind % 5 === 4 && !indoors && !hatted ? 0x5a5442 : 0,
  });
  const u = rig.userData;
  const cloth = TRAVEL_CLOTH[kind % TRAVEL_CLOTH.length];

  if (indoors) return rig;
  // a hat or a hood, so they are not all bareheaded
  if (hatted) {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.30, 0.026, 28), toon(cloth, 'cloth'));
    brim.position.y = 0.12;
    u.crown.add(brim);
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.178, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), toon(cloth, 'cloth'));
    crown.position.y = 0.13;
    u.crown.add(crown);
  }

  // what they are carrying: a pack high on the back, or a walking staff
  if (lute) luteOnBack(rig);
  else if (kind % 2 === 0) {
    const pack = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.12, 5, 14), toon(cloth, 'cloth'));
    pack.position.set(0, 0.08, -0.22);
    pack.rotation.x = 0.12;
    pack.scale.set(1.15, 1.2, 0.78);
    u.chest.add(pack);
    const roll = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.26, 4, 12), toon(0x8d8266, 'cloth'));
    roll.rotation.z = Math.PI / 2;
    roll.position.set(0, 0.27, -0.21);
    u.chest.add(roll);
  } else {
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 1.5, 10), toon(0x6b5536, 'wood'));
    u.staff = new THREE.Group();         // so that it can be put by, outline and all
    u.staff.add(staff); inHand(u, 'R', u.staff);
    u.pole = true;
  }
  return rig;
}

/** An Adem mercenary: bright blood red from neck to boot, bound close to the
    body with soft red straps, a plain narrow sword at the hip, and the look of
    their people, which is sandy hair and pale eyes. */
export function makeAdem(kind = 0) {
  const RED = [0xc4080e, 0xb8060c, 0xcc0c10][kind % 3];
  const o = {
    ...TALL, height: 1.74, waist: [0.142, 0.134, 0.146, 0.136, 0.140][kind % 5], chest: [0.174, 0.164, 0.178, 0.166, 0.172][kind % 5], shoulderX: 0.182, armR: 0.052, stance: 0.080, legR: 0.070, skirt: 0.30, flare: 1.02,
    ...looks(kind, 'adem', { woman: kind % 2 === 1 }),
    pants: RED, belt: 0x6e0a0e, boot: 0x3c2b1e, trim: 0x8a0a0e,
  };
  o.extra = y => ademBindings(o, y);
  return enemyBody(RED, o);
}
/* Five straps round the trunk and four round each arm, and the sword. */
function ademBindings(o, y) {
  const STRAP = 0x7c080c, EDGE = 0x5c0609, HIDE = 0x4a3020, STEEL = 0x8a8e94, HILT = 0x2a2420, parts = [];
  [0.22, 0.35, 0.48, 0.61, 0.74].forEach((k, i) => {
    const lean = (i % 2 ? 1 : -1) * 0.022;
    parts.push(worn(28, 4, (u, v) => {
      const phi = Math.PI * (1 - 2 * u);
      return onTrunk(o, y, phi, k + lean * Math.sin(phi) + (0.5 - v) * 0.050, 0.002 + 0.006 * Math.sin(Math.PI * v));
    }, (u, v) => v < 0.1 || v > 0.9 ? EDGE : STRAP));
  });
  const te = o.upper / (o.upper + o.fore), aw = o.armR;
  for (const s of [-1, 1]) for (const [t, r] of [[0.15, 1.16], [0.30, 1.08], [te + 0.12, 1.00], [te + 0.25, 0.92]]) {
    const side = s < 0 ? 'L' : 'R', half = 0.018;
    parts.push({ radial: 14, capTop: false, capBottom: false, rings: [[-1, 0.001, EDGE], [-0.6, 0.005, STRAP], [0.6, 0.005, STRAP], [1, 0.001, EDGE]].map(([d, out, c]) => {
      const at = t + d * half, b = smooth01((at - te + 0.085) / 0.17), R = aw * r + out;
      return { y: lerp(y.yShoulder, y.yHand, at), sx: s * o.shoulderX - s * aw * 0.1 * (1 - at), sz: 0, rx: R, rz: R, c, w: [['shoulder' + side, 1 - b], ['elbow' + side, b]].filter(e => e[1] > 0) };
    }) });
  }
  // the sword in its sheath, hung back so that the hand goes by in front of it
  const lean = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.5, 0, 0.06)).setPosition(0.158, y.yHips, -0.075), W = [['hips', 1]];
  parts.push(along([
    [-0.66, 0.009, 0.010, STEEL], [-0.62, 0.012, 0.021, STEEL], [-0.60, 0.013, 0.023, HIDE], [-0.03, 0.015, 0.028, HIDE], [0.02, 0.016, 0.029, STEEL],
    [0.03, 0.012, 0.014, HILT], [0.045, 0.014, 0.052, STEEL], [0.06, 0.012, 0.014, HILT], [0.20, 0.013, 0.015, HILT], [0.225, 0.017, 0.019, STEEL], [0.24, 0.008, 0.008, STEEL],
  ].map(([up, thick, wide, c]) => { const p = new THREE.Vector3(0, up, 0).applyMatrix4(lean); return [p.x, p.y, p.z, thick, wide, c, W]; }), 8));
  return parts;
}

/** The Adem at home: plain grey, undyed, and nothing at the belt. */
export function makeAdemPlain(kind = 0) {
  const cloth = [0x8a8a86, 0x7c7d7c, 0x979488, 0x73767a][kind % 4];
  return enemyBody(cloth, {
    ...TALL, height: [1.74, 1.66, 1.78, 1.69, 1.72][kind % 5], waist: [0.146, 0.136, 0.150, 0.138, 0.142][kind % 5], chest: [0.176, 0.164, 0.182, 0.166, 0.172][kind % 5], shoulderX: 0.180, armR: 0.052, stance: 0.080, legR: 0.070, skirt: 0.36, flare: 1.04,
    ...looks(kind + 5, 'adem', { woman: kind % 2 === 1 }),
    pants: [0x6c6d6c, 0x7a776e][kind % 2], belt: 0x4c4a46, boot: 0x4a3c30, trim: 0x64645f, cuff: 0x64645f,
  });
}
/** Shehyn, who has the school: small, old and upright, in a yellow knitted cap. */
export function makeShehyn() {
  return enemyBody(0xb4b0a6, {
    ...FOLK_FRAME, height: 1.58, waist: 0.136, chest: 0.160, shoulderX: 0.160, armR: 0.048, legR: 0.070, neckR: 0.048, skirt: 0.56, skinTone: 0xd8a884, eyeIris: 0xa9b4bb, woman: true, aged: 0.9, faceWide: 0.96, face: { cheek: 0.9, noseBig: 0.5, hook: 0.5, lips: -0.7, browHigh: -0.3, chin: 0.4, eyeBig: -0.3 }, bound: true, hair: 0xd8d4ca, hairStyle: 'short', browColor: 0xc4beb0,
    pants: 0x8c8a84, belt: 0x6a665e, boot: 0x4a3c30, trim: 0x96938a, cuff: 0x96938a, extra: y => [headgear(y, 0xd8a828)],
  });
}

/** A cap of cloth, cut to the skull it is on and proud of the hair, with its
    edge turned in. A hat made as a ball has the hair come out of the top. */
const headgear = (y, C) => ({ is: 'hat', w: [['head', 1]], grid: { cols: 28, rows: 11, closed: true, at: (u, v) => {
  const phi = -((u > 0.5 ? u - 1 : u) * Math.PI * 2), edge = 0.34 + 0.16 * Math.cos(phi), k = Math.min(1, v * 1.1), h = lerp(1.22, edge, k), q = onSkull(phi, h, v > 0.95 ? 0.06 : 0.25 + 0.05 * Math.sin(k * Math.PI));
  return [q[0] * y.hr, y.yHead + q[1] * y.hr, q[2] * y.hr, v > 0.75 ? new THREE.Color(C).multiplyScalar(0.72).getHex() : C];
} } });

/** A docker: shirt sleeves, a cap, bare forearms, and one in two with a sack
    on the shoulder. */
export function makeDocker(kind = 0, loaded = kind % 2 === 1) {
  const look = looks(kind, 'labour'), skin = look.skinTone;
  const rig = enemyBody([0x8a7a62, 0x5a6670, 0x7a5a48, 0x9a9078, 0x4e5a50][kind % 5], {
    ...FOLK_FRAME, height: 1.66, waist: 0.176, chest: 0.204, shoulderX: 0.200, armR: 0.068, skirt: 0.26,
    ...look, sleeve: kind % 3 ? 0xcabfa4 : skin, cuff: 0x6a5a48,
    pants: [0x4a4a4c, 0x4c4436, 0x3a3f48][kind % 3], belt: 0x2f241a, boot: 0x2c211a, trim: 0x9a8a6c,
    bound: kind % 5 !== 3,
    extra: y => kind % 5 === 3 ? [] : [headgear(y, [0x5a3a34, 0x3a4650, 0x4a4a3a][kind % 3])],
  });
  const u = rig.userData;
  if (loaded) {
    const sack = new THREE.Mesh(new THREE.CapsuleGeometry(0.155, 0.34, 6, 14), toon([0xbfa880, 0xa89878][kind % 2], 'cloth'));
    sack.rotation.x = Math.PI / 2 - 0.12; sack.scale.set(1.1, 1, 0.82);
    sack.position.copy(u.armR.position).add(new THREE.Vector3(0.075, 0.165, -0.05));
    u.chest.add(sack); u.load = true;
  }
  return rig;
}

/** Someone from the University: bareheaded, in a long plain coat, with ink
    on the cuffs and nothing on their back. */
const GOWNS = [0x3f4a44, 0x4a3b30, 0x39425a, 0x5a4a3a, 0x54343a, 0x3a3a40, 0x5c5642];
/** One of the Maer's: sapphire and ivory, an iron hat, and a spear to lean on. */
export function makeGuard(kind = 0) {
  const rig = enemyBody(0x34508f, {
    ...TALL, hipY: 0.92, torso: 0.60, neckLen: 0.17, headR: 0.150, waist: 0.196, chest: 0.232, neckR: 0.074, shoulderX: 0.228, upper: 0.31, fore: 0.29, armR: 0.076, stance: 0.106,
    thigh: 0.47, shin: 0.41, legR: 0.100, height: 1.88, skirt: 0.44, weapon: 'spear', holds: 0.56, ...looks(kind + 3, 'labour'), bound: true,
    sleeve: 0xf0e6cc, cuff: 0x34508f, pants: 0x3f3c3a, belt: 0x4a3220, boot: 0x2a201a, trim: 0xf0e6cc,
  });
  const hat = new THREE.Mesh(new THREE.LatheGeometry([[0.16, -0.02], [0.272, -0.06], [0.27, -0.045], [0.17, 0.0], [0.15, 0.08], [0.09, 0.15], [0, 0.17]].map(q => new THREE.Vector2(...q)), 22), toon(0x7c828c, 'metal', { side: THREE.DoubleSide }));
  hat.position.set(0, 0.112, -0.012); hat.scale.setScalar(1.19); rig.userData.crown.add(hat);
  return rig;
}
export function makeStudent(kind = 0) {
  const gown = GOWNS[kind % GOWNS.length], her = kind % 6 === 3;
  return enemyBody(gown, {
    ...FOLK_FRAME, height: 1.60, waist: [0.150, 0.160, 0.146, 0.168][kind % 4], skirt: her ? 0.90 : 0.44,
    ...looks(kind, 'scholar', { woman: her }), ...(her ? HER : 0),
    pants: [0x3a352e, 0x4a3f38, 0x33363e][kind % 3], belt: 0x2f241a, boot: 0x2c211a, trim: 0xd8cfb8, cuff: 0xc9bfa4,
  });
}

/* ---- things worn over a body, lying where its own cloth lies ----
   `phi` goes round from the front, + toward R; `out` is how proud it is. */
/** On the trunk: `k` is how far up from the hips, in torsos. */
const TRUNK = ((rows, on = (r, d) => rows[Math.max(0, Math.min(rows.length - 1, r + d))]) =>
  // a row between every two, on the curve `refine` in skin.js puts through them
  rows.flatMap((a, i) => i === rows.length - 1 ? [a] : [a, a.map((v, j) => (v + on(i, 1)[j]) / 2 + (on(i, 1)[j] - on(i, -1)[j] - on(i, 2)[j] + v) / 16)]))([
  // up, waist and chest across, the same deep in front, behind, on hips, spine, chest
  [-0.18, 0.94, 0, 0.76, 0, 0.90, 0, 1, 0, 0], [-0.03, 1.06, 0, 0.80, 0, 0.92, 0, 1, 0, 0], [0.06, 1.03, 0, 0.80, 0, 0.84, 0, 0.9, 0.1, 0], [0.13, 1.01, 0, 0.79, 0, 0.79, 0, 0.7, 0.3, 0], [0.24, 1.02, 0, 0.80, 0, 0.76, 0, 0.3, 0.7, 0],
  [0.44, 0.45, 0.55, 0.40, 0.40, 0.40, 0.40, 0, 0.85, 0.15], [0.64, 0, 0.99, 0, 0.80, 0, 0.80, 0, 0.3, 0.7], [0.80, 0, 1.09, 0, 0.78, 0, 0.80, 0, 0, 1],
  [0.90, 0, 0.99, 0, 0.62, 0, 0.68, 0, 0, 1], [0.965, 0, 0.60, 0, 0.48, 0, 0.54, 0, 0, 1],
]);
/* The cloth under them is a tube with so many flat sides, so a place on it is
   on a line between two corners. A strip laid on the round goes in and out. */
function onSide(phi, sides, corner) {
  const f = (((Math.PI / 2 - phi) / (Math.PI * 2)) % 1 + 1) % 1 * sides, i = Math.floor(f);
  const a = corner(i / sides * Math.PI * 2), b = corner((i + 1) / sides * Math.PI * 2);
  return a.map((v, k) => lerp(v, b[k], f - i));
}
function onTrunk(o, y, phi, k, out = 0) {
  let i = 0;
  while (i < TRUNK.length - 2 && k > TRUNK[i + 1][0]) i++;
  const a = TRUNK[i], b = TRUNK[i + 1], t = Math.max(0, Math.min(1, (k - a[0]) / (b[0] - a[0]))), q = a.map((v, j) => lerp(v, b[j], t));
  const [x, z] = onSide(phi, 14, g => { const d = Math.sin(g) >= 0 ? 3 : 5; return [Math.cos(g) * (q[1] * o.waist + q[2] * o.chest), Math.sin(g) * (q[d] * o.waist + q[d + 1] * o.chest)]; });
  return {
    p: [x + Math.sin(phi) * out, y.yHips + o.torso * k, z + Math.cos(phi) * out],
    w: [['hips', q[7]], ['spine', q[8]], ['chest', q[9]]].filter(e => e[1] > 0),
  };
}
/** On what hangs from the hips: `t` is how far down it, 0 to 1, and `drop` how
    long it is. The same sums as the skirt in `buildHumanoid`, and the same
    bones, so the two swing as one. */
function onSkirt(o, y, phi, t, out = 0, drop = y.yHips - o.robe) {
  const hipW = Math.max(o.waist * 1.08, o.stance + o.legR * 1.13 + 0.006), flare = (o.robe ? 1.55 : 1.18) * hipW, top = o.torso * 0.05;
  const row = Math.min(5, Math.floor(t * 6)) / 6;
  const at = t => {
    const r = lerp(o.waist * 1.08, hipW, Math.min(1, t * 6)) + (flare - hipW) * Math.pow(t, 0.8);
    return onSide(phi, 16, g => { const q = r * (o.robe ? 1 + 0.055 * t * Math.sin(7 * g + 0.7) : 1); return [Math.cos(g) * q, Math.sin(g) * q * lerp(0.84, 0.90, t)]; });
  };
  const [a, b] = [at(row), at(row + 1 / 6)], f = (t - row) * 6;
  const free = Math.min(o.robe ? 0.55 : 0.97, t * (o.robe ? 1.7 : 2.4)), low = o.robe ? smooth01((t - 0.45) / 0.55) * 0.55 : 0, right = 0.5 + 0.5 * Math.max(-1, Math.min(1, Math.sin(phi) * 1.5));
  return {
    p: [lerp(a[0], b[0], f) + Math.sin(phi) * out, y.yHips + lerp(top, -drop, t), lerp(a[1], b[1], f) + Math.cos(phi) * out - 0.004],
    w: [['hips', 1 - free], ['hipR', free * right * (1 - low)], ['hipL', free * (1 - right) * (1 - low)], [right > 0.5 ? 'kneeR' : 'kneeL', free * low]].filter(e => e[1] > 0),
  };
}
/** A sheet of cloth: `on(u, v)` gives a place on one of those, `c(u, v)` its colour. */
const worn = (cols, rows, on, c) => ({ w: (u, v) => on(u, v).w, grid: { cols, rows, closed: false, at: (u, v) => [...on(u, v).p, c(u, v)] } });

/** The same with an inside to it, for what can be seen from behind: one side of
    a sheet is not drawn from the other. */
const lined = (cols, rows, on, c) => [worn(cols, rows, (u, v) => on(u, v, 0), c), worn(cols, rows, (u, v) => on(1 - u, v, -0.004), (u, v) => new THREE.Color(c(1 - u, v)).multiplyScalar(0.6).getHex())];

/** What every master wears but Kilvin: a black robe to the ankle, faced down
    the front, wide in the sleeve, with its hood lying down the back. */
const ROBES = { over: mastersRobe, coat: 0x1e1b1c, robe: 0.10, belt: 0x1e1b1c, trim: 0x3d3838 };
function mastersRobe(o, y) {
  const FACE = 0x3d3838, LINING = 0x352f30, HOOD = 0x262223, parts = [];
  for (const s of [-1, 1]) {
    // u runs from his right to his left on either side of the opening
    const round = (u, v) => s * lerp(0.17, 0.05, s > 0 ? u : 1 - u) * lerp(1.5, 1, v);
    parts.push(worn(2, 10, (u, v) => onTrunk(o, y, round(u, v), lerp(0.93, 0.0, v), 0.006), () => FACE));
    parts.push(worn(2, 12, (u, v) => onSkirt(o, y, round(u, 1), lerp(0.04, 1, v), 0.007), () => FACE));
    // the sleeve hangs open from the elbow, and is paler inside
    const k = s < 0 ? 'L' : 'R', x = s * o.shoulderX, te = o.upper / (o.upper + o.fore), r = o.armR;
    const ring = ([t, wide, c]) => {
      const b = smooth01((t - te + 0.085) / 0.17);
      return { y: lerp(y.yShoulder, y.yHand, t), sx: x, sz: -r * (wide - 1) * 0.35, rx: r * wide * 0.86, rz: r * wide, c, w: [['shoulder' + k, 1 - b], ['elbow' + k, b]].filter(e => e[1] > 0) };
    };
    parts.push({ radial: 14, capTop: false, capBottom: false, rings: [[te - 0.22, 1.02, o.coat], [te - 0.08, 1.20, o.coat], [te + 0.10, 1.42, o.coat], [0.80, 1.86, o.coat], [0.88, 1.96, FACE], [0.92, 2.0, FACE], [0.91, 1.86, LINING], [0.78, 1.50, LINING], [te + 0.16, 1.02, LINING]].map(ring) });
  }
  // the hood: a roll round the neck that deepens behind into a fold of cloth
  const T = o.torso, n = o.neckR, W = [['chest', 1]];
  parts.push(along([[0.45, 0.92, 0.018], [0.95, 0.985, 0.030], [1.6, 1.01, 0.036], [2.4, 0.99, 0.042], [Math.PI, 0.975, 0.046], [-2.4, 0.99, 0.042], [-1.6, 1.01, 0.036], [-0.95, 0.985, 0.030], [-0.45, 0.92, 0.018]]
    .map(([a, up, r]) => [Math.sin(a) * n * 1.45, y.yHips + T * up, Math.cos(a) * n * 1.45 - 0.006, r, r, HOOD, W]), 8, { across: [0, 1, 0] }));
  parts.push(along([[0.99, 1.15, 0.6, 0.030], [0.92, 1.5, 1.35, 0.044], [0.78, 1.45, 1.4, 0.046], [0.64, 0.95, 1.36, 0.034], [0.54, 0.25, 1.32, 0.012]]
    .map(([up, wide, back, deep]) => [0, y.yHips + T * up, -Math.max(n * back, up < 0.9 ? o.chest * 0.80 : 0) - 0.008, n * wide, deep, HOOD, W]), 12));
  return parts;
}

/** Two rounds of glass in wire, and the arms back to his ears. */
function spectacles(o, y) {
  const hr = y.hr, W = [['head', 1]], WIRE = 0x4a4238, wide = o.faceWide || 1, parts = [], r = 0.20;
  const at = (x, h, z, r) => [x * hr * wide, y.yHead + h * hr, z * hr, r * hr, r * hr, WIRE, W];
  for (const s of [-1, 1]) {
    parts.push(along(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI * 2, x = s * 0.335 + Math.sin(a) * r; return at(x, -0.045 + Math.cos(a) * r * 0.90, 0.985 - Math.abs(x) * 0.18, 0.017); }), 5, { across: [0, 0, 1] }));
    parts.push(along([at(s * 0.535, -0.02, 0.89, 0.016), at(s * 0.80, -0.02, 0.45, 0.016), at(s * 0.86, -0.02, -0.08, 0.016)], 5));
  }
  parts.push(along([at(-0.135, -0.03, 0.965, 0.018), at(0, 0.00, 1.03, 0.018), at(0.135, -0.03, 0.965, 0.018)], 5, { across: [0, 1, 0] }));
  return parts;
}

/** A drop of silver on a wire under each ear. */
function earrings(o, y) {
  const hr = y.hr, W = [['head', 1]], SILVER = 0xc8ccd2;
  return [-1, 1].map(s => along([[-0.30, 0.018], [-0.44, 0.018], [-0.52, 0.060], [-0.60, 0.070], [-0.68, 0.016]].map(([h, r]) => [s * hr * 0.90 * (o.faceWide || 1), y.yHead + h * hr, hr * 0.02, r * hr, r * hr, SILVER, W]), 6, { across: [1, 0, 0] }));
}

/** Kilvin at his work: a leather apron over a shirt with the sleeves rolled,
    and his hammer and gloves hung from the belt. */
function forgeApron(o, y) {
  const HIDE = 0x6a4329, WORN = 0x7d5436, BURNT = 0x3a261a, STRAP = 0x3c281b, T = o.torso, parts = [], drop = o.thigh * 1.02;
  // scorched low down and in spots, rubbed pale where he leans on the bench
  const hide = (u, v) => {
    const spot = Math.sin(u * 23 + v * 9) * Math.sin(v * 17 - u * 5);
    return new THREE.Color(HIDE).lerp(new THREE.Color(spot > 0 ? WORN : BURNT), Math.min(0.7, Math.abs(spot) * 0.5 + v * 0.12)).getHex();
  };
  parts.push(worn(12, 9, (u, v) => onTrunk(o, y, (1 - 2 * u) * lerp(0.62, 1.12, smooth01(v * 1.3)), lerp(0.85, 0.02, v), 0.016), (u, v) => v < 0.06 ? STRAP : hide(u, v * 0.5)));
  parts.push(...lined(14, 10, (u, v, out) => onSkirt(o, y, (1 - 2 * u) * 1.28, v, 0.030 + out, drop), (u, v) => v > 0.96 || u < 0.03 || u > 0.97 ? BURNT : hide(u, 0.4 + v)));
  // the belt that holds it to him, all the way round
  parts.push({ w: [['hips', 0.8], ['spine', 0.2]], grid: { cols: 26, rows: 3, closed: true, at: (u, v) => {
    const q = onTrunk(o, y, -u * Math.PI * 2, lerp(0.155, 0.055, v), v === 0 || v === 1 ? 0.012 : 0.028).p; return [...q, STRAP];
  } } });
  const at = (phi, k, out) => { const q = onTrunk(o, y, phi, k, out); return [...q.p, q.w]; };
  for (const s of [-1, 1]) {
    // braces: over the shoulders, and crossed behind
    parts.push(along([[0.56, 0.80], [0.66, 0.87], [0.95, 0.94], [1.57, 0.985], [2.2, 0.945], [2.55, 0.84], [2.95, 0.60], [3.35, 0.36], [3.70, 0.14]].map(([phi, k]) => {
      const [x, h, z, w] = at(s * phi, k, 0.014); return [x, h, z, 0.007, 0.021, STRAP, w];
    }), 6, { across: [0, 1, 0.001] }));
    // the roll of the sleeve, above the elbow
    const te = o.upper / (o.upper + o.fore), k = s < 0 ? 'L' : 'R', w = [['shoulder' + k, 1]];
    const roll = (t, r) => ({ y: lerp(y.yShoulder, y.yHand, t), sx: s * (o.shoulderX - o.armR * 0.05), rx: o.armR * r, rz: o.armR * r, c: 0x8d8370, w });
    parts.push({ radial: 12, smooth: 2, capTop: false, capBottom: false, rings: [roll(te - 0.15, 1.0), roll(te - 0.14, 1.20), roll(te - 0.10, 1.25), roll(te - 0.06, 1.20), roll(te - 0.05, 0.94)] });
  }
  if (o.belted === false) return parts;
  // a hammer through a loop behind one hip, head up, and gloves over the belt behind the other
  const hung = (phi, up, out, rx, rz, c) => { const q = onTrunk(o, y, phi, 0.10, out).p; return [q[0], y.yHips + up, q[2], rx, rz, c, [['hips', 1]]]; };
  parts.push(along([hung(2.0, 0.16, 0.036, 0.014, 0.014, 0x7b5a34), hung(2.0, -0.04, 0.036, 0.014, 0.015, 0x7b5a34), hung(2.0, -0.24, 0.046, 0.017, 0.018, 0x6a4c2c)], 8));
  const [hx, hy, hz] = hung(2.0, 0.17, 0.036);
  parts.push({ w: [['hips', 1]], c: 0x63666c, shape: new THREE.BoxGeometry(0.15, 0.062, 0.058), at: new THREE.Matrix4().makeRotationY(2.0).setPosition(hx, hy, hz) });
  for (const [phi, d] of [[-1.85, 0], [-2.2, 0.03]]) parts.push(along([[0.10, 0.026, 0.8], [0.03, 0.044, 1], [-0.09 - d, 0.046, 0.95], [-0.18 - d, 0.050, 0.6]].map(([up, out, w]) => hung(phi, up, out, 0.022 * w, 0.044 * w, 0x8a6a44)), 8));
  return parts;
}

/** A patch on the left eye and its strap, a web of scars down that side of the
    face, and the strips over the ear where nothing grows any more. */
function burntSide(o, y) {
  const hr = y.hr, W = [['head', 1]], HIDE = 0x241c18, SCAR = 0xe0a890, parts = [], skin = onFace(o, y);
  const at = (x, h, z, rx, rz, c) => [x * hr, y.yHead + h * hr, z * hr, rx * hr, rz * hr, c, W];
  parts.push(along([at(0.37, 0.27, 0.90, 0.03, 0.01, HIDE), at(0.37, 0.19, 0.96, 0.22, 0.05, HIDE), at(0.37, 0.02, 1.00, 0.29, 0.07, HIDE), at(0.37, -0.15, 0.985, 0.23, 0.05, HIDE), at(0.37, -0.25, 0.95, 0.04, 0.01, HIDE)], 12, { across: [1, 0, 0] }));
  for (const way of [[[0.52, 0.12, 0.90], [0.74, 0.18, 0.64], [0.88, 0.22, 0.30]], [[0.24, 0.17, 1.00], [-0.10, 0.36, 0.99], [-0.45, 0.50, 0.82], [-0.70, 0.58, 0.52]]]) parts.push(along(way.map(([x, h, z]) => at(x, h, z, 0.022, 0.045, HIDE)), 5, { across: [0, 1, 0] }));
  // each one a line of [round from the front, up], in radians and heads
  for (const line of [[[0.42, -0.36], [0.62, -0.50], [0.78, -0.72]], [[0.66, -0.26], [0.80, -0.44], [1.02, -0.52]], [[0.62, -0.50], [0.86, -0.44]], [[0.74, 0.06], [0.95, -0.10], [1.10, -0.32]], [[0.50, 0.36], [0.72, 0.22], [0.96, 0.24]], [[0.40, -0.60], [0.58, -0.76]]])
    parts.push(along(line.map(([a, h]) => [...skin(a, h), 0.024 * hr, 0.024 * hr, SCAR, W]), 5));
  for (const a of [1.18, 1.62, 2.06]) parts.push(along([0.20, 0.42, 0.64, 0.84].map(h => { const k = Math.sqrt(1 - h * h * 0.80) * 1.055; return at(Math.sin(a) * k * 0.98, h, Math.cos(a) * k, 0.06, 0.035, 0xc88e72); }), 6));
  return parts;
}
/** Long hair tied behind for work, so that none of it gets into anything. */
function tail(o, y) {
  const hr = y.hr, H = o.hair, W = [['head', 1]], N = [['head', 0.35], ['chest', 0.65]];
  return [along([[0.20, 0.98, 0.20], [0.10, 1.22, 0.19], [-0.25, 1.36, 0.24], [-0.85, 1.32, 0.27], [-1.5, 1.22, 0.23], [-2.1, 1.16, 0.13], [-2.35, 1.14, 0.03]].map(([h, z, r], i) => [0, y.yHead + h * hr, -z * hr, r * hr, r * hr * 0.72, i === 1 ? 0x6a2f3c : H, i < 3 ? W : N]), 10, { across: [1, 0, 0] })];
}

/* The people the book puts at the University. J: every master is in his robes
   but Kilvin, who is dressed for the forge. One of them wears no shoes. */
const SCHOLARS = {
  simmon: { faceWide: 1.0, faceLong: 0.98, hairStyle: 'shaggy', face: { snub: 0.6, noseBig: -0.3, jaw: -0.3, soft: 0.6, eyeBig: 0.7, browHigh: 0.7, browIn: -0.4, frown: -1, smirk: 0.3, ears: 0.5, freckles: 0.8, flush: 0.5, weather: 0 }, coat: 0x55708a, height: 1.63, waist: 0.150, skirt: 0.40, skinTone: 0xeabb96, eyeIris: 0x5a7fa0, hair: 0xb08a4e, browColor: 0x94713e, pants: 0x4a3f38, cuff: 0xc9bfa4 },
  wilem: { faceWide: 1.06, hairStyle: 'crop', face: { jaw: 0.9, chinWide: 0.7, ridge: 0.7, noseWide: 0.7, noseBig: 0.6, hook: 0.4, hooded: 0.5, browThick: 1, browHigh: -0.4, frown: 0.2, stubble: 0.7, lips: 0.3, weather: 0.1 }, coat: 0x40464e, height: 1.66, waist: 0.186, chest: 0.206, shoulderX: 0.200, armR: 0.068, skirt: 0.34, skinTone: 0xb47a52, eyeIris: 0x2e2620, hair: 0x1e1814, browColor: 0x1e1814, pants: 0x33363e, cuff: 0x8a8272 },
  kilvin: { faceWide: 1.10, hairStyle: 'shaggy', face: { jaw: 1, ridge: 1, noseWide: 0.9, noseBig: 1, hook: 0.5, browThick: 1.3, cheek: 0.6, eyeBig: -0.3, weather: 0.8 }, ...TALL, over: forgeApron, coat: 0x756b59, hipY: 0.95, torso: 0.68, neckLen: 0.20, headR: 0.154, waist: 0.206, chest: 0.258, neckR: 0.084, shoulderX: 0.250, upper: 0.33, fore: 0.31, armR: 0.090, stance: 0.114, thigh: 0.49, shin: 0.42, legR: 0.114,
    height: 2.06, skinTone: 0xa87048, eyeIris: 0x2e2620, hair: 0x1c1815, beard: 0x1f1b18, beardLong: true, browColor: 0x1c1815, sleeve: 0xa87048, cuff: 0xa87048, pants: 0x35302c, belt: 0x3c281b, boot: 0x241a14, trim: 0x8d8370, aged: 0.5 },
  // younger than the rest by a dozen years, brown from being out of doors, and nothing else to remark on
  elodin: { faceWide: 0.97, hairStyle: 'shaggy', face: { cheek: 0.7, chin: 0.3, noseWide: -0.3, eyeBig: 0.9, browHigh: 0.8, smirk: 1.2, mouthWide: 0.5, hollow: 0.2, weather: 0.4 }, ...ROBES, height: 1.68, waist: 0.152, skinTone: 0xcf9a72, eyeIris: 0x4c7a4a, hair: 0x33241a, browColor: 0x33241a, sleeve: 0xe4dcc6, cuff: 0xe4dcc6, boot: 0xcf9a72 },
  // not much past forty, whatever his face is doing
  herma: { faceWide: 0.98, hairStyle: 'parted', face: { cheek: 0.4, noseBig: 0.4, noseLong: 0.4, browIn: 0.7, hollow: 0.35, frown: 0.2, chin: 0.4 }, ...ROBES, aged: 0.5, height: 1.70, hipY: 0.82, torso: 0.52, thigh: 0.41, shin: 0.37, waist: 0.166, skinTone: 0xdcab88, eyeIris: 0x54606a, hair: 0x5a4a3c, browColor: 0x4c3e32 },
  // over six and a half feet, pale, and long in the face and the hands
  lorren: { face: { hollow: 0.5, cheek: 0.6, noseLong: 0.8, noseBig: 0.4, hooded: 0.45, lips: -0.7, frown: 0.1, chin: 0.6, flush: 0, weather: 0 }, ...ROBES, aged: 0.6, hipY: 1.00, torso: 0.64, neckLen: 0.205, headR: 0.142, waist: 0.158, chest: 0.186, neckR: 0.056, shoulderX: 0.190, upper: 0.34, fore: 0.335, armR: 0.060, stance: 0.094, thigh: 0.52, shin: 0.43, legR: 0.090,
    height: 2.04, faceWide: 0.90, faceLong: 1.10, skinTone: 0xeccfb8, eyeIris: 0x6a7278, hair: 0x2a2624, hairStyle: 'falling', browColor: 0x2a2624 },
  hemme: { faceLong: 0.95, hairStyle: 'parted', face: { jowl: 1.3, snub: 1.3, noseWide: 1.2, noseBig: 0.3, eyeBig: -0.8, eyeApart: -0.4, flush: 0.85, smirk: 0.7, lips: 0.4, hooded: 0.3, chinWide: -0.3 }, ...ROBES, aged: 0.6, height: 1.78, hipY: 0.86, torso: 0.56, thigh: 0.43, shin: 0.39, waist: 0.208, chest: 0.206, neckR: 0.072, shoulderX: 0.200, armR: 0.068, faceWide: 1.13, skinTone: 0xe6a68c, eyeIris: 0x5a6a78, hair: 0x7a5c3c, browColor: 0x64492e },
  // spectacles, white eyebrows, and a round kind face
  arwyl: { hairStyle: 'short', face: { soft: 0.9, jowl: 0.6, noseBig: 0.4, noseWide: 0.5, browThick: 1.2, browHigh: 0.7, browIn: -0.5, frown: -0.9, flush: 0.6, eyeBig: 0.4 }, ...ROBES, aged: 1, over: (o, y) => [...mastersRobe(o, y), ...spectacles(o, y)], height: 1.60, hipY: 0.78, torso: 0.49, thigh: 0.39, shin: 0.35, waist: 0.176, faceWide: 1.10, faceLong: 0.97, skinTone: 0xe4b496, eyeIris: 0x5a7a8c, hair: 0xe6e2d8, browColor: 0xf0ece2 },
  // all knuckle and bone, and his hands every colour there is
  mandrag: { faceLong: 1.05, hairStyle: 'receding', face: { hollow: 0.9, cheek: 0.9, noseLong: 0.8, noseWide: -0.5, noseBig: 0.5, chin: 0.9, chinWide: -0.4, bags: 0.6, lips: -0.6, ears: 0.8 }, ...ROBES, aged: 0.9, height: 1.70, hipY: 0.82, torso: 0.52, thigh: 0.41, shin: 0.37, waist: 0.140, chest: 0.166, neckR: 0.050, shoulderX: 0.172, armR: 0.054, faceWide: 0.93, skinTone: 0xdfb292, eyeIris: 0x4a5a34, hair: 0x8f8a80, browColor: 0x7c776e,
    stains: [0xc08a6a, 0x4a6a9a, 0x5a8a5a, 0xa8863a, 0x7a4a7a, 0x3a5a5a, 0xa04a3a, 0xc8a03a, 0x4a4a6a] },
  brandeur: { faceLong: 0.95, face: { jowl: 1.2, soft: 0.6, noseWide: 0.7, eyeApart: 0.5, frown: 0.8, browThick: -0.2, lips: 0.4, flush: 0.5, bags: 0.7 }, ...ROBES, aged: 0.7, height: 1.66, waist: 0.220, chest: 0.204, neckR: 0.068, shoulderX: 0.196, armR: 0.066, faceWide: 1.07, skinTone: 0xe2b090, eyeIris: 0x3a2d22, hair: 0x6e5a46, hairStyle: 'balding', browColor: 0x5e4c3a },
  // the wicked magician out of a bad play, to look at
  dal: { curl: 0.12, face: { cheek: 0.9, hollow: 0.5, noseLong: 0.4, hook: 0.7, noseWide: -0.4, chin: 0.6, lips: -0.4, smirk: 0.3, weather: 0 }, ...ROBES, stern: 1, aged: 0.5, height: 1.74, hipY: 0.85, torso: 0.53, thigh: 0.43, shin: 0.38, waist: 0.148, chest: 0.180, faceWide: 0.92, faceLong: 1.03, skinTone: 0xc99a74, eyeIris: 0x1e1814, hair: 0x151213, hairStyle: 'falling', hairFall: -1.75, slick: true, goatee: 0x151213, browColor: 0x151213 },
  // close-cropped and very fair, with green eyes, in the dark that everybody at the Medica wears
  mola: { woman: true, hairStyle: 'crop', hairBody: 1.5, face: { cheek: 0.7, chin: 0.3, browIn: 0.3, noseBig: 0.2, lips: -0.2, flush: 0.2 }, coat: 0x2b3036, height: 1.58, waist: 0.136, chest: 0.164, shoulderX: 0.160, armR: 0.050, legR: 0.074, neckR: 0.048, skirt: 0.92, skinTone: 0xf0cdb2, eyeIris: 0x3f9a5a, hair: 0xe0c684, browColor: 0xb89a5c, pants: 0x24272c, cuff: 0xe4e0d4, belt: 0x1c1e22, trim: 0x3c434a },
  manet: { hairStyle: 'shaggy', hairBody: 1.2, aged: 0.75, faceWide: 1.05, face: { noseWide: 1, noseBig: 0.9, snub: 0.3, bags: 0.6, browThick: 1.2, smirk: 0.8, flush: 0.7, weather: 0.6 }, coat: 0x4a4238, height: 1.60, waist: 0.190, chest: 0.194, skirt: 0.46, skinTone: 0xd29a76, eyeIris: 0x54606a, hair: 0xa8a49a, beard: 0xb4b0a6, beardLong: true, browColor: 0x9a968c, pants: 0x3a332c, cuff: 0x8a8272 },
  fela: { woman: true, face: { cheek: 0.9, lips: 0.5, eyeBig: 0.3, eyeTilt: 0.6, jaw: 0.2 }, coat: 0x6a2f3c, height: 1.64, waist: 0.138, chest: 0.172, shoulderX: 0.164, armR: 0.050, legR: 0.078, neckR: 0.048, skirt: 1.0, skinTone: 0xd8a27c, eyeIris: 0x3a2d22, hair: 0x241812, hairStyle: 'long', browColor: 0x241812, pants: 0x3a2a30, cuff: 0xd8ccb0 },
  // the same woman at her table in the Fishery: a thin linen shirt cuffed at the elbow, and light trousers
  felaAtWork: { woman: true, hairStyle: 'swept', face: { cheek: 0.9, lips: 0.5, eyeBig: 0.3, eyeTilt: 0.6, jaw: 0.2 }, over: tail, coat: 0xe2d9c6, height: 1.64, waist: 0.138, chest: 0.172, shoulderX: 0.164, armR: 0.050, legR: 0.078, neckR: 0.048, skirt: 0.16, skinTone: 0xd8a27c, eyeIris: 0x3a2d22, hair: 0x241812, browColor: 0x241812, pants: 0xa8987c, sleeve: 0xd8a27c, cuff: 0xd8a27c, belt: 0x4a3626 },
  // Kilvin's second, and a warning to everybody
  cammar: { hairStyle: 'crop', beardStyle: 'short', faceWide: 0.99, face: { jaw: 0.9, cheek: 0.8, hollow: 0.5, hook: 0.6, noseBig: 0.6, ridge: 0.9, frown: 0.4, weather: 1 }, ...TALL, over: (o, y) => [...forgeApron(o, y), ...burntSide(o, y)], belted: false, coat: 0x5a5f58, height: 1.92, waist: 0.172, chest: 0.216, neckR: 0.070, shoulderX: 0.212, armR: 0.074, skinTone: 0xd29a76, eyeIris: 0x3a2d22, hair: 0x1a1614, beard: 0x1c1816, browColor: 0x1a1614, sleeve: 0xd29a76, cuff: 0xd29a76, pants: 0x35302c, belt: 0x3c281b, trim: 0x74796f, aged: 0.4 },
  // the bursar: old, going bald, and pinched about the face as if something smelled
  riem: { face: { noseLong: 0.9, noseWide: -0.8, hook: 0.6, hollow: 0.7, mouthWide: -0.8, lips: -0.9, frown: 0.9, chin: -0.5, eyeApart: -0.8 }, coat: 0x3a3430, height: 1.62, waist: 0.150, chest: 0.166, neckR: 0.048, shoulderX: 0.166, armR: 0.054, skirt: 0.80, faceWide: 0.86, faceLong: 1.07, stern: 1, aged: 1, skinTone: 0xdcae92, eyeIris: 0x54606a, hair: 0xa8a49a, hairStyle: 'balding', browColor: 0x8c8880, pants: 0x2e2a28, cuff: 0xd8d2c2, belt: 0x241e1a, trim: 0x5a5048 },
  // the steward: a small man like a bird, and nothing gets past him
  jamison: { hairStyle: 'swept', face: { noseLong: 0.8, noseBig: 0.9, hook: 0.9, noseWide: -0.6, chin: -1.1, jaw: -0.7, eyeBig: 1.1, eyeApart: -0.5, browHigh: 0.7, lips: -0.5 }, coat: 0x4a5048, height: 1.52, waist: 0.134, chest: 0.154, neckR: 0.044, shoulderX: 0.154, armR: 0.048, legR: 0.070, skirt: 0.50, faceWide: 0.88, aged: 0.7, skinTone: 0xe2b494, eyeIris: 0x9a7a2c, hair: 0x5c5048, browColor: 0x4a403a, pants: 0x38362f, cuff: 0xe0dac8, belt: 0x2a2018, trim: 0x788070 },
  // Mandrag's giller: neat, narrow and buttoned to the neck, with every hair where it was put
  anisat: { hairStyle: 'slick', face: { jaw: -0.3, noseLong: 0.5, noseWide: -0.6, cheek: 0.5, lips: -0.7, mouthWide: -0.4, hollow: 0.3, weather: 0 }, over: spectacles, coat: 0x33383c, height: 1.67, waist: 0.142, chest: 0.166, neckR: 0.050, shoulderX: 0.170, armR: 0.052, skirt: 0.86, faceWide: 0.92, faceLong: 1.04, stern: 1, aged: 0.4, skinTone: 0xcf9c78, eyeIris: 0x3a2d22, hair: 0x2c2420, browColor: 0x241c18, pants: 0x26282c, cuff: 0xeae6da, belt: 0x1c1e22, trim: 0x4c5458 },
  // small, very fair and not much past twenty, in a plain dress that was cut by somebody good
  devi: { woman: true, hairStyle: 'curls', hairBody: 0.9, face: { soft: 0.3, cheek: 0.7, chinWide: -0.4, chin: 0.4, snub: 0.5, smirk: 0.9, eyeBig: 0.4, eyeTilt: 0.6, browHigh: 0.3, weather: 0 }, over: earrings, coat: 0x3f5a52, height: 1.50, waist: 0.128, chest: 0.150, shoulderX: 0.148, armR: 0.044, legR: 0.070, neckR: 0.043, skirt: 1.0, faceWide: 0.95, faceLong: 0.94, skinTone: 0xf6d8c6, eyeIris: 0x9cc8e0, hair: 0xd68c58, browColor: 0xb0704a, pants: 0x2c3a36, cuff: 0xf0eadc, belt: 0x2a2420, trim: 0xc8b48a },
  jaxim: { faceLong: 1.04, face: { bags: 1.4, hooded: 0.8, eyeTilt: -0.9, browIn: -0.7, noseBig: 0.6, noseLong: 0.4, frown: 0.7, jowl: 0.4, stubble: 0.6 }, over: forgeApron, belted: false, coat: 0x7a6a58, height: 1.68, waist: 0.146, chest: 0.176, skinTone: 0xdcb498, eyeIris: 0x54606a, hair: 0x6a5a48, hairStyle: 'balding', browColor: 0x5a4a3a, sleeve: 0xdcb498, cuff: 0xdcb498, pants: 0x3a352e, belt: 0x3c281b, trim: 0x968672, aged: 0.6 },
};
export const SCHOLAR_KEYS = Object.keys(SCHOLARS);
/** Anybody else in the Fishery: shirt sleeves and a leather apron. */
export function makeArtificer(kind = 0) {
  const o = { ...FOLK_FRAME, over: forgeApron, belted: false, height: 1.56 + (kind * 7 % 5) * 0.045, waist: [0.150, 0.162, 0.144, 0.170][kind % 4], belt: 0x3c281b, boot: 0x2c211a, trim: 0xb8ac94, pants: [0x3a352e, 0x4a3f38, 0x33363e][kind % 3],
    ...looks(kind + 40, 'scholar', { woman: kind % 4 === 2 }), ...(kind % 4 === 2 ? { ...HER, waist: 0.144 } : 0) };
  o.sleeve = o.cuff = o.skinTone;
  o.extra = y => forgeApron(o, y);
  return enemyBody([0xb0a284, 0x7a8a8c, 0x9a7a5c, 0x6a7a62, 0xc0b498, 0x86708a, 0x8c6a58][kind % 7], o);
}
export function makeScholar(who) {
  const { over, ...of } = SCHOLARS[who], o = { ...FOLK_FRAME, hairStyle: 'short', belt: 0x2a2018, boot: 0x2c211a, trim: 0xd0c6ae, ...of };
  if (over) o.extra = y => over(o, y);
  return enemyBody(o.coat, o);
}

/** Anybody else at the Medica: a long dark coat, and clean cuffs. */
export function makeGiller(kind = 0) {
  const her = kind % 4 === 1;
  return enemyBody([0x2b3036, 0x2e2c34, 0x283230][kind % 3], {
    ...FOLK_FRAME, height: 1.58 + (kind * 3 % 5) * 0.04, waist: [0.146, 0.158, 0.140, 0.164][kind % 4], skirt: her ? 0.96 : [0.92, 0.60, 0.80][kind % 3], ...looks(kind + 80, 'scholar', { woman: her, old: [0, 0, 0, 0.5, 0.7][kind * 3 % 5] }), ...(her ? HER : 0),
    pants: 0x24272c, belt: 0x1c1e22, boot: 0x1e1a18, trim: 0x3c434a, cuff: 0xe4e0d4,
  });
}

/** Somebody in a bed there, in a linen shirt, with clean bandage on whatever
    is wrong: 1 the head, 2 a forearm, 4 a whole arm in splints, 8 both hands. */
export function makePatient(kind = 0, hurt = [1, 2, 4, 0, 3, 8, 2, 5][kind % 8], abed = false) {
  const CLEAN = 0xf4f0e2, FOLD = 0xd6d0bc, look = looks(kind + 20, 'folk', { woman: kind % 3 === 1 }), skin = look.skinTone;
  look.cap = 0;
  const o = {
    ...FOLK_FRAME, height: 1.60 + (kind % 4) * 0.03, waist: [0.150, 0.166, 0.140, 0.176][kind % 4], skirt: abed ? 0.04 : 0.5, ...look,
    pants: 0xd8d0bc, belt: 0xe4dcc8, boot: skin, trim: 0xe4dcc8, sleeve: hurt & 14 ? skin : 0xe4dcc8, cuff: hurt & 14 ? skin : 0xe4dcc8, bound: hurt & 1,
  };
  o.extra = y => {
    const parts = [], wound = (s, t0, t1, thick) => {              // turns of it round an arm, from one place on it to another
      const k = s < 0 ? 'L' : 'R', te = o.upper / (o.upper + o.fore), n = Math.round((t1 - t0) * 34), rings = [];
      for (let i = 0; i <= n; i++) { const t = lerp(t0, t1, i / n), below = t > te, r = o.armR * lerp(1.02, 0.80, t) * thick * (i % 2 ? 1.04 : 1); rings.push({ y: lerp(y.yShoulder, y.yHand, t), sx: s * (o.shoulderX - o.armR * 0.05), rx: r, rz: r, c: i % 2 ? CLEAN : FOLD, w: [[(below ? 'elbow' : 'shoulder') + k, 1]] }); }
      parts.push({ radial: 12, smooth: 1, capTop: false, capBottom: false, rings });
    };
    if (hurt & 1) parts.push({ is: 'hat', w: [['head', 1]], grid: { cols: 30, rows: 8, closed: true, at: (u, v) => {
      const phi = -((u > 0.5 ? u - 1 : u) * Math.PI * 2), h = lerp(0.86, 0.20, v) + 0.16 * Math.sin(phi + 0.6) * (1 - v * 0.6), q = onSkull(phi, h, 0.205 + (v === 0 || v === 1 ? -0.09 : 0) + 0.012 * (Math.round(v * 8) % 2));
      return [q[0] * y.hr, y.yHead + q[1] * y.hr, q[2] * y.hr, Math.round(v * 8) % 3 ? CLEAN : FOLD];
    } } });
    if (hurt & 2) wound(1, 0.60, 0.94, 1.22);
    if (hurt & 4) wound(-1, 0.18, 0.95, 1.34);
    if (hurt & 8) { wound(1, 0.80, 1.02, 1.28); wound(-1, 0.80, 1.02, 1.28); }
    return parts;
  };
  return enemyBody(0xe4dcc8, o);
}

/** Haven's men: big, clean and dressed alike, with keys. 0 has the door, 1
    and 2 the gate, and 3 is Timothy, upstairs: a head over anybody, and wide. */
export function makePorter(which = 0) {
  const huge = which === 3;
  return enemyBody(0xb9bcb4, {
    ...TALL, hipY: huge ? 0.96 : 0.92, torso: huge ? 0.66 : 0.62, neckLen: 0.19, headR: huge ? 0.150 : 0.148, waist: [0.204, 0.178, 0.178, 0.226][which], chest: [0.246, 0.222, 0.222, 0.276][which], neckR: huge ? 0.088 : 0.076, shoulderX: [0.240, 0.218, 0.218, 0.272][which], upper: 0.32, fore: 0.30, armR: huge ? 0.092 : 0.080, stance: huge ? 0.118 : 0.108,
    thigh: huge ? 0.49 : 0.47, shin: huge ? 0.43 : 0.41, legR: huge ? 0.114 : 0.104, height: [1.96, 1.86, 1.86, 2.06][which], skirt: 0.34, skinTone: [0xd8a27c, 0xb47a52, 0xe2b188, 0xdca684][which], seed: which, faceWide: [1.08, 1.04, 0.98, 1.12][which], aged: [0.5, 0, 0, 0.2][which],
    face: [{ jaw: 1, jowl: 0.6, noseWide: 0.7, bags: 0.6, frown: 0.5, stubble: 0.5 }, { jaw: 1.1, ridge: 1, bend: 1.5, noseWide: 0.8, ears: 0.9, eyeBig: -0.5, scar: 2 }, { chin: 0.9, noseLong: 0.8, noseBig: 0.7, cheek: 0.8, hooded: 0.4 }, { jaw: 1.2, chinWide: 0.9, snub: 0.5, noseWide: 0.9, eyeApart: 0.7, browIn: -0.6, eyeTilt: -0.5, frown: -0.4, soft: 0.5, stubble: 0.4 }][which], eyeIris: [0x54606a, 0x2e2620, 0x4a5a34, 0x5a4630][which],
    hair: [0x6a4e34, 0x1e1814, 0x9a8460, 0x4a3828][which], hairStyle: ['receding', 'bald', 'tied', 'crop'][which], beard: which === 2 ? 0x9a8460 : 0, beardStyle: 'moustache', browColor: [0x5a4028, 0x1e1814, 0x84704e, 0x3e2e20][which],
    sleeve: 0xd6d6cc, cuff: 0xd6d6cc, pants: 0x4c5054, belt: 0x2a2018, boot: 0x24201c, trim: 0x7c8480,
  });
}

/** Emmie, who has the desk at Haven. The book says only that she is young. */
export function makeEmmie() {
  return enemyBody(0x5d7484, {
    ...FOLK_FRAME, height: 1.60, waist: 0.128, chest: 0.156, shoulderX: 0.156, armR: 0.048, legR: 0.070, neckR: 0.047, stance: 0.078, skirt: 1.0, skinTone: 0xe6b896, eyeIris: 0x4a5a3a, woman: true, face: { snub: 0.6, flush: 0.6, soft: 0.3, freckles: 0.7, browIn: -0.4, noseWide: 0.2 },
    hair: 0x6a4630, hairStyle: 'knot', browColor: 0x54382a, pants: 0x4a5c68, boot: 0x2c241e, sleeve: 0xe8e4d8, cuff: 0xe8e4d8, belt: 0xe8e4d8, trim: 0xe8e4d8,
  });
}

/** Alder Whin: about thirty and thin as a stick, bare to the waist in a
    blanket, with his hair every way and a guilder of lead on a cord. The
    blanket is hung to go round him sitting on a floor, and nowhere else. */
export function makeWhin() {
  const SKIN_W = 0xc4967a;
  const rig = enemyBody(SKIN_W, {
    ...FOLK_FRAME, height: 1.66, waist: 0.116, chest: 0.148, shoulderX: 0.160, armR: 0.040, legR: 0.064, neckR: 0.044, headR: 0.138, skinTone: SKIN_W, eyeIris: 0x6a7a84, faceWide: 0.91, faceLong: 1.03, face: { hollow: 1.2, cheek: 0.8, bags: 1.3, eyeBig: 1.2, browIn: -0.9, browHigh: 0.6, stubble: 0.8, noseWide: -0.3, lips: -0.3 },
    hair: 0x6e563e, hairStyle: 'short', browColor: 0x5a4632, sleeve: SKIN_W, cuff: SKIN_W, belt: 0xd8d2c2, trim: SKIN_W, pants: 0xd8d2c2, boot: SKIN_W,
  });
  const u = rig.userData, lead = toon(0x9a9ea4), cord = toon(0x6a5a48);
  const guilder = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.008, 14).rotateX(Math.PI / 2), lead);
  guilder.position.set(0, 0.06, 0.135); u.chest.add(guilder);
  for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.20, 5), cord); c.position.set(s * 0.032, 0.15, 0.118); c.rotation.set(-0.12, 0, s * 0.34); u.chest.add(c); }
  // the blanket: open down the front, off one shoulder, and heaped where it meets the floor
  const rows = [[0.70, 0.175, 0.13], [0.67, 0.235, 0.165], [0.55, 0.275, 0.205], [0.36, 0.31, 0.27], [0.16, 0.38, 0.36], [0.05, 0.47, 0.45], [0.012, 0.56, 0.54]], n = 40, P = [], ix = [];
  for (let k = 0; k < rows.length; k++) for (let i = 0; i <= n; i++) {
    const [y, rx, rz] = rows[k], open = 0.62 - k * 0.03, a = open + (Math.PI * 2 - open * 2) * i / n, f = 1 + Math.sin(a * 11 + k * 0.5) * 0.022 * k * 0.6, slip = k < 3 && a > Math.PI ? Math.sin((a - Math.PI) / (Math.PI - open) * Math.PI) * 0.17 * (1 - k / 3) : 0;
    P.push(Math.sin(a) * rx * f, y - slip, Math.cos(a) * rz * f + 0.02);
  }
  for (let k = 0; k + 1 < rows.length; k++) for (let i = 0; i < n; i++) { const a = k * (n + 1) + i, b = a + n + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals();
  const wrap = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0xa89c86, side: THREE.DoubleSide }));
  wrap.userData.noOutline = true; wrap.position.y = u.hips.position.y - 0.085; rig.add(wrap);
  // hair nobody has seen to for a while: tufts of it, all round and all ways
  const tuft = toon(0x6e563e), H = u.head;
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4, up = 0.25 + 0.75 * ((i * 0.37) % 1), out = Math.sqrt(1 - up * up), l = 0.075 + (i * 0.61 % 1) * 0.055, z = Math.cos(a) * out;
    if (z > 0.55 && up < 0.6) continue;
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.030, l, 5), tuft);
    c.position.set(Math.sin(a) * out * 0.142, 0.045 + up * 0.150, z * 0.140 - 0.008);
    c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.sin(a) * out + Math.sin(i * 5) * 0.5, up * 0.8, z + Math.cos(i * 3) * 0.5).normalize());
    H.add(c);
  }
  return rig;
}

/** Who answers for the two houses with the red lamps: 0 the one who owns hers,
    in a long dark dress with a high collar, 1 the man on the other's step. */
export function makeHouseholder(which = 0) {
  return which ? enemyBody(0x3a3040, {
    ...FOLK_FRAME, height: 1.74, waist: 0.176, chest: 0.206, shoulderX: 0.200, skirt: 0.40, skinTone: 0x9a6a48, eyeIris: 0x3a2d22, faceWide: 1.05, face: { jaw: 0.9, noseWide: 0.9, noseBig: 0.5, ridge: 0.6, bend: 0.8, lips: 0.6, hooded: 0.4 }, hair: 0x2a221e, hairStyle: 'crop', beard: 0x2a221e, beardStyle: 'short', browColor: 0x2a221e,
    pants: 0x2c2a30, belt: 0x141214, boot: 0x1c1816, trim: 0xb09a62, cuff: 0xb09a62,
  }) : enemyBody(0x2e4238, {
    ...FOLK_FRAME, height: 1.62, waist: 0.150, chest: 0.172, shoulderX: 0.166, armR: 0.052, legR: 0.078, neckR: 0.050, skirt: 1.0, skinTone: 0xdcab88, eyeIris: 0x54606a, hair: 0x8c867c, woman: true, aged: 0.7, face: { cheek: 0.8, hooded: 0.4, browHigh: 0.6, chin: 0.6, smirk: 0.5, noseBig: 0.5 }, hairStyle: 'crown', browColor: 0x6e685e,
    pants: 0x26302a, belt: 0x1c1c1a, boot: 0x201a16, trim: 0xc8b88c, sleeve: 0x2e4238, cuff: 0xc8b88c,
  });
}

let WISPS = null;
/** Single hairs, top to bottom, that repeat across. */
function wisps() {
  if (WISPS) return WISPS;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  let s = 77;
  const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 150; i++) {
    const at = rnd() * 256, bend = (rnd() - 0.5) * 60, to = 120 + rnd() * 130, light = 200 + rnd() * 55 | 0;
    x.strokeStyle = `rgba(${light},${light},${light},${0.25 + rnd() * 0.4})`; x.lineWidth = 0.6 + rnd() * 0.9;
    for (const o of [-256, 0, 256]) { x.beginPath(); x.moveTo(at + o, 0); x.bezierCurveTo(at + o + bend, to * 0.35, at + o - bend, to * 0.7, at + o + bend * 0.5, to); x.stroke(); }
  }
  WISPS = new THREE.CanvasTexture(c); WISPS.wrapS = THREE.RepeatWrapping; WISPS.anisotropy = 4;
  return WISPS;
}
/** Auri: small and thin, barefoot and bare-armed in what is left of a dress,
    with fine fair hair that floats round her rather than hanging. */
export function makeAuri() {
  const SKIN_A = 0xe2b898, DRESS = 0x74827e, HAIR = 0xd8ba78;
  const rig = enemyBody(DRESS, {
    ...FOLK_FRAME, waist: 0.112, chest: 0.142, shoulderX: 0.142, armR: 0.042, legR: 0.060, neckR: 0.044, stance: 0.070, headR: 0.138, height: 1.46,
    skirt: 1.02, skinTone: SKIN_A, eyeIris: 0x5f9aa8, woman: true, faceWide: 0.96, faceLong: 0.95, face: { eyeBig: 1.1, noseBig: -0.5, noseLong: -0.6, snub: 0.4, mouthWide: -0.4, jaw: -0.2, browHigh: 0.4, soft: 0.2, weather: 0, lips: -0.3 }, pants: SKIN_A, boot: SKIN_A, sleeve: SKIN_A, cuff: SKIN_A, belt: 0x6e7c78, trim: 0xa8b6b0,
    hair: HAIR, hairStyle: 'long', hairBody: 1.25, browColor: 0xc8ac74,
  });
  /* The rest of her hair: so fine that the air holds it up. Cards of single
     strands stand off her head all round but the front, and fall past her
     shoulders. */
  const P = [], N = [], U = [], n = 13;
  for (let i = 0; i < n * 2; i++) {
    const outer = i >= n, a = 0.75 + (i % n + (outer ? 0.5 : 0)) / n * (Math.PI * 2 - 1.5), x = Math.sin(a), z = Math.cos(a), w = outer ? 0.12 : 0.10;
    const row = (outer ? [[0.06, 0.25], [0.20, 0.17], [0.235, -0.02], [0.20, -0.27]] : [[0.04, 0.235], [0.165, 0.15], [0.19, -0.04], [0.15, -0.32]]).map(([r, y]) => [x * r, 0.055 + y, z * r - 0.02]);
    for (let k = 0; k < 3; k++) for (const [q, e] of [[k + 1, -1], [k + 1, 1], [k, 1], [k + 1, -1], [k, 1], [k, -1]]) {
      const p = row[q]; P.push(p[0] + z * w * e, p[1], p[2] - x * w * e); N.push(x * 0.8, 0.6, z * 0.8); U.push((i * 0.37 + (e + 1) / 2) , 1 - q / 3);
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, list, size] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  const cloud = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: wisps(), color: 0xffecb8, emissive: 0x4a3c20, side: THREE.DoubleSide, transparent: true, depthWrite: false }));
  cloud.userData.noOutline = true;
  rig.userData.head.add(cloud);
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

/* A beast is one skin over its bones, like a person: a barrel, a neck or a
   haunch that runs into the next thing instead of a ball pushed into it. */
const ball = (r, c, w, x, y, z, sx = 1, sy = 1, sz = 1, d = 10) => ({
  w, c, shape: new THREE.SphereGeometry(r, d, Math.max(5, d - 3)),
  at: new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeScale(sx, sy, sz)),
});
const spike = (r, h, c, w, x, y, z, rx = 0, rz = 0, seg = 7) => ({
  w, c, shape: new THREE.ConeGeometry(r, h, seg),
  at: new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, 0, rz))),
});
/** [x, y, z, across, deep, colour, weights] rows into a tube along a path. */
const along = (rows, radial, more) => ({
  path: true, radial, smooth: 2, capLift: 0.01, ...more,
  rings: rows.map(([x, y, z, rx, rz, c, w]) => ({ p: [x, y, z], rx, rz, c, w })),
});
function beast(defs, parts, ink, material) {
  const { mesh, bones } = buildBody([{ name: 'base', pos: [0, 0, 0] }, ...defs], parts, material || bodyMaterial());
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body); body.add(mesh);
  body.add(skinnedOutline(mesh, 0.014, ink));
  return { root, body, mesh, b: bones };
}

export function makeHorse(kind = 0) {
  const hide = HIDE_COATS[kind % HIDE_COATS.length];
  const dark = new THREE.Color(hide).multiplyScalar(0.6).getHex();
  const mane = new THREE.Color(hide).multiplyScalar(0.42).getHex();

  const pale = new THREE.Color(hide).multiplyScalar(1.14).getHex(), HOOF = 0x2a2520;
  const defs = [
    { name: 'torso', parent: 'base', pos: [0, 1.08, 0] },
    { name: 'croup', parent: 'torso', pos: [0, 0.06, -0.16] },
    { name: 'neck', parent: 'torso', pos: [0, 0.26, 0.74] },
    { name: 'head', parent: 'neck', pos: [0, 0.54, 0] },
  ];
  for (let i = 0; i < 4; i++) defs.push({ name: 'tail' + i, parent: i ? 'tail' + (i - 1) : 'croup', pos: i ? [0, -0.18, 0] : [0, 0.12, -0.72] });
  const T = [['torso', 1]], G = [['croup', 1]], N = [['neck', 1]], H = [['head', 1]];
  const parts = [
    // rump to breast: high over the hips, a dip for the saddle, up to the withers
    along([
      [0, 1.17, -0.88, 0.07, 0.10, hide, G], [0, 1.15, -0.80, 0.19, 0.23, hide, G], [0, 1.14, -0.62, 0.265, 0.315, hide, G], [0, 1.11, -0.38, 0.272, 0.310, hide, [['croup', 0.8], ['torso', 0.2]]],
      [0, 1.07, -0.08, 0.288, 0.318, hide, [['croup', 0.35], ['torso', 0.65]]], [0, 1.06, 0.22, 0.280, 0.342, hide, T], [0, 1.085, 0.46, 0.250, 0.360, hide, T], [0, 1.12, 0.66, 0.205, 0.305, hide, T], [0, 1.13, 0.80, 0.110, 0.180, hide, T],
    ], 18, { smooth: 3 }),
    // the neck is written standing up; the pose lays it forward
    along([
      [0, 1.00, 0.50, 0.175, 0.250, hide, T], [0, 1.20, 0.62, 0.160, 0.270, hide, [['torso', 0.7], ['neck', 0.3]]], [0, 1.40, 0.715, 0.122, 0.215, hide, [['torso', 0.15], ['neck', 0.85]]],
      [0, 1.60, 0.735, 0.098, 0.165, hide, N], [0, 1.78, 0.735, 0.086, 0.138, hide, [['neck', 0.75], ['head', 0.25]]], [0, 1.92, 0.725, 0.076, 0.110, hide, H],
    ], 14, { smooth: 3 }),
    along([
      [0, 1.92, 0.64, 0.055, 0.070, hide, H], [0, 1.915, 0.72, 0.092, 0.118, hide, H], [0, 1.900, 0.83, 0.092, 0.122, hide, H], [0, 1.880, 0.96, 0.066, 0.090, hide, H],
      [0, 1.868, 1.08, 0.052, 0.066, dark, H], [0, 1.860, 1.17, 0.056, 0.062, dark, H], [0, 1.852, 1.225, 0.040, 0.042, dark, H],
    ], 14),
  ];
  for (const s of [-1, 1]) {
    parts.push(along([[s * 0.052, 1.985, 0.70, 0.026, 0.018, hide, H], [s * 0.064, 2.050, 0.70, 0.030, 0.016, hide, H], [s * 0.070, 2.130, 0.715, 0.005, 0.004, dark, H]], 7));
    parts.push(ball(0.026, 0x120d0a, H, s * 0.082, 1.935, 0.825, 0.6, 1, 1.1), ball(0.007, 0xffffff, H, s * 0.098, 1.947, 0.835, 1, 1, 1, 5));
    parts.push(ball(0.013, 0x120d0a, H, s * 0.044, 1.872, 1.205, 0.6, 1, 1, 7));
  }
  // mane: a crest of hair that falls to one side, and a forelock
  for (let i = 0; i < 9; i++) {
    const t = i / 8, y = lerp(1.38, 1.96, t), w = t > 0.85 ? H : [['neck', 1]], z = lerp(0.545, 0.615, t), j = Math.sin(i * 4.7);
    parts.push(along([
      [0, y + 0.02, z + 0.03, 0.030, 0.040, mane, w], [0.040, y + 0.015, z, 0.028, 0.050, mane, w], [0.105 + j * 0.008, y - 0.07, z + 0.035, 0.018, 0.048, mane, w], [0.118 + j * 0.012, y - 0.19 - j * 0.03, z + 0.055, 0.005, 0.012, mane, w],
    ], 6, { across: [0, 1, 0] }));
  }
  parts.push(along([[0, 2.00, 0.69, 0.035, 0.022, mane, H], [0.01, 2.01, 0.80, 0.040, 0.020, mane, H], [0.015, 1.97, 0.92, 0.008, 0.006, mane, H]], 6));
  // tail: hair on a chain, so it can hang, swing and stream
  const tw = i => [['tail' + i, 1]];
  parts.push(along([
    [0, 1.27, -0.84, 0.030, 0.034, hide, G], [0, 1.24, -0.885, 0.034, 0.036, mane, tw(0)], [0, 1.10, -0.89, 0.050, 0.052, mane, tw(0)], [0, 0.95, -0.89, 0.064, 0.066, mane, tw(1)],
    [0, 0.78, -0.89, 0.066, 0.066, mane, tw(2)], [0, 0.60, -0.89, 0.048, 0.046, mane, tw(3)], [0, 0.42, -0.89, 0.006, 0.006, mane, tw(3)],
  ], 9));

  const legs = [];
  [[-1, 1, 1], [1, 1, 1], [-1, -1, 0], [1, -1, 0]].forEach(([sx, sz, front], i) => {
    // a foreleg stands straight; a hind leg is longer and stands bent at the hock
    const upper = front ? 0.46 : 0.48, lowerLen = front ? 0.42 : 0.48;
    const x = sx * (front ? 0.165 : 0.175), y = front ? 1.055 : 1.08, z = sz * 0.52;
    const [A, B, C] = ['leg' + i, 'low' + i, 'foot' + i];
    defs.push({ name: A, parent: 'base', pos: [x, y, z] }, { name: B, parent: A, pos: [0, -upper, 0] }, { name: C, parent: B, pos: [0, -lowerLen, 0] });
    const up = [[A, 1]], lo = [[B, 1]], k = [[A, 0.5], [B, 0.5]], body = [[front ? 'torso' : 'croup', 0.65], [A, 0.35]];
    const kn = y - upper, ft = kn - lowerLen, sock = kind % 3 === 0 && i % 2 ? 0xcfc6b4 : dark;
    parts.push(along(front ? [
      [x * 0.72, y + 0.20, z - 0.02, 0.060, 0.130, hide, body], [x * 0.88, y + 0.02, z, 0.082, 0.140, hide, [[A, 0.7], ['torso', 0.3]]], [x, y - 0.18, z - 0.01, 0.070, 0.090, hide, up], [x, y - 0.33, z, 0.050, 0.058, hide, up],
      [x, kn, z + 0.006, 0.047, 0.050, hide, k], [x, kn - 0.09, z, 0.034, 0.038, dark, lo], [x, kn - 0.28, z, 0.031, 0.038, dark, lo], [x, ft + 0.01, z - 0.004, 0.040, 0.046, sock, [[B, 0.5], [C, 0.5]]], [x, ft - 0.06, z + 0.004, 0.033, 0.036, sock, [[C, 1]]],
    ] : [
      [x * 0.70, y + 0.20, z + 0.02, 0.090, 0.200, hide, body], [x * 0.86, y - 0.02, z + 0.01, 0.112, 0.205, hide, [[A, 0.65], ['croup', 0.35]]], [x, y - 0.20, z + 0.02, 0.090, 0.135, hide, up], [x, y - 0.35, z, 0.056, 0.078, hide, up],
      [x, kn, z - 0.012, 0.044, 0.062, hide, k], [x, kn - 0.10, z - 0.004, 0.036, 0.044, dark, lo], [x, kn - 0.32, z, 0.033, 0.040, dark, lo], [x, ft + 0.01, z - 0.004, 0.042, 0.048, sock, [[B, 0.5], [C, 0.5]]], [x, ft - 0.06, z + 0.004, 0.034, 0.038, sock, [[C, 1]]],
    ], 10));
    parts.push(along([[x, ft - 0.075, z + 0.004, 0.044, 0.048, sock, [[C, 1]]], [x, ft - 0.10, z + 0.012, 0.050, 0.056, HOOF, [[C, 1]]], [x, ft - 0.18, z + 0.026, 0.060, 0.070, HOOF, [[C, 1]]]], 10, { smooth: 1, capLift: 0 }));
    legs.push({ A, B, C, sz, front, upper, lowerLen, sole: 0.18 });
  });
  const { root, body, b } = beast(defs, parts, mane);
  root.userData = {
    skinned: true, horse: true, body, torso: b.torso, croup: b.croup, neck: b.neck, head: b.head,
    legs: legs.map(l => ({ ...l, leg: b[l.A], lower: b[l.B], foot: b[l.C] })), tail: [0, 1, 2, 3].map(i => b['tail' + i]),
    seed: kind * 1.7, height: 1.9, saddle: b.torso,
  };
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
  fuse(g);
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
  barrel.position.set(0.32, 1.16, -0.66);          // clear of whoever is on the plank
  body.add(barrel);
  const plank = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.06, 0.34), toon(wood, 'wood'));
  plank.position.set(0, 1.17, 0.70);
  body.add(plank);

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
  fuse(body, wheels);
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
  fuse(body, wheels);
  root.userData = { coach: true, body, wheels, height: 2.3 };
  return root;
}

/** Shared assembly for every two-legged enemy. */
function enemyBody(skin, o) {
  const dark = new THREE.Color(skin).multiplyScalar(0.56).getHex();
  const light = new THREE.Color(skin).multiplyScalar(1.3).getHex();
  const h = buildHumanoid({
    ...o,
    palette: {
      body: skin, bodyDark: dark, limb: o.pants || dark, skin: o.skinTone || light,
      belt: o.belt || dark, boot: o.boot || dark, accent: o.boot || dark, trim: o.trim || dark,
    },
  });
  const b = h.bones;
  const root = h.root;

  // hats were cut for a bigger head: this carries them down to this one
  const crown = new THREE.Group();
  crown.scale.setScalar(o.headR / 0.165);
  b.head.add(crown);

  let weapon = null, cross = null;
  if (o.weapon) {
    weapon = new THREE.Group();
    inHand(b, 'R', weapon, [0, o.holds || 0, 0], o.armR);
    weapon.add(o.weapon === 'crossbow' ? cross = buildCrossbow() : o.weapon === 'club' ? buildClub() : o.weapon === 'spear' ? buildSpear() : buildEnemyBlade());
    // across the fingers, nose at the thumb, and its own top side up
    if (cross) weapon.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(-Math.cos(HELD.round), Math.sin(HELD.round), 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(Math.sin(HELD.round), Math.cos(HELD.round), 0)));
    if (o.weapon === 'sword') {
      weapon.rotation.x = Math.PI;      // it is built point up; hold it by the other end
      weapon.position.y -= 0.62;
    }
  }

  root.userData = {
    ...root.userData, skinned: true, mesh: h.mesh, body: h.body,
    hips: b.hips, spine: b.spine, chest: b.chest, neck: b.neck, head: b.head,
    legL: b.hipL, legR: b.hipR, kneeL: b.kneeL, kneeR: b.kneeR,
    armL: b.shoulderL, armR: b.shoulderR, elbowL: b.elbowL, elbowR: b.elbowR,
    handL: b.handL, handR: b.handR, footL: b.footL, footR: b.footR,
    crown, weapon, palm: palmOf(o.armR, 1), wrist: o.armR, cross, grip: o.weapon === 'spear' ? GRIP_UP : GRIP_DOWN, pole: o.weapon === 'spear', height: o.height,
  };
  return root;
}

export function makeMercenary(tier = 0, who = nextFace()) {
  // hired swords: a head taller than a bandit, in mail, under an iron helm
  const MAIL = [0x6b6f78, 0x5a5f69, 0x74685a];
  const skin = MAIL[tier % 3];
  const dark = new THREE.Color(skin).multiplyScalar(0.56).getHex();
  const IRON_HELM = 0x767a84, IRON_DK = 0x565962;
  return enemyBody(skin, {
    hipY: 1.24, torso: 0.80, neckLen: 0.27, headR: 0.205, waist: 0.285, chest: 0.345, neckR: 0.105,
    shoulderX: 0.345, upper: 0.42, fore: 0.40, armR: 0.108, stance: 0.165, thigh: 0.62, shin: 0.56, legR: 0.142,
    head: 'human', ink: 0.024, height: 2.6, weapon: 'spear', holds: 0.30, skirt: 0.46,
    ...looks(who, 'outlaw'), pants: 0x3f3a34, boot: 0x2e2620, belt: 0x4a3220, trim: dark,
    sleeve: 0x6a4a3a, cuff: IRON_DK, hairStyle: 'bald', stern: 0.5,
    extra: y => {
      const W = [['head', 1]], hr = y.hr, at = y.yHead, parts = [];
      const put = p => [p[0] * hr, at + p[1] * hr, p[2] * hr];
      // the helm: a riveted bowl drawn down over the ears and nape, open at the face
      parts.push({ w: W, grid: { cols: 30, rows: 12, closed: true, at: (u, v) => {
        const phi = -((u > 0.5 ? u - 1 : u) * Math.PI * 2), low = Math.abs(phi) < 0.95 ? 0.18 : -0.62;
        const y0 = 1.22 + (low - 1.22) * v, ridge = Math.exp(-(phi * phi) / 0.01) * 0.05;
        return [...put(onSkull(phi, y0, 0.15 + ridge + (v > 0.86 ? 0.05 : 0))), v > 0.80 ? IRON_DK : IRON_HELM];
      } } });
      parts.push({ path: true, radial: 8, smooth: 2, capLift: 0.004, rings: [[0.34, 1.02], [0.10, 1.08], [-0.18, 1.18], [-0.36, 1.20]].map(([yy, z], i) => ({ p: put([0, yy, z]), rx: hr * [0.13, 0.10, 0.10, 0.12][i], rz: hr * 0.035, c: IRON_DK, w: W })) });
      for (const s of [-1, 1]) {
        const k = [[s < 0 ? 'shoulderL' : 'shoulderR', 0.75], ['chest', 0.25]];
        for (let i = 0; i < 3; i++) parts.push({ w: k, c: i % 2 ? IRON_HELM : IRON_DK, shape: new THREE.SphereGeometry(0.155 - i * 0.012, 18, 10, 0, Math.PI * 2, 0, 1.25),
          at: new THREE.Matrix4().makeTranslation(s * (0.355 + i * 0.022), y.yShoulder - 0.035 - i * 0.065, 0).multiply(new THREE.Matrix4().makeRotationZ(-s * (0.35 + i * 0.14))) });
      }
      return parts;
    },
  });
}

/* Scrael: a spider the size of a cart wheel, if a spider were carved out of
   slate. A smooth low body with no head, no eyes and no mouth, and eight
   thin legs that end in edges. There is nothing on it to look at, which is
   what is wrong with it. */
export function makeScrael(tier = 0) {
  const shell = [0x23272d, 0x1e2226, 0x292c31][tier % 3];
  const dark = new THREE.Color(shell).multiplyScalar(0.6).getHex();
  const light = new THREE.Color(shell).multiplyScalar(1.5).getHex();
  const defs = [{ name: 'core', parent: 'base', pos: [0, 0.56, 0] }];
  const K = [['core', 1]], Y = 0.56, parts = [];
  // one smooth stone, broader behind, with a waist you could miss
  parts.push(along([
    [0, Y + 0.02, -0.44, 0.03, 0.02, dark, K], [0, Y + 0.03, -0.40, 0.15, 0.09, shell, K], [0, Y + 0.04, -0.26, 0.265, 0.155, shell, K], [0, Y + 0.03, -0.08, 0.265, 0.150, shell, K],
    [0, Y + 0.01, 0.07, 0.205, 0.115, dark, K], [0, Y + 0.01, 0.20, 0.215, 0.120, shell, K], [0, Y, 0.32, 0.135, 0.080, shell, K], [0, Y - 0.01, 0.37, 0.03, 0.02, dark, K],
  ], 20, { smooth: 4 }));
  const legs = [], top = Y + 0.02;
  // [where the hip is, how far ahead of it the foot goes, and how far out]
  [[0.24, 0.40, 0.46], [0.10, 0.14, 0.60], [-0.06, -0.14, 0.60], [-0.20, -0.42, 0.46]].forEach(([sz, ahead, out], row) => {
    for (const sx of [-1, 1]) {
      const i = legs.length, A = 'hip' + i, B = 'knee' + i, x = sx * 0.17, up = [[A, 1]], lo = [[B, 1]];
      defs.push({ name: A, parent: 'core', pos: [x, 0.02, sz] }, { name: B, parent: A, pos: [0, -0.44, 0] });
      // written hanging straight down, and flattened to a blade below the knee
      parts.push(along([
        [x, top + 0.03, sz, 0.030, 0.030, dark, up], [x, top - 0.05, sz, 0.042, 0.040, shell, up], [x, top - 0.24, sz, 0.033, 0.032, shell, up], [x, top - 0.42, sz, 0.026, 0.026, shell, up], [x, top - 0.45, sz, 0.031, 0.031, light, [[A, 0.5], [B, 0.5]]],
        [x, top - 0.50, sz, 0.026, 0.026, shell, lo], [x, top - 0.70, sz, 0.013, 0.027, shell, lo], [x, top - 0.92, sz, 0.007, 0.022, light, lo], [x, top - 1.06, sz, 0.002, 0.002, light, lo],
      ], 8));
      legs.push({ A, B, sx, row, ahead, out });
    }
  });
  const { root, body, b } = beast(defs, parts, 0x0a0908, bodyMaterial({ kind: 'chitin' }));
  root.userData = {
    skinned: true, scrael: true, body, core: b.core, height: 1.0,
    legs: legs.map(l => ({ ...l, hip: b[l.A], knee: b[l.B] })),
  };
  return root;
}

/* A wolf, after photographs of grey ones. A broad head low on a thick neck,
   cheeks that stand out wider than the skull, small round ears, a dark saddle
   over tawny sides, pale legs, big feet, and a brush with a black tip. */
const WOLVES = [
  { back: 0x2b2826, side: 0x7d7264, tan: 0xa37c52, cream: 0xd9ccb2 }, { back: 0x2f2620, side: 0x7e6a56, tan: 0x9a744c, cream: 0xd4c2a2 },
  { back: 0x1b1a1b, side: 0x4a4541, tan: 0x6e573f, cream: 0x9c8d78 }, { back: 0x4b4641, side: 0xa09686, tan: 0xb8986e, cream: 0xe6dcc6 },
];
const _fur = new THREE.Color();
/** Fur on a body that runs through `rows` of [x, y, z, across, deep, weights],
    root to tip. With `locks`, a sleeve from `from` to `to` along it whose far
    edge hangs in points; without, the skin underneath. `paint` is given where a
    point is, how much it faces up and ahead, and a number of its lock's own. */
function pelt(rows, paint, { from = 0, to = 1, locks = 0, lift = 0, seed = 0, cols = locks ? locks * 2 : 14, steps = locks ? 2 : rows.length } = {}) {
  const n = rows.length - 1;
  const on = t => {
    const f = Math.max(0, Math.min(n - 1e-6, t * n)), i = Math.floor(f), q = f - i, P = [rows[Math.max(0, i - 1)], rows[i], rows[i + 1], rows[Math.min(n, i + 2)]];
    // a curve through them, so nothing has a corner in it
    const g = j => 0.5 * (2 * P[1][j] + (P[2][j] - P[0][j]) * q + (2 * P[0][j] - 5 * P[1][j] + 4 * P[2][j] - P[3][j]) * q * q + (3 * P[1][j] - P[0][j] - 3 * P[2][j] + P[3][j]) * q * q * q);
    return { p: [g(0), g(1), g(2)], rx: Math.max(0.001, g(3)), rz: Math.max(0.001, g(4)), i, q };
  };
  const at = (u, v) => {
    const c = u * locks + (seed % 2) * 0.5, saw = locks ? 1 - Math.abs((c % 1) * 2 - 1) : 0, own = hash((Math.floor(c) % (locks || 1)) * 1.7 + seed * 31);
    const t = locks ? from + (to - from) * v * (0.60 + saw * (0.30 + 0.35 * own) * v) : v;
    return { t: Math.min(1, t), saw, own };
  };
  return {
    w: (u, v) => {
      const { i, q } = on(at(u, v).t), sum = new Map();
      for (const [list, k] of [[rows[i][5], 1 - q], [rows[i + 1][5], q]]) for (const [bone, w] of list) sum.set(bone, (sum.get(bone) || 0) + w * k);
      return [...sum].filter(e => e[1] > 0.01);
    },
    grid: { cols, rows: steps, closed: true, at: (u, v) => {
      const { t, saw, own } = at(u, v), { p, rx, rz } = on(t), h = on(Math.min(1, t + 0.02)).p, g = on(Math.max(0, t - 0.02)).p;
      const L = Math.hypot(h[1] - g[1], h[2] - g[2]) || 1, ty = (h[1] - g[1]) / L, tz = (h[2] - g[2]) / L, phi = -u * Math.PI * 2, x = Math.sin(phi), d = Math.cos(phi);
      const k = locks ? 0.98 + (0.03 + lift * (0.35 + 0.65 * saw)) * Math.sin(v * 1.9) : 1, uy = tz * d, uz = -ty * d;
      const X = p[0] + x * rx * k, Y = p[1] + uy * rz * k, Z = p[2] + uz * rz * k;
      return [X, Y, Z, paint(_fur, X, Y, Z, uy, uz, locks ? own : 0.5, locks ? saw * v : 0, x).getHex()];
    } },
  };
}
export function makeWolf(tier = 0) {
  const [BACK, SIDE, TAN, CREAM] = Object.values(WOLVES[tier % 4]).map(c => new THREE.Color(c)), NOSE = 0x141110, Y = 0.62, hex = c => c.getHex();
  const defs = [
    { name: 'torso', parent: 'base', pos: [0, Y, 0] }, { name: 'croup', parent: 'torso', pos: [0, 0.02, -0.12] },
    { name: 'neck', parent: 'torso', pos: [0, 0.07, 0.34] }, { name: 'head', parent: 'neck', pos: [0, 0.13, 0.20] }, { name: 'jaw', parent: 'head', pos: [0, -0.040, 0.06] },
  ];
  for (let i = 0; i < 3; i++) defs.push({ name: 'tail' + i, parent: i ? 'tail' + (i - 1) : 'croup', pos: i ? [0, -0.05, -0.13] : [0, 0.05, -0.38] });
  const T = [['torso', 1]], G = [['croup', 1]], N = [['neck', 1]], H = [['head', 1]], J = [['jaw', 1]], mix = (p, q, k = 0.5) => [[p, 1 - k], [q, k]];
  const parts = [], ramp = (a, b, v) => smooth01((v - a) / (b - a));

  /* The trunk, cheeks to rump. Dark along the top and down behind the shoulder,
     grey and then tawny on the side, cream underneath and on the throat. */
  const trunk = [
    [0, Y + 0.215, 0.625, 0.086, 0.082, H], [0, Y + 0.200, 0.560, 0.118, 0.116, mix('head', 'neck', 0.4)], [0, Y + 0.155, 0.470, 0.134, 0.150, N], [0, Y + 0.085, 0.370, 0.146, 0.180, mix('neck', 'torso', 0.6)], [0, Y + 0.030, 0.250, 0.154, 0.200, T],
    [0, Y + 0.010, 0.110, 0.150, 0.192, T], [0, Y + 0.015, -0.040, 0.138, 0.168, mix('torso', 'croup', 0.3)], [0, Y + 0.025, -0.190, 0.130, 0.150, mix('torso', 'croup', 0.75)], [0, Y + 0.025, -0.330, 0.134, 0.152, G], [0, Y + 0.020, -0.450, 0.104, 0.122, G], [0, Y + 0.030, -0.540, 0.040, 0.050, G],
  ];
  const coat = (c, x, y, z, up, ahead, own, tip) => {
    const stripe = Math.exp(-((z - 0.17) ** 2) / 0.004) * 0.55 + Math.exp(-((z - 0.40) ** 2) / 0.003) * 0.35, light = Math.exp(-((z - 0.29) ** 2) / 0.003) * 0.45, h = up + (own - 0.5) * 0.55 + stripe - light;
    c.copy(CREAM).lerp(TAN, ramp(-0.85, -0.30, h)).lerp(SIDE, ramp(-0.35, 0.15, h)).lerp(BACK, ramp(0.25, 0.85, h));
    if (z > 0.50) c.lerp(up < 0.15 ? CREAM : SIDE, 0.65 * ramp(0.50, 0.58, z));
    return c.multiplyScalar(0.86 + own * 0.22 + tip * 0.10);
  };
  parts.push(pelt(trunk, coat));
  [[0.02, 0.17, 15, 0.30], [0.09, 0.26, 17, 0.26], [0.17, 0.34, 19, 0.18], [0.25, 0.42, 20, 0.12], [0.33, 0.50, 21, 0.09], [0.41, 0.58, 21, 0.09], [0.49, 0.66, 20, 0.09], [0.57, 0.74, 19, 0.10], [0.65, 0.82, 18, 0.10], [0.73, 0.90, 17, 0.10], [0.81, 0.97, 15, 0.10]]
    .forEach(([from, to, locks, lift], i) => parts.push(pelt(trunk, coat, { from, to, locks, lift, seed: i + 1 })));

  /* The head: a wide skull, a step down at the eyes, and a square muzzle. Rows
     of [z, middle, half across, up, down]. */
  const SKULL = [[0.500, 0.212, 0.060, 0.060, 0.060], [0.550, 0.222, 0.096, 0.080, 0.084], [0.600, 0.224, 0.102, 0.082, 0.082], [0.640, 0.218, 0.092, 0.074, 0.070], [0.675, 0.204, 0.068, 0.058, 0.050], [0.710, 0.193, 0.052, 0.045, 0.034], [0.755, 0.187, 0.046, 0.039, 0.028], [0.800, 0.182, 0.040, 0.035, 0.026], [0.828, 0.180, 0.030, 0.028, 0.022], [0.838, 0.180, 0.004, 0.004, 0.004]];
  const c1 = new THREE.Color();
  parts.push({ w: H, grid: { cols: 24, rows: 22, closed: true, at: (u, v) => {
    const f = v * (SKULL.length - 1), i = Math.min(SKULL.length - 2, Math.floor(f)), q = f - i, at = k => lerp(SKULL[i][k], SKULL[i + 1][k], q), a = u * Math.PI * 2, sx = Math.sin(a), up = -Math.cos(a), z = at(0);
    // squarer than round, muzzle most of all
    const e = lerp(1, 0.80, ramp(0.62, 0.70, z)), X = Math.sign(sx) * Math.pow(Math.abs(sx), e) * at(2), V = Math.sign(up) * Math.pow(Math.abs(up), e) * at(up > 0 ? 3 : 4), side = Math.abs(sx);
    // the brow stands up over the eyes, with a furrow between
    const brow = Math.exp(-((z - 0.645) ** 2) / 0.0006) * ramp(0.35, 0.75, up) * (0.010 * Math.min(1, side * 2.2) - 0.003);
    c1.copy(CREAM).lerp(SIDE, ramp(0.05, 0.45, up + (z < 0.66 ? 0 : 0.10)));
    if (z > 0.655) c1.lerp(TAN, 0.50 * ramp(0.25, 0.7, up) * ramp(0.655, 0.70, z));
    c1.lerp(BACK, ramp(0.70, 1, up) * lerp(0.62, 0.38, ramp(0.62, 0.70, z)));                 // a dark crown, and a line down to the nose
    c1.lerp(BACK, 0.65 * Math.exp(-((side - 0.80) ** 2) / 0.02) * Math.exp(-((z - 0.664) ** 2) / 0.0007) * ramp(0, 0.3, up));
    if (z > 0.67 && up < -0.45) c1.setHex(0x221a18);                                      // the lip
    return [X, Y + at(1) + V + brow, z, hex(c1)];
  } } });
  parts.push(
    along([[0, Y + 0.148, 0.610, 0.050, 0.030, hex(CREAM), J], [0, Y + 0.142, 0.680, 0.042, 0.019, hex(CREAM), J], [0, Y + 0.142, 0.750, 0.034, 0.015, hex(CREAM), J], [0, Y + 0.145, 0.795, 0.024, 0.011, hex(CREAM), J], [0, Y + 0.147, 0.810, 0.008, 0.005, hex(CREAM), J]], 12),
    along([[0, Y + 0.158, 0.650, 0.034, 0.005, 0x221a18, J], [0, Y + 0.155, 0.750, 0.032, 0.005, 0x221a18, J], [0, Y + 0.154, 0.798, 0.020, 0.004, 0x221a18, J]], 10),
    ball(0.018, 0x8a3a42, J, 0, Y + 0.160, 0.715, 1.0, 0.3, 2.6, 8),
    ball(0.0195, NOSE, H, 0, Y + 0.194, 0.828, 1.1, 0.85, 0.75, 10));
  const inner = hex(new THREE.Color().copy(CREAM).lerp(SIDE, 0.35)), rufous = hex(new THREE.Color().copy(TAN).lerp(BACK, 0.25)), PAW = hex(new THREE.Color().copy(CREAM).lerp(TAN, 0.45));
  for (const s of [-1, 1]) {
    // ears: short, thick with fur, round at the top, tipped a little out
    const ear = [[0.058, 0.272, 0.570, 0.044, 0.026], [0.066, 0.308, 0.572, 0.040, 0.019], [0.074, 0.340, 0.576, 0.028, 0.013], [0.079, 0.358, 0.579, 0.014, 0.008]];
    parts.push(along(ear.map(([x, y, z, rx, rz]) => [s * x, Y + y, z, rx, rz, rufous, H]), 12, { smooth: 3 }));
    parts.push(along(ear.slice(0, 4).map(([x, y, z, rx, rz]) => [s * (x + 0.002), Y + y - 0.004, z + rz * 0.72, rx * 0.66, rz * 0.45, inner, H]), 8));
    // amber, narrow, dark round the edge, with the brow drawn down toward the nose
    parts.push(ball(0.0170, 0x171210, H, s * 0.0615, Y + 0.2370, 0.6690, 1, 0.66, 0.85, 10), ball(0.0135, 0xe0a236, H, s * 0.0645, Y + 0.2375, 0.6735, 0.95, 0.66, 0.85, 10), ball(0.0060, 0x0b0908, H, s * 0.0672, Y + 0.2380, 0.6825, 0.9, 1, 0.6, 8));
    parts.push(along([[s * 0.036, Y + 0.2400, 0.694, 0.003, 0.003, hex(BACK), H], [s * 0.054, Y + 0.2495, 0.679, 0.009, 0.007, hex(BACK), H], [s * 0.076, Y + 0.2550, 0.656, 0.009, 0.008, hex(SIDE), H], [s * 0.092, Y + 0.2480, 0.630, 0.003, 0.003, hex(SIDE), H]], 7));
    parts.push(spike(0.0075, 0.034, 0xece4d0, H, s * 0.026, Y + 0.146, 0.788, Math.PI, 0, 6), spike(0.0065, 0.028, 0xece4d0, J, s * 0.021, Y + 0.168, 0.782, 0, 0, 6));
    for (let i = 0; i < 3; i++) parts.push(spike(0.006, 0.016, 0xe0d6c0, H, s * (0.037 + i * 0.003), Y + 0.153, 0.755 - i * 0.022, Math.PI, 0, 4));
  }

  // the brush
  const tw = i => [['tail' + i, 1]], brush = [[0, Y + 0.075, -0.47, 0.040, 0.044, G], [0, Y + 0.055, -0.54, 0.060, 0.064, tw(0)], [0, Y + 0.020, -0.63, 0.078, 0.082, mix('tail0', 'tail1')], [0, Y - 0.020, -0.73, 0.084, 0.088, tw(1)], [0, Y - 0.065, -0.84, 0.072, 0.074, tw(2)], [0, Y - 0.105, -0.93, 0.040, 0.042, tw(2)], [0, Y - 0.135, -1.00, 0.004, 0.004, tw(2)]];
  const bushy = (c, x, y, z, up, ahead, own, tip) => c.copy(TAN).lerp(CREAM, ramp(0.1, 0.9, -up) * 0.6).lerp(BACK, ramp(0.1, 0.9, up + (own - 0.5) * 0.7) * 0.75).lerp(BACK, ramp(-0.82, -0.91, z)).multiplyScalar(0.86 + own * 0.24 + tip * 0.08);
  parts.push(pelt(brush, bushy, { cols: 10 }));
  [[0.04, 0.32], [0.18, 0.47], [0.33, 0.62], [0.48, 0.78], [0.62, 0.94]].forEach(([from, to], i) => parts.push(pelt(brush, bushy, { from, to, locks: 11, lift: 0.14, seed: i + 40 })));

  const legs = [];
  [[-1, 1], [1, 1], [-1, 0], [1, 0]].forEach(([sx, front], i) => {
    const upper = front ? 0.27 : 0.29, lowerLen = front ? 0.27 : 0.30, x = sx * (front ? 0.096 : 0.098), y = front ? 0.585 : 0.60, z = front ? 0.27 : -0.33;
    const [A, B, C] = ['leg' + i, 'low' + i, 'foot' + i], up = [[A, 1]], lo = [[B, 1]], ft = [[C, 1]], k = [[A, 0.5], [B, 0.5]], own = front ? 'torso' : 'croup';
    defs.push({ name: A, parent: 'base', pos: [x, y, z] }, { name: B, parent: A, pos: [0, -upper, 0] }, { name: C, parent: B, pos: [0, -lowerLen, 0] });
    const kn = y - upper, F = kn - lowerLen;
    const limb = front ? [
      [x * 0.70, y + 0.12, z - 0.01, 0.040, 0.060, [[own, 1]]], [x * 0.92, y + 0.03, z, 0.062, 0.092, [[own, 0.4], [A, 0.6]]], [x, y - 0.07, z, 0.062, 0.086, up], [x, y - 0.17, z, 0.048, 0.060, up], [x, kn, z, 0.036, 0.042, k],
      [x, kn - 0.12, z, 0.030, 0.034, lo], [x, F + 0.03, z, 0.031, 0.034, [[B, 0.7], [C, 0.3]]], [x, F - 0.02, z + 0.008, 0.035, 0.036, ft],
    ] : [
      [x * 0.70, y + 0.10, z + 0.01, 0.045, 0.080, [[own, 1]]], [x * 0.92, y + 0.01, z + 0.01, 0.068, 0.124, [[own, 0.4], [A, 0.6]]], [x, y - 0.09, z + 0.008, 0.066, 0.116, up], [x, y - 0.19, z, 0.050, 0.078, up], [x, kn, z - 0.006, 0.035, 0.048, k],
      [x, kn - 0.11, z, 0.028, 0.034, lo], [x, F + 0.03, z, 0.030, 0.034, [[B, 0.7], [C, 0.3]]], [x, F - 0.02, z + 0.008, 0.034, 0.036, ft],
    ];
    const dun = (c, X, H1, Z, u, ahead, own1, tip, across) => {
      const out = across * sx, high = ramp(kn - 0.05, y + 0.02, H1);
      c.copy(CREAM).lerp(TAN, ramp(-0.5, 0.5, out + ahead * 0.35) * (0.55 + 0.35 * high)).lerp(SIDE, ramp(0, 0.8, out) * high * 0.75);
      if (front) c.lerp(BACK, 0.40 * ramp(0.86, 1, ahead) * (1 - Math.abs(H1 - kn) * 5 > 0 ? 1 - Math.abs(H1 - kn) * 5 : 0));       // the dark bar down a foreleg
      return c.multiplyScalar(0.86 + own1 * 0.22 + tip * 0.08);
    };
    parts.push(pelt(limb, dun, { cols: 12, steps: 14 }));
    [[0.02, 0.30], [0.14, 0.42], [0.26, 0.54], [0.38, 0.66]].forEach(([from, to], j) => parts.push(pelt(limb, dun, { from, to, locks: 10, lift: front ? 0.10 : 0.12, seed: 60 + i * 5 + j })));
    // big feet: a pad and four toes
    parts.push(along([[x, F - 0.016, z - 0.030, 0.022, 0.018, PAW, ft], [x, F - 0.018, z + 0.012, 0.042, 0.029, PAW, ft], [x, F - 0.025, z + 0.050, 0.042, 0.021, PAW, ft], [x, F - 0.030, z + 0.070, 0.028, 0.013, PAW, ft]], 12));
    for (const q of [-1.5, -0.5, 0.5, 1.5]) parts.push(ball(0.0145, PAW, ft, x + q * 0.019, F - 0.029, z + 0.074 - Math.abs(q) * 0.010, 0.9, 0.85, 1.35, 7), spike(0.0055, 0.022, NOSE, ft, x + q * 0.020, F - 0.034, z + 0.098 - Math.abs(q) * 0.010, 1.85, 0, 5));
    legs.push({ A, B, C, front, upper, lowerLen, sole: F + upper + lowerLen - y + 0.045 });
  });
  const { root, body, b } = beast(defs, parts, 0x14110e);
  root.userData = {
    skinned: true, wolf: true, body, torso: b.torso, croup: b.croup, neck: b.neck, head: b.head, jaw: b.jaw,
    legs: legs.map(l => ({ ...l, leg: b[l.A], lower: b[l.B], foot: b[l.C] })), tail: [0, 1, 2].map(i => b['tail' + i]), seed: Math.random() * 20, height: 0.95,
  };
  return root;
}

export function makeNightwing(tier = 0) {
  const FUR = 0x4a3a58, SKIN = 0x5c3f56, DARK = 0x2a2034;
  const defs = [{ name: 'mid', parent: 'base', pos: [0, 0, 0] }, { name: 'head', parent: 'mid', pos: [0, 0.05, 0.12] }];
  for (const [k, s] of [['L', -1], ['R', 1]]) defs.push({ name: 'wing' + k, parent: 'mid', pos: [s * 0.08, 0.04, 0.02] }, { name: 'tip' + k, parent: 'wing' + k, pos: [s * 0.30, 0, 0] });
  const M = [['mid', 1]], H = [['head', 1]];
  const parts = [
    along([[0, 0, -0.26, 0.01, 0.01, DARK, M], [0, 0, -0.18, 0.06, 0.055, DARK, M], [0, 0.01, -0.02, 0.115, 0.115, FUR, M], [0, 0.03, 0.10, 0.09, 0.09, FUR, M], [0, 0.05, 0.15, 0.05, 0.05, FUR, M]], 12, { smooth: 3 }),
    along([[0, 0.055, 0.11, 0.05, 0.05, FUR, H], [0, 0.065, 0.18, 0.088, 0.080, FUR, H], [0, 0.050, 0.25, 0.050, 0.044, SKIN, H], [0, 0.040, 0.29, 0.022, 0.020, DARK, H]], 12, { smooth: 3 }),
  ];
  for (const s of [-1, 1]) {
    parts.push(along([[s * 0.045, 0.11, 0.16, 0.034, 0.014, FUR, H], [s * 0.072, 0.20, 0.15, 0.032, 0.010, SKIN, H], [s * 0.088, 0.275, 0.14, 0.003, 0.003, SKIN, H]], 7));
    parts.push(ball(0.017, 0xff6a3a, H, s * 0.046, 0.080, 0.235, 1, 1, 0.7, 7));
    // a wing: finger bones along the front, skin hung back from them and scalloped
    const k = s < 0 ? 'L' : 'R', w = t => t < 0.42 ? [['wing' + k, 1]] : t < 0.5 ? [['wing' + k, 0.5], ['tip' + k, 0.5]] : [['tip' + k, 1]];
    parts.push(along([0, 0.2, 0.42, 0.7, 1].map(t => [s * (0.06 + t * 0.66), 0.04, 0.06 + Math.sin(t * Math.PI * 0.8) * 0.06 - t * t * 0.12, 0.016 * (1 - t * 0.8), 0.014 * (1 - t * 0.8), DARK, w(t)]), 6, { across: [0, 0, 1] }));
    for (const [from, to] of [[0, 0.42], [0.42, 1]]) parts.push({
      w: w((from + to) / 2), grid: { cols: 5, rows: 3, closed: false, at: (u, v) => {
        const t = lerp(from, to, s > 0 ? 1 - u : u), z = 0.06 + Math.sin(t * Math.PI * 0.8) * 0.06 - t * t * 0.12;
        const deep = (0.27 * (1 - t * 0.75) + 0.02) * (1 - 0.22 * Math.abs(Math.sin(t * Math.PI * 3)));
        return [s * (0.06 + t * 0.66), 0.04 - Math.sin(v * Math.PI) * 0.02, z - deep * v, v > 0.8 ? DARK : SKIN];
      } },
    });
  }
  const { root, body, b } = beast(defs, parts, 0x120c18, bodyMaterial({ side: THREE.DoubleSide }));
  root.userData = { skinned: true, body, head: b.head, wingL: b.wingL, wingR: b.wingR, tipL: b.tipL, tipR: b.tipR, seed: Math.random() * 20, height: 0.4 };
  return root;
}

/* What the Commonwealth is careful of when the corn is in: a harvest figure
   that has got down off its stake. A flour sack for a face, somebody's old
   smock and trousers, and straw wherever there ought to be skin. The stick is
   still through its sleeves. */
export function makeShamble(tier = 0) {
  const SMOCK = [0xa8946a, 0x9a8a68, 0xb09c74, 0x948460][tier % 4], STRAW = [0xa88c52, 0x8a7040, 0xb8a06a, 0x6e5a34], SACK = 0xa3906c, DARK = 0x2a2118, STITCH = 0x3a2c1e;
  const PLAID = [[0x8a3a2c, 0x5a2620], [0x4a5f72, 0x33424f], [0x6a6a38, 0x484a28], [0x7a4a2a, 0x543420]][tier % 4], PATCH = [0x5f6a74, 0x8a4a34, 0x6e7048];
  const o = {
    ...FOLK_FRAME, head: 'none', waist: 0.196, chest: 0.198, legR: 0.082, height: 1.66,
    skinTone: STRAW[1], pants: [0x3e4a5a, 0x5a4634, 0x4a4a4a, 0x46523e][tier % 4], belt: 0xcdb27a, boot: STRAW[3], sleeve: SMOCK, cuff: STRAW[1], trim: SACK,
  };
  const rig = enemyBody(SMOCK, { ...o, extra: y => {
      const H = [['head', 1]], at = y.yHead, hr = y.hr, out = []; let n = tier * 50;
      const tuft = (x, h, z, w, many, wide, len, down) => {
        for (let i = 0; i < many; i++) {
          const a = i / many * Math.PI * 2 + hash(++n) * 0.6, l = len * (0.65 + hash(++n) * 0.7), tip = 0.35 + hash(++n) * 0.5, up = down ? -1 : 1;
          out.push(along([[x + Math.sin(a) * wide, h, z + Math.cos(a) * wide, 0.011, 0.011, STRAW[i % 4], w], [x + Math.sin(a) * (wide + l * tip), h + up * l, z + Math.cos(a) * (wide + l * tip), 0.004, 0.004, STRAW[(i + 1) % 4], w]], 4, { is: 'straw', smooth: 1, capLift: 0 }));
        }
      };
      // the sack, tied at the neck, fuller on one side
      out.push(along([[0, at - hr * 1.35, 0.004, hr * 0.62, hr * 0.60, SACK, H], [0, at - hr * 1.05, 0.006, hr * 0.50, hr * 0.50, 0x6a5436, H], [0.004, at - hr * 0.70, 0.012, hr * 0.86, hr * 0.86, SACK, H], [0.010, at - hr * 0.05, 0.012, hr * 1.06, hr * 1.02, SACK, H],
        [0.004, at + hr * 0.55, 0, hr * 0.94, hr * 0.92, SACK, H], [0, at + hr * 1.0, -0.006, hr * 0.50, hr * 0.50, SACK, H]], 16, { across: [1, 0, 0] }));
      // two holes and a seam: whoever made it did not think it would be looking
      for (const s of [-1, 1]) out.push(ball(hr * 0.21, DARK, H, s * hr * 0.40 + 0.006, at + hr * (0.12 + s * 0.05), hr * 0.93, 1, s < 0 ? 1.25 : 0.95, 0.42, 10));
      out.push(along([-0.5, -0.25, 0, 0.25, 0.5].map(t => [t * hr + 0.006, at - hr * (0.42 - t * t * 0.45), hr * (1.02 - t * t * 0.62), 0.007, 0.007, STITCH, H]), 5));
      for (let i = -2; i <= 2; i++) { const t = i * 0.21; out.push(along([[t * hr + 0.006, at - hr * (0.32 - t * t * 0.4), hr * (1.05 - t * t * 0.55), 0.005, 0.005, STITCH, H], [t * hr + 0.006, at - hr * (0.52 - t * t * 0.4), hr * (0.99 - t * t * 0.55), 0.005, 0.005, STITCH, H]], 4, { smooth: 1 })); }
      // a straw hat that has been rained on
      out.push({ is: 'hat', w: H, grid: { cols: 26, rows: 9, closed: true, at: (u, v) => {
        const a = -u * Math.PI * 2, r = [0.02, 0.62, 0.86, 0.98, 1.02, 1.30, 1.66, 1.98, 1.90, 1.0], q = v * 9, i = Math.min(8, Math.floor(q)), k = lerp(r[i], r[i + 1], q - i);
        const hh = [1.50, 1.48, 1.36, 0.98, 0.80, 0.79, 0.75, 0.68, 0.65, 0.73], sag = Math.max(0, k - 1) * (Math.sin(a * 2 + 1) * 0.16 + Math.sin(a * 5) * 0.05);
        return [Math.sin(a) * k * hr, at + (lerp(hh[i], hh[i + 1], q - i) - sag) * hr, Math.cos(a) * k * hr, i === 3 ? 0x5a4a36 : STRAW[(Math.floor(u * 26) + i) % 2 ? 0 : 1]];
      } } });
      tuft(0, at - hr * 1.15, 0, [['neck', 0.5], ['chest', 0.5]], 14, 0.055, 0.11, true);
      for (const s of [-1, 1]) {
        const k = s < 0 ? 'L' : 'R', x = s * FOLK_FRAME.shoulderX;
        tuft(x, y.yHand + 0.03, 0, [['hand' + k, 1]], 13, 0.024, 0.20, true);
        tuft(s * FOLK_FRAME.stance, 0.20, 0, [['knee' + k, 1]], 10, 0.055, 0.10, true);
      }
      // a dead man's waistcoat, checked, too small to meet over the stuffing and in rags along the bottom
      for (const s of [-1, 1]) out.push(...lined(13, 10, (u, v, up) => onTrunk(o, y, s > 0 ? lerp(0.42, Math.PI, u) : lerp(-Math.PI, -0.42, u), lerp(0.90, 0.10 - 0.05 * Math.sin(u * 17 + s) - 0.03 * Math.sin(u * 31), v), 0.014 + up),
        (u, v) => (Math.floor(u * 6.5) + Math.floor(v * 5)) % 2 ? PLAID[0] : PLAID[1]));
      // sacking sewn up the front, and straw coming out between the stitches
      for (let i = 0; i < 5; i++) { const at = (phi, k) => { const q = onTrunk(o, y, phi, k, 0.007); return [...q.p, 0.006, 0.006, STITCH, q.w]; }; out.push(along([at(-0.11, 0.80 - i * 0.12), at(0.11, 0.76 - i * 0.12)], 4, { smooth: 1 })); }
      tuft(0.02, y.yHips + o.torso * 0.42, 0.150, [['spine', 0.85], ['chest', 0.15]], 9, 0.014, 0.10, true);
      tuft(-0.03, y.yHips + o.torso * 0.68, 0.150, [['chest', 0.7], ['spine', 0.3]], 6, 0.010, 0.07, true);
      // a red rag round the neck, knotted at one side
      out.push(along(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI * 2; return [Math.sin(a) * 0.098, y.yNeck + 0.006 - Math.cos(a) * 0.016, Math.cos(a) * 0.098 + 0.004, 0.017, 0.022, PLAID[0], [['chest', 0.7], ['neck', 0.3]]]; }), 7, { across: [0, 1, 0] }));
      for (const [s, k, c, h] of [[-1, 'hipL', PATCH[tier % 3], 0.13], [1, 'kneeR', PATCH[(tier + 1) % 3], -0.10]]) out.push({ is: 'patch', ...ball(0.055, c, [[k, 1]], s * o.stance, y.yHips - o.thigh + h, 0.058, 1, 1.15, 0.5, 8) });
      return out;
    },
  });
  Object.assign(rig.userData, { odd: 'straw', loose: 1.7, hunch: 0.02 });
  return rig;
}

/* What Vintas is afraid of: a draug, one of the dead who would not stay in the
   barrow. Whole, the colour of a drowned man, with the hair and beard still
   growing, in what he was buried in, with the sword he was buried with. */
export function makeDraug(tier = 0) {
  const SKIN = [0x7f93a0, 0x74898c, 0x8a8f9c][tier % 3], GOLD = 0xb08d3c, CLOAK = [0x4a2026, 0x2a3048, 0x3a2a40][tier % 3], TEAR = [0x34171b, 0x1c2032, 0x281c2c][tier % 3];
  // mail gone green in the ground, and rust where it was iron
  const MAIL = 0x4c5a52, MAIL_LT = 0x74867a, RUST = 0x7a4a30, WRAP = 0x9a927a, WRAP_DK = 0x6e6856;
  const o = {
    ...FOLK_FRAME, hipY: 0.86, torso: 0.55, thigh: 0.43, shin: 0.385, waist: 0.176, chest: 0.215, shoulderX: 0.205, armR: 0.070, legR: 0.092, height: 1.84, skirt: 0.66,
    weapon: 'sword', skinTone: SKIN, eyeWhite: 0xdff2ff, eyeIris: 0xc4e6ff, pants: WRAP_DK, boot: 0x3a342c, belt: 0x3c2c1c, sleeve: SKIN, cuff: SKIN, trim: MAIL,
    hair: 0xb9bcae, hairStyle: 'long', beard: 0xa9ac9e, beardLong: true, stern: 1, aged: 1, browColor: 0x9a9d90, stains: [0x4c5a60, 0x5d6e76, 0x3c474c],
  };
  const ring = (u, v, wide, high) => { const q = Math.floor(u * wide), r = Math.floor(v * high), h = hash(q * 3.1 + r * 17 + tier); return h > 0.94 ? RUST : h > 0.62 ? MAIL_LT : h > 0.3 ? MAIL : 0x38443e; };
  const rig = enemyBody(MAIL, { ...o, extra: y => {
    const out = [];
    // the mail, coat and skirt, ring by ring
    out.push(worn(40, 20, (u, v) => onTrunk(o, y, (1 - 2 * u) * Math.PI, lerp(0.92, 0.16, v), 0.010), (u, v) => ring(u, v, 40, 20)));
    out.push(...lined(40, 12, (u, v, up) => onSkirt(o, y, (1 - 2 * u) * Math.PI, v, 0.012 + up, o.torso * (o.skirt + 0.05 * Math.sin(u * 40) * v)), (u, v) => ring(u, v, 40, 12)));
    // the neck ring and the arm rings of somebody who mattered
    out.push(along(Array.from({ length: 13 }, (_, i) => { const a = -2.5 + i / 12 * 5; return [Math.sin(a) * 0.098, y.yNeck - 0.018 - Math.cos(a) * 0.030, Math.cos(a) * 0.102 + 0.004, 0.012, 0.012, GOLD, [['chest', 0.7], ['neck', 0.3]]]; }), 7, { across: [0, 1, 0] }));
    for (const s of [-1, 1]) {
      const k = s < 0 ? 'L' : 'R', low = [['elbow' + k, 1]], r = o.armR * 0.84, shin = [['knee' + k, 1]];
      out.push(along(Array.from({ length: 9 }, (_, i) => { const a = i / 8 * Math.PI * 2; return [s * o.shoulderX * 0.985 + Math.sin(a) * r, y.yHand + 0.085, Math.cos(a) * r, 0.010, 0.014, GOLD, low]; }), 6, { across: [0, 1, 0] }));
      // grave wrappings from the knee down, wound and slipping
      const rings = []; for (let i = 0; i <= 12; i++) rings.push({ y: lerp(y.yHips - o.thigh - 0.06, 0.13, i / 12), sx: s * o.stance, sz: -0.006, rx: 0.087 - i * 0.0016 + (i % 2) * 0.006, rz: 0.090 - i * 0.0016 + (i % 2) * 0.006, c: i % 2 ? WRAP : WRAP_DK, w: shin });
      out.push({ radial: 10, smooth: 1, capTop: false, capBottom: false, rings });
      out.push(ball(0.034, GOLD, [['chest', 1]], s * 0.125, y.yShoulder + 0.010, 0.135, 1, 1, 0.45, 10));       // what pins the cloak
    }
    // what is left of a lord's cloak: down his back to the calf, and in ribbons there
    out.push(...lined(22, 16, (u, v, up) => {
      up *= Math.min(1, 6 * Math.min(u, 1 - u, 1 - v));      // the two sides meet at the edge
      const a = lerp(-2.05, 2.05, u), rag = 0.10 * Math.sin(u * 23 + tier) + 0.07 * Math.sin(u * 41 + 2), h = lerp(y.yShoulder + 0.055, 0.34 + rag, v), over = Math.sin(Math.min(1, v * 4.5) * Math.PI / 2), wave = 0.018 * Math.sin(u * 19) * v;
      const x = Math.sin(a) * (lerp(0.115, o.shoulderX + o.armR * 1.30, over) - 0.02 * v + up), z = -Math.cos(a) * (lerp(0.105, 0.225 + 0.10 * v, over) + wave + up) - 0.012, k = smooth01((v - 0.25) / 0.6) * 0.55;
      return { p: [x, h, z], w: [['chest', 1 - smooth01((v - 0.12) / 0.4)], ['hips', smooth01((v - 0.12) / 0.4) * (1 - k)], [a > 0 ? 'hipR' : 'hipL', smooth01((v - 0.12) / 0.4) * k]].filter(e => e[1] > 0) };
    }, (u, v) => v > 0.93 || hash(Math.floor(u * 22) * 7 + Math.floor(v * 9)) > 0.86 ? TEAR : CLOAK).map(p => ({ is: 'worn', ...p })));
    return out;
  } });
  Object.assign(rig.userData, { odd: 'draug', loose: 0.7, hunch: 0.20 });
  return rig;
}

/* What Atur is afraid of: something looking out of a man who is not at home. He
   is dressed as he was the morning it found him. His eyes are black from edge
   to edge, his fingers too, and he is smiling about it. */
export function makeTaken(tier = 0) {
  const SKIN = 0xcdbfb2, LINEN = 0xddd8ca, MUD = 0x6a5a44, WET = 0x3a2624, way = tier % 3;
  const o = {
    ...FOLK_FRAME, height: 1.64, skinTone: SKIN, eyeWhite: 0x060507, eyeIris: 0x060507, hair: HAIRS[tier % HAIRS.length], hairStyle: tier % 2 ? 'long' : 'short', angry: 0.75, stains: [0x5a4c4e, 0x2c2428, 0x141014, 0x100c10, 0x100c10, 0x100c10],
    ...[ // out of his bed, off to be married, or halfway through a sermon
      { skirt: 1.06, pants: SKIN, boot: SKIN, belt: LINEN, sleeve: LINEN, cuff: LINEN, trim: LINEN },
      { waist: 0.150, pants: 0x2c2a30, boot: 0x1e1a18, belt: 0x1e1a18, sleeve: LINEN, cuff: 0xf0ece0, trim: 0xf0ece0 },
      { robe: 0.12, pants: 0x5c5a58, boot: 0x3a2e24, belt: 0x8a7a50, sleeve: 0x6e6c6a, cuff: 0x5c5a58, trim: 0x45444a },
    ][way],
  };
  const rig = enemyBody([LINEN, LINEN, 0x6e6c6a][way], { ...o, extra: y => {
    const out = [], drop = o.torso * (o.skirt || 0);
    if (way === 0) {
      // the hem has been through a field, and the front has been worse
      out.push(worn(30, 4, (u, v) => onSkirt(o, y, (1 - 2 * u) * Math.PI, lerp(0.74 + 0.10 * Math.sin(u * 29), 0.985, v), 0.008, drop), (u, v) => v > 0.4 ? MUD : 0x9c8f78));
      for (const [phi, top, low, wide] of [[0.04, 0.93, 0.44, 0.20], [-0.16, 0.92, 0.62, 0.11], [0.24, 0.91, 0.55, 0.10], [0.11, 0.50, 0.24, 0.05]]) out.push(worn(5, 9, (u, v) => onTrunk(o, y, phi + (1 - 2 * u) * wide * Math.sqrt(Math.max(0.02, 1 - v * v)) * (1 + 0.25 * Math.sin(v * 9 + phi * 20)), lerp(top, low, v), 0.007 + wide * 0.004), (u, v) => v > 0.7 || u < 0.1 || u > 0.9 ? 0x6e4a44 : WET));
    } else if (way === 1) {
      // a good waistcoat, done up on the wrong buttons, and a flower in it
      for (const s of [-1, 1]) out.push(...lined(12, 9, (u, v, up) => onTrunk(o, y, s > 0 ? lerp(0.04, Math.PI, u) : lerp(-Math.PI, -0.04, u), lerp(0.60 + 0.30 * Math.min(1, (s > 0 ? u : 1 - u) * 3.2), 0.02 + (s > 0 ? 0.05 : 0), v), 0.012 + up), (u, v) => v > 0.92 ? 0x3a1420 : 0x5e2032));
      for (let i = 0; i < 4; i++) { const q = onTrunk(o, y, 0.10 - i * 0.05, 0.52 - i * 0.13, 0.020); out.push(ball(0.011, 0xd8c070, q.w, ...q.p, 1, 1, 0.6, 7)); }
      const f = onTrunk(o, y, 0.62, 0.74, 0.026); out.push(ball(0.026, 0xe8e2d0, f.w, ...f.p, 1, 1, 0.5, 8), ball(0.011, 0xc89a30, f.w, f.p[0] + 0.004, f.p[1], f.p[2] + 0.014, 1, 1, 0.6, 6));
    } else {
      // the wheel is still round his neck. It is upside down, if a wheel can be
      const at = (phi, k) => { const q = onTrunk(o, y, phi, k, 0.012); return [...q.p, 0.006, 0.006, 0x3a3a40, q.w]; };
      for (const s of [-1, 1]) out.push(along([at(s * 0.9, 0.93), at(s * 0.45, 0.80), at(s * 0.16, 0.66)], 5));
      const c = onTrunk(o, y, 0, 0.58, 0.026), turn = i => { const a = i / 16 * Math.PI * 2; return [c.p[0] + Math.sin(a) * 0.050, c.p[1] + Math.cos(a) * 0.050, c.p[2], 0.009, 0.009, 0x55555c, c.w]; };
      out.push(along(Array.from({ length: 17 }, (_, i) => turn(i)), 6, { across: [0, 0, 1] }));
      for (let i = 0; i < 3; i++) out.push(along([turn(i * 8 / 3), turn(i * 8 / 3 + 8)], 5));
    }
    return out;
  } });
  Object.assign(rig.userData, { odd: 'taken', loose: 1.4, hunch: 0.05 });
  return rig;
}

/* A sweet-eater, Dockside in Tarbean: denner resin, and nothing left to sell.
   Thin as a rake in a coat that was cut for somebody else, barefoot, a blanket
   for a shawl, and teeth as white as a plate, which is how you know. */
export function makeSweetEater(tier = 0) {
  const COAT = [0x57502f, 0x54483a, 0x3f4a44, 0x5e4630][tier % 4], SKIN = [0xd6c2a8, 0xb89878, 0xdccab4, 0x98765a][tier % 4], RUG = [[0x7a6a58, 0x5a3a30], [0x6a7068, 0x3a4a5a], [0x8a7a5a, 0x5a5a38]][tier % 3], PATCH = [0x7a6a4c, 0x4e5458, 0x6a4a3c];
  const o = {
    ...FOLK_FRAME, waist: 0.122, chest: 0.150, shoulderX: 0.158, armR: 0.043, legR: 0.060, neckR: 0.044, height: 1.62, skirt: 0.58, faceWide: 0.88, faceLong: 1.05, aged: 0.8,
    skinTone: SKIN, eyeIris: 0x1a1614, eyeWhite: 0xeadfd0, pants: 0x4a4438, boot: SKIN, belt: 0x8a7a58, trim: 0x3a342a, sleeve: SKIN, cuff: SKIN, hair: HAIRS[(tier + 1) % HAIRS.length], hairStyle: tier % 3 === 1 ? 'balding' : 'long',
  };
  const rig = enemyBody(COAT, { ...o, extra: y => {
    const out = [], hr = y.hr, H = [['head', 1]], drop = o.torso * o.skirt;
    // the teeth
    const skin = onFace(o, y), grin = (h, up, r, c) => along([-0.26, -0.13, 0, 0.13, 0.26].map(a => { const at = h + a * a * 0.45, q = skin(a, at, up); return [q[0], q[1] + (at - 0.2) * (o.faceLong - 1) * hr, q[2], r * hr * (1 - Math.abs(a) * 1.6), 0.030 * hr, c, H]; }), 7, { across: [0, 1, 0] });
    out.push(grin(-0.668, 0.006, 0.082, 0x3a1a18), grin(-0.660, 0.026, 0.050, 0xffffff));
    // patches, and a hem that has given up
    for (const [phi, t, k] of [[0.7, 0.35, 0], [-0.5, 0.62, 1], [2.2, 0.45, 2], [-2.3, 0.7, 0]]) out.push(worn(4, 4, (u, v) => onSkirt(o, y, phi + (1 - 2 * u) * 0.26, Math.min(0.95, t + (v - 0.5) * 0.28), 0.012 + 0.050 * t, drop), () => PATCH[(k + tier) % 3]));
    // the coat has no buttons left: shirt down the front of it, and breeches
    out.push(worn(2, 8, (u, v) => onSkirt(o, y, (1 - 2 * u) * lerp(0.10, 0.34, v), lerp(0.12, 1, v), 0.010, drop), () => 0x2e2a22), worn(2, 8, (u, v) => onTrunk(o, y, (1 - 2 * u) * lerp(0.42, 0.14, v), lerp(0.92, 0.14, v), 0.008), () => 0x9a8f78));
    // the blanket: round his shoulders and held shut at the front, striped once
    out.push(...lined(26, 10, (u, v, up) => {
      const a = (1 - 2 * u) * (Math.PI - 0.10), a1 = a + Math.PI, low = 0.52 + 0.24 * (0.5 - 0.5 * Math.cos(a)) + 0.03 * Math.sin(u * 37), h = lerp(1.03, 1 - low, v), over = Math.sin(Math.min(1, v * 2.4) * Math.PI / 2);
      const side = smooth01((Math.abs(Math.sin(a1)) - 0.35) / 0.5) * smooth01((v - 0.08) / 0.35) * 0.92;      // what lies on an arm goes with it
      const x = Math.sin(a1) * (lerp(0.070, o.shoulderX + o.armR * 2.05, over) + 0.012 * Math.sin(u * 44) * v + up), z = Math.cos(a1) * (lerp(0.072, o.chest * 1.02 + 0.01, over) + 0.012 * Math.sin(u * 31) * v + up);
      return { p: [x, y.yHips + o.torso * h - 0.012, z], w: v < 0.12 ? [['chest', 0.8], ['neck', 0.2]] : [['chest', 1 - side], [x < 0 ? 'shoulderL' : 'shoulderR', side]].filter(e => e[1] > 0) };
    }, (u, v) => Math.abs(v - 0.62) < 0.07 || v > 0.94 ? RUG[1] : RUG[0]).map(p => ({ is: 'worn', ...p })));
    return out;
  } });
  Object.assign(rig.userData, { odd: 'eater', loose: 0.9, hunch: 0.26 });
  return rig;
}

export function makeSympathist(tier = 0, who = nextFace()) {
  // a man in a scholar's robe working a binding: the heat comes off a wax
  // taper, and the hand he points with is the dangerous one
  const ROBES = [0x3a4152, 0x4a3c50, 0x3e4a42, 0x4e4434];
  const c = ROBES[tier % 4];
  const rig = enemyBody(c, {
    ...FOLK_FRAME, hipY: 0.86, torso: 0.52, thigh: 0.42, shin: 0.38, height: 1.8,
    robe: true, hood: new THREE.Color(c).multiplyScalar(0.85).getHex(), ...looks(who, 'scholar', { old: 0.35 + (who % 3) * 0.3 }), eyeIris: 0x9a5a20, stern: 0.6,
    belt: 0x8a6f45, trim: 0xb09a6a,
  });
  const u = rig.userData;
  const wand = new THREE.Group();
  inHand(u, 'R', wand);
  const taper = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.24, 10), toon(0xe8e0cc));
  taper.position.y = -0.08;
  wand.add(taper);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffb44a }));
  orb.position.y = -0.24;
  orb.userData.noOutline = true;
  wand.add(orb);
  Object.assign(u, { wand, orb, float: true });
  return rig;
}

/** Whoever is standing where the world has gone wrong. Hooded in grey, or with
    `which` 1 bareheaded, with white hair and eyes that are black all through. */
export function makeWatcher(which = 0) {
  const c = which ? 0x23262c : 0x2b2a30;
  return enemyBody(c, {
    ...FOLK_FRAME, hipY: 0.90, torso: 0.54, thigh: 0.44, shin: 0.40, height: 1.88, robe: true, hood: which ? 0 : 0x1d1c22,
    skinTone: which ? 0xe6dcd2 : 0x8f867c, faceWide: 0.93, faceLong: 1.04, stern: which ? 0.4 : 0, face: { cheek: 1.2, hollow: 0.9, chin: 0.5, chinWide: -0.4, noseWide: -0.6, noseLong: 0.4, lips: -0.6, browHigh: 0.2, flush: 0, weather: 0 }, eyeIris: 0x050506, eyeWhite: which ? 0x050506 : undefined, hair: which ? 0xf2f2ee : 0x1a1816, hairStyle: which ? 'long' : 'short',
    belt: 0x17161a, trim: 0x3a3840,
  });
}

/* The man under the great oak: bright mail to the knee, a coif, white hair and
   black eyes. The second book describes him from a long way off, in the rain. */
export function makeCaptain() {
  const MAIL = 0xa9b2be, DARK = 0x7a8390;
  return enemyBody(MAIL, {
    ...FOLK_FRAME, hipY: 0.92, torso: 0.55, thigh: 0.45, shin: 0.41, chest: 0.21, shoulderX: 0.198, armR: 0.066, height: 1.92, skirt: 0.52,
    weapon: 'sword', hood: DARK, sleeve: MAIL, cuff: DARK, trim: DARK, belt: 0x2a2a30, pants: 0x3a3a42, boot: 0x1e1c1c,
    skinTone: 0xe6dcd2, faceWide: 0.93, faceLong: 1.03, stern: 0.5, face: { cheek: 1.2, hollow: 0.8, jaw: 0.3, chin: 0.6, noseWide: -0.6, hook: 0.3, lips: -0.3, smirk: 0.8, flush: 0, weather: 0 }, eyeIris: 0x050506, eyeWhite: 0x050506, hair: 0xf2f2ee, hairStyle: 'long',
  });
}

/* Leathers somebody has slept in for a year: a jerkin laced up the front over a
   dirty shirt, split skirts, caps on the shoulders and guards on the forearms,
   rubbed pale where they rub and black where they are never dry. */
const stain = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y), u = smooth01(x - i), v = smooth01(y - j), g = (p, q) => hash(p * 7.3 + q * 57.1);
  return lerp(lerp(g(i, j), g(i + 1, j), u), lerp(g(i, j + 1), g(i + 1, j + 1), u), v);
};
function leathers(HIDE) {
  const RUBBED = new THREE.Color(HIDE).lerp(new THREE.Color(0xb08a5c), 0.55), DARK = new THREE.Color(HIDE).multiplyScalar(0.42), STRAP = 0x2c1f16, LACE = 0xb59b72, SHIRT = 0x9b8f76, c = new THREE.Color();
  const hide = (a, h, edge = 0) => {
    const blot = (stain(a * 1.7 + 9, h * 5) * 0.65 + stain(a * 4.3 + 40, h * 13) * 0.35) * 2 - 1, crease = Math.pow(Math.abs(Math.sin(h * 31 + Math.sin(a * 4) * 1.6)), 10);
    return c.set(HIDE).lerp(blot > 0 ? RUBBED : DARK, Math.min(0.85, Math.abs(blot) * 1.5)).lerp(DARK, crease * 0.25).lerp(RUBBED, edge).getHex();
  };
  return (o, y) => {
    const parts = [], on = (phi, k, out) => { const q = onTrunk(o, y, phi, k, out); return [...q.p, q.w]; };
    parts.push({ is: 'worn', w: (u, v) => onTrunk(o, y, -u * Math.PI * 2, lerp(0.87, 0.02, v), 0.014).w, grid: { cols: 36, rows: 11, closed: true, at: (u, v) => {
      const phi = -(u > 0.5 ? u - 1 : u) * Math.PI * 2, k = lerp(0.87, 0.02, v), open = lerp(0.20, 0.02, Math.min(1, v * 1.5)), gap = Math.abs(phi) < open;
      return [...onTrunk(o, y, phi, k, gap ? 0.008 : 0.016).p, gap ? SHIRT : hide(phi, k, Math.abs(phi) < open + 0.10 || v < 0.05 ? 0.6 : 0)];
    } } });
    // laced across the opening
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const k = 0.80 - i * 0.095; parts.push(along([[-1, 0], [0, 0.5], [1, 1]].map(([a, t]) => { const [x, h, z, w] = on(a * s * 0.17, k - t * 0.085, 0.022); return [x, h, z, 0.004, 0.004, LACE, w]; }), 5, { across: [0, 1, 0.001] })); }
    // two skirts, front and back, split at the hips
    for (const mid of [0, Math.PI]) parts.push(...lined(12, 5, (u, v, out) => onSkirt(o, y, mid + (1 - 2 * u) * 1.40, v, 0.022 + out, o.torso * o.skirt), (u, v) => hide(mid + u * 3, v * 0.6 + 0.3, v > 0.9 || u < 0.05 || u > 0.95 ? 0.5 : 0)));
    // a strap from the shoulder to the hip
    parts.push(along([[-0.66, 0.86], [-0.56, 0.78], [-0.44, 0.70], [-0.31, 0.62], [-0.16, 0.54], [0.01, 0.46], [0.20, 0.38], [0.42, 0.30], [0.66, 0.22], [0.92, 0.14]].map(([phi, k]) => { const [x, h, z, w] = on(phi, k, 0.030); return [x, h, z, 0.006, 0.019, STRAP, w]; }), 6, { across: [0, 1, 0.001] }));
    for (const s of [-1, 1]) {
      const K = s < 0 ? 'L' : 'R', cap = [['shoulder' + K, 0.8], ['chest', 0.2]], te = o.upper / (o.upper + o.fore);
      for (let i = 0; i < 2; i++) parts.push({ w: cap, c: hide(i * 2 + s, i * 0.3, i ? 0.1 : 0.35), shape: new THREE.SphereGeometry(o.armR * (1.50 - i * 0.06), 12, 6, 0, Math.PI * 2, 0, 1.30),
        at: new THREE.Matrix4().makeTranslation(s * (o.shoulderX + 0.004 + i * 0.012), y.yShoulder - 0.012 - i * 0.034, 0).multiply(new THREE.Matrix4().makeRotationZ(-s * (0.45 + i * 0.12))) });
      const low = [['elbow' + K, 1]], guard = (t, r, col) => ({ y: lerp(y.yShoulder, y.yHand, t), sx: s * (o.shoulderX - o.armR * 0.05), rx: o.armR * r, rz: o.armR * r, c: col, w: low });
      parts.push({ radial: 12, smooth: 2, capTop: false, capBottom: false, rings: [guard(te + 0.08, 0.98, STRAP), guard(te + 0.09, 1.16, hide(1, 0.2, 0.4)), guard(te + 0.18, 1.10, hide(2, 0.5)), guard(te + 0.28, 1.00, hide(3, 0.1)), guard(te + 0.38, 0.95, hide(1.4, 0.7, 0.4)), guard(te + 0.39, 0.72, STRAP)] });
    }
    return parts;
  };
}
/* ------------------------------------------------------------
   What the men who camp in the woods and rob the road have on. None of it was
   made for them and all of it has been slept in: hides, an army's quilted coat,
   a merchant's good one with the hem gone. A villager has a coat of one cloth
   and nothing on it; each of these is in layers, torn at the edges, with what
   he sleeps in and what he cuts purses with hung about him.
   ------------------------------------------------------------ */
/** How far up the edge of a cloth is torn at `a` round it, 0 to 1. */
const torn = (a, seed) => Math.pow(stain(a * 3.1 + seed * 5.3 + 30, seed), 1.4) * 0.75 + (Math.sin(a * 23 + seed) > 0.4 ? 0.18 : 0);
const mixHex = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
/** A coat's skirts, or a hide's, with an edge that has caught on things: open in front. */
const tatters = (o, y, drop, seed, colour, { gap = 0.20, out = 0.022, rip = 0.30 } = {}) => lined(26, 6, (u, v, more) => {
  const phi = Math.PI + (1 - 2 * u) * (Math.PI - gap);
  return onSkirt(o, y, phi, v * (1 - rip * torn(phi, seed)), out + more, drop);
}, (u, v) => colour(u * 9, v, v > 0.88 || u < 0.03 || u > 0.97));
/** Round his trunk from `up` to `down`, open `gap` wide at the front. */
const vest = (o, y, up, down, colour, { gap = 0.22, out = 0.014, puff = () => 0 } = {}) => ({ w: (u, v) => onTrunk(o, y, -u * Math.PI * 2, lerp(up, down, v), out).w, grid: { cols: 44, rows: 13, closed: true, at: (u, v) => {
  const phi = -(u > 0.5 ? u - 1 : u) * Math.PI * 2, k = lerp(up, down, v), g = lerp(gap, gap * 0.35, Math.min(1, v * 1.4)), open = Math.abs(phi) < g;
  return [...onTrunk(o, y, phi, k, open ? 0.004 : out + puff(phi, k)).p, open ? o.shirtFront || o.shirt : colour(phi * 1.4, k, Math.abs(phi) < g + 0.12 || v < 0.05)];
} } });
/** Hide or cloth of one colour that has been rained on, sat on and bled on. */
const worked = (C, lift = 0.4) => { const PALE = mixHex(C, 0xa89470, lift), DARK = mixHex(C, 0x120d09, 0.6), c = new THREE.Color(); return (a, h, edge) => {
  const b = (stain(a * 1.7 + 9, h * 6) * 0.6 + stain(a * 4.3 + 40, h * 14) * 0.4) * 2 - 1;
  return c.set(C).lerp(new THREE.Color(b > 0 ? PALE : DARK), Math.min(0.8, Math.abs(b) * 1.3)).lerp(new THREE.Color(DARK), edge ? 0.45 : 0).getHex();
}; };
const strapOver = (o, y, C, s = 1, wide = 0.019) => along([[-0.66, 0.86], [-0.56, 0.78], [-0.44, 0.70], [-0.31, 0.62], [-0.16, 0.54], [0.01, 0.46], [0.20, 0.38], [0.42, 0.30], [0.66, 0.22], [0.92, 0.14]].map(([phi, k]) => { const q = onTrunk(o, y, s * phi, k, 0.032); return [...q.p, 0.006, wide, C, q.w]; }), 6, { across: [0, 1, 0.001] });
/** The cloth he pulls up over his nose, down round his neck and knotted behind. */
function neckcloth(o, y, C) {
  const n = o.neckR, W = [['chest', 0.7], ['neck', 0.3]], DK = mixHex(C, 0x000000, 0.35), at = (a, up, r, q, c) => [Math.sin(a) * n * r, y.yNeck + up, Math.cos(a) * n * r, q, q * 1.25, c, W];
  const loop = Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI * 2; return at(a, 0.004 - 0.012 * Math.cos(a), 1.34, 0.017 + 0.004 * Math.sin(i * 2.4), i % 3 ? C : DK); });
  return [along(loop, 7, { across: [0, 1, 0] }), worn(8, 5, (u, v) => { const q = onTrunk(o, y, (1 - 2 * u) * lerp(0.85, 0.05, v), lerp(0.985, 0.74, v), 0.030 - 0.006 * v); return { p: q.p, w: q.w }; }, (u, v) => v > 0.85 || (Math.floor(u * 8) + Math.floor(v * 5)) % 3 === 0 ? DK : C)];
}
/** Strips of sacking wound round the shins and the tops of the boots, against thorns and wet. */
function legWraps(o, y, who) {
  const parts = [], C = [0x7a6c52, 0x5a4a36, 0x6a6454][who % 3], DK = mixHex(C, 0x17100a, 0.34), full = o.thigh + o.shin, tk = o.thigh / full, yKnee = y.yHips - o.thigh, yFoot = yKnee - o.shin;
  for (const s of [-1, 1]) {
    if (who % 4 === 1 && s > 0) continue;              // the other one came off somewhere
    const rings = [], N = 13;
    for (let i = 0; i <= N; i++) { const t = lerp(tk + 0.10, 0.93, i / N), low = Math.max(0, (t - tk - 0.10) / (0.83 - tk)), r = o.legR * (lerp(1.05, 0.76, Math.pow(low, 1.2)) + (i % 2 ? 0.045 : 0)); rings.push({ y: lerp(y.yHips, yFoot, t), sx: s * o.stance, sz: -0.007 * (1 - low), rx: r * 0.97, rz: r, c: i === 0 || i === N ? DK : i % 2 ? C : DK, w: [['knee' + (s < 0 ? 'L' : 'R'), 1]] }); }
    parts.push({ radial: 10, capTop: false, capBottom: false, rings });
  }
  return parts;
}
/** Hung from his belt: a long knife one side, and two purses that were not his. */
function beltKit(o, y, { knife = 1.05, purses = -0.75, skin = 0 } = {}) {
  const W = [['hips', 1]], HIDE = 0x3a281a, at = (phi, up, out, rx, rz, c) => { const q = onTrunk(o, y, phi, 0.10, out).p; return [q[0], y.yHips + up, q[2], rx, rz, c, W]; }, parts = [];
  if (knife) parts.push(along([at(knife, 0.135, 0.036, 0.013, 0.010, 0x8a8478), at(knife, 0.12, 0.036, 0.014, 0.014, 0x5a4028), at(knife, 0.045, 0.036, 0.011, 0.013, 0x5a4028), at(knife, 0.035, 0.036, 0.012, 0.030, 0x77736a), at(knife, 0.02, 0.036, 0.011, 0.022, HIDE), at(knife, -0.12, 0.048, 0.010, 0.019, HIDE), at(knife, -0.17, 0.052, 0.005, 0.007, 0x77736a)], 7));
  if (purses) for (const [d, k, c] of [[0, 1, 0x6e5434], [0.34, 0.78, 0x4e3140]]) parts.push(along([[0.062, 0.010, 1], [0.040, 0.012, 1], [0.028, 0.020, 1.1], [0.000, 0.034, 1.3], [-0.030, 0.038, 1.4], [-0.052, 0.022, 1.2]].map(([up, r, out], i) => at(purses - d, up * k, 0.028 * out, r * k * 0.8, r * k, i === 1 ? 0xa89464 : c)), 8));
  if (skin) parts.push(along([[0.05, 0.011], [0.02, 0.013], [-0.02, 0.036], [-0.08, 0.052], [-0.14, 0.046], [-0.175, 0.016]].map(([up, r], i) => at(skin, up, 0.042, r * 0.7, r, i < 2 ? 0xa08c64 : 0x5a3f28)), 9));
  return parts;
}
/** His blanket, rolled and tied in a ring over one shoulder: how a man carries
    his bed when he may have to run with it. */
function blanketRoll(o, y, C) {
  const DK = mixHex(C, 0x120c08, 0.3), TIE = 0x8a7850, rows = [], put = (a, fat, c) => {
    const x = Math.sin(a), side = 0.5 + 0.5 * x;       // x: 1 at the right hip, -1 on the left shoulder
    const q = onTrunk(o, y, a, lerp(0.985, 0.20, Math.pow(side, 0.95)), 0.044 + 0.012 * Math.abs(Math.cos(a)));
    if (x < -0.80) q.p[0] = Math.max(q.p[0], -o.chest * 0.74);
    rows.push([...q.p, fat, fat, c, q.w]);
  };
  // fat between the cords and pinched under them
  for (let i = 0; i < 6; i++) for (const [t, fat, c] of [[0, 0.041, TIE], [0.07, 0.041, TIE], [0.10, 0.045, DK], [0.25, 0.049, C], [0.75, 0.049, C], [0.97, 0.045, DK]]) put((i + t) / 6 * Math.PI * 2 + 0.3, fat, c);
  put(Math.PI * 2 + 0.3, 0.041, TIE);
  return [along(rows, 9, { across: [0, 0, 1] })];
}
/** Pelts round his shoulders, one row of rough hair hanging over the next. */
function furs(o, y, seed) {
  const HAIR = [0x5c5040, 0x463a2c, 0x74664e, 0x342a20], cols = 44, wide = o.shoulderX + o.armR * 1.50, deep = o.chest * 0.92 + 0.035;
  return [[0.10, 0.62, 1.04, 0], [0.28, 0.86, 1.0, 1], [0.0, 0.36, 1.10, 2]].map(([from, to, fat, row]) => {
    const on = (u, v) => {
      const a = -u * Math.PI * 2, i = Math.round(u * cols) % cols, lock = (i % 2 ? 1 : 0.35) * (0.6 + 0.8 * hash(i * 3.7 + row * 19 + seed)), t = lerp(from, to, v) + v * lock * 0.16, r = Math.pow(Math.min(1, t), 0.62), sx = Math.sin(a), cz = Math.cos(a);
      const x = sx * lerp(o.neckR * 1.25, wide * fat, r), z = cz * lerp(o.neckR * 1.30, deep * fat, r) - 0.006, k = Math.abs(sx);
      const fall = lerp(0.30, 0.165, k * k) * Math.pow(t, 1.5) + 0.02 * (1 - t);
      return { p: [x, y.yNeck + 0.012 - fall - (1 - k) * 0.0, z], w: k > 0.55 ? [['chest', 1 - (k - 0.55) * 0.9 * t], [sx > 0 ? 'shoulderR' : 'shoulderL', (k - 0.55) * 0.9 * t]] : [['chest', 1]] };
    };
    return { w: (u, v) => on(u, v).w, grid: { cols, rows: 5, closed: true, at: (u, v) => { const i = Math.round(u * cols) % cols; return [...on(u, v).p, mixHex(HAIR[(i * 7 + row) % 4], v < 0.35 ? 0x1c150e : 0x8c7c62, v < 0.35 ? 0.45 : v > 0.8 ? 0.35 : 0.1), u * 9 + row * 3, v, 1]; } } };
  });
}
/** A cloak that has had fires spit on it, from the shoulders to the back of the knee. */
function rag(o, y, C, seed) {
  const hide = worked(C, 0.25), long = o.torso * 0.80 + o.thigh * 0.62;
  const on = (u, v, out) => {
    const a = Math.PI + (1 - 2 * u) * 1.42, t = v * (1 - 0.24 * torn(u * 7, seed)), yy = y.yNeck - 0.055 - long * t, k = Math.min(1, t * 5), wide = lerp(o.neckR * 1.8, o.chest * 1.12 + 0.05 * t, k), deep = lerp(o.neckR * 1.9, o.chest * 0.92 + 0.10 * t, k), fold = 1 + 0.07 * t * Math.sin(a * 9 + seed);
    const b = Math.max(0, Math.min(1, (t - 0.25) / 0.35)), l = Math.max(0, (t - 0.62) / 0.38) * 0.35, right = Math.sin(a) > 0 ? 'hipR' : 'hipL';
    return { p: [Math.sin(a) * (wide + out) * fold, yy, Math.cos(a) * (deep + out) * fold], w: [['chest', 1 - b], ['hips', b * (1 - l)], [right, b * l]].filter(e => e[1] > 0) };
  };
  return lined(24, 9, on, (u, v) => hide(u * 9, v, v > 0.92));
}
/** Leather on his forearms, laced; `only` for one arm. */
function bracers(o, y, C, only = 0) {
  const te = o.upper / (o.upper + o.fore), hide = worked(C), parts = [];
  for (const s of [-1, 1]) {
    if (only && s !== only) continue;
    const ring = (t, r, c) => ({ y: lerp(y.yShoulder, y.yHand, t), sx: s * (o.shoulderX - o.armR * 0.05), rx: o.armR * r, rz: o.armR * r, c, w: [['elbow' + (s < 0 ? 'L' : 'R'), 1]] });
    parts.push({ radial: 12, capTop: false, capBottom: false, rings: [ring(te + 0.10, 0.96, 0x1e1610), ring(te + 0.11, 1.14, hide(1, 0.2)), ring(te + 0.17, 1.12, hide(2, 0.5)), ring(te + 0.175, 1.17, 0x2a1d14), ring(te + 0.20, 1.17, 0x2a1d14), ring(te + 0.205, 1.09, hide(3, 0.1)), ring(te + 0.30, 0.99, hide(4, 0.6)), ring(te + 0.305, 1.03, 0x2a1d14), ring(te + 0.33, 1.02, 0x2a1d14), ring(te + 0.38, 0.92, hide(5, 0.3)), ring(te + 0.385, 0.70, 0x1e1610)] });
  }
  return parts;
}
/** One shoulder's worth of somebody else's armour. */
const oneShoulder = (o, y, s) => [0, 1, 2].map(i => ({ w: [[s < 0 ? 'shoulderL' : 'shoulderR', 0.8], ['chest', 0.2]], c: i % 2 ? 0x57534c : 0x6b665d, shape: new THREE.SphereGeometry(o.armR * (1.44 - i * 0.06), 14, 7, 0, Math.PI * 2, 0, 1.30),
  at: new THREE.Matrix4().makeTranslation(s * (o.shoulderX + 0.006 + i * 0.012), y.yShoulder - 0.016 - i * 0.032, 0).multiply(new THREE.Matrix4().makeRotationZ(-s * (0.42 + i * 0.13))) }));

const ROUGH = [
  // a jerkin cut out of a hide, patched with two others, and the blanket he sleeps in
  { cut: { shirt: 0x7a6e58, sleeve: 0x7a6e58, cuff: 0x5a4e3c }, wear: (o, y, n) => {
    const A = worked(0x523a26), B = worked(0x6e5638), D = worked(0x36302a), hide = (a, h, e) => (stain(a * 1.1 + n, h * 3.1 + 5) > 0.62 ? B : stain(a * 1.3 + 60 + n, h * 2.7) > 0.64 ? D : A)(a, h, e);
    return [vest(o, y, 0.972, 0.10, hide, { gap: 0.50 }), ...tatters(o, y, o.torso * 0.52, n, hide), ...blanketRoll(o, y, [0x5a3a30, 0x46503e, 0x48505a][n % 3]), ...bracers(o, y, 0x46321f), ...beltKit(o, y, { purses: 0, knife: 0.75, skin: -1.35 })];
  } },
  // the quilted coat from under an army's mail, one plate shoulder, and no mail
  { cut: { shirt: 0x6a6048, sleeve: 0x6a6048, cuff: 0x4c4434, armR: 0.068 }, wear: (o, y, n) => {
    const hide = worked([0x6e6248, 0x5a4038, 0x4e5248][n % 3], 0.3), quilt = a => Math.abs(Math.sin(a * 11)), C = (a, h, e) => mixHex(hide(a, h, e), 0x120d08, quilt(a / 1.4) < 0.35 ? 0.45 : 0);
    return [vest(o, y, 0.975, 0.06, C, { gap: 0.06, out: 0.012, puff: a => 0.014 * quilt(a) }), ...tatters(o, y, o.torso * 0.74, n + 3, (a, h, e) => mixHex(hide(a, h, e), 0x120d08, Math.floor(a * 1.8) % 2 ? 0.28 : 0), { gap: 0.10, rip: 0.24 }), ...oneShoulder(o, y, n % 2 ? 1 : -1), strapOver(o, y, 0x2a1d14, 1, 0.024), ...bracers(o, y, 0x3a2a1c, n % 2 ? 1 : -1), ...beltKit(o, y, { knife: 1.2 })];
  } },
  // pelts, over a shirt with no sleeves left below the elbow
  { cut: { shirt: 0x5e5442, chest: 0.206, trim: 0x3a3026 }, wear: (o, y, n) => {
    const hide = worked(0x46341f, 0.5);
    return [vest(o, y, 0.95, 0.08, hide, { gap: 0.30 }), ...tatters(o, y, o.torso * 0.60, n + 8, hide, { rip: 0.42 }), ...furs(o, y, n), ...bracers(o, y, 0x5a4026), ...beltKit(o, y, { knife: 0.8, purses: -1.0 })];
  } },
  // a hood and a cloak burnt full of holes, for sitting by the road in the rain
  { cut: { shirt: 0x4a4638, sleeve: 0x3e3a30, cuff: 0x2e2a22, hood: 0x3c3a2c }, wear: (o, y, n) => {
    const hide = worked(0x3a2c20);
    return [vest(o, y, 0.965, 0.08, hide, { gap: 0.40 }), ...tatters(o, y, o.torso * 0.56, n + 5, hide), ...rag(o, y, 0x3c3a2c, n), strapOver(o, y, 0x5a4026, -1), ...bracers(o, y, 0x3a2a1c), ...beltKit(o, y, { knife: 0.9, purses: -0.7 })];
  } },
  // a merchant's good coat, which the merchant is no longer wearing
  { cut: { shirt: 0x54242a, shirtFront: 0x9a8e74, sleeve: 0x8a7e66, cuff: 0x6a604c }, wear: (o, y, n) => {
    const hide = worked([0x5c222a, 0x2c3a50, 0x2e4636][n % 3], 0.2), GOLD = 0x94783c, C = (a, h, e) => e ? (stain(a * 5, h * 9) > 0.35 ? GOLD : hide(a, h)) : hide(a, h);
    return [vest(o, y, 0.975, 0.08, C, { gap: 0.60 }), ...tatters(o, y, o.torso * 0.86, n + 1, C, { gap: 0.34, rip: 0.34 }), strapOver(o, y, 0x33241a, 1, 0.026), strapOver(o, y, 0x33241a, -1, 0.018), ...bracers(o, y, 0x33241a), ...beltKit(o, y, { knife: 1.1, purses: -0.6, skin: -1.7 })];
  } },
];

/* Somebody who walked away from an army with its crossbow and has been living
   in a cellar since. Bareheaded, and nobody has cut his hair. */
export function makeDeserter(tier = 0, who = nextFace()) {
  const HIDE = [0x5e3f28, 0x4a382b, 0x6b4a2c][tier % 3];
  const cut = {
    ...FOLK_FRAME, hipY: 0.84, torso: 0.53, thigh: 0.42, shin: 0.38, chest: 0.205, waist: 0.178, shoulderX: 0.194, armR: 0.066, height: 1.8, skirt: 0.34,
    weapon: 'crossbow', ...looks(who, 'outlaw'), pants: 0x3f352b, belt: 0x2c1f16, boot: 0x2a1d15, sleeve: 0x9b8f76, cuff: 0x4a3322,
    trim: 0x2c1f16, hair: 0x3d3226, hairStyle: who % 2 ? 'shaggy' : 'long', beard: 0x43362a, beardStyle: ['long', 'full', 'forked'][who % 3], stern: 1, angry: 1, browColor: 0x241a12,
  };
  return enemyBody(HIDE, { ...cut, extra: y => leathers(HIDE)(cut, y) });
}

/* Draccus: a great lizard, squat rather than long. A thick body slung low on
   four legs held out to the side, a neck that runs into a head like a flat
   wedge, a stub of a tail, black scales with iron in them, and flat teeth,
   because what it eats is trees. It lunges with the whole frame. */
export function makeDraccus() {
  const HIDE = 0x25272b, HIDE_DK = 0x17191c, BELLY = 0x3d3a37, HORN = 0x33353b;
  const defs = [
    { name: 'torso', parent: 'base', pos: [0, 1.10, 0] }, { name: 'croup', parent: 'torso', pos: [0, 0, -0.30] },
    { name: 'neck', parent: 'torso', pos: [0, 0.10, 1.05] }, { name: 'head', parent: 'neck', pos: [0, 0.02, 0.72] }, { name: 'jaw', parent: 'head', pos: [0, -0.10, 0.06] },
  ];
  for (let i = 0; i < 5; i++) defs.push({ name: 'tail' + i, parent: i ? 'tail' + (i - 1) : 'croup', pos: [0, i ? 0 : 0.06, i ? -0.23 : -0.90] });
  const T = [['torso', 1]], G = [['croup', 1]], N = [['neck', 1]], H = [['head', 1]], J = [['jaw', 1]], tw = i => [['tail' + i, 1]];
  const mix = (a, b, k = 0.5) => [[a, 1 - k], [b, k]], Y = 1.10;
  // the belly is a paler hide laid along the underside
  const under = (list, r) => list.map(([y, z]) => ({ p: [0, y, z], r, amount: 0, tint: BELLY, tintAmt: 1.3 }));
  const parts = [
    // one line from the shoulders to the last joint of the tail
    along([
      [0, Y + 0.09, 1.26, 0.20, 0.20, HIDE, mix('torso', 'neck')], [0, Y + 0.04, 1.02, 0.52, 0.48, HIDE, T], [0, Y, 0.68, 0.70, 0.62, HIDE, T], [0, Y - 0.03, 0.24, 0.72, 0.66, HIDE, T], [0, Y - 0.01, -0.20, 0.68, 0.62, HIDE, mix('torso', 'croup')],
      [0, Y + 0.02, -0.62, 0.64, 0.56, HIDE, G], [0, Y + 0.05, -0.98, 0.50, 0.46, HIDE, G], [0, Y + 0.06, -1.28, 0.36, 0.35, HIDE, mix('croup', 'tail0', 0.7)], [0, Y + 0.06, -1.44, 0.28, 0.275, HIDE_DK, mix('tail0', 'tail1')],
      [0, Y + 0.06, -1.64, 0.215, 0.21, HIDE, mix('tail1', 'tail2')], [0, Y + 0.06, -1.86, 0.155, 0.15, HIDE_DK, mix('tail2', 'tail3')], [0, Y + 0.06, -2.06, 0.095, 0.095, HIDE, mix('tail3', 'tail4')], [0, Y + 0.06, -2.30, 0.012, 0.012, HIDE_DK, tw(4)],
    ], 20, { smooth: 3, features: under([[0.36, 1.0], [0.28, 0.6], [0.24, 0.2], [0.28, -0.2], [0.36, -0.6], [0.55, -1.0]], 0.52) }),
    along([
      [0, Y + 0.02, 0.86, 0.40, 0.40, HIDE, T], [0, Y + 0.09, 1.12, 0.35, 0.35, HIDE, mix('torso', 'neck')], [0, Y + 0.11, 1.40, 0.285, 0.29, HIDE, N], [0, Y + 0.12, 1.66, 0.25, 0.255, HIDE, mix('neck', 'head', 0.4)], [0, Y + 0.12, 1.86, 0.22, 0.20, HIDE, H],
    ], 16, { smooth: 3, features: under([[Y - 0.26, 1.1], [Y - 0.22, 1.45]], 0.30) }),
    // skull: broad and flat behind, blunt in front, and the lower jaw its own bone
    along([
      [0, Y + 0.14, 1.64, 0.20, 0.14, HIDE, H], [0, Y + 0.16, 1.80, 0.345, 0.190, HIDE, H], [0, Y + 0.15, 2.00, 0.330, 0.175, HIDE, H], [0, Y + 0.13, 2.22, 0.310, 0.135, HIDE, H], [0, Y + 0.12, 2.46, 0.275, 0.105, HIDE, H], [0, Y + 0.11, 2.62, 0.215, 0.075, HIDE_DK, H], [0, Y + 0.10, 2.68, 0.10, 0.035, HIDE_DK, H],
    ], 18, { smooth: 3 }),
    along([
      [0, Y + 0.02, 1.74, 0.20, 0.09, HIDE_DK, J], [0, Y - 0.01, 1.92, 0.295, 0.095, HIDE_DK, J], [0, Y, 2.22, 0.280, 0.075, HIDE_DK, J], [0, Y + 0.01, 2.48, 0.235, 0.058, HIDE_DK, J], [0, Y + 0.02, 2.60, 0.12, 0.03, HIDE_DK, J],
    ], 14),
    ball(0.17, 0x7a2f28, J, 0, Y + 0.035, 2.18, 0.8, 0.3, 1.9, 12),          // the tongue
  ];
  // ridge of scales down the back, tallest over the shoulders
  for (let i = 0; i < 17; i++) {
    const t = i / 16, z = lerp(1.35, -2.0, t), h = 0.20 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.13)), 0.8) * (1 - t * 0.35) + 0.05;
    const w = z > 1.1 ? N : z > -0.1 ? T : z > -1.1 ? G : tw(Math.min(4, Math.floor((-z - 1.1) / 0.23)));
    const top = z > 1.1 ? Y + 0.38 : z > -0.7 ? Y + 0.60 : z > -1.2 ? Y + 0.48 : Y + 0.06 + lerp(0.31, 0.10, Math.min(1, (-z - 1.2) / 0.9));
    parts.push({ w, c: HORN, shape: new THREE.ConeGeometry(0.13 * (0.5 + h), h, 8), at: new THREE.Matrix4().makeTranslation(0, top + h * 0.24, z).multiply(new THREE.Matrix4().makeRotationX(-0.42)).multiply(new THREE.Matrix4().makeScale(0.45, 1, 1.25)) });
  }
  for (const s of [-1, 1]) {
    parts.push(ball(0.052, 0xffc23a, H, s * 0.232, Y + 0.225, 2.06, 0.7, 1, 1), ball(0.030, 0x140c06, H, s * 0.262, Y + 0.228, 2.075, 0.4, 1.3, 0.55, 8));
    parts.push(along([[s * 0.16, Y + 0.28, 1.90, 0.040, 0.030, HIDE_DK, H], [s * 0.245, Y + 0.275, 2.02, 0.050, 0.030, HIDE_DK, H], [s * 0.20, Y + 0.225, 2.20, 0.024, 0.016, HIDE_DK, H]], 7));       // a brow over the eye
    parts.push(ball(0.022, 0x15120e, H, s * 0.075, Y + 0.165, 2.62, 1, 1, 1, 7));
    // teeth like a cow's: a row of blocks, and nothing to tear with
    for (let i = 0; i < 6; i++) {
      const z = 2.06 + i * 0.095, x = lerp(0.290, 0.205, i / 5), tooth = (k, y, w) => parts.push({
        w, c: 0xcfc6ae, shape: new THREE.BoxGeometry(0.045, 0.062, 0.084), at: new THREE.Matrix4().makeTranslation(s * k, y, z),
      });
      tooth(x, Y + 0.030, H); tooth(x - 0.03, Y + 0.075, J);
    }
  }
  // four short legs, splayed out the way a lizard's are
  const legs = [];
  [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sz], i) => {
    const [A, B, C] = ['leg' + i, 'low' + i, 'foot' + i], x = sx * 0.44, z = sz * 0.72, y = 1.05;
    defs.push({ name: A, parent: 'base', pos: [x, y, z] }, { name: B, parent: A, pos: [0, -0.60, 0] }, { name: C, parent: B, pos: [0, -0.50, 0] });
    const up = [[A, 1]], lo = [[B, 1]], ft = [[C, 1]], F = y - 1.10;
    parts.push(along([
      [x - sx * 0.12, y + 0.12, z, 0.16, 0.24, HIDE, [[A, 0.5], [sz > 0 ? 'torso' : 'croup', 0.5]]], [x, y - 0.10, z, 0.205, 0.265, HIDE, up], [x, y - 0.36, z, 0.170, 0.200, HIDE, up], [x, y - 0.60, z, 0.135, 0.150, HIDE, [[A, 0.5], [B, 0.5]]],
      [x, y - 0.80, z, 0.115, 0.125, HIDE_DK, lo], [x, y - 1.00, z, 0.105, 0.115, HIDE_DK, lo], [x, F + 0.02, z + 0.02, 0.120, 0.130, HIDE_DK, ft],
    ], 12));
    parts.push(along([[x, F, z - 0.14, 0.06, 0.05, HIDE_DK, ft], [x, F, z - 0.04, 0.135, 0.085, HIDE_DK, ft], [x, F - 0.015, z + 0.14, 0.165, 0.070, HIDE_DK, ft], [x, F - 0.03, z + 0.26, 0.13, 0.045, HIDE_DK, ft]], 12));
    for (let k = -1.5; k <= 1.5; k++) parts.push(
      ball(0.05, HIDE_DK, ft, x + k * 0.078, F - 0.03, z + 0.29 - Math.abs(k) * 0.02, 0.8, 0.8, 1.7, 8),
      spike(0.026, 0.14, HORN, ft, x + k * 0.086, F - 0.045, z + 0.40 - Math.abs(k) * 0.02, 1.85, 0, 6));
    legs.push({ A, B, C, sz, restZ: sx * 0.50 });
  });
  const { root, body, b } = beast(defs, parts, 0x14160f, bodyMaterial({ kind: 'leather' }));
  root.userData = {
    skinned: true, draccus: true, body, torso: b.torso, croup: b.croup, neck: b.neck, head: b.head, jaw: b.jaw,
    legs: legs.map(l => ({ ...l, leg: b[l.A], lower: b[l.B], foot: b[l.C] })), tail: [0, 1, 2, 3, 4].map(i => b['tail' + i]), height: 1.9, big: true,
  };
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
export function rest(u) {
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
    u.body.rotation.x = s.face || 0;      // laid along the face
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
  } else if (s.state === 'seat') {
    // up beside whoever is driving: feet on the board, hands on his knees
    walk(u, { ...s, speed: 0, phase: 0 }, dt);
    const sway = Math.sin(t * 2.3) * 0.03;
    u.body.position.set(0, 0, 0);
    u.hips.rotation.set(-0.06, 0, sway * 0.6);
    u.chest.rotation.x += 0.16; u.chest.rotation.z = -sway;
    for (const [leg, knee, foot, arm, elbow, m] of [[u.legL, u.kneeL, u.footL, u.armL, u.elbowL, -1], [u.legR, u.kneeR, u.footR, u.armR, u.elbowR, 1]]) {
      leg.rotation.set(-1.36, 0, m * 0.07); knee.rotation.set(1.28, 0, 0); foot.rotation.set(0.10, 0, 0);
      arm.rotation.set(-0.62 + sway * m, 0, m * 0.12); elbow.rotation.set(-0.62, 0, 0);
    }
  } else {
    walk(u, s, dt);
    const ready = s.drawn && s.hasSword && s.weapon === 'sword';
    if (ready) guard(u, s, blade);
    key = 'ground' + (ready ? 1 : 0);
    if (s.binding) {                    // the empty hand held out at what he is binding
      u.armL.rotation.set(-1.5, 0.12, -0.06); u.elbowL.rotation.set(-0.12, 0, 0);
      key = 'binding' + (ready ? 1 : 0); over = 0.1;
    }
  }
  settle(u, key, over, dt);
  const afoot = key === 'ground0';
  s.facing = rig.rotation.y; s.armsFree = afoot;
  // with a blade in his hand the arm is where the stroke put it
  limber(u, s, dt, afoot ? 1 : s.state === 'swim' || s.state === 'climb' ? 0 : 0.4);
  if (u.bow.visible) bendBow(u.bow, string, string > 0);

  // the cloak is moved, not posed: it hangs off wherever all that left him
  moveCloak(u.cloak, rig, dt, s);

  // gear visibility
  u.sword.visible = s.hasSword && s.drawn && s.weapon === 'sword';
  u.bow.visible = s.weapon === 'bow' && (s.drawn || s.state === 'bow');
  u.sheath.visible = s.hasSword && !u.sword.visible;
  for (const g of [u.sword, u.sheath]) { g.children[0].visible = !s.iron; g.children[1].visible = !!s.iron; }
  // sitting, it lies forward along his thigh and not down through the seat
  if (s.state === 'seat') { u.sheath.position.set(0.235, 0.05, 0.02); u.sheath.rotation.set(-1.42, 0, 0.04); } else { u.sheath.position.set(0.155, -0.02, -0.03); u.sheath.rotation.set(0.42, 0, 0.10); }
}

export function poseEnemy(rig, s) {
  const u = rig.userData;
  if (!u) return;
  const t = s.t, run = Math.min(1, s.speed / 4);
  const stride = s.phase;

  if (u.wolf) {
    lope(u, s, s.dt || 1 / 60);
    u.body.rotation.y = s.yaw;
    return;
  }
  if (u.wingL) { flutter(u, s, s.dt || 1 / 60); return; }      // nightwing
  if (u.orb) {                // sympathist: held up by what he is holding
    const dt = s.dt || 1 / 60, k = s.attack, up = k > 0 ? Math.min(1, k / 0.45) : 0, throwIt = k > 0.5 ? Math.min(1, (k - 0.5) / 0.12) : 0;
    const w = Math.sin(t * 1.3), y = Math.sin(t * 0.9 + 1);
    rest(u);
    u.body.position.y = 0.3 + Math.sin(t * 1.6) * 0.10;
    u.hips.rotation.set(0.10 + w * 0.04, y * 0.08, y * 0.03);
    u.chest.rotation.set(-0.04 + w * 0.03 - up * 0.22 + throwIt * 0.42, y * 0.10 + up * 0.35 - throwIt * 0.70, 0);
    u.neck.rotation.set(-0.05 - u.chest.rotation.x * 0.6, -u.chest.rotation.y * 0.8, y * 0.05);
    for (const [leg, knee, foot, o] of [[u.legL, u.kneeL, u.footL, 0], [u.legR, u.kneeR, u.footR, 1.3]]) {
      leg.rotation.set(-0.12 + Math.sin(t * 1.3 - o) * 0.10, 0, 0); knee.rotation.x = 0.35 + Math.sin(t * 1.3 - o - 0.7) * 0.12; foot.rotation.x = 0.55;
    }
    // one hand gathers, the other points
    u.armL.rotation.set(-0.75 - up * 0.5 + w * 0.08, 0.3, -0.35 - up * 0.3); u.elbowL.rotation.x = -1.2 + y * 0.12 + throwIt * 0.5;
    u.armR.rotation.set(-0.70 - up * 1.75 + throwIt * 1.05, -0.1, 0.25 + up * 0.25 - throwIt * 0.3); u.elbowR.rotation.x = -1.05 - up * 0.35 + throwIt * 1.25 + w * 0.06;
    u.handR.rotation.x = -0.9 + throwIt * 0.7; u.handL.rotation.x = -0.3;
    settle(u, k > 0 ? 'cast' : 'hang', 0.18, dt);
    s.facing = rig.rotation.y; limber(u, s, dt);
    u.orb.material.color.setHex(k > 0 ? 0xffffff : 0xffdd66);
    u.orb.scale.setScalar(1 + up * 1.4 * (1 - throwIt) + Math.sin(t * 23) * 0.06);
    return;
  }
  if (u.scrael) {
    crawl(u, s, s.dt || 1 / 60);
    u.body.rotation.y = s.yaw;
    return;
  }
  if (u.horse) {
    stepOn(u, s, horseRate(s.speed));
    gallopAlong(u, { speed: s.speed, phase: u.stride, t, seed: u.seed });
    return;
  }
  if (u.draccus) {
    lumber(u, s, s.dt || 1 / 60, rig.scale.x);
    u.body.rotation.y = s.yaw;
    return;
  }

  // anything on two legs
  if (s.seat) { rest(u); return; }        // seatPose has the rest of it
  const dt = stepOn(u, s, strideRate(s.speed, legScale(u)));
  const w = u.walking || (u.walking = {});
  w.t = t; w.dt = dt; w.speed = s.speed; w.phase = u.stride; w.fwd = s.fwd; w.side = s.side;
  w.facing = rig.rotation.y; w.hurt = s.hurt || 0;
  w.turn = u.weight ? Math.max(-0.8, Math.min(0.8, -u.weight.y * 2)) : 0;
  // someone with a blade out who means it is on bent knees behind it
  const ready = s.alert && u.weapon;
  w.hunch = (s.hunch || u.hunch || 0.05) + (s.alert ? 0.12 : 0);
  w.nod = s.alert ? -0.12 : 0;
  w.crouch = u.low = lerp(u.low || 0, ready ? 0.055 * legScale(u) : 0, 1 - Math.exp(-6 * dt));
  u.body.rotation.set(0, 0, 0);
  u.body.position.set(0, 0, 0);
  if (u.cross) {
    /* He spans it, brings it up and looses at 0.62, when the game does. Until
       then it hangs across him, slack. */
    const k = s.attack, drawn = k > 0 && k < 0.62;
    walk(u, w, dt);
    u.up = lerp(u.up || 0, s.alert ? 1 : 0, 1 - Math.exp(-7 * dt));
    shoulder(u, w, u.up, k);
    spanCrossbow(u.cross, drawn ? Math.min(1, k / 0.26) : 0, drawn && k > 0.28);
    settle(u, 'cross', 0.14, dt);
    w.armsFree = false; limber(u, w, dt, 0.5);
    return;
  }
  if (s.down > 0) {               // flat on his back, or on the way up from it
    walk(u, w, dt);
    if (u.odd) oddly(u, s, dt);
    settle(u, 'down', 0.1, dt);
    u.body.rotation.set(-1.5 * smooth01(s.down), 0, 0); u.body.position.y = 0.14 * smooth01(s.down);
    w.armsFree = false; limber(u, w, dt, 0.3);
    return;
  }
  if (s.attack > 0) {
    /* The game lands an enemy's blow at 0.62 and a stroke bites at 0.34, so
       the time before it goes on the wind-up, which is the part you read. */
    const k = s.attack;
    if (k < (u.lastK || 0) || !u.lastK) u.blow = u.blow === 1 ? 2 : 1;
    u.lastK = k;
    const q = k < 0.45 ? k / 0.45 * 0.15 : k < 0.62 ? lerp(0.15, 0.34, (k - 0.45) / 0.17) : lerp(0.34, 1, (k - 0.62) / 0.38);
    strike(u, w, u.pole ? 'thrust' : u.blow, q, u.grip);
    settle(u, 'attack' + u.blow, 0.14, dt);
    w.armsFree = false; limber(u, w, dt, 0.5 * (u.loose || 1));
  } else {
    u.lastK = 0;
    walk(u, w, dt);
    if (s.haul) { haul(rig, w, ...s.haul); settle(u, 'haul', 0.2, dt); return; }
    if (u.odd) oddly(u, s, dt);
    else if (ready) (u.pole ? level : guard)(u, w, u.grip);
    settle(u, u.odd ? 'odd' : ready ? 'guard' : 'ground', ready ? 0.22 : 0.14, dt);
    w.armsFree = !ready && !u.pole && !u.odd; limber(u, w, dt, u.loose || 1);
  }
}

/** How the ones that are not people carry themselves, over an ordinary walk.
    `up` is 1 when it has seen somebody. `s.staked`: still on its stick. */
function oddly(u, s, dt) {
  const t = s.t, my = u.oddSeed || (u.oddSeed = 1 + Math.random() * 40), go = Math.min(1, (s.speed || 0) / 1.2);
  const up = u.keen = lerp(u.keen || 0, s.alert ? 1 : 0, 1 - Math.exp(-5 * dt)), step = Math.sin(u.stride || 0);
  if (u.odd === 'straw') {
    // rocked from foot to foot, and the arms no use to it until it is close
    const rock = step * 0.13 * go, loll = Math.sin(t * 0.9 + my) * 0.10;
    u.body.rotation.z = s.staked ? 0.04 : rock;
    for (const [arm, elbow, hand, o] of [[u.armL, u.elbowL, u.handL, -1], [u.armR, u.elbowR, u.handR, 1]]) {
      arm.rotation.set(-1.25 * up + Math.sin(t * 2.1 + o + my) * 0.05 * (1 - (s.staked ? 1 : 0)), 0, o * lerp(1.42, 0.20, up) + rock * 0.8);
      elbow.rotation.set(-0.06 - 0.14 * up, 0, 0); hand.rotation.set(0.25 * up, 0, o * 0.1);
    }
    u.neck.rotation.set(lerp(0.34, -0.05, up), loll, (s.staked ? 0.22 : 0.16 + loll) * (1 - up * 0.5) - rock);
  } else if (u.odd === 'draug') {
    // the weight of the earth is still on him: head down, sword trailing
    const drag = Math.max(0, step) * 0.07 * go;
    u.body.rotation.z = drag;
    u.armR.rotation.set(0.22 - up * 0.45, 0, 0.20); u.elbowR.rotation.set(-0.25 - up * 0.35, 0, 0); u.handR.rotation.set(0.75 - up * 0.35, 0, 0);
    u.armL.rotation.set(-0.12 - up * 0.75 + step * 0.10 * go, 0, -0.16); u.elbowL.rotation.set(-0.35 - up * 0.25, 0, 0); u.handL.rotation.set(-0.2 + up * 0.3, 0, 0);
    u.neck.rotation.set(0.18 - up * 0.42, Math.sin(t * 0.5 + my) * 0.12 * (1 - up), 0.05 - drag);
  } else if (u.odd === 'eater') {
    // holding himself together, and shaking all the same
    const shake = Math.sin(t * 31 + my) * 0.035 + Math.sin(t * 23) * 0.025;
    for (const [arm, elbow, hand, o] of [[u.armL, u.elbowL, u.handL, -1], [u.armR, u.elbowR, u.handR, 1]]) {
      arm.rotation.set(-0.42 - up * 0.65 + shake, -o * 0.10, o * 0.04); elbow.rotation.set(-1.75 + up * 0.95 + shake, 0, o * -0.75 * (1 - up)); hand.rotation.set(shake * 3, 0, 0);
    }
    u.neck.rotation.set(0.16 - up * 0.34 + shake * 0.5, Math.sin(t * 0.8 + my) * 0.30 * (1 - up), shake * 0.8);
  } else {
    // it has not had a body long. The head sits wrong, and goes over all at once
    const beat = Math.floor(t * 1.6 + my), k = Math.min(1, (t * 1.6 + my - beat) * 9), was = hash(beat - 1) - 0.5, now = hash(beat) - 0.5, jerk = lerp(was, now, k);
    u.neck.rotation.set(-0.10 + jerk * 0.25, jerk * 0.5, 0.30 * Math.sign(now || 1) * (0.5 + Math.abs(jerk)));
    u.chest.rotation.y += jerk * 0.25; u.chest.rotation.z += jerk * 0.16;
    for (const [arm, elbow, hand, o] of [[u.armL, u.elbowL, u.handL, -1], [u.armR, u.elbowR, u.handR, 1]]) {
      arm.rotation.set(arm.rotation.x * 0.4 - up * 0.35 + jerk * 0.12 * o, 0, o * (0.14 + up * 0.22)); elbow.rotation.set(-0.12 - up * 0.75 + Math.abs(jerk) * 0.3 * (o > 0 ? 1 : 0), 0, 0); hand.rotation.set(-0.5 * up, 0, o * 0.25);
    }
  }
}

export const ENEMY_BUILDERS = {
  bandit: makeBandit,
  mercenary: makeMercenary,
  scrael: makeScrael,
  wolf: makeWolf,
  nightwing: makeNightwing,
  shamble: makeShamble,
  draug: makeDraug,
  taken: makeTaken,
  eater: makeSweetEater,
  sympathist: makeSympathist,
  deserter: makeDeserter,
  draccus: makeDraccus,
  captain: makeCaptain,
  adem: makeAdemPlain,
};
