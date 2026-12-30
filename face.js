/* ============================================================
   FACE — the heads of everybody, and what makes one not another.

   One skull, given as widths and depths up its height. A face is
   carved out of it by a handful of numbers (`PLAIN` lists them), and
   hair, beard, cap and hood are the same skull again a little further
   out, so they all fit whoever wears them. Everything is in units of
   `hr`, about the middle of the head: an eye is 0.30 across, the base
   of a nose is at -0.41 and the mouth at -0.66, as on a grown person.
   Larger eyes and a higher mouth are what made dolls of them all.
   ============================================================ */

const THREE = window.THREE;
const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = t => Math.max(0, Math.min(1, t));
const step01 = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const bell = (d, r) => Math.exp(-(d * d) / (r * r));
const shade = (hex, k) => new THREE.Color(hex).multiplyScalar(k).getHex();
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
const dice = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
/** Smooth noise over a surface, -1 to 1. */
const mottle = (x, y, n) => Math.sin(x * 7.3 + n * 1.7 + Math.sin(y * 5.1 + n)) * 0.5 + Math.sin(y * 9.7 - x * 4.1 + n * 2.3) * 0.5;

/* What a face is made of. 0 is ordinary and most run from -1 to 1. */
const PLAIN = {
  jaw: 0, chin: 0, chinWide: 0,                // how broad the jaw is, how far the chin stands out, how square it is
  cheek: 0, hollow: 0, jowl: 0, soft: 0,              // cheekbones, the hollow under them, what hangs off the jaw, and a cheek with no corners
  ridge: 0,                                    // the bone over the eyes
  noseLong: 0, noseWide: 0, noseBig: 0, hook: 0, snub: 0, bend: 0,
  eyeBig: 0, eyeApart: 0, eyeTilt: 0, hooded: 0, bags: 0,
  browThick: 0, browHigh: 0, browIn: 0,        // `browIn`: how far the near ends are drawn down (up, below 0)
  mouthWide: 0, lips: 0, frown: 0, smirk: 0,
  ears: 0,
  flush: 0.3, weather: 0.3, freckles: 0, stubble: 0, scar: 0, spot: 0,       // `scar`: 1 cheek, 2 brow, 3 lip
};
const WOMAN = { soft: 0.8, jaw: -0.75, chin: -0.5, chinWide: -0.7, ridge: -1.2, noseWide: -0.6, noseBig: -0.7, eyeBig: 1.0, browThick: -0.85, browHigh: 0.6, lips: 0.8, mouthWide: -0.2, weather: 0.08 };
const CHILD = { soft: 1.2, jaw: -0.7, chin: -0.9, chinWide: -0.4, cheek: -0.4, jowl: 0.25, ridge: -1.1, noseLong: -0.8, noseWide: -0.2, noseBig: -0.9, snub: 0.7, eyeBig: 1.8, eyeApart: 0.2, browThick: -0.6, browHigh: 0.5, lips: 0.25, mouthWide: -0.5, flush: 0.7, weather: 0 };
/** `cfg.face` says how he differs from an ordinary man, woman or child. */
const faceOf = cfg => {
  const F = { ...PLAIN, ...(cfg.woman ? WOMAN : cfg.child ? CHILD : 0) };
  for (const k in cfg.face || 0) F[k] = k === 'scar' || k === 'spot' || k === 'flush' || k === 'weather' || k === 'stubble' ? cfg.face[k] : F[k] + cfg.face[k];
  return F;
};

