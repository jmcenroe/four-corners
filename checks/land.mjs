/* The land. Four files ask this of the four seeds everything here is measured
   on, one each, so they run side by side: one seed cannot tell a plain from
   a mountainside. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as W from '../world.js';
import { hydraulic, thermal, flowMap } from '../erode.js';
import { COAST, SHEET, STONE_ROAD, onSheet } from '../atlas.js';
import { resettleWaystones } from '../save.js';
import { coldOf } from '../season.js';
import { systemsAt, fallAt, Lying } from '../weather.js';

const STONES = ['IMRE', 'THE GREAT STONE ROAD', 'THE ELD', 'THE UNIVERSITY', 'LEVINSHIR',
  'THE STORMWAL', 'TARBEAN', 'SEVEREN', 'HAERT', 'TREBON'];
export const bake = async seed => {
  W.reseed(seed);
  await W.bakeTerrain(hydraulic, thermal, flowMap, null);
};
const { halfX, halfZ } = W.WORLD;
export const field = () => Buffer.from(W.bakedField().data.buffer);

export function checkLand(seed) {
  test(`seed ${seed}`, async t => {
    await bake(seed);
    const pois = W.buildPOIs();
    const of = kind => pois.filter(p => p.kind === kind);

    await t.test('the ground is a number everywhere, with land and sea', () => {
      let land = 0, all = 0;
      for (let x = -halfX; x <= halfX; x += 40) for (let z = -halfZ; z <= halfZ; z += 40) {
        const h = W.heightAt(x, z);
        assert.ok(Number.isFinite(h), `height at ${x}, ${z} is ${h}`);
        assert.ok(Number.isInteger(W.colorAt(x, z, h, W.slopeAt(x, z).steep)), `no colour at ${x}, ${z}`);
        all++; if (h > W.WORLD.seaLevel) land++;
      }
      assert.ok(land / all > 0.55 && land / all < 0.75, `${(land / all * 100).toFixed(0)}% land`);
    });

    await t.test('in the depth of winter all of it is snow, and none in summer down here', () => {
      for (const [year, share] of [[0.85, 1], [0.35, 0]]) for (const q of [...W.TOWNS, W.UNIVERSITY]) {
        assert.equal(W.snowfallAt(q.x, q.z, undefined, coldOf(year)), share, `${q.name} at ${year}`);
      }
    });

    await t.test('weather passes over every town, and never over the whole land', () => {
      const wet = W.TOWNS.map(() => 0);
      let n = 0;
      for (let d = 0; d < 32; d += 1 / 60, n++) {
        const about = systemsAt(d);
        W.TOWNS.forEach((q, i) => { if (fallAt(q.x, q.z, d, about) > 0.3) wet[i]++; });
        let under = 0, all = 0;
        for (let x = -0.9; x < 1; x += 0.2) for (let z = -0.9; z < 1; z += 0.2, all++) {
          if (fallAt(x * halfX, z * halfZ, d, about) > 0.3) under++;
        }
        assert.ok(under / all < 0.65, `${under} of ${all} places under it on day ${d}`);
      }
      // Haert is hard against the eastern edge, and most of it goes by to the west
      W.TOWNS.forEach((q, i) => assert.ok(wet[i] / n > (q.name === 'HAERT' ? 0.05 : 0.08) && wet[i] / n < 0.4, `${q.name} wet ${(wet[i] / n * 100).toFixed(0)}% of the time`));
    });

    await t.test('snow settles in winter, goes in spring, and is the same for a file opened again', () => {
      const lived = new Lying(), white = L => { let c = 0; for (const b of L.bytes) if (b > 100) c++; return c / L.bytes.length; };
      lived.update(5); assert.ok(white(lived) < 0.12, 'white in autumn');
      for (let d = 5; d < 11.5; d += 0.25) lived.update(d);
      lived.update(11.5); assert.ok(white(lived) > 0.6, `${white(lived)} white in winter`);
      const opened = new Lying(); opened.update(11.5);
      let off = 0; for (let i = 0; i < opened.bytes.length; i++) off = Math.max(off, Math.abs(opened.bytes[i] - lived.bytes[i]));
      assert.ok(off <= 10, `a file opened again is ${off} out of 255 different`);
      lived.update(14.5); assert.ok(white(lived) < 0.12, 'still white in spring');
    });

    await t.test('it snows wherever the snow lies, and never on the towns', () => {
      let white = 0;
      for (let x = -halfX; x <= halfX; x += 40) for (let z = -halfZ; z <= halfZ; z += 40) {
        const h = W.heightAt(x, z), f = W.snowfallAt(x, z, h);
        assert.ok(f >= 0 && f <= 1, `snowfall ${f} at ${x}, ${z}`);
        if (W.biomeAt(x, z, h, 0) === W.BIOME.SNOW) {
          white++;
          assert.equal(f, 1, `${f} of the fall is snow on white ground at ${x}, ${z}`);
        }
      }
      assert.ok(white > 0, 'no snow anywhere');
      for (const q of [...W.TOWNS, W.UNIVERSITY]) assert.ok(W.snowfallAt(q.x, q.z) < 0.5, `snow at ${q.name}`);
    });

    await t.test('deep snow slows a man in the open, and nobody on a road or in a town', () => {
      let open = 0, deep = 0;
      for (let x = -halfX; x <= halfX; x += 97) for (let z = -halfZ; z <= halfZ; z += 97) {
        const h = W.heightAt(x, z), d = W.snowDeep(x, z, h, 1);
        assert.ok(d >= 0 && d <= 1, `${d} deep at ${x}, ${z}`);
        if (h < 150) assert.equal(W.snowDeep(x, z, h, 0.2), 0, `a dusting is deep at ${x}, ${z}`);
        if (W.roadDist(x, z) < 5) assert.equal(d, 0, `deep on the road at ${x}, ${z}`);
        else if (h > W.WORLD.seaLevel + 2) { open++; if (d > 0.5) deep++; }
      }
      assert.ok(deep / open > 0.6, `only ${(deep / open * 100).toFixed(0)}% of open ground gets deep`);
      for (const q of W.TOWNS) assert.equal(W.snowDeep(q.x, q.z, W.heightAt(q.x, q.z), 1), 0, `deep in ${q.name}`);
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
      assert.equal(of(W.POI.TREE).length, 1);
      const named = pois.filter(p => p.title).map(p => p.title);
      assert.equal(new Set(named).size, named.length, 'two places share a name');
    });

    await t.test('the lightning tree stands on its hill, over a stone and a brook that runs', () => {
      const T = W.LIGHTNING, h = (u, v) => W.heightAt(T.x + u, T.z + v), top = h(0, 0);
      assert.ok(top > T.level + 4 && top < T.level + 6, `the hill is ${(top - T.level).toFixed(1)} m`);
      assert.ok(top - h(...T.stone) > 3.5, 'the stone is not at the foot of it');
      let last = Infinity;
      for (let u = -T.reach + 4; u <= T.reach - 4; u += 1) {
        const v = W.brookLine(u), water = W.brookTop(u);
        assert.ok(water < last, 'the brook runs uphill'); last = water;
        assert.ok(h(u, v) < water - 0.1, `the bed is dry ${u} m along: ${(h(u, v) - water).toFixed(2)}`);
        for (const side of [-1, 1]) assert.ok(h(u, v + side * 5.5) > water + 0.15, `no bank ${u} m along`);
      }
      for (const u of [-T.reach - 3, T.reach + 3]) assert.ok(h(u, W.brookLine(u)) > W.brookTop(u), 'the water ends in the air');
      for (let a = 0; a < 6.2; a += 0.3) assert.equal(W.treeDensity(T.x + Math.cos(a) * 20, T.z + Math.sin(a) * 20, 20, W.BIOME.FOREST), 0);
      assert.ok(W.townDist(T.x, T.z) > 45, 'it is in the village');
    });

    await t.test('Haert and Levinshir stand on ground that will take them', () => {
      for (const [name, P] of [['HAERT', W.HAERT], ['LEVINSHIR', W.LEVINSHIR]]) {
        const T = W.TOWNS.find(q => q.name === name);
        for (let u = -T.r; u <= T.r; u += 4) for (let v = -T.r; v <= T.r; v += 4) assert.ok(W.heightAt(T.x + u, T.z + v) > W.WORLD.seaLevel + 1.5, `${name} is wet at ${u}, ${v}`);
        const stone = of(W.POI.WAYSTONE).find(p => p.name === name);
        assert.ok(Math.hypot(stone.x - P.stone.x, stone.z - P.stone.z) < 1, 'the greystone has moved');
        for (const p of pois) if (p.kind !== W.POI.TOWN && p !== stone) assert.ok(Math.hypot(p.x - T.x, p.z - T.z) > T.r * (p.kind === W.POI.RUNE ? 0.6 : 1), `${p.id} is in ${name}`);
      }
      const H = W.HAERT, h = (u, v) => W.heightAt(H.x + u, H.z + v), Q = H.tree;
      for (const q of H.homes) {                          // level from the door out, and earth to the eaves behind
        const s = Math.sin(q.yaw), c = Math.cos(q.yaw), on = (a, b) => h(q.u + a * c + b * s, q.v - a * s + b * c), sill = on(0, q.d / 2 + 0.5);
        for (const a of [-1.5, 0, 1.5]) assert.ok(Math.abs(on(a, q.d / 2 + 2) - sill) < 0.5, `the step at ${q.u}, ${q.v} is ${(on(a, q.d / 2 + 2) - sill).toFixed(2)} m out`);
        if (q.bank) assert.ok(on(0, -q.d / 2 - 4) > sill + 1.2, `the house at ${q.u}, ${q.v} is not dug in`);
      }
      for (let a = 0; a < 6.28; a += 0.2) if (Math.cos(a - Q.way) < 0) assert.ok(h(Q.u + Math.sin(a) * (Q.r + 5), Q.v + Math.cos(a) * (Q.r + 5)) > h(Q.u, Q.v) + 2.5, `the hollow is open at ${a.toFixed(1)}`);
      for (let r = 0; r < Q.r + 14; r++) assert.ok(W.slopeAt(H.x + Q.u + Math.sin(Q.way) * r, H.z + Q.v + Math.cos(Q.way) * r).steep < 0.15, `the way in to the tree is steep ${r} m out`);
      for (let x = -70; x < 70; x += 7) for (let z = -70; z < 70; z += 7) assert.equal(W.treeDensity(H.x + x, H.z + z, h(x, z), W.BIOME.FOREST), 0, 'a wood has grown in Haert');
    });

    await t.test('a place is called what the map calls it', () => {
      const called = (x, z) => W.placeNameAt(x, z, pois), at = (u, v) => { const p = onSheet(u, v); return called(p.x, p.z); };
      for (const q of [...W.TOWNS, ...of(W.POI.WAYSTONE)]) assert.equal(called(q.x, q.z), q.name);
      // every dry spot on Yll, out from one in the middle of it, and nothing across the water
      const step = 12, { x, z } = onSheet(530, 1000), seen = new Set(['0,0']), todo = [[0, 0]];
      for (const [i, j] of todo) {
        assert.equal(called(x + i * step, z + j * step), 'YLL', `${i * step}, ${j * step} m from the middle of Yll`);
        for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
          if (seen.has(`${a},${b}`) || W.heightAt(x + a * step, z + b * step) <= W.WORLD.seaLevel) continue;
          seen.add(`${a},${b}`); todo.push([a, b]);
        }
      }
      assert.ok(todo.length > 5000, `Yll is only ${todo.length} spots`);
      for (let a = -halfX; a <= halfX; a += 24) for (let b = -halfZ; b <= halfZ; b += 24) {
        if (W.heightAt(a, b) <= W.WORLD.seaLevel || seen.has(`${Math.round((a - x) / step)},${Math.round((b - z) / step)}`)) continue;
        const p = { u: a / SHEET.scale + SHEET.w / 2, v: b / SHEET.scale + SHEET.h / 2 };
        if (called(a, b) === 'YLL') assert.ok(p.u > 310 && p.u < 715 && p.v > 850 && p.v < 1270, `YLL at ${p.u}, ${p.v}`);
      }
      assert.equal(at(1020, 975), 'JUNPUI');
      assert.equal(at(1115, 1000), 'THE SMALL KINGDOMS', 'the shore across from it');
      assert.equal(at(1700, 1100), 'VINTAS');
      assert.equal(at(1800, 250), 'THE STORMWAL');
    });

    await t.test('the University hill can be walked up from the bridge', () => {
      const U = W.UNIVERSITY, B = W.BRIDGE, far = Math.hypot(B.x - U.x, B.z - U.z);
      const h = d => W.heightAt(U.x + (B.x - U.x) / far * d, U.z + (B.z - U.z) / far * d);
      for (let d = U.flat; d < U.foot; d += 4) {
        const g = Math.abs(h(d + 4) - h(d)) / 4;
        assert.ok(g < 1.15, `a grade of ${g.toFixed(2)} at ${d} m from the top`);
      }
    });

    await t.test('the town at the University is level to its last house', () => {
      const U = W.UNIVERSITY;
      for (let r = 0; r <= 100; r += 10) for (let a = 0; a < 24; a++) {
        const x = U.mid.x + Math.sin(a * Math.PI / 12) * r, z = U.mid.z + Math.cos(a * Math.PI / 12) * r, y = W.heightAt(x, z);
        assert.ok(Math.abs(y - U.top) < 0.6, `${y.toFixed(1)}, ${r} m out at ${a * 15} degrees`);
      }
    });

    await t.test('nothing is built on the road, or in a town that did not ask for it', () => {
      const free = [W.POI.TOWN, W.POI.WAYSTONE, W.POI.RUNE, W.POI.BRIDGE, W.POI.UNIVERSITY, W.POI.DOCKS];      // the Archives are the middle of their town
      for (const p of pois) if (!free.includes(p.kind)) {
        assert.ok(W.roadDist(p.x, p.z) >= 24, `${p.id} is on the road`);
        assert.ok(W.townDist(p.x, p.z) >= 12, `${p.id} is in a town`);
      }
      for (const p of of(W.POI.WAYSTONE)) assert.ok(W.roadDist(p.x, p.z) > 12, `${p.name} is on the road`);
    });

    await t.test('every town and greystone is on one piece of land', () => {
      const st = 8, n = Math.floor(halfX * 2 / st), m = Math.floor(halfZ * 2 / st);
      const at = (x, z) => Math.round((z + halfZ) / st) * n + Math.round((x + halfX) / st);
      const seen = new Uint8Array(n * m), todo = [at(W.IMRE.x, W.IMRE.z)];
      while (todo.length) {
        const k = todo.pop(), i = k % n, j = Math.floor(k / n), x = -halfX + i * st, z = -halfZ + j * st;
        if (seen[k] || i < 1 || j < 1 || i > n - 2 || j > m - 2 || W.heightAt(x, z) <= W.WORLD.seaLevel) continue;
        seen[k] = 1;
        todo.push(k - 1, k + 1, k - n, k + n);
      }
      for (const p of [...of(W.POI.TOWN), ...of(W.POI.WAYSTONE)]) assert.ok(seen[at(p.x, p.z)], `${p.name} is cut off by water`);
    });

    await t.test('the Great Stone Road is straight, from the Stormwal to the bridge, and dry', () => {
      const { line } = W.ROADS[0], [a, b] = STONE_ROAD.map(p => onSheet(...p));
      assert.equal(line.length, 2);
      for (const p of [a, b]) assert.ok(W.roadProject(p.x, p.z).dist < 0.5);
      let wet = 0;
      for (let s = 0; s < W.ROAD_LENGTH; s += 4) {
        const p = W.roadPointAt(s);
        if (W.heightAt(p.x, p.z) > W.WORLD.seaLevel) continue;
        wet++;
        assert.ok(Math.abs(s - W.BRIDGE.s) < W.BRIDGE.half - 4, `water on the road ${s} m along`);
      }
      assert.ok(wet > 3, 'the bridge crosses no water');
      for (const e of [-1, 1]) assert.ok(Math.abs(W.roadHeightAt(W.BRIDGE.s + e * W.BRIDGE.half) - W.BRIDGE.deck) < 0.05, 'a step onto the bridge');
    });

    await t.test('the bridge stands high over a canyon, with rock at both ends', () => {
      const B = W.BRIDGE, { dx, dz } = W.roadPointAt(B.s), h = (on, off) => W.heightAt(B.x + dx * on - dz * off, B.z + dz * on + dx * off);
      assert.ok(B.half * 2 > 61, 'under two hundred feet');
      for (const off of [-12, 0, 12]) {
        assert.ok(h(0, off) < W.WORLD.seaLevel, `no water ${off} m from the middle`);
        for (const e of [-1, 1]) {
          assert.ok(h(e * 48, off) > B.deck - 5, `the rim is at ${h(e * 48, off).toFixed(1)}`);
          assert.ok(h(e * 25, 0) < B.deck - 8, 'the canyon has filled up under the bridge');
        }
      }
      for (const e of [-1, 1]) for (const on of [-1, 0, 1, 3]) assert.ok(Math.abs(h(e * (B.half + on), 0) - B.deck) < 0.35, 'a step onto the bridge');
    });

    await t.test('the crest of the bridge is where the Archives come into view', () => {
      const B = W.BRIDGE, U = W.UNIVERSITY, far = Math.hypot(B.x - U.x, B.z - U.z), roof = W.heightAt(U.x, U.z) + U.tall;
      const y = d => { const p = W.roadPointAt(B.s + d); return Math.abs(d) < B.half ? B.deck + W.bridgeRise(d) : W.heightAt(p.x, p.z); };
      assert.ok(W.roadPointAt(0).dz * (B.x - U.x) - W.roadPointAt(0).dx * (B.z - U.z) < 3, 'the University stands to one side of the bridge');
      // the lowest thing over the University that an eye `d` metres short of the crest can see
      const seen = d => {
        const eye = y(d) + 1.7;
        let m = -9;
        for (let q = d - 2; q > -B.half; q -= 2) m = Math.max(m, (y(q) - eye) / (d - q));
        return eye + m * (d + far);
      };
      assert.ok(roof - seen(0) > 30, 'the Archives cannot be seen from the crest');
      for (let d = 30; d <= 300; d += 10) assert.ok(roof - seen(d) < 6, `${(roof - seen(d)).toFixed(0)} m of the Archives show ${d} m short of the crest`);
    });

    await t.test('the coast is where the map draws it', () => {
      // points well clear of any shore, by the rings themselves
      const inside = (u, v) => COAST.reduce((n, ring) => n + ring.filter((a, i) => {
        const b = ring[(i + 1) % ring.length];
        return (a[1] > v) !== (b[1] > v) && u < a[0] + (v - a[1]) * (b[0] - a[0]) / (b[1] - a[1]);
      }).length, 0) & 1;
      let far = 0, wrong = 0;
      for (let u = 20; u < 1860; u += 20) for (let v = 20; v < 1270; v += 20) {
        const { x, z } = onSheet(u, v);
        if (Math.abs(W.shoreAt(x, z)) < 80) continue;
        far++;
        if ((W.heightAt(x, z) > W.WORLD.seaLevel) !== !!inside(u, v)) wrong++;
      }
      assert.ok(far > 3000 && wrong === 0, `${wrong} of ${far} points are on the wrong side of the shore`);
    });

    await t.test('the Sheer is sixty metres, and both stairs go all the way up it', () => {
      const T = of(W.POI.TOWN).find(p => p.name === 'SEVEREN'), S = W.SHEER, c = Math.cos(T.gateYaw), s = Math.sin(T.gateYaw), face = S.LINE[0][1];
      const at = (x, z) => [T.x + x * c + z * s, T.z - x * s + z * c], h = (x, z) => W.heightAt(...at(x, z));
      for (let x = -50; x <= 50; x += 4) {
        if (Math.abs(x) > 18) assert.ok(Math.abs(h(x, 4) - T.y) < 2.4, `the street below is ${(h(x, 4) - T.y).toFixed(1)} m out at ${x}`);
        assert.ok(Math.abs(h(x, -20) - h(x, 30) - S.RISE) < 3, `the Sheer is ${(h(x, -20) - h(x, 30)).toFixed(1)} m at ${x}`);
      }
      S.STAIRS.forEach((q, i) => {
        const { foot, head } = W.flightEnds(i), way = Math.sign(q.to - q.x), long = Math.abs(q.to - q.x);
        assert.ok(head - foot > 56 && head - foot < 64, `stair ${i} climbs ${(head - foot).toFixed(1)} m`);
        // from the street, up the middle of every flight, a hand at a time
        const walk = [[q.x + way * 1.3, face + q.n * q.w + 1.5]];
        for (let k = 0; k < q.n; k++) { const z = face + (q.n - k - 0.5) * q.w, a = k & 1 ? long - 1.3 : 1.3; walk.push([q.x + way * a, z], [q.x + way * (long - a), z]); }
        walk.push([walk.at(-1)[0], face - 2]);
        let last = h(...walk[0]), most = 0;
        for (let k = 0; k + 1 < walk.length; k++) for (let f = 0, n = Math.ceil(Math.hypot(walk[k + 1][0] - walk[k][0], walk[k + 1][1] - walk[k][1]) / 0.1); f <= n; f++) {
          const [x, z] = [walk[k][0] + (walk[k + 1][0] - walk[k][0]) * f / n, walk[k][1] + (walk[k + 1][1] - walk[k][1]) * f / n], y = W.flightAt(...at(x, z)) ?? h(x, z) + (z < face ? S.WALK : 0);
          if (z < face + 0.01 && z > face - 0.35) continue;               // the paving carries him over the very edge
          most = Math.max(most, Math.abs(y - last)); last = y;
        }
        assert.ok(most < 0.3, `there is a step of ${most.toFixed(2)} m on stair ${i}`);
        assert.ok(last - h(...walk[0]) > 56, `stair ${i} stops short`);
      });
    });

    await t.test('Imre is flat to its last house, and walked into from the road', () => {
      const T = W.TOWNS.find(q => q.name === 'IMRE'), { gateYaw: a } = W.townGate(T), c = Math.cos(a), s = Math.sin(a);
      const h = (x, z) => W.heightAt(T.x + x * c + z * s, T.z - x * s + z * c);
      for (let x = -44; x <= 44; x += 4) for (let z = -44; z <= 44; z += 4) {
        assert.ok(Math.abs(h(x, z) - T.base) < 2.2, `${h(x, z).toFixed(1)} against ${T.base.toFixed(1)} at ${x}, ${z}`);
      }
      for (let z = 40; z < 64; z += 2) assert.ok(Math.abs(h(0, z + 2) - h(0, z)) < 0.5, `a step in the street ${z} m out`);
    });

    await t.test('Trebon lies in a bowl, with the farm on its hill and tracks that can be walked', () => {
      const T = W.TREBON, town = W.TOWNS.find(q => q.name === 'TREBON'), floor = W.heightAt(T.x, T.z);
      assert.deepEqual([town.x, town.z], [T.x, T.z]);
      for (let x = -54; x <= 54; x += 6) for (let z = -54; z <= 54; z += 6) {
        assert.ok(Math.abs(W.heightAt(T.x + x, T.z + z) - floor) < 1.6, `the floor of the town is not flat at ${x}, ${z}`);
      }
      let above = 0;
      for (let a = 0; a < 48; a++) if (Math.max(...[110, 125, 140].map(r => W.heightAt(T.x + Math.sin(a * Math.PI / 24) * r, T.z + Math.cos(a * Math.PI / 24) * r))) > floor + 4) above++;
      assert.ok(above >= 34, `only ${above} of 48 bearings have a rim`);
      const farm = pois.find(p => p.kind === W.POI.FARM);
      assert.ok(farm && farm.y > floor + 8, 'the farm is not on a hill');
      for (let a = 0; a < 12; a++) assert.ok(Math.abs(W.heightAt(farm.x + Math.sin(a) * 18, farm.z + Math.cos(a) * 18) - farm.y) < 1.5, 'the yard is not level');
      assert.ok(!pois.some(p => p !== farm && Math.hypot(p.x - farm.x, p.z - farm.z) < 26), 'something else is in the yard');
      W.TRACKS.forEach(({ line }, k) => {
        if (k < 3) assert.ok(Math.max(Math.abs(line[0][0] - T.x), Math.abs(line[0][1] - T.z)) < 61, `track ${k} does not begin in the town`);
        for (let i = 1; i < line.length; i++) {
          const [ax, az] = line[i - 1], [bx, bz] = line[i], h = W.heightAt(bx, bz), g = Math.abs(h - W.heightAt(ax, az)) / Math.hypot(bx - ax, bz - az);
          assert.ok(h > W.WORLD.seaLevel + 1, `track ${k} is under water`);
          assert.ok(g < 0.55, `track ${k} climbs ${g.toFixed(2)}`);
        }
      });
    });

    await t.test('the docks of Tarbean are level, with deep water beside them and a way up into Waterside', () => {
      const D = W.DOCKS, c = Math.cos(D.yaw), s = Math.sin(D.yaw), P = (u, v) => [D.x + u * c + v * s, D.z - u * s + v * c], h = (u, v) => W.heightAt(...P(u, v));
      for (const [u, v] of [[0, 0], [30, -20], [-41, 25]]) { const q = W.onDocks(...P(u, v)); assert.ok(Math.hypot(q[0] - u, q[1] - v) < 1e-6, 'onDocks does not undo it'); }
      for (let u = -40; u <= 40; u += 4) for (let v = -26; v <= (Math.abs(u) > 30 ? -20 : -12); v += 2) assert.ok(Math.abs(h(u, v) - D.top) < 0.12, `the quay is ${(h(u, v) - D.top).toFixed(2)} m out at ${u}, ${v}`);
      for (let u = -38; u <= 38; u += 4) for (let v = 2; v <= 30; v += 4) assert.ok(h(u, v) < W.WORLD.seaLevel - 2, `a ship would ground at ${u}, ${v}: ${h(u, v).toFixed(1)}`);
      for (let v = -62; v < -14; v += 1) assert.ok(Math.abs(h(11.1, v + 1) - h(11.1, v)) < 0.3, `a step in the way up ${-v} m from the water`);
      assert.ok(!pois.some(p => p.kind !== W.POI.DOCKS && p.kind !== W.POI.TOWN && W.docksDist(p.x, p.z) < 0), 'something else is on the quay');
    });

    await t.test('Haven stands level in its grounds, and the track from the University comes to its gate', () => {
      const H = W.HAVEN, T = W.TOWNS.find(q => q.name === 'HAVEN'), c = Math.cos(H.yaw), s = Math.sin(H.yaw), P = (x, z) => [H.x + x * c + z * s, H.z - x * s + z * c];
      for (let x = -36; x <= 36; x += 6) for (let z = -24; z <= 0; z += 6) assert.ok(Math.abs(W.heightAt(...P(x, z)) - T.base) < 1.3, `the house is not on the level at ${x}, ${z}: ${(W.heightAt(...P(x, z)) - T.base).toFixed(1)}`);
      for (let z = 0; z < 60; z += 2) assert.ok(Math.abs(W.heightAt(...P(0, z + 2)) - W.heightAt(...P(0, z))) < 0.7, `a step in the drive ${z} m out`);
      const line = W.TRACKS[3].line, a = line[0], b = line.at(-1), gate = P(0, H.gate), U = W.UNIVERSITY.mid;
      assert.ok(Math.hypot(b[0] - gate[0], b[1] - gate[1]) < 8, 'the track misses the gate');
      assert.ok(Math.hypot(a[0] - U.x, a[1] - U.z) < 106, 'the track does not begin in the town');
      for (const p of pois) if (p.name !== 'HAVEN') assert.ok(Math.hypot(p.x - H.x, p.z - H.z) > 55, `${p.id} is in the grounds of Haven`);
      for (const [x, z] of [[20, 20], [-30, 10], [0, 35]]) assert.equal(W.treeDensity(...P(x, z), 20, W.BIOME.FIELD), 0, 'a wood on the lawn');
    });

    await t.test('the road is one a cart can take, and meets Tarbean, Atur and Imre level', () => {
      let worst = 0;
      for (let s = 0; s + 10 < W.ROAD_LENGTH; s += 10) {
        worst = Math.max(worst, Math.abs(W.roadHeightAt(s + 10) - W.roadHeightAt(s)) / 10);
      }
      assert.ok(worst <= 0.0851, `steepest grade ${(worst * 100).toFixed(2)}%`);
      for (const town of W.TOWNS.filter(q => q.meetsRoad)) {
        const p = W.ROADS.find(q => q.name === town.meetsRoad), at = p.at(p.project(town.x, town.z).s);
        const step = Math.abs(W.heightAt(at.x, at.z) - town.base);
        assert.ok(step < 1, `${step.toFixed(2)} m between the street and the floor of ${town.name}`);
      }
    });
  });
}
