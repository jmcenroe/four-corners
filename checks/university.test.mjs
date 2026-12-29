/* The town round the University, laid out on paper: everything the plan asks
   for has found room, no door or counter is inside somebody's house, and
   every sort of counter and taproom in it is one the game knows. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/* Three and the page, standing in for themselves: only the plan is run. */
const any = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : any, apply: () => any, construct: () => any });
globalThis.window = { THREE: any }; globalThis.document = any;
const { collegePlan, COLLEGE_INNS } = await import('../college.js');
const { INN_KINDS } = await import('../rooms.js');
const { TOWNS, UNIVERSITY, inCampus, onCampus } = await import('../world.js');
const source = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

function lay() {
  let s = (101 + TOWNS.findIndex(t => t.plan === 'college') * 37) >>> 0;
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const out = { houses: [], shops: [], venues: [], haunts: [], posts: [], over: [], gates: [], opened: [], paint: null };
  const nil = () => {}, stone = [24.8, 86.8, 3.6];        // the greystone at the gate
  const gap = (x, z, hw, hd) => Math.hypot(Math.max(0, Math.abs(stone[0] - x) - hw), Math.max(0, Math.abs(stone[1] - z) - hd));
  const fits = (x, z, hw, hd) => gap(x, z, hw, hd) >= stone[2];
  collegePlan({
    m: any, at: () => 0, stand: nil, block: nil, some: p => rnd() < p, span: (a, b) => a + (b - a) * rnd(), pick: a => a[rnd() * a.length | 0], mix: () => 0,
    fits, clear: (x, z, r) => fits(x, z, r, r), light: nil, lantern: nil, lamp: nil, barrel: nil, crate: nil, sack: nil, logs: nil, cart: nil, trough: nil, bench: nil,
    house: (x, z, yaw, w, d, S, o) => { out.houses.push([x, z, w / 2, d / 2, yaw]); if (o.gate) out.gates.push({ ...o.gate, x: x + Math.sin(yaw) * d / 2, z: z + Math.cos(yaw) * d / 2 }); return { floor: 0, eave: 6, top: 8, dx: o.doorX ?? 0 }; },
    shopfront: (x, z, yaw, kind) => { out.shops.push({ kind, x: x + Math.sin(yaw) * 5.2, z: z + Math.cos(yaw) * 5.2 }); },
    tavern: (x, z, kind, name) => { out.venues.push({ kind, name, x, z }); },
    opens: (x, z, yaw, kind, name, side, shuts) => { out.opened.push({ kind, name, x, z, yaw, shuts: !!shuts }); },
    clutter: nil, floorOf: (r, paint) => { out.paint = paint; }, ramp: (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); },
    flag: nil, roof: nil, lime: nil, washing: nil, haunts: out.haunts, posts: out.posts, over: out.over,
  });
  return out;
}
const plan = lay();
const inside = ([x, z, hw, hd, yaw], px, pz) => {
  const dx = px - x, dz = pz - z, c = Math.cos(yaw), s = Math.sin(yaw);
  return Math.abs(dx * c - dz * s) < hw && Math.abs(dx * s + dz * c) < hd;
};

test('every shop, inn and workshop has found somewhere to stand', () => {
  assert.deepEqual(plan.over, []);
  assert.deepEqual(plan.venues.map(v => v.name).sort(), Object.values(COLLEGE_INNS).map(i => i.name).sort());
});

test('it has as many of each trade as the book gives it', () => {
  const n = kind => plan.shops.filter(s => s.kind === kind).length;
  assert.deepEqual(['apothecary', 'bookseller', 'glassblower', 'tailor', 'bottles', 'baker', 'pawnbroker', 'smith'].map(n), [3, 4, 2, 2, 2, 1, 1, 1]);
});

test('the University\'s own ground holds its halls, and no shop, inn or house of the town', () => {
  const corners = ([x, z, hw, hd, yaw]) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * hw * Math.cos(yaw) + b * hd * Math.sin(yaw), z - a * hw * Math.sin(yaw) + b * hd * Math.cos(yaw)]);
  let halls = 0;
  for (const h of plan.houses) {
    const n = corners(h).filter(q => inCampus(...q)).length;
    assert.ok(n === 0 || n === 4, `the edge runs through the house at ${h.slice(0, 2)}`);
    if (n) halls++;
  }
  assert.equal(halls, 23);      // seven of Mains, eight wings of Mews, and the rest one or a few each
  for (const q of [...plan.shops, ...plan.venues, ...plan.posts]) assert.ok(!inCampus(q.x, q.z), `${q.kind || q.name} is on University ground`);
  const c = Math.cos(UNIVERSITY.yaw), s = Math.sin(UNIVERSITY.yaw);
  for (const [u, v] of [[0, 26], [48, 0], [-12, 38], [58, -72], [31, 71]]) assert.equal(onCampus(UNIVERSITY.x + u * c + v * s, UNIVERSITY.z - u * s + v * c), v < 71);
});

