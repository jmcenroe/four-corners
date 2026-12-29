/* Files people already have still open, and what is written comes back. */
import { test } from 'node:test';
import assert from 'node:assert/strict';

const kept = new Map();
globalThis.localStorage = {
  getItem: k => (kept.has(k) ? kept.get(k) : null),
  setItem: (k, v) => kept.set(k, String(v)),
};
globalThis.window = {};
const { BLANK, LAND, migrate, resettle, resettleWaystones, SaveStore } = await import('../save.js');

test('an old flat purse becomes drabs, once', () => {
  const f = migrate({ talents: 40 });
  assert.deepEqual(f.purse, { drabs: 40, bits: 0 });
  assert.ok(!('talents' in f));
  assert.deepEqual(migrate(f).purse, { drabs: 40, bits: 0 });
  assert.deepEqual(migrate({ purse: { drabs: 7 } }).purse, { drabs: 7, bits: 0 });
});

test('a file comes back as it was written, and a missing field gets its default', async () => {
  const a = new SaveStore();
  await a.write(1, { ...BLANK(), name: 'KESTREL', seed: 777, pos: [12, -30], waystones: { 'waystone:1:2': 1 } });
  const f = new SaveStore().loadLocal()[1];
  assert.equal(f.name, 'KESTREL');
  assert.equal(f.seed, 777);
  assert.deepEqual(f.pos, [12, -30]);
  assert.deepEqual(f.waystones, { 'waystone:1:2': 1 });

  const [key] = kept.keys();
  kept.set(key, JSON.stringify([{ used: true, name: 'OLD', talents: 5 }]));
  const old = new SaveStore().loadLocal()[0];
  assert.equal(old.maxHearts, BLANK().maxHearts);
  assert.equal(old.pipes, 0);              // he has still to win them
  assert.deepEqual(old.news, {});
  assert.equal(old.purse.drabs, 5);

  kept.set(key, 'not json');
  assert.equal(new SaveStore().loadLocal()[0].used, false);
});

/** The account's store, holding one document, as `db.collection().doc()` gives it. */
const account = doc => ({ doc, db: { collection: () => ({ doc: id => ({
  get: async () => ({ data: () => (id.endsWith('_0') && acct.doc ? structuredClone(acct.doc) : null) }),
  set: async d => { if (id.endsWith('_0')) acct.doc = d; },
}) }) } });
let acct;
const signedIn = files0 => { const s = new SaveStore(); Object.assign(s, { db: acct.db, uid: 'x', cloud: true }); s.files[0] = files0; return s; };
const walked = over => ({ ...BLANK(), used: true, name: 'KVOTHE', seed: 777, updated: 100, ...over });

test('a file can be renamed, and only its name changes', async () => {
  const s = new SaveStore();
  s.files[1] = walked({ bombs: 3 });
  assert.equal(await s.rename(1, '  the long road home '), true);
  const f = new SaveStore().loadLocal()[1];
  assert.equal(f.name, 'THE LONG R');
  assert.ok(f.named > 0);
  assert.deepEqual({ ...f, name: 'KVOTHE', named: 0 }, walked({ bombs: 3 }));
  assert.equal(await s.rename(1, '   '), false);
  assert.equal(await s.rename(2, 'NOBODY'), false);           // an empty slot has nothing to name
  assert.equal(s.files[2].used, false);
});

test('renaming an old copy does not undo what was played on another device', async () => {
  acct = account(walked({ updated: 200, bombs: 1 }));
  const s = signedIn(walked({ bombs: 9 }));
  await s.rename(0, 'BAST');
  assert.deepEqual([acct.doc.name, acct.doc.bombs, acct.doc.updated], ['BAST', 1, 200]);
  assert.deepEqual([s.files[0].name, s.files[0].bombs], ['BAST', 1]);
});

test('a name given before the account answers is kept, and sent up', async () => {
  acct = account(walked({ updated: 200, bombs: 1 }));
  const s = signedIn(walked({ name: 'BAST', named: 5 }));
  await s.pullAll();
  assert.deepEqual([s.files[0].name, s.files[0].bombs, acct.doc.name, acct.doc.bombs], ['BAST', 1, 'BAST', 1]);
  // and a later name from elsewhere is taken, though this copy was played last
  acct = account(walked({ name: 'ELODIN', named: 9 }));
  const t = signedIn(walked({ name: 'BAST', named: 5, updated: 300, bombs: 2 }));
  await t.pullAll();
  assert.deepEqual([t.files[0].name, t.files[0].bombs], ['ELODIN', 2]);
  // but not from another adventure that once had the slot
  acct = account(walked({ name: 'ELODIN', named: 9, seed: 5 }));
  const u = signedIn(walked({ name: 'NEW', updated: 300 }));
  await u.pullAll();
  assert.equal(u.files[0].name, 'NEW');
});

test('files do not share anything', () => {
  const s = new SaveStore();
  s.files[0].waystones.x = 1;
  s.files[0].purse.drabs = 9;
  assert.deepEqual(s.files[1].waystones, {});
  assert.equal(s.files[1].purse.drabs, 0);
});

test('a woken greystone follows its stone when the land moves it', () => {
  const pois = [{ kind: 'waystone', id: 'waystone:100:100', x: 100, z: 100 }, { kind: 'inn', id: 'inn:0:0', x: 0, z: 0 }];
  const f = { waystones: { 'waystone:40:60': 1, 'waystone:900:900': 1 } };
  resettleWaystones(f, pois);
  assert.deepEqual(f.waystones, { 'waystone:100:100': 1, 'waystone:900:900': 1 });
});

test('a file from the old layout keeps its stones and stands by the nearest', () => {
  const pois = Array.from({ length: 10 }, (_, i) => ({ kind: 'waystone', region: i, id: `waystone:${i * 1000}:0`, x: i * 1000, z: 0 }));
  // Tarbean's stone where it stood, and Imre's nudged up a hill
  const f = { ...BLANK(), used: true, waystones: { 'waystone:-250:1240': 1, 'waystone:-200:-420': 1 }, pos: [-240, 1200], seen: { '1,1': 1 }, trail: [1, 2] };
  assert.equal(resettle(f, pois), true);
  assert.deepEqual(Object.keys(f.waystones).sort(), ['waystone:0:0', 'waystone:6000:0']);
  assert.ok(Math.hypot(f.pos[0] - 6000, f.pos[1]) < 10);
  assert.deepEqual([f.seen, f.trail, f.land], [{}, [], LAND]);
  const once = JSON.stringify(f);
  assert.equal(resettle(f, pois), false);
  assert.equal(JSON.stringify(f), once);
});

test('the year turns with the days a file has seen', async () => {
  const { yearAt, seasonOf, SEASONS, SEASON_DAYS, FIRST_SEASON } = await import('../season.js');
  assert.equal(BLANK().day, 0);
  assert.equal(seasonOf(yearAt(undefined)), FIRST_SEASON);      // a file from before there were seasons
  for (let d = 0; d < SEASON_DAYS * 9; d++) for (const t of [0, 0.5, 0.999]) {
    const y = yearAt(d, t);
    assert.ok(y >= 0 && y < 1);
    assert.equal(seasonOf(y), (FIRST_SEASON + Math.floor(d / SEASON_DAYS)) % SEASONS.length);
  }
});
