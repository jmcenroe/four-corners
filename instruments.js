/* ============================================================
   INSTRUMENTS — what the players at the Eolian play, and how a
   body holds each of them.

   Each is one mesh, coloured by the vertex. What is played, and where
   the hands go on it, are worked out in the same place, so that a hand
   is never beside the thing it is meant to have hold of.
   ============================================================ */

import { bodyMaterial, palmOf } from './humanoid.js';
import { buildSolid } from './skin.js';
import { reachHand } from './motion.js';

const THREE = window.THREE;
const PI = Math.PI, TAU = PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;

let WOOD = null;
const made = parts => {
  const g = new THREE.Group();
  g.add(buildSolid(parts, WOOD || (WOOD = bodyMaterial({ kind: 'wood' }))));
  g.userData.noOutline = true;
  return g;
};

/* ------------------------------------------------------------
   Pieces
   ------------------------------------------------------------ */
/** Read a value off a list of [t, value]. */
const along = list => t => {
  let i = 1; while (i < list.length - 1 && list[i][0] < t) i++;
  const [t0, a] = list[i - 1], [t1, b] = list[i];
  return lerp(a, b, Math.max(0, Math.min(1, (t - t0) / (t1 - t0))));
};
const tint = (hex, k) => new THREE.Color(hex).multiplyScalar(k).getHex();
/** A rod through points, of one thickness or of two. */
const rod = (points, rx, rz, c, radial = 6) => ({ path: true, radial, rings: points.map(p => ({ p, rx, rz, c })) });
/** A peg, sideways through a peg box: `s` is the side its head is on. */
const peg = (s, from, to, y, z, r, c) => ({ ...rod([[s * from, y, z], [s * to, y, z]], r, r, c, 6), across: [0, 1, 0] });
const block = (w, h, d, x, y, z, c, turn = 0) => ({ shape: new THREE.BoxGeometry(w, h, d), c, at: new THREE.Matrix4().makeRotationX(turn).setPosition(x, y, z) });
const ball = (rx, ry, rz, x, y, z, c, n = 10) => ({ shape: new THREE.SphereGeometry(1, n, Math.ceil(n * 0.7)).scale(rx, ry, rz), c, at: new THREE.Matrix4().makeTranslation(x, y, z) });
/** A sheet, with its good side toward +z, or toward -z if `under`. */
const sheet = (cols, rows, at, under) => ({ grid: { cols, rows, closed: false, at: (u, v) => at(under ? u : 1 - u, 1 - v) } });

/* ------------------------------------------------------------
   The fiddle: its chin end at the origin, its scroll out along +y, its
   strings toward +z.
   ------------------------------------------------------------ */
const LONG = 0.355, RIB = 0.015, ARCH = 0.014;
const HALF = along([[0, 0], [0.012, 0.034], [0.04, 0.060], [0.09, 0.083], [0.15, 0.098], [0.21, 0.104], [0.27, 0.100], [0.32, 0.090], [0.355, 0.084], [0.37, 0.076], [0.41, 0.062], [0.47, 0.055], [0.53, 0.055], [0.59, 0.061], [0.63, 0.070], [0.645, 0.077], [0.69, 0.079], [0.76, 0.084], [0.83, 0.081], [0.90, 0.068], [0.95, 0.050], [0.985, 0.028], [1, 0]]);
const belly = (x, y) => { const t = y / LONG, u = Math.min(1, Math.abs(x) / Math.max(0.001, HALF(t))); return RIB + ARCH * Math.pow(Math.max(0, Math.sin(PI * t)), 0.5) * (1 - u * u); };
const BRIDGE = 0.190, BOWED = 0.226, NUT = 0.468;
const stringAt = y => lerp(0.060, 0.036, (y - BRIDGE) / (NUT - BRIDGE));

