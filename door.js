/* ============================================================
   THE FOUR-PLATE DOOR — what it does when the box is brought to it

   It never opens. J: the third book will say what is behind it, so nothing
   here does. What it does is answer: a plate turns for every quarter of the
   greystones that are awake, and slips back. With all of them awake light comes
   round the edge, something leans on it, and it holds. Then the box opens, and
   what is in it is ours: a piece of dark glass that keeps his name for him.

   `doorAt` is the whole of that as numbers, from the time and how many of the
   stones are awake. The rest only draws it.
   ============================================================ */

import { solid } from './look.js';
import { grip } from './instruments.js';

const THREE = window.THREE;
const PI = Math.PI;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const ease = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const glow = color => new THREE.MeshBasicMaterial({ color });

const SPOTS = [[-1, 2.55], [1, 2.55], [-1, 0.95], [1, 0.95]].map(([x, y]) => [x * 0.68, y]);      // in the order they turn
const FIRST = 2.6, EACH = 1.0, TURNING = 0.8;               // the first plate, the next after it, and how long one takes
const KNOCKS = [8.4, 9.4, 10.4], SHUT = 11.3, KEPT = 0.45, LID = 13.2;   // KEPT: how bright the word stays afterwards

/** `t` seconds in, with `share` of the greystones awake. `again` is with the box
    already open: the door is all there is to see. */
export function doorAt(t, share, again) {
  const full = share >= 1, up = clamp(share, 0, 1) * 4, count = Math.max(1, Math.ceil(up));
  const back = full ? SHUT : FIRST + count * EACH + 1.1, end = full && !again ? 19 : back + (full ? 4.2 : 2.2), opens = full && !again;
  const turn = SPOTS.map((_, i) => clamp(up - i, 0, 1) * ease((t - FIRST - i * EACH) / TURNING) * (1 - ease((t - back - (full ? i * 0.12 : 0)) / (full ? 0.2 : 0.7))));
  const swell = full ? ease((t - 6.6) / 1.8) * (1 - ease((t - SHUT) / 0.35)) : 0;
  const knock = full ? KNOCKS.reduce((k, at) => k + (t < at ? 0 : Math.exp(-(t - at) * 4.5)), 0) * (t < SHUT ? 1 : 0) : 0;
  return {
    turn, swell, knock, back, end, full, count,
    raise: ease((t - 1.3) / 0.9) * (1 - ease((t - end + 1.1) / 0.9)),
    warm: ease((t - 1.8) / 1.6) * (opens ? 1 : 1 - ease((t - back) / 1.6)),
    lid: again ? 1 : opens ? ease((t - LID) / 1.3) : 0,
    glass: again ? 1 : opens ? ease((t - LID - 0.7) / 1.5) : 0,
    close: t < FIRST - 0.3 || (opens && t > SHUT + 1),            // which of the two places it is seen from
    dark: full ? ease((t - 5.6) / 2.2) * (1 - ease((t - SHUT - (opens ? 0.7 : 1.6)) / (opens ? 1.2 : 2))) : 0,
    word: full ? Math.max(swell, KEPT * ease((t - 8) / 1)) : 0,
  };
}

/* ------------------------------------------------------------
   What moves on it. The stone itself is laid with the wall, in archives.js.
   ------------------------------------------------------------ */
const DARK = new THREE.Color(0x050403), LIGHT = new THREE.Color(0xffe2ae), EMBER = new THREE.Color(0xff5a24), DULL = new THREE.Color(0x2a0f0b);

function litWord(text, w, h, px) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = Math.round(1024 * h / w);
  const t = c.getContext('2d');
  t.font = `600 ${px}px Georgia, "Times New Roman", serif`; t.textAlign = 'center'; t.textBaseline = 'middle';
  t.shadowColor = '#ffb45a'; t.shadowBlur = 22;
  t.fillStyle = '#ffe9c4'; t.fillText(text, 512, c.height / 2, 990);
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0, depthWrite: false }));
}

