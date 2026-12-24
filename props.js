/* ============================================================
   PROPS — the things worth walking toward
   Waystones, delves, chests, runes, statues, camps, the university,
   and the small effects that sell a hit.
   ============================================================ */

import { solid } from './look.js';
import { boulderGeometry, courtyardGreen } from './flora.js';
import { COURT } from './world.js';
import { makeFire } from './fire.js';
import { Doors, stoneLeaf, carved, lampGlass } from './archives.js';

const THREE = window.THREE;
const PI = Math.PI;
let GRADIENT = null;
export function setPropGradient(g) { GRADIENT = g; }

/* Nothing out here floats, and nothing is propped up on a slab either. A
   building carries its own foundation, cut from the same stone and running
   down into the hill. Loose things (kerb stones, a ring of rocks, a pole)
   go in `userData.loose`, and each is put on the ground beneath it. A chest
   or a stair takes the pitch of the hill: that is `userData.lie`. */
/* What stops you is `blockers`, boxes in the prop's own space as the towns
   have them, and `rounds`, [x, z, r] or [x, z, r, mesh] for one that goes
   when the mesh does. What you can stand on is a mesh with
   `userData.tread`. A prop that has neither gets walked through. */
const solidBox = (x, z, hw, hd, rot = 0, hi = 4) => ({ x, z, hw, hd, rot, lo: -1, hi });
const FOOTING = 4;                       // metres of foundation under a floor
const PORCH = 46;                        // how far out the doors of the Archives stand

/* How wide a prop actually meets the ground, measured rather than
   declared: `collide` is how far you are pushed back from it, which is
   not the same number.

   Only geometry that starts low counts. An inn's roof cone is wider
   than its floor and sits four metres up. */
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

/* The radius worth *levelling*: the circle inside the corners, not the
   one around them. The corners can sit in the blend, where the
   foundation runs down past the ground. Using the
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

/* Where loose stones lie round a thing, as [x, z, size] before it is turned.
   The grass needs to know as well, so it can grow up against them. No two
   the same size or distance: a ring set out by hand, long ago. */
export const RUNE_RING = [
  [2.45, 0.1, 0.46], [1.6, 1.75, 0.34], [-0.1, 2.3, 0.52], [-1.85, 1.6, 0.38],
  [-2.35, -0.15, 0.44], [-1.55, -1.85, 0.56], [0.15, -2.5, 0.36],
];
export const KERB_STONES = [0, 1, 2, 3, 4].map(i => {
  const a = i / 5 * Math.PI * 2 + 0.4;
  return [Math.cos(a) * 3.0, Math.sin(a) * 3.0, 0.6];
});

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
  const lights = [], loose = [];

  for (const [x, z, r] of KERB_STONES) {
    const kerb = mesh(g, stoneGeometry(r), toon(STONE_DK), x, 0, z);
    kerb.scale.set(1, 0.7, 1);
    kerb.userData.bed = r;
    loose.push(kerb);
  }

  // the shaft: a rough slab, wider at the base, leaning a little off true
  const shaft = new THREE.Group();
  shaft.rotation.z = 0.045;
  shaft.rotation.x = -0.03;
  g.add(shaft);
  // the shaft starts below the ground line, so the cut end of the lowest
  // block is buried however the hillside falls away around it
  const seg = [
    [-7, 1.66, 1.16], [0.0, 1.5, 1.05], [3.4, 1.34, 0.95], [6.8, 1.18, 0.84],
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

  g.userData = { lights, eye: crownGlow, crownY: 13.2, collide: 0, loose,
    rounds: [[0, 0, 1.72], ...KERB_STONES.map(([x, z, r]) => [x, z, r * 1.15])] };
  return g;
}

/* ============================================================
   Delve entrance
   ============================================================ */
