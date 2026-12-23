/* The two coinages, and what a purse can pay where. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../money.js';

test('ten drabs to a jot, ten jots to a talent', () => {
  assert.equal(M.short(100, M.CEALD), '1T');
  assert.equal(M.short(123, M.CEALD), '1T 2j 3d');
});

test('a noble outranks a bit, a bit a penny, a penny a shim', () => {
  assert.equal(M.short(80 + 20 + 4 + 1, M.VINT), '1N 1b 1p 1s');
});

test('Cealdish coin pays in Vintas, Vintish coin first', () => {
  const p = { drabs: 140, bits: 30 };
  assert.equal(M.good(p, M.VINT), 130);
  assert.equal(M.pay(p, M.VINT, 131), false);
  assert.deepEqual(p, { drabs: 140, bits: 30 });
  assert.equal(M.pay(p, M.VINT, 40), true);
  assert.deepEqual(p, { drabs: 126, bits: 0 });
});

test('everything a purse is good for can be paid', () => {
  for (let drabs = 0; drabs < 300; drabs++) {
    const p = { drabs, bits: 3 };
    assert.equal(M.pay(p, M.VINT, M.good(p, M.VINT)), true);
    assert.ok(p.drabs >= 0 && p.bits === 0);
  }
});

test('Vintish coin does not pay outside Vintas', () => {
  const p = { drabs: 5, bits: 900 };
  assert.equal(M.good(p, M.CEALD), 5);
  assert.equal(M.pay(p, M.CEALD, 6), false);
});
