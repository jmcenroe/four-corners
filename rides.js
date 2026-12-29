/* ============================================================
   RIDES — paying a cart or a coach to take him along the road

   The Great Stone Road has carters and coachmen on it already (`folk.js`).
   He hails one, it pulls up by him, and for a fare it takes him to any stop
   further on the way it is going. It is the same cart it was: it keeps its
   side, falls in behind whatever is slower, and stops for anybody in the way.

   `this.aboard` with a `tr` in it is a ride, as with a `q` it is a lift. While
   there is one it has hold of him, and he is put on the seat after the traffic
   has moved, or he would be a frame behind the bench he is sitting on.

   The fares, and that nobody sleeps on a cart, are this project's own.
   ============================================================ */

import { TOWNS, ROADS, ROAD_LENGTH, BRIDGE, roadProject, roadPointAt } from './world.js';
import { NEAR_END, FAR_END, along, travelled } from './folk.js';
import { inCoin, said } from './trade.js';
import { less } from './haggle.js';
import * as Money from './money.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = t => t * t * (3 - 2 * t);
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

/* Drabs a kilometre, and the least anybody stops for. */
export const FARE = { cart: { km: 11, least: 4 }, coach: { km: 20, least: 8 } };
/* His seat, beside the driver, in the vehicle's own metres: how far over each
   of them sits, how far forward, and how high his hips are. */
export const SEAT = { cart: { x: 0.33, z: 0.70, hip: 1.30 }, coach: { x: 0.34, z: 1.40, hip: 1.64 } };
const CLIMB = 0.9, STAND = 14;           // seconds to get up or down, and how long one waits for him
const REACH = 9;                         // how far off the road he can be heard

/* Where one will put him down: as near as the road goes to each town. Tarbean's
   is the end of its lane. Nobody stops on the bridge, or in the turn at an end. */
const LANE = ROADS[1].line[ROADS[1].line.length - 1];
export const STOPS = ['IMRE', 'TARBEAN', 'ATUR', 'LEVINSHIR', 'NEWARRE', 'SEVEREN', 'HAERT'].map(name => {
  const t = TOWNS.find(q => q.name === name), at = name === 'TARBEAN' ? roadProject(...LANE).s : roadProject(t.x, t.z).s;
  const s = clamp(at, BRIDGE.s + BRIDGE.half + 40, ROAD_LENGTH - 40), p = roadPointAt(s);
  return { name, s, walk: Math.hypot(t.x - p.x, t.z - p.z), x: t.x, z: t.z };
}).sort((a, b) => a.s - b.s);

const wagonOf = tr => tr.parts.find(q => q.wheels && !q.gone), driverOf = tr => tr.parts.find(q => (q.person === 'farmer' || q.person === 'driver') && !q.gone);
const kindOf = tr => wagonOf(tr).obj.userData.coach ? 'coach' : 'cart';
/** Is there room for this party to stand, that far along its way? */
export function standsClear(tr, on) {
  const s = along(tr.dir, on);
  return on + tr.aft > NEAR_END + 12 && on + tr.fore < FAR_END - 10 && Math.abs(s - BRIDGE.s) > BRIDGE.half + tr.fore + 6;
}
/** The stops still ahead of it, nearest first. */
export const stopsAhead = tr => STOPS.filter(q => along(tr.dir, q.s) - travelled(tr) > 60).sort((a, b) => (a.s - b.s) * tr.dir);
/** What it asks, in drabs. */
export function fareFor(kind, metres, night) {
  const { km, least } = FARE[kind];
  return Math.max(least, Math.round(km * metres / 1000)) * (night ? 1.35 : 1);
}

