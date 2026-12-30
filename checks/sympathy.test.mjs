/* What a binding costs: less the closer the link, and less again with Heart of Stone. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.window = globalThis.window || { THREE: new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : window.THREE, apply: () => window.THREE, construct: () => window.THREE }) };
const { LINKS, LIKENESS, PRACTICE, linkTo, takenFrom, bindingCost, Sympathy } = await import('../sympathy.js');
const { BLANK, migrate } = await import('../save.js');

test('a closer link always costs less, and Heart of Stone takes a third off any', () => {
  const costs = Object.keys(LINKS).map(l => bindingCost(l, 0));
  assert.deepEqual(costs, [...costs].sort((a, b) => b - a));
  assert.equal(new Set(costs).size, 4);
  for (const l in LINKS) assert.ok(Math.abs(bindingCost(l, 1) / bindingCost(l, 0) - 2 / 3) < 1e-9);
  assert.ok(costs[0] < BLANK().maxAlar * 0.55, 'a man who has lost his name can still make the worst of them');
});

test('the link is the closest he has', () => {
  assert.equal(linkTo('bandit', undefined, true), 'iron');
  assert.equal(linkTo('bandit', undefined, false), 'chalk');
  assert.equal(linkTo('bandit', 'hair', true), 'hair');
  assert.equal(linkTo('bandit', 'blood', true), 'blood');
  assert.equal(linkTo('scrael', undefined, true), 'chalk');
  for (const list of Object.values(LIKENESS)) for (const l of list) assert.ok(LINKS[l]);
});

test('a blade brings blood away, a hand a hair, and nothing from what has none', () => {
  assert.equal(takenFrom('bandit', true), 'blood');
  assert.equal(takenFrom('bandit', false), 'hair');
  assert.equal(takenFrom('bandit', false, 'blood'), 'blood');
  assert.equal(takenFrom('scrael', true), undefined);
  assert.equal(takenFrom('shamble', false), undefined);
});

test('Elxa Dal asks for ten, teaches it once, and it stays on file', () => {
  const said = [], f = migrate({ ...BLANK(), closeBinds: PRACTICE - 1 });
  let saved = 0;
  const game = { ...Sympathy, f, audio: { sfx() {} }, save: () => saved++, folkName: () => 'DAL', folkNote: () => '', pickLine: () => 'a line',
    ui: { speech: (r, w, text, note) => said.push(note), bigTitle() {}, choice: (w, t, options) => options[0].run() } };
  const rec = {};
  game.askDal(rec);
  assert.match(said[0], /9 OF 10/);
  assert.equal(f.stoneHeart, 0);
  f.closeBinds++;
  game.askDal(rec);
  assert.deepEqual([f.stoneHeart, saved], [1, 1]);
  game.ui.choice = () => assert.fail('he has nothing more to teach');
  game.askDal(rec); game.askDal(rec);
  const old = migrate({ ...BLANK(), used: true });
  delete old.closeBinds;
  assert.equal(migrate({ ...BLANK(), ...old }).closeBinds, 0);
});
