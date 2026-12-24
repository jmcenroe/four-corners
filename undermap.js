/* ============================================================
   UNDERMAP — the map of the Underthing

   Drawn from the numbers in `warren.js`, so it cannot disagree with the
   place. A room or a passage goes on it once he has stood in it, and a way
   he has seen the mouth of but not taken is a pair of broken lines, which is
   the thing you want to know when you are lost.

   What he has walked is `f.under.seen`: a room by its name in `ROOMS`, a
   passage by the two it joins. The first half of this file is that, and
   needs no browser; the second draws.
   ============================================================ */
import { ROOMS, PASSAGES, BLOCKED, STAIRS, FLIGHT, CRACKS, CANAL, BRIDGE, BANKS, LADDER, LAST_DOOR, AURI_AT, roomAt } from './warren.js';

const TAU = Math.PI * 2;
const ID = new Map(Object.entries(ROOMS).map(([id, r]) => [r, id]));
const wayId = q => q.a + '/' + q.b;

/** What he is standing in, by the name it has on file, or null. */
export function underSpot(x, z) {
  const r = roomAt(x, z);
  if (r) return ID.get(r);
  for (const q of PASSAGES) {
    const dx = x - q.ax, dz = z - q.az, t = dx * q.dx + dz * q.dz;
    if (t >= 0 && t <= q.len && Math.abs(dx * q.dz - dz * q.dx) < q.w / 2 + 0.3) return wayId(q);
  }
  return null;
}

/** Everywhere he can be come from `from` without going by way of `shut`. */
function reached(from, shut) {
  const been = new Set([from]), todo = [from];
  while (todo.length) {
    const at = todo.pop();
    for (const q of PASSAGES) {
      if (q.a !== at && q.b !== at) continue;
      const on = q.a === at ? q.b : q.a;
      if (wayId(q) === shut || on === shut || been.has(on)) continue;
      been.add(on); todo.push(on);
    }
  }
  return been;
}

/** A file from before there was a map says where he has been by what he did
    there. Whatever he cannot have got there without passing goes on it. */
export function recallUnder(u) {
  if (u.seen) return u.seen;
  const seen = u.seen = {}, found = u.found || {};
  const at = Object.entries({ twelve: found.feather || u.met, bricked: found.bottle, through: found.gear, door: u.open }).filter(q => q[1]).map(q => q[0]);
  if (!at.length) return seen;
  for (const id of [...Object.keys(ROOMS), ...PASSAGES.map(wayId)]) {
    if (id === 'grate' || at.includes(id)) { seen[id] = 1; continue; }
    const without = reached('grate', id);
    if (at.some(q => !without.has(q))) seen[id] = 1;
  }
  return seen;
}

/** The rooms and passages he has walked, and the mouths of those he has not. */
export function underKnown(seen) {
  const rooms = Object.entries(ROOMS).filter(([id]) => seen[id]), ways = [], mouths = [];
  for (const q of PASSAGES) {
    if (seen[wayId(q)]) { ways.push(q); continue; }
    if (seen[q.a]) mouths.push({ x: q.ax, z: q.az, dx: q.dx, dz: q.dz, w: q.w, len: q.len, y: q.y0 });
    if (seen[q.b]) mouths.push({ x: q.bx, z: q.bz, dx: -q.dx, dz: -q.dz, w: q.w, len: q.len, y: q.y1 });
  }
  return { rooms, ways, mouths, stopped: BLOCKED.filter(q => seen[q.room]), all: Object.keys(ROOMS).length };
}

/* What is worth saying about a place, by its kind. */
const NOTES = {
  pipes: 'Old pipes, under the courtyard', canyon: 'The light is a long way up', leaves: 'Where the leaves blow in',
  home: 'Somebody lives here', water: 'Water, and crickets', props: 'Held up with a great many props',
  rubble: 'A room with windows, bricked up', cracks: 'Three cracks in the floor. Run, and jump',
  machines: 'The dead machines', wind: 'A maze. The wind comes from the far end of it',
};
export const underTitle = (id, r) => id === 'grate' ? 'THE GRATE' : id === 'door' ? 'THE LAST DOOR'
  : r.stair !== undefined ? 'IRON STAIR' : r.kind === 'pipes' ? 'THE PIPES' : r.name;
