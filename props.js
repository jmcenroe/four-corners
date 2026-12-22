/* ============================================================
   PROPS — the things worth walking toward
   Waystones, delves, chests, runes, statues, camps, the university,
   and the small effects that sell a hit.
   ============================================================ */

import { solid } from './look.js';
import { boulderGeometry } from './flora.js';

const THREE = window.THREE;
let GRADIENT = null;
export function setPropGradient(g) { GRADIENT = g; }

/* Buildings do not float. A skirt of masonry is fitted around each
   footprint: the top ring sits level with the structure, the bottom ring
   follows whatever the ground is doing underneath it, so the join is
   buried instead of hanging in the air. */
export function groundSkirt(radius, sample, color = 0x3b372f, sides = 0, drop = 2.6, top = 0.12) {
  const pos = [], idx = [];
  const r = radius * 0.94;
  if (!sides) sides = Math.max(18, Math.min(48, Math.round(radius * 1.4)));
  let lowest = 0;
  for (let i = 0; i < sides; i++) {
    const a = i / sides * Math.PI * 2;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const gy = sample(x, z);                 // ground, relative to the prop
    if (gy < lowest) lowest = gy;
    pos.push(x, top, z);                     // top, level with the structure
    pos.push(x, gy - drop, z);               // bottom, into the hillside
  }
  for (let i = 0; i < sides; i++) {
    const n = (i + 1) % sides;
    const a0 = i * 2, b0 = i * 2 + 1, a1 = n * 2, b1 = n * 2 + 1;
    idx.push(a0, b0, a1, a1, b0, b1);
  }
  // a lid so the inside of the skirt is never visible from above
  const centre = pos.length / 3;
  pos.push(0, top, 0);
  for (let i = 0; i < sides; i++) {
    const a = i * 2, b = ((i + 1) % sides) * 2;
    idx.push(centre, a, b, centre, b, a);   // both windings: the lid is seen from either side
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, toon(color, { kind: 'leather' }));
  m.receiveShadow = true;
  m.castShadow = true;
  return m;
}

/* How wide a prop actually meets the ground, measured rather than
   declared. The two numbers a prop carries are not interchangeable:
   `collide` is how far you are pushed back from it, `footprint` is how
   much hillside has to be covered underneath it — a delve has a small
   collision radius because you walk onto its slab, and a five-metre
   slab to hold up. Using one for the other is what left buildings
   standing in the air with daylight under one corner.

   Only geometry that starts low counts. An inn's roof cone is wider
   than its floor and sits four metres up; skirting to the roof would
   spread an apron of earth out past the eaves. */
export function baseExtent(obj, maxY = 1.3) {
  const box = new THREE.Box3();
  let ex = 0, ez = 0, found = false;
  obj.traverse(o => {
    if (!o.isMesh || !o.geometry) return;
    box.setFromObject(o);
    if (box.min.y > maxY) return;            // up in the air; not a foot
    found = true;
    ex = Math.max(ex, Math.abs(box.min.x), Math.abs(box.max.x));
    ez = Math.max(ez, Math.abs(box.min.z), Math.abs(box.max.z));
  });
  return found ? { ex, ez } : null;
}

/* The radius the ground apron has to reach: the half-diagonal, because
   the apron's job is to leave no corner showing daylight. */
export function baseFootprint(obj, maxY = 1.3) {
  const e = baseExtent(obj, maxY);
  return e ? Math.hypot(e.ex, e.ez) : 0;
}

/* The radius worth *levelling*, which is a different and smaller
   number. Covering a rectangle needs the circle around its corners;
   standing on one only needs the circle inside them, and the corners
   can sit in the blend where the apron picks them up. Using the
   diagonal here dug a twenty-six metre terrace for a five-metre
   doorway. */
export function basePad(obj, maxY = 1.3) {
  const e = baseExtent(obj, maxY);
  return e ? Math.max(e.ex, e.ez) : 0;
}

// most of what stands out here is cut stone; the rest says so when it asks
const toon = (color, o = {}) => solid(color, o.kind || 'rock', o);
const glow = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o });

/* A loose stone of about radius `r`. These were dodecahedra, which is to say
   dice; now they are off the same block as the boulders in the fields. */
const STONES = [0x31, 0x5d, 0x77, 0xa9];
let CUT = 0;
export function stoneGeometry(r) {
  return boulderGeometry(STONES[CUT++ % STONES.length], 2).scale(r * 1.15, r * 1.45, r * 1.15);
}

const RUNE_COLD = 0x6a6256;   // carved channels, unlit
const RUNE_LIT = 0xffb44a;    // the warm glow of a worked sygaldry rune
const STONE = 0x7a756a;       // weathered grey granite
const STONE_DK = 0x575349;

function mesh(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/* ---------- Waystone circuitry: glowing lines inlaid in stone ---------- */
function circuit(parent, radius, y, color, segments = 24) {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.045, 5, segments), glow(color));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = y;
  parent.add(ring);
  return ring;
}

/* ============================================================
   Waystone waystone
   ============================================================ */
export function makeWaystone() {
  // A waystone: a single weathered monolith at a crossroads, older than any
  // road beside it. Carved channels run its height and take a warm light once
  // the stone is woken.
  const g = new THREE.Group();
  const lights = [];


  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 + 0.4;
    const kerb = mesh(g, stoneGeometry(0.6), toon(STONE_DK),
      Math.cos(a) * 3.0, 0.3, Math.sin(a) * 3.0);
    kerb.scale.set(1, 0.6, 1);
  }

  // the shaft: a rough slab, wider at the base, leaning a little off true
  const shaft = new THREE.Group();
  shaft.rotation.z = 0.045;
  shaft.rotation.x = -0.03;
  g.add(shaft);
  // the shaft starts below the ground line, so the cut end of the lowest
  // block is buried however the hillside falls away around it
  const seg = [
    [-3.2, 1.66, 1.16], [0.0, 1.5, 1.05], [3.4, 1.34, 0.95], [6.8, 1.18, 0.84],
    [9.6, 1.0, 0.72], [11.8, 0.78, 0.58],
  ];
  for (let i = 0; i < seg.length - 1; i++) {
    const [y0, w0, d0] = seg[i], [y1, w1, d1] = seg[i + 1];
    const block = mesh(g, new THREE.CylinderGeometry(w1, w0, y1 - y0, 7),
      toon(i % 2 ? STONE : STONE_DK), 0, (y0 + y1) / 2);
    block.rotation.y = i * 0.3;
    shaft.add(block);
  }
  const capstone = mesh(shaft, stoneGeometry(1.0), toon(STONE), 0, 12.3);
  capstone.scale.set(1, 0.6, 0.85);

  // carved channels, four faces
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * Math.PI * 2;
    for (let k = 0; k < 6; k++) {
      const bar = mesh(shaft, new THREE.BoxGeometry(0.1, 1.1, 0.1), glow(RUNE_COLD),
        Math.cos(a) * 1.08, 1.4 + k * 1.9, Math.sin(a) * 1.08);
      bar.castShadow = false;
      bar.rotation.y = -a;
      bar.rotation.z = (k % 2 ? 1 : -1) * 0.22;
      lights.push(bar);
    }
  }
  const ring = circuit(shaft, 1.22, 11.4, RUNE_COLD, 16);
  lights.push(ring);
  const crownGlow = mesh(shaft, new THREE.SphereGeometry(0.34, 12, 10), glow(RUNE_COLD), 0, 12.9);
  lights.push(crownGlow);

  g.userData = { lights, eye: crownGlow, crownY: 13.2, collide: 1.7, footprint: 3.1 };
  return g;
}

/* ============================================================
   Delve entrance
   ============================================================ */
