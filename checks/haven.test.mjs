/* The inside of Haven: every room in it can be walked to from the front door
   and back again, nobody stands in a wall, and every door has its own number. */
import { test } from 'node:test';
import assert from 'node:assert/strict';

/* Three stands in for itself: a building is numbers until it is drawn. */
const any = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : any, set: () => true, apply: () => any, construct: () => any });
globalThis.document = any;
const group = function () { return { add() {}, traverse() {}, children: [], userData: {}, scale: any, position: any, rotation: any }; };
globalThis.window = { THREE: new Proxy({}, { get: (t, k) => k === 'Group' ? group : any }) };
const { makeAsylum, havenRoom, HAVEN_ROOMS: R, HAVEN_DOORS, HAVEN_START, HAVEN_OUT, HAVEN_SAYS, HAVEN_HEARD, UP, WHIN_AT } = await import('../asylum.js');

const u = makeAsylum().userData, round = 0.3, cell = 0.1;
/* Whether somebody at (x, z) is stood in something. */
const shut = (x, z, bars = u.bars, rounds = u.rounds) => {
  if (!havenRoom(x, z)) return true;
  const y = u.floor(x, z, 0);
  for (const [a, b, r, , lo = -1e9, hi = 1e9] of rounds) if (hi > y + 0.35 && lo < y + 1.6 && Math.hypot(x - a, z - b) < r + round) return true;
  for (const b of bars) {
    if (b.hi < y + 0.35 || b.lo > y + 1.6) continue;
    const c = Math.cos(b.rot), s = Math.sin(b.rot), dx = x - b.x, dz = z - b.z;
    if (Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - b.hw), Math.max(0, Math.abs(dx * s + dz * c) - b.hd)) < round) return true;
  }
  return false;
};
/* Everywhere that can be walked to from the front door. */
function reach() {
  const seen = new Set(), key = (i, j) => i * 4096 + j, X = -40, Z = -80, todo = [[Math.round((HAVEN_START.x - X) / cell), Math.round((HAVEN_START.z - Z) / cell)]], spots = [];
  assert.ok(!shut(HAVEN_START.x, HAVEN_START.z), 'he comes in on top of something');
  seen.add(key(...todo[0]));
  while (todo.length) {
    const [i, j] = todo.pop(), x = X + i * cell, z = Z + j * cell, y = u.floor(x, z, 0);
    spots.push([x, z]);
    for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
      const nx = X + a * cell, nz = Z + b * cell;
      if (seen.has(key(a, b)) || shut(nx, nz) || Math.abs(u.floor(nx, nz, y) - y) > 0.3) continue;
      seen.add(key(a, b)); todo.push([a, b]);
    }
  }
  return (x, z, near) => spots.some(([a, b]) => Math.hypot(a - x, b - z) < near);
}
const middle = r => [(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, 1.6];

test('Whin\'s door keeps his room shut until it is opened', () => {
  const to = reach();
  assert.ok(!to(...middle(R.whin)), 'his room can be walked into through a shut door');
  assert.ok(to(R.cross.x1, -64.2, 1.2), 'nobody can get to his door');
});

test('with his door open, every room can be got to and got out of', () => {
  for (const d of u.doors) { d.push(); for (let i = 0; i < 90; i++) d.tick(1 / 60); assert.ok(d.open && d.ajar === 1); }
  const to = reach();
  for (const [k, r] of Object.entries(R)) assert.ok(to(...middle(r)), k + ' cannot be got to');
  assert.ok(to(HAVEN_OUT.x, HAVEN_OUT.z, 1.2), 'he cannot get out');
  for (const [s, z, n] of HAVEN_DOORS) assert.ok(to(s * 1.9, z, 1.5), 'nobody can listen at ' + n);
  for (const p of u.people) assert.ok(to(p.wx, p.wz, p.role === 'desk' ? 3.2 : 2), p.role + ' cannot be spoken to');
  assert.ok(to(...u.cast.at, 1.2), 'the chair cannot be picked up');
});

test('nobody is stood in a wall, and the man on his rounds has a clear floor', () => {
  for (const p of u.people) assert.ok(!shut(p.wx, p.wz, u.bars, u.rounds.filter(r => r !== p.round)), p.role + ' is stood in something');
  const w = u.people.find(p => p.walk);
  for (const x of [-0.75, 0.75]) for (let z = w.walk[1]; z <= w.walk[0]; z += 0.2) assert.ok(!shut(x, z, u.bars, u.rounds.filter(r => r !== w.round)), `he walks into something at ${x}, ${z.toFixed(1)}`);
  assert.equal(havenRoom(WHIN_AT.x, WHIN_AT.z), R.whin);
});

test('the stair climbs from the hall to the second floor without a jump', () => {
  let y = u.floor(0, R.hall.z1, 0);
  assert.equal(y, 0);
  for (let z = R.hall.z1; z > R.long.z0; z -= 0.05) { const n = u.floor(0, z, y); assert.ok(Math.abs(n - y) < 0.05, 'a jump at ' + z.toFixed(2)); y = n; }
  assert.equal(y, UP);
});

test('sixteen doors with sixteen numbers, five lamps, and something said by everybody', () => {
  assert.equal(new Set(HAVEN_DOORS.map(d => d[2])).size, 16);
  assert.equal(u.lent.length, 5, 'another count of lamps writes every shader again');
  for (const p of u.people) if (p.role !== 'desk') assert.ok(HAVEN_SAYS[p.role]?.length, p.role + ' has nothing to say');
  assert.equal(new Set(HAVEN_HEARD).size, HAVEN_HEARD.length);
});
