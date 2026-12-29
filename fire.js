/* ============================================================
   FIRE — what burns in a hearth and in a ring of stones

   A wood fire is four things, and the flame is only one of them: logs
   burnt to black blocks with light in the cracks, a bed of coals under
   them, tongues that keep tearing off at the top, and a few sparks. Out of
   doors there is smoke as well; indoors it goes up the chimney.

   The tongues are cards that turn to face you, standing at different
   depths among the logs, so the logs cut across them. Each card is worked
   out in the shader from one small tile of noise that climbs. Nothing is
   moved from here but a clock.
   ============================================================ */

import { solid, AIR } from './look.js';

const THREE = window.THREE;
const TAU = Math.PI * 2;
const CLOCK = { value: 0 };

/** Once a frame, wherever there is a fire to be seen. */
export function tickFire(t) { CLOCK.value = t; }

/** How bright a fire is at a moment, about 1. It gutters and leaps, and
    never on a beat: a sum of sines at unrelated speeds, one bending another. */
export function flicker(t, seed = 0) {
  t += seed * 7.3;
  return 1 + 0.07 * Math.sin(t * 9.1 + 2.2 * Math.sin(t * 2.3)) + 0.05 * Math.sin(t * 17.7 + 1.7 * Math.sin(t * 5.1))
    + 0.09 * Math.sin(t * 1.9 + Math.sin(t * 0.83) * 2);
}

const dice = seed => { let s = (seed * 2654435761 >>> 0) || 7; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };

/* One tile, and it repeats whole. Red: slow billows. Green: finer ones.
   Blue: how far from a crack, for wood burnt into blocks. */
let TILE = null;
function tile() {
  if (TILE) return TILE;
  const S = 128, d = new Uint8Array(S * S * 4), rnd = dice(41);
  const lattice = n => Float32Array.from({ length: n * n }, rnd);
  const ease = f => f * f * f * (f * (f * 6 - 15) + 10);
  const soft = (g, n, u, v) => {
    const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), a = ease(x - i), b = ease(y - j);
    const q = (p, r) => g[(r % n) * n + p % n];
    return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b;
  };
  const billows = first => { const g = [0, 1, 2, 3].map(k => [first << k, lattice(first << k)]); return (u, v) => g.reduce((s, [n, a], k) => s + soft(a, n, u, v) * [0.5, 0.27, 0.15, 0.08][k], 0); };
  const slow = billows(4), fine = billows(8), N = 9, seat = Array.from({ length: N * N }, () => [rnd() * 0.8 + 0.1, rnd() * 0.8 + 0.1]);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const u = i / S, v = j / S, k = (j * S + i) * 4, x = u * N, y = v * N, cx = Math.floor(x), cy = Math.floor(y);
    let a = 9, b = 9;
    for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) {
      const s = seat[((cy + q + N) % N) * N + (cx + p + N) % N], r = Math.hypot(cx + p + s[0] - x, cy + q + s[1] - y);
      if (r < a) { b = a; a = r; } else if (r < b) b = r;
    }
    d[k] = 255 * slow(u, v); d[k + 1] = 255 * fine(u, v); d[k + 2] = 255 * Math.min(1, (b - a) * 1.6); d[k + 3] = 255;
  }
  TILE = new THREE.DataTexture(d, S, S);
  TILE.wrapS = TILE.wrapT = THREE.RepeatWrapping;
  TILE.magFilter = THREE.LinearFilter; TILE.minFilter = THREE.LinearMipmapLinearFilter;
  TILE.generateMipmaps = true; TILE.needsUpdate = true;
  return TILE;
}

/* ---------------- the shaders ---------------- */
/* Light that is added has to thin out with distance as everything else
   does, or a camp burns through a mountain's worth of haze. */
const FAR = `
  uniform float fogNear, fogFar; uniform vec4 uAirHaze; varying float vFar;
  float clear() { return exp(-vFar * uAirHaze.x * 0.8) * (1.0 - smoothstep(fogNear, fogFar, vFar)); }`;

