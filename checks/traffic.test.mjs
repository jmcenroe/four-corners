/* The road's traffic, driven for ten minutes at each end of it. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready, dice } from './figures.mjs';

const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test('whoever comes to the end of the road goes round and back without a break', { skip: !ready }, async () => {
  const { Folk } = await import('../folk.js');
  const { ROAD_LENGTH, roadProject } = await import('../world.js');
  const g = Object.assign(Object.create(Folk), { scene: { add() {} } });
  for (const dir of [1, -1]) for (let i = 0; i < 24; i++) {
    const tr = g.makeRoadParty(0);
    tr.lane *= tr.dir * dir; tr.dir = dir;
    let was = null;
    for (let on = -30; on < 60; on += 0.1) {
      tr.s = dir > 0 ? ROAD_LENGTH - 14 + on : 14 - on;
      for (const part of tr.parts.filter(q => !q.rides)) {
        const a = g.placeOf(tr, part.offs, part.lat), b = part.was;
        assert.ok(Math.abs(Math.hypot(a.dx, a.dz) - 1) < 1e-6);
        if (b) {
          assert.ok(near(a, b) < 0.25, `a jump of ${near(a, b).toFixed(2)} m`);
          assert.ok(((a.x - b.x) * b.dx + (a.z - b.z) * b.dz) / near(a, b) > 0.95, 'going one way and facing another');
        }
        assert.ok(roadProject(a.x, a.z).dist < 6.5, 'off the paving');
        part.was = a;
      }
    }
  }
});

test('nothing on the road stands still for long, with someone there to see', { skip: !ready }, async () => {
  const { Folk } = await import('../folk.js');
  const { ROAD_LENGTH, roadPointAt } = await import('../world.js');
  for (const [s, seed] of [[40, 1], [40, 2], [ROAD_LENGTH - 40, 3], [ROAD_LENGTH - 40, 4]]) {
    dice(Folk, seed);
    const at = roadPointAt(s);
    const g = Object.assign(Object.create(Folk), {
      mode: 'field', time: 0, scene: { add() {} }, travellers: [], townsfolk: [], enemies: [], clearAway() {}, standAt: () => 0,
      p: { x: at.x - at.dz * 9, z: at.z + at.dx * 9 }, camera: { position: { x: at.x, y: 4, z: at.z } }, cam: { yaw: 0 },
    });
    const still = new Map();
    let turned = 0;
    for (let k = 0; k < 6000; k++) {
      const was = new Map(g.travellers.map(t => [t, [t.s, t.dir]]));
      g.cam.yaw += 0.01; g.time += 0.1;
      g.updateTravellers(0.1);
      for (const [t, [from, dir]] of was) {
        if (t.dir !== dir) turned++;
        const n = Math.abs(t.s - from) < 0.005 ? (still.get(t) || 0) + 0.1 : 0;
        still.set(t, n);
        assert.ok(n < 12, `stood for ${n.toFixed(0)} s at ${t.s.toFixed(0)} m`);
      }
    }
    assert.ok(turned > 0, 'nobody came to the end');
  }
});
