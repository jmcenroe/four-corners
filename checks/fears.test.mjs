/* What is out after dark belongs to the country it is out in, and each of them
   goes down the way it should. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { ready, THREE, A } from './figures.mjs';

const skip = ready ? false : 'needs npm --prefix standalone ci';
const W = skip ? {} : await import('../world.js'), F = skip ? {} : await import('../fears.js'), { Fight } = skip ? {} : await import('../fight.js');
const { bake } = skip ? {} : await import('./land.mjs');

test('every land has its own, along its own roads', { skip }, async () => {
  for (const seed of [20261204, 12345, 777, 20260101]) {
    await bake(seed);
    const met = {}, want = { commonwealth: 'shamble', aturan: 'taken', vintas: 'draug' };
    for (const road of W.ROADS) for (let s = 0; s < road.length; s += 40) {
      const { x, z } = road.at(s), land = W.nationAt(x, z), fear = F.fearAt(x, z);
      assert.ok(A.ENEMY_BUILDERS[fear], fear);
      if (fear !== 'scrael') assert.equal(fear, want[land] || 'wolf', `${land} on ${seed}`);
      met[fear] = (met[fear] || 0) + 1;
    }
    for (const k of ['shamble', 'taken']) assert.ok(met[k] > 20, `the road of ${seed} is short of ${k}: ${JSON.stringify(met)}`);
    const { x, z } = W.TOWNS.find(t => t.name === 'SEVEREN'); let round = 0;            // the road stops short of Vintas; its city does not
    for (let i = 0; i < 24; i++) if (F.fearAt(x + Math.sin(i * Math.PI / 12) * 260, z + Math.cos(i * Math.PI / 12) * 260) === 'draug') round++;
    assert.ok(round > 12, `${round} of 24 places round Severen on ${seed}`);
    if (process.env.SHOW) console.log(seed, JSON.stringify(met));
    assert.equal(F.fearAt(W.TREBON.farm.x, W.TREBON.farm.z), 'shamble', 'the farm is out of its own country');
  }
});

test('shamble-men are thickest in autumn, and nothing else is', { skip }, () => {
  const { x, z } = W.TREBON.farm;
  assert.deepEqual([0.1, 0.35, 0.6, 0.85].map(y => F.fearsMore(y, x, z)), [false, false, true, false]);
});

function fight(type) {
  const g = Object.assign(Object.create(Fight), {
    scene: new THREE.Scene(), enemies: [], effects: [], killed: 0, f: { playtime: 0 }, audio: { sfx() {} }, ui: { toast() {}, damageNumber() {} },
    girth: 0, pushOutOfSolids: () => true, killEnemy(e) { e.alive = false; g.killed++; },
  });
  return [g, g.spawnEnemy(type, 0, 0)];
}
test('a taken man gets up once, and not if it was fire', { skip }, () => {
  const [g, e] = fight('taken');
  g.hurtEnemy(e, 99, 0, 1);
  assert.ok(e.alive && e.down > 0 && e.hp > 0 && g.killed === 0);
  g.hurtEnemy(e, 99, 0, 1); assert.equal(g.killed, 0, 'he was struck while he lay there');
  e.down = 0; g.hurtEnemy(e, 99, 0, 1); assert.equal(g.killed, 1);
  const [h, b] = fight('taken'); h.hurtEnemy(b, 99, 0, 1, 'fire'); assert.equal(h.killed, 1);
});
test('an arrow does little to straw, and fire a great deal', { skip }, () => {
  const lost = how => { const [g, e] = fight('shamble'), was = e.hp; g.hurtEnemy(e, 4, 0, 1, how); return was - e.hp; };
  assert.ok(lost('arrow') < lost('steel') && lost('steel') < lost('fire'));
});
test('one that is down is on the ground, and one that is up is not', { skip }, () => {
  const o = A.makeTaken(), high = down => { for (let i = 0; i < 40; i++) A.poseEnemy(o, { t: i / 60, dt: 1 / 60, speed: 0, phase: 0, yaw: 0, attack: 0, alert: true, down }); o.updateMatrixWorld(true); return o.userData.head.getWorldPosition(new THREE.Vector3()).y; };
  assert.ok(high(1) < 0.5); assert.ok(high(0) > 1.2);
});
