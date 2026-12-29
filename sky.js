/* ============================================================
   SKY — the half of the screen that sells the place
   A shader dome with a graded gradient, a drifting cloud deck,
   a sun and a crescent moon, stars after dusk, and the lighting
   rig that the whole world is lit by.
   ============================================================ */

import { isInk, AIR, snowOnTheGround, COVER, COVER_GLSL } from './look.js';
import { WORLD } from './world.js';
import { yearAt, seasonOf, coldOf, SEASONS } from './season.js';
import { Lying, systemsAt, fallAt, frontsFrom } from './weather.js';

const THREE = window.THREE;

/* keyframes around a full day: [hour, zenith, horizon, sunCol, lightCol, ambCol, fogMix] */
const DAY = [
  { t: 0.00, zen: 0x070b1a, hor: 0x18233c, sun: 0x9fb4e0, light: 0x6c82b8, amb: 0x26345c, strength: 0.50 },
  { t: 0.19, zen: 0x0d1630, hor: 0x2a3558, sun: 0xb6c3e8, light: 0x7488ba, amb: 0x2b3862, strength: 0.50 },
  { t: 0.235, zen: 0x26406f, hor: 0x8c6a80, sun: 0xff9a5c, light: 0xd98a78, amb: 0x4c5078, strength: 0.46 },
  { t: 0.27, zen: 0x3d68a4, hor: 0xd99a78, sun: 0xffa45c, light: 0xffa35e, amb: 0x66698e, strength: 0.86 },
  { t: 0.31, zen: 0x5a90cc, hor: 0xe6c09c, sun: 0xffcb8c, light: 0xffc68e, amb: 0x7d8cab, strength: 1.10 },
  { t: 0.37, zen: 0x3a86dc, hor: 0xbcd6ee, sun: 0xffeccc, light: 0xffe9cc, amb: 0x9ab6d2, strength: 1.14 },
  { t: 0.50, zen: 0x2f7cd8, hor: 0xaecdec, sun: 0xfff6e2, light: 0xfff2da, amb: 0x9fbbd6, strength: 1.16 },
  { t: 0.66, zen: 0x377cd0, hor: 0xbfd3e8, sun: 0xffecc8, light: 0xffe6c0, amb: 0x8fabc9, strength: 1.12 },
  { t: 0.73, zen: 0x4472b2, hor: 0xe8b88a, sun: 0xffb468, light: 0xffb676, amb: 0x7c7c9c, strength: 1.00 },
  { t: 0.77, zen: 0x32528e, hor: 0xd8805c, sun: 0xff8a48, light: 0xff8c54, amb: 0x666088, strength: 0.74 },
  { t: 0.82, zen: 0x1d2c56, hor: 0x74506e, sun: 0xdd8a7a, light: 0x8c78a4, amb: 0x3c4068, strength: 0.42 },
  { t: 0.90, zen: 0x0a1024, hor: 0x1e2946, sun: 0x9fb4e0, light: 0x6c82b8, amb: 0x283660, strength: 0.50 },
  { t: 1.00, zen: 0x070b1a, hor: 0x18233c, sun: 0x9fb4e0, light: 0x6c82b8, amb: 0x26345c, strength: 0.50 },
];

const VERT = `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_Position.z = gl_Position.w;          // always on the far plane
}`;

