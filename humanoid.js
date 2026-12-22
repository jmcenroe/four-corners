/* ============================================================
   HUMANOID — one parametric body, used for the hero and for every
   two-legged enemy. Everything below becomes a single skinned mesh.
   ============================================================ */

import { buildBody, skinnedOutline } from './skin.js';
import { surfaceRaw, solid, isInk } from './look.js';

const THREE = window.THREE;

// renamed in r154; support both so the rim survives a three upgrade
const OUTPUT_CHUNK = parseInt((THREE.REVISION || '160'), 10) >= 154
  ? '#include <opaque_fragment>' : '#include <output_fragment>';

let GRADIENT = null;
export function setHumanoidGradient(g) { GRADIENT = g; }

const RIM_VERT_HOOK = `#include <common>
  uniform vec3 uRimC; uniform float uRimS; uniform float uRimP;`;

export function bodyMaterial() {
  return surfaceRaw({ vertexColors: true, kind: 'cloth' }, m => {
    // the rim is a flat-shading device: under a real environment probe the
    // sky already lights the edges, and adding this on top only washes them
    if (!isInk()) return;
    m.onBeforeCompile = shader => {
      shader.uniforms.uRimC = { value: new THREE.Color(0xcfe6ff) };
      shader.uniforms.uRimS = { value: 0.13 };
      shader.uniforms.uRimP = { value: 4.2 };
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', RIM_VERT_HOOK)
        .replace(OUTPUT_CHUNK, `
          {
            float ndv = clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);
            // pale cloth was blowing out; weight the rim down as the surface
            // gets brighter so it stays an edge rather than a glow
            float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
            outgoingLight += uRimC * pow(1.0 - ndv, uRimP) * uRimS
              * (0.3 + 0.7 * diffuseColor.rgb) * (1.0 - 0.6 * lum);
          }
          ${OUTPUT_CHUNK}`);
    };
    m.customProgramCacheKey = () => 'bodyRim';
  });
}

const lerp = (a, b, t) => a + (b - a) * t;
const shade = (hex, k) => new THREE.Color(hex).multiplyScalar(k).getHex();
const toonCache = new Map();
function toon(color, kind = 'skin') {
  const key = color + ':' + kind;
  if (!toonCache.has(key)) toonCache.set(key, solid(color, kind));
  return toonCache.get(key);
}

/* ------------------------------------------------------------
   cfg:
     hipY, torso, neckLen, headR, waist, chest, neckR
     shoulderX, upper, fore, armR, stance, thigh, shin, legR
     skirt (bool), hunch
     palette: { body, bodyDark, limb, skin, belt, boot, accent, trim }
     head: 'human' | 'snout' | 'lizard' | 'skull'
   ------------------------------------------------------------ */
