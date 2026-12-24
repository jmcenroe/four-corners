/* The rooms behind the doors: no two inns round the University alike, and in
   every one of them a way from the door to the bar, to the way out and to
   within reach of every seat. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/* Three stands in for itself: a room is numbers until it is drawn. */
const any = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : any, set: () => true, apply: () => any, construct: () => any });
globalThis.document = any;
const group = function () { return { add() {}, userData: {}, position: any, rotation: any }; };
globalThis.window = { THREE: new Proxy({}, { get: (t, k) => k === 'Group' ? group : any }) };
const { makeTaproom, INN_KINDS } = await import('../rooms.js');
const { COLLEGE_INNS } = await import('../college.js');
const indoors = readFileSync(new URL('../indoors.js', import.meta.url), 'utf8');

const own = new Set(Object.values(COLLEGE_INNS).map(i => i.kind));
const round = 0.3, cell = 0.1;             // how wide a body is that is trying to get by
/* Everywhere on the ground floor that can be walked to from the door. */
function reach(u) {
  const [[, , W], , [, , D]] = u.sides, nx = Math.ceil(W * 2 / cell), nz = Math.ceil(D * 2 / cell), seen = new Uint8Array(nx * nz);
  const at = (x, z) => [Math.round((x + W) / cell), Math.round((z + D) / cell)];
  const shut = (x, z) => {
    if (Math.abs(x) > W - round || Math.abs(z) > D - round) return true;
    const y = u.floor(x, z, 0.4);
    for (const [a, b, r, , lo, hi] of u.rounds) if (hi > y + 0.35 && lo < y + 1.6 && Math.hypot(x - a, z - b) < r + round) return true;
    for (const b of u.bars) {
      if (b.hi < y + 0.35 || b.lo > y + 1.6) continue;
      const c = Math.cos(b.rot), s = Math.sin(b.rot), dx = x - b.x, dz = z - b.z;
      if (Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - b.hw), Math.max(0, Math.abs(dx * s + dz * c) - b.hd)) < round) return true;
    }
    return false;
  };
  const [sx, sz] = at(u.start[0], u.start[1]), todo = [[sx, sz]];
  assert.ok(!shut(u.start[0], u.start[1]), 'he comes in on top of something');
  seen[sz * nx + sx] = 1;
  while (todo.length) {
    const [i, j] = todo.pop();
    for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
      if (a < 0 || b < 0 || a >= nx || b >= nz || seen[b * nx + a] || shut(a * cell - W, b * cell - D)) continue;
      seen[b * nx + a] = 1; todo.push([a, b]);
    }
  }
  return (x, z, near) => { for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) if (seen[j * nx + i] && Math.hypot(i * cell - W - x, j * cell - D - z) < near) return true; return false; };
}

for (const kind of INN_KINDS) test(`${kind}: the bar, the way out and every seat can be got to`, () => {
  for (const seed of kind === 'wayside' ? [1, 2, 3, 4, 5, 6, 7, 8] : [1, 2]) {
    const u = makeTaproom(kind, seed).userData, to = reach(u);
    assert.ok(to(u.out[0], u.out[1], 1.0), 'he cannot get out');
    assert.ok(to(u.bar[0] - Math.sign(u.bar[0]) * 1.4, 0, 1.0), 'nobody can get to the bar');
    for (const s of u.spots) assert.ok(to(s.x, s.z, own.has(kind) ? 1.7 : 2.3), `nobody could sit down at ${s.x.toFixed(1)}, ${s.z.toFixed(1)} (seed ${seed})`);
    for (const s of u.spots) assert.ok(Math.abs(s.x) < u.sides[0][2] && Math.abs(s.z) < u.sides[2][2], 'somebody is sat in the wall');
    assert.ok(u.spots.length >= 9, `room for ${u.spots.length}`);
    for (const [i, a] of u.spots.entries()) for (const b of u.spots.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.42, `two on one seat at ${a.x.toFixed(1)}, ${a.z.toFixed(1)}`);
  }
});

test('every inn round the University has a room and a host of its own', () => {
  const kinds = Object.values(COLLEGE_INNS).map(i => i.kind);
  assert.equal(new Set(kinds).size, kinds.length, 'two inns share a room');
  const looks = new Set(), said = new Set();
  for (const kind of kinds) {
    const u = makeTaproom(kind, 1).userData;
    looks.add(u.sides.map(s => s[2]).join() + u.high + u.spots.length + u.spots.map(s => [Math.abs(s.x).toFixed(0), s.z.toFixed(0)]).join(';'));
    said.add(indoors.match(new RegExp(`\\n  ${kind}: \\{ who: .*hi: (.*) \\}`))[1]);
  }
  assert.equal(looks.size, kinds.length, 'two rooms are laid out alike');
  assert.equal(said.size, kinds.length, 'two hosts say the same');
});

test('the Half-Mast has room at Skarpi\'s feet, and a way in to him past the children', () => {
  for (const seed of [1, 2, 3]) {
    const u = makeTaproom('dock', seed).userData, { tale: T } = u;
    assert.equal(T.circle.length, 20);
    const kids = T.circle.map(([x, z]) => [x, z, 0.24, 0, 0, 1]);
    for (const [i, [x, z, yaw]] of T.circle.entries()) {
      for (const [a, b, r] of u.rounds) assert.ok(Math.hypot(x - a, z - b) > r + 0.22, 'a child sat in the furniture');
      for (const s of u.spots) assert.ok(Math.hypot(x - s.x, z - s.z) > 0.7, 'a child under a table');
      for (const [a, b] of T.circle.slice(i + 1)) assert.ok(Math.hypot(x - a, z - b) > 0.42, 'two children in one place');
      assert.ok(Math.sin(yaw) * (T.x - x) + Math.cos(yaw) * (T.z - z) > 1, 'a child with his back to him');
    }
    const to = reach({ ...u, rounds: [...u.rounds, ...kids] });
    assert.ok(to(T.x, T.z, 1.6), 'nobody can get near enough to ask him');
    assert.ok(to(u.bar[0] - 1.4, u.bar[1], 1.0) && to(...u.out, 1.0));
  }
});
