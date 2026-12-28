/* Haert and Levinshir on paper: everybody can get to every door, nobody stands
   inside anything, and nothing the plan wants was left out for want of room. */
import { test } from 'node:test';
import assert from 'node:assert/strict';

const any = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === 'children' ? [] : any, apply: () => any, construct: () => any });
globalThis.window = { THREE: any }; globalThis.document = any;
const { haertPlan, HAERT_WALKS } = await import('../haert.js');
const { levinshirPlan, laneAt, LANE, LANE_LOTS } = await import('../levinshir.js');
const { HAERT, TOWNS } = await import('../world.js');

const nil = () => {}, run = (...a) => a.at(-1)();
const kit = seed => {
  let s = seed;
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const blockers = [], shops = [], haunts = [], posts = [], homes = [], doors = [];
  const block = (x, z, hw, hd, rot = 0) => { for (const v of [x, z, hw, hd, rot]) assert.ok(Number.isFinite(v)); blockers.push({ x, z, hw, hd, rot }); };
  const clear = (x, z, r) => blockers.every(b => { const c = Math.cos(b.rot), q = Math.sin(b.rot), dx = x - b.x, dz = z - b.z; return Math.abs(dx * c - dz * q) > b.hw + r || Math.abs(dx * q + dz * c) > b.hd + r; });
  const house = (x, z, yaw, w, d, S, o = {}) => { block(x, z, w / 2 + 0.15, d / 2 + 0.15, yaw); homes.push({ x, z, yaw, w, d }); if (o.extra) o.extra({ eave: 3, top: 5, dx: o.doorX || 0 }); return { floor: 0, eave: 3 }; };
  const m = new Proxy({ as: run, at: run }, { get: (t, k) => t[k] || nil });
  let floor = null;
  return { blockers, shops, haunts, posts, homes, doors, clear, floor: () => floor, K: {
    m, at: () => 0, stand: (x, z, yaw, fn) => fn(), house, block, some: p => rnd() < p, span: (a, b) => a + (b - a) * rnd(), pick: a => a[rnd() * a.length | 0], mix: () => 0, clear, fits: () => true, light: nil, lantern: nil, barrel: nil, logs: nil,
    lamp: (x, z) => block(x, z, 0.2, 0.2), cart: (x, z, yaw) => block(x, z, 0.82, 1.15, yaw), trough: (x, z, yaw) => block(x, z, 1, 0.4, yaw), bench: (x, z, yaw) => block(x, z, 0.8, 0.3, yaw), well: (x, z) => block(x, z, 1.1, 1.1),
    shopfront: (x, z, yaw, kind) => { house(x, z, yaw, 7.5, 6.5); shops.push({ x: x + Math.sin(yaw) * 4.1, z: z + Math.cos(yaw) * 4.1, kind }); }, opens: (x, z, yaw, kind) => doors.push({ x, z, yaw, kind }),
    floorOf: (r, fn) => { floor = fn; }, ramp: (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, haunts, posts,
  } };
};
const flood = (k, from, R) => {
  const key = (x, z) => x + ',' + z, seen = new Set([key(...from)]), todo = [from];
  while (todo.length) {
    const [x, z] = todo.pop();
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + a, v = z + b; if (Math.abs(u) > R * 2 || Math.abs(v) > R * 2 || seen.has(key(u, v)) || !k.clear(u / 2, v / 2, 0.42)) continue; seen.add(key(u, v)); todo.push([u, v]); }
  }
  return (x, z, r = 1) => { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (seen.has(key(Math.round(x * 2) + a, Math.round(z * 2) + b))) return true; return false; };
};
const front = h => [h.x + Math.sin(h.yaw) * (h.d / 2 + 0.75), h.z + Math.cos(h.yaw) * (h.d / 2 + 0.75)];
/* Where folk.js puts whoever has a post. */
const stands = p => [p.x - Math.cos(p.yaw) * 1.5, p.z + Math.sin(p.yaw) * 1.5];

for (const [name, plan, R, from] of [['Haert', haertPlan, 84, [8, -60]], ['Levinshir', levinshirPlan, 76, [0, 140]]]) for (const seed of [31, 7, 1999]) test(`${name} can be walked, laid out with ${seed}`, () => {
  const k = kit(seed); plan(k.K);
  const to = flood(k, from, R);
  for (const h of k.homes) assert.ok(to(...front(h)), `a door cannot be reached at ${h.x.toFixed(1)}, ${h.z.toFixed(1)}`);
  for (const [x, z] of k.haunts) assert.ok(k.clear(x, z, 0.4) && to(x, z), `nobody can get to ${x.toFixed(1)}, ${z.toFixed(1)}`);
  for (const p of k.posts) assert.ok(k.clear(...stands(p), 0.4) && to(...stands(p)), `${p.name} stands in something`);
  for (const q of [...k.shops, ...k.doors]) assert.ok(to(q.x, q.z), `the ${q.kind} is walled up`);
  for (let i = 0; i < k.homes.length; i++) for (let j = 0; j < i; j++) { const a = k.homes[i], b = k.homes[j]; assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > (Math.min(a.w, a.d) + Math.min(b.w, b.d)) / 2 + 0.5, 'two houses share a wall'); }
  const e = k.floor(); for (let x = -70; x < 70; x += 3) for (let z = -70; z < 70; z += 3) { const f = e(x, z); if (f) assert.ok(Number.isFinite(f.edge) && f.edge >= 0 && f.edge <= 1.001); }
});

test('Haert has a school, its baths, a smith and a tree nobody can walk through', () => {
  const k = kit(5); haertPlan(k.K);
  assert.deepEqual(k.posts.map(p => p.name), ['shehyn', 'vashet']);
  assert.deepEqual(k.shops.map(p => p.kind), ['smith']);
  assert.equal(k.homes.length, HAERT.homes.length);
  assert.ok(!k.clear(HAERT.tree.u, HAERT.tree.v, 0));
  for (const [x, z, r] of HAERT.parks) for (const h of HAERT.homes) assert.ok(Math.hypot(x - h.u, z - h.v) > r + Math.max(h.w, h.d) / 2, `a park runs into the house at ${h.u}, ${h.v}`);
  assert.ok(HAERT_WALKS.length > 8);
});

test('Levinshir is one road with nothing standing in it, and has a tavern, a smith and a shop', () => {
  const k = kit(5); levinshirPlan(k.K);
  for (let z = 58; z > -58; z -= 0.5) for (const o of [-LANE + 0.5, 0, LANE - 0.5]) assert.ok(k.clear(laneAt(z) + o, z, 0.3), `something stands in the road at ${z}`);
  assert.deepEqual(k.doors.map(d => d.kind), ['levinshir']);
  assert.deepEqual(k.shops.map(d => d.kind).sort(), ['provisioner', 'smith']);
  assert.deepEqual(k.posts.map(p => p.name).sort(), ['gran', 'mayor']);
  assert.equal(k.homes.length, LANE_LOTS.reduce((n, [, l]) => n + l.length, 0));
  assert.ok(TOWNS.some(t => t.name === 'LEVINSHIR'));
});