export function makeDelve() {
  // A way down into the Underthing: a stone arch over steps that go under the
  // hill, and a lamp someone lit a long time ago and never came back for.
  const g = new THREE.Group();
  const lights = [];

  mesh(g, new THREE.BoxGeometry(5.4, 0.5, 5.0), toon(STONE_DK), 0, 0.25, 0);
  for (const sx of [-1, 1]) {
    const jamb = mesh(g, new THREE.BoxGeometry(0.8, 3.4, 1.1), toon(STONE), sx * 1.5, 1.95, 1.0);
    jamb.rotation.z = sx * 0.02;
  }
  const lintel = mesh(g, new THREE.BoxGeometry(4.0, 0.8, 1.3), toon(STONE), 0, 3.95, 1.0);
  const keystone = mesh(g, new THREE.CylinderGeometry(0.55, 0.42, 0.9, 5), toon(STONE), 0, 4.5, 1.0);
  keystone.rotation.x = Math.PI / 2;

  // the dark of the stairwell, and the steps falling into it
  const mouth = mesh(g, new THREE.BoxGeometry(2.2, 3.2, 0.3), toon(0x0d0f12), 0, 1.9, 0.9);
  for (let i = 0; i < 4; i++) {
    mesh(g, new THREE.BoxGeometry(2.1, 0.26, 0.6), toon(STONE_DK), 0, 0.5 - i * 0.26, 1.7 + i * 0.5);
  }

  // carved rune band across the lintel
  for (let i = 0; i < 5; i++) {
    const r = mesh(g, new THREE.BoxGeometry(0.16, 0.44, 0.1), glow(RUNE_COLD),
      (i - 2) * 0.62, 3.95, 1.68);
    r.castShadow = false;
    r.rotation.z = (i % 2 ? 1 : -1) * 0.2;
    lights.push(r);
  }
  const lamp = mesh(g, new THREE.SphereGeometry(0.3, 10, 8), glow(RUNE_COLD), -1.9, 3.3, 1.5);
  lights.push(lamp);

  /* A way down into a hill only makes sense facing out of it, so this
     one is turned by the land rather than by the usual hash: the mouth
     looks downhill and the arch backs into the slope. */
  g.userData = {
    lights, eye: lamp, padOffset: new THREE.Vector3(0, 0, 2.6),
    collide: 2.1, faceDownhill: true,
  };
  return g;
}

/* ============================================================
   Treasure chest
   ============================================================ */
export function makeChest(ornate) {
  const g = new THREE.Group();
  const wood = ornate ? 0x3b4a6e : 0x6b4a2e;
  const trim = ornate ? 0xd8b64a : 0x9a8458;
  mesh(g, new THREE.BoxGeometry(1.1, 0.6, 0.76), toon(wood), 0, 0.3);
  const lid = new THREE.Group();
  lid.position.set(0, 0.6, -0.38);
  g.add(lid);
  const cap = mesh(lid, new THREE.CylinderGeometry(0.38, 0.38, 1.1, 10, 1, false, 0, Math.PI), toon(wood), 0, 0, 0.38);
  cap.rotation.z = Math.PI / 2;
  mesh(lid, new THREE.BoxGeometry(1.14, 0.1, 0.1), toon(trim), 0, 0.36, 0.38);
  mesh(g, new THREE.BoxGeometry(1.14, 0.1, 0.8), toon(trim), 0, 0.12);
  mesh(g, new THREE.BoxGeometry(0.22, 0.26, 0.1), toon(trim), 0, 0.5, 0.4);
  g.userData = { lid, open: false, collide: 0.7 };
  return g;
}

/* ============================================================
   Rune — hiding under something
   ============================================================ */
export function makeRune() {
  // A worked rune, cut into a stone by someone who knew what they were doing.
  const g = new THREE.Group();
  const slab = mesh(g, new THREE.CylinderGeometry(0.3, 0.34, 0.52, 6), toon(0x7d776a), 0, 0.26);
  slab.rotation.y = 0.4;
  for (let i = 0; i < 3; i++) {
    const cut = mesh(g, new THREE.BoxGeometry(0.07, 0.2, 0.05), glow(RUNE_LIT), -0.08 + i * 0.09, 0.34, 0.3);
    cut.rotation.z = (i % 2 ? 1 : -1) * 0.5;
    cut.castShadow = false;
  }
  const l = new THREE.PointLight(0xffb44a, 0.9, 5, 1.6);
  l.position.set(0, 0.45, 0.3);
  g.add(l);
  g.userData = { radius: 0.9, sprout: slab };
  return g;
}

export function makeRuneSeed() {  // a rubbing taken from a rune
  const g = new THREE.Group();
  mesh(g, new THREE.IcosahedronGeometry(0.16, 0), toon(0xc8b068));
  const leaf = mesh(g, new THREE.ConeGeometry(0.08, 0.22, 4), toon(0x6fb050), 0, 0.2);
  leaf.rotation.x = 0.3;
  return g;
}

/* ============================================================
   The iron wheel
   ============================================================ */
export function makeStatue() {
  // A Tehlin iron wheel on a roadside plinth, for travellers who want a word
  // with something larger than themselves.
  const g = new THREE.Group();
  mesh(g, new THREE.BoxGeometry(2.6, 0.5, 2.6), toon(0x6f6a5e), 0, 0.25);
  mesh(g, new THREE.BoxGeometry(1.5, 2.2, 1.5), toon(0x807a6c), 0, 1.5);
  mesh(g, new THREE.BoxGeometry(1.9, 0.3, 1.9), toon(0x6f6a5e), 0, 2.7);

  const wheel = new THREE.Group();
  wheel.position.set(0, 4.0, 0);
  g.add(wheel);
  const rim = mesh(wheel, new THREE.TorusGeometry(1.05, 0.14, 7, 20), toon(0x3f4148));
  for (let i = 0; i < 6; i++) {
    const spoke = mesh(wheel, new THREE.BoxGeometry(0.13, 2.05, 0.13), toon(0x3f4148));
    spoke.rotation.z = i * Math.PI / 6;
  }
  mesh(wheel, new THREE.CylinderGeometry(0.2, 0.2, 0.3, 8), toon(0x55585f)).rotation.x = Math.PI / 2;

  const orb = mesh(g, new THREE.SphereGeometry(0.18, 10, 8), glow(0xffd79a), 0, 2.95, 0.72);
  g.userData = { collide: 1.3, orb };
  return g;
}

/* ============================================================
   Bandit camp — a fire, a few crates, a skull banner
   ============================================================ */
export function makeCamp() {
  const g = new THREE.Group();
  const ring = new THREE.Group();
  g.add(ring);
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2;
    const r = mesh(ring, stoneGeometry(0.28), toon(0x7d7668),
      Math.cos(a) * 1.1, 0.12, Math.sin(a) * 1.1);
    r.scale.setScalar(0.7 + (i % 3) * 0.2);
  }
  for (let i = 0; i < 5; i++) {
    const log = mesh(g, new THREE.CylinderGeometry(0.09, 0.12, 1.0, 5), toon(0x4a3524), 0, 0.3, 0);
    log.rotation.z = Math.PI / 2 - 0.5;
    log.rotation.y = i / 5 * Math.PI * 2;
  }
  const flame = new THREE.Group();
  flame.position.y = 0.45;
  g.add(flame);
  const f1 = mesh(flame, new THREE.ConeGeometry(0.4, 1.1, 7), glow(0xff9a3a, { transparent: true, opacity: 0.92 }), 0, 0.55);
  const f2 = mesh(flame, new THREE.ConeGeometry(0.22, 0.7, 6), glow(0xffe08a), 0, 0.4);
  f1.castShadow = false; f2.castShadow = false;
  const light = new THREE.PointLight(0xff9a40, 2.4, 22, 1.6);
  light.position.y = 1.2;
  g.add(light);

  // banner
  const pole = new THREE.Group();
  pole.position.set(2.6, 0, -1.4);
  g.add(pole);
  mesh(pole, new THREE.CylinderGeometry(0.07, 0.09, 3.4, 6), toon(0x6b4a2e), 0, 1.7);
  const skull = mesh(pole, new THREE.SphereGeometry(0.3, 10, 8), toon(0xe8e0cc), 0, 3.4);
  skull.scale.set(1, 0.9, 1.15);
  const cloth = mesh(pole, new THREE.PlaneGeometry(1.3, 1.6), toon(0x8a3a2e, { side: THREE.DoubleSide }), 0.7, 2.3);

  g.userData = { flame, f1, f2, light, cloth, collide: 0 };
  return g;
}

