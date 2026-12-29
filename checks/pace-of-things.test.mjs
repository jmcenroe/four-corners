/* Who is faster than whom on the road, and whose legs he has. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready, dice } from './figures.mjs';

globalThis.window = globalThis.window || {};
const { ownerHere } = await import('../save.js');

test('nobody but the owner outruns anything with a horse to it, on any hill', { skip: !ready }, async () => {
  const { OWNER, VISITOR, TRAFFIC, gradeMul, gradeSpeed } = await import('../bounds.js');
  const { Folk } = await import('../folk.js');
  assert.ok(VISITOR.winded < VISITOR.run && VISITOR.run < VISITOR.sprint && VISITOR.sprint < OWNER.sprint);
  const g = Object.assign(Object.create(Folk), { scene: { add() {} } });
  const seen = new Set();
  for (let i = 0; i < 300; i++) {
    const tr = g.makeRoadParty(500);
    if (tr.foot) continue;
    seen.add(tr.parts.length);
    for (let rise = -0.6; rise <= 0.6; rise += 0.05) {
      const ny = 1 / Math.hypot(1, rise), sl = { nx: -rise * ny, nz: 0, ny };
      const team = tr.speed * gradeMul(sl, 1, 0, tr.load), man = VISITOR.sprint * gradeSpeed(rise);
      assert.ok(team > man * 1.05, `${team.toFixed(1)} against ${man.toFixed(1)} m/s on a grade of ${rise.toFixed(2)}`);
    }
  }
  assert.ok(seen.size >= 2, 'not every kind of traffic came up');
  assert.ok(TRAFFIC.foot[0] + TRAFFIC.foot[1] < VISITOR.winded);
});

test('only the owner of the page is told so, and any trouble means no', async () => {
  const page = use => { window.claude = use && { use }; return ownerHere(); };
  assert.equal(await page(async () => ({ isOwner: async () => true })), true);
  assert.equal(await page(async () => ({ isOwner: async () => false })), false);
  assert.equal(await page(async () => null), false);
  assert.equal(await page(async () => { throw new Error('no'); }), false);
  assert.equal(await page(null), false);
  delete window.claude;
});

test('horses go past people on foot, and never through them, on the straight or in the turn', { skip: !ready }, async () => {
  const { Folk } = await import('../folk.js');
  const { ROAD_LENGTH, roadPointAt } = await import('../world.js');
  const corners = t => t.parts.filter(q => !q.rides).flatMap(q => {
    const [hw, back, front] = q.box || [0.3, -0.3, 0.3], s = Math.sin(q.heading), c = Math.cos(q.heading);
    return [-hw, 0, hw].flatMap(u => [back, (back + front) / 2, front].map(v => [q.wx + u * c + v * s, q.wz - u * s + v * c]));
  });
  const inside = (t, points) => t.parts.some(q => q.box && points.some(([x, z]) => {
    const dx = x - q.wx, dz = z - q.wz, s = Math.sin(q.heading), c = Math.cos(q.heading), v = dx * s + dz * c;
    return Math.abs(dx * c - dz * s) < q.box[0] && v > q.box[1] && v < q.box[2];
  }));
  /* The same traffic every time. By chance, this failed one run in eight and
     passed the rest. These are ones where a cart met somebody coming out of the
     turn, or somebody stepped back off the kerb into one at the bridge. */
  let passed = 0;
  const near = 40, far = ROAD_LENGTH - 40;
  for (const [s, seed] of [[near, 5], [near, 13], [near, 37], [near, 96], [near, 131], [near, 170], [near, 185], [far, 74], [far, 1031], [2000, 1], [2000, 2]]) {
    dice(Folk, seed * 7919 + Math.round(s));
    const at = roadPointAt(s), ahead = new Map();
    const g = Object.assign(Object.create(Folk), {
      mode: 'field', time: 0, scene: { add() {} }, travellers: [], townsfolk: [], enemies: [], clearAway() {}, standAt: () => 0,
      p: { x: at.x - at.dz * 9, z: at.z + at.dx * 9 },
    });
    for (let k = 0; k < 4000; k++) {
      g.time += 0.05;
      g.updateTravellers(0.05);
      if (k % 4) continue;
      const live = g.travellers, at = live.map(corners);
      live.forEach((a, i) => live.forEach((b, j) => {
        if (a === b) return;
        assert.ok(!inside(a, at[j]), `one through another at ${a.s.toFixed(0)} m, seed ${seed}`);
        if (a.foot || !b.foot || a.dir !== b.dir) return;
        const key = i * 8 + j, now = (a.s - b.s) * a.dir > 0, was = ahead.get(key);
        if (was && was[0] === a && was[1] === b && !was[2] && now) passed++;
        ahead.set(key, [a, b, now]);
      }));
    }
  }
  assert.ok(passed > 5, `only ${passed} went past`);
});
