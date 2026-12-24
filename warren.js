/* ============================================================
   WARREN — the plan of the Underthing, as numbers

   Rooms with four sides or eight, and passages between them. A passage is
   given by the two walls it joins, so it always meets them: `under.js`
   cuts the hole where one arrives. Nothing here draws, and nothing here
   needs a browser, so `checks/under.test.mjs` can walk it.

     the grate      a ladder down from the courtyard in Mains
     the pipes      narrow tunnels, at odd angles
     three stairs   black iron, turning, each from the foot of the last
     Grey Twelve    a canyon with the light a long way up
       Downings       where leaves blow in and settle
       Mantle         a small warm room
       Cricklet       a trickle of water, and crickets
       Woods          held up with a great many props
     Vaults         three cracks in the floor, one after another
     Throughbottom  the great room, and the dead machines
     Billows        the maze, with a wind in it, and a door

   He comes in near (0, 0) facing -z. Hardly anything lies over anything
   else: where it does (the stairs, the canal, the bridge) whoever asks says
   how high he is.
   ============================================================ */
const PI = Math.PI, TAU = PI * 2;
const STRIDE = 0.62;                      // how far up a floor can be and still be the one you are on

export const TWELVE = -13.8;
export const LOW = -18;
export const THROUGH = -22;
export const BILLOW = -30;

/* `of` is 4 for a room with walls along the axes, 8 for one with corners
   cut. hx and hz are from the middle to the walls. */
const four = (x, z, hx, hz, y, high, o) => ({ of: 4, x, z, hx, hz, y, high, ...o });
const eight = (x, z, r, y, high, o) => ({ of: 8, x, z, hx: r, hz: r, y, high, ...o });
const PIPES = { name: 'THE UNDERTHING', kind: 'pipes' }, WIND = { name: 'BILLOWS', kind: 'wind' };

export const ROOMS = {
  grate: eight(0, 0, 2.6, 0, 7, PIPES),
  fork: eight(0, -17.4, 3.4, 0, 4.2, PIPES),
  valves: four(13.5, -17.4, 3.6, 3.2, 0, 4.4, PIPES),
  bend: eight(-13.3, -30.7, 3.4, 0, 4.2, PIPES),
  stair1: eight(-13.3, -45.7, 3.6, -4.6, 8.4, { ...PIPES, stair: 0 }),
  stair2: eight(-25.5, -45.7, 3.6, -9.2, 8.4, { ...PIPES, stair: PI / 2 }),
  stair3: eight(-25.5, -57.9, 3.6, -13.8, 8.4, { ...PIPES, stair: 0 }),
  twelve: four(-25.5, -86.5, 5.5, 20, TWELVE, 21, { name: 'THE GREY TWELVE', kind: 'canyon' }),
  downings: eight(-8, -76, 5, TWELVE, 9, { name: 'DOWNINGS', kind: 'leaves' }),
  mantle: four(-11.5, -98, 3, 2.6, TWELVE, 2.9, { name: 'MANTLE', kind: 'home' }),
  cricklet: four(-43.5, -80, 6.5, 2.6, TWELVE, 2.8, { name: 'CRICKLET', kind: 'water' }),
  woods: four(-25.5, -122, 10, 11, TWELVE, 4.6, { name: 'WOODS', kind: 'props' }),
  bricked: four(-4, -124, 6, 5.5, TWELVE, 4.2, { name: 'WOODS', kind: 'rubble' }),
  vaults: four(-25.5, -163, 1.8, 18, LOW, 5.2, { name: 'VAULTS', kind: 'cracks' }),
  through: four(-25.5, -220, 22.5, 30, THROUGH, 24, { name: 'THROUGHBOTTOM', kind: 'machines' }),
  door: four(7.2, -303.6, 1.6, 1.6, BILLOW, 3.0, WIND),
};
/* Billows is a grid with most of the ways left out. */
const node = (i, j) => 'b' + i + j;
for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
  ROOMS[node(i, j)] = eight(-40 + i * 13, -264.6 - j * 13, 2.6, BILLOW, 3.2, WIND);
}

/* [from, side, to, side, width, height of the walls, height of the arch].
   A side is the way it faces, in eighths of a turn: 0 is +z, 2 is +x. */