export function makeInn() {
  const g = new THREE.Group();
  mesh(g, new THREE.BoxGeometry(9, 0.3, 7), toon(0x8a7a5c), 0, 0.15);
  for (const [x, z] of [[-4, -3], [4, -3], [-4, 3], [4, 3]]) {
    mesh(g, new THREE.CylinderGeometry(0.22, 0.26, 4.2, 6), toon(0x6b4a2e), x, 2.1, z);
  }
  const roof = mesh(g, new THREE.ConeGeometry(7.4, 3.6, 4), toon(0xa0623c), 0, 5.8);
  roof.rotation.y = Math.PI / 4;
  const head = mesh(g, new THREE.SphereGeometry(1.1, 12, 10), toon(0x8a5a34), 0, 7.6, 0);
  head.scale.set(1, 1.3, 1.5);
  mesh(g, new THREE.CylinderGeometry(0.3, 0.4, 1.4, 6), toon(0x8a5a34), 0, 8.6, -0.6).rotation.x = -0.5;
  for (const s of [-1, 1]) {
    const ear = mesh(g, new THREE.ConeGeometry(0.22, 0.6, 5), toon(0x8a5a34), s * 0.5, 8.9, 0.1);
    ear.rotation.z = s * 0.3;
  }
  const fire = new THREE.PointLight(0xffc070, 1.6, 20, 1.6);
  fire.position.set(0, 2.2, 0);
  g.add(fire);
  g.userData = { collide: 0 };
  return g;
}

/* ============================================================
   the Four Corners University — the thing on the horizon you keep looking at
   ============================================================ */
/* ============================================================
   A town

   Streets are what make a settlement read as one: buildings turned
   to face a common space rather than scattered at random. This lays
   a market square at the centre, rings it with houses that all face
   inward, runs a lane out toward the road, and finishes with a well,
   stalls and a low boundary wall.
   ============================================================ */
/* ============================================================
   Settlements

   Three authored plans, not one generator with a different seed. A port
   city, a Maer's terraced city and a nowhere village should not share a
   silhouette, and none of them is a ring of houses round a disc — real
   places are laid out along the things that made them: a quay, a cliff,
   a road.

   Every plan is built through the same helpers, which do three things
   the old ring did not: each building sits on the ground under it and
   carries a plinth down into it, every solid thing registers a box in
   `userData.blockers` so you cannot walk through it, and walls are
   stitched to the land segment by segment instead of floating at a
   single height.
   ============================================================ */
/* What each trade hangs over its door. The mark is a handful of boxes
   on the sign board — [x, y, w, h] — because a carved silhouette reads
   at forty metres and a word does not. */
const SHOP = {
  smith: {
    cloth: 0x6a3f33, ink: 0x2b2b2e, trade: 'A SMITH',
    mark: [[0, -0.2, 0.14, 0.6], [0, 0.22, 0.8, 0.22]],          // a hammer
    goods: i => i % 2
      ? new THREE.BoxGeometry(0.1, 0.6, 0.1)
      : new THREE.BoxGeometry(0.42, 0.16, 0.3),
  },
  apothecary: {
    cloth: 0x3f6a5a, ink: 0x2e4a44, trade: 'AN APOTHECARY',
    mark: [[0, -0.12, 0.44, 0.44], [0, 0.22, 0.16, 0.22]],        // a flask
    goods: () => new THREE.CylinderGeometry(0.1, 0.12, 0.34, 7),
  },
  provisioner: {
    cloth: 0x7a6a3c, ink: 0x4a3f28, trade: 'A PROVISIONER',
    mark: [[0, -0.1, 0.56, 0.5], [0, 0.26, 0.3, 0.16]],           // a sack
    goods: i => i % 2
      ? new THREE.CylinderGeometry(0.18, 0.2, 0.36, 8)
      : new THREE.BoxGeometry(0.34, 0.3, 0.28),
  },
  changer: {
    cloth: 0x4a4a6a, ink: 0xb09a52, trade: 'A MONEY-CHANGER',
    mark: [[0, 0.28, 0.06, 0.4], [0, 0.08, 0.9, 0.06],            // a balance
           [-0.36, -0.08, 0.32, 0.06], [0.36, -0.08, 0.32, 0.06]],
    goods: () => new THREE.CylinderGeometry(0.14, 0.14, 0.06, 10),
  },
};

/* Bake a finished town down to one mesh per material.

   Every plank and sill is its own box while the plan is being laid out,
   which is the right way to write it and the wrong way to draw it: each
   box was a draw call in the frame and a second one in the shadow pass,
   and Tarbean alone was two thirds of everything submitted. Nothing in a
   town moves, and the stone materials are already pooled by colour, so
   it all collapses. Lights are left where they hang. */
function bakeStatic(root) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const byMat = new Map(), gone = [], m4 = new THREE.Matrix4();
  root.traverse(o => {
    if (!o.isMesh) return;
    if (!byMat.has(o.material)) byMat.set(o.material, []);
    byMat.get(o.material).push(o);
    gone.push(o);
  });
  const merged = [];
  for (const [mat, list] of byMat) {
    let nv = 0, ni = 0;
    for (const o of list) {
      nv += o.geometry.attributes.position.count;
      ni += o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count;
    }
    const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
    const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let v = 0, k = 0;
    for (const o of list) {
      const src = o.geometry, n = src.attributes.position.count;
      const g = src.clone().applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld));
      pos.set(g.attributes.position.array, v * 3);
      nrm.set(g.attributes.normal.array, v * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, v * 2);
      if (g.index) for (let i = 0; i < g.index.count; i++) idx[k++] = g.index.array[i] + v;
      else for (let i = 0; i < n; i++) idx[k++] = i + v;
      v += n;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = m.receiveShadow = true;
    merged.push(m);
  }
  for (const o of gone) o.removeFromParent();
  for (const m of merged) root.add(m);
}

/* `through` is the bearing, in plan space, that a road comes in from when
   it passes through the town rather than ending there; null otherwise.
   Only the grid plan answers it — no other town has a road through it. */
