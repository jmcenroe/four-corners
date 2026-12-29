/* Every country has its own woods, and none has a kind of ground where nothing
   at all will grow; the Eld is only its own; and the roof over it has no gaps.
   Needs `npm --prefix standalone ci`, like the checks on people. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready, THREE } from './figures.mjs';
import * as W from '../world.js';
import { bake } from './land.mjs';

const F = ready && await import('../flora.js'), Wild = ready && await import('../wilds.js');
const opts = { skip: ready ? false : 'three is not installed' };
const { BIOME: B } = W;

test('every name in the lists of what grows where is a plant', opts, () => {
  const trees = new Set(F.SPECIES.map(s => s.name)), shrubs = new Set(F.SHRUBS.map(s => s.name));
  for (const [land, wood] of Object.entries(Wild.WOODS)) for (const n of Object.keys(wood)) assert.ok(trees.has(n), `${n} in ${land}`);
  for (const n of Object.keys(Wild.HEDGES)) assert.ok(shrubs.has(n), n);
  const wanted = new Set(Object.values(Wild.WOODS).flatMap(w => Object.keys(w)));
  for (const n of trees) assert.ok(wanted.has(n), `${n} grows nowhere`);
});

test('every country has a tree for every ground', opts, () => {
  const lands = [...Object.values(W.NATION)];
  assert.deepEqual(Object.keys(Wild.WOODS).sort(), [...lands, 'eld'].sort());
  // where `treeDensity` and `thickness` ask for one
  const ground = [[B.FIELD, 4, 90], [B.FOREST, 4, 145], [B.MARSH, 4, 29], [B.HIGHLAND, 20, 145], [B.DESERT, 5, 85], [B.BEACH, 3, 4], [B.VOLCANO, 95, 145]];
  for (const land of lands) for (const [b, lo, hi] of ground) for (let h = lo; h <= hi; h += 1) {
    const sum = F.SPECIES.reduce((n, s) => n + (Wild.WOODS[land][s.name] || 0) * s.like(h, b), 0);
    assert.ok(sum > 0, `nothing grows in ${land} at ${h} m on ground ${Object.keys(B).find(k => B[k] === b)}`);
  }
});

test('no two countries have the same commonest tree, and the Eld shares none of its own', opts, () => {
  const first = Object.entries(Wild.WOODS).map(([, w]) => Object.entries(w).sort((a, b) => b[1] - a[1])[0][0]);
  assert.equal(new Set(first).size, first.length, first.join());
  for (const n of Object.keys(Wild.WOODS.eld)) for (const [land, w] of Object.entries(Wild.WOODS)) if (land !== 'eld') assert.ok(!w[n], `${n} in ${land}`);
});

test('the far tree is a good deal less than the near one', opts, () => {
  for (const s of F.SPECIES) {
    const [near, far] = [false, true].map(f => { const g = s.make(f); for (const v of g.attributes.position.array) assert.ok(Number.isFinite(v), s.name); return g.attributes.position.count; });
    assert.ok(far < near * 0.7, `${s.name}: ${near} corners near, ${far} far`);
  }
});

test('the plants are where they should be, and the roof of the Eld is whole', opts, async () => {
  await bake(20261204);
  const at = (u, v) => { const S = 8400 / 1860; return W.floraAt((u - 930) * S, (v - 635) * S); };
  assert.equal(at(1590, 1060), 'vintas'); assert.equal(at(390, 280), 'ceald'); assert.equal(at(530, 1060), 'yll'); assert.equal(at(1340, 330), 'modeg');
  const R = W.FAE_RING, trees = F.makeTrees(new THREE.Scene());
  const N = W.TOWNS.find(t => t.name === 'NEWARRE');
  assert.equal(W.floraAt(N.x + 40, N.z), 'commonwealth');
  let deep = 0, bare = 0;
  const roof = trees.all.at(-1);
  for (let i = 0; i < 700; i++) {
    const x = R.x + Math.cos(i * 2.39996) * Math.sqrt(i) * 12, z = R.z + Math.sin(i * 2.39996) * Math.sqrt(i) * 12;
    if (W.eldDepth(x, z) < 0.6 || Math.hypot(x - R.x, z - R.z) < 30 || W.heightAt(x, z) > 110) continue;
    assert.equal(W.floraAt(x, z), 'eld');
    let over = 0; roof.each(x, z, 7.5, () => over++);
    deep++; if (!over) bare++;
  }
  assert.ok(deep > 200, `only ${deep} places looked at`);
  assert.equal(bare, 0, `${bare} of ${deep} places with nothing overhead`);
  // nothing with a trunk you could live in stands in the ring
  trees.each(R.x, R.z, R.r + 4, (it, k) => assert.ok(!F.SPECIES[k].big, `${F.SPECIES[k].name} in the ring`));
});
