/* ============================================================
   HALLS — the shell of a house with several rooms in it

   Hollows and Mains are both laid with this. A plan is `rooms`, their inside
   faces, and `doors`, the ways between them; the walls, the frames, what stops
   him and what stops the camera are worked out from those, as they are in the
   Medica. Here a room can also have its floor lower than the next one's, and
   be faced with whatever it likes.

   A room: { x0, x1, z0, z1, high, y, name, wall, low, dado, rail, floor, roof,
   beams }. `y` is its floor and `high` is measured from there. `wall`, `low`
   and `floor` are [layer, tint]; `floor` or `roof` null is left to whoever asked.
   A door: [the wall it is in, 'x' or 'z', where that wall is, where along it,
   how wide, how high its sill is]. Rooms side by side stand 0.2 m apart.
   ============================================================ */

import { L } from './masonry.js';

const THREE = window.THREE;
const PI = Math.PI;
export const OPEN = 2.35, GAP = 0.1;
const WOOD = 0x8a6a48, DARK = 0x4e3a2a, BRASS = 0xb99a55;

/** Which room a place is in; in a doorway, the nearer. */
export const roomAt = (rooms, x, z) => Object.keys(rooms).find(n => { const r = rooms[n]; return x > r.x0 - GAP && x < r.x1 + GAP && z > r.z0 - GAP && z < r.z1 + GAP; }) || Object.keys(rooms)[0];

/** The lowest floor at a place: the sill in a doorway, and otherwise the
    room's own, which may be a thing of several heights (`rise`). */
export const baseOf = (rooms, doors) => (x, z, top, foot) => {
  for (const [w, at, along, wide, sill = 0] of doors) if (Math.abs((w === 'x' ? x : z) - at) < GAP + 0.01 && Math.abs((w === 'x' ? z : x) - along) < wide / 2 + 0.1) return sill;
  const r = rooms[roomAt(rooms, x, z)];
  return r.rise ? r.rise(x, z, top, foot) : r.y || 0;
};

