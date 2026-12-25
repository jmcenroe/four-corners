/* Goods, work and the smith's coats: that they pay, and that they do not pay too well. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../money.js';
import { GOODS, PACKS, COATS, MARKETS, Trade, askFor, giveFor, inCoin, workAt, parcelPay } from '../trade.js';

const names = MARKETS.map(t => t.name), SEEDS = [777, 1234, 42, 90210];
const sum = (n, one) => Array.from({ length: n }, (_, i) => one(i)).reduce((a, b) => a + b, 0);

test('every town makes one thing, and everything is wanted in a town that is there', () => {
  assert.deepEqual(Object.values(GOODS).map(g => g.from).sort(), [...names].sort());
  for (const g of Object.values(GOODS)) for (const w of g.wants) assert.ok(names.includes(w) && w !== g.from, w);
});

test('nothing sells where it was bought for what it cost, market day or not, in either coin', () => {
  for (const seed of SEEDS) for (let day = 0; day < 30; day++) for (const [id, g] of Object.entries(GOODS)) for (const market of [1, 0.78]) for (const coin of [M.CEALD, M.VINT]) {
    assert.ok(inCoin(giveFor(id, g.from, seed, day), coin) < inCoin(askFor(id, g.from, seed, day, 0, market), coin, true), `${id} day ${day}`);
  }
});

test('any pack full of one thing pays wherever it is wanted, taking one day with another', () => {
  for (const seed of SEEDS) for (const [id, g] of Object.entries(GOODS)) for (const to of g.wants) for (const { holds } of PACKS) {
    let paid = 0, got = 0;
    for (let day = 0; day < 40; day++) { paid += sum(holds, i => askFor(id, g.from, seed, day, i)); got += sum(holds, i => giveFor(id, to, seed, day, i)); }
    assert.ok(got > paid && got < paid * 2.6, `${holds} of ${id} to ${to}: ${paid} for ${got}`);
  }
});

test('the further it goes the better it pays', () => {
  const mean = to => sum(40, day => giveFor('lamps', to, 777, day)) / 40;
  assert.ok(mean('SEVEREN') > mean('ATUR') && mean('ATUR') > mean('IMRE'));
  assert.ok(parcelPay(4) > parcelPay(2) && parcelPay(2) > parcelPay(0.4));
});

test('an inn has the same work however often he asks, and none for its own town', () => {
  const pois = [{ kind: 'camp', id: 'camp:1:1', x: MARKETS[0].x + 200, z: MARKETS[0].z, y: 20, size: 3, title: 'Low Camp' }];
  for (const t of MARKETS) for (let day = 0; day < 20; day++) {
    const at = { inn: 'X', town: t.name, x: t.x, z: t.z }, world = { seed: 777, day, pois, camps: {} };
    const a = workAt(at, world);
    assert.deepEqual(a, workAt(at, world));
    assert.ok(a.some(j => j.kind === 'parcel'));
    assert.ok(a.every(j => j.to !== t.name && j.pay > 0));
  }
  const here = { inn: 'X', town: names[0], x: MARKETS[0].x, z: MARKETS[0].z };
  assert.ok(workAt(here, { seed: 1, day: 0, pois, camps: {} }).some(j => j.kind === 'camp'));
  assert.ok(!workAt(here, { seed: 1, day: 0, pois, camps: { 'camp:1:1': 1 } }).some(j => j.kind === 'camp'));
});

test('a coat always lets something through, and a dearer one lets less', () => {
  const g = Object.create(null, Object.getOwnPropertyDescriptors(Trade));
  for (let amount = 1; amount <= 20; amount++) {
    const got = COATS.map((_, coat) => { g.f = { coat }; return g.throughCoat(amount); });
    assert.equal(got[0], amount);
    assert.ok(got[2] >= 1 && got[2] <= got[1] && got[1] <= got[0], String(got));
    assert.ok(got.every(Number.isInteger));
  }
});
