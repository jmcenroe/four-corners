/* Severen on paper: the streets are clear, everybody can get to the stairs and
   the lifts, nobody stands inside anything, and nothing the plan wants was left
   out for want of room. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/* Three and the page, standing in for themselves: only the plan is run. */
const any = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === 'children' ? [] : any, apply: () => any, construct: () => any });
globalThis.window = { THREE: any }; globalThis.document = any;
const { severenPlan, STREETS, HIGH, SIDE_GATES, HEADS, wayGap, footOfLift, headOfLift } = await import('../severen.js');
const { SHEER, sheerIn, TOWNS } = await import('../world.js');

const nil = () => {}, run = (...a) => a.at(-1)(), kit = seed => {
  let s = seed;
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const blockers = [], shops = [], haunts = [], posts = [], homes = [], taverns = [], gates = [];
  const block = (x, z, hw, hd, rot = 0, lo, hi) => { for (const v of [x, z, hw, hd, rot]) assert.ok(Number.isFinite(v)); blockers.push({ x, z, hw, hd, rot, lo, hi }); };
  const clear = (x, z, r) => blockers.every(b => { const c = Math.cos(b.rot), q = Math.sin(b.rot), dx = x - b.x, dz = z - b.z; return Math.abs(dx * c - dz * q) > b.hw + r || Math.abs(dx * q + dz * c) > b.hd + r; });
  const house = (x, z, yaw, w, d, S, o = {}) => { block(x, z, w / 2 + 0.15, d / 2 + 0.15, yaw, 0, 9); homes.push({ x, z, yaw, w, d }); if (o.extra) o.extra({ eave: 6, top: 9 }); return { floor: 0, eave: 6 }; };
  const m = new Proxy({ as: run, at: run, constructor: function () { return new Proxy({ at: run }, { get: (t, k) => t[k] || nil }); } }, { get: (t, k) => t[k] || nil });
  return { rnd, blockers, gates, shops, haunts, posts, homes, taverns, clear, K: {
    m, g: { add: nil }, at: (x, z) => sheerIn(x, z) > 0 ? SHEER.RISE : 0, stand: (x, z, yaw, fn) => fn(), house, block, some: p => rnd() < p, span: (a, b) => a + (b - a) * rnd(), pick: a => a[rnd() * a.length | 0], mix: () => 0, clear, fits: () => true,
    light: nil, lantern: nil, lamp: (x, z) => block(x, z, 0.2, 0.2), barrel: nil, crate: nil, sack: nil, cart: (x, z, yaw) => block(x, z, 0.82, 1.15, yaw), trough: (x, z, yaw) => block(x, z, 1, 0.4, yaw), bench: (x, z, yaw) => block(x, z, 0.8, 0.3, yaw),
    stall: (x, z, yaw) => block(x, z, 1.1, 0.6, yaw), tub: (x, z) => block(x, z, 0.45, 0.45), lime: (x, z) => block(x, z, 0.35, 0.35), booth: (x, z, yaw) => block(x, z, 2.6, 1.8, yaw), fountain: (x, z) => block(x, z, 1.9, 1.9),
    banner: nil, tower: (x, z, r) => block(x, z, r * 0.85, r * 0.85), gate: (x, z, face, wide, S, o) => gates.push({ x, z, face, wide, deep: 1.5, y: 0, high: 5, swing: o.swing }), cityWall: (ax, az, bx, bz, h, thick) => block((ax + bx) / 2, (az + bz) / 2, thick / 2, Math.hypot(bx - ax, bz - az) / 2, Math.atan2(bx - ax, bz - az)),
    shopfront: (x, z, yaw, kind) => { house(x, z, yaw, 6, 6.5); shops.push({ x: x + Math.sin(yaw) * 3.6, z: z + Math.cos(yaw) * 3.6, kind }); }, tavern: (x, z, kind) => taverns.push([x, z, kind]), clutter: nil, washing: nil, floorOf: nil, ramp: () => 0,
    blockers, shops, haunts, posts, styles: { low: { roof: { tints: [0, 0, 0] } }, high: {} }, site: null, THREE: any } };
};
const laid = [31, 7, 1999].map(seed => { const k = kit(seed); k.lifts = severenPlan(k.K); return k; });
/* Where he can walk to, on a grid, from the main gate or the head of a stair. */
const flood = (k, from) => {
  const key = (x, z) => x + ',' + z, seen = new Set([key(...from)]), todo = [from];
  while (todo.length) {
    const [x, z] = todo.pop();
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + a, v = z + b; if (Math.abs(u) > 140 || Math.abs(v) > 160 || seen.has(key(u, v)) || (sheerIn(u / 2, v / 2) > 0) !== (sheerIn(...from.map(q => q / 2)) > 0) || !k.clear(u / 2, v / 2, 0.42)) continue; seen.add(key(u, v)); todo.push([u, v]); }
  }
  return (x, z, r = 1) => { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (seen.has(key(Math.round(x * 2) + a, Math.round(z * 2) + b))) return true; return false; };
};