export function buildHumanoid(cfg) {
  const C = cfg.palette;
  const yHips = cfg.hipY;
  const ySpine = yHips + cfg.torso * 0.30;
  const yChest = yHips + cfg.torso * 0.64;
  const yShoulder = yHips + cfg.torso * 0.86;
  const yNeck = yHips + cfg.torso;
  const yHead = yNeck + cfg.neckLen;
  const yKnee = yHips - cfg.thigh;
  const yFoot = yKnee - cfg.shin;
  const yElbow = yShoulder - cfg.upper;
  const yHand = yElbow - cfg.fore;

  const defs = [
    { name: 'hips', pos: [0, yHips, 0] },
    { name: 'spine', parent: 'hips', pos: [0, ySpine - yHips, 0] },
    { name: 'chest', parent: 'spine', pos: [0, yChest - ySpine, 0] },
    { name: 'neck', parent: 'chest', pos: [0, yNeck - yChest, 0] },
    { name: 'head', parent: 'neck', pos: [0, yHead - yNeck, 0] },
  ];
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'L' : 'R';
    defs.push({ name: 'shoulder' + k, parent: 'chest', pos: [s * cfg.shoulderX, yShoulder - yChest, 0] });
    defs.push({ name: 'elbow' + k, parent: 'shoulder' + k, pos: [0, -cfg.upper, 0] });
    defs.push({ name: 'hand' + k, parent: 'elbow' + k, pos: [0, -cfg.fore, 0] });
    defs.push({ name: 'hip' + k, parent: 'hips', pos: [s * cfg.stance, 0, 0] });
    defs.push({ name: 'knee' + k, parent: 'hip' + k, pos: [0, -cfg.thigh, 0] });
    defs.push({ name: 'foot' + k, parent: 'knee' + k, pos: [0, -cfg.shin, 0] });
  }

  const parts = [];
  const R = (y, rx, rz, c, w, sx = 0, sz = 0) => ({ y, rx, rz, c, w, sx, sz });

  /* ---- torso: hem, waist, chest, neck in one unbroken sweep ---- */
  const torso = [];
  if (cfg.skirt) {
    torso.push(R(yHips - cfg.torso * 0.40, cfg.waist * 1.72, cfg.waist * 1.42, C.bodyDark, [['hips', 1]]));
    torso.push(R(yHips - cfg.torso * 0.22, cfg.waist * 1.52, cfg.waist * 1.26, C.body, [['hips', 1]]));
  } else {
    torso.push(R(yHips - cfg.torso * 0.16, cfg.waist * 1.02, cfg.waist * 0.86, C.bodyDark, [['hips', 1]]));
  }
  torso.push(R(yHips - cfg.torso * 0.04, cfg.waist * 1.10, cfg.waist * 0.90, C.belt, [['hips', 1]]));
  torso.push(R(yHips + cfg.torso * 0.08, cfg.waist * 1.00, cfg.waist * 0.82, C.belt, [['hips', 0.8], ['spine', 0.2]]));
  torso.push(R(yHips + cfg.torso * 0.22, cfg.waist * 0.96, cfg.waist * 0.80, C.body, [['hips', 0.4], ['spine', 0.6]]));
  torso.push(R(yHips + cfg.torso * 0.44, lerp(cfg.waist, cfg.chest, 0.5), lerp(cfg.waist, cfg.chest, 0.4) * 0.84, C.body, [['spine', 1]]));
  torso.push(R(yHips + cfg.torso * 0.64, cfg.chest, cfg.chest * 0.76, C.body, [['spine', 0.35], ['chest', 0.65]]));
  torso.push(R(yShoulder, cfg.chest * 1.02, cfg.chest * 0.78, C.body, [['chest', 1]]));
  torso.push(R(yHips + cfg.torso * 0.94, cfg.chest * 0.72, cfg.chest * 0.6, C.trim, [['chest', 0.85], ['neck', 0.15]]));
  torso.push(R(yNeck, cfg.neckR, cfg.neckR * 0.92, C.skin, [['neck', 1]]));
  torso.push(R(yNeck + cfg.neckLen * 0.45, cfg.neckR * 0.95, cfg.neckR * 0.9, C.skin, [['neck', 0.6], ['head', 0.4]]));
  torso.push(R(yNeck + cfg.neckLen * 0.85, cfg.neckR * 0.9, cfg.neckR * 0.88, C.skin, [['neck', 0.2], ['head', 0.8]]));
  parts.push({ rings: torso, radial: 14, capLift: cfg.skirt ? 0.02 : 0.05 });

  /* ---- head ---- */
  const hr = cfg.headR;
  const W = [['head', 1]];
  // E() takes width, face depth and skull depth separately, plus how far the
  // ring sits forward or back, so the profile can be an egg rather than a ball.
  const E = (y, rx, rzF, rzB, c, sz) => ({ y, rx, rzF, rzB, rz: rzF, c, w: W, sz: sz || 0 });
  const head = cfg.head === 'human' ? [
    E(yHead - hr * 1.10, hr * 0.22, hr * 0.30, hr * 0.22, C.skin, hr * 0.06),  // chin point
    E(yHead - hr * 0.96, hr * 0.36, hr * 0.52, hr * 0.38, C.skin, hr * 0.05),  // chin
    E(yHead - hr * 0.76, hr * 0.52, hr * 0.72, hr * 0.52, C.skin, hr * 0.02),  // jaw line
    E(yHead - hr * 0.54, hr * 0.66, hr * 0.84, hr * 0.68, C.skin, 0),          // jaw hinge
    E(yHead - hr * 0.30, hr * 0.76, hr * 0.88, hr * 0.82, C.skin, -hr * 0.02), // cheekbone
    E(yHead - hr * 0.08, hr * 0.81, hr * 0.88, hr * 0.92, C.skin, -hr * 0.04), // eye line
    E(yHead + hr * 0.16, hr * 0.82, hr * 0.87, hr * 0.99, C.skin, -hr * 0.05), // brow
    E(yHead + hr * 0.42, hr * 0.80, hr * 0.84, hr * 1.04, cfg.hair || C.skin, -hr * 0.06),
    E(yHead + hr * 0.72, hr * 0.72, hr * 0.74, hr * 0.98, cfg.hair || C.skin, -hr * 0.07), // crown
    E(yHead + hr * 1.00, hr * 0.56, hr * 0.56, hr * 0.76, cfg.hair || C.skin, -hr * 0.08),
    E(yHead + hr * 1.22, hr * 0.28, hr * 0.28, hr * 0.40, cfg.hair || C.skin, -hr * 0.08),
  ] : [
    R(yHead - hr * 0.96, hr * 0.26, hr * 0.30, C.skin, W),
    R(yHead - hr * 0.66, hr * 0.60, hr * 0.70, C.skin, W),
    R(yHead - hr * 0.30, hr * 0.84, hr * 0.94, C.skin, W),
    R(yHead + hr * 0.06, hr * 0.96, hr * 1.02, C.skin, W),
    R(yHead + hr * 0.46, hr * 0.93, hr * 0.96, cfg.hair || C.skin, W),
    R(yHead + hr * 0.94, hr * 0.38, hr * 0.40, cfg.hair || C.skin, W),
  ];
  parts.push({ rings: head, radial: 28, capLift: hr * 0.14 });

  /* ---- snout or muzzle, swept forward out of the same surface ---- */
  if (cfg.head === 'snout' || cfg.head === 'lizard') {
    const long = cfg.head === 'lizard' ? hr * 1.9 : hr * 1.25;
    const sn = [];
    const steps = 4;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      sn.push({
        p: [0, yHead - hr * (0.06 + t * 0.16), hr * 0.5 + long * t],
        rx: hr * lerp(0.56, 0.24, t), rz: hr * lerp(0.46, 0.2, t),
        c: i > steps - 2 ? C.bodyDark : C.skin, w: [['head', 1]],
      });
    }
    parts.push({ rings: sn, radial: 10, axis: 'z', capLift: hr * 0.1 });
  }

  /* ---- ears ---- */
  if (cfg.head === 'human') {
    for (const s of [-1, 1]) {
      const e = [];
      const steps = 4;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        e.push({
          p: [s * (hr * 0.7 + t * hr * 0.26), yHead - hr * 0.02 + t * hr * 0.2, -hr * 0.12 - t * hr * 0.12],
          rx: hr * lerp(0.17, 0.035, t), rz: hr * lerp(0.2, 0.05, t),
          c: C.skin, w: [['head', 1]],
        });
      }
      parts.push({ rings: e, radial: 7, capLift: 0.004 });
    }
  }

  /* ---- arms: shoulder to hand in one tube ---- */
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'L' : 'R';
    const x = s * cfg.shoulderX;
    const a = [];
    const stops = [
      [0.00, cfg.armR * 1.34, C.body],
      [0.22, cfg.armR * 1.06, C.body],
      [0.44, cfg.armR * 0.96, cfg.sleeve || C.limb],
      [0.58, cfg.armR * 0.90, C.skin],
      [0.82, cfg.armR * 0.80, C.skin],
      [0.88, cfg.armR * 0.72, cfg.cuff || C.skin],
      // a closed hand, narrow across and deep front to back, about its own joint
      [0.95, cfg.armR * 0.86, C.skin, 0.82],
      [1.04, cfg.armR * 1.04, C.skin, 0.74],
      [1.15, cfg.armR * 0.90, C.skin, 0.66],
    ];
    for (const [t, r, c, thin = 1] of stops) {
      const y = lerp(yShoulder, yHand, t);
      const b = Math.max(0, Math.min(1, (t - 0.30) / 0.30));
      const b2 = Math.max(0, Math.min(1, (t - 0.78) / 0.18));
      const w = b2 > 0
        ? [['elbow' + k, 1 - b2], ['hand' + k, b2]]
        : [['shoulder' + k, 1 - b], ['elbow' + k, b]];
      a.push(R(y, r * thin, r, c, w, x, 0));
    }
    parts.push({ rings: a, radial: 10, capLift: cfg.armR * 0.5 });
  }

  /* ---- legs ---- */
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'L' : 'R';
    const x = s * cfg.stance;
    const l = [];
    const stops = [
      [0.00, cfg.legR * 1.22, C.limb],
      [0.26, cfg.legR * 1.02, C.limb],
      [0.50, cfg.legR * 0.92, C.limb],
      [0.62, cfg.legR * 0.98, C.boot],
      [0.86, cfg.legR * 0.86, C.boot],
      [1.00, cfg.legR * 0.84, C.boot],
    ];
    for (const [t, r, c] of stops) {
      const y = lerp(yHips, yFoot, t);
      const b = Math.max(0, Math.min(1, (t - 0.34) / 0.28));
      const b2 = Math.max(0, Math.min(1, (t - 0.84) / 0.16));
      const w = b2 > 0
        ? [['knee' + k, 1 - b2], ['foot' + k, b2]]
        : [['hip' + k, 1 - b], ['knee' + k, b]];
      l.push(R(y, r, r, c, w, x, 0));
    }
    parts.push({ rings: l, radial: 10, capLift: 0.01 });

    // boot: a flattened, forward-reaching ellipse rather than a separate block
    const bw = cfg.legR * 1.2;
    parts.push({
      radial: 10, capLift: 0.01,
      rings: [
        R(yFoot + cfg.legR * 1.15, bw * 0.78, bw * 0.9, C.accent || C.boot, [['foot' + k, 1]], x, cfg.legR * 0.1),
        R(yFoot + cfg.legR * 0.55, bw * 0.92, bw * 1.45, C.boot, [['foot' + k, 1]], x, cfg.legR * 0.42),
        R(yFoot + cfg.legR * 0.08, bw * 0.86, bw * 1.55, C.boot, [['foot' + k, 1]], x, cfg.legR * 0.5),
      ],
    });
  }

  /* ---- the face, pushed and pulled out of the head surface ---- */
  /* ---- the face: sculpted, then painted.
     Order matters — the highlights go down first and the shadows last, or a
     cheekbone highlight wipes out the eye socket it overlaps. ---- */
  const features = [];
  if (cfg.head === 'human') {
    const eyeY = yHead - hr * 0.06, eyeX = hr * 0.33, eyeZ = hr * 0.76;
    const dark = shade(C.skin, 0.6), mid = shade(C.skin, 0.78), lit = shade(C.skin, 1.12);
    const lights = [], shadows = [];

    for (const s of [-1, 1]) {
      lights.push({ p: [s * eyeX, eyeY + hr * 0.26, eyeZ * 0.96], r: hr * 0.46,
        amount: hr * 0.125, dir: [s * 0.22, 0.2, 1], tint: lit, tintAmt: 0.55 });   // brow ridge
      lights.push({ p: [s * hr * 0.6, yHead - hr * 0.34, hr * 0.5], r: hr * 0.32,
        amount: hr * 0.05, tint: lit, tintAmt: 0.4 });                              // cheekbone
      shadows.push({ p: [s * eyeX, eyeY, eyeZ], r: hr * 0.4,
        amount: -hr * 0.155, dir: [0, 0, 1], tint: dark, tintAmt: 1.0 });           // eye socket
      shadows.push({ p: [s * hr * 0.8, yHead + hr * 0.1, hr * 0.0], r: hr * 0.5,
        amount: -hr * 0.03, tint: mid, tintAmt: 0.7 });                             // temple
      shadows.push({ p: [s * hr * 0.2, yHead - hr * 0.36, hr * 0.74], r: hr * 0.13,
        amount: -hr * 0.035, dir: [0, 0, 1], tint: mid, tintAmt: 0.8 });            // nasolabial
    }

    lights.push({ p: [0, yHead - hr * 0.1, hr * 0.8], r: hr * 0.24,
      amount: hr * 0.32, dir: [0, -0.18, 1], tint: lit, tintAmt: 0.65 });           // nose
    lights.push({ p: [0, yHead + hr * 0.1, hr * 0.8], r: hr * 0.15,
      amount: hr * 0.07, dir: [0, 0.3, 1], tint: lit, tintAmt: 0.5 });              // bridge
    lights.push({ p: [0, yHead - hr * 0.82, hr * 0.56], r: hr * 0.36,
      amount: hr * 0.07, dir: [0, -0.35, 1], tint: lit, tintAmt: 0.3 });            // chin

    shadows.push({ p: [0, yHead - hr * 0.26, hr * 0.76], r: hr * 0.16,
      amount: -hr * 0.05, dir: [0, 0, 1], tint: mid, tintAmt: 0.85 });              // under the nose
    shadows.push({ p: [0, yHead - hr * 0.46, hr * 0.74], r: hr * 0.2,
      amount: -hr * 0.08, dir: [0, 0, 1], tint: 0xa05a48, tintAmt: 0.95 });         // mouth
    shadows.push({ p: [0, yHead - hr * 1.0, hr * 0.2], r: hr * 0.6,
      amount: 0, tint: dark, tintAmt: 0.85 });                                      // under the jaw
    shadows.push({ p: [0, yHead + hr * 0.5, -hr * 0.8], r: hr * 0.85,
      amount: 0, tint: mid, tintAmt: 0.5 });                                        // back of the skull

    features.push(...lights, ...shadows);
  }

  const material = bodyMaterial();
  const { mesh, bones, skeleton } = buildBody(defs, parts, material, features);

  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  body.add(mesh);
  // The shell is pushed along the normal, so on a thin limb a thick line eats
  // the limb. Scale it to the narrowest part of the body.
  const thin = Math.min(cfg.armR, cfg.legR);
  const ink = new THREE.Color(C.body).multiplyScalar(0.14).getHex();
  const outline = skinnedOutline(mesh, Math.min(cfg.ink || 0.022, thin * 0.24), ink);
  body.add(outline);

  /* eyes sit down inside the carved sockets, under a lid and a brow */
  const eyes = new THREE.Group();
  bones.head.add(eyes);
  const faceY = cfg.head === 'human' ? yHead - hr * 0.06 : yHead + hr * 0.18;
  const faceZ = cfg.head === 'human' ? hr * 0.8 : hr * 0.72;
  const faceX = cfg.head === 'human' ? hr * 0.33 : hr * 0.4;
  const eyeR = hr * (cfg.head === 'human' ? 0.27 : 0.22);
  for (const s of [-1, 1]) {
    const lx = s * faceX, ly = faceY - yHead, lz = faceZ;

    const white = new THREE.Mesh(new THREE.SphereGeometry(eyeR, 12, 10),
      new THREE.MeshBasicMaterial({ color: cfg.eyeWhite || 0xf7f3e6 }));
    white.position.set(lx, ly, lz - eyeR * 0.3);
    white.scale.set(1.08, 1.0, 0.62);
    white.userData.noOutline = true;
    eyes.add(white);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(eyeR * 0.62, 10, 8),
      new THREE.MeshBasicMaterial({ color: cfg.eyeIris || 0x2f4f78 }));
    iris.position.set(lx + s * eyeR * 0.05, ly - eyeR * 0.03, lz + eyeR * 0.06);
    iris.scale.set(1, 1.15, 0.5);
    iris.userData.noOutline = true;
    eyes.add(iris);

    // the lid is the single thing that stops an eye reading as a sticker
    const lid = new THREE.Mesh(new THREE.SphereGeometry(eyeR * 1.22, 12, 8,
      0, Math.PI * 2, 0, Math.PI * 0.46), toon(C.skin));
    lid.position.set(lx, ly + eyeR * 0.18, lz - eyeR * 0.5);
    lid.scale.set(1.05, 0.85, 0.72);
    lid.rotation.x = -0.35;
    lid.userData.noOutline = true;
    eyes.add(lid);

    const lash = new THREE.Mesh(new THREE.TorusGeometry(eyeR * 0.92, eyeR * 0.13, 5, 10, Math.PI * 0.9),
      new THREE.MeshBasicMaterial({ color: cfg.lashColor || 0x3a2c22 }));
    lash.position.set(lx, ly + eyeR * 0.1, lz - eyeR * 0.3);
    lash.rotation.set(-0.3, 0, Math.PI * 0.05 * -s);
    lash.scale.set(1, 0.8, 1);
    lash.userData.noOutline = true;
    eyes.add(lash);

    if (cfg.head === 'human') {
      const brow = new THREE.Mesh(new THREE.BoxGeometry(eyeR * 1.5, eyeR * 0.3, eyeR * 0.3),
        toon(cfg.browColor || 0x7a3f20));
      brow.position.set(lx, ly + eyeR * 1.18, lz - eyeR * 0.08);
      brow.rotation.z = -s * 0.22;
      brow.userData.noOutline = true;
      eyes.add(brow);
    }
  }

  if (cfg.head === 'human') {
    // the nose as a real wedge, and the mouth as a drawn line; both survive
    // flat shading in a way a gentle displacement does not
    const nose = new THREE.Mesh(new THREE.ConeGeometry(hr * 0.15, hr * 0.34, 5),
      toon(shade(C.skin, 0.97)));
    nose.position.set(0, -hr * 0.22, hr * 0.8);
    nose.rotation.set(Math.PI * 0.46, Math.PI / 5, 0);
    nose.scale.set(0.85, 1, 0.75);
    nose.userData.noOutline = true;
    eyes.add(nose);

    const mouth = new THREE.Mesh(new THREE.TorusGeometry(hr * 0.19, hr * 0.032, 5, 12, Math.PI * 0.78),
      new THREE.MeshBasicMaterial({ color: 0x8c4a3c }));
    mouth.position.set(0, -hr * 0.52, hr * 0.7);
    mouth.rotation.set(0.25, 0, Math.PI + Math.PI * 0.11);
    mouth.userData.noOutline = true;
    eyes.add(mouth);
  }

  return {
    root, body, mesh, outline, bones, skeleton, eyes,
    y: { yHips, yChest, yShoulder, yNeck, yHead, yHand, yFoot, hr },
  };
}