export function underNote(id, r) {
  if (id === 'grate') return 'The way out, up the ladder';
  if (r.stair !== undefined) return `Down to ${Math.round(-r.y)} m under the grate`;
  return `${id === 'door' ? 'Out of the maze' : NOTES[r.kind]}${r.y ? `. ${Math.round(-r.y)} m down` : ''}`;
}

/** The paper: how much of the plan's ground it covers, for a window w by h.
    It runs on past the grate so that the buttons do not lie over it. */
export function underPaper(w, h) {
  const halfZ = 190, halfX = Math.max(62, halfZ * w / h);
  return { halfX, halfZ, cx: -15.5, cz: -140 };
}

/* ---- drawing ---- */
const INK = '#34261a';

/** Bare paper with the tooth the big map has. It meets itself at every edge. */
export function makePaper() {
  const S = 512, cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const c = cv.getContext('2d'), img = c.createImageData(S, S), d = img.data;
  const roll = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  // `n` patches across the sheet, a whole number of them so that it repeats
  const noise = (px, py, n) => {
    const x = px * n / S, y = py * n / S, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
    return (roll(i, j) * (1 - u) + roll((i + 1) % n, j) * u) * (1 - v) + (roll(i, (j + 1) % n) * (1 - u) + roll((i + 1) % n, (j + 1) % n) * u) * v;
  };
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const grain = noise(i, j, 215) * 0.45 + noise(i, j, 46) * 0.4 + noise(i, j, 7) * 0.15;
    const k = (j * S + i) * 4, on = 1 - (grain - 0.5) * 0.12;
    d[k] = 224 * on; d[k + 1] = 209 * on; d[k + 2] = 178 * on; d[k + 3] = 255;
  }
  c.putImageData(img, 0, 0);
  return cv;
}

const corners = r => {
  if (r.of === 4) return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [r.x + a * r.hx, r.z + b * r.hz]);
  const R = r.hx / Math.cos(Math.PI / 8);
  return Array.from({ length: 8 }, (_, i) => { const a = (i + 0.5) * TAU / 8; return [r.x + Math.sin(a) * R, r.z + Math.cos(a) * R]; });
};
/** A strip along a way, from t0 to t1 of it, in plan. */
const strip = (x, z, dx, dz, w, t0, t1) => [[t0, -1], [t1, -1], [t1, 1], [t0, 1]].map(([t, e]) => [x + dx * t + dz * e * w / 2, z + dz * t - dx * e * w / 2]);

/* Rock is a band of short strokes round everything, as on an old plan: it
   says inside from out without a word. */
function hatch(c, k) {
  const S = 26, cv = document.createElement('canvas'), q = Math.min(2, window.devicePixelRatio || 1);
  cv.width = cv.height = S * q;
  const h = cv.getContext('2d');
  h.scale(q, q);
  h.strokeStyle = 'rgba(52,38,26,.5)'; h.lineWidth = Math.max(0.7, Math.min(1.1, k * 0.12)); h.lineCap = 'round';
  h.beginPath();
  for (let i = -S; i < S * 2; i += 6.5) { h.moveTo(i, S + 1); h.lineTo(i + S + 2, -1); }
  h.stroke();
  const p = c.createPattern(cv, 'repeat');
  p.setTransform(new DOMMatrix().scale(1 / q));
  return p;
}

/** The plan of what he knows. `X` and `Z` take a place to the sheet, `k` is
    pixels to the metre there, `u` how heavy the pen is. */
