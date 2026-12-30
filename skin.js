/* ============================================================
   SKIN — one continuous body instead of a pile of primitives

   A character is described as a handful of swept tubes (torso,
   head, arms, legs). Every tube is generated into ONE indexed
   geometry with vertex colours and skin weights, bound to a bone
   hierarchy. That buys three things a stack of capsules cannot:

     · a single silhouette, so the outline traces the creature
       rather than ringing every separate lump
     · surfaces that stretch across a joint instead of two shapes
       sliding through each other
     · smooth normals running the length of a limb
   ============================================================ */

import { isInk } from './look.js';

const THREE = window.THREE;
const TAU = Math.PI * 2;

/* ---------------- skeleton ---------------- */
export function buildSkeleton(defs) {
  const bones = {};
  const order = [];
  for (const d of defs) {
    const b = new THREE.Bone();
    b.name = d.name;
    b.position.set(d.pos[0], d.pos[1], d.pos[2]);
    bones[d.name] = b;
    order.push(b);
    if (d.parent) bones[d.parent].add(b);
  }
  return { bones, order, root: order[0] };
}

/* ---------------- one swept tube ----------------
   rings: [{ y | p:[x,y,z], rx, rz, c:hex, w:[[boneName, weight], ...],
             sx?, sz? (centre offset) }]
   Consecutive rings share vertices, so normals run smoothly along
   the limb and there is no seam at a ring boundary.

   `smooth: n` puts n rings where one was written, on a curve through the
   written ones, so a limb swells and tapers instead of being a stack of
   cones. Shape and bone weights run through; colour does not, so a cuff
   ends in a line rather than a long smear.

   `path: true` turns each ring square to the way the tube is going, for
   anything that bends in its own shape: a neck, a finger, a horse.

   `inside: true` shows the inside of the tube and not the outside.

   `w` may be a function of the angle round the ring, for cloth that hangs
   over two legs at once.                                              */
const weightsAt = (w, a) => typeof w === 'function' ? w(a) : w;
function mixWeights(a, b, t) {
  if (typeof a === 'function' || typeof b === 'function')
    return ang => mixWeights(weightsAt(a, ang), weightsAt(b, ang), t);
  const m = new Map();
  for (const [n, k] of a) m.set(n, (m.get(n) || 0) + k * (1 - t));
  for (const [n, k] of b) m.set(n, (m.get(n) || 0) + k * t);
  return [...m].filter(e => e[1] > 0.001).sort((p, q) => q[1] - p[1]);
}
const curve = (p0, p1, p2, p3, t) => {
  const m1 = (p2 - p0) / 2, m2 = (p3 - p1) / 2, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * p1 + (t3 - 2 * t2 + t) * m1 + (3 * t2 - 2 * t3) * p2 + (t3 - t2) * m2;
};
function refine(rings, n) {
  const full = rings.map(r => {
    const rz = r.rz ?? r.rx;
    return {
      ...r, p: r.p || [r.sx || 0, r.y, r.sz || 0], rz,
      rzF: r.rzF ?? rz, rzB: r.rzB ?? rz, w: r.w || [['_', 1]],
    };
  });
  const out = [], at = i => full[Math.max(0, Math.min(full.length - 1, i))];
  for (let i = 0; i < full.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n, f = key => Math.max(0.0005, curve(a[key], b[key], c[key], d[key], t));
      out.push({
        ...b, p: [0, 1, 2].map(j => curve(a.p[j], b.p[j], c.p[j], d.p[j], t)),
        rx: f('rx'), rz: f('rz'), rzF: f('rzF'), rzB: f('rzB'),
        c: t < 0.5 ? b.c : c.c, w: t ? mixWeights(b.w, c.w, t) : b.w,
        lobeAmp: (b.lobeAmp || 0) * (1 - t) + (c.lobeAmp || 0) * t,
      });
    }
  }
  out.push(full[full.length - 1]);
  return out;
}

