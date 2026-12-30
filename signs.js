/* ============================================================
   SIGNS — the seven ways the world goes wrong, each at a real place

   Waking a greystone lets something through. After that, now and then, one
   place not far off goes wrong in one of seven ways, and the map says which.
   He can go and see, or keep away.

   Go, and somebody is standing there with their back to him, who is gone by
   the time he is close. It counts for Bast. It takes his breath and half a heart, whatever
   that country is afraid of comes (fears.js), and whatever was dropped there is his. Keep away, and it
   passes after LIFE seconds: he has lost nothing, but nothing is left at that
   place for a day either, and the second time running it comes to him.

   Which of the seven each belongs to is the second book's (the comments
   below). Nobody in the game ever says a name, because nobody there would.

   `f.sign` is the one going on: {k, id, left, where}. `f.struck` is every
   place touched since yesterday: id -> [playtime, k, whether he saw].
   ============================================================ */

import { POI, TOWNS, townEdge, onCampus, heightAt } from './world.js';
import { fearAt } from './fears.js';
import { drawnAt } from './terrain.js';
import { solid, surfaceRaw } from './look.js';
import { makeWatcher, poseEnemy, addOutline } from './actors.js';
import { makeSmoke } from './props.js';

const THREE = window.THREE, TAU = Math.PI * 2;
export const LIFE = 300, NEAR = 130, FAR = 460, THERE = 12, TURN = 2;      // seconds; metres; metres; how many he may keep away from
const BUILT = 210, SEEN = 9;
/* How far from the middle of each kind of place there is room to stand. */
const ROOM = { inn: 8.5, delve: 6, waystone: 4.5 };

/* `at` is the kinds of place each can happen to. `patch` is what it does to
   the ground: a colour, how far, and how much of it. */
export const SIGNS = {
  flame: { at: ['camp'], name: 'A CAMPFIRE IS BURNING BLUE', seen: ['THE FIRE GOES BACK TO YELLOW', 'WHOEVER STOOD AT IT IS GONE'],           // Cyphus
    line: 'A campfire is burning blue', patch: [0x1c1a1e, 5, 0.6], bare: 4 },
  rust: { at: ['statue', 'chest'], name: 'GOOD IRON IS RUSTING', seen: ['IT COMES APART IN YOUR HAND', 'IT WAS BRIGHT THIS MORNING'],       // Stercus
    line: 'Good iron is rusting through', patch: [0x7a3a1a, 6, 0.7], bare: 4.5 },
  cold: { at: ['delve', 'camp', 'chest'], name: 'IT HAS GONE COLD', seen: ['COLD, WITH NO WIND IN IT', 'IT LOOKED AT YOU BEFORE IT WENT'],  // Ferule
    line: 'It has gone cold, with no wind', patch: [0xb4c4d2, 11, 0.8], pale: true, bare: 9 },
  rot: { at: ['inn', 'chest'], name: 'SOUND WOOD IS ROTTING', seen: ['YOUR HAND GOES THROUGH IT', 'IT WAS A GREEN TREE YESTERDAY'],         // Usnea
    line: 'Sound wood is rotting', patch: [0x2e2a1a, 8, 0.85], bare: 7 },
  silence: { at: ['inn', 'statue', 'delve'], name: 'A PLACE HAS GONE SILENT', seen: ['THE SOUND COMES BACK', 'NOBODY HERE SAID A WORD'],     // Dalcenti
    line: 'A place has gone silent', patch: null },
  blight: { at: ['chest', 'inn', 'statue'], name: 'THE GRASS IS DYING', seen: ['IT IS ALL DEAD, TO THE ROOT', 'IT WAS GREEN YESTERDAY'],     // Alenta
    line: 'The grass is dying', patch: [0x7d6f52, 12, 0.94], bare: 11 },
  shadow: { at: ['waystone', 'delve'], name: 'THE SHADOWS FALL WRONG', seen: ['THE SHADOWS GO BACK', 'THEY WERE ALL LEANING FROM ONE PLACE'],  // Alaxel
    line: 'The shadows are falling wrong', patch: [0x07070c, 13, 0.9], rays: 9, bare: 8 },
};
export const KINDS = Object.keys(SIGNS);

