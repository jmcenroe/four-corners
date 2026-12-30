/* ============================================================
   BOUNDS — nothing goes through anything

   The part of the game that knows where things are not allowed to be:
   what feet stand on, what stops a body, and how far back the camera
   may go. `game.js` takes these on as methods of its own; the arithmetic
   under them is in `solids.js`, where the checks can reach it.

   Grass, leaves and soft shrubs are left out on purpose. They are pushed
   through, not walked through.
   ============================================================ */

import { heightAt, slopeAt, flightAt, WORLD, bridgeSlope, roadProject } from './world.js';
import { drawnAt } from './terrain.js';
import { Hull, pushFromBox, pushFromRound, wayRound, nearestOn } from './solids.js';
import { ROOM } from './props.js';
import { isFelled } from './flora.js';

const THREE = window.THREE;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const PI = Math.PI;

export const GRAVITY = 26;

/** How far into deep snow a foot goes, and what is left of a pace in it. */
export const SNOW_SINK = 0.17;
export const snowPace = deep => 1 - 0.28 * (deep || 0);

/* How fast you can take a grade, as a multiple of your speed on the
   flat. Positive is uphill. Downhill is quicker, with the gain tailing
   off — you cannot keep accelerating down a mountainside — and uphill
   falls away hard enough that a steep face has to be climbed rather
   than jogged up. */
export function gradeSpeed(g) {
  if (g > 0) return 1 / (1 + 3.2 * g + 2.2 * g * g);
  const u = -g;
  return Math.min(1.28, 1 + 0.55 * u / (1 + 1.1 * u));
}

/* The same rule for anything else that walks. `sl` is one slopeAt for
   the mover's position; the direction decides how much of that slope it
   is actually taking. A hill is a hill whoever is climbing it. */
export function gradeMul(sl, ax, az, load = 1) {
  if (!sl) return 1;
  const g = -(ax * sl.nx + az * sl.nz) / (sl.ny || 1);
  /* `load` is how much more of the hill a thing feels than a walker
     does. Nothing on the road is above 1, or a man outruns it on a hill:
     a loaded cart would labour up a rise a man would barely notice,
     and coming down it is held back rather than let run — a ton of
     oak and turnips on a slope is a problem, not a free ride. */
  if (g > 0) return gradeSpeed(g * load);
  return 1 + (gradeSpeed(g) - 1) / load;
}

/** What the lens takes in from top to bottom, for a picture `aspect` as wide as
    it is high. `fov` is right for one on its side. Kept the same on a phone
    held upright it left 31 degrees from side to side, so there it opens, by half
    of what the width has lost: all of it, and he is a speck between sky and paving. */
export const lensFor = (fov, aspect) => Math.atan(Math.tan(fov * PI / 360) * openTo(aspect)) * 360 / PI;
export const openTo = aspect => clamp(Math.sqrt(1 / aspect), 1, 1.5);

/* ---------------- who is faster than whom ----------------
   How fast he goes on the flat, m/s. The game's owner has the long legs;
   everybody else is a man on foot, and nothing with a horse to it is ever
   slower than he can sprint. The two tables are one decision: a change to
   either has to keep TRAFFIC's lowest above VISITOR.sprint. */
export const OWNER = { run: 7.6, sprint: 12.4, winded: 5.4 };
export const VISITOR = { run: 5.4, sprint: 6.8, winded: 4.2 };
/** [slowest, how much more the quickest does], by what is on the road. */
export const TRAFFIC = { foot: [1.5, 1.0], rider: [8.4, 1.4], cart: [7.4, 0.6], coach: [7.8, 0.8] };

/** Bring c[k] to `to` as a spring with no bounce in it does, so that it neither
    starts nor stops with a jerk. Its speed is kept beside it, as c[k + 'V']. */
function spring(c, k, to, w, dt) {
  const gap = c[k] - to, q = ((c[k + 'V'] || 0) + w * gap) * dt, e = Math.exp(-w * dt);
  c[k + 'V'] = ((c[k + 'V'] || 0) - w * q) * e;
  c[k] = to + (gap + q) * e;
}

/* The camera: how steeply it may look down on him, the heights it tries with
   no room behind him, and how far to each side it feels, in radians, with the
   share of the way back out it may still go when something is there. */
const SNUG = 0.06;             // the nearest to the lens that the picture may start
const CLOSE = 1.8, NEAREST = 0.9, STEEP = 1.35, LIFTS = [0, 0.2, 0.4, 0.6, 0.8, 1.0, 1.2];
const FEEL = [[0.14, 0.3], [0.3, 0.5], [0.5, 0.75]];
const AHEAD = [[0.15, 0.05], [0.3, 0.25], [0.5, 0.55], [0.7, 0.8]];       // and where he will be, in seconds
const _v = new THREE.Vector3();

/* ------------------------------------------------------------
   Taking the measure of a prop, once, when it is built
   ------------------------------------------------------------ */

/** Every triangle under `root` that `keep` lets through, in the world. */
export function trianglesOf(root, keep) {
  root.updateMatrixWorld(true);
  const lists = [];
  let n = 0;
  root.traverse(o => {
    if (!o.isMesh || !o.geometry || !keep(o)) return;
    lists.push(o); n += o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count;
  });
  const out = new Float32Array(n * 3);
  let w = 0;
  for (const o of lists) {
    const e = o.matrixWorld.elements, p = o.geometry.attributes.position, ix = o.geometry.index;
    const a = p.array, count = ix ? ix.count : p.count;
    for (let i = 0; i < count; i++) {
      const k = (ix ? ix.array[i] : i) * 3, x = a[k], y = a[k + 1], z = a[k + 2];
      out[w++] = e[0] * x + e[4] * y + e[8] * z + e[12];
      out[w++] = e[1] * x + e[5] * y + e[9] * z + e[13];
      out[w++] = e[2] * x + e[6] * y + e[10] * z + e[14];
    }
  }
  return out;
}