export function shell(k, rooms, doors, way) {
  const { m, rnd, pick } = k, H = { jobs: [], looks: [], lamps: [], seats: [] };
  H.world = (x, y, z) => [m.o[0] + x * m.c + z * m.s, m.o[1] + y, m.o[2] - x * m.s + z * m.c];
  const { world } = H, turn = () => Math.atan2(m.s, m.c);
  H.box = (x, z, hw, hd, hi, yaw = 0) => { const [a, y, b] = world(x, 0, z); k.solid(a, b, hw, hd, turn() + yaw, y, y + hi); };
  H.job = (what, x, z, yaw, o = {}) => { const [a, y, b] = world(x, 0, z); H.jobs.push({ job: what, x: a, y, z: b, yaw: turn() + yaw, ...o }); };
  H.look = (x, z, near, label, text, title = label) => { const [a, y, b] = world(x, 0, z); H.looks.push({ x: a, y, z: b, near, label, title, text }); };
  /* Work on a wall of a room, standing in there and looking at it: +z is
     toward you, and `u` is where along it in the house's own metres. */
  H.on = (name, side, u, fn) => {
    const r = rooms[name], y = r.y || 0;
    if (side === 'back') m.at(u, y, r.z0, 0, fn); else if (side === 'front') m.at(u, y, r.z1, PI, fn);
    else if (side === 'left') m.at(r.x0, y, u, PI / 2, fn); else m.at(r.x1, y, u, -PI / 2, fn);
  };
  const { on } = H;
  H.lamp = (name, side, u, power = 0.9, y = 2.15) => on(name, side, u, () => { k.sconce(0, y, 0, 0.055); const [x, h, z] = world(0, y + 0.1, 0.5); H.lamps.push({ x, y: h, z, power, reach: 12, color: 0xffcf96, room: name }); });

  for (const [name, r] of Object.entries(rooms)) {
    const Y = r.y || 0, T = r.high, [wl, wt] = r.wall, [ll, lt] = r.low || r.wall, rail = r.rail || DARK, dado = r.low ? r.dado || 1.3 : 0;
    for (const side of ['back', 'front', 'left', 'right']) {
      const flat = side === 'back' || side === 'front', plane = { back: r.z0, front: r.z1, left: r.x0, right: r.x1 }[side], [a, b] = flat ? [r.x0, r.x1] : [r.z0, r.z1];
      // [where, how wide, sill, how high], heights from this room's floor
      const holes = doors.filter(d => (d[0] === 'z') === flat && Math.abs(d[1] - plane) < 0.15 && d[2] > a && d[2] < b).map(d => [d[2], d[3], (d[4] || 0) - Y, OPEN]);
      if (way && name === way.room && side === way.side) holes.push([way.u, way.w, 0, way.h || OPEN]);
      const dim = y => 1 - 0.24 * (y - dado) / (T - dado);              // by height, so that the piece over a door matches the wall beside it
      const piece = (u0, u1, y0, y1) => {
        if (u1 - u0 < 0.01 || y1 - y0 < 0.01) return;
        on(name, side, (u0 + u1) / 2, () => {
          const h = (u1 - u0) / 2, d = Math.min(dado, y1), lo = Math.max(y0, d);
          if (y0 < d) {
            k.wall([-h, y0, 0], [h, y0, 0], [h, d, 0], [-h, d, 0], ll, lt, { sh: [0.68, 0.68, 0.98, 0.98] });
            m.as('trim', () => { if (d === dado) m.box(0, d + 0.02, 0.02, h * 2, 0.08, 0.06, L.BEAM, rail, { skip: 'blr' }); if (y0 === 0) m.box(0, 0.08, 0.015, h * 2, 0.16, 0.03, L.BEAM, rail, { skip: 'bdlr' }); });
          }
          if (y1 > lo) k.wall([-h, lo, 0], [h, lo, 0], [h, y1, 0], [-h, y1, 0], wl, wt, { sh: [dim(lo), dim(lo), dim(y1), dim(y1)] });
          const [x, , z] = world(0, 0, -0.05);
          k.solid(x, z, h, 0.05, turn(), Y + y0 - (y0 ? 0 : 1), y1 === T ? Y + T + 4 : Y + y1); k.bars[k.bars.length - 1].bare = true;
        });
      };
      let u = a, over = 0;
      holes.sort((p, q) => p[0] - q[0] || p[2] - q[2]);
      for (const [n, [c, w, sill, tall]] of holes.entries()) {        // one may be right over another, a floor or more up
        const top = sill + tall, more = holes[n + 1] && holes[n + 1][0] === c;
        piece(u, c - w / 2, 0, T); piece(c - w / 2, c + w / 2, over, sill); if (!more) piece(c - w / 2, c + w / 2, top, T); u = c + w / 2; over = more ? top : 0;
        on(name, side, c, () => m.at(0, sill, 0, 0, () => {             // the frame of it, and half the thickness of the wall
          const e = w / 2, tint = r.frame || rail;
          m.quad([-e, 0, 0], [-e, 0, -GAP], [-e, tall, -GAP], [-e, tall, 0], L.BEAM, tint, { sh: 0.8 }); m.quad([e, 0, -GAP], [e, 0, 0], [e, tall, 0], [e, tall, -GAP], L.BEAM, tint, { sh: 0.8 });
          m.quad([-e, tall, 0], [-e, tall, -GAP], [e, tall, -GAP], [e, tall, 0], L.BEAM, tint, { sh: 0.6 });
          m.quad([-e, 0, 0], [e, 0, 0], [e, 0, -GAP], [-e, 0, -GAP], L.FLAG, 0x8f887c);
          m.as('trim', () => { for (const q of [-1, 1]) m.box(q * (e + 0.08), tall / 2, 0.035, 0.16, tall, 0.09, L.BEAM, tint, { skip: 'bd' }); m.box(0, tall + 0.09, 0.04, w + 0.40, 0.18, 0.11, L.BEAM, tint, { skip: 'b' }); });
        }));
      }
      piece(u, b, 0, T);
    }
    // the floor, darker along the walls
    if (r.floor) {
      const [fl, ft] = r.floor, nx = Math.ceil((r.x1 - r.x0) / 1.6), nz = Math.ceil((r.z1 - r.z0) / 1.6), X = i => r.x0 + (r.x1 - r.x0) * i / nx, Z = j => r.z0 + (r.z1 - r.z0) * j / nz;
      const dim = (x, z) => 1 - 0.30 * Math.pow(1 - Math.min(1, Math.min(x - r.x0, r.x1 - x, z - r.z0, r.z1 - z) / 1.5), 2);
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const c = [[X(i), Z(j + 1)], [X(i + 1), Z(j + 1)], [X(i + 1), Z(j)], [X(i), Z(j)]]; m.quad(...c.map(([x, z]) => [x, Y, z]), fl, ft, { u0: X(i), v0: -Z(j + 1), sh: c.map(q => dim(...q)) }); }
    }
    if (r.roof === null) continue;
    const top = Y + T;
    k.wall([r.x1, top, r.z1], [r.x0, top, r.z1], [r.x0, top, r.z0], [r.x1, top, r.z0], r.roofed || L.PLASTER, r.roof || 0xcfc8b8, { sh: 0.75 });
    if (r.beams) m.as('trim', () => { const n = Math.max(1, Math.round((r.z1 - r.z0) / 2.2)); for (let i = 0; i < n; i++) m.box((r.x0 + r.x1) / 2, top - 0.13, r.z0 + (i + 0.5) * (r.z1 - r.z0) / n, r.x1 - r.x0, 0.26, 0.22, L.BEAM, r.beams, { skip: 'ulr' }); });
  }
  if (way) on(way.room, way.side, way.u, () => {                 // the door he came in by, standing open on the day
    const w = way.w / 2, h = way.h || OPEN, [x, , z] = world(0, 0, -0.1);
    k.mind([-w, 0, -GAP], [w, 0, -GAP], [w, h, -GAP], [-w, h, -GAP]); k.panes.push([world(-w, 0, -GAP), world(w, 0, -GAP), world(w, h, -GAP), world(-w, h, -GAP)]);
    k.solid(x, z, w + 0.05, 0.05, turn(), -1, way.top || 9); k.bars[k.bars.length - 1].bare = true;
  });

  /* ---------------- things there are several of ---------------- */
  H.paper = (x, y, z, yaw = 0, w = 0.21, d = 0.29) => m.box(x, y + 0.004, z, w, 0.007, d, L.PLASTER, pick([0xf0e8d0, 0xe8dec4]), { yaw, skip: 'd' });
  H.papers = (x, y, z, n) => { for (let i = 0; i < n; i++) H.paper(x + (rnd() - 0.5) * 0.02, y + i * 0.007, z, (rnd() - 0.5) * 0.3); };
  H.ink = (x, y, z) => m.turned(x, y, z, [[0.035, 0], [0.04, 0.04], [0.02, 0.05]], 8, L.IRON, 0x2a2c30, { lid: L.IRON });
  const COVERS = [0x5a3a2c, 0x3a4a3c, 0x6a5a3a, 0x3a3f52, 0x7a4a38, 0x4a3a2c];
  H.books = (x, y, z, n) => { for (let i = 0; i < n; i++) m.box(x, y + 0.02 + i * 0.045, z, 0.24, 0.04, 0.32, L.CLOTH, COVERS[(i * 5 + n) % 6], { yaw: (rnd() - 0.5) * 0.5 }); };
  H.ledger = (x, y, z) => { m.box(x, y + 0.006, z, 0.72, 0.012, 0.48, L.CLOTH, 0x4a3428); for (const q of [-1, 1]) { m.box(x + q * 0.17, y + 0.03, z, 0.33, 0.05, 0.44, L.PLASTER, 0xf0e8d0, { lean: q * -0.05 }); for (let i = 0; i < 9; i++) m.box(x + q * 0.17, y + 0.058, z - 0.16 + i * 0.04, 0.2 + (i * q * 7 % 5) * 0.012, 0.002, 0.008, L.PLASTER, 0x5a4a3c, { lean: q * -0.05, skip: 'dlrfb' }); } };
  /* A row of books, or of boxes of paper, along a wall. */
  H.shelf = (len, ys, o = {}) => {
    for (const y of ys) {
      m.as('trim', () => m.box(0, y, 0.16, len, 0.04, 0.30, L.PLANK, o.wood || DARK, { skip: 'b' }));
      m.as('fine', () => { for (let e = -len / 2 + 0.08; e < len / 2 - 0.12;) { if (rnd() > (o.full ?? 0.9)) { e += 0.16; continue; } const h = 0.20 + rnd() * 0.10, w = 0.035 + rnd() * 0.045; m.box(e + w / 2, y + 0.02 + h / 2, 0.14, w, h, 0.18, L.CLOTH, pick(COVERS), { skip: 'bd' }); e += w + 0.004; } });
    }
    m.as('trim', () => { const h = Math.max(...ys) + 0.4; for (const q of [-1, 1]) m.box(q * (len / 2 + 0.03), h / 2, 0.17, 0.06, h, 0.34, L.PLANK, o.wood || DARK, { skip: 'bd' }); m.box(0, h, 0.17, len + 0.14, 0.06, 0.38, L.PLANK, o.wood || DARK, { skip: 'b' }); });
    H.box(0, 0.17, len / 2 + 0.06, 0.18, 2.5);
  };
  /* A bench against a wall, and places on it. */
  H.settle = (len, tint = WOOD) => {
    m.as('trim', () => { m.box(0, 0.44, 0.30, len, 0.05, 0.40, L.PLANK, tint); m.box(0, 0.88, 0.08, len, 0.24, 0.04, L.PLANK, tint, { skip: 'b' }); for (const q of [-1, 0, 1]) m.box(q * (len / 2 - 0.15), 0.21, 0.30, 0.06, 0.42, 0.34, L.BEAM, DARK, { skip: 'ud' }); });
    H.box(0, 0.28, len / 2, 0.22, 0.6);
    for (let i = 0, n = Math.floor(len / 0.85); i < n; i++) { const [x, y, z] = world((i + 0.5 - n / 2) * 0.85, 0, 0.32); H.seats.push({ x, y, z, yaw: turn(), sit: 0.47 }); }
  };
  /* A table of drawers with somebody's side at -z, where he sits. */
  H.desk = (w, d, tint = WOOD, top = 0.79) => {
    m.box(0, top - 0.03, 0, w, 0.06, d, L.PLANK, tint); for (const q of [-1, 1]) m.box(q * (w / 2 - 0.26), (top - 0.06) / 2, 0, 0.44, top - 0.06, d - 0.14, L.PLANK, tint, { skip: 'du', foot: 0.7 });
    m.as('trim', () => m.box(0, 0.44, d / 2 - 0.08, w - 0.5, 0.60, 0.03, L.PLANK, tint)); H.box(0, 0, w / 2, d / 2, 0.9);
  };
  /* A chair with a back, for somebody looking toward +z. */
  H.chair = (x, z, tint = DARK, tall = 1.1, yaw = 0) => m.at(x, 0, z, yaw, () => {
    m.as('fine', () => { m.box(0, 0.44, 0, 0.48, 0.05, 0.44, L.PLANK, tint); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) m.box(a * 0.20, b < 0 ? tall / 2 : 0.21, b * 0.19, 0.045, b < 0 ? tall : 0.42, 0.045, L.BEAM, tint, { skip: 'd' }); m.box(0, tall - 0.22, -0.20, 0.40, 0.40, 0.03, L.PLANK, tint); });
    const [a, y, b] = world(0, 0, 0); k.post(a, b, 0.22, y, y + 0.5);
  });
  return H;
}