/** What a place is called when somebody is told of it. */
export const placeName = poi => poi.title || poi.name || (poi.kind === POI.CHEST ? 'a chest off the road' : 'a place off the road');

/** Which sign, and where: one he has not seen before if there is one, else any.
    `not` says which places will not do. `r` is a roll of the dice, 0 to 1. */
export function chooseSign(pois, x, z, seen, not = () => false, r = Math.random) {
  const all = [];
  for (const poi of pois) {
    const d = Math.hypot(poi.x - x, poi.z - z);
    if (d < NEAR || d > FAR || !KINDS.some(k => SIGNS[k].at.includes(poi.kind)) || poi.oak || not(poi)) continue;
    if (onCampus(poi.x, poi.z) || TOWNS.some(t => townEdge(t, poi.x, poi.z) < (t.safe ? 90 : 25))) continue;
    for (const k of KINDS) if (SIGNS[k].at.includes(poi.kind)) all.push({ k, poi });
  }
  const fresh = all.filter(q => !seen[q.k]), from = fresh.length ? fresh : all;
  if (!from.length) return null;
  // by kind first, so that seven chests do not make every sign a chest's
  const kinds = [...new Set(from.map(q => q.k))], k = kinds[Math.floor(r() * kinds.length)], of = from.filter(q => q.k === k);
  return of[Math.floor(r() * of.length)];
}

/* What lies on the ground: a disc that follows it, thin at the edge. */
let stain = null;
function patch([hue, R, much], x, z, y, rays = 0) {
  const N = 40, M = 9, pos = [], col = [], idx = [], c = new THREE.Color(hue);
  for (let j = 0; j <= M; j++) for (let i = 0; i < N; i++) {
    const a = i / N * TAU, k = j / M, r = R * k * (1 + 0.12 * Math.sin(a * 3 + 1) + 0.07 * Math.sin(a * 7));
    const px = Math.sin(a) * r, pz = Math.cos(a) * r;
    const fade = rays ? Math.pow(1 - k, 0.7) * (0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.cos(a * rays + Math.sin(a * 2)), 3)) : 1 - k * k * k;
    pos.push(px, Math.max(drawnAt(x + px, z + pz), heightAt(x + px, z + pz)) - y + 0.05, pz);
    col.push(c.r, c.g, c.b, much * fade);
    if (j < M) { const p = j * N + i, q = j * N + (i + 1) % N; idx.push(p, p + N, q, q, p + N, q + N); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx); g.computeVertexNormals();
  stain = stain || surfaceRaw({ color: 0xffffff, vertexColors: true, transparent: true, grain: 0, roughness: 1 }, m => {
    m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -4; m.polygonOffsetUnits = -4;
  });
  const m = new THREE.Mesh(g, stain);
  m.receiveShadow = true; m.renderOrder = 1;
  return m;
}

