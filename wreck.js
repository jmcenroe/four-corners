/* ============================================================
   WRECK — what a blade does to the world

   Grass is mown, shrubs are cut, trees are felled, and jars, crates and
   carts come apart. `game.js` takes these on as methods of its own.

   Nothing here is an object until it is struck. A jar in a town is a run
   of vertices in a mesh a street long and a shrub is one place in a set,
   so a breakable costs nothing to have standing about. Broken, it stops
   being drawn, being solid and being in the camera's way together. It is
   whole again after a day, once nobody is near enough to see it mend.
   ============================================================ */

import { heightAt } from './world.js';
import { felled, isFelled, plantKey, SPECIES } from './flora.js';
import { hideSpans } from './masonry.js';
import { nearestOn } from './solids.js';
import { surface } from './look.js';

const THREE = window.THREE;
const PI = Math.PI;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];

/* What each thing is made of, how much steel it takes, how much of it flies
   and what the odds are of finding anything in it. Bare hands do 2 a blow
   and a notched sword 5. */
const WOOD = [0x8a6a48, 0x7a5c40, 0xa08058, 0x6a5038];
export const KINDS = {
  jar: { bits: 'shard', n: 16, tints: [0xb87450, 0xa8653f, 0xc48a60], sound: 'smash_clay', brittle: true, coin: 0.32, heart: 0.12 },
  pots: { bits: 'shard', n: 14, tints: [0xb87450, 0x9c5f42, 0x6f9a4a], sound: 'smash_clay', brittle: true, coin: 0.08, heart: 0.08 },
  barrel: { bits: 'plank', n: 14, tints: WOOD, sound: 'smash_wood', hard: 5, coin: 0.22, heart: 0.12, tonic: 0.04 },
  crate: { bits: 'plank', n: 16, tints: WOOD, sound: 'smash_wood', hard: 5, coin: 0.28, heart: 0.08, tonic: 0.05 },
  sack: { bits: 'chaff', n: 18, tints: [0xbfa880, 0xd8c48a, 0xa89878], sound: 'cut', coin: 0.06, heart: 0.25 },
  shamble: { bits: 'chaff', n: 34, tints: [0xc8a862, 0xd8bc74, 0x8a7a5c], sound: 'cut' },
  bench: { bits: 'plank', n: 8, tints: WOOD, sound: 'smash_wood', hard: 5 },
  logs: { bits: 'plank', n: 16, tints: [0xcaa878, 0x8a6c4c, 0xd4b488], sound: 'smash_wood', hard: 14 },
  cart: { bits: 'plank', n: 26, tints: WOOD, sound: 'smash_wood', hard: 16, coin: 0.5, heart: 0.15 },
};
const COACH = { ...KINDS.cart, hard: 30, n: 34, tints: [0x5c2434, 0x2a2520, 0x4a3a2a, 0xc8a24a], coin: 1 };

/* Somebody was fond of that. */
const WRECK_LINES = [
  'Hey! Somebody has to pay for that.', 'Was that in your way?', 'My mother carried that here from Imre.',
  'You could have just asked what was in it.', 'Oh, well done. Very brave.', 'I am telling the constable what colour your hair is.',
];
const DRIVER_LINES = ['My cart! What did it ever do to you?', 'That was a month of wages, that was!', 'You are mad. You are out of your mind.'];

const KEEP = 400;            // broken things a file remembers of each sort
const STUMPS = 48;

/* ------------------------------------------------------------
   Pieces: one box, drawn up to 160 times in one call
   ------------------------------------------------------------ */