export function makeFiddle() {
  const TOP = 0xa04e20, SIDE = 0x7c3a1a, EBONY = 0x1c1614, parts = [];
  for (const s of [1, -1]) parts.push(sheet(10, 34, (u, v) => {
    const t = 0.5 - 0.5 * Math.cos(PI * v), y = t * LONG, q = u * 2 - 1, x = q * (HALF(t) + 0.003);
    return [x, y, s * belly(x * 0.97, y), tint(s > 0 ? TOP : SIDE, 1.12 - 0.42 * Math.pow(Math.abs(q), 3))];
  }, s < 0));
  // the ribs, and the dark line let in round the edge
  const rim = k => Array.from({ length: 64 }, (_, i) => { const a = i / 64 * TAU, t = 0.5 - 0.5 * Math.cos(a); return [(a < PI ? 1 : -1) * HALF(t) * k, t * LONG]; });
  const wall = rim(0.98);
  parts.push({ grid: { cols: 64, rows: 1, closed: true, at: (u, v) => { const [x, y] = wall[Math.round(u * 64) % 64]; return [x, y, lerp(-RIB, RIB, v), SIDE]; } } });
  const line = rim(0.93); parts.push(rod([...line, line[0]].map(([x, y]) => [x, y, belly(x, y) + 0.0004]), 0.0013, 0.0008, 0x2a120a, 4));
  for (const s of [-1, 1]) {
    const f = [[0.024, 0.036], [0.029, 0.041], [0.031, 0.033], [0.034, 0.015], [0.040, -0.012], [0.043, -0.030], [0.046, -0.038], [0.050, -0.032]];
    parts.push(rod(f.map(([x, y]) => [s * x, BRIDGE + y, belly(x, BRIDGE + y) + 0.0005]), 0.0030, 0.0010, 0x120806, 5));
    parts.push(ball(0.0045, 0.0045, 0.001, s * 0.026, BRIDGE + 0.034, belly(0.026, BRIDGE + 0.034) + 0.0008, 0x120806, 8), ball(0.0055, 0.0055, 0.001, s * 0.048, BRIDGE - 0.034, belly(0.048, BRIDGE - 0.034) + 0.0008, 0x120806, 8));
  }
  // bridge, tailpiece, the rest for a chin
  const over = belly(0, BRIDGE);
  parts.push(block(0.040, 0.0045, 0.012, 0, BRIDGE, over + 0.004, 0xe0bc84), block(0.034, 0.0035, 0.020, 0, BRIDGE, over + 0.018, 0xe0bc84));
  parts.push({ path: true, radial: 8, capLift: 0.002, rings: [[0.012, 0.010, 0.034], [0.04, 0.012, 0.038], [0.09, 0.017, 0.044], [0.122, 0.022, 0.050]].map(([y, rx, z]) => ({ p: [0, y, z], rx, rz: 0.004, c: EBONY })) });
  parts.push(ball(0.036, 0.026, 0.008, -0.052, 0.038, 0.035, EBONY, 14));
  // neck under, fingerboard over, and the strings along it
  parts.push({ path: true, radial: 10, rings: [[0.338, 0.017, 0.012], [0.355, 0.014, 0.014], [0.38, 0.0125, 0.017], [0.46, 0.0115, 0.017], [0.478, 0.0115, 0.017]].map(([y, r, z]) => ({ p: [0, y, z], rx: r, rz: 0.0095, c: TOP })) });
  parts.push({ path: true, radial: 10, rings: [0.262, 0.30, 0.40, NUT].map(y => ({ p: [0, y, stringAt(y) - 0.0085], rx: lerp(0.021, 0.0125, (y - 0.26) / 0.21), rz: 0.0042, c: EBONY })) });
  parts.push(block(0.024, 0.004, 0.008, 0, NUT + 0.002, stringAt(NUT) - 0.004, 0xe8dcc0));
  for (let i = 0; i < 4; i++) {
    const q = (i - 1.5) / 1.5, dip = 0.0035 * q * q;
    parts.push(rod([[q * 0.012, 0.120, 0.055], [q * 0.0165, BRIDGE, stringAt(BRIDGE) - dip], [q * 0.0085, NUT, stringAt(NUT) + 0.001 - dip * 0.4], [q * 0.004, NUT + 0.02 + i * 0.012, 0.020]], 0.0010, 0.0010, 0xe6dcc4, 4));
  }
  // the box the pegs go through, and the scroll it curls up into
  parts.push({ path: true, radial: 8, rings: [[0.470, 0.012, 0.018], [0.50, 0.0115, 0.013], [0.535, 0.0095, 0.007], [0.552, 0.008, 0.005]].map(([y, r, z]) => ({ p: [0, y, z], rx: r, rz: 0.0095, c: TOP })) });
  const curl = [];
  for (let i = 0; i <= 18; i++) { const t = i / 18, a = -2.0 + t * TAU * 1.45, r = lerp(0.0185, 0.004, t); curl.push({ p: [0, 0.566 + Math.sin(a) * r, 0.013 + Math.cos(a) * r * -1], rx: lerp(0.0085, 0.0145, t), rz: lerp(0.0065, 0.003, t), c: tint(TOP, lerp(0.95, 0.75, t)) }); }
  parts.push({ path: true, radial: 7, rings: curl });
  [0, 1, 2, 3].forEach(i => { const s = i % 2 ? 1 : -1, y = 0.487 + i * 0.013, z = 0.016 - i * 0.002; parts.push(peg(s, -0.014, 0.026, y, z, 0.0030, EBONY), ball(0.007, 0.0075, 0.0035, s * 0.032, y, z, EBONY, 8)); });
  const g = made(parts);
  return { fiddle: g, bow: makeBow() };
}