test('Severen is still the town with a cliff in it, and its lifts and stairs stand clear of each other', () => {
  assert.ok(TOWNS.find(t => t.name === 'SEVEREN').tier);
  for (const q of SHEER.LIFTS) for (const s of SHEER.STAIRS) assert.ok(Math.min(s.x, s.to) > q.x + q.hw || Math.max(s.x, s.to) < q.x - q.hw, 'a lift runs through a stair');
  for (const [a, b] of HEADS) assert.ok(b - a > 1.8);
});

for (const [i, k] of laid.entries()) test(`it can be walked, laid out the ${['first', 'second', 'third'][i]} way`, () => {
  const low = flood(k, [0, 116]), high = flood(k, [0, -76]), face = SHEER.LINE[0][1];
  for (const [x, z] of SIDE_GATES) assert.ok(low(x - Math.sign(x) * 3, z), `the gate at ${x} is shut in`);
  for (const q of SHEER.STAIRS) assert.ok(low(q.x + Math.sign(q.to - q.x) * 1.3, face + q.n * q.w + 1.2), 'the foot of a stair cannot be reached');
  for (const [a, b] of HEADS) assert.ok(high((a + b) / 2, face - 1.2), 'the head of a stair cannot be reached');
  for (const q of SHEER.LIFTS) { assert.ok(low(...footOfLift(q)), `no way to the foot of the ${q.kind} lift`); assert.ok(high(...headOfLift(q)), `no way to the head of the ${q.kind} lift`); }
  for (const [j, [half, pts]] of STREETS.entries()) for (const [x, z] of pts) if (Math.abs(x) < 53 && z < 61) assert.ok(low(x, z, 5), `street ${j} is shut at ${x}, ${z}`);
  for (const [, pts] of HIGH) for (const [x, z] of pts) if (z > -60) assert.ok(high(x, z, 3), `the way above is shut at ${x}, ${z}`);
  for (const [x, z, tight] of k.haunts) if (tight === undefined) assert.ok(sheerIn(x, z) > 0 ? high(x, z, 4) : low(x, z, 4), `nobody can get to ${x.toFixed(1)}, ${z.toFixed(1)}`);
  for (const p of k.posts) assert.ok(k.clear(p.x, p.z, 0.4), `${p.name} stands in something at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
  for (const q of k.shops) assert.ok(low(q.x, q.z, 3) || k.clear(q.x, q.z, 0.2), `the ${q.kind} is walled up`);
  assert.equal(k.shops.length, 6);
  assert.ok(k.homes.length > 40, `only ${k.homes.length} houses found room`);
  for (const h of k.homes) if (h.z > 0 && h.w < 8) for (const e of [-0.4, 0, 0.4]) assert.ok(wayGap(STREETS, h.x + Math.cos(h.yaw) * h.w * e + Math.sin(h.yaw) * h.d / 2, h.z - Math.sin(h.yaw) * h.w * e + Math.cos(h.yaw) * h.d / 2) > 0, `a house stands in the street at ${h.x.toFixed(0)}, ${h.z.toFixed(0)}`);
});

test('whoever has a post has something to say on it', () => {
  const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), roles = read('folk.js').match(/SEVEREN_POSTS = \{(.*?)\}/)[1], lines = read('words.js').match(/const FOLK_LINES = \{([\s\S]*?)\n\};/)[1];
  for (const p of laid[0].posts) assert.match(roles, new RegExp(`\\b${p.name}: '`), `nobody is sent to ${p.name}`);
  for (const role of [...roles.matchAll(/'(\w+)'/g)].map(m => m[1]).concat('severenfolk', 'courtier', 'servant')) assert.match(lines, new RegExp(`\\n  ${role}: \\[`), `${role} has nothing to say`);
  assert.deepEqual(laid[0].lifts.map(q => q.kind).sort(), ['freight', 'horse']);
});

/* One lift, one passenger, and as much of the game as `runLifts` asks for. */
const { Lifts, FARES } = await import('../lifts.js');
const rider = kind => {
  const thing = () => ({ position: { x: 0, y: 0, z: 0, set() {} }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1, set() {} }, visible: true });
  const at = SHEER.LIFTS.find(q => q.kind === kind), q = { ...at, low: 0, up: SHEER.RISE, speed: 4, z: footOfLift(at)[1] - 3, stand: 0, tall: SHEER.RISE + 6, hang: 3, rope: thing(), wheel: thing(), foot: footOfLift(at), head: headOfLift(at), car: thing() };
  const node = { obj: { ...thing(), userData: { lifts: [q] } } };
  const g = Object.assign(Object.create(Lifts), { state: 'play', time: 0, aboard: null, propNodes: new Map([[1, node]]), townsfolk: [], paid: 0, press: false,
    p: { x: q.foot[0], y: 0, z: q.foot[1], yaw: 0, vx: 0, vy: 0, vz: 0, grounded: true }, cam: { yaw: 0 }, ui: { setPrompt: nil, toast: nil, bark: nil }, audio: { sfx: nil },
    input: { hit: () => g.press }, paysFor(n) { this.paid += n; return true; }, standAt: (x, z, y) => y });
  const step = n => { for (let i = 0; i < n; i++) { g.time += 1 / 60; g.runLifts(1 / 60); } };
  step(1); q.k = q.want = 0; g.press = true; g.liftInteraction(); g.press = false;
  assert.ok(g.aboard, 'he paid and was not let on');
  return { g, q, step };
};

