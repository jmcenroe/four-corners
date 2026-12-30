/* The sweet-eaters of Tarbean: who they come for, and what stops them. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { ready, THREE } from './figures.mjs';

const skip = ready ? false : 'needs npm --prefix standalone ci';
const W = skip ? {} : await import('../world.js'), { Eaters, isEater } = skip ? {} : await import('../eaters.js'), { Fight } = skip ? {} : await import('../fight.js');

/** One of them three metres off, and him with `coin` drabs. */
function street(night, coin = 100) {
  const said = [], g = Object.assign(Object.create({ ...Fight, ...Eaters }), {
    scene: new THREE.Scene(), enemies: [], effects: [], townsfolk: [], killed: 0, mode: 'world', p: { x: 0, y: 0, z: 0 }, f: { playtime: 0 }, girth: 0,
    sky: { isNight: night, dayLength: 1080 }, audio: { sfx() {} }, save() {}, clearAway() {}, fleeTown() {}, folkName: () => '', pickLine: () => '',
    ui: { toast: t => said.push(t), setPrompt() {}, damageNumber() {}, speech() {}, choice(who, line, all) { all[0].run(); } },
    input: { hit: () => true }, pushOutOfSolids: () => true, killEnemy(e) { e.alive = false; g.killed++; },
    paysFor(n) { if (coin < n) return false; coin -= n; return true; },
  });
  g.townsfolk.push({ person: 'sweeteater', obj: new THREE.Group(), x: 3, y: 0, z: 0, yaw: 0, kind: 1 });
  return { g, said, coin: () => coin };
}

test('they are about the docks of Tarbean and nowhere else, and only a few', { skip }, () => {
  const { g } = street(false), D = W.DOCKS, port = W.TOWNS[0];
  assert.equal(port.name, 'TARBEAN');
  assert.ok(g.wantsEater(port, D.x, D.z));
  assert.ok(!g.wantsEater(port, D.x + 900, D.z), 'far from the docks');
  for (const t of W.TOWNS.slice(1)) assert.ok(!g.wantsEater(t, D.x, D.z), t.name);
  g.townsfolk.push({ ...g.townsfolk[0] }); assert.ok(!g.wantsEater(port, D.x, D.z), 'a third by day');
  g.sky.isNight = true; assert.ok(g.wantsEater(port, D.x, D.z));
});

test('by day he keeps his hands to himself, and after dark he comes', { skip }, () => {
  const day = street(false).g; day.tickEaters(0.1);
  assert.equal(day.enemies.length, 0); assert.equal(day.townsfolk.length, 1);
  const night = street(true).g; night.tickEaters(0.1);
  assert.equal(night.enemies.length, 1); assert.equal(night.enemies[0].type, 'eater'); assert.ok(night.enemies[0].alert);
  assert.equal(night.townsfolk.length, 0, 'there are two of him');
});

test('a jot sends him off, and he does not turn round and come again', { skip }, () => {
  const { g, coin } = street(true, 10); g.tickEaters(0.1);
  assert.ok(g.eaterInteraction()); assert.equal(coin(), 0);
  assert.equal(g.enemies.length, 0); assert.equal(g.townsfolk.filter(isEater).length, 1); assert.equal(g.killed, 0);
  g.tickEaters(0.1); assert.equal(g.enemies.length, 0);
  const poor = street(true, 9); poor.g.tickEaters(0.1); poor.g.eaterInteraction();
  assert.equal(poor.g.enemies.length, 1); assert.equal(poor.coin(), 9); assert.match(poor.said.at(-1), /JOT/);
});

test('a drab by day keeps him off that night', { skip }, () => {
  const { g, coin } = street(false); g.askEater(g.townsfolk[0]); assert.equal(coin(), 99);
  g.sky.isNight = true; g.tickEaters(300); assert.equal(g.enemies.length, 0);
  g.tickEaters(800); assert.equal(g.enemies.length, 1);
});