export function makeTown(seed = 1, radius = 74, plan = 'grid', ground = null, through = null) {
  const rnd = (() => {
    let s = seed >>> 0 || 7;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  })();
  const at = ground || (() => 0);

  const g = new THREE.Group();
  const blockers = [];
  const lights = [];
  const shops = [];
  const WALL = toon(0xa39b86), TIMBER = toon(0x5b4630), THATCH = toon(0x9a8043);
  const SLATE = toon(0x4b5159), DIRT = toon(0x7d7058), PLASTER = toon(0xbdb49c);
  const CITYSTONE = toon(0x938b7c);

  const block = (x, z, hw, hd, rot) => blockers.push({ x, z, hw, hd, rot });

  /* A building: plastered walls between timbers under a pitched roof,
     seated on whatever the ground is doing underneath it and carrying a
     plinth far enough down that no corner of it is ever in the air. */
  const house = (x, z, face, w, d, h, opt = {}) => {
    const b = new THREE.Group();
    /* Seat it on its lowest corner and sink the plinth past its highest,
       or a wide house on a slope stands with one corner in the air. */
    const c = Math.cos(face), si = Math.sin(face);
    let lo = Infinity, hi = -Infinity;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const ox = sx * w / 2, oz = sz * d / 2;
      const gh = at(x + ox * c + oz * si, z - ox * si + oz * c);
      if (gh < lo) lo = gh;
      if (gh > hi) hi = gh;
    }
    const gy = lo;
    const sink = 3.2 + (hi - lo);
    b.position.set(x, gy, z);
    b.rotation.y = face;
    g.add(b);

    const body = opt.stone ? CITYSTONE : (opt.plaster ? PLASTER : WALL);
    // the plinth: down into the hillside, so a sloping site shows stone
    // rather than daylight under the sill
    mesh(b, new THREE.BoxGeometry(w + 0.3, sink, d + 0.3), toon(STONE_DK), 0, 0.1 - sink / 2, 0)
      .userData.grounded = true;
    mesh(b, new THREE.BoxGeometry(w, h, d), body, 0, h / 2, 0);
    if (!opt.stone) {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        mesh(b, new THREE.BoxGeometry(0.22, h, 0.22), TIMBER,
          sx * (w / 2 - 0.11), h / 2, sz * (d / 2 - 0.11));
      }
      mesh(b, new THREE.BoxGeometry(w + 0.1, 0.2, d + 0.1), TIMBER, 0, h - 0.1, 0);
    }

    const roofMat = opt.thatch ? THATCH : SLATE;
    const rh = Math.min(2.6, d * 0.5);
    for (const sgn of [-1, 1]) {
      const slab = mesh(b, new THREE.BoxGeometry(w + 0.6, 0.16, Math.hypot(d / 2, rh) + 0.3),
        roofMat, 0, h + rh / 2, sgn * d / 4);
      slab.rotation.x = sgn * 0.62;
    }
    mesh(b, new THREE.BoxGeometry(w + 0.7, 0.16, 0.2), roofMat, 0, h + rh, 0);

    mesh(b, new THREE.BoxGeometry(0.9, 1.9, 0.1), toon(0x3b2b1c), -w * 0.18, 0.95, d / 2 + 0.03);
    const rows = Math.max(1, Math.round(h / 3));
    for (let r = 0; r < rows; r++) {
      mesh(b, new THREE.BoxGeometry(0.7, 0.7, 0.1), toon(0x22303a),
        w * 0.22, 1.1 + r * 2.6, d / 2 + 0.03);
    }
    if (rnd() < 0.7) {
      mesh(b, new THREE.BoxGeometry(0.5, rh + 1.2, 0.5), body, w * 0.3, h + (rh + 1.2) / 2 - 0.2, -d * 0.2);
    }
    block(x, z, w / 2, d / 2, face);
    return b;
  };

  /* A wall run from a to b, stitched to the ground in short lengths so
     it follows the land instead of hanging over it. */
  const wallRun = (ax, az, bx, bz, h = 2.6, thick = 0.7, mat = toon(STONE_DK)) => {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(len / 5));
    const rot = Math.atan2(bx - ax, bz - az);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      const gy = at(x, z);
      const seg = len / n + 0.3;
      // 4 m of buried wall below the sill: the land can move that far
      // under a long run and never show a gap
      /* rotation.y = yaw puts the box's local +z along the run, and the
         box is built long in z — adding a right angle laid every length
         across the wall line instead of along it. */
      const m = mesh(g, new THREE.BoxGeometry(thick, h + 4, seg), mat, x, gy + h / 2 - 2, z);
      m.rotation.y = rot;
      m.userData.grounded = true;
      block(x, z, thick / 2, seg / 2, rot);
    }
  };

  /* A way in: two piers, a lintel over them, and a pair of timber leaves
     standing open. Walls get one of these or they get a hole. */
  const gate = (x, z, face, span = 6) => {
    const gy = at(x, z);
    const gt = new THREE.Group();
    gt.position.set(x, gy, z);
    gt.rotation.y = face;
    g.add(gt);
    for (const sgn of [-1, 1]) {
      // the piers stand several metres apart, so each takes its own level
      const off = sgn * (span / 2 + 0.8);
      const py = at(x + Math.cos(face) * off, z - Math.sin(face) * off) - gy;
      mesh(gt, new THREE.BoxGeometry(1.6, 11, 1.6), toon(STONE), off, py + 1.5, 0)
        .userData.grounded = true;
      mesh(gt, new THREE.BoxGeometry(2.0, 0.5, 2.0), toon(STONE), off, 6.4, 0);
      // a leaf, standing open against its pier
      const leaf = mesh(gt, new THREE.BoxGeometry(span / 2 - 0.2, 3.6, 0.22), TIMBER,
        sgn * (span / 2 + 0.3), 1.8, -1.3);
      leaf.rotation.y = sgn * 1.15;
      const wx = x + Math.sin(face) * 0 + Math.cos(face) * sgn * (span / 2 + 0.8);
      const wz = z - Math.sin(face) * sgn * (span / 2 + 0.8);
      block(wx, wz, 0.8, 0.8, face);
    }
    mesh(gt, new THREE.BoxGeometry(span + 3.6, 1.1, 1.8), toon(STONE), 0, 7.0, 0);
    const l = new THREE.PointLight(0xffb86a, 1.6, 26, 1.6);
    l.position.set(0, 5.2, 0.9);
    gt.add(l); lights.push(l);
    return gt;
  };

  const lamp = (x, z) => {
    const gy = at(x, z);
    mesh(g, new THREE.BoxGeometry(0.16, 4.0, 0.16), TIMBER, x, gy + 2.0, z);
    const l = new THREE.PointLight(0xffb86a, 1.5, 30, 1.6);
    l.position.set(x, gy + 4.1, z);
    g.add(l); lights.push(l);
  };

  /* beaten earth, laid as a rectangle because streets are rectangles */
  /* Beaten earth, laid in tiles. A ninety-metre slab sampled at its
     middle is a ramp hanging over both ends of the street. */
  const paving = (x, z, w, d, rot = 0) => {
    const nx = Math.max(1, Math.round(w / 10)), nz = Math.max(1, Math.round(d / 10));
    const tw = w / nx, td = d / nz;
    const c = Math.cos(rot), si = Math.sin(rot);
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) {
        const ox = (i + 0.5 - nx / 2) * tw, oz = (j + 0.5 - nz / 2) * td;
        const px = x + ox * c + oz * si, pz = z - ox * si + oz * c;
        const m = mesh(g, new THREE.BoxGeometry(tw + 0.2, 1.2, td + 0.2), DIRT,
          px, at(px, pz) - 0.5, pz);
        m.rotation.y = rot;
        m.castShadow = false;
      }
    }
  };

  const well = (x, z) => {
    const gy = at(x, z);
    const w = new THREE.Group();
    w.position.set(x, gy, z);
    g.add(w);
    mesh(w, new THREE.CylinderGeometry(1.0, 1.1, 1.0, 12), toon(STONE), 0, 0.5);
    mesh(w, new THREE.TorusGeometry(1.0, 0.12, 6, 14), toon(STONE_DK), 0, 1.0).rotation.x = Math.PI / 2;
    for (const sgn of [-1, 1]) mesh(w, new THREE.BoxGeometry(0.16, 2.0, 0.16), TIMBER, sgn * 0.9, 1.9, 0);
    mesh(w, new THREE.BoxGeometry(2.4, 0.14, 1.2), THATCH, 0, 2.95, 0);
    block(x, z, 1.2, 1.2, 0);
  };

  /* ---- a shopfront ----
     A shop is a house with its shutter down: a counter projecting into
     the street under an awning, goods on the sill, and a sign on a
     bracket. The keeper stands behind the counter and you stand in
     front of it, which is how a medieval shop actually worked and also
     sidesteps the doorway problem entirely — there is no door to stand
     in, so the blocker boxes never have to leave a hole in a wall.

     `face` points out of the shopfront, into the street. */
  const shopfront = (x, z, face, kind) => {
    const b = house(x, z, face, 7.5, 6.5, 5.0, { plaster: true });
    const c = Math.cos(face), si = Math.sin(face);
    // a point `out` metres in front of the shop, in plan space
    const ahead = out => ({ x: x + si * out, z: z + c * out });

    // the counter: a board on two posts, standing clear of the wall
    const sill = ahead(4.1);
    const ct = new THREE.Group();
    ct.position.set(sill.x, at(sill.x, sill.z), sill.z);
    ct.rotation.y = face;
    g.add(ct);
    mesh(ct, new THREE.BoxGeometry(5.0, 0.18, 1.0), TIMBER, 0, 1.0, 0);
    mesh(ct, new THREE.BoxGeometry(4.6, 0.9, 0.12), toon(0x4a3a28), 0, 0.5, -0.4);
    for (const sx of [-1, 1]) mesh(ct, new THREE.BoxGeometry(0.16, 1.0, 0.16), TIMBER, sx * 2.3, 0.5, 0.35);
    block(sill.x, sill.z, 2.5, 0.5, face);

    // the awning over it, sloping out from the wall
    const aw = ahead(2.6);
    const am = mesh(g, new THREE.BoxGeometry(6.2, 0.1, 3.6),
      toon(SHOP[kind].cloth), aw.x, at(aw.x, aw.z) + 3.2, aw.z);
    am.rotation.y = face;
    am.rotateX(-0.34);
    am.castShadow = false;

    // the sign: a bracket off the wall and a board hanging from it with
    // the trade's mark cut into it, because nobody out here reads
    const sg = ahead(3.4);
    const gy = at(sg.x, sg.z);
    const sgn = new THREE.Group();
    sgn.position.set(sg.x, gy, sg.z);
    sgn.rotation.y = face;
    g.add(sgn);
    mesh(sgn, new THREE.BoxGeometry(0.12, 0.12, 1.8), TIMBER, -2.6, 4.3, -0.6);
    mesh(sgn, new THREE.BoxGeometry(0.1, 0.1, 0.1), TIMBER, -2.6, 4.0, 0.2);
    const board = mesh(sgn, new THREE.BoxGeometry(1.5, 1.1, 0.08), toon(0x4a3a28), -2.6, 3.4, 0.2);
    for (const m of SHOP[kind].mark) {
      mesh(board, new THREE.BoxGeometry(m[2], m[3], 0.06), toon(SHOP[kind].ink), m[0], m[1], 0.07);
    }

    // goods on the sill, so the counter reads as a shop at a glance
    for (let i = 0; i < 4; i++) {
      const ox = -1.7 + i * 1.15;
      mesh(ct, SHOP[kind].goods(i), toon(SHOP[kind].ink), ox, 1.25, -0.05);
    }

    const stand = ahead(5.2);          // where the keeper waits, street side
    shops.push({ kind, x: stand.x, z: stand.z, yaw: face + Math.PI });
    return b;
  };

  const stall = (x, z, rot, i) => {
    const gy = at(x, z);
    const st = new THREE.Group();
    st.position.set(x, gy, z);
    st.rotation.y = rot;
    g.add(st);
    mesh(st, new THREE.BoxGeometry(2.4, 0.16, 1.2), TIMBER, 0, 0.95, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      mesh(st, new THREE.BoxGeometry(0.1, 1.0, 0.1), TIMBER, sx * 1.1, 0.5, sz * 0.5);
    }
    const canopy = [0xa6443c, 0x3f6a8a, 0x8a7a3c, 0x55713f, 0x7a4a7c][i % 5];
    for (const sgn of [-1, 1]) {
      const sheet = mesh(st, new THREE.BoxGeometry(2.6, 0.08, 1.0), toon(canopy), 0, 1.9, sgn * 0.42);
      sheet.rotation.x = sgn * 0.5;
    }
  };

  /* ---------------- the plans ---------------- */

  if (plan === 'ribbon') {
    /* NEWARRE. One road, a handful of buildings either side of it, the
       Waystone Inn at the top end and a field wall where the fields
       start. Nothing here is defended because nothing here is worth it. */
    const L = radius * 1.5;
    paving(0, 0, 9, L);
    /* Two of these are shops. Converting a building the plan already
       laid out, rather than adding one beside it, is the only way to
       be sure a shopfront never lands inside a house — the row is
       placed with a seeded jitter and its exact gaps are not knowable
       from out here. A village supports a smith and somebody who sells
       string; it does not support a money-changer, which is why
       carrying the wrong coin out here is a real problem. */
    for (let i = 0; i < 5; i++) {
      const z = -L * 0.34 + i * (L * 0.17);
      if (i === 1) shopfront(-11.0, z + 1.5, Math.PI / 2, 'smith');
      else {
        house(-9.5 - rnd() * 2, z + rnd() * 3, Math.PI / 2,
          5.0 + rnd() * 2, 5.0 + rnd() * 1.6, 3.2 + rnd() * 1.1, { thatch: true });
      }
      if (i < 4) {
        if (i === 2) shopfront(11.0, z + 6.5, -Math.PI / 2, 'provisioner');
        else {
          house(9.5 + rnd() * 2, z + 5 + rnd() * 3, -Math.PI / 2,
            5.0 + rnd() * 2, 5.0 + rnd() * 1.6, 3.2 + rnd() * 1.0, { thatch: true });
        }
      }
    }
    // the inn: two storeys, a yard, and a bracket with no sign on it
    const inn = house(0, -L * 0.46, 0, 11, 8, 6.4, { plaster: true });
    mesh(inn, new THREE.BoxGeometry(0.16, 0.16, 1.6), TIMBER, 4.4, 6.0, 4.6);
    mesh(inn, new THREE.BoxGeometry(0.1, 1.2, 1.0), toon(0x3b2b1c), 4.4, 5.3, 5.3);
    lamp(5.6, -L * 0.46 + 6);
    well(-5.5, L * 0.08);
    // a low drystone field wall down each side, open where the road runs
    wallRun(-16, -L * 0.30, -16, L * 0.42, 1.2, 0.6);
    wallRun(16, -L * 0.24, 16, L * 0.42, 1.2, 0.6);
    wallRun(-16, L * 0.42, -5, L * 0.42, 1.2, 0.6);
    wallRun(5, L * 0.42, 16, L * 0.42, 1.2, 0.6);
    gate(0, L * 0.42, 0, 8);
    lamp(-6, -6);

  } else if (plan === 'terrace') {
    /* SEVEREN. Two tiers on a hillside, split by a retaining wall with
       a stair through it, grand houses on the upper, trade on the lower,
       and a proper gate at the bottom of the hill. */
    const W = radius * 1.25, D = radius * 1.5;
    const split = -D * 0.06;
    paving(0, D * 0.22, W * 0.5, D * 0.3);
    paving(0, -D * 0.26, W * 0.42, D * 0.26);

    // lower town: trade, two facing streets
    for (let i = 0; i < 6; i++) {
      const z = D * 0.06 + (i % 3) * 11;
      const sgn = i < 3 ? -1 : 1;
      house(sgn * (W * 0.27), z, sgn > 0 ? -Math.PI / 2 : Math.PI / 2,
        7 + rnd() * 2, 6 + rnd() * 2, 5.5 + rnd() * 2, { plaster: true });
    }
    for (let i = 0; i < 5; i++) stall(-W * 0.12 + i * (W * 0.06), D * 0.3, 0.3, i);
    /* The lower town is where trade is allowed to happen. The house
       rows above run out to about z = D*0.3 and the perimeter stands
       at D*0.58, so these two ranks sit in the clear band between. */
    shopfront(-W * 0.3, D * 0.40, Math.PI / 2, 'smith');
    shopfront(W * 0.3, D * 0.40, -Math.PI / 2, 'apothecary');
    shopfront(-W * 0.3, D * 0.50, Math.PI / 2, 'provisioner');
    shopfront(W * 0.3, D * 0.50, -Math.PI / 2, 'changer');
    well(W * 0.1, D * 0.26);

    // the retaining wall, and a stair up through the middle of it
    wallRun(-W * 0.52, split, -5.5, split, 5.0, 1.4, toon(STONE));
    wallRun(5.5, split, W * 0.52, split, 5.0, 1.4, toon(STONE));
    /* Each step is a solid block from under the ground up to its tread.
       Treads stacked at a fixed rise over sloping ground leave the top
       of the flight hanging four metres clear of the hillside. */
    const lowY = at(0, split + 4.0);
    for (let i = 0; i < 9; i++) {
      const sz2 = split + 3.6 - i * 0.92;
      const top = lowY + 0.45 + i * 0.6;
      const gh = Math.min(at(0, sz2), lowY);
      const hgt = top - gh + 3;
      mesh(g, new THREE.BoxGeometry(10, hgt, 1.02), toon(STONE), 0, top - hgt / 2, sz2)
        .userData.grounded = true;
    }

    // upper town: the Maer's side. Stone, slate, tall.
    for (let i = 0; i < 7; i++) {
      const col = i % 4, row = (i / 4) | 0;
      house(-W * 0.33 + col * (W * 0.22), -D * 0.2 - row * 14, Math.PI,
        9 + rnd() * 2.5, 8 + rnd() * 2, 8.5 + rnd() * 3.5, { stone: true });
    }
    lamp(-W * 0.2, D * 0.12); lamp(W * 0.2, D * 0.12); lamp(0, -D * 0.12);

    // perimeter: a rectangle with the corners cut, gate at the low end
    const w2 = W * 0.6, d2 = D * 0.58, c = 12;
    wallRun(-w2, -d2 + c, -w2, d2 - c, 4.2, 1.0);
    wallRun(w2, -d2 + c, w2, d2 - c, 4.2, 1.0);
    wallRun(-w2 + c, -d2, w2 - c, -d2, 4.2, 1.0);
    wallRun(-w2, -d2 + c, -w2 + c, -d2, 4.2, 1.0);
    wallRun(w2 - c, -d2, w2, -d2 + c, 4.2, 1.0);
    wallRun(-w2, d2 - c, -w2 + c, d2, 4.2, 1.0);
    wallRun(w2 - c, d2, w2, d2 - c, 4.2, 1.0);
    wallRun(-w2 + c, d2, -5, d2, 4.2, 1.0);
    wallRun(5, d2, w2 - c, d2, 4.2, 1.0);
    gate(0, d2, 0, 7);

  } else {
    /* TARBEAN. A port: blocks of tall narrow houses on a grid of
       streets, packed hard against a rectangular wall, with one
       gatehouse and no room anywhere. */
    const W = radius * 1.35, D = radius * 1.15;
    paving(0, 0, W * 0.9, 7);
    paving(0, 0, 7, D * 1.0);
    const w2 = W * 0.62, d2 = D * 0.66;

    /* The second way in: where the road from `through` meets the wall. A
       bearing that lands on the front wall is left to the main gate. */
    let way = null;
    if (through !== null) {
      const dx = Math.sin(through), dz = Math.cos(through);
      const tx = w2 / Math.max(1e-6, Math.abs(dx)), tz = d2 / Math.max(1e-6, Math.abs(dz));
      const side = tx < tz ? (dx < 0 ? 'left' : 'right') : (dz < 0 ? 'back' : null);
      const run = Math.min(tx, tz);
      if (side) way = { dx, dz, side, x: dx * run, z: dz * run };
    }
    // is a house here standing in that road?
    const inTheWay = (x, z) => way && x * way.dx + z * way.dz > 0
      && Math.abs(x * way.dz - z * way.dx) < 6.5;

    const cols = 4, rows = 3;
    for (let cx = 0; cx < cols; cx++) {
      for (let cz = 0; cz < rows; cz++) {
        // 0.38 put the outer columns through the side wall: the block
        // centre reached W*0.57 and the wall stands at W*0.62
        const bx = (cx - (cols - 1) / 2) * (W * 0.30);
        const bz = (cz - (rows - 1) / 2) * (D * 0.38);
        if (Math.abs(bx) < W * 0.1 && Math.abs(bz) < D * 0.1) continue;   // the crossroads
        // a block: four narrow houses back to back
        for (let k = 0; k < 4; k++) {
          const ox = (k % 2 ? 1 : -1) * 4.2, oz = (k < 2 ? -1 : 1) * 4.6;
          const w = 3.6 + rnd() * 1.2, d = 4.4 + rnd() * 1.2, h = 5.5 + rnd() * 4.0;
          const plaster = rnd() < 0.5;
          // spend the chimney's roll too, so the rest of the town is the
          // same town with or without the house
          if (inTheWay(bx + ox, bz + oz)) { rnd(); continue; }
          house(bx + ox, bz + oz, k < 2 ? Math.PI : 0, w, d, h, { plaster });
        }
      }
    }
    well(W * 0.14, D * 0.1);
    /* A port changes money whether the crown likes it or not, so
       Tarbean gets the full set, facing the north-south street. The
       housing blocks are centred on z = 0 and +-D*0.38 and reach about
       seven metres either side of their centre, so z = +-18 is the one
       band with room for a counter. */
    shopfront(-12.5, -18, Math.PI / 2, 'smith');
    shopfront(12.5, -18, -Math.PI / 2, 'changer');
    shopfront(-12.5, 18, Math.PI / 2, 'apothecary');
    shopfront(12.5, 18, -Math.PI / 2, 'provisioner');
    for (let i = 0; i < 5; i++) stall(-W * 0.2 + i * (W * 0.1), 4.6, 0.2, i);
    lamp(-W * 0.3, 0); lamp(W * 0.3, 0); lamp(0, -D * 0.34);

    /* The road meets this wall at a slant, so its gate is wider than the
       main one to pass the same traffic. */
    const SPAN = 9, HALF = SPAN / 2 + 1.5;
    const side = (name, ax, az, bx, bz, face) => {
      if (!way || way.side !== name) { wallRun(ax, az, bx, bz, 5.0, 1.1); return; }
      const len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len;
      wallRun(ax, az, way.x - ux * HALF, way.z - uz * HALF, 5.0, 1.1);
      wallRun(way.x + ux * HALF, way.z + uz * HALF, bx, bz, 5.0, 1.1);
      gate(way.x, way.z, face, SPAN);
    };
    side('back', -w2, -d2, w2, -d2, Math.PI);
    side('left', -w2, -d2, -w2, d2, -Math.PI / 2);
    side('right', w2, -d2, w2, d2, Math.PI / 2);
    wallRun(-w2, d2, -5, d2, 5.0, 1.1);
    wallRun(5, d2, w2, d2, 5.0, 1.1);
    gate(0, d2, 0, 7);
    // corner towers, because a port city has them
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const tx = sx * w2, tz = sz * d2, ty = at(tx, tz);
      const tw = new THREE.Group();
      tw.position.set(tx, ty, tz);
      g.add(tw);
      mesh(tw, new THREE.BoxGeometry(5, 17, 5), toon(STONE), 0, 2.0, 0).userData.grounded = true;
      mesh(tw, new THREE.BoxGeometry(6, 0.7, 6), toon(STONE_DK), 0, 10.6, 0);
      block(tx, tz, 2.5, 2.5, 0);
    }
  }

  bakeStatic(g);
  g.userData = { town: true, lights, blockers, shops, collide: 0, footprint: 0 };
  return g;
}