/* [thick, thick, long] in metres, how fast it falls, how much the air holds it */
const BITS = {
  plank: [0.09, 0.035, 0.42, 15, 0.3], shard: [0.13, 0.03, 0.12, 17, 0.2], chaff: [0.07, 0.03, 0.07, 6, 2.2],
  leaf: [0.10, 0.012, 0.07, 3.2, 2.8], blade: [0.025, 0.01, 0.26, 5, 2.6], chip: [0.05, 0.02, 0.09, 15, 0.4],
};
export class Pieces {
  constructor(scene, max = 160) {
    const m = this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), surface({ color: 0xffffff, kind: 'default', grain: 0, outdoors: true }), max);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3);
    m.frustumCulled = false; m.receiveShadow = true;
    m.count = 0; m.visible = false;
    this.max = max; this.live = [];
    this._o = new THREE.Object3D(); this._c = new THREE.Color();
    scene.add(m);
  }
  /** Throw `n` out from a place, `spread` about it, over a floor at `floor`.
      (fx, fz) is the way the blow went. */
  burst(kind, n, tints, x, y, z, floor, { spread = 0.25, high = 0.4, force = 2.6, fx = 0, fz = 0 } = {}) {
    const [w, h, l, g, air] = BITS[kind];
    for (let i = 0; i < n; i++) {
      const a = rnd(0, PI * 2), k = rnd(0.65, 1.35), v = rnd(0.3, 1) * force;
      this._c.setHex(pick(tints)).multiplyScalar(rnd(0.75, 1.15));
      if (this.live.length >= this.max) this.live.shift();
      this.live.push({
        x: x + Math.cos(a) * rnd(0, spread), y: y + rnd(0, high), z: z + Math.sin(a) * rnd(0, spread), floor: floor + h,
        vx: Math.cos(a) * v + fx * force * 0.6, vy: rnd(0.5, 1.3) * force, vz: Math.sin(a) * v + fz * force * 0.6,
        rx: rnd(0, 6), ry: rnd(0, 6), sx: rnd(-11, 11), sy: rnd(-8, 8),
        w: w * k, h, l: l * k, g, air, t: 0, life: rnd(1.3, 2.4), r: this._c.r, gr: this._c.g, b: this._c.b,
      });
    }
  }
  update(dt) {
    const { mesh, live, _o: o } = this;
    if (!live.length && !mesh.visible) return;
    let n = 0;
    for (const q of live) {
      q.t += dt;
      if (q.t >= q.life) continue;
      const drag = Math.exp(-q.air * dt);
      q.vx *= drag; q.vz *= drag; q.vy = (q.vy - q.g * dt) * (q.air > 1 ? drag : 1);
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      if (q.y < q.floor) {                    // one bounce or two, and it lies flat
        q.y = q.floor; q.vy = q.vy < -1.5 ? -q.vy * 0.3 : 0;
        q.vx *= 0.6; q.vz *= 0.6; q.sx *= 0.5; q.sy *= 0.6;
        if (!q.vy) { q.rx = Math.round(q.rx / PI) * PI; q.sx = q.sy = 0; }
      }
      q.rx += q.sx * dt; q.ry += q.sy * dt;
      const k = Math.min(1, (q.life - q.t) * 3);
      o.position.set(q.x, q.y, q.z); o.rotation.set(q.rx, q.ry, 0, 'YXZ'); o.scale.set(q.w * k, q.h * k, q.l * k);
      o.updateMatrix(); mesh.setMatrixAt(n, o.matrix);
      mesh.instanceColor.setXYZ(n, q.r, q.gr, q.b);
      live[n++] = q;
    }
    live.length = n;
    mesh.count = n; mesh.visible = n > 0;
    mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
  }
}

