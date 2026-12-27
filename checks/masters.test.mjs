/* The nine masters: each is out on the University's ground twice a day, in a
   place he can stand, and dressed as J asked. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.window = globalThis.window || { THREE: new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : window.THREE, apply: () => window.THREE, construct: () => window.THREE }) };
const { MASTERS, MASTERS_DOORS, mastersOut } = await import('../masters.js');
const { inCampus } = await import('../world.js');
const actors = readFileSync(new URL('../actors.js', import.meta.url), 'utf8');

test('there are nine, and every door they use is on the University\'s own ground', () => {
  assert.equal(new Set(MASTERS.map(m => m.key)).size, 9);
  for (const [u, v] of MASTERS_DOORS) assert.ok(inCampus(u, v), `${u}, ${v}`);
});

test('every one of them is out at least twice in the light of any day, and never all at once', () => {
  for (let day = 0; day < 40; day++) {
    const seen = {};
    for (let h = 6; h < 21; h += 3) {
      const out = mastersOut(day, h + 0.5);
      assert.equal(out.length, 4);
      for (const o of out) seen[o.master.key] = (seen[o.master.key] || 0) + 1;
    }
    for (const m of MASTERS) assert.ok(seen[m.key] >= 2, `${m.key} on day ${day}`);
    for (const h of [0, 3, 5.99, 21, 23.9]) assert.ok(mastersOut(day, h).length >= 1);
  }
});

test('they are all in master\'s robes but Kilvin, who is dressed for the forge', () => {
  for (const m of MASTERS) {
    const line = actors.match(new RegExp(`\\n  ${m.key}: \\{([^\\n]*)`));
    assert.ok(line, `nobody has dressed ${m.key}`);
    assert.match(line[1], m.key === 'kilvin' ? /over: forgeApron/ : /\.\.\.ROBES/, m.key);
  }
});
