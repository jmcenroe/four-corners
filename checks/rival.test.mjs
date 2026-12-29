/* The trouble with Ambrose, from the step of the Golden Pony to the table
   with two horns, and the master who speaks for him after it. */
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.window = globalThis.window || { THREE: new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : window.THREE, apply: () => window.THREE, construct: () => window.THREE }) };
const { Rival, STEP, CHARGES, AWARD, SONG_COSTS, TIP } = await import('../rival.js');
const { Student, SPONSORS, RELAR, LECTURES, PIECES, GRAM, canBeRelar, tuitionFor, paperFor } = await import('../student.js');
const { goalOf } = await import('../goals.js');
const { BLANK } = await import('../save.js');
const { CEALD } = await import('../money.js');
const { bindingCost } = await import('../sympathy.js');
const W = await import('../world.js');
W.reseed(777);

const OPEN = (() => { for (let x = 0; ; x += 50) if (W.TOWNS.every(t => W.townEdge(t, x, 0) > 200)) return [x, 0]; })();
const TOWN = W.TOWNS.find(t => t.name === 'THE UNIVERSITY');

function world({ rank = 1, heard = 5 } = {}) {
  const g = Object.create(null, { ...Object.getOwnPropertyDescriptors(Student), ...Object.getOwnPropertyDescriptors(Rival) });
  const said = [], student = { rank, terms: 2, paid: 9, set: 9, owes: 0, sat: 2, paper: null, went: {}, made: null, debt: null,
    heard: Object.fromEntries(LECTURES.slice(0, heard).map(l => [l.id, 1])) };
  Object.assign(g, { said, pick: () => null, f: { ...BLANK(), seed: 5, path: 'student', student }, save() {}, newFaces() {}, mode: 'play', coinage: CEALD,
    enemies: [], _sentFor: [], pois: [], contends: () => false, dryAt: () => true, sendFor(type, x, z, o) { g.enemies.push({ type, x, z, alive: true, named: o.named }); },
    folkNote: () => '', pickLine: () => 'x', p: { x: OPEN[0], z: OPEN[1], yaw: 0, vx: 0, vz: 0, grounded: true, state: 'idle' },
    audio: { sfx() {} }, sky: { day: 1, time: 0.4, get hour() { return this.time * 24; }, wakeAt(t) { this.time = t; } },
    ui: { bigT: 0, flash() {}, toast: t => said.push(t), bigTitle: t => said.push(t), dialog: (w, t) => said.push(t), speech: (r, w, t) => said.push(t),
      choice: (w, t, opts) => { said.push(t); g.last = opts.map(o => o.label); const o = opts.find(o => g.pick(o.label)); if (o) o.run(); } } });
  g.at = () => goalOf(g.f, 10)?.id;
  g.kill = () => { for (const e of [...g.enemies]) { e.alive = false; g.hiredFalls(e); g.enemies = g.enemies.filter(q => q !== e); } };
  g.wait = (s, fn = 'tickFeud') => { for (let i = 0; i < s * 4; i++) g[fn](0.25); };
  return g;
}
const choose = (g, t, fn, ...a) => { g.pick = l => l.includes(t); g[fn](...a); g.pick = () => null; };
const purse = g => g.f.purse.drabs;