/* The bow: the frog, where it is held, at the origin; its point out along
   +y, its hair toward -z. */
const STICK = 0.68, HAIR = 0.024;
function makeBow() {
  const DARK = 0x4a2214, bend = t => -0.011 * Math.sin(PI * Math.min(1, t * 1.02));
  const stick = Array.from({ length: 13 }, (_, i) => { const t = i / 12; return { p: [0, lerp(-0.03, STICK, t), bend(t)], rx: lerp(0.0050, 0.0036, t), rz: lerp(0.0050, 0.0036, t), c: t < 0.02 ? 0xcfd2d6 : DARK }; });
  return made([
    { path: true, radial: 8, capLift: 0.002, rings: stick },
    // silver wire and a bit of leather, where his finger goes
    rod([[0, 0.038, bend(0.09)], [0, 0.095, bend(0.17)]], 0.0062, 0.0062, 0xc8ccd2, 8), rod([[0, 0.020, bend(0.07)], [0, 0.040, bend(0.10)]], 0.0068, 0.0068, 0x2a1a12, 8),
    block(0.011, 0.046, 0.020, 0, -0.002, -0.014, 0x1a1412), ball(0.0062, 0.0052, 0.0052, 0, -0.002, -0.014, 0xe8e2d4, 8), block(0.0125, 0.008, 0.006, 0, 0.020, -HAIR + 0.002, 0xcfd2d6),
    { path: true, radial: 6, rings: [[STICK - 0.014, -0.002, 0.004], [STICK - 0.004, -0.012, 0.0042], [STICK - 0.002, -HAIR, 0.0046]].map(([y, z, r]) => ({ p: [0, y, z], rx: r, rz: 0.006, c: DARK })) },
    block(0.0085, STICK - 0.024, 0.0014, 0, STICK / 2 + 0.008, -HAIR, 0xf0ead8),
  ]);
}

/* ------------------------------------------------------------
   The lute: the middle of its bowl at the origin, its neck up +y, its
   face to +z and the round back of it to -z.
   ------------------------------------------------------------ */
