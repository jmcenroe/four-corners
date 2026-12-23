/* The land, on the four seeds everything here is measured on. One seed
   cannot tell a plain from a mountainside. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as W from '../world.js';
import { hydraulic, thermal, flowMap, resolveWater } from '../erode.js';
import { resettleWaystones } from '../save.js';

const SEEDS = [20261204, 12345, 777, 20260101];
const STONES = ['IMRE', 'THE GREAT STONE ROAD', 'THE ELD', 'THE UNIVERSITY', 'LEVINSHIR',
  'THE STORMWAL', 'TARBEAN', 'SEVEREN', 'HAERT', 'TREBON'];
const bake = async seed => {
  W.reseed(seed);
  await W.bakeTerrain(hydraulic, thermal, flowMap, null, resolveWater);
};
const field = () => Buffer.from(W.bakedField().data.buffer);

for (const seed of SEEDS) {
  test(`seed ${seed}`, async t => {
    await bake(seed);
    const pois = W.buildPOIs();
    const of = kind => pois.filter(p => p.kind === kind);

    await t.test('the ground is a number everywhere, with land and sea', () => {
      let land = 0, all = 0;
      for (let x = -1850; x <= 1850; x += 25) for (let z = -1850; z <= 1850; z += 25) {
        const h = W.heightAt(x, z);
        assert.ok(Number.isFinite(h), `height at ${x}, ${z} is ${h}`);
        assert.ok(Number.isInteger(W.colorAt(x, z, h, W.slopeAt(x, z).steep)), `no colour at ${x}, ${z}`);
        all++; if (h > W.WORLD.seaLevel) land++;
      }
      assert.ok(land / all > 0.35 && land / all < 0.95, `${(land / all * 100).toFixed(0)}% land`);
    });

    await t.test('it snows wherever the snow lies, and never on the towns', () => {
      let white = 0;
      for (let x = -1850; x <= 1850; x += 25) for (let z = -1850; z <= 1850; z += 25) {
        const h = W.heightAt(x, z), f = W.snowfallAt(x, z, h);
        assert.ok(f >= 0 && f <= 1, `snowfall ${f} at ${x}, ${z}`);
        if (W.biomeAt(x, z, h, 0) === W.BIOME.SNOW && Math.hypot(x - W.UNIVERSITY.x, z - W.UNIVERSITY.z) > 300) {
          white++;
          assert.equal(f, 1, `${f} of the fall is snow on white ground at ${x}, ${z}`);
        }
      }
      assert.ok(white > 0, 'no snow anywhere');
      for (const q of [...W.TOWNS, W.UNIVERSITY]) assert.ok(W.snowfallAt(q.x, q.z) < 0.5, `snow at ${q.name}`);
    });

    await t.test('every greystone stands, in the order saves and regions rely on', () => {
      assert.deepEqual(of(W.POI.WAYSTONE).map(p => p.name), STONES);
      of(W.POI.WAYSTONE).forEach((p, i) => assert.equal(p.region, i));
    });

    await t.test('a file that has woken every stone keeps all of them', () => {
      const ids = of(W.POI.WAYSTONE).map(p => p.id).sort();
      const f = { waystones: Object.fromEntries(ids.map(id => [id, 1])) };
      resettleWaystones(f, pois);
      assert.deepEqual(Object.keys(f.waystones).sort(), ids);
    });

    await t.test('every place is dry, and has an id of its own', () => {
      assert.equal(new Set(pois.map(p => p.id)).size, pois.length);
      for (const p of pois) if (p.kind !== W.POI.RUNE) assert.ok(p.y > W.WORLD.seaLevel, `${p.id} is at ${p.y}`);
      assert.deepEqual(of(W.POI.TOWN).map(p => p.name), W.TOWNS.map(q => q.name));
      assert.equal(of(W.POI.UNIVERSITY).length, 1);
      assert.equal(of(W.POI.FAERING).length, 1);
      const named = pois.filter(p => p.title).map(p => p.title);
      assert.equal(new Set(named).size, named.length, 'two places share a name');
    });

    await t.test('every town and greystone is on one piece of land', () => {
      const st = 6, n = 617, at = (x, z) => Math.round((z + 1850) / st) * n + Math.round((x + 1850) / st);
      const seen = new Uint8Array(n * n), todo = [at(W.IMRE.x, W.IMRE.z)];
      while (todo.length) {
        const k = todo.pop(), x = -1850 + (k % n) * st, z = -1850 + Math.floor(k / n) * st;
        if (seen[k] || Math.hypot(x, z) > 1840 || W.heightAt(x, z) <= W.WORLD.seaLevel) continue;
        seen[k] = 1;
        todo.push(k - 1, k + 1, k - n, k + n);
      }
      for (const p of [...of(W.POI.TOWN), ...of(W.POI.WAYSTONE)]) assert.ok(seen[at(p.x, p.z)], `${p.name} is cut off by water`);
    });

    await t.test('the road from Imre to Severen is straight, with Atur on it', () => {
      const i = W.ROAD.findIndex(([x, z]) => x === W.IMRE.x && z === W.IMRE.z), leg = W.ROAD.slice(i);
      const [a, b] = [leg[0], leg.at(-1)], long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (const [x, z] of leg) {
        const off = Math.abs((x - a[0]) * (b[1] - a[1]) - (z - a[1]) * (b[0] - a[0])) / long;
        assert.ok(off < 1.5, `${x}, ${z} is ${off.toFixed(1)} m off the line`);
      }
      const atur = W.TOWNS.find(q => q.name === 'ATUR');
      assert.ok(W.roadDist(atur.x, atur.z) < 1.5);
    });

    await t.test('the palace stair at Severen meets both streets', () => {
      const T = of(W.POI.TOWN).find(p => p.name === 'SEVEREN'), S = W.SHEER, a = T.gateYaw;
      // walk it from the street below to the one above, a hand at a time
      const at = v => { const z = -T.radius * 1.5 * 0.06 - v; return [T.x + z * Math.sin(a), T.z + z * Math.cos(a)]; };
      let last = W.heightAt(...at(-S.RUN - 2)), most = 0;
      const { foot, head } = W.flightEnds();
      for (let v = -S.RUN - 2; v <= S.RUN + 2; v += 0.1) {
        const y = W.heightAt(...at(v));
        most = Math.max(most, Math.abs(y - last)); last = y;
        const on = W.flightAt(...at(v));
        if (Math.abs(Math.abs(v) - S.RUN) > 0.01) assert.equal(on !== null, Math.abs(v) < S.RUN, `${v.toFixed(1)} m along`);
      }
      assert.ok(head - foot > 3.5 && head - foot < 6.5, `it climbs ${(head - foot).toFixed(2)} m`);
      assert.ok(most < 0.2, `there is a drop of ${most.toFixed(2)} m on it`);
    });

    await t.test('the road is one a cart can take, and meets Tarbean and Atur level', () => {
      let worst = 0;
      for (let s = 0; s + 10 < W.ROAD_LENGTH; s += 10) {
        worst = Math.max(worst, Math.abs(W.roadHeightAt(s + 10) - W.roadHeightAt(s)) / 10);
      }
      assert.ok(worst <= 0.0851, `steepest grade ${(worst * 100).toFixed(2)}%`);
      for (const town of W.TOWNS.filter(q => q.meetsRoad)) {
        const step = Math.abs(W.roadHeightAt(W.roadProject(town.x, town.z).s) - town.base);
        assert.ok(step < 0.5, `${step.toFixed(2)} m between the street and the floor of ${town.name}`);
      }
    });
  });
}

test('one seed is always the same land', async () => {
  await bake(777);
  const once = Buffer.from(field());
  await bake(12345);
  assert.ok(!once.equals(field()), 'two seeds gave one land');
  await bake(777);
  assert.ok(once.equals(field()), 'one seed gave two lands');
});
