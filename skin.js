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
   the limb and there is no seam at a ring boundary.                */
function sweepRings(rings, radial, boneIndex, out, opts = {}) {
  const base = out.pos.length / 3;
  const col = new THREE.Color();

  for (let i = 0; i < rings.length; i++) {
    const r = rings[i];
    const cx = r.p ? r.p[0] : (r.sx || 0);
    const cy = r.p ? r.p[1] : r.y;
    const cz = r.p ? r.p[2] : (r.sz || 0);
    col.setHex(r.c);
    const wts = normWeights(r.w, boneIndex);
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
      if (opts.axis === 'z') out.pos.push(cx + ca * rx, cy + sa * rz, cz);
      else out.pos.push(cx + ca * rx, cy, cz + sa * rz);
      out.nor.push(ca, 0, sa);                       // replaced by computeVertexNormals
      out.col.push(col.r, col.g, col.b);
      out.si.push(wts.i[0], wts.i[1], wts.i[2], wts.i[3]);
      out.sw.push(wts.w[0], wts.w[1], wts.w[2], wts.w[3]);
    }
  }
  // A limb is written from the joint downward, so its rings descend. Winding
  // has to follow, or the tube is built inside-out and renders as a dark hole.
  const axisOf = r => opts.axis === 'z' ? (r.p ? r.p[2] : (r.sz || 0)) : (r.p ? r.p[1] : r.y);
  const descending = axisOf(rings[rings.length - 1]) < axisOf(rings[0]);
  // A ring in the XY plane winds the opposite way round its own axis to one in
  // the XZ plane, so a z-stacked sweep needs the inverse winding rule.
  const flipWind = opts.axis === 'z' ? !descending : descending;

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
    const cx = r.p ? r.p[0] : (r.sx || 0);
    const cy = r.p ? r.p[1] : r.y;
    const cz = r.p ? r.p[2] : (r.sz || 0);
    col.setHex(r.c);
    const wts = normWeights(r.w, boneIndex);
    const centre = out.pos.length / 3;
    const lift = (opts.capLift || 0) * (flip ? -1 : 1) * (descending ? -1 : 1);
    if (opts.axis === 'z') out.pos.push(cx, cy, cz + lift);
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

  const out = { pos: [], nor: [], col: [], si: [], sw: [], idx: [] };
  for (const part of parts) {
    sweepRings(part.rings, part.radial || 12, boneIndex, out, part);
  }
  if (features) applyFeatures(out, features);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(out.nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(out.col, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(out.si, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(out.sw, 4));
  geo.setIndex(out.idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();

  const mesh = new THREE.SkinnedMesh(geo, material);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  mesh.add(root);
  mesh.bind(new THREE.Skeleton(order));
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
  shell.frustumCulled = false;
  shell.renderOrder = -1;
  shell.userData.noOutline = true;
  shell.userData.isShell = true;
  shell.bind(mesh.skeleton, mesh.bindMatrix);
  return shell;
}

/* ---------------- ring helpers ---------------- */
export const ring = (y, rx, rz, c, w, sz = 0) => ({ y, rx, rz, c, w, sz });

/** A limb: a chain of rings between two joints, tapering as it goes. */
export function limbRings(from, to, r0, r1, colorStops, wFrom, wTo, steps = 5) {
  const rings = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = from + (to - from) * t;
    const r = r0 + (r1 - r0) * t;
    let c = colorStops[colorStops.length - 1][1];
    for (const [stop, hex] of colorStops) { if (t <= stop) { c = hex; break; } }
    // blend between the two bones across the middle of the limb
    const b = Math.max(0, Math.min(1, (t - 0.32) / 0.36));
    rings.push({ y, rx: r, rz: r, c, w: [[wFrom, 1 - b], [wTo, b]] });
  }
  return rings;
}


/* ============================================================
   Solids — the same sweep machinery for things that do not bend:
   a sword, a shield, a bow. One mesh, one outline, vertex colours.
   ============================================================ */
export function buildSolid(parts, material) {
  const out = { pos: [], nor: [], col: [], si: [], sw: [], idx: [] };
  for (const part of parts) sweepRings(part.rings, part.radial || 12, { _: 0 }, out, part);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(out.nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(out.col, 3));
  geo.setIndex(out.idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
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
  return shell;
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
export function applyFeatures(out, features) {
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
    for (let i = 0; i < n; i++) {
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
        const k = w * (f.tintAmt === undefined ? 1 : f.tintAmt);
        col[i * 3] += (c.r - col[i * 3]) * k;
        col[i * 3 + 1] += (c.g - col[i * 3 + 1]) * k;
        col[i * 3 + 2] += (c.b - col[i * 3 + 2]) * k;
      }
    }
  }
}
