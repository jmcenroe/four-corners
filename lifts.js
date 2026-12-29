/* ============================================================
   LIFTS — up and down the Sheer without the stairs

   `severen.js` builds the two of them and says where they stand; this is what
   they do. Each has one car, one keeper at the bottom and one at the top. A car
   goes to whichever end you are near, and goes about its business when nobody is.
   E and a coin takes you up in it: `this.aboard` is the ride, and while there
   is one it has hold of him, so nothing in `updatePlayer` does.

   The fares are the second book's as nearly as our coins allow: a penny up and
   a halfpenny down on the freight lift, a silver bit on the horses'. Every word
   anybody says about it is ours.
   ============================================================ */

import { setLift } from './severen.js';
import { poseEnemy, makeHorse, addOutline } from './actors.js';
import * as Money from './money.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = t => t * t * (3 - 2 * t);
const FLOOR = 0.13, STEP = 1.0;      // the boards of the car, and seconds to walk on or off
export const FARES = { freight: { up: 4, down: 2, name: 'THE FREIGHT LIFT' }, horse: { up: 20, down: 20, name: 'THE HORSE LIFT' } };

const ON = {
  freight: ['Hands inside the rail. The rock does not move over for you.', 'She hums a bit. She is meant to.', 'Stand by the crates and do not lean on the box.', 'Two men from the University built her. No, I do not know how either.'],
  horse: ['Mind the brass, it was done this morning.', 'Most of them turn their backs to the view. You may please yourself.', 'Twenty horses, and every one of them eats better than I do.', 'Hold the rail when it starts. Everybody thinks they need not.'],
};
/* What there is to see from the middle of it, which is what the ride is for. */
const HALFWAY = ['THREE GATES, AND A GUARD ON EVERY ONE', 'EVERY ROOF IN SEVEREN-LOW', 'THE ROAD, GOING BACK THE WAY YOU CAME', 'THE ROCK GOES BY, CLOSE ENOUGH TO TOUCH'];

