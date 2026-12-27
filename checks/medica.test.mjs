/* The inside of the Medica: every room can be walked to, everything in it can
   be got at, and whoever goes round it never goes through a wall. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/* Three stands in for itself: a room is numbers until it is drawn. */
const any = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : any, set: () => true, apply: () => any, construct: () => any });
globalThis.document = any;
const group = function () { return { add() {}, traverse() {}, userData: {}, position: any, rotation: any }; };
globalThis.window = { THREE: new Proxy({}, { get: (t, k) => k === 'Group' ? group : any }) };
const { makeRoom } = await import('../rooms.js');
const { ROOMS, DOORS, BEDS, medicaRoom } = await import('../medica.js');
const { ROUND, MEDICA, MOLA_IN } = await import('../physickers.js');
const u = makeRoom('medica', 11).userData, [W, D] = [u.sides[0][2], u.sides[2][2]];

/* Is there something solid within `r` of a place, for somebody at `y`? */
const shut = (x, z, y = 0, r = 0.3) => {
  if (Math.abs(x) > W - r || Math.abs(z) > D - r) return true;
  const level = (lo, hi) => y < hi - 0.35 && y + 1.7 > lo;
  if (u.rounds.some(([a, b, q, , lo, hi]) => level(lo, hi) && Math.hypot(x - a, z - b) < q + r)) return true;
  return u.bars.some(b => {
    const c = Math.cos(b.rot), s = Math.sin(b.rot), dx = x - b.x, dz = z - b.z;
    return level(b.lo, b.hi) && Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - b.hw), Math.max(0, Math.abs(dx * s + dz * c) - b.hd)) < r;
  });
};
const cell = 0.1, seen = new Map(), todo = [[Math.round(u.start[0] / cell), Math.round(u.start[1] / cell)]];
while (todo.length) {
  const [i, j] = todo.pop(), key = i + ',' + j, x = i * cell, z = j * cell;
  if (seen.has(key) || shut(x, z, u.floor(x, z, 0.3))) continue;
  seen.set(key, [x, z]);
  for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) todo.push([i + a, j + b]);
}
const places = [...seen.values()], to = (x, z, near) => places.some(p => Math.hypot(p[0] - x, p[1] - z) < near);

test('every room can be walked to, and nobody can walk out of one but by a door', () => {
  assert.ok(to(...u.out, 1), 'he cannot get out');
  for (const [name, r] of Object.entries(ROOMS)) assert.ok(places.filter(([x, z]) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1).length > (r.x1 - r.x0) * (r.z1 - r.z0) * 30, `${name} is shut off, or too full`);
  for (const [x, z] of places) assert.ok(Object.values(ROOMS).some(r => x > r.x0 - 0.21 && x < r.x1 + 0.21 && z > r.z0 - 0.21 && z < r.z1 + 0.21), `outside the walls at ${x.toFixed(1)}, ${z.toFixed(1)}`);
  for (const [plane, at, along] of DOORS) assert.ok(plane === 'x' ? to(at, along, 0.15) : to(along, at, 0.15), `the way through at ${plane} ${at}, ${along}`);
});

test('every bed, basin, bench and thing to look at can be got to', () => {
  for (const b of BEDS) assert.ok(to(b.x + Math.sin(b.yaw) * 1.5, b.z + Math.cos(b.yaw) * 1.5, 0.4) && [-1, 1].some(s => to(b.x + Math.cos(b.yaw) * 0.95 * s, b.z - Math.sin(b.yaw) * 0.95 * s, 0.35)), `the bed at ${b.x}, ${b.z}`);
  for (const q of u.looks) assert.ok(to(q.x, q.z, q.near - 0.15), q.label);
  for (const q of u.basins) assert.ok(to(q.x, q.z, 1.0), 'a basin');
  for (const q of u.seats) assert.ok(to(q.x, q.z, 0.9), 'a bench');
  for (const j of u.jobs) assert.ok(to(j.x, j.z, j.sit ? 0.9 : 0.35), `nobody could stand to ${j.job} at ${j.x.toFixed(1)}, ${j.z.toFixed(1)}`);
});

test('whoever goes round goes by the doors, and through nothing', () => {
  const stops = ROUND.map(([path]) => path);
  let [x, z] = stops[stops.length - 1].at(-1);
  for (const path of stops) for (const [a, b] of path) {
    const n = Math.ceil(Math.hypot(a - x, b - z) / 0.1);
    for (let i = 0; i <= n; i++) assert.ok(!shut(x + (a - x) * i / n, z + (b - z) * i / n, 0, 0.22), `in the way at ${(x + (a - x) * i / n).toFixed(1)}, ${(z + (b - z) * i / n).toFixed(1)}`);
    [x, z] = [a, b];
  }
});

test('nobody stands where somebody else does, at any hour', () => {
  for (let day = 0; day < 6; day++) for (let hour = 0.5; hour < 24; hour++) {
    const crew = MEDICA.crew({ sky: { day, hour }, perfTier: 4 }, u);
    assert.ok(crew.length <= 48 && crew.length >= 8, `${crew.length} people at ${hour}`);
    for (const [i, a] of crew.entries()) for (const b of crew.slice(i + 1)) if (!(a.more.onTable || b.more.onTable)) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.6, `${a.more.title} and ${b.more.title} at ${hour}`);
    for (const who of ['arwyl', 'mola', 'clerk', 'geri']) assert.ok(crew.filter(c => c.more.named === who).length <= 1, who);
  }
});

test('Mola is not indoors and out at the same hour', () => {
  assert.match(readFileSync(new URL('../words.js', import.meta.url), 'utf8'), /key: 'mola'[^\n]*shift: MOLA_IN/);
  const inside = hour => MEDICA.crew({ sky: { day: 1, hour }, perfTier: 4 }, u).some(c => c.more.named === 'mola');
  assert.ok(inside(MOLA_IN[0]) && !inside(MOLA_IN[1]));
});

test('a place is in the room it is in', () => {
  for (const [name, r] of Object.entries(ROOMS)) assert.equal(medicaRoom((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2), name);
});

test('he is mended first and owes for it, and a long account is worked off', () => {
  let pick; const f = { hearts: 3, maxHearts: 6, medicaOwes: 0 };
  const nil = () => {}, game = { f, sky: { time: 0.4, wakeAt(t) { this.time = t; } }, audio: { sfx: nil }, ui: { choice: (a, b, c) => { pick = c; }, flash: nil, bigTitle: nil, toast: nil }, save: nil, folkName: () => '', newFaces: nil, guests: [], delveRoom: { userData: {}, remove: nil }, paysFor: () => false };
  MEDICA.mend(game, {}); pick[0].run();
  assert.equal(f.hearts, 6); assert.equal(f.medicaOwes, 12);
  MEDICA.settle(game); pick[0].run(); assert.equal(f.medicaOwes, 12, 'let off with an empty purse');
  pick[1].run(); assert.equal(f.medicaOwes, 0); assert.ok(game.sky.time > 0.5, 'no time went by');
  f.medicaOwes = 40; f.hearts = 5; MEDICA.mend(game, {}); pick[0].run(); assert.equal(f.medicaOwes, 0); assert.equal(f.hearts, 6);
});