test('nobody goes about here with an instrument: what music there is, is in the inns', () => {
  assert.ok(!/'THE UNIVERSITY': \[[^\]]*(musician|trouper)/.test(source('folk.js')));
});

test('the two houses with red lamps are there, each with somebody on the step', () => {
  const words = source('words.js');
  assert.deepEqual(plan.posts.map(p => p.name).sort(), ['garden', 'step']);
  for (const p of plan.posts) assert.ok(words.includes(`post: '${p.name}'`), `nobody stands at ${p.name}`);
});

test('Haven is closed in by its fence, but for the gate, and its door can be walked up to', async () => {
  const { havenPlan, GROUNDS: G, DOOR } = await import('../haven.js');
  const boxes = [], nil = () => {}, block = (x, z, hw, hd, yaw) => boxes.push([x, z, hw, hd, yaw]);
  havenPlan({ m: any, at: () => 0, stand: nil, opens: nil, block, span: a => a, pick: a => a[0], mix: () => 0, light: nil, lantern: nil, lamp: nil, bench: nil,
    fountain: (x, z) => block(x, z, 2.35, 2.35, 0), lime: nil, floorOf: nil, ramp: nil, house: (x, z, yaw, w, d) => block(x, z, w / 2, d / 2, yaw) });
  const shut = (x, z) => boxes.some(([bx, bz, hw, hd, yaw]) => inside([bx, bz, hw + 0.4, hd + 0.4, yaw], x, z));
  const seen = new Set(), todo = [[0, 48]];
  let out = false;
  while (todo.length) {
    const [x, z] = todo.pop(), key = x + ',' + z;
    if (seen.has(key) || Math.abs(x) > 60 || z > 48 || z < -50 || shut(x, z) || (z > G.gate - 0.5 && Math.abs(x) > 1.5)) continue;
    seen.add(key);
    if (Math.abs(x) > G.x + 1 || z < G.back - 1) out = true;
    todo.push([x + 0.5, z], [x - 0.5, z], [x, z + 0.5], [x, z - 0.5]);
  }
  assert.ok(!out, 'the fence can be walked through');
  assert.ok(seen.has('0,-5'), 'nobody can get to the door');
  assert.ok(seen.has('38.5,0') && seen.has('-38.5,-30'), 'part of the grounds is cut off');
  assert.deepEqual(DOOR, [0, -5.4]);
});

test('nobody has to walk through a wall to be served', () => {
  for (const q of [...plan.shops, ...plan.haunts.map(([x, z]) => ({ kind: 'haunt', x, z }))]) {
    assert.ok(!plan.houses.some(h => inside(h, q.x, q.z)), `${q.kind} at ${q.x.toFixed(1)}, ${q.z.toFixed(1)} is indoors`);
  }
  for (const h of plan.houses) for (const [x, z] of [[0, 27], [48, 0]]) assert.ok(!inside(h, x, z), 'a house is on the Archives\' porch or in the courtyard');
});

test('everything stands on the ground that was levelled for it', () => {
  const T = TOWNS.find(t => t.plan === 'college'), c = Math.cos(UNIVERSITY.yaw), s = Math.sin(UNIVERSITY.yaw);
  for (const [x, z, hw, hd] of plan.houses) assert.ok(Math.hypot(T.x + x * c + z * s - T.mid.x, T.z - x * s + z * c - T.mid.z) + Math.min(hw, hd) < 108, `a house at ${x.toFixed(0)}, ${z.toFixed(0)} hangs over the edge`);
});

test('the way in is paved from the gate to the doors', () => {
  for (let z = 30; z < 168; z += 3) { const p = plan.paint(0, z); assert.ok(p && p.edge > 0.5, `nothing underfoot at ${z}`); }
});

