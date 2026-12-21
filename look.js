/* ============================================================
   LOOK — one place that decides how everything is shaded.

   Two pipelines share the same geometry:

   'ink'      the banded toon ramp with inverted-hull outlines and a
              fresnel rim. Flat, graphic, readable at any distance.
   'natural'  physically based surfaces lit by an environment probe
              generated from the live sky, with filmic tone mapping,
              soft shadows and no outlines at all.

   Every material in the game is built through surface() so the two can
   be swapped at runtime: each material remembers the request that made
   it, and restyle() walks the scenes replacing them in place.
   ============================================================ */

import { triplanar, setTriCamera } from './textures.js';

const THREE = window.THREE;

let MODE = 'natural';
let GRADIENT = null;
let ENV = null;
let renderer = null;

export const STYLES = ['ink', 'natural'];
export function style() { return MODE; }
export function isInk() { return MODE === 'ink'; }
export function setGradient(g) { GRADIENT = g; }

/* How each class of surface behaves under light. Roughness is doing most
   of the work: it is the difference between wet stone and dry wool. */
const KINDS = {
  default: { roughness: 0.86, metalness: 0.0 },
  rock:    { roughness: 0.95, metalness: 0.0 },
  ground:  { roughness: 0.98, metalness: 0.0 },
  cloth:   { roughness: 0.92, metalness: 0.0 },
  leather: { roughness: 0.74, metalness: 0.0 },
  skin:    { roughness: 0.68, metalness: 0.0 },
  hair:    { roughness: 0.62, metalness: 0.0 },
  wood:    { roughness: 0.80, metalness: 0.0 },
  // leaves and grass are thin: the sky has to reach the shaded side of them
  // or every blade turns into a black spike
  foliage: { roughness: 0.86, metalness: 0.0, env: 0.95 },
  metal:   { roughness: 0.34, metalness: 0.92 },
  chitin:  { roughness: 0.42, metalness: 0.15 },
  brass:   { roughness: 0.40, metalness: 0.80 },
};

/* The rim light is a toon trick — it fakes the bounce that a real
   environment probe gives you for free, so it only runs in ink mode. */
const OUTPUT_CHUNK = parseInt((THREE.REVISION || '160'), 10) >= 154
  ? '#include <opaque_fragment>' : '#include <output_fragment>';

function addRim(mat, strength, power, color) {
  const c = new THREE.Color(color);
  mat.onBeforeCompile = shader => {
    shader.uniforms.uRimC = { value: c };
    shader.uniforms.uRimS = { value: strength };
    shader.uniforms.uRimP = { value: power };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec3 uRimC; uniform float uRimS; uniform float uRimP;`)
      .replace(OUTPUT_CHUNK, `
        {
          float ndv = clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);
          float rim = pow(1.0 - ndv, uRimP) * uRimS;
          outgoingLight += uRimC * rim * (0.35 + 0.65 * diffuseColor.rgb);
        }
        ${OUTPUT_CHUNK}`);
  };
  mat.customProgramCacheKey = () => 'rim' + strength + '_' + power + '_' + color;
  return mat;
}

/* A cheap surface break-up. Without it a procedural world in PBR reads as
   plastic: every face is perfectly smooth, so every highlight is perfect.
   This perturbs the normal with a hash of world position, which is enough
   to make stone look quarried and ground look walked on. */
function addGrain(mat, amount) {
  mat.onBeforeCompile = shader => {
    shader.uniforms.uGrain = { value: amount };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWorldPos;`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWorldPos; uniform float uGrain;
        float lhash(vec3 p) {
          p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }
        float lnoise(vec3 p) {
          vec3 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(lhash(i), lhash(i + vec3(1,0,0)), f.x),
                mix(lhash(i + vec3(0,1,0)), lhash(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(lhash(i + vec3(0,0,1)), lhash(i + vec3(1,0,1)), f.x),
                mix(lhash(i + vec3(0,1,1)), lhash(i + vec3(1,1,1)), f.x), f.y), f.z);
        }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          float e = 0.45;
          vec3 p = vWorldPos * 1.7;
          float n0 = lnoise(p);
          vec3 g = vec3(lnoise(p + vec3(e, 0.0, 0.0)) - n0,
                        lnoise(p + vec3(0.0, e, 0.0)) - n0,
                        lnoise(p + vec3(0.0, 0.0, e)) - n0);
          normal = normalize(normal + g * uGrain);
        }`);
  };
  mat.customProgramCacheKey = () => 'grain' + amount;
  return mat;
}

/* Clouds move whether you are looking at them or not, and their shadows
   crossing a hillside are one of the strongest cues that a landscape is
   real rather than lit by a lamp in a box. */
export const SKYCLOCK = { uTime: { value: 0 }, uCloud: { value: 0.42 } };
export function tickLook(t, cloud, cam) {
  SKYCLOCK.uTime.value = t;
  if (cloud !== undefined) SKYCLOCK.uCloud.value = cloud;
  // the triplanar materials fade their detail by range, so they need
  // to be told where the eye is
  if (cam) setTriCamera(cam.x, cam.y, cam.z);
}

function addCloudShadow(mat) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = shader => {
    if (prev) prev(shader);
    shader.uniforms.uSkyTime = SKYCLOCK.uTime;
    shader.uniforms.uCloudAmt = SKYCLOCK.uCloud;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vCloudPos;`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vCloudPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vCloudPos; uniform float uSkyTime; uniform float uCloudAmt;
        float ch(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float cn(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(ch(i), ch(i + vec2(1,0)), f.x),
                     mix(ch(i + vec2(0,1)), ch(i + vec2(1,1)), f.x), f.y);
        }`)
      .replace('#include <dithering_fragment>', `
        {
          vec2 cp = vCloudPos.xz * 0.0021 + vec2(uSkyTime * 0.0065, uSkyTime * 0.0032);
          float c = cn(cp) * 0.6 + cn(cp * 2.3) * 0.3 + cn(cp * 5.1) * 0.1;
          float shade = smoothstep(0.42, 0.72, c) * uCloudAmt * 0.55;
          gl_FragColor.rgb *= (1.0 - shade);
        }
        #include <dithering_fragment>`);
  };
  const key = mat.customProgramCacheKey;
  mat.customProgramCacheKey = () => 'cloud' + (key ? key.call(mat) : '');
  return mat;
}