/* ---------------- the skull ---------------- */
//         y     width  face   back   forward
const SKULL = [
  [-1.16, 0.02, 0.02, 0.02, 0.28],
  [-1.12, 0.25, 0.36, 0.24, 0.27],     // chin
  [-1.01, 0.41, 0.59, 0.44, 0.18],
  [-0.82, 0.55, 0.74, 0.58, 0.09],     // jaw
  [-0.58, 0.665, 0.82, 0.70, 0.03],
  [-0.32, 0.745, 0.88, 0.82, -0.02],   // cheekbone
  [-0.06, 0.79, 0.88, 0.92, -0.04],    // eyes
  [0.18, 0.81, 0.89, 0.99, -0.05],     // brow
  [0.44, 0.80, 0.86, 1.03, -0.06],
  [0.72, 0.73, 0.76, 0.97, -0.07],
  [0.98, 0.57, 0.58, 0.76, -0.08],
  [1.14, 0.36, 0.36, 0.48, -0.08],
  [1.22, 0.02, 0.02, 0.02, -0.08],
];
export const TOP = 1.22, CHIN = -1.16;
/** His own skull: the same above the eyes, or no hat would fit him. */
function skullOf(F) {
  return SKULL.map(([y, w, f, b, z], i) => {
    if (i === 0 || y > -0.2) return [y, w, f, b, z];
    const low = step01(-0.2, -0.85, y), end = step01(-0.80, -1.10, y);
    return [y, w * (1 + F.jaw * 0.13 * low + F.chinWide * 0.22 * end + F.jowl * 0.10 * low), f * (1 + F.chin * 0.05 * end + F.jowl * 0.03 * low), b * (1 + F.jaw * 0.08 * low), z + F.chin * 0.035 * end];
  });
}
function skullAt(y, k, S = SKULL) {
  let i = 0;
  while (i < S.length - 2 && y > S[i + 1][0]) i++;
  const a = S[Math.max(0, i - 1)], b = S[i], c = S[i + 1], d = S[Math.min(S.length - 1, i + 2)];
  const w = c[0] - b[0], t = clamp01((y - b[0]) / w), t2 = t * t, t3 = t2 * t;
  const m0 = i ? (c[k] - a[k]) / (c[0] - a[0]) * w : c[k] - b[k];
  const m1 = i < S.length - 2 ? (d[k] - b[k]) / (d[0] - b[0]) * w : c[k] - b[k];
  return Math.max(0.01, (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c[k] + (t3 - t2) * m1);
}
const fwdAt = (y, S) => {
  let i = 0;
  while (i < S.length - 2 && y > S[i + 1][0]) i++;
  return lerp(S[i][4], S[i + 1][4], clamp01((y - S[i][0]) / (S[i + 1][0] - S[i][0])));
};
/** A point on the skull: `phi` round from the nose (+ is his right), y up. */
export function onSkull(phi, y, out = 0, S = SKULL) {
  const s = Math.sin(phi), c = Math.cos(phi);
  const rx = skullAt(y, 1, S), rz = skullAt(y, c >= 0 ? 2 : 3, S);
  // `out` pushes away from the middle of the head, up as well as sideways
  const r = Math.hypot(rx, 0.0001), up = y * 0.8 / Math.hypot(y * 0.8, r);
  const side = Math.sqrt(1 - up * up);
  return [s * rx + s * out * side, y + out * up, c * rz + fwdAt(y, S) + c * out * side];
}
// rows bunch toward the crown and chin, where the surface turns over
const rowY = v => lerp(TOP, CHIN, lerp(v, 0.5 - 0.5 * Math.cos(Math.PI * v), 0.55));
// and columns bunch toward the face, where there is something to see
const colPhi = u => { const p = (u > 0.5 ? u - 1 : u) * TAU; return -(p - 0.42 * Math.sin(p)); };

/* Where the net over the skull runs. It is laid close where a nose, a lid and a
   lip are and thinly over the back, which hair covers. */
const ROUND = [0, 0.05, 0.10, 0.155, 0.215, 0.285, 0.36, 0.45, 0.56, 0.70, 0.90, 1.18, 1.60, 2.30, Math.PI];
const ROUND_FINE = [0, 0.035, 0.07, 0.105, 0.145, 0.19, 0.24, 0.295, 0.36, 0.43, 0.51, 0.60, 0.71, 0.85, 1.03, 1.28, 1.60, 2.05, 2.55, Math.PI];
const roundAt = (list, j) => { const n = list.length - 1; return j <= n ? -list[j] : list[2 * n - j]; };

/* ---------------- the carving ---------------- */
const MOUTH = -0.665;
const noseBase = F => -0.415 - 0.055 * F.noseLong + 0.03 * F.snub;
/** Down the ridge of the nose, 0 at the root and 1 at the lip: [how far, how high it stands, half as wide]. */
function noseLine(F) {
  const k = 1 + 0.17 * F.noseBig, w = 1 + 0.20 * F.noseWide + 0.06 * F.noseBig, v = 1 + 0.12 * F.noseWide;
  return [
    [-0.15, 0, 0.10], [0, 0.035 + 0.02 * F.hook, 0.078 * v], [0.22, 0.075 + 0.045 * F.hook, 0.076 * v], [0.48, (0.145 + 0.060 * F.hook - 0.035 * F.snub) * k, 0.084 * w],
    [0.74, (0.225 + 0.020 * F.hook - 0.015 * F.snub) * k, 0.102 * w], [0.90, (0.270 + 0.020 * F.snub) * k, 0.118 * w], [1.0, (0.205 - 0.030 * F.hook + 0.030 * F.snub) * k, 0.115 * w], [1.09, 0.055 * k, 0.105 * w], [1.22, 0, 0.10],
  ];
}
function carver(cfg, F, S) {
  const { stern = 0, angry = 0, aged = 0 } = cfg, skin = cfg.palette.skin, nb = noseBase(F), line = noseLine(F), thin = clamp01(F.hollow + stern * 0.5 + aged * 0.35);
  const warm = mix(skin, 0xb8402c, 0.45), dusk = mix(shade(skin, 0.66), 0x5a3a3a, 0.18), pale = shade(skin, 1.10), hairy = mix(skin, mix(cfg.beard || cfg.hair || 0x3a3028, 0x3a3a3e, 0.5), 0.62);
  const ex = 0.335 + 0.028 * F.eyeApart;
  // both sides of him: [across, up, how wide, how tall, out, colour, how much of it]
  const both = [
    [ex, 0.00, 0.20, 0.135, -0.155, dusk, (cfg.woman || cfg.child ? 0.20 : 0.34) + 0.2 * F.bags], [0.17, 0.02, 0.07, 0.10, -0.045, dusk, 0.30],
    [0.30, 0.195, 0.24, 0.085, 0.045 + 0.050 * F.ridge + 0.02 * stern, 0, 0], [0.52, 0.13, 0.13, 0.09, 0.035 + 0.030 * F.ridge, 0, 0], [0.74, 0.24, 0.15, 0.22, -0.045, 0, 0],
    [0.52, -0.21, 0.20, 0.125, 0.045 - 0.015 * F.soft + 0.050 * F.cheek + 0.02 * thin, warm, 0.55 * F.flush], [0.36, -0.27, 0.13, 0.10, 0.030 + 0.02 * F.jowl, warm, 0.5 * F.flush],
    [0.46, -0.46, 0.20, 0.20, 0.042 * F.soft, 0, 0], [0.50, -0.57, 0.17, 0.19, -0.018 - 0.105 * thin + 0.05 * F.jowl, dusk, 0.42 * thin], [0.40, -0.90, 0.14, 0.12, 0.055 * F.jowl + 0.03 * aged * F.jowl, 0, 0], [0.66, -0.62, 0.20, 0.13, 0.030 * F.jaw, 0, 0],
    [0.128 * (1 + 0.20 * F.noseWide), nb + 0.045, 0.056, 0.058, 0.090 * (1 + 0.15 * F.noseBig + 0.2 * F.noseWide), warm, 0.30 * F.flush], [0.205 * (1 + 0.14 * F.noseWide), nb + 0.02, 0.040, 0.075, -0.024, dusk, 0.42],
    [0.27, MOUTH + 0.01, 0.055, 0.06, -0.030, dusk, 0.30], [0.105, nb - 0.035, 0.10, 0.030, -0.006, dusk, 0.55],
    [ex + 0.01, -0.185 , 0.15, 0.040, 0.030 * F.bags - 0.010, dusk, 0.38 * F.bags + 0.12 * aged],
    [0.265, -0.50, 0.050, 0.10, -0.026 * aged - 0.008, dusk, 0.30 * aged],
  ];
  const middle = [
    [0, 0.17, 0.13, 0.10, 0.030 + 0.040 * F.ridge, 0, 0], [0, -0.60, 0.27, 0.17, 0.040, 0, 0], [0, -0.535, 0.032, 0.05, -0.016, dusk, 0.18],
    [0, MOUTH - 0.135, 0.17, 0.045, -0.050, dusk, 0.40], [0, -0.965, 0.17 + 0.06 * F.chinWide, 0.105, 0.070 + 0.050 * F.chin, 0, 0], [0, 0.45, 0.45, 0.20, 0.020, pale, 0.25],
  ];
  if (F.chinWide > 0.5) middle.push([0, -1.0, 0.035, 0.07, -0.028, dusk, 0.35]);          // a cleft
  if (angry) both.push([0.30, nb + 0.02, 0.09, 0.09, 0.035 * angry, warm, 0.2]);
  const c = new THREE.Color(), t = new THREE.Color(), base = new THREE.Color(skin), seed = (cfg.seed || 0) * 3.7;
  /** Carve a point, and say what colour he is there. */
  return (q, paint) => {
    const [x, y, z0] = q, front = step01(0.02, 0.42, z0), ax = Math.abs(x);
    if (paint) c.copy(base);
    let out = 0;
    const press = ([gx, gy, rx, ry, dz, hue, much], at) => {
      if (Math.abs(at - gx) > rx * 2.4 || Math.abs(y - gy) > ry * 2.4) return;
      const w = bell(at - gx, rx) * bell(y - gy, ry) * front;
      if (w < 0.004) return;
      out += dz * w;
      if (paint && much > 0) c.lerp(t.setHex(hue), Math.min(1, w * much));
    };
    for (const g of both) press(g, ax);
    for (const g of middle) press(g, x);
    // the nose, along its ridge
    const len = (0.07 - y) / (0.07 - nb);
    if (len > -0.15 && len < 1.22) {
      let i = 0; while (i < line.length - 2 && len > line[i + 1][0]) i++;
      const [a, b] = [line[i], line[i + 1]], k = step01(0, 1, (len - a[0]) / (b[0] - a[0])) * 0.5 + 0.5 * (len - a[0]) / (b[0] - a[0]);
      const w = Math.exp(-Math.pow(Math.abs(x - F.bend * 0.045 * Math.sin(Math.PI * clamp01(len))) / lerp(a[2], b[2], k), 2.3)) * front;
      out += lerp(a[1], b[1], k) * w;
      if (paint) { c.lerp(t.setHex(warm), 0.55 * F.flush * w * step01(0.55, 0.95, len)); if (len > 1.0) c.lerp(t.setHex(dusk), 0.5 * w); }
    }
    if (paint) {
      const spots = mottle(x * 2.2, y * 2.2, seed);
      c.multiplyScalar(1 + spots * 0.055 * F.weather); if (spots > 0) c.lerp(t.setHex(warm), spots * 0.16 * F.weather);
      if (F.stubble) {
        const edge = lerp(-0.47, -0.16, step01(0.42, 0.74, ax)), on = step01(edge + 0.05, edge - 0.10, y) * step01(-0.45, 0.1, z0) * (y > -0.60 && ax < 0.09 ? 0.6 : 1);
        c.lerp(t.setHex(hairy), on * F.stubble * (0.62 + 0.12 * Math.sin(x * 61 + y * 47)));
      }
      if (F.freckles) { const f = bell(y + 0.18, 0.24) * bell(ax - 0.30, 0.34) * front; if (dice(Math.round(x * 41) * 13 + Math.round(y * 37)) > 0.5) c.lerp(t.setHex(shade(warm, 0.72)), f * 0.17 * F.freckles); }
      c.lerp(t.setHex(dusk), 0.75 * step01(-0.98, -1.15, y) * step01(0.75, 0.40, z0));          // under the jaw
    }
    // what stands out of the face stands out forward, and a cheek a little to the side
    q[0] = x + Math.sign(x) * Math.max(0, out) * 0.35 * step01(0.28, 0.6, ax); q[2] = z0 + out;
    if (len > 0.86 && len < 1.05) q[1] = y - 0.030 * front * bell(x, 0.12) * (1 - F.snub);
    return paint ? c.getHex() : 0;
  };
}

/* ---------------- the hair ----------------
   front, temple: how high it begins over the nose and over the corner of the brow; side, nape: where it ends
   over the ear and behind; body, top: how thick, and how much thicker on top; comb: which way it lies. */
const CUTS = {
  short: { front: 0.66, temple: 0.62, side: 0.02, nape: -0.74, body: 0.085, top: 0.055, comb: 'over', rough: 0.9, fringe: 6 },
  crop: { front: 0.68, temple: 0.70, side: 0.10, nape: -0.50, body: 0.040, top: 0.012, comb: 'down', rough: 0.35, thin: 0.35 },
  swept: { front: 0.72, temple: 0.80, side: 0.02, nape: -0.80, body: 0.075, top: 0.055, comb: 'back', rough: 0.8 },
  parted: { front: 0.66, temple: 0.56, side: -0.18, nape: -0.74, body: 0.085, top: 0.045, comb: 'part', rough: 0.7 },
  bowl: { blunt: 1, front: 0.36, temple: 0.33, side: -0.16, nape: -0.42, body: 0.150, top: 0.020, comb: 'down', rough: 0.55 },
  curls: { blunt: 0.6, front: 0.64, temple: 0.56, side: -0.10, nape: -0.74, body: 0.150, top: 0.060, comb: 'curl', rough: 1 },
  shaggy: { blunt: 0.45, front: 0.60, temple: 0.50, side: -0.22, nape: -0.84, body: 0.110, top: 0.050, comb: 'down', rough: 1.2, fringe: 7, ends: 9 },
  long: { front: 0.68, temple: 0.50, side: -0.30, nape: -0.92, body: 0.085, top: 0.035, comb: 'part', middle: true, rough: 0.7, sheet: -1.55 },
  falling: { front: 0.66, temple: 0.56, side: -0.30, nape: -0.92, body: 0.090, top: 0.035, comb: 'part', middle: true, rough: 0.7, sheet: -2.55 },
  tied: { front: 0.70, temple: 0.66, side: 0.02, nape: -0.74, body: 0.050, top: 0.030, comb: 'back', rough: 0.55, tail: 'tail' },
  knot: { front: 0.70, temple: 0.66, side: 0.02, nape: -0.74, body: 0.050, top: 0.030, comb: 'back', rough: 0.5, tail: 'knot' },
  plait: { front: 0.68, temple: 0.56, side: -0.08, nape: -0.72, body: 0.060, top: 0.030, comb: 'part', middle: true, rough: 0.5, tail: 'plait' },
  crown: { front: 0.68, temple: 0.56, side: -0.02, nape: -0.74, body: 0.055, top: 0.020, comb: 'part', middle: true, rough: 0.5, tail: 'crown' },
  receding: { front: 0.74, temple: 1.00, side: 0.06, nape: -0.60, body: 0.055, top: 0.020, comb: 'back', rough: 0.6 },
  balding: { front: 0.50, temple: 0.50, side: 0.05, nape: -0.64, body: 0.050, top: 0, comb: 'down', rough: 0.6, bare: true },
  slick: { front: 0.62, temple: 0.88, side: 0.12, nape: -0.72, body: 0.070, top: 0.010, comb: 'back', rough: 0.4, wet: true },
};

/* How curly somebody's hair is, 0 to 1. It goes with where their people are from, as
   colouring does, and then with the person. Hardly any beard is straight, so a
   beard has more of it than the head it is on. */
export function curlOf(cfg) {
  if (cfg.curl !== undefined) return cfg.curl;
  const c = new THREE.Color(cfg.skinTone || cfg.palette?.skin || 0xd8a680), pale = c.getHSL({}).l, mine = dice((cfg.seed || 0) * 3.3 + pale * 90);
  return clamp01(step01(0.66, 0.46, pale) * 0.8 + mine * 0.45 - 0.08);
}

/** Where his face is, for what is laid on it: [across, up, out] in heads to a place on him. */
export function onFace(cfg, y) {
  const F = faceOf(cfg), S = skullOf(F), carve = carver({ ...cfg, palette: { skin: 0 } }, F, S);
  return (phi, h, out = 0) => { const q = onSkull(phi, h, 0, S); carve(q); const n = Math.hypot(q[0], q[2]); return [(q[0] + q[0] / n * out) * y.hr * (cfg.faceWide || 1), y.yHead + q[1] * y.hr, (q[2] + q[2] / n * out) * y.hr]; };
}

/** Parts for a human head, ready for buildBody. */
export function humanHead(cfg, C, at) {
  const hr = cfg.headR, fine = cfg.fine, W = [['head', 1]], parts = [], stern = cfg.stern || 0, angry = cfg.angry || 0, aged = cfg.aged || 0;
  const F = faceOf(cfg), S = skullOf(F), own = { ...cfg, palette: C }, nb = noseBase(F), M = MOUTH, seed = cfg.seed || 0;
  // wide and long are said of the face: over the brow it is nearly the head everybody has, or no hat would go on
  const wide = (cfg.faceWide || 1) - 1, long = (cfg.faceLong || 1) - 1;
  const put = p => [p[0] * hr * (1 + wide * lerp(1, 0.35, step01(0.05, 0.55, p[1]))), at + (p[1] + (p[1] < 0.2 ? p[1] - 0.2 : 0) * long) * hr, p[2] * hr];
  const grid = (cols, rows, closed, fn, more) => parts.push({
    w: W, grid: { cols, rows, closed, at: (u, v) => { const q = fn(u, v); return [...put(q), ...q.slice(3)]; } }, ...more,
  });
  const carve = carver(own, F, S);
  // where the finished face is, so that brows and lips can lie on it
  const face = (x, y, out = 0) => {
    const rx = skullAt(y, 1, S), rz = skullAt(y, 2, S), q = [x, y, rz * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2)) + fwdAt(y, S)];
    carve(q);
    return [q[0], q[1], q[2] + out];
  };
  const line = (pts, r0, c, more) => parts.push({
    path: true, radial: fine ? 7 : 5, smooth: 2, capLift: 0, ...more,
    rings: pts.map(([x, y, out, k, flat = 1]) => ({ p: put(face(x, y, out)), rx: r0 * k * hr * flat, rz: r0 * k * hr, c, w: W })),
  });

  const list = fine ? ROUND_FINE : ROUND, cols = (list.length - 1) * 2;
  const rows = fine
    ? [TOP, 1.16, 1.04, 0.86, 0.68, 0.54, 0.43, 0.34, 0.27, 0.21, 0.15, 0.09, 0.03, -0.03, ...[1, 2, 3, 4].map(i => lerp(-0.03, nb + 0.09, i / 5)), nb + 0.09, nb + 0.055, nb + 0.02, nb - 0.01, nb - 0.04, nb - 0.08, lerp(nb - 0.08, -0.60, 0.5), -0.60, -0.66, -0.72, -0.77, -0.82, -0.88, -0.95, -1.02, -1.08, -1.13, CHIN]
    : [TOP, 1.12, 0.88, 0.62, 0.45, 0.33, 0.24, 0.16, 0.08, 0, ...[1, 2, 3].map(i => lerp(0, nb + 0.10, i / 4)), nb + 0.10, nb + 0.05, nb + 0.005, nb - 0.035, nb - 0.09, -0.58, -0.68, -0.76, -0.82, -0.90, -0.99, -1.07, -1.13, CHIN];
  grid(cols, rows.length - 1, true, (u, v) => {
    const q = onSkull(roundAt(list, Math.round(u * cols)), rows[Math.round(v * (rows.length - 1))], 0, S), hue = carve(q, true);
    return [...q, hue];
  });
  for (const s of [-1, 1]) { // nostrils
    const q = face(s * 0.062 * (1 + 0.2 * F.noseWide), nb - 0.006, 0);
    parts.push({ w: W, c: mix(C.skin, 0x1c0c0a, 0.74), shape: new THREE.SphereGeometry(hr, 6, 4), at: new THREE.Matrix4().setPosition(...put([q[0], q[1] - 0.010, q[2] - 0.012])).multiply(new THREE.Matrix4().makeScale(0.034, 0.018, 0.045)) });
  }

  /* Eyes. A ball with the iris painted on in rings, behind two real lids:
     how much of the ball the lids leave showing is what an expression is. */
  const eye = 0.150 * (1 + 0.13 * F.eyeBig), iris = cfg.eyeIris || 0x2f4f78, white = cfg.eyeWhite || (aged > 0.6 ? 0xd2c6b2 : 0xddd5c8);
  const ringsAt = [[0, 0x0c0908], [0.20, 0x0c0908], [0.21, shade(iris, 1.30)], [0.40, iris], [0.50, shade(iris, 0.42)], [0.55, white], [0.95, shade(white, 0.86)], [1.35, shade(white, 0.6)]];
  const hood = clamp01(F.hooded + aged * 0.25), ex = 0.335 + 0.028 * F.eyeApart, ey = -0.005;
  for (const s of [-1, 1]) {
    const socket = face(s * ex, ey), o = [s * ex, ey, socket[2] - eye * 0.42];
    grid(fine ? 18 : 12, ringsAt.length - 1, true, (u, v) => {
      const [th, c] = ringsAt[Math.round(v * (ringsAt.length - 1))], a = u * TAU, r = Math.sin(th) * eye;
      // turned very slightly out, the way eyes at rest are
      return [o[0] + Math.sin(a) * r + s * 0.004, o[1] + Math.cos(a) * r, o[2] + Math.cos(th) * eye, c];
    });
    if (!cfg.eyeWhite) parts.push({ w: W, c: 0xf4f2ee, shape: new THREE.SphereGeometry(0.017 * hr, 5, 4), at: new THREE.Matrix4().setPosition(...put([o[0] + 0.036, o[1] + 0.040, o[2] + eye * 0.965])) });
    const lid = (edge, far, dark, n) => (u, v) => {
      const a = lerp(1.5, -1.5, u), row = Math.round(v * n), q = row < 2 ? row * 0.10 : 0.10 + (row - 1) / (n - 1) * (1 - 0.10);
      const e = lerp(edge(a * s), far, q), r = eye * (row === 0 ? (dark ? 1.15 : 1.07) : 1.12);
      return [o[0] + Math.sin(a) * Math.cos(e) * r, o[1] + Math.sin(e) * r, o[2] + Math.cos(a) * Math.cos(e) * r, row === 0 ? (dark ? (cfg.lashColor || mix(C.skin, 0x1e1410, cfg.woman ? 0.88 : 0.72)) : mix(C.skin, 0xa05a4c, 0.35)) : mix(shade(C.skin, 0.88), 0x9a5a4c, 0.10)];
    };
    // almonds: open in the middle and shut at the corners, the outer one a little the higher
    const n = 4, almond = a => Math.max(-0.05, 1 - Math.pow(Math.abs(a) / 1.04, 2.0)), tilt = a => (0.05 + 0.10 * F.eyeTilt - 0.07 * aged) * a;
    const open = 0.375 + 0.07 * F.eyeBig - 0.24 * hood;
    const up = lid(a => almond(a) * open + tilt(a) + stern * (0.13 * a - 0.12) + angry * (0.22 * a + 0.02), 1.5, true, n);
    const low = lid(a => -almond(a) * (0.33 + 0.03 * F.eyeBig - 0.08 * stern) + tilt(a), -1.5, false, n);
    grid(fine ? 14 : 10, n, false, (u, v) => up(u, 1 - v));
    grid(fine ? 14 : 10, n, false, (u, v) => low(u, v));
    // stern: down hard to the nose, and up to a point over the far corner of the eye
    const lift = 0.045 * F.browHigh, crook = F.smirk > 0.4 && s > 0 ? 0.04 : 0, brow = (x, y, k, x1, y1, k1) => [s * lerp(x, x1, stern), lerp(y + lift + crook, y1, stern) - angry * 0.055, 0.004 + angry * 0.015, lerp(k, k1, stern), 0.42];
    line([brow(0.135, 0.165 - 0.050 * F.browIn, 0.85, 0.115, 0.105, 1.1), brow(0.27, 0.205 - 0.012 * F.browIn, 1.0, 0.28, 0.190, 1.1), brow(0.42, 0.215 + 0.008 * F.browIn, 0.85, 0.45, 0.290, 0.85), brow(0.535, 0.165 - 0.03 * aged, 0.22, 0.58, 0.225, 0.22)],
      0.044 * (1 + 0.45 * F.browThick), cfg.browColor || shade(cfg.hair || 0x4a3524, 0.75), { across: [0, 0, 1], strand: [s * 3, 0.30, 0.62] });
    // ears: a flattened cup lying back against the skull, with a hollow in it
    if (!cfg.hood && !cfg.cap) {
      const big = 1 + 0.22 * F.ears, ear = (x, sx, sy, sz, c) => parts.push({ w: W, c, shape: new THREE.SphereGeometry(0.2 * hr, fine ? 10 : 7, fine ? 8 : 6),
        at: new THREE.Matrix4().makeTranslation(...put([s * x, -0.17, -0.09])).multiply(new THREE.Matrix4().makeRotationY(s * (0.40 + 0.25 * Math.max(0, F.ears)))).multiply(new THREE.Matrix4().makeRotationX(-0.18)).multiply(new THREE.Matrix4().makeScale(sx, sy * big, sz * big)) });
      ear(0.80 + 0.03 * F.ears, 0.36, 1.28, 0.80, mix(C.skin, 0xb8402c, 0.10 + 0.14 * F.flush));
      ear(0.845 + 0.03 * F.ears, 0.22, 0.78, 0.44, mix(shade(C.skin, 0.68), 0x8a3a2c, 0.2));
    }
  }

  /* Mouth: two lips in one sheet, and the dark between them. */
  const w = 0.215 * (1 + 0.20 * F.mouthWide), lip = mix(C.skin, cfg.woman ? 0xa0302e : 0x96483e, cfg.woman ? 0.38 : cfg.child ? 0.34 : 0.27);
  const seam = t => M - 0.045 * F.frown * t * t + 0.018 * t * F.smirk + 0.030 * Math.max(0, F.smirk) * t * t * Math.sign(t);
  if (angry) {
    // a snarl: the lip lifted off the teeth, the corners dragged down, and the nose wrinkled over it
    const deep = shade(C.skin, 0.62), curl = (y, sag, k) => [-1, -0.55, 0, 0.55, 1].map(t => [t * w * 1.12, y - sag * t * t, 0.012 * (1 - t * t), k * (1 - 0.6 * t * t)]);
    line(curl(M - 0.008, 0.055, 1), 0.075, 0x3a1614, { across: [0, 1, 0] });
    line(curl(M + 0.014, 0.060, 1).map(([x, y, z, k]) => [x * 0.86, y, z + 0.055, k]), 0.034, 0xc4b48c, { across: [0, 1, 0] });
    for (const x of [-0.13, -0.065, 0, 0.065, 0.13]) line([[x, M + 0.045 - x * x, 0.084, 1], [x, M - 0.020 - x * x, 0.084, 1]], 0.007, 0x4a3a2a, { across: [0, 0, 1] });
    line(curl(M + 0.072, 0.115, 1).map(([x, y, z, k]) => [x, y, z + 0.03, k]), 0.028, shade(lip, 0.88), { across: [0, 1, 0] });
    line(curl(M - 0.085, 0.010, 1).map(([x, y, z, k]) => [x, y, z + 0.02, k]), 0.034, lip, { across: [0, 1, 0] });
    for (const s of [-1, 1]) {
      line([[s * 0.19, nb + 0.06, 0, 0.4], [s * 0.29, nb - 0.05, 0.006, 1], [s * 0.35, M + 0.05, 0.004, 0.5]], 0.018, deep, { across: [0, 0, 1] });
      line([[s * 0.050, 0.06, 0, 0.4], [s * 0.045, 0.15, 0.006, 1], [s * 0.070, 0.25, 0, 0.3]], 0.016, deep, { across: [0, 0, 1] });
    }
  } else {
    const upper = 0.046 * (1 + 0.55 * F.lips) * (1 - 0.35 * aged), lower = 0.062 * (1 + 0.45 * F.lips) * (1 - 0.25 * aged), dark = mix(lip, 0x2a100c, 0.72);
    grid(fine ? 18 : 10, 6, false, (u, v) => {
      const t = 1 - 2 * u, full = Math.pow(Math.max(0, 1 - t * t), 0.62), row = Math.round(v * 6), bow = 1 + 0.20 * bell(Math.abs(t) - 0.26, 0.18) - 0.22 * bell(t, 0.13);
      const [dy, out, hue] = [[upper * bow * 1.10, -0.012, C.skin], [upper * bow * 0.72, 0.008 + 0.008 * F.lips, shade(lip, 0.90)], [upper * 0.14, 0.012, shade(lip, 0.72)], [0, 0.000, dark], [-lower * 0.16, 0.010, shade(lip, 0.86)], [-lower * 0.62, 0.017 + 0.010 * F.lips, lip], [-lower * 1.15, -0.014, shade(C.skin, 0.90)]][row];
      return [...face(t * w, seam(t) + dy * full, lerp(0.002, out, full)), hue];
    });
  }

  /* What the years do: from the nose to the corners of the mouth, beside the
     eyes, and across the forehead. The carving has the folds, these the lines in them. */
  if (aged) {
    const deep = mix(C.skin, 0x4a2a20, 0.10 + 0.17 * aged);
    for (const s of [-1, 1]) {
      line([[s * 0.205, nb + 0.03, 0.000, 0.4], [s * 0.275, -0.53, 0.002, 1], [s * 0.305, M + 0.01, 0.002, 0.9], [s * 0.300, M - 0.10, 0.000, 0.3]], 0.013, deep, { across: [0, 0, 1] });
      if (aged > 0.55) for (const k of [0.025, -0.06]) line([[s * 0.545, k * 0.5 - 0.01, 0.000, 0.4], [s * 0.60, k, 0.002, 1], [s * 0.66, k * 2.1, 0.000, 0.3]], 0.010, deep, { across: [0, 0, 1] });
    }
    if (stern) for (const s of [-1, 1]) line([[s * 0.055, 0.12, 0, 0.4], [s * 0.050, 0.21, 0.004, 1], [s * 0.075, 0.30, 0, 0.3]], 0.014, deep, { across: [0, 0, 1] });   // a frown that has been there for years
    else for (const [y, l] of [[0.36, 0.36], [0.46, 0.30]].slice(0, aged > 0.65 ? 2 : 1)) line([[-l, y - 0.02, 0, 0.3], [-l * 0.4, y + 0.012, 0.003, 1], [l * 0.35, y - 0.004, 0.003, 1], [l, y - 0.02, 0, 0.3]], 0.011, deep, { across: [0, 0, 1] });
  }
  if (F.scar) {
    const mend = mix(C.skin, 0xd8a090, 0.55), cut = {
      1: [[0.36, -0.24, 0, 0.3], [0.47, -0.38, 0.003, 1], [0.50, -0.54, 0.003, 1], [0.46, -0.70, 0, 0.3]], 2: [[0.36, 0.40, 0, 0.3], [0.40, 0.27, 0.010, 1], [0.44, 0.17, 0.018, 1], [0.47, -0.20, 0.0, 0.8], [0.48, -0.32, 0, 0.3]],
      3: [[0.13, nb - 0.06, 0, 0.3], [0.11, M + 0.03, 0.022, 1], [0.14, M - 0.08, 0.022, 1], [0.17, M - 0.18, 0, 0.3]],
    }[F.scar];
    line(cut.map(([x, ...r]) => [seed % 2 ? -x : x, ...r]), 0.020, mend, { across: [0, 0, 1] });
  }
  if (F.spot) { const q = face(0.40 * F.spot, -0.50); parts.push({ w: W, c: mix(C.skin, 0x3a2018, 0.7), shape: new THREE.SphereGeometry(0.026 * hr, 6, 5), at: new THREE.Matrix4().setPosition(...put(q)) }); }

  const curl = curlOf({ ...cfg, skinTone: cfg.skinTone || C.skin }), beardCurl = cfg.curl ?? Math.max(0.35, Math.min(1, curl * 1.15 + 0.2)), wound = lerp(0.5, 1.5, beardCurl * beardCurl);
  /* Hair: the skull again, lifted off it wherever hair grows and tucked
     under the skin wherever it does not, so the hairline is a clean cut. */
  if (cfg.hair && cfg.hairStyle !== 'bald') {
    const name = cfg.slick ? 'slick' : cfg.hairStyle || 'short', K = CUTS[name] || CUTS.short, H = cfg.hair, dark = shade(H, 0.62), pale = shade(H, K.wet ? 1.9 : 1.22), falls = K.sheet && (cfg.hairStyle === 'falling' && cfg.hairFall || K.sheet);
    const flat = cfg.hood ? 0.15 : cfg.cap ? 0.35 : cfg.bound ? 0.55 : 1, body = K.body * (cfg.hairBody || 1) * flat, top = K.top * (cfg.hairBody || 1) * flat;
    const hairCols = fine ? 48 : 32, hairRows = fine ? 22 : 13, partAt = K.middle ? 0.02 : seed % 2 ? -0.30 : 0.30, off = seed * 1.9;
    // where it ends, all the way round: over the brow, back round the ear, and down to the nape
    const edgeAt = phi => {
      const a = Math.abs(phi), uneven = (0.030 * Math.sin(phi * 7 + off) + 0.018 * Math.sin(phi * 15 + off)) * K.rough;
      const front = lerp(K.front, K.temple, step01(0.10, 0.50, a)) + (K.wet ? 0 : uneven);
      return lerp(lerp(front, K.side, step01(K.temple > 0.8 ? 0.72 : 0.58, 1.12, a)), K.nape + uneven, step01(1.30, 1.75, a));
    };
    /** Which hair it is, so that light and dark run the way it is combed. */
    const strandAt = (phi, y) => {
      const x = Math.sin(phi) * skullAt(y, 1), z = Math.cos(phi) * skullAt(y, 2);
      if (K.comb === 'back') return Math.sin(x * 24 + off) * 0.55 + Math.sin(x * 43 + 1) * 0.35;
      if (K.comb === 'part' || K.comb === 'over') { const e = K.comb === 'over' ? 0.45 : 0.1, q = z + x * e * Math.sign(partAt - x || 1) - y * 0.25 * step01(0.5, 0, y); return Math.sin(q * 21 + off) * 0.55 + Math.sin(q * 38 + 2) * 0.35; }
      if (K.comb === 'curl') return Math.sin(phi * 9 + Math.sin(y * 13 + off) * 1.4) * Math.sin(y * 12 + Math.sin(phi * 7) * 1.2 + off);
      return Math.sin(phi * 13 + off + y * 0.9) * 0.55 + Math.sin(phi * 23 - y * 2) * 0.35;
    };
    /** The same as a place across the hairs, in heads, for the shader to cut up finer. */
    const fibreAt = (phi, y) => {
      const x = Math.sin(phi) * skullAt(y, 1), z = Math.cos(phi) * skullAt(y, 2), a = Math.abs(phi);
      // back over the head from the brow to the nape, so round the line between them
      if (K.comb === 'back') return [Math.atan2(x, y + 0.45) * 0.85, z];
      if (K.comb === 'part' || K.comb === 'over') return [lerp(z + (K.comb === 'over' ? 0.45 : 0.1) * Math.abs(partAt - x) - y * 0.25 * step01(0.5, 0, y), 1.1 - a * 0.75, step01(1.0, 1.9, a)), y];
      return [a * 0.95, K.comb === 'curl' ? y * lerp(0.9, 1.5, curl) : y];
    };
    grid(hairCols, hairRows, true, (u, v) => {
      const phi = colPhi(u), a = Math.abs(phi), edge = edgeAt(phi);
      /* The last two rows are the hairline, one either side of it, so that it runs
         along the net. Cut across the squares it was a flight of steps. */
      const f = Math.min(1, v * hairRows / (hairRows - 1)), y = v > 1 - 0.5 / hairRows ? Math.max(edge - 0.06, -1.0) : lerp(TOP, edge + 0.05, f * f * 0.35 + f * 0.65);
      const over = y - edge, blunt = K.blunt ?? 0, on = step01(edge - 0.06, edge + 0.05, y) * (K.bare ? (1 - step01(0.36, 0.52, y + 0.10 * Math.cos(phi))) * step01(0.80, 1.20, a) : 1);
      const strand = strandAt(phi, y), x = Math.sin(phi) * skullAt(y, 1), split = K.comb === 'part' && Math.cos(phi) > -0.3 ? bell(x - partAt, 0.07) * step01(0.2, 0.6, y) : 0;
      const deep = body + top * step01(0.2, 1.0, y) - split * 0.045 * flat + (K.comb === 'curl' ? strand * 0.045 : strand * 0.020 * K.rough) * flat;
      const hue = new THREE.Color(H).lerp(new THREE.Color(strand > 0 ? pale : dark), Math.min(1, Math.abs(strand) * 0.9 + split * 0.6));
      if (K.thin) hue.lerp(new THREE.Color(C.skin), K.thin * (1 - step01(edge, edge + 0.45, y)));
      else hue.multiplyScalar(lerp(0.78, 1, step01(edge, edge + 0.35, y)));
      // it comes up out of the skin a little at a time, unless it hangs over it
      const rise = lerp(lerp(0.22, 1, step01(0.02, a < 1 ? 0.32 : 0.22, over)), 1, blunt), last = v > 1 - 0.5 / hairRows;
      const thick = last ? 0.02 : K.bare && on < 0.95 ? Math.max(0.02, on) : K.thin ? lerp(0.45, 0.85, step01(0, 0.6, over)) : lerp(0.42, 1, Math.max(blunt, step01(0.03, 0.17, over)));
      return [...onSkull(phi, Math.max(y, CHIN + 0.02), lerp(lerp(-0.035, -0.10, blunt), Math.max(0.018, deep * rise), on)), hue.getHex(), ...fibreAt(phi, y), thick * (1 + (K.comb === 'curl' ? 1 : K.wet ? 0 : curl * (K.comb === 'back' ? 0.35 : 0.7)))];
    }, { is: 'hair' });
    /* Down past the shoulders: a sheet from behind the ears that goes with the
       head at the top and lies on the back at the bottom, over whatever is on
       his shoulders. */
    if (falls && !cfg.hood && !cfg.cap) {
      const down = v => lerp(0.30, falls, v), wave = cfg.slick || cfg.hairStyle === 'falling' ? 0 : 0.035;
      for (const side of [1, -1]) parts.push({ is: 'hair',             // and the inside of it, which shows either side of his neck
        w: (u, v) => { const on = step01(-0.75, -1.65, down(v)); return [['head', 1 - on], ['chest', on]].filter(e => e[1] > 0); },
        grid: { cols: 26, rows: 11, closed: false, at: (u, v) => {
          const e = Math.abs(u - 0.5) * 2, y = down(v), low = step01(-0.6, -1.7, y), strand = Math.sin((u - 0.5) * side * 41 + v * 1.5 + off) * 0.6 + Math.sin((u - 0.5) * side * 23 - v) * 0.4;
          const wide = K.wet ? 1.36 : 1.62, a = Math.PI - side * (u - 0.5) * 2 * lerp(wide, wide - 0.46, low), tuck = 1 - 0.16 * step01(0.80, 1, e), r = tuck * (1 + 0.022 * strand + wave * Math.sin(y * 7 + e * 3 + off)) * (side > 0 ? 1 : 0.98);
          return [...put([Math.sin(a) * lerp(0.93, K.wet ? 0.92 : 0.99, low) * r, y - v * v * (0.12 * strand - 0.12 * (1 - e)), Math.cos(a) * lerp(1.07, falls < -2 ? 1.62 : 1.45, low) * r - 0.05]),
            side < 0 ? dark : mix(H, strand > 0 ? pale : dark, Math.min(1, Math.abs(strand)) * 0.6), (u - 0.5) * side * 3.2, y * 0.6, 1 + curl * 0.8];
        } },
      });
    }
    // locks: over the brow, and at the ends. They are what keeps hair from looking like a cap
    const locks = [], loose = flat === 1 && !cfg.bound;        // [from round, from up, to round, to up, width, lift]
    if (K.fringe && loose) for (let i = 0, n = fine ? K.fringe + 4 : K.fringe; i < n; i++) {
      const t = i / (n - 1), j = dice(i * 5.3 + seed) - 0.5, way = partAt > 0 ? -1 : 1;
      locks.push([way * lerp(-0.62, 0.36, t), 0.84 + j * 0.08, way * lerp(-0.66, 0.84, t) + j * 0.14, lerp(0.50, 0.30, t) + j * 0.12 - (name === 'shaggy' ? 0.10 : 0), (fine ? 0.10 : 0.145) * (1 + j * 0.35), body + 0.005]);
    }
    if (K.ends && loose) for (let i = 0; i < K.ends + (fine ? 4 : 0); i++) {
      const n = K.ends + (fine ? 4 : 0) - 1, t = i / n, j = dice(i * 7.1 + seed) - 0.5;
      locks.push([lerp(1.95, TAU - 1.95, t), -0.05 + j * 0.3, lerp(1.88, TAU - 1.88, t) + j * 0.2, (fine ? -1.02 : -0.94) + j * 0.24 + 0.25 * bell(Math.abs(t - 0.5) - 0.5, 0.16), fine ? 0.14 : 0.17, body * 0.75]);
    }
    if (K.ends && loose) for (let i = 0; i < 7; i++) {           // and a few lying over the back of the head, or from behind it is an egg
      const t = i / 6, j = dice(i * 3.7 + seed) - 0.5, p = lerp(2.0, TAU - 2.0, t);
      locks.push([p, 0.66 + j * 0.4, p + j * 0.4, -0.40 + j * 0.4, 0.17, body + 0.02]);
    }
    locks.forEach(([p0, y0, p1, y1, wide, lift], n) => parts.push({
      is: 'hair', strand: [n * 1.7, wide * 1.8], path: true, radial: 6, smooth: 2, capLift: 0.002,
      rings: [0, 1, 2, 3].map(i => {
        const t = i / 3, q = onSkull(lerp(p0, p1, t * t), Math.max(-1.08, lerp(y0 + 0.14, y1, t)), lift + 0.035 * Math.sin(Math.PI * t) - 0.03 * t + (y1 < -0.9 ? t * 0.08 : 0));
        if (y1 < -1.08) q[1] += (y1 + 1.08) * t;
        return { p: put(q), rx: hr * wide * [0.35, 1, 0.95, 0.20][i], rz: hr * wide * [0.12, 0.30, 0.24, 0.05][i], c: [H, mix(H, pale, 0.6), mix(H, dark, 0.6)][n % 3], w: W };
      }),
    }));
    // what is tied up: a tail, a knot, a plait down the back, or a plait round the head
    const rope = (pts, knots, more) => parts.push({ is: 'hair', strand: [9, 0.5], path: true, radial: 7, smooth: 2, capLift: 0.004, ...more, rings: pts.map(([x, y, z, r, on = 0], i) => ({
      p: put([x, y, z]), rx: hr * r * (knots && i % 2 ? 0.74 : 1), rz: hr * r * (knots && i % 2 ? 0.66 : 0.86), c: r < 0.05 && i ? dark : knots && i % 2 ? dark : i % 3 ? H : mix(H, pale, 0.5), w: on ? [['head', 1 - on], ['chest', on]] : W })) });
    if (K.tail && !cfg.hood && !cfg.cap) {
      if (K.tail === 'tail') rope([[0, 0.02, -0.98, 0.17], [0, -0.06, -1.14, 0.12], [0, -0.30, -1.24, 0.17], [0, -0.75, -1.24, 0.17, 0.2], [0, -1.15, -1.22, 0.12, 0.6], [0, -1.45, -1.22, 0.03, 0.8]], false, { across: [1, 0, 0] });
      else if (K.tail === 'knot') { parts.push({ is: 'hair', strand: [5, 1 / hr], w: W, c: mix(H, dark, 0.35), shape: new THREE.SphereGeometry(0.30 * hr, 10, 7), at: new THREE.Matrix4().makeTranslation(...put([0, 0.05, -1.16])).multiply(new THREE.Matrix4().makeScale(1.05, 0.92, 0.78)) });
        rope([0, 1, 2, 3, 4, 5, 6].map(i => { const a = i / 6 * TAU * 0.94; return [Math.sin(a) * 0.25, 0.05 + Math.cos(a) * 0.23, -1.25, 0.085]; }), false, { across: [0, 0, 1] }); }
      else if (K.tail === 'plait') rope(Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [0.02 * Math.sin(i * 2), lerp(-0.40, -2.35, t), -(t < 0.35 ? lerp(0.82, 0.90, t / 0.35) : lerp(0.90, 1.36, step01(0.35, 0.75, t))), lerp(0.165, 0.075, t) * (i === 12 ? 0.4 : 1), clamp01((t - 0.2) * 1.6) * 0.9]; }), true, { across: [1, 0, 0] });
      else if (K.tail === 'crown') rope(Array.from({ length: 25 }, (_, i) => { const a = i / 24 * TAU, q = onSkull(a, 0.72 + 0.10 * Math.cos(a), 0.07); return [...q, 0.105]; }), true, { across: [0, 1, 0] });
    }
  }
  /* A cloth on the head: a coif, which is a linen cap tied under the chin, or a
     kerchief, knotted behind. */
  if (cfg.cap && !cfg.hood) {
    const L = cfg.cap, coif = cfg.capKind !== 'kerchief', fold = shade(L, 0.72);
    grid(30, 10, true, (u, v) => {
      const phi = colPhi(u), a = Math.abs(phi), f = Math.min(1, v * 10 / 9);
      const edge = coif ? lerp(lerp(0.66, -0.36, step01(0.50, 1.02, a)), -0.72, step01(1.2, 1.9, a)) : lerp(lerp(0.60, 0.02, step01(0.35, 1.25, a)), -0.60, step01(1.35, 2.3, a));
      const y = v > 0.95 ? edge - 0.02 : lerp(TOP, edge, f * f * 0.3 + f * 0.7), crease = Math.sin(phi * 9 + y * 4 + seed) * 0.5 + Math.sin(phi * 5 - y * 7) * 0.5;
      const q = onSkull(phi, y, v > 0.95 ? -0.03 : 0.115 + 0.014 * crease + (coif ? 0 : 0.03 * step01(-0.2, -1, Math.cos(phi))));
      return [...q, v > 0.95 ? fold : v > 0.85 ? shade(L, 0.92) : shade(L, 0.97 + 0.09 * crease)];
    }, { is: 'hat' });
    if (coif) for (const s of [-1, 1]) parts.push({ w: W, path: true, radial: 5, smooth: 2, across: [0, 0, 1], rings: [[1.00, -0.42, 0.04], [0.90, -0.78, 0.045], [0.55, -1.06, 0.045], [0.02, CHIN + 0.03, 0.04]].map(([a, y, o]) => ({ p: put(onSkull(s * a, y, o, S)), rx: 0.018 * hr, rz: 0.040 * hr, c: L, w: W })) });
    else for (const s of [-1, 1]) parts.push({ is: 'hat', w: W, path: true, radial: 6, smooth: 2, across: [1, 0, 0], rings: [[0, -0.38, -0.88, 0.09], [s * 0.10, -0.62, -0.94, 0.12], [s * 0.18, -0.95, -0.90, 0.04]].map(([x, y, z, r]) => ({ p: put([x, y, z]), rx: r * hr, rz: r * hr * 0.4, c: shade(L, 0.86), w: W })) });
  }
  if (cfg.hood) {
    /* up over the head, open round the face, and down onto the shoulders. The net
       begins and ends at the edge of the opening, so that the edge is a line. */
    const K = cfg.hood, hoodCols = fine ? 34 : 26;
    grid(hoodCols, fine ? 20 : 16, false, (u, v) => {
      const y = lerp(TOP, -1.75, v), gone = step01(-0.85, -1.75, y), open = 0.86 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(y + 0.18) / 0.90, 3.4)));
      const col = Math.round(u * hoodCols), rim = Math.min(col, hoodCols - col), phi = -lerp(open, TAU - open, clamp01((col - 1) / (hoodCols - 2)));
      const q = onSkull(phi, Math.max(y, -0.80), (rim || open < 0.05 ? 0.24 : -0.05) + 0.10 * Math.max(0, -Math.cos(phi)));
      if (y < -0.80) { const w = lerp(1, 1.55, gone); q[0] = q[0] * w; q[2] = q[2] * lerp(1, 1.25, gone) - gone * 0.12; q[1] = y; }
      return [...q, shade(K, rim || open < 0.05 ? (rim < 2 ? 0.80 : 0.92) + 0.10 * Math.sin(phi * 6 + y * 2) : 0.45)];
    }, { is: 'hat' });
    // and what is inside the top of it, or there is sky between it and his head
    grid(20, 4, true, (u, v) => { const y = lerp(TOP - 0.02, 0.58, v); return [...onSkull(colPhi(u), y, lerp(0.02, 0.20, step01(0.58, 0.76, y))), shade(K, 0.40)]; }, { is: 'hat' });
  }
  if (cfg.mask) {
    grid(28, 8, true, (u, v) => {
      const phi = colPhi(u), y = lerp(-0.16, -1.14, v), fold = Math.sin(y * 16 + phi * 2 + Math.sin(phi * 3)), q = onSkull(phi, y, 0, S), n = Math.hypot(q[0], q[2]), out = (v === 0 ? 0.02 : 0.085) + 0.013 * fold;
      carve(q);
      q[2] -= 0.5 * bell(phi, 0.9) * Math.min(0, q[2] - Math.cos(phi) * skullAt(y, 2, S) - fwdAt(y, S));      // over the hollows and not into them
      return [q[0] + q[0] / n * out, q[1], q[2] + q[2] / n * out, shade(cfg.mask, 0.9 + 0.12 * fold)];
    });
  }

  /* Beards. A sheet from ear to ear whose top row is the edge of it, tucked under
     the skin, and a moustache by itself, so that the mouth is never cut out of one. */
  const kind = cfg.beardStyle || (cfg.beardLong ? 'long' : 'full'), hairLip = (B, thick, droop, wide = 1) => {
    for (const s of [-1, 1]) line([[s * 0.008, nb - 0.085, 0.020, 0.75], [s * 0.10, nb - 0.095, 0.034, 1.1], [s * 0.21 * wide, M + 0.075, 0.030, 1], [s * 0.300 * wide, M - 0.015 - droop * 0.3, 0.016, 0.7], [s * 0.325 * wide, M - 0.05 - droop, 0.010, 0.25]], thick, s > 0 ? B : shade(B, 0.92), { is: 'beard', strand: [s * 4, 0.35, 0.95 + 0.5 * beardCurl], radial: 6, across: [0, 0, 1] });
  };
  if (cfg.goatee) {
    /* Trimmed close: a moustache that turns down past the corners of the mouth
       to meet a chin beard, and that comes to a point. The cheeks are bare. */
    const B = cfg.goatee, tip = -1.40, from = M - 0.115;
    grid(fine ? 22 : 16, fine ? 16 : 12, false, (u, v) => {
      const phi = lerp(0.52, -0.52, u), a = Math.abs(phi), n = fine ? 16 : 12, y = v === 0 ? from + 0.03 : lerp(from + 0.05 * Math.abs(phi), CHIN + 0.03, (v * n - 1) / (n - 1));
      const on = v === 0 ? 0 : step01(0.52, 0.42, a), low = step01(-0.84, CHIN + 0.03, y), mid = Math.max(0, 1 - a / 0.42);
      const q = onSkull(phi, y, lerp(-0.08, 0.085 + 0.05 * low, on), S);
      q[1] += on * low * low * mid * (tip - CHIN); q[2] += on * (low * mid * 0.10 + 0.06); q[0] *= 1 - on * low * 0.45;
      return [...q, shade(B, 0.95 + 0.14 * Math.sin(phi * 22)), phi * 0.95, y * wound, v === 0 ? 0.02 : (1 + beardCurl) * lerp(0.3, 1, Math.min(step01(0.52, 0.36, a), step01(from, from - 0.06, y)))];
    }, { is: 'beard' });
    hairLip(B, 0.040, 0.10);
  }
  if (cfg.beard) {
    const B = cfg.beard, long = kind === 'long' || kind === 'forked', bare = kind === 'chops' ? 0.40 : 0, deep = { short: 0.045, full: 0.095, long: 0.130, forked: 0.125, chops: 0.085, curtain: 0.085 }[kind] || 0.09, hang = { full: 0.09, long: 0.62, forked: 0.50, curtain: 0.12 }[kind] || 0;
    if (kind !== 'moustache') grid(fine ? 34 : 26, fine ? 14 : 10, false, (u, v) => {
      const phi = lerp(1.52, -1.52, u), a = Math.abs(phi), n = fine ? 14 : 10, rag = 0.016 * Math.sin(phi * 21 + seed) + 0.012 * Math.sin(phi * 34);
      const chin = kind === 'curtain' ? M - 0.24 : M - 0.105, cheek = lerp(M + 0.09, 0.04, Math.pow(clamp01((a - 0.36) / 0.95), 0.8)) - (kind === 'short' ? 0.05 : 0);
      const edge = lerp(chin, cheek, step01(kind === 'curtain' ? 0.45 : 0.27, kind === 'curtain' ? 0.85 : 0.40, a)) + rag;
      const y = v === 0 ? edge + 0.035 : lerp(edge, CHIN + 0.012, (v * n - 1) / (n - 1)), side = 1 - step01(1.30, 1.50, a), on = v === 0 ? 0 : side * (bare ? step01(bare, bare + 0.12, a) * (1 - step01(-0.86, -1.0, y)) : 1);
      const strand = Math.sin(phi * 17 + y * 3 + seed) * 0.6 + Math.sin(phi * 29 - y * 5) * 0.4, low = step01(-0.62, -1.12, y), mid = Math.max(0, Math.cos(phi * (long ? 1.15 : 0.95)));
      const q = onSkull(phi, y, lerp(-0.08, deep * (0.45 + 0.55 * step01(edge, edge - 0.35, y)) * lerp(1, 0.40, step01(0.85, 1.35, a)) + strand * 0.014 + (0.008 + 0.038 * beardCurl * beardCurl) * Math.sin(phi * 15 + Math.sin(y * 9 + seed) * 1.6) * Math.sin(y * 14 + phi * 4 + seed), on), S), split = kind === 'forked' ? bell(phi, 0.16) : 0;
      if (on) { q[1] -= on * low * low * mid * hang * (1 - split * 0.55 + strand * 0.10) * lerp(1.06, 0.80, beardCurl); q[0] *= 1 - on * (long ? 0.30 : 0) * low * low; q[2] += on * (low * mid * (long ? 0.06 : 0.03) + (0.085 + 0.05 * Math.max(0, F.chin)) * bell(y + 0.95, 0.16) * bell(phi, 0.62)); }
      return [...q, shade(B, 0.92 + strand * 0.10 - 0.12 * low * (long ? 0 : 1)), phi * 0.95, q[1] * wound, Math.max(0.02, (1 + beardCurl) * on * lerp(kind === 'short' ? 0.25 : 0.42, kind === 'short' ? 0.78 : 1, step01(edge, edge - (kind === 'short' ? 0.3 : 0.16), y)))];
    }, { is: 'beard' });
    if (kind !== 'curtain') hairLip(kind === 'moustache' ? B : shade(B, 1.06), kind === 'short' ? 0.038 : kind === 'moustache' ? 0.062 : 0.056, kind === 'chops' ? 0.02 : kind === 'moustache' ? 0.10 + 0.12 * dice(seed) : 0.03);
    if (kind === 'chops') for (const s of [-1, 1]) line([[s * 0.24, M + 0.055, 0.020, 0.6], [s * 0.36, M + 0.03, 0.026, 1], [s * 0.47, M - 0.02, 0.020, 1.1]], 0.062, B, { is: 'beard', radial: 6, across: [0, 1, 0] });
  }
  return parts;
}