export const Lifts = {
  /** The town with the lifts in it, while it is standing. */
  liftNode() {
    for (const node of this.propNodes.values()) if (node.obj.userData.lifts) return node;
    return null;
  },
  /* A place in the plan of the town, in the world. */
  inTown(node, x, z) {
    const a = node.obj.rotation.y, c = Math.cos(a), s = Math.sin(a), o = node.obj.position;
    return [o.x + x * c + z * s, o.z - x * s + z * c];
  },

  runLifts(dt) {
    const node = this.liftNode();
    if (!node) { if (this.aboard && this.aboard.q) this.aboard = null; return; }       // a ride on a cart is not ours
    const p = this.p, base = node.obj.position.y;
    for (const q of node.obj.userData.lifts) {
      if (q.k === undefined) { q.k = q.want = q.kind === 'horse' ? 1 : 0; q.idle = 0; q.v = 0; }
      const ends = [this.inTown(node, ...q.foot), this.inTown(node, ...q.head)], near = Math.min(...ends.map(e => Math.hypot(e[0] - p.x, e[1] - p.z)));
      if (near > 240 && !this.aboard) continue;
      const ride = this.aboard && this.aboard.q === q ? this.aboard : null;
      if (ride) q.want = ride.stage === 'off' || ride.stage === 'go' ? ride.to : ride.from;
      else if (near < 16) { q.want = p.y - base > (q.low + q.up) / 2 ? 1 : 0; q.idle = 0; }
      else if (q.k === q.want && (q.idle += dt) > 22) { q.idle = 0; q.want = 1 - q.want; }
      // it takes up the slack, and it slows before it gets there
      const far = (q.want - q.k) * (q.up - q.low), top = Math.min(q.speed, Math.sqrt(2 * 1.6 * Math.abs(far)) + 0.05);
      q.v += clamp(Math.sign(far) * top - q.v, -4 * dt, 1.6 * dt * (far < 0 ? 2.5 : 1));
      if (Math.sign(q.v) !== Math.sign(far)) q.v = Math.sign(far) * 0.05;
      const to = q.k + q.v * dt / (q.up - q.low);
      if (Math.abs(far) < 0.01 || (to - q.want) * (q.k - q.want) <= 0) { q.k = q.want; q.v = 0; } else q.k = to;
      setLift(q, q.k, q.v ? Math.sin(this.time * 1.7) * 0.006 * Math.abs(q.v) / 4 : 0);
      if (q.team) this.walkTeam(node, q, dt, near);
    }
    if (this.aboard && this.aboard.q) this.ride(node, dt);
  },

  /* A few of the twenty: the ones that fit on the walk. They go out as the car
     comes up, and are led back in as it goes down. */
  walkTeam(node, q, dt, near) {
    const t = q.team;
    if (!t.horses) {
      if (near > 90) return;
      t.horses = [];
      for (let i = 0; i < t.pairs * 2; i++) {
        const obj = makeHorse(i); addOutline(obj, 0.024); obj.traverse(o => { if (o.isMesh) o.castShadow = true; });
        obj.userData.noOutline = true;
        node.obj.add(obj); t.horses.push({ obj, phase: i * 1.7 });
      }
    }
    const out = t.near + (t.far - t.near) * q.k, going = Math.abs(q.v) / (q.up - q.low) * Math.abs(t.far - t.near), turn = q.v < -0.1 ? 1 : 0;
    t.face = (t.face ?? 0) + clamp(turn - (t.face ?? 0), -dt * 0.8, dt * 0.8);
    t.horses.forEach((h, i) => {
      const side = i & 1 ? 1 : -1, z = out - Math.floor(i / 2) * t.long, [wx, wz] = this.inTown(node, t.x + side * t.gap, z);
      h.obj.visible = near < 130;
      if (!h.obj.visible) return;
      h.obj.position.set(t.x + side * t.gap, this.standAt(wx, wz) - node.obj.position.y, z);
      h.obj.rotation.y = Math.PI + Math.PI * ease(t.face) * side;
      poseEnemy(h.obj, { t: this.time + i * 3, dt, speed: going, phase: h.phase, yaw: 0 });
    });
  },

  /** Asked every frame when nothing nearer has something to say. */
  liftInteraction() {
    const node = this.liftNode(), p = this.p;
    if (!node || this.aboard || !p.grounded) return false;
    for (const q of node.obj.userData.lifts) for (const end of [0, 1]) {
      const [x, z] = this.inTown(node, ...(end ? q.head : q.foot)), y = node.obj.position.y + (end ? q.up : q.low);
      if (Math.hypot(x - p.x, z - p.z) > 1.75 || Math.abs(p.y - y) > 2) continue;
      const fare = FARES[q.kind], n = end ? fare.down : fare.up, here = Math.abs(q.k - end) < 0.01;
      this.ui.setPrompt((here ? '' : 'IT IS COMING  ·  ') + (end ? 'DOWN' : 'UP') + ' BY ' + fare.name + '  ·  ' + Money.short(n, Money.VINT).toUpperCase(), 'KeyE');
      if (here && this.input.hit('KeyE', 'Pad_a')) {
        if (!this.paysFor(n, Money.VINT)) { this.audio.sfx('error'); this.ui.toast('NOT ENOUGH FOR THE LIFT  ·  THE STAIRS ARE FREE'); return true; }
        this.audio.sfx('talent');
        this.aboard = { q, from: end, to: 1 - end, stage: 'on', t: 0, sx: p.x, sz: p.z };
        this.liftSays(node, q, end, ON[q.kind]);
      }
      return true;
    }
    return false;
  },
  liftSays(node, q, end, lines) {
    const f = this.townsfolk.filter(f => f.lift === q.kind).sort((a, b) => Math.abs(a.y - this.p.y) - Math.abs(b.y - this.p.y))[0];
    if (f && Math.abs(f.y - this.p.y) < 6) this.ui.bark(f, lines[(Math.random() * lines.length) | 0], 4);
  },

  /* He walks on, holds on, and walks off at the other end. */
  ride(node, dt) {
    const p = this.p, r = this.aboard, q = r.q, base = node.obj.position.y, [cx, cz] = this.inTown(node, q.x, q.z + q.stand);
    if (this.state !== 'play') return;                                                                       // it waits: he has paid
    if (Math.hypot(p.x - cx, p.z - cz) > 14) { this.aboard = null; return; }                                 // he has been carried off somewhere else
    const wx = p.x, wz = p.z, walk = (ax, az, ay, bx, bz, by) => { const k = clamp(r.t / STEP, 0, 1); p.x = ax + (bx - ax) * k; p.z = az + (bz - az) * k; p.y = ay + (by - ay) * clamp(k * 3 - 0.8, 0, 1); p.yaw = Math.atan2(bx - ax, bz - az); return k === 1; };
    r.t += dt;
    if (r.stage === 'on') {
      if (walk(r.sx, r.sz, base + (r.from ? q.up : q.low), cx, cz, base + (r.from ? q.up : q.low) + FLOOR)) { r.stage = 'go'; r.t = 0; r.yaw = p.yaw; this.audio.sfx('iron'); }
    } else if (r.stage === 'go') {
      p.x = cx; p.z = cz; p.y = base + q.car.position.y + FLOOR;
      const face = node.obj.rotation.y;                                         // he turns to look out over the city
      p.yaw = r.yaw + Math.atan2(Math.sin(face - r.yaw), Math.cos(face - r.yaw)) * ease(clamp(r.t / 1.2, 0, 1));
      /* The view comes round behind him once, so what is in it is the city and not
         the rock. After that it is his own to turn. */
      if (r.t < 1.8) { const c = this.cam, off = Math.atan2(Math.sin(face + Math.PI - c.yaw), Math.cos(face + Math.PI - c.yaw)); c.yaw += off * (1 - Math.exp(-4 * dt)); }
      if (!r.said && q.k > 0.35 && q.k < 0.65) { r.said = true; this.ui.toast(HALFWAY[(Math.random() * HALFWAY.length) | 0]); }
      if (q.k === r.to) { r.stage = 'off'; r.t = 0; this.audio.sfx('iron'); [r.sx, r.sz] = this.inTown(node, ...(r.to ? q.head : q.foot)); }
    } else {
      const y = r.to ? q.up : q.low;
      if (walk(cx, cz, base + y + FLOOR, r.sx, r.sz, this.standAt(r.sx, r.sz, base + y))) this.aboard = null;
    }
    p.vx = dt > 0 ? (p.x - wx) / dt : 0; p.vz = dt > 0 ? (p.z - wz) / dt : 0; p.vy = 0;
    p.grounded = true; p.state = Math.hypot(p.vx, p.vz) > 0.4 ? 'run' : 'idle'; p.fallFrom = p.y; p.sprinting = false; p.lastGroundY = p.y;
  },
};
