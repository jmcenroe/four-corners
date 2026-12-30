/* ============================================================
   HUMANOID — one parametric body, used for the hero and for every
   two-legged enemy. Everything below becomes a single skinned mesh.
   ============================================================ */

import { buildBody, skinnedOutline } from './skin.js';
import { surfaceRaw, isInk } from './look.js';
import { humanHead, boneHead, onSkull, onFace, looks } from './face.js';

const THREE = window.THREE;

// renamed in r154; support both so the rim survives a three upgrade
const OUTPUT_CHUNK = parseInt((THREE.REVISION || '160'), 10) >= 154
  ? '#include <opaque_fragment>' : '#include <output_fragment>';

let GRADIENT = null;
export function setHumanoidGradient(g) { GRADIENT = g; }

const RIM_VERT_HOOK = `#include <common>
  uniform vec3 uRimC; uniform float uRimS; uniform float uRimP;`;

/* How much of the sky's light a figure takes, against 0.40 for the world. */
const BODY_SKY = 0.85;

/* Hair, drawn. The net under it is thirty squares round, and one colour to a corner
   makes a cap of it. So each corner says which hair it is on (`fibre`), and between
   them the picture is cut into locks, clumps and hairs that catch the light
   one by one (`thick` past 1 is how it curls), each size fading out before it is finer than a dot. Where the
   hair is thin there is `scalp` between them, which makes a hairline of an edge. */
const STRANDS = `
  varying vec3 vFibre;
  uniform vec3 uScalp;
  float hairHash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
  float hairLine(float x) { float i = floor(x), f = fract(x); return mix(hairHash(i), hairHash(i + 1.0), f * f * (3.0 - 2.0 * f)); }
  float hairAt(float s, vec3 k) { return 0.5 + (hairLine(s * 8.0) - 0.5) * 0.26 * k.x + (hairLine(s * 24.0 + 7.0) - 0.5) * 0.44 * k.y + (hairLine(s * 70.0 + 3.0) - 0.5) * 0.55 * k.z; }`;
