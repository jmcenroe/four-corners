/* What happened to the Mauthens: from Nina to Skarpi, with the night on the
   hill or without it, and nothing in it that can be missed for good. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
const three = new URL('../standalone/node_modules/three/build/three.cjs', import.meta.url);
const skip = existsSync(three) ? false : 'needs npm --prefix standalone ci';
globalThis.window = { THREE: skip ? null : createRequire(import.meta.url)(three.pathname) };
const { Farm, CLUES, searched } = await import('../farm.js');
const { Barrow, RISEN } = skip ? {} : await import('../barrow.js');
const { goalOf } = await import('../goals.js');
const { BLANK } = await import('../save.js');
const W = await import('../world.js');
W.reseed(777);
const { x: FX, z: FZ } = W.TREBON.farm;

/* As much of the game as the farm asks for. The pictures are left out. */
function world(farm = {}, time = 0.5) {
  const g = Object.create(null, { ...Object.getOwnPropertyDescriptors(Farm), ...Object.getOwnPropertyDescriptors(Barrow || {}) }), said = [], dropped = [];
  Object.assign(g, { said, dropped, pick: null, press: false, mode: 'play', time: 0, saves: 0, _sentFor: [], enemies: [], lockTarget: null,
    f: { ...BLANK(), used: true, waystones: { a: 1 }, box: 1, farm }, p: { x: FX, z: FZ, yaw: 0 }, cam: { shake: 0 },
    sky: { time, day: 0, get isNight() { return this.time < 0.27 || this.time > 0.8; }, wakeAt(t) { this.time = t; } },
    save() { g.saves++; }, audio: { sfx() {} }, contends: () => false, clearAway() {}, folkNote: () => '', pickLine: () => 'x', layPiece() {},
    watcherGoes(m) { m.who = null; }, dropPickup: k => dropped.push(k), setDownAt(x, z) { g.p.x = x; g.p.z = z; },
    standStraw() {},
    barrowBegins() { g.barrow = { fires: {}, lamp: {}, who: null, t: 0, wait: 1 }; g.theyRise(); },
    sendFor(type, x, z, o) { g.enemies.push({ type, x, z, alive: true, obj: {}, named: o.named }); },
    input: { hit: () => g.press },
    ui: { bigT: 0, setPrompt: t => { g.prompt = t; }, flash() {}, toast: t => said.push(t), bigTitle: t => said.push(t), dialog: (w, t) => said.push(t), speech: (r, w, t) => said.push(t),
      choice: (w, t, opts) => { said.push(t); g.last = opts.map(o => o.label); const o = opts.find(o => g.pick && o.label.includes(g.pick)); if (o) o.run(); } } });
  Object.defineProperty(g, 'here', { get: () => [g.p.x, g.p.z] });
  g.at = () => goalOf(g.f, 10)?.id;
  g.go = id => { const c = CLUES.find(c => c.id === id); [g.p.x, g.p.z] = g.onFarm(c.at); };
  g.use = (id, pick) => { g.go(id); g.press = true; g.pick = pick; g.prompt = null; g.farmInteraction(); g.press = false; g.pick = null; return g.prompt; };
  g.wait = s => { for (let i = 0; i < s * 4; i++) g.tickFarm(0.25); };
  g.kill = e => { e.alive = false; g.barrowFalls(e); g.enemies = g.enemies.filter(q => q !== e); };
  return g;
}

test('from Nina to Skarpi, and nothing is said twice as new', () => {
  const g = world();
  assert.equal(g.at(), 'wedding');
  g.pick = 'NOT NOW'; g.askNina({}); assert.equal(g.at(), 'wedding');
  g.pick = 'GO AND LOOK'; g.askNina({}); assert.equal(g.at(), 'farm');
  g.use('rust', 'GO ON'); g.use('rust', 'GO ON'); g.use('rot', 'GO ON');
  assert.ok(!searched(g.f) && g.said.at(-1).startsWith('2 OF 3'), g.said.at(-1));
  g.use('piece', 'TAKE THE PIECE');
  assert.equal(g.at(), 'pot');
  assert.equal(g.use('piece'), 'WAIT FOR DARK');
  const pot = g.pieceForSkarpi(); g.pick = 'PUT IT AWAY'; pot.run();
  assert.deepEqual([g.at(), g.pieceForSkarpi(), g.f.farm.told], ['stones', null, 1]);
});