const FRAG = `
precision highp float;
varying vec3 vDir;
uniform vec3 uZenith, uHorizon, uSunCol, uSunDir, uMoonDir;
uniform float uTime, uNight, uCloudAmt, uRain;
uniform vec3 uAirSun, uAirGlow;
uniform vec4 uFront[3];
uniform float uWood; uniform vec3 uGloom;

float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }

float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = h21(i), b = h21(i + vec2(1.0, 0.0));
  float c = h21(i + vec2(0.0, 1.0)), d = h21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p){
  float v = 0.0, a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 5; i++) { v += a * vnoise(p); p = m * p; a *= 0.5; }
  return v;
}

void main() {
  vec3 dir = normalize(vDir);
  float up = clamp(dir.y, -1.0, 1.0);

  // graded sky: horizon wash lifting into the zenith
  float grad = pow(clamp(up * 0.5 + 0.5, 0.0, 1.0), 0.72);
  vec3 col = mix(uHorizon, uZenith, smoothstep(0.42, 0.95, grad));
  col = mix(col, uHorizon, pow(1.0 - clamp(up, 0.0, 1.0), 7.0));

  // sun: disc, bloom, and a wide scatter halo
  float sd = dot(dir, uSunDir);
  col += uSunCol * pow(max(sd, 0.0), 420.0) * 7.0;
  col += uSunCol * pow(max(sd, 0.0), 16.0) * 0.26;
  col += uSunCol * pow(max(sd, 0.0), 3.0) * 0.07;

  // moon with a soft crescent bite
  float md = dot(dir, uMoonDir);
  float moon = smoothstep(0.99935, 0.99975, md);
  vec3 offAxis = normalize(uMoonDir + vec3(0.016, 0.009, 0.0));
  moon *= 1.0 - smoothstep(0.99940, 0.99980, dot(dir, offAxis)) * 0.82;
  col += vec3(0.95, 0.95, 0.88) * moon * uNight * 2.2;
  col += vec3(0.5, 0.56, 0.7) * pow(max(md, 0.0), 220.0) * uNight * 0.5;

  // stars, only where the sky is dark and above the horizon
  if (uNight > 0.01 && up > 0.0) {
    vec2 sp = dir.xz / max(abs(dir.y) + 0.22, 0.0001);
    vec2 cell = floor(sp * 58.0);
    float r = h21(cell);
    if (r > 0.9915) {
      vec2 f = fract(sp * 58.0) - 0.5;
      float tw = 0.65 + 0.35 * sin(uTime * 2.2 + r * 90.0);
      float star = smoothstep(0.17, 0.0, length(f)) * tw;
      col += vec3(0.9, 0.93, 1.0) * star * uNight * smoothstep(0.0, 0.35, up);
    }
  }

  // cloud deck, projected onto a plane overhead and pushed by the wind
  if (up > 0.012) {
    vec2 cp = dir.xz / up * 0.0016;
    cp -= vec2(uTime * 0.0032, uTime * 0.0014);     // out of the west, as the weather is
    float d = fbm(cp * 2.2);
    float d2 = fbm(cp * 5.0 + d * 0.7 + 14.0);
    float mask = smoothstep(0.52 - uCloudAmt * 0.33, 0.78, d * 0.68 + d2 * 0.32);
    mask = max(mask, uRain * (0.35 + d * 0.6));
    mask *= smoothstep(0.012, 0.22, up);

    float lit = smoothstep(0.1, 0.8, d2);
    vec3 bright = mix(uSunCol * 1.05, vec3(1.0), 0.35);
    vec3 shade = mix(uHorizon * 0.72, vec3(0.30, 0.33, 0.40), 0.4);
    vec3 cloud = mix(shade, bright, lit);
    cloud = mix(cloud, cloud * 0.55 + vec3(0.06), uRain * 0.8);
    cloud += uSunCol * pow(max(sd, 0.0), 10.0) * 0.5 * mask;
    col = mix(col, cloud, mask * (0.86 + uRain * 0.12));
  }

  // weather that is somewhere else: a dark bank low down, and what falls from it
  if (up < 0.5) {
    vec2 az = dir.xz / max(length(dir.xz), 0.001);
    for (int i = 0; i < 3; i++) {
      float wide = 1.7 * (1.0 - uFront[i].z) + 0.02;
      float in_ = smoothstep(0.0, 1.0, 1.25 - (1.0 - dot(az, uFront[i].xy) + (vnoise(az * 6.0 + up * 4.0) - 0.5) * wide * 0.5) / wide);
      float tall = (0.08 + uFront[i].w * 0.20) * (0.35 + 0.65 * in_) * (0.7 + 0.6 * vnoise(az * 7.0 + float(i) * 3.7));
      col = mix(col, uHorizon * 0.42 + uZenith * 0.10, in_ * uFront[i].w * 0.72 * (1.0 - smoothstep(tall * 0.35, tall * 1.5, up)));
    }
  }

  // a touch of filmic rolloff so the sun does not clip to a flat white disc
  col = col / (col + vec3(0.9)) * 1.9;
  // the same glow the haze on the land carries, so a far ridge melts into it
  float toward = max(dot(dir, uAirSun), 0.0);
  col += uAirGlow * (toward * toward * 0.35 + pow(toward, 8.0) * 0.65) * pow(1.0 - clamp(up, 0.0, 1.0), 4.0);
  // in the Eld there is only more of it, a little darker overhead
  if (uWood > 0.0) {
    float leaf = vnoise(dir.xz / (abs(up) + 0.25) * 9.0) * 0.5 + vnoise(dir.xz / (abs(up) + 0.25) * 23.0) * 0.5;
    col = mix(col, uGloom * mix(1.0, 0.45 + leaf * 0.55, smoothstep(0.02, 0.35, up)), uWood);
  }
  gl_FragColor = vec4(col, 1.0);
}`;