/* ============================================================
   The factory
   ============================================================ */
const live = new Set();          // every material we have handed out

/* Every call used to mint a new material, so the world ended up with
   five hundred of them and the renderer spent its frame binding
   programs and re-uploading uniforms — 288 draw calls were costing
   17 ms of submit time, none of it resolution-dependent.

   The triplanar ones are the expensive kind: a dozen uniforms and
   seven textures each. They are also the safe kind to share, because
   nothing mutates a rock at runtime (the things the game does recolour
   — eyes, waystone glows, campfire flames, bomb seams — are all glow
   or default materials). So those get pooled by what was asked for. */
const TRI_CACHE = new Map();

function build(req) {
  const kind = KINDS[req.kind] || KINDS.default;
  const poolable = !req._decorate && (req.kind === 'ground' || req.kind === 'rock');
  let key = null;
  if (poolable) {
    key = MODE + '|' + req.kind + '|' + req.color + '|' + !!req.vertexColors
      + '|' + (req.side ?? '') + '|' + !!req.flatShading + '|' + !!req.transparent
      + '|' + (req.roughness ?? '') + '|' + (req.metalness ?? '')
      + '|' + (req.envIntensity ?? '') + '|' + (req.grain ?? '');
    const hit = TRI_CACHE.get(key);
    if (hit) return hit;
  }
  const common = {};
  if (req.color !== undefined) common.color = req.color;
  if (req.vertexColors) common.vertexColors = true;
  if (req.transparent) { common.transparent = true; common.opacity = req.opacity ?? 1; }
  if (req.side !== undefined) common.side = req.side;
  if (req.flatShading) common.flatShading = true;
  if (req.depthWrite !== undefined) common.depthWrite = req.depthWrite;

  let m;
  if (MODE === 'ink') {
    m = new THREE.MeshToonMaterial({ ...common, gradientMap: GRADIENT });
    if (req.rim !== false) addRim(m, req.rimStrength ?? 0.16, 4.2, req.rimColor ?? 0xcfe6ff);
  } else {
    m = new THREE.MeshStandardMaterial({
      ...common,
      roughness: req.roughness ?? kind.roughness,
      metalness: req.metalness ?? kind.metalness,
      envMap: ENV,
      envMapIntensity: req.envIntensity ?? kind.env ?? (kind.metalness > 0.5 ? 0.85 : 0.40),
    });
    // ground and rock get real generated maps; everything else keeps the
    // analytic grain, which is cheaper than a texture fetch on small objects
    const textured = req.kind === 'ground' || req.kind === 'rock';
    const grain = req.grain ?? (req.kind === 'metal' || req.kind === 'brass' ? 0.12 : 0.18);
    if (!textured && grain > 0) addGrain(m, grain);
    if (textured) triplanar(m, req.kind);
    if (req.kind === 'ground' || req.kind === 'foliage') addCloudShadow(m);
  }
  m.userData.look = req;
  if (req._decorate) req._decorate(m);
  live.add(m);
  if (key) TRI_CACHE.set(key, m);
  return m;
}

/** Build a material. Pass `kind` so the natural pipeline knows what it is. */
export function surface(req = {}) {
  return build(req);
}

/** Shorthand for the common case: one flat colour. */
export function solid(color, kind = 'default', extra = {}) {
  return build({ color, kind, ...extra });
}

/* Materials with an onBeforeCompile of their own (wind sway, skinning
   tricks) come through here: we build the body, the caller decorates it. */