/* What a felled tree leaves: a flare of roots, bark, and a pale cut face. */
function stumpGeometry() {
  const n = 12, pos = [], col = [], bark = new THREE.Color(0x5e4c3a), pale = new THREE.Color(0xcfae7c), heart = new THREE.Color(0xa8804e);
  const ring = (r, y, wob) => Array.from({ length: n + 1 }, (_, i) => {
    const a = i / n * PI * 2, q = r * (1 + wob * Math.sin(a * 5));
    return [Math.sin(a) * q, y, Math.cos(a) * q];
  });
  const rows = [[ring(1.5, -0.35, 0.16), bark], [ring(1.08, 0.12, 0.07), bark], [ring(1, 0.32, 0.03), bark], [ring(1, 0.32, 0.03), pale], [ring(0.45, 0.33, 0), pale], [ring(0.01, 0.33, 0), heart]];
  const put = ([p, c]) => { pos.push(...p); col.push(c.r, c.g, c.b); };
  for (let k = 0; k + 1 < rows.length; k++) for (let i = 0; i < n; i++) {
    const [A, ca] = rows[k], [B, cb] = rows[k + 1];
    for (const v of [[A[i], ca], [A[i + 1], ca], [B[i + 1], cb], [A[i], ca], [B[i + 1], cb], [B[i], cb]]) put(v);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

const _axis = new THREE.Vector3(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _r = new THREE.Quaternion(), _s = new THREE.Vector3(), _m = new THREE.Matrix4();

export const Wreck = {
  /* ---------------- standing by ---------------- */

  makeWreck() {
    this.pieces = new Pieces(this.scene);
    const m = this.stumps = new THREE.InstancedMesh(stumpGeometry(), surface({ vertexColors: true, kind: 'wood', side: THREE.DoubleSide, outdoors: true }), STUMPS);
    m.count = 0; m.visible = false; m.frustumCulled = false; m.receiveShadow = true;
    this.scene.add(m);
    this.falling = []; this.blows = new Map(); this._mendT = 0;
  },

  /** Bring the world to how this file left it. Towns are kept between files,
      so what the last one broke has to be put back as well. */
  loadWreck() {
    const f = this.f;
    f.felled = f.felled || {}; f.smashed = f.smashed || {};
    felled.clear();
    for (const [k, v] of Object.entries(f.felled)) if (!this.healed(v[0])) felled.set(+k, v); else delete f.felled[k];
    for (const k of Object.keys(f.smashed)) if (this.healed(f.smashed[k])) delete f.smashed[k];
    for (const node of this.towns.values()) this.applyWreck(node);
    for (const s of [...this.trees.scatters, ...this.bushes.scatters]) s.lastKey = null;
    this.grass.regrow(1e9, 1e9, Infinity);
    for (const t of this.falling.splice(0)) this.dropTree(t);
    this.pieces.live.length = this.delvePieces.live.length = 0;
    this.blows.clear();
    this.layStumps();
  },
  healed(t) { return this.f.playtime - t > this.sky.dayLength; },

  /** Break, or mend, whatever the file says of one prop. */
  applyWreck(node) {
    const s = this.f.smashed || {};
    (node.frails || []).forEach((f, i) => this.setBroken(node, f, s[node.poi.id + '#' + i] !== undefined));
  },

  setBroken(node, f, gone) {
    if (!!f.broken === gone) return;
    f.broken = gone; f.worn = 0;
    if (f.spans) hideSpans(f, gone);
    if (f.mesh) f.mesh.visible = !gone;
    if (!node.hull) return;
    if (gone) f.stood = node.hull.remove(f.parts);
    else if (f.stood) { node.hull.restore(f.stood); f.stood = null; }
  },

  /* ---------------- striking ---------------- */

  /** Everything breakable near a place, as fn(node, frail, number). */
  eachFrail(x, z, r, fn) {
    if (this.mode === 'delve') {
      const u = this.delveRoom.userData;
      (u.frails || []).forEach((f, i) => { if (!f.broken) fn(u, f, i); });
      return;
    }
    for (const node of this.propNodes.values()) {
      if (!node.frails || !node.frails.length || Math.hypot(node.poi.x - x, node.poi.z - z) > node.reach + r) continue;
      node.frails.forEach((f, i) => { if (!f.broken) fn(node, f, i); });
    }
  },

  /** The far end of a swing: whatever stands within `reach` of him and in
      front, or all round if it was a spin. */
  strikeWorld(reach, dmg, all) {
    const p = this.p, fx = Math.sin(p.yaw), fz = Math.cos(p.yaw), R = reach + 0.2;
    const ahead = (x, z, least = 0.25) => {
      const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
      return all || d < 0.35 || (dx * fx + dz * fz) / d > least;
    };
    this.eachFrail(p.x, p.z, R, (node, f, i) => {
      for (const b of f.parts) {
        if (p.y > b.hi + 1.2 || p.y < b.lo - 1.8) continue;
        const q = nearestOn(b, p.x, p.z);
        if (q.d < R && ahead(q.x, q.z)) { this.strikeFrail(node, f, i, dmg, fx, fz, q); break; }
      }
    });
    if (this.mode === 'delve') return;

    for (const tr of this.travellers) for (const part of tr.parts) {
      if (!part.wheels || part.gone || part.wx === undefined) continue;
      const [hw, back, front] = part.box, s = Math.sin(part.heading), c = Math.cos(part.heading), mid = (front + back) / 2;
      const q = nearestOn({ x: part.wx + s * mid, z: part.wz + c * mid, hw, hd: (front - back) / 2, rot: part.heading }, p.x, p.z);
      if (q.d < R && ahead(q.x, q.z)) this.strikeWagon(part, tr, dmg, fx, fz, q);
    }

    if (p.y - heightAt(p.x, p.z) > 2.2) return;          // over it, on a wall or a bridge
    this.cutPlants(p.x, p.z, R, ahead, dmg, fx, fz);

    // one tree to a swing, whoever is standing in a thicket
    let tree = null, kind = 0, near = R;
    this.trees.each(p.x, p.z, R + 8, (it, k) => {
      let { x, z } = it;
      if (SPECIES[k].lies) {                          // the nearest of it to him
        const c = Math.cos(it.rot), s = -Math.sin(it.rot), u = Math.max(-5, Math.min(5, (p.x - x) * c + (p.z - z) * s));
        x += c * u; z += s * u;
      }
      const d = Math.hypot(x - p.x, z - p.z) - it.radius * it.scale * 0.75;
      if (d < near && ahead(x, z, 0.4)) { near = d; tree = it; kind = k; }
    });
    if (tree) this.chop(tree, kind, dmg, fx, fz);
  },

  /** Grass and shrubs within `R` of a place that `ahead` allows. */
  cutPlants(x, z, R, ahead, dmg, fx, fz) {
    const n = this.grass.mow(x, z, R, ahead, this.f.playtime);
    if (n) {
      const cx = x + fx * R * 0.6, cz = z + fz * R * 0.6, y = heightAt(cx, cz);
      this.throwBits('blade', Math.min(16, 4 + n / 3 | 0), [0x9cc45c, 0x7fa648, 0xc0ae6a], cx, y + 0.2, cz, y, { spread: R * 0.6, force: 1.8, fx, fz });
      this.audio.sfx('cut', { vol: 0.7 });
      if (Math.random() < 0.025) this.spill({ coin: 0.5, heart: 1 }, cx, y, cz);
    }
    for (const s of this.bushes.scatters) {
      const cut = [];
      s.each(x, z, R + 1.4, it => {
        if (isFelled(it) || Math.hypot(it.x - x, it.z - z) - it.scale * 0.5 > R || !ahead(it.x, it.z, 0)) return;
        // the woody ones, that stop a man, take more than one blow
        if (this.wear(it, dmg) >= (s.block ? 4.5 * it.scale : 0)) cut.push(it);
        else this.throwBits('leaf', 5, [0x5f7f42, 0x4c6a38], it.x, it.y + it.scale * 0.6, it.z, it.y, { spread: 0.4, fx, fz });
        this.audio.sfx('cut');
      });
      for (const it of cut) {
        this.fell(it, 0);
        const c = { heather: [0x9a6a9a, 0x6a7a4a], gorse: [0xd8b83a, 0x5a7040], raspberry: [0x5f8442, 0xb03a4a], selas: [0x7f9a5a, 0xa83a4a] }[s.kind] || [0x5f7f42, 0x4c6a38, 0x6a5840];
        this.throwBits('leaf', 16, c, it.x, it.y + 0.2, it.z, it.y, { spread: it.scale * 0.5, high: it.scale * 0.7, fx, fz });
        this.spill({ coin: 0.03, heart: s.kind === 'raspberry' ? 0.3 : 0.05 }, it.x, it.y, it.z);
      }
      if (cut.length) s.refill(this.p.x, this.p.z);
    }
  },

  /** How much a plant has taken so far, with this blow. */
  wear(it, dmg) {
    const k = plantKey(it), was = (this.blows.get(k) || 0) + dmg;
    if (this.blows.size > 200) this.blows.clear();
    this.blows.set(k, was);
    return was;
  },

  strikeFrail(node, f, i, dmg, fx, fz, at) {
    const K = KINDS[f.kind], b = f.parts[0];
    if (!K || !b) return;
    f.worn = (f.worn || 0) + dmg;
    if (K.hard > 5 && f.worn < K.hard) {
      this.throwBits('chip', 6, K.tints, at.x, b.lo + 0.7, at.z, b.lo, { spread: 0.15, fx: -fx, fz: -fz });
      this.audio.sfx('chop');
      return;
    }
    this.setBroken(node, f, true);
    const key = (node.poi ? node.poi.id : this.delveId) + '#' + i, s = this.f.smashed || (this.f.smashed = {});
    s[key] = this.f.playtime;
    forgetOldest(s, v => v);
    const each = Math.ceil(K.n / f.parts.length);
    for (const q of f.parts) this.throwBits(K.bits, each, K.tints, q.x, q.lo + 0.1, q.z, q.lo, { spread: Math.max(q.hw, q.hd), high: (q.hi - q.lo) * 0.8, fx, fz });
    this.audio.sfx(K.sound);
    this.cam.shake = Math.max(this.cam.shake, 0.12);
    this.spill(K, b.x, b.lo, b.z);
    this.somebodyMinds(b.x, b.z);
  },

  /** Something may have been in it. One thing at most. */
  spill(odds, x, y, z) {
    const roll = Math.random(), heart = odds.heart || 0, coin = odds.coin || 0;
    if (roll < heart) this.dropPickup('heart', x, y + 0.6, z);
    else if (roll < heart + coin) this.dropPickup('talent', x, y + 0.6, z, { kind: Math.random() < 0.85 ? 0 : 1 });
    else if (roll < heart + coin + (odds.tonic || 0)) this.dropPickup('draught', x, y + 0.6, z, { strong: false });
  },

  /** In a town it belonged to someone. */
  somebodyMinds(x, z) {
    if (this.mode === 'delve' || this.time < (this._mindT || 0)) return;
    let who = null, near = 13;
    this.eachPerson(rec => {
      if (!rec.person || rec.named || rec.hp <= 0) return;
      const d = Math.hypot(rec.wx - x, rec.wz - z);
      if (d < near) { near = d; who = rec; }
    });
    if (!who) return;
    this._mindT = this.time + 7;
    who.look = 2.4;
    this.ui.bark(who, pick(WRECK_LINES));
  },

  /* ---------------- carts on the road ---------------- */

  strikeWagon(part, tr, dmg, fx, fz, at) {
    const coach = !!part.obj.userData.coach, K = coach ? COACH : KINDS.cart, y = part.obj.position.y;
    part.worn = (part.worn || 0) + dmg;
    tr.spook = Math.max(tr.spook || 0, 6);
    if (part.worn < K.hard) {
      this.throwBits('chip', 7, K.tints, at.x, y + 0.9, at.z, y, { spread: 0.15, fx: -fx, fz: -fz });
      this.audio.sfx('chop');
      return;
    }
    /* Whoever was driving is on his feet beside the wreck, and off after the
       horses. He has to come off the cart before it is thrown away, or he is
       thrown away with it. */
    for (const q of tr.parts) {
      if (!q.rides || q.gone || q.obj.parent !== part.obj) continue;
      this.scene.attach(q.obj);
      q.rides = q.mounted = false; q.pose = true;
      q.offs = part.offs; q.lat = 0.9;
      q.obj.rotation.set(0, part.heading, 0);
      this.ui.bark(q, pick(DRIVER_LINES));
      this._mindT = this.time + 7;
    }
    part.gone = true;
    this.clearAway(part.obj);
    // a man leading loose horses goes at a man's pace
    tr.foot = true; tr.speed = Math.min(tr.speed, 3.2);
    tr.load = 1; tr.spook = 16;
    const box = { x: part.wx, z: part.wz };
    this.throwBits('plank', K.n, K.tints, box.x, y + 0.4, box.z, y, { spread: 1.1, high: coach ? 1.4 : 0.8, force: 3.4, fx, fz });
    this.audio.sfx('smash_wood');
    this.cam.shake = Math.max(this.cam.shake, 0.3);
    this.spill(K, box.x, y, box.z);
    if (coach) this.dropPickup('talent', box.x + 0.6, y + 0.8, box.z, { kind: 2 });
  },

  /* ---------------- trees ---------------- */

  chop(it, k, dmg, fx, fz) {
    const y = it.y + 1.1, out = it.radius * it.scale * 0.5;
    this.throwBits('chip', 7, [0xcfae7c, 0x5e4c3a], it.x - fx * out, y, it.z - fz * out, it.y, { spread: 0.1, fx: -fx, fz: -fz });
    this.audio.sfx('chop');
    if (dmg < 9 && (this.f.weapon === 0 || this.bout)) {
      if (!this._toldTree) { this._toldTree = 1; this.ui.toast('THAT WILL NOT FELL A TREE  ·  A SWORD WILL'); }
      return;
    }
    if (this.wear(it, dmg) >= (10 + it.radius * it.scale * 22) * (SPECIES[k].big && !SPECIES[k].lies ? 3 : 1)) this.fellTree(it, k, fx, fz);
  },

  /** Down it comes, away from the blow, and lies a little while. */
  fellTree(it, k, fx, fz) {
    if (SPECIES[k].lies) {                            // down already: it goes to pieces
      this.throwBits('chip', 20, [0x6a5a48, 0x8a7862, 0x607e36], it.x, it.y + 0.6, it.z, it.y, { spread: 3, high: 0.8, fx, fz });
      this.fell(it, 0); this.trees.refill(k, this.p.x, this.p.z);
      this.audio.sfx('smash_wood');
      return;
    }
    const obj = this.trees.single(it, k), L = (SPECIES[k].tall || 7) * it.scale;
    this.scene.add(obj);
    this.fell(it, it.radius * it.scale * 0.55);
    this.trees.refill(k, this.p.x, this.p.z);
    // it comes to rest on the slope it falls on, propped a little by its crown
    const rise = Math.atan2(heightAt(it.x + fx * L, it.z + fz * L) - it.y, L);
    this.falling.push({ it, k, obj, fx, fz, a: 0.03, v: 0.2, rest: Math.max(1.0, Math.min(2.0, PI / 2 - rise - 0.07)), t: 0, down: 0 });
    this.audio.sfx('tree_fall');
    this.layStumps();
  },

  /** Write down that a plant is gone. `r` is the stump it leaves, or 0. */
  fell(it, r) {
    const k = plantKey(it), v = [Math.round(this.f.playtime), +it.x.toFixed(1), +it.y.toFixed(1), +it.z.toFixed(1), +r.toFixed(2)];
    const f = this.f.felled || (this.f.felled = {});
    felled.set(k, v); f[k] = v;
    this.blows.delete(k);
    for (const old of forgetOldest(f, q => q[0])) felled.delete(+old);
  },

  updateFalling(dt) {
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const q = this.falling[i], { it } = q;
      if (!q.down) {
        q.v += Math.sin(q.a) * 2.3 * dt; q.a += q.v * dt;
        if (q.a >= q.rest) {
          q.a = q.rest;
          if (q.v > 0.5) this.landed(q);
          q.v *= -0.12;
          if (Math.abs(q.v) < 0.06) q.down = 1e-6;
        }
      } else q.down += dt;
      const sink = Math.max(0, q.down - 3.2);
      if (sink > 1.6) { this.dropTree(q); this.falling.splice(i, 1); continue; }
      const k = 1 - Math.min(1, sink / 1.6);
      _axis.set(q.fz, 0, -q.fx); _q.setFromAxisAngle(_axis, q.a);
      _q.multiply(_r.setFromAxisAngle(_p.set(0, 1, 0), it.rot));
      // it goes into the ground where it lies, thinner as it goes
      _m.compose(_p.set(it.x, it.y + 0.35 - (1 - k) * 0.9, it.z), _q, _s.set(it.scale * (0.35 + k * 0.65), it.scale * it.high * (0.6 + k * 0.4), it.scale * (0.35 + k * 0.65)));
      q.obj.setMatrixAt(0, _m); q.obj.instanceMatrix.needsUpdate = true;
    }
  },

  landed(q) {
    const { it } = q, sp = SPECIES[q.k].year, year = this.sky.year;
    const bare = !sp || (!sp.green && (year > 0.70 || year < 0.055));
    const tints = bare ? [0x6a5a48, 0x8a7862] : year > 0.55 && sp.autumn ? sp.autumn : [sp.summer, sp.spring || sp.summer];
    for (let k = 0; k < 4; k++) {
      const far = (3 + k * 1.5) * it.scale, x = it.x + q.fx * far, z = it.z + q.fz * far, y = heightAt(x, z);
      this.throwBits(bare ? 'chip' : 'leaf', 12, tints, x, y + 0.3, z, y, { spread: 1.6, high: 1.2, force: 2.8 });
    }
    this.audio.sfx('tree_land', { vol: Math.max(0.2, 1 - Math.hypot(it.x - this.p.x, it.z - this.p.z) / 60) });
    this.cam.shake = Math.max(this.cam.shake, 0.35);
    this.spill({ coin: 0.04, heart: 0.12 }, it.x + q.fx * 3, it.y, it.z + q.fz * 3);
  },

  /** The shape and the material are the wood's own, and stay. */
  dropTree(q) { this.scene.remove(q.obj); q.obj.dispose(); },

  /** The nearest stumps, on the ones there are to go round. */
  layStumps() {
    const p = this.p, m = this.stumps;
    const at = [...felled.values()].filter(v => v[4] > 0).map(v => [Math.hypot(v[1] - p.x, v[3] - p.z), v])
      .filter(v => v[0] < 130).sort((a, b) => a[0] - b[0]).slice(0, STUMPS);
    at.forEach(([, [, x, y, z, r]], i) => m.setMatrixAt(i, _m.compose(_p.set(x, y + 0.2, z), _q.setFromAxisAngle(_axis.set(0, 1, 0), x), _s.set(r, 1, r))));
    m.count = at.length; m.visible = at.length > 0;
    m.instanceMatrix.needsUpdate = true;
  },

  /* ---------------- bombs and arrows ---------------- */

  blast(x, y, z, radius) {
    const all = () => true;
    this.eachFrail(x, z, radius, (node, f, i) => {
      for (const b of f.parts) {
        const q = nearestOn(b, x, z);
        if (q.d < radius * 0.8 && y > b.lo - 2 && y < b.hi + 2) { this.strikeFrail(node, f, i, 99, (q.x - x) / (q.d || 1), (q.z - z) / (q.d || 1), q); break; }
      }
    });
    if (this.mode === 'delve') return;
    for (const tr of this.travellers) for (const part of tr.parts) {
      if (!part.wheels || part.gone || part.wx === undefined) continue;
      const dx = part.wx - x, dz = part.wz - z, d = Math.hypot(dx, dz);
      if (d < radius * 0.8) this.strikeWagon(part, tr, 18, dx / (d || 1), dz / (d || 1), { x: part.wx, z: part.wz });
    }
    if (y - heightAt(x, z) > 3) return;
    this.cutPlants(x, z, radius * 0.7, all, 99, 0, 0);
    const down = [];
    this.trees.each(x, z, radius * 0.6, (it, k) => down.push([it, k]));
    for (const [it, k] of down) {
      const dx = it.x - x, dz = it.z - z, d = Math.hypot(dx, dz) || 1;
      this.fellTree(it, k, dx / d, dz / d);
    }
  },

  /** An arrow breaks what is brittle. True if it met something that was. */
  shotBreaks(at, v) {
    let hit = false;
    this.eachFrail(at.x, at.z, 1, (node, f, i) => {
      if (hit || !KINDS[f.kind] || !KINDS[f.kind].brittle) return;
      for (const b of f.parts) {
        const q = nearestOn(b, at.x, at.z);
        if (q.d > 0.45 || at.y < b.lo - 0.2 || at.y > b.hi + 0.3) continue;
        const l = Math.hypot(v.x, v.z) || 1;
        this.strikeFrail(node, f, i, 9, v.x / l, v.z / l, q);
        hit = true;
        return;
      }
    });
    return hit;
  },

  /* ---------------- every frame ---------------- */

  throwBits(kind, n, tints, x, y, z, floor, o) {
    const few = [0.4, 0.55, 0.75, 0.9, 1][this.perfTier];
    (this.mode === 'delve' ? this.delvePieces : this.pieces).burst(kind, Math.max(2, Math.round(n * few)), tints, x, y, z, floor, o);
  },

  updateWreck(dt) {
    (this.mode === 'delve' ? this.delvePieces : this.pieces).update(dt);
    if (this.mode === 'delve') return;
    if (this.falling.length) this.updateFalling(dt);
    this._mendT -= dt;
    if (this._mendT > 0) return;
    this._mendT = 4;
    this.mend();
  },

  /** Put back what has been down a day, where he cannot see it happen. */
  mend() {
    const p = this.p, f = this.f;
    for (const [k, v] of felled) {
      if (!this.healed(v[0]) || Math.hypot(v[1] - p.x, v[3] - p.z) < (v[4] ? 300 : 100)) continue;
      felled.delete(k); delete f.felled[k];
    }
    for (const k of Object.keys(f.smashed || {})) {
      if (!this.healed(f.smashed[k])) continue;
      const cut = k.lastIndexOf('#'), id = k.slice(0, cut), node = this.towns.get(id) || this.propNodes.get(id), it = node && node.frails && node.frails[+k.slice(cut + 1)];
      if (it && it.parts[0]) {
        if (Math.hypot(it.parts[0].x - p.x, it.parts[0].z - p.z) < 140) continue;
        this.setBroken(node, it, false);
      }
      delete f.smashed[k];
    }
    this.grass.regrow(p.x, p.z, f.playtime - this.sky.dayLength / 3);
    this.layStumps();
  },
};

/** Keep a record from growing for ever. Says which it let go. */
function forgetOldest(o, when) {
  const keys = Object.keys(o);
  if (keys.length <= KEEP) return [];
  const gone = keys.sort((a, b) => when(o[a]) - when(o[b])).slice(0, keys.length - KEEP);
  for (const k of gone) delete o[k];
  return gone;
}
