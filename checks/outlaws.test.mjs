/* The adventure path: who has a price on them, where they are, and what the
   country does the further out he goes. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
globalThis.window = {};
const { OUTLAWS, Outlaws, outlawCamps } = await import('../outlaws.js');
const { goalOf, FIT } = await import('../goals.js');
const { BLANK } = await import('../save.js');
const { tuitionFor, QUESTIONS } = await import('../student.js');
const W = await import('../world.js');
const { hydraulic, thermal, flowMap } = await import('../erode.js');

const at = more => goalOf({ ...BLANK(), path: 'adventure', ...more }, 10)?.id;

test('the path goes from a campfire to the ring and back', () => {
  const camps = { a: 1 }, three = { pell: 1, dorn: 2, voss: 1 }, fit = { weapon: FIT.weapon, maxHearts: FIT.hearts };
  assert.equal(at({}), 'camp');
  assert.equal(at({ camps }), 'pell');
  assert.equal(at({ camps, outlaws: { pell: 1 } }), 'dorn');
  assert.equal(at({ camps, outlaws: { pell: 2, dorn: 1 } }), 'voss');
  assert.equal(at({ camps, outlaws: three }), 'fit');
  assert.equal(at({ camps, outlaws: three, ...fit }), 'mail');
  assert.equal(at({ camps, outlaws: { ...three, mail: 1 } }), 'ring', 'somebody who won without them is sent back for them');
  assert.equal(at({ camps, outlaws: { ...three, mail: 1 }, shaed: 1 }), 'ring', 'he is not back yet');
  assert.equal(at({ camps, outlaws: { ...three, mail: 1 }, shaed: 1, faeBack: 1 }), undefined);
});

test('a bounty is paid once, at any inn, and none pays for a term', () => {
  const said = [], g = Object.create(null, Object.getOwnPropertyDescriptors(Outlaws));
  Object.assign(g, { f: BLANK(), coinage: 'ceald', pois: [], audio: { sfx() {} }, ui: { bigTitle: t => said.push(t), flash() {} }, save() {} });
  assert.equal(g.bountyOwed(), null);
  for (const o of OUTLAWS) { g.outlawFalls({ named: o, x: 0, y: 0, z: 0 }); assert.ok(g.isDown(o.id)); }
  let was = 0;
  for (const o of OUTLAWS) {
    assert.equal(g.bountyOwed().id, o.id);
    g.payBounty();
    assert.equal(g.f.purse.drabs - was, o.pays); was = g.f.purse.drabs;
    assert.ok(o.pays < tuitionFor(QUESTIONS));
  }
  assert.equal(g.bountyOwed(), null); g.payBounty(); assert.equal(g.f.purse.drabs, was);
});

for (const seed of [20261204, 777]) test(`on ${seed} each has a camp of his own, and the oak stands on level ground in the Eld`, async () => {
  W.reseed(seed);
  await W.bakeTerrain(hydraulic, thermal, flowMap, null);
  const pois = W.buildPOIs(), camps = outlawCamps(pois), of = OUTLAWS.map(o => camps[o.id]);
  assert.ok(of.every(Boolean));
  assert.equal(new Set(of.map(p => p.id)).size, OUTLAWS.length);
  const oak = camps.mail;
  assert.ok(oak.oak && W.eldDepth(oak.x, oak.z) >= 0.5 && W.roadDist(oak.x, oak.z) > 60);
  assert.ok(W.slopeAt(oak.x, oak.z, 5.5).steep < 0.03);
  assert.ok(Math.hypot(oak.x - W.FAE_RING.x, oak.z - W.FAE_RING.z) > 100);
  assert.ok(W.oakDist(oak.x, oak.z) < 1);
  // tame by a town, and worse in the old wood
  const imre = W.TOWNS.find(t => t.name === 'IMRE');
  assert.equal(W.wildness(imre.x, imre.z), 0);
  assert.ok(W.wildness(oak.x, oak.z) > 0.5);
});

/* The other side of the ring has shapes in it, so it wants the real library. */
let THREE = null;
try { THREE = createRequire(new URL('../standalone/package.json', import.meta.url))('three'); } catch { /* not installed */ }
test('the other side of the ring', { skip: !THREE && 'needs npm --prefix standalone ci' }, async t => {
  window.THREE = THREE;
  const { hears, darkAt, faeTrees, FAE_IN, FAE_OUT, HANGS } = await import('../fae.js');
  await t.test('it is dusk where he comes in, and night where the shadow hangs', () => { assert.equal(darkAt(FAE_IN.z), 0); assert.equal(darkAt(HANGS.z), 1); });
  await t.test('whoever stops when it comes gets there, and whoever runs does not', () => {
    const go = (speed, stops) => { let z = FAE_IN.z, h = 0, still = false, time = 0; while (z > HANGS.z && time < 300) { still = stops && (still ? h > 0.02 : h > 0.5); h = hears(h, darkAt(z), still ? 0 : speed, 0.05); if (h >= 1) return Infinity; if (!still) z -= speed * 0.05; time += 0.05; } return time; };
    assert.equal(go(6.8, false), Infinity); assert.equal(go(5.4, false), Infinity);
    assert.ok(go(5.4, true) < 60, String(go(5.4, true)));
  });
  await t.test('nothing stands in the way in, nor over the shadow', () => {
    for (const [x, z, r] of faeTrees()) { assert.ok(Math.hypot(x - FAE_IN.x, z - FAE_IN.z) > r + 3); assert.ok(Math.hypot(x - FAE_OUT.x, z - FAE_OUT.z) > r + 3); assert.ok(Math.hypot(x - HANGS.x, z - HANGS.z) > r + 3); }
    assert.ok(faeTrees().length > 50);
  });
});