const _T = new THREE.Vector3(), _S = new THREE.Vector3(), _U = new THREE.Vector3();
function sweepRings(rings, radial, boneIndex, out, opts = {}) {
  if (opts.smooth > 1) rings = refine(rings, opts.smooth);
  const base = out.pos.length / 3;
  const col = new THREE.Color();
  const centreOf = r => r.p || [r.sx || 0, r.y, r.sz || 0];

  for (let i = 0; i < rings.length; i++) {
    const r = rings[i];
    const [cx, cy, cz] = centreOf(r);
    col.setHex(r.c);
    const even = typeof r.w !== 'function' && normWeights(r.w, boneIndex);
    if (opts.path) {
      const a = centreOf(rings[Math.max(0, i - 1)]), b = centreOf(rings[Math.min(rings.length - 1, i + 1)]);
      _T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      _S.fromArray(opts.across || [1, 0, 0]).addScaledVector(_T, -_S.dot(_T)).normalize();
      _U.crossVectors(_T, _S);
    }
    for (let j = 0; j < radial; j++) {
      const a = (j / radial) * TAU;
      const ca = Math.cos(a), sa = Math.sin(a);
      // a gentle per-angle wobble turns a tube into something cloth-like
      const lobe = r.lobes ? 1 + (r.lobeAmp || 0.08) * Math.sin(r.lobes * a + (r.lobePhase || 0)) : 1;
      // separate front and back depth turns an ellipse into an egg, which is
      // what a skull is: deep and rounded behind, flatter across the face
      const depth = sa >= 0 ? (r.rzF !== undefined ? r.rzF : r.rz)
                            : (r.rzB !== undefined ? r.rzB : r.rz);
      const rx = r.rx * lobe, rz = depth * lobe;
      // rings stack along y for a limb or a torso, along z for a snout or a boot
      if (opts.path) out.pos.push(cx + _S.x * ca * rx + _U.x * sa * rz, cy + _S.y * ca * rx + _U.y * sa * rz, cz + _S.z * ca * rx + _U.z * sa * rz);
      else if (opts.axis === 'z') out.pos.push(cx + ca * rx, cy + sa * rz, cz);
      else out.pos.push(cx + ca * rx, cy, cz + sa * rz);
      const wts = even || normWeights(r.w(a), boneIndex);
      // there and back round the tube, so that no two hairs meet at a seam
      if (opts.strand) out.fib.push([out.pos.length / 3 - 1, opts.strand[0] + Math.abs(j / radial * 2 - 1) * opts.strand[1], i * 0.2, opts.strand[2] ?? 1]);
      out.nor.push(ca, 0, sa);                       // replaced by computeVertexNormals
      out.col.push(col.r, col.g, col.b);
      out.si.push(wts.i[0], wts.i[1], wts.i[2], wts.i[3]);
      out.sw.push(wts.w[0], wts.w[1], wts.w[2], wts.w[3]);
    }
  }
  // A limb is written from the joint downward, so its rings descend. Winding
  // has to follow, or the tube is built inside-out and renders as a dark hole.
  const axisOf = r => centreOf(r)[opts.axis === 'z' ? 2 : 1];
  const descending = axisOf(rings[rings.length - 1]) < axisOf(rings[0]);
  // A ring in the XY plane winds the opposite way round its own axis to one in
  // the XZ plane, so a z-stacked sweep needs the inverse winding rule. One
  // square to its own path always winds the same way.
  const flipWind = (opts.path || (opts.axis === 'z' ? !descending : descending)) !== !!opts.inside;

  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < radial; j++) {
      const j2 = (j + 1) % radial;
      const a = base + i * radial + j, b = base + i * radial + j2;
      const c = base + (i + 1) * radial + j, d = base + (i + 1) * radial + j2;
      if (flipWind) out.idx.push(a, b, c, b, d, c);
      else out.idx.push(a, c, b, b, c, d);
    }
  }

  // caps, as a fan to a centre vertex so the ends are closed and smooth
  const cap = (ringIdx, flip) => {
    const r = rings[ringIdx];
    const [cx, cy, cz] = centreOf(r);
    col.setHex(r.c);
    const wts = normWeights(weightsAt(r.w, 0), boneIndex);
    const centre = out.pos.length / 3;
    const lift = (opts.capLift || 0) * (flip ? -1 : 1) * (descending && !opts.path ? -1 : 1);
    if (opts.path) {
      const q = centreOf(rings[flip ? 1 : ringIdx - 1]);
      _T.set(cx - q[0], cy - q[1], cz - q[2]).normalize().multiplyScalar(opts.capLift || 0);
      out.pos.push(cx + _T.x, cy + _T.y, cz + _T.z);
    } else if (opts.axis === 'z') out.pos.push(cx, cy, cz + lift);
    else out.pos.push(cx, cy + lift, cz);
    out.nor.push(0, flip ? -1 : 1, 0);
    out.col.push(col.r, col.g, col.b);
    out.si.push(wts.i[0], wts.i[1], wts.i[2], wts.i[3]);
    out.sw.push(wts.w[0], wts.w[1], wts.w[2], wts.w[3]);
    const ringBase = base + ringIdx * radial;
    // the last ring's cap faces along the sweep, the first ring's against it
    const inward = flipWind ? flip : !flip;
    for (let j = 0; j < radial; j++) {
      const j2 = (j + 1) % radial;
      if (inward) out.idx.push(centre, ringBase + j2, ringBase + j);
      else out.idx.push(centre, ringBase + j, ringBase + j2);
    }
  };
  if (opts.capBottom !== false) cap(0, true);
  if (opts.capTop !== false) cap(rings.length - 1, false);
}