export function makeDelve() {
  // A way down into an old cellar: a stone arch over steps that go under the
  // hill, and a lamp someone lit a long time ago and never came back for.
  const g = new THREE.Group();
  const lights = [];

  mesh(g, new THREE.BoxGeometry(5.4, 0.5 + FOOTING, 5.0), toon(STONE_DK), 0, 0.25 - FOOTING / 2, 0).userData.tread = true;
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
    mesh(g, new THREE.BoxGeometry(2.1, 0.26, 0.6), toon(STONE_DK), 0, 0.5 - i * 0.26, 1.7 + i * 0.5).userData.tread = true;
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
    collide: 0, blockers: [solidBox(0, 1.05, 2.0, 0.65)], faceDownhill: true, lie: { over: 5, max: 21, half: 0 },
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
  mesh(g, new THREE.BoxGeometry(1.1, 0.8, 0.76), toon(wood), 0, 0.2);
  const lid = new THREE.Group();
  lid.position.set(0, 0.6, -0.38);
  g.add(lid);
  const cap = mesh(lid, new THREE.CylinderGeometry(0.38, 0.38, 1.1, 10, 1, false, 0, Math.PI), toon(wood), 0, 0, 0.38);
  cap.rotation.z = Math.PI / 2;
  mesh(lid, new THREE.BoxGeometry(1.14, 0.1, 0.1), toon(trim), 0, 0.36, 0.38);
  mesh(g, new THREE.BoxGeometry(1.14, 0.1, 0.8), toon(trim), 0, 0.12);
  mesh(g, new THREE.BoxGeometry(0.22, 0.26, 0.1), toon(trim), 0, 0.5, 0.4);
  g.userData = { lid, open: false, collide: 0, blockers: [solidBox(0, 0, 0.58, 0.44, 0, 1)], lie: { over: 1, max: 35, half: 0.6 } };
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
  mesh(g, new THREE.BoxGeometry(2.6, 0.5 + FOOTING, 2.6), toon(0x6f6a5e), 0, 0.25 - FOOTING / 2);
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
  g.userData = { collide: 0, blockers: [solidBox(0, 0, 1.3, 1.3)], orb };
  return g;
}

/* ============================================================
   Bandit camp — a fire, a few crates, a skull banner
   ============================================================ */
/* A clay jar and a crate, standing on their own origin. In a town the same
   two are laid by the mason; see `frail` there. Whatever holds them lists
   them in `userData.frails` as {kind, mesh, x, z, r, high}, and in `rounds`
   with the mesh, so that they stop nobody once they are broken. */
const JARS = [0xb87450, 0xa8653f, 0xc48a60];
export function makeJar(k = 1, tint = 0) {
  const p = [[0.001, 0], [0.12, 0], [0.23, 0.26], [0.25, 0.44], [0.1, 0.64], [0.1, 0.7], [0.14, 0.75], [0.11, 0.75], [0.001, 0.72]];
  return new THREE.Mesh(new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r * k, y * k)), 12),
    toon(JARS[tint % 3], { kind: 'default', side: THREE.DoubleSide }));
}
export function makeCrate(w = 0.7) {
  const g = new THREE.BoxGeometry(w, w, w).translate(0, w / 2 - 0.05, 0);
  const box = new THREE.Mesh(g, toon(0x9a7a52, { kind: 'wood' }));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) mesh(box, new THREE.BoxGeometry(0.1, w + 0.03, 0.1), toon(0x6e5438, { kind: 'wood' }), x * (w / 2 - 0.03), w / 2 - 0.05, z * (w / 2 - 0.03));
  for (const z of [-1, 1]) for (const y of [0.05, w - 0.05]) mesh(box, new THREE.BoxGeometry(w, 0.1, 0.05), toon(0x6e5438, { kind: 'wood' }), 0, y - 0.03, z * (w / 2 + 0.005));
  return box;
}
/** Stand jars and crates about in a prop: [kind, x, z, size]. */
function stores(g, list) {
  return list.map(([kind, x, z, k], i) => {
    const m = kind === 'jar' ? makeJar(k, i) : makeCrate(k);
    m.position.set(x, 0, z); m.rotation.y = i * 1.7;
    m.castShadow = true; m.receiveShadow = true;
    g.add(m);
    return { kind, mesh: m, x, z, r: kind === 'jar' ? 0.25 * k : k * 0.6, high: kind === 'jar' ? 0.75 * k : k };
  });
}
const roundsOf = frails => frails.map(f => [f.x, f.z, f.r, f.mesh]);

