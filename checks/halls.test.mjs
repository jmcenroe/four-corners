/* The insides of Hollows, Mains, the Crucible, Devi's room and the Mews: every room and doorway can be walked to
   from the front door, up and down the stairs, with something solid at every
   edge; whoever has business there can be got at; and nobody is in anybody. */
import { test } from 'node:test';
import assert from 'node:assert/strict';

const any = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : any, set: () => true, apply: () => any, construct: () => any });
globalThis.document = any;
const group = function () { return { add() {}, traverse() {}, userData: {}, position: any, rotation: any }; };
globalThis.window = { THREE: new Proxy({}, { get: (t, k) => k === 'Group' ? group : any }) };
const { makeRoom } = await import('../rooms.js');
const HO = await import('../hollows.js'), MA = await import('../mains.js'), CR = await import('../crucible.js'), AL = await import('../alchemists.js'), DE = await import('../devi.js'), ME = await import('../mews.js'), LO = await import('../lodgers.js');
const { boardFor, COURSES, Student, DOORS: AT } = await import('../student.js');
const MON = await import('../money.js'), PURSE = n => { const p = MON.blankPurse(); MON.add(p, MON.CEALD, n); return p; };
const { mastersOut } = await import('../masters.js');
const { inCourt, courtAt, COURT } = await import('../world.js');

function survey(kind, ROOMS) {
  const u = makeRoom(kind, 17).userData, [E, W, F, B] = u.sides.map(s => s[2]);
  /* Is there something solid within `r` of a place, for somebody whose feet are at `y`? */
  const shut = (x, z, y, r = 0.3) => {
    if (x > E - r || x < -W + r || z > F - r || z < -B + r) return true;
    const level = (lo, hi) => y < hi - 0.35 && y + 1.7 > lo;
    if (u.rounds.some(([a, b, q, , lo, hi]) => level(lo, hi) && Math.hypot(x - a, z - b) < q + r)) return true;
    return u.bars.some(b => {
      const c = Math.cos(b.rot), s = Math.sin(b.rot), dx = x - b.x, dz = z - b.z;
      return level(b.lo, b.hi) && Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - b.hw), Math.max(0, Math.abs(dx * s + dz * c) - b.hd)) < r;
    });
  };
  const cell = 0.1, seen = new Map(), falls = [], todo = [[Math.round(u.start[0] / cell), Math.round(u.start[1] / cell), 0]];
  while (todo.length) {
    const [i, j, from] = todo.pop(), x = i * cell, z = j * cell, y = u.floor(x, z, from), key = i + ',' + j + ',' + Math.round(y * 2);
    if (seen.has(key)) continue;
    if (shut(x, z, y) || shut(x, z, from)) continue;
    if (y < from - 0.7) falls.push([x, z, from, y]);
    seen.set(key, [x, z, y]);
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) todo.push([i + a, j + b, y]);
  }
  const places = [...seen.values()];
  return { u, shut, places, falls, ROOMS, to: (x, z, near, y) => places.some(p => Math.hypot(p[0] - x, p[1] - z) < near && (y === undefined || Math.abs(p[2] - y) < 0.7)) };
}
const HALLS = { hollows: { ...survey('hollows', HO.ROOMS), DOORS: HO.DOORS, HOUSE: HO.HOLLOWS }, mains: { ...survey('mains', MA.ROOMS), DOORS: MA.DOORS, HOUSE: MA.MAINS }, crucible: { ...survey('crucible', CR.ROOMS), DOORS: CR.DOORS, HOUSE: AL.CRUCIBLE } };
const DEVIS = { ...survey('devi', DE.ROOMS), DOORS: DE.DOORS, HOUSE: DE.DEVIS };
const MEWS = { ...survey('mews', ME.ROOMS), DOORS: ME.DOORS, HOUSE: LO.MEWS };