for (const kind of ['freight', 'horse']) test(`a paid ride on the ${kind} lift waits for a pause, the map and a word with somebody`, () => {
  for (const state of ['pause', 'map', 'dialog']) for (const stage of ['on', 'go', 'off']) {
    const { g, q, step } = rider(kind);
    for (let i = 0; i < 6000 && (g.aboard.stage !== stage || (stage === 'go' && q.k < 0.5)); i++) step(1);
    assert.equal(g.aboard.stage, stage);
    g.state = state; const { x, y, z } = g.p; g.ride(g.liftNode(), 1 / 60);
    assert.ok(g.aboard, `${state} put him off the lift`);
    assert.ok([x, y, z].every(Number.isFinite)); assert.deepEqual([g.p.x, g.p.y, g.p.z], [x, y, z]);
    g.state = 'play';
    for (let i = 0; i < 6000 && g.aboard; i++) step(1);
    assert.ok(!g.aboard && Math.abs(g.p.y - q.up) < 0.5, `after ${state} he was left at ${g.p.y.toFixed(1)} m`);
    assert.equal(g.paid, FARES[kind].up);
  }
});

test('being carried off, dying and opening a file all end the ride', () => {
  const { g, step } = rider('freight');
  step(120); g.p.x += 40; step(1);
  assert.equal(g.aboard, null);
  const game = readFileSync(new URL('../game.js', import.meta.url), 'utf8');
  for (const fn of ['reviveAtLastSafe() {', 'async startFile(slot, name) {']) assert.match(game.slice(game.indexOf('\n  ' + fn)).slice(0, 400), /this\.aboard = null/, `${fn} leaves him on the lift`);
});

const { Gates, gatesShut, leafAt, throughGate, LATE } = await import('../gates.js');
const { pushFromBox } = await import('../solids.js');

test('three gates shut across the whole of the way, and nothing stands where the leaves come round', () => {
  for (const k of laid) {
    assert.equal(k.gates.filter(q => q.swing).length, 3);
    for (const q of k.gates) for (const side of [-1, 1]) {
      const shut = leafAt(q, side, 1), open = leafAt(q, side, 0), a = throughGate(q, shut.x, shut.z), b = throughGate(q, open.x, open.z);
      assert.ok(Math.abs(a.across - side * q.wide / 4) < 1e-6 && Math.abs(a.out + q.deep) < 0.2, 'it does not fill its half of the arch');
      assert.ok(Math.abs(b.across - side * q.wide / 2) < 1e-6 && b.out < -q.deep, 'it does not fold back inside');
      for (let i = 0; i <= 12; i++) {
        const l = leafAt(q, side, i / 12), tip = [2 * l.x - l.hx, 2 * l.z - l.hz];
        for (const [x, z] of [[l.x, l.z], tip]) {
          if (throughGate(q, x, z).out < -q.deep - 0.5) assert.ok(k.clear(x, z, 0.1), `a leaf goes through something at ${x.toFixed(1)}, ${z.toFixed(1)}`);
          for (const p of k.posts) assert.ok(Math.hypot(p.x - x, p.z - z) > 0.6, 'a leaf goes through a guard');
        }
      }
    }
  }
});