function strands(shader, scalp) {
  shader.uniforms.uScalp = { value: new THREE.Color(scalp) };
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\n  attribute vec3 fibre;\n  varying vec3 vFibre;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vFibre = fibre;');
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>' + STRANDS)
    .replace('#include <color_fragment>', `#include <color_fragment>
      float hairCurl = max(0.0, vFibre.z - 1.0), hairS = vFibre.x + 0.018 * sin(vFibre.y * 7.0 + vFibre.x * 5.0)
        + 0.055 * hairCurl * sin(vFibre.y * 22.0 + vFibre.x * 5.0 + 7.0 * hairLine(vFibre.x * 3.0)), hairDx = dFdx(hairS), hairDy = dFdy(hairS), hairUp = 0.0;
      if (vFibre.z > 0.004) {
        float w = abs(hairDx) + abs(hairDy);
        vec3 k = 1.0 - smoothstep(vec3(0.35), vec3(1.0), w * vec3(8.0, 24.0, 70.0));
        float n = hairAt(hairS, k), e = 0.006 + w * 0.5;
        hairUp = (hairAt(hairS + e, k) - hairAt(hairS - e, k)) / (2.0 * e);
        diffuseColor.rgb *= 0.55 + 0.90 * n;
        diffuseColor.rgb = mix(uScalp, diffuseColor.rgb, smoothstep(n - 0.16, n + 0.16, vFibre.z * 1.5 - 0.20));
      }`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n      if (vFibre.z > 0.5) roughnessFactor = 0.52;')
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {
        vec3 px = dFdx(vViewPosition), py = dFdy(vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px);
        float d = dot(px, r1), h = clamp(hairUp, -9.0, 9.0) * 0.0035;
        if (hairUp != 0.0) normal = normalize(abs(d) * normal - sign(d) * h * (hairDx * r1 + hairDy * r2));
      }`);
}

export function bodyMaterial(extra = {}, scalp = null) {
  /* No grain: it is hashed from where a thing is in the world, so on a man
     walking it crawls over him. And more sky than a rock gets, because the
     side of someone you look at all day is the side the sun is not on. */
  return surfaceRaw({ vertexColors: true, kind: 'cloth', grain: 0, envIntensity: BODY_SKY, ...extra }, m => {
    /* The sky is blue and the grass is green, and a face in shade lit by
       those and nothing else is the colour of neither. Warm what the sky
       gives him, and only that: the sun is already warm. */
    m.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_maps>',
        `#include <lights_fragment_maps>
        #ifdef USE_ENVMAP
          iblIrradiance *= vec3(1.18, 1.02, 0.86);
        #endif`);
      if (scalp !== null) strands(shader, scalp);
    };
    m.customProgramCacheKey = () => scalp !== null ? 'bodyHair' : 'bodyWarm';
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
const TAU = Math.PI * 2;
const step01 = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/* ------------------------------------------------------------
   cfg:
     hipY, torso, neckLen, headR, waist, chest, neckR
     shoulderX, upper, fore, armR, stance, thigh, shin, legR
     skirt: 0 none, else how far the coat hangs below the hips, in torsos
     flare: how much wider that is at its hem than at the hips (1.18)
     robe: reaches the ground and hides the legs; a number stops it that far up
     sleeve, cuff, hair, hairStyle ('short' | 'long' | 'falling' | 'balding' | 'bald'), beard, goatee
     faceWide, faceLong: a round face or a long one, 1 being neither
     slick: hair combed straight back off the forehead and behind the ears
     curl: 0 to 1, how curly he is, beard most of all; left out, it goes by `curlOf`
     bound: something is tied round his head, and the hair lies flat under it
     hairFall: how far down the falling kind comes, in heads from the middle of his
     stern: 0 to 1, brows drawn down to the nose, narrowed eyes and hollow cheeks
     angry: 0 to 1, a snarl, brows on the eyelids and teeth showing
     aged: 0 to 1, lines in the face, and hair combed back off it
     grime: 0 to 1, mud up to the knee and smoke and grease above it
     stains: colours a hand has picked up, wrist to fingertips
     fine: the hero, who is always close to the camera
     palette: { body, bodyDark, limb, skin, belt, boot, accent, trim }
     head: 'human' | 'skull' | 'none'
   ------------------------------------------------------------ */
export { onSkull, onFace, looks };
/* How big a hand is against its arm, and where in it a thing is held:
   the hollow of the fingers, not the wrist. `side` is -1 for L, 1 for R. */
const handSize = armR => armR / 0.072 * 1.28;
export const palmOf = (armR, side) => new THREE.Vector3(-side * 0.024, -0.066, 0.004).multiplyScalar(handSize(armR));

/** Put `thing` in a hand, 'L' or 'R', `off` from the middle of the palm. This is
    the only way anything gets into one: hung on the bone itself it is at the
    wrist, and hung at the other hand's palm it is on the back of this one. */
export function inHand(u, side, thing, off = [0, 0, 0], armR = u.wrist) {
  thing.position.copy(palmOf(armR, side === 'L' ? -1 : 1));
  thing.position.x += off[0]; thing.position.y += off[1]; thing.position.z += off[2];
  u['hand' + side].add(thing);
}

/* Weeks of the same clothes: mud from the ground up to the knee, and blots of
   smoke and grease over the rest. Not on his face, which has its own. */
function soil(geo, k, top, foot) {
  const p = geo.attributes.position, c = geo.attributes.color, a = new THREE.Color(), MUD = new THREE.Color(0x3a2e20), SOOT = new THREE.Color(0x17120d);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (y > top) continue;
    const blot = Math.sin(x * 21 + y * 9) * Math.sin(y * 17 - z * 13) * Math.sin(z * 23 + x * 7 + 2), wet = step01(top * 0.45, foot, y + blot * 0.12);
    a.fromBufferAttribute(c, i).lerp(MUD, wet * 0.62 * k).lerp(SOOT, Math.max(0, blot) * 0.45 * k);
    c.setXYZ(i, a.r, a.g, a.b);
  }
}

