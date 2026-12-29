/* ============================================================
   HUMANOID — one parametric body, used for the hero and for every
   two-legged enemy. Everything below becomes a single skinned mesh.
   ============================================================ */

import { buildBody, skinnedOutline, applyFeatures } from './skin.js';
import { surfaceRaw, isInk } from './look.js';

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

export function bodyMaterial(extra = {}) {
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
    };
    m.customProgramCacheKey = () => 'bodyWarm';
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
/* ============================================================
   The head

   One skull, given as widths and depths up its height. The face is
   pushed and pulled out of it, and hair, beard and hood are the same
   skull again a little further out, so they all fit whoever wears them.
   Everything is in units of `hr`, about the middle of the head.
   ============================================================ */
//         y     width  face   back   forward
const SKULL = [
  [-1.14, 0.02, 0.02, 0.02, 0.26],
  [-1.10, 0.22, 0.34, 0.24, 0.20],     // chin
  [-0.98, 0.37, 0.56, 0.44, 0.12],
  [-0.78, 0.53, 0.74, 0.58, 0.06],     // jaw
  [-0.54, 0.66, 0.84, 0.70, 0.02],
  [-0.30, 0.75, 0.88, 0.82, -0.02],    // cheekbone
  [-0.06, 0.79, 0.88, 0.92, -0.04],    // eyes
  [0.18, 0.81, 0.89, 0.99, -0.05],     // brow
  [0.44, 0.80, 0.86, 1.03, -0.06],
  [0.72, 0.73, 0.76, 0.97, -0.07],
  [0.98, 0.57, 0.58, 0.76, -0.08],
  [1.14, 0.36, 0.36, 0.48, -0.08],
  [1.22, 0.02, 0.02, 0.02, -0.08],
];
const TOP = 1.22, CHIN = -1.14;
function skullAt(y, k) {
  let i = 0;
  while (i < SKULL.length - 2 && y > SKULL[i + 1][0]) i++;
  const a = SKULL[Math.max(0, i - 1)], b = SKULL[i], c = SKULL[i + 1], d = SKULL[Math.min(SKULL.length - 1, i + 2)];
  const w = c[0] - b[0], t = Math.max(0, Math.min(1, (y - b[0]) / w)), t2 = t * t, t3 = t2 * t;
  const m0 = i ? (c[k] - a[k]) / (c[0] - a[0]) * w : c[k] - b[k];
  const m1 = i < SKULL.length - 2 ? (d[k] - b[k]) / (d[0] - b[0]) * w : c[k] - b[k];
  return Math.max(0.01, (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c[k] + (t3 - t2) * m1);
}
const fwdAt = y => {
  let i = 0;
  while (i < SKULL.length - 2 && y > SKULL[i + 1][0]) i++;
  const b = SKULL[i], c = SKULL[i + 1];
  return lerp(b[4], c[4], Math.max(0, Math.min(1, (y - b[0]) / (c[0] - b[0]))));
};
/** A point on the skull: `phi` round from the nose (+ is his right), y up. */
function onSkull(phi, y, out = 0) {
  const s = Math.sin(phi), c = Math.cos(phi);
  const rx = skullAt(y, 1), rz = skullAt(y, c >= 0 ? 2 : 3);
  // `out` pushes away from the middle of the head, up as well as sideways
  const r = Math.hypot(rx, 0.0001), up = y * 0.8 / Math.hypot(y * 0.8, r);
  const side = Math.sqrt(1 - up * up);
  return [s * rx + s * out * side, y + out * up, c * rz + fwdAt(y) + c * out * side];
}
// rows bunch toward the crown and chin, where the surface turns over
const rowY = v => lerp(TOP, CHIN, lerp(v, 0.5 - 0.5 * Math.cos(Math.PI * v), 0.55));
// and columns bunch toward the face, where there is something to see
const colPhi = u => { const p = (u > 0.5 ? u - 1 : u) * TAU; return -(p - 0.42 * Math.sin(p)); };
const step01 = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2;

function faceFeatures(skin, stern = 0) {
  const warm = new THREE.Color(skin).lerp(new THREE.Color(0xd06a4a), 0.42).getHex();
  const dusk = shade(skin, 0.80);
  const f = [];
  for (const s of [-1, 1]) {
    f.push({ p: [s * 0.34, 0.21, 0.80], r: 0.34, amount: 0.07, dir: [s * 0.15, 0, 1] });               // brow ridge
    f.push({ p: [s * 0.35, -0.06, 0.78], r: 0.30, amount: -0.13, dir: [0, 0, 1], tint: dusk, tintAmt: 0.55 });   // socket
    f.push({ p: [s * 0.50, -0.30, 0.62], r: 0.34, amount: 0.055 + 0.035 * stern, dir: [s * 0.5, 0.1, 1], tint: warm, tintAmt: 0.30 }); // cheek
    f.push({ p: [s * 0.52, -0.62, 0.50], r: 0.26 + 0.06 * stern, amount: -0.035 - 0.075 * stern, dir: [s, 0, 0.6], tint: dusk, tintAmt: 0.6 * stern });   // below it
    f.push({ p: [s * 0.115, -0.33, 0.93], r: 0.13, amount: 0.055, dir: [s * 0.7, 0, 1] });             // nostril
  }
  // the nose, bridge to tip
  for (const [y, z, r, a] of [[0.08, 0.86, 0.17, 0.09], [-0.06, 0.90, 0.17, 0.15], [-0.19, 0.96, 0.18, 0.19], [-0.31, 1.02, 0.20, 0.22]])
    f.push({ p: [0, y, z], r, amount: a, dir: [0, -0.10, 1], tint: warm, tintAmt: 0.10 });
  f.push({ p: [0, -0.56, 0.80], r: 0.34, amount: 0.05, dir: [0, 0, 1] });                              // muzzle
  f.push({ p: [0, -0.74, 0.80], r: 0.16, amount: -0.045, dir: [0, 0, 1], tint: dusk, tintAmt: 0.45 }); // under the lip
  f.push({ p: [0, -0.94, 0.66], r: 0.26, amount: 0.06, dir: [0, -0.1, 1] });                           // chin
  f.push({ p: [0, -1.10, 0.10], r: 0.55, amount: 0, tint: dusk, tintAmt: 0.6 });                       // under the jaw
  return f;
}

/** Parts for a human head, ready for buildBody. */
function humanHead(cfg, C, at) {
  const hr = cfg.headR, fine = cfg.fine, W = [['head', 1]], parts = [], stern = cfg.stern || 0, angry = cfg.angry || 0;
  const put = p => [p[0] * hr * (cfg.faceWide || 1), at + p[1] * hr * (cfg.faceLong || 1), p[2] * hr];
  const grid = (cols, rows, closed, fn, more) => parts.push({
    w: W, grid: { cols, rows, closed, at: (u, v) => { const q = fn(u, v); return [...put(q), q[3]]; } }, ...more,
  });
  const feats = faceFeatures(C.skin, cfg.stern);
  const real = feats.map(f => ({ ...f, p: put(f.p), r: f.r * hr, amount: f.amount * hr }));
  // where the finished face is, so that brows and lips can lie on it
  const face = (x, y, out = 0) => {
    const rx = skullAt(y, 1), rz = skullAt(y, 2);
    const one = { pos: [x, y, rz * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2)) + fwdAt(y)], col: [0, 0, 0] };
    applyFeatures(one, feats);
    return [one.pos[0], one.pos[1], one.pos[2] + out];
  };
  const line = (pts, r0, c, more) => parts.push({
    path: true, radial: fine ? 7 : 5, smooth: 2, capLift: 0, ...more,
    rings: pts.map(([x, y, out, k, flat = 1]) => ({ p: put(face(x, y, out)), rx: r0 * k * hr * flat, rz: r0 * k * hr, c, w: W })),
  });

  grid(fine ? 44 : 26, fine ? 34 : 20, true, (u, v) => [...onSkull(colPhi(u), rowY(v)), C.skin], { features: real });

  /* Eyes. A ball with the iris painted on in rings, behind two real lids:
     how much of the ball the lids leave showing is what an expression is. */
  const eye = fine ? 0.205 : 0.215, iris = cfg.eyeIris || 0x2f4f78, white = cfg.eyeWhite || 0xf1ebdd;
  const ringsAt = [[0, 0x100c0c], [0.25, 0x100c0c], [0.26, shade(iris, 1.25)], [0.50, iris], [0.60, shade(iris, 0.45)], [0.62, white], [1.1, white], [1.8, white]];
  for (const s of [-1, 1]) {
    const o = [s * 0.345, -0.055, 0.585];
    grid(fine ? 16 : 10, ringsAt.length - 1, true, (u, v) => {
      const [th, c] = ringsAt[Math.round(v * (ringsAt.length - 1))], a = u * TAU, r = Math.sin(th) * eye;
      // turned very slightly out, the way eyes at rest are
      return [o[0] + Math.sin(a) * r + s * 0.012, o[1] + Math.cos(a) * r, o[2] + Math.cos(th) * eye, c];
    });
    parts.push({ w: W, c: 0xffffff, shape: new THREE.SphereGeometry(0.030 * hr, 5, 4), at: new THREE.Matrix4().setPosition(...put([o[0] + 0.045, o[1] + 0.055, o[2] + eye * 0.97])) });
    const lid = (edge, far, dark, n) => (u, v) => {
      const a = lerp(1.5, -1.5, u), row = Math.round(v * n), q = row < 2 ? row * 0.09 : 0.09 + (row - 1) / (n - 1) * (1 - 0.09);
      const e = lerp(edge(a * s), far, q), r = eye * (row === 0 && dark ? 1.15 : 1.09);
      return [o[0] + Math.sin(a) * Math.cos(e) * r, o[1] + Math.sin(e) * r, o[2] + Math.cos(a) * Math.cos(e) * r, row < 2 && dark ? (cfg.lashColor || 0x35231b) : shade(C.skin, 0.90)];
    };
    const n = 4, up = lid(a => 0.40 - 0.18 * a * a + 0.05 * a + stern * (0.17 * a - 0.20) + angry * (0.24 * a + 0.04), 1.5, true, n), low = lid(a => -0.52 + 0.22 * a * a + 0.05 * a + stern * 0.14, -1.5, false, n);
    grid(fine ? 12 : 8, n, false, (u, v) => up(u, 1 - v));
    grid(fine ? 12 : 8, n, false, (u, v) => low(u, v));
    // stern: down hard to the nose, and up to a point over the far corner of the eye
    const brow = (x, y, k, x1, y1, k1) => [s * lerp(x, x1, stern), lerp(y, y1, stern) - angry * 0.075, 0.005 + angry * 0.02, lerp(k, k1, stern), 0.5];
    line([brow(0.15, 0.245, 0.7, 0.11, 0.125, 1.1), brow(0.29, 0.285, 1.0, 0.29, 0.245, 1.15), brow(0.45, 0.275, 0.8, 0.50, 0.385, 0.85), brow(0.60, 0.175, 0.3, 0.68, 0.285, 0.25)],
      0.050, cfg.browColor || shade(cfg.hair || 0x4a3524, 0.75), { across: [0, 0, 1] });
    // ears: a flattened cup lying back against the skull
    if (!cfg.hood) parts.push({
      w: W, c: shade(C.skin, 0.95), shape: new THREE.SphereGeometry(0.2 * hr, fine ? 10 : 7, fine ? 8 : 5),
      at: new THREE.Matrix4().makeTranslation(...put([s * 0.80, -0.14, -0.10]))
        .multiply(new THREE.Matrix4().makeRotationY(s * 0.45)).multiply(new THREE.Matrix4().makeScale(0.42, 1.3, 0.82)),
    });
  }
  /* Mouth: two lips, and the dark between them. */
  const lip = new THREE.Color(C.skin).lerp(new THREE.Color(0xa8483c), 0.38).getHex(), w = 0.23;
  if (angry) {
    // a snarl: the lip lifted off the teeth, the corners dragged down, and the nose wrinkled over it
    const deep = shade(C.skin, 0.62), curl = (y, sag, k) => [-1, -0.55, 0, 0.55, 1].map(t => [t * w * 1.08, y - sag * t * t, 0.012 * (1 - t * t), k * (1 - 0.6 * t * t)]);
    line(curl(-0.570, 0.055, 1), 0.075, 0x3a1614, { across: [0, 1, 0] });
    line(curl(-0.548, 0.060, 1).map(([x, y, z, k]) => [x * 0.86, y, z + 0.055, k]), 0.036, 0xd9cda8, { across: [0, 1, 0] });
    for (const x of [-0.13, -0.065, 0, 0.065, 0.13]) line([[x, -0.515 - x * x, 0.086, 1], [x, -0.585 - x * x, 0.086, 1]], 0.007, 0x4a3a2a, { across: [0, 0, 1] });
    line(curl(-0.488, 0.115, 1).map(([x, y, z, k]) => [x, y, z + 0.03, k]), 0.030, shade(lip, 0.88), { across: [0, 1, 0] });
    line(curl(-0.645, 0.010, 1).map(([x, y, z, k]) => [x, y, z + 0.02, k]), 0.036, lip, { across: [0, 1, 0] });
    for (const s of [-1, 1]) {
      line([[s * 0.17, -0.25, 0, 0.4], [s * 0.28, -0.36, 0.006, 1], [s * 0.34, -0.50, 0.004, 0.5]], 0.018, deep, { across: [0, 0, 1] });
      line([[s * 0.050, 0.08, 0, 0.4], [s * 0.045, 0.17, 0.006, 1], [s * 0.070, 0.27, 0, 0.3]], 0.016, deep, { across: [0, 0, 1] });
    }
  } else {
    line([[-w, -0.555, 0, 0.3], [-w * 0.5, -0.515, 0.01, 0.9], [0, -0.520, 0.02, 0.8], [w * 0.5, -0.515, 0.01, 0.9], [w, -0.555, 0, 0.3]], 0.034, shade(lip, 0.88), { across: [0, 1, 0] });
    line([[-w * 0.9, -0.580, 0, 0.3], [-w * 0.45, -0.620, 0.01, 0.95], [0, -0.632, 0.02, 1.05], [w * 0.45, -0.620, 0.01, 0.95], [w * 0.9, -0.580, 0, 0.3]], 0.038, lip, { across: [0, 1, 0] });
    line([[-w * 1.06, -0.553, 0.012, 0.6], [-w * 0.5, -0.566, 0.028, 1], [0, -0.572, 0.036, 1], [w * 0.5, -0.566, 0.028, 1], [w * 1.06, -0.553, 0.012, 0.6]], 0.017, 0x5a2a24, { across: [0, 1, 0] });
  }

  /* What the years do: from the nose to the corners of the mouth, under the
     eyes, and across the forehead. */
  if (cfg.aged) {
    const deep = new THREE.Color(C.skin).lerp(new THREE.Color(0x4a2a20), 0.22 + 0.24 * cfg.aged).getHex();
    for (const s of [-1, 1]) {
      line([[s * 0.19, -0.34, 0.000, 0.4], [s * 0.29, -0.45, 0.004, 1], [s * 0.335, -0.57, 0.004, 0.9], [s * 0.33, -0.68, 0.000, 0.3]], 0.017, deep, { across: [0, 0, 1] });
      line([[s * 0.17, -0.31, 0.000, 0.3], [s * 0.33, -0.365, 0.004, 0.9], [s * 0.52, -0.29, 0.000, 0.3]], 0.015, deep, { across: [0, 0, 1] });
    }
    if (stern) for (const s of [-1, 1]) line([[s * 0.055, 0.15, 0, 0.4], [s * 0.050, 0.24, 0.004, 1], [s * 0.075, 0.33, 0, 0.3]], 0.015, deep, { across: [0, 0, 1] });   // a frown that has been there for years
    else for (const [y, w] of [[0.36, 0.36], [0.46, 0.30]].slice(0, cfg.aged > 0.65 ? 2 : 1)) line([[-w, y - 0.02, 0, 0.3], [0, y, 0.004, 1], [w, y - 0.02, 0, 0.3]], 0.013, deep, { across: [0, 0, 1] });
  }

  /* Hair: the skull again, lifted off it wherever hair grows and tucked
     under the skin wherever it does not, so the hairline is a clean cut. */
  if (cfg.hair && cfg.hairStyle !== 'bald') {
    const falls = cfg.hairStyle === 'falling', long = falls || cfg.hairStyle === 'long', thin = cfg.hairStyle === 'balding', H = cfg.hair, slick = !!cfg.slick, dark = shade(H, 0.68), pale = shade(H, slick ? 1.9 : 1.18);
    const hairRows = fine ? 22 : slick ? 18 : 13;
    grid(fine ? 40 : slick ? 36 : 24, hairRows, true, (u, v) => {
      const phi = colPhi(u), a = Math.abs(phi);
      // over the brow, back round the ear, and down to the nape
      // combed back, it starts higher, comes to a peak in the middle and is bare at the temples
      const front = slick ? lerp(0.58, 0.84, step01(0, 0.42, a)) : 0.50 + 0.10 * Math.cos(phi * 2 + 0.8);
      const edge = lerp(lerp(front, slick ? 0.16 : 0.10, step01(slick ? 0.70 : 0.55, slick ? 1.25 : 1.15, a)), (long ? -0.92 : -0.62) + 0.06 * Math.sin(phi * 11), step01(1.25, 1.75, a));
      /* The last two rows are the hairline, one either side of it, so that it runs
         along the net. Cut across the squares it was a flight of steps. */
      const f = Math.min(1, v * hairRows / (hairRows - 1)), y = v > 1 - 0.5 / hairRows ? Math.max(edge - 0.06, -1.0) : lerp(TOP, edge + 0.10, f * f * 0.35 + f * 0.65);
      const on = step01(edge - 0.06, edge + 0.10, y) * (thin ? (1 - step01(0.36, 0.52, y + 0.10 * Math.cos(phi))) * step01(0.80, 1.20, a) : 1);
      const across = Math.sin(phi) * skullAt(y, 1);        // the comb goes from front to back, so a strand is a line this far to one side
      const strand = slick ? (Math.sin(across * 26) * 0.55 + Math.sin(across * 47 + 1) * 0.3) * step01(-0.5, 0.3, y) : Math.sin(phi * 9 + y * 3.2) * 0.5 + Math.sin(phi * 17 - y * 5) * 0.3;
      const body = (slick ? 0.075 + 0.05 * step01(0.3, -0.6, Math.cos(phi)) : 0.13 + 0.07 * step01(0.2, 1.0, y) + (long ? 0.06 * step01(0.4, -0.6, y) : 0)) * (cfg.hairBody || 1) * (cfg.bound ? 0.72 : 1);
      const c = new THREE.Color(H).lerp(new THREE.Color(strand > 0 ? pale : dark), Math.min(1, Math.abs(strand) * 1.05 + (1 - step01(edge, edge + 0.5, y)) * 0.25)).getHex();
      return [...onSkull(phi, Math.max(y, CHIN + 0.02), lerp(-0.10, body + strand * (slick ? 0.016 : 0.050), on)), c];
    }, { is: 'hair' });
    /* Straight, and down past the shoulders: a sheet from behind the ears that
       goes with the head at the top and lies on the back at the bottom, over
       whatever is on his shoulders. */
    if (falls) {
      const hem = cfg.hairFall || -2.55, down = v => lerp(0.30, hem, v);
      for (const side of [1, -1]) parts.push({ is: 'hair',             // and the inside of it, which shows either side of his neck
        w: (u, v) => { const on = step01(-0.75, -1.65, down(v)); return [['head', 1 - on], ['chest', on]].filter(e => e[1] > 0); },
        grid: { cols: 22, rows: 11, closed: false, at: (u, v) => {
          const e = Math.abs(u - 0.5) * 2, y = down(v), low = step01(-0.6, -1.7, y), strand = Math.sin((u - 0.5) * side * 41 + v * 1.5) * 0.6 + Math.sin((u - 0.5) * side * 23 - v) * 0.4;
          const a = Math.PI - side * (u - 0.5) * 2 * lerp(slick ? 1.36 : 1.72, slick ? 0.90 : 1.20, low), tuck = 1 - 0.16 * step01(0.80, 1, e), r = tuck * (1 + 0.022 * strand) * (side > 0 ? 1 : 0.98);
          return [...put([Math.sin(a) * lerp(slick ? 0.93 : 0.97, slick ? 0.92 : 1.06, low) * r, y - v * v * (0.10 * strand - 0.12 * (1 - e)), Math.cos(a) * lerp(slick ? 1.06 : 1.10, slick ? 1.52 : 1.62, low) * r - 0.05]),
            side < 0 ? dark : new THREE.Color(H).lerp(new THREE.Color(strand > 0 ? pale : dark), Math.min(1, Math.abs(strand))).getHex()];
        } },
      });
    }
    // locks: over the brow, and at the nape. They are what keeps hair from looking like a cap
    const locks = [];        // [from round, from up, to round, to up, width, lift]
    const brow = thin || slick || cfg.aged || cfg.bound ? 0 : fine ? 7 : 3, nape = long && !falls ? (fine ? 9 : 5) : 0;
    for (let i = 0; i < brow; i++) {
      const t = i / (brow - 1), j = Math.sin(i * 5.3 + 1);
      locks.push([lerp(-0.75, 0.62, t), 0.62 + j * 0.05, lerp(-0.62, 1.02, t) + j * 0.05, lerp(0.20, 0.06, t) + j * 0.10, fine ? 0.10 : 0.17, 0.13]);
    }
    for (let i = 0; i < nape; i++) {
      const t = i / (nape - 1), j = Math.sin(i * 7.1 + 2);
      locks.push([lerp(1.62, TAU - 1.62, t), -0.12 + j * 0.2, lerp(1.62, TAU - 1.62, t) + j * 0.14, -1.14 + j * 0.13, fine ? 0.21 : 0.30, 0.10]);
    }
    // and a few lying over the back of the head, or from behind it is an egg
    for (let i = 0; i < (long && fine ? 9 : 0); i++) {
      const t = i / 8, j = Math.sin(i * 3.7), p = lerp(1.35, TAU - 1.35, t);
      locks.push([p, 0.66 + j * 0.22, p + j * 0.22, -0.45 + j * 0.20, 0.20, 0.135]);
    }
    locks.forEach(([p0, y0, p1, y1, w, lift], n) => parts.push({
      is: 'hair',
      path: true, radial: 6, smooth: 2, capLift: 0.002,
      rings: [0, 1, 2, 3].map(i => {
        const t = i / 3, q = onSkull(lerp(p0, p1, t * t), Math.max(-1.08, lerp(y0 + 0.14, y1, t)), lift + 0.05 * Math.sin(Math.PI * t) - 0.03 * t + (y1 < -0.9 ? t * 0.12 : 0));
        if (y1 < -1.08) q[1] += (y1 + 1.08) * t;
        return { p: put(q), rx: hr * w * [0.25, 1, 0.8, 0.08][i], rz: hr * w * [0.15, 0.5, 0.4, 0.06][i], c: [H, pale, dark][n % 3], w: W };
      }),
    }));
  }
  if (cfg.hood) {
    // up over the head, open round the face, and down onto the shoulders
    const K = cfg.hood;
    grid(fine ? 34 : 26, fine ? 20 : 15, true, (u, v) => {
      const phi = colPhi(u), a = Math.abs(phi), y = lerp(TOP, -1.75, v), gone = step01(-0.85, -1.75, y);
      const open = 0.80 * Math.sqrt(Math.max(0, 1 - Math.pow((y + 0.25) / 0.98, 2)));
      const on = step01(open - 0.02, open + 0.10, a);
      const q = onSkull(phi, Math.max(y, -0.80), lerp(-0.12, 0.24 + 0.10 * Math.max(0, -Math.cos(phi)), on));
      if (y < -0.80) { const w = lerp(1, 1.55, gone); q[0] = q[0] * w; q[2] = q[2] * lerp(1, 1.25, gone) - gone * 0.12; q[1] = y; }
      return [...q, shade(K, on < 0.6 ? 0.55 : 0.92 + 0.10 * Math.sin(phi * 6 + y * 2))];
    });
  }
  if (cfg.mask) {
    grid(24, 7, true, (u, v) => {
      const phi = colPhi(u), y = lerp(-0.14, -1.12, v), nose = Math.exp(-(phi * phi) / 0.03) * step01(-0.75, -0.30, y) * 0.24;
      return [...onSkull(phi, y, (v < 0.05 ? 0.0 : 0.075) + nose + 0.015 * Math.sin(y * 16 + phi * 2)), shade(cfg.mask, 0.9 + 0.12 * Math.sin(y * 16 + phi * 2))];
    });
  }
  if (cfg.goatee) {
    /* Trimmed close: a moustache that turns down past the corners of the mouth
       to meet a chin beard, and that comes to a point. The cheeks are bare. */
    const B = cfg.goatee, tip = -1.36;
    grid(fine ? 22 : 16, fine ? 16 : 12, false, (u, v) => {
      const phi = lerp(0.62, -0.62, u), a = Math.abs(phi), y = lerp(-0.66, CHIN + 0.03, v);
      const wide = lerp(0.54, 0.40, step01(-0.70, -1.05, y)), lip = step01(0.13, 0.20, a) + step01(-0.70, -0.76, y);
      const on = step01(wide, wide - 0.10, a) * Math.min(1, lip), low = step01(-0.78, CHIN + 0.03, y), mid = Math.max(0, 1 - a / 0.42);
      const q = onSkull(phi, y, lerp(-0.08, 0.075 + 0.05 * low, on));
      q[1] += on * low * low * mid * (tip - CHIN); q[2] += on * low * mid * 0.10; q[0] *= 1 - on * low * 0.45;
      return [...q, shade(B, 0.95 + 0.14 * Math.sin(phi * 22))];
    });
    for (const s of [-1, 1]) line([[s * 0.015, -0.455, 0.020, 0.6], [s * 0.12, -0.462, 0.028, 1], [s * 0.235, -0.505, 0.022, 0.9], [s * 0.31, -0.60, 0.012, 0.8], [s * 0.325, -0.72, 0.004, 0.7]], 0.040, B, { across: [0, 0, 1] });
  }
  if (cfg.beard) {
    const B = cfg.beard, full = cfg.beardLong ? 0.20 : 0.09;
    grid(fine ? 30 : 22, fine ? 14 : 10, true, (u, v) => {
      const phi = colPhi(u), a = Math.abs(phi), y = lerp(-0.28, CHIN + 0.015, v);
      const mouth = 1 - step01(0.75, 1.15, Math.hypot(phi / 0.34, (y + 0.575) / 0.125));
      const top = lerp(-0.43, -0.20, step01(0.45, 1.25, a));
      const on = step01(top + 0.05, top - 0.09, y) * (1 - step01(1.45, 1.75, a)) * (1 - mouth);
      const strand = Math.sin(phi * 13 + y * 4);
      const q = onSkull(phi, y, lerp(-0.08, full * (0.6 + 0.4 * step01(-0.5, -1.0, y)) + 0.05 + strand * 0.012, on));
      q[1] -= on * full * 1.3 * step01(-0.7, -1.1, y) * Math.max(0, Math.cos(phi));
      return [...q, shade(B, 0.92 + strand * 0.12)];
    });
  }
  return parts;
}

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
     bound: something is tied round his head, and the hair lies flat under it
     hairFall: how far down the falling kind comes, in heads from the middle of his
     stern: 0 to 1, brows drawn down to the nose, narrowed eyes and hollow cheeks
     angry: 0 to 1, a snarl, brows on the eyelids and teeth showing
     aged: 0 to 1, lines in the face, and hair combed back off it
     stains: colours a hand has picked up, wrist to fingertips
     fine: the hero, who is always close to the camera
     palette: { body, bodyDark, limb, skin, belt, boot, accent, trim }
     head: 'human' | 'skull' | 'none'
   ------------------------------------------------------------ */