const seen = o => !(o.userData.noOutline || o.userData.grade === 'floor' || (o.material && o.material.transparent));

/** What stops you, what holds you up and what the lens must miss, all in
    world coordinates. `yaw` is how far the plan was turned. */
export function measureProp(node, yaw) {
  const { obj, poi } = node, u = obj.userData, c = Math.cos(yaw), s = Math.sin(yaw);
  const turned = (x, z) => [poi.x + x * c + z * s, poi.z - x * s + z * c];
  obj.updateMatrixWorld(true);
  node.hull = new Hull(trianglesOf(obj, o => seen(o) && !(node.rune && inside(o, node.rune))));
  const steps = u.treads ? carried(u.treads, obj.matrixWorld) : trianglesOf(obj, o => o.userData.tread);
  node.treads = steps.length ? new Hull(steps) : null;
  node.town = !!u.town;
  node.span = !!u.span;          // stands over somewhere else a body can be
  node.sheer = !!u.lifts;        // there are sixty metres of it, one on top of the other
  node.level = !!u.level;        // and what is built of it is flat
  node.boxes = (u.blockers || []).map(b => {
    /* A thing pitched to the hill leans over its own footprint. So the box
       is fitted again round where its corners are up to head height. */
    let q = { x: b.x, z: b.z, hw: b.hw, hd: b.hd };
    if (u.lie) {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      const v = new THREE.Vector3();
      for (const i of [-1, 1]) for (const k of [-1, 1]) for (const y of [0, Math.min(1.9, b.hi)]) {
        v.set(b.x + i * b.hw, y, b.z + k * b.hd).applyMatrix4(obj.matrixWorld);
        const dx = v.x - poi.x, dz = v.z - poi.z, x = dx * c - dz * s, z = dx * s + dz * c;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
      }
      q = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, hw: (x1 - x0) / 2, hd: (z1 - z0) / 2 };
    }
    const [x, z] = turned(q.x, q.z);
    return { x, z, hw: q.hw, hd: q.hd, rot: b.rot + yaw, lo: b.lo + poi.y, hi: b.hi + poi.y, of: b.of };
  });
  node.rounds = (u.rounds || []).map(([x, z, r, mesh]) => [...turned(x, z), r, mesh || null]);
  node.frails = (u.frails || []).map(f => frailAt(f, node, turned));
  let reach = 0;
  for (const b of node.boxes) reach = Math.max(reach, Math.hypot(b.x - poi.x, b.z - poi.z) + b.hw + b.hd);
  for (const r of node.rounds) reach = Math.max(reach, Math.hypot(r[0] - poi.x, r[1] - poi.z) + r[2]);
  node.reach = u.collide ? 90 : reach;
}
/** One breakable thing, in the world: what of it can be struck. The town's
    are the boxes `block` gave them; a prop's is a round with a mesh. */