for (const [kind, { u, places, falls, to, ROOMS, DOORS }] of Object.entries({ ...HALLS, devi: DEVIS, mews: MEWS })) test(`every room of ${kind} can be walked to, and nobody falls off anything or out of it`, () => {
  assert.ok(to(...u.out, 1, 0), 'he cannot get out');
  for (const [name, r] of Object.entries(ROOMS)) assert.ok(places.filter(([x, z]) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1).length > (r.x1 - r.x0) * (r.z1 - r.z0) * 22, `${name} is shut off, or too full`);
  for (const [x, z] of places) assert.ok(Object.values(ROOMS).some(r => x > r.x0 - 0.21 && x < r.x1 + 0.21 && z > r.z0 - 0.21 && z < r.z1 + 0.21), `outside the walls at ${x.toFixed(1)}, ${z.toFixed(1)}`);
  for (const [plane, at, along, , sill = 0] of DOORS) assert.ok(plane === 'x' ? to(at, along, 0.15, sill) : to(along, at, 0.15, sill), `the way through at ${plane} ${at}, ${along}`);
  assert.deepEqual(falls.slice(0, 3), [], 'a drop with nothing in front of it');
});

for (const [kind, { u, to }] of Object.entries({ ...HALLS, devi: DEVIS, mews: MEWS })) test(`everything to look at, sit on and work at in ${kind} can be got to`, () => {
  assert.ok(u.looks.length >= 5);
  for (const q of u.looks) assert.ok(to(q.x, q.z, q.near - 0.15, q.y), q.label);
  for (const q of u.seats) assert.ok(to(q.x, q.z, 0.9, q.y), 'a bench');
  for (const j of u.jobs) if (j.named !== 'riem') assert.ok(to(j.x, j.z, j.sit ? 1.1 : 0.4, j.y), `${j.named || j.job} at ${j.x.toFixed(1)}, ${j.z.toFixed(1)}`);
  assert.ok(u.lit.length > (kind === 'devi' ? 6 : 10) && u.lights.length === 5);
});

/** A game with a file and a clock in it, for asking who is in. */
const game = (o = {}) => ({ sky: { day: 1, hour: 10, ...o.sky }, perfTier: 4, f: { student: null }, sitsFor: 0, enrolled: false, canCharge: false, p: { x: 0, z: 9, y: 0 }, ...o.game });
for (const [kind, { u, HOUSE }] of Object.entries({ ...HALLS, mews: MEWS })) test(`nobody in ${kind} stands where somebody else does, at any hour`, () => {
  for (let day = 0; day < 6; day++) for (let hour = 0.5; hour < 24; hour++) for (const sitsFor of [0, null]) for (const perfTier of [0, 4]) {
    u.heard = null;
    const crew = HOUSE.crew(game({ sky: { day, hour }, game: { sitsFor, enrolled: sitsFor === null, perfTier } }), u), open = !HOUSE.hours || (hour >= HOUSE.hours[0] && hour < HOUSE.hours[1]);
    assert.ok(crew.length <= 48 && (!open || crew.length >= 4), `${crew.length} people at ${hour}`);
    for (const c of crew) assert.ok(Number.isFinite(c.x + c.z + c.yaw) && c.build, `${c.more.title || c.more.named} is nowhere`);
    for (const [i, a] of crew.entries()) for (const b of crew.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.z - b.z, (a.y || 0) + (a.more.top || 0) - (b.y || 0) - (b.more.top || 0)) > 0.6, `${a.more.title || a.more.named} and ${b.more.title || b.more.named} at ${hour}`);
    const names = crew.map(c => c.more.named).filter(Boolean);
    assert.equal(new Set(names).size, names.length, 'somebody is in two places');
  }
});

test('the masters sit when there is something to ask them, and go when he is elsewhere', () => {
  const { HOLLOWS } = HO, at = (o, room = 'hall') => HOLLOWS.sitting(game({ game: o }), room);
  assert.equal(at({}), 'table');
  assert.equal(at({ sitsFor: null, enrolled: true }) === 'table', false);
  const st = { rank: 1, heard: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i, 1])) };
  assert.equal(at({ sitsFor: null, enrolled: true, f: { student: st } }), 'table');
  assert.equal(at({ sitsFor: null, enrolled: true, canCharge: true }, 'steward'), 'horns');
  assert.notEqual(at({ sitsFor: null, enrolled: true, canCharge: true }, 'theatre'), 'horns');
  assert.equal(HOLLOWS.sitting(game({ sky: { hour: 23 } }), 'hall'), 'none');
  assert.equal(HOLLOWS.bench({}, 'table').length, 9); assert.equal(HOLLOWS.bench({}, 'horns').length, 10);
});

