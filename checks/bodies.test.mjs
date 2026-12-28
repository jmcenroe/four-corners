/* Everybody in the game, looked at from all round: nothing worn is inside out,
   nothing comes through what is over it, whatever is held is in the hand, and
   people stand on the ground. Each of these has been got wrong. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { ready, THREE, A, H, everybody, pose, surface, look } from './figures.mjs';

const root = new URL('../', import.meta.url), DOT = 0.015;
const skip = ready ? false : 'needs three: npm --prefix standalone ci';
test('three is here to build people with', { skip: !process.env.CI && skip }, () => assert.ok(ready, 'run npm --prefix standalone ci before the checks'));

test('nothing is put in a hand but by inHand', () => {
  for (const f of readdirSync(root).filter(f => f.endsWith('.js'))) {
    const own = readFileSync(new URL(f, root), 'utf8').match(/\bhand[LR]\s*\.add\(|\[['"`]hand[^\]]*\]\s*\.add\(/g) || [];
    assert.equal(own.length, f === 'humanoid.js' ? 1 : 0, `${f} hangs something on the wrist: use inHand`);
  }
});

const TURNS = [0, 0.4, 0.9, 2.4, 3.14, 3.9, 5.5], CLOTH = new Set(['skirt', 'worn', 'lining']), all = [];
const off = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** What is wrong with a surface from one side of it, in dots of a centimetre and a half. */
function faults(s, turn, high) {
  const n = { hole: 0, leg: 0, hair: 0 }; let hem = Infinity;
  s.T.forEach((t, i) => { if (t[0] === 'skirt' || t[0] === 'worn') hem = Math.min(hem, s.P[i * 9 + 1]); });
  look(s, turn, high, (hits, x, y) => {
    const [d, what, side, hue] = hits[0], next = hits.find(h => h[2] === 'front');
    // the first thing there is not drawn, and what shows instead is something else
    if (side === 'back' && !(next && next[0] - d < 0.06 && (next[1] === what || CLOTH.has(what) && CLOTH.has(next[1])))) n.hole++;
    const over = (...names) => hits.find(h => h[2] === 'front' && h[0] - d < 0.06 && names.includes(h[1]));
    if (what === 'leg' && y > hem + 0.08) {              // a heel kicked up behind the hem is no fault
      const cloth = over('skirt', 'worn'); if (cloth && off(cloth[3], hue) > 0.12) n.leg++; }
    if (what === 'hair' && over('hat')) n.hair++;
  }, DOT);
  return n;
}
const MOST = { hole: 60, leg: 12, hair: 12 }, WHAT = { hole: 'can be seen through', leg: 'has a leg through the cloth over it', hair: 'has hair through a hat' };

test('nobody can be seen through, and nothing comes through what is over it', { skip }, () => {
  const bad = [];
  for (const [name, make] of everybody()) {
    const obj = make(), worst = {}, fights = obj.userData.weapon || obj.userData.sword;
    for (const [speed, phase] of [[0, 0], [2, 0], [2, 0.8], [2, 3.1], ...(fights ? [[5, 1]] : [])]) {
      pose(obj, speed, phase);
      const s = surface(obj);
      for (const turn of TURNS) for (const [k, n] of Object.entries(faults(s, turn, 0.2))) if (n > (worst[k] || 0)) worst[k] = n;
    }
    for (const k in MOST) if (worst[k] > MOST[k]) bad.push(`${name} ${WHAT[k]}: ${worst[k]} dots`);
    all.push([name, worst]);
  }
  if (process.env.SHOW) for (const [name, w] of all) console.log(name, JSON.stringify(w));
  assert.deepEqual(bad, []);
});

