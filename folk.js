/* ============================================================
   FOLK — the people on the road and in the towns

   Who is about, where they walk, what you get when you speak to one, bump
   into one or raise a hand to one, and the small things that happen in a town
   while you are in it. `game.js` takes `Folk` on as methods of its own.
   What they say is in `words.js`; who is indoors is `indoors.js`.
   ============================================================ */

import {
  WORLD, TREBON, HAERT, LEVINSHIR, LIGHTNING, TOWNS, POI, ROAD_LENGTH, heightAt, slopeAt, roadProject, roadPointAt, bridgeGrade, bridgeSlope, BRIDGE, onCampus, docksDist,
} from './world.js';
import {
  poseEnemy, addOutline, makeTraveller, makeAdem, makeAdemPlain, makeNoble, makeBast, makeGuard, makeDocker, makeSweetEater, makeHouseholder, makeStudent, makeScholar, makeChild, makeHorse, makeCart, makeCoach,
} from './actors.js';
import { makeBurst, makeSmoke } from './props.js';
import { tickDocks, DERRICK } from './docks.js';
import { gradeMul, TRAFFIC } from './bounds.js';
import { FARES } from './lifts.js';
import { SIGNS_FOR_BAST } from './goals.js';
import { fearAt } from './fears.js';
import { isEater } from './eaters.js';
import { NAMED, NAMED_BY_KEY, SHOPS, FOLK_LINES, BUMP_LINES, KEEP_OFF, FEAR_LINES } from './words.js';
import { MASTERS_DOORS, mastersOut } from './masters.js';
import * as Money from './money.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;
const going = kind => TRAFFIC[kind][0] + Math.random() * TRAFFIC[kind][1];
const KERB = 2.7;          // clear of the widest coach, where people stand to let it by
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const TELLS = new Set(['traveller', 'farmer', 'driver', 'trouper', 'townsfolk', 'tinker', 'student']);      // who will say to keep off a place

/* ---------------- the ends of the road ----------------
   Traffic goes round at either end and comes back on the other side. They
   used to stand there until nobody was looking, and whoever came next stood
   behind them: six carts in a row outside the University, not moving.
   A party measures its way from the end it is coming from, whichever that
   is, and the turn is more of the same way: out to its own side a little,
   right round, and in again, no tighter than a coach can follow a pair. */
export const NEAR_END = 14;
export const FAR_END = ROAD_LENGTH - 14;
const TURN = 4.5;
export const along = (dir, on) => dir > 0 ? on : ROAD_LENGTH - on;       // and the same sum back again
export const travelled = tr => along(tr.dir, tr.s);
function turnOf(tr) {
  const keep = tr.lane * tr.dir, swing = Math.acos(Math.min(1, (keep + TURN) / (2 * TURN)));
  return { keep, swing, first: swing * TURN, out: 2 * TURN * Math.sin(swing), long: (Math.PI + 4 * swing) * TURN };
}

/* A cart and its horse swing wide going in, over the ground that whoever is
   coming out swings back across. So they stop short of there (`MOUTH` is how
   far in a nose may go) until nobody is on the way out and there is room to go
   straight through. Riders and people on foot are narrow enough to go in. */
const MOUTH = 4;
function mouthTaken(b, a) {
  const nose = travelled(b) + b.fore - FAR_END, tail = travelled(b) + b.aft;
  if (b.foot && a.wide < 0.95) return false;                   // a farm cart has room beside a walker
  if (b.dir !== a.dir) return tail < NEAR_END + (b.foot ? 0.5 : 2);       // out, and only just
  return nose > (b.foot ? 27 : 24) || (nose > MOUTH && tail - FAR_END < 9);
}
/* Somebody has hailed it, or is being put down (`rides.js`). `stopAt` is how
   far along its way it pulls up, and `waits` how long it stands there. */
function pullUp(tr, dt) {
  if (tr.stopAt == null) return 1;
  const left = tr.stopAt - travelled(tr);
  if (left > 0.25) return clamp(Math.sqrt(4.4 * left) / tr.speed, 0.08, 1);
  if ((tr.waits -= dt) <= 0) tr.stopAt = null;
  return 0;
}
/** How far it is from whoever is in front to where there is no kerb to stand
    on: the bridge, or the turn at the end. Nothing or less if they are there. */
function kerbLeft(t) {
  const on = travelled(t) + t.fore, bridge = along(t.dir, BRIDGE.s) - BRIDGE.half;
  if (bridgeGrade(t.s)) return 0;
  return (travelled(t) < bridge ? bridge : FAR_END) - on;
}

/* ---------------- the people on the road ----------------
   Travellers and townsfolk are not scenery. You can walk into them, you
   can speak to them, and — because a world where the only thing you can
   swing at is a monster is not a world — you can raise a hand against
   them, which is its own kind of answer. */
const FOLK = (role = 'traveller') => ({
  person: role, hp: role === 'adem' || role === 'ademhome' || role === 'haertfolk' ? 34 : 12, bulk: 0.46,
});
const BEAST = () => ({ beast: true, hp: 20, bulk: 0.95, box: [0.34, -1.0, 1.25] });

/* Who is actually on the Great Stone Road: mostly people going about
   their business, and now and then somebody worth stopping for. */
const ROAD_ROLES = ['traveller', 'traveller', 'traveller', 'traveller',
  'student', 'trouper', 'tinker', 'adem'];
const TOWN_ROLES = ['townsfolk', 'townsfolk', 'townsfolk', 'townsfolk',
  'townsfolk', 'student', 'trouper', 'tinker', 'changer'];
/* Imre lives by its players, so a third of the people in it are carrying
   something to play. */
const CROWDS = { IMRE: ['imrefolk', 'imrefolk', 'imrefolk', 'imrefolk', 'musician', 'musician', 'musician', 'student', 'changer'],
  // a place for the sciences: whoever plays on this side of the river does it in an inn
  'THE UNIVERSITY': ['student', 'student', 'student', 'student', 'student', 'collegefolk', 'collegefolk', 'collegefolk', 'tinker'],
  // down on the quay, and a few of them up in the town
  DOCKS: ['docker', 'docker', 'docker', 'docker', 'docker', 'docker', 'townsfolk', 'changer', 'tinker'],
  TARBEAN: ['townsfolk', 'townsfolk', 'townsfolk', 'townsfolk', 'townsfolk', 'docker', 'docker', 'student', 'trouper', 'tinker', 'changer'],
  // everybody's business at the bottom, and the few it is all for at the top
  SEVEREN: ['severenfolk', 'severenfolk', 'severenfolk', 'severenfolk', 'severenfolk', 'severenfolk', 'musician', 'tinker', 'changer'],
  'SEVEREN-HIGH': ['courtier', 'courtier', 'courtier', 'courtier', 'servant', 'servant', 'servant'],
  // nobody comes to Trebon who does not live there, bar a tinker
  TREBON: ['trebonfolk', 'trebonfolk', 'trebonfolk', 'miner', 'miner', 'miner', 'tinker'],
  LEVINSHIR: ['levinfolk', 'levinfolk', 'levinfolk', 'levinfolk', 'levinfolk', 'tinker'],
  // two in three at home in grey, and the rest back from being paid
  HAERT: ['haertfolk', 'haertfolk', 'ademhome'] };
const PLAIN = new Set(['TREBON', 'LEVINSHIR', 'HAERT']);      // nobody dresses up here
/* Who stands where on the quay, and what the gang on the rope call out. */
const PORT_POSTS = { haul: 'docker', bosun: 'foreman', tally: 'tally', fishwife: 'fishwife', skipper: 'shipmaster' };
/* And who has a post in Severen. */
const SEVEREN_POSTS = { freightLow: 'liftman', freightHigh: 'liftman', horseLow: 'groom', horseHigh: 'groom', gateman: 'gateman', maersman: 'maersman' };
const HEAVES = ['And up!', 'Heave, and hold her!', 'All together, now!', 'Up she comes!', 'Lean on it!'];
const roleFrom = t => t[(Math.random() * t.length) | 0];

/* Health that has had a NaN taken off it is never `<= 0` again, so one blow
   with no number in it makes its target immortal. Such a blow is refused. */
export const soundBlow = n => Number.isFinite(n) || (console.error('a blow with no number in it', n), false);

