/* The Underthing, walked on paper: every passage meets a wall, every room
   can be come to, and nobody falls out of it. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as U from '../warren.js';

const { ROOMS, PASSAGES, TUNNELS } = U;

test('every passage is as straight as the walls it joins, and on them', () => {
  for (const q of PASSAGES) {
    const run = Math.atan2(q.dx, q.dz) / (Math.PI / 4);
    assert.ok(Math.abs(run - Math.round(run)) < 0.02, `${q.a} to ${q.b} runs crooked: ${run}`);
    assert.ok(q.len > 1.5 && q.len < 20, `${q.a} to ${q.b} is ${q.len} m`);
    assert.ok(Math.abs(q.y1 - q.y0) / q.len < 0.75, `${q.a} to ${q.b} is too steep`);
    for (const [r, x, z] of [[ROOMS[q.a], q.ax, q.az], [ROOMS[q.b], q.bx, q.bz]]) {
      const wall = r.of === 4 ? (Math.abs(q.dx) > 0.5 ? r.hz : r.hx) : r.hx * Math.tan(Math.PI / 8);
      const off = Math.abs((x - r.x) * q.dz - (z - r.z) * q.dx);
      assert.ok(off + q.w / 2 <= wall + 0.02, `${q.a} to ${q.b}: the hole is wider than the wall`);
    }
  }
});

test('no two rooms, and no passage and a room it does not join, are in the same place', () => {
  const list = Object.entries(ROOMS);
  const clear = (a, b, more) => Math.abs(a.x - b.x) > a.hx + b.hx + more || Math.abs(a.z - b.z) > a.hz + b.hz + more;
  list.forEach(([m, a], i) => list.slice(i + 1).forEach(([n, b]) => assert.ok(clear(a, b, 1.5), `${m} and ${n}`)));
  for (const q of TUNNELS) for (const [n, r] of list) {
    if (n === q.a || n === q.b) continue;
    for (let t = 0; t <= q.len; t += 0.5) {
      const x = q.ax + q.dx * t, z = q.az + q.dz * t;
      assert.ok(Math.abs(x - r.x) > r.hx + q.w / 2 || Math.abs(z - r.z) > r.hz + q.w / 2, `${q.a} to ${q.b || q.by} goes through ${n}`);
    }
  }
});

test('he can walk from the ladder to everywhere, and back from the last door', () => {
  /* Spread out over the floor in half metre steps, taking the height along:
     up a stride at most, and down no further than a stair would. */
  const flood = (x0, z0, y0, leap) => {
    const D = 0.4, seen = new Map(), next = [[Math.round(x0 / D), Math.round(z0 / D), y0]];
    while (next.length) {
      const [i, j, y] = next.pop(), k = i + ',' + j + ',' + Math.round(y / 1.5);
      if (seen.has(k)) continue;
      seen.set(k, [i * D, j * D, y]);
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let n = 1; n <= leap; n++) {
        const x = (i + a * n) * D, z = (j + b * n) * D;
        if (!U.roomAt(x, z) && U.underFloor(x, z, 1e6) === 1e6) break;
        const to = U.underFloor(x, z, y);
        if (y - to < 8) { next.push([i + a * n, j + b * n, to]); break; }
      }
    }
    return [...seen.values()];
  };
  const been = flood(U.START_IN.x, U.START_IN.z, 0, 10), near = (x, z, y) => been.some(q => Math.hypot(q[0] - x, q[1] - z) < 0.8 && Math.abs(q[2] - y) < 1);
  for (const [n, r] of Object.entries(ROOMS)) assert.ok(near(r.x + (r.stair !== undefined ? 2.8 : 0), r.z, n === 'through' ? U.CANAL.y : r.y), `nobody can come to ${n}`);
  for (const [n, f] of Object.entries(U.FINDS)) assert.ok(near(f.x, f.z, f.y), `the ${n} cannot be reached`);
  for (const p of Object.values(U.AURI_AT)) assert.ok(near(p.x, p.z, U.TWELVE));
  assert.ok(near(U.BACK_IN.x, U.BACK_IN.z, U.BILLOW));
  const back = flood(U.BACK_IN.x, U.BACK_IN.z, U.BILLOW, 10);
  assert.ok(back.some(q => Math.hypot(q[0] - U.LADDER.x, q[1] - U.LADDER.z) < 1 && Math.abs(q[2]) < 1), 'no way back up');
});

test('the canal can be climbed out of on both sides', () => {
  for (const b of U.BANKS) {
    const z = (b.z0 + b.z1) / 2;
    let y = U.CANAL.y;
    for (let x = b.foot + 1; x > b.head - 1; x -= 0.2) { const to = U.underFloor(x, z, y); assert.ok(Math.abs(to - y) < 0.4); y = to; }
    assert.ok(Math.abs(y - U.THROUGH) < 0.05);
  }
});

test('a crack can be cleared at a run, with room to land', () => {
  const air = 2 * 8.4 / 26, run = 7.6 * air, C = U.CRACKS;
  C.forEach((c, i) => {
    assert.ok(c.wide < run * 0.75, `crack ${i} is ${c.wide} m and he jumps ${run.toFixed(1)}`);
    if (i) assert.ok(C[i - 1].z - c.z - (c.wide + C[i - 1].wide) / 2 > 4);
    assert.ok(U.underFloor(ROOMS.vaults.x, c.z, U.LOW) < U.LOW - 20);
  });
});

test('his map of it: every room has a name on file, and an old file remembers', async () => {
  const M = await import('../undermap.js');
  for (const [n, r] of Object.entries(ROOMS)) assert.equal(M.underSpot(r.x, r.z), n);
  for (const q of PASSAGES) assert.equal(M.underSpot(q.ax + q.dx * q.len / 2, q.az + q.dz * q.len / 2), `${q.a}/${q.b}`);
  // from before there was a map: nothing done, nothing known
  assert.deepEqual(M.recallUnder({}), {});
  // through the last door means down every stair, over the cracks and out of the maze, but not into Mantle
  const u = { found: {}, open: 1 }, seen = M.recallUnder(u);
  assert.equal(u.seen, seen);
  for (const n of ['grate', 'stair3', 'twelve', 'vaults', 'through', 'b00', 'b33', 'door', 'grate/fork', 'b33/door']) assert.ok(seen[n], n);
  for (const n of ['valves', 'mantle', 'cricklet', 'b03']) assert.ok(!seen[n], n);
  assert.equal(M.recallUnder(u), seen);
  // a way not taken is open at the end he knows, and gone once he has walked it
  const at = s => M.underKnown(s).mouths.length;
  assert.equal(at({ grate: 1 }), 1);
  assert.equal(at({ grate: 1, 'grate/fork': 1, fork: 1 }), 2);
  const all = Object.fromEntries([...Object.keys(ROOMS), ...PASSAGES.map(q => `${q.a}/${q.b}`)].map(n => [n, 1]));
  assert.equal(at(all), 0);
  assert.equal(M.underKnown(all).rooms.length, M.underKnown(all).all);
  // and all of it is on the paper, whatever the shape of the window
  for (const [w, h] of [[1000, 650], [350, 760], [700, 300]]) {
    const p = M.underPaper(w, h);
    for (const r of Object.values(ROOMS)) assert.ok(Math.abs(r.x - p.cx) + r.hx < p.halfX - 6 && Math.abs(r.z - p.cz) + r.hz < p.halfZ - 6);
  }
});