/** How far the nearest of a thing's surface is from the middle of the palm. */
function fromPalm(u, side) {
  const hand = u['hand' + side], palm = H.palmOf(u.wrist, side === 'L' ? -1 : 1).applyMatrix4(hand.matrixWorld), t = new THREE.Triangle(), q = new THREE.Vector3();
  let best = Infinity;
  hand.traverse(m => {
    if (!m.isMesh || m.userData.isShell || m.material.isShaderMaterial) return;
    const p = m.geometry.attributes.position, ix = m.geometry.index, n = ix ? ix.count : p.count;
    for (let i = 0; i < n; i += 3) {
      [t.a, t.b, t.c].forEach((v, c) => v.fromBufferAttribute(p, ix ? ix.getX(i + c) : i + c).applyMatrix4(m.matrixWorld));
      best = Math.min(best, t.closestPointToPoint(palm, q).distanceTo(palm));
    }
  });
  return best;
}
const AWAY = 0.045;             // a grip as thick as a club has its middle this far from its skin

test('what is held is in the palm, out of the ground and not across the face', { skip }, () => {
  let held = 0;
  for (const [name, make] of everybody()) {
    const obj = make(), u = obj.userData;
    pose(obj);
    const s = surface(obj), lowest = what => { let y = Infinity; s.T.forEach((t, i) => { if (t[0] === what) y = Math.min(y, s.P[i * 9 + 1], s.P[i * 9 + 4], s.P[i * 9 + 7]); }); return y; };
    if (!u.float) assert.ok(Math.abs(lowest('foot')) < 0.015, `${name} stands ${lowest('foot').toFixed(3)} m off the ground`);
    for (const side of ['L', 'R']) {
      if (!u['hand' + side].children.length) continue;
      const d = fromPalm(u, side); held++;
      assert.ok(d < AWAY, `${name} has something ${d.toFixed(3)} m from the palm of hand ${side}`);
    }
    if (lowest('held') === Infinity) continue;
    assert.ok(lowest('held') > -0.02, `${name} has something ${(-lowest('held')).toFixed(3)} m into the ground`);
    const at = u.head.getWorldPosition(new THREE.Vector3()); let over = 0;
    look(s, 0, 0, (hits, x, y) => { if (hits[0][1] === 'held' && Math.abs(x - at.x) < 0.10 && Math.abs(y - at.y) < 0.10) over++; }, DOT);
    if (!u.float) assert.ok(over < 3, `${name} has something across the face`);
  }
  assert.ok(held > 10);
});

test('a boot is a boot, and not a blade', { skip }, () => {
  for (const [name, make] of everybody()) {
    const s = surface(make()); let lo = Infinity, hi = -Infinity;
    s.T.forEach((t, i) => { if (t[0] === 'foot') for (let c = 0; c < 9; c += 3) if (Math.abs(s.P[i * 9 + c + 2]) < 0.05) { lo = Math.min(lo, s.P[i * 9 + c + 1]); hi = Math.max(hi, s.P[i * 9 + c + 1]); } });
    assert.ok(hi - lo > 0.02 && lo > -0.01, `${name}: ${lo.toFixed(3)} to ${hi.toFixed(3)}`);
  }
});

test('a mug is held upright by its handle, and drunk from', { skip }, async () => {
  const { poseGuest } = await import('../indoors.js');
  for (const make of [() => A.makeTraveller(0, false, true), () => A.makeNoble(1, true), () => A.makeSkarpi()]) for (const how of [{ sit: 0.46, table: [0.755, 0.33] }, { sit: 0.52 }]) {
    const obj = make(), u = obj.userData; A.giveMug(u);
    const at = drink => { for (let i = 0; i < 40; i++) poseGuest(obj, { t: i / 60, dt: 1 / 60, own: 0.4, look: 0, up: 0, clap: 0, drink, ...how }); obj.updateMatrixWorld(true); };
    at(0);
    assert.ok(new THREE.Vector3(0, 0, 1).transformDirection(u.mug.matrixWorld).y > 0.97, 'the mug is on its side');
    assert.ok(fromPalm(u, 'R') < AWAY);
    at(0.5);
    const rim = u.mug.localToWorld(u.mug.userData.rim.clone().setX(0));
    assert.ok(rim.distanceTo(u.head.localToWorld(new THREE.Vector3(0, -0.075, 0.14))) < 0.07, `${rim.distanceTo(u.head.localToWorld(new THREE.Vector3(0, -0.075, 0.14))).toFixed(3)} m past his mouth`);
  }
});

