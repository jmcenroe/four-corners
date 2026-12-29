/* ============================================================
   FAE — the other side of the ring in the Eld

   There is no north there and no hour: it is always dusk by the water, and the
   further into the trees he goes the nearer it comes to full night. All of it
   is one long clearing, laid along z. He comes in between two tall stones at
   the light end, and what he came for hangs in a tree at the dark end.

   Something lives over the dark part and hunts by ear. `heard` fills while he
   moves there, faster if he runs or fights, and empties while he stands still.
   The stars go out as it comes. When `heard` is full it has him.

   Dusk that turns to night as you walk, the shadow made into a cloak, the thing
   in the dark and the way out round two stones are the second book's. The
   lady of the place is not at home: we never meet her.
   ============================================================ */

import { solid, surface } from './look.js';
import { SHADOW } from './actors.js';

const THREE = window.THREE, PI = Math.PI, TAU = PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const ease = (a, b, t) => { const x = clamp((t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

const FAE = { half: 30, light: 52, dark: -78 };          // how far he can go to each side, and to each end
export const FAE_IN = { x: 0, z: 40 };
export const FAE_OUT = { x: 0, z: 46 };
export const HANGS = { x: 0.4, z: -68 };
const POOL = { x: 11, z: 20, r: 9 }, TENT = { x: -13, z: 17 };
/** 0 by the water, 1 where there is no light at all. */
export const darkAt = z => ease(8, -42, z);

/* ---------------- being heard ---------------- */
const RUNS = 5.8;                                    // m/s: faster than this is running, whoever he is
/** How much more it has heard after `dt` seconds. */
export function hears(heard, dark, speed, dt, { loud = false, soft = false } = {}) {
  if (dark < 0.5) return Math.max(0, heard - dt * 0.6);
  const noise = loud ? 0.9 : speed > RUNS ? 0.5 : speed > 0.4 ? 0.17 : -0.42;
  return clamp(heard + noise * (noise > 0 && soft ? 0.55 : 1) * dt, 0, 1);
}

/* ---------------- the place ---------------- */
let dice = 1;
const rnd = () => { dice = Math.imul(dice ^ (dice >>> 15), 2246822519) + 0x9e3779b9 | 0; return ((dice ^ (dice >>> 13)) >>> 0) / 4294967296; };

/** Where the trees stand: thick at the sides and in the dark, none in the way. */
export function faeTrees() {
  dice = 77;
  const out = [];
  for (let i = 0; i < 900 && out.length < 96; i++) {
    const x = (rnd() * 2 - 1) * (FAE.half + 9), z = lerp(FAE.dark - 9, FAE.light + 9, rnd()), r = 0.75 + rnd() * 0.75, side = Math.abs(x);
    const path = Math.sin(z * 0.09) * 5 * darkAt(z);
    if (side < (z > -6 ? 23 : 0) || Math.abs(x - path) < 3.2 + r) continue;
    if (Math.hypot(x - HANGS.x, z - HANGS.z) < 5 + r || Math.hypot(x - FAE_OUT.x, z - FAE_OUT.z) < 9) continue;
    if (out.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + r + 2.6)) continue;
    out.push([x, z, r]);
  }
  return out;
}

/* Many shapes as one, each with a colour of its own. */
function joined(list) {
  const pos = [], nor = [], col = [], c = new THREE.Color();
  for (const [geo, hex, at] of list) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(at);
    const n = g.attributes.position.count;
    c.setHex(hex);
    for (const v of g.attributes.position.array) pos.push(v);
    for (const v of g.attributes.normal.array) nor.push(v);
    for (let i = 0; i < n; i++) col.push(c.r, c.g, c.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
const at = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
  new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));

/** A sheet of shadow over a bough: it hangs in folds, and has no thickness. */
function makeShadow() {
  const g = new THREE.PlaneGeometry(1.5, 2.1, 22, 16), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), low = (1.05 - y) / 2.1;
    p.setXYZ(i, x * (0.62 + low * 0.5), y - Math.sin(x * 5) * 0.10 * low, Math.sin(x * 9 + y) * 0.13 * (0.3 + low) + low * low * 0.12);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x000004, side: THREE.DoubleSide }));
  m.userData.noOutline = true;
  return m;
}