const N = 4, E = 2, S = 0, W = 6;
const LINKS = [
  ['grate', N, 'fork', S, 2.1, 2.1, 0.8], ['fork', E, 'valves', W, 2.6, 2.1, 1.0], ['fork', 5, 'bend', 1, 2.8, 2.1, 1.1],
  ['bend', N, 'stair1', S, 2.6, 2.1, 1.0],
  ['stair1', W, 'stair2', E, 2.4, 2.1, 0.9], ['stair2', N, 'stair3', S, 2.4, 2.1, 0.9], ['stair3', N, 'twelve', S, 2.6, 2.2, 0.9],
  ['twelve', E, 'downings', W, 2.4, 2.1, 0.9], ['twelve', E, 'mantle', W, 1.3, 1.75, 0.35], ['twelve', W, 'cricklet', E, 1.8, 2.0, 0.5],
  ['twelve', N, 'woods', S, 3.0, 3.0, 0], ['woods', E, 'bricked', W, 2.4, 2.7, 0], ['woods', N, 'vaults', S, 2.6, 3.0, 0],
  ['vaults', N, 'through', S, 2.8, 3.2, 0], ['through', N, 'b00', S, 2.1, 2.2, 0.8, -40],
  ...[['00', E, '10'], ['10', E, '20'], ['20', N, '21'], ['21', E, '31'], ['31', S, '30'], ['00', N, '01'], ['01', N, '02'], ['02', E, '12'],
    ['12', S, '11'], ['11', E, '21'], ['12', N, '13'], ['13', E, '23'], ['23', E, '33'], ['21', 3, '32'], ['02', N, '03'], ['23', S, '22']]
    .map(([a, s, b]) => ['b' + a, s, 'b' + b, (s + 4) % 8, 2.0, 1.8, 0.75]),
  ['b33', E, 'door', W, 2.0, 1.8, 0.75],
];
/* Ways that go nowhere any more: what stops them, and how far along. */
export const BLOCKED = [['b30', E, 'fall'], ['b03', W, 'bars'], ['b22', W, 'narrow'], ['b32', N, 'fall'], ['b13', N, 'bars'], ['fork', N, 'bars'], ['valves', E, 'narrow'], ['downings', 3, 'fall'], ['through', W, 'fall']]
  .map(([room, side, by]) => ({ room, side, by, w: 1.9, h: 1.8, rise: 0.7, len: 4 }));

/** The middle of one side of a room, `along` it by so much, and the way out. */
export function side(r, k, along) {
  const a = k * PI / 4, nx = Math.sin(a), nz = Math.cos(a), sq = r.of === 4;
  const out = sq ? Math.abs(nx) * r.hx + Math.abs(nz) * r.hz : r.hx;
  const p = [r.x + nx * out, r.z + nz * out];
  if (along !== undefined) p[Math.abs(nx) > 0.5 ? 1 : 0] = along;
  return { x: p[0], z: p[1], nx, nz };
}
const pass = (ax, az, bx, bz, y0, y1, w, h, rise, o) => {
  const len = Math.hypot(bx - ax, bz - az);
  return { ax, az, bx, bz, y0, y1, w, h, rise, len, dx: (bx - ax) / len, dz: (bz - az) / len, ...o };
};
export const PASSAGES = LINKS.map(([a, sa, b, sb, w, h, rise, at]) => {
  const A = ROOMS[a], B = ROOMS[b], flat = sa % 4 === 0, eighth = sa % 2;
  // straight through the smaller of the two, unless it says where
  const small = Math.min(A.hx, A.hz) < Math.min(B.hx, B.hz) ? A : B, c = eighth ? undefined : at ?? (flat ? small.x : small.z);
  const p = side(A, sa, c), q = side(B, sb, c);
  const head = r => r.stair === undefined ? r.y : r.y + 4.6;
  // a stair is come to at its head and left at its foot
  const y0 = A.y, y1 = head(B);
  return pass(p.x, p.z, q.x, q.z, y0, y1, w, h, rise, { a, b, name: A.name, kind: B.kind === 'wind' ? 'wind' : A.kind === 'pipes' ? 'pipes' : 'halls' });
});
for (const q of BLOCKED) {
  const r = ROOMS[q.room], p = side(r, q.side);
  Object.assign(q, pass(p.x, p.z, p.x + p.nx * q.len, p.z + p.nz * q.len, r.y, r.y, q.w, q.h, q.rise, { a: q.room, name: r.name, kind: r.kind }));
}
export const TUNNELS = [...PASSAGES, ...BLOCKED];

/* ---- the iron stairs ---- */
export const FLIGHT = { r: 2.05, drop: 4.6, half: 0.45, steps: 24 };
export const STAIRS = Object.values(ROOMS).filter(r => r.stair !== undefined).map(r => ({
  x: r.x, z: r.z, y0: r.y, y1: r.y + FLIGHT.drop, at: r.stair, top: r.stair - FLIGHT.half, turn: TAU - FLIGHT.half * 2, out: r.hx,
}));

/* ---- Vaults ---- */
export const CRACKS = [[-153, 2.7, 0.18], [-160.6, 3.0, -0.22], [-168.4, 3.2, 0.12]].map(([z, wide, skew]) => ({ z, wide, skew }));
/** Which crack is under a place, or null. */
export function crackAt(x, z) {
  return CRACKS.find(c => Math.abs(z - c.z - c.skew * (x - ROOMS.vaults.x)) < c.wide / 2) || null;
}

