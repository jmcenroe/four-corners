/* Haggling: that it is worth doing, that it can go wrong, and that no price
   talked down is ever low enough to buy a thing and sell it back at a gain. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../money.js';
import { ASKS, MOST, TEMPERS, dealFrom, answer, less, more, onLoads, Haggle } from '../haggle.js';
import { GOODS, askFor, giveFor, inCoin } from '../trade.js';

globalThis.window = globalThis.window || {};
const thirds = [0.1, 0.5, 0.9];

test('he gets what he asks for up to the mark, a counter-offer just over it, and nothing past that', () => {
  for (const { marks } of TEMPERS) for (const mark of marks) for (const ask of ASKS) {
    const got = answer(mark, ask);
    if (ask <= mark + 1e-9) assert.deepEqual(got, { say: 'yes', off: ask });
    else if (ask < mark + 0.051 && mark) assert.ok(got.say === 'near' && got.off > 0 && got.off < ask);
    else assert.equal(got.off, 0);
  }
});

test('how they look is worth reading: the best thing to ask for goes down as they get harder', () => {
  const best = TEMPERS.map((_, t) => {
    const worth = ask => thirds.reduce((s, b) => s + answer(dealFrom(thirds[t], b).mark, ask).off, 0);
    return ASKS.reduce((a, b) => worth(b) > worth(a) + 1e-9 ? b : a);
  });
  assert.ok(best[0] > best[1] && best[1] > best[2], String(best));
  // and asking for the most of everybody is not it
  const all = ask => thirds.reduce((s, a) => s + thirds.reduce((q, b) => q + answer(dealFrom(a, b).mark, ask).off, 0), 0);
  assert.ok(all(MOST) < all(0.10));
});

const game = (over = {}) => Object.create(Object.create(null, Object.getOwnPropertyDescriptors(Haggle)), Object.getOwnPropertyDescriptors({
  f: { seed: 777 }, sky: { day: 3, time: 0.5 }, nearestTown: () => ({ name: 'IMRE' }), save() {}, audio: { sfx() {} }, ...over }));

test('a counter has made up its mind until dusk, and the smith does not haggle', () => {
  const g = game(), a = g.dealWith('baker');
  a.off = 0.1; a.done = 1;
  g.sky.time = 0.79; assert.equal(g.dealWith('baker'), a);
  g.f = JSON.parse(JSON.stringify(g.f)); assert.deepEqual(g.dealWith('baker'), a);
  g.sky.time = 0.81; assert.equal(g.dealWith('baker').done, 0);
  assert.equal(Object.keys(g.f.haggled).length, 1);
  assert.equal(g.dealWith('smith'), null);
});

test('a counter-offer is on file before he answers it, and every way out goes back', () => {
  const panels = [], g = game({ ui: { choice: (who, text, opts) => panels.push(opts) } }), deal = { ...dealFrom(0.5, 0.5) };
  let back = 0;
  assert.equal(deal.mark, 0.10);
  g.haggle({ who: 'X', deal, price: 40, coin: M.CEALD, back: () => back++ });
  panels.at(-1).find(o => o.label.startsWith('OFFER ' + M.short(34, M.CEALD))).run();
  assert.ok(deal.done && deal.off === 0.05);
  panels.at(-1)[0].run(); panels.at(-1)[0].run();
  assert.equal(back, 1);
  assert.equal(g.canHaggle(deal, 40), false);
  assert.equal(g.canHaggle(dealFrom(0, 0), 1), false, 'there is nothing smaller than one drab');
});

test('nothing talked down sells where it was bought for what it cost', () => {
  const off = onLoads(MOST);
  for (const seed of [777, 1234, 42, 90210]) for (let day = 0; day < 40; day++) for (const [id, g] of Object.entries(GOODS)) for (const coin of [M.CEALD, M.VINT])
    assert.ok(inCoin(giveFor(id, g.from, seed, day), coin) < inCoin(askFor(id, g.from, seed, day, 0, 0.78 * (1 - off)), coin, true), `${id} day ${day}`);
});

test('nor does anything a pawnbroker buys, from the cheapest counter in the world', async () => {
  const { ready } = await import('./figures.mjs');
  if (!ready) return;
  const { Shops } = await import('../shops.js');
  for (const vint of [false, true]) {
    const stock = (trade, off) => {
      const g = Object.create(Object.create(null, Object.getOwnPropertyDescriptors({ ...Object.fromEntries(Object.entries(Object.getOwnPropertyDescriptors(Shops)).filter(([, d]) => d.value).map(([k, d]) => [k, d.value])) })));
      Object.assign(g, { f: { weapon: 0, arrows: 99, bombs: 99, tonics: 5, draughts: 5, marketDay: 1 }, nearestTown: () => ({ name: 'IMRE', r: 78 }), coinage: vint ? M.VINT : M.CEALD, dealWith: () => ({ off }), unseenStone: () => null });
      return trade === 'tinker' ? g.tinkerStock(off) : g.shopStock(trade);
    };
    const each = { arrow: 20, bomb: 5, tonic: 1, draught: 1 }, floor = {};
    for (const trade of ['smith', 'apothecary', 'provisioner', 'glassblower', 'tinker']) for (const it of stock(trade, trade === 'smith' ? 0 : MOST)) {
      const kind = Object.keys(each).find(k => it.id.startsWith(k));
      if (!kind) continue;
      const n = +(it.label.match(/×(\d+)/) || [0, 1])[1];
      floor[kind] = Math.min(floor[kind] ?? Infinity, it.cost / n * each[kind]);
    }
    for (const it of stock('pawnbroker', MOST)) assert.ok(it.cost < floor[it.id.slice(5)], `${it.id}: ${it.cost} against ${floor[it.id.slice(5)]}`);
  }
});

test('a price is never rounded against him, and never nothing', () => {
  for (let n = 1; n < 400; n++) for (const off of ASKS) {
    assert.ok(less(n, off) >= 1 && less(n, off) <= n && more(n, off) >= n);
  }
});

test('the Iron Wheel says which thing he is short of, and where the nearest delve is', async () => {
  const { Shops } = await import('../shops.js'), { POI } = await import('../world.js');
  const says = (orbs, drabs, delves = {}, vp = 300) => {
    const g = Object.create(Object.create(null, Object.getOwnPropertyDescriptors(Shops)), Object.getOwnPropertyDescriptors({
      f: { orbs, delves, purse: { drabs, bits: 0 } }, here: [0, 0], compass: () => 'N',
      pois: [{ kind: POI.DELVE, id: 'a', title: 'Near Sink', x: 0, z: -50 }, { kind: POI.DELVE, id: 'b', title: 'Far Well', x: 0, z: -90 }] }));
    Object.defineProperty(g, 'coinage', { value: M.CEALD });
    return g.wheelRefusal(360, vp);
  };
  assert.match(says(0, 974), /0 measures of Alar and 9 TALENTS, 7 JOTS, 4 DRABS\. You have enough coin, but you need at least 1 measure of Alar\./);
  assert.match(says(0, 5), /at least 1 measure of Alar, and more coin/);
  assert.match(says(1, 5), /1 measure of Alar and 5 DRABS\. You need more coin, or more Alar/);
  assert.match(says(0, 974), /NEAR SINK, 50M N\.$/);
  assert.match(says(0, 974, { a: 1 }), /FAR WELL, 90M N\.$/);
  assert.doesNotMatch(says(0, 974, { a: 1, b: 1 }), /delve/);
  assert.doesNotMatch(says(0, 974, {}, 0), /vessel/);
});