export function makeCamp() {
  const g = new THREE.Group();
  const ring = new THREE.Group();
  g.add(ring);
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2;
    const r = mesh(ring, stoneGeometry(0.28), toon(0x7d7668),
      Math.cos(a) * 1.1, 0, Math.sin(a) * 1.1);
    r.userData.bed = 0.28;
    r.scale.setScalar(0.7 + (i % 3) * 0.2);
  }
  const fire = makeFire('camp', 1.15);
  g.add(fire);
  const light = new THREE.PointLight(0xff9a40, 2.4, 22, 1.6);
  light.position.y = 1.2;
  g.add(light);

  // banner
  const pole = new THREE.Group();
  pole.position.set(2.6, 0, -1.4);
  g.add(pole);
  mesh(pole, new THREE.CylinderGeometry(0.07, 0.09, 4.6, 6), toon(0x6b4a2e), 0, 2.3);
  const skull = mesh(pole, new THREE.SphereGeometry(0.3, 10, 8), toon(0xe8e0cc), 0, 4.6);
  skull.scale.set(1, 0.9, 1.15);
  const cloth = mesh(pole, new THREE.PlaneGeometry(1.3, 1.6), toon(0x8a3a2e, { side: THREE.DoubleSide }), 0.7, 3.7);   // clear of a tall man's head, uphill of it too

  const frails = stores(g, [['crate', -3.2, -1.5, 0.75], ['jar', -2.5, -2.4, 1.05], ['jar', -1.9, -2.8, 0.85], ['crate', 3.3, 1.5, 0.6]]);
  g.userData = { fire, light, cloth, collide: 0, frails, rounds: [[0, 0, 1.45], [2.6, -1.4, 0.1], ...roundsOf(frails)],
    loose: [...ring.children, fire, pole, ...frails.map(f => f.mesh)] };
  return g;
}

/* ============================================================
   the Four Corners University — the thing on the horizon you keep looking at
   ============================================================ */
/* The Great Stone Bridge over the Omethi: one arch from wall to wall of the
   canyon, older than anybody's guess at it. It is built along z with its
   paving at y = 0 at either end, `half` metres out, and `over` says how much
   higher it is `z` metres from the crest. Everything that follows the paving is a box bent over it. */