/* ---- Throughbottom ---- */
export const CANAL = { z0: -222, z1: -214, y: -29, bed: 7, x0: -48, x1: -3 };
export const BRIDGE = { x: -31, hw: 1.5 };
/* Two banks of rubble by which to climb out of it: x runs from the foot to
   the head, against one wall or the other. */
export const BANKS = [[-216, -214], [-222, -220]].map(([z0, z1]) => ({ z0, z1, foot: -36, head: -46 }));

export const START_IN = { x: 0, z: 0.5 };
export const LADDER = { x: 0, z: 2.3 };
export const LAST_DOOR = { x: 8.7, z: -303.6 };
export const BACK_IN = { x: 6.9, z: -303.6 };

const inRoom = (r, x, z, more) => {
  const dx = Math.abs(x - r.x), dz = Math.abs(z - r.z);
  return dx < r.hx + more && dz < r.hz + more && (r.of === 4 || (dx + dz) * Math.SQRT1_2 < r.hx + more);
};
const ALL = Object.values(ROOMS);
export function roomAt(x, z) { return ALL.find(r => inRoom(r, x, z, 0.1)) || null; }
/** What the place is called, for the corner of the screen. */
export function nameOf(x, z) {
  const r = roomAt(x, z);
  if (r) return r.name;
  const t = TUNNELS.find(q => along(q, x, z, 0.3) !== null);
  return t ? t.name : 'THE UNDERTHING';
}
/** How far down a passage a place is, or null if it is not in it. */
function along(q, x, z, more) {
  const dx = x - q.ax, dz = z - q.az, t = dx * q.dx + dz * q.dz;
  return t < -0.02 || t > q.len + 0.02 || Math.abs(dx * q.dz - dz * q.dx) > q.w / 2 + more ? null : t;
}

/** The floor under a place, for whoever's feet are at `from`. The highest
    that he could step up to, and if there is none, the lowest there is. */
export function underFloor(x, z, from) {
  const top = from + STRIDE;
  let best = -Infinity, low = Infinity;
  const at = y => { if (y <= top && y > best) best = y; if (y < low) low = y; };
  for (const r of ALL) {
    if (!inRoom(r, x, z, 0.1)) continue;
    if (r === ROOMS.vaults && crackAt(x, z)) { at(LOW - 30); continue; }
    if (r === ROOMS.through && z > CANAL.z0 && z < CANAL.z1) {
      at(CANAL.y);
      if (Math.abs(x - BRIDGE.x) < BRIDGE.hw) at(THROUGH);
      for (const b of BANKS) if (z > b.z0 && z < b.z1 && x < b.foot) at(CANAL.y + CANAL.bed * Math.min(1, (b.foot - x) / (b.foot - b.head)));
      continue;
    }
    at(r.y);
  }
  for (const q of TUNNELS) {
    const t = along(q, x, z, 0.1);
    if (t !== null) at(q.y0 + (q.y1 - q.y0) * Math.max(0, Math.min(1, t / q.len)));
  }
  for (const s of STAIRS) {
    const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz);
    if (d > s.out + 0.1) continue;
    const u = dx * Math.sin(s.at) + dz * Math.cos(s.at), v = dx * Math.cos(s.at) - dz * Math.sin(s.at);
    if (u > 0.4 && Math.abs(v) < 0.75) at(s.y1);                          // the landing, and the bridge to it
    if (d > FLIGHT.r + 0.05) continue;
    const q = ((s.top - Math.atan2(dx, dz)) % TAU + TAU) % TAU;
    at(q <= s.turn ? s.y1 - FLIGHT.drop * q / s.turn : s.y1);
  }
  return best > -Infinity ? best : low < Infinity ? low : from;
}

/* ---- what is lying about ---- */
export const FINDS = {
  feather: { x: -23.4, z: -84.2, y: TWELVE, name: 'AN OWL FEATHER', note: 'GREY, AND SOFT AT THE EDGES' },
  bottle: { x: -0.2, z: -127.4, y: TWELVE + 0.78, name: 'A BLUE GLASS BOTTLE', note: 'SOMEBODY KEPT INK IN IT ONCE' },
  gear: { x: -9.4, z: -243.6, y: THROUGH, name: 'A SMALL BRASS GEAR', note: 'IT HAS ALL ITS TEETH' },
};
/* Where she is: by the owl until you have spoken, and at home after that. */
export const AURI_AT = { first: { x: -27.6, z: -90.2, yaw: 0.35 }, home: { x: -10.4, z: -98.7, yaw: -1.2 } };
