/* ============================================================
   TERRAIN — a three-level clipmap of chunks around the player,
   plus the sea that fills everything below zero.
   Each level's grid is aligned so the coarser ring always has a
   whole number of chunks to drop out, and every chunk wears a
   skirt so LOD seams never show daylight.
   ============================================================ */

import { heightAt, colorAt, WORLD } from './world.js';
import { surface } from './look.js';

const THREE = window.THREE;

const LEVELS = [
  { size: 96, segs: 40 },
  { size: 192, segs: 32 },
  { size: 384, segs: 26 },
  { size: 768, segs: 20 },
];
const SPAN = 6;        // chunks per side at each level
const SKIRT = 26;      // metres the skirt drops below the edge

function buildChunkGeometry(ox, oz, size, segs) {
  const n = segs + 1;
  const step = size / segs;
  // sample one ring wider than the chunk so edge normals are correct
  const hs = new Float32Array((n + 2) * (n + 2));
  for (let j = -1; j <= n; j++) {
    for (let i = -1; i <= n; i++) {
      hs[(j + 1) * (n + 2) + (i + 1)] = heightAt(ox + i * step, oz + j * step);
    }
  }
  const H = (i, j) => hs[(j + 1) * (n + 2) + (i + 1)];

  const vCount = n * n + segs * 4 * 2;            // grid + four skirt strips
  const pos = new Float32Array(vCount * 3);
  const nor = new Float32Array(vCount * 3);
  const col = new Float32Array(vCount * 3);
  const idx = [];
  const c = new THREE.Color();
  let v = 0;

  const put = (x, y, z, nx, ny, nz, hex) => {
    pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z;
    nor[v * 3] = nx; nor[v * 3 + 1] = ny; nor[v * 3 + 2] = nz;
    c.setHex(hex);
    col[v * 3] = c.r; col[v * 3 + 1] = c.g; col[v * 3 + 2] = c.b;
    return v++;
  };

  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = ox + i * step, z = oz + j * step, y = H(i, j);
      let nx = (H(i - 1, j) - H(i + 1, j)) / (2 * step);
      let nz = (H(i, j - 1) - H(i, j + 1)) / (2 * step);
      const len = Math.hypot(nx, 1, nz);
      nx /= len; nz /= len;
      const ny = 1 / len;
      put(x, y, z, nx, ny, nz, colorAt(x, z, y, 1 - ny));
    }
  }
  for (let j = 0; j < segs; j++) {
    for (let i = 0; i < segs; i++) {
      const a = j * n + i, b = a + 1, d = a + n, e = d + 1;
      idx.push(a, d, b, b, d, e);
    }
  }

  // skirts: duplicate each edge vertex, drop it, and bridge the gap
  const edge = (gi, gj) => gj * n + gi;
  const addSkirt = (cells, flip) => {
    const start = v;
    for (const [gi, gj] of cells) {
      const base = edge(gi, gj);
      put(pos[base * 3], pos[base * 3 + 1] - SKIRT, pos[base * 3 + 2], 0, 1, 0,
        colorAt(pos[base * 3], pos[base * 3 + 2], 0, 0.9));
    }
    for (let k = 0; k < cells.length - 1; k++) {
      const t0 = edge(cells[k][0], cells[k][1]), t1 = edge(cells[k + 1][0], cells[k + 1][1]);
      const b0 = start + k, b1 = start + k + 1;
      if (flip) idx.push(t0, b0, t1, t1, b0, b1);
      else idx.push(t0, t1, b0, t1, b1, b0);
    }
  };
  const north = [], south = [], west = [], east = [];
  for (let i = 0; i < n; i++) { north.push([i, 0]); south.push([i, n - 1]); }
  for (let j = 0; j < n; j++) { west.push([0, j]); east.push([n - 1, j]); }
  addSkirt(north, false); addSkirt(south, true);
  addSkirt(west, true); addSkirt(east, false);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, v * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor.subarray(0, v * 3), 3));
  g.setAttribute('color', new THREE.BufferAttribute(col.subarray(0, v * 3), 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

export class Terrain {
  constructor(scene, toonGradient) {
    this.scene = scene;
    this.chunks = new Map();
    this.queue = [];
    this.material = surface({ vertexColors: true, kind: 'ground' });
    this.group = new THREE.Group();
    scene.add(this.group);
    this.lastCell = null;
  }

  _wanted(px, pz) {
    const want = new Map();
    let holeMinX = Infinity, holeMinZ = Infinity, holeMaxX = -Infinity, holeMaxZ = -Infinity;
    for (let l = 0; l < LEVELS.length; l++) {
      const { size, segs } = LEVELS[l];
      // snap the centre cell to an even index so the coarser ring drops a whole 3x3
      let c0x = Math.floor(px / size); if (c0x & 1) c0x -= 1;
      let c0z = Math.floor(pz / size); if (c0z & 1) c0z -= 1;
      const minX = (c0x - 2) * size, minZ = (c0z - 2) * size;
      for (let j = 0; j < SPAN; j++) {
        for (let i = 0; i < SPAN; i++) {
          const ox = minX + i * size, oz = minZ + j * size;
          if (l > 0 && ox >= holeMinX && ox + size <= holeMaxX && oz >= holeMinZ && oz + size <= holeMaxZ) continue;
          if (Math.hypot(ox + size / 2, oz + size / 2) > WORLD.extent * 0.62) continue;
          want.set(l + ':' + ox + ':' + oz, { l, ox, oz, size, segs });
        }
      }
      holeMinX = minX; holeMinZ = minZ;
      holeMaxX = minX + SPAN * size; holeMaxZ = minZ + SPAN * size;
    }
    return want;
  }

  /** Recompute the chunk set when the player crosses a cell, then build a
      couple per frame so a long run never drops a frame. */
  update(px, pz, budget = 2) {
    const cell = Math.floor(px / 64) + ':' + Math.floor(pz / 64);
    if (cell !== this.lastCell) {
      this.lastCell = cell;
      const want = this._wanted(px, pz);
      for (const [key, mesh] of this.chunks) {
        if (!want.has(key)) {
          this.group.remove(mesh);
          mesh.geometry.dispose();
          this.chunks.delete(key);
        }
      }
      this.queue = [];
      for (const [key, spec] of want) if (!this.chunks.has(key)) this.queue.push([key, spec]);
      // nearest first, so the ground under your feet is never missing
      this.queue.sort((a, b) =>
        Math.hypot(a[1].ox - px, a[1].oz - pz) - Math.hypot(b[1].ox - px, b[1].oz - pz));
    }
    let made = 0;
    while (this.queue.length && made < budget) {
      const [key, spec] = this.queue.shift();
      if (this.chunks.has(key)) continue;
      const geo = buildChunkGeometry(spec.ox, spec.oz, spec.size, spec.segs);
      const m = new THREE.Mesh(geo, this.material);
      m.receiveShadow = true;
      m.castShadow = spec.l === 0;
      this.chunks.set(key, m);
      this.group.add(m);
      made++;
    }
    return this.queue.length;
  }

  /** Throw away every chunk. Used when the land itself changes under us. */
  rebuild() {
    for (const [, mesh] of this.chunks) {
      this.group.remove(mesh);
      mesh.geometry.dispose();
    }
    this.chunks.clear();
    this.queue = [];
    this.lastCell = null;
  }

  /** Build everything the player can see before the first frame is shown. */
  prime(px, pz) {
    this.lastCell = null;
    this.update(px, pz, 0);
    const total = this.queue.length;
    while (this.queue.length) this.update(px, pz, 8);
    return total;
  }
}

/* ============================================================
   Sea — one plane that follows the camera, shaded by depth
   ============================================================ */

const WATER_VERT = `
varying vec3 vWorld;
varying vec2 vUv2;
uniform float uTime;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vUv2 = wp.xz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const WATER_FRAG = `
precision highp float;
varying vec3 vWorld;
varying vec2 vUv2;
uniform sampler2D uHeight;
uniform float uTime, uHalf, uRange, uMinH, uMaxH, uRain, uSea;
uniform vec3 uShallow, uDeep, uFoam, uSunDir, uSunCol, uFogColor, uZenith;
uniform float uFogNear, uFogFar;
uniform vec3 uCam;

/* Four travelling wave trains at different scales and headings. One sine
   reads as corrugated metal; crossing trains at odd angles are what give
   open water its irregular, never-repeating surface. */
vec3 waveNormal(vec2 p, float t, float detail) {
  vec2 d1 = vec2(0.86, 0.51), d2 = vec2(-0.42, 0.91);
  vec2 d3 = vec2(0.71, -0.70), d4 = vec2(-0.94, -0.34);
  float dx = 0.0, dz = 0.0;

  // each term is the analytic derivative of a sine swell, so the normal
  // is exact rather than sampled from neighbours
  float k1 = 0.075, a1 = 0.52;
  float ph1 = dot(p, d1) * k1 + t * 1.15;
  dx += a1 * k1 * cos(ph1) * d1.x;  dz += a1 * k1 * cos(ph1) * d1.y;

  float k2 = 0.118, a2 = 0.34;
  float ph2 = dot(p, d2) * k2 - t * 1.42;
  dx += a2 * k2 * cos(ph2) * d2.x;  dz += a2 * k2 * cos(ph2) * d2.y;

  float k3 = 0.27, a3 = 0.14 * detail;
  float ph3 = dot(p, d3) * k3 + t * 2.3;
  dx += a3 * k3 * cos(ph3) * d3.x;  dz += a3 * k3 * cos(ph3) * d3.y;

  float k4 = 0.62, a4 = 0.055 * detail * detail;
  float ph4 = dot(p, d4) * k4 - t * 3.4;
  dx += a4 * k4 * cos(ph4) * d4.x;  dz += a4 * k4 * cos(ph4) * d4.y;

  return normalize(vec3(-dx * 7.0, 1.0, -dz * 7.0));
}

/* Crest height on its own, for foam. */
float waveCrest(vec2 p, float t) {
  return sin(dot(p, vec2(0.86, 0.51)) * 0.075 + t * 1.15) * 0.52
       + sin(dot(p, vec2(-0.42, 0.91)) * 0.118 - t * 1.42) * 0.34;
}

void main() {
  vec2 uv = (vUv2 + uHalf) / uRange;
  float terrain = mix(uMinH, uMaxH, texture2D(uHeight, uv).r);
  float depth = max(0.0, uSea - terrain);

  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) depth = 60.0;
  /* A hand's breadth, not half a metre. The old threshold was there to
     keep a film of water off damp ground, but it also erased the whole
     shelf this world's sea actually sits on — everything between the
     waterline and half a metre under it rendered as dry land you could
     walk across. The shoreline is crisp enough at this depth. */
  if (depth <= 0.06) discard;

  float t = uTime;
  /* Fine ripples have to fade with distance. Past a few hundred metres
     they are smaller than a pixel, and keeping them turns the sea into a
     shimmering tiled pattern at the horizon. */
  float dist = length(uCam - vWorld);
  float detail = 1.0 - smoothstep(60.0, 300.0, dist);
  vec3 n = waveNormal(vUv2, t, detail);
  n = normalize(mix(vec3(0.0, 1.0, 0.0), n, 0.25 + 0.75 * detail));
  vec3 view = normalize(uCam - vWorld);
  float ndv = clamp(dot(n, view), 0.0, 1.0);

  /* Water reflects almost nothing head-on and almost everything at a
     glancing angle. Schlick with F0 = 0.02 is the real curve, and getting
     it right is most of what makes water look wet rather than painted. */
  float fres = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);

  /* What the surface reflects: the sky it is pointing at. Straight up is
     zenith, near the horizon it washes to the haze colour. */
  vec3 refl = reflect(-view, n);
  vec3 sky = mix(uFogColor, uZenith, clamp(refl.y * 1.3, 0.0, 1.0));

  /* What comes back up through it: light absorbed with distance, red
     first. Beer-Lambert, which is why shallows are green and depth is
     blue rather than one colour lerped to another. */
  vec3 extinction = vec3(0.46, 0.14, 0.085);
  vec3 through = uShallow * exp(-extinction * depth * 1.5);
  through = mix(through, uDeep * 0.35, clamp(depth / 14.0, 0.0, 1.0));

  vec3 col = mix(through, sky, fres);

  /* Sun. A tight specular for the glint plus a wider lobe for the sheen
     that spreads across chop near the horizon. */
  vec3 hv = normalize(uSunDir + view);
  float ndh = max(dot(n, hv), 0.0);
  col += uSunCol * pow(ndh, 420.0) * 3.2 * detail;
  col += uSunCol * pow(ndh, 36.0) * 0.14 * fres;

  /* Foam: where the water is shallow enough to drag, and on the crests
     that are steep enough to break. Soft, so there is no hard band. */
  /* Foam belongs at the tideline, not across the whole shelf. At 2.6 m
     it covered every bit of water this world has and the sea came out
     milk-white. */
  float shore = 1.0 - smoothstep(0.0, 0.9, depth);
  float crest = smoothstep(0.42, 0.78, waveCrest(vUv2, t) * 0.5 + 0.5);
  float lace = smoothstep(0.35, 0.95,
    sin(depth * 2.1 - t * 1.6 + waveCrest(vUv2 * 1.7, t) * 2.0) * 0.5 + 0.5);
  // foam detail also has to go: a shoreline lace pattern read at two
  // kilometres is just a stripe artefact
  float foam = (shore * (0.34 + 0.52 * lace) + shore * crest * 0.3) * mix(0.45, 1.0, detail);
  col = mix(col, uFoam, clamp(foam, 0.0, 0.92));

  // rain stipple
  if (uRain > 0.01) {
    float r = fract(sin(dot(floor(vUv2 * 3.0) + floor(t * 9.0), vec2(12.98, 78.23))) * 43758.5);
    col += vec3(0.1) * step(0.985, r) * uRain;
  }

  // shallow water is see-through; deep water and glancing angles are not
  float alpha = mix(0.58, 0.96, clamp(depth / 6.0, 0.0, 1.0));
  alpha = mix(alpha, 1.0, fres * 0.7);
  alpha = max(alpha, clamp(foam, 0.0, 1.0));

  float d = dist;
  float fogF = clamp((d - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0);
  col = mix(col, uFogColor, fogF);

  gl_FragColor = vec4(col, alpha);
}`;

export class Sea {
  constructor(scene, heightmap) {
    const size = heightmap.size;
    const bytes = new Uint8Array(size * size);
    let minH = Infinity, maxH = -Infinity;
    for (let i = 0; i < heightmap.data.length; i++) {
      minH = Math.min(minH, heightmap.data[i]);
      maxH = Math.max(maxH, heightmap.data[i]);
    }
    for (let i = 0; i < heightmap.data.length; i++) {
      bytes[i] = Math.round(((heightmap.data[i] - minH) / (maxH - minH)) * 255);
    }
    const tex = new THREE.DataTexture(bytes, size, size, THREE.RedFormat);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;

    this.uniforms = {
      uHeight: { value: tex },
      uTime: { value: 0 },
      uHalf: { value: heightmap.half },
      uRange: { value: heightmap.half * 2 },
      uMinH: { value: minH },
      uMaxH: { value: maxH },
      uSea: { value: WORLD.seaLevel },
      uRain: { value: 0 },
      uShallow: { value: new THREE.Color(0x2f7f93) },
      uDeep: { value: new THREE.Color(0x0a2440) },
      uFoam: { value: new THREE.Color(0xeaf6ff) },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uSunCol: { value: new THREE.Color(0xfff4e0) },
      uFogColor: { value: new THREE.Color(0xbcd9f2) },
      uZenith: { value: new THREE.Color(0x3f86d6) },
      uFogNear: { value: 260 },
      uFogFar: { value: 1600 },
      uCam: { value: new THREE.Vector3() },
    };

    const geo = new THREE.PlaneGeometry(3400, 3400, 160, 160);
    geo.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: WATER_VERT,
      fragmentShader: WATER_FRAG,
      transparent: true,
      fog: false,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    scene.add(this.mesh);
  }

  update(dt, camPos, sky, wallTime) {
    this.uniforms.uTime.value = wallTime;
    this.uniforms.uCam.value.copy(camPos);
    this.uniforms.uSunDir.value.copy(sky.uniforms.uSunDir.value);
    this.uniforms.uSunCol.value.copy(sky.uniforms.uSunCol.value);
    this.uniforms.uFogColor.value.copy(sky.fog.color);
    this.uniforms.uZenith.value.copy(sky.uniforms.uZenith.value);
    this.uniforms.uFogNear.value = sky.fog.near;
    this.uniforms.uFogFar.value = sky.fog.far;
    this.uniforms.uRain.value = sky.rain;
    // keep the sheet under the camera, snapped so the waves do not swim
    this.mesh.position.set(Math.round(camPos.x / 8) * 8, WORLD.seaLevel,
      Math.round(camPos.z / 8) * 8);
  }
}

/* A 3-step ramp is what gives everything the painted, banded falloff. */
export function makeToonGradient(steps = 5) {
  const data = new Uint8Array(steps * 4);
  // five bands, weighted so the shadow-to-light step lands mid-form; that
  // edge is what gives a rounded shape its read
  const ramp = [0.43, 0.56, 0.74, 0.89, 1.0];
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const v = Math.round(255 * (ramp[i] !== undefined ? ramp[i] : 0.43 + 0.57 * Math.pow(t, 0.72)));
    data[i * 4] = v; data[i * 4 + 1] = v; data[i * 4 + 2] = v; data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, steps, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}