/* ---------------- a surface over a grid ----------------
   grid: { cols, rows, closed, at(u, v) -> [x, y, z, hex] or, where it is hair,
   [x, y, z, hex, which hair, how far along, how thick 0-1] }, all on the bones
   in `w`. For what a tube cannot be: a skull, a head of hair, an eyelid.
   `w` may be a function of (u, v), for cloth that lies over several bones.
   Seen from outside, u runs to the left and v runs down.              */
function sweepGrid(part, boneIndex, out) {
  const { cols, rows, closed, at } = part.grid;
  const base = out.pos.length / 3, col = new THREE.Color();
  const even = typeof part.w !== 'function' && normWeights(part.w, boneIndex), n = closed ? cols : cols + 1;
  for (let i = 0; i <= rows; i++) for (let j = 0; j < n; j++) {
    const [x, y, z, hex, s, along, thick] = at(j / cols, i / rows), wts = even || normWeights(part.w(j / cols, i / rows), boneIndex);
    col.setHex(hex);
    if (thick) out.fib.push([out.pos.length / 3, s, along, thick]);
    out.pos.push(x, y, z); out.nor.push(0, 1, 0); out.col.push(col.r, col.g, col.b);
    out.si.push(...wts.i); out.sw.push(...wts.w);
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const j2 = closed ? (j + 1) % cols : j + 1;
    const a = base + i * n + j, b = base + i * n + j2, c = a + n, d = b + n;
    out.idx.push(a, b, c, b, d, c);
  }
}

/* ---------------- a ready-made shape, carried by one bone ---------------- */
function sweepShape(part, boneIndex, out) {
  const g = part.shape, base = out.pos.length / 3, col = new THREE.Color(part.c);
  const wts = normWeights(part.w, boneIndex), v = new THREE.Vector3();
  if (part.at) g.applyMatrix4(part.at);
  const pos = g.attributes.position, nor = g.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i); out.pos.push(v.x, v.y, v.z);
    if (part.strand) out.fib.push([base + i, part.strand[0] + v.y * part.strand[1], v.x * part.strand[1], 1]);
    v.fromBufferAttribute(nor, i); out.nor.push(v.x, v.y, v.z);
    out.col.push(col.r, col.g, col.b);
    out.si.push(...wts.i); out.sw.push(...wts.w);
  }
  if (g.index) for (const i of g.index.array) out.idx.push(base + i);
  else for (let i = 0; i < pos.count; i++) out.idx.push(base + i);
  // a boxed edge is meant to be an edge: keep the normals it came with
  out.keep.push([base, pos.count]);
  g.dispose();
}

/* Everything a body is made of, gathered into one surface. `is` on a part says
   what it is ('leg', 'skirt', 'hair', 'beard', 'hat', 'worn', 'foot', 'hand'), so that
   the checks can tell when one of them comes through another. */