test('hands and mugs are on the table and not in it', { skip }, async () => {
  const { poseGuest } = await import('../indoors.js');
  const seats = { table: [0.46, [0.755, 0.33]], bar: [0.76, [1.12, 0.36]], 'the bar at the Eolian': [0.76, [1.13, 0.38]], 'the high table': [0.46, [0.775, 0.36]] };
  for (const make of [0, 1, 2, 3, 4].map(i => () => A.makeTraveller(i, false, true)).concat([0, 3].map(i => () => A.makeNoble(i, true)))) for (const mug of [true, false]) {
    const obj = make(), u = obj.userData; if (mug) A.giveMug(u);
    for (const [name, [sit, table]] of Object.entries(seats)) for (const turn of [-0.9, 0, 0.9]) for (const drink of mug ? [0, 0.1, 0.2, 0.3, 0.5, 0.8] : [0]) {
      obj.position.y = sit + 0.075 - u.hips.position.y * obj.scale.y; obj.rotation.y = turn;
      for (let i = 0; i < 40; i++) poseGuest(obj, { t: i / 60, dt: 1 / 60, own: 0.4, look: 0, up: 0, clap: 0, drink, sit, table, floor: 0, yaw: 0 });
      obj.updateMatrixWorld(true);
      const say = (what, y) => `${what} is ${((y - table[0]) * 100).toFixed(1)} cm off the top of ${name}, turned ${turn}, drink ${drink}`;
      for (const side of ['L', 'R']) { const y = u['hand' + side].getWorldPosition(new THREE.Vector3()).y; assert.ok(y > table[0] + 0.03 && (drink || y < table[0] + 0.10), say('hand ' + side, y)); }
      if (mug) { const y = u.mug.localToWorld(new THREE.Vector3(0, 0, -0.055)).y; assert.ok(y > table[0] - 0.006 && (drink || y < table[0] + 0.012), say('the mug', y)); }
    }
  }
});

test('the cloak hangs on him on a lift, and in the middle of a wall', { skip }, async () => {
  // the shaft of a lift is shut to anybody on foot, so all of it is one solid
  const { Bounds } = await import('../bounds.js'), box = [{ x: 0, z: 0, hw: 3, hd: 5, rot: 0.6, lo: -10, hi: 90 }];
  for (const [aboard, speed] of [[true, 6], [true, -6], [true, 3.6], [false, 0]]) {
    const obj = A.makePlayer(), u = obj.userData, k = u.cloak;
    const game = Object.assign(Object.create(Bounds), { p: { x: 0.3, y: 20, z: -0.4 }, aboard: aboard ? {} : null, mode: 'delve', indoors: true, delveRoom: { userData: { indoors: true, rounds: [], bars: box } }, standAt: (x, z, y) => aboard ? 0 : y });
    let far = 0, top = -9;
    for (let i = 0; i < 240; i++) {
      game.p.y += speed / 60; obj.position.set(game.p.x, game.p.y, game.p.z);
      A.posePlayer(obj, { t: i / 60, dt: 1 / 60, speed: 0, phase: 0, yaw: 0, attack: 0, squash: 0, state: 'idle', vy: 0, ground: true, near: game.roundHisCloak() });
      for (let j = 39 * 3; j < k.at.length; j += 3) { far = Math.max(far, Math.hypot(k.at[j] - game.p.x, k.at[j + 2] - game.p.z)); if (j >= 117 * 3) top = Math.max(top, k.at[j + 1] - game.p.y); }
    }
    assert.ok(far < 1.1, `the cloak reaches ${far.toFixed(2)} m from him, ${aboard ? 'on a lift at ' + speed : 'inside a wall'}`);
    assert.ok(top < 1, `its hem is ${top.toFixed(2)} m up, ${aboard ? 'on a lift at ' + speed : 'inside a wall'}`);
  }
});

test('Timothy has his book in his hand', { skip }, async () => {
  const { giveBook, holdBook } = await import('../asylum.js'), obj = A.makePorter(3), u = obj.userData;
  giveBook(u); pose(obj); holdBook(u); obj.updateMatrixWorld(true);
  assert.ok(fromPalm(u, 'L') < 0.015, `${fromPalm(u, 'L').toFixed(3)} m from his palm`);
});