const PEAR = along([[0, 0], [0.01, 0.034], [0.035, 0.066], [0.08, 0.098], [0.15, 0.125], [0.24, 0.142], [0.34, 0.148], [0.44, 0.144], [0.55, 0.131], [0.66, 0.110], [0.77, 0.084], [0.88, 0.056], [0.96, 0.036], [1, 0.030]]);
const FOOT = -0.19, BODY = 0.40, TOPS = 0.21, NECK = 0.47;

export function makeLute() {
  const FACE = 0xdcb277, RIBS = [0x6e3c1c, 0x94592c], EBONY = 0x241a14, parts = [], yOf = t => FOOT + BODY * t;
  parts.push(sheet(8, 26, (u, v) => { const t = 0.5 - 0.5 * Math.cos(PI * v), q = u * 2 - 1; return [q * PEAR(t), yOf(t), 0, tint(FACE, 1.05 - 0.22 * q * q)]; }));
  // the back is staves, one light and one dark, with a hard edge between them
  const N = 11;
  for (let i = 0; i < N; i++) parts.push(sheet(3, 24, (u, v) => {
    const t = 0.5 - 0.5 * Math.cos(PI * v), a = PI * (i + u) / N, w = PEAR(t);
    return [-Math.cos(a) * w, yOf(t), -Math.sin(a) * w * 0.94, RIBS[i % 2]];
  }, true));
  for (const s of [-1, 1]) parts.push(rod(Array.from({ length: 21 }, (_, i) => { const t = 0.5 - 0.5 * Math.cos(PI * i / 20); return [s * PEAR(t), yOf(t), 0.0005]; }), 0.0026, 0.0026, EBONY, 5));
  // the rose: a dark hole with a knot cut across it
  const ry = 0.045, ring = r => { const q = new THREE.TorusGeometry(r, 0.0016, 4, 26); return { shape: q, c: r > 0.045 ? EBONY : 0xb98a50, at: new THREE.Matrix4().makeTranslation(0, ry, 0.0016) }; };
  parts.push({ shape: new THREE.CircleGeometry(0.043, 26), c: 0x1c120c, at: new THREE.Matrix4().makeTranslation(0, ry, 0.0012) }, ring(0.049), ring(0.043), ring(0.022));
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, b = a + TAU / 3; parts.push(rod([[Math.cos(a) * 0.043, ry + Math.sin(a) * 0.043, 0.0018], [Math.cos(b) * 0.043, ry + Math.sin(b) * 0.043, 0.0018]], 0.0022, 0.0010, 0xb98a50, 4)); }
  // bridge, neck, frets
  const low = -0.115;
  parts.push(block(0.135, 0.016, 0.010, 0, low, 0.005, EBONY), ball(0.012, 0.007, 0.004, -0.072, low, 0.003, EBONY, 8), ball(0.012, 0.007, 0.004, 0.072, low, 0.003, EBONY, 8));
  const wide = y => lerp(0.029, 0.023, (y - TOPS) / (NECK - TOPS));
  parts.push({ path: true, radial: 12, rings: [TOPS - 0.03, TOPS + 0.02, 0.33, NECK].map(y => ({ p: [0, y, -0.012], rx: wide(y), rz: 0.0135, c: RIBS[0] })) });
  parts.push({ shape: new THREE.BoxGeometry(0.049, NECK - 0.13, 0.004), c: EBONY, at: new THREE.Matrix4().makeTranslation(0, (NECK + 0.13) / 2, 0.002) });
  for (let i = 1; i <= 8; i++) { const y = NECK - (NECK - low) * (1 - Math.pow(2, -i / 12)); parts.push(block(0.051, 0.0022, 0.0022, 0, y, 0.0045, 0xd8c8a0)); }
  parts.push(block(0.050, 0.005, 0.011, 0, NECK, 0.003, 0xefe6d0));
  // the peg box, bent sharply back, and six pegs to a side
  const [by, bz] = [0.22, -0.975], down = d => [0, NECK + 0.004 + by * d, -0.006 + bz * d];
  parts.push({ path: true, radial: 8, capLift: 0.004, rings: [0, 0.05, 0.12, 0.165].map(d => ({ p: down(d), rx: lerp(0.023, 0.015, d / 0.165), rz: lerp(0.012, 0.008, d / 0.165), c: RIBS[0] })) });
  for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, [, y, z] = down(0.026 + i * 0.0112); parts.push(peg(s, 0.012, 0.038, y, z, 0.0026, EBONY), ball(0.007, 0.0035, 0.007, s * 0.043, y, z, EBONY, 7)); }
  for (let i = 0; i < 6; i++) { const q = (i - 2.5) / 2.5, [, y, z] = down(0.03 + i * 0.02); parts.push(rod([[q * 0.052, low, 0.012], [q * 0.019, NECK, 0.0095], [q * 0.012, y + 0.010, z]], 0.0011, 0.0011, 0xefe4c8, 4)); }
  return made(parts);
}

