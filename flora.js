/* ============================================================
   FLORA — grass that leans with the wind, trees, rocks
   Everything is scattered deterministically per cell and cached,
   so walking back somewhere finds the same meadow you left.
   ============================================================ */

import { heightAt, slopeAt, biomeAt, BIOME, hash2, treeDensity, grassDensity, roadDist, townDist, ROAD } from './world.js';
import { surfaceRaw, surface } from './look.js';

const THREE = window.THREE;

/** Deterministic noise, so a species always grows the same way. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- geometry helpers ---------- */
function toNonIndexed(g) { return g.index ? g.toNonIndexed() : g; }

function paint(g, hex) {
  const n = g.attributes.position.count;
  const c = new THREE.Color(hex);
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

function mergeGeos(list) {
  const geos = list.map(toNonIndexed);
  let total = 0;
  for (const g of geos) total += g.attributes.position.count;
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const col = new Float32Array(total * 3);
  let o = 0;
  for (const g of geos) {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.color) col.set(g.attributes.color.array, o * 3);
    else col.fill(1, o * 3, (o + n) * 3);
    o += n;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

/* ---------- wind, injected into whatever material is passed ---------- */
export const windUniforms = {
  uTime: { value: 0 },
  uWind: { value: new THREE.Vector2(0.78, 0.52) },
  uGust: { value: 0.0 },
};

function addWind(material, { pivot = 0.0, amount = 0.16, height = 1.0, sharpness = 1.6 } = {}) {
  material.onBeforeCompile = shader => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.uniforms.uWind = windUniforms.uWind;
    shader.uniforms.uGust = windUniforms.uGust;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uTime; uniform vec2 uWind; uniform float uGust;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          #ifdef USE_INSTANCING
            vec3 iPos = instanceMatrix[3].xyz;
          #else
            vec3 iPos = vec3(0.0);
          #endif
          float up = max(transformed.y - ${pivot.toFixed(3)}, 0.0) / ${height.toFixed(3)};
          float w = pow(clamp(up, 0.0, 1.0), ${sharpness.toFixed(2)});
          float phase = iPos.x * 0.23 + iPos.z * 0.19;
          float wave = sin(uTime * 1.9 + phase) * 0.6 + sin(uTime * 3.3 + phase * 1.7) * 0.25;
          float roll = sin((iPos.x + iPos.z) * 0.015 - uTime * 0.55) * 0.5 + 0.5;
          float amp = ${amount.toFixed(3)} * (0.45 + roll * 0.75 + uGust);
          transformed.xz += uWind * (wave * amp * w);
          transformed.y -= w * abs(wave) * amp * 0.22;
        }`);
  };
  material.customProgramCacheKey = () => 'wind' + pivot + amount + height + sharpness;
  return material;
}

/* ============================================================
   Scatter — a cached, cell-based instancer
   ============================================================ */
/* Scatter — a cached, cell-based instancer, bucketed into sectors.

   One giant InstancedMesh for everything in range is the obvious way to
   do this and the wrong one: the GPU then draws every blade of grass
   behind the camera as well as in front of it, because a mesh centred on
   the player is never outside the frustum. Splitting the same instances
   into fixed sector tiles, each with an honest bounding sphere, lets the
   renderer throw away most of them before they cost anything. */
class Scatter {
  constructor(scene, geometry, material, opts) {
    const {
      cell, radius, minRadius = 0, max, perCell, place,
      sector = 48, perSector = 1024, tall = 3,
    } = opts;
    this.scene = scene;
    this.geometry = geometry;
    this.material = material;
    this.cell = cell; this.radius = radius; this.minRadius = minRadius;
    this.max = max; this.perCell = perCell; this.place = place;
    this.sector = sector; this.perSector = perSector; this.tall = tall;
    this.cache = new Map();
    this.pending = [];
    this.live = new Map();      // sector key -> InstancedMesh in the scene
    this.pool = [];             // meshes waiting to be used again
    this.castShadow = false;
    this.receiveShadow = false;
    this.lastKey = null;
    this.items = [];            // flat list, for collision queries
    this._m = new THREE.Matrix4();
    this._bucket = new Map();
  }

  setShadows(cast, receive) {
    this.castShadow = cast; this.receiveShadow = receive;
    for (const m of this.live.values()) { m.castShadow = cast; m.receiveShadow = receive; }
    for (const m of this.pool) { m.castShadow = cast; m.receiveShadow = receive; }
  }

  _take() {
    const m = this.pool.pop();
    if (m) return m;
    const mesh = new THREE.InstancedMesh(this.geometry, this.material, this.perSector);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.perSector * 3), 3);
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow = this.castShadow;
    mesh.receiveShadow = this.receiveShadow;
    // the bounding sphere is set per sector below; without this three would
    // recompute it from instance 0 and cull the tile at the wrong moment
    mesh.frustumCulled = true;
    return mesh;
  }

  _cellData(cx, cz) {
    const key = cx + ':' + cz;
    let d = this.cache.get(key);
    if (d) return d;
    d = this.perCell(cx, cz, this.cell);
    this.cache.set(key, d);
    if (this.cache.size > 4000) {
      const it = this.cache.keys();
      for (let i = 0; i < 400; i++) { const k = it.next().value; this.cache.delete(k); }
    }
    return d;
  }

  update(px, pz, budget = 24) {
    const c = this.cell;
    const k = Math.floor(px / c) + ':' + Math.floor(pz / c);
    const moved = k !== this.lastKey;
    if (!moved && !this.pending.length) return;
    this.lastKey = k;

    const r = Math.ceil(this.radius / c);
    const c0x = Math.floor(px / c), c0z = Math.floor(pz / c);
    const S = this.sector;
    const bucket = this._bucket;
    bucket.clear();
    const flat = [];
    let generated = 0, total = 0;

    for (let j = -r; j <= r; j++) {
      for (let i = -r; i <= r; i++) {
        const cx = c0x + i, cz = c0z + j;
        const dist = Math.hypot((cx + 0.5) * c - px, (cz + 0.5) * c - pz);
        if (dist > this.radius || dist < this.minRadius) continue;
        const key = cx + ':' + cz;
        if (!this.cache.has(key)) {
          if (generated >= budget) continue;        // finish next frame
          generated++;
        }
        for (const it of this._cellData(cx, cz)) {
          if (total >= this.max) break;
          // an item belongs to the sector it stands in, not the cell
          const sk = Math.floor(it.x / S) + ':' + Math.floor(it.z / S);
          let list = bucket.get(sk);
          if (!list) { list = []; bucket.set(sk, list); }
          if (list.length >= this.perSector) continue;
          list.push(it);
          flat.push(it);
          total++;
        }
      }
    }
    this.pending = generated >= budget ? [1] : [];
    this.items = flat;

    // retire sectors that have left the ring
    for (const [sk, mesh] of this.live) {
      if (bucket.has(sk)) continue;
      this.scene.remove(mesh);
      mesh.count = 0;
      this.live.delete(sk);
      this.pool.push(mesh);
    }

    for (const [sk, list] of bucket) {
      let mesh = this.live.get(sk);
      if (!mesh) {
        mesh = this._take();
        this.live.set(sk, mesh);
        this.scene.add(mesh);
      }
      const mArr = mesh.instanceMatrix.array;
      const cArr = mesh.instanceColor.array;
      let lo = Infinity, hi = -Infinity;
      for (let i = 0; i < list.length; i++) {
        const it = list[i];
        this.place(this._m, it);
        this._m.toArray(mArr, i * 16);
        cArr[i * 3] = it.r; cArr[i * 3 + 1] = it.g; cArr[i * 3 + 2] = it.b;
        if (it.y < lo) lo = it.y;
        if (it.y > hi) hi = it.y;
      }
      mesh.count = list.length;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;

      // a sphere that actually contains the tile, so culling is correct
      const [sx, sz] = sk.split(':').map(Number);
      const cxw = (sx + 0.5) * S, czw = (sz + 0.5) * S;
      const cy = (lo + hi) * 0.5 + this.tall * 0.5;
      const rad = Math.hypot(S * 0.5, S * 0.5) + (hi - lo) * 0.5 + this.tall;
      if (!mesh.boundingSphere) mesh.boundingSphere = new THREE.Sphere();
      mesh.boundingSphere.center.set(cxw, cy, czw);
      mesh.boundingSphere.radius = rad;
      // InstancedMesh culls against geometry.boundingSphere transformed by the
      // object matrix, so give the instance set its own and keep it there
      if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
      mesh.position.set(0, 0, 0);
      mesh.updateMatrixWorld();
      mesh.computeBoundingSphere = () => {};
      mesh.boundingSphere.radius = rad;
    }
  }
}

/* ============================================================
   Grass
   ============================================================ */
/* A tuft, not a blade. Real grass grows in clumps of thin, curved,
   unequal blades, and that irregularity is most of what the eye reads
   as grass rather than as triangles stuck in the ground. Each blade
   tapers to a point, bends further the taller it is, and runs from a
   dark base to a sun-bleached tip. */
function tuftGeometry(blades = 7) {
  const pos = [], nor = [], col = [];
  const dark = new THREE.Color(0x3c5c28);
  const mid = new THREE.Color(0x6f9a3e);
  const light = new THREE.Color(0xbcd071);
  const tmp = new THREE.Color();
  const rnd = rng(0x9e3b);

  const push = (x, y, z, t, nx, ny, nz) => {
    pos.push(x, y, z);
    nor.push(nx, ny, nz);
    tmp.copy(t < 0.5 ? dark : mid).lerp(t < 0.5 ? mid : light, (t % 0.5) * 2);
    col.push(tmp.r, tmp.g, tmp.b);
  };

  for (let b = 0; b < blades; b++) {
    const a = rnd() * Math.PI * 2;
    const lean = 0.18 + rnd() * 0.5;                 // how far it falls over
    const h = 0.26 + rnd() * 0.34;
    const w = 0.012 + rnd() * 0.010;
    const ox = Math.cos(a) * rnd() * 0.09;
    const oz = Math.sin(a) * rnd() * 0.09;
    const dx = Math.cos(a), dz = Math.sin(a);
    const segs = 4;
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs, t1 = (i + 1) / segs;
      const y0 = h * t0, y1 = h * t1;
      // the bend accelerates toward the tip
      const b0 = lean * h * t0 * t0, b1 = lean * h * t1 * t1;
      const w0 = w * (1 - t0 * 0.95), w1 = w * (1 - t1 * 0.95);
      // a blade faces the way it leans
      const nx = -dz * 0.3, ny = 0.72, nz = dx * 0.3;
      const px0 = ox + dx * b0, pz0 = oz + dz * b0;
      const px1 = ox + dx * b1, pz1 = oz + dz * b1;
      const sx = -dz, sz = dx;
      if (i === segs - 1) {
        push(px0 - sx * w0, y0, pz0 - sz * w0, t0, nx, ny, nz);
        push(px0 + sx * w0, y0, pz0 + sz * w0, t0, nx, ny, nz);
        push(px1, y1, pz1, 1, nx, ny, nz);
      } else {
        push(px0 - sx * w0, y0, pz0 - sz * w0, t0, nx, ny, nz);
        push(px0 + sx * w0, y0, pz0 + sz * w0, t0, nx, ny, nz);
        push(px1 - sx * w1, y1, pz1 - sz * w1, t1, nx, ny, nz);
        push(px0 + sx * w0, y0, pz0 + sz * w0, t0, nx, ny, nz);
        push(px1 + sx * w1, y1, pz1 + sz * w1, t1, nx, ny, nz);
        push(px1 - sx * w1, y1, pz1 - sz * w1, t1, nx, ny, nz);
      }
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/* Grass takes its base colour from the country it grows in. */
const GRASS_TINT = {
  [BIOME.FIELD]: 0x9cc45c, [BIOME.FOREST]: 0x7fae4e, [BIOME.MARSH]: 0x87b85a,
  [BIOME.HIGHLAND]: 0x9aa062, [BIOME.BEACH]: 0xc2bd7a, [BIOME.SNOW]: 0xcfe0e4,
  [BIOME.DESERT]: 0xcbb878, [BIOME.OCEAN]: 0x8fae5c, [BIOME.VOLCANO]: 0x8a6a4a,
};

export function makeGrass(scene, gradient) {
  const mat = surfaceRaw({ vertexColors: true, kind: 'foliage', side: THREE.DoubleSide, grain: 0 },
    m => addWind(m, { amount: 0.3, height: 0.5, sharpness: 1.7 }));

  const tint = new THREE.Color();
  /* Two bands of the same grass. Close in you get the full seven-blade
     tuft; past thirty metres a blade is under a pixel wide, so the far
     band uses three and nobody can tell. */
  const band = (geo, minRadius, radius, per, max, cell) => new Scatter(scene, geo, mat, {
    cell, radius, minRadius, max, sector: 24, perSector: 1400, tall: 1.0,
    perCell(cx, cz, c) {
      const bx = cx * c, bz = cz * c;
      const h0 = heightAt(bx + c / 2, bz + c / 2);
      if (h0 < 0.9 || h0 > 180) return [];
      const b = biomeAt(bx + c / 2, bz + c / 2, h0, 0);
      const d = grassDensity(bx, bz, h0, b);
      if (d <= 0) return [];
      const n = Math.round(d * per);
      const out = [];
      for (let i = 0; i < n; i++) {
        const x = bx + hash2(cx * 97 + i, cz * 31, 3) * c;
        const z = bz + hash2(cx * 13, cz * 71 + i, 5) * c;
        const h = heightAt(x, z);
        if (h < 0.8) continue;
        if (roadDist(x, z) < 6.0) continue;      // the road is walked bare
        if (townDist(x, z) < 4) continue;        // nor does grass grow in a street
        const s = slopeAt(x, z, 2.0);
        if (s.steep > 0.56) continue;
        tint.setHex(GRASS_TINT[b] ?? 0x9cc45c);
        const v = 0.82 + hash2(cx + i, cz - i, 9) * 0.36;
        out.push({
          x, y: h - 0.04, z,
          rot: hash2(cx - i, cz + i, 17) * Math.PI * 2,
          scale: 0.8 + hash2(cx * 3 + i, cz * 5, 19) * 0.75,
          r: tint.r * v, g: tint.g * v, b: tint.b * v,
        });
      }
      return out;
    },
    place(m, it) {
      m.makeRotationY(it.rot);
      m.scale(new THREE.Vector3(it.scale, it.scale, it.scale));
      m.setPosition(it.x, it.y, it.z);
    },
  });

  const near = band(tuftGeometry(4), 0, 20, 5, 4200, 2.4);
  const far = band(tuftGeometry(2), 20, 44, 3, 3600, 3.6);
  return {
    bands: [near, far],
    update(px, pz, budget) { near.update(px, pz, budget); far.update(px, pz, budget); },
  };
}

/* ============================================================
   Trees — grown, not assembled

   A cone on a cylinder reads as a tree the way a stick figure reads
   as a person. These are grown instead: a trunk that leans and
   tapers, limbs that split off it at diminishing angles and
   thicknesses, twigs off those, and foliage hung where the twigs
   end. The silhouette comes out irregular, which is the whole point
   — no two branches leave at the same angle, and the gaps between
   them are what make it read as a tree at any distance.
   ============================================================ */

/* One limb: a tapered tube swept along a curving axis. Branches bend
   as they rise — a straight limb is the other thing that gives away a
   generated tree. */
function limbGeo(len, r0, r1, sides, bend, segs = 4) {
  const pos = [], idx = [];
  let px = 0, py = 0, pz = 0;
  let ax = bend.x, ay = 1, az = bend.z;
  for (let s = 0; s <= segs; s++) {
    const t = s / segs;
    const r = r0 + (r1 - r0) * t;
    // the axis curves a little more with every segment
    const cx = ax * t * t, cz = az * t * t;
    const dirLen = Math.hypot(cx, 1, cz);
    const ux = cx / dirLen, uy = 1 / dirLen, uz = cz / dirLen;
    // a frame square to the axis
    let sx = -uz, sy = 0, sz = ux;
    const sl = Math.hypot(sx, sz) || 1;
    sx /= sl; sz /= sl;
    const tx = uy * sz - uz * sy, ty = uz * sx - ux * sz, tz = ux * sy - uy * sx;
    const bx = px + cx * len * 0.5, by = py + t * len, bz = pz + cz * len * 0.5;
    for (let k = 0; k < sides; k++) {
      const a = k / sides * Math.PI * 2;
      const ca = Math.cos(a) * r, sa = Math.sin(a) * r;
      pos.push(bx + sx * ca + tx * sa, by + sy * ca + ty * sa, bz + sz * ca + tz * sa);
    }
    if (s > 0) {
      const b0 = (s - 1) * sides, b1 = s * sides;
      for (let k = 0; k < sides; k++) {
        const n = (k + 1) % sides;
        idx.push(b0 + k, b1 + k, b0 + n, b0 + n, b1 + k, b1 + n);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // where the limb ends, so the caller can hang the next one off it
  const tipX = ax * len * 0.5, tipZ = az * len * 0.5;
  g.userData.tip = [tipX, len, tipZ];
  g.userData.dir = [ax, 1, az];
  return g;
}

/** Hang a limb and everything that grows out of it into `parts`. */
function grow(parts, cfg, rnd, depth, origin, lean, len, rad) {
  const bend = { x: lean.x + (rnd() - 0.5) * cfg.wander, z: lean.z + (rnd() - 0.5) * cfg.wander };
  const sides = depth === 0 ? 6 : depth === 1 ? 5 : 4;
  const g = limbGeo(len, rad, rad * cfg.taper, sides, bend, depth === 0 ? 4 : 2);
  g.translate(origin[0], origin[1], origin[2]);
  parts.push(paint(g, depth === 0 ? cfg.bark : cfg.barkThin));

  const tip = [
    origin[0] + g.userData.tip[0],
    origin[1] + g.userData.tip[1],
    origin[2] + g.userData.tip[2],
  ];

  if (depth >= cfg.depth) {
    if (cfg.leaf) cfg.leaf(parts, tip, rnd, len);
    return;
  }

  // leaves also sit along the upper limbs, not only at the very ends
  if (cfg.leaf && depth >= cfg.depth - 2 && rnd() < 0.55) cfg.leaf(parts, tip, rnd, len * 0.75);

  const n = 2 + (rnd() < cfg.trident ? 1 : 0);
  const spin = rnd() * Math.PI * 2;
  for (let i = 0; i < n; i++) {
    const a = spin + i / n * Math.PI * 2 + (rnd() - 0.5) * 0.7;
    const spread = cfg.spread * (0.6 + rnd() * 0.8);
    grow(parts, cfg, rnd, depth + 1, tip,
      { x: lean.x * 0.3 + Math.cos(a) * spread, z: lean.z * 0.3 + Math.sin(a) * spread },
      len * (cfg.shorten * (0.82 + rnd() * 0.3)),
      rad * cfg.thin);
  }
}

/** A clump of foliage: several squashed shells, offset from each other. */
function leafClump(colors) {
  return (parts, at, rnd, scale) => {
    const n = 2 + (rnd() < 0.6 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const r = scale * (0.42 + rnd() * 0.3);
      const b = new THREE.IcosahedronGeometry(r, 0);
      // squash and shear so the clump is not a ball
      b.scale(1.15 + rnd() * 0.3, 0.72 + rnd() * 0.25, 1.1 + rnd() * 0.3);
      b.translate(
        at[0] + (rnd() - 0.5) * scale * 0.8,
        at[1] + (rnd() - 0.4) * scale * 0.45,
        at[2] + (rnd() - 0.5) * scale * 0.8);
      parts.push(paint(b, colors[(rnd() * colors.length) | 0]));
    }
  };
}

function broadleaf() {
  const parts = [];
  const rnd = rng(0x51a7);
  grow(parts, {
    depth: 4, spread: 0.72, wander: 0.46, shorten: 0.7, thin: 0.6, taper: 0.76,
    trident: 0.45, bark: 0x6b4a2e, barkThin: 0x7a5736,
    leaf: leafClump([0x3f7a35, 0x4a8a3c, 0x35682c, 0x56954a]),
  }, rnd, 0, [0, 0, 0], { x: 0.05, z: -0.04 }, 3.2, 0.3);
  return mergeGeos(parts);
}

function pine() {
  const parts = [];
  const rnd = rng(0x2bf1);
  // a single leader with short whorls off it, the way a conifer actually
  // builds: dense low down, thinning to a spire
  const trunk = limbGeo(7.4, 0.3, 0.07, 6, { x: 0.03, z: 0.02 }, 5);
  parts.push(paint(trunk, 0x5a3f28));
  const greens = [0x2f5f33, 0x37713a, 0x27512c];
  for (let w = 0; w < 9; w++) {
    const t = w / 9;
    const y = 1.1 + t * 5.9;
    const reach = (1.9 - t * 1.45) * (0.8 + rnd() * 0.45);
    const n = 4 + ((rnd() * 3) | 0);
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2;
      const dx = Math.cos(a), dz = Math.sin(a);
      const spray = new THREE.ConeGeometry(reach * 0.42, reach * 1.5, 5);
      spray.rotateX(Math.PI / 2);
      spray.translate(0, 0, reach * 0.55);
      spray.rotateX(0.55 + rnd() * 0.3);              // needles hang
      spray.rotateY(Math.atan2(dx, dz));
      spray.scale(1, 0.42, 1);
      spray.translate(0, y, 0);
      parts.push(paint(spray, greens[(rnd() * 3) | 0]));
    }
  }
  const crown = new THREE.ConeGeometry(0.5, 1.5, 6);
  crown.translate(0, 7.3, 0);
  parts.push(paint(crown, greens[1]));
  return mergeGeos(parts);
}

function palm() {
  const parts = [];
  const rnd = rng(0x7c31);
  // the trunk leans and curves, and the fronds droop from one crown
  const trunk = limbGeo(6.6, 0.3, 0.17, 6, { x: 0.42, z: 0.2 }, 6);
  parts.push(paint(trunk, 0x8a6a42));
  const top = trunk.userData.tip;
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2 + rnd() * 0.3;
    const droop = 0.55 + rnd() * 0.5;
    const len = 2.6 + rnd() * 1.4;
    const f = new THREE.ConeGeometry(0.46, len, 4);
    f.rotateX(Math.PI / 2);
    f.translate(0, 0, len * 0.5);
    f.rotateX(-droop);
    f.rotateY(a);
    f.scale(1, 0.16, 1);
    f.translate(top[0], top[1], top[2]);
    parts.push(paint(f, rnd() < 0.5 ? 0x4e8f44 : 0x5fa050));
  }
  return mergeGeos(parts);
}

function deadTree() {
  const parts = [];
  const rnd = rng(0x9d04);
  // the same growth, with nothing hung on it: bare limbs read as dead
  grow(parts, {
    depth: 3, spread: 1.15, wander: 0.85, shorten: 0.62, thin: 0.52, taper: 0.6,
    trident: 0.2, bark: 0x6e6252, barkThin: 0x7c7060, leaf: null,
  }, rnd, 0, [0, 0, 0], { x: 0.12, z: 0.08 }, 3.2, 0.3);
  return mergeGeos(parts);
}

function broadleafFar() {
  const parts = [];
  const rnd = rng(0x51a7);
  grow(parts, {
    depth: 2, spread: 0.72, wander: 0.46, shorten: 0.74, thin: 0.62, taper: 0.76,
    trident: 0.5, bark: 0x6b4a2e, barkThin: 0x7a5736,
    leaf: leafClump([0x3f7a35, 0x4a8a3c, 0x35682c, 0x56954a]),
  }, rnd, 0, [0, 0, 0], { x: 0.05, z: -0.04 }, 3.2, 0.3);
  return mergeGeos(parts);
}
function pineFar() {
  const parts = [];
  const rnd = rng(0x2bf1);
  const trunk = limbGeo(7.4, 0.3, 0.07, 5, { x: 0.03, z: 0.02 }, 3);
  parts.push(paint(trunk, 0x5a3f28));
  const greens = [0x2f5f33, 0x37713a, 0x27512c];
  for (let w = 0; w < 5; w++) {
    const t = w / 5;
    const reach = (2.0 - t * 1.4) * (0.9 + rnd() * 0.3);
    const cone = new THREE.ConeGeometry(reach, 2.4 - t * 0.9, 6);
    cone.translate(0, 1.5 + t * 5.2, 0);
    parts.push(paint(cone, greens[w % 3]));
  }
  return mergeGeos(parts);
}
function deadTreeFar() {
  const parts = [];
  const rnd = rng(0x9d04);
  grow(parts, {
    depth: 2, spread: 1.15, wander: 0.85, shorten: 0.68, thin: 0.55, taper: 0.6,
    trident: 0.2, bark: 0x6e6252, barkThin: 0x7c7060, leaf: null,
  }, rnd, 0, [0, 0, 0], { x: 0.12, z: 0.08 }, 3.2, 0.3);
  return mergeGeos(parts);
}

const SPECIES = [
  { make: broadleaf, cheap: broadleafFar, biomes: [BIOME.FIELD, BIOME.FOREST, BIOME.MARSH], radius: 1.0 },
  { make: pine, cheap: pineFar, biomes: [BIOME.FOREST, BIOME.HIGHLAND, BIOME.SNOW], radius: 0.9 },
  { make: palm, biomes: [BIOME.BEACH, BIOME.DESERT], radius: 0.8 },
  { make: deadTree, cheap: deadTreeFar, biomes: [BIOME.SNOW, BIOME.VOLCANO, BIOME.DESERT, BIOME.HIGHLAND], radius: 0.7 },
];

/* The same tree with two thirds of its branching taken out. Past a
   hundred metres the missing twigs are smaller than a pixel. */
function reduce(sp) {
  return sp.cheap ? sp.cheap() : sp.make();
}

export function makeTrees(scene, gradient) {
  const scatters = [];
  SPECIES.forEach((sp, si) => {
    const mat = surfaceRaw({ vertexColors: true, kind: 'foliage' },
      m => addWind(m, { pivot: 2.5, amount: 0.30, height: 5.0, sharpness: 1.3 }));
    const build = (geo, minRadius, radius, max) => new Scatter(scene, geo, mat, {
      cell: 26, radius, minRadius, max, sector: 104, perSector: 190, tall: 9,
      perCell(cx, cz, c) {
        const out = [];
        for (let i = 0; i < 3; i++) {
          const x = cx * c + hash2(cx * 41 + i, cz * 7, 101 + si) * c;
          const z = cz * c + hash2(cx * 11, cz * 53 + i, 211 + si) * c;
          const h = heightAt(x, z);
          if (h < 2.2) continue;
          if (roadDist(x, z) < 11.0) continue;   // verges are kept clear
          if (townDist(x, z) < 10) continue;     // nothing grows inside the walls
          const sl = slopeAt(x, z, 3).steep;
          if (sl > 0.5) continue;
          const b = biomeAt(x, z, h, sl);
          if (!sp.biomes.includes(b)) continue;
          const d = treeDensity(x, z, h, b) * (b === BIOME.FOREST ? 1 : 0.5);
          if (hash2(cx + i * 3, cz - i * 5, 307 + si) > d) continue;
          const v = 0.82 + hash2(cx * 7 + i, cz * 3, 401) * 0.34;
          out.push({
            x, y: h - 0.2, z,
            rot: hash2(cx - i, cz + i, 503) * Math.PI * 2,
            scale: 0.78 + hash2(cx * 9 + i, cz, 601) * 0.58,
            r: v, g: v * (0.95 + hash2(cx, cz + i, 701) * 0.12), b: v * 0.95,
            radius: sp.radius,
          });
        }
        return out;
      },
      place(m, it) {
        m.makeRotationY(it.rot);
        m.scale(new THREE.Vector3(it.scale, it.scale * (0.9 + it.scale * 0.1), it.scale));
        m.setPosition(it.x, it.y, it.z);
      },
    });
    const near = build(sp.make(), 0, 110, 300);
    const far = build(reduce(sp), 110, 380, 900);
    near.setShadows(true, true);
    far.setShadows(false, true);          // distant trees cost nothing in shadow
    scatters.push(near, far);
  });

  return {
    scatters,
    update(px, pz, budget) { for (const s of scatters) s.update(px, pz, budget); },
    /** trunks near a point, for collision */
    near(x, z, r) {
      const out = [];
      for (const s of scatters) {
        for (const it of s.items) {
          const d = Math.hypot(it.x - x, it.z - z);
          if (d < r + it.radius * it.scale) out.push({ x: it.x, z: it.z, r: it.radius * it.scale * 0.75 });
        }
      }
      return out;
    },
  };
}

/* ============================================================
   Rocks and bushes
   ============================================================ */
/* A boulder is a piece of something larger that broke. Start from a
   sphere, push the vertices out along noise to give it mass, then cut
   it with a few planes so it has the flat faces and sharp arrises that
   fracture leaves. Bedding lines run level through the colour. */
function boulderGeometry(seed) {
  const rnd = rng(seed);
  const g = new THREE.IcosahedronGeometry(1, 2);
  const p = g.attributes.position;
  const v = new THREE.Vector3();

  // a handful of cutting planes: anything past one gets pushed back to it
  const planes = [];
  for (let i = 0; i < 5; i++) {
    const n = new THREE.Vector3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize();
    planes.push({ n, d: 0.52 + rnd() * 0.34 });
  }
  // bedding: the rock is squashed along one axis, the way sediment settles
  const bedY = 0.58 + rnd() * 0.22;

  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const lump = 1
      + Math.sin(v.x * 2.3 + seed) * 0.13
      + Math.sin(v.y * 3.1 + seed * 0.7) * 0.10
      + Math.sin(v.z * 2.7 - seed * 1.3) * 0.12;
    v.multiplyScalar(lump);
    v.y *= bedY;
    for (const pl of planes) {
      const dist = v.dot(pl.n);
      if (dist > pl.d) v.addScaledVector(pl.n, pl.d - dist);
    }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();

  // strata, painted into the vertex colours: level bands of harder stone
  const col = [];
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const band = Math.sin(v.y * 7.0 + Math.sin(v.x * 2.0) * 0.8) * 0.5 + 0.5;
    const wear = 0.82 + band * 0.26;
    const moss = Math.max(0, v.y * 0.5 + 0.2) * (rnd() < 0.5 ? 0.06 : 0.0);
    c.setRGB(0.55 * wear, 0.53 * wear + moss, 0.48 * wear);
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

export function makeRocks(scene, gradient) {
  const geo = boulderGeometry(0x3f12);
  const mat = surface({ vertexColors: true, kind: 'rock', grain: 0.62 });
  const s = new Scatter(scene, geo, mat, {
    cell: 34, radius: 300, max: 900, sector: 100, perSector: 60, tall: 3,
    perCell(cx, cz, c) {
      const out = [];
      for (let i = 0; i < 2; i++) {
        if (hash2(cx * 23 + i, cz * 19, 811) > 0.42) continue;
        const x = cx * c + hash2(cx + i, cz, 907) * c;
        const z = cz * c + hash2(cx, cz + i, 911) * c;
        const h = heightAt(x, z);
        if (h < 1.4) continue;
        const sl = slopeAt(x, z, 3).steep;
        if (sl > 0.62) continue;
        const v = 0.8 + hash2(cx + i, cz - i, 1013) * 0.4;
        out.push({
          x, y: h - 0.35, z,
          rot: hash2(cx * 5, cz * 3 + i, 1021) * Math.PI * 2,
          scale: 0.5 + hash2(cx, cz, 1031) * 1.9,
          r: v, g: v, b: v * 0.96,
        });
      }
      return out;
    },
    place(m, it) {
      m.makeRotationY(it.rot);
      m.scale(new THREE.Vector3(it.scale, it.scale * 0.72, it.scale * 0.9));
      m.setPosition(it.x, it.y, it.z);
    },
  });
  s.setShadows(true, true);
  return s;
}

/* Kerbs and milestones. A road with nothing standing beside it reads as
   a texture; kerbstones give it an edge and a scale, and a milestone
   every few hundred metres says somebody built and measured it. */
export function makeKerbs(scene) {
  const geo = boulderGeometry(0x6c0b);
  const mat = surface({ vertexColors: true, kind: 'rock', grain: 0.5 });
  const items = [];
  const STEP = 3.4, HALF = 4.6;
  for (let s = 0; s < ROAD.length - 1; s++) {
    const [ax, az] = ROAD[s], [bx, bz] = ROAD[s + 1];
    const dx = bx - ax, dz = bz - az;
    const len = Math.hypot(dx, dz);
    const ux = dx / len, uz = dz / len;
    const nx = -uz, nz = ux;
    for (let d = 0; d < len; d += STEP) {
      for (const side of [-1, 1]) {
        const jitter = (hash2(Math.round(d), s * 31 + side, 97) - 0.5) * 0.7;
        const x = ax + ux * d + nx * side * (HALF + jitter);
        const z = az + uz * d + nz * side * (HALF + jitter);
        const h = heightAt(x, z);
        if (h < 1.6) continue;
        items.push({ x, y: h - 0.12, z, side, seed: hash2(Math.round(d), s + side, 131) });
      }
    }
  }

  const s = new Scatter(scene, geo, mat, {
    cell: 40, radius: 240, max: 900, sector: 80, perSector: 90, tall: 0.8,
    perCell(cx, cz, c) {
      const x0 = cx * c, z0 = cz * c;
      const out = [];
      for (const it of items) {
        if (it.x < x0 || it.x >= x0 + c || it.z < z0 || it.z >= z0 + c) continue;
        const v = 0.80 + it.seed * 0.3;
        const scale = 0.26 + it.seed * 0.1;
        // read the ground now rather than trusting the height this stone was
        // born with: a reseeded world moves the land out from under it
        const gy = heightAt(it.x, it.z);
        out.push({ x: it.x, y: gy - scale * 0.55, z: it.z, rot: it.seed * Math.PI * 2,
          scale, r: v, g: v * 0.99, b: v * 0.95 });
      }
      return out;
    },
    place(m, it) {
      m.makeRotationY(it.rot);
      m.scale(new THREE.Vector3(it.scale * 1.5, it.scale * 0.95, it.scale));
      m.setPosition(it.x, it.y, it.z);
    },
  });
  s.setShadows(true, true);
  return s;
}

export function makeBushes(scene, gradient) {
  const parts = [];
  for (const [x, y, z, r] of [[0, 0.5, 0, 0.72], [0.5, 0.35, 0.3, 0.5], [-0.45, 0.4, -0.25, 0.46]]) {
    const b = new THREE.IcosahedronGeometry(r, 0);
    b.translate(x, y, z);
    parts.push(paint(b, 0x4a8a3c));
  }
  const mat = surfaceRaw({ vertexColors: true, kind: 'foliage' },
    m => addWind(m, { pivot: 0.2, amount: 0.14, height: 1.0, sharpness: 1.2 }));
  const s = new Scatter(scene, mergeGeos(parts), mat, {
    cell: 14, radius: 150, max: 1400, sector: 50, perSector: 180, tall: 1.6,
    perCell(cx, cz, c) {
      const out = [];
      for (let i = 0; i < 2; i++) {
        if (hash2(cx * 37 + i, cz * 43, 1103) > 0.3) continue;
        const x = cx * c + hash2(cx + i * 2, cz, 1109) * c;
        const z = cz * c + hash2(cx, cz + i * 2, 1117) * c;
        const h = heightAt(x, z);
        if (h < 1.6) continue;
        const sl = slopeAt(x, z, 2.5).steep;
        if (sl > 0.5) continue;
        const b = biomeAt(x, z, h, sl);
        if (b === BIOME.SNOW || b === BIOME.DESERT || b === BIOME.VOLCANO) continue;
        const v = 0.8 + hash2(cx, cz + i, 1123) * 0.4;
        out.push({
          x, y: h - 0.1, z,
          rot: hash2(cx, cz, 1129) * Math.PI * 2,
          scale: 0.7 + hash2(cx + i, cz, 1151) * 0.8,
          r: v, g: v, b: v,
        });
      }
      return out;
    },
    place(m, it) {
      m.makeRotationY(it.rot);
      m.scale(new THREE.Vector3(it.scale, it.scale, it.scale));
      m.setPosition(it.x, it.y, it.z);
    },
  });
  s.setShadows(true, false);
  return s;
}

export function updateWind(t, gust) {
  windUniforms.uTime.value = t;
  windUniforms.uGust.value = gust;
}