const CARD = `
  attribute vec2 corner; attribute vec4 lick; attribute vec2 odd;
  uniform float uTime, uLean; varying vec2 vP, vSize; varying vec2 vOdd; varying float vFar;
  /* Upright from the side. Looked down on, a card leans back toward the
     eye, or from above a fire has no height to it. Not in a hearth, where
     it would lean through the bricks. */
  vec3 stand(vec3 foot, vec2 at) {
    vec3 eye = cameraPosition - foot;
    vec3 side = normalize(vec3(eye.z, 0.0, -eye.x) + vec3(1e-4, 0.0, 0.0));
    vec3 lean = normalize(cross(normalize(eye), side));
    vec3 up = normalize(mix(vec3(0.0, 1.0, 0.0), lean, uLean));
    return foot + side * at.x + up * at.y;
  }`;

const FLAME_VERT = `${CARD}
  void main() {
    vP = corner; vSize = lick.zw; vOdd = odd;
    vec3 foot = (modelMatrix * vec4(lick.x, 0.0, lick.y, 1.0)).xyz;
    vec4 seen = viewMatrix * vec4(stand(foot, vec2(corner.x * lick.z * 1.5, corner.y * lick.w)), 1.0);
    vFar = -seen.z;
    gl_Position = projectionMatrix * seen;
  }`;
const FLAME_FRAG = `
  uniform sampler2D uTile; uniform float uTime, uBlue;
  varying vec2 vP, vSize; varying vec2 vOdd; ${FAR}
  void main() {
    float t = uTime * vOdd.y + vOdd.x * 37.0, y = vP.y;
    vec2 q = vec2(vP.x * vSize.x * 1.5, y * vSize.y);              // in metres, so a big tongue has more in it, not bigger
    // it leaps and sinks
    float high = 0.74 + 0.60 * (texture2D(uTile, vec2(t * 0.19, vOdd.x)).r - 0.18);
    float up = y / high;
    // and is pushed about by its own draught, more the higher it gets
    float sway = texture2D(uTile, vec2(q.x * 0.35 + vOdd.x, q.y * 0.55 - t * 0.62)).r - 0.5;
    float curl = texture2D(uTile, vec2(q.x * 1.1 - vOdd.x, q.y * 0.9 - t * 0.95)).g - 0.5;
    float x = vP.x * 1.5 + (sway * 1.7 + curl * 0.55) * smoothstep(0.0, 0.8, up);
    float wide = 0.80 * sqrt(smoothstep(-0.12, 0.30, up)) * pow(max(1.0 - up, 0.0), 0.75);
    float in_ = 1.0 - abs(x) / max(wide, 0.001);
    // torn away from the outside in, in long strips
    float tear = texture2D(uTile, vec2(q.x * 2.3 + vOdd.x * 3.0 + sway * 0.25, q.y * 0.75 - t * 1.25)).g;
    float d = in_ * 1.12 - (tear - 0.30) * (0.45 + 1.75 * up * up + 0.35 * up);
    float body = smoothstep(0.0, 0.42, d) * smoothstep(0.0, 0.10, y) * step(up, 1.0) * (1.0 - smoothstep(0.80, 0.99, y));
    float heat = clamp(d * 1.05 + 0.24 - up * 0.36, 0.0, 1.0);
    vec3 c = mix(vec3(0.62, 0.09, 0.005), vec3(1.0, 0.36, 0.03), smoothstep(0.02, 0.36, heat));
    c = mix(c, vec3(1.0, 0.68, 0.17), smoothstep(0.32, 0.68, heat));
    c = mix(c, vec3(1.0, 0.92, 0.58), smoothstep(0.66, 1.0, heat));
    vec3 b = mix(vec3(0.02, 0.10, 0.62), vec3(0.10, 0.36, 1.0), smoothstep(0.02, 0.45, heat));
    c = mix(c, mix(b, vec3(0.72, 0.88, 1.0), smoothstep(0.55, 1.0, heat)), uBlue);
    // near the wood it is thin, and you see through it to the logs
    float a = body * (0.45 + 0.55 * smoothstep(0.04, 0.34, up)) * clear();
    gl_FragColor = vec4(c * a * 0.84, a * 0.62);
  }`;

