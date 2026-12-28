/* Who is faster than whom on the road, and whose legs he has. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready } from './figures.mjs';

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
