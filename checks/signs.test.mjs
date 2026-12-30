/* The seven signs: always at a real place he can walk to, and always with
   something coming of it, whether he goes or not. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
const three = new URL('../standalone/node_modules/three/build/three.cjs', import.meta.url);
const skip = existsSync(three) ? false : 'needs npm --prefix standalone ci';
globalThis.window = { THREE: skip ? null : createRequire(import.meta.url)(three.pathname) };
const { SIGNS, KINDS, Signs, chooseSign, LIFE, NEAR, FAR, TURN } = skip ? {} : await import('../signs.js');
const { fearAt } = skip ? {} : await import('../fears.js');
const W = skip ? {} : await import('../world.js');
const { bake } = skip ? {} : await import('./land.mjs');
const { BLANK } = await import('../save.js');

test('along the road there is nearly always somewhere for one to happen, and it is out of town', { skip }, async () => {
  await bake(777);
  const pois = W.buildPOIs(), kinds = new Set(); let some = 0, all = 0;
  for (const road of W.ROADS) for (let s = 0; s < road.length; s += 60) {
    const { x, z } = road.at(s); all++;
    const got = new Set();
    for (let n = 0; n < 12; n++) {
      const q = chooseSign(pois, x, z, Object.fromEntries([...got].map(k => [k, 1])));
      if (!q) break;
      got.add(q.k); kinds.add(q.k);
      const d = Math.hypot(q.poi.x - x, q.poi.z - z);
      assert.ok(d >= NEAR && d <= FAR && SIGNS[q.k].at.includes(q.poi.kind));
      assert.ok(!W.TOWNS.some(t => W.townEdge(t, q.poi.x, q.poi.z) < (t.safe ? 90 : 25)), `${q.poi.id} is in a town`);
    }
    if (got.size) some++;
  }
  assert.equal(kinds.size, 7, [...kinds].join());
  assert.ok(some / all > 0.85, `${some} of ${all}`);
});

/* As much of the game as `updateSigns` asks for, and one camp 200 m north. */
function world(more = {}) {
  const said = [], sent = [], dropped = [], poi = { id: 'camp:1', kind: 'camp', x: 0, z: 0, y: 0, title: 'Fogbank Camp' };
  const g = Object.assign(Object.create(Signs), {
    f: { ...BLANK(), used: true, waystones: { a: 1 }, ...more }, p: { x: 0, y: 0, z: 200, grounded: true }, pois: [poi], enemies: [{ campId: 'camp:1', obj: {} }],
    mode: 'field', time: 0, alarCap: 1, cam: { shake: 0 }, sky: { dayLength: 1080 },
    audio: { sfx() {}, hush(yes) { g.hush = yes; } }, ui: { bigT: 0, bigTitle: t => said.push(t), toast: t => said.push(t), flash() {} },
    dressSigns() {}, save() {}, clearAway() {}, contends: () => false, compass: () => 'N', dryAt: () => true,
    sendFor: (...q) => sent.push(q), dropPickup: (...q) => dropped.push(q),
  });
  Object.defineProperty(g, 'here', { get: () => [g.p.x, g.p.z] });
  g.run = secs => { for (let i = 0; i < secs * 4; i++) { g.f.playtime += 0.25; g.updateSigns(0.25); } };
  return Object.assign(g, { said, sent, dropped, poi });
}

test('nothing goes wrong until a stone is awake', { skip }, () => {
  const g = world({ waystones: {} }); g.run(900);
  assert.deepEqual([g.said, g.f.sign], [[], null]);
});

test('going to see counts, takes his breath, and leaves something', { skip }, () => {
  const g = world(); g.run(60);
  assert.equal(g.f.sign.id, 'camp:1'); assert.deepEqual(g.signSpot(), [0, 0]);
  assert.equal(g.enemies.length, 0, 'the men are still at the camp'); assert.ok(g.touched('camp:1'));
  const k = g.f.sign.k; g.p.z = 8; g.run(1);
  assert.deepEqual([g.f.sign, g.f.signsSeen, g.f.signs[k], g.f.passed], [null, 1, 1, 0]);
  assert.ok(g.f.alar === 0 && g.p.winded && g.f.hearts === 2.5 && g.dropped.length > 1 && g.sent.every(q => q[0] === fearAt(0, 0)) && g.sent.length === 1);
  assert.ok(g.touched('camp:1') && !g.emptied('camp:1'));
  g.f.playtime += 1081; assert.ok(!g.touched('camp:1'), 'a day later it is still wrong');
});

test('once he has been told what they are, one takes half his breath and no blood', { skip }, () => {
  const g = world({ farm: { told: 1 } }); g.run(60); g.p.z = 8; g.run(1);
  assert.deepEqual([g.f.signsSeen, g.f.alar, g.p.winded, g.f.hearts], [1, 0.5, undefined, 3]);
});

test('keeping away costs nothing but the place, until the second time', { skip }, () => {
  const g = world(); g.run(60); g.run(LIFE + 1);
  assert.deepEqual([g.f.sign, g.f.signsSeen, g.f.alar, g.sent.length], [null, 0, 1, 0]);
  assert.ok(g.emptied('camp:1')); assert.equal(g.talkedOf(), 'Fogbank Camp');
  g.f.passed = TURN; g.run(50);
  assert.deepEqual([g.sent.map(q => q[0]), g.f.passed], [['scrael'], 0]);
});

test('its clock stands still indoors, and a file remembers it', { skip }, () => {
  const g = world(); g.run(60);
  const left = g.f.sign.left; g.mode = 'delve'; g.run(400);
  assert.equal(g.f.sign.left, left);
  const again = world(JSON.parse(JSON.stringify(g.f))); again.run(1);
  assert.equal(again.f.sign.id, 'camp:1'); assert.ok(again.f.sign.left < left);
  const moved = world({ ...JSON.parse(JSON.stringify(g.f)), sign: { k: 'flame', id: 'camp:9', left: 100, where: 'x' } }); moved.run(1);
  assert.equal(moved.f.sign, null, 'a place that is not there any more');
});

test('silence is heard only near it, and never follows him away', { skip }, () => {
  const g = world({ sign: { k: 'silence', id: 'camp:1', left: 100, where: 'x' } });
  g.run(1); assert.equal(g.hush, false);
  g.p.z = 60; g.run(1); assert.equal(g.hush, true);
  g.mode = 'delve'; g.run(1); assert.equal(g.hush, false);
});

test('every sign has its words, and they fit', { skip }, () => {
  assert.equal(KINDS.length, 7);
  for (const k of KINDS) for (const s of [SIGNS[k].name, ...SIGNS[k].seen]) assert.ok(s.length > 8 && s.length <= 40 && s === s.toUpperCase(), s);
});
