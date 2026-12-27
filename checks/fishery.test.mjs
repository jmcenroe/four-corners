/* The inside of the Fishery: what the book counts is there to be counted,
   everything in it can be walked up to, and the stair goes somewhere. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/* Three stands in for itself: a room is numbers until it is drawn. */
const any = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : any, set: () => true, apply: () => any, construct: () => any });
globalThis.document = any;
const group = function () { return { add() {}, userData: {}, position: any, rotation: any }; };
globalThis.window = { THREE: new Proxy({}, { get: (t, k) => k === 'Group' ? group : any }) };
const { makeRoom } = await import('../rooms.js');
const { TABLES, DRAINS, TANKS, WALKS, NOTED, WELL, railsOf } = await import('../fishery.js');
const u = makeRoom('fishery', 5).userData, [W, D] = [u.sides[0][2], u.sides[2][2]];

/* Is there something solid within `r` of a place, for somebody at `y`? */
const shut = (x, z, y, r = 0.3) => {
  if (Math.abs(x) > W - r || Math.abs(z) > D - r) return true;
  const level = (lo, hi) => y < hi - 0.35 && y + 1.7 > lo;
  if (u.rounds.some(([a, b, q, , lo, hi]) => level(lo, hi) && Math.hypot(x - a, z - b) < q + r)) return true;
  return u.bars.some(b => {
    const c = Math.cos(b.rot), s = Math.sin(b.rot), dx = x - b.x, dz = z - b.z;
    return level(b.lo, b.hi) && Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - b.hw), Math.max(0, Math.abs(dx * s + dz * c) - b.hd)) < r;
  });
};
/* Everywhere that can be walked to from the door, up stairs as well: the
   square of the lattice, and which storey. */
const cell = 0.1, seen = new Map();
{
  const todo = [[Math.round(u.start[0] / cell), Math.round(u.start[1] / cell), 0]];
  while (todo.length) {
    const [i, j, from] = todo.pop(), x = i * cell, z = j * cell;
    if (shut(x, z, from)) continue;
    const y = u.floor(x, z, from), key = i + ',' + j + ',' + Math.round(y * 2);
    if (from - y > 0.7 || seen.has(key) || shut(x, z, y)) continue;
    seen.set(key, [x, y, z]);
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) todo.push([i + a, j + b, y]);
  }
}
const places = [...seen.values()], to = (x, z, near, high = 0) => places.some(p => Math.abs(p[1] - high) < 0.3 && Math.hypot(p[0] - x, p[2] - z) < near);

test('it has what the book counts in it', () => {
  assert.ok(TABLES.length >= 24, 'two dozen tables');
  assert.equal(DRAINS.length, 24);
  assert.equal(u.overhead.length, 50);
  assert.equal(u.overhead.filter(l => l.text).length, NOTED.length);
  assert.ok(TANKS.length >= 3, 'more than one drench');
  assert.ok(u.jobs.filter(j => !j.named).length >= 40, 'room for an evening');
});

test('every bench, the office, the drenches and all there is to look at can be got to', () => {
  assert.ok(to(...u.out, 1), 'he cannot get out');
  for (const j of u.jobs) assert.ok(to(j.x, j.z, j.sit ? 0.8 : 0.35), `nobody could stand at the ${j.job} at ${j.x.toFixed(1)}, ${j.z.toFixed(1)}`);
  for (const q of u.looks) assert.ok(to(q.x, q.z, q.near - 0.15), q.label);
  for (const q of u.tanks) { assert.ok(to(q.x + 0.72, q.z, 0.9), 'a handle nobody can reach'); assert.ok(to(q.x, q.z, 0.2), 'nobody can get under it'); }
  for (const { x, z } of TABLES) assert.ok(to(x, z - 1.0, 0.5) && to(x, z + 1.0, 0.5), 'a table with no way round it');
});

test('nobody works in the same place as somebody else', () => {
  for (const [i, a] of u.jobs.entries()) for (const b of u.jobs.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.7, `${a.job} and ${b.job} at ${a.x.toFixed(1)}, ${a.z.toFixed(1)}`);
});

test('the stair goes up to every walkway, and every lamp worth a look can be looked at', () => {
  for (const [a, b, c, d] of WALKS) assert.ok(to((a + b) / 2, (c + d) / 2, 0.3, u.walk), `no way to the walk at ${a}, ${c}`);
  for (const l of u.overhead.filter(q => q.text)) assert.ok(to(l.x, l.z, 3.2, u.walk), l.name);
  assert.ok(!places.some(([x, y, z]) => y > u.walk - 0.1 && !WALKS.some(([a, b, c, d]) => x > a - 0.3 && x < b + 0.3 && z > c - 0.3 && z < d + 0.3)), 'he can walk on air');
});

test('no lamp hangs in a walkway, and rails close every open edge', () => {
  for (const l of u.overhead) assert.ok(!WALKS.some(([a, b, c, d]) => l.x > a - 0.3 && l.x < b + 0.3 && l.z > c - 0.3 && l.z < d + 0.3), `one at ${l.x.toFixed(1)}, ${l.z.toFixed(1)}`);
  const rails = railsOf([[0, 4, 0, 1], [4, 5, 0, 3]]);
  assert.equal(rails.reduce((s, r) => s + r.len, 0), 4 + 4 + 1 + 1 + 3 + 2 + 1);
});

test('the floor falls to its drains, and nowhere else', () => {
  for (const [x, z] of DRAINS) assert.ok(u.floor(x, z, 0) < -0.05);
  assert.ok(Math.abs(u.floor(WELL[0] + 2, WELL[1], 0)) < 0.01);
});

test('nobody is at work in here and out of doors at the same hour', () => {
  const words = readFileSync(new URL('../words.js', import.meta.url), 'utf8');
  for (const [key, hours] of [['manet', 'MANET_IN'], ['fela', 'FELA_IN']]) assert.ok(new RegExp(`key: '${key}'[^\\n]*shift: ${hours}`).test(words), key);
});