export const Folk = {
  /* ---------------- people on the road ----------------
     The road exists to connect places, so somebody has to be using it.
     Travellers are placed by distance along the road rather than in the
     world, which keeps them on the paving however it bends, and they are
     only kept alive in the stretch the player can actually see. */
  updateTravellers(dt) {
    if (this.mode === 'delve') return;
    const p = this.p;
    const near = roadProject(p.x, p.z);
    const live = this.travellers;

    for (let i = live.length - 1; i >= 0; i--) {
      const tr = live[i];
      if (Math.abs(tr.s - near.s) > 340 || near.dist > 460) {
        for (const part of tr.parts) this.clearAway(part.obj);
        live.splice(i, 1);
      }
    }

    if (near.dist < 400) {
      while (live.length < 6) {
        const ahead = Math.random() < 0.5 ? 1 : -1;
        const s = near.s + ahead * (80 + Math.random() * 210);
        if (s < 14 || s > ROAD_LENGTH - 14) break;
        // asked before they are built: the longest party, facing either way, and a stride
        if (live.some(b => this.roadGap({ s, dir: 1, fore: 6, aft: -6 }, b) < 3)) break;
        const party = this.makeRoadParty(s);
        if (!party) break;
        live.push(party);
      }
    }

    /* Whoever is behind on the same side falls in behind, at the pace of
       the one in front, and never closer than a stride. The two sides of
       the road have room for each other, so nobody has to swerve. Only
       people on foot give way: they hear horses, step over to the kerb and
       are passed, or every cart on the road would go at a walk. There is no
       kerb to step to on the bridge. */
    for (const b of live) {
      if (!b.foot) continue;
      /* The turn is drawn from the line they come into it on, and the bridge has
         no kerb, so they are back on their own before either: near it only a
         team already beside them counts. */
      if (travelled(b) + b.fore > FAR_END) continue;
      const left = kerbLeft(b);
      const heard = (left > 12 || b.aside === 1) && live.some(a => !a.foot && a.dir === b.dir
        && (b.s - a.s) * a.dir > -8 && this.roadGap(a, b) < (left > 12 ? 26 : 2));
      b.aside = clamp((b.aside || 0) + (heard ? dt : -dt) / 1.4, 0, 1);
      b.lane = lerp(b.keeps, b.dir * (KERB + b.wide), b.aside);
    }
    for (const a of live) {
      // and people still over at the kerb wait there for the turn, or the bridge
      a.hold = a.aside > 0 ? clamp((kerbLeft(a) - 1) / 6, 0, 1) : 1;
      const nose = travelled(a) + a.fore - FAR_END;
      for (const b of live) {
        if (a === b) continue;
        // past people standing aside, on the straight: in the turn their ways cross
        if (!a.foot && b.aside === 1 && a.dir === b.dir && travelled(b) + b.fore < FAR_END) continue;
        if (a.fore > 2 && nose < MOUTH && nose > -8 && mouthTaken(b, a)) a.hold = Math.min(a.hold, clamp((MOUTH - nose) / 6, 0, 1));
        const gap = this.roomBehind(a, b);
        const least = nose > 0 ? 2 : 1.2;   // and in the turn a long one cuts the corner
        const room = a.foot ? 7 : 12;       // horses want longer to pull up in
        if (gap < room) a.hold = Math.min(a.hold, clamp((gap - least) / (room - least), 0, 1));
      }
      a.hold = Math.min(a.hold, pullUp(a, dt));
    }

    for (const tr of live) {
      const ahead = {}, folk = this.inTheWay(tr, ahead);
      if (folk) { tr.hold = Math.min(tr.hold, tr.foot ? 0 : clamp((ahead.by - 2.4) / 6, 0, 1)); if (folk.target && !folk.fixed) { folk.wait = 0; folk.speed = Math.max(folk.speed, 1.6); } }
      // frightened parties put their heads down and make distance
      if (tr.spook > 0) tr.spook -= dt;
      /* Even a graded road has grades on it, and a loaded cart feels
         them. The whole party takes the pace of the line it is on. */
      const here = this.placeOf(tr);
      // on the bridge it is the paving that counts, not the bed of the river
      const up = bridgeGrade(tr.s);
      const sl = up ? bridgeSlope(tr.s) : slopeAt(here.x, here.z, 1.2);
      const grade = gradeMul(sl, here.dx, here.dz, tr.load || 1);
      // nobody takes the turn at a trot: they slow for it, and gather way after it
      const clear = Math.max(0, Math.min(FAR_END - travelled(tr) - tr.fore, travelled(tr) + tr.aft - NEAR_END));
      const want = Math.min(tr.speed * (tr.spook > 0 ? (tr.foot ? 2.1 : 1.5) : 1), 2.4 + clear * 0.35) * tr.hold * grade;
      // horses gather way by degrees after any stop, rather than starting at a canter
      const pace = tr.pace = tr.foot || tr.pace === undefined ? want : Math.min(want, tr.pace + 3.5 * dt);
      // what the road is doing underfoot, for the pitch below
      tr.pitch = Math.atan(up ? up * tr.dir : -(here.dx * sl.nx + here.dz * sl.nz) / (sl.ny || 1));
      tr.s += tr.dir * pace * dt;
      // round the end and all of them clear of the turn: now they are going the other way
      const over = travelled(tr) - FAR_END - turnOf(tr).long;
      if (over + tr.aft > 0) {
        tr.dir *= -1; tr.lane *= -1; tr.keeps *= -1; tr.s = tr.dir > 0 ? NEAR_END + over : FAR_END - over;
        for (const part of tr.parts) if (part.lat) part.lat *= -1;
      }
      tr.phase += pace * dt * 2.6;

      for (const part of tr.parts) {
        if (part.gone) continue;
        if (part.rides) {
          // carried by whatever it sits on, so only the pose is ours
          poseEnemy(part.obj, {
            t: this.time, dt, phase: tr.phase, speed: 0, seat: true,
            yaw: 0, attack: 0, alert: false, squash: 0,
          });
          this.seatPose(part, tr);
          // close enough for a shoulder or a blade: the saddle is never
          // more than a stride from the animal carrying it
          const par = part.obj.parent;
          if (par) { part.wx = par.position.x; part.wz = par.position.z; }
          continue;
        }
        // every member is placed by its own offset along the road, so a
        // team stays in front of the shafts however the road bends
        const pt = this.placeOf(tr, part.offs, part.lat);
        // what is drawn points at what draws it
        const to = part.reach ? this.placeOf(tr, part.offs + part.reach, part.lat) : null;
        // a shoulder knocks them off their line, and they drift back
        const x = pt.x + (part.shoveX || 0);
        const z = pt.z + (part.shoveZ || 0);
        const y = this.standAt(x, z);
        part.obj.position.set(x, y + (part.lift || 0), z);
        const heading = part.look > 0 && part.person
          ? Math.atan2(p.x - x, p.z - z)          // turned to see who that was
          : to ? Math.atan2(to.x - pt.x, to.z - pt.z) : Math.atan2(pt.dx, pt.dz);
        /* People stay upright; a horse or a vehicle noses up the rise
           and down the fall, or a cart on a grade has one axle buried
           and the other in the air. */
        if (part.person) {
          part.obj.rotation.y = heading;
        } else {
          part.obj.rotation.order = 'YXZ';
          part.obj.rotation.set(-tr.pitch, heading, 0);
        }
        part.wx = x; part.wz = z; part.heading = heading;

        if (part.wheels) {
          for (const w of part.wheels) {
            const spin = w.userData.spin || w;
            // the party already faces the way it goes, so a wheel only ever rolls forward
            spin.rotation.z += (pace * dt) / (w.userData.r || 0.5);
          }
        } else if (part.pose) {
          poseEnemy(part.obj, {
            t: this.time, dt, phase: tr.phase + (part.phase || 0),
            speed: part.mounted ? 0 : pace, seat: part.mounted,
            yaw: 0, attack: 0, alert: false, squash: 0,
          });
          if (part.mounted) this.seatPose(part, tr);
        }
      }
    }
  },

  /** Clear road between two parties, end to end. Under nothing if they
      are alongside each other. */
  roadGap(a, b) {
    const span = t => t.dir > 0 ? [t.s + t.aft, t.s + t.fore] : [t.s - t.fore, t.s - t.aft];
    const [a0, a1] = span(a), [b0, b1] = span(b);
    return Math.max(b0 - a1, a0 - b1);
  },

  /** Clear road from the front of `a` to the back of `b`, the way `a` is
      going, and on round the turn if that is where it leads. Side by side,
      whoever's nose is in front goes first. */
  roomBehind(a, b) {
    const on = travelled(b) + (a.dir === b.dir ? 0 : FAR_END + turnOf(a).long - NEAR_END), nose = travelled(a) + a.fore;
    return on + b.fore > nose ? on + b.aft - nose : Infinity;
  },

  /** Where somebody in a party is who goes `offs` in front of the middle of it
      and `lat` to the side, and which way that part of it is heading. */
  placeOf(tr, offs = 0, lat = 0) {
    const { sin, cos } = Math, on = travelled(tr) + offs - FAR_END, side = tr.dir * (tr.lane + lat);
    const turn = on > 0 ? turnOf(tr) : null, back = turn && on > turn.long;
    const pt = roadPointAt(turn && !back ? along(tr.dir, FAR_END) : along(tr.dir, FAR_END + (back ? turn.long - on : on)));
    const fx = pt.dx * tr.dir, fz = pt.dz * tr.dir;             // forward, the way they came
    let f = 0, u = side, h = 0;                                 // forward and out to their own side; h turns toward it
    if (back) { u = -side; h = Math.PI; }
    else if (turn) {
      const { swing, first, long, keep, out } = turn, wide = side - keep;
      if (on < first) { h = on / TURN; f = TURN * sin(h); u = keep + TURN * (1 - cos(h)); }
      else if (on > long - first) { const a = (long - on) / TURN; h = Math.PI - a; f = TURN * sin(a); u = -keep - TURN * (1 - cos(a)); }
      else { h = swing - (on - first) / TURN; f = out - TURN * sin(h); u = TURN * cos(h); }
      f -= wide * sin(h); u += wide * cos(h);
    }
    const c = cos(h), s = sin(h);
    return { x: pt.x + fx * f - fz * u, z: pt.z + fz * f + fx * u, dx: fx * c - fz * s, dz: fz * c + fx * s };
  },

  /** Is anybody standing in the road in front of them? They pull up, rather
      than push him along it or go through him. Says who, and in `out` how far
      off: horses look further ahead, being quicker and slower to stop, but
      not in the turn, where straight ahead is not where they are going. */
  inTheWay(tr, out = {}) {
    const far = tr.foot || travelled(tr) + tr.fore > FAR_END ? 2.4 : 8.4;
    const { x, z, dx: fx, dz: fz } = this.placeOf(tr, tr.fore);
    const by = (px, pz) => {
      const dx = px - x, dz = pz - z, ahead = dx * fx + dz * fz;
      out.by = ahead;
      return ahead > -0.6 && ahead < far && Math.abs(dx * fz - dz * fx) < tr.wide + 0.5;
    };
    const p = this.p;
    if (by(p.x, p.z)) return p;
    for (const f of this.townsfolk) if (!f.gone && by(f.x, f.z)) return f;
    for (const e of this.enemies) if (e.alive && by(e.x, e.z)) return e;
    return null;
  },

  /* ---------------- people in the towns ----------------
     Townsfolk are not going anywhere in particular: they cross the
     square, stop at a stall or the well for a while, then pick
     somewhere else. That loitering is what separates a lived-in town
     from a set of empty buildings. */
  updateTownsfolk(dt) {
    if (this.mode === 'delve') return;
    const p = this.p;
    let town = null, best = Infinity;
    for (const t of TOWNS) {
      const d = Math.hypot(t.x - p.x, t.z - p.z);
      if (d < best) { best = d; town = t; }
    }
    const live = this.townsfolk;

    /* The crowd belongs to one town. Walking out of range clears it,
       and so does arriving somewhere else — without the second test a
       town's shopkeepers and named people follow you down the road,
       because every one of them is `fixed` and never walks home. */
    if (best > town.r + 150) town = null;
    const here = town ? town.name : null;
    if (this._folkTown !== here) {
      for (const f of live) this.clearAway(f.obj);
      live.length = 0;
      this._folkTown = here;
    }
    if (!here) return;

    const pp = this._pp || (this._pp = [0, 0]);
    /* A town this wide keeps people only where somebody is there to meet them,
       and they go between the places the plan says people go: its middle is
       the Archives, and nobody takes a stroll through those. Tarbean goes on
       down to the water. */
    const city = town.r > 100, tiers = !!town.tier, wide = city || town.docks || tiers, home = this.townNode(town), port = town.docks ? this.docksNode() : null;
    const haunts = wide && home ? this.hauntsOf(home, port) : null;
    if (wide) for (let i = live.length - 1; i >= 0; i--) {
      if (live[i].thief || (Math.hypot(live[i].x - p.x, live[i].z - p.z) < 78 && !(tiers && Math.abs(live[i].y - p.y) > 45))) continue;
      this.clearAway(live[i].obj); live.splice(i, 1);
    }
    const haunt = (from, among = haunts) => {
      let last = null;
      for (let k = 0; k < 10; k++) {
        const q = among[(Math.random() * among.length) | 0], slack = q[2] ?? 1.5, x = q[0] + rnd(-slack, slack), z = q[1] + rnd(-slack, slack);
        const d = from ? Math.hypot(x - from.x, z - from.z) : Math.hypot(x - p.x, z - p.z);
        if (d < (from ? 4 : 14) || d > (from ? 48 : 60) || !this.pushOutOfSolids(x, z, 0.46, pp) || Math.hypot(pp[0] - x, pp[1] - z) > 0.02 || !this.dryAt(x, z)) continue;
        if (tiers && Math.abs(this.standAt(x, z) - (from ? from.y : p.y)) > 14) continue;       // nobody walks off the Sheer to see a friend
        last = { x, z };
        if (!from) return last;
        let open = true;           // a way there that does not go through a house
        for (let t = 1.2; t < d && open; t += 1.2) {
          const ax = lerp(from.x, x, t / d), az = lerp(from.z, z, t / d);
          open = this.pushOutOfSolids(ax, az, 0.4, pp) && Math.hypot(pp[0] - ax, pp[1] - az) < 0.3 && this.dryAt(ax, az);
        }
        if (open) return last;
      }
      return last || from;
    };
    const pick = from => {
      if (wide) return haunts ? haunt(from) : from;
      // most errands are in the square; the rest are out among the houses.
      // Try a few times for somewhere that is not inside a wall, or they
      // spend the day walking into the back of a house.
      for (let k = 0; k < 6; k++) {
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() < 0.55 ? Math.random() * town.r * 0.3
                                       : town.r * (0.4 + Math.random() * 0.5);
        const x = town.x + Math.cos(a) * r, z = town.z + Math.sin(a) * r;
        // it can end where it began and still have found no room, in a crack between two houses
        if (this.pushOutOfSolids(x, z, 0.46, pp) && Math.hypot(pp[0] - x, pp[1] - z) < 0.02) return { x, z };
      }
      return { x: town.x, z: town.z };
    };

    // a master keeps to the University's own ground
    const next = f => f.plays ? this.byTheStone(f.plays) : f.master ? haunt(f, this.yardOf(home, haunts)) : pick(f);

    /* ---- the people who stand still ----
       Shopkeepers and named figures are the same shape as everyone
       else, with `fixed` set so they never wander off their post and a
       `script` so they say their own things rather than drawing from
       the common deck. */
    let arrived = false;      // one a frame: a whole town at once is a stumble
    const planted = (person, x, z, yaw, build, extra = {}) => {
      if (arrived || (wide && Math.hypot(x - p.x, z - p.z) > 62) || (tiers && Math.abs(this.standAt(x, z) - p.y) > 40) || live.some(f => f.person === person && f.spot === extra.spot)) return;
      arrived = true;
      /* Nudge them out of whatever they would otherwise be standing in.
         The plan knows where a counter is; it does not know that a
         shrub seeded itself there, and hand-tuning offsets against a
         procedural world is a losing game. The push is small by
         construction — it only moves them clear of the thing they
         overlap — so they stay at their own shopfront. */
      const spot = this._pp || (this._pp = [0, 0]);
      [x, z] = this.pushOutOfSolids(x, z, 0.46, spot) ? spot : this.standingGround(x, z);
      const obj = build();
      addOutline(obj, 0.024);
      obj.traverse(o => { if (o.isMesh) o.castShadow = true; });
      this.scene.add(obj);
      live.push({
        obj, x, z, y: this.standAt(x, z), target: { x, z }, fixed: true,
        speed: 0, phase: 0, wait: 1e9, yaw,
        spook: 0, ...FOLK(person), ...extra,
      });
    };

    /* One keeper per shopfront the town plan laid out. The plan is the
       authority on where they stand; nothing here guesses. */
    const node = this.townNode(town);
    const shops = node && node.obj.userData.shops;
    if (shops) {
      for (let i = 0; i < shops.length; i++) {
        const sh = shops[i];
        const x = node.obj.position.x + sh.x, z = node.obj.position.z + sh.z;
        planted('keeper', x, z, sh.yaw,
          () => town.name === 'HAERT' ? makeAdemPlain(2) : makeTraveller((i + 2) % 5),
          { spot: town.name + ':' + i, trade: sh.kind });
      }
    }

    if (port) {
      this.workDocks(port, dt);
      port.obj.userData.posts.forEach((q, i) => {
        const at = { spot: 'docks:' + i };
        if (q.name === 'haul') Object.assign(at, { gang: true, side: i & 1 ? 1 : -1 });
        planted(PORT_POSTS[q.name] || 'docker', q.x + port.poi.x, q.z + port.poi.z, q.yaw, () => q.name === 'haul' ? makeDocker(i, false) : q.name === 'fishwife' ? makeHouseholder(1) : makeTraveller([4, 0, 2][i % 3], false, true), at);
      });
    }

    if (tiers && node) (node.obj.userData.posts || []).forEach((q, i) => {
      const role = SEVEREN_POSTS[q.name], lift = q.name.startsWith('freight') ? 'freight' : q.name.startsWith('horse') ? 'horse' : undefined;
      planted(role, node.obj.position.x + q.x, node.obj.position.z + q.z, q.yaw, () => role === 'gateman' || role === 'maersman' ? makeGuard(i) : makeTraveller([4, 0, 2][i % 3], false, true), { spot: 'severen:' + i, lift });
    });

    /* Named people, where the books put them. A named figure is a role
       with a fixed script, not a new system. */
    for (const n of NAMED) {
      if (n.town !== town.name) continue;
      if ((n.shift && this.sky.hour >= n.shift[0] && this.sky.hour < n.shift[1]) || (n.home && (this.sky.hour >= n.home[0] || this.sky.hour < n.home[1]))) {      // at work indoors, and nobody sees him go
        const i = live.findIndex(f => f.named === n.key), f = live[i];
        if (f && Math.hypot(f.x - p.x, f.z - p.z) > 30) { this.clearAway(f.obj); live.splice(i, 1); }
        continue;
      }
      if (!node) continue;      // no walls yet, so nobody would know he was inside one
      let nx = town.x + (n.dx || 0), nz = town.z + (n.dz || 0), yaw = n.yaw || 0;
      const a = node.poi.gateYaw || 0;
      if (n.turn !== undefined) yaw = n.turn + a;
      if (n.by) {               // outside a door the plan found a place for
        const v = (node.obj.userData.venues || []).find(q => q.name === n.by);
        if (!v) continue;
        yaw = v.yaw; nx = town.x + v.x + Math.sin(yaw) * 1.6 + Math.cos(yaw) * 1.9; nz = town.z + v.z + Math.cos(yaw) * 1.6 - Math.sin(yaw) * 1.9;
      }
      if (n.post) {             // on the step of a house the plan found a place for
        const v = (node.obj.userData.posts || []).find(q => q.name === n.post);
        if (!v) continue;
        yaw = v.yaw; nx = town.x + v.x - Math.cos(yaw) * 1.5; nz = town.z + v.z + Math.sin(yaw) * 1.5;
      }
      if (n.plan) {
        const s = Math.sin(a), c = Math.cos(a), [px, pz] = n.plan;
        nx = town.x + px * c + pz * s; nz = town.z - px * s + pz * c;
      }
      planted(n.key, nx, nz, yaw,
        n.build,
        { spot: n.key, named: n.key });
    }

    /* The masters: out for a while, then in again (masters.js). Nobody sees
       one arrive or go: he is there when you look round, as people are. */
    if (home && town.plan === 'college') {
      const out = town.still ? [] : mastersOut(this.sky.day, this.sky.hour);
      const seen = (x, z) => {
        const c = this.camera.position, dx = x - c.x, dz = z - c.z;
        return Math.hypot(dx, dz) < 52 && dx * Math.sin(this.cam.yaw) + dz * Math.cos(this.cam.yaw) < 2;
      };
      for (let i = live.length - 1; i >= 0; i--) {
        const f = live[i];
        if (!f.master || out.some(o => o.master.key === f.named) || seen(f.x, f.z)) continue;
        this.clearAway(f.obj); live.splice(i, 1);
      }
      const a = home.poi.gateYaw || 0, s = Math.sin(a), c = Math.cos(a);
      for (const { master, from: [px, pz] } of out) {
        const x = town.x + px * c + pz * s, z = town.z - px * s + pz * c, had = live.length;
        if (live.some(f => f.named === master.key) || seen(x, z)) continue;
        planted(master.key, x, z, Math.random() * TAU, () => makeScholar(master.key),
          { spot: master.key, named: master.key, master: true, fixed: false, speed: master.key === 'elodin' ? 1.7 : rnd(1.0, 1.3), wait: rnd(3, 9) });
        if (live.length > had) break;
      }
    }

    /* Bast is at the lightning tree by day, where the children come to
       trade with him, and in the inn's yard after dark. He goes from one to
       the other when nobody is near enough to see it. He is the only person in the Four Corners who will trade you
       something for a thing you saw rather than a thing you own. */
    if (town.safe && node && !arrived && !live.some(f => f.person === 'bast')) {
      arrived = true;
      const obj = makeBast();
      addOutline(obj, 0.024);
      obj.traverse(o => { if (o.isMesh) o.castShadow = true; });
      this.scene.add(obj);
      const [bx, bz, byaw] = this.bastPost();
      live.push({
        obj, x: bx, z: bz, target: { x: bx, z: bz }, fixed: true,
        speed: 0, phase: 0, wait: 1e9, yaw: byaw,
        spook: 0, person: 'bast', hp: 999, bulk: 0.46,
      });
    }

    if (town.safe) {
      const [bx, bz, byaw] = this.bastPost(), him = live.find(f => f.person === 'bast');
      if (him && Math.hypot(him.x - bx, him.z - bz) > 1 && Math.hypot(him.x - p.x, him.z - p.z) > 55 && Math.hypot(bx - p.x, bz - p.z) > 55) {
        him.x = him.target.x = bx; him.z = him.target.z = bz; him.yaw = byaw; him.y = this.standAt(bx, bz);
      }
      this.treeChildren(live, arrived);
    }

    // anyone who ran off the edge of the map is not in the crowd any more
    for (let i = live.length - 1; i >= 0; i--) if (live[i].gone) live.splice(i, 1);

    // a town where blood has been spilt does not refill itself
    const crowd = wide ? live.reduce((n, f) => n + (f.fixed || f.master ? 0 : 1), 0) : live.reduce((n, f) => n + (f.plays || f.person === 'bast' ? 0 : 1), 0);
    const at = !arrived && !town.still && crowd < Math.max(2, (wide ? 12 : town.name === 'TREBON' ? 13 : 9) - (this.f.folkSlain || 0)) && pick();
    if (at) {
      const kind = (Math.random() * 60) | 0;            // five coats, but sixty faces
      const quay = port && docksDist(at.x, at.z) < 0;
      const above = tiers && this.standAt(at.x, at.z) - node.poi.y > 40;
      const noble = !PLAIN.has(town.name) && !quay && Math.random() < (city || tiers ? 0.08 : 0.25);       // nobody dresses up to dig iron
      const eats = port && this.wantsEater(town, at.x, at.z);
      const role = eats ? 'sweeteater' : roleFrom(CROWDS[quay ? 'DOCKS' : above ? 'SEVEREN-HIGH' : town.name] || TOWN_ROLES);
      const obj = eats ? makeSweetEater(kind % 4) : role === 'haertfolk' ? makeAdemPlain((Math.random() * 60) | 0) : role === 'ademhome' ? makeAdem(kind) : role === 'courtier' ? makeNoble(kind) : role === 'docker' ? makeDocker(kind) : role === 'musician' ? makeTraveller(kind, true) : wide && role === 'student' ? makeStudent((Math.random() * 35) | 0) : noble && role !== 'servant' ? makeNoble(kind) : makeTraveller(kind);
      addOutline(obj, 0.024);
      obj.traverse(o => { if (o.isMesh) o.castShadow = true; });
      this.scene.add(obj);
      at.y = this.standAt(at.x, at.z);
      live.push({
        obj, x: at.x, z: at.z, y: at.y, target: pick(at),
        speed: 1.1 + Math.random() * 0.8,
        phase: Math.random() * 6.28, wait: Math.random() * 3,
        yaw: Math.random() * 6.28,
        spook: 0, kind: kind % 4, ...FOLK(role),
      });
    }

    for (const f of live) {
      if (f.spook > 0) f.spook -= dt;
      /* A thief never picks a new errand — they keep heading for the
         edge, and once they are clear of the wall they are away and so
         is your purse. This has to run before the branch chain below,
         or re-targeting would land in the chain's `arrived` case and
         they would stand still with your money. */
      if (f.thief && !f.gone) {
        if (Math.hypot(f.x - town.x, f.z - town.z) > town.r + 36) {
          this.clearAway(f.obj);
          f.gone = true;
          this.ui.toast('AWAY WITH IT  ·  ' + Money.short(f.stole, f.stoleCoinage));
          continue;
        }
        if (Math.hypot(f.target.x - f.x, f.target.z - f.z) < 2.0) this.fleeTown(f, town);
      }
      if (f.gone) continue;
      const pace = f.speed * (f.spook > 0 ? 2.3 : 1);
      const dx = f.target.x - f.x, dz = f.target.z - f.z;
      const d = Math.hypot(dx, dz);
      let moving = 0;
      if (f.fixed) {
        f.phase += dt * 0.6;
      } else if (f.wait > 0 && f.spook <= 0) {
        f.wait -= dt;                       // standing and talking
      } else if (d < 1.2) {
        f.target = next(f);
        f.wait = f.spook > 0 ? 0 : (f.master ? 4 : 0) + 1.5 + Math.random() * 5;   // a reason to stop
      } else {
        // the hill slows them the way it slows you
        const ax = dx / d, az = dz / d;
        const step = pace * gradeMul(this.slopeUnder(f.x, f.z, Infinity), ax, az) * dt;
        let tx = f.x + ax * step, tz = f.z + az * step;

        // walls and houses stop them the way they stop you, and so does
        // anyone else standing in the way
        pp[0] = tx; pp[1] = tz;
        this.settleStep(f, f.x, f.z, 0.46, pp);
        tx = pp[0]; tz = pp[1];
        if (!this.dryAt(tx, tz)) { tx = f.x; tz = f.z; }        // nobody walks off a quay

        /* If all that left them barely moving they are wedged, so give
           them somewhere else to be rather than grinding on a corner. */
        const went = Math.hypot(tx - f.x, tz - f.z);
        f.stuck = went < step * 0.3 ? (f.stuck || 0) + dt : 0;
        if (f.stuck > 0.8) { f.target = next(f); f.stuck = 0; }

        f.x = tx; f.z = tz;
        f.yaw = Math.atan2(dx, dz);
        // the legs animate at the pace the hill actually allows
        moving = step / dt;
        f.phase += moving * dt * 2.8;
      }
      let sx = f.x + (f.shoveX || 0), sz = f.z + (f.shoveZ || 0);
      if (f.shoveX || f.shoveZ) {            // shoved, but not into the wall behind them
        if (this.pushOutOfSolids(sx, sz, 0.42, pp) && this.dryAt(pp[0], pp[1])) { sx = pp[0]; sz = pp[1]; } else { sx = f.x; sz = f.z; }
      }
      const y = this.standAt(sx, sz);
      f.obj.position.set(sx, y, sz);
      const face = f.look > 0 && !f.gang ? Math.atan2(p.x - sx, p.z - sz) : f.yaw;
      f.face = f.face === undefined ? face : f.face + angDiff(f.face, face) * (1 - Math.exp(-7 * dt));
      f.obj.rotation.y = f.face;
      f.wx = sx; f.wz = sz;
      const u = f.obj.userData;            // a staff is near enough to a weapon to stay off the University's ground
      if (u.staff) u.staff.visible = u.pole = !onCampus(sx, sz);
      poseEnemy(f.obj, {
        t: this.time, dt, speed: moving, phase: f.phase,
        yaw: 0, attack: 0, alert: false, squash: 0, haul: f.gang && port ? [this.heave, f.side, DERRICK.foot] : null,
      });
    }
  },

  /** Where Bast is to be found at this hour: x, z and the way he faces. */
  bastPost() {
    const T = LIGHTNING, inn = TOWNS.find(t => t.name === 'NEWARRE');
    return this.treeHours() ? [T.x - 1.3, T.z - 2.0, Math.PI] : [inn.x + 7, inn.z - 30, 2.4];
  },
  treeHours() { return this.sky.hour >= 8 && this.sky.hour < 18.5; },
  /** Where he is, for the flag: himself if he is about, or where he would be. */
  bastAt() {
    const him = this.townsfolk.find(f => f.person === 'bast');
    return him ? [him.x, him.z] : this.bastPost().slice(0, 2);
  },
  /** A place to run to round the greystone, or on the grass below the tree. */
  byTheStone(k) {
    const T = LIGHTNING, a = k * 2.4 + Math.random() * 3.2, r = 4.6 + Math.random() * 3;
    return { x: T.x + T.stone[0] + Math.sin(a) * r, z: T.z + T.stone[1] + 1.4 + Math.cos(a) * r };
  },
  /* Three at a time, by day and in the dry. They go home when nobody is
     looking, and nothing anybody does out there can hurt them. */
  treeChildren(live, busy) {
    const p = this.p, T = LIGHTNING, out = this.treeHours() && this.sky.rain < 0.3, d = Math.hypot(p.x - T.x, p.z - T.z);
    const own = live.filter(f => f.plays);
    if (!out) {
      for (const f of own) if (Math.hypot(f.x - p.x, f.z - p.z) > 45) { this.clearAway(f.obj); live.splice(live.indexOf(f), 1); }
      return;
    }
    if (busy || own.length >= 3 || (d < 30 && own.length)) return;
    const k = [1, 2, 3].find(i => !own.some(f => f.plays === i)), at = this.byTheStone(k), obj = makeChild([1, 5, 9][k - 1] + Math.floor(this.sky.day || 0) % 3);
    addOutline(obj, 0.024);
    obj.traverse(o => { if (o.isMesh) o.castShadow = true; });
    this.scene.add(obj);
    live.push({ obj, ...at, y: this.standAt(at.x, at.z), target: this.byTheStone(k), speed: 1.5 + k * 0.25, phase: k, wait: k * 1.5, yaw: k * 2,
      spook: 0, ...FOLK('treechild'), bulk: 0.26, plays: k });
  },

  /** The docks of Tarbean, when they are near enough to be standing. */
  docksNode() {
    for (const node of this.propNodes.values()) if (node.poi.kind === POI.DOCKS) return node;
    return null;
  },
  /** Where people go in a town, in the world: its own places, and its port's. */
  hauntsOf(home, port) {
    if (home.haunts && home.hauntsWith === port) return home.haunts;
    home.hauntsWith = port;
    return (home.haunts = [home, port].flatMap(n => n ? n.obj.userData.haunts.map(q => [n.poi.x + q[0], n.poi.z + q[1], q[2]]) : []));
  },
  /** The part of that which is the University's own, and the masters' doors. */
  yardOf(home, haunts) {
    if (home.yard) return home.yard;
    const a = home.poi.gateYaw || 0, s = Math.sin(a), c = Math.cos(a);
    return (home.yard = [...haunts.filter(q => onCampus(q[0], q[1])), ...MASTERS_DOORS.map(([x, z]) => [home.poi.x + x * c + z * s, home.poi.z - x * s + z * c])]);
  },
  /** Is there something here to stand on, or only water? */
  dryAt(x, z) { return this.standAt(x, z) > WORLD.seaLevel - 0.3; },

  /* The derrick goes round for as long as there is a gang to pull it, and
     they pull in time with it. Somebody calls the heave now and then. */
  workDocks(port, dt) {
    const rig = port.obj.userData.rig, gang = this.townsfolk.filter(f => f.gang && !f.gone);
    if (rig.t === undefined) rig.t = 0;
    if (gang.length) rig.t += dt * Math.min(1, gang.length / 2);
    const q = tickDocks(rig, rig.t);
    if (q.pull !== null && this.heave !== null && q.pull < this.heave && Math.random() < 0.3) {
      const f = gang[(Math.random() * gang.length) | 0];
      if (f && Math.hypot(f.x - this.p.x, f.z - this.p.z) < 26) this.ui.bark(f, HEAVES[(Math.random() * HEAVES.length) | 0], 1.6);
    }
    this.heave = q.pull;
  },

  /** Sit a figure down: thighs forward, knees under, hands on the reins. */
  seatPose(part, tr) {
    const u = part.obj.userData;
    // up and down with the back under him
    const mount = part.obj.parent && part.obj.parent.userData;
    u.body.position.y = (mount && mount.lift) || 0;
    const sway = Math.sin(tr.phase * 0.5) * 0.05;
    // astride a horse the legs drop and splay; on a bench they reach
    // forward to the footboard
    const thigh = part.astride ? -0.22 : -1.4;
    const knee = part.astride ? 0.95 : 1.5;
    const splay = part.astride ? 0.72 : 0.06;   // legs out around the barrel, not into it
    if (u.legL) { u.legL.rotation.x = thigh + sway; u.legL.rotation.z = -splay; }
    if (u.legR) { u.legR.rotation.x = thigh - sway; u.legR.rotation.z = splay; }
    if (u.kneeL) u.kneeL.rotation.x = knee;
    if (u.kneeR) u.kneeR.rotation.x = knee;
    if (u.chest) u.chest.rotation.x = 0.12;
    if (u.armL) u.armL.rotation.x = -0.7 + sway * 0.5;
    if (u.armR) u.armR.rotation.x = -0.7 - sway * 0.5;
    if (u.elbowL) u.elbowL.rotation.x = -0.4;
    if (u.elbowR) u.elbowR.rotation.x = -0.4;
  },

  /** One unit of traffic: who is travelling together and in what. */
  makeRoadParty(s) {
    const roll = Math.random();
    const add = (obj, offs, lat, extra = {}) => {
      addOutline(obj, 0.024);
      obj.traverse(o => { if (o.isMesh) o.castShadow = true; });
      this.scene.add(obj);
      return { obj, offs, lat, ...extra };
    };
    const dir = Math.random() < 0.5 ? 1 : -1;
    const base = {
      s, dir,
      lane: 0,
      phase: Math.random() * 6.28, parts: [],
    };
    const kind = (Math.random() * 60) | 0;

    if (roll < 0.40) {
      // on foot
      base.foot = true;
      base.speed = going('foot');
      base.load = 1.0;                       // on foot, like you
      const walker = (k, along, lat, more) => {
        const role = roleFrom(ROAD_ROLES);
        base.parts.push(add(role === 'adem' ? makeAdem(k) : makeTraveller(k), along, lat, { pose: true, ...more, ...FOLK(role) }));
      };
      walker(kind, 0, 0);
      if (Math.random() < 0.35) {
        walker(kind + 2, -1.3, 0.7, { phase: 1.7 });
      }
    } else if (roll < 0.60) {
      // a nobleman riding
      base.speed = going('rider');
      base.load = 0.85;                      // a horse takes a rise well
      const horse = makeHorse(kind);
      base.parts.push(add(horse, 0, 0, { pose: true, ...BEAST() }));
      // sat on the horse itself, so he stays in the saddle through every
      // bend rather than being placed near it and drifting off
      const rider = makeNoble(kind);
      rider.scale.setScalar(0.96);
      rider.position.set(0, 0.62, -0.28);   // saddle height less his hip height
      horse.add(rider);
      base.parts.push({ obj: rider, rides: true, mounted: true, astride: true, ...FOLK('noble') });
    } else if (roll < 0.80) {
      // a farm cart behind a single horse
      base.speed = going('cart');
      base.load = 1.0;                       // never above it: see gradeMul
      const cart = makeCart(kind);
      base.parts.push(add(cart, 0, 0, { reach: 3.3, wheels: cart.userData.wheels, bulk: 1.5, box: [0.9, -1.1, 2.4] }));
      base.parts.push(add(makeHorse(kind + 1), 3.3, 0, { pose: true, ...BEAST() }));
      const farmer = makeTraveller(kind + 3);
      farmer.position.set(0, 0.38, 0.70);       // hips on the plank
      cart.add(farmer);
      base.parts.push({ obj: farmer, rides: true, mounted: true, ...FOLK('farmer') });
    } else {
      // a coach and pair
      base.speed = going('coach');
      base.load = 1.0;
      const coach = makeCoach(kind);
      base.parts.push(add(coach, 0, 0, { reach: 4.4, wheels: coach.userData.wheels, bulk: 1.9, box: [0.98, -1.6, 3.4] }));
      base.parts.push(add(makeHorse(kind), 4.4, -0.55, { pose: true, ...BEAST() }));
      base.parts.push(add(makeHorse(kind + 2), 4.4, 0.55, { pose: true, phase: 2.1, ...BEAST() }));
      const driver = makeTraveller(kind + 1);
      driver.position.set(0, 0.78, 1.40);       // hips on the bench
      coach.add(driver);
      base.parts.push({ obj: driver, rides: true, mounted: true, ...FOLK('driver') });
    }
    /* How long and how wide they are, and so how far over they keep. */
    base.fore = base.aft = base.wide = 0;
    for (const q of base.parts) {
      if (q.rides) continue;
      const [hw, back, front] = q.box || [0.4, -0.4, 0.4];
      base.fore = Math.max(base.fore, q.offs + front); base.aft = Math.min(base.aft, q.offs + back);
      base.wide = Math.max(base.wide, Math.abs(q.lat) + hw);
    }
    base.lane = base.keeps = dir * (base.wide + 0.25 + Math.random() * 0.35);
    return base;
  },

  /* ---------------- the people ---------------- */

  /** Everyone standing in the world right now, road and town alike. */
  eachPerson(fn) {
    if (this.mode === 'delve') {
      if (this.indoors) for (const g of this.guests) if (!g.away) fn(g, null);
      return;
    }
    for (const tr of this.travellers) {
      for (const part of tr.parts) {
        if (part.gone || part.wx === undefined) continue;
        part.host = tr;
        fn(part, tr);
      }
    }
    for (const f of this.townsfolk) {
      if (f.gone || f.wx === undefined) continue;
      f.host = null;
      fn(f, null);
    }
  },

  /** Whoever is closest and in front, within arm's reach. */
  nearestPerson(range) {
    const p = this.p;
    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
    let best = null, bd = Infinity;
    this.eachPerson((rec) => {
      if (!rec.person || (rec.room && Math.abs(rec.y - p.y) > 1.4)) return;
      const dx = rec.wx - p.x, dz = rec.wz - p.z;
      const d = Math.hypot(dx, dz);
      if (d > range + rec.bulk) return;
      if ((dx * fx + dz * fz) / (d || 1) < 0.1) return;
      if (d < bd) { bd = d; best = rec; }
    });
    return best;
  },

  folkInteraction() {
    const rec = this.nearestPerson(2.9);
    if (!rec) return;
    if (rec.spook > 0 || (rec.host && rec.host.spook > 0)) {
      this.ui.setPrompt('THEY WILL NOT STOP', 'KeyE');
      return;
    }
    this.ui.setPrompt('SPEAK', 'KeyE');
    if (this.input.hit('KeyE', 'Pad_a')) this.speakTo(rec);
  },

  /** A line from this person's own shuffled hand, refilled when spent. */
  pickLine(rec, kind) {
    // a named person has their own short script and no shuffled deck
    if (rec.named && kind !== 'bump') {
      const lines = NAMED_BY_KEY[rec.named].lines;
      rec.namedAt = ((rec.namedAt || 0) + 1) % lines.length;
      return lines[rec.namedAt];
    }
    const table = kind === 'bump' ? BUMP_LINES : FOLK_LINES;
    const pool = table[rec.person] || table.traveller;
    const key = kind === 'bump' ? 'bumpDeck' : 'talkDeck';
    if (kind === 'talk' && TELLS.has(rec.person) && !rec.told) {
      const place = this.talkedOf();
      if (place) { rec.told = 1; return KEEP_OFF[Math.random() * KEEP_OFF.length | 0].replace('%', place); }
    }
    if (kind === 'talk' && !rec.warned && (TELLS.has(rec.person) || rec.person === 'severenfolk' || rec.person === 'docker')) {
      const town = this.nearestTown(), lines = FEAR_LINES[town && town.name === 'TARBEAN' && Math.hypot(this.here[0] - town.x, this.here[1] - town.z) < town.r + 60 ? 'eater' : fearAt(...this.here)]; rec.warned = 1;
      if (lines && Math.random() < 0.35) return lines[Math.random() * lines.length | 0];
    }
    let deck = rec[key];
    if (!deck || !deck.length) {
      deck = pool.map((_, i) => i);
      for (let i = deck.length - 1; i > 0; i--) {
        const j = (Math.random() * (i + 1)) | 0;
        const t = deck[i]; deck[i] = deck[j]; deck[j] = t;
      }
      rec[key] = deck;
    }
    return pool[deck.pop()];
  },

  folkName(rec) {
    if (rec.named) return NAMED_BY_KEY[rec.named].name;
    if (rec.trade) return SHOPS[rec.trade].who;
    if (rec.person === 'child' || rec.person === 'treechild') return 'A CHILD';
    if (rec.title) return rec.title;
    if (rec.room) return rec.sit ? 'SOMEBODY AT A TABLE' : 'SOMEBODY AT THE RAIL';
    return ({
      bast: 'BAST',
      townsfolk: 'A TOWNSFOLK',
      imrefolk: 'A TOWNSFOLK',
      trebonfolk: 'A TOWNSFOLK',
      levinfolk: 'A TOWNSFOLK',
      haertfolk: 'AN ADEM, AT HOME',
      ademhome: 'AN ADEM MERCENARY',
      collegefolk: 'A TOWNSFOLK',
      severenfolk: 'A TOWNSFOLK',
      courtier: 'SOMEBODY AT COURT',
      servant: 'IN SERVICE',
      liftman: 'WORKS THE FREIGHT LIFT',
      groom: 'WORKS THE HORSE LIFT',
      gateman: 'A GUARD ON THE GATE',
      maersman: 'ONE OF THE MAER\'S MEN',
      miner: 'A MINER',
      sweeteater: 'A SWEET-EATER',
      docker: 'A DOCKER',
      tally: 'A TALLY CLERK',
      foreman: 'A FOREMAN',
      fishwife: 'A FISH SELLER',
      shipmaster: 'A SHIP\'S MASTER',
      musician: 'A MUSICIAN',
      noble: 'A RIDER IN GOOD CLOTH',
      farmer: 'A CARTER',
      driver: 'A COACHMAN',
      student: 'A STUDENT OF THE UNIVERSITY',
      trouper: 'ONE OF THE EDEMA RUH',
      tinker: 'A TINKER',
      changer: 'A MONEY-CHANGER',
      keeper: 'A SHOPKEEPER',
      adem: 'AN ADEM MERCENARY',
    })[rec.person] || 'A TRAVELLER';
  },

  /* What this person is actually worth stopping for.

     A line of flavour on its own tells you nothing you can act on, so
     every bubble carries a footer: what they are, and the one fact
     their trade would really give you — a carter knows the road, a
     student knows where the University is, an Adem knows what is
     waiting up ahead. */
  folkNote(rec) {
    if (rec.named) return NAMED_BY_KEY[rec.named].note;
    const bits = [], [hx, hz] = this.here;
    const place = (name, x, z) => {
      const d = Math.hypot(x - hx, z - hz);
      return `<b>${name}</b> ${Math.round(d)}M ${this.compass(x - hx, z - hz)}`;
    };
    const town = this.nearestTown();
    switch (rec.person) {
      case 'farmer': case 'driver': case 'noble': case 'trouper':
        if (town) bits.push(place(town.name, town.x, town.z));
        break;
      case 'student': {
        const w = this.nearestWaystone();
        if (w) bits.push(place('WAYSTONE', w.x, w.z));
        break;
      }
      case 'adem': {
        const e = this.nearestEnemy(220);
        bits.push(e ? `<b>TROUBLE</b> ${Math.round(e.d)}M ${this.compass(e.x - this.p.x, e.z - this.p.z)}`
          : '<b>THE ROAD IS QUIET</b>');
        break;
      }
      case 'tinker':
        bits.push('<b>WILL TRADE</b>');
        if (town) bits.push(place(town.name, town.x, town.z));
        break;
      case 'changer': {
        bits.push(`<b>CHANGES ${Money.COINAGE[Money.VINT].name}</b>`);
        bits.push(`<b>CUT</b> ${Math.round(Money.changeRate(town ? town.r : 50) * 100)}%`);
        break;
      }
      case 'trebonfolk':                       // they will not say where it is, but they look
        bits.push(place('BARROW HILL', TREBON.farm.x, TREBON.farm.z));
        break;
      case 'haertfolk': case 'ademhome':
        bits.push(place('THE SWORD TREE', HAERT.x + HAERT.tree.u, HAERT.z + HAERT.tree.v));
        break;
      case 'levinfolk':
        bits.push(place('WAYSTONE', LEVINSHIR.stone.x, LEVINSHIR.stone.z));
        break;
      case 'miner':
        bits.push(place('GREYSTONES', TREBON.stone.x, TREBON.stone.z));
        break;
      case 'severenfolk': case 'servant': case 'gateman': case 'liftman': case 'groom': {      // the ways up, or down
        const node = this.liftNode();
        if (node) for (const q of node.obj.userData.lifts) {
          const end = rec.y - node.poi.y > 40 ? 1 : 0;
          if (rec.lift === q.kind) bits.push(`<b>${Money.short(FARES[q.kind].up, Money.VINT).toUpperCase()}</b> UP, <b>${Money.short(FARES[q.kind].down, Money.VINT).toUpperCase()}</b> DOWN`);
          else if (!rec.lift) bits.push(place(FARES[q.kind].name, ...this.inTown(node, ...(end ? q.head : q.foot))));
        }
        break;
      }
      case 'docker': case 'foreman': case 'tally': case 'fishwife': case 'shipmaster':
        for (const node of this.propNodes.values()) for (const v of node.obj.userData.venues || []) if (v.kind === 'dock') bits.push(place(v.name, node.poi.x + v.x, node.poi.z + v.z));
        break;
      default:
        if (town) bits.push(place(town.name, town.x, town.z));
    }
    bits.push(this.sky.isNight ? '<b>AFTER DARK</b>' : `<b>${this.sky.clockText()}</b>`);
    return bits.join(' · ');
  },

  speakTo(rec) {
    if (rec.person === 'bast') { this.bastTrade(); return; }
    if (rec.trade) { this.shopWith(rec); return; }
    if (rec.named === 'stanchion') { this.askStanchion(rec); return; }
    if (rec.named === 'skarpi') { this.askSkarpi(rec); return; }
    if (rec.named === 'dal') { this.askDal(rec); return; }
    if (rec.named === 'vashet') { this.askVashet(rec); return; }
    if (rec.named === 'ambrose') { this.askAmbrose(rec); return; }
    if (isEater(rec)) { this.askEater(rec); return; }
    if (rec.named === 'nina') { this.askNina(rec); return; }
    if (rec.person === 'tinker') { this.tradeWith(rec); return; }
    if (rec.person === 'changer') { this.changeMoney(rec); return; }
    if ((rec.person === 'farmer' || rec.person === 'driver') && this.askRide(rec)) return;
    this.audio.sfx('text');
    if (rec.work) rec.look = 5;                    // he puts his work down for as long as it takes to say it
    if (rec.master) { rec.wait = Math.max(rec.wait, 7); rec.look = 7; }      // he stops, and turns to see who it is
    // a bubble over their head, not a panel over the world
    this.ui.speech(rec, this.folkName(rec), this.pickLine(rec, 'talk'), this.folkNote(rec));
  },

  /* He deals in secrets, favours and bargains, and he is bored enough
     to want yours. You are Kvothe, so what he gives up for it is your own:
     a box you once had him lock in a chest and not hand back too soon. */
  bastTrade() {
    this.audio.sfx('text');
    if (this.f.boxOpened) {
      this.ui.dialog('BAST',
        'You got it open.\n\nNo, do not hold it out to me. Keep the glass, and '
        + 'keep it on you. A name is a hard thing to get back.\n\nAnd the door? '
        + 'Still shut? Good.');
      return;
    }
    if (this.f.box) {
      this.ui.dialog('BAST',
        'You still have it, then. Good.\n\nI would not open it, if I were '
        + 'you. Not that I think you could.\n\nCome back when you have '
        + 'seen something new.');
      return;
    }
    const seen = this.f.signsSeen || 0;
    if (seen < SIGNS_FOR_BAST) {
      this.ui.dialog('BAST',
        (this.treeHours() ? 'You are taller than the stone, so by rights I should send you home. I will let it pass.\n\n' : '')
        + 'You want something from me. Everyone does.\n\nI trade, I do not '
        + 'give. Bring me something true that nobody else has told me — '
        + 'something you saw go wrong out there — and we will talk.');
      return;
    }
    this.ui.choice('BAST',
      'Three times now you have watched the world go wrong and said '
      + 'nothing to anybody. I can see it on you.\n\nTell me, and I will '
      + 'give you back a thing of yours. You had me put it in a chest with '
      + 'three locks, and told me not to listen when you asked for it.', [
      {
        label: 'TELL HIM WHAT YOU SAW', run: () => {
          this.f.box = 1;
          this.audio.sfx('chest');
          this.ui.bigTitle('THE LACKLESS BOX',
            'DARK WOOD, RED IN THE GRAIN. NO LID, AND SOMETHING INSIDE IT');
          this.save();
        },
      },
      { label: 'KEEP IT TO YOURSELF', run: () => {} },
    ]);
  },

  /* Walking into someone. They give ground, they turn on you, and they
     say so — a person you can shoulder straight through is furniture. */
  jostle(rec, awayX, awayZ) {
    /* Giving ground, but only so much: the push is re-applied every frame
       you stay pressed against them, so without a cap a steady lean walks
       a traveller clean off the road. */
    const give = rec.beast ? 0.14 : 0.3;    // a horse gives less ground
    const cap = rec.beast ? 0.35 : 0.7;
    let sx = (rec.shoveX || 0) + awayX * give;
    let sz = (rec.shoveZ || 0) + awayZ * give;
    const m = Math.hypot(sx, sz);
    if (m > cap) { sx = sx / m * cap; sz = sz / m * cap; }
    rec.shoveX = sx; rec.shoveZ = sz;
    rec.look = 1.8;
    if (rec.bumpT > 0) return;
    rec.bumpT = 3.4 + Math.random() * 2.4;
    if (rec.beast) { this.audio.sfx('step'); return; }
    if (!rec.person) return;
    this.audio.sfx('text');
    this.ui.bark(rec, this.pickLine(rec, 'bump'));
  },

  /** Let the shove ease out and the turned head come back round. */
  updateFolkReactions(dt) {
    const k = Math.exp(-2.0 * dt);
    this.eachPerson(rec => {
      if (rec.bumpT > 0) rec.bumpT -= dt;
      if (rec.look > 0) rec.look -= dt;
      if (rec.shoveX) rec.shoveX *= k;
      if (rec.shoveZ) rec.shoveZ *= k;
    });
  },

  /* Raising a hand against someone who is not a monster. They do not
     fight back — they bleed, they run, and the road remembers. */
  hurtPerson(rec, host, dmg, fx, fz) {
    if (!rec || rec.gone || rec.hp <= 0 || !soundBlow(dmg)) return;
    if (rec.plays) return;                 // not the children, whatever he swings at
    const y0 = heightAt(rec.wx, rec.wz);
    /* Catching a cutpurse is one hit, not a killing. The purse falls
       before the damage is even applied, so a swing that happens to
       finish them still gives the coin back — and `wasThief` keeps
       `strikeDown` from counting it against you, because a fix you
       are punished for using is not a fix. */
    if (rec.stole) {
      const took = rec.stole, coinage = rec.stoleCoinage || Money.CEALD;
      rec.stole = 0; rec.thief = 0; rec.wasThief = 1;
      rec.speed = 1.2;
      Money.add(this.f.purse, coinage, took);
      this.audio.sfx('talent');
      this.ui.toast('YOU HAVE IT BACK  ·  ' + Money.short(took, coinage));
      this.ui.bark(rec, 'All right! All right, take it.');
      this.save();
    }
    rec.hp -= dmg;
    const y = y0;
    this.audio.sfx('hit_flesh');
    this.ui.damageNumber(rec.wx, y + (rec.beast ? 1.4 : 1.6), rec.wz, dmg, this);
    const burst = makeBurst(0xff5a5a, 6);
    burst.position.set(rec.wx, y + 1.0, rec.wz);
    this.scene.add(burst);
    this.effects.push({ kind: 'burst', obj: burst, t: 0, life: 0.5 });
    this.spookNearby(rec);
    if (rec.hp <= 0) this.strikeDown(rec, host);
  },

  /** Word travels: everyone who could have seen it makes distance. */
  spookNearby(from) {
    const sp = roadProject(this.p.x, this.p.z).s;
    const p = this.p;
    this.eachPerson((rec, host) => {
      if (Math.hypot(rec.wx - from.wx, rec.wz - from.wz) > 30) return;
      if (host) {
        host.spook = 16;
        host.dir = host.s > sp ? 1 : -1;
      } else {
        const ax = rec.wx - p.x, az = rec.wz - p.z, m = Math.hypot(ax, az) || 1;
        rec.spook = 14; rec.wait = 0;
        rec.target = { x: rec.wx + ax / m * 34, z: rec.wz + az / m * 34 };
      }
    });
  },

  strikeDown(rec, host) {
    rec.gone = true; rec.hp = 0;
    const y = heightAt(rec.wx, rec.wz);
    const smoke = makeSmoke();
    smoke.position.set(rec.wx, y + 0.6, rec.wz);
    this.scene.add(smoke);
    this.effects.push({ kind: 'smoke', obj: smoke, t: 0, life: 0.9 });
    if (rec.obj.parent) this.clearAway(rec.obj, rec.obj.parent);
    this.audio.sfx('enemy_die');
    if (rec.person && !rec.wasThief) {
      this.f.folkSlain = (this.f.folkSlain || 0) + 1;
      this.ui.toast(this.f.folkSlain === 1 ? 'THAT WAS A PERSON' : 'THE ROAD IS WATCHING');
      this.dropPickup('talent', rec.wx + rnd(-0.6, 0.6), y + 1, rec.wz + rnd(-0.6, 0.6),
        { kind: 1 });
    }
    if (!host) {
      const i = this.townsfolk.indexOf(rec);
      if (i >= 0) this.townsfolk.splice(i, 1);
    }
  },

  /* ---------------- things that happen ----------------
     A town that only reacts to you is a set of buildings with opinions.
     This is a slow clock that fires while you are inside a town and
     does something small and real — not a toast pretending to be an
     event. Each one either costs you, pays you, or tells you
     something you could not otherwise know. */
  updateTownEvents(dt) {
    if (this.state !== 'play' || this.mode === 'delve') return;
    const town = this.nearestTown();
    if (!town) { this._eventT = 0; return; }
    const inside = Math.hypot(town.x - this.p.x, town.z - this.p.z) < town.r;
    if (!inside) { this._eventT = 0; return; }

    this._eventT = (this._eventT || 0) + dt;
    if (this._eventT < 26 + Math.random() * 34) return;
    this._eventT = 0;
    this.townEvent(town);
  },

  /** Somebody in the square, close enough to be worth looking at. */
  _anyFolk(where) {
    const pool = this.townsfolk.filter(f => f.obj && f.obj.parent && !f.gone
      && Math.hypot(f.x - this.p.x, f.z - this.p.z) < 26
      && (!where || where(f)));
    return pool.length ? pool[(Math.random() * pool.length) | 0] : null;
  },

  /** Point someone at the nearest way out and keep them pointed there. */
  fleeTown(rec, town) {
    const ax = rec.x - town.x, az = rec.z - town.z;
    const m = Math.hypot(ax, az) || 1;
    rec.target = { x: town.x + ax / m * (town.r + 50), z: town.z + az / m * (town.r + 50) };
  },

  townEvent(town) {
    const coinage = this.coinage;
    const who = this._anyFolk();
    const roll = Math.random();

    /* A cutpurse, with a body. The coin does not vanish — it goes into
       somebody's pocket, and that somebody runs for the edge of town.
       Hit them and they drop it; let them reach the wall and it is
       gone. This is the one event that used to only take from you. */
    if (roll < 0.17 && this.localPurse > 20) {
      const thief = this._anyFolk(f => !f.fixed && !f.master && !f.thief);
      // nothing to chase, or no room in your head to chase it
      if (!thief || this.lockTarget || this.p.state === 'attack') return;
      const took = Math.max(4, Math.round(this.localPurse * (0.04 + Math.random() * 0.08)));
      this.paysFor(took, coinage);
      thief.thief = 1;
      thief.stole = took;
      thief.stoleCoinage = coinage;
      // just over his run and under his sprint, once the loop has more than doubled it
      thief.speed = this.gait.run * 1.09 / 2.3;
      thief.wait = 0;
      thief.spook = 1e9;              // the loop doubles pace while this is up
      this.fleeTown(thief, town);
      this.audio.sfx('error');
      this.ui.toast('A HAND IN YOUR PURSE  ·  −' + Money.short(took, coinage));
      this.ui.bark(thief, ['Sorry — coming through!', 'Out of it!',
        'Not today, friend.'][(Math.random() * 3) | 0]);
      this.save();
      return;
    }

    // market day: everything is cheaper until the sun goes down
    if (roll < 0.3 && !this.f.marketDay) {
      this.f.marketDay = 1;
      this.ui.bigTitle('MARKET DAY', 'EVERY COUNTER IN ' + town.name + ' IS CHEAPER');
      this.save();
      return;
    }

    // a stranger pays you for news of the road
    if (roll < 0.44) {
      const paid = 4 + Math.round(Math.random() * 10);
      this.takeCoin(paid, coinage);
      if (who) this.ui.bark(who, 'You came down the road? What did you see?');
      this.save();
      return;
    }

    // somebody tells you where something is, and the map remembers
    if (roll < 0.62) {
      const w = this.nearestWaystone();
      if (w) {
        this.revealAround(w.x, w.z, 5);
        this.ui.toast('WORD OF A WAYSTONE  ·  ' + Math.round(
          Math.hypot(w.x - this.p.x, w.z - this.p.z)) + 'M '
          + this.compass(w.x - this.p.x, w.z - this.p.z));
        if (who) this.ui.bark(who, 'There are old stones out that way. Nobody goes.');
        this.save();
        return;
      }
    }

    // a brawl: two people who have had enough of each other
    if (roll < 0.8 && who) {
      this.ui.bark(who, ['Say that again.', 'That is my cart you are leaning on.',
        'Put it down and we will talk about it.'][(Math.random() * 3) | 0]);
      this.audio.sfx('menu');
      return;
    }

    // the watch, or the weather, or a bell
    if (who) {
      this.ui.bark(who, this.sky.isNight
        ? 'Bell goes soon. Be off the street when it does.'
        : 'Make way, make way.');
    }
  },
};