const HALO_FRAG = `
  uniform float uTime, uBlue; varying vec2 vP; ${FAR}
  void main() {
    float r = 1.0 - smoothstep(0.0, 1.0, length(vec2(vP.x, vP.y * 2.0 - 1.0)));
    float beat = 1.0 + 0.10 * sin(uTime * 9.1 + 2.2 * sin(uTime * 2.3)) + 0.10 * sin(uTime * 1.9);
    gl_FragColor = vec4(mix(vec3(0.42, 0.13, 0.025), vec3(0.04, 0.14, 0.42), uBlue) * r * r * beat * clear(), 1.0);
  }`;

/* The light in burnt wood. It lies over the black of it and only adds. */
const COAL_VERT = `
  attribute vec3 grain; varying vec3 vGrain; varying float vFar;
  void main() { vGrain = grain; vec4 seen = modelViewMatrix * vec4(position, 1.0); vFar = -seen.z; gl_Position = projectionMatrix * seen; }`;
const COAL_FRAG = `
  uniform sampler2D uTile; uniform float uTime, uBlue; varying vec3 vGrain; ${FAR}
  void main() {
    float crack = 1.0 - smoothstep(0.02, 0.34, texture2D(uTile, vGrain.xy * vec2(1.3, 2.1)).b);
    // a breath of air goes over it, and it brightens there
    float breath = texture2D(uTile, vGrain.xy * 0.45 + vec2(uTime * 0.045, -uTime * 0.03)).r;
    float hot = vGrain.z * smoothstep(0.22, 0.72, breath + vGrain.z * 0.18);
    float g = hot * (0.22 + crack * 1.1);
    vec3 c = mix(vec3(0.75, 0.07, 0.005), vec3(1.0, 0.42, 0.06), smoothstep(0.15, 0.75, g));
    c = mix(c, vec3(1.0, 0.80, 0.36), smoothstep(0.8, 1.35, g));
    c = mix(c, c.zyx * vec3(0.6, 1.0, 1.0), uBlue);
    gl_FragColor = vec4(c * min(g * 1.25, 1.0) * clear(), 1.0);
  }`;

const SPARK_VERT = `
  attribute vec4 spark; uniform float uTime, uTall, uSize; varying float vGlow, vFar;
  void main() {
    float t = uTime / spark.z + spark.x * 9.0, life = fract(t), n = floor(t);
    vec2 r = fract(sin(vec2(n * 12.9 + spark.x * 78.2, n * 39.3 + spark.y * 11.1)) * 43758.5);
    vec3 p = vec3((r.x - 0.5) * spark.w, 0.12 + life * uTall * (0.5 + r.y * 0.6), (r.y - 0.5) * spark.w * 0.6);
    p.x += sin(life * 7.0 + r.x * 6.3) * 0.10 * life * uTall; p.z += cos(life * 5.0 + r.y * 6.3) * 0.08 * life * uTall;
    // most of the time there is none
    vGlow = step(0.45, r.x) * smoothstep(0.0, 0.06, life) * (1.0 - smoothstep(0.35 + r.y * 0.4, 0.55 + r.y * 0.45, life));
    vec4 seen = modelViewMatrix * vec4(p, 1.0); vFar = -seen.z;
    gl_Position = projectionMatrix * seen;
    gl_PointSize = vGlow > 0.0 ? clamp(uSize * projectionMatrix[1][1] / max(vFar, 0.1), 1.5, 9.0) : 0.0;
  }`;