export { onSkull };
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

  const material = bodyMaterial();
  const { mesh, bones, skeleton } = buildBody(defs, parts, material);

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

/** A bare skull: deep sockets, no nose, a row of teeth. */
function boneHead(cfg, C, at) {
  const hr = cfg.headR, W = [['head', 1]], put = p => [p[0] * hr, at + p[1] * hr, p[2] * hr];
  const f = [];
  for (const s of [-1, 1]) {
    f.push({ p: [s * 0.36, -0.04, 0.80], r: 0.36, amount: -0.30, dir: [0, 0, 1], tint: 0x14100c, tintAmt: 1.6 });
    f.push({ p: [s * 0.60, -0.34, 0.50], r: 0.30, amount: 0.10, dir: [s, 0, 0.5] });
    f.push({ p: [s * 0.55, -0.74, 0.40], r: 0.36, amount: -0.14, dir: [s, 0, 0.3], tint: shade(C.skin, 0.6), tintAmt: 0.7 });
  }
  f.push({ p: [0, -0.32, 0.88], r: 0.20, amount: -0.14, dir: [0, 0, 1], tint: 0x14100c, tintAmt: 1.4 });
  const parts = [{
    w: W, features: f.map(q => ({ ...q, p: put(q.p), r: q.r * hr, amount: q.amount * hr })),
    grid: { cols: 26, rows: 20, closed: true, at: (u, v) => [...put(onSkull(colPhi(u), rowY(v))), C.skin] },
  }];
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.17, q = onSkull(a, -0.66, 0.02);
    parts.push({ w: W, c: shade(C.skin, 1.08), shape: new THREE.BoxGeometry(hr * 0.10, hr * 0.24, hr * 0.07), at: new THREE.Matrix4().makeRotationY(a).setPosition(...put(q)) });
  }
  for (const s of [-1, 1]) parts.push({ w: W, c: cfg.eyeWhite || 0x9ff0ff, shape: new THREE.SphereGeometry(hr * 0.09, 8, 6), at: new THREE.Matrix4().setPosition(...put([s * 0.36, -0.04, 0.60])) });
  return parts;
}