export function drawUnder(c, { X, Z, k, u, known, steps }) {
  const { rooms, ways, mouths, stopped } = known;
  const trace = pts => { pts.forEach(([x, z], i) => i ? c.lineTo(X(x), Z(z)) : c.moveTo(X(x), Z(z))); c.closePath(); };
  const line = (...pts) => pts.forEach(([x, z], i) => i ? c.lineTo(X(x), Z(z)) : c.moveTo(X(x), Z(z)));
  const ring = (x, z, r) => { c.moveTo(X(x) + r * k, Z(z)); c.arc(X(x), Z(z), r * k, 0, TAU); };
  const everything = more => {
    c.beginPath();
    for (const [, r] of rooms) trace(corners(r));
    for (const q of ways) trace(strip(q.ax, q.az, q.dx, q.dz, q.w, -more, q.len + more));
    for (const q of stopped) trace(strip(q.ax, q.az, q.dx, q.dz, q.w, -more, 2));
  };
  c.save();
  c.lineJoin = 'round';
  everything(0);
  c.lineWidth = Math.max(9, 3.4 * k); c.strokeStyle = hatch(c, k); c.stroke();
  c.lineWidth = 4.2 * u; c.strokeStyle = INK; c.stroke();
  // the floors go on over the ink, which opens every doorway by itself
  for (const [, r] of rooms) { c.beginPath(); trace(corners(r)); c.fillStyle = tone(r.y); c.fill(); }
  const pass = (q, end) => {
    const g = c.createLinearGradient(X(q.ax), Z(q.az), X(q.bx), Z(q.bz));
    g.addColorStop(0, tone(q.y0)); g.addColorStop(1, tone(q.y1));
    c.beginPath(); trace(strip(q.ax, q.az, q.dx, q.dz, q.w, -0.25, end)); c.fillStyle = g; c.fill();
  };
  for (const q of ways) pass(q, q.len + 0.25);
  for (const q of stopped) pass(q, 2);

  // what is on the floor
  c.lineCap = 'round'; c.strokeStyle = 'rgba(52,38,26,.6)'; c.lineWidth = 1.1 * u;
  const has = new Set(rooms.map(q => q[0]));
  for (const s of STAIRS) {
    if (!has.has(ID.get(roomAt(s.x, s.z)))) continue;
    c.beginPath(); ring(s.x, s.z, FLIGHT.r); ring(s.x, s.z, 0.35);
    for (let i = 0; i < 16; i++) { const a = i * TAU / 16; line([s.x + Math.sin(a) * 0.35, s.z + Math.cos(a) * 0.35], [s.x + Math.sin(a) * FLIGHT.r, s.z + Math.cos(a) * FLIGHT.r]); }
    c.stroke();
  }
  if (has.has('vaults')) {
    const r = ROOMS.vaults, W = r.hx;
    c.fillStyle = 'rgba(42,30,21,.86)';
    for (const q of CRACKS) {
      const at = (x, e) => [r.x + x, q.z + q.skew * x + e * q.wide / 2 + Math.sin(x * 5 + q.z) * 0.16];
      const xs = [-1, -0.5, 0, 0.5, 1].map(e => e * W);
      c.beginPath(); trace([...xs.map(x => at(x, -1)), ...xs.reverse().map(x => at(x, 1))]); c.fill();
    }
  }
  if (has.has('through')) {
    const { x0, x1, z0, z1 } = CANAL;
    c.beginPath(); trace([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]); c.fillStyle = 'rgba(96,82,62,.45)'; c.fill(); c.stroke();
    c.beginPath();
    for (const b of BANKS) for (let x = b.head; x < b.foot; x += 1.2) line([x, b.z0 + 0.3], [x, b.z1 - 0.3]);
    c.stroke();
    // the wheel on its side in it, the pillars, the block of iron and the cogs
    c.beginPath(); trace([[-19.8, -219.4], [-9.2, -219.4], [-9.2, -217], [-19.8, -217]]);
    for (let x = -18.6; x < -9.4; x += 1.2) line([x, -219.4], [x, -217]);
    for (const x of [-41, -25.5, -10]) { ring(x, -230, 2); ring(x, -230, 1.3); }
    trace([[-13.7, -241], [-7.3, -241], [-7.3, -236.2], [-13.7, -236.2]]);
    for (const [x, z, R] of [[-34.5, -238.4, 2.4], [-20.8, -238.6, 2.3], [-19.2, -204.5, 1.9], [-43.4, -206, 2.6], [-6.4, -205.4, 1.7]]) {
      ring(x, z, R * 0.72); ring(x, z, R * 0.24);
      for (let i = 0; i < 12; i++) { const a = i * TAU / 12; line([x + Math.sin(a) * R * 0.72, z + Math.cos(a) * R * 0.72], [x + Math.sin(a) * R, z + Math.cos(a) * R]); }
    }
    c.stroke();
    const b = BRIDGE;
    c.beginPath(); trace([[b.x - b.hw, z0 - 0.6], [b.x + b.hw, z0 - 0.6], [b.x + b.hw, z1 + 0.6], [b.x - b.hw, z1 + 0.6]]); c.fillStyle = tone(-10); c.fill(); c.stroke();
  }
  c.beginPath();
  if (has.has('woods')) for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) if ((i * 5 + j * 3) % 7) ring(ROOMS.woods.x - 7.5 + i * 5, ROOMS.woods.z - 9 + j * 4.5, 0.34);
  if (has.has('cricklet')) for (const z of [-82.1, -81.7, -81.3]) for (let x = -48; x < -40; x += 2) { c.moveTo(X(x), Z(z)); c.quadraticCurveTo(X(x + 0.5), Z(z - 0.3), X(x + 1), Z(z)); }
  if (has.has('downings')) for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 1 + i * 0.32, x = ROOMS.downings.x + Math.sin(a) * r, z = ROOMS.downings.z + Math.cos(a) * r; line([x - 0.3, z + 0.2], [x + 0.3, z - 0.2]); }
  c.stroke();

  // ways that are stopped: the way in, and a cross where it ends
  c.strokeStyle = INK; c.lineWidth = 1.9 * u;
  c.beginPath();
  for (const q of stopped) { const [a, b, d, e] = strip(q.ax, q.az, q.dx, q.dz, q.w * 0.8, 0.5, 1.8); line(a, d); line(b, e); }
  c.stroke();

  /* A way he has not taken: the wall is open and two broken lines go off,
     never far enough to say where. */
  for (const q of mouths) {
    c.beginPath(); trace(strip(q.x, q.z, q.dx, q.dz, q.w, -0.25, Math.max(0.8, 6 / k))); c.fillStyle = tone(q.y); c.fill();
  }
  c.strokeStyle = '#9e3426'; c.lineWidth = 2 * u; c.setLineDash([3 * u, 3.6 * u]);
  c.beginPath();
  for (const q of mouths) { const [a, b, d, e] = strip(q.x, q.z, q.dx, q.dz, q.w, 0, Math.min(3.4, q.len * 0.45)); line(a, b); line(e, d); }
  c.stroke(); c.setLineDash([]);

  // the last of his own steps, the oldest going first
  c.lineWidth = 2.1 * u; c.lineCap = 'butt';          // round ends would show as beads where two overlap
  for (let i = 2; i < steps.length; i += 2) {
    if (Math.hypot(steps[i] - steps[i - 2], steps[i + 1] - steps[i - 1]) > 5) continue;      // he fell, and climbed
    c.strokeStyle = `rgba(138,74,34,${(0.15 + 0.7 * i / steps.length).toFixed(2)})`;
    c.beginPath(); line([steps[i - 2], steps[i - 1]], [steps[i], steps[i + 1]]); c.stroke();
  }
  c.restore();
}
/** The floor's colour: paler near the top, browner the further down. */
function tone(y) {
  const t = Math.min(1, -y / 30);
  return `rgb(${Math.round(240 - 38 * t)},${Math.round(229 - 44 * t)},${Math.round(204 - 54 * t)})`;
}