export function buildHumanoid(cfg) {
  const C = cfg.palette, fine = !!cfg.fine;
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

  const parts = [], n = fine ? 3 : 2;
  const T = cfg.torso, wa = cfg.waist, ch = cfg.chest;
  const R = (y, rx, rz, c, w, sx = 0, sz = 0) => ({ y, rx, rz, c, w, sx, sz });
  /** A ring whose front and back are not the same depth. */
  const Q = (y, rx, rzF, rzB, c, w, sz = 0) => ({ y, rx, rz: rzF, rzF, rzB, c, w, sx: 0, sz });

  /* ---- torso: belt to collar in one surface ----
     Shoulders slope off the neck and the chest is deeper than the waist;
     the line down his side is the first thing that says whether it is a
     person or a post. */
  parts.push({
    radial: fine ? 24 : 14, smooth: n, capLift: 0.01,
    rings: [
      Q(yHips - T * 0.18, wa * 0.94, wa * 0.76, wa * 0.90, C.limb, [['hips', 1]]),
      Q(yHips - T * 0.03, wa * 1.06, wa * 0.80, wa * 0.92, C.body, [['hips', 1]]),
      Q(yHips + T * 0.06, wa * 1.03, wa * 0.80, wa * 0.84, C.belt, [['hips', 0.9], ['spine', 0.1]]),
      Q(yHips + T * 0.13, wa * 1.01, wa * 0.79, wa * 0.79, C.belt, [['hips', 0.7], ['spine', 0.3]]),
      Q(yHips + T * 0.24, wa * 1.02, wa * 0.80, wa * 0.76, C.body, [['hips', 0.3], ['spine', 0.7]]),
      Q(yHips + T * 0.44, lerp(wa, ch, 0.55), lerp(wa, ch, 0.5) * 0.80, lerp(wa, ch, 0.5) * 0.80, C.body, [['spine', 0.85], ['chest', 0.15]]),
      Q(yHips + T * 0.64, ch * 0.99, ch * 0.80, ch * 0.80, C.body, [['spine', 0.3], ['chest', 0.7]]),
      Q(yHips + T * 0.80, ch * 1.09, ch * 0.78, ch * 0.80, C.body, [['chest', 1]]),
      Q(yHips + T * 0.90, ch * 0.99, ch * 0.62, ch * 0.68, C.body, [['chest', 1]]),
      Q(yHips + T * 0.965, ch * 0.60, ch * 0.48, ch * 0.54, C.body, [['chest', 1]]),
      Q(yHips + T * 1.00, cfg.neckR * 1.20, cfg.neckR * 1.18, cfg.neckR * 1.22, C.bodyDark, [['chest', 0.6], ['neck', 0.4]]),
      Q(yHips + T * 1.04, cfg.neckR * 1.10, cfg.neckR * 1.08, cfg.neckR * 1.12, C.trim, [['chest', 0.4], ['neck', 0.6]]),
    ],
  });
  parts.push({
    radial: fine ? 16 : 10, smooth: n, capTop: false, capBottom: false,
    rings: [
      R(yNeck - T * 0.03, cfg.neckR * 1.02, cfg.neckR * 1.0, C.skin, [['neck', 1]]),
      R(yNeck + cfg.neckLen * 0.35, cfg.neckR * 0.90, cfg.neckR * 0.92, C.skin, [['neck', 0.7], ['head', 0.3]], 0, 0.004),
      R(yHead - cfg.headR * 0.45, cfg.neckR * 0.94, cfg.neckR * 0.98, C.skin, [['neck', 0.15], ['head', 0.85]], 0, 0.006),
    ],
  });

  /* ---- the skirt of a coat, hung over both legs ----
     Each side goes with the thigh under it, more so toward the hem, and
     the middle is shared. Hung off the hips alone it stands still while
     the knees come through it. */
  if (cfg.skirt || cfg.robe) {
    const hem = cfg.robe ? yHips - (cfg.robe === true ? 0.03 : cfg.robe) : T * cfg.skirt, top = yHips + T * 0.05;
    const hipW = Math.max(wa * 1.08, cfg.stance + cfg.legR * 1.13 + 0.006), flare = (cfg.robe ? 1.55 : cfg.flare || 1.18) * hipW, rows = 6, rings = [];
    for (let i = 0; i <= rows; i++) {
      const t = i / rows, y = lerp(top, yHips - hem, t);
      // the top of it stays at his waist, or sitting down folds it up through the belt
      const free = cfg.robe ? Math.min(0.55, t * 1.7) : Math.min(0.86, t * 1.7 * step01(-0.05, 0.32, t)), low = cfg.robe ? step01(0.45, 1, t) * 0.55 : 0;
      const k = lerp(wa * 1.08, hipW, Math.min(1, t * 6)) + (flare - hipW) * Math.pow(t, 0.8);
      rings.push({
        y, rx: k, rz: k * lerp(0.84, 0.90, t), c: i === rows ? C.bodyDark : C.body, sx: 0, sz: -0.004,
        lobes: 7, lobeAmp: 0.055 * t, lobePhase: 0.7,
        w: a => {
          const r = 0.5 + 0.5 * Math.max(-1, Math.min(1, Math.cos(a) * 1.5)), h = 1 - free;
          return [['hips', h], ['hipR', free * r * (1 - low)], ['hipL', free * (1 - r) * (1 - low)],
            low && r > 0.5 ? ['kneeR', free * low] : ['kneeL', free * low]].filter(e => e[1] > 0);
        },
      });
    }
    // turned in at the hem, so from below it is a hem and not a hole
    const inner = (r, up, k) => ({ ...r, y: r.y + up, rx: r.rx * k, rz: r.rz * k, c: shade(C.bodyDark, 0.6) });
    rings.push(inner(rings[rows], 0.03, 0.86));
    // and lined, or the back of it is not there to anybody who can see up it
    parts.push({ is: 'lining', rings: rings.slice(1, rows + 1).reverse().map((r, i) => i ? inner(r, 0, 0.95) : inner(r, 0.012, 0.93)), radial: 16, inside: true, capBottom: false, capTop: false });
    parts.push({ is: 'skirt', rings, radial: fine ? 28 : 16, capBottom: false, capTop: false });
  }

  /* ---- head ---- */
  const hr = cfg.headR;
  if (cfg.head === 'human') parts.push(...humanHead(cfg, C, yHead));
  else if (cfg.head === 'skull') parts.push(...boneHead(cfg, C, yHead));

  /* ---- arms: shoulder to wrist in one tube ----
     The skin gives way over a short length at the elbow. Spread wider, the
     whole arm bows like a hose. */
  const te = cfg.upper / (cfg.upper + cfg.fore), aw = cfg.armR, sleeve = cfg.sleeve || C.body, cuff = cfg.cuff || sleeve;
  let dab = 0;
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'L' : 'R', x = s * cfg.shoulderX;
    const stops = [
      [-0.085, 0.50, C.body, 0.9], [-0.035, 1.02, C.body, 0.95], [0.06, 1.20, C.body, 0.96], [0.22, 1.12, C.body], [te - 0.16, 1.02, C.body],
      [te - 0.05, 1.00, C.body], [te - 0.03, 1.04, cfg.sleeve ? C.bodyDark : C.body], [te + 0.01, 0.95, sleeve], [te + 0.09, 1.00, sleeve], [te + 0.24, 0.92, sleeve],
      [0.90, 0.72, cuff], [0.935, 0.74, cuff], [0.94, 0.58, C.skin], [1.0, 0.54, C.skin],
    ];
    parts.push({
      radial: fine ? 14 : 9, smooth: fine ? 2 : 1, capLift: aw * 0.25, capTop: false,
      rings: stops.map(([t, r, c, thin = 1]) => {
        const b = step01(te - 0.085, te + 0.085, t), b2 = step01(0.94, 1.02, t);
        return R(lerp(yShoulder, yHand, t), aw * r * thin, aw * r, c, b2 > 0 ? [['elbow' + k, 1 - b2], ['hand' + k, b2]] : [['shoulder' + k, 1 - b], ['elbow' + k, b]], x - s * aw * 0.1 * (1 - t));
      }),
    });
    /* A hand: palm, a half-closed row of fingers, and a thumb across the
       front of whatever is in it. */
    const w = [['hand' + k, 1]], h = handSize(aw), H = (px, py, pz, rx, rz) => ({ p: [x + s * px * h, yHand + py * h, pz * h], rx: rx * h, rz: rz * h, c: cfg.stains ? cfg.stains[dab++ % cfg.stains.length] : C.skin, w });
    parts.push({
      is: 'hand', path: true, radial: fine ? 10 : 7, smooth: 2, capLift: 0.006 * h,
      rings: [H(0, 0.012, 0, 0.034, 0.036), H(0.004, -0.030, 0.002, 0.026, 0.044), H(0.002, -0.066, 0.004, 0.024, 0.046), H(-0.012, -0.096, 0.004, 0.020, 0.043), H(-0.034, -0.106, 0.002, 0.016, 0.038), H(-0.050, -0.090, 0.002, 0.012, 0.030)],
    });
    parts.push({
      path: true, radial: 6, smooth: 2, capLift: 0.005 * h,
      rings: [H(0.004, -0.018, 0.028, 0.016, 0.018), H(-0.006, -0.046, 0.048, 0.015, 0.015), H(-0.026, -0.070, 0.048, 0.012, 0.012)],
    });
  }

  /* ---- legs ---- */
  const tk = cfg.thigh / (cfg.thigh + cfg.shin), lr = cfg.legR;
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'L' : 'R', x = s * cfg.stance;
    const seat = cfg.skirt || cfg.robe ? C.body : C.limb;       // what a high knee shows is more coat
    const shin = cfg.robe ? C.body : C.boot, calf = cfg.robe ? C.body : C.accent || C.boot;      // and what a heel kicks up under a robe is more robe
    // the calf carries behind the shin, and the knee is the narrow place
    const stops = [
      [-0.03, 0.70, seat, 0], [0.04, 0.98, seat, 0], [0.13, 1.10, seat, 0], [0.28, 1.02, C.limb, 0.004], [tk - 0.12, 0.88, C.limb, 0.006], [tk, 0.82, C.limb, 0.010],
      [tk + 0.09, 0.80, C.limb, 0], [tk + 0.115, 0.96, calf, -0.004], [tk + 0.155, 0.94, calf, -0.008], [tk + 0.17, 0.86, shin, -0.010],
      [tk + 0.26, 0.82, shin, -0.012], [0.90, 0.62, C.boot, -0.004], [1.00, 0.62, C.boot, 0],
    ];
    /* Under anything that hangs past the knee the leg is thinner, and the colour
       of the cloth. The cloth follows it but never quite far enough, and a
       leg its own size comes out through the front at every step. */
    const long = cfg.robe ? yHips - (cfg.robe === true ? 0.03 : cfg.robe) : T * (cfg.skirt || 0), hemT = long / (cfg.thigh + cfg.shin);
    const hid = long > cfg.thigh * 0.85 ? t => step01(hemT + 0.03, hemT - 0.09, t) : () => 0;
    parts.push({
      is: 'leg', radial: fine ? 14 : 9, smooth: fine ? 2 : 1, capTop: false,
      rings: stops.map(([t, r, c, z]) => {
        const b = step01(tk - 0.085, tk + 0.085, t), b2 = step01(0.90, 1.0, t);
        const under = hid(t), thinner = lerp(1, 0.62, under);
        return R(lerp(yHips, yFoot, t), lr * r * 0.95 * thinner, lr * r * thinner, under > 0.3 ? C.body : c, b2 > 0 ? [['knee' + k, 1 - b2], ['foot' + k, b2]] : [['hip' + k, 1 - b], ['knee' + k, b]], x - s * (cfg.stance - lr) * 0.4 * t * 0, z * lr / 0.1);
      }),
    });
    // boot: heel, instep and toe, level along the sole, which is `sole` below the ankle
    const b = lr / 0.1, w = [['foot' + k, 1]], sole = yFoot - 0.004;
    const F = (z, rx, high) => ({ p: [x + s * 0.004 * b, yFoot + (sole + high) / 2 - sole, z * b], rx: rx * b, rz: (sole + high) / 2, c: C.boot, w });
    parts.push({
      is: 'foot', path: true, radial: fine ? 14 : 9, smooth: 2, capLift: 0.006,
      rings: [F(-0.082, 0.024, 0.020 * b), F(-0.062, 0.044, 0.060 * b), F(-0.010, 0.050, 0.085 * b), F(0.050, 0.050, 0.060 * b), F(0.110, 0.055, 0.036 * b), F(0.160, 0.048, 0.024 * b), F(0.190, 0.026, 0.012 * b)],
    });
  }
  if (cfg.extra) parts.push(...cfg.extra({ yHips, ySpine, yChest, yShoulder, yNeck, yHead, yElbow, yHand, hr }).map(p => ({ is: 'worn', ...p })));

  const material = bodyMaterial({}, C.skin);
  const { mesh, bones, skeleton } = buildBody(defs, parts, material);
  if (cfg.grime) soil(mesh.geometry, cfg.grime, yNeck, yFoot);

  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  body.add(mesh);
  // The shell is pushed along the normal, so on a thin limb a thick line eats
  // the limb. Scale it to the narrowest part of the body.
  const thin = Math.min(cfg.armR, cfg.legR);
  const ink = new THREE.Color(C.body).multiplyScalar(0.14).getHex();
  const outline = skinnedOutline(mesh, Math.min(cfg.ink || 0.022, thin * 0.24) * 0.6, ink);
  body.add(outline);

  return {
    root, body, mesh, outline, bones, skeleton,
    y: { yHips, yChest, yShoulder, yNeck, yHead, yHand, yFoot, hr },
  };
}
