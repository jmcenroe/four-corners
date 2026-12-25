/* The docks of Tarbean on paper: the ways across them are clear, the gang has
   its rope to itself, everybody stands on something, and the derrick never
   jumps. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/* Three and the page, standing in for themselves: only the plan is run. */
const any = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : any, apply: () => any, construct: () => any });
globalThis.window = { THREE: any }; globalThis.document = any;
const { docksPlan, deckAt, derrickAt, HALF, DECK, TIDE, BED, JETTIES, STEPS, STREET, DERRICK, LANES, laneGap, fromQuay, waterside } = await import('../docks.js');
const { DOCKS, TOWNS, WORLD } = await import('../world.js');

let s = 31;
const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
const nil = () => {}, run = (...a) => a.at(-1)(), boxes = [], haunts = [], posts = [];
const solid = (x, z, hw, hd, rot, lo, hi) => boxes.push({ x, z, hw, hd, rot, lo, hi });
/* A mason who lays nothing, but does go and look at what he is asked to. */
const m = new Proxy({ as: run, at: run, constructor: function () { return { box: nil, turned: nil, finish: nil }; } }, { get: (t, k) => t[k] || nil });
docksPlan({
  m, g: { add: nil }, at: (x, z) => deckAt(x, z) ?? 0, stand: (x, z, yaw, fn) => fn(), solid, block: (x, z, hw, hd, rot, lo, hi) => solid(x, z, hw, hd, rot, lo - 0.6, hi + 1.5),
  frail: (kind, fn) => fn(), span: (a, b) => a + (b - a) * rnd(), pick: a => a[rnd() * a.length | 0], mix: () => 0, light: nil, lantern: nil, lamp: (x, z) => solid(x, z, 0.2, 0.2, 0, -0.6, 5), barrel: nil, crate: nil, sack: nil,
  cart: (x, z, yaw) => solid(x, z, 0.82, 1.15, yaw, -0.6, 2.7), bench: (x, z, yaw) => solid(x, z, 0.8, 0.19, yaw, -0.6, 2), roof: nil, flag: nil, letters: nil, floorOf: nil, ramp: nil, haunts, posts,
  house: (x, z, yaw, w, d, S, o) => { solid(x, z, w / 2 + 0.15, d / 2 + 0.15, yaw, -1.6, 9); if (o.extra) o.extra({ eave: 6, top: 9 }); }, styles: { dock: { roof: { tints: [0, 0, 0] } }, hill: {} },
});
const blocked = (x, z, y, r = 0.42) => boxes.find(b => {
  const c = Math.cos(b.rot), q = Math.sin(b.rot), dx = x - b.x, dz = z - b.z;
  return y > b.lo && y < b.hi && Math.abs(dx * c - dz * q) < b.hw + r && Math.abs(dx * q + dz * c) < b.hd + r;
});
const clear = (a, b, y = DECK) => {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.3);
  for (let i = 0; i <= n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, z = a[1] + (b[1] - a[1]) * i / n, hit = blocked(x, z, y); assert.ok(!hit, `something stands at ${x.toFixed(1)}, ${z.toFixed(1)}: ${JSON.stringify(hit)}`); }
};

test('the water is where the plan thinks it is', () => {
  assert.equal(DOCKS.half, HALF);
  assert.ok(Math.abs(DOCKS.top + TIDE - WORLD.seaLevel) < 1e-9);
  assert.ok(TOWNS.find(t => t.name === 'TARBEAN').docks);
});

test('a man can walk from Waterside to the water, along it, and out on both jetties', () => {
  clear([STREET.x, -50], [STREET.x, -9]);
  clear([STREET.x, -9], [-6, -9]); clear([-6, -9], [-14, -7.8]); clear([-14, -7.8], [-26, -7.8]);
  clear([STREET.x, -9], [30, -9]);
  for (const j of JETTIES) clear([j.x, -7.8], [j.x, j.out - 1.5]);
});

test('the gang has room on its rope, and nobody stands inside anything', () => {
  const gang = posts.filter(p => p.name === 'haul');
  assert.equal(gang.length, 4);
  for (const p of posts) assert.ok(!blocked(p.x, p.z, DECK, 0.4), `${p.name} is stuck`);
  gang.forEach((p, i) => { for (const q of gang.slice(i + 1)) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 1.1, 'two of the gang in one place'); });
  const game = readFileSync(new URL('../game.js', import.meta.url), 'utf8'), roles = game.match(/PORT_POSTS = \{(.*?)\}/)[1];
  for (const p of posts) assert.match(roles, new RegExp(`\\b${p.name}: '`), `nobody is sent to ${p.name}`);
});