test('the game knows every trade and every taproom', () => {
  const shop = source('shops.js'), words = source('words.js'), indoors = source('indoors.js');
  const shops = words.slice(words.indexOf('const SHOPS = {'), words.indexOf('const BOOKS'));
  for (const kind of new Set(plan.shops.map(s => s.kind))) {
    assert.ok(new RegExp(`\\n  ${kind}: \\{`).test(shops), `nobody keeps a ${kind}`);
    if (kind !== 'changer') assert.ok(shop.includes(`case '${kind}':`), `a ${kind} has nothing to sell`);
  }
  for (const kind of new Set(plan.venues.map(v => v.kind))) {
    assert.ok(INN_KINDS.includes(kind), `no room is built for ${kind}`);
    assert.ok(new RegExp(`\\n  ${kind}: \\{ who:`).test(indoors), `nobody keeps the bar at ${kind}`);
  }
});

test('the Fishery stands open, on University ground, and somebody has a room for it', () => {
  assert.deepEqual(plan.gates.map(g => g.kind), ['fishery']);
  const [g] = plan.gates;
  assert.ok(inCampus(g.x, g.z) && g.w > 3, 'a cart could not get in');
  assert.ok(source('rooms.js').includes("kind === 'fishery' ?") && /HOUSES = \{[^}]*fishery:/.test(source('indoors.js')));
});

test('the Medica, Hollows, Mains and the Crucible stand open, on University ground, and somebody has a room for each', () => {
  assert.deepEqual(plan.opened.map(v => v.kind).sort(), ['crucible', 'hollows', 'mains', 'medica', 'mews']);
  for (const v of plan.opened) {
    assert.ok(inCampus(v.x, v.z), v.kind);
    // the door is on the front of a house, not in the middle of a wall or out in the grass
    const [fx, fz] = [Math.sin(v.yaw) * 0.6, Math.cos(v.yaw) * 0.6];
    assert.ok(plan.houses.some(h => inside(h, v.x - fx, v.z - fz)) && !plan.houses.some(h => inside(h, v.x + fx, v.z + fz)), v.kind);
    assert.ok(source('rooms.js').includes(`kind === '${v.kind}' ?`) && new RegExp(`HOUSES = \\{[^}]*${v.kind}:`).test(source('indoors.js')), v.kind);
  }
});

test('a door that keeps hours can shut, and is flat across the doorway when it has', async () => {
  const { isShut } = await import('../indoors.js'), { doorAt } = await import('../gates.js');
  for (const v of plan.opened) {
    const hours = Array.from({ length: 48 }, (_, i) => isShut(v.kind, i / 2));
    assert.equal(hours.includes(true), v.shuts, `${v.kind} keeps hours and its door cannot shut, or the other way about`);
    assert.ok(hours.includes(false), v.kind);
  }
  for (const side of [-1, 1]) for (const face of [0, 0.7, -Math.PI / 2]) {
    const q = { x: 5, z: -3, face, side, w: 1.2 }, shut = doorAt(q, 1), open = doorAt(q, 0);
    assert.ok(Math.hypot(shut.x - q.x, shut.z - q.z) < 1e-9 && Math.abs(shut.rot - face) < 1e-9);
    const out = (open.x - q.x) * Math.sin(face) + (open.z - q.z) * Math.cos(face);
    assert.ok(out > 0.5, 'it opens into the house');
  }
});

test('no inn is too far from the middle for its door to work', () => {
  const far = +source('indoors.js').match(/userData\.venues \|\| Math\.hypot\(.*?\) > (\d+)\)/)[1];
  for (const v of [...plan.venues, ...plan.gates, ...plan.opened]) assert.ok(Math.hypot(v.x, v.z) + 8 < far, `${v.name} is ${Math.hypot(v.x, v.z).toFixed(0)} m out`);
});

test('the Archives have four walls', async () => {
  const { Mason } = await import('../masonry.js'), { makeUniversity } = await import('../props.js'), { box } = Mason.prototype;
  const laid = [];
  Mason.prototype.box = (x, y, z, w, h, d, lay, tint, o = {}) => { laid.push(o.skip || ''); };
  try { makeUniversity(UNIVERSITY.tall); } catch { /* the rest of the prop needs a real three */ } finally { Mason.prototype.box = box; }
  assert.ok(laid.length >= 4, 'the block was not built');
  assert.ok(laid.every(skip => !/[fblr]/.test(skip)), 'a wall has been left out');
});