const SPARK_FRAG = `
  uniform float uBlue; varying float vGlow; ${FAR}
  void main() {
    float r = 1.0 - smoothstep(0.1, 0.5, length(gl_PointCoord - 0.5));
    vec3 c = mix(vec3(1.0, 0.50, 0.12), vec3(0.45, 0.7, 1.0), uBlue);
    gl_FragColor = vec4(c * r * vGlow * clear(), 1.0);
  }`;

const SMOKE_VERT = `${CARD}
  varying float vAge;
  void main() {
    vAge = fract(uTime * 0.13 + odd.x); vP = corner; vSize = lick.zw; vOdd = odd;
    vec3 foot = (modelMatrix * vec4(lick.x, 0.0, lick.y, 1.0)).xyz;
    foot.y += 0.9 + vAge * 4.2;
    foot.xz += vec2(0.9, 0.35) * vAge * vAge * 1.6;
    float r = lick.z * (0.45 + vAge * 1.5);
    vec4 seen = viewMatrix * vec4(stand(foot, vec2(corner.x, corner.y * 2.0 - 1.0) * r), 1.0);
    vFar = -seen.z; gl_Position = projectionMatrix * seen;
  }`;
const SMOKE_FRAG = `
  uniform sampler2D uTile; uniform float uTime, uBlue; uniform vec3 fogColor;
  varying vec2 vP, vSize; varying vec2 vOdd; varying float vAge; ${FAR}
  void main() {
    vec2 p = vec2(vP.x, vP.y * 2.0 - 1.0);
    float n = texture2D(uTile, p * 0.22 + vec2(vOdd.x * 5.0, vOdd.x - uTime * 0.05)).r;
    float a = smoothstep(0.0, 0.7, 1.0 - length(p) - (n - 0.35) * 1.1) * smoothstep(0.0, 0.15, vAge) * (1.0 - smoothstep(0.35, 1.0, vAge)) * 0.30 * clear();
    // the colour of the air it is in, and lit from under while it is low
    vec3 c = fogColor * 0.62 + mix(vec3(0.26, 0.10, 0.03), vec3(0.03, 0.10, 0.26), uBlue) * (1.0 - smoothstep(0.0, 0.35, vAge));
    gl_FragColor = vec4(c * a, a);
  }`;

/* Two sets of materials: a hearth never burns blue, and a camp may. */
const SETS = {};
function materials(where) {
  if (SETS[where]) return SETS[where];
  const blue = { value: 0 };
  const make = (vertexShader, fragmentShader, more = {}, adds = true) => new THREE.ShaderMaterial({
    vertexShader, fragmentShader, transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor,
    blendDst: adds ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTile: { value: tile() }, uTime: CLOCK, uBlue: blue, uLean: { value: where === 'camp' ? 0.45 : 0 }, uAirHaze: AIR.uAirHaze, ...more },
  });
  const coal = make(COAL_VERT, COAL_FRAG);
  coal.side = THREE.FrontSide; coal.polygonOffset = true; coal.polygonOffsetFactor = coal.polygonOffsetUnits = -1;
  return SETS[where] = {
    blue, coal,
    halo: make(FLAME_VERT, HALO_FRAG),
    flame: make(FLAME_VERT, FLAME_FRAG, {}, false),
    spark: make(SPARK_VERT, SPARK_FRAG, { uTall: { value: where === 'camp' ? 3.2 : 1.1 }, uSize: { value: where === 'camp' ? 16 : 9 } }),
    smoke: make(SMOKE_VERT, SMOKE_FRAG, {}, false),
  };
}
/** The fire burns blue, or it does not: every camp there is. */
export function burnBlue(yes) { materials('camp').blue.value = yes ? 1 : 0; }

/* ---------------- the shapes ---------------- */
/* `position` is nothing but zeros, so a pass that draws with a material of
   its own finds no card there to shade. */