/* ------------------------------------------------------------
   The flute: played across the mouth, which is at the origin, with the
   length of it out along -x and its holes on top.
   ------------------------------------------------------------ */
export function makePipe() {
  const BOX = 0x7e5028, HORN = 0x2a1c14, turn = [[0.085, 0.0128, HORN], [0.066, 0.0140, HORN], [0.062, 0.0125, BOX], [-0.10, 0.0125, BOX], [-0.102, 0.0155, HORN], [-0.118, 0.0155, HORN], [-0.120, 0.0120, BOX], [-0.31, 0.0112, BOX], [-0.312, 0.0145, HORN], [-0.326, 0.0145, HORN], [-0.328, 0.0110, BOX], [-0.42, 0.0104, BOX], [-0.424, 0.0135, HORN], [-0.436, 0.0135, HORN]];
  const parts = [{ path: true, radial: 14, across: [0, 0, 1], rings: turn.map(([x, r, c]) => ({ p: [x, 0, 0], rx: r, rz: r, c })) }];
  for (const [x, r] of [[0, 0.0058], [-0.150, 0.0040], [-0.176, 0.0044], [-0.202, 0.0042], [-0.236, 0.0040], [-0.262, 0.0044], [-0.288, 0.0042]]) parts.push(ball(r, 0.0016, r * 0.85, x, x ? 0.0112 : 0.0120, 0, 0x120a06, 8));
  return made(parts);
}

/* ------------------------------------------------------------
   Holding them. All of this is in the chest's own space. A person's left
   is +x, and the rig calls that side R.
   ------------------------------------------------------------ */
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const _v = V(), _w = V(), _x = V(), _y = V(), _z = V(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion();
const _at = V(), _to = V(), _way = V(), _pole = V();

/** Stand a thing up on its own two directions: which way its length goes,
    and which way its face does. */
export function lay(k, at, length, face) {
  _y.copy(length).normalize(); _z.copy(face).addScaledVector(_y, -face.dot(_y)).normalize(); _x.crossVectors(_y, _z);
  k.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); k.position.copy(at);
}
/** Where a point of it has come to. */
const on = (k, x, y, z) => _to.set(x, y, z).applyQuaternion(k.quaternion).add(k.position);

/** Close a hand on something at `at`. `shaft` is the way that runs through
    the fist and `fingers` the way the fingers set off round it. The wrist
    goes wherever that puts it, so the thing is in the hand and not near it. */
export function grip(u, side, at, shaft, fingers, pole) {
  const palm = u.palm || (u.palm = palmOf(0.062, 1)), arm = u['arm' + side], elbow = u['elbow' + side], hand = u['hand' + side];
  _z.copy(shaft).normalize(); _y.copy(fingers).addScaledVector(_z, -fingers.dot(_z)).normalize().negate(); _x.crossVectors(_y, _z);
  _q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
  _w.set(side === 'L' ? -palm.x : palm.x, palm.y, palm.z).applyQuaternion(_q);
  reachHand(arm, elbow, hand, _v.copy(at).sub(_w), pole);
  hand.quaternion.copy(_r.copy(arm.quaternion).multiply(elbow.quaternion).invert().multiply(_q));
}