/* The main gate, one man, and as much of the game as `runGates` asks for. */
const watch = (hour, out) => {
  const q = { x: 5, z: 60, face: 0.4, wide: 7, deep: 1.5, y: 0, high: 5, leaves: [-1, 1].map((side, box) => ({ side, box, obj: { rotation: { y: 0 }, updateMatrixWorld: nil, traverse: nil } })) };
  const node = { obj: { position: { x: 100, y: 0, z: -40 }, rotation: { y: 0.7 }, userData: { lifts: [], gates: [q] } }, boxes: [{}, {}] };
  const g = Object.assign(Object.create({ ...Lifts, ...Gates }), { propNodes: new Map([[1, node]]), sky: { day: 0, time: hour / 24, get hour() { return this.time * 24; }, wakeAt(t) { if (this.time >= t) this.day++; this.time = t; } },
    p: { y: 0, grounded: true }, townsfolk: [], enemies: [], others: [], coin: 100, said: [], press: false, contends: () => true, save: nil,
    eachBody(self, fn) { fn(this.p.x, this.p.z, 0.42, null, this.p); for (const o of this.others) fn(o.x, o.z, 0.46, null, o); }, paysFor(n) { return this.coin >= n && (this.coin -= n, true); },
    ui: { setPrompt: t => { g.prompt = t; }, toast: t => g.said.push(t), bark: nil, flash: nil, bigTitle: nil, choice: (w, t, c) => { g.asked = c; } }, audio: { sfx: nil }, input: { hit: () => g.press } });
  g.at = (across, o) => { const c = Math.cos(q.face), s = Math.sin(q.face); return g.inTown(node, q.x + across * c + o * s, q.z - across * s + o * c); };
  g.stand = o => { [g.p.x, g.p.z] = g.at(0, o); };
  g.step = (n, pass = true) => { for (let i = 0; i < n; i++) { if (pass) g.sky.time += 1 / 60 / 1080; g.runGates(1 / 60); } };
  /* Walk him through at a run, stopped by the leaves as `gatherSolids` would. Gives how far out he gets. */
  g.walk = way => { const [x0, z0] = g.at(-1.7, way > 0 ? -4 : 4), [x1, z1] = g.at(-1.7, way > 0 ? 9 : -9), l = Math.hypot(x1 - x0, z1 - z0); g.p.x = x0; g.p.z = z0;
    for (let i = 0; i < 240; i++) { const at = [g.p.x + (x1 - x0) / l * 0.09, g.p.z + (z1 - z0) / l * 0.09]; for (const b of node.boxes) pushFromBox(b, b.x, b.z, 0.42, at); [g.p.x, g.p.z] = at; g.step(1, false); }
    return throughGate(q, ...g.inPlan(node, g.p.x, g.p.z)).out; };
  g.stand(out); g.step(1);
  return { g, q };
};

test('the gates shut when the sun goes down and open when it comes up', () => {
  for (const [h, k] of [[5.9, 1], [6, 0], [12, 0], [17.9, 0], [18, 1], [23.9, 1], [0, 1]]) { assert.equal(gatesShut(h), k === 1); assert.deepEqual(watch(h, 9).q.k, [k, k], `at ${h}`); }
  const { g, q } = watch(17.99, 9);
  assert.ok(g.walk(1) > 6 && g.walk(-1) < -6, 'by day it is a way through');
  g.stand(9); g.step(400);
  assert.deepEqual(q.k, [1, 1]); assert.equal(g.said.length, 1);
  assert.ok(g.walk(1) < -1.5 && g.walk(-1) > -1.6, 'he walked through a shut gate');
});

test('a leaf waits for whoever is in the way of it', () => {
  const { g, q } = watch(17.999, 9);
  const [x, z] = g.at(-1.5, -2); g.others.push({ x, z, y: 0 });
  g.step(1200);
  assert.ok(q.k[0] < 1 && q.k[1] === 1, 'it shut on somebody');
  g.others.length = 0; g.step(400);
  assert.deepEqual(q.k, [1, 1]);
});

test('nobody is shut in for a night, and nobody out for want of a penny', () => {
  for (const way of [1, -1]) {
    const { g, q } = watch(22, way > 0 ? -3 : 3);
    g.press = true; assert.ok(g.gateInteraction()); g.press = false;
    if (way < 0) g.asked[0].run();
    assert.equal(g.coin, way > 0 ? 100 : 100 - LATE);
    g.step(220, false);
    assert.equal(q.k[0], 0, 'the leaf was not opened'); assert.equal(q.k[1], 1);
    assert.ok(g.walk(way) * way > 6, 'he could not get through');
    g.step(400, false);
    assert.deepEqual(q.k, [1, 1], 'it was left open behind him');
  }
  const { g, q } = watch(22, 3);
  g.coin = 0; g.press = true; g.gateInteraction();
  g.asked[0].run(); assert.ok(!q.pass, 'let in for nothing');
  g.enemies.push({ x: g.p.x + 5, z: g.p.z }); g.asked[1].run(); assert.equal(g.sky.day, 0, 'he slept through a fight');
  g.enemies.length = 0; g.asked[1].run(); g.step(1);
  assert.equal(g.sky.day, 1); assert.deepEqual(q.k, [0, 0]);
});