function cards(list, reach) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3));
  g.setAttribute('corner', new THREE.Float32BufferAttribute([-1, 0, 1, 0, 1, 1, -1, 1], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('lick', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(c => c.slice(0, 4))), 4));
  g.setAttribute('odd', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(c => c.slice(4, 6))), 2));
  g.instanceCount = list.length;
  return bounded(g, reach);
}
function bounded(g, r) {
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, r * 0.5, 0), r);
  g.boundingBox = new THREE.Box3(new THREE.Vector3(-0.3, 0, -0.3), new THREE.Vector3(0.3, r, 0.3));
  return g;
}

/* Everything burnt is one shape. `grain` says where on the wood a point is,
   in metres, and how hot. */
function heap() {
  const p = [], c = [], grain = [], idx = [];
  const put = (v, col, g) => { p.push(...v); c.push(...col); grain.push(...g); return p.length / 3 - 1; };
  return {
    /* A split log from a to b, thick and uneven, burnt most in the middle. */
    log(a, b, r, rnd, hot) {
      const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), len = D.length(); D.normalize();
      const U = new THREE.Vector3(0, 1, 0).cross(D); if (U.lengthSq() < 1e-4) U.set(1, 0, 0); U.normalize();
      const V = D.clone().cross(U), n = 12, m = 12, o = rnd() * 9, w = [rnd() * TAU, rnd() * TAU, rnd() * TAU], start = p.length / 3, q = new THREE.Vector3();
      for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) {
        const s = i / m, e = j / n * TAU, burnt = Math.sin(Math.min(1, Math.max(0, s)) * Math.PI);
        const k = r * (1 + 0.13 * Math.sin(e * 2 + w[0]) + 0.08 * Math.sin(e * 3 + w[1] + s * 2) + 0.07 * Math.sin(s * 11 + e + w[2]) + 0.05 * Math.sin(s * 23 + e * 4)) * (1 - 0.16 * burnt);
        q.copy(A).addScaledVector(D, s * len).addScaledVector(U, Math.cos(e) * k).addScaledVector(V, Math.sin(e) * k);
        const top = U.y * Math.cos(e) + V.y * Math.sin(e), ash = Math.max(0, top - 0.15) * burnt * (0.5 + 0.5 * Math.sin(s * 17 + e * 3 + o));
        const dark = 0.022 + 0.11 * (1 - burnt) + ash * 0.30;
        put([q.x, q.y, q.z], [dark * 1.08, dark * 0.98, dark * 0.90], [s * len + o, e * r + o, hot * burnt * (0.62 - 0.5 * top)]);
      }
      for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const k = start + i * (n + 1) + j; idx.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1); }
      // the sawn ends are the last of it to burn
      for (const [i, flip] of [[0, 1], [m, 0]]) {
        const ring = start + i * (n + 1), mid = A.clone().addScaledVector(D, i / m * len), h = put(mid.toArray(), [0.24, 0.165, 0.10], [o, o, 0]);
        const rim = []; for (let j = 0; j <= n; j++) rim.push(put(p.slice((ring + j) * 3, (ring + j) * 3 + 3), [0.13, 0.09, 0.06], [o, o + 0.1, 0]));
        for (let j = 0; j < n; j++) flip ? idx.push(h, rim[j + 1], rim[j]) : idx.push(h, rim[j], rim[j + 1]);
      }
    },
    /* A coal: a small block with its corners knocked about. */
    coal(x, y, z, r, rnd, hot) {
      const g = new THREE.IcosahedronGeometry(r, 0), q = g.attributes.position, turn = rnd() * TAU, o = rnd() * 9, seen = {};
      for (let i = 0; i < q.count; i++) {
        const key = [q.getX(i), q.getY(i), q.getZ(i)].map(v => v.toFixed(4)).join(), k = seen[key] || (seen[key] = 0.7 + rnd() * 0.6);
        const a = q.getX(i) * k * 1.25, b = q.getZ(i) * k, h = q.getY(i) * k * 0.75, dark = 0.03 + Math.max(0, h / r) * 0.20;
        idx.push(put([x + a * Math.cos(turn) + b * Math.sin(turn), y + h, z - a * Math.sin(turn) + b * Math.cos(turn)], [dark * 1.05, dark * 0.98, dark * 0.92], [a * 2 + o, b * 2 + h * 2 + o, hot * (0.85 - 0.35 * h / r)]));
      }
      g.dispose();
    },
    /* The ash all this is lying in. */
    ash(rx, rz, high, rnd, skirt) {
      const h = put([0, high, 0], [0.16, 0.15, 0.14], [0, 0, 0.7]), n = 18, rings = [[0.5, 0.75, 0.30], [0.8, 0.35, 0.08], [1, -skirt / high, 0]];
      let last = null;
      for (const [k, y, hot] of rings) {
        const row = [];
        for (let j = 0; j < n; j++) { const a = j / n * TAU, w = k * (0.9 + rnd() * 0.2); row.push(put([Math.cos(a) * rx * w, high * y, Math.sin(a) * rz * w], [0.12 + 0.12 * k, 0.11 + 0.12 * k, 0.10 + 0.12 * k], [Math.cos(a) * w, Math.sin(a) * w, hot])); }
        for (let j = 0; j < n; j++) { const e = (j + 1) % n; last ? idx.push(last[j], last[e], row[j], last[e], row[e], row[j]) : idx.push(h, row[e], row[j]); }
        last = row;
      }
    },
    done() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('grain', new THREE.Float32BufferAttribute(grain, 3));
      g.setIndex(idx); g.computeVertexNormals();
      return g;
    },
  };
}