const lerpC = (a, b, t, out) => { out.setHex(a); out.lerp(new THREE.Color(b), t); return out; };

/* Under the natural pipeline the environment probe already supplies the
   sky and bounce light, so the fill lights have to come most of the way
   down or everything flattens into milk. */
function fill() { return isInk() ? 1 : FILL; }
const FILL = 0.46;

export class Sky {
  constructor(scene) {
    this.scene = scene;
    this.time = 0.42;                 // 0..1 across a day; start mid-morning
    this.day = 0;                     // days this file has seen, which is what turns the year
    this.dayLength = 1080;            // seconds of real time per in-game day
    this.rain = 0;
    this.lying = new Lying();
    this.fronts = [0, 1, 2].map(() => new THREE.Vector4(0, 0, 1, 0));
    this.cold = 0;           // how much of the rain is snow where he stands
    this.cloud = 0.42;

    this.uniforms = {
      uZenith: { value: new THREE.Color(0x3f86d6) },
      uHorizon: { value: new THREE.Color(0xbcd9f2) },
      uSunCol: { value: new THREE.Color(0xfff6e2) },
      uSunDir: { value: new THREE.Vector3(0.3, 0.6, 0.4) },
      uMoonDir: { value: new THREE.Vector3(-0.3, -0.6, -0.4) },
      uTime: { value: 0 },
      uNight: { value: 0 },
      uCloudAmt: { value: 0.42 },
      uRain: { value: 0 },
      uFront: { value: this.fronts },
      uAirSun: AIR.uAirSun,
      uAirGlow: AIR.uAirGlow,
      uWood: { value: 0 }, uGloom: { value: new THREE.Color(0, 0, 0) },
    };

    const geo = new THREE.SphereGeometry(1, 40, 24);
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG,
      side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1000;
    scene.add(this.mesh);

    // lighting rig
    this.sun = new THREE.DirectionalLight(0xfff4e0, 1.25);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 320;
    const S = 86;
    Object.assign(this.sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S });
    this.sun.shadow.bias = -0.0009;
    this.sun.shadow.normalBias = 0.45;
    this.shadowExtent = S;
    scene.add(this.sun, this.sun.target);

    this.hemi = new THREE.HemisphereLight(0xbcd9f2, 0x62704a, 0.95);
    scene.add(this.hemi);
    this.amb = new THREE.AmbientLight(0x93b0cf, 0.35);
    scene.add(this.amb);

    this.fog = new THREE.Fog(0xbcd9f2, 240, 1500);
    scene.fog = this.fog;