export function makeBridge({ half, crown }, over) {
  const g = new THREE.Group();
  const stone = toon(0x8f8878), pale = toon(0xa29a88), dark = toon(0x6c665a), paving = toon(0x837d71);
  const WIDE = 10.6, BED = -42, SPRING = -17, SPAN = 25, RISE = crown - 2.6 - SPRING;
  const bent = (w, h, mat, x, y) => {
    const box = new THREE.BoxGeometry(w, h, half * 2, 1, 1, 40), p = box.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + over(p.getZ(i)));
    box.computeVertexNormals();
    return mesh(g, box, mat, x, y);
  };

  const side = new THREE.Shape();
  side.moveTo(-half, 0);
  for (let i = 1; i <= 40; i++) side.lineTo(-half + half * i / 20, over(-half + half * i / 20));
  side.lineTo(half, BED); side.lineTo(SPAN, BED); side.lineTo(SPAN, SPRING);
  side.absellipse(0, SPRING, SPAN, RISE, 0, Math.PI, false);
  side.lineTo(-SPAN, BED); side.lineTo(-half, BED);
  const wall = new THREE.ExtrudeGeometry(side, { depth: WIDE, bevelEnabled: false, curveSegments: 40 });
  wall.rotateY(-Math.PI / 2);
  mesh(g, wall, stone, WIDE / 2, 0, 0);

  /* Two rings of cut stones round the arch, the inner standing prouder, set
     out by distance along the curve so no stone is longer than the next. */
  const ring = (n, r, deep, out, tones) => {
    const a = SPAN + r, b = RISE + r, run = [0], M = 400;
    const at = t => [Math.cos(t) * a, Math.sin(t) * b];
    for (let i = 1; i <= M; i++) {
      const [z0, y0] = at((i - 1) / M * Math.PI), [z1, y1] = at(i / M * Math.PI);
      run.push(run[i - 1] + Math.hypot(z1 - z0, y1 - y0));
    }
    const long = run[M] / n;
    for (let i = 0, k = 0; i < n; i++) {
      while (run[k] < (i + 0.5) * long) k++;
      const t = k / M * Math.PI, [z, y] = at(t);
      for (const x of [-1, 1]) {
        mesh(g, new THREE.BoxGeometry(out * 2, deep, long * 0.95), tones[i % tones.length], x * WIDE / 2, SPRING + y, z)
          .rotation.x = Math.atan2(b * Math.cos(t), a * Math.sin(t));
      }
    }
  };
  ring(39, 0.75, 1.5, 0.42, [pale, dark, stone]);
  ring(47, 1.95, 0.8, 0.24, [dark, stone]);

  // the feet of the arch, and a rib up each face to the parapet above them
  for (const z of [-1, 1]) {
    mesh(g, new THREE.BoxGeometry(WIDE + 2.4, SPRING - BED, 4.4), dark, 0, (SPRING + BED) / 2, z * (SPAN + 1.6));
    mesh(g, new THREE.BoxGeometry(WIDE + 1.8, 1, 4), pale, 0, SPRING + 0.3, z * (SPAN + 1.7));
    const top = over(SPAN + 7) - 0.6;
    mesh(g, new THREE.BoxGeometry(WIDE + 1.6, top - BED, 3.4), stone, 0, (top + BED) / 2, z * (SPAN + 5));
  }

  bent(WIDE + 1, 0.5, pale, 0, -0.3);
  bent(WIDE - 1.4, 0.1, paving, 0, 0.02).userData.tread = true;
  const blockers = [], edge = WIDE / 2 - 0.35, PARTS = 20;
  for (const x of [-1, 1]) {
    bent(0.7, 1.1, stone, x * edge, 0.5);
    bent(0.95, 0.2, pale, x * edge, 1.12);
    for (let i = 0; i < PARTS; i++) {
      const hd = half / PARTS, z = -half + hd * (2 * i + 1), y = over(z);
      blockers.push({ x: x * edge, z, hw: 0.48, hd, rot: 0, lo: y - 2, hi: y + 2 });
    }
    for (const z of [-1, 1]) {
      mesh(g, new THREE.BoxGeometry(1.5, 3, 1.5), dark, x * edge, 1, z * (half - 0.7));
      mesh(g, new THREE.BoxGeometry(1.8, 0.3, 1.8), pale, x * edge, 2.6, z * (half - 0.7));
      blockers.push({ x: x * edge, z: z * (half - 0.7), hw: 0.9, hd: 0.9, rot: 0, lo: -1, hi: 2.8 });
    }
  }
  // what stops a swimmer, or somebody climbing along the wall of the canyon
  for (const z of [-1, 1]) {
    blockers.push({ x: 0, z: z * (half + SPAN) / 2, hw: WIDE / 2, hd: (half - SPAN) / 2, rot: 0, lo: BED, hi: -1.5 });
    blockers.push({ x: 0, z: z * (SPAN + 1.6), hw: WIDE / 2 + 1.2, hd: 2.2, rot: 0, lo: BED, hi: SPRING + 0.8 });
    blockers.push({ x: 0, z: z * (SPAN + 5), hw: WIDE / 2 + 0.8, hd: 1.7, rot: 0, lo: BED, hi: -1.5 });
  }
  g.userData = { span: true, collide: 0, blockers };
  return g;
}

/* A ring of greystones where the Eld is oldest. Eight leaning stones
   and nothing growing between them — the kind of place the stories say
   you should walk around, not through. */
export function makeFaeRing(radius = 11) {
  const g = new THREE.Group();
  const stone = toon(0x6e6a63), dark = toon(0x4a4740);
  const lights = [], blockers = [];
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    const x = Math.cos(a) * radius, z = Math.sin(a) * radius;
    const h = 2.6 + (i % 3) * 0.7;
    const m = mesh(g, new THREE.BoxGeometry(0.9, h + 3, 0.7), stone, x, h / 2 - 1.5, z);
    m.rotation.y = -a;
    m.rotation.z = (i % 2 ? 1 : -1) * (0.05 + (i % 3) * 0.03);
    m.userData.grounded = true;
    blockers.push(solidBox(x, z, 0.6, 0.36, -a, h));
  }
  // the floor of the ring: beaten bare, nothing has grown here in years
  mesh(g, new THREE.CylinderGeometry(radius * 0.86, radius * 0.9, 0.3, 20),
    toon(0x4b4336), 0, 0.02).userData.tread = true;
  // and a low light that is not coming from the sky
  const l = new THREE.PointLight(0x7fd8c8, 0.9, radius * 3.4, 1.8);
  l.position.set(0, 1.2, 0);
  g.add(l); lights.push(l);
  g.userData = { faering: true, lights, collide: 0, blockers, radius };
  return g;
}