function gather(parts, boneIndex) {
  const out = { pos: [], nor: [], col: [], fib: [], si: [], sw: [], idx: [], keep: [], made: [] };
  for (const part of parts) {
    const from = out.pos.length / 3;
    out.made.push([part.is, out.idx.length]);
    if (part.grid) sweepGrid(part, boneIndex, out);
    else if (part.shape) sweepShape(part, boneIndex, out);
    else sweepRings(part.rings, part.radial || 12, boneIndex, out, part);
    if (part.features) applyFeatures(out, part.features, from);
  }
  return out;
}
function finish(out, skinned) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(out.nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(out.col, 3));
  // which hair it is, how far along it, and how thick they stand: see `strands` in humanoid.js
  if (out.fib.length) {
    const f = new Float32Array(out.pos.length);
    for (const [i, a, b, c] of out.fib) { f[i * 3] = a; f[i * 3 + 1] = b; f[i * 3 + 2] = c; }
    geo.setAttribute('fibre', new THREE.BufferAttribute(f, 3));
  }
  if (skinned) {
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(out.si, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(out.sw, 4));
  }
  geo.setIndex(out.idx);
  geo.computeVertexNormals();
  const n = geo.attributes.normal.array;
  for (const [from, count] of out.keep) for (let i = from * 3; i < (from + count) * 3; i++) n[i] = out.nor[i];
  geo.computeBoundingSphere();
  geo.userData.made = out.made;          // [what it is, where its triangles start], for `checks/figures.mjs`
  if (skinned) shadowList(geo);
  return geo;
}

/* ---------------- a body's shadow, in fewer triangles ----------------
   Everybody is drawn again for the shadows, all six thousand triangles, onto
   a map whose dots are nine centimetres wide. So the index carries a second,
   shorter list after the full one, over the same corners: corners closer
   together than `JOIN` become one of them, and what is left without a width is
   dropped. Corners facing different ways are kept apart, or a wrist would go
   flat. It is for shadows only: by day, thirty metres off, a face drawn from
   it had lost its eyes. */
const JOIN = 0.06;
function shadowList(geo) {
  const P = geo.attributes.position.array, N = geo.attributes.normal.array;
  const full = geo.index.array, n = P.length / 3, to = new Uint32Array(n), out = [], first = new Map();
  const at = v => (Math.round(v / JOIN) + 512) & 1023;
  for (let i = 0; i < n; i++) {
    const x = i * 3, y = x + 1, z = x + 2, ax = Math.abs(N[x]), ay = Math.abs(N[y]), az = Math.abs(N[z]);
    const side = ax > ay && ax > az ? (N[x] > 0 ? 0 : 1) : ay > az ? (N[y] > 0 ? 2 : 3) : (N[z] > 0 ? 4 : 5);
    const k = ((side * 1024 + at(P[x])) * 1024 + at(P[y])) * 1024 + at(P[z]), was = first.get(k);
    if (was === undefined) first.set(k, to[i] = i); else to[i] = was;
  }
  for (let i = 0; i < full.length; i += 3) {
    const a = to[full[i]], b = to[full[i + 1]], c = to[full[i + 2]];
    if (a !== b && b !== c && c !== a) out.push(a, b, c);
  }
  const all = new full.constructor(full.length + out.length);
  all.set(full); all.set(out, full.length);
  geo.setIndex(new THREE.BufferAttribute(all, 1));
  geo.setDrawRange(0, full.length);
  geo.userData.coarse = [full.length, out.length];
}

function normWeights(list, boneIndex) {
  const i = [0, 0, 0, 0], w = [0, 0, 0, 0];
  if (!list) { w[0] = 1; return { i, w }; }
  let total = 0;
  for (let k = 0; k < Math.min(4, list.length); k++) {
    i[k] = boneIndex[list[k][0]];
    w[k] = list[k][1];
    total += w[k];
  }
  if (total > 0) for (let k = 0; k < 4; k++) w[k] /= total;
  else w[0] = 1;
  return { i, w };
}

