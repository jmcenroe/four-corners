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
import { WORLD } from './world.js';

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

/* `leaves` works the shade out once a corner instead of once a pixel. A
   cloud is hundreds of metres across and a leaf card is not, and a wood is
   drawn over itself many times, so nobody can tell but the graphics chip. */
const CLOUD_GLSL = `
        uniform float uSkyTime; uniform float uCloudAmt;
        float ch(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float cn(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(ch(i), ch(i + vec2(1,0)), f.x),
                     mix(ch(i + vec2(0,1)), ch(i + vec2(1,1)), f.x), f.y);
        }
        float cloudShade(vec2 at) {
          vec2 cp = at * 0.0021 - vec2(uSkyTime * 0.0065, uSkyTime * 0.0032);
          float c = cn(cp) * 0.6 + cn(cp * 2.3) * 0.3 + cn(cp * 5.1) * 0.1;
          return smoothstep(0.42, 0.72, c) * uCloudAmt * 0.55;
        }`;
function addCloudShadow(mat, leaves = false) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = shader => {
    if (prev) prev(shader);
    shader.uniforms.uSkyTime = SKYCLOCK.uTime;
    shader.uniforms.uCloudAmt = SKYCLOCK.uCloud;
    // every tuft and tree is an instance: without its own matrix they would
    // all stand at the origin and darken together
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        ${leaves ? CLOUD_GLSL + ' varying float vCloudShade;' : 'varying vec2 vCloudPos;'}`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        {
          vec4 cloudAt = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            cloudAt = instanceMatrix * cloudAt;
          #endif
          cloudAt = modelMatrix * cloudAt;
          ${leaves ? 'vCloudShade = cloudShade(cloudAt.xz);' : 'vCloudPos = cloudAt.xz;'}
        }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        ${leaves ? 'varying float vCloudShade;' : CLOUD_GLSL + ' varying vec2 vCloudPos;'}`)
      .replace('#include <tonemapping_fragment>', `
        gl_FragColor.rgb *= 1.0 - ${leaves ? 'vCloudShade' : 'cloudShade(vCloudPos)'};
        #include <tonemapping_fragment>`);   // before the haze, which no cloud darkens
  };
  const key = mat.customProgramCacheKey;
  mat.customProgramCacheKey = () => (leaves ? 'cloudleaf' : 'cloud') + (key ? key.call(mat) : '');
  return mat;
}

/* A leaf is lit from both sides. The renderer turns the normal round on
   the back of a card, which made half of every tuft of grass black; and
   light comes through a leaf held up against the sun, which is most of
   what a wood looks like in the morning. */
function addLeafLight(mat) {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey;
  mat.onBeforeCompile = shader => {
    if (prev) prev(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <normal_fragment_begin>',
        'vec3 normal = normalize(vNormal);\n vec3 nonPerturbedNormal = normal;')
      .replace(OUTPUT_CHUNK, `
        #if NUM_DIR_LIGHTS > 0
        {
          float through = pow(max(dot(-normalize(vViewPosition), directionalLights[0].direction), 0.0), 3.0);
          outgoingLight += diffuseColor.rgb * directionalLights[0].color * through * 0.30;
        }
        #endif
        ${OUTPUT_CHUNK}`);
  };
  mat.customProgramCacheKey = () => 'leaf' + (key ? key.call(mat) : '');
}

/* Snow on whatever is out of doors. How much has settled where is a coarse
   map of the whole land from `weather.js`, read a corner at a time. What the
   pixel decides is whether it could have got there: `cover.js` has looked
   down from above, so nothing lies under a roof, a ledge wears it over its
   edge, and it banks up at the foot of a wall. Leaves and grass only ask which
   way they face, being too many to ask more. It goes on last, and in at the
   emissive step, because every other hook has finished with the colour by then. */
const SNOW = {
  uSnowMap: { value: null }, uSnowOut: { value: 0 },
  uCover: { value: null }, uBoughs: { value: null },
  uCoverAt: { value: new THREE.Vector4() },        // its middle, one over its width, how deep it sees
  uCoverTop: { value: 0 },
};
/** For anything else that must not come through a roof. */
export const COVER = { uCover: SNOW.uCover, uCoverAt: SNOW.uCoverAt, uCoverTop: SNOW.uCoverTop };
export const COVER_GLSL = `
        uniform highp sampler2D uCover; uniform vec4 uCoverAt; uniform float uCoverTop;
        // the height of the topmost thing here, or far below when it is not known
        float topAt(vec2 at) {
          vec2 uv = (at - uCoverAt.xy) * uCoverAt.z * vec2(1.0, -1.0) + 0.5;
          if (uCoverAt.w < 1.0 || uv.x < 0.004 || uv.y < 0.004 || uv.x > 0.996 || uv.y > 0.996) return -1e4;
          return uCoverTop - textureLod(uCover, uv, 0.0).r * uCoverAt.w;
        }`;