/** Every wall one clean spot of the plaster sheet, with none of the damp the streets have. */
export function clean(g) {
  g.traverse(o => { const a = o.isMesh && o.geometry.attributes.aTile; if (a) for (let i = 0; i < a.count; i++) if (a.getZ(i) === L.PLASTER) a.setXY(i, 0.31, 0.62); });
  return g;
}

/** A panel that is painted when it is wanted and can be painted again: a
    slate, a list. `set` is given something to compare and something to draw. */
export function painted(w, h, px, x, y, z, yaw) {
  const c = document.createElement('canvas'); c.width = Math.round(w * px); c.height = Math.round(h * px);
  const t = new THREE.CanvasTexture(c), o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, color: 0xd8d4ca }));
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; o.position.set(x, y, z); o.rotation.y = yaw;
  o.userData.set = (key, draw) => { if (o.userData.key === key) return; o.userData.key = key; draw(c.getContext('2d'), c.width, c.height); t.needsUpdate = true; };
  return o;
}

/** Four of a room's lights go about with him, to the nearest lamps in the room
    he is in. A lamp gives its light up by degrees, so none is seen to go out. */
export function followLamps(u, p, here, from = 1, n = 4) {
  const near = u.lit.map(q => ({ q, d: Math.hypot(q.x - p.x, q.z - p.z, Math.max(0, Math.abs(q.y - 2.2 - (p.y || 0)) - 1.2)) + (q.room === here ? 0 : 5) })).sort((a, b) => a.d - b.d), edge = near[n] ? near[n].d : 99;
  for (let i = 0; i < n && near[i]; i++) { const { q, d } = near[i], l = u.lights[from + i]; l.position.set(q.x, q.y, q.z); l.userData.full = q.power * Math.max(0, Math.min(1, (edge - d) / 2 + 0.12)); }
}
export { WOOD, DARK, BRASS };