/** Flames and nothing burnt under them, `tall` metres high: what goes up when
    somebody pours the wrong thing into a hot pan. */
export function makeFlare(tall = 1) {
  const g = new THREE.Group(), M = materials('hearth');
  const add = (o, order) => { o.renderOrder = order; o.castShadow = o.receiveShadow = false; o.userData.noOutline = true; o.frustumCulled = false; g.add(o); };
  add(new THREE.Mesh(cards([[0, 0, tall * 0.9, tall * 1.6, 0, 1]], tall * 2), M.halo), 1);
  add(new THREE.Mesh(cards([[0, -0.05, 0.26, 1, 0.2, 1.3], [-0.08, 0.04, 0.20, 0.85, 0.5, 1.5], [0.09, 0.03, 0.19, 0.78, 0.8, 1.4], [0, 0.08, 0.24, 0.55, 0.35, 1.6]].map(q => [q[0], q[1], q[2] * tall, q[3] * tall * 1.25, q[4], q[5]]), tall * 2), M.flame), 3);
  return g;
}

/** A fire laid and lit. `where` is 'hearth', logs across a pair of irons
    with the wall behind it, 'camp', logs leant together in the open, or
    'forge', a deep bed of coals with hardly a flame.
    `wide` is how far it goes from side to side. What burns is
    `userData.lit`: hide that, and there is a dead fire left. */