const OUT = V(0.42, -0.03, 0.90).normalize(), UP = V(-0.10, 0.99, 0.10), NECKWARD = V(0.86, 0.46, 0.14).normalize(), FRONT = V(0, 0.10, 1), ACROSS = V(1, 0, 0);

/** `beat` counts along the tune and `busy` is 0 between tunes. The body is
    posed first, by whatever else has charge of it. */
export const HELD = {
  lute(u, k, beat, busy) {
    const y = u.armL.position.y, w = Math.sin(beat * TAU * 2) * busy;
    lay(k, _at.set(-0.05, y - 0.235, 0.255), NECKWARD, FRONT);
    // one hand over the strings by the rose, brushing down them and up
    grip(u, 'L', on(k, 0.012 + w * 0.018, -0.030, 0.052), _way.set(0.45, 0.85, 0.15), _at.set(0.80, -0.55 - w * 0.12, 0.06), _pole.set(-0.9, -0.6, -0.3));
    // and the other round the neck, changing its place on it
    grip(u, 'R', on(k, 0, 0.375 - 0.035 * Math.sin(beat * 1.7) * busy, -0.004), NECKWARD, _at.set(-0.25, 0.70, 0.62), _pole.set(0.5, -1, -0.2));
  },

  fiddle(u, k, beat, busy) {
    const y = u.armL.position.y, b = k.userData.bow;
    u.neck.rotation.set(0.10, 0.30, -0.22);
    lay(k, _at.set(0.055, y + 0.062, 0.075), OUT, UP);
    grip(u, 'R', on(k, 0, 0.405 + 0.012 * Math.sin(beat * 1.3) * busy, 0.016), OUT, _at.set(-0.2, 1, 0), _pole.set(0.25, -1, -0.1));
    u.handR.rotateZ(0.05 * Math.sin(beat * 21) * busy);
    /* The hair lies on the strings, square to them, and what the arm does is
       draw it along: `run` is how much of it is between his hand and there. */
    const run = 0.33 + 0.17 * Math.sin(beat * PI) * busy, rock = 0.10 * Math.sin(beat * 0.9) * busy;
    const side = _x.set(1, 0, 0).applyQuaternion(k.quaternion), up = _y.set(0, 0, 1).applyQuaternion(k.quaternion);
    const tip = _way.copy(side).negate().addScaledVector(up, rock).normalize(), face = _at.copy(up).addScaledVector(side, rock);
    const at = on(k, 0, BOWED, stringAt(BOWED) + 0.002);
    lay(b, _pole.copy(at).addScaledVector(tip, -run).addScaledVector(face, HAIR), tip, face);
    grip(u, 'L', on(b, 0, 0.022, -0.004), _way.set(0, 1, 0).applyQuaternion(b.quaternion), _at.set(0.10, -0.62, 0.78), _pole.set(-1, -0.45, -0.1));
  },

  flute(u, k, beat, busy) {
    const y = u.neck.position.y + u.head.position.y;
    u.neck.rotation.y = 0.10;
    lay(k, _at.set(0.012, y - 0.075, 0.150), _way.set(0, 1, 0.25), _pole.set(0.04, 0, 1));
    const f = 0.10 * Math.sin(beat * 9) * busy;
    grip(u, 'L', on(k, -0.285, 0, 0), ACROSS, _at.set(0, 1, 0.1 + f), _pole.set(-0.7, -1, 0));
    grip(u, 'R', on(k, -0.165, 0, 0), ACROSS, _at.set(0, 1, 0.1 - f), _pole.set(0.6, -1, 0.3));
  },
};

