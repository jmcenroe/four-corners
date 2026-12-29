/* A coin has to be worth something. Everything he can earn, held against what
   a term at the University costs, which is the thing there is to save for. */
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.window = {};
const { FOUND } = await import('../money.js');
const { GOODS, PACKS, MARKETS, askFor, giveFor, parcelPay, campPay } = await import('../trade.js');
const { tuitionFor, QUESTIONS, PIECES } = await import('../student.js');
const W = await import('../world.js');

const TERM = tuitionFor(QUESTIONS), KM = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) / 1000;
const sum = (n, one) => Array.from({ length: n }, (_, i) => one(i)).reduce((a, b) => a + b, 0);

test('nothing lying about pays a tenth of a term by itself, except the best chest', () => {
  for (const v of [...FOUND.coins, FOUND.chest.purse, FOUND.chest.cache, ...FOUND.leavings, FOUND.scrap(3)]) assert.ok(v > 0 && v <= TERM / 9, String(v));
  assert.ok(FOUND.chest.full <= TERM / 6);
});

test('work pays by the hour of walking, and no one piece of it pays for a term', () => {
  const far = Math.max(...MARKETS.flatMap(a => MARKETS.map(b => KM(a, b))));
  assert.ok(parcelPay(far) < TERM / 3, String(parcelPay(far)));
  assert.ok(parcelPay(far) > FOUND.chest.full && parcelPay(0.4) > FOUND.chest.cache, 'a parcel is worth less than a box by the road');
  assert.ok(campPay({ size: 4, y: 0 }) > PIECES[0].pays, 'fighting pays less than tin');
  assert.ok(campPay({ size: 4, y: 200 }) < TERM / 2);
});

test('one load of goods does not make him rich', () => {
  for (const { holds } of PACKS) for (const [id, g] of Object.entries(GOODS)) for (const to of MARKETS) {
    if (to.name === g.from) continue;
    const gain = sum(30, day => sum(holds, i => giveFor(id, to.name, 777, day, i) - askFor(id, g.from, 777, day, i))) / 30;
    assert.ok(gain < (holds === PACKS[0].holds ? TERM / 1.8 : TERM * 1.3), `${holds} of ${id} to ${to.name}: ${Math.round(gain)}`);
  }
});

test('every chest in the world is worth fewer than ten terms', () => {
  W.reseed(777);
  const worth = [0, 0, FOUND.chest.purse, FOUND.chest.cache, FOUND.chest.full, FOUND.chest.full];
  const all = W.buildPOIs().filter(p => p.kind === 'chest').reduce((n, p) => n + worth[p.loot], 0);
  assert.ok(all > TERM * 3 && all < TERM * 10, String(all));
});