export function makeFae() {
  const g = new THREE.Group(), rounds = [], bars = [];
  const add = (geo, mat, how = {}) => { const m = new THREE.Mesh(geo, mat); Object.assign(m.userData, { noOutline: true }, how); g.add(m); return m; };
  const grown = surface({ vertexColors: true, kind: 'wood' });

  // moss, a little uneven in its colour
  const ground = new THREE.PlaneGeometry(130, 210, 65, 105), gp = ground.attributes.position, gc = [], a = new THREE.Color(0x4f6a4c), b = new THREE.Color(0x6f7f52), c = new THREE.Color();
  for (let i = 0; i < gp.count; i++) { const x = gp.getX(i), y = gp.getY(i); c.copy(a).lerp(b, clamp(0.5 + 0.35 * Math.sin(x * 0.31 + Math.sin(y * 0.17) * 2) + 0.25 * Math.sin(y * 0.43 + x * 0.11), 0, 1)); gc.push(c.r, c.g, c.b); }
  ground.setAttribute('color', new THREE.Float32BufferAttribute(gc, 3));
  ground.rotateX(-PI / 2);
  const floor = add(ground, surface({ vertexColors: true, kind: 'default' }), { solid: true });
  floor.position.z = -12; floor.receiveShadow = true;

  // the trees go up like pillars, and nothing grows under them
  const wood = [], crowns = [];
  for (const [x, z, r] of faeTrees()) {
    const lean = (rnd() - 0.5) * 0.05, hue = [0x4d443c, 0x574b40, 0x453f3c][Math.floor(rnd() * 3)];
    wood.push([new THREE.CylinderGeometry(r * 0.62, r, 34, 11, 4), hue, at(x, 16.4, z, lean, rnd() * TAU, lean)]);
    for (let i = 0; i < 4; i++) wood.push([new THREE.ConeGeometry(r * 0.5, r * 2.2, 5), hue, at(x + Math.sin(i * TAU / 4 + x) * r * 0.85, r * 0.55, z + Math.cos(i * TAU / 4 + x) * r * 0.85, 0.35 * Math.cos(i * TAU / 4 + x), 0, -0.35 * Math.sin(i * TAU / 4 + x))]);
    for (let i = 0; i < 3; i++) crowns.push([new THREE.IcosahedronGeometry(4.6 + rnd() * 2.4, 1), [0x2f4440, 0x35504a, 0x2a3c40][i], at(x + (rnd() - 0.5) * 6, 25 + rnd() * 9, z + (rnd() - 0.5) * 6, 0, rnd() * TAU, 0, [1, 0.5, 1])]);
    rounds.push([x, z, r * 1.08]);
  }
  add(joined(wood), grown, { solid: true });
  add(joined(crowns), surface({ vertexColors: true, kind: 'default' }));

  // the way in, which is the way out: two tall stones
  const stones = [];
  for (const s of [-1, 1]) {
    stones.push([new THREE.BoxGeometry(1.3, 9.5, 1.0, 2, 6, 2), 0x77736c, at(s * 2.1, 3.7, FAE_OUT.z, 0.03 * s, 0.2 * s, -0.045 * s)]);
    bars.push({ x: s * 2.1, z: FAE_OUT.z, hw: 0.68, hd: 0.55, rot: 0.2 * s, lo: -1, hi: 8 });
  }
  add(joined(stones), surface({ vertexColors: true, kind: 'rock' }), { solid: true });

  // still water, holding the sky
  const water = add(new THREE.CircleGeometry(POOL.r, 48).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0x8f7fb0 }));
  water.position.set(POOL.x, 0.04, POOL.z);
  const rim = [];
  for (let i = 0; i < 40; i++) { const t = i / 40 * TAU + rnd() * 0.1, r = POOL.r + 0.1 + rnd() * 0.5, s = 0.25 + rnd() * 0.4; rim.push([new THREE.IcosahedronGeometry(s, 1), [0x6d6a66, 0x7d7a72, 0x5f625c][i % 3], at(POOL.x + Math.sin(t) * r, s * 0.15, POOL.z + Math.cos(t) * r, 0, t, 0, [1.2, 0.6, 1])]); }
  add(joined(rim), surface({ vertexColors: true, kind: 'rock' }));
  rounds.push([POOL.x, POOL.z, POOL.r - 0.3]);

  // a pavilion of thin cloth, with cushions, and nobody in it
  const silk = surface({ color: 0xb9a3c4, kind: 'cloth', side: THREE.DoubleSide }), poles = [], soft = [];
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    poles.push([new THREE.CylinderGeometry(0.07, 0.09, 3.2, 8), 0xcbb98c, at(TENT.x + sx * 2.6, 1.6, TENT.z + sz * 2.1)]);
    rounds.push([TENT.x + sx * 2.6, TENT.z + sz * 2.1, 0.12]);
  }
  add(joined(poles), grown);
  const roof = new THREE.PlaneGeometry(6.4, 5.4, 24, 20), rp = roof.attributes.position;
  for (let i = 0; i < rp.count; i++) { const x = rp.getX(i), y = rp.getY(i), u = Math.abs(x) / 3.2, v = Math.abs(y) / 2.7; rp.setZ(i, 1.15 * (1 - Math.max(u, v)) - 0.28 * Math.sin(u * PI) * Math.sin(v * PI) + Math.sin(x * 7) * 0.03 - (Math.max(u, v) > 0.93 ? 0.3 : 0)); }
  roof.rotateX(-PI / 2); roof.computeVertexNormals();
  add(roof, silk).position.set(TENT.x, 3.15, TENT.z);
  for (let i = 0; i < 13; i++) soft.push([new THREE.SphereGeometry(0.5, 12, 8), [0x7a3550, 0x4a3a72, 0xa8804a, 0x3a5a66][i % 4], at(TENT.x + (rnd() - 0.5) * 3.6, 0.14, TENT.z + (rnd() - 0.5) * 2.8, 0, rnd() * TAU, 0, [1.15, 0.34, 0.8])]);
  add(joined(soft), surface({ vertexColors: true, kind: 'cloth' }));

  // pale things in the moss: thick by the water, then a few to go by
  const caps = [];
  for (let i = 0; i < 150; i++) {
    const far = i > 95, z = far ? lerp(-2, HANGS.z + 3, (i - 95) / 55) : lerp(4, 38, rnd()), x = far ? Math.sin(z * 0.09) * 5 * darkAt(z) + (i % 2 ? 1.6 : -1.6) + rnd() * 0.5 : (rnd() * 2 - 1) * 22;
    if (Math.hypot(x - POOL.x, z - POOL.z) < POOL.r + 0.5) continue;
    caps.push([new THREE.SphereGeometry(0.03 + rnd() * 0.03, 8, 6), 0xffffff, at(x, 0.10 + rnd() * 0.08, z)]);
  }
  const pale = add(joined(caps), new THREE.MeshBasicMaterial({ color: 0xc8d8ff, fog: true }));

  // the bough, and what hangs there
  const last = [];
  last.push([new THREE.CylinderGeometry(0.9, 1.5, 34, 12, 4), 0x3a3430, at(HANGS.x + 3.0, 16, HANGS.z - 0.6)]);
  last.push([new THREE.CylinderGeometry(0.10, 0.30, 5.0, 8), 0x3a3430, at(HANGS.x + 0.6, 3.0, HANGS.z - 0.2, 0, 0.1, PI / 2 - 0.12)]);
  add(joined(last), grown, { solid: true });
  rounds.push([HANGS.x + 3.0, HANGS.z - 0.6, 1.55]);
  const shadow = makeShadow(); shadow.position.set(HANGS.x - 0.5, 1.75, HANGS.z); g.add(shadow);
  const halo = add(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: 0x8fa8ff, transparent: true, opacity: 0.10, depthWrite: false, side: THREE.BackSide }));
  halo.position.copy(shadow.position); halo.scale.set(1.1, 1.5, 0.7);

  // the sky: rose at the light end of it, and stars nobody has a name for
  const dome = new THREE.SphereGeometry(150, 32, 18), dp = dome.attributes.position, dc = [], low = new THREE.Color(0xe0a08c), mid = new THREE.Color(0x7d6a9c), high = new THREE.Color(0x2c2c52);
  for (let i = 0; i < dp.count; i++) { const h = clamp(dp.getY(i) / 150, 0, 1), lit = 0.5 + 0.5 * dp.getZ(i) / 150; c.copy(low).lerp(mid, clamp(h * 3.2 + (1 - lit) * 0.9, 0, 1)).lerp(high, ease(0.2, 0.9, h + (1 - lit) * 0.35)); dc.push(c.r, c.g, c.b); }
  dome.setAttribute('color', new THREE.Float32BufferAttribute(dc, 3));
  const sky = add(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  sky.renderOrder = -2;
  const sp = [];
  for (let i = 0; i < 420; i++) { const t = rnd() * TAU, h = 0.12 + rnd() * 0.88, r = Math.sqrt(1 - h * h); sp.push(Math.sin(t) * r * 140, h * 140, Math.cos(t) * r * 140); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xdfe6ff, size: 1.0, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  stars.renderOrder = -1; stars.userData.noOutline = true; g.add(stars);

  const glow = new THREE.PointLight(0xc89ad8, 1.0, 30, 1.5); glow.position.set(POOL.x, 2.2, POOL.z); g.add(glow);
  const by = new THREE.PointLight(0x9fb4ff, 0, 9, 1.5); g.add(by);

  g.userData = {
    pieces: { walls: [], plates: [], balls: [], crackedWall: null }, altar: g, lamps: [], rounds, bars, people: [], frails: [], own: true, floor: () => 0,
    amb: [0x9a8cb8, 0.95], key: [0xffc0a0, 0.75, [-6, 12, 30]], fog: [0x8a7398, 34, 128],
    fixed: o => !!o.userData.solid, sky, stars, water, pale, shadow, halo, by, glow,
  };
  return g;
}

const _dusk = new THREE.Color(0x8a7398), _night = new THREE.Color(0x07070f), _amb = new THREE.Color(0x9a8cb8), _dim = new THREE.Color(0x4a5a8c);

export const Fae = {
  /** Has he the shadow on? */
  get inShadow() { return this.f.cloak === SHADOW; },

  enterFae() {
    const room = makeFae(), u = room.userData;
    this.inArchive = this.inUnder = this.inHaven = false; this.inFae = true; this.delveId = '';
    this.heard = 0; this._heardAt = 0;
    this.stepInto(room, FAE_IN.x, FAE_IN.z, PI);
    this.dressRoom(u);
    u.shadow.visible = u.halo.visible = !this.f.shaed;
    this.audio.sfx('warp');
    this.audio.setMood('delve');
    this.ui.flash('#9ff0e0', 0.9);
    this.ui.bigTitle('THE OTHER SIDE', 'IT IS DUSK, AND IT STAYS DUSK');
    this.save();
  },

  updateFae(dt) {
    const u = this.delveRoom.userData, p = this.p, dark = darkAt(p.z), { amb, key, scene } = this.under;
    // the wood goes on for ever, but he does not get any further into it
    p.x = clamp(p.x, -FAE.half, FAE.half); p.z = clamp(p.z, FAE.dark, FAE.light);
    const loud = p.state === 'attack' || p.state === 'spin' || p.bowDraw > 0 || this.projectiles.some(q => q.scene === this.delveScene);
    this.heard = hears(this.heard, dark, p.speed, dt, { loud, soft: this.inShadow });
    const h = this.heard, was = this._heardAt;
    if (h > 0.45 && was < 1) {
      this._heardAt = 1;
      this.audio.sfx('low_health');
      this.cam.shake = Math.max(this.cam.shake, 0.2);
      this.ui.toast('THE STARS ARE GOING OUT OVER YOU  ·  STAND STILL');
    } else if (h < 0.12) this._heardAt = 0;
    if (h >= 1) this.itHasHim();

    scene.fog.color.copy(_dusk).lerp(_night, dark); scene.background.copy(scene.fog.color);
    scene.fog.near = lerp(u.fog[1], 5, dark); scene.fog.far = lerp(u.fog[2], 40, dark);
    amb.color.copy(_amb).lerp(_dim, dark); amb.intensity = lerp(u.amb[1], 0.42, dark); key.intensity = lerp(u.key[1], 0.05, dark);
    u.sky.material.color.setScalar(lerp(1, 0.06, dark));
    u.stars.material.opacity = dark * (1 - ease(0.25, 0.9, h));
    u.pale.material.color.setHex(0xc8d8ff).multiplyScalar(lerp(0.75, 1, dark) * (0.85 + 0.15 * Math.sin(this.time * 1.3)));
    u.sky.position.set(p.x, 0, p.z); u.stars.position.set(p.x, 0, p.z);
    u.by.position.set(p.x, 2.4, p.z); u.by.intensity = 0.7 * dark;
    u.shadow.rotation.y = Math.sin(this.time * 0.6) * 0.12;
    u.halo.material.opacity = 0.09 + 0.04 * Math.sin(this.time * 1.1);
  },

  /** It comes down. A heart, and he is thrown back toward the light. */
  itHasHim() {
    const p = this.p;
    this.heard = 0; this._heardAt = 0;
    this.ui.flash('#000000', 1);
    this.audio.sfx('enemy_die');
    p.invuln = 0;
    this.damagePlayer(4, p.x, p.z - 1, true);
    if (this.f.hearts <= 0) return;
    this.ui.toast('SOMETHING HUGE, AND NO SOUND AT ALL');
    p.z = Math.min(FAE_IN.z, p.z + 14);
    const spot = [p.x, p.z];
    this.pushOutOfSolids(p.x, p.z, 0.5, spot);
    [p.x, p.z] = spot;
  },

  faeInteractions() {
    const p = this.p, near = (q, r) => Math.hypot(p.x - q.x, p.z - q.z) < r;
    const offer = (label, run) => { this.ui.setPrompt(label, 'KeyE'); if (this.input.hit('KeyE', 'Pad_a')) run(); };
    if (near(FAE_OUT, 3)) offer('WALK ROUND THE STONES', () => this.leaveFae());
    else if (!this.f.shaed && near(HANGS, 2.6)) offer('TAKE THE SHADOW DOWN', () => this.takeShadow());
    else if (near(TENT, 3.6)) offer('LOOK ABOUT', () => this.ui.dialog('A PAVILION', this.f.shaed
      ? 'The cushions have been moved since you were last here. There is nobody about.\n\nYou think you had better not be here when they come back.'
      : 'Cushions, thin cloth, and nobody here. A needle has been left on the largest cushion, and there is no thread in it.\n\nWhoever lives here has been sewing something out of the dark. It must be hung up where there is no light at all, among the trees.'));
    else if (near(POOL, POOL.r + 1.6)) offer('LOOK IN THE WATER', () => this.ui.dialog('THE WATER', 'The sky is in it, and the trees. You are not.'));
  },

  takeShadow() {
    const u = this.delveRoom.userData;
    this.f.shaed = 1; this.f.cloak = SHADOW;
    u.shadow.visible = u.halo.visible = false;
    this.dressPlayer();
    this.audio.sfx('upgrade');
    this.ui.bigTitle('A CLOAK OF SHADOW', 'NOBODY SEES YOU UNTIL YOU ARE CLOSE');
    this.save();
  },

  leaveFae() {
    const first = !!this.f.shaed && !this.f.faeBack;
    if (this.f.shaed) this.f.faeBack = (this.f.faeBack || 0) + 1;
    this.exitDelve();
    this.ui.bigTitle(first ? 'YOU CAME BACK' : 'THE ELD', first ? 'NOT EVERYBODY DOES' : 'NO TIME HAS GONE BY');
    this.save();
  },
};