/** What is not showing yet is drawn all the same, at nothing, so that no shader
    is written in the middle of it.
    On `door`, which faces +z with its foot at 0, `w` by `h`. */
export function doorWorks(door, w, h, word) {
  const add = (parent, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.userData.noOutline = true; parent.add(m); return m; };
  const plates = SPOTS.map(([x, y]) => {
    const lit = glow(0x050403), turn = new THREE.Group();
    add(door, new THREE.CircleGeometry(0.045, 16), lit, x, y, 0.0125);          // the hole
    add(door, new THREE.RingGeometry(0.196, 0.203, 40), lit, x, y, 0.012);      // and the crack round what turns
    turn.position.set(x, y, 0.012); door.add(turn);
    for (let k = 0; k < 3; k++) {                                              // scored, so that it can be seen to turn
      const a = PI / 2 + k * PI * 2 / 3;
      add(turn, new THREE.PlaneGeometry(0.13, 0.009), lit, Math.cos(a) * 0.125, Math.sin(a) * 0.125, 0).rotation.z = a;
    }
    // what comes out of the hole, into the room
    const cone = new THREE.CylinderGeometry(0.04, 0.24, 2.6, 18, 8, true), far = cone.attributes.position, tint = new Float32Array(far.count * 3);
    for (let i = 0; i < far.count; i++) tint.fill(Math.pow(far.getY(i) / 2.6 + 0.5, 1.6), i * 3, i * 3 + 3);      // nothing left of it at the far end
    cone.setAttribute('color', new THREE.BufferAttribute(tint, 3));
    const beam = add(door, cone, new THREE.MeshBasicMaterial({ color: 0xffd9a0, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), x, y, 1.32);
    beam.rotation.x = -PI / 2;
    return { turn, lit, beam };
  });
  const seamLit = glow(0xfff4d8), seam = new THREE.Group();
  const strips = [[-w / 2, h / 2, 1, h], [w / 2, h / 2, 1, h], [0, h, w, 1], [0, 0.012, w, 1]].map(([x, y, sx, sy]) => {
    const m = add(seam, new THREE.PlaneGeometry(1, 1), seamLit, x, y, 0.014);
    m.scale.set(sx, sy, 1);
    return { m, across: sx === 1 ? 'x' : 'y' };
  });
  seam.visible = false; door.add(seam);
  const name = litWord(word, 1.72, 0.32, 150);
  name.userData.noOutline = true; name.position.set(0, 1.75, 0.016); door.add(name);
  return { plates, seam, seamLit, strips, name };
}

/** Put it as `doorAt` says. `kept` is how bright the word is whatever happens. */
export function showDoor(works, s, kept) {
  works.plates.forEach((q, i) => {
    const k = s ? s.turn[i] : 0, hot = s ? Math.min(1, k + s.swell) : 0;
    q.turn.rotation.z = -k * PI / 2;
    q.lit.color.copy(DARK).lerp(LIGHT, hot);
    q.beam.material.opacity = s ? k * 0.16 + s.swell * 0.16 + s.knock * 0.2 : 0;
  });
  const k = s ? s.swell * (0.55 + 0.45 * Math.min(1, s.knock)) : 0;
  works.seam.visible = k > 0.01;
  works.seamLit.color.copy(DARK).lerp(LIGHT, Math.min(1, k * 1.6));
  for (const { m, across } of works.strips) m.scale[across] = 0.012 + 0.055 * k;
  works.name.material.opacity = Math.max(kept ? KEPT : 0, s ? s.word : 0);
}

/** The Lackless box: dark, red in the grain, and nowhere it could open. There
    is a lid all the same, cut along a line of the grain, and glass inside. */
export function makeBox() {
  const g = new THREE.Group(), wood = solid(0x2b130f, 'wood'), grain = glow(0x2a0f0b), inside = glow(0x050403);
  const W = 0.21, D = 0.14, CUT = 0.022, T = 0.012;
  const block = (to, w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wood); m.position.set(x, y, z); m.castShadow = true; to.add(m); };
  const line = (to, l, x, y, z, flat, back) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(l, 0.0035), grain); m.position.set(x, y, z); m.rotation.set(flat ? -PI / 2 : 0, back ? PI : 0, 0); to.add(m); };
  const low = CUT + 0.05, mid = (CUT - 0.05) / 2;
  block(g, W, T, D, 0, -0.05 + T / 2, 0);
  for (const f of [-1, 1]) { block(g, W, low, T, 0, mid, f * (D - T) / 2); block(g, T, low, D - T * 2, f * (W - T) / 2, mid, 0); }
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(W - T * 2, D - T * 2), inside);
  bed.rotation.x = -PI / 2; bed.position.y = -0.05 + T + 0.001; g.add(bed);
  // hinged on the side away from him
  const lid = new THREE.Group();
  lid.position.set(0, CUT, D / 2); g.add(lid);
  block(lid, W, 0.05 - CUT, D, 0, (0.05 - CUT) / 2, -D / 2);
  for (const f of [-1, 1]) {
    for (const [y, x, l] of [[0.004, 0.015, 0.17], [-0.014, -0.01, 0.16], [-0.034, 0.02, 0.14]]) line(g, l, x, y, f * (D / 2 + 0.0014), false, f < 0);
    line(lid, 0.15, -0.02, 0.012, f > 0 ? 0.0014 : -D - 0.0014, false, f < 0);
  }
  for (const [z, x, l] of [[-0.045, 0.02, 0.15], [-0.018, -0.015, 0.17], [0.012, 0.01, 0.16], [0.043, -0.02, 0.14]]) line(lid, l, x, 0.0514 - CUT, z - D / 2, true);
  const glass = new THREE.Group(), shard = new THREE.OctahedronGeometry(0.05, 0);
  shard.scale(0.72, 1.35, 0.26);
  const faces = new Float32Array(shard.attributes.position.count * 3), tone = new THREE.Color();      // each face its own dark
  for (let i = 0; i < faces.length / 3; i++) tone.setHex([0x0c141c, 0x20384a, 0x142430, 0x2c4c60][(i / 3 | 0) * 3 % 4]).toArray(faces, i * 3);
  shard.setAttribute('color', new THREE.BufferAttribute(faces, 3));
  glass.add(new THREE.Mesh(shard, new THREE.MeshBasicMaterial({ vertexColors: true })));
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(shard), new THREE.LineBasicMaterial({ color: 0xffc27a }));
  edges.scale.setScalar(1.03); glass.add(edges);
  g.add(glass);
  Object.assign(g.userData, { grain, inside, lid, glass });
  return g;
}