/* ---------------- assemble ---------------- */
export function buildBody(skeletonDefs, parts, material, features) {
  const { bones, order, root } = buildSkeleton(skeletonDefs);
  const boneIndex = {};
  order.forEach((b, i) => { boneIndex[b.name] = i; });

  const out = gather(parts, boneIndex);
  if (features) applyFeatures(out, features);
  const geo = finish(out, true);

  const mesh = new THREE.SkinnedMesh(geo, material);
  mesh.castShadow = true;
  /* Skipped when it is out of view, by a ball big enough to hold it in any
     pose. Left to itself three measures the ball from the first pose it
     sees and never again. */
  mesh.boundingSphere = geo.boundingSphere.clone();
  mesh.boundingSphere.radius *= 1.6;
  mesh.add(root);
  mesh.bind(new THREE.Skeleton(order));
  const [full, few] = geo.userData.coarse;
  mesh.onBeforeShadow = () => geo.setDrawRange(full, few);
  mesh.onAfterShadow = () => geo.setDrawRange(0, full);
  return { mesh, bones, skeleton: mesh.skeleton };
}

/* ---------------- outline that follows a skinned surface ----------------
   The usual inverted-hull trick has to run through the same skinning
   transform, or the shell stays in the bind pose while the body moves. */
const SKIN_OUTLINE_VERT = `
uniform float uThick;
#include <common>
#include <skinning_pars_vertex>
void main() {
  vec3 objectNormal = normalize(normal);
  vec3 transformed = position + objectNormal * uThick;
  #include <skinbase_vertex>
  #ifdef USE_SKINNING
    vec4 skinVertex = bindMatrix * vec4(transformed, 1.0);
    vec4 skinned = vec4(0.0);
    skinned += boneMatX * skinVertex * skinWeight.x;
    skinned += boneMatY * skinVertex * skinWeight.y;
    skinned += boneMatZ * skinVertex * skinWeight.z;
    skinned += boneMatW * skinVertex * skinWeight.w;
    transformed = (bindMatrixInverse * skinned).xyz;
  #endif
  gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0);
}`;

const SKIN_OUTLINE_FRAG = `
uniform vec3 uColor;
void main() { gl_FragColor = vec4(uColor, 1.0); }`;

export function skinnedOutline(mesh, thickness, color) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uThick: { value: thickness }, uColor: { value: new THREE.Color(color) } },
    vertexShader: SKIN_OUTLINE_VERT,
    fragmentShader: SKIN_OUTLINE_FRAG,
    side: THREE.BackSide,
    fog: false,
  });
  const shell = new THREE.SkinnedMesh(mesh.geometry, mat);
  shell.boundingSphere = mesh.boundingSphere;
  shell.renderOrder = -1;
  shell.userData.noOutline = true;
  shell.userData.isShell = true;
  shell.visible = isInk();          // a drawn line belongs to the drawn look only
  shell.bind(mesh.skeleton, mesh.bindMatrix);
  return shell;
}

/* ---------------- ring helpers ---------------- */
export const ring = (y, rx, rz, c, w, sz = 0) => ({ y, rx, rz, c, w, sz });

/* ============================================================
   Solids — the same sweep machinery for things that do not bend:
   a sword, a shield, a bow. One mesh, one outline, vertex colours.
   ============================================================ */
export function buildSolid(parts, material) {
  const geo = finish(gather(parts, { _: 0 }), false);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.userData.noOutline = true;
  return mesh;
}

const SOLID_OUTLINE_VERT = `
uniform float uThick;
void main() {
  vec3 p = position + normalize(normal) * uThick;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const SOLID_OUTLINE_FRAG = `