let snowOut = true;
export function snowOnTheGround(sheet) {
  let t = SNOW.uSnowMap.value;
  if (!t) {
    t = SNOW.uSnowMap.value = new THREE.DataTexture(sheet.bytes, sheet.w, sheet.h, THREE.RedFormat);
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.unpackAlignment = 1;
  }
  t.needsUpdate = true;
  SNOW.any = sheet.any;
  snowOutside(snowOut);
}
export function snowCover(depth, boughs, x, z, wide, top, deep) {
  SNOW.uCover.value = depth; SNOW.uBoughs.value = boughs;
  SNOW.uCoverAt.value.set(x, z, 1 / wide, deep);
  SNOW.uCoverTop.value = top;
}
/** Under the ground there is none, though the rooms down there share the stone. */
export function snowOutside(yes) { snowOut = yes; SNOW.uSnowOut.value = yes && SNOW.any ? 1 : 0; }

function addSnow(mat, { kind, sinks, trodden }) {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey;
  const ground = kind === 'ground' && MODE !== 'ink', leaves = kind === 'foliage';
  mat.onBeforeCompile = shader => {
    if (prev) prev(shader);
    Object.assign(shader.uniforms, { uSnowMap: SNOW.uSnowMap, uSnowOut: SNOW.uSnowOut });
    if (!leaves) Object.assign(shader.uniforms, COVER, { uBoughs: SNOW.uBoughs });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D uSnowMap; uniform float uSnowOut; varying float vSnow;
        ${leaves ? '' : 'varying vec3 vSnowAt, vSnowUp;'}
        float snowOn(vec2 at) {
          return textureLod(uSnowMap, at / vec2(${(WORLD.halfX * 2).toFixed(1)}, ${(WORLD.halfZ * 2).toFixed(1)}) + 0.5, 0.0).r;
        }`)
      // blades stand out of it by what is left of them
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${sinks ? `#ifdef USE_INSTANCING
          if (uSnowOut > 0.0) transformed.y *= 1.0 - 0.62 * snowOn(instanceMatrix[3].xz);
        #endif` : ''}`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vSnow = 0.0;
        ${leaves ? '' : 'vSnowAt = vec3(0.0); vSnowUp = vec3(0.0, 1.0, 0.0);'}
        if (uSnowOut > 0.0) {
          vec4 at = vec4(transformed, 1.0); vec3 out_ = objectNormal;
          #ifdef USE_INSTANCING
            at = instanceMatrix * at; out_ = mat3(instanceMatrix) * out_;
          #endif
          at = modelMatrix * at; out_ = normalize(mat3(modelMatrix) * out_);
          float lies = snowOn(at.xz);
          // it does not come or go everywhere at once
          float lee = sin(at.x * 0.11 + sin(at.z * 0.07) * 2.0) * sin(at.z * 0.13 + sin(at.x * 0.05) * 2.0);
          vSnow = lies * (1.0 + 0.35 * lee * (1.0 - lies))${sinks || !leaves ? '' : ' * smoothstep(-0.25, 0.75, out_.y)'};
          ${leaves ? '' : 'vSnowAt = at.xyz; vSnowUp = out_;'}
        }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vSnow;${leaves ? '' : `
        varying vec3 vSnowAt, vSnowUp; uniform sampler2D uBoughs;
        ${COVER_GLSL}
        float flurry(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          // each corner from its own numbers, or two squares disagree about the one they share
          vec4 x = fract(vec4(i.x, i.x + 1.0, i.x, i.x + 1.0) * 0.1031), y = fract(vec4(i.y, i.y, i.y + 1.0, i.y + 1.0) * 0.1031);
          vec4 k = x * (y + 33.33) + y * (x + 33.33) + x * (x + 33.33);
          vec4 h = fract((x + y + k * 2.0) * (x + k));
          return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
        }`}`)
      .replace('#include <emissivemap_fragment>', leaves ? `
        if (vSnow > 0.004) {
          float lump = dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2));
          float white = smoothstep(0.12, 0.55, vSnow + (lump - 0.35) * 0.5 * (1.0 - vSnow));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.685, 0.715, 0.755) * (0.88 + 0.26 * lump), white * ${sinks ? '0.94' : '0.82'});
        }
        #include <emissivemap_fragment>` : `
        if (vSnow > 0.004) {
          vec3 at = vSnowAt, up = normalize(vSnowUp);
          float fray = flurry(at.xz * 1.7) * 0.6 + flurry(at.xz * 5.3 + at.y * 3.0) * 0.4;
          vec2 wind = vec2(0.91, 0.42);        // as the weather goes
          // it slides off what is steep, sooner on the side the wind comes to
          float lies = vSnow * smoothstep(0.40, 0.70, up.y + 0.10 * dot(up.xz, wind) + (fray - 0.5) * 0.16);
          // and does not get in under things, but blows in a little at the edge
          if (lies > 0.0) {
            vec2 in_ = vec2(fray - 0.5, 0.5 - fray) * 0.7;
            float y = at.y + 0.6;
            lies *= min(1.0, (step(topAt(at.xz + in_ + vec2(0.85, 0.3)), y) + step(topAt(at.xz + in_ + vec2(-0.7, 0.6)), y) + step(topAt(at.xz + in_ - vec2(0.15, 0.9)), y)) * 0.5);
            ${ground ? `vec2 uv = (at.xz - uCoverAt.xy) * uCoverAt.z * vec2(1.0, -1.0) + 0.5;
            vec2 rim = min(uv, 1.0 - uv);
            if (uCoverAt.w > 1.0) lies *= 1.0 - 0.75 * textureLod(uBoughs, uv, 0.0).r * smoothstep(0.0, 0.08, min(rim.x, rim.y));` : ''}
          }
          float heaped = 0.0;
          ${ground || trodden ? '' : `if (up.y < 0.5) {
            float flat_ = max(length(up.xz), 0.001), near = 1.0 - smoothstep(40.0, 56.0, distance(at.xz, uCoverAt.xy));
            vec2 off = up.xz / flat_;
            /* Hanging over the edge of whatever this is the side of. The picture
               is in dots, and a wall runs across them at a slant, so each of
               these asks twice or the edge comes out as battlements. */
            float over = max(topAt(at.xz - off * 0.13), topAt(at.xz - off * 0.30)) - at.y;
            float lip = step(-0.3, over) * (1.0 - smoothstep(0.10, 0.20, over + fray * 0.10)) * step(-0.2, up.y);
            // banked against the foot of it, deeper out of the wind
            float bank = (0.10 + 0.34 * fray) * (0.75 + 0.5 * dot(off, wind)) * vSnow;
            float above = at.y - min(topAt(at.xz + off * 0.32), topAt(at.xz + off * 0.62));
            float foot = step(-0.4, above) * (1.0 - smoothstep(bank * 0.7, bank, above));
            heaped = max(lip, foot) * near * smoothstep(0.35, 0.8, vSnow);
            lies = max(lies, heaped);
          }`}
          float lump = dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2));
          float white = smoothstep(0.12, 0.55, lies + (lump - 0.35) * 0.5 * (1.0 - lies));
          // once it is deep it has filled the joints, and what is under it does not show
          float deep = smoothstep(0.45, 0.95, lies);
          lump = mix(lump, 0.36 + fray * 0.16, deep);
          ${ground || trodden ? 'float walked = smoothstep(0.26, 0.52, flurry(at.xz * 0.23) * 0.65 + fray * 0.35);' : ''}
          ${ground ? `// trodden to slush on the road, and washed off the edge of the sea
          white *= mix(0.25 + 0.6 * walked, 1.0, smoothstep(2.6, 5.4, roadDistance(vTriPos.xz)))
            * smoothstep(${(WORLD.seaLevel + 0.3).toFixed(2)}, ${(WORLD.seaLevel + 1.2).toFixed(2)}, vTriPos.y);` : trodden ? 'white *= 0.38 + 0.56 * walked;' : ''}
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.685, 0.715, 0.755) * (0.88 + 0.26 * lump), white * 0.94);
          normal = normalize(mix(normal, nonPerturbedNormal, white * ${ground ? '0.8' : '(0.35 + 0.5 * deep)'}));
          ${ground || trodden ? '' : 'if (heaped > 0.0) normal = normalize(mix(normal, (viewMatrix * vec4(up.x * 0.6, 0.8, up.z * 0.6, 0.0)).xyz, heaped * white));'}
        }
        #include <emissivemap_fragment>`);
  };
  mat.customProgramCacheKey = () => 'snow' + (ground ? 'g' : leaves ? 'l' : '') + (sinks ? 's' : '') + (trodden ? 't' : '') + (key ? key.call(mat) : '');
}