export function makeFire(where = 'hearth', wide = 1, seed = 1) {
  const g = new THREE.Group(), rnd = dice(seed + 3), M = materials(where === 'forge' ? 'hearth' : where), camp = where === 'camp', bed = where === 'forge', h = heap(), W = wide / 2;
  const jit = k => (rnd() - 0.5) * 2 * k;
  h.ash(W * 1.15, camp ? W * 1.15 : bed ? 0.52 : 0.30, bed ? 0.10 : 0.07, rnd, camp ? 0.24 : 0.03);        // out of doors its edge goes down into the slope
  for (let i = 0; i < (bed ? 120 : 46); i++) {
    const a = rnd() * TAU, r = Math.sqrt(rnd());
    h.coal(Math.cos(a) * r * W * 0.86, 0.06 + (bed ? 0.06 * (1 - r) : 0) + rnd() * 0.05 * (1 - r) + 0.01, Math.sin(a) * r * (camp ? W * 0.86 : bed ? 0.42 : 0.21), 0.026 + rnd() * 0.032, rnd, 1.15 - r * 0.75);
  }
  if (camp) {
    for (let i = 0; i < 6; i++) {
      const a = (i + jit(0.22)) / 6 * TAU, s = Math.sin(a), c = Math.cos(a), k = W * (0.98 + rnd() * 0.2);
      h.log([s * k, 0.05, c * k], [-s * 0.10 + jit(0.05), 0.42 + rnd() * 0.16, -c * 0.10 + jit(0.05)], 0.065 + rnd() * 0.025, rnd, 1);
    }
  } else if (!bed) {
    h.log([-W * 0.98, 0.21, -0.13 + jit(0.02)], [W * 0.94, 0.20, -0.11], 0.095, rnd, 1);
    h.log([-W * 0.90, 0.19, 0.13], [W * 1.0, 0.21, 0.11 + jit(0.02)], 0.080, rnd, 1);
    h.log([-W * 0.74, 0.33, 0.07], [W * 0.70, 0.37, -0.09], 0.078, rnd, 0.95);
    h.log([W * 0.52, 0.12, 0.25], [-W * 0.12, 0.44, -0.10], 0.050, rnd, 1);
  }
  const burnt = h.done();
  const wood = new THREE.Mesh(burnt, solid(0xffffff, 'wood', { vertexColors: true, roughness: 1 }));
  wood.castShadow = camp; wood.receiveShadow = true; wood.userData.noOutline = true;
  g.add(wood);

  const lit = new THREE.Group(); g.add(lit);
  const add = (o, order) => { o.renderOrder = order; o.castShadow = o.receiveShadow = false; o.userData.noOutline = true; lit.add(o); return o; };
  add(new THREE.Mesh(burnt, M.coal), 2);
  /* A low broad sheet at the back, tongues among the logs, and small ones
     that lick round the front. [x, z, half width, height, own number, pace] */
  const licks = [], tall = camp ? 1.5 : bed ? 0.62 : 1.12;
  for (const [x, z, w, y] of camp
    ? [[0, 0, 0.62, 0.62], [0.02, -0.04, 0.34, 1], [-0.16, 0.08, 0.26, 0.76], [0.17, 0.05, 0.25, 0.70], [0.02, 0.18, 0.22, 0.55], [-0.04, -0.2, 0.24, 0.62]]
    : [[0, -0.17, 0.80, 0.56], [0.04, -0.14, 0.36, 1], [-0.30, -0.10, 0.27, 0.80], [0.34, -0.12, 0.25, 0.72], [-0.12, 0.01, 0.25, 0.74], [0.17, 0.03, 0.22, 0.62], [-0.45, 0.02, 0.16, 0.42], [0.43, 0.0, 0.15, 0.40], [-0.02, 0.22, 0.16, 0.34]])
    licks.push([x * (camp ? 1 : wide), z, w * (camp ? 1 : 0.5 + wide * 0.5), y * tall, rnd(), 0.85 + rnd() * 0.3]);
  const flames = add(new THREE.Mesh(cards(licks, tall * 1.2), M.flame), 3);
  flames.position.y = camp ? 0.10 : 0.12;
  // the light it throws on the air and the soot behind it
  const halo = add(new THREE.Mesh(cards([[0, camp ? 0 : -0.24, wide * (camp ? 1.5 : 0.95), camp ? 2.6 : 1.5, 0, 1]], tall * 1.4), M.halo), 1);
  halo.position.y = camp ? -0.6 : -0.25;

  const n = camp ? 26 : 12, s = new THREE.BufferGeometry();
  s.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
  s.setAttribute('spark', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [rnd(), rnd(), 1.1 + rnd() * 1.5, wide * 0.7]).flat(), 4));
  add(new THREE.Points(bounded(s, camp ? 4 : 1.5), M.spark), 4);
  if (camp) add(new THREE.Mesh(cards(Array.from({ length: 7 }, (_, i) => [jit(0.1), jit(0.1), 0.5 + rnd() * 0.25, 1, (i + rnd() * 0.5) / 7, 1]), 6), M.smoke), 5);
  g.userData = { lit, seed: rnd() * 10 };
  return g;
}