/* A ring of greystones where the Eld is oldest. Eight leaning stones
   and nothing growing between them — the kind of place the stories say
   you should walk around, not through. */
export function makeFaeRing(radius = 11) {
  const g = new THREE.Group();
  const stone = toon(0x6e6a63), dark = toon(0x4a4740);
  const lights = [];
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    const x = Math.cos(a) * radius, z = Math.sin(a) * radius;
    const h = 2.6 + (i % 3) * 0.7;
    const m = mesh(g, new THREE.BoxGeometry(0.9, h + 3, 0.7), stone, x, h / 2 - 1.5, z);
    m.rotation.y = -a;
    m.rotation.z = (i % 2 ? 1 : -1) * (0.05 + (i % 3) * 0.03);
    m.userData.grounded = true;
  }
  // the floor of the ring: beaten bare, nothing has grown here in years
  mesh(g, new THREE.CylinderGeometry(radius * 0.86, radius * 0.9, 0.3, 20),
    toon(0x4b4336), 0, 0.02);
  // and a low light that is not coming from the sky
  const l = new THREE.PointLight(0x7fd8c8, 0.9, radius * 3.4, 1.8);
  l.position.set(0, 1.2, 0);
  g.add(l); lights.push(l);
  g.userData = { faering: true, lights, collide: 0, footprint: 0, radius };
  return g;
}