/** `way` is where the doors of the Archives look, in the prop's own space. */
export function makeUniversity(tall, way = 0) {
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
  const arch = mesh(g, new THREE.BoxGeometry(16, tall - 9, 16), stone, -2, (tall + 7) / 2, -2);
  mesh(g, new THREE.BoxGeometry(17.6, 2.2, 17.6), dark, -2, tall - 1.1, -2);
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * Math.PI * 2;
    mesh(g, new THREE.BoxGeometry(3, tall - 13, 3), dark, -2 + Math.cos(a) * 7.8, (tall + 7) / 2, -2 + Math.sin(a) * 7.8);
  }
  // one lit door at its foot
  const door = mesh(g, new THREE.BoxGeometry(4, 7, 1), toon(0x3a2a1c), -2, 11.5, 7.4);
  const lamp = new THREE.PointLight(0xff8458, 2.4, 40, 1.5);
  lamp.position.set(-2, 13, 9.4);
  g.add(lamp);

  /* The way in, at the foot of the terrace: a stone porch and the great
     double doors. The Archives go down as far as they go up, and what is
     worth seeing is at the bottom. */
  const porch = new THREE.Group(), pale = toon(0xa39a88), brass = toon(0x8a6236);
  porch.rotation.y = way;
  g.add(porch);
  for (const s of [-1, 1]) {
    mesh(porch, new THREE.BoxGeometry(2.4, 7.2 + FOOTING, 9), stone, s * 3.9, 3.6 - FOOTING / 2, PORCH - 4.5);
    mesh(porch, new THREE.BoxGeometry(1.1, 6 + FOOTING, 0.9), pale, s * 3.1, 3 - FOOTING / 2, PORCH + 0.2);
  }
  // black behind the doors, for when they stand open
  for (const [w, h, y, z, tip] of [[5.4, 5.4, 2.7, PORCH - 4, 0], [5.4, 4, 5.38, PORCH - 2.4, PI / 2], [5.4, 4, 0.02, PORCH - 2.4, -PI / 2]]) {
    const m = mesh(porch, new THREE.PlaneGeometry(w, h), glow(0x07070a), 0, y, z);
    m.rotation.x = tip; m.castShadow = false;
  }
  const entry = new Doors(porch, { x: 0, z: PORCH - 0.45, w: 5.28, h: 5.4, thick: 0.3, pace: 1.3, label: 'STONE', leaf: stoneLeaf });
  const motto = carved('VORFELAN  RHINATA  MORIE', 6.9, 0.86, 74);
  motto.position.set(0, 6, PORCH + 0.76);
  porch.add(motto);
  mesh(porch, new THREE.BoxGeometry(7.4, 1.2, 1.1), pale, 0, 6, PORCH + 0.2);
  mesh(porch, new THREE.BoxGeometry(5.6, 1.8, 8.6), stone, 0, 6.3, PORCH - 4.5);
  mesh(porch, new THREE.BoxGeometry(11.2, 0.9, 10.2), dark, 0, 7.6, PORCH - 4.6);
  mesh(porch, new THREE.BoxGeometry(6.6, 0.16 + FOOTING, 2.6), pale, 0, 0.08 - FOOTING / 2, PORCH + 0.9).userData.tread = true;
  for (const s of [-1, 1]) {
    mesh(porch, new THREE.CylinderGeometry(0.10, 0.24, 0.14, 12), brass, s * 3.1, 4.53, PORCH + 0.95);
    mesh(porch, new THREE.CylinderGeometry(0.20, 0.07, 0.14, 12), brass, s * 3.1, 3.88, PORCH + 0.95);
    mesh(porch, new THREE.BoxGeometry(0.08, 0.08, 0.4), brass, s * 3.1, 3.82, PORCH + 0.78);
    for (let i = 0; i < 3; i++) {
      const a = PI * 2 * (i + 0.5) / 3;
      mesh(porch, new THREE.BoxGeometry(0.025, 0.56, 0.025), brass, s * 3.1 + Math.sin(a) * 0.2, 4.2, PORCH + 0.95 + Math.cos(a) * 0.2);
    }
  }
  porch.add(lampGlass([-1, 1].map(s => [s * 3.1, 4.2, PORCH + 0.95, 0.18])));
  const night = new THREE.PointLight(0xff8458, 1.6, 22, 1.6);
  night.position.set(0, 4.2, PORCH + 2.2);
  porch.add(night);
  const sn = Math.sin(way), cs = Math.cos(way), out = (x, z) => [x * cs + z * sn, z * cs - x * sn];
  const blockers = [[0, PORCH - 4.6, 5.2, 4.6], [-3.1, PORCH + 0.45, 0.6, 0.6], [3.1, PORCH + 0.45, 0.6, 0.6]]
    .map(([x, z, hw, hd]) => solidBox(...out(x, z), hw, hd, way, 8));

  const yard = courtyard(g, way + COURT.turn, stone, slate, pale);
  blockers.push(...yard.blockers);

  // lamps along the ranges
  const beacons = [];
  for (const [lx, lz] of [[-16, 18], [16, 19], [-4, -23], [26, -8]]) {
    const l = new THREE.PointLight(0xff8458, 1.6, 34, 1.6);
    l.position.set(lx, 22, lz);
    g.add(l);
    beacons.push(l);
  }

  g.userData = { malice: [], beam: lamp, beacons, blockers, rounds: yard.rounds, grate: yard.grate, night, entry, doors: out(0, PORCH + 1.4),
    // the terrace spreads as it goes down, so how wide it is depends on where the ground meets it
    collide: y => 40 + Math.max(0, 8 - y) * 12 / 56 };
  return g;
}