/* ---------------- one not another ----------------
   A crowd rolled off one face with a little of everything still looks like one
   family. So each starts as one of these, which are nothing like each other, and
   is moved about from there. Two in a row are never the same one. */
const MEN = [
  { name: 'hawk', wide: 0.93, long: 1.05, noseLong: 0.8, noseBig: 0.9, hook: 1.3, noseWide: -0.4, hollow: 0.55, cheek: 0.6, ridge: 0.5, lips: -0.5, chin: 0.5, eyeApart: -0.5 },
  { name: 'ox', wide: 1.10, long: 0.98, jaw: 1.2, chinWide: 0.9, ridge: 1.2, noseWide: 1.1, noseBig: 0.5, eyeBig: -0.9, browThick: 0.9, browHigh: -0.8, mouthWide: 0.7, jowl: 0.3, ears: 0.4 },
  { name: 'moon', soft: 0.8, wide: 1.13, long: 0.93, jaw: 0.5, jowl: 1.2, chin: -0.7, snub: 0.7, noseWide: 0.6, noseLong: -0.6, flush: 1, browThick: -0.4, browHigh: 0.4, smirk: 0.2, frown: -0.7, ridge: -0.6 },
  { name: 'weasel', wide: 0.88, long: 1.02, jaw: -0.9, chin: -1.2, chinWide: -0.7, noseLong: 0.9, noseWide: -0.7, noseBig: 0.6, eyeApart: -1, eyeBig: -0.5, browThick: -0.3, ears: 1, mouthWide: -0.4, lips: -0.6 },
  { name: 'lantern', wide: 0.94, long: 1.09, jaw: 0.9, chin: 1.5, chinWide: 0.8, hollow: 0.6, noseLong: 0.5, eyeTilt: -0.7, browIn: -0.6, bags: 0.5, frown: 0.4, ears: 0.6 },
  { name: 'fair', wide: 0.97, long: 1.01, jaw: 0.5, cheek: 0.8, chin: 0.5, noseBig: 0.1, noseWide: -0.4, browIn: 0.5, eyeBig: 0.3, eyeTilt: 0.4, lips: 0.4, hollow: 0.2, weather: 0.05 },
  { name: 'mauled', wide: 1.04, long: 0.99, jaw: 0.8, bend: 1.7, noseWide: 0.9, noseBig: 0.4, hook: 0.5, ridge: 1, eyeBig: -0.4, hooded: 0.45, lips: 0.6, ears: 0.9, smirk: 0.5, browIn: 0.5 },
  { name: 'hound', wide: 1.00, long: 1.05, hooded: 0.7, bags: 1.2, eyeTilt: -1.1, browIn: -0.8, jowl: 0.9, noseLong: 0.7, noseBig: 0.7, frown: 1, browThick: 0.5, mouthWide: 0.4 },
  { name: 'imp', wide: 1.02, long: 0.95, snub: 1.3, noseLong: -0.7, jaw: -0.3, chinWide: -0.7, chin: 0.3, cheek: 0.7, mouthWide: 0.9, smirk: 0.8, ears: 1.2, eyeBig: 0.4, browHigh: 0.9, eyeApart: 0.7, freckles: 0.8 },
  { name: 'stone', wide: 1.04, long: 1.05, jaw: 0.9, cheek: 1.2, hollow: 0.5, ridge: 0.8, noseBig: 0.5, noseWide: 0.2, eyeBig: -0.7, hooded: 0.35, lips: -0.6, browHigh: -0.6, frown: 0.5, eyeApart: 0.6 },
  { name: 'gaunt', wide: 0.90, long: 1.07, hollow: 1.1, cheek: 0.9, jaw: -0.2, chin: 0.4, bags: 0.9, noseWide: -0.2, noseBig: 0.4, eyeBig: 0.5, browThick: 0.3, lips: -0.3 },
];
const WOMEN = [          // added to `WOMAN`
  { name: 'fine', wide: 0.95, long: 0.99, cheek: 0.7, hollow: 0.15, eyeTilt: 0.8, lips: 0.2 },
  { name: 'broad', wide: 1.08, long: 0.95, jaw: 0.6, chinWide: 0.5, noseWide: 1.1, noseBig: 0.4, cheek: 0.5, mouthWide: 0.7, flush: 0.9, eyeApart: 0.6, browThick: 0.4 },
  { name: 'long', wide: 0.93, long: 1.05, noseLong: 0.7, noseBig: 0.8, hooded: 0.4, chin: 0.8, browHigh: 0.4, hollow: 0.25, mouthWide: 0.3 },
  { name: 'round', wide: 1.09, long: 0.92, snub: 1, jowl: 0.6, flush: 0.9, eyeBig: 0.2, smirk: 0.2, frown: -0.7, freckles: 0.9 },
  { name: 'eagle', wide: 0.96, long: 1.02, hook: 1.1, noseBig: 1.0, noseLong: 0.4, cheek: 0.9, browThick: 0.7, browHigh: -0.5, browIn: 0.8, eyeBig: -0.4, chin: 0.6 },
  { name: 'worn', wide: 0.98, long: 1.02, bags: 0.8, hollow: 0.4, eyeTilt: -0.8, frown: 0.6, weather: 0.6, lips: -0.6, browIn: -0.7, noseWide: 0.6, noseBig: 0.4, eyeBig: -0.4 },
  { name: 'square', wide: 1.03, long: 0.99, jaw: 1.0, chinWide: 0.8, cheek: 0.7, noseWide: 0.5, noseBig: 0.3, mouthWide: 0.8, lips: 0.4, browThick: 0.5, browHigh: -0.3 },
];
const GREY = [0x8f8a80, 0xb4b0a6, 0x6e6a64, 0xd8d4ca];
/* Where somebody is from, and what they do all day. `beards` and `cuts` are lists to
   pick from, 0 being a bare chin; `age` is how old the oldest are; `rough` is what the weather, a
   razor used on market days and other people's fists have done. */
