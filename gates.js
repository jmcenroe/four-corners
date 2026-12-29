/* ============================================================
   GATES — Severen's three, which shut at sundown

   `gate` in `town.js` hangs the leaves; this swings them. Both go to when the
   sun is down and open when it is up. In between a guard minds each of them,
   so a shut gate is never the end of an evening: he lets anybody out for
   nothing, and in for a penny, by one leaf, and whoever has no penny can sit
   under the wall until morning.

   That they shut, and that they are guarded, is the second book's. The penny,
   the hours and every word are ours.

   The doors of halls that keep hours are swung here too: `runDoors`.
   ============================================================ */

import { Hull, pushFromBox } from './solids.js';
import { trianglesOf } from './bounds.js';
import * as Money from './money.js';

const PI = Math.PI, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const HOURS = { up: 6, down: 18 }, LATE = 4;            // the sun's own hours in sky.js, and a penny
const SWING = 3.2, THICK = 0.09, PATIENCE = 20;               // seconds to swing, half a leaf's thickness, seconds one is held for him

export const gatesShut = hour => hour >= HOURS.down || hour < HOURS.up;

/** Where leaf `side` (-1 or 1) of a gate is when it is `k` shut, in the plan of
    the town: its hinge, the box it fills, and how far round it is turned. */
export function leafAt(q, side, k) {
  const c = Math.cos(q.face), s = Math.sin(q.face), R = q.wide / 2, lx = side * R, lz = -q.deep - THICK - 0.01;
  const rot = q.face - side * (1 - k) * PI / 2, x = q.x + c * lx + s * lz, z = q.z - s * lx + c * lz;
  return { hx: x, hz: z, rot, x: x - side * Math.cos(rot) * R / 2, z: z + side * Math.sin(rot) * R / 2, hw: R / 2, hd: THICK };
}
/** The same for a door that keeps hours (`opens` in town.js). It has one leaf,
    and opens outward, a little past square. */
export function doorAt(q, k) {
  const c = Math.cos(q.face), s = Math.sin(q.face), hx = q.x + q.side * q.w / 2 * c, hz = q.z - q.side * q.w / 2 * s;
  const rot = q.face + q.side * (1 - k) * (PI / 2 + 0.16);
  return { hx, hz, rot, x: hx - q.side * Math.cos(rot) * q.w / 2, z: hz + q.side * Math.sin(rot) * q.w / 2, hw: q.w / 2, hd: THICK };
}
/** How far (x, z) is from a box in the plan. */
const offBox = (b, x, z) => {
  const c = Math.cos(b.rot), s = Math.sin(b.rot), dx = x - b.x, dz = z - b.z;
  return Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - b.hw), Math.max(0, Math.abs(dx * s + dz * c) - b.hd));
};
/** Through the gate and across it: `out` is over nought outside the wall. */
export function throughGate(q, x, z) {
  const c = Math.cos(q.face), s = Math.sin(q.face), dx = x - q.x, dz = z - q.z;
  return { across: dx * c - dz * s, out: dx * s + dz * c };
}

const OUT = ['Out you go. It is the coming in that costs.', 'Mind how you go. There is nobody minding it out there.', 'Out is free. I have never understood why.'];
const IN = ['In, and quickly. I am not holding this for the view.', 'A penny for the hinges. In you go.', 'Late is a penny. Later is a penny too.'];