/* A courtyard in Mains that was built all the way round and forgotten: three
   ranges against the terrace, windows that are dark or shuttered, a hedge gone
   hollow, a bench, an apple tree in one corner, and in the other an iron
   grate a good deal older than the walls. One low arch goes in. */
function courtyard(g, yaw, stone, slate, pale) {
  const c = new THREE.Group(), iron = toon(0x2e2d2e), rust = toon(0x5e4030), oak = toon(0x5a4632), pane = glow(0x0c0f14), shut = toon(0x4c4436);
  c.rotation.y = yaw; g.add(c);
  const cs = Math.cos(yaw), sn = Math.sin(yaw), at = (x, z) => [x * cs + z * sn, z * cs - x * sn], blockers = [], rounds = [];
  const HIGH = 6.4, NEAR = 39, FAR = 53, ARCH = 4.4;
  const stop = (x, z, hw, hd, hi) => blockers.push(solidBox(...at(x, z), hw, hd, yaw, hi));
  const block = (x, z, w, d, lo, hi, solidToo = true) => { mesh(c, new THREE.BoxGeometry(w, hi - lo, d), stone, x, (lo + hi) / 2, z); if (solidToo) stop(x, z, w / 2, d / 2, hi); };
  /* A roof with its ridge along the longer side. */
  const roof = (x, z, w, d) => {
    const turned = d > w, l = (turned ? d : w) + 0.5, half = (turned ? w : d) / 2 + 0.35, up = half * 0.85;
    const s = new THREE.Shape(); s.moveTo(-half, 0); s.lineTo(half, 0); s.lineTo(0, up);
    const m = mesh(c, new THREE.ExtrudeGeometry(s, { depth: l, bevelEnabled: false }).translate(0, 0, -l / 2), slate, x, HIGH, z);
    m.rotation.y = turned ? 0 : PI / 2;
  };
  for (const e of [-1, 1]) { block(e * 10, (NEAR + FAR + 4) / 2, 4, FAR + 4 - NEAR, -FOOTING, HIGH); roof(e * 10, (NEAR + FAR + 4) / 2, 4, FAR + 4 - NEAR); }
  block((-8 + ARCH - 1) / 2, FAR + 2, 8 + ARCH - 1, 4, -FOOTING, HIGH); block((8 + ARCH + 1) / 2, FAR + 2, 8 - ARCH - 1, 4, -FOOTING, HIGH);
  block(ARCH, FAR + 2, 2, 4, 2.7, HIGH, false); roof(0, FAR + 2, 16, 4);
  for (const z of [FAR - 0.06, FAR + 4.06]) { for (const e of [-1, 1]) mesh(c, new THREE.BoxGeometry(0.26, 2.7 + FOOTING, 0.2), pale, ARCH + e * 1.1, 1.35 - FOOTING / 2, z); mesh(c, new THREE.BoxGeometry(2.9, 0.36, 0.2), pale, ARCH, 2.84, z); }
  // windows, looking in and looking out, and nobody at any of them
  const window_ = (x, y, z, turn, dark) => {
    const w = new THREE.Group(); w.position.set(x, y, z); w.rotation.y = turn; c.add(w);
    mesh(w, new THREE.PlaneGeometry(0.95, 1.5), dark ? pane : shut, 0, 0, 0.05).castShadow = false;
    mesh(w, new THREE.BoxGeometry(1.3, 0.16, 0.2), pale, 0, -0.84, 0.05); mesh(w, new THREE.BoxGeometry(1.3, 0.2, 0.14), pale, 0, 0.86, 0.04);
    for (const e of [-1, 1]) mesh(w, new THREE.BoxGeometry(0.16, 1.6, 0.12), pale, e * 0.56, 0, 0.03);
    mesh(w, new THREE.BoxGeometry(dark ? 0.05 : 0.04, 1.5, 0.04), dark ? pale : iron, 0, 0, 0.07);
  };
  for (const y of [1.75, 4.7]) {
    for (const z of [44.6, 47.8, 51]) for (const e of [-1, 1]) { window_(e * 8, y, z, -e * PI / 2, (z * 10 + y * 4 | 0) % 3 > 0); window_(e * 12, y, z, e * PI / 2, (z * 10 + y * 7 | 0) % 3 > 0); }
    for (const x of [-6, -2.8, 0.4]) { window_(x, y, FAR, PI, (x * 10 + y | 0) % 3 !== 0); window_(x, y, FAR + 4, 0, true); }
  }
  // the grate, on a kerb of older stone, with something cut in every bar
  const [GX, GZ] = COURT.grate;
  for (const [x, z, w, d] of [[0, -1.05, 2.5, 0.4], [0, 1.05, 2.5, 0.4], [-1.05, 0, 0.4, 1.7], [1.05, 0, 0.4, 1.7]]) mesh(c, new THREE.BoxGeometry(w, 0.7, d), pale, GX + x, -0.17, GZ + z).userData.tread = true;
  mesh(c, new THREE.PlaneGeometry(1.75, 1.75).rotateX(-PI / 2), glow(0x040506), GX, 0.06, GZ).castShadow = false;
  for (let i = -3; i <= 3; i++) {
    mesh(c, new THREE.BoxGeometry(0.1, 0.1, 1.8), iron, GX + i * 0.25, 0.17, GZ);
    for (let k = -2; k <= 2; k++) mesh(c, new THREE.BoxGeometry(0.025, 0.012, k & 1 ? 0.12 : 0.05), rust, GX + i * 0.25, 0.222, GZ + k * 0.33 + i * 0.03).castShadow = false;
  }
  for (const z of [-0.55, 0.55]) mesh(c, new THREE.BoxGeometry(1.8, 0.08, 0.1), iron, GX, 0.13, GZ + z);
  for (const e of [-0.6, 0.6]) mesh(c, new THREE.CylinderGeometry(0.07, 0.07, 0.3, 8).rotateX(PI / 2), iron, GX + 0.95, 0.2, GZ + e);
  // a bench nobody has sat on lately
  for (const e of [-0.75, 0.75]) mesh(c, new THREE.BoxGeometry(0.3, 1.0, 0.42), stone, -1.4 + e, -0.08, 51.6);
  mesh(c, new THREE.BoxGeometry(2.1, 0.12, 0.5), pale, -1.4, 0.47, 51.6); stop(-1.4, 51.6, 1.05, 0.25, 0.6);
  // the hedge has a hollow in the middle of it, big enough to sit in
  const hedge = [];
  for (let i = 0; i < 9; i++) if (i !== 4 && i !== 5) hedge.push([-6.9 + (i % 2) * 0.35, 43.4 + i * 0.62, 1.5 + (i * 7 % 4) * 0.12, i * 1.9]);
  for (let i = 0; i < 6; i++) hedge.push([-5.6 + i * 0.95, 43.2 + (i % 2) * 0.3, 1.45 + (i * 5 % 4) * 0.12, i * 2.3]);
  for (const [x, z, s] of hedge) rounds.push([...at(x, z), s * 0.42]);
  /* It is seen from half a mile off, so all of one stone is one draw. */
  c.updateMatrixWorld(true);
  const back = c.matrixWorld.clone().invert(), kinds = new Map();
  c.traverse(o => { if (o.isMesh && !o.userData.tread) kinds.set(o.material, [...(kinds.get(o.material) || []), o]); });
  for (const [mat, list] of kinds) {
    const P = [], N = [], U = [];
    for (const o of list) {
      const k = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(back.clone().multiply(o.matrixWorld));
      for (const [to, name] of [[P, 'position'], [N, 'normal'], [U, 'uv']]) for (const v of k.attributes[name].array) to.push(v);
      o.removeFromParent();
    }
    const b = new THREE.BufferGeometry();
    for (const [name, a, n] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2]]) b.setAttribute(name, new THREE.Float32BufferAttribute(a, n));
    mesh(c, b, mat);
  }
  for (const o of [...c.children]) if (o.isGroup && !o.children.length) c.remove(o);
  const tree = [-5.3, 50.6];
  c.add(courtyardGreen(...tree, hedge)); rounds.push([...at(...tree), 0.34]);
  return { blockers, rounds, grate: at(GX, GZ) };
}