const KIN = {
  folk: { skin: [0xd8a680, 0xe2b48e, 0xc89068, 0xe8bd9a, 0xb67c56, 0xdca27a], hair: [0x4a3422, 0x2a1f18, 0x7d5a34, 0x5e3a22, 0x8a6a3c, 0x6a4a30, 0x9a5a30], iris: [0x3a2d22, 0x4c6676, 0x5a5a34, 0x4a3a28, 0x5a6a70], cuts: ['short', 'crop', 'shaggy', 'bowl', 'swept', 'curls', 'tied', 'balding', 'receding'], beards: [0, 'full', 'stubble', 'long', 'moustache', 0, 'short', 'chops', 'stubble', 'curtain', 'forked'], age: 0.9, rough: 0.6 },
  labour: { skin: [0xc68d66, 0xd3a07a, 0x9a6a48, 0xd9a47c, 0xb47a52], hair: [0x4a3422, 0x2a1f18, 0x7d5a34, 0x5e3a22, 0x1e1814], iris: [0x3a2d22, 0x4c6676, 0x4a3a28], cuts: ['crop', 'short', 'shaggy', 'curls', 'tied', 'bald', 'receding'], beards: ['stubble', 'full', 'moustache', 'stubble', 'chops', 0, 'curtain'], age: 0.7, rough: 1 },
  noble: { skin: [0xe6b896, 0xeac4a6, 0xd8a684, 0xe8bc9c], hair: [0x2a1f18, 0x5e3a22, 0x7d5a34, 0x3a2418, 0xa07a44], iris: [0x4a5f74, 0x3a2d22, 0x54705a, 0x5a6a78], cuts: ['parted', 'swept', 'long', 'curls', 'tied', 'slick'], beards: ['short', 0, 'goatee', 0, 'moustache', 'short', 0], age: 0.7, rough: 0.05 },
  scholar: { skin: [0xe2b48e, 0xc68d66, 0xe8bd9a, 0x9a6a48, 0xd3a07a, 0xe6b896], hair: [0x4a3422, 0x2a1f18, 0x7d5a34, 0x1c1614, 0x9a7a48, 0x8a4a26], iris: [0x3a2d22, 0x4c6676, 0x5a5a34, 0x5a6a70], cuts: ['short', 'curls', 'shaggy', 'parted', 'tied', 'bowl', 'swept', 'crop'], beards: [0, 0, 'stubble', 0, 'short', 0, 0, 'moustache', 0], age: 0.1, rough: 0.05 },
  adem: { skin: [0xe2b48e, 0xdaa880, 0xe6bc98, 0xd0a078], hair: [0xb8935a, 0xc4a06a, 0xa8834e, 0xbc9a66, 0xb08c58], iris: [0x98a6b0, 0xa9b4bb, 0x8a9aa4], cuts: ['tied', 'crop', 'short', 'swept', 'crop'], her: ['tied', 'plait', 'short', 'knot'], beards: [0], age: 0.5, rough: 0.2, lean: { hollow: 0.25, cheek: 0.35, frown: 0, smirk: 0, jowl: -0.4 }, build: ['hawk', 'weasel', 'lantern', 'fair', 'stone', 'gaunt', 'fine', 'long', 'eagle', 'worn'], spare: { jowl: -0.5, jaw: 0.1, chinWide: -0.2, noseWide: -0.2, noseBig: 0.4, browThick: -0.2, lips: -0.35, snub: 0, bags: 0.3, eyeBig: -0.3, mouthWide: 0.1 } },
  outlaw: { skin: [0xd2a07a, 0xc08a62, 0xb47a52, 0xdca884], hair: [0x2e221a, 0x4a3524, 0x191512, 0x5c3a20], iris: [0x3a2d22, 0x6a7a80, 0x4a4a34], cuts: ['shaggy', 'crop', 'tied', 'receding', 'short', 'bald'], beards: ['full', 'stubble', 'chops', 'forked', 'stubble', 'curtain', 'moustache'], age: 0.6, rough: 1.4 },
};
const HERS = ['long', 'plait', 'knot', 'crown', 'curls', 'tied', 'parted'];
/** What somebody looks like from the neck up, for `buildHumanoid`: the same for
    the same `seed`, and nothing like the ones on either side of it. */