/* The air between you and a hill. Plain fog is one colour at one depth;
   real haze is thick in the valleys, thin on the tops, and takes the
   sun's colour when you look toward it. It costs a handful of sums per
   pixel and no pass of its own, and it is what puts one ridge behind
   another. */
export const AIR = {
  uAirSun: { value: new THREE.Vector3(0, 1, 0) },
  uAirGlow: { value: new THREE.Color(0, 0, 0) },
  uAirHaze: { value: new THREE.Vector4(1 / 900, 1 / 90, 0.9, 1) },   // per metre, per metre up, floor, most
};
function addAir(mat) {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey;
  mat.onBeforeCompile = shader => {
    if (prev) prev(shader);
    Object.assign(shader.uniforms, AIR);
    shader.vertexShader = shader.vertexShader
      .replace('#include <fog_pars_vertex>', 'varying vec3 vAir;')
      .replace('#include <fog_vertex>', 'vAir = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <fog_pars_fragment>', `
        #ifdef USE_FOG
        varying vec3 vAir; uniform vec3 fogColor; uniform float fogNear, fogFar;
        ${AIR_GLSL}
        #endif`)
      .replace('#include <fog_fragment>', `
        #ifdef USE_FOG
          gl_FragColor.rgb = throughAir(gl_FragColor.rgb, vAir, cameraPosition.y, fogColor, fogNear, fogFar);
        #endif`);
  };
  mat.customProgramCacheKey = () => 'air' + (key ? key.call(mat) : '');
}
export const AIR_GLSL = `
  uniform vec3 uAirSun, uAirGlow; uniform vec4 uAirHaze;
  vec3 throughAir(vec3 c, vec3 ray, float eyeY, vec3 air, float n, float f) {
    float d = length(ray);
    // how thick it lies, averaged along the way from the eye to the thing
    float a = exp(-max(eyeY - uAirHaze.z, 0.0) * uAirHaze.y);
    float b = exp(-max(eyeY + ray.y - uAirHaze.z, 0.0) * uAirHaze.y);
    float veil = 1.0 - exp(-d * uAirHaze.x * (0.22 + 0.39 * (a + b)));
    veil = max(veil * uAirHaze.w, smoothstep(n, f, d));
    float toward = max(dot(ray, uAirSun) / max(d, 0.001), 0.0);
    return mix(c, air + uAirGlow * (toward * toward * 0.35 + pow(toward, 8.0) * 0.65), veil);
  }`;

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
      envMapIntensity: req.envIntensity ?? kind.env ?? (kind.metalness > 0.5 ? 0.85 : 0.48),
    });
    // ground and rock get real generated maps; everything else keeps the
    // analytic grain, which is cheaper than a texture fetch on small objects
    const textured = req.kind === 'ground' || req.kind === 'rock';
    const grain = req.grain ?? (req.kind === 'metal' || req.kind === 'brass' ? 0.12 : 0.18);
    if (!textured && grain > 0) addGrain(m, grain);
    if (textured) triplanar(m, req.kind);
    if (req.kind === 'ground') addCloudShadow(m);
  }
  m.userData.look = req;
  if (req._decorate) req._decorate(m);
  // after the decorator, which replaces the compile hook rather than adding to it
  if (req.kind === 'foliage') {
    if (MODE !== 'ink') addCloudShadow(m, true);
    addLeafLight(m);
  }
  if (['ground', 'rock', 'foliage'].includes(req.kind) || req.outdoors) addSnow(m, req);
  if (MODE !== 'ink') addAir(m);
  live.add(m);
  m.addEventListener('dispose', () => live.delete(m));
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

  if (!pmrem) {
    pmrem = new THREE.PMREMGenerator(r);
    /* It makes a new picture every time, and a new picture has three look
       up every material's program again in the same frame. Painting over the
       old one changes nothing the materials can see. (A private method, but
       the version of three is pinned.) */
    const make = pmrem._allocateTargets;
    let kept = null;
    pmrem._allocateTargets = function () { return kept || (kept = make.call(this)); };
  }
  const was = ENV;
  ENV = pmrem.fromScene(envScene, 0.04).texture;
  if (ENV === was) return;
  for (const m of live) {
    if (m.isMeshStandardMaterial) { m.envMap = ENV; m.needsUpdate = true; }
  }
}

export function env() { return ENV; }