export function makeUniversity() {
  // The University: a long stone range of halls and workshops with the
  // Archives standing windowless over all of it.
  const g = new THREE.Group();
  const stone = toon(0x8a8172), dark = toon(0x645d52), slate = toon(0x45505c);

  // a solid terrace cut deep into the rise: the top carries the ranges, the
  // body of it is buried, so there is no underside to see from the valley
  mesh(g, new THREE.CylinderGeometry(40, 52, 56, 14), dark, 0, -20);

  // the ranges
  const hall = (x, z, w, d, h, rot) => {
    const b = mesh(g, new THREE.BoxGeometry(w, h, d), stone, x, h / 2 + 8, z);
    b.rotation.y = rot || 0;
    const roof = mesh(g, new THREE.BoxGeometry(w * 1.08, 1.6, d * 1.08), slate, x, h + 8.6, z);
    roof.rotation.y = rot || 0;
    return b;
  };
  hall(-16, 10, 26, 13, 13);
  hall(16, 12, 22, 12, 11, 0.18);
  hall(-4, -16, 30, 12, 15, -0.1);
  hall(24, -8, 12, 18, 10, 0.5);

  // the Archives: a blunt windowless block, taller than anything near it
  const arch = mesh(g, new THREE.BoxGeometry(22, 54, 22), stone, -2, 35, -2);
  mesh(g, new THREE.BoxGeometry(24, 2.2, 24), dark, -2, 62.5, -2);
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * Math.PI * 2;
    mesh(g, new THREE.BoxGeometry(3, 50, 3), dark, -2 + Math.cos(a) * 11, 35, -2 + Math.sin(a) * 11);
  }
  // one lit door at its foot
  const door = mesh(g, new THREE.BoxGeometry(4, 7, 1), toon(0x3a2a1c), -2, 11.5, 9.2);
  const lamp = new THREE.PointLight(0xffc070, 2.4, 40, 1.5);
  lamp.position.set(-2, 13, 11);
  g.add(lamp);

  // lamps along the ranges
  const beacons = [];
  for (const [lx, lz] of [[-16, 18], [16, 19], [-4, -23], [26, -8]]) {
    const l = new THREE.PointLight(0xffb86a, 1.6, 34, 1.6);
    l.position.set(lx, 22, lz);
    g.add(l);
    beacons.push(l);
  }

  g.userData = { malice: [], beam: lamp, beacons, collide: 40, footprint: 52, terraceColor: 0x5a5349 };
  return g;
}