for (const song of [1, 0]) test(song ? 'he sings, and two men come' : 'he walks away, and one man comes', () => {
  const g = world();
  assert.equal(g.at(), 'ambrose');
  g.wait(300);
  assert.equal(g.enemies.length, 0, 'they came before he had met Ambrose');
  choose(g, song ? 'SONG' : 'WALK', 'askAmbrose', {});
  if (song) {
    assert.equal(g.at(), 'song');
    g.songAt('A').run();
    assert.equal(g.songAt('A'), null, 'one house pays twice');
    assert.ok(g.songAt('B'));
    assert.equal(purse(g), TIP);
  } else assert.equal(g.songAt('A'), null);
  assert.equal(g.at(), 'men');
  const [x, z] = OPEN;
  g.p.x = TOWN.x; g.p.z = TOWN.z; g.wait(100);
  assert.equal(g.enemies.length, 0, 'they came at him in the street');
  g.p.x = x; g.p.z = z; g.wait(40);
  assert.equal(g.enemies.length, 1 + song);
  g.wait(400);
  assert.equal(g.enemies.length, 1 + song, 'more came while the first were there');
  g.enemies = []; g.wait(200);                                     // he ran, and they come again
  assert.equal(g.enemies.length, 1 + song);
  g.kill();
  assert.equal(g.at(), 'gram');
  // the burning cannot kill him, and stops with the gram
  g.f.hearts = 3; g.wait(4000);
  assert.equal(g.f.hearts, 1);
  g.f.purse.drabs = 0;
  choose(g, 'A GRAM', 'storesLedger', { title: 'T', text: 'x' });
  assert.equal(g.at(), 'gram', 'he had it for nothing');
  g.f.purse.drabs = GRAM.costs;
  choose(g, 'A GRAM', 'storesLedger', { title: 'T', text: 'x' });
  assert.deepEqual([g.at(), purse(g), g.throughGram(6)], ['charge', 0, 3]);
  g.f.hearts = 3; g.wait(1000);
  assert.equal(g.f.hearts, 3);
  choose(g, 'BRING A CHARGE', 'hollows');
  choose(g, CHARGES[0].label, 'bringCharge');
  assert.equal(purse(g), AWARD - song * SONG_COSTS);
  assert.deepEqual([g.canCharge, g.at()], [false, 'more']);
});

test('a charge he cannot prove pays nothing, and nor does letting it go', () => {
  for (const label of [CHARGES[1].label, CHARGES[2].label, 'LET IT GO']) {
    const g = world();
    g.f.student.feud = { at: STEP.CHARGE, songs: {}, gram: 1 };
    choose(g, label, 'bringCharge');
    assert.deepEqual([purse(g), g.f.student.feud.at, g.canCharge], [0, STEP.OVER, false], label);
    g.askAmbrose({});
    assert.ok(g.said.at(-1).length > 20);
  }
  assert.equal(CHARGES.filter(c => c.won).length, 1);
});

test('nobody has any trouble with Ambrose before he is of the Arcanum', () => {
  const g = world({ rank: 0 });
  assert.equal(g.feud, null);
  g.wait(100); g.askAmbrose({});
  assert.deepEqual([g.canCharge, g.needsGram, g.songAt('A'), g.f.student.feud], [false, false, null, undefined]);
  g.f.student = null;
  g.wait(10); g.wait(10, 'listenForWind');
  assert.equal(g.throughGram(6), 6);
});

test('each of the three masters can be won over, and it matters which', () => {
  const does = { kilvin: g => { g.f.student.lamps = 3; }, dal: g => { g.f.stoneHeart = 1; }, elodin: g => {
    g.pois = [{ kind: W.POI.WAYSTONE, x: g.p.x + 2, z: g.p.z }];
    g.wait(20, 'listenForWind');
    assert.ok(!g.f.student.heardWind, 'he heard it in the morning');
    g.sky.time = 0.02; g.wait(20, 'listenForWind');
    assert.equal(g.f.student.heardWind, 1);
  } };
  for (const s of SPONSORS) {
    const g = world({ heard: RELAR });
    g.f.student.feud = { at: STEP.OVER, songs: {} };
    assert.equal(g.at(), 'relar');
    assert.ok(canBeRelar(g.f.student) && !SPONSORS.some(q => q.done(g.f)));
    does[s.id](g);
    assert.deepEqual(SPONSORS.filter(q => q.done(g.f)).map(q => q.id), [s.id]);
    g.sky.time = 0.4;
    choose(g, 'ASK ' + s.name, 'askSponsors');
    assert.deepEqual([g.f.student.rank, g.f.student.sponsor, g.at()], [2, s.id, undefined]);
    g.f.purse.drabs = 0;
    choose(g, 'AN ARROWCATCHER', 'storesLedger', { title: 'T', text: 'x' });
    assert.equal(purse(g), Math.round(PIECES.find(p => p.id === 'catcher').pays * (s.id === 'kilvin' ? 1.1 : 1)));
    g.pick = l => l === 'SIT'; g.sitAdmissions(10);
    assert.equal(g.f.student.paper.n, s.id === 'elodin' ? 1 : 0);
  }
  assert.ok(bindingCost('blood', 1, true) < bindingCost('blood', 1, false));
  assert.ok(tuitionFor(5, { rank: 2 }) > tuitionFor(5, { rank: 1 }));
  assert.equal(paperFor(5, 10).length, 5);
});
