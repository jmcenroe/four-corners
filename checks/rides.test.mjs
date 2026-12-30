/* Paying for a seat on the road: hailed, paid for, and put down where he asked. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ready, dice, THREE, A } from './figures.mjs';

const game = async (s, seed) => {
  const { Folk } = await import('../folk.js'), { Rides } = await import('../rides.js'), { Haggle } = await import('../haggle.js');
  const { roadPointAt } = await import('../world.js'), M = await import('../money.js');
  dice(Folk, seed);
  const at = roadPointAt(s), g = Object.create(Object.assign(Object.create(Object.create(null, Object.getOwnPropertyDescriptors(Haggle))), Folk, Rides));
  const said = [];
  Object.assign(g, {
    mode: 'field', time: 0, scene: { add() {} }, travellers: [], townsfolk: [], enemies: [], clearAway() {}, standAt: () => 0, coinage: M.CEALD, said,
    pushOutOfSolids: () => true, cancelSwing() {}, finishPlayerFrame() {}, save() {}, compass: () => 'N', folkNote: () => '', nearestPerson: () => null,
    paysFor(n) { return M.pay(g.f.purse, M.CEALD, n); }, terrain: { prime() {} }, contends: () => false,
    f: { hearts: 3, playtime: 0, purse: { drabs: 500, bits: 0 } }, sky: { isNight: false, day: 0, time: 0.5, dayLength: 1080 }, player: A.makePlayer(0),
    audio: { sfx() {} }, ui: { bark() {}, toast() {}, flash() {}, speech() {}, setPrompt: t => said.push(t), bigTitle: t => said.push(t), choice: (who, text, opts) => { g.opts = opts; } },
    input: { hit: () => g.press }, camera: { position: { x: at.x, y: 4, z: at.z } }, cam: { yaw: 0 }, press: false,
    p: { x: at.x - at.dz * 6, z: at.z + at.dx * 6, y: 0, yaw: 0, grounded: true },
  });
  g.look = tr => { const w = tr.parts[0]; if (w.wx !== undefined) g.cam.yaw = Math.atan2(g.p.x - w.wx, g.p.z - w.wz); };
  g.step = (dt = 0.05) => { g.time += dt; g.updateTravellers(dt); g.runRide(dt); };
  return g;
};
const pick = (g, re) => { const o = g.opts.find(q => re.test(q.label)); assert.ok(o, `${re} is not in ${g.opts.map(q => q.label)}`); o.run(); };

/** Stand by the road until something with wheels has pulled up. */
async function hail(s, seed) {
  const g = await game(s, seed);
  let tr = null;
  for (let k = 0; k < 20000 && !tr; k++) {
    g.step();
    for (const t of g.travellers) g.look(t);
    const got = g.hailable();
    if (got) { g.look(got.tr); g.press = true; g.rideInteraction(); g.press = false; tr = got.tr; }
  }
  assert.ok(tr && tr.stopAt != null, 'nothing came that would stop');
  for (let k = 0; k < 400 && tr.pace > 0; k++) g.step();
  assert.equal(tr.pace, 0, 'it did not pull up');
  return [g, tr];
}

test('a stop is where a coach can stand, whichever way it is going, and nobody stops on the bridge', { skip: !ready }, async () => {
  const { STOPS, standsClear } = await import('../rides.js'), { along } = await import('../folk.js'), { BRIDGE } = await import('../world.js');
  const coach = dir => ({ dir, fore: 5.65, aft: -1.6 });
  assert.equal(STOPS.length, 7);
  for (const dir of [1, -1]) {
    for (const q of STOPS) assert.ok(standsClear(coach(dir), along(dir, q.s)), `${q.name}, going ${dir}`);
    assert.ok(!standsClear(coach(dir), along(dir, BRIDGE.s)));
  }
});

