/* ============================================================
   FLORA — grass that leans with the wind, trees, rocks
   Everything is scattered deterministically per cell and cached,
   so walking back somewhere finds the same meadow you left.
   ============================================================ */

import { heightAt, slopeAt, biomeAt, BIOME, hash2, treeDensity, grassDensity, roadDist, townDist, ROAD, ELD, TOWNS } from './world.js';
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
  // where the eye is, for anything that thins out with range
  uEye: { value: new THREE.Vector2(0, 0) },
  // whoever is wading through it: where he is, and where he was a moment ago
  uTread: { value: new THREE.Vector4(1e5, 1e5, 1e5, 1e5) },
};

function addWind(material, { pivot = 0.0, amount = 0.16, height = 1.0, sharpness = 1.6,
  fade = null } = {}) {
  /* `fade` is [start, end] in metres. A scatter band that simply stops
     at its radius leaves a mown line across the field with bare ground
     beyond it. Shrinking each instance to nothing over the last few
     metres costs one distance per vertex and no sorting, and the band
     ends where nobody can see it end. */
  /* Grass and low shrubs give way to a pair of legs and are slow to come
     back up, so a line stays open behind you for a moment. Trees do not. */
  const treadCode = pivot > 0 ? '' : `
          {
            vec2 at = (instanceMatrix * vec4(transformed, 1.0)).xz;
            vec2 run = uTread.zw - uTread.xy;
            float along = clamp(dot(at - uTread.xy, run) / max(dot(run, run), 1e-4), 0.0, 1.0);
            vec2 off = at - uTread.xy - run * along;
            float gap = length(off);
            float give = (1.0 - smoothstep(0.12, 0.85, gap)) * (1.0 - along * 0.7) * clamp(up * 1.6, 0.0, 1.0);
            if (give > 0.001) {
              vec3 push = vec3(off.x, 0.0, off.y) / max(gap, 0.05) * give * 0.5;
              transformed += push * mat3(instanceMatrix) / dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz);
              transformed.y *= 1.0 - give * 0.45;
            }
          }`;
  const fadeCode = fade ? `
          {
            float fd = distance(iPos.xz, uEye);
            transformed *= 1.0 - smoothstep(${fade[0].toFixed(1)}, ${fade[1].toFixed(1)}, fd);
          }` : '';
  material.onBeforeCompile = shader => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.uniforms.uWind = windUniforms.uWind;
    shader.uniforms.uGust = windUniforms.uGust;
    shader.uniforms.uEye = windUniforms.uEye;
    shader.uniforms.uTread = windUniforms.uTread;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uTime; uniform vec2 uWind; uniform float uGust; uniform vec2 uEye; uniform vec4 uTread;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          #ifdef USE_INSTANCING
            vec3 iPos = instanceMatrix[3].xyz;
          #else
            vec3 iPos = vec3(0.0);
          #endif${fadeCode}
          float up = max(transformed.y - ${pivot.toFixed(3)}, 0.0) / ${height.toFixed(3)};
          float w = pow(clamp(up, 0.0, 1.0), ${sharpness.toFixed(2)});
          float phase = iPos.x * 0.23 + iPos.z * 0.19;
          float wave = sin(uTime * 1.9 + phase) * 0.6 + sin(uTime * 3.3 + phase * 1.7) * 0.25;
          float roll = sin((iPos.x + iPos.z) * 0.015 - uTime * 0.55) * 0.5 + 0.5;
          float amp = ${amount.toFixed(3)} * (0.45 + roll * 0.75 + uGust);
          transformed.xz += uWind * (wave * amp * w);
          transformed.y -= w * abs(wave) * amp * 0.22;
          #ifdef USE_INSTANCING${treadCode}
          #endif
        }`);
  };
  material.customProgramCacheKey = () =>
    'wind' + pivot + amount + height + sharpness + (fade ? fade.join('_') : '');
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

    /* Fill the cache first, and only rebuild once the whole ring is
       in it. Skipping uncached cells mid-rebuild draws the field with
       holes in it — which is what the middle distance going bare while
       running actually was. A frame of slightly stale grass nobody
       sees; a frame of missing grass everybody does. */
    let generated = 0, missing = 0;
    for (let j = -r; j <= r; j++) {
      for (let i = -r; i <= r; i++) {
        const cx = c0x + i, cz = c0z + j;
        const dist = Math.hypot((cx + 0.5) * c - px, (cz + 0.5) * c - pz);
        if (dist > this.radius || dist < this.minRadius) continue;
        if (this.cache.has(cx + ':' + cz)) continue;
        if (generated < budget) { this._cellData(cx, cz); generated++; }
        else missing++;
      }
    }
    if (missing > 0) {
      this.pending = [1];      // keep what is on screen, finish next frame
      this.lastKey = null;     // and come back even if we have not moved
      return;
    }

    const bucket = this._bucket;
    bucket.clear();
    const flat = [];
    let total = 0;

    for (let j = -r; j <= r; j++) {
      for (let i = -r; i <= r; i++) {
        const cx = c0x + i, cz = c0z + j;
        const dist = Math.hypot((cx + 0.5) * c - px, (cz + 0.5) * c - pz);
        if (dist > this.radius || dist < this.minRadius) continue;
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
    this.pending = [];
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
/* A clump, not a tuft. A field is not dotted with little rosettes — it
   is a closed mat of blades that interlock with their neighbours, so
   these spread wider than their spacing and carry enough blades to
   leave no ground showing. Segments per blade are cut to pay for it:
   the bend only needs three for something a few centimetres wide. */
function tuftGeometry(blades = 7, segs = 3, spread = 0.17) {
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
    /* Wider than a real blade on purpose: screen coverage per vertex is
       what closes the mat, and a 12 mm blade at ten metres is thinner
       than the pixel trying to draw it. */
    const w = 0.021 + rnd() * 0.017;
    const rr = Math.sqrt(rnd()) * spread;       // even over the disc
    const ox = Math.cos(a) * rr;
    const oz = Math.sin(a) * rr;
    /* Blades lean outward from where they stand rather than every which
       way, which is what makes a clump read as one plant. */
    const la = a + (rnd() - 0.5) * 1.5;
    const dx = Math.cos(la), dz = Math.sin(la);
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
/* scratch, so placing ten thousand tufts allocates nothing */
const TILT = new THREE.Matrix4();
const SCL = new THREE.Vector3();
const DRY = new THREE.Color(0xc0ae6a);
const LUSH = new THREE.Color(0x4e8a33);

const GRASS_TINT = {
  [BIOME.FIELD]: 0x9cc45c, [BIOME.FOREST]: 0x7fae4e, [BIOME.MARSH]: 0x87b85a,
  [BIOME.HIGHLAND]: 0x9aa062, [BIOME.BEACH]: 0xc2bd7a, [BIOME.SNOW]: 0xcfe0e4,
  [BIOME.DESERT]: 0xcbb878, [BIOME.OCEAN]: 0x8fae5c, [BIOME.VOLCANO]: 0x8a6a4a,
};

/* A second kind: a few tall stems carrying a seed head. Scattered
   thinly through the tufts, this is what stops a meadow reading as one
   stamped shape repeated ten thousand times. */
function stemGeometry(stems = 3) {
  const pos = [], nor = [], col = [];
  const tmp = new THREE.Color();
  const stalk = new THREE.Color(0x8ea551);
  const head = new THREE.Color(0xc8b86e);
  const rnd = rng(0x51c7);

  const push = (x, y, z, c, nx, ny, nz) => {
    pos.push(x, y, z); nor.push(nx, ny, nz); col.push(c.r, c.g, c.b);
  };

  for (let b = 0; b < stems; b++) {
    const a = rnd() * Math.PI * 2;
    const lean = 0.12 + rnd() * 0.34;
    const h = 0.34 + rnd() * 0.26;             // a head taller than a tuft
    const w = 0.009 + rnd() * 0.006;
    const ox = Math.cos(a) * rnd() * 0.06, oz = Math.sin(a) * rnd() * 0.06;
    const dx = Math.cos(a), dz = Math.sin(a);
    const sx = -dz, sz = dx;
    const nx = -dz * 0.3, ny = 0.72, nz = dx * 0.3;
    const segs = 3;
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs, t1 = (i + 1) / segs;
      const y0 = h * t0, y1 = h * t1;
      const b0 = lean * h * t0 * t0, b1 = lean * h * t1 * t1;
      const px0 = ox + dx * b0, pz0 = oz + dz * b0;
      const px1 = ox + dx * b1, pz1 = oz + dz * b1;
      tmp.copy(stalk);
      push(px0 - sx * w, y0, pz0 - sz * w, tmp, nx, ny, nz);
      push(px0 + sx * w, y0, pz0 + sz * w, tmp, nx, ny, nz);
      push(px1 + sx * w, y1, pz1 + sz * w, tmp, nx, ny, nz);
      push(px0 - sx * w, y0, pz0 - sz * w, tmp, nx, ny, nz);
      push(px1 + sx * w, y1, pz1 + sz * w, tmp, nx, ny, nz);
      push(px1 - sx * w, y1, pz1 + sz * w, tmp, nx, ny, nz);
    }
    // the head: a narrow spike of four little quads up the last stretch
    const hb = lean * h, hx = ox + dx * hb, hz = oz + dz * hb;
    const hw = 0.022 + rnd() * 0.012, hh = 0.1 + rnd() * 0.08;
    for (let k = 0; k < 4; k++) {
      const y0 = h - hh + hh * (k / 4), y1 = h - hh + hh * ((k + 1) / 4);
      const t = 1 - k / 4;
      const w0 = hw * t, w1 = hw * (1 - (k + 1) / 4);
      tmp.copy(head);
      push(hx - sx * w0, y0, hz - sz * w0, tmp, nx, ny, nz);
      push(hx + sx * w0, y0, hz + sz * w0, tmp, nx, ny, nz);
      push(hx + sx * w1, y1, hz + sz * w1, tmp, nx, ny, nz);
      push(hx - sx * w0, y0, hz - sz * w0, tmp, nx, ny, nz);
      push(hx + sx * w1, y1, hz + sz * w1, tmp, nx, ny, nz);
      push(hx - sx * w1, y1, hz - sz * w1, tmp, nx, ny, nz);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

export function makeGrass(scene, gradient) {
  /* One material for both bands. Giving the outer band its own was the
     obvious way to carry a different fade range and cost a third of
     the frame time in lost batching — the near band only reaches 20 m,
     so a fade that starts at 30 m leaves it alone anyway. */
  const mat = surfaceRaw(
    { vertexColors: true, kind: 'foliage', side: THREE.DoubleSide, grain: 0 },
    m => addWind(m, { amount: 0.3, height: 0.5, sharpness: 1.7, fade: [46, 60] }));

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
        /* Variety per tuft rather than per biome: brightness, then a
           drift toward dry straw or deep shade, so a field is made of
           clumps that have had different weather rather than one
           colour at ten thousand brightnesses. */
        tint.setHex(GRASS_TINT[b] ?? 0x9cc45c);
        const dry = hash2(cx * 5 + i, cz * 7 - i, 23);
        if (dry > 0.70) tint.lerp(DRY, (dry - 0.70) / 0.30 * 0.62);
        else if (dry < 0.20) tint.lerp(LUSH, (0.20 - dry) / 0.20 * 0.45);
        const v = 0.76 + hash2(cx + i, cz - i, 9) * 0.46;
        /* Height moves in broad swathes across the field, not per
           plant. That slow banding is most of what makes a meadow look
           like a meadow instead of a texture of identical clumps. */
        const swathe = 0.74 + (Math.sin(x * 0.047 + Math.cos(z * 0.031) * 1.7) * 0.5 + 0.5) * 0.52;
        const sw = 0.80 + hash2(cx * 3 + i, cz * 5, 19) * 0.55;
        const sh = swathe * (0.80 + hash2(cx * 3 + i, cz * 5, 29) * 0.48);
        /* And they are combed. A slow-turning direction field means
           neighbours lean together and the lean sweeps across the
           ground; fully random yaw is what reads as scattered litter. */
        const comb = Math.sin(x * 0.011 + Math.cos(z * 0.008) * 2.2) * Math.PI;
        out.push({
          x, y: h - 0.04, z,
          rot: comb + (hash2(cx - i, cz + i, 17) - 0.5) * 1.2,
          sw, sh,
          tilt: 0.10 + hash2(cx * 11 + i, cz * 13, 31) * 0.30,
          r: tint.r * v, g: tint.g * v, b: tint.b * v,
        });
      }
      return out;
    },
    place(m, it) {
      m.makeRotationY(it.rot);
      if (it.tilt) { TILT.makeRotationX(it.tilt); m.multiply(TILT); }
      m.scale(SCL.set(it.sw, it.sh, it.sw));
      m.setPosition(it.x, it.y, it.z);
    },
  });

  /* Same reach and the same instance budget as before — widening the
     band cost a third of the frame time for no visible gain. What
     changed is that the outer band now shrinks away over its last
     fourteen metres instead of stopping at a line. */
  /* Enough clumps, spread wide enough, that they close over the ground.
     Blades per clump pay for coverage; segments per blade pay for the
     bend, and the bend is the cheaper thing to give up. */
  /* Three overlapping bands, not two abutting ones. A step in density
     at a fixed radius is a mown line however the geometry fades; the
     mid band carries nearly the near band's coverage out to forty
     metres, and only the outer one thins away. */
  /* Cell size is not a detail setting — it is how often the whole band
     is rebuilt. `update` re-buckets every item and rewrites every
     instance matrix each time the player crosses a cell boundary, so a
     1.5 m cell meant eight full rebuilds a second at a run, which is
     both the stutter and the gaps (anything past the budget that frame
     is simply skipped). Big cells, proportionally more per cell: the
     same density, a fifth as many rebuilds. */
  /* Blades per clump is the vertex multiplier and the frame is GPU
     bound, so coverage comes from spread instead: fewer blades, each
     clump reaching further, same closed mat for forty per cent of the
     geometry. */
  const near = band(tuftGeometry(8, 2, 0.46), 0, 20, 130, 9000, 6.0);
  const mid = band(tuftGeometry(5, 2, 0.54), 18, 42, 90, 12000, 7.0);
  const far = band(tuftGeometry(3, 2, 0.66), 40, 60, 45, 8000, 9.0);
  // the tall stuff, thin on the ground and only where you can see it
  const stems = band(stemGeometry(3), 0, 26, 18, 2000, 8.0);
  const all = [near, mid, far, stems];
  return {
    bands: all,
    update(px, pz, budget) { for (const b of all) b.update(px, pz, budget); },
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
    /* A frame square to the axis. The axis is exactly vertical at the
       base of every limb (the bend grows as t²), so -uz and ux are
       both zero there and this frame collapses — which made the first
       ring a single point and every branch a spike tapering to
       nothing. Fall back to a fixed frame when there is no lean to
       take one from. */
    let sx = -uz, sy = 0, sz = ux;
    let sl = Math.hypot(sx, sz);
    if (sl < 1e-5) { sx = 1; sz = 0; sl = 1; }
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
  const sides = depth === 0 ? 5 : depth === 1 ? 4 : 3;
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

  /* A collar at the fork. Two tubes meeting end to end always show the
     seam — different radii, and frames that do not line up — so wrap
     the junction in a lump of wood a shade bigger than either. That is
     also what a real branch collar looks like. */
  if (depth < 2) {            // only where a seam is big enough to see
    const kr = rad * cfg.taper * 1.28;
    const k = new THREE.IcosahedronGeometry(kr, 0);
    const kp = k.attributes.position;
    for (let v = 0; v < kp.count; v++) {
      const j = 1 + (rnd() - 0.5) * 0.3;
      kp.setXYZ(v, kp.getX(v) * j, kp.getY(v) * j * 0.8, kp.getZ(v) * j);
    }
    k.computeVertexNormals();
    k.translate(tip[0], tip[1], tip[2]);
    // the same wood as the limb it sits on, or the collar reads as a
    // lighter band wrapped round the trunk — a new seam for an old one
    parts.push(paint(k, depth === 0 ? cfg.bark : cfg.barkThin));
  }

  /* Foliage belongs on the outer third of the crown. Hanging it off
     every limb buries the branching that makes a tree read as grown,
     and scatters lobes down the trunk where no leaves grow. */
  if (cfg.leaf && depth === cfg.depth - 1 && rnd() < 0.3) cfg.leaf(parts, tip, rnd, len * 0.85);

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
/* Foliage is a mass with a ragged edge, not two faceted balls stuck on
   a stick. Several overlapping lobes, each with its vertices pushed
   about so no silhouette is a clean polyhedron, and colour varied per
   vertex so the inside of the canopy has depth instead of reading as
   flat-shaded chunks. The clumps are what hide the joints — a limb you
   can see the whole length of is what makes a tree look assembled. */
const SPRAY_C = new THREE.Color();

function leafClump(colors) {
  const c0 = new THREE.Color();
  return (parts, at, rnd, scale) => {
    // two or three big lobes, not five small ones: the crown reads the
    // same and costs a third as much
    const n = 2 + ((rnd() * 2) | 0);
    for (let i = 0; i < n; i++) {
      // bigger and rounder: twenty flat faces at arm's length is a
      // crystal, not a canopy
      /* Detail 1 is four times the vertices and the tree came out at
         a hundred thousand. Detail 0 with the vertices pushed about
         and enough overlap reads the same at any distance you ever see
         a whole tree from. */
      const r = scale * (0.92 + rnd() * 0.58);
      const b = new THREE.IcosahedronGeometry(r, 0);
      b.scale(1.1 + rnd() * 0.5, 0.64 + rnd() * 0.34, 1.05 + rnd() * 0.5);

      // rough the surface up: a lobe, not a solid
      const pos = b.attributes.position;
      for (let v = 0; v < pos.count; v++) {
        const k = 1 + (rnd() - 0.5) * 0.44;
        pos.setXYZ(v, pos.getX(v) * k, pos.getY(v) * k, pos.getZ(v) * k);
      }
      b.computeVertexNormals();

      b.rotateY(rnd() * Math.PI * 2);
      b.rotateX((rnd() - 0.5) * 0.5);

      /* Colour BEFORE the translate. Shading off the vertex's y after
         it has been moved up the tree reads the trunk height, not the
         vertex's place on its own lobe — which multiplied the tint by
         twenty near the crown and is why the tops glowed white. */
      const base = colors[(rnd() * colors.length) | 0];
      const col = [];
      const np = b.attributes.position;
      for (let v = 0; v < np.count; v++) {
        c0.setHex(base);
        const lift = 0.62 + rnd() * 0.38;
        // undersides sit in their own shade
        const dy = Math.max(-1, Math.min(1, np.getY(v) / (r || 1)));
        const shade = 0.78 + Math.max(0, dy) * 0.22;
        c0.multiplyScalar(Math.min(1, lift * shade));
        col.push(c0.r, c0.g, c0.b);
      }
      b.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));

      b.translate(
        at[0] + (rnd() - 0.5) * scale * 0.85,
        at[1] + (rnd() - 0.40) * scale * 0.50,
        at[2] + (rnd() - 0.5) * scale * 0.85);
      parts.push(b);
    }
  };
}

function broadleaf() {
  const parts = [];
  const rnd = rng(0x51a7);
  grow(parts, {
    depth: 4, spread: 0.48, wander: 0.34, shorten: 0.80, thin: 0.80, taper: 0.84,
    trident: 0.55, bark: 0x6b4a2e, barkThin: 0x7a5736,
    leaf: leafClump([0x3f7a35, 0x4a8a3c, 0x35682c, 0x56954a]),
  }, rnd, 0, [0, 0, 0], { x: 0.05, z: -0.04 }, 3.0, 0.46);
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
    /* More sprays, smaller, each roughed up and shaded per vertex.
       Four clean cones per whorl is origami; a dozen ragged ones at
       varied reach and droop is a bough. */
    const n = 4 + ((rnd() * 3) | 0);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd() * 0.7;
      const dx = Math.cos(a), dz = Math.sin(a);
      const rr = reach * (0.62 + rnd() * 0.62);
      const spray = new THREE.ConeGeometry(rr * 0.34, rr * 1.45, 5);
      const pos = spray.attributes.position;
      for (let v = 0; v < pos.count; v++) {
        const k = 1 + (rnd() - 0.5) * 0.4;
        pos.setXYZ(v, pos.getX(v) * k, pos.getY(v), pos.getZ(v) * k);
      }
      spray.rotateX(Math.PI / 2);
      spray.translate(0, 0, rr * 0.55);
      spray.rotateX(0.42 + rnd() * 0.55);             // needles hang
      spray.rotateY(Math.atan2(dx, dz));
      spray.scale(1, 0.40, 1);
      spray.translate(0, y + (rnd() - 0.5) * 0.5, 0);
      spray.computeVertexNormals();
      const base = greens[(rnd() * 3) | 0];
      const col = [];
      const np = spray.attributes.position;
      for (let v = 0; v < np.count; v++) {
        SPRAY_C.setHex(base).multiplyScalar(0.66 + rnd() * 0.34);
        col.push(SPRAY_C.r, SPRAY_C.g, SPRAY_C.b);
      }
      spray.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      parts.push(spray);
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

/* The far LOD exists to be cheap. It was running the same leaf builder
   as the near one, so a distant tree cost nearly as much as a close
   one — which is how the Eld came to push 1.8 million triangles. */
function broadleafFar() {
  const parts = [];
  const rnd = rng(0x51a7);
  grow(parts, {
    depth: 1, spread: 0.72, wander: 0.46, shorten: 0.74, thin: 0.62, taper: 0.76,
    trident: 0.2, bark: 0x6b4a2e, barkThin: 0x7a5736,
    leaf: (ps, at, r, scale) => {
      // one squat lobe for the whole crown
      const g2 = new THREE.IcosahedronGeometry(scale * 0.95, 0);
      g2.scale(1.25, 0.8, 1.25);
      g2.translate(at[0], at[1] - scale * 0.1, at[2]);
      ps.push(paint(g2, 0x44833c));
    },
  }, rnd, 0, [0, 0, 0], { x: 0.05, z: -0.04 }, 3.2, 0.3);
  return mergeGeos(parts);
}
function pineFar() {
  const parts = [];
  const rnd = rng(0x2bf1);
  const trunk = limbGeo(7.4, 0.3, 0.07, 5, { x: 0.03, z: 0.02 }, 3);
  parts.push(paint(trunk, 0x5a3f28));
  const greens = [0x2f5f33, 0x37713a, 0x27512c];
  for (let w = 0; w < 3; w++) {
    const t = w / 3;
    const reach = (2.0 - t * 1.3) * (0.9 + rnd() * 0.3);
    const cone = new THREE.ConeGeometry(reach, 3.0 - t * 1.0, 5);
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

/* Which tree grows where is not just a biome lookup — the same wood
   turns from broadleaf to evergreen as it climbs. Each species carries
   a weight over elevation: `band` is [full by, gone by] for a species
   that likes it low, or [gone by, full by] reversed for one that likes
   it high. */
const SPECIES = [
  { make: broadleaf, cheap: broadleafFar, radius: 1.0,
    biomes: [BIOME.FIELD, BIOME.FOREST, BIOME.MARSH],
    // oak and ash hold the valleys and give out on the shoulders
    weight: h => 1 - smoothBand(h, 55, 115) },
  { make: pine, cheap: pineFar, radius: 0.9,
    biomes: [BIOME.FOREST, BIOME.HIGHLAND, BIOME.SNOW],
    // evergreen takes over as it climbs, and is the only thing left high
    weight: h => 0.28 + 0.82 * smoothBand(h, 40, 100) },
  { make: palm, radius: 0.8,
    biomes: [BIOME.BEACH, BIOME.DESERT],
    // only just above the tideline
    weight: h => 1 - smoothBand(h, 8, 30) },
  { make: deadTree, cheap: deadTreeFar, radius: 0.7,
    biomes: [BIOME.SNOW, BIOME.VOLCANO, BIOME.DESERT, BIOME.HIGHLAND],
    // standing deadwood: thin everywhere, commoner where nothing else is
    weight: h => 0.35 + 0.5 * smoothBand(h, 70, 130) },
];

/** 0 below `lo`, 1 above `hi`, eased between. */
function smoothBand(h, lo, hi) {
  const t = Math.max(0, Math.min(1, (h - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
}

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
        for (let i = 0; i < 5; i++) {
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
          let d = treeDensity(x, z, h, b) * (b === BIOME.FOREST ? 1 : 0.5);
          if (sp.weight) d *= sp.weight(h);     // the right tree for the height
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
    const near = build(sp.make(), 0, 44, 220);
    const far = build(reduce(sp), 44, 280, 1400);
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

/* ============================================================
   Undergrowth

   Seven shrubs, because "a bush" is three green balls and a country
   is not planted with one plant. Each is built from a different
   structure — a mound, a tangle of canes, a spiny cushion, a low mat
   — so they read apart at a glance, and each grows where it would.
   ============================================================ */

const SHRUB_C = new THREE.Color();

/** Paint a geometry per vertex, darker toward its underside. */
function shade(g, hex, lift = 0.30) {
  const pos = g.attributes.position, col = [];
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i); if (y < lo) lo = y; if (y > hi) hi = y;
  }
  const span = (hi - lo) || 1;
  for (let i = 0; i < pos.count; i++) {
    const t = (pos.getY(i) - lo) / span;
    SHRUB_C.setHex(hex).multiplyScalar(Math.min(1, (1 - lift) + t * lift * 2));
    col.push(SHRUB_C.r, SHRUB_C.g, SHRUB_C.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/** A clustered mound of lobes — the body most shrubs are built on. */
function mound(parts, rnd, hex, n, r0, r1, w, hgt) {
  for (let i = 0; i < n; i++) {
    const r = r0 + rnd() * (r1 - r0);
    const g = new THREE.IcosahedronGeometry(r, 0);
    const p = g.attributes.position;
    for (let v = 0; v < p.count; v++) {
      const k = 1 + (rnd() - 0.5) * 0.5;
      p.setXYZ(v, p.getX(v) * k, p.getY(v) * k, p.getZ(v) * k);
    }
    g.scale(1, 0.72 + rnd() * 0.3, 1);
    g.translate((rnd() - 0.5) * w, hgt * (0.3 + rnd() * 0.7), (rnd() - 0.5) * w);
    g.computeVertexNormals();
    parts.push(shade(g, hex));
  }
}

/** An arching cane: thin, bent over by its own weight. */
function cane(parts, rnd, hex, len, rad, lean, origin) {
  const segs = 4, pos = [], idx = [], sides = 4;
  const a = rnd() * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
  for (let s2 = 0; s2 <= segs; s2++) {
    const t = s2 / segs;
    // rises then falls over: the arc a bramble makes
    const y = len * Math.sin(t * 1.9) * 0.78;
    const out = len * lean * t * t;
    const r = rad * (1 - t * 0.7);
    for (let k = 0; k < sides; k++) {
      const th = k / sides * Math.PI * 2;
      pos.push(dx * out + Math.cos(th) * r, y, dz * out + Math.sin(th) * r);
    }
    if (s2 > 0) {
      const b0 = (s2 - 1) * sides, b1 = s2 * sides;
      for (let k = 0; k < sides; k++) {
        const n2 = (k + 1) % sides;
        idx.push(b0 + k, b1 + k, b0 + n2, b0 + n2, b1 + k, b1 + n2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.translate(origin[0], origin[1], origin[2]);
  parts.push(shade(g, hex, 0.2));
  return [origin[0] + dx * len * lean, len * 0.74, origin[2] + dz * len * lean];
}

/** Small round fruit or flower heads. */
/* A berry is four triangles. It used to be twenty, and a holly bush
   carried fifteen of them. */
function beads(parts, rnd, hex, n, at, spread, r) {
  for (let i = 0; i < n; i++) {
    const g = new THREE.TetrahedronGeometry(r * (1.1 + rnd() * 0.8), 0);
    g.translate(at[0] + (rnd() - 0.5) * spread,
      at[1] + (rnd() - 0.5) * spread * 0.6,
      at[2] + (rnd() - 0.5) * spread);
    parts.push(shade(g, hex, 0.12));
  }
}

/** A spike — gorse, holly, anything that does not want to be eaten. */
function spike(parts, rnd, hex, len, r, at) {
  const g = new THREE.ConeGeometry(r, len, 4);
  g.rotateX(Math.PI / 2);
  g.rotateY(rnd() * Math.PI * 2);
  g.rotateX(-0.9 - rnd() * 0.9);
  g.translate(at[0], at[1], at[2]);
  parts.push(shade(g, hex, 0.25));
}

/* ---- the seven ---- */

/* Selas: a trailing vine rather than a hedge, dark leaves low to the
   ground and deep-throated red flowers held just clear of them. */
function selas() {
  const parts = [], rnd = rng(0x5e1a);
  mound(parts, rnd, 0x2f5c33, 5, 0.22, 0.40, 1.05, 0.26);
  for (let i = 0; i < 7; i++) {
    const a = rnd() * Math.PI * 2, d = 0.25 + rnd() * 0.5;
    const at = [Math.cos(a) * d, 0.30 + rnd() * 0.26, Math.sin(a) * d];
    const f = new THREE.ConeGeometry(0.075, 0.2, 5, 1, true);
    f.rotateX(-0.5 - rnd() * 0.8);
    f.rotateY(rnd() * Math.PI * 2);
    f.translate(at[0], at[1], at[2]);
    parts.push(shade(f, 0x7c1222, 0.45));
  }
  return mergeGeos(parts);
}

/* Holly: a tight dark dome of spined leaves and hard red berries. */
function holly() {
  const parts = [], rnd = rng(0x4077);
  mound(parts, rnd, 0x1d4524, 6, 0.26, 0.44, 0.9, 0.62);
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2 + rnd() * 0.5, d = 0.3 + rnd() * 0.3;
    spike(parts, rnd, 0x235029, 0.16 + rnd() * 0.1, 0.07,
      [Math.cos(a) * d, 0.2 + rnd() * 0.6, Math.sin(a) * d]);
  }
  for (let i = 0; i < 5; i++) {
    const a = rnd() * Math.PI * 2, d = rnd() * 0.32;
    beads(parts, rnd, 0xb81c1c, 3, [Math.cos(a) * d, 0.35 + rnd() * 0.4, Math.sin(a) * d], 0.1, 0.035);
  }
  return mergeGeos(parts);
}

/* Bramble: a tangle of arching canes that catches at you, with fruit
   so dark it reads black until you are close. */
function bramble() {
  const parts = [], rnd = rng(0x8b22);
  for (let i = 0; i < 7; i++) {
    const a = rnd() * Math.PI * 2, d = rnd() * 0.3;
    const tip = cane(parts, rnd, 0x4a3a2a, 0.75 + rnd() * 0.5, 0.030, 0.85,
      [Math.cos(a) * d, 0, Math.sin(a) * d]);
    mound(parts, rnd, 0x2d4a2a, 2, 0.14, 0.24, 0.3, 0);
    parts[parts.length - 1].translate(tip[0], tip[1] * 0.85, tip[2]);
    parts[parts.length - 2].translate(tip[0], tip[1] * 0.85, tip[2]);
    if (rnd() < 0.7) beads(parts, rnd, 0x241228, 3, [tip[0], tip[1] * 0.8, tip[2]], 0.17, 0.04);
  }
  return mergeGeos(parts);
}

/* Raspberry: the same family, but upright and open, and the fruit is
   the one thing in the undergrowth you are pleased to find. */
function raspberry() {
  const parts = [], rnd = rng(0x7c31);
  for (let i = 0; i < 6; i++) {
    const a = rnd() * Math.PI * 2, d = rnd() * 0.22;
    const tip = cane(parts, rnd, 0x6a5a3a, 0.7 + rnd() * 0.35, 0.024, 0.26,
      [Math.cos(a) * d, 0, Math.sin(a) * d]);
    mound(parts, rnd, 0x4e7a3c, 2, 0.13, 0.2, 0.26, 0);
    parts[parts.length - 1].translate(tip[0], tip[1] * 0.9, tip[2]);
    parts[parts.length - 2].translate(tip[0], tip[1] * 0.9, tip[2]);
    if (rnd() < 0.6) beads(parts, rnd, 0xb0364c, 2, [tip[0], tip[1] * 0.82, tip[2]], 0.13, 0.038);
  }
  return mergeGeos(parts);
}

/* Gorse: a cushion of spines that flowers anyway, and in a hard yellow
   you can pick out across a whole hillside. */
function gorse() {
  const parts = [], rnd = rng(0x9f14);
  mound(parts, rnd, 0x3c5230, 4, 0.22, 0.36, 0.8, 0.34);
  for (let i = 0; i < 13; i++) {
    const a = i / 13 * Math.PI * 2 + rnd() * 0.5, d = rnd() * 0.42;
    spike(parts, rnd, 0x44602f, 0.2 + rnd() * 0.14, 0.035,
      [Math.cos(a) * d, 0.1 + rnd() * 0.5, Math.sin(a) * d]);
  }
  for (let i = 0; i < 5; i++) {
    const a = rnd() * Math.PI * 2, d = rnd() * 0.4;
    beads(parts, rnd, 0xdcae1e, 2, [Math.cos(a) * d, 0.25 + rnd() * 0.4, Math.sin(a) * d], 0.1, 0.045);
  }
  return mergeGeos(parts);
}

/* Heather: barely a bush. A low mat that turns a moor purple. */
function heather() {
  const parts = [], rnd = rng(0x6d55);
  mound(parts, rnd, 0x4a5340, 5, 0.2, 0.34, 1.0, 0.1);
  for (let i = 0; i < 9; i++) {
    const a = rnd() * Math.PI * 2, d = rnd() * 0.55;
    const g = new THREE.ConeGeometry(0.035, 0.17, 4);
    g.translate(Math.cos(a) * d, 0.14 + rnd() * 0.1, Math.sin(a) * d);
    parts.push(shade(g, 0x8f5684, 0.4));
  }
  return mergeGeos(parts);
}

/* Sage and the dry herbs: grey-green, woody, and the only green thing
   for a long way in either direction. */
function sagebrush() {
  const parts = [], rnd = rng(0xa3c8);
  for (let i = 0; i < 4; i++) {
    const a = rnd() * Math.PI * 2, d = rnd() * 0.16;
    cane(parts, rnd, 0x6a6150, 0.34 + rnd() * 0.2, 0.026, 0.5,
      [Math.cos(a) * d, 0, Math.sin(a) * d]);
  }
  mound(parts, rnd, 0x8d9a78, 5, 0.16, 0.30, 0.78, 0.4);
  return mergeGeos(parts);
}

/* Where each one grows. `weight` is elevation, as with the trees. */
/* `block` is a radius you cannot pass; `drag` is how much a thing you
   can push through costs you. Heather is a mat you walk over, a holly
   is a wall, and a bramble is the one in between that you remember. */
const SHRUBS = [
  { make: holly, biomes: [BIOME.FOREST, BIOME.FIELD], d: 0.5,
    weight: h => 1 - smoothBand(h, 70, 130), block: 0.42 },
  { make: bramble, biomes: [BIOME.FOREST, BIOME.MARSH, BIOME.FIELD], d: 0.8,
    weight: h => 1 - smoothBand(h, 80, 140), eld: 1.1, drag: 0.62 },
  { make: raspberry, biomes: [BIOME.FOREST, BIOME.MARSH], d: 0.38,
    weight: h => 1 - smoothBand(h, 70, 120), drag: 0.40 },
  { make: gorse, biomes: [BIOME.HIGHLAND, BIOME.FIELD], d: 0.55,
    weight: h => smoothBand(h, 30, 90), block: 0.38 },
  { make: heather, biomes: [BIOME.HIGHLAND, BIOME.SNOW, BIOME.FIELD], d: 0.6,
    weight: h => smoothBand(h, 45, 100), drag: 0.14 },
  { make: sagebrush, biomes: [BIOME.DESERT, BIOME.BEACH, BIOME.VOLCANO, BIOME.HIGHLAND], d: 0.5,
    weight: h => 1, drag: 0.26 },
  // the Waystone's patch: selas is tended, not wild, so it grows where
  // somebody is tending it and almost nowhere else
  { make: selas, biomes: [BIOME.FIELD, BIOME.FOREST], d: 0.04,
    weight: h => 1 - smoothBand(h, 40, 90), newarre: 14, drag: 0.12 },
];

export function makeBushes(scene, gradient) {
  const mat = surfaceRaw({ vertexColors: true, kind: 'foliage' },
    m => addWind(m, { pivot: 0.15, amount: 0.12, height: 0.9, sharpness: 1.2 }));
  const newarre = TOWNS.find(t => t.name === 'NEWARRE');
  const scatters = SHRUBS.map((sp, si) => {
    const s = new Scatter(scene, sp.make(), mat, {
      cell: 16, radius: 86, max: 520, sector: 56, perSector: 150, tall: 1.6,
      perCell(cx, cz, c) {
        const out = [];
        for (let i = 0; i < 3; i++) {
          const x = cx * c + hash2(cx * 37 + i, cz * 43, 1103 + si * 7) * c;
          const z = cz * c + hash2(cx * 7, cz * 53 + i, 1117 + si * 11) * c;
          const h = heightAt(x, z);
          if (h < 1.6) continue;
          if (roadDist(x, z) < 8) continue;
          if (townDist(x, z) < 6) continue;
          const sl = slopeAt(x, z, 2.5).steep;
          if (sl > 0.52) continue;
          const b = biomeAt(x, z, h, sl);
          if (!sp.biomes.includes(b)) continue;
          let d = sp.d * sp.weight(h);
          if (sp.eld) {
            const e = Math.hypot(x - ELD.x, z - ELD.z);
            if (e < ELD.r) d *= 1 + (sp.eld - 1) * (1 - e / ELD.r);
          }
          if (sp.newarre && newarre) {
            const n = Math.hypot(x - newarre.x, z - newarre.z);
            d *= n < 160 ? sp.newarre * (1 - n / 160) + 1 : 1;
          }
          if (hash2(cx + i * 3, cz - i * 5, 1307 + si) > d) continue;
          const v = 0.84 + hash2(cx, cz + i, 1123 + si) * 0.3;
          out.push({
            x, y: h - 0.08, z,
            rot: hash2(cx, cz + i, 1129 + si) * Math.PI * 2,
            // grass stands near a metre tall, so a shrub that does not
            // clear it is just a dark patch in the sward
            scale: 1.25 + hash2(cx + i, cz, 1151 + si) * 0.95,
            r: v, g: v, b: v,
          });
        }
        return out;
      },
      place(m, it) {
        m.makeRotationY(it.rot);
        m.scale(SCL.set(it.scale, it.scale, it.scale));
        m.setPosition(it.x, it.y, it.z);
      },
    });
    s.setShadows(true, false);
    s.block = sp.block || 0;
    s.drag = sp.drag || 0;
    return s;
  });
  return {
    scatters,
    update(px, pz, budget) { for (const s of scatters) s.update(px, pz, budget); },
  };
}

export function updateWind(t, gust, eye, body, dt = 0) {
  windUniforms.uTime.value = t;
  windUniforms.uGust.value = gust;
  if (eye) windUniforms.uEye.value.set(eye.x, eye.z);
  if (body) {
    const v = windUniforms.uTread.value;
    // over the top of it, he touches nothing
    const x = body.grounded ? body.x : 1e5, z = body.grounded ? body.z : 1e5;
    if (Math.hypot(v.z - x, v.w - z) > 12) { v.z = x; v.w = z; }
    const k = 1 - Math.exp(-2.6 * dt);
    v.set(x, z, v.z + (x - v.z) * k, v.w + (z - v.w) * k);
  }
}