    this._c1 = new THREE.Color(); this._c2 = new THREE.Color();
    this._c3 = new THREE.Color(); this._c4 = new THREE.Color();
    this._key = DAY[5];
  }

  /* How far from the player the sun actually casts.

     The box is centred on the player and faces the sun, so it covers
     everything behind the camera as well — which is why the shadow pass
     draws roughly three times as many objects as the visible frame does.
     Pulling it in cuts those casters and, because the same map now
     covers less ground, makes the shadows that remain sharper. */
  setShadowExtent(S) {
    if (this.shadowExtent === S) return;
    this.shadowExtent = S;
    const c = this.sun.shadow.camera;
    c.left = -S; c.right = S; c.top = S; c.bottom = -S;
    c.far = Math.max(200, S * 3.8);
    c.updateProjectionMatrix();
  }

  get isNight() { return this.time < 0.27 || this.time > 0.80; }
  get hour() { return this.time * 24; }
  clockText() {
    const h = Math.floor(this.hour), m = Math.floor((this.hour % 1) * 60);
    return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
  }

  setTime(t) { this.time = ((t % 1) + 1) % 1; }
  /** Sleep, or wait, until the next time it is `t`. */
  wakeAt(t) { if (this.time >= t) this.day++; this.setTime(t); }

  /** 0 to 1 from the first day of spring. */
  get year() { return yearAt(this.day, this.time); }
  /** The weather as a word, or null when nothing is falling. */
  get falling() { return this.rain > 0.3 ? (this.cold > 0.5 ? 'SNOW' : 'RAIN') : null; }
  /** How much of a winter it is, 0 to 1. */
  get winter() { return coldOf(this.year); }
  get season() { return SEASONS[seasonOf(this.year)]; }

  update(dt, camPos, wallTime) {
    this.time += dt / this.dayLength;
    if (this.time >= 1) { this.time %= 1; this.day++; }

    // whatever is passing over, eased so that a jump across the map is not a switch
    const t = this.day + this.time, about = systemsAt(t);
    const fall = fallAt(camPos.x, camPos.z, t, about);
    this.rain += (fall - this.rain) * (dt > 0 ? Math.min(1, dt * 0.5) : 1);
    frontsFrom(camPos.x, camPos.z, t, this.fronts, about);
    if (this.lying.update(t)) snowOnTheGround(this.lying);

    // find the surrounding keyframes
    let a = DAY[0], b = DAY[1];
    for (let i = 0; i < DAY.length - 1; i++) {
      if (this.time >= DAY[i].t && this.time <= DAY[i + 1].t) { a = DAY[i]; b = DAY[i + 1]; break; }
    }
    const k = (this.time - a.t) / Math.max(1e-5, b.t - a.t);

    lerpC(a.zen, b.zen, k, this.uniforms.uZenith.value);
    lerpC(a.hor, b.hor, k, this.uniforms.uHorizon.value);
    lerpC(a.sun, b.sun, k, this.uniforms.uSunCol.value);
    // under a system there is no blue left, and the haze has to agree with the sky
    for (const [c, dark] of [[this.uniforms.uZenith.value, 0.86], [this.uniforms.uHorizon.value, 0.80]]) {
      const grey = (c.r * 0.3 + c.g * 0.5 + c.b * 0.2) * dark;
      c.lerp(this._c4.setRGB(grey * 0.96, grey, grey * 1.07), this.rain * 0.85);
    }
    const lightCol = lerpC(a.light, b.light, k, this._c1);
    const ambCol = lerpC(a.amb, b.amb, k, this._c2);
    const strength = a.strength + (b.strength - a.strength) * k;

    // sun arc: up at noon, below the horizon at midnight
    const ang = (this.time - 0.25) * Math.PI * 2;
    const sx = Math.cos(ang) * 0.42, sy = Math.sin(ang), sz = Math.sin(ang * 0.5) * 0.34 + 0.18;
    const sd = this.uniforms.uSunDir.value.set(sx, sy, sz).normalize();
    this.uniforms.uMoonDir.value.set(-sx, -sy, -sz).normalize();
    this.uniforms.uTime.value = wallTime;
    this.uniforms.uCloudAmt.value = this.cloud + this.rain * 0.4;
    this.uniforms.uRain.value = this.rain;

    const night = Math.max(0, Math.min(1, (-sy + 0.12) * 3.2));
    this.uniforms.uNight.value = night;

    // the key light follows whichever body is up
    const lightDir = sy > -0.05 ? sd : this.uniforms.uMoonDir.value;
    const dim = 1 - this.rain * 0.45;
    this.sun.position.set(camPos.x + lightDir.x * 160, camPos.y + Math.abs(lightDir.y) * 160 + 40, camPos.z + lightDir.z * 160);
    this.sun.target.position.copy(camPos);
    this.sun.color.copy(lightCol);
    this.sun.intensity = strength * dim * (isInk() ? 1 : 0.60);

    this.hemi.color.copy(this.uniforms.uHorizon.value);
    this.hemi.groundColor.copy(this._c3.setHex(0x4a5a3a).lerp(this._c4.setHex(0xa9b4c4), this.lying.at(camPos.x, camPos.z))).multiplyScalar(0.5 + strength * 0.4);
    this.hemi.intensity = (0.44 + strength * 0.30) * dim * fill() * (1 + night * (isInk() ? 0 : 2.4));   // the moon's sky is dim but it is all there is
    this.amb.color.copy(ambCol);
    this.amb.intensity = (0.24 + (1 - strength) * 0.22) * fill() * (1 + night * (isInk() ? 0 : 2.4));

    /* The air. It has to come out the colour the sky does at the horizon,
       which is not the horizon colour: the dome rolls its highlights off,
       and unless the haze does the same every ridge has an edge to it. */
    const low = Math.max(0, 1 - Math.abs(sy) / 0.42) * (1 - this.rain);
    const c = this.fog.color.copy(this.uniforms.uHorizon.value);
    for (const k of ['r', 'g', 'b']) c[k] = c[k] / (c[k] + 0.9) * 1.9;
    AIR.uAirSun.value.copy(lightDir);
    AIR.uAirGlow.value.copy(this.uniforms.uSunCol.value).multiplyScalar((0.07 + low * 0.36) * (1 - night * 0.85) * dim);
    // thickest with the sun low, when the cold air is still lying in the valleys
    AIR.uAirHaze.value.set((1 + low * 0.9 + this.rain * 2.2) / 1200, 1 / 70, WORLD.seaLevel, 0.94);
    this.fog.near = 260 - this.rain * 140;
    this.fog.far = 1600 - this.rain * 820;

    this.uniforms.uWood.value = 0;
    this.mesh.position.copy(camPos);
    this.mesh.scale.setScalar(1);
  }

  /** Under the roof of the Eld, 0 to 1. The air goes the green of deep shade and
      closes in, and the dome behind it goes the same, so that the far end of a
      line of trees is trees. Asked every frame, after `update`. */
  inWood(k) {
    if (k < 0.002) return;
    const night = this.uniforms.uNight.value, c = this.uniforms.uGloom.value, day = 1 - night * 0.8;
    c.setRGB(0.205 * day, 0.265 * day, 0.180 * day + night * 0.018);
    this.uniforms.uWood.value = k;
    this.fog.color.lerp(c, k);
    AIR.uAirGlow.value.multiplyScalar(1 - k * 0.85);
    const h = AIR.uAirHaze.value;
    h.x += (1 / 80 - h.x) * k; h.y *= 1 - k; h.w += (1 - h.w) * k;         // as thick up the trunk as at the foot of it
  }
}