/* ------------------------------------------------------------
   Between tunes
   ------------------------------------------------------------ */
const ARMS = ['neck', 'armL', 'elbowL', 'handL', 'armR', 'elbowR', 'handR'];
const _was = ARMS.map(() => new THREE.Quaternion()), _k = new THREE.Quaternion(), _p = V(), _bk = new THREE.Quaternion(), _bp = V();
const LOW = V(0, 0.92, 0.38), ASIDE = V(1, 0, 0), KNUCKLES = V(-0.55, 0, 0.84), BACKWARD = V(0.3, -1, -0.9);

/** Playing it, or going somewhere with it. `carry` is 0 up and playing and 1
    down at his side by the neck, in the one hand, with the other free. */
export function hold(u, beat, busy, carry) {
  const k = u.tool, b = k.userData.bow;
  if (carry <= 0) { HELD[u.plays](u, k, beat, busy); return; }
  ARMS.forEach((j, i) => _was[i].copy(u[j].quaternion));
  const up = [];
  if (carry < 1) {
    HELD[u.plays](u, k, beat, busy);
    for (const j of ARMS) up.push(u[j].quaternion.clone());
    _p.copy(k.position); _k.copy(k.quaternion);
    if (b) { _bp.copy(b.position); _bk.copy(b.quaternion); }
  }
  ARMS.forEach((j, i) => u[j].quaternion.copy(_was[i]));
  const at = V(0.275, u.armR.position.y - 0.475, 0.07);
  grip(u, 'R', at, LOW, KNUCKLES, BACKWARD);
  if (u.plays === 'flute') {                              // it runs along x, so it is stood on that
    _x.copy(LOW).normalize(); _y.crossVectors(ASIDE, _x).normalize(); _z.crossVectors(_x, _y);
    k.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); k.position.copy(at).addScaledVector(_x, 0.165);
  } else {
    const held = u.plays === 'lute' ? 0.40 : 0.41;
    lay(k, at, LOW, ASIDE); k.position.addScaledVector(_y.copy(LOW).normalize(), -held);
    if (b) { lay(b, at, _w.copy(LOW).negate(), ASIDE); b.position.x += 0.030; }
  }
  if (carry < 1) {
    ARMS.forEach((j, i) => u[j].quaternion.slerp(up[i], 1 - carry));
    k.position.lerp(_p, 1 - carry); k.quaternion.slerp(_k, 1 - carry);
    if (b) { b.position.lerp(_bp, 1 - carry); b.quaternion.slerp(_bk, 1 - carry); }
  }
}

/** Put a person's own right hand out to a point in the world: to take a hand
    that is there, or flat on a shoulder. `k` is how far out it has come. */
export function reachOut(obj, x, y, z, k, flat) {
  const u = obj.userData;
  ['armL', 'elbowL', 'handL'].forEach((j, i) => _was[i].copy(u[j].quaternion));
  obj.updateMatrixWorld(true);
  const at = u.chest.worldToLocal(V(x, y, z));
  grip(u, 'L', at, flat ? ACROSS : V(0, 1, 0), V(0, 0, 1), V(-0.5, -1, -0.2));
  ['armL', 'elbowL', 'handL'].forEach((j, i) => u[j].quaternion.slerp(_was[i], 1 - k));
}

/** A set of silver pipes, on the breast of whoever has won them. */
export function makePin(u) {
  const parts = [block(0.066, 0.008, 0.008, 0, -0.010, 0.002, 0xb08a48)];
  for (let i = 0; i < 6; i++) { const h = 0.052 - i * 0.006; parts.push(rod([[(i - 2.5) * 0.0105, 0.010 - h, 0], [(i - 2.5) * 0.0105, 0.010, 0]], 0.0050, 0.0050, 0xe4e8ee, 7)); }
  const pin = made(parts);
  pin.position.set(0.075, u.armL.position.y - 0.10, 0.150);
  u.chest.add(pin);
  return pin;
}