/** The symbols on it: [mark, x, z, name, note]. */
export function underMarks(u) {
  const list = [['grate', LADDER.x, LADDER.z - 1.2, 'THE GRATE', 'The way out, up the ladder']];
  if (u.seen.door) list.push([u.open ? 'doorOpen' : 'doorShut', LAST_DOOR.x, LAST_DOOR.z, 'THE LAST DOOR', u.open ? 'Open. The oldest of the Stacks are behind it' : u.key ? 'Locked, and you have the key' : 'Locked. Somebody down here will have the key']);
  if (u.met && u.seen.mantle) list.push(['auri', AURI_AT.home.x, AURI_AT.home.z, 'AURI', 'At home in Mantle']);
  return list;
}

/** The dial: the same plan in lamplight, turned with the view by whoever
    calls, by `turn`. The middle of it is him; `scale` is pixels to the metre, and
    `auri` is where she stands, if they have met. */
export function dialUnder(c, { x, z, scale, reach, turn, seen, auri }) {
  const { rooms, ways, mouths, stopped } = underKnown(seen);
  const trace = pts => { pts.forEach(([a, b], i) => i ? c.lineTo((a - x) * scale, (b - z) * scale) : c.moveTo((a - x) * scale, (b - z) * scale)); c.closePath(); };
  c.beginPath();
  for (const [, r] of rooms) trace(corners(r));
  for (const q of ways) trace(strip(q.ax, q.az, q.dx, q.dz, q.w, 0, q.len));
  for (const q of stopped) trace(strip(q.ax, q.az, q.dx, q.dz, q.w, 0, 1.4));
  c.lineJoin = 'round'; c.lineWidth = 7; c.strokeStyle = '#c8b288'; c.stroke();
  for (const [, r] of rooms) { c.beginPath(); trace(corners(r)); c.fillStyle = '#5b5040'; c.fill(); }
  c.fillStyle = '#5b5040';
  for (const q of ways) { c.beginPath(); trace(strip(q.ax, q.az, q.dx, q.dz, q.w, -0.4, q.len + 0.4)); c.fill(); }
  for (const q of stopped) { c.beginPath(); trace(strip(q.ax, q.az, q.dx, q.dz, q.w, -0.4, 1.4)); c.fill(); }
  // the ways not taken
  c.fillStyle = '#ffb44a';
  for (const q of mouths) { c.beginPath(); trace(strip(q.x, q.z, q.dx, q.dz, q.w, -0.3, 1.5)); c.fill(); }
  /* Marks stand upright however the plan is turned. They are pictures, not
     dots: on the surface dial a dot is a person, and the way out was a blue
     one, and was taken for Auri. */
  const stand = (mx, mz, draw) => { c.save(); c.translate(mx, mz); c.rotate(-turn); draw(); c.restore(); };
  if (auri) stand((auri.x - x) * scale, (auri.z - z) * scale, () => {
    c.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8, r = i % 2 ? 4.5 : 12; c.lineTo(Math.sin(a) * r, Math.cos(a) * r); }
    c.closePath(); c.lineWidth = 4; c.strokeStyle = 'rgba(10,13,19,.9)'; c.stroke(); c.fillStyle = '#ffe9a0'; c.fill();
  });
  // the way out is always on the dial: where it is, or on the rim toward it
  let gx = (LADDER.x - x) * scale, gz = (LADDER.z - z) * scale;
  const far = Math.hypot(gx, gz);
  if (far > reach) { gx *= reach / far; gz *= reach / far; }
  stand(gx, gz, () => {
    c.beginPath(); c.moveTo(-6, -13); c.lineTo(-6, 13); c.moveTo(6, -13); c.lineTo(6, 13);
    for (const y of [-8, 0, 8]) { c.moveTo(-6, y); c.lineTo(6, y); }
    c.lineCap = 'round';
    c.lineWidth = 8; c.strokeStyle = 'rgba(10,13,19,.9)'; c.stroke();
    c.lineWidth = 3; c.strokeStyle = '#8fe0f2'; c.stroke();
  });
}