function frailAt(f, node, turned) {
  f.parts = node.boxes.filter(b => b.of === f);
  if (f.mesh) {
    const [x, z] = turned(f.x, f.z), y = f.mesh.getWorldPosition(new THREE.Vector3()).y;
    f.parts = [{ x, z, hw: f.r, hd: f.r, rot: 0, lo: y, hi: y + f.high }];
  }
  return f;
}
const inside = (o, group) => { for (; o; o = o.parent) if (o === group) return true; return false; };
function carried(T, m) {
  const e = m.elements, out = new Float32Array(T.length);
  for (let i = 0; i < T.length; i += 3) {
    const x = T[i], y = T[i + 1], z = T[i + 2];
    out[i] = e[0] * x + e[4] * y + e[8] * z + e[12];
    out[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
    out[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
  }
  return out;
}

/* ------------------------------------------------------------
   How much room each body takes: [ahead, radius] along the way it faces
   ------------------------------------------------------------ */
const GIRTH = {
  bandit: 0.42, mercenary: 0.62, scrael: 0.62, nightwing: 0.36, shamble: 0.42, draug: 0.46, taken: 0.42, eater: 0.38, sympathist: 0.46, deserter: 0.44, adem: 0.40,
};
/* A draccus is nearly five metres of animal, so it is a row of circles:
   the tail, the hips, the shoulders and the head. A wolf is two. */
const LONG = {
  draccus: [[-1.7, 0.35], [-0.6, 0.72], [0.4, 0.75], [1.8, 0.42]],
  wolf: [[-0.36, 0.26], [0.50, 0.27]],
};
export function girthOf(e) {
  if (!e.girth) {
    const k = 1 + (e.tier || 0) * 0.12;
    e.girth = LONG[e.type] ? LONG[e.type].map(([a, r]) => [a * k, r * k]) : [[0, (GIRTH[e.type] || 0.5) * k]];
  }
  return e.girth;
}
/** How far it is from (x, z) to the hide of the thing. */
export function gapTo(e, x, z) {
  let best = Infinity;
  for (const [a, r] of girthOf(e)) best = Math.min(best, Math.hypot(e.x + Math.sin(e.yaw) * a - x, e.z + Math.cos(e.yaw) * a - z) - r);
  return best;
}

/** How far a delve goes each way from the middle, and up. One that has walls
    of `own` is stopped by those, and by nothing else. */
const halfOf = u => u.own ? Infinity : ROOM.half, highOf = u => u.own ? Infinity : ROOM.high;

const _boxes = [], _rounds = [], _soft = [], _try = [0, 0], _him = [0, 0];
const _box = { hw: 0, hd: 0, rot: 0 };

/* A small stone is trodden on, a big one is gone round. The boulder's own
   shape is asked for once. */
function shapeOf(scatter) {
  if (!scatter.shape) {
    const p = scatter.geometry.attributes.position;
    let r = 0, top = 0;
    for (let i = 0; i < p.count; i++) { r = Math.max(r, Math.hypot(p.getX(i), p.getZ(i))); top = Math.max(top, p.getY(i)); }
    scatter.shape = { r, top };
  }
  return scatter.shape;
}
const LOW = 0.34;
/* A bridge has two places to be, on it and under it. You are on it if its
   paving is no more than a stride above where your feet were. */
const STEP_UP = 1.4;
/* Holly and gorse stop you once they stand as high as you do. A small one
   you push through, at the price of a bramble. */
const HEAD = 1.8, THORNS = 0.6;
/** Every stone of a Scatter lying within `r` of a place. */
function eachStone(scatter, x, z, r, fn) {
  if (!scatter) return;
  const c = scatter.cell;
  for (let j = Math.floor((z - r) / c); j <= Math.floor((z + r) / c); j++) {
    for (let i = Math.floor((x - r) / c); i <= Math.floor((x + r) / c); i++) {
      for (const it of scatter._cellData(i, j)) if (Math.abs(it.x - x) < r && Math.abs(it.z - z) < r && !isFelled(it)) fn(it);
    }
  }
}

/* On a cart or a coach (`rides.js`): the seat all round him, and, on a coach,
   the front of the cab behind it. */
const _cab = { x: 0, z: 0, hw: 0.75, hd: 1.15, rot: 0, lo: 0, hi: 0 };
function seatOf(tr, p, k) {
  const w = tr.parts.find(q => q.wheels), y = w.obj.position.y;
  // the bench of a coach; on a cart the tops of the boards, or it hangs through them
  k.floor.fill(w.obj.userData.coach ? p.y + 0.80 : y + 1.37);
  if (!w.obj.userData.coach) return;
  Object.assign(_cab, { x: w.wx, z: w.wz, rot: w.heading, lo: y + 0.8, hi: y + 2.3 });
  k.boxes.push(_cab);
}

export const Bounds = {
  /* ---------------- what is underfoot ---------------- */

  /** The surface a foot meets at (x, z): the land as it is drawn, or
      whatever has been built or lies on top of it. */
  footAt(x, z, from = Infinity) {
    if (this.mode === 'delve') return this.delveFloor(x, z, from, true);
    let y = drawnAt(x, z);
    for (const node of this.paved) y = Math.max(y, node.treads.top(x, z, -1e9, node.span ? from + STEP_UP : 1e9));
    const bump = (scatter, sx, sy) => {
      const { r, top } = shapeOf(scatter);
      eachStone(scatter, x, z, 3, it => {
        const high = it.y + top * it.scale * sy;
        const d = Math.hypot(it.x - x, it.z - z) / (r * it.scale * sx);
        if (d < 1.15 && (scatter === this.kerbs || high - y < LOW)) y = Math.max(y, y + (high - y) * (1 - d * d / 1.3225));
      });
    };
    bump(this.kerbs, 1.5, 0.95); bump(this.rocks, 1, 0.72);
    return y;
  },

  /** Underground it is flat. A room above ground may have three floors one
      over the other, and answers for itself; nobody saying how high they are
      means as high as he is. */
  delveFloor(x, z, from, foot) {
    const { floor } = this.delveRoom.userData;
    return floor ? floor(x, z, Number.isFinite(from) ? from : this.p.y, foot) : 0;
  },

  /** The slope of whatever is underfoot, which on a bridge is not the slope
      of the river bank under it. */
  slopeUnder(x, z, from) {
    for (const node of this.paved) {
      if (!node.span) continue;
      const y = node.treads.top(x, z, -1e9, from + STEP_UP);
      if (y > -1e9 && !(node.level && y < heightAt(x, z) + 0.3)) return node.level ? { steep: 0, nx: 0, ny: 1, nz: 0 } : bridgeSlope(roadProject(x, z).s);
    }
    return slopeAt(x, z, 1.2);
  },

  /** Where a body rides over that. The same, but it does not jump: it goes
      up a flight along the noses of the steps, and begins to rise a
      little before it comes to the edge of a slab. */
  standAt(x, z, from = Infinity) {
    if (this.mode === 'delve') return this.delveFloor(x, z, from);
    const flight = flightAt(x, z);
    if (flight !== null) return flight;
    let y = this.footAt(x, z, from);
    for (const node of this.paved) {
      const t = node.treads;
      if (node.town || node.span || x < t.x0 - 0.5 || x > t.x1 + 0.5 || z < t.z0 - 0.5 || z > t.z1 + 0.5) continue;
      for (let i = 0; i < 8; i++) for (const d of [0.15, 0.3, 0.45]) {
        const a = i * PI / 4;
        y = Math.max(y, t.top(x + Math.cos(a) * d, z + Math.sin(a) * d, -1e9, 1e9) - d * 1.1);
      }
    }
    return y;
  },

  /* ---------------- what stops you ---------------- */

  /** Everything solid within `near` of a place, into `_boxes` and `_rounds`.
      Gives how hard the shrubs drag there. */
  gatherSolids(x, z, near, from) {
    _boxes.length = _rounds.length = _soft.length = 0;
    this.wild = 0;                 // how many of the rounds are trees and stones
    let drag = 0;
    if (this.mode === 'delve') {
      const u = this.delveRoom.userData;
      /* In a room of several floors a thing is only in the way of whoever is
         level with it, and what comes no higher than his knee is a step. */
      const y = u.indoors || u.levels ? from ?? this.p.y : null, level = (lo, hi) => y === null || lo === undefined || (y < hi - 0.35 && y + 1.7 > lo);
      for (const q of u.rounds) if ((!q[3] || q[3].visible) && level(q[4], q[5])) _rounds.push(q);
      for (const b of u.bars) if ((!b.mesh || b.mesh.visible) && level(b.lo, b.hi) && Math.hypot(b.x - x, b.z - z) < near + b.hw + b.hd) _boxes.push(b);
    } else {
      for (const t of this.trees.near(x, z, near)) _rounds.push([t.x, t.z, t.r, null]);
      /* Shrubs: some stop you, some only cost you. A tall holly or gorse is
         a wall; heather is a mat you walk over; a bramble is the one you
         remember crossing. */
      for (const sc of this.bushes.scatters) {
        if (!sc.block && !sc.drag) continue;
        eachStone(sc, x, z, Math.max(2.6, near), it => {
          const solid = sc.block && shapeOf(sc).top * it.scale > HEAD;
          if (solid) { _rounds.push([it.x, it.z, it.scale * sc.block, null]); return; }
          const reach = it.scale * 0.6, d = Math.hypot(x - it.x, z - it.z);
          if ((sc.drag || THORNS) > 0.3) _soft.push([it.x, it.z, reach * 0.7]);
          if (d < reach) drag = Math.max(drag, (sc.drag || THORNS) * (1 - d / reach));
        });
      }
      const rock = shapeOf(this.rocks);
      eachStone(this.rocks, x, z, near + 3, it => {
        if (it.y + rock.top * it.scale * 0.72 - drawnAt(it.x, it.z) >= LOW) _rounds.push([it.x, it.z, rock.r * it.scale * 0.96, null]);
      });
      this.wild = _rounds.length;
      if (this.marks) for (const m of this.marks.values()) if (Math.hypot(x - m.poi.x, z - m.poi.z) < 10 + near) for (const q of m.rounds) _rounds.push(q);     // see signs.js
      for (const node of this.propNodes.values()) {
        const { poi } = node, d = Math.hypot(x - poi.x, z - poi.z);
        if (d > node.reach + near || !node.obj.visible) continue;
        const high = node.span ? from ?? poi.y : null;       // nobody said: he is on it
        const over = node.sheer && from !== undefined ? from : -1e9;       // off the Sheer, he goes over the roofs below
        for (const b of node.boxes) if (!(b.of && b.of.broken) && b.hi > over && (high === null || (high > b.lo && high < b.hi)) && Math.abs(x - b.x) < b.hw + b.hd + near && Math.abs(z - b.z) < b.hw + b.hd + near) _boxes.push(b);
        for (const q of node.rounds) if (!q[3] || q[3].visible) _rounds.push(q);
        const wide = node.obj.userData.collide;
        if (wide) _rounds.push([poi.x, poi.z, wide(heightAt(x, z) - poi.y), null]);
      }
    }
    return drag;
  },

  /** Push a circle out of everything solid in the world: buildings, walls,
      trees, stones and props. Everybody goes through this. Writes the place
      it comes to into `out`; false if there is no room there at all. How
      hard the shrubs drag at it is left in `this.drag`. */
  pushOutOfSolids(x, z, r, out, from) {
    this.drag = this.gatherSolids(x, z, r + 1.6, from);
    out[0] = x; out[1] = z;
    /* Out of one thing can be into the next, in a corner or between two
       houses, so it goes round until nothing moves. */
    for (let pass = 0; pass < 6; pass++) {
      let hit = false;
      for (const b of _boxes) hit = pushFromBox(b, b.x, b.z, r, out) || hit;
      for (const q of _rounds) hit = pushFromRound(q[0], q[1], q[2] + r, out) || hit;
      if (this.indoors) {
        for (const [nx, nz, d] of this.delveRoom.userData.sides) {
          const over = out[0] * nx + out[1] * nz - (d - r - 0.05);
          if (over > 1e-6) { out[0] -= nx * over; out[1] -= nz * over; hit = true; }
        }
      } else if (this.mode === 'delve') {
        const lim = halfOf(this.delveRoom.userData) - r - 0.1, a = clamp(out[0], -lim, lim), b = clamp(out[1], -lim, lim);
        if (a !== out[0] || b !== out[1]) { out[0] = a; out[1] = b; hit = true; }
      }
      if (!hit) return true;
    }
    return false;
  },

  /** The turn that takes the player past what is in his way, or 0. Trees,
      boulders and tall shrubs he sees coming; brambles he goes round if it
      is no trouble, and through if it is. */
  pathRound(dx, dz) {
    const p = this.p, r = Math.max(0.42, Math.min(p.room || 0, 0.6)) + 0.1;
    const far = 1.2 + Math.max(p.speed, 4) * 0.45, near = 0.5 + p.speed * 0.1;
    this.gatherSolids(p.x, p.z, far + r, p.y);
    const of = { rounds: _rounds, boxes: _boxes, wild: this.wild, far, near, side: p.skirtT > 0 ? p.skirt : 0 };
    if (_soft.length) {
      const a = wayRound(p.x, p.z, r, dx, dz, { ...of, rounds: [..._soft, ..._rounds], wild: this.wild + _soft.length });
      if (Math.abs(a) < 0.6) return a;
    }
    return wayRound(p.x, p.z, r, dx, dz, of);
  },

  /** What his cloak can brush against: the walls and posts beside him, and
      the ground on a grid of nine points round him, which is enough to lay
      cloth down a flight of steps. */
  roundHisCloak() {
    const p = this.p, k = this._brush || (this._brush = { boxes: [], rounds: [], floor: new Float32Array(9), x: 0, z: 0, span: 0.9 });
    k.boxes.length = k.rounds.length = 0; k.x = p.x; k.z = p.z; k.wall = 0;
    /* On a lift there is the car and nothing else. What the town has there is the
       shut shaft, which he is inside of, and the street a long way down. */
    k.carried = !!this.aboard;
    k.seated = !!(this.aboard && this.aboard.tr) && p.state === 'seat';
    if (k.seated) { seatOf(this.aboard.tr, p, k); return k; }
    if (k.carried) { k.floor.fill(p.y); return k; }
    this.gatherSolids(p.x, p.z, 1.5, p.y);
    // a box he is in the middle of is not a wall at his back, and would throw the cloth out of its far side
    for (const b of _boxes) { _him[0] = p.x; _him[1] = p.z; if (!(p.y + 0.9 > b.lo && p.y + 0.9 < b.hi) || !pushFromBox(b, b.x, b.z, 0, _him)) k.boxes.push(b); }
    for (const q of _rounds) if (Math.hypot(q[0] - p.x, q[1] - p.z) < q[2] + 1.5) k.rounds.push(q);
    for (let i = 0; i < 9; i++) k.floor[i] = this.standAt(p.x + (i % 3 - 1) * k.span, p.z + ((i / 3 | 0) - 1) * k.span, p.y);
    k.wall = this.mode === 'delve' && !this.indoors && !this.delveRoom.userData.own ? ROOM.half : 0;
    return k;
  },

  /** Every living or rolling thing but `self`: fn(x, z, r) for the round
      ones and fn(x, z, 0, box) for a cart. */
  eachBody(self, fn) {
    const p = this.p, below = this.mode === 'delve';
    if (self !== p) fn(p.x, p.z, 0.42, null, p);
    this.eachPerson(rec => {
      if (rec === self || rec.rides || (below && Math.abs(rec.y - (self === p ? p.y : self.y)) > 1.2)) return;
      if (rec.box) {
        const [hw, back, front] = rec.box, mid = (front + back) / 2;
        _box.hw = hw; _box.hd = (front - back) / 2; _box.rot = rec.heading || 0;
        fn(rec.wx + Math.sin(_box.rot) * mid, rec.wz + Math.cos(_box.rot) * mid, 0, _box, rec);
      } else if (rec.bulk) fn(rec.wx, rec.wz, rec.bulk, null, rec);
    });
    for (const e of this.enemies) {
      if (e === self || !e.alive || (e.scene === this.delveScene) !== below) continue;
      if (Math.abs(e.y - p.y) > 2.2 && self === p) continue;           // up in the air
      for (const [a, r] of girthOf(e)) fn(e.x + Math.sin(e.yaw) * a, e.z + Math.cos(e.yaw) * a, r, null, e);
    }
  },

  /** Push `self`, a circle at `at`, out of everybody else. */
  pushOutOfBodies(self, r, at, met) {
    this.eachBody(self, (x, z, q, box, who) => {
      const ax = at[0], az = at[1];
      const hit = box ? pushFromBox(box, x, z, r, at) : pushFromRound(x, z, q + r, at);
      if (hit && met) met(who, at[0] - ax, at[1] - az);
    });
  },

  /** Take one step from (x, z) to `at`, for anybody but the player: out of
      the walls, out of each other, and nowhere at all if both cannot be. */
  settleStep(self, x, z, r, at) {
    if (!this.pushOutOfSolids(at[0], at[1], r, at)) { at[0] = x; at[1] = z; return; }
    const ax = at[0], az = at[1];
    this.pushOutOfBodies(self, r, at);
    if (at[0] === ax && at[1] === az) return;
    _try[0] = at[0]; _try[1] = at[1];
    if (!this.pushOutOfSolids(at[0], at[1], r, _try)) { _try[0] = x; _try[1] = z; }
    at[0] = _try[0]; at[1] = _try[1];
  },

  /* ---------------- the camera ---------------- */

  /** What the camera has to miss, from here. Gathered once a frame. */
  gatherForLens(x, z, far) {
    const L = this._lens || (this._lens = { hulls: [], towns: [], rounds: [], rocks: [] });
    L.hulls.length = L.towns.length = L.rounds.length = L.rocks.length = 0;
    if (this.mode === 'delve') {
      const u = this.delveRoom.userData;
      if (u.indoors) {                       // it was built with everything in it the lens has to miss
        L.hulls.push(u.hull);
        for (const [x, y, z, q] of u.lamps) L.rocks.push({ x, y, z, rx: q, ry: q, slight: true });
        return L;
      }
      if (!u.hull) u.hull = new Hull(trianglesOf(u.altar, u.fixed || seen));
      L.hulls.push(u.hull);
      for (const b of this.delveRoom.userData.pieces.balls) L.rocks.push({ x: b.mesh.position.x, y: 1, z: b.mesh.position.z, rx: 1, ry: 1 });
      for (const b of u.bars) if (b.mesh && b.mesh.visible) L.towns.push(b);
      for (const [x, y, z, q] of u.lamps) L.rocks.push({ x, y, z, rx: q, ry: q, slight: true });     // seen past, but not from inside
      return L;
    }
    const R = far + 1;
    for (const node of this.propNodes.values()) {
      const h = node.hull;
      if (!h || !node.obj.visible || x + R < h.x0 || x - R > h.x1 || z + R < h.z0 || z - R > h.z1) continue;
      if (node.cover && !node.cover.visible) continue;
      L.hulls.push(h);
      if (node.obj.userData.gates || node.obj.userData.hinged) L.hulls.push(...this.leafHulls(node));
      if (node.town) for (const b of node.boxes) {
        // a barrel is not worth a lurch, and nor is a lamp post
        if (b.hi - b.lo > 2.4 && Math.min(b.hw, b.hd) > 0.3 && Math.hypot(b.x - x, b.z - z) < R + b.hw + b.hd) L.towns.push(b);
      }
    }
    for (const t of this.trees.near(x, z, R)) L.rounds.push(t);
    const s = shapeOf(this.rocks);
    eachStone(this.rocks, x, z, R + 2, it => L.rocks.push({ x: it.x, y: it.y, z: it.z, rx: s.r * it.scale, ry: s.top * it.scale * 0.72 }));
    return L;
  },

  /** How close to the lens the picture starts, and how much room it needs
      there. The closest it can be drawn in is what decides where the lens may
      go: asking for half a metre all the way along an alley is what used to
      haul the camera in. `nearest` then opens it as far as there is room. */
  lensAt(near = SNUG) {
    const t = Math.tan(this.camera.fov * PI / 360);
    return { near, r: near * t * Math.hypot(1, this.camera.aspect) + 0.04 };
  },

  /** The picture starts as far off as nothing is lost by, since far things
      flicker through one another when it starts close. */
  nearest(L, o, v, d) {
    for (const near of [0.25, 0.12]) if (near <= d * 0.12 && !this.lensHits(L, o, v, d, near)) return near;
    return SNUG;
  },

  /** The lowest the lens may be over a place: clear of land and water. */
  underLens(x, z) { return Math.max(drawnAt(x, z), WORLD.seaLevel + 0.12); },

  /** Is a lens `d` along the boom in anything? */
  lensHits(L, o, v, d, start) {
    const { near, r } = this.lensAt(start), k = d - near;
    const x = o.x + v.x * k, y = o.y + v.y * k, z = o.z + v.z * k;
    for (const h of L.hulls) if (h.touch(x, y, z, r)) return true;
    for (const t of L.rounds) if (Math.hypot(x - t.x, z - t.z) < t.r + r) return true;
    for (const q of L.rocks) if (Math.hypot((x - q.x) / (q.rx + r), (y - q.y) / (q.ry + r), (z - q.z) / (q.rx + r)) < 1) return true;
    if (this.indoors) {
      const { sides, high } = this.delveRoom.userData;
      return y > high - r || y < r || sides.some(([nx, nz, d]) => x * nx + z * nz > d - r);
    }
    if (this.mode === 'delve') {
      const u = this.delveRoom.userData;
      if (u.own) return L.towns.some(b => y > b.lo - r && y < b.hi + r && nearestOn(b, x, z).d < r);     // a door on the move
      return Math.max(Math.abs(x), Math.abs(z)) > ROOM.half - r || y > ROOM.high - r || y < r;
    }
    if (y - r < this.underLens(x, z)) return true;
    // on a steep bank it is a corner of the picture that goes in first
    if (y - r * 3 > this.underLens(x, z)) return false;
    for (let i = 0; i < 4; i++) if (y - r * 0.6 < this.underLens(x + (i & 1 ? r : -r), z + (i & 2 ? r : -r))) return true;
    return false;
  },

  /** Where the lens goes behind him, and how much of the way there it can.
      Nothing is allowed to be in the lens or in the way, so when something is
      the boom has to come in at once; and a boom that waits to be told is
      jerked in and let out again at every doorpost.

      So it feels round itself: to each side, further on the side the view is
      turning to, and along from where he will be in a moment. What it finds
      there draws it in early, the more the nearer it is, and it has mostly
      arrived by the time it must. It goes out again gently, and not until
      the way has been clear for a little. Sets `v`, `cam.boom`, `cam.lift`. */
  reachBack(L, o, v, side, dt) {
    const cam = this.cam, p = this.p;
    const aim = (yaw, lift, to) => {
      const a = Math.min(STEEP, cam.pitch + lift), c = Math.cos(a) * cam.dist;
      const sx = Math.sin(yaw), sz = Math.cos(yaw);
      to.set(sx * c + sz * side, Math.sin(a) * cam.dist, sz * c - sx * side);
      const far = to.length();
      to.divideScalar(far);
      return far;
    };
    const clear = lift => this.clearBoom(L, o, v, aim(cam.yaw, lift, v));

    /* A thumb that brings the view down takes over whatever height the walls
       had put it at, or it swings lower still when the wall is behind him.
       From then on it is his until there is room again: the walls may have it
       back only when it would be in his hair. Before that they lifted it as
       fast as he pulled it down, and just inside a door it would not move.
       One that takes it up stops at the steepest there is: what it went past
       that had to be wound back before the view would move again. */
    if (cam.fresh) cam.mine = false;
    if (cam.tipped < 0 && cam.lift > 0) {
      cam.mine = true;
      const k = Math.min(cam.lift, Math.max(0, 1.15 - cam.pitch));
      cam.pitch += k; cam.lift -= k; cam.liftTo = 0; cam.liftV = 0;
    } else if (cam.tipped > 0) cam.pitch = Math.min(cam.pitch, Math.max(cam.pitch - cam.tipped, STEEP - cam.lift));

    /* With his back to a wall there is no room behind him at any distance.
       Then it goes up and looks down over his shoulder, as far as it needs to
       and no further. It keeps to the height it has chosen while that still
       serves, and comes down only when lower has served for a while. */
    const pace = Math.hypot(p.vx, p.vz), step = this._ahead || (this._ahead = []);
    if (pace > 0.6) {
      _v.set(p.vx / pace, 0, p.vz / pace);
      const go = Math.max(0, this.sight(L, o, _v, pace * 0.7 + 0.4) - 0.4);
      AHEAD.forEach(([t], i) => (step[i] || (step[i] = new THREE.Vector3())).copy(o).addScaledVector(_v, Math.min(go, pace * t)));
    }
    const room = cam.mine ? NEAREST : Math.min(cam.dist * 0.95, 2.0);
    let lift = 0, best = -1;
    for (const k of LIFTS) {
      let d = clear(k);
      if (!k && cam.mine && d >= Math.min(cam.dist * 0.95, 2.4)) cam.mine = false;       // out in the open again
      if (pace > 0.6 && !cam.mine) d = Math.min(d, Math.min(this.sight(L, step[1], v, d), this.sight(L, step[2], v, d) * 1.4));
      if (d > best + 0.2) { best = d; lift = k; }
      if (d >= room) break;
    }
    if (lift >= cam.liftTo) { cam.liftTo = lift; cam.liftT = 0; }
    else if ((cam.liftT = (cam.liftT || 0) + dt) > 0.3 || clear(cam.liftTo) < best - 0.6) { cam.liftTo = lift; cam.liftT = 0; }
    if (cam.fresh) { cam.lift = cam.liftTo; cam.liftV = 0; }
    spring(cam, 'lift', cam.liftTo, cam.liftTo > cam.lift ? 13 : 4.5, dt);

    const far = aim(cam.yaw, cam.lift, v);
    let want = far;
    const feel = (from, along, reach, slack, built) => {                // never so near on a guess that he fills the screen
      const d = this.sight(L, from, along, reach, built);
      if (d < reach) want = Math.min(want, Math.max(CLOSE, d + (far - d) * slack));
    };
    const turn = cam.yawWas == null || dt <= 0 ? 0 : Math.atan2(Math.sin(cam.yaw - cam.yawWas), Math.cos(cam.yaw - cam.yawWas)) / dt;
    cam.yawWas = cam.yaw;
    cam.turn = damp(cam.turn || 0, clamp(turn, -4, 4), 12, dt);
    for (const [a, slack] of FEEL) for (const s of [-1, 1]) {
      const on = clamp(cam.turn * s / 2.5, -0.5, 1);             // turning that way, look further round
      const reach = aim(cam.yaw + s * a * (1 + Math.max(0, on)), cam.lift, _v);
      feel(o, _v, reach, clamp(slack - on * 0.25, 0, 1), true);      // a wood would have it breathing in and out all day
    }
    for (const a of [-0.2, 0.2]) feel(o, _v, aim(cam.yaw, cam.lift + a, _v), 0.4, true);
    if (pace > 0.6) AHEAD.forEach(([, slack], i) => feel(step[i], v, far, slack));

    const free = this.clearBoom(L, o, v, far);
    want = Math.min(want, free);
    if (cam.fresh) { cam.boom = want; cam.boomV = 0; cam.fresh = false; }      // set down somewhere new: be there already
    if (want < cam.boom - 0.02) cam.shutT = clamp((want - 1.6) * 0.3, 0, 0.4);      // too close, and it does not wait
    else cam.shutT = Math.max(0, (cam.shutT || 0) - dt);
    if (want < cam.boom || !cam.shutT) spring(cam, 'boom', want, want < cam.boom ? 24 : 3.6 + 9 * clamp(2 - cam.boom, 0, 1), dt);
    else spring(cam, 'boom', cam.boom, 24, dt);
    const boom = free < cam.boom ? free : this.backOff(L, o, v, cam.boom);
    if (boom < cam.boom) { cam.boom = boom; cam.boomV = Math.min(0, cam.boomV); }
    cam.near = this.nearest(L, o, v, cam.boom);
  },

  /** How far out along `v` from `o` the camera can stand and still see him:
      short of the first thing in the way, and with nothing in the lens. */
  clearBoom(L, o, v, far) {
    const d = this.sight(L, o, v, far);
    return this.backOff(L, o, v, Math.max(0.05, d - (d < far ? 0.03 : 0)));
  },

  /** How far a line from `o` along `v` runs before something hides him.
      `built` asks about walls only, and not trees, stones or the land. */
  sight(L, o, v, far, built = false) {
    let d = far;
    for (const h of L.hulls) d = Math.min(d, h.cast(o, v, d));
    for (const b of L.towns) d = Math.min(d, alongBox(b, o, v, d));
    if (built && this.mode !== 'delve') return d;
    const flat = Math.hypot(v.x, v.z);
    if (flat > 1e-3) for (const t of L.rounds) {
      const rx = t.x - o.x, rz = t.z - o.z, along = (rx * v.x + rz * v.z) / flat;
      const side = Math.abs(rx * v.z - rz * v.x) / flat;
      if (along > 0 && side < t.r) d = Math.min(d, Math.max(0, along - Math.sqrt(t.r * t.r - side * side)) / flat);
    }
    for (const q of L.rocks) if (!q.slight) d = Math.min(d, alongRock(q, o, v, d));
    if (this.indoors) {
      const { sides, high } = this.delveRoom.userData;
      for (const [nx, nz, w] of sides) { const on = v.x * nx + v.z * nz; if (on > 1e-6) d = Math.min(d, Math.max(0, w - o.x * nx - o.z * nz) / on); }
      if (v.y > 1e-6) d = Math.min(d, (high - o.y) / v.y);
      if (v.y < -1e-6) d = Math.min(d, o.y / -v.y);
    } else if (this.mode === 'delve') {
      const u = this.delveRoom.userData, half = halfOf(u), high = highOf(u);
      for (const k of ['x', 'z']) if (Math.abs(v[k]) > 1e-6) d = Math.min(d, (half - Math.sign(v[k]) * o[k]) / Math.abs(v[k]));
      if (v.y > 1e-6) d = Math.min(d, (high - o.y) / v.y);
      if (v.y < -1e-6 && !u.own) d = Math.min(d, o.y / -v.y);
    } else {
      // the brow of a hill between them, felt for a stride at a time
      const step = Math.max(0.5, d / 12);
      let was = 0;
      for (let t = step; was < d; t += step) {
        const q = Math.min(t, d);
        if (o.y + v.y * q < this.underLens(o.x + v.x * q, o.z + v.z * q)) {
          let a = was, b = q;
          for (let i = 0; i < 6; i++) {
            const m = (a + b) / 2;
            if (o.y + v.y * m < this.underLens(o.x + v.x * m, o.z + v.z * m)) b = m; else a = m;
          }
          d = a; break;
        }
        was = q;
      }
    }
    return d;
  },

  /** Come in along the boom until there is nothing in the lens. */
  backOff(L, o, v, d) {
    while (d > 0.2 && this.lensHits(L, o, v, d)) d -= Math.max(0.04, d * 0.03);
    return Math.max(d, 0.2);
  },

  /** Nobody is drawn from the inside. A traveller who walks through the
      place the camera is standing goes out of the picture until he is past. */
  hideFromLens() {
    const c = this.camera.position, { near, r } = this.lensAt(this.cam.near);
    const m = near + r;
    const show = (obj, hit) => { if (obj.visible === hit) obj.visible = !hit; };
    if (this.mode === 'delve') for (const rec of this.delveRoom.userData.people || []) {
      const y = c.y - this.standAt(rec.wx, rec.wz);
      show(rec.obj, y > -m && y < 1.85 + m && Math.hypot(c.x - rec.wx, c.z - rec.wz) < 0.4 + m);
    }
    this.eachPerson(rec => {
      if (rec.rides) return;
      const y = c.y - rec.obj.position.y;
      let hit = y > -m && y < (rec.box ? 2.4 : rec.beast ? 2.3 : 1.85) + m;
      if (hit && rec.box) {
        const [hw, back, front] = rec.box, a = rec.heading || 0, dx = c.x - rec.wx, dz = c.z - rec.wz;
        const u = dx * Math.cos(a) - dz * Math.sin(a), v = dx * Math.sin(a) + dz * Math.cos(a);
        hit = Math.abs(u) < hw + m && v > back - m && v < front + m;
      } else if (hit) hit = Math.hypot(c.x - rec.wx, c.z - rec.wz) < 0.4 + m;
      show(rec.obj, hit);
    });
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const y = c.y - e.y;
      show(e.obj, y > -m && y < e.stats.height + m && gapTo(e, c.x, c.z) < m - 0.1);
    }
    show(this.player, this.cam.boom < 0.72);
  },
};

/** The slab test, in the box's own frame. */
function alongBox(b, o, v, far) {
  const c = Math.cos(b.rot), s = Math.sin(b.rot), dx = o.x - b.x, dz = o.z - b.z;
  const O = [dx * c - dz * s, o.y - (b.lo + b.hi) / 2, dx * s + dz * c];
  const V = [v.x * c - v.z * s, v.y, v.x * s + v.z * c], E = [b.hw, (b.hi - b.lo) / 2, b.hd];
  let t0 = 0, t1 = far;
  for (let k = 0; k < 3; k++) {
    if (Math.abs(V[k]) < 1e-6) { if (Math.abs(O[k]) > E[k]) return far; continue; }
    const a = (-E[k] - O[k]) / V[k], e = (E[k] - O[k]) / V[k];
    t0 = Math.max(t0, Math.min(a, e)); t1 = Math.min(t1, Math.max(a, e));
    if (t0 > t1) return far;
  }
  return t0 > 0 ? t0 : far;
}

/** A boulder, as the egg it nearly is. */
function alongRock(q, o, v, far) {
  const ox = (o.x - q.x) / q.rx, oy = (o.y - q.y) / q.ry, oz = (o.z - q.z) / q.rx;
  const vx = v.x / q.rx, vy = v.y / q.ry, vz = v.z / q.rx;
  const a = vx * vx + vy * vy + vz * vz, b = ox * vx + oy * vy + oz * vz, c = ox * ox + oy * oy + oz * oz - 1;
  const D = b * b - a * c;
  if (D < 0 || c < 0) return far;
  const t = (-b - Math.sqrt(D)) / a;
  return t > 0 && t < far ? t : far;
}
