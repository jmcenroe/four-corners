/* ============================================================
   PROPS — the things worth walking toward
   Waystones, delves, chests, runes, statues, camps, the university,
   and the small effects that sell a hit.
   ============================================================ */

import { solid } from './look.js';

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

// most of what stands out here is cut stone; the rest says so when it asks
const toon = (color, o = {}) => solid(color, o.kind || 'rock', o);
const glow = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o });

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
    const kerb = mesh(g, new THREE.DodecahedronGeometry(0.6, 0), toon(STONE_DK),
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
  const capstone = mesh(shaft, new THREE.DodecahedronGeometry(1.0, 0), toon(STONE), 0, 12.3);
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

  g.userData = { lights, eye: lamp, padOffset: new THREE.Vector3(0, 0, 2.6), collide: 2.1 };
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
    const r = mesh(ring, new THREE.DodecahedronGeometry(0.28, 0), toon(0x7d7668),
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
export function makeTown(seed = 1, radius = 74) {
  const rnd = (() => {
    let s = seed >>> 0 || 7;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  })();

  const g = new THREE.Group();
  const WALL = toon(0xa39b86), TIMBER = toon(0x5b4630), THATCH = toon(0x9a8043);
  const SLATE = toon(0x4b5159), DIRT = toon(0x7d7058);

  /* a house: plastered walls between timbers, under a pitched roof */
  const house = (x, z, face, w, d, h, roofKind) => {
    const b = new THREE.Group();
    b.position.set(x, 0, z);
    b.rotation.y = face;
    g.add(b);

    mesh(b, new THREE.BoxGeometry(w, h, d), WALL, 0, h / 2, 0);
    // corner posts and a beam, so the walls are not blank slabs
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      mesh(b, new THREE.BoxGeometry(0.22, h, 0.22), TIMBER, sx * (w / 2 - 0.11), h / 2, sz * (d / 2 - 0.11));
    }
    mesh(b, new THREE.BoxGeometry(w + 0.1, 0.2, d + 0.1), TIMBER, 0, h - 0.1, 0);

    // roof: two pitched slabs meeting at a ridge
    const roofMat = roofKind ? THATCH : SLATE;
    const pitch = 0.62, rh = Math.min(2.4, d * 0.5);
    for (const s of [-1, 1]) {
      const slab = mesh(b, new THREE.BoxGeometry(w + 0.6, 0.16, Math.hypot(d / 2, rh) + 0.3),
        roofMat, 0, h + rh / 2, s * d / 4);
      slab.rotation.x = s * pitch;
    }
    mesh(b, new THREE.BoxGeometry(w + 0.7, 0.16, 0.2), roofMat, 0, h + rh, 0);

    // door facing the square, and a window beside it
    mesh(b, new THREE.BoxGeometry(0.9, 1.9, 0.1), toon(0x3b2b1c), -w * 0.18, 0.95, d / 2 + 0.03);
    mesh(b, new THREE.BoxGeometry(0.7, 0.7, 0.1), toon(0x22303a), w * 0.22, h * 0.6, d / 2 + 0.03);

    // chimney
    if (rnd() < 0.7) {
      mesh(b, new THREE.BoxGeometry(0.5, rh + 1.1, 0.5), WALL, w * 0.3, h + (rh + 1.1) / 2 - 0.2, -d * 0.2);
    }
    return b;
  };

  // the square itself: beaten earth, slightly proud of the turf
  const square = mesh(g, new THREE.CylinderGeometry(radius * 0.3, radius * 0.3, 0.3, 16), DIRT, 0, 0.1);

  // two rings of houses, all facing the centre
  for (const [ring, count, rr] of [[0, 9, radius * 0.52], [1, 12, radius * 0.8]]) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + ring * 0.26 + rnd() * 0.12;
      const d0 = rr * (0.9 + rnd() * 0.2);
      const x = Math.cos(a) * d0, z = Math.sin(a) * d0;
      const w = 4.4 + rnd() * 3.0, dp = 4.0 + rnd() * 2.4;
      const h = 3.0 + rnd() * (ring ? 1.2 : 2.6);
      house(x, z, Math.atan2(-x, -z), w, dp, h, rnd() < 0.55);
    }
  }

  // the well at the middle of the square
  const well = new THREE.Group();
  g.add(well);
  mesh(well, new THREE.CylinderGeometry(1.0, 1.1, 1.0, 12), toon(STONE), 0, 0.5);
  mesh(well, new THREE.TorusGeometry(1.0, 0.12, 6, 14), toon(STONE_DK), 0, 1.0).rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) mesh(well, new THREE.BoxGeometry(0.16, 2.0, 0.16), TIMBER, s * 0.9, 1.9, 0);
  mesh(well, new THREE.BoxGeometry(2.4, 0.14, 1.2), THATCH, 0, 2.95, 0);
  mesh(well, new THREE.CylinderGeometry(0.1, 0.1, 1.9, 6), TIMBER, 0, 2.7, 0).rotation.z = Math.PI / 2;

  // market stalls around the well
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    const d0 = radius * 0.2;
    const st = new THREE.Group();
    st.position.set(Math.cos(a) * d0, 0, Math.sin(a) * d0);
    st.rotation.y = -a;
    g.add(st);
    mesh(st, new THREE.BoxGeometry(2.4, 0.16, 1.2), TIMBER, 0, 0.95, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      mesh(st, new THREE.BoxGeometry(0.1, 1.0, 0.1), TIMBER, sx * 1.1, 0.5, sz * 0.5);
    }
    const canopy = [0xa6443c, 0x3f6a8a, 0x8a7a3c, 0x55713f, 0x7a4a7c][i % 5];
    for (const s of [-1, 1]) {
      const sheet = mesh(st, new THREE.BoxGeometry(2.6, 0.08, 1.0), toon(canopy), 0, 1.9, s * 0.42);
      sheet.rotation.x = s * 0.5;
    }
    for (const sx of [-1, 1]) mesh(st, new THREE.BoxGeometry(0.09, 1.0, 0.09), TIMBER, sx * 1.2, 1.45, 0);
  }

  // a low boundary wall with a gap where the road comes in
  const segs = 30;
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    if (Math.abs(((a + Math.PI) % (Math.PI * 2)) - Math.PI) < 0.42) continue;   // the gate
    const x = Math.cos(a) * radius, z = Math.sin(a) * radius;
    const w = mesh(g, new THREE.BoxGeometry(radius * 0.22, 1.5 + rnd() * 0.3, 0.6), toon(STONE_DK), x, 0.75, z);
    w.rotation.y = -a + Math.PI / 2;
  }
  // gate piers
  for (const s of [-1, 1]) {
    mesh(g, new THREE.BoxGeometry(1.2, 3.4, 1.2), toon(STONE), radius * Math.cos(s * 0.5), 1.7, radius * Math.sin(s * 0.5));
  }

  // lamps so the place reads at dusk
  const lights = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.9;
    const l = new THREE.PointLight(0xffb86a, 1.5, 34, 1.6);
    l.position.set(Math.cos(a) * radius * 0.26, 4.2, Math.sin(a) * radius * 0.26);
    g.add(l);
    lights.push(l);
  }

  g.userData = { town: true, lights, collide: 0, footprint: 0 };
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