uniform vec3 uColor;
void main() { gl_FragColor = vec4(uColor, 1.0); }`;

export function solidOutline(mesh, thickness, color) {
  const shell = new THREE.Mesh(mesh.geometry, new THREE.ShaderMaterial({
    uniforms: { uThick: { value: thickness }, uColor: { value: new THREE.Color(color) } },
    vertexShader: SOLID_OUTLINE_VERT, fragmentShader: SOLID_OUTLINE_FRAG,
    side: THREE.BackSide, fog: false,
  }));
  shell.renderOrder = -1;
  shell.userData.noOutline = true;
  shell.userData.isShell = true;
  shell.visible = isInk();          // a drawn line belongs to the drawn look only
  return shell;
}

/** Lay the parts of a thing that never move against each other into one mesh
    for each material. A bridge was 193 draws and is four. Anything somebody
    has a hold of is left alone: what has `userData`, and what is in `keep`. */
export function fuse(root, keep = []) {
  root.updateMatrixWorld(true);
  const home = root.matrixWorld.clone().invert(), heaps = new Map();
  (function walk(o) {
    for (const q of o.children) if (!keep.includes(q)) walk(q);
    if (o === root || !o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || o.children.length || Object.keys(o.userData).length || Array.isArray(o.material)) return;
    const list = heaps.get(o.material);
    if (list) list.push(o); else heaps.set(o.material, [o]);
  })(root);
  const m = new THREE.Matrix4();
  for (const [material, list] of heaps) {
    if (list.length < 2) continue;
    const parts = list.map(o => {
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      return g.applyMatrix4(m.multiplyMatrices(home, o.matrixWorld));
    });
    const geo = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
      if (!parts.every(g => g.attributes[name])) continue;
      const all = new Float32Array(parts.reduce((n, g) => n + g.attributes[name].count, 0) * size);
      let at = 0;
      for (const g of parts) { all.set(g.attributes[name].array, at); at += g.attributes[name].array.length; }
      geo.setAttribute(name, new THREE.BufferAttribute(all, size));
    }
    const one = new THREE.Mesh(geo, material);
    one.castShadow = list[0].castShadow; one.receiveShadow = list[0].receiveShadow;
    for (const o of list) o.parent.remove(o);
    root.add(one);
  }
  return root;
}

/** Mesh plus its ink line, as one group. */
export function inked(parts, material, thickness, color) {
  const g = new THREE.Group();
  const m = buildSolid(parts, material);
  g.add(m);
  g.add(solidOutline(m, thickness, color));
  g.userData.noOutline = true;
  return g;
}


/* ============================================================
   Features — push and pull the finished surface so a face is
   carved out of the head rather than glued onto it.
     { p:[x,y,z], r, amount, dir?:[x,y,z], tint?:hex, tintAmt? }
   A positive amount swells outward, a negative one hollows in.
   ============================================================ */
export function applyFeatures(out, features, from = 0) {
  const pos = out.pos, col = out.col;
  const n = pos.length / 3;
  const c = new THREE.Color();
  for (const f of features) {
    const [fx, fy, fz] = f.p;
    const r2 = f.r * f.r;
    let dx = 0, dy = 0, dz = 0, haveDir = false;
    if (f.dir) {
      const L = Math.hypot(f.dir[0], f.dir[1], f.dir[2]) || 1;
      dx = f.dir[0] / L; dy = f.dir[1] / L; dz = f.dir[2] / L;
      haveDir = true;
    }
    if (f.tint !== undefined) c.setHex(f.tint);
    for (let i = from; i < n; i++) {
      const px = pos[i * 3], py = pos[i * 3 + 1], pz = pos[i * 3 + 2];
      const ex = px - fx, ey = py - fy, ez = pz - fz;
      const d2 = ex * ex + ey * ey + ez * ez;
      if (d2 > r2) continue;
      const t = 1 - Math.sqrt(d2) / f.r;
      const w = t * t * (3 - 2 * t);              // smooth falloff
      let ux = dx, uy = dy, uz = dz;
      if (!haveDir) {
        const L = Math.sqrt(d2) || 1;
        ux = ex / L; uy = ey / L; uz = ez / L;
      }
      pos[i * 3] = px + ux * f.amount * w;
      pos[i * 3 + 1] = py + uy * f.amount * w;
      pos[i * 3 + 2] = pz + uz * f.amount * w;
      if (f.tint !== undefined) {
        const k = Math.min(1, w * (f.tintAmt === undefined ? 1 : f.tintAmt));
        col[i * 3] += (c.r - col[i * 3]) * k;
        col[i * 3 + 1] += (c.g - col[i * 3 + 1]) * k;
        col[i * 3 + 2] += (c.b - col[i * 3 + 2]) * k;
      }
    }
  }
}