export function looks(seed, kin = 'folk', { woman = false, old = 0 } = {}) {
  const K = KIN[kin], roll = i => dice(seed * 17.3 + i * 5.7 + kin.length * 31), pick = (list, i) => list[Math.floor(roll(i) * list.length) % list.length], all = (woman ? WOMEN : MEN).filter(m => !K.build || K.build.includes(m.name)), next = (list, step) => list[(seed * step + Math.floor(seed / list.length) + kin.length) % list.length];
  const { name, wide, long, ...like } = next(all, K.build ? 1 : woman ? 3 : 4), face = { ...like };
  ['jaw', 'chin', 'cheek', 'ridge', 'noseLong', 'noseWide', 'noseBig', 'eyeBig', 'eyeTilt', 'browThick', 'browHigh', 'browIn', 'mouthWide', 'lips', 'frown', 'ears'].forEach((k, i) => { face[k] = (face[k] || 0) + (roll(i + 20) + roll(i + 50) - 1) * (K.spare ? 0.9 : 0.6); });
  for (const k in K.lean || 0) face[k] = (k === 'frown' || k === 'smirk') ? 0 : (face[k] || 0) + K.lean[k];
  /* A people all of one build: only the lean kinds (`build`), drawn in further, with
     nothing past `spare` but a little. */
  const wideOf = K.spare ? lerp(wide, 0.87, 0.55) : wide, longOf = K.spare ? lerp(long, 1.05, 0.35) : long;
  if (K.spare) { face.soft = woman ? -0.5 : 0; for (const [k, most] of Object.entries(K.spare)) { const v = face[k] || 0; if (v > most) face[k] = most + (v - most) * (woman ? 0.85 : 0.4); } face.hollow = (woman ? 0.4 : 0.65) + (woman ? 0.6 : 0.35) * Math.min(1, Math.max(0, face.hollow)); face.cheek = Math.max(face.cheek, 0.5); }
  const years = roll(1), aged = old || (years > 0.5 ? (years - 0.5) / 0.5 * K.age * (woman ? 0.8 : 1) : 0), grey = aged > 0.66;
  const hair = grey ? pick(GREY, 2) : next(K.hair, 2), out = { seed, woman, skinTone: pick(K.skin, 3), eyeIris: pick(K.iris, 4), hair, browColor: shade(hair, 0.72), faceWide: wideOf + (roll(5) - 0.5) * 0.05, faceLong: longOf + (roll(6) - 0.5) * 0.04, aged: aged < 0.15 ? 0 : aged, face };
  face.weather = (face.weather ?? 0.3) + K.rough * 0.4 * (woman ? 0.5 : 1); face.flush = Math.min(K.spare ? 0.22 : 0.85, (face.flush ?? 0.25) * 0.8 + roll(7) * 0.3);
  out.hairStyle = woman ? next(K.her || HERS, 3) : next(K.cuts, 5);
  if (!woman) {
    const beard = next(K.beards, 3);
    if (beard === 'stubble') face.stubble = 0.6 + roll(8) * 0.4;
    else if (beard === 'goatee') out.goatee = shade(hair, 0.85);
    else if (beard) { out.beard = shade(hair, 0.86 + roll(9) * 0.2); out.beardStyle = beard; } else face.stubble = roll(8) * 0.45 * Math.min(1, K.rough * 2);
    if (K.rough > 0.9 && roll(10) < 0.45 * K.rough) face.scar = 1 + Math.floor(roll(11) * 3);
  }
  if (kin === 'folk' && roll(14) < (woman ? 0.34 : 0.14)) { out.cap = next([0xd8d0bc, 0xb8a888, 0x8a5a48, 0x6a7688, 0xc4bca8, 0x7a7a58], 5); out.capKind = woman && roll(16) < 0.7 ? 'kerchief' : 'coif'; }
  // tight curls do not lie down in a fringe or part themselves
  if (curlOf(out) > 0.72 && ['short', 'shaggy', 'bowl', 'swept', 'parted'].includes(out.hairStyle)) out.hairStyle = 'curls';
  if (roll(12) > 0.86) face.spot = roll(13) > 0.5 ? 1 : -1;
  return out;
}

/** A bare skull: deep sockets, no nose, a row of teeth. */
export function boneHead(cfg, C, at) {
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
