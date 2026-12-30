/* What he fights with, and where it comes from. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { ready, THREE } from './figures.mjs';
globalThis.window = Object.assign(globalThis.window || {}, { THREE });
const skip = ready ? false : 'needs three: npm --prefix standalone ci';
const { WEAPONS, IRON, KETAN, NAMED, FORGED, BOUTS, YARD, FIRST_BAR, armOf, bladeOn, ironOn, Arms } = await import('../arms.js');
const { BLANK } = await import('../save.js');
const { Shops } = ready ? await import('../shops.js') : { Shops: {} };
const { FIT } = await import('../goals.js');

const file = more => ({ ...BLANK(), ...more });
/** Enough of a game to hold a bout or a shop in. */
function game(f) {
  const said = [], g = Object.create(null, { ...Object.getOwnPropertyDescriptors(Shops), ...Object.getOwnPropertyDescriptors(Arms) });
  const put = (k, value) => Object.defineProperty(g, k, { value, writable: true, configurable: true });
  for (const [k, v] of Object.entries({ f, said, coinage: 'ceald', mode: 'world', p: { x: YARD.x, y: 0, z: YARD.z + 5 }, enemies: [], pickups: [],
    audio: { sfx() {} }, save() {}, cancelSwing() {}, clearAway() {}, standAt: () => 0, folkName: () => 'VASHET', folkNote: () => '', pickLine: () => 'talk',
    nearestTown: () => ({ name: 'NEWARRE', r: 60 }), dealWith: () => null, heatMul: () => 1, keen: false, canHaggle: () => false, agreed: () => '', priceHeat: () => 0, dropPickup: (kind, x, y, z, opts) => { const it = { kind, x, z, opts }; g.pickups.push(it); return it; },
    spawnEnemy: (type, x, z, o) => { const e = { type, x, z, alive: true, ...o }; g.enemies.push(e); return e; },
    ui: { bigTitle: t => said.push(t), toast: t => said.push(t), dialog: (who, t) => said.push(who + ': ' + t), speech: (r, w, t) => said.push(t), choice: (w, t, opts) => { g.opts = opts; } } })) put(k, v);
  put('opts', null);
  return g;
}

test('each thing in his hand is better than the last', () => {
  const steps = [file(), file({ iron: 1 }), ...[1, 2, 3, 4].map(weapon => file({ weapon }))].map(f => armOf(f));
  assert.equal(steps[1], IRON);
  for (let i = 1; i < steps.length; i++) assert.ok(steps[i].dmg > steps[i - 1].dmg && steps[i].reach > steps[i - 1].reach);
  assert.equal(armOf(file({ iron: 3, ketan: 1 })), KETAN);
  assert.equal(armOf(file({ weapon: 4, ketan: 1, iron: 2 }), true), KETAN, 'a bout is with bare hands');
});

test('nobody has heard of the Ketan before Haert', () => { assert.ok(!/KETAN/.test(armOf(file()).name)); });

test('no body, smith or chest has the named sword, and bandits have nothing good', () => {
  assert.ok(FORGED.length === NAMED && FIT.weapon < NAMED);
  let good = 0, all = 0;
  for (const type of ['bandit', 'mercenary', 'deserter', 'sympathist', 'shamble', 'draug', 'taken', 'wolf', 'draccus', 'captain']) for (let tier = 0; tier < 4; tier++) for (let a = 0; a < 50; a++) for (let b = 0; b < 50; b++) {
    const got = bladeOn(type, tier, a / 50, b / 50);
    assert.ok(got <= 2);
    if (type === 'bandit') { if (!(tier % 2)) assert.equal(got, 0, 'he had a club'); if (got) { all++; good += got === 2; } }
  }
  assert.ok(good > 0 && good / all < 0.2, 'a stolen one is rare');
  assert.equal(ironOn('draccus', 0.9), 2);
});

test('a smith wants the pig iron and the coin, and takes both', { skip }, () => {
  const g = game(file({ iron: 2, weapon: 0 })), swords = g.shopStock('smith').filter(s => s.iron);
  assert.deepEqual(swords.map(s => s.iron), [1, 2, 4]);
  swords[1].run();
  assert.equal(g.f.iron, 0); assert.equal(g.f.weapon, 2);
  assert.deepEqual(g.shopStock('smith').filter(s => s.iron).map(s => s.id), ['blade3']);
  assert.equal(game(file({ weapon: 4 })).shopStock('smith').filter(s => s.iron).length, 0);
  // without it he is told what he is short of
  g.f.purse.drabs = 9999; g.shopWith({ trade: 'smith' });
  g.opts.find(o => /VINTISH/.test(o.label)).run();
  assert.equal(g.f.weapon, 2); assert.equal(g.f.purse.drabs, 9999); assert.match(g.said.at(-1), /4 bars of pig iron, and you have none/);
});

test('the first bar is waiting for him, once', () => {
  const g = game(file()); g.p = { ...FIRST_BAR, y: 0 };
  g.tickArms(); g.tickArms();
  assert.equal(g.pickups.length, 1); assert.ok(g.pickups[0].opts.first);
  g.pickups.length = 0; g.f.firstBar = 1; g.tickArms();
  assert.equal(g.pickups.length, 0);
});

test('three bouts, and nobody is worse off for one', () => {
  const g = game(file({ weapon: 2, hearts: 3 })), who = { named: 'vashet' }, ask = () => { g.opts = null; g.askVashet(who); return g.opts; };
  ask()[0].run(); assert.equal(g.f.ketan, 1);
  ask()[0].run(); assert.ok(g.bout); assert.equal(g.arm, KETAN);
  g.f.hearts = 0; g.boutLost();
  assert.equal(g.f.hearts, 3); assert.equal(g.f.bouts, 0); assert.equal(g.enemies.length, 0);
  for (let i = 0; i < 3; i++) { assert.equal(g.f.weapon, 2); ask()[0].run(); assert.equal(g.bout.e.named, BOUTS[i]); g[BOUTS[i].yields](g.bout.e); }
  assert.equal(g.f.weapon, NAMED); assert.equal(g.enemies.length, 0);
  assert.equal(ask(), null, 'and then she only talks');
  // walking off ends it
  const h = game(file({ ketan: 1, firstBar: 1 })); h.startBout(0); h.p.x += 40; h.tickArms();
  assert.equal(h.bout, null); assert.equal(h.f.bouts, 0);
});

test('a sword somebody already has is still theirs', () => {
  for (const weapon of [1, 2, 3, 4]) assert.equal(armOf(file({ weapon })), WEAPONS[weapon]);
});