test('each thing he can do in Hollows is asked for where it is done', () => {
  const { HOLLOWS, TABLE, LISTEN, STAND } = HO, { u, to } = HALLS.hollows, asked = [];
  const g = game({ game: { nearestPerson: () => null, canCharge: true, audio: { sfx() {} } } });
  for (const k of ['masters', 'listen', 'bringCharge', 'bursar', 'steward', 'notes']) g[k] = () => asked.push(k);
  const go = ([x, z, y = 0], sat, who = null) => { u.sat = sat; g.p = { x, z, y }; g.nearestPerson = () => who; HOLLOWS.touch(g, u, (label, run) => run()); return asked.pop(); };
  for (const [x, z, near] of [[TABLE.x, TABLE.z, 1], [LISTEN.x, LISTEN.z, 1], [STAND.x, STAND.z, 1]]) assert.ok(to(x, z, near), `${x}, ${z}`);
  assert.equal(go([TABLE.x, TABLE.z], 'table'), 'masters');
  assert.equal(go([LISTEN.x, LISTEN.z], 'table'), 'listen');
  assert.equal(go([STAND.x, STAND.z], 'horns'), 'bringCharge');
  const riem = u.jobs.find(j => j.named === 'riem');
  assert.ok(to(riem.x, riem.z, 2.0, riem.y), 'he cannot get near the bursar');
  assert.equal(go([riem.x, 8, riem.y], 'table', { named: 'riem' }), 'bursar');
  assert.equal(go([-8, 9], 'table', { named: 'jamison' }), 'steward');
});

test('a lecture has a master on the stage who is not out on the grounds', () => {
  const { MAINS } = MA, { u } = HALLS.mains;
  for (let day = 0; day < 8; day++) for (let hour = 7.5; hour < 19; hour++) {
    u.heard = null;
    const by = MAINS.onStage(game({ sky: { day, hour } }), u);
    if (by !== 'none') { assert.ok(boardFor('mains', day).includes(by)); assert.ok(!mastersOut(day, hour).some(o => o.master.key === by), `${by} is in two places`); }
  }
  u.heard = 'dal'; assert.equal(MAINS.onStage(game(), u), 'dal'); u.heard = null;
});

test('he sits down to a lecture in Mains and gets up with its master on the stage', () => {
  const g = Object.create(null, Object.getOwnPropertyDescriptors(Student)), u = { house: MA.MAINS }, said = [];
  Object.assign(g, { f: { seed: 5, student: { rank: 0, terms: 1, paid: 0, set: 0, owes: 0, sat: 1, paper: null, heard: {}, went: {} } }, save() {}, newFaces() {}, aimCamera() {}, indoors: { kind: 'mains' }, delveRoom: { userData: u }, p: { x: 0, z: 9 }, audio: { sfx() {} },
    sky: { day: 0, time: 0.4, get hour() { return this.time * 24; }, wakeAt(t) { this.time = t; } }, ui: { flash() {}, toast() {}, dialog: (w, t) => said.push(w), choice: (w, t, o) => o[0].run() } });
  g.mains('mains');
  assert.equal(u.heard, boardFor('mains', 0)[0]); assert.equal(said.length, 1);
  assert.ok(HALLS.mains.to(g.p.x, g.p.z, 0.3, 0), 'he comes to in a wall');
});

test('whoever is lost in Mains goes by the doors, and through nothing', () => {
  const { shut, u } = HALLS.mains, stops = MA.ROUND.map(([path]) => path);
  let [x, z] = stops.at(-1).at(-1);
  for (const path of stops) for (const [a, b] of path) {
    const n = Math.ceil(Math.hypot(a - x, b - z) / 0.1);
    for (let i = 0; i <= n; i++) { const q = x + (a - x) * i / n, w = z + (b - z) * i / n; assert.ok(!shut(q, w, u.floor(q, w, 0), 0.22), `in the way at ${q.toFixed(1)}, ${w.toFixed(1)}`); }
    [x, z] = [a, b];
  }
});

test('the window in the oldest room gives on to the courtyard', () => {
  assert.ok(HALLS.mains.to(MA.WINDOW.x + 0.9, MA.WINDOW.z, 0.8));
  const [x, z] = courtAt(-1.6, 47.8); assert.ok(inCourt(x, z)); assert.ok(inCourt(...courtAt(...COURT.grate)));
});

