/* ============================================================
   SKY — the half of the screen that sells the place
   A shader dome with a graded gradient, a drifting cloud deck,
   a sun and a crescent moon, stars after dusk, and the lighting
   rig that the whole world is lit by.
   ============================================================ */

import { isInk } from './look.js';

const THREE = window.THREE;

/* keyframes around a full day: [hour, zenith, horizon, sunCol, lightCol, ambCol, fogMix] */
const DAY = [
  { t: 0.00, zen: 0x05070f, hor: 0x121a2e, sun: 0x9fb4e0, light: 0x5d6f9e, amb: 0x1b2340, strength: 0.22 },
  { t: 0.20, zen: 0x101a33, hor: 0x2b3352, sun: 0xb6c3e8, light: 0x6b7ca8, amb: 0x222c4a, strength: 0.28 },
  { t: 0.26, zen: 0x2e4a78, hor: 0xd98a5c, sun: 0xffb070, light: 0xffa868, amb: 0x4a4668, strength: 0.70 },
  { t: 0.31, zen: 0x6ea0d8, hor: 0xf0c08c, sun: 0xffd9a0, light: 0xffd2a4, amb: 0x7d8cab, strength: 1.05 },
  { t: 0.37, zen: 0x4a90dc, hor: 0xcfe3f4, sun: 0xfff2dc, light: 0xffeeda, amb: 0x9ab6d2, strength: 1.06 },
  { t: 0.50, zen: 0x3f86d6, hor: 0xc8e0f4, sun: 0xfff6e2, light: 0xfff4e0, amb: 0x9fbbd6, strength: 1.12 },
  { t: 0.70, zen: 0x4a8cd2, hor: 0xcfdff0, sun: 0xfff0d6, light: 0xffeccd, amb: 0x8fabc9, strength: 1.04 },
  { t: 0.78, zen: 0x3d6aa8, hor: 0xf0a868, sun: 0xffb878, light: 0xffab6c, amb: 0x6c6a8c, strength: 0.80 },
  { t: 0.84, zen: 0x1d2c52, hor: 0x9a5a62, sun: 0xdd8a7a, light: 0xa5708a, amb: 0x37365c, strength: 0.42 },
  { t: 0.92, zen: 0x080c1a, hor: 0x1a2138, sun: 0x9fb4e0, light: 0x60729f, amb: 0x1d2544, strength: 0.24 },
  { t: 1.00, zen: 0x05070f, hor: 0x121a2e, sun: 0x9fb4e0, light: 0x5d6f9e, amb: 0x1b2340, strength: 0.22 },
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
    cp += vec2(uTime * 0.0032, uTime * 0.0014);
    float d = fbm(cp * 2.2);
    float d2 = fbm(cp * 5.0 + d * 0.7 + 14.0);
    float mask = smoothstep(0.52 - uCloudAmt * 0.33, 0.78, d * 0.68 + d2 * 0.32);
    mask *= smoothstep(0.012, 0.22, up);

    float lit = smoothstep(0.1, 0.8, d2);
    vec3 bright = mix(uSunCol * 1.05, vec3(1.0), 0.35);
    vec3 shade = mix(uHorizon * 0.72, vec3(0.30, 0.33, 0.40), 0.4);
    vec3 cloud = mix(shade, bright, lit);
    cloud = mix(cloud, cloud * 0.55 + vec3(0.06), uRain * 0.8);
    cloud += uSunCol * pow(max(sd, 0.0), 10.0) * 0.5 * mask;
    col = mix(col, cloud, mask * (0.86 + uRain * 0.12));
  }

  // a touch of filmic rolloff so the sun does not clip to a flat white disc
  col = col / (col + vec3(0.9)) * 1.9;
  gl_FragColor = vec4(col, 1.0);
}`;

const lerpC = (a, b, t, out) => { out.setHex(a); out.lerp(new THREE.Color(b), t); return out; };

/* Under the natural pipeline the environment probe already supplies the
   sky and bounce light, so the fill lights have to come most of the way
   down or everything flattens into milk. */
function fill() { return isInk() ? 1 : 0.22; }

export class Sky {
  constructor(scene) {
    this.scene = scene;
    this.time = 0.42;                 // 0..1 across a day; start mid-morning
    this.dayLength = 1080;            // seconds of real time per in-game day
    this.rain = 0;
    this.rainTarget = 0;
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
    this._key = DAY[4];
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

  update(dt, camPos, wallTime) {
    this.time = (this.time + dt / this.dayLength) % 1;

    // weather drifts in and out over tens of minutes
    if (Math.random() < dt * 0.004) this.rainTarget = Math.random() < 0.34 ? 0.8 + Math.random() * 0.2 : 0;
    this.rain += (this.rainTarget - this.rain) * Math.min(1, dt * 0.12);

    // find the surrounding keyframes
    let a = DAY[0], b = DAY[1];
    for (let i = 0; i < DAY.length - 1; i++) {
      if (this.time >= DAY[i].t && this.time <= DAY[i + 1].t) { a = DAY[i]; b = DAY[i + 1]; break; }
    }
    const k = (this.time - a.t) / Math.max(1e-5, b.t - a.t);

    lerpC(a.zen, b.zen, k, this.uniforms.uZenith.value);
    lerpC(a.hor, b.hor, k, this.uniforms.uHorizon.value);
    lerpC(a.sun, b.sun, k, this.uniforms.uSunCol.value);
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
    this.sun.intensity = strength * dim * (isInk() ? 1 : 0.72);

    this.hemi.color.copy(this.uniforms.uHorizon.value);
    this.hemi.groundColor.copy(this._c3.setHex(0x4a5a3a)).multiplyScalar(0.5 + strength * 0.4);
    this.hemi.intensity = (0.44 + strength * 0.30) * dim * fill();
    this.amb.color.copy(ambCol);
    this.amb.intensity = (0.24 + (1 - strength) * 0.22) * fill();

    // fog takes the horizon colour, so distance reads as air rather than haze
    this.fog.color.copy(this.uniforms.uHorizon.value).lerp(this._c4.setHex(0xffffff), 0.06);
    this.fog.near = 260 - this.rain * 140;
    this.fog.far = 1600 - this.rain * 820;

    this.mesh.position.copy(camPos);
    this.mesh.scale.setScalar(1);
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
