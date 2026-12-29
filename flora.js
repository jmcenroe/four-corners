/* ============================================================
   FLORA — grass that leans with the wind, trees, rocks
   Everything is scattered deterministically per cell and cached,
   so walking back somewhere finds the same meadow you left.
   ============================================================ */

import { heightAt, slopeAt, biomeAt, BIOME, hash2, washAt, treeDensity, grassDensity, roadDist, townDist, PAVED, TOWNS, eldDepth, oakDist, OAK_OPEN, outsideDoors, inCourt, trodden, tended, wheatAt, trebonWood } from './world.js';
import { surfaceRaw, surface } from './look.js';
import { leafAtlas, onAtlas } from './textures.js';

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
function toNonIndexed(g) {
  if (!g.index) return g;
  const out = g.toNonIndexed();
  out.userData = g.userData;
  return out;
}

function paint(g, hex) {
  const n = g.attributes.position.count;
  const c = new THREE.Color(hex);
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

function mergeGeos(list, living = false) {
  const geos = list.map(toNonIndexed);
  let total = 0;
  for (const g of geos) total += g.attributes.position.count;
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const col = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  // for a tree: which leaf this is, 0 to 1, or -1 for wood; and whether it is fruit
  const leaf = living && new Float32Array(total * 2).fill(-1), dice = rng(0x1eaf);
  let o = 0;
  for (const g of geos) {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.color) col.set(g.attributes.color.array, o * 3);
    else col.fill(1, o * 3, (o + n) * 3);
    // anything that brought no place on the atlas of its own is solid stuff
    if (g.userData.atlas) uv.set(g.attributes.uv.array, o * 2);
    else for (let i = o; i < o + n; i++) { uv[i * 2] = PLAIN[0]; uv[i * 2 + 1] = PLAIN[1]; }
    if (living && g.userData.leafy) {
      const which = dice();
      for (let i = o; i < o + n; i++) { leaf[i * 2] = which; leaf[i * 2 + 1] = g.userData.fruit ? 1 : 0; }
    }
    o += n;
  }
  const out = new THREE.BufferGeometry();
  if (living) out.setAttribute('leaf', new THREE.BufferAttribute(leaf, 2));
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  return out;
}

/* Bark is solid all over, so the middle of it does for anything that is
   not a leaf at all. */
const PLAIN = onAtlas('bark', 0.5, 0.5);

/* Turn the hard edges off a solid whose corners are duplicated per face:
   find the corners that are the same corner and give them one normal.
   `crease` keeps that much of the flat face, for stone. */
function soften(g, crease = 0) {
  if (g.index) g = g.toNonIndexed();
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, sum = new Map(), keys = [];
  for (let i = 0; i < p.count; i++) {
    const k = Math.round(p.getX(i) * 1e4) + ',' + Math.round(p.getY(i) * 1e4) + ',' + Math.round(p.getZ(i) * 1e4);
    keys.push(k);
    let a = sum.get(k);
    if (!a) sum.set(k, a = [0, 0, 0]);
    a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i);
  }
  for (let i = 0; i < p.count; i++) {
    const a = sum.get(keys[i]), l = Math.hypot(a[0], a[1], a[2]) || 1, w = 1 - crease;
    const x = a[0] / l * w + n.getX(i) * crease, y = a[1] / l * w + n.getY(i) * crease, z = a[2] / l * w + n.getZ(i) * crease;
    const m = Math.hypot(x, y, z) || 1;
    n.setXYZ(i, x / m, y / m, z / m);
  }
  return g;
}

/* One card of foliage: a picture of a spray of leaves on a bent sheet. The
   outline comes from the picture, so it is ragged at the size of a leaf
   for the price of two triangles. `along` runs from the twig outward. */