/** What a sign leaves where it happens. `y` is the height it is laid from. */
export function makeSign(k, x = 0, z = 0, y = 0) {
  const g = new THREE.Group(), s = SIGNS[k], lay = (dx, dz) => heightAt(x + dx, z + dz) - y;
  const put = (geo, mat, dx, up, dz) => { const m = new THREE.Mesh(geo, mat); m.position.set(dx, lay(dx, dz) + up, dz); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  if (s.patch) g.add(patch(s.patch, x, z, y, s.rays));
  if (k === 'rust') {                       // a cart's tyre, and a blade nobody will want
    const red = solid(0x8a4322, 'rock');
    put(new THREE.TorusGeometry(0.62, 0.045, 6, 26), red, 3.4, 0.09, 1.6).rotation.x = Math.PI / 2 - 0.1;
    const blade = put(new THREE.BoxGeometry(0.07, 0.95, 0.025), red, -3.2, 0.36, 1.9); blade.rotation.set(0.2, 0.6, 0.35);
    const hilt = put(new THREE.BoxGeometry(0.26, 0.05, 0.05), red, -3.36, 0.80, 1.98); hilt.rotation.set(0.2, 0.6, 0.35);
  }
  if (k === 'rot') {                        // a tree that was sound, down and gone black, with brackets on it
    const bad = solid(0x2f2820, 'bark'), pale = solid(0xb7a884, 'default');
    const log = put(new THREE.CylinderGeometry(0.30, 0.42, 5.2, 12), bad, 4.4, 0.30, 1.2); log.rotation.set(Math.PI / 2, 0, 0.5);
    put(new THREE.ConeGeometry(0.46, 1.1, 9, 1, true), bad, 4.4 - Math.sin(0.5) * -3.2, 0.42, 1.2 - Math.cos(0.5) * 3.2);
    for (let i = 0; i < 6; i++) { const q = -1.9 + i * 0.7, b = put(new THREE.CylinderGeometry(0.17, 0.05, 0.07, 9), pale, 4.4 - Math.sin(0.5) * q + 0.1, 0, 1.2 + Math.cos(0.5) * q); b.position.y = log.position.y + 0.22 + (i % 2) * 0.09; }
  }
  return g;
}

/* The fallen tree is as solid as any other. */
const LOG = [-3.4, -2.3, -1.5, -0.7, 0.1, 0.9, 1.7, 2.4].map(q => [4.4 + Math.sin(0.5) * q, 1.2 + Math.cos(0.5) * q]);

export const Signs = {
  /** Where the one going on is, for the flag, or nothing. */
  signSpot() { const s = this.f.sign, poi = s && this.signPoi(s.id); return poi ? [poi.x, poi.z] : null; },
  signPoi(id) {
    if (!this._signPoi || this._signPoi.id !== id) this._signPoi = this.pois.find(p => p.id === id) || null;
    return this._signPoi;
  },
  /** Is a place touched, now or since yesterday? Nobody camps at it. */
  touched(id) { return !!(this.f.sign && this.f.sign.id === id) || !!this.struckAt(id); },
  struckAt(id) { const q = this.f.struck && this.f.struck[id]; return q && this.f.playtime - q[0] < this.sky.dayLength ? q : null; },
  /** Did it pass with nobody there? Then there is nothing left to have. */
  emptied(id) { const q = this.struckAt(id); return !!q && !q[2]; },
  /** The one place that somebody on the road would tell him to keep off. */
  talkedOf() {
    const [x, z] = this.here;
    for (const id of Object.keys(this.f.struck || {})) {
      const poi = this.struckAt(id) && this.pois.find(p => p.id === id);
      if (poi && poi.title && Math.hypot(poi.x - x, poi.z - z) < 900) return poi.title;
    }
    return null;
  },

  /** How long until the next: the more stones are awake, the sooner. */
  signGap() { return Math.max(120, (170 + Math.random() * 220) / (0.7 + 0.3 * Object.keys(this.f.waystones || {}).length)); },

  updateSigns(dt) {
    const f = this.f;
    if (this.mode === 'delve') { this.audio.hush(false); return; }
    f.struck = f.struck || {}; f.signs = f.signs || {};
    for (const id of Object.keys(f.struck)) if (!this.struckAt(id)) delete f.struck[id];
    this.dressSigns(dt);
    if (!Object.keys(f.waystones || {}).length) return;
    if (f.sign) return this.runSign(dt);
    if ((f.passed || 0) >= TURN) return this.cameToHim(dt);
    if (this.signT === undefined) this.signT = f.signsSeen || f.passed ? this.signGap() : 45;
    this.signT -= dt;
    if (this.signT > 0 || this.ui.bigT > 0 || this.enemies.some(e => this.contends(e))) return;
    const [x, z] = this.here, pick = chooseSign(this.pois, x, z, f.signs, p => this.touched(p.id) || this.enemies.some(e => e.alert && e.campId === p.id));
    if (!pick) { this.signT = 15; return; }
    this.beginSign(pick.k, pick.poi);
  },

  beginSign(k, poi) {
    const f = this.f, where = placeName(poi), [x, z] = this.here;
    f.sign = { k, id: poi.id, left: LIFE, where };
    // whoever was at the fire has gone, and did not stop to pack
    for (const e of this.enemies) if (e.campId === poi.id) { e.alive = false; this.clearAway(e.obj, e.scene); }
    this.enemies = this.enemies.filter(e => e.campId !== poi.id);
    this.ui.bigTitle(SIGNS[k].name, `${where.toUpperCase()}, ${Math.round(Math.hypot(poi.x - x, poi.z - z) / 10) * 10} M ${this.compass(poi.x - x, poi.z - z)}`);
    if (!f.signsSeen) this.ui.toast('GO AND SEE, OR KEEP AWAY  ·  IT IS ON THE MAP');
    this.audio.sfx('low_health');
    this.save();
  },

  runSign(dt) {
    const s = this.f.sign, poi = this.signPoi(s.id);
    if (!poi || !SIGNS[s.k]) { this.f.sign = null; return; }        // the land has changed under the file
    const d = Math.hypot(poi.x - this.p.x, poi.z - this.p.z);
    this.audio.hush(s.k === 'silence' && d < 75);
    const mark = this.marks && this.marks.get(poi.id), at = mark && mark.who && mark.who.position;
    if (d < THERE || (at && Math.hypot(at.x - this.p.x, at.z - this.p.z) < SEEN)) return this.sawSign(poi);
    s.left -= dt;
    if (s.left <= 0 || d > FAR * 2) this.signPassed();
  },

  sawSign(poi) {
    const f = this.f, { k } = f.sign, [title, sub] = SIGNS[k].seen, p = this.p;
    const mark = this.marks && this.marks.get(poi.id);
    if (mark && mark.who) this.watcherGoes(mark);
    f.sign = null; f.passed = 0;
    f.signsSeen = (f.signsSeen || 0) + 1; f.signs[k] = 1;
    f.struck[poi.id] = [Math.round(f.playtime), k, 1];
    // once Skarpi has told him what they are, he does not stand and stare
    if (f.farm && f.farm.told) f.alar = Math.min(f.alar, this.alarCap / 2);
    else {
      f.alar = 0; p.winded = p.ranOut = true;
      if (f.hearts > 0.5) f.hearts = Math.max(0.5, f.hearts - 0.5);
    }
    this.audio.hush(false);
    this.audio.sfx('low_health');
    this.ui.bigTitle(title, sub);
    this.ui.flash(k === 'cold' ? '#9fd0ff' : '#0a0a10', 0.35);
    this.cam.shake = Math.max(this.cam.shake, 0.25);
    // what they dropped, on his side of the place
    const a = Math.atan2(p.x - poi.x, p.z - poi.z), at = (r, b) => [poi.x + Math.sin(a + b) * r, poi.z + Math.cos(a + b) * r];
    const [lx, lz] = at(5, 0.3), y = heightAt(lx, lz);
    this.dropPickup('chestLoot', lx, y + 0.6, lz);
    for (let i = 0; i < 3; i++) this.dropPickup('talent', lx + i * 0.5 - 0.5, y + 1, lz + 0.6, { kind: i ? 1 : 2 });
    // and those who were here before him
    const n = Math.min(3, 1 + Math.floor(Object.keys(f.waystones).length / 3));
    for (let i = 0; i < n; i++) this.sendFor(fearAt(poi.x, poi.z), ...at(10, Math.PI + (i - (n - 1) / 2) * 0.8), { tier: Math.min(2, i) });
    this.signT = this.signGap();
    this.save();
  },

  signPassed() {
    const f = this.f, s = f.sign;
    f.sign = null; f.passed = (f.passed || 0) + 1;
    f.struck[s.id] = [Math.round(f.playtime), s.k, 0];
    this.audio.hush(false);
    this.ui.toast(`IT HAS PASSED  ·  NOTHING IS LEFT AT ${s.where.toUpperCase()}`);
    this.signT = this.signGap() * 0.6;
    this.followT = 40;
    this.save();
  },

  /* He has kept away from two running, so it is done waiting for him. Not in a
     town, nor in the middle of something else. */
  cameToHim(dt) {
    this.followT = (this.followT === undefined ? 40 : this.followT) - dt;
    if (this.followT > 0) return;
    const { x, z } = this.p, f = this.f;
    if (this.aboard || !this.p.grounded || this.ui.bigT > 0 || onCampus(x, z) || TOWNS.some(t => townEdge(t, x, z) < (t.safe ? 90 : 25)) || this.enemies.some(e => this.contends(e))) return;
    f.passed = 0;
    this.signT = this.signGap();
    this.ui.bigTitle('SOMETHING CAME THROUGH', 'YOU KEPT AWAY, AND IT CAME TO YOU');
    this.audio.sfx('low_health');
    const n = Object.keys(f.waystones).length < 4 ? 1 : 2;
    for (let i = 0, a = Math.random() * TAU, sent = 0; i < 12 && sent < n; i++, a += 0.9) {
      const sx = x + Math.sin(a) * 24, sz = z + Math.cos(a) * 24;
      if (this.dryAt(sx, sz)) { this.sendFor('scrael', sx, sz, {}); sent++; }
    }
    this.save();
  },

  /** What each touched place looks like, put there before he is near enough to
      see it arrive, and taken away once he has gone. */
  dressSigns(dt) {
    const f = this.f, marks = this.marks || (this.marks = new Map()), want = new Map();
    if (f.sign) want.set(f.sign.id, [f.sign.k, true]);
    for (const id of Object.keys(f.struck)) want.set(id, [f.struck[id][1], false]);
    for (const [id, m] of marks) {
      if (want.has(id) && want.get(id)[0] === m.k && Math.hypot(m.poi.x - this.p.x, m.poi.z - this.p.z) < BUILT + 40) continue;
      this.undress(m); marks.delete(id);
    }
    for (const [id, [k, on]] of want) {
      let m = marks.get(id);
      if (!m) {
        const poi = this.pois.find(p => p.id === id);
        if (!poi || !SIGNS[k] || Math.hypot(poi.x - this.p.x, poi.z - this.p.z) > BUILT) continue;
        m = { poi, k, obj: makeSign(k, poi.x, poi.z, poi.y), who: null, mown: 0, rounds: k === 'rot' ? LOG.map(([dx, dz]) => [poi.x + dx, poi.z + dz, 0.45, null]) : [] };
        m.obj.position.set(poi.x, poi.y, poi.z);
        this.scene.add(m.obj);
        marks.set(id, m);
        if (on) this.watcherComes(m);
      }
      // the grass is only there to die once he is near enough for it to have grown
      if (SIGNS[k].bare && (m.mown -= dt) <= 0) { m.mown = 1; this.grass.mow(m.poi.x, m.poi.z, SIGNS[k].bare, () => true, f.playtime); }
      if (k === 'rust') this.rustIron(m, true);
      if (!on && m.who) this.watcherGoes(m);
      if (m.who) poseEnemy(m.who, { t: this.time, dt, speed: 0, phase: 0, yaw: 0, attack: 0, alert: false, squash: 0 });
    }
  },
  /** Somebody, standing on his side of it and looking the other way. */
  watcherComes(m) {
    const who = m.who = makeWatcher(SIGNS[m.k].pale ? 1 : 0), a = Math.atan2(m.poi.x - this.p.x, m.poi.z - this.p.z), spot = [0, 0];
    const R = -(ROOM[m.poi.kind] || 3), x = m.poi.x + Math.sin(a + 0.4) * R, z = m.poi.z + Math.cos(a + 0.4) * R;
    if (!this.pushOutOfSolids(x, z, 0.5, spot)) { spot[0] = x; spot[1] = z; }
    addOutline(who, 0.024);
    who.traverse(o => { if (o.isMesh) o.castShadow = true; });
    who.position.set(spot[0], this.standAt(...spot), spot[1]);
    who.rotation.y = a;
    this.scene.add(who);
  },
  watcherGoes(m) {
    const smoke = makeSmoke();
    smoke.position.copy(m.who.position); smoke.position.y += 0.9;
    this.scene.add(smoke);
    this.effects.push({ kind: 'smoke', obj: smoke, t: 0, life: 0.9 });
    this.clearAway(m.who); m.who = null;
  },
  /** The wheel on a plinth is iron too. It is bright again when this is over. */
  rustIron(m, yes) {
    const node = this.propNodes.get(m.poi.id), iron = node && node.obj.userData.iron;
    if (iron && !!node.rusty !== yes) { node.rusty = yes; for (const q of iron) { q.userData.bright = q.userData.bright || q.material; q.material = yes ? solid(0x8a4322, 'rock') : q.userData.bright; } }
  },
  undress(m) { if (m.k === 'rust') this.rustIron(m, false); if (m.who) this.clearAway(m.who); this.clearAway(m.obj); m.who = null; },
  /** Another file, or another land. */
  forgetSigns() {
    for (const m of (this.marks || new Map()).values()) this.undress(m);
    this.marks = new Map(); this._signPoi = null; this.signT = this.followT = undefined;
    this.audio.hush(false);
  },
};
