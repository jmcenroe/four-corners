/* What he is after: always one thing, always the right one for what is in the file. */
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.window = {};
const { PATHS, Goals, goalOf, pathOf, SIGNS_FOR_BAST } = await import('../goals.js');
const { BLANK, migrate } = await import('../save.js');
const { WORLD } = await import('../world.js');

const STONES = 10, woken = n => Object.fromEntries(Array.from({ length: n }, (_, i) => ['waystone:' + i, 1]));
const FOUND = { rust: 1, rot: 1, piece: 1 }, TOLD = { ...FOUND, told: 1 };
const at = more => goalOf({ ...BLANK(), ...more }, STONES)?.id;

test('the story goes from the first stone to the door', () => {
  assert.equal(at({}), 'wake');
  assert.equal(at({ waystones: woken(1) }), 'signs');
  assert.equal(at({ waystones: woken(1), signsSeen: SIGNS_FOR_BAST }), 'box');
  assert.equal(at({ waystones: woken(1), signsSeen: SIGNS_FOR_BAST, box: 1 }), 'wedding');
  assert.equal(at({ waystones: woken(1), box: 1, farm: { asked: 1 } }), 'farm');
  assert.equal(at({ waystones: woken(1), box: 1, farm: { rust: 1 } }), 'farm', 'he found the way there without Nina');
  assert.equal(at({ waystones: woken(1), box: 1, farm: FOUND }), 'pot');
  assert.equal(at({ waystones: woken(9), box: 1, farm: TOLD }), 'stones');
  assert.equal(at({ waystones: woken(10), box: 1, farm: TOLD }), 'door');
  assert.equal(at({ waystones: woken(10), box: 1, boxOpened: 1, farm: TOLD }), undefined);
});

test('what was done out of turn is not asked for again', () => {
  assert.equal(at({ waystones: woken(10), signsSeen: 9 }), 'box');
});

test('a file from before there were goals, or on a path nobody knows, has one', () => {
  const old = migrate({ ...BLANK(), used: true, waystones: woken(4), box: 1 });
  delete old.path; delete old.farm;
  assert.equal(goalOf(old, STONES).id, 'wedding');
  old.farm = TOLD;
  assert.equal(goalOf(old, STONES).id, 'stones');
  assert.equal(pathOf({ path: 'nonsense' }), PATHS.story);
});

test('every goal has words, and somewhere to go is on the map', () => {
  const game = { nearestWaystone: () => ({ x: 1, z: 2 }), archivesAt: () => [3, 4], bastAt: () => [7, 8], signSpot: () => [9, 9], doorAt: () => [5, 6], nearestCamp: () => [1, 1], outlawSpot: () => [2, 2], ambroseAt: () => [3, 3], fisheryAt: () => [3, 5], ninaAt: () => [1, 3], clueAt: () => [1, 4], skarpiAt: () => [1, 5], f: { ...BLANK(), student: { rank: 1, lamps: 3, heard: {} } }, enrolled: true };
  for (const path of Object.values(PATHS)) {
    assert.ok(path.name && path.ending);
    assert.equal(new Set(path.goals.map(g => g.id)).size, path.goals.length, 'two goals with one id');
    for (const g of path.goals) {
      assert.ok(g.title && g.title.length <= 28, g.title);
      assert.ok(g.line(BLANK(), STONES).length > 10, g.id);
      if (!g.at) continue;
      if (!g.at(game)) continue;
      const [x, z] = g.at(game);
      assert.ok(Math.abs(x) < WORLD.halfX && Math.abs(z) < WORLD.halfZ, g.id);
    }
  }
});

test('a new goal waits its turn to be said, and is said once', () => {
  const said = [], game = Object.create(null, Object.getOwnPropertyDescriptors(Goals));
  Object.assign(game, { f: BLANK(), ui: { bigT: 2, toastT: 0, bigTitle: t => said.push(t) },
    pois: Array.from({ length: STONES }, () => ({ kind: 'waystone' })), nearestWaystone: () => ({ x: 5, z: 6 }), signSpot: () => null });
  game.startGoals();
  game.tickGoals(1);
  assert.deepEqual([said, game.goalSpot], [[], [5, 6]]);
  game.ui.bigT = 0;
  for (let i = 0; i < 4; i++) game.tickGoals(1);
  assert.deepEqual(said, ['WAKE A GREYSTONE']);
  game.f.waystones = woken(1);
  game.tickGoals(1);
  assert.deepEqual([said[1], game.goalSpot], ['SEE WHAT GOES WRONG', null]);
  assert.deepEqual([game.goalCard().did, game.goalCard().all], [1, 8]);
});