test('in the Crucible he sits down to Mandrag, is shown the pan once, and is asked for the right page', () => {
  const { CRUCIBLE } = AL, { u, to } = HALLS.crucible, asked = [];
  u.heard = null; u.by = 'mandrag'; u.burn = 0;
  const said = [], g = game({ game: { nearestPerson: () => null, guests: [], audio: { sfx() {} }, mains: k => asked.push(k), ui: { dialog: (w, t) => said.push(t), toast() {}, bark() {}, choice: (w, t, o) => (o.find(q => /WATER DOES|POUR|12\.6/.test(q.label)) || o[0]).run() } } });
  const go = (x, z, named) => { g.p = { x, z, y: 0 }; g.nearestPerson = () => named ? { named, x, z: z - 1.5 } : null; let label = null; CRUCIBLE.touch(g, u, (l, run) => { label = l; run(); }); return label; };
  assert.equal(go(CR.RAIL.x, CR.RAIL.z), 'FIND A SEAT'); assert.deepEqual(asked, ['crucible']);
  assert.ok(to(CR.RAIL.x, CR.RAIL.z, 0.3, 0), 'he comes to in a wall');
  assert.ok(to(CR.PAN.x, CR.PAN.z + 0.9, 0.3), 'he cannot see the pan');
  assert.equal(go(CR.PAN.x, CR.PAN.z + 1, 'simmon'), 'ASK WHAT IS IN THE PAN'); assert.ok(u.burn > 0 && u.shown);
  assert.notEqual(go(CR.PAN.x, CR.PAN.z + 1, 'simmon'), 'ASK WHAT IS IN THE PAN');
  assert.equal(go(0, -2.4, 'anisat'), 'LET HIM ASK YOU SOMETHING'); assert.ok(u.asked && said.length);
  for (let day = 0; day < 12; day++) for (let hour = 7.5; hour < 19; hour++) { u.heard = null; if (CRUCIBLE.onStage(game({ sky: { day, hour } }), u) === 'mandrag') assert.ok(!mastersOut(day, hour).some(o => o.master.key === 'mandrag')); }
});

test('Devi is in, at any hour, and what she lends besides money is worth reading', () => {
  const { DEVIS: HER, LOANED } = DE, { u, to } = DEVIS;
  assert.equal(HER.crew(game(), u).length, 1); assert.equal(HER.hours, undefined);
  assert.ok(to(DE.DESK.x, DE.DESK.z, 0.6), 'he cannot get to the desk');
  for (const b of LOANED) assert.ok(COURSES[b.id] && b.wrong.length === 2 && !b.wrong.includes(b.right), b.title);
  const st = { sat: 1, debt: { sum: 400 }, rank: 0 }, f = { student: st, hearts: 2, maxHearts: 4 };
  const g = game({ game: { f, spendHours: () => true, save() {}, devi() {}, audio: { sfx() {} } } }), said = [];
  let want = null; g.ui = { dialog: (w, t) => said.push(t), choice: (w, t, o) => { const q = o.find(q => want(q.label)); if (q) q.run(); else said.push(o.map(q => q.label)); } };
  want = l => l.startsWith('LET HER'); HER.call(g, {}); assert.equal(f.hearts, 4);
  f.hearts = 1; said.length = 0; HER.call(g, {}); assert.ok(!said[0].some(want), 'twice in a day');
  for (const b of LOANED) { want = l => l.startsWith('ASK TO') || l.startsWith(b.title) || l.startsWith('SHUT') || l === b.right; HER.call(g, {}); assert.equal(st.read[b.id], 1); }
  said.length = 0; want = () => false; HER.call(g, {}); assert.ok(!said[0].some(l => l.startsWith('ASK TO')), 'she has no more');
});

test('their doors are gone in at, and not asked at', () => { for (const k of ['hollows', 'mains', 'crucible', 'devi', 'mews', 'mess']) assert.ok(AT[k].at && !AT[k].label); });