test('nobody is sent anywhere with only water under it', () => {
  for (const [x, z] of haunts) { assert.ok(z < -11 || deckAt(x, z) !== null, `${x}, ${z} is in the sea`); assert.ok(!blocked(x, z, DECK), `${x}, ${z} is inside something`); }
});

test('a swimmer cannot get inside the quay, and can climb out by the steps', () => {
  for (let x = -HALF + 1; x < HALF; x += 1) if (x < STEPS.from || x > STEPS.to) assert.ok(blocked(x, -0.7, TIDE, 0.1), `a gap in the quay at ${x}`);
  for (let x = STEPS.to + 1; x > STEPS.to - 3.4; x -= 0.2) assert.ok(!blocked(x, 1.1, TIDE, 0.42), `the foot of the steps is shut at ${x.toFixed(1)}`);
  assert.ok(STEPS.foot < TIDE - 1.15 && STEPS.foot > BED);
});

test('the derrick goes round without a jump, and the load hangs between its tip and the ground', () => {
  let last = derrickAt(0), full = 0, pulls = 0;
  for (let t = 0.02; t < 120; t += 0.02) {
    const q = derrickAt(t);
    assert.ok(Math.abs(q.y - last.y) < 0.09, `the load jumps ${(q.y - last.y).toFixed(2)} m at ${t.toFixed(1)} s`);
    assert.ok(Math.abs(q.turn - last.turn) < 0.02, `the boom jumps at ${t.toFixed(1)} s`);
    assert.ok(q.y < DERRICK.tip - 1.4 && q.y > TIDE + 0.5);
    if (q.full) full++; if (q.pull !== null) { assert.ok(q.pull >= 0 && q.pull <= 1); pulls++; }
    last = q;
  }
  assert.ok(full > 2000 && pulls > 1500);
});

test('the lanes of Waterside run down to the quay with nothing in them, between houses', () => {
  const [a, b] = fromQuay(STREET.x, -27), end = LANES[0][1].at(-1), built = [], lamps = [];
  assert.ok(Math.hypot(a - end[0], b - end[1]) < 1e-6, 'the way down misses the street on the docks');
  const blockers = [], ways = [];
  waterside({
    at: () => 0, some: p => rnd() < p, span: (p, q) => p + (q - p) * rnd(), pick: q => q[rnd() * q.length | 0], lamp: (x, z) => lamps.push([x, z]), washing: nil, clutter: nil, blockers, fits: () => true, clear: () => true, haunts: ways, beach: -9,
    styles: { dock: { walls: [[1, 0]] } }, house: (x, z, yaw, w, d) => { blockers.push({ x, z, hw: w / 2 + 0.15, hd: d / 2 + 0.15, rot: yaw }); built.push([x, z]); return { floor: 0, eave: 5, top: 7, dx: 0 }; },
  });
  assert.ok(built.length > 70, `only ${built.length} houses`);
  for (const [half, pts] of LANES) for (let i = 0; i + 1 < pts.length; i++) for (let k = 0; k <= 20; k++) {
    const x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k / 20, z = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k / 20;
    for (const b of blockers) { const c = Math.cos(b.rot), q = Math.sin(b.rot), dx = x - b.x, dz = z - b.z; assert.ok(Math.abs(dx * c - dz * q) > b.hw + half - 0.6 || Math.abs(dx * q + dz * c) > b.hd + half - 0.6, `a house in the lane at ${x.toFixed(0)}, ${z.toFixed(0)}`); }
  }
  for (const [x, z] of lamps) assert.ok(laneGap(x, z) > -0.6, 'a lamp in the middle of the way');
  assert.ok(ways.length > 20);
});

test('every letter on a sign has its strokes', () => {
  const town = readFileSync(new URL('../town.js', import.meta.url), 'utf8'), docks = readFileSync(new URL('../docks.js', import.meta.url), 'utf8');
  const cut = new Set([...town.match(/const STROKES = \{([\s\S]*?)\n\};/)[1].matchAll(/(?:^|[ '])([A-Z-])'?: \[\[/gm)].map(m => m[1]));
  const said = [...(town + docks).matchAll(/\bletters\('([^']+)'/g)].map(m => m[1]);
  assert.ok(said.length >= 3, 'this check has stopped reading them');
  for (const word of said) for (const c of word) assert.ok(cut.has(c), `no strokes for ${c}`);
});