export const Rides = {
  /** A cart or a coach that could stop for him, coming up or only just past. */
  hailable() {
    const p = this.p, at = roadProject(p.x, p.z);
    if (at.dist > REACH) return null;
    let best = null, bd = Infinity;
    for (const tr of this.travellers) {
      if (tr.foot || tr.spook > 0 || tr.stopAt != null || !wagonOf(tr) || !driverOf(tr)) continue;
      const on = travelled(tr), d = along(tr.dir, at.s) - on, stop = Math.max(on + d, on + 4);
      if (d < -5 || d > 42 || Math.abs(d) > bd || !standsClear(tr, stop) || !stopsAhead(tr).length) continue;
      const w = wagonOf(tr), dx = w.wx - p.x, dz = w.wz - p.z;
      if (dx * Math.sin(this.cam.yaw) + dz * Math.cos(this.cam.yaw) > 2) continue;        // the view looks along minus this
      best = { tr, stop }; bd = Math.abs(d);
    }
    return best;
  },

  /** Asked every frame, before the people near him. True if it had something to say. */
  rideInteraction() {
    // asking whether E is down uses the press up, so it is only asked once there is something here to do with it
    const r = this.aboard, use = () => this.input.hit('KeyE', 'Pad_a');
    if (r && r.tr) {
      if (r.stage !== 'go') return true;
      const left = r.tr.stopAt - travelled(r.tr);
      this.ui.setPrompt('TO ' + r.stop.name + '  ·  ' + Math.max(0, Math.round(left / 10) * 10) + ' M', 'KeyE');
      if (use()) this.onTheWay();
      return true;
    }
    if (r || !this.p.grounded || this.nearestPerson(2.9)) return false;
    const got = this.hailable();
    if (!got) return false;
    this.ui.setPrompt('HAIL THE ' + kindOf(got.tr).toUpperCase(), 'KeyE');
    if (use()) {
      got.tr.stopAt = got.stop; got.tr.waits = STAND;
      this.audio.sfx('text');
      this.ui.bark(driverOf(got.tr), ['Whoa. Whoa, there.', 'Hold up, hold up. Somebody wants us.', 'Whoa! Mind the wheels.'][(Math.random() * 3) | 0]);
    }
    return true;
  },

  /** Speaking to whoever drives. False if this is not somebody who can take him. */
  askRide(rec) {
    const tr = rec.host;
    if (!tr || tr.foot || !wagonOf(tr) || rec !== driverOf(tr) || this.aboard) return false;
    if (tr.stopAt == null) {                              // caught as it went by
      const stop = travelled(tr) + 3.5;
      if (!standsClear(tr, stop)) return false;
      tr.stopAt = stop;
    }
    const stops = stopsAhead(tr);
    if (!stops.length) return false;
    tr.waits = STAND;
    const kind = kindOf(tr), coin = this.coinage, deal = this.dealOf(rec);
    const fare = q => inCoin(fareFor(kind, along(tr.dir, q.s) - travelled(tr), this.sky.isNight), coin, true);
    this.audio.sfx('text');
    const opts = stops.map(q => ({ label: q.name + '  ·  ' + Money.short(less(fare(q), deal.off), coin), run: () => this.askFare(rec, q, fare(q)) }));
    opts.push({ label: 'JUST TALKING', run: () => this.ui.speech(rec, this.folkName(rec), this.pickLine(rec, 'talk'), this.folkNote(rec)) });
    opts.push({ label: 'NOTHING, DRIVE ON', run: () => { tr.waits = 1; } });
    this.ui.choice(this.folkName(rec), (kind === 'coach'
      ? 'There is room up here by me. It is dearer than a cart, and you can sleep if you like. I will wake you.'
      : 'You can sit up here if you do not mind turnips. Nobody sleeps on a cart, so you will see the road.')
      + (this.sky.isNight ? ' It costs more after dark.' : '') + '\n\nWhere do you want to be? You are carrying ' + Money.carrying(this.f.purse, coin) + '.', opts);
    return true;
  },

  askFare(rec, stop, asked) {
    const tr = rec.host, coin = this.coinage, deal = this.dealOf(rec), price = less(asked, deal.off), who = this.folkName(rec);
    const walk = stop.walk < 130 ? 'The road goes right past it.' : `The road does not go to it. You will have about ${Math.round(stop.walk / 50) * 50} metres to walk.`;
    const opts = [{ label: 'PAY  ·  ' + Money.short(price, coin), run: () => {
      if (!this.paysFor(price, coin)) { this.audio.sfx('error'); this.ui.speech(rec, who, 'I feed two of us on this, and one of us is a horse. Come back with the coin.', this.folkNote(rec)); return; }
      this.audio.sfx('talent');
      this.climbUp(tr, stop);
      this.save();
    } }];
    if (this.canHaggle(deal, asked)) opts.push({ label: 'HAGGLE', run: () => this.haggle({ who, deal, price: asked, coin, back: () => this.askFare(rec, stop, asked) }) });
    opts.push({ label: 'SOMEWHERE ELSE', run: () => { if (!this.askRide(rec)) tr.waits = 1; } });
    tr.waits = STAND;
    this.ui.choice(who, `${said(stop.name)} is ${Math.round((along(tr.dir, stop.s) - travelled(tr)) / 50) * 50} metres on. ${walk}\n\nThat is ${Money.long(price, coin)}${deal.off ? ', as we agreed' : ''}.`, opts);
  },

  climbUp(tr, stop) {
    const p = this.p;
    this.cancelSwing(); this.lockTarget = null;
    p.drawn = false; p.aim = p.bowDraw = 0; p.sprinting = false;
    tr.waits = Infinity;
    this.aboard = { tr, stop, stage: 'on', t: 0, sx: p.x, sy: p.y, sz: p.z, hearts: this.f.hearts };
  },

  /** What he can do about it while it is going. */
  onTheWay() {
    const r = this.aboard, tr = r.tr, coach = kindOf(tr) === 'coach', left = r.tr.stopAt - travelled(tr);
    const opts = [];
    if (coach && left > 60) opts.push({ label: 'SLEEP UNTIL ' + r.stop.name, run: () => this.sleepOnTheWay() });
    opts.push({ label: 'GET DOWN HERE', run: () => {
      const on = travelled(tr) + 5;
      if (!standsClear(tr, on)) { this.ui.toast('NOBODY STOPS ON THE BRIDGE'); return; }
      tr.stopAt = Math.min(tr.stopAt, on); r.early = true;
    } });
    opts.push({ label: 'STAY WHERE YOU ARE', run: () => {} });
    this.ui.choice(this.folkName(driverOf(tr)), `${said(r.stop.name)} is ${Math.max(0, Math.round(left / 10) * 10)} metres on.`, opts);
  },

  /** The rest of the way with his eyes shut. The hours it takes still pass. */
  sleepOnTheWay() {
    const r = this.aboard, tr = r.tr, p = this.p;
    if (this.enemies.some(e => this.contends(e) && Math.hypot(e.x - p.x, e.z - p.z) < 40)) { this.ui.toast('NOT WITH THAT SO CLOSE'); return; }
    const secs = Math.max(0, tr.stopAt - travelled(tr)) / tr.speed;
    this.sky.time += secs / this.sky.dayLength;
    while (this.sky.time >= 1) { this.sky.time -= 1; this.sky.day++; }
    this.f.playtime += secs;
    // nobody else on the road has been asleep, and they are not where they were
    for (const o of this.travellers) if (o !== tr) for (const part of o.parts) this.clearAway(part.obj);
    this.travellers.length = 0; this.travellers.push(tr);
    tr.s = along(tr.dir, tr.stopAt); tr.pace = 0;
    const at = this.placeOf(tr);
    this.terrain.prime(at.x, at.z);
    p.x = at.x; p.z = at.z;
    this.ui.flash('#000000', 0.95);
  },

  /** He gets down: at once, wherever it is, or when it has stopped. */
  climbDown() {
    const r = this.aboard, p = this.p, tr = r.tr, at = this.placeOf(tr, 0, tr.dir * (tr.wide + 1.0)), spot = [at.x, at.z];
    if (!this.pushOutOfSolids(at.x, at.z, 0.42, spot)) [spot[0], spot[1]] = this.standingGround(at.x, at.z);
    Object.assign(r, { stage: 'off', t: 0, sx: p.x, sy: p.y, sz: p.z, tx: spot[0], tz: spot[1] });
  },

  /** After the traffic has moved. `finishPlayerFrame` is his whole frame. */
  runRide(dt) {
    const r = this.aboard, p = this.p;
    if (!r || !r.tr) return;
    const tr = r.tr, w = wagonOf(tr), him = driverOf(tr), lost = !w || !him || !this.travellers.includes(tr);
    r.t += dt;
    p.vx = p.vy = p.vz = 0; p.speed = 0; p.grounded = true;
    if (r.stage === 'off') {
      const k = clamp(r.t / CLIMB, 0, 1), ty = this.standAt(r.tx, r.tz, r.sy);
      p.x = r.sx + (r.tx - r.sx) * ease(k); p.z = r.sz + (r.tz - r.sz) * ease(k);
      p.y = r.sy + (ty - r.sy) * k * k + Math.sin(k * Math.PI) * 0.15;
      p.state = 'idle';
      if (k === 1) {
        p.y = ty; this.aboard = null;
        if (tr.waits === Infinity) tr.waits = 2;
        this.save();
      }
    } else if (lost) {
      this.climbDown();
    } else {
      const o = w.obj, seat = SEAT[kindOf(tr)], u = this.player.userData;
      if (him.rides) him.obj.position.x = damp(him.obj.position.x, -seat.x, 5, dt);      // he moves over
      const at = this._seat || (this._seat = this.player.position.clone());
      o.updateMatrixWorld(true);
      at.set(seat.x, seat.hip, seat.z).applyMatrix4(o.matrixWorld);
      at.y -= u.hips ? u.hips.position.y : 0.95;
      const turn = Math.atan2(Math.sin(w.heading - p.yaw), Math.cos(w.heading - p.yaw));
      if (r.stage === 'on') {
        const k = clamp(r.t / CLIMB, 0, 1);
        p.x = r.sx + (at.x - r.sx) * ease(k); p.z = r.sz + (at.z - r.sz) * ease(k);
        p.y = r.sy + (at.y - r.sy) * ease(clamp(k * 1.5, 0, 1)) + Math.sin(k * Math.PI) * 0.12;
        p.yaw += turn * (1 - Math.exp(-7 * dt));
        p.state = k > 0.6 ? 'seat' : 'idle';
        if (k === 1) { r.stage = 'go'; r.t = 0; tr.stopAt = along(tr.dir, r.stop.s); }
      } else {
        p.x = at.x; p.y = at.y; p.z = at.z; p.yaw = w.heading; p.state = 'seat';
        // the view comes round behind them once, and after that it is his own to turn
        if (r.t < 1.6) { const c = this.cam, off = w.heading + Math.PI - c.yaw; c.yaw += Math.atan2(Math.sin(off), Math.cos(off)) * (1 - Math.exp(-4 * dt)); }
        const hurt = this.f.hearts < r.hearts && Math.abs(tr.s - BRIDGE.s) > BRIDGE.half + 8;
        if (hurt) { this.ui.toast('YOU JUMP DOWN'); this.climbDown(); }
        else if (tr.stopAt == null || travelled(tr) >= tr.stopAt - 0.3) {
          if (!r.early) {
            const { name, x, z, walk } = r.stop;
            this.ui.bigTitle(name, walk < 130 ? 'THE END OF YOUR RIDE' : Math.round(walk / 50) * 50 + ' M ' + this.compass(x - p.x, z - p.z) + ', ON FOOT');
          }
          this.climbDown();
        }
      }
    }
    p.fallFrom = p.lastGroundY = p.y;
    this.finishPlayerFrame(dt, p.y, false);
  },
};