test('in the Mews he can get to every bed that he can pay for, and up the whole of the stair', () => {
  const { u, to, shut } = MEWS;
  for (const his of ['bunk', 'west', 'shared', 'own']) { const b = ME.bedOf(his), at = ME.besideBed(b); assert.ok(to(at.x, at.z, 0.15, b.y), his); assert.ok(!shut(at.x, at.z, b.y), `${his}: he gets up in a wall`); }
  for (const b of ME.BEDS) assert.ok(to(b.x, b.z, 2.1, b.y), 'a bed nobody can get to');
  for (const [i, y] of [[1, 2.8], [2, 5.6], [3, 8.4]].entries()) { const a = (i + 2) * Math.PI / 2; assert.ok(to(Math.sin(a) * 4.9, Math.cos(a) * 4.9, 0.2, y[1]), `landing ${i}`); }
  for (const q of [...ME.TUBS]) assert.ok(to(q.x, q.z, 1.4, 0)); for (const q of [ME.READING, ME.NOTES]) assert.ok(to(q.x, q.z, 1.2, 5.6));
});

test('his own bed is left for him, his friends are home at night, and they sit up when he is burned', () => {
  const { MEWS: HOUSE } = LO, { u } = MEWS, near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z, a.y + (a.more.top || 0) - b.y - b.top) < 0.3;
  for (let day = 0; day < 8; day++) for (const bedKind of ['bunk', 'west', 'shared', 'own']) assert.ok(!HOUSE.crew(game({ sky: { day, hour: 2 }, game: { bedKind } }), u).some(c => near(c, ME.bedOf(bedKind))), bedKind);
  const who = (hour, o = {}) => HOUSE.crew(game({ sky: { hour }, game: o }), u).map(c => c.more.named).filter(Boolean).sort();
  assert.deepEqual(who(12), ['mewsward']); assert.deepEqual(who(21), ['basil', 'mewsward', 'simmon', 'wilem']); assert.deepEqual(who(2), ['mewsward']);
  assert.deepEqual(who(2, { needsGram: true }), ['mewsward', 'simmon', 'wilem']);
});

test('a bed is let by the term, and what goes with it is worth what it costs', () => {
  const g = Object.create(null, Object.getOwnPropertyDescriptors(Student)), said = [], sky = { day: 0, time: 0.4, get hour() { return this.time * 24; }, wakeAt(t) { if (this.time >= t) this.day++; this.time = t; } };
  let want = () => false;
  Object.assign(g, { f: { seed: 5, hearts: 1, maxHearts: 4, alar: 0.1, purse: { drabs: 0 }, student: { rank: 0, paid: -1, set: -1, heard: {}, went: {} } }, alarCap: 1, sky, save() {}, audio: { sfx() {} }, indoors: { kind: 'mews' }, delveRoom: { userData: { house: { changeShift() {}, rise() {} } } },
    ui: { flash() {}, toast: t => said.push(t), bigTitle: t => said.push(t), dialog: (w, t) => said.push(t), choice: (w, t, o) => { const q = o.find(q => want(q.label)); if (q) q.run(); else said.push(o.map(q => q.label).join('|')); } } });
  const st = g.f.student, take = l => { want = q => q.startsWith(l); };
  g.askForBed(); assert.match(said.pop(), /Hollows/); g.bathe(); assert.match(said.pop(), /YOU NEED A BED/);
  st.paid = 0; take('A BUNK'); g.askForBed(); assert.match(said.pop(), /NOT WITH WHAT/); assert.equal(g.lodging, undefined);
  g.f.purse = PURSE(300); g.askForBed(); assert.equal(g.bedKind, 'bunk'); assert.equal(MON.amount(g.f.purse, MON.CEALD), 200);
  st.rank = 1; assert.equal(g.bedKind, 'west'); st.rank = 0;
  g.bathe(); assert.equal(g.f.alar, 1); said.length = 0; g.bathe(); assert.match(said.pop(), /ONE BATH/);
  take('SLEEP'); g.goToBed(); assert.equal(sky.day, 1); assert.equal(g.f.hearts, 4);
  take('A ROOM OF'); g.askForBed(); assert.equal(g.bedKind, 'own'); assert.equal(MON.amount(g.f.purse, MON.CEALD), 0, 'he pays the difference');
  take('PRINCIPLES'); g.readAtDesk(); assert.equal(st.read.dal, 1); said.length = 0; g.readAtDesk(); assert.match(said.pop(), /ENOUGH FOR ONE DAY/);
  take('COPY'); g.copyNotes(); assert.equal(Object.keys(st.heard).length, 1); g.copyNotes(); assert.equal(Object.keys(st.heard).length, 1, 'once a term');
  sky.day = 4; assert.equal(g.lodging, undefined, 'the term is over');
});
