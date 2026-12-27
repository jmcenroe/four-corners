/* Picking the quality: a screen that shows sixty frames a second, or thirty
   when a frame is late, and a machine that takes so long over each tier. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Pace } from '../pace.js';

/** Play for `secs` at the tier it chooses. `cost(tier, t)` is ms to draw. */
function play(tier, secs, cost, beat = 1000 / 60) {
  const g = Object.assign(Object.create(Pace), {
    perfTier: tier, _frameLog: [], _tierT: 0, _calmT: 0, _tryT: 99, _tryFails: [0, 0, 0, 0, 0], moves: 0,
    askForTier: () => () => true,
    changeTier(t) { this._next = null; this.perfTier = t; this._tierT = 2; this._calmT = this._roughN = 0; this.moves++; },
  });
  let n = 0, late = 0, all = 0;
  for (let t = 0; t < secs; all++) {
    const wobble = [0, 3, -2, 1, 4, -3, 2, -1][n++ % 8];            // no two frames cost the same
    const ms = beat * Math.max(1, Math.ceil((cost(g.perfTier, t) + wobble) / beat));
    if (ms > beat * 1.5) late++;
    g.governQuality(Math.min(0.05, ms / 1000));
    t += ms / 1000;
  }
  return { tier: g.perfTier, moves: g.moves, late: late / all };
}

test('one frame in three late is not keeping up, though the middle one is on time', () => {
  const r = play(3, 20, t => [6, 9, 12, 15.5, 22][t]);
  assert.equal(r.tier, 2);
  assert.ok(r.late < 0.15, `${(r.late * 100).toFixed(0)}% late`);
});
test('it stops trying a tier that is too much', () => {
  const r = play(1, 600, t => [6, 9, 15.5, 20, 26][t]);
  assert.equal(r.tier, 1);
  assert.ok(r.moves <= 4, `${r.moves} changes`);
  assert.ok(r.late < 0.03, `${(r.late * 100).toFixed(1)}% late`);
});
test('late frames alone never cost the shadows, but a slow machine still goes to the bottom', () => {
  assert.equal(play(1, 60, () => 15.5).tier, 1);
  assert.equal(play(4, 60, () => 45).tier, 0);
});
test('a stumble now and then is let go, and so is a screen with a slower beat', () => {
  assert.equal(play(2, 20, (t, at) => at % 5 < 0.06 ? 40 : 8).tier, 2);
  assert.equal(play(2, 20, () => 8, 20).tier, 2);
});
test('a machine with room to spare goes up', () => assert.equal(play(1, 200, () => 6).tier, 4));
test('thirty a second to save the battery is given back what it had', () => assert.equal(play(3, 60, () => 5, 1000 / 30).tier, 3));