function card(q, w, l, at, along, side, sag = 0, segs = 1) {
  const pos = [], uv = [], idx = [];
  for (let s = 0; s <= segs; s++) {
    const t = s / segs, drop = sag * t * t * l;
    for (const e of [-0.5, 0.5]) {
      pos.push(at[0] + along[0] * l * t + side[0] * w * e,
        at[1] + along[1] * l * t + side[1] * w * e - drop,
        at[2] + along[2] * l * t + side[2] * w * e);
      uv.push(...onAtlas(q, e + 0.5, t));
    }
    if (s > 0) { const k = s * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.userData.atlas = true;
  g.userData.leafy = true;
  return g;
}

const unit = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** A card facing any way at all, centred on `at`. */
function looseCard(rnd, q, size, at) {
  const a = rnd() * Math.PI * 2, y = rnd() * 1.5 - 0.6;
  const along = unit([Math.cos(a), y, Math.sin(a)]);
  const side = unit(cross(along, [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]));
  return card(q, size, size,
    [at[0] - along[0] * size / 2, at[1] - along[1] * size / 2, at[2] - along[2] * size / 2], along, side);
}

/* Light a crown as one round mass rather than as the hundred flat cards it
   is made of: every corner faces away from the middle, and the middle and
   the underside are dark because the rest of the tree is in the way. */
function roundOff(parts, centre, reach, deep = 0.42) {
  const c = new THREE.Color();
  for (const g of parts) {
    if (!g.userData.leafy) continue;
    const p = g.attributes.position, nor = [], col = [];
    c.setHex(g.userData.hex);
    for (let i = 0; i < p.count; i++) {
      const v = [(p.getX(i) - centre[0]) / reach[0], (p.getY(i) - centre[1]) / reach[1], (p.getZ(i) - centre[2]) / reach[0]];
      const out = Math.min(1, Math.hypot(v[0], v[1], v[2]));
      let n = unit([v[0], v[1] + 0.25, v[2]]), lobe = 1;
      const h = g.userData.heart;
      if (h) {
        // a big crown is a heap of smaller ones, each with its own light side
        const m = unit([p.getX(i) - h[0], p.getY(i) - h[1], p.getZ(i) - h[2]]);
        n = unit([n[0] + m[0] * 0.8, n[1] + m[1] * 0.8, n[2] + m[2] * 0.8]);
        lobe = 0.86 + 0.20 * m[1];
      }
      nor.push(n[0], n[1], n[2]);
      const k = lobe * g.userData.tone * (deep + (1 - deep) * out * out) * (0.80 + 0.20 * Math.max(-1, Math.min(1, v[1])));
      col.push(c.r * k, c.g * k, c.b * k);
    }
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  }
}
function crownOf(parts) {
  const box = new THREE.Box3(), v = new THREE.Vector3();
  for (const g of parts) if (g.userData.leafy) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) box.expandByPoint(v.fromBufferAttribute(p, i));
  }
  const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
  // the middle of the mass is low: a crown is a dome, not a ball
  return [[c.x, c.y - s.y * 0.14, c.z], [(s.x + s.z) / 4, s.y * 0.60]];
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
/* What has been cut down, by where it stood: a number made of its place, so
   it needs nothing kept on the plant. The wood and the shrubs both ask. The
   answer to "is it there?" is no for the picture, for bodies and for the
   lens all at once, and taking the number out again brings it back. */
export const felled = new Map();
export const plantKey = it => Math.round(it.x * 8) * 131072 + Math.round(it.z * 8);
export const isFelled = it => felled.size > 0 && felled.has(plantKey(it));

class Scatter {
  constructor(scene, geometry, material, opts) {
    const {
      cell, radius, minRadius = 0, max, perCell, place,
      sector = 48, perSector = 1024, tall = 3, whole = false,
    } = opts;
    this.whole = whole;         // one set, thinned to what is in view: see `thin`
    this.scene = scene;
    this.geometry = geometry;
    this.material = material;
    this.cell = cell; this.radius = radius; this.minRadius = minRadius;
    this.max = max; this.perCell = perCell; this.place = place;
    this.sector = sector; this.perSector = whole ? max : perSector; this.tall = tall;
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
    this.round = 0;             // which refill the numbers on the items are from
  }

  /** Every plant sown within `r` of a place, felled ones too. */
  each(x, z, r, fn) {
    const c = this.cell;
    for (let j = Math.floor((z - r) / c); j <= Math.floor((z + r) / c); j++) {
      for (let i = Math.floor((x - r) / c); i <= Math.floor((x + r) / c); i++) {
        for (const it of this._cellData(i, j)) if (Math.hypot(it.x - x, it.z - z) < r) fn(it);
      }
    }
  }

  /** Draw it all again now, with whatever has been cut left out. */
  refill(px, pz) { this.lastKey = null; this.update(px, pz, 999); }

  /** One plant has changed shape: write it over where it is drawn. */
  redraw(it) {
    if (!it.mesh || it.round !== this.round) return;
    this.place(this._m, it);
    this._m.toArray(it.mesh.instanceMatrix.array, it.slot * 16);
    it.mesh.instanceMatrix.needsUpdate = true;
  }

  /** The land has changed: everything remembered about it is wrong. */
  forget() {
    this.cache.clear();
    this.lastKey = null;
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
          if (isFelled(it)) continue;
          // an item belongs to the sector it stands in, not the cell
          const sk = this.whole ? 'all' : Math.floor(it.x / S) + ':' + Math.floor(it.z / S);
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
    this.round++;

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
      if (this.whole) { this._hold(mesh, list, px, pz); continue; }
      const mArr = mesh.instanceMatrix.array;
      const cArr = mesh.instanceColor.array;
      let lo = Infinity, hi = -Infinity;
      for (let i = 0; i < list.length; i++) {
        const it = list[i];
        this.place(this._m, it);
        this._m.toArray(mArr, i * 16);
        if (this.mown) { it.mesh = mesh; it.slot = i; it.round = this.round; }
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

  /* A tile is thrown out only when all of it is out of view, and an upright
     phone sees 31 degrees of the country: most of the wood in every tile it
     drew stood off to one side. So the trees, the shrubs and the stones are
     one set to a kind, and which of them go to the graphics card is settled
     one by one. That is fewer draws as well, because there are no tiles.

     `_hold` works out where everything stands, once a refill, nearest first
     so that what is near hides what is far. `thin` picks. */
  _hold(mesh, list, px, pz) {
    const n = list.length, ball = this.geometry.boundingSphere || (this.geometry.computeBoundingSphere(), this.geometry.boundingSphere);
    if (!this.held || this.held.room < n) {
      const room = Math.min(this.max, Math.ceil(n * 1.5) + 16);
      this.held = { room, m: new Float32Array(room * 16), c: new Float32Array(room * 3), s: new Float32Array(room * 4) };
      mesh.frustumCulled = false;                  // it has been seen to already
      /* Drawn, it is only as long as what is in view. Whatever comes after
         that is out of sight and throws a shadow that is not. */
      mesh.onBeforeRender = () => { mesh.count = this.inView; };
      mesh.onAfterRender = () => { mesh.count = this.drawn; };
    }
    const h = this.held;
    list.sort((a, b) => (a.x - px) ** 2 + (a.z - pz) ** 2 - (b.x - px) ** 2 - (b.z - pz) ** 2);
    list.forEach((it, i) => {
      this.place(this._m, it);
      this._m.toArray(h.m, i * 16);
      h.c[i * 3] = it.r; h.c[i * 3 + 1] = it.g; h.c[i * 3 + 2] = it.b;
      _at.copy(ball.center).applyMatrix4(this._m).toArray(h.s, i * 4);
      h.s[i * 4 + 3] = ball.radius * this._m.getMaxScaleOnAxis() + SWAY;
    });
    h.n = n;
    this.stale = true;
  }

  /** Send for drawing what `view` can see, then what only throws a shadow
      into it. */
  thin(view) {
    const mesh = this.live.get('all');
    if (!mesh || !(this.stale || this.seenAs !== view.round)) return;
    this.stale = false; this.seenAs = view.round;
    const { n, m, c, s } = this.held, M = mesh.instanceMatrix, C = mesh.instanceColor, late = _late;
    let k = 0;
    const send = i => {
      for (let q = 0; q < 16; q++) M.array[k * 16 + q] = m[i * 16 + q];
      for (let q = 0; q < 3; q++) C.array[k * 3 + q] = c[i * 3 + q];
      k++;
    };
    late.length = 0;
    for (let i = 0; i < n; i++) {
      const x = s[i * 4], y = s[i * 4 + 1], z = s[i * 4 + 2], r = s[i * 4 + 3];
      if (view.sees(x, y, z, r)) send(i);
      else if (this.castShadow && view.shades(x, y, z, r)) late.push(i);
    }
    this.inView = k;
    for (const i of late) send(i);
    this.drawn = mesh.count = k;
    mesh.visible = k > 0;
    for (const [a, w] of [[M, 16], [C, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, k * w); a.needsUpdate = true; }
  }
}
const _at = new THREE.Vector3(), _late = [];
const SWAY = 0.6;           // how far the wind carries the edge of a crown

/* What the camera sees, with something to spare all round, so that the sets
   are picked over again only when it has turned or gone further than that. */
const SPARE = { turn: 0.10, wide: 0.02, go: 4 };
export class View {
  constructor() {
    this.round = 0;
    this.eye = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.sun = new THREE.Vector3();
    this.sides = [0, 1, 2, 3].map(() => new THREE.Vector3());
    this.right = new THREE.Vector3(); this.up = new THREE.Vector3();
    this.across = this.high = -1; this.reach = -1;
    this._e = new THREE.Vector3(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3(); this._m = new THREE.Matrix4();
  }
  /** `reach` is half the width of the shadow map, or 0 for no shadows. */
  look(camera, light, reach) {
    camera.updateMatrixWorld();
    camera.matrixWorld.decompose(this._e, this._q, this._s);
    const P = camera.projectionMatrix.elements, across = Math.atan(1 / P[0]), high = Math.atan(1 / P[5]);
    const sun = this._s.copy(light.position).sub(light.target.position).normalize();
    if (reach === this.reach && this._e.distanceTo(this.eye) < SPARE.go && this._q.angleTo(this.q) < SPARE.turn
      && Math.abs(across - this.across) < SPARE.wide && Math.abs(high - this.high) < SPARE.wide
      && sun.dot(this.sun) > 0.9998) return;                 // about a degree
    this.round++;
    this.eye.copy(this._e); this.q.copy(this._q); this.sun.copy(sun);
    this.across = across; this.high = high; this.reach = reach;
    // the four sides of the picture, each looking inward
    const [l, r, b, t] = this.sides;
    l.set(Math.cos(across), 0, -Math.sin(across)); r.set(-Math.cos(across), 0, -Math.sin(across));
    b.set(0, Math.cos(high), -Math.sin(high)); t.set(0, -Math.cos(high), -Math.sin(high));
    for (const p of this.sides) p.applyQuaternion(this.q);
    // and the two ways across the shadow map, which is centred on the eye
    this._m.lookAt(light.position, light.target.position, light.shadow.camera.up);
    this.right.setFromMatrixColumn(this._m, 0); this.up.setFromMatrixColumn(this._m, 1);
  }
  sees(x, y, z, r) {
    x -= this.eye.x; y -= this.eye.y; z -= this.eye.z;
    const room = -(r + SPARE.go + Math.hypot(x, y, z) * (SPARE.turn + SPARE.wide));
    for (const p of this.sides) if (p.x * x + p.y * y + p.z * z < room) return false;
    return true;
  }
  shades(x, y, z, r) {
    if (!this.reach) return false;
    x -= this.eye.x; y -= this.eye.y; z -= this.eye.z;
    const room = r + SPARE.go + this.reach * 1.05, { right, up } = this;
    return Math.abs(right.x * x + right.y * y + right.z * z) < room && Math.abs(up.x * x + up.y * y + up.z * z) < room;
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

/* What stands in the grass has grass growing up against it. A stone in a
   clean ring of turf looks set down this morning; the game hands over the
   foot of each one, and the near and middle bands and the shrubs plant
   round it. Kept in 64 m squares so a cell only asks its neighbours. */
const FEET = new Map(), FOOT = 64;
export function growRound(feet) {
  FEET.clear();
  for (const f of feet) {
    const k = Math.floor(f[0] / FOOT) + ':' + Math.floor(f[1] / FOOT);
    if (!FEET.has(k)) FEET.set(k, []);
    FEET.get(k).push(f);
  }
}
function feetIn(x0, z0, c) {
  const out = [];
  for (let i = Math.floor(x0 / FOOT); i <= Math.floor((x0 + c) / FOOT); i++) {
    for (let j = Math.floor(z0 / FOOT); j <= Math.floor((z0 + c) / FOOT); j++) {
      for (const f of FEET.get(i + ':' + j) || []) {
        if (f[0] >= x0 && f[0] < x0 + c && f[1] >= z0 && f[1] < z0 + c) out.push(f);
      }
    }
  }
  return out;
}

/* Grass takes its base colour from the country it grows in. */
/* scratch, so placing ten thousand tufts allocates nothing */
const TILT = new THREE.Matrix4();
const SCL = new THREE.Vector3();
const DRY = new THREE.Color(0xc0ae6a);
const LUSH = new THREE.Color(0x668c42);

const GRASS_TINT = {
  [BIOME.FIELD]: 0xb4b674, [BIOME.FOREST]: 0x9ca668, [BIOME.MARSH]: 0x96b064,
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
    { vertexColors: true, kind: 'foliage', side: THREE.DoubleSide, grain: 0, sinks: true },
    m => addWind(m, { amount: 0.3, height: 0.5, sharpness: 1.7, fade: [46, 60] }));

  const tint = new THREE.Color();
  /* Two bands of the same grass. Close in you get the full seven-blade
     tuft; past thirty metres a blade is under a pixel wide, so the far
     band uses three and nobody can tell. */
  const band = (geo, minRadius, radius, per, max, cell, round) => new Scatter(scene, geo, mat, {
    /* A sector has to hold all that is sown in it. The near band sows 2080
       in a full one; at 1400 the rest were dropped and left bare squares. */
    cell, radius, minRadius, max, sector: 24, perSector: 2300, tall: 1.0,
    perCell(cx, cz, c) {
      const bx = cx * c, bz = cz * c;
      const h0 = heightAt(bx + c / 2, bz + c / 2);
      if (h0 < 0.9 || h0 > 180) return [];
      const b = biomeAt(bx + c / 2, bz + c / 2, h0, 0);
      const d = grassDensity(bx, bz, h0, b);
      if (d <= 0) return [];
      const n = Math.round(d * per);
      const out = [];
      const plant = (x, z, i) => {
        const h = heightAt(x, z);
        if (h < 0.8) return;
        if (roadDist(x, z) < 6.0) return;      // the road is walked bare
        if ((townDist(x, z) < 4 && !inCourt(x, z)) || trodden(x, z)) return;        // nor does grass grow in a street
        if (washAt(x, z) > 0.15 + hash2(cx * 29, cz * 23 + i, 41) * 0.5) return;   // nor in a washed-out gully
        const s = slopeAt(x, z, 2.0);
        if (s.steep > 0.22 + hash2(cx * 17 + i, cz * 19, 37) * 0.10) return;   // thins out as the soil does
        /* Variety per tuft rather than per biome: brightness, then a
           drift toward dry straw or deep shade, so a field is made of
           clumps that have had different weather rather than one
           colour at ten thousand brightnesses. */
        tint.setHex(GRASS_TINT[b] ?? 0x9cc45c);
        const dry = hash2(cx * 5 + i, cz * 7 - i, 23);
        if (dry > 0.70) tint.lerp(DRY, (dry - 0.70) / 0.30 * 0.62);
        else if (dry < 0.20) tint.lerp(LUSH, (0.20 - dry) / 0.20 * 0.45);
        const wheat = wheatAt(x, z) > 0.5;
        if (wheat) tint.setRGB(1.42, 0.88, 0.86);              // over one, because the blade itself is green
        const v = 0.76 + hash2(cx + i, cz - i, 9) * 0.46;
        /* Height moves in broad swathes across the field, not per
           plant. That slow banding is most of what makes a meadow look
           like a meadow instead of a texture of identical clumps. */
        const swathe = 0.74 + (Math.sin(x * 0.047 + Math.cos(z * 0.031) * 1.7) * 0.5 + 0.5) * 0.52;
        const sw = 0.80 + hash2(cx * 3 + i, cz * 5, 19) * 0.55;
        const sh = wheat ? 1.05 + hash2(cx * 3 + i, cz * 5, 29) * 0.2 : swathe * (0.80 + hash2(cx * 3 + i, cz * 5, 29) * 0.48);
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
      };
      for (let i = 0; i < n; i++) {
        plant(bx + hash2(cx * 97 + i, cz * 31, 3) * c, bz + hash2(cx * 13, cz * 71 + i, 5) * c, i);
      }
      if (round) {
        let i = n;
        for (const [fx, fz, r] of feetIn(bx, bz, c)) {
          const m = Math.round((9 + r * 18) * Math.min(1, d * 1.4));
          for (let k = 0; k < m; k++, i++) {
            const a = (k + hash2(cx * 7 + i, cz * 3, 47)) / m * Math.PI * 2;
            const q = r * (0.8 + hash2(cx * 5, cz * 9 + i, 53) * 0.45);
            plant(fx + Math.cos(a) * q, fz + Math.sin(a) * q, i);
          }
        }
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
  const near = band(tuftGeometry(8, 2, 0.46), 0, 20, 130, 9000, 6.0, true);
  const mid = band(tuftGeometry(5, 2, 0.54), 18, 42, 90, 12000, 7.0, true);
  const far = band(tuftGeometry(3, 2, 0.66), 40, 60, 45, 8000, 9.0);
  // the tall stuff, thin on the ground and only where you can see it
  const stems = band(stemGeometry(3), 0, 26, 18, 2000, 8.0);
  const all = [near, mid, far, stems];
  for (const b of all) b.mown = true;
  let cut = [];
  return {
    bands: all,
    update(px, pz, budget) { for (const b of all) b.update(px, pz, budget); },
    /** Cut what `under(x, z)` says the blade went through, within `r` of a
        place, down to stubble. Every band is cut, or the grass would stand
        up again as he walked away and a farther band took over. Says how
        many clumps fell. */
    mow(x, z, r, under, now) {
      let n = 0;
      for (const b of all) b.each(x, z, r, it => {
        if (it.tall || !under(it.x, it.z)) return;
        it.tall = it.sh;
        it.sh = Math.min(it.sh, 0.13 + (it.rot * 7 % 1 + 1) % 1 * 0.09);
        b.redraw(it); cut.push([it, b, now]); n++;
      });
      return n;
    },
    /** It comes back when it has had time to and nobody is looking. */
    regrow(px, pz, before) {
      cut = cut.filter(([it, b, t]) => {
        if (t > before || Math.hypot(it.x - px, it.z - pz) < 64) return true;
        it.sh = it.tall; it.tall = 0; b.redraw(it);
        return false;
      });
    },
    /** A new land, or a new file on this one. */
    forget() { for (const b of all) b.forget(); cut = []; },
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
  const pos = [], idx = [], nor = [], uv = [], ring = sides + 1;     // one more, to close the bark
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
    for (let k = 0; k < ring; k++) {
      const a = k / sides * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const nx = sx * ca + tx * sa, ny = sy * ca + ty * sa, nz = sz * ca + tz * sa;
      pos.push(bx + nx * r, by + ny * r, bz + nz * r);
      nor.push(nx, ny, nz);
      uv.push(...onAtlas('bark', k / sides, t));
    }
    if (s > 0) {
      const b0 = (s - 1) * ring, b1 = s * ring;
      for (let k = 0; k < sides; k++) {
        const n = k + 1;
        idx.push(b0 + k, b1 + k, b0 + n, b0 + n, b1 + k, b1 + n);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.userData.atlas = true;
  // where the limb ends, so the caller can hang the next one off it
  const tipX = ax * len * 0.5, tipZ = az * len * 0.5;
  g.userData.tip = [tipX, len, tipZ];
  g.userData.dir = [ax, 1, az];
  return g;
}

/* A limb through given points: for anything that does not go more or less
   straight up. The bark runs up and back down the atlas from ring to ring,
   so a long trunk is not wearing one stretched copy of it. */
function tube(pts, r0, r1, sides, hex, bark = 'bark') {
  const pos = [], nor = [], uv = [], idx = [], n = pts.length - 1, ring = sides + 1;
  const whole = unit([pts[n][0] - pts[0][0], pts[n][1] - pts[0][1], pts[n][2] - pts[0][2]]);
  const ref = Math.abs(whole[1]) > 0.7 ? [1, 0, 0] : [0, 1, 0];
  for (let s = 0; s <= n; s++) {
    const a = pts[Math.max(0, s - 1)], b = pts[Math.min(n, s + 1)], r = r0 + (r1 - r0) * s / n;
    const dir = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    const u = unit(cross(dir, ref)), v = cross(dir, u);
    for (let k = 0; k < ring; k++) {
      const t = k / sides * Math.PI * 2, c = Math.cos(t), d = Math.sin(t);
      const m = [u[0] * c + v[0] * d, u[1] * c + v[1] * d, u[2] * c + v[2] * d];
      pos.push(pts[s][0] + m[0] * r, pts[s][1] + m[1] * r, pts[s][2] + m[2] * r);
      nor.push(...m);
      uv.push(...onAtlas(bark, k / sides, s % 2));
    }
    if (s) for (let k = 0; k < sides; k++) {
      const p = (s - 1) * ring + k, q = p + ring;
      idx.push(p, p + 1, q, p + 1, q + 1, q);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.userData.atlas = true;
  return paint(g, hex);
}

/** Points from a to b, bowed by `sag` in the middle and knocked about a bit. */
function limbPath(a, b, sag, n, rnd, jog = 0) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, w = 4 * t * (1 - t), j = i && i < n ? jog : 0;
    out.push([a[0] + (b[0] - a[0]) * t + (rnd() - 0.5) * j,
      a[1] + (b[1] - a[1]) * t - sag * w, a[2] + (b[2] - a[2]) * t + (rnd() - 0.5) * j]);
  }
  return out;
}
const along = (path, y) => {        // where a trunk is at a given height
  for (let i = 1; i < path.length; i++) if (path[i][1] >= y) {
    const a = path[i - 1], b = path[i], t = Math.max(0, (y - a[1]) / (b[1] - a[1]));
    return [a[0] + (b[0] - a[0]) * t, y, a[2] + (b[2] - a[2]) * t];
  }
  return path[path.length - 1];
};

/* What makes one tree not another is where the leaves are, seen from far
   enough off that no leaf can be made out. So a species is an outline first:
   `shape(t)` is how wide the crown is from its bottom (0) to its top (1),
   and it is filled with clumps, each on a bough that comes off the trunk at
   the angle that kind of tree grows them (`rise`: metres the bough climbs on
   its way out, negative for one that hangs).

   The far tree is the same call with `far` set: the same clumps from the
   same dice, in fewer and bigger cards, with the small wood left off. */
function crown(parts, far, cfg) {
  const { seed, trunk, lo, hi, shape, clumps, cards, size, q = 'leaf', hexes, rise = 1, inner = 0.55,
    bough = 0.09, bark = 'bark', barkHex, lay = 'loose', drop = 0.2, squash = 0.7 } = cfg;
  for (let i = 0; i < clumps; i++) {
    const rnd = rng(seed + i * 7919);
    const t = (i + 0.5) / clumps, y = lo + (hi - lo) * t;
    // the golden angle, so no two clumps in a row share a side
    const a = i * 2.39996 + rnd() * 0.5, r = shape(t) * (inner + (1 - inner) * Math.sqrt(rnd()));
    const stem = along(trunk, Math.max(lo * 0.72, y - rise));
    const at = [stem[0] + Math.cos(a) * r, y + (rnd() - 0.5) * 0.4, stem[2] + Math.sin(a) * r];
    if (bough && r > 0.5 && (!far || i % 2 === 0)) {
      parts.push(tube(limbPath(stem, at, rise > 0 ? r * 0.10 : -r * 0.12, far ? 1 : 2, rnd, 0.12),
        bough, bough * 0.35, 3, barkHex, bark));
    }
    const n = far ? Math.max(1, Math.round(cards * 0.4)) : cards, big = size * (far ? 1.34 : 1);
    const hex = hexes[(rnd() * hexes.length) | 0], tone = 0.86 + rnd() * 0.26;
    for (let k = 0; k < n; k++) {
      const s = big * (0.82 + rnd() * 0.36), j = s * 0.42;
      let g;
      if (lay === 'loose') {
        g = looseCard(rnd, q, s, [at[0] + (rnd() - 0.5) * j * 2, at[1] + (rnd() - 0.5) * j * 2 * squash, at[2] + (rnd() - 0.5) * j * 2]);
      } else {
        // 'flat' lies out along the bough; 'hang' falls from it; 'up' stands
        const b = a + (rnd() - 0.5) * (lay === 'flat' ? 1.6 : 6.3), out = [Math.cos(b), 0, Math.sin(b)];
        const dir = lay === 'flat' ? unit([out[0], 0.18 - rnd() * 0.3, out[2]])
          : lay === 'hang' ? unit([out[0] * 0.10, -1, out[2] * 0.10]) : unit([out[0] * 0.32, 1, out[2] * 0.32]);
        const flat = [-out[2], lay === 'flat' ? (rnd() - 0.5) * 0.9 : 0, out[0]];
        const len = lay === 'hang' ? cfg.fall * (0.55 + rnd() * 0.65) * Math.min(1, (at[1] - 0.5) / cfg.fall) : s;
        const root = lay === 'flat' ? [at[0] - out[0] * s * 0.5, at[1], at[2] - out[2] * s * 0.5]
          : lay === 'hang' ? [at[0] + out[0] * s * 0.35, at[1] + 0.25, at[2] + out[2] * s * 0.35]
            : [at[0], at[1] - s * 0.5, at[2]];
        g = card(q, s, len, root, dir, unit(flat), lay === 'hang' ? 0 : drop, lay === 'flat' && !far ? 2 : 1);
      }
      g.userData.fruit = cfg.fruit;
      g.userData.hex = hex; g.userData.tone = tone * (0.94 + rnd() * 0.12); g.userData.heart = at;
      parts.push(g);
    }
  }
}
const treeOf = (parts, deep) => { const [c, r] = crownOf(parts); roundOff(parts, c, r, deep); return mergeGeos(parts, true); };

/* --- the broadleaves --- */

/* Oak: wider than it is tall. The trunk gives up early and becomes five or
   six great limbs, and the crown is a heap of separate masses. */
function oak(far) {
  const parts = [], rnd = rng(0x0a7), bark = 0x75604a;
  const top = [0.15, 2.3, -0.1];
  parts.push(tube([[0, -0.3, 0], [0.02, 0.5, 0], [0.1, 1.5, -0.05], top], 0.66, 0.44, far ? 5 : 9, bark));
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 + (rnd() - 0.5) * 0.6, r = 2.4 + rnd() * 1.4, y = 3.7 + rnd() * 1.7;
    const end = [Math.cos(a) * r, y, Math.sin(a) * r];
    parts.push(tube(limbPath([top[0], 1.9, top[2]], end, 0.35, far ? 2 : 4, rnd, far ? 0 : 0.35), 0.30, 0.09, far ? 3 : 5, bark));
  }
  const trunk = [[0, 0, 0], [0.15, 2.4, -0.1], [0.15, 7.6, -0.1]];
  crown(parts, far, { seed: 0x0a7, trunk, lo: 2.9, hi: 7.4, clumps: 25, cards: 7, size: 2.1, barkHex: bark, rise: 1.2, bough: 0.07,
    shape: t => 4.3 * Math.sqrt(Math.max(0, 1 - (t * 0.96) ** 2.2)), inner: 0.45,
    hexes: [0x4f8038, 0x5a8c3e, 0x47742f, 0x688f3c] });
  return treeOf(parts, 0.46);
}

/* Birch: two or three white stems from one root, and leaves so thin on
   them that the stems show the whole way up. The first to turn. */
function birch(far) {
  const parts = [];
  [[0.7, 9.6, 0.3, 0.17], [-0.9, 8.4, 0.5, 0.14], [0.1, 7.2, -1.1, 0.12]].forEach(([x, h, z, r], i) => {
    const trunk = [0, 1, 2, 3, 4, 5].map(k => { const t = k / 5; return [x * (0.15 + t * t), -0.3 + h * t, z * (0.15 + t * t)]; });
    parts.push(tube(far ? [trunk[0], trunk[2], trunk[4], trunk[5]] : trunk, r, 0.03, far ? 4 : 7, 0xf2eee4, 'pale'));
    crown(parts, far, { seed: 0xb1 + i * 101, trunk, lo: h * 0.30, hi: h * 1.0, clumps: 11 - i * 2, cards: 4, size: 1.45, q: 'spray',
      barkHex: 0x6a5546, bough: 0.035, rise: 0.9, lay: 'loose', squash: 1.3,
      shape: t => 1.35 * Math.pow(Math.sin(Math.PI * (0.10 + t * 0.86)), 0.7),
      hexes: [0x88a84a, 0x96b254, 0x7c9e44, 0x8fae58] });
  });
  return treeOf(parts, 0.62);
}

/* Beech: a smooth grey column and a great egg of leaf that starts just over
   your head and lies in level sheets, the lightest green in the wood. */
function beech(far) {
  const parts = [];
  const trunk = [[0, -0.3, 0], [0.05, 1.8, 0], [0, 4, 0.08], [0.1, 6.5, 0], [0.05, 10, 0]];
  parts.push(tube(trunk, 0.46, 0.06, far ? 5 : 9, 0x8d8a84, 'pale'));
  crown(parts, far, { seed: 0xbee, trunk, lo: 1.7, hi: 10.4, clumps: 30, cards: 5, size: 2.0, barkHex: 0x7d7871, bough: 0.07,
    rise: 0.9, lay: 'flat', drop: 0.24, shape: t => 3.0 * Math.pow(Math.sin(Math.PI * (0.20 + t * 0.76)), 0.75),
    hexes: [0x7fa644, 0x8cb04a, 0x739a3e, 0x9ab650] });
  return treeOf(parts, 0.40);
}

/* Maple: a round-shouldered crown on a forked trunk. */
function maple(far) {
  const parts = [], bark = 0x6f625a;
  const trunk = [[0, -0.3, 0], [-0.05, 1.3, 0], [0.1, 3.4, 0.1], [0, 7.4, 0]];
  parts.push(tube(trunk, 0.30, 0.05, far ? 4 : 7, bark));
  crown(parts, far, { seed: 0x3a9, trunk, lo: 2.0, hi: 7.6, clumps: 22, cards: 6, size: 1.6, barkHex: bark, bough: 0.08, rise: 1.5,
    shape: t => 2.5 * Math.pow(Math.sin(Math.PI * (0.16 + t * 0.78)), 0.6),
    hexes: [0x5c8c3e, 0x6a9a46, 0x528238] });
  return treeOf(parts, 0.42);
}

/* Poplar: a green flame. Every bough goes straight up. */
function poplar(far) {
  const parts = [];
  const trunk = [[0, -0.3, 0], [0.04, 3, 0], [0, 6, 0.06], [0.05, 9, 0], [0, 12.4, 0]];
  parts.push(tube(trunk, 0.27, 0.04, far ? 4 : 7, 0x857a66));
  crown(parts, far, { seed: 0x909, trunk, lo: 1.5, hi: 12.4, clumps: 26, cards: 4, size: 1.75, barkHex: 0x857a66, bough: 0.04, rise: 1.6,
    lay: 'up', drop: 0, shape: t => 1.0 * Math.pow(Math.sin(Math.PI * (0.14 + t * 0.84)), 0.6),
    hexes: [0x86a844, 0x94b24e, 0x789c3e] });
  return treeOf(parts, 0.46);
}

/* Willow: the leaves hang from it like wet hair. */
function willow(far) {
  const parts = [], rnd = rng(0x3177), bark = 0x7a6a50;
  parts.push(tube([[0, -0.3, 0], [0.15, 0.9, 0], [0.45, 2.0, 0.1], [0.5, 3.0, 0.1]], 0.55, 0.34, far ? 5 : 8, bark));
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 + rnd() * 0.5, r = 1.8 + rnd() * 0.7;
    parts.push(tube(limbPath([0.5, 2.8, 0.1], [0.5 + Math.cos(a) * r, 5.0 + rnd() * 0.7, 0.1 + Math.sin(a) * r], -0.5, far ? 2 : 3, rnd), 0.2, 0.06, 3, bark));
  }
  const trunk = [[0.5, 0, 0.1], [0.5, 8, 0.1]];
  crown(parts, far, { seed: 0x3177, trunk, lo: 4.0, hi: 6.5, clumps: 30, cards: 5, size: 1.25, q: 'strand', barkHex: bark, bough: 0,
    lay: 'hang', fall: 3.9, shape: t => 3.4 * Math.sqrt(Math.max(0, 1 - t * t * 0.9)), inner: 0.6,
    hexes: [0x9db35a, 0x8ca854, 0xb0bd66, 0x7f9c50] });
  // the roof they hang from
  crown(parts, far, { seed: 0x3178, trunk, lo: 5.4, hi: 6.6, clumps: 9, cards: 4, size: 1.7, q: 'spray', barkHex: bark, bough: 0,
    shape: t => 2.7 * (1 - t * 0.8), hexes: [0x9db35a, 0x8ca854] });
  return treeOf(parts, 0.44);
}

/* Rowan: hardly more than a big shrub, white with flower in spring and hung
   with red from the end of summer until the birds have had it. */
function rowan(far) {
  const parts = [];
  [[0.9, 4.3, 0.2], [-0.7, 3.9, 0.7], [-0.2, 4.6, -0.9]].forEach(([x, h, z], i) => {
    const trunk = [0, 1, 2, 3].map(k => { const t = k / 3; return [x * (0.1 + t), -0.2 + h * t, z * (0.1 + t)]; });
    parts.push(tube(trunk, 0.10, 0.03, far ? 3 : 5, 0x7f756c));
    crown(parts, far, { seed: 0x50a + i * 67, trunk, lo: 1.5, hi: h, clumps: 7, cards: 4, size: 1.2, q: 'spray', barkHex: 0x7f756c, bough: 0.03,
      rise: 0.6, shape: t => 1.15 * Math.sin(Math.PI * (0.2 + t * 0.7)), hexes: [0x6f9446, 0x7c9e4c, 0x648a40] });
    crown(parts, far, { seed: 0x51a + i * 67, trunk, lo: 1.8, hi: h * 0.96, clumps: far ? 3 : 7, cards: 2, size: 0.42, q: 'berry', barkHex: 0, bough: 0,
      shape: () => 1.3, inner: 0.9, fruit: 1, hexes: [0xffffff] });
  });
  return treeOf(parts, 0.60);
}

/* --- the evergreens --- */

/* A conifer: one leader and tiers of boughs off it, long and level low
   down, short and lifted toward the top. */
function tiered({ far, seed, tall, tiers, boughs, wide, from, reach, lift, cross2, bark, hexes, q = 'needle', deep = 0.4 }) {
  const parts = [], rnd = rng(seed), sides = far ? 4 : 7;
  parts.push(tube([[0, -0.3, 0], [0.05, tall * 0.33, 0], [0, tall * 0.66, 0.04], [0, tall, 0]], tall * 0.026, 0.025, sides, bark));
  const add = (g, hex, tone) => { g.userData.hex = hex; g.userData.tone = tone; parts.push(g); };
  for (let w = 0; w < tiers; w++) {
    const t = w / (tiers - 1), y = from + (1 - (1 - t) ** 1.25) * (tall - from - 0.35);     // closer together as they get shorter
    const span = reach * (1 - t) ** 0.85 + 0.42, n = Math.max(3, Math.round(boughs * (1 - t * 0.45)));
    for (let i = 0; i < n; i++) {
      const a = (i + (w % 2) * 0.5 + (rnd() - 0.5) * 0.4) / n * Math.PI * 2;
      const l = span * (0.78 + rnd() * 0.42), up = lift[0] + t * (lift[1] - lift[0]);
      const dir = unit([Math.cos(a), up, Math.sin(a)]);
      const side = unit([-Math.sin(a), rnd() * 0.5 - 0.25, Math.cos(a)]);
      const hex = hexes[(rnd() * hexes.length) | 0], tone = 0.84 + rnd() * 0.32;
      add(card(q, l * wide, l, [0, y, 0], dir, side, 0.22, far ? 1 : 2), hex, tone);
      // a second sheet on edge, so a bough seen from its own level is not a line
      if (cross2) add(card(q, l * 0.62, l, [0, y, 0], dir, unit(cross(dir, side)), 0.22, 1), hex, tone);
    }
  }
  // the leader is dressed to its tip, or the tree ends in a bare stick
  for (let i = 0; i < 2; i++) add(card(q, 0.5, 1.0, [0, tall - 0.6, 0], [0, 1, 0], i ? [1, 0, 0] : [0, 0, 1]), hexes[0], 0.9);
  roundOff(parts, [0, from + 0.6, 0], [reach + 0.1, (tall - from) * 0.78], deep);
  return mergeGeos(parts, true);
}
/* Spruce: a narrow dark spire, skirts to the ground. */
const spruce = far => tiered({ far, seed: 0x2bf1, tall: 10.5, tiers: far ? 13 : 15, boughs: far ? 5 : 8, wide: far ? 1.35 : 0.86,
  from: 0.9, reach: 2.0, lift: [-0.62, 0.35], cross2: !far, bark: 0x5f4d3e, hexes: [0x3f7058, 0x4a7d62, 0x376450] });
/* Larch: the conifer that drops its needles, and goes gold before it does.
   Open enough to see the hill through. */
const larch = far => tiered({ far, seed: 0x1a7c, tall: 9.4, tiers: far ? 10 : 13, boughs: far ? 5 : 8, wide: far ? 1.0 : 0.72,
  from: 1.6, reach: 1.7, lift: [-0.25, 0.55], cross2: !far, bark: 0x75604e, q: 'tuft',
  hexes: [0x6c9a56, 0x7aa660, 0x628e50], deep: 0.6 });

/* Hill pine: a crooked bare trunk the colour of a fox, and a few flat
   shelves of needle at different heights, all on the side away from the wind. */
function pine(far) {
  const parts = [], bark = 0xb06a42;
  const trunk = [[0, -0.3, 0], [0.25, 2, 0.1], [0.05, 4.2, 0.2], [0.7, 6.4, 0], [1.1, 8.6, -0.1]];
  parts.push(tube(trunk, 0.31, 0.09, far ? 4 : 7, bark));
  const shelf = [[2.7, 4.7, 0.4, 1.45], [-1.5, 5.9, 0.9, 1.25], [0.9, 6.9, -1.9, 1.35], [2.6, 7.7, -0.3, 1.35], [0.4, 8.9, 0.5, 1.6], [1.6, 9.4, -0.4, 1.3]];
  shelf.forEach(([x, y, z, w], i) => {
    const rnd = rng(0x91e + i * 31), from = along(trunk, y - 1.0);
    parts.push(tube(limbPath(from, [x, y - 0.1, z], 0.2, far ? 1 : 3, rnd, 0.1), 0.10, 0.04, far ? 3 : 4, bark));
    const n = far ? 5 : 13, hex = [0x4b7a50, 0x568450, 0x436e4c][i % 3];
    for (let k = 0; k < n; k++) {
      const a = k * 2.4, d = Math.sqrt((k + 0.2) / n) * w, s = (far ? 1.75 : 1.25) * (0.85 + rnd() * 0.3);
      const at = [x + Math.cos(a) * d, y + (rnd() - 0.3) * 0.35, z + Math.sin(a) * d];
      const g = looseCard(rnd, 'tuft', s, at);
      g.userData.hex = hex; g.userData.tone = 0.86 + rnd() * 0.28; g.userData.heart = [x, y - 0.5, z];
      parts.push(g);
    }
  });
  // two dead stubs below, where shelves used to be
  if (!far) for (const [y, x, z] of [[2.6, -0.9, 0.3], [3.6, 0.9, -0.5]]) {
    const a = along(trunk, y); parts.push(tube([a, [a[0] + x, y + 0.25, a[2] + z]], 0.05, 0.015, 3, 0x8b7c70));
  }
  return treeOf(parts, 0.5);
}

function palm(far) {
  const parts = [];
  const rnd = rng(0x7c31);
  // the trunk leans and curves, and the fronds droop from one crown
  const trunk = limbGeo(6.6, 0.26, 0.15, far ? 4 : 8, { x: 0.42, z: 0.2 }, far ? 3 : 6);
  parts.push(paint(trunk, 0x9a7c56));
  const top = trunk.userData.tip;
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2 + rnd() * 0.3, len = 2.7 + rnd() * 1.1;
    const g = card('frond', 1.25, len, top, unit([Math.cos(a), 0.15 + rnd() * 0.75, Math.sin(a)]),
      [-Math.sin(a), 0, Math.cos(a)], 0.55 + rnd() * 0.3, far ? 2 : 4);
    g.userData.hex = rnd() < 0.5 ? 0x6fa858 : 0x7db564; g.userData.tone = 0.85 + rnd() * 0.3;
    parts.push(g);
  }
  roundOff(parts, [top[0], top[1] - 1, top[2]], [2.6, 2.2], 0.6);
  return mergeGeos(parts, true);
}

/* Standing deadwood: a grey snag, broken off at the top. */
function deadTree(far) {
  const parts = [], rnd = rng(0x9d04), bark = 0x8a8176;
  const trunk = [[0, -0.3, 0], [0.1, 1.6, 0], [-0.1, 3.4, 0.15], [0.35, 5.4, 0.1]];
  parts.push(tube(trunk, 0.32, 0.13, far ? 4 : 7, bark));
  for (let i = 0; i < 7; i++) {
    const y = 1.9 + i * 0.52, a = i * 2.4, r = 2.1 - i * 0.17 + rnd() * 0.5, s = along(trunk, y);
    const end = [s[0] + Math.cos(a) * r, y + 0.7 + rnd() * 0.9, s[2] + Math.sin(a) * r];
    const path = limbPath(s, end, 0.3, far ? 2 : 3, rnd, 0.25);
    parts.push(tube(path, 0.10, 0.025, 3, bark));
    if (!far) for (let k = 0; k < 2; k++) {
      const m = path[1 + k], b = a + (k ? 0.9 : -0.9);
      parts.push(tube([m, [m[0] + Math.cos(b) * 0.8, m[1] + 0.35 + rnd() * 0.5, m[2] + Math.sin(b) * 0.8]], 0.04, 0.012, 3, bark));
    }
  }
  return mergeGeos(parts);
}

/* Which tree grows where. `like(h, b, eld)` is how much a species wants a
   spot: h metres above the sea, b the biome, eld how deep in the old wood.
   They are weighed against each other for every spot, so adding a species
   changes what a wood is made of and never how thick it is.

   Trees also keep company: `grove` is how strongly a kind sticks to its own
   patches of country, so you walk out of the oaks and into a stand of
   birch rather than through an even mixture of everything. */
const { FIELD, FOREST, MARSH, HIGHLAND, SNOW, BEACH, DESERT, VOLCANO } = BIOME;
const low = (h, a, b) => 1 - smoothBand(h, a, b);
export const SPECIES = [
  { name: 'oak', make: oak,
    year: { summer: 0x568338, late: 0.02, hold: 0.10, spring: 0x92b84c, autumn: [0xa8702e, 0x8c5e2c] }, radius: 1.15, room: 3.0, grove: 0.5,
    like: (h, b, eld) => (b === FIELD ? 1.0 : b === FOREST ? 0.8 + eld * 1.6 : 0) * low(h, 50, 105) },
  { name: 'birch', make: birch,
    year: { summer: 0x8aa94e, late: -0.03, spring: 0xaad468, autumn: [0xe6c23c, 0xd4a830] }, radius: 0.55, room: 1.6, grove: 1,
    like: (h, b, eld) => (b === FOREST ? 1.0 - eld * 0.9 : b === FIELD ? 0.7 : b === HIGHLAND ? 0.5 : 0) * low(h, 85, 130) },
  { name: 'beech', make: beech,
    year: { summer: 0x86a947, late: 0.01, spring: 0xa8d860, autumn: [0xd89a3a, 0xb86e30] }, radius: 0.85, room: 2.5, grove: 1,
    like: (h, b, eld) => (b === FOREST ? 0.7 + eld * 0.5 : b === FIELD ? 0.35 : 0) * low(h, 50, 100) },
  { name: 'maple', make: maple,
    year: { summer: 0x5d8d3e, late: -0.01, spring: 0x96bc50, autumn: [0xcc3a22, 0xe08a30] }, radius: 0.65, room: 2.1, grove: 1,
    like: (h, b, eld) => (b === FOREST ? 0.42 - eld * 0.3 : b === FIELD ? 0.28 : 0) * low(h, 60, 110) },
  { name: 'poplar', make: poplar,
    year: { summer: 0x86a745, late: 0, spring: 0xb4c45c, autumn: [0xeac840, 0xd0a430] }, radius: 0.55, room: 1.1, grove: 1,
    like: (h, b) => (b === FIELD ? 0.8 : b === MARSH ? 0.4 : 0) * low(h, 35, 70) },
  { name: 'willow', make: willow,
    year: { summer: 0x96ad59, late: 0.03, spring: 0xc6cc5c, autumn: [0xc8b84a, 0xaaa048] }, radius: 1.0, room: 2.8, grove: 0.3,
    like: (h, b) => b === MARSH ? 1.7 : (b === FIELD || b === FOREST) && h < 9 ? 1.1 * low(h, 5, 9) : 0 },
  { name: 'rowan', make: rowan,
    year: { summer: 0x6f9446, late: -0.02, spring: 0x9cba5a, autumn: [0xc84a2a, 0xe09a3a] }, radius: 0.45, room: 1.2, grove: 0.4,
    like: (h, b) => b === FIELD ? 0.45 : b === HIGHLAND ? 0.5 : b === FOREST ? 0.18 : 0 },
  { name: 'spruce', make: spruce,
    year: { summer: 0x407058, green: true, spring: 0x5c9468 }, radius: 0.75, room: 1.6, grove: 0.6,
    like: (h, b, eld) => (b === FOREST || b === HIGHLAND || b === SNOW ? 0.22 + eld * 0.3 + 1.1 * smoothBand(h, 40, 100) : 0) },
  { name: 'larch', make: larch,
    year: { summer: 0x6d9a57, late: 0.02, spring: 0xa0cc68, autumn: [0xdcac3c, 0xc48c30] }, radius: 0.6, room: 1.4, grove: 1,
    like: (h, b) => (b === FOREST || b === HIGHLAND || b === SNOW ? 0.8 : 0) * smoothBand(h, 45, 90) * low(h, 135, 165) },
  { name: 'pine', make: pine,
    year: { summer: 0x4c794e, green: true, spring: 0x68985a }, radius: 0.65, room: 1.9, grove: 0.8,
    like: (h, b) => b === HIGHLAND ? 0.8 : b === FOREST ? 0.6 * smoothBand(h, 15, 60) : b === FIELD ? 0.3 * smoothBand(h, 20, 60) : 0 },
  // only just above the tideline
  { name: 'palm', make: palm,
    year: { summer: 0x4c794e, green: true }, radius: 0.8, room: 1.6, grove: 0,
    like: (h, b) => b === BEACH || b === DESERT ? low(h, 8, 30) : 0 },
  // thin everywhere, commoner where nothing else is
  { name: 'dead', make: deadTree, radius: 0.55, room: 1.2, grove: 0,
    like: (h, b, eld) => b === VOLCANO ? 1 : b === DESERT ? 0.4 : b === SNOW || b === HIGHLAND ? 0.22 + 0.3 * smoothBand(h, 70, 130) : b === MARSH ? 0.2 : eld * 0.12 },
];

/** 0 below `lo`, 1 above `hi`, eased between. */
function smoothBand(h, lo, hi) {
  const t = Math.max(0, Math.min(1, (h - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
}

/** Wind, and the leaf atlas to cut the cards out with. */
function dress(m, wind) {
  m.map = leafAtlas();
  m.alphaTest = 0.5;
  m.shadowSide = THREE.DoubleSide;
  return addWind(m, wind);
}

/* How thick the trees stand, whatever kind they are: full in the low
   woods, half that in open country, thinning toward the treeline. */
function thickness(h, b) {
  const dead = 0.35 + 0.5 * smoothBand(h, 70, 130), ever = 0.28 + 0.82 * smoothBand(h, 40, 100);
  switch (b) {
    case FOREST: return low(h, 55, 115) + ever;
    case FIELD: case MARSH: return 0.5 * low(h, 55, 115);
    case HIGHLAND: case SNOW: return 0.5 * (ever + dead);
    case DESERT: return 0.5 * (low(h, 8, 30) + dead);
    case BEACH: return 0.5 * low(h, 8, 30);
    case VOLCANO: return 0.5 * dead;
    default: return 0;
  }
}

/** Smooth noise about ninety metres across, one field to a species. */
function groveAt(x, z, salt) {
  const u = x / 90, v = z / 90, i = Math.floor(u), j = Math.floor(v);
  const e = t => t * t * (3 - 2 * t), fx = e(u - i), fz = e(v - j);
  const a = hash2(i, j, salt), b = hash2(i + 1, j, salt), c = hash2(i, j + 1, salt), d = hash2(i + 1, j + 1, salt);
  return (a + (b - a) * fx) * (1 - fz) + (c + (d - c) * fx) * fz;
}

/** The time of year, 0 to 1 from the first day of spring; see season.js. */
const uYear = { value: 0.3 };
export function setYear(y) { uYear.value = y; }

/* A tree's year, worked out leaf by leaf in the vertex shader, so a season
   costs nothing to change and is never seen to change: no two leaves are on
   quite the same day, nor two trees. Leaves come at 0.055 and go at 0.70.
   When one has gone its card draws bare twigs instead, or is folded away.

     summer          the average of the colours the leaves are painted
     spring, autumn  what they come out as, and what they turn to
     late            how far behind the others it turns, as a part of a year
     hold            how many leaves hang on dead until spring, as an oak's do
     green           keeps its leaves, and only dulls in the cold

   Boughs come down to a man's height, and the camera rides behind him at
   just that height, so leaves within a few metres of the eye break up into a
   fine grain and go. The wood stays, and so does the shade. */
function throughTheYear(mat, year) {
  if (!year) return mat;
  const base = new THREE.Color(year.summer), c = new THREE.Color();
  const from = hex => { c.setHex(hex); return new THREE.Vector3(c.r / base.r, c.g / base.g, c.b / base.b); };
  const [a, b] = year.autumn || [year.summer, year.summer], painted = !mat.isMeshDepthMaterial;
  const [tx, ty] = onAtlas('twig', 0, 0).map((v, i) => Math.floor(v * (4 - i)));
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey;
  mat.onBeforeCompile = shader => {
    prev(shader);
    Object.assign(shader.uniforms, {
      uYear,
      uTurn: { value: new THREE.Vector3(year.late || 0, year.hold || 0, year.green ? 1 : 0) },
      uSpring: { value: from(year.spring || year.summer) },
      uFallA: { value: from(a) }, uFallB: { value: from(b) },
      uTwig: { value: from(0x9a8672) },
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec2 leaf; varying float vLeafy;
        uniform float uYear; uniform vec3 uTurn, uSpring, uFallA, uFallB, uTwig;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vLeafy = step(-0.5, leaf.x);
        if (leaf.x > -0.5) {
          float day = uYear + (leaf.x - 0.5) * 0.05, pick = fract(leaf.x * 7.13);
          #ifdef USE_INSTANCING
            day += (fract(dot(instanceMatrix[3].xz, vec2(0.7548, 0.5698))) - 0.5) * 0.045;
          #endif
          vec3 tint = vec3(1.0);
          float young = 1.0 - smoothstep(0.10, 0.24, day);
          if (leaf.y > 0.5) {                                  // flower, then fruit
            if (day > 0.10 && day < 0.21) tint = vec3(1.0, 0.98, 0.90);
            else if (day > 0.42 && day < 0.84) tint = vec3(0.86, 0.17, 0.10);
            else transformed = vec3(0.0);
          } else if (uTurn.z > 0.5) {
            float cold = smoothstep(0.70, 0.80, day) + 1.0 - smoothstep(0.03, 0.12, day);
            tint = mix(mix(vec3(1.0), uSpring, young), vec3(0.80, 0.82, 0.90), clamp(cold, 0.0, 1.0));
          } else {
            bool bare = day < 0.055 || day > 0.70 + uTurn.x;
            float old = day < 0.055 ? 1.0 : smoothstep(0.50, 0.61, day - uTurn.x);
            tint = mix(mix(vec3(1.0), uSpring, young), mix(uFallA, uFallB, fract(leaf.x * 31.7)), old);
            if (bare) tint *= vec3(0.92, 0.86, 0.80);           // dead on the twig
            if (bare && pick >= uTurn.y) {
              if (pick < uTurn.y + 0.85) {
                tint = uTwig;
                vMapUv = (fract(vMapUv * vec2(4.0, 3.0)) + vec2(${tx.toFixed(1)}, ${ty.toFixed(1)})) / vec2(4.0, 3.0);
              } else transformed = vec3(0.0);
            }
          }
          ${painted ? 'vColor.rgb *= tint;' : ''}
        }`);
    if (painted) shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vLeafy;')
      .replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
      {
        float near = length(vViewPosition);
        if (near < 4.6 && vLeafy > 0.5) {
          float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          if (grain >= smoothstep(3.0, 4.6, near)) discard;
        }
      }`);
  };
  mat.customProgramCacheKey = () => 'year' + key.call(mat);
  return mat;
}

export function makeTrees(scene, gradient) {
  const scatters = [], SPOTS = 8;
  let turn = 0;
  /* One set of places for every kind of tree, dealt out once per cell. Each
     species used to roll its own, which grew them through one another and
     asked the height field the same questions again for every species. */
  const stands = new Map();
  const none = SPECIES.map(() => []), want = SPECIES.map(() => 0);
  const standOf = (cx, cz, c) => {
    const key = cx + ':' + cz;
    let out = stands.get(key);
    if (out) return out;
    out = none;
    const placed = [];
    for (let i = 0; i < SPOTS; i++) {
      const x = cx * c + hash2(cx * 41 + i, cz * 7, 101) * c;
      const z = cz * c + hash2(cx * 11, cz * 53 + i, 211) * c;
      const h = heightAt(x, z);
      if (h < 2.2) continue;
      if (roadDist(x, z) < 11.0) continue;   // verges are kept clear
      if (townDist(x, z) < 10) continue;     // nothing grows inside the walls
      if (oakDist(x, z) < OAK_OPEN) continue;       // nor in the shade of the great oak
      const sl = slopeAt(x, z, 3).steep;
      if (sl > 0.5) continue;
      const b = biomeAt(x, z, h, sl);
      const d = treeDensity(x, z, h, b) * thickness(h, b) * 5 / SPOTS;
      if (hash2(cx + i * 3, cz - i * 5, 307) > d) continue;

      const eld = eldDepth(x, z);
      let sum = 0;
      SPECIES.forEach((sp, k) => {
        let w = sp.like(h, b, eld);
        if (w > 0 && sp.grove) {
          const g = smoothBand(groveAt(x, z, 1301 + k * 17), 0.42, 0.74);
          w *= 1 - sp.grove + sp.grove * (0.03 + g * 2.4);
        }
        want[k] = Math.max(0, w); sum += want[k];
      });
      if (sum <= 0) continue;
      let pick = hash2(cx * 5 + i, cz * 9 - i, 877) * sum, k = 0;
      while (k < want.length - 1 && (pick -= want[k]) > 0) k++;
      const sp = SPECIES[k];

      // the Eld is old, and what stands in the middle of it has had longer
      const scale = (0.74 + hash2(cx * 9 + i, cz, 601) * 0.52) * (1 + eld * 0.3), room = sp.room * scale;
      if (placed.some(q => Math.hypot(q.x - x, q.z - z) < (q.room + room) * 0.62)) continue;
      placed.push({ x, z, room });
      const v = 0.84 + hash2(cx * 7 + i, cz * 3, 401) * 0.30, warm = hash2(cx, cz + i, 701) - 0.5;
      if (out === none) out = SPECIES.map(() => []);
      out[k].push({
        x, y: h - 0.2, z,
        rot: hash2(cx - i, cz + i, 503) * Math.PI * 2,
        scale, high: 0.88 + hash2(cx + i, cz * 3 - i, 907) * 0.30,
        r: v * (1 + warm * 0.16), g: v * (1 - warm * 0.08), b: v * 0.95,
        radius: sp.radius,
      });
    }
    if (stands.size > 4000) {
      const it = stands.keys();
      for (let i = 0; i < 400; i++) stands.delete(it.next().value);
    }
    stands.set(key, out);
    return out;
  };

  SPECIES.forEach((sp, si) => {
    const mat = surfaceRaw({ vertexColors: true, kind: 'foliage', side: THREE.DoubleSide },
      m => throughTheYear(dress(m, { pivot: 2.5, amount: 0.30, height: 5.0, sharpness: 1.3 }), sp.year));
    const size = new THREE.Vector3();
    const build = (geo, minRadius, radius, max) => {
      const s = new Scatter(scene, geo, mat, {
        cell: 26, radius, minRadius, max, whole: true,
        perCell: (cx, cz, c) => standOf(cx, cz, c)[si],
        place(m, it) {
          m.makeRotationY(it.rot);
          m.scale(size.set(it.scale, it.scale * it.high, it.scale));
          m.setPosition(it.x, it.y, it.z);
        },
      });
      // the stands are remembered here, so they are forgotten here too
      const forget = s.forget.bind(s);
      s.forget = () => { stands.clear(); forget(); };
      return s;
    };
    const near = build(sp.make(false), 0, 44, 220);
    const far = build(sp.make(true), 44, 280, 1400);
    near.setShadows(true, true);
    // shadows are drawn with a material of their own, which has to know
    // about the season as well or a bare tree throws a summer shadow
    const shade = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking, map: leafAtlas(), alphaTest: 0.5, side: THREE.DoubleSide });
    throughTheYear(shade, sp.year);
    const take = near._take.bind(near);
    near._take = () => { const m = take(); m.customDepthMaterial = shade; return m; };
    far.setShadows(false, true);          // distant trees cost nothing in shadow
    scatters.push(near, far);
  });

  return {
    scatters,
    /** The trees within `r` of a place, as fn(tree, species number, whether it is green all year). */
    each(x, z, r, fn) { SPECIES.forEach((sp, k) => scatters[k * 2].each(x, z, r, it => { if (!isFelled(it)) fn(it, k, !!(sp.year && sp.year.green)); })); },
    /** Draw one kind again, near and far. */
    refill(k, px, pz) { scatters[k * 2].refill(px, pz); scatters[k * 2 + 1].refill(px, pz); },
    /** One tree by itself, to be tipped over: the same shape and the same
        programs as the standing ones, in a set of one. */
    single(it, k) {
      const s = scatters[k * 2], of = s.live.values().next().value || s.pool[0];
      const m = new THREE.InstancedMesh(s.geometry, of ? of.material : s.material, 1);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array([it.r, it.g, it.b]), 3);
      if (of && of.customDepthMaterial) m.customDepthMaterial = of.customDepthMaterial;
      m.castShadow = s.castShadow; m.receiveShadow = s.receiveShadow;
      m.frustumCulled = false;
      s.place(s._m, it); m.setMatrixAt(0, s._m);
      return m;
    },
    /* Every kind has its ring to refill when you cross into a new cell, and
       all twelve in one frame is a hitch you can feel. Three kinds a frame
       is a fifteenth of a second for the lot. A kind's near and far trees go
       together, or one of them is briefly in both or in neither. */
    update(px, pz, budget) {
      let left = budget > 100 ? SPECIES.length : 3;
      for (let i = 0; i < SPECIES.length && left > 0; i++) {
        const k = turn * 2, was = scatters[k].lastKey, busy = scatters[k + 1].pending.length;
        scatters[k].update(px, pz, budget);
        scatters[k + 1].update(px, pz, budget);
        if (busy || scatters[k].lastKey !== was || scatters[k].lastKey === null) left--;
        turn = (turn + 1) % SPECIES.length;
      }
    },
    /** trunks near a point, for collision */
    near(x, z, r) {
      const out = [];
      for (const s of scatters) {
        for (const it of s.items) {
          if (isFelled(it)) continue;
          const d = Math.hypot(it.x - x, it.z - z);
          if (d < r + it.radius * it.scale) out.push({ x: it.x, z: it.z, r: it.radius * it.scale * 0.75 });
        }
      }
      return out;
    },
  };
}

/* One old apple tree, leaning, wider than it is high. It is not a kind that
   grows about the country: there is one of it, in the courtyard in Mains. */
function apple() {
  const parts = [], trunk = [[0, -0.3, 0], [0.12, 0.7, 0.05], [0.42, 1.5, 0.12], [0.62, 2.3, 0.1]], bark = 0x6e6256;
  parts.push(tube(trunk, 0.26, 0.15, 8, bark));
  [[2.3, 3.5, 0.6], [-1.3, 3.3, 1.2], [0.2, 4.2, -1.5], [1.2, 4.5, 1.4]].forEach((to, i) => {
    const bough = limbPath(trunk[2 + (i & 1)], to, 0.3, 4, rng(0xa9 + i), 0.3);
    parts.push(tube(bough, 0.12, 0.04, 5, bark));
    crown(parts, false, { seed: 0xa17 + i * 53, trunk: bough, lo: 2.3, hi: to[1] + 0.5, clumps: 8, cards: 5, size: 1.15, barkHex: bark, bough: 0.03, rise: 0.5,
      shape: t => 1.45 * Math.sin(Math.PI * (0.22 + t * 0.6)), hexes: [0x6f8f42, 0x7f9c4a, 0x638238] });
    crown(parts, false, { seed: 0xa71 + i * 53, trunk: bough, lo: 2.2, hi: to[1], clumps: 5, cards: 2, size: 0.40, q: 'berry', barkHex: 0, bough: 0,
      shape: () => 1.4, inner: 0.8, fruit: 1, hexes: [0xffffff] });
  });
  return treeOf(parts, 0.55);
}
const APPLE_YEAR = { summer: 0x6f8f42, late: 0.03, hold: 0.04, spring: 0xb8cc78, autumn: [0xc8963a, 0xa8702c] };

/** What grows in the courtyard: the apple tree at (x, z), and a hedge along
    `hedge`, [x, z, size, turn] each. Two draws, in the same set of programs
    as the wood outside. */
export function courtyardGreen(x, z, hedge) {
  const g = new THREE.Group(), M = new THREE.Matrix4(), size = new THREE.Vector3();
  const stand = (geo, mat, list) => {
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach(([px, pz, s, turn], i) => { M.makeRotationY(turn).scale(size.set(s, s, s)).setPosition(px, -0.08, pz); m.setMatrixAt(i, M); m.setColorAt(i, new THREE.Color(1, 1, 1)); });
    m.frustumCulled = false; m.userData.noOutline = true;
    g.add(m);
    return m;
  };
  const leaf = wind => surfaceRaw({ vertexColors: true, kind: 'foliage', side: THREE.DoubleSide }, m => wind(m));
  const t = stand(apple(), leaf(m => throughTheYear(dress(m, { pivot: 2.0, amount: 0.22, height: 4.0, sharpness: 1.3 }), APPLE_YEAR)), [[x, z, 1, 0.4]]);
  t.customDepthMaterial = throughTheYear(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leafAtlas(), alphaTest: 0.5, side: THREE.DoubleSide }), APPLE_YEAR);
  stand(SHRUBS[0].make(), leaf(m => dress(m, { pivot: 0.15, amount: 0.12, height: 0.9, sharpness: 1.2 })), hedge);
  return g;
}

/* ============================================================
   Rocks and bushes
   ============================================================ */
/* A boulder is a piece of something larger that broke. Start from a
   sphere, push the vertices out along noise to give it mass, then cut
   it with a few planes so it has the flat faces and sharp arrises that
   fracture leaves. Bedding lines run level through the colour. */
export function boulderGeometry(seed, detail = 3) {
  const rnd = rng(seed);
  let g = new THREE.IcosahedronGeometry(1, detail);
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
  /* Worn, not cut. Every triangle used to carry its own flat face, which
     is a cut gem; weather takes the edge off stone. */
  g = soften(g, 0.12);

  // strata, painted into the vertex colours: level bands of harder stone
  const col = [];
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const band = Math.sin(v.y * 7.0 + Math.sin(v.x * 2.0) * 0.8) * 0.5 + 0.5;
    const wear = 0.82 + band * 0.26;
    const moss = Math.max(0, v.y * 0.5 + 0.2) * 0.03;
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
    cell: 34, radius: 300, max: 900, whole: true,
    perCell(cx, cz, c) {
      const out = [];
      for (let i = 0; i < 2; i++) {
        if (hash2(cx * 23 + i, cz * 19, 811) > 0.42) continue;
        const x = cx * c + hash2(cx + i, cz, 907) * c;
        const z = cz * c + hash2(cx, cz + i, 911) * c;
        const h = heightAt(x, z);
        if (h < 1.4) continue;
        if (townDist(x, z) < 2 || roadDist(x, z) < 8 || tended(x, z)) continue;      // cleared for the streets and the road
        const sl = slopeAt(x, z, 3).steep;
        if (sl > 0.62) continue;
        const v = (0.8 + hash2(cx + i, cz - i, 1013) * 0.4) * (1 - 0.42 * trebonWood(x, z));     // the rock is dark round Trebon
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
  const geo = boulderGeometry(0x6c0b, 1);
  const mat = surface({ vertexColors: true, kind: 'rock', grain: 0.5 });
  const items = [];
  const STEP = 3.4, HALF = 4.6;
  const pieces = PAVED;
  for (let s = 0; s < pieces.length; s++) {
    const [[ax, az], [bx, bz]] = pieces[s];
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
        // none in the river, none across the mouth of the other road
        if (h < 1.6 || roadDist(x, z) < HALF - 0.8) continue;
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
  const made = [];
  for (let i = 0; i < n; i++) {
    const r = r0 + rnd() * (r1 - r0);
    const at = [(rnd() - 0.5) * w, hgt * (0.3 + rnd() * 0.7), (rnd() - 0.5) * w];
    for (let k = 0; k < 4; k++) {
      const g = looseCard(rnd, 'leaf', r * 2.3, [at[0] + (rnd() - 0.5) * r * 0.6, at[1] + rnd() * r * 0.5, at[2] + (rnd() - 0.5) * r * 0.6]);
      g.userData.hex = hex; g.userData.tone = 1.2 + rnd() * 0.5;
      made.push(g);
    }
  }
  roundOff(made, ...crownOf(made), 0.5);
  // one piece, so a caller can still carry the whole lobe to the end of a cane
  const g = mergeGeos(made);
  g.userData.atlas = true;
  parts.push(g);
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
  const mat = surfaceRaw({ vertexColors: true, kind: 'foliage', side: THREE.DoubleSide },
    m => dress(m, { pivot: 0.15, amount: 0.12, height: 0.9, sharpness: 1.2 }));
  const newarre = TOWNS.find(t => t.name === 'NEWARRE');
  const scatters = SHRUBS.map((sp, si) => {
    const s = new Scatter(scene, sp.make(), mat, {
      cell: 16, radius: 86, max: 520, whole: true,
      perCell(cx, cz, c) {
        const out = [];
        for (let i = 0; i < 3; i++) {
          const x = cx * c + hash2(cx * 37 + i, cz * 43, 1103 + si * 7) * c;
          const z = cz * c + hash2(cx * 7, cz * 53 + i, 1117 + si * 11) * c;
          const h = heightAt(x, z);
          if (h < 1.6) continue;
          if (roadDist(x, z) < 8) continue;
          if (townDist(x, z) < 6 || !outsideDoors(x, z) || tended(x, z)) continue;
          const sl = slopeAt(x, z, 2.5).steep;
          if (sl > 0.52) continue;
          const b = biomeAt(x, z, h, sl);
          if (!sp.biomes.includes(b)) continue;
          let d = sp.d * sp.weight(h);
          if (sp.eld) d *= 1 + (sp.eld - 1) * eldDepth(x, z);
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
        /* One or two low ones beside a stone. Only the kinds you can push
           through, or a rune could be fenced in, and smaller than wild. */
        if (sp.drag && !sp.newarre) {
          for (const [fx, fz, r, brush] of feetIn(cx * c, cz * c, c)) {
            if (!brush) continue;
            for (let k = 0; k < 2; k++) {
              const a = hash2(Math.round(fx) + k * 11, Math.round(fz), 1201 + si) * Math.PI * 2;
              const x = fx + Math.cos(a) * (r + 0.7), z = fz + Math.sin(a) * (r + 0.7);
              const h = heightAt(x, z), sl = slopeAt(x, z, 2.5).steep;
              if (h < 1.6 || sl > 0.52 || roadDist(x, z) < 8 || townDist(x, z) < 6 || tended(x, z)) continue;
              if (!sp.biomes.includes(biomeAt(x, z, h, sl))) continue;
              if (hash2(Math.round(fx), Math.round(fz) + k, 1213 + si) > sp.weight(h) * 0.5) continue;
              const v = 0.84 + hash2(Math.round(fx) + k, Math.round(fz), 1217 + si) * 0.3;
              out.push({ x, y: h - 0.08, z, rot: a * 3, scale: 0.75 + v * 0.3, r: v, g: v, b: v });
            }
          }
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
    s.kind = sp.make.name;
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