export function surfaceRaw(req, decorate) {
  // the decorator is kept on the request, so a later style switch rebuilds
  // the material with its wind sway or its rim still attached
  return build({ ...req, rim: false, _decorate: decorate });
}

/* ============================================================
   Switching
   ============================================================ */
export function setRenderer(r) { renderer = r; applyRenderer(); }

function applyRenderer() {
  if (!renderer) return;
  if (MODE === 'ink') {
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.type = THREE.PCFShadowMap;
  } else {
    // ACES on a linear-out pipeline milks the whole frame; the grading pass
    // in post does this job with far more control
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }
  renderer.shadowMap.needsUpdate = true;
}

/** Rebuild every live material into the new style and repoint every mesh. */
export function setStyle(mode, roots = []) {
  if (mode !== 'ink' && mode !== 'natural') return;
  if (mode === MODE) return;
  MODE = mode;
  applyRenderer();

  const swap = new Map();
  for (const old of live) {
    if (!old.userData.look) continue;
    swap.set(old, null);
  }
  live.clear();
  TRI_CACHE.clear();          // the pool is keyed on MODE, which just changed
  for (const [old] of swap) swap.set(old, build(old.userData.look));

  for (const root of roots) {
    if (!root) continue;
    root.traverse(o => {
      if (!o.material) return;
      if (Array.isArray(o.material)) {
        o.material = o.material.map(m => swap.get(m) || m);
      } else if (swap.has(o.material)) {
        o.material = swap.get(o.material);
      }
      // the inverted hulls are an ink-only device
      if (o.userData && o.userData.isShell) o.visible = (MODE === 'ink');
    });
  }
  for (const [old] of swap) old.dispose();
  return swap;
}

/** New geometry built after a switch still needs the hulls hidden. */
export function applyHulls(root) {
  if (!root) return;
  root.traverse(o => {
    if (o.userData && o.userData.isShell) o.visible = (MODE === 'ink');
  });
}

/* ============================================================
   The environment probe
   A small sky of its own, prefiltered into a cube. This is what makes
   PBR surfaces sit in the world instead of floating on top of it: the
   sky above lights the top of everything, the ground bounces into the
   underside, and the sun puts a real highlight on metal.
   ============================================================ */
const ENV_VERT = `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const ENV_FRAG = `
varying vec3 vDir;
uniform vec3 uZenith, uHorizon, uGround, uSunCol, uSunDir;
uniform float uNight;
void main() {
  vec3 d = normalize(vDir);
  float up = d.y;
  vec3 sky = mix(uHorizon, uZenith, pow(clamp(up, 0.0, 1.0), 0.62));
  vec3 col = mix(uGround, sky, smoothstep(-0.14, 0.06, up));
  float s = max(0.0, dot(d, normalize(uSunDir)));
  col += uSunCol * pow(s, 420.0) * 9.0 * (1.0 - uNight);
  col += uSunCol * pow(s, 11.0) * 0.26 * (1.0 - uNight);
  gl_FragColor = vec4(col, 1.0);
}`;

let envScene = null, envUniforms = null, pmrem = null, lastEnvKey = '';

export function updateEnv(r, sky, force) {
  if (MODE !== 'natural' || !r || !sky) return;
  const u = sky.uniforms;
  // regenerating a probe is not cheap; only do it when the light has
  // actually moved enough to matter
  const key = [
    Math.round(u.uSunDir.value.x * 12), Math.round(u.uSunDir.value.y * 12),
    Math.round(u.uZenith.value.r * 20), Math.round(u.uNight.value * 8),
    Math.round((u.uRain ? u.uRain.value : 0) * 6),
  ].join(',');
  if (!force && key === lastEnvKey) return;
  lastEnvKey = key;

  if (!envScene) {
    envUniforms = {
      uZenith: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uGround: { value: new THREE.Color(0x3c4430) },
      uSunCol: { value: new THREE.Color() },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uNight: { value: 0 },
    };
    envScene = new THREE.Scene();
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 16),
      new THREE.ShaderMaterial({
        uniforms: envUniforms, vertexShader: ENV_VERT, fragmentShader: ENV_FRAG,
        side: THREE.BackSide, depthWrite: false, fog: false,
      }));
    envScene.add(dome);
  }
  envUniforms.uZenith.value.copy(u.uZenith.value);
  envUniforms.uHorizon.value.copy(u.uHorizon.value);
  envUniforms.uSunCol.value.copy(u.uSunCol.value);
  envUniforms.uSunDir.value.copy(u.uSunDir.value);
  envUniforms.uNight.value = u.uNight.value;

  if (!pmrem) { pmrem = new THREE.PMREMGenerator(r); pmrem.compileEquirectangularShader(); }
  const prev = ENV;
  ENV = pmrem.fromScene(envScene, 0.04).texture;
  for (const m of live) {
    if (m.isMeshStandardMaterial) { m.envMap = ENV; m.needsUpdate = true; }
  }
  if (prev) prev.dispose();
}

export function env() { return ENV; }