/* ============================================================
   Delve interiors
   ============================================================ */
/* The room, as numbers, for whatever moves about in it: the inside faces of
   the walls and the underside of the roof, and where you come in. He starts
   well out from the wall behind him, because the camera stands there. */
export const ROOM = { half: 12.5, high: 8.5, start: 5.6, out: 11 };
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
  const lamps = [];
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * Math.PI * 2;
    const l = new THREE.PointLight(0x6fe8ff, 1.1, 28, 1.5);
    l.position.set(Math.cos(a) * 9, 6, Math.sin(a) * 9);
    g.add(l);
    const lamp = mesh(g, new THREE.SphereGeometry(0.4, 10, 8), glow(0x9ff0ff), Math.cos(a) * 9, 6, Math.sin(a) * 9);
    lamp.castShadow = false;
    lamps.push([lamp.position.x, 6, lamp.position.z, 0.4]);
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
      w.attach(c);                 // the cracks go when the wall does
    }
    pieces.crackedWall = w;
  } else if (variant === 1) {
    // combat: a sentry scout waits
    pieces.combat = true;
  }

  /* The altar, and whatever bars the way while it still stands. A box is
     [x, z, half width, half depth, mesh]. */
  const bar = pieces.barrier || pieces.crackedWall;
  // whoever kept this place kept oil in it: jars in the corners, out of the way of everything
  const frails = stores(g, [['jar', -11.6, 10.2, 1.15], ['jar', -10.9, 11.3, 0.95], ['jar', 11.5, 11.1, 1.2], ['jar', 11.7, 10.2, 0.9], ['jar', -11.6, -3.4, 1.05], ['jar', 11.6, -2.6, 1.1], ['jar', 11.5, -3.6, 0.9]]);
  for (const f of frails) f.parts = [{ x: f.x, z: f.z, hw: f.r, hd: f.r, rot: 0, lo: 0, hi: f.high }];
  g.userData = { pieces, altar, monkGlow, orbLight, lamps, W, D, H,
    frails, rounds: [[0, -9.5, 2.8], ...roundsOf(frails)], bars: bar ? [{ ...solidBox(0, -6, 3.5, bar.geometry.parameters.depth / 2, 0, 5), mesh: bar }] : [] };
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

/** One piece of a draccus's breath. Blue, and not added to what is
    behind it: over bright ground that came out white. */
export function makeFlame() {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 1), new THREE.MeshBasicMaterial({
    color: [0x1f55e8, 0x3f86ff, 0x9fd0ff][(Math.random() * 3) | 0],
    transparent: true, opacity: 0.6, depthWrite: false,
  }));
  m.userData.fat = 0.6 + Math.random() * 0.7;      // no two tongues the same
  return m;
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
