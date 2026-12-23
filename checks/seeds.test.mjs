import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bake, field } from './land.mjs';

test('one seed is always the same land', async () => {
  await bake(777);
  const once = Buffer.from(field());
  await bake(12345);
  assert.ok(!once.equals(field()), 'two seeds gave one land');
  await bake(777);
  assert.ok(once.equals(field()), 'one seed gave two lands');
});