/* ============================================================
   Delve interiors
   ============================================================ */
export function makeDelveRoom(variant) {
  const g = new THREE.Group();
  const wallMat = toon(0x24262f);
  const floorMat = toon(0x2e313c);
  const W = 26, D = 26, H = 9;

  const floor = mesh(g, new THREE.BoxGeometry(W, 1, D), floorMat, 0, -0.5, 0);
  floor.receiveShadow = true;
  mesh(g, new THREE.BoxGeometry(W, H, 1), wallMat, 0, H / 2, -D / 2);
  mesh(g, new THREE.BoxGeometry(W, H, 1), wallMat, 0, H / 2, D / 2);
  mesh(g, new THREE.BoxGeometry(1, H, D), wallMat, -W / 2, H / 2, 0);
  mesh(g, new THREE.BoxGeometry(1, H, D), wallMat, W / 2, H / 2, 0);
  mesh(g, new THREE.BoxGeometry(W, 1, D), wallMat, 0, H, 0);

  // inlaid floor grid
  for (let i = -3; i <= 3; i++) {
    const a = mesh(g, new THREE.BoxGeometry(W - 2, 0.06, 0.08), glow(0x2f6a7a), 0, 0.02, i * 3.4);
    const b = mesh(g, new THREE.BoxGeometry(0.08, 0.06, D - 2), glow(0x2f6a7a), i * 3.4, 0.02, 0);
    a.castShadow = b.castShadow = false;
  }
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * Math.PI * 2;
    const l = new THREE.PointLight(0x6fe8ff, 1.1, 28, 1.5);
    l.position.set(Math.cos(a) * 9, 6, Math.sin(a) * 9);
    g.add(l);
    const lamp = mesh(g, new THREE.SphereGeometry(0.4, 10, 8), glow(0x9ff0ff), Math.cos(a) * 9, 6, Math.sin(a) * 9);
    lamp.castShadow = false;
  }

  // the altar at the far end
  const altar = new THREE.Group();
  altar.position.set(0, 0, -9.5);
  g.add(altar);
  mesh(altar, new THREE.CylinderGeometry(2.4, 2.8, 0.9, 8), toon(0x3a3d49), 0, 0.45);
  const monk = mesh(altar, new THREE.ConeGeometry(1.1, 2.6, 8), toon(0x2a2d38), 0, 2.2);
  const monkGlow = mesh(altar, new THREE.SphereGeometry(0.5, 12, 10), glow(0xffd98a), 0, 3.2);
  monkGlow.castShadow = false;
  const orbLight = new THREE.PointLight(0xffd98a, 2, 20, 1.5);
  orbLight.position.set(0, 3.2, 0);
  altar.add(orbLight);

  const pieces = { walls: [], plates: [], balls: [], crackedWall: null };

  if (variant === 2) {
    // pressure plate: roll the ball onto it
    const plate = mesh(g, new THREE.CylinderGeometry(1.5, 1.6, 0.26, 10), toon(0x5a4a2e), -6, 0.14, 4);
    plate.userData.isPlate = true;
    const ring = mesh(g, new THREE.TorusGeometry(1.5, 0.08, 6, 18), glow(RUNE_COLD), -6, 0.3, 4);
    ring.rotation.x = Math.PI / 2;
    ring.castShadow = false;
    const ball = mesh(g, new THREE.SphereGeometry(1.0, 14, 12), toon(0x7d8a94), 6, 1.0, 5);
    pieces.plates.push({ plate, ring, pos: new THREE.Vector3(-6, 0, 4) });
    pieces.balls.push({ mesh: ball, vx: 0, vz: 0 });
    const barrier = mesh(g, new THREE.BoxGeometry(7, 5, 0.6), toon(0x3a3d49, { transparent: true, opacity: 0.85 }), 0, 2.5, -6);
    pieces.barrier = barrier;
  } else if (variant === 3) {
    // a cracked wall hiding the way through
    const w = mesh(g, new THREE.BoxGeometry(7, 5, 1.2), toon(0x3f424d), 0, 2.5, -6);
    for (let i = 0; i < 7; i++) {
      const c = mesh(g, new THREE.BoxGeometry(0.16, 1.2 + (i % 3) * 0.6, 0.1), toon(0x22242c),
        -2.4 + i * 0.8, 2.2 + (i % 2) * 0.8, -5.38);
      c.rotation.z = (i % 2 ? 1 : -1) * 0.4;
    }
    pieces.crackedWall = w;
  } else if (variant === 1) {
    // combat: a sentry scout waits
    pieces.combat = true;
  }

  g.userData = { pieces, altar, monkGlow, orbLight, W, D, H };
  return g;
}