test('the three can be found in any order, and he is only asked to wait by day, with all of them', () => {
  for (const order of [['piece', 'rot', 'rust'], ['rot', 'piece', 'rust'], ['rust', 'rot', 'piece']]) {
    const g = world();
    order.forEach((id, i) => { g.use(id); assert.equal(g.last.some(l => l.includes('WAIT')), i === 2, `${order} ${i}`); });
    const late = world({}, 0.9);
    order.forEach(id => { late.use(id); assert.ok(!late.last.some(l => l.includes('WAIT'))); });
  }
});

test('after dark they get up, once, and he is paid when the last is down', { skip }, () => {
  const g = world({ rust: 1, rot: 1, piece: 1 });
  g.wait(60); assert.equal(g.barrow, undefined, 'they came in daylight');
  g.use('piece', 'WAIT HERE'); assert.ok(g.sky.isNight);
  g.wait(8);
  assert.equal(g.enemies.length, RISEN.length);
  g.wait(60); assert.equal(g.enemies.length, RISEN.length, 'more came while the first were there');
  for (const e of [...g.enemies]) { assert.ok(!g.f.farm.night); g.kill(e); }
  assert.deepEqual([g.f.farm.night, g.barrow, g.dropped], [1, null, ['orb', 'chestLoot']]);
  g.wait(60); assert.equal(g.enemies.length, 0, 'they came twice');
});

test('running away is not winning, and it is all there another night', { skip }, () => {
  const g = world({ rust: 1, rot: 1, piece: 1 }, 0.9);
  g.wait(5); assert.equal(g.enemies.length, RISEN.length);
  g.kill(g.enemies[0]); g.p.x += 200; g.wait(1);
  assert.deepEqual([g.enemies.length, g.barrow, g.f.farm.night], [0, null, undefined]);
  g.p.x -= 200; g.wait(5); assert.equal(g.enemies.length, RISEN.length);
  // there was no room for any of them
  g.enemies = []; g.wait(12); assert.equal(g.enemies.length, RISEN.length);
  assert.ok(!g.f.farm.night);
});

test('nothing else is on the hill that night, and other nights it is as it was', { skip }, () => {
  const g = world({ rust: 1, rot: 1, piece: 1 }), bat = { x: FX + 20, z: FZ, alive: true }, far = { x: FX + 200, z: FZ, alive: true };
  g.enemies = [bat, far]; g.waitForDark();
  assert.deepEqual(g.enemies, [far]);
  assert.ok(g.hillKept(FX, FZ) && !g.hillKept(FX + 200, FZ));
  g.f.farm.night = 1; assert.ok(!g.hillKept(FX, FZ));
  g.f.farm = {}; assert.ok(!g.hillKept(FX, FZ));
});

test('being told first does not take the night away, and no piece means no night', { skip }, () => {
  const g = world({ rust: 1, rot: 1, piece: 1, told: 1 }, 0.9);
  g.wait(5); assert.equal(g.enemies.length, RISEN.length);
  const none = world({ rust: 1, rot: 1 }, 0.9);
  none.wait(60); assert.equal(none.enemies.length, 0);
});

test('Nina and Skarpi are where the goals say', () => {
  const g = world(), trebon = { kind: 'town', name: 'TREBON', x: W.TREBON.x, z: W.TREBON.z, gateYaw: 0.4 };
  Object.assign(g, { pois: [trebon, { kind: W.POI.DOCKS, id: 'd', x: 9, z: 9 }], towns: new Map(), yawOf: p => p.gateYaw, studentSpot: () => [1, 2] });
  assert.ok(g.ninaAt()); assert.deepEqual(g.skarpiAt(), [9, 9]);
  g.towns.set('d', {}); g.eachVenue = (n, fn) => { fn({ kind: 'hill' }, 1, 1); fn({ kind: 'dock' }, 5, 6); };
  assert.deepEqual(g.skarpiAt(), [5, 6]);
});