/** How far the lid is up, and how far the glass has come out of it. */
export function showBox(box, s, t) {
  const { grain, inside, lid, glass } = box.userData;
  grain.color.copy(DULL).lerp(EMBER, s.warm);
  inside.color.copy(DARK).lerp(EMBER, s.lid);
  lid.rotation.x = 1.9 * s.lid;
  glass.position.y = -0.012 + 0.165 * s.glass;
  glass.rotation.set(0, t * 0.9 * s.glass, (1 - s.glass) * PI / 2);
}

/* ------------------------------------------------------------
   What the game does. `game.js` takes these on as its own.
   ------------------------------------------------------------ */
const ARMS = ['armL', 'elbowL', 'handL', 'armR', 'elbowR', 'handR'];
const _was = ARMS.map(() => new THREE.Quaternion()), _at = V(0, 0, 0), _palm = V(0, 0, 0);
const FORWARD = V(0, 0.1, 1), UPRIGHT = V(0, 1, 0);

export const Door = {
  fourPlateDoor() {
    const woken = Object.keys(this.f.waystones || {}).length, total = this.stoneCount || 10;
    if (this.f.box) { this.holdUpTheBox(woken, total); return; }
    this.ui.dialog('THE FOUR-PLATE DOOR',
      'Four copper plates, and a round hole in each. No hinge, no handle, and one word '
      + 'cut into the stone that you can read and cannot say.\n\n'
      + (woken >= total ? 'Every greystone in the Four Corners is awake, and the plates are warm. But you have nothing to show it. Somebody is keeping a box of yours.'
        : 'You have woken ' + woken + ' of ' + total + ' greystones. Nothing here has moved.'));
  },

  holdUpTheBox(woken, total) {
    const { x, z } = this.delveRoom.userData.plates, p = this.p, u = this.player.userData;
    this.stopDoor();
    this.atDoor = { t: 0, share: Math.min(1, woken / total), woken, total, x: x - 1.45, z: z - 0.55, turned: 0, knocked: 0, again: !!this.f.boxOpened };
    p.drawn = false; this.lockTarget = null;
    u.box = makeBox(); u.box.visible = false; u.chest.add(u.box);
    this.input.consume('KeyE', 'Pad_a', 'Mouse0', 'Space', 'Enter');
    this.ui.clearSpeech();
  },

  /** It is over, or he has been taken away from it. */
  stopDoor() {
    if (!this.atDoor) return;
    this.atDoor = null;
    const u = this.player.userData;
    if (u.box) { this.clearAway(u.box, u.chest); u.box = null; }
    const room = this.delveRoom && this.delveRoom.userData;
    if (!room || !room.works) return;
    showDoor(room.works, null, this.f.boxOpened);
    room.lent[room.lent.length - 1].color.setHex(0xff9468);
    this.under.amb.intensity = room.amb[1]; this.under.key.intensity = room.key[1];
  },

  /** Up to the mark on his own feet, and then he stands. */
  toTheDoor() {
    const a = this.atDoor, dx = a.x - this.p.x, dz = a.z - this.p.z, d = Math.hypot(dx, dz);
    if (a.there || d < 0.12 || a.t > 1.5) { a.there = true; return null; }
    return { x: dx / d * 0.5, z: dz / d * 0.5, mag: 0.5 };
  },

  /** One frame of it, after the lamps have been lent. */
  runDoor(dt) {
    const a = this.atDoor, room = this.delveRoom.userData, p = this.p;
    a.t += dt;
    const s = a.now = doorAt(a.t, a.share, a.again);
    if (a.again) {
      this.ui.setPrompt('PUT IT AWAY', 'KeyE');
      if (this.input.hit('KeyE', 'Pad_a')) { this.stopDoor(); this.aimCamera(p.yaw + PI); return; }
    }
    if (a.there) p.yaw += Math.atan2(Math.sin(PI / 2 - p.yaw), Math.cos(PI / 2 - p.yaw)) * Math.min(1, dt * 7);
    while (a.turned < s.count && a.t > FIRST + a.turned * EACH) { a.turned++; this.audio.sfx('plate_turn'); }
    if (s.full) while (a.knocked < KNOCKS.length && a.t > KNOCKS[a.knocked]) {
      a.knocked++; this.audio.sfx('door_knock'); this.cam.shake = 0.5;
      for (const side of [-1, 1]) this.throwBits('chip', 7, [0x4e4a44, 0x5c5750, 0x3a3733], room.plates.x - 0.12, p.y + 3.4, room.plates.z + side * 0.8, p.y, { spread: 0.5, force: 0.7 });
    }
    if (!a.shut && a.t > s.back) {
      a.shut = true; this.audio.sfx(s.full ? 'door_stone' : 'plate_turn');
    }
    if (s.full && !a.again && !a.open && a.t > LID) {
      a.open = true; this.audio.sfx('chest');
      this.f.boxOpened = 1; this.f.nameLost = 0; this.f.alar = this.alarCap; this.save(false, true);
    }
    if (!a.told && a.t > (s.full && !a.again ? LID + 2 : s.back + 0.6)) {
      a.told = true;
      if (!s.full) this.ui.bigTitle('THE PLATES SLIP BACK', `${a.woken} OF ${a.total} GREYSTONES ARE AWAKE`);
      else if (a.again) this.ui.bigTitle('THE DOOR HOLDS', 'WHATEVER IS BEHIND IT STAYS THERE');
      else { this.audio.sfx('upgrade'); this.ui.bigTitle('THE BOX OPENS', 'A PIECE OF DARK GLASS. IT KEEPS YOUR NAME WHEN YOU DIE'); }
    }
    showDoor(room.works, s, this.f.boxOpened);
    const bright = Math.min(1, s.turn.reduce((n, k) => n + k, 0) / 4 * 0.45 + s.swell * 0.6), left = 1 - s.dark * 0.75;
    for (const l of room.lent) l.intensity *= left;
    this.under.amb.intensity = room.amb[1] * left; this.under.key.intensity = room.key[1] * left;
    // the light least wanted anywhere else stands in front of the door
    const l = room.lent[room.lent.length - 1];
    l.position.set(room.plates.x - 0.7, p.y + 2.3, room.plates.z); l.color.copy(LIGHT);
    l.intensity = bright * 3 + s.swell * s.knock * 2.5;
    if (a.open) {                 // the door has done with it, and the box has not
      l.position.set(a.x + 0.35, p.y + 1.75, a.z + 0.45); l.intensity = Math.max(l.intensity, s.lid * 0.3);
    }
    if (a.t > s.end) { this.stopDoor(); this.aimCamera(p.yaw + PI); }
  },

  /** Both hands on it, once `posePlayer` has done with the rest of him. */
  holdBox() {
    const a = this.atDoor, u = this.player.userData, box = u.box, s = a.now;
    if (!box || !s) return;
    box.visible = s.raise > 0.4;                     // not before his hands are on it
    const out = Math.min(1, s.raise * 2.5), y = u.armL.position.y, up = s.raise, shake = s.swell * 0.004;
    ARMS.forEach((j, i) => _was[i].copy(u[j].quaternion));
    _at.set(Math.sin(a.t * 47) * shake, y - 0.40 + 0.52 * up, 0.24 + 0.17 * up + Math.sin(a.t * 39) * shake);
    box.position.copy(_at);
    for (const [side, k] of [['L', -1], ['R', 1]]) grip(u, side, _palm.copy(_at).add(V(k * 0.112, -0.012 - 0.026 * s.lid, 0)), UPRIGHT, FORWARD, V(k * 0.8, -1, -0.3));
    ARMS.forEach((j, i) => u[j].quaternion.slerp(_was[i], 1 - out));
    u.neck.rotation.x = 0.12 * s.raise - 0.22 * s.swell;
    showBox(box, s, a.t);
  },

  /** First his face and what he has in his hands, from beside the door. Then
      from behind his shoulder, with the whole of the door in the picture. */
  watchDoor(dt) {
    const { x, z } = this.delveRoom.userData.plates, c = this.camera, cam = this.cam, tall = c.aspect < 1, y = this.p.y;
    const a = this.atDoor;
    if (doorAt(a.t, a.share, a.again).close) {
      const late = a.t > FIRST, k = late ? 1 + ease((a.t - SHUT - 1) / 5) * 2 : ease(a.t / FIRST);
      if (late) {                                      // close, and under where the words come up
        c.position.set(a.x + 0.85 - k * 0.03, y + 1.86, a.z + (tall ? 1.25 : 1.05) - k * 0.05); c.lookAt(a.x + 0.3, y + 1.66, a.z);
      } else c.position.set(x - 0.45, y + 1.45, z + (tall ? 1.15 : 0.95) - k * 0.15), c.lookAt(a.x + 0.25, y + 1.22, a.z);
      c.updateMatrixWorld();
      return;
    }
    const k = ease(a.t / 12), back = (tall ? 5.6 : 4.8) - k * 0.6;
    cam.shake = Math.max(0, (cam.shake || 0) - dt * 1.6);
    const j = cam.shake * 0.12;
    c.position.set(x - back + (Math.random() - 0.5) * j, y + 2.15 + (Math.random() - 0.5) * j, z + (tall ? 1.2 : 1.7) + (Math.random() - 0.5) * j);
    c.lookAt(x - 0.5, y + 1.65, z);
    c.updateMatrixWorld();
  },
};
