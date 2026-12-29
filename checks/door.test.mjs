/* The Four-Plate Door never opens, and what it does goes by the greystones. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
const three = new URL('../standalone/node_modules/three/build/three.cjs', import.meta.url);
const skip = existsSync(three) ? false : 'needs npm --prefix standalone ci';
globalThis.window = { THREE: skip ? null : createRequire(import.meta.url)(three.pathname) };
const { doorAt } = skip ? {} : await import('../door.js');
const over = (share, again) => { const all = []; for (let t = 0; t <= doorAt(0, share, again).end; t += 1 / 30) all.push(doorAt(t, share, again)); return all; };
const most = (all, of) => Math.max(...all.map(of)), turned = s => s.turn.reduce((n, k) => n + k, 0);

test('the plates turn as far as the greystones are awake, and always go back', { skip }, () => {
  let last = 0;
  for (let n = 1; n <= 10; n++) {
    const all = over(n / 10), far = most(all, turned);
    assert.ok(far > last, `${n} stones turn them no further than ${n - 1}`);
    assert.ok(Math.abs(far - n / 10 * 4) < 0.02, `${n} stones: ${far}`);
    assert.ok(turned(all.at(-1)) < 0.01 && all.at(-1).swell < 0.01, `${n} stones leave it open`);
    last = far;
  }
});

test('only all of them bring the light, and only then does the box open, once', { skip }, () => {
  const nine = over(0.9), ten = over(1), more = over(1, true);
  assert.equal(most(nine, s => s.swell + s.knock + s.lid + s.word + s.dark), 0);
  assert.ok(most(ten, s => s.swell) > 0.99 && ten.at(-1).lid === 1 && ten.at(-1).glass === 1);
  assert.ok(ten.every(s => !s.lid || s.swell === 0), 'the box waits until the door has shut');
  assert.ok(more.every(s => s.lid === 1) && more.at(-1).end < ten.at(-1).end);
});