export const Gates = {
  /* A place in the world, in the plan of the town. */
  inPlan(node, x, z) {
    const a = node.obj.rotation.y, c = Math.cos(a), s = Math.sin(a), dx = x - node.obj.position.x, dz = z - node.obj.position.z;
    return [dx * c - dz * s, dx * s + dz * c];
  },

  runGates(dt) {
    const node = this.liftNode(), now = this.sky.day + this.sky.time, hour = this.sky.hour;
    const leapt = !(Math.abs(now - this._gateClock) < 0.01), was = this._gateHour;
    this._gateClock = now; this._gateHour = hour;
    if (!node || !node.obj.userData.gates) return;
    const shut = gatesShut(hour), p = this.p, [px, pz] = this.inPlan(node, p.x, p.z);
    if (!leapt && Math.hypot(px, pz) < 150) {
      const at = h => was < h && hour >= h;
      if (at(HOURS.down - 0.5)) this.ui.toast('THE GATES OF SEVEREN SHUT AT SUNDOWN');
      if (at(HOURS.down)) this.ui.toast('SUNDOWN  ·  THE GATES OF SEVEREN ARE SHUT');
      if (at(HOURS.up)) this.ui.toast('SUNRISE  ·  THE GATES OF SEVEREN ARE OPEN');
    }
    for (const q of node.obj.userData.gates) {
      const { across, out } = throughGate(q, px, pz), far = Math.hypot(across, out), snap = leapt || q.k === undefined || far > 110;
      if (q.k === undefined) q.k = [0, 0];
      /* Held for him until he is through, has gone away, or has thought better of it. */
      if (q.pass && ((q.pass.left -= dt) < 0 || far > 16 || !shut || (out + q.deep) * q.pass.way > q.wide / 2 + 0.6)) q.pass = null;
      q.leaves.forEach((leaf, i) => {
        const want = shut && !(q.pass && i === 0) ? 1 : 0, from = q.k[i];
        if (from === want && leaf.set) return;
        let k = snap ? want : from + clamp(want - from, -dt / SWING, dt / SWING);
        if (!snap && this.inTheSwing(node, q, leaf.side, k, want === 0)) k = from;
        if (far < 40 && !snap && from !== k && (from === 0 || from === 1)) this.audio.sfx('iron');
        if (k === from && leaf.set) return;
        q.k[i] = k; this.setLeaf(node, q, leaf, k);
        /* It opens inward, on whoever knocked from inside: he is moved back by it,
           or the gate he asked for would be waiting on him. */
        const b = node.boxes[leaf.box], at = [p.x, p.z];
        if (want === 0 && !snap && p.y < b.hi && pushFromBox(b, b.x, b.z, 0.42, at)) [p.x, p.z] = at;
      });
    }
  },

  /** Nobody is shut in a leaf: it waits for them. `opening`, it waits for all but him. */
  inTheSwing(node, q, side, k, opening) {
    const b = leafAt(q, side, k), base = node.obj.position.y + q.y;
    let met = false;
    this.eachBody(null, (x, z, r, box, who) => {
      if (met || !who || (opening && who === this.p) || (who.y ?? base) > base + q.high) return;
      const [a, c] = this.inPlan(node, x, z);
      met = offBox(b, a, c) < (box ? Math.max(box.hw, box.hd) : r) + 0.06;
    });
    return met;
  },

  /** The doors that keep hours: shut when the place is, and nothing seen of the
      inside. `shut` says whether a kind of place is. Whoever is in the way is moved
      by the leaf, as by any other door left standing open. */
  runDoors(dt, shut) {
    const now = this.sky.day + this.sky.time, leapt = !(Math.abs(now - this._doorClock) < 0.01), p = this.p;
    this._doorClock = now;
    for (const node of this.propNodes.values()) for (const q of node.obj.userData.hinged || []) {
      const want = shut(q.kind, this.sky.hour) ? 1 : 0, from = q.k ?? 0;
      if (from === want && q.set) continue;
      const [px, pz] = this.inPlan(node, p.x, p.z), far = Math.hypot(px - q.x, pz - q.z), snap = leapt || !q.set || far > 90;
      if (!snap && far < 25 && (from === 0 || from === 1)) this.audio.sfx('door');
      q.k = snap ? want : from + clamp(want - from, -dt / 1.1, dt / 1.1);
      this.layLeaf(node, q, q, doorAt(q, q.k), q.k);
    }
  },

  setLeaf(node, q, leaf, k) { this.layLeaf(node, q, leaf, leafAt(q, leaf.side, k), k); },
  layLeaf(node, q, leaf, a, k) {
    const o = node.obj, c = Math.cos(o.rotation.y), s = Math.sin(o.rotation.y), b = node.boxes[leaf.box];
    leaf.obj.rotation.y = a.rot;
    Object.assign(b, { x: o.position.x + a.x * c + a.z * s, z: o.position.z - a.x * s + a.z * c, hw: a.hw, hd: a.hd, rot: a.rot + o.rotation.y, lo: o.position.y + q.y - 1, hi: o.position.y + q.y + q.high });
    leaf.set = true;
    // the lens and an arrow ask for triangles, and only once it has come to rest
    leaf.hull = k === 0 || k === 1 ? new Hull(trianglesOf(leaf.obj, () => true)) : null;
  },
  /** What of a town's gates and doors the lens and an arrow can meet. */
  leafHulls(node) {
    const out = [];
    for (const q of node.obj.userData.gates || []) for (const l of q.leaves) if (l.hull) out.push(l.hull);
    for (const q of node.obj.userData.hinged || []) if (q.hull) out.push(q.hull);
    return out;
  },

  gateInteraction() {
    const node = this.liftNode(), p = this.p;
    if (!node || !node.obj.userData.gates || this.aboard || !p.grounded || !gatesShut(this.sky.hour)) return false;
    const [px, pz] = this.inPlan(node, p.x, p.z);
    for (const q of node.obj.userData.gates) {
      const { across, out } = throughGate(q, px, pz), mid = -q.deep;
      if (q.pass || Math.min(...q.k) < 1 || Math.abs(across) > q.wide / 2 + 0.6 || out < mid - 3 || out > q.deep + 3 || Math.abs(p.y - node.obj.position.y - q.y) > 3) continue;
      const inside = out < mid;
      this.ui.setPrompt(inside ? 'ASK TO BE LET OUT' : 'KNOCK  ·  THE GATE IS SHUT UNTIL SUNRISE', 'KeyE');
      if (this.input.hit('KeyE', 'Pad_a')) inside ? this.openLeaf(node, q, 1, OUT) : this.knock(node, q);
      return true;
    }
    return false;
  },

  openLeaf(node, q, way, lines) {
    q.pass = { way, left: PATIENCE };
    const [x, z] = this.inTown(node, q.x, q.z), off = f => Math.hypot(f.x - x, f.z - z);
    const f = this.townsfolk.filter(f => f.person === 'gateman' && !f.gone && off(f) < 14).sort((a, b) => off(a) - off(b))[0];
    if (f) this.ui.bark(f, lines[(Math.random() * lines.length) | 0], 4);
  },

  knock(node, q) {
    const price = Money.short(LATE, Money.VINT).toUpperCase();
    this.ui.choice('A GUARD ON THE GATE', 'Shut is shut, until the sun is up. For a penny I might find I had left it on the latch.\n\nOr there is the wall. It is dry on this side, and it costs nothing to sit under.', [
      { label: 'PAY HIM  ·  ' + price, run: () => {
        if (!this.paysFor(LATE, Money.VINT)) { this.audio.sfx('error'); this.ui.toast('NOT ENOUGH VINTISH COIN  ·  THE GATES OPEN AT SUNRISE'); return; }
        this.audio.sfx('talent'); this.openLeaf(node, q, -1, IN); this.save();
      } },
      { label: 'WAIT UNTIL SUNRISE', run: () => {
        if (this.enemies.some(e => this.contends(e) && Math.hypot(e.x - this.p.x, e.z - this.p.z) < 40)) { this.audio.sfx('error'); this.ui.toast('NOT WITH TROUBLE THIS CLOSE'); return; }
        this.sky.wakeAt(HOURS.up / 24);
        this.ui.flash('#000000', 0.9); this.ui.bigTitle('SUNRISE', 'THE GATES ARE OPEN'); this.save();
      } },
      { label: 'LEAVE IT', run: () => {} },
    ]);
  },
};