test('with nothing to hail, the press is left for the door or the person he is at', { skip: !ready }, async () => {
  const g = await game(1800, 1);
  let asked = 0;
  g.input.hit = () => { asked++; return true; };
  assert.equal(g.rideInteraction(), false);
  g.nearestPerson = () => ({});
  assert.equal(g.rideInteraction(), false);
  assert.equal(asked, 0, 'it took a press it had no use for');
});

test('it pulls up beside him, takes the fare, and puts him down off the paving at the stop', { skip: !ready }, async () => {
  const { roadProject } = await import('../world.js'), { less } = await import('../haggle.js');
  for (const seed of [1, 2, 3]) {
    const [g, tr] = await hail(1800, seed), w = tr.parts.find(q => q.wheels), him = tr.parts.find(q => q.rides);
    him.host = tr;
    assert.ok(Math.hypot(w.wx - g.p.x, w.wz - g.p.z) < 9, 'it stopped a long way off');
    assert.ok(g.askRide(him));
    const stop = g.opts[0].label.split('  ')[0];
    g.opts[0].run();
    const deal = g.dealOf(him); Object.assign(deal, { off: 0.1, done: 1 });
    g.askRide(him); g.opts[0].run();
    const before = g.f.purse.drabs; pick(g, /^PAY/);
    const paid = before - g.f.purse.drabs;
    assert.ok(paid > 0 && g.aboard && paid <= less(200, 0.1));
    let k = 0, off = 0;
    for (; k < 20000 && g.aboard; k++) {
      g.step();
      if (g.aboard && g.aboard.stage === 'go' && tr.pace > 0) off = Math.max(off, Math.hypot(g.p.x - w.obj.position.x, g.p.z - w.obj.position.z));
    }
    assert.ok(!g.aboard, 'he is still on it');
    assert.ok(off > 0.3 && off < 2.3,          // the bench of a coach is as far forward as 2.14
      `he sat ${off.toFixed(2)} m from the middle of it`);
    assert.ok(g.said.includes(stop), `${stop} was not called`);
    const at = roadProject(g.p.x, g.p.z), { STOPS } = await import('../rides.js');
    assert.ok(Math.abs(at.s - STOPS.find(q => q.name === stop).s) < 3 && at.dist > 2, `${at.s} ${at.dist}`);
    for (let i = 0; i < 100; i++) g.step();
    assert.ok(tr.pace > 0 || !g.travellers.includes(tr), 'it never drove on');
  }
});

test('he can get down early, and sleep on a coach but not on a cart', { skip: !ready }, async () => {
  const seen = new Set();
  for (let seed = 1; seed < 30 && seen.size < 2; seed++) {
    const [g, tr] = await hail(1200, seed), him = tr.parts.find(q => q.rides), coach = tr.parts[0].obj.userData.coach;
    if (seen.has(!!coach)) continue;
    seen.add(!!coach); him.host = tr;
    g.askRide(him); g.opts.filter(o => / {2}· {2}/.test(o.label)).at(-1).run(); pick(g, /^PAY/);
    for (let k = 0; k < 400; k++) g.step();
    assert.equal(g.aboard.stage, 'go');
    const to = tr.stopAt;
    g.onTheWay();
    assert.equal(g.opts.some(o => /^SLEEP/.test(o.label)), !!coach);
    if (coach) {
      const was = g.sky.day + g.sky.time; pick(g, /^SLEEP/);
      assert.ok(g.sky.day + g.sky.time > was && tr.stopAt === to);
    } else pick(g, /^GET DOWN/);
    for (let k = 0; k < 200 && g.aboard; k++) g.step();
    assert.equal(g.aboard, null);
    assert.equal(tr.waits < 5, true);
  }
  assert.equal(seen.size, 2);
});

test('one that nobody gets on drives on', { skip: !ready }, async () => {
  const [g, tr] = await hail(2600, 7);
  let k = 0;
  for (; k < 600 && !(tr.pace > 1); k++) g.step();
  assert.ok(k < 400, 'it is standing there still');
});