/* ============================================================
   Small effects
   ============================================================ */
export function makeArrow() {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.9, 5), toon(0xd8c090));
  shaft.rotation.x = Math.PI / 2;
  g.add(shaft);
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 4), toon(0xdfe7f2));
  head.rotation.x = Math.PI / 2;
  head.position.z = 0.52;
  g.add(head);
  for (let i = 0; i < 3; i++) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.12), toon(0xe8e4d8, { side: THREE.DoubleSide }));
    f.position.z = -0.4;
    f.rotation.z = i / 3 * Math.PI * 2;
    f.rotation.y = Math.PI / 2;
    g.add(f);
  }
  return g;
}

export function makeBomb(round) {
  const g = new THREE.Group();
  const geo = round ? new THREE.SphereGeometry(0.3, 14, 12) : new THREE.BoxGeometry(0.5, 0.5, 0.5);
  const body = new THREE.Mesh(geo, toon(0x2a3a4e));
  body.castShadow = true;
  g.add(body);
  const seams = new THREE.Mesh(
    round ? new THREE.TorusGeometry(0.3, 0.03, 5, 16) : new THREE.TorusGeometry(0.33, 0.03, 5, 4),
    glow(0x6fe8ff));
  seams.rotation.x = Math.PI / 2;
  g.add(seams);
  const seams2 = seams.clone();
  seams2.rotation.y = Math.PI / 2;
  seams2.rotation.x = 0;
  g.add(seams2);
  g.userData = { body, seams: [seams, seams2] };
  return g;
}

export function makeSlash() {
  const geo = new THREE.RingGeometry(0.7, 1.9, 18, 1, 0, Math.PI * 0.85);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xe8f4ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false,
  });
  const m = new THREE.Mesh(geo, mat);
  m.renderOrder = 4;
  return m;
}

export function makeBurst(color = 0xffd27a, count = 10) {
  const g = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(new THREE.TetrahedronGeometry(0.16 + Math.random() * 0.12),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 }));
    const a = Math.random() * Math.PI * 2, e = Math.random() * 1.2;
    m.userData.v = new THREE.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e) + 0.4, Math.sin(a) * Math.cos(e))
      .multiplyScalar(3 + Math.random() * 4);
    g.add(m);
  }
  return g;
}

export function makeSmoke() {
  const g = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4 + Math.random() * 0.4, 0),
      new THREE.MeshBasicMaterial({ color: 0x3a3a44, transparent: true, opacity: 0.6 }));
    const a = Math.random() * Math.PI * 2;
    m.position.set(Math.cos(a) * 0.5, Math.random() * 0.6, Math.sin(a) * 0.5);
    m.userData.v = new THREE.Vector3(Math.cos(a) * 1.6, 2.2 + Math.random(), Math.sin(a) * 1.6);
    g.add(m);
  }
  return g;
}

export function makeSpiritOrb() {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 14), glow(0xffe9a8));
  g.add(core);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.52, 16, 14),
    new THREE.MeshBasicMaterial({ color: 0xffc85a, transparent: true, opacity: 0.3 }));
  g.add(halo);
  const l = new THREE.PointLight(0xffd98a, 2, 14, 1.5);
  g.add(l);
  g.userData = { core, halo };
  return g;
}

/* Coin of the realm: iron drabs, copper jots, silver talents. A struck disc
   with a raised rim and a stamped face, lying flat so it catches the light. */
/* A stoppered glass from the Medica — squat, green, and the only thing
   in your pack that argues with a sword. */
export function makeDraught(strong) {
  const g = new THREE.Group();
  const glass = toon(strong ? 0x4a86c8 : 0x8a4a5e, { kind: 'glow' });
  mesh(g, new THREE.CylinderGeometry(0.11, 0.13, 0.22, 7), glass, 0, 0.11);
  mesh(g, new THREE.CylinderGeometry(0.05, 0.05, 0.1, 6), glass, 0, 0.26);
  mesh(g, new THREE.CylinderGeometry(0.055, 0.055, 0.04, 6), toon(0x6b4a2e), 0, 0.32);
  const l = new THREE.PointLight(strong ? 0x6fb4ff : 0xff7a8c, 0.8, 3.4, 1.8);
  l.position.set(0, 0.18, 0);
  g.add(l);
  return g;
}

/* A blade off a body, stuck point-first in the ground. */
export function makeBladeDrop() {
  const g = new THREE.Group();
  const steel = toon(0xb9c0c8, { kind: 'metal' });
  mesh(g, new THREE.BoxGeometry(0.07, 0.95, 0.015), steel, 0, 0.48, 0);
  mesh(g, new THREE.BoxGeometry(0.26, 0.05, 0.05), toon(0x5a4a38), 0, 0.96, 0);
  mesh(g, new THREE.CylinderGeometry(0.035, 0.03, 0.22, 6), toon(0x3b2b1c), 0, 1.08, 0);
  g.rotation.z = 0.22;
  const l = new THREE.PointLight(0xdfe6ee, 0.55, 3.0, 2.0);
  l.position.set(0, 0.6, 0);
  g.add(l);
  return g;
}

export function makeTalent(kind = 0) {
  const METAL = [0x6e665c, 0x6e665c, 0xb0773c, 0xb0773c, 0xd8d8e2, 0xe6c35a];
  const col = METAL[kind % 6];
  const g = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.055, 16), toon(col));
  disc.castShadow = true;
  g.add(disc);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.188, 0.026, 6, 18),
    toon(new THREE.Color(col).multiplyScalar(0.72).getHex()));
  rim.rotation.x = Math.PI / 2;
  g.add(rim);
  // the stamp: a bar across the face, enough to read as minted at this size
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.012, 0.05),
    toon(new THREE.Color(col).multiplyScalar(0.6).getHex()));
  bar.position.y = 0.03;
  g.add(bar);
  g.rotation.z = 0.35;
  g.userData = { kind };
  return g;
}

export function makeHeartPickup() {
  const g = new THREE.Group();
  const mat = toon(0xe8465a);
  for (const [x, y, s] of [[-0.12, 0.14, 0.17], [0.12, 0.14, 0.17]]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(s, 10, 8), mat);
    b.position.set(x, y, 0);
    g.add(b);
  }
  const c = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.34, 8), mat);
  c.position.y = -0.08;
  c.rotation.x = Math.PI;
  g.add(c);
  return g;
}

export function makeTorch() {
  const g = new THREE.Group();
  mesh(g, new THREE.CylinderGeometry(0.08, 0.1, 2.2, 6), toon(0x5a3f28), 0, 1.1);
  const f = mesh(g, new THREE.ConeGeometry(0.22, 0.6, 6), glow(0xff9a3a), 0, 2.4);
  f.castShadow = false;
  const l = new THREE.PointLight(0xff9a40, 1.8, 16, 1.6);
  l.position.y = 2.4;
  g.add(l);
  g.userData = { flame: f, light: l };
  return g;
}