/* ---------------- rain ---------------- */
export class Rain {
  constructor(scene) {
    const N = 2600;
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 60;
      pos[i * 3 + 1] = Math.random() * 34;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 60;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    // An untextured point renders as a hard square, which reads as grey specks
    // littered over the landscape. Give each drop a soft vertical streak.
    const cv = document.createElement('canvas');
    cv.width = 16; cv.height = 64;
    const c2 = cv.getContext('2d');
    const grad = c2.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0, 'rgba(210,230,255,0)');
    grad.addColorStop(0.45, 'rgba(225,240,255,0.95)');
    grad.addColorStop(1, 'rgba(210,230,255,0)');
    c2.fillStyle = grad;
    c2.fillRect(6, 0, 4, 64);
    const tex = new THREE.CanvasTexture(cv);
    tex.minFilter = THREE.LinearFilter;

    this.mat = new THREE.PointsMaterial({
      color: 0xcfe2f5, size: 0.9, map: tex, transparent: true, opacity: 0,
      sizeAttenuation: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.N = N;
    scene.add(this.points);
  }
  update(dt, camPos, amount) {
    this.mat.opacity = amount * 0.42;
    this.points.visible = amount > 0.02;
    if (!this.points.visible) return;
    const p = this.points.geometry.attributes.position;
    const arr = p.array;
    for (let i = 0; i < this.N; i++) {
      arr[i * 3 + 1] -= dt * (26 + (i % 7));
      if (arr[i * 3 + 1] < -4) {
        arr[i * 3] = (Math.random() - 0.5) * 60;
        arr[i * 3 + 1] = 32 + Math.random() * 6;
        arr[i * 3 + 2] = (Math.random() - 0.5) * 60;
      }
    }
    p.needsUpdate = true;
    this.points.position.set(camPos.x, camPos.y, camPos.z);
  }
}

/* ---------------- snow ---------------- */
/* Flakes fall slowly enough to be watched, so they cannot ride along with
   the camera as the rain does: each keeps its place in the world, and the
   box round the eye wraps over them. All of it is in the vertex shader, one
   draw and nothing to send but the clock. */
const SNOW_BOX = 26;
export class Snow {
  constructor(scene) {
    const N = 7000, at = new Float32Array(N * 3);
    for (let i = 0; i < at.length; i++) at[i] = Math.random() * SNOW_BOX;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(at, 3));
    this.uniforms = { uTime: { value: 0 }, uEye: { value: new THREE.Vector3() }, uAmount: { value: 0 },
      uTall: { value: 800 }, uLit: { value: new THREE.Color() }, ...COVER };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false,
      vertexShader: `
        uniform float uTime, uAmount, uTall; uniform vec3 uEye;
        varying float vA;
        ${COVER_GLSL}
        void main() {
          float own = fract(position.x * 7.31 + position.z * 3.17), b = ${SNOW_BOX.toFixed(1)};
          vec3 p = position;
          p.y -= uTime * (1.3 + own * 0.9);
          p.xz += uTime * vec2(0.55, 0.35) + vec2(sin(uTime * (0.7 + own) + own * 40.0), cos(uTime * (0.9 - own * 0.4) + own * 25.0)) * 0.35;
          p = mod(p - uEye, b) - b * 0.5;
          float d = length(p);
          vA = step(own, uAmount) * smoothstep(0.7, 2.0, d) * (1.0 - smoothstep(b * 0.36, b * 0.5, d));
          if (topAt(p.xz + uEye.xz) > p.y + uEye.y + 0.2) vA = 0.0;      // there is a roof over it
          vec4 v = viewMatrix * vec4(p + uEye, 1.0);
          gl_Position = projectionMatrix * v;
          gl_PointSize = vA > 0.0 ? clamp(uTall * projectionMatrix[1][1] * (0.034 + own * 0.030) / -v.z, 1.6, 26.0) : 0.0;
        }`,
      fragmentShader: `
        uniform vec3 uLit; varying float vA;
        void main() {
          float a = smoothstep(0.5, 0.18, length(gl_PointCoord - 0.5)) * vA * 0.9;
          if (a < 0.01) discard;
          gl_FragColor = vec4(uLit, a);
        }`,
    });
    this.points = new THREE.Points(g, mat);
    this.points.frustumCulled = false;
    this.points.visible = false;
    this.points.onBeforeRender = r => {
      const to = r.getRenderTarget();
      this.uniforms.uTall.value = (to ? to.height : r.domElement.height) * 0.5;
    };
    scene.add(this.points);
  }
  /** `amount` 0 to 1, `night` 0 to 1. */
  update(dt, camPos, amount, night) {
    this.points.visible = amount > 0.02;
    this.uniforms.uTime.value = (this.uniforms.uTime.value + dt) % 3600;
    if (!this.points.visible) return;
    this.uniforms.uAmount.value = amount;
    this.uniforms.uEye.value.copy(camPos);
    this.uniforms.uLit.value.setRGB(0.97 - night * 0.55, 0.98 - night * 0.50, 1 - night * 0.36);
  }
}
