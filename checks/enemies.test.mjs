/* The enemies, as the fight knows them and as they stand. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ready, THREE, A, surface } from './figures.mjs';

const skip = ready ? false : 'needs three: npm --prefix standalone ci';
const fight = readFileSync(new URL('../fight.js', import.meta.url), 'utf8');
const known = [...fight.slice(fight.indexOf('const ENEMY_STATS'), fight.indexOf('export const Fight')).matchAll(/^ {2}(\w+): \{ hp/gm)].map(m => m[1]);

test('everything that fights has a body, and every body a fight in it', { skip }, async () => {
  const { girthOf } = await import('../bounds.js'), { LIKENESS } = await import('../sympathy.js');
  assert.deepEqual(known.slice().sort(), Object.keys(A.ENEMY_BUILDERS).sort());
  for (const type of Object.keys(LIKENESS)) assert.ok(known.includes(type), `${type} can be bound and is not there`);
  for (const type of known) for (const [, r] of girthOf({ type })) assert.ok(r > 0.2 && r < 1);
});

const turn = (obj, { speed = 0, alert = false, attack = 0, n = 60 }, each = () => {}) => {
  for (let i = 0; i < n; i++) {
    A.poseEnemy(obj, { t: i / 60, dt: 1 / 60, speed, phase: 0, yaw: 0, alert, attack: attack ? i / n : 0, fwd: 1, side: 0, hurt: 0 });
    each(i / n);
  }
};

test('a wolf keeps its feet on the ground at every pace', { skip }, () => {
  for (const speed of [0, 0.6, 1.4, 2.5, 3.4, 4.6]) for (const alert of [false, true]) {
    const obj = A.makeWolf(), low = []; let i = 0;
    turn(obj, { speed, alert, n: 90 }, () => {
      if (i++ < 40 || i % 5) return;
      let y = Infinity; const { P } = surface(obj);
      for (let k = 1; k < P.length; k += 3) y = Math.min(y, P[k]);
      low.push(y);
    });
    assert.ok(Math.min(...low) > -0.035, `at ${speed} m/s a paw is ${(-Math.min(...low) * 100).toFixed(1)} cm into the ground`);
    assert.ok(Math.min(...low) < 0.03, `at ${speed} m/s it never touches the ground: ${(Math.min(...low) * 100).toFixed(1)} cm`);
  }
});

test('a crossbow is level and pointed ahead when it goes off, with both hands to it', { skip }, () => {
  const obj = A.makeDeserter(), u = obj.userData;
  turn(obj, { alert: true });
  let seen = 0;
  turn(obj, { alert: true, attack: 1, n: 111 }, k => {
    if (k < 0.55 || k > 0.62) return;
    obj.updateMatrixWorld(true); seen++;
    const way = new THREE.Vector3(0, 1, 0).transformDirection(u.cross.matrixWorld), top = new THREE.Vector3(0, 0, 1).transformDirection(u.cross.matrixWorld);
    assert.ok(way.z > 0.97, `it points ${way.toArray().map(q => q.toFixed(2))}`);
    assert.ok(top.y > 0.9, 'it is on its side');
    assert.ok(u.cross.userData.bolt.visible, 'there is nothing in it');
    const left = u.cross.worldToLocal(u.handL.getWorldPosition(new THREE.Vector3()));
    assert.ok(Math.hypot(left.x, left.z) < 0.13, `his other hand is ${Math.hypot(left.x, left.z).toFixed(2)} m off the stock`);
  });
  assert.ok(seen > 5);
  assert.equal(u.cross.userData.bolt.visible, false);
});

test('no part of the crossbow is inside him, whatever he is doing', { skip }, () => {
  const at = new THREE.Vector3(), ends = [];
  for (let y = -0.21; y <= 0.43; y += 0.04) for (const [x, z] of [[0, y < -0.12 ? 0.045 : 0.03], [0, y < -0.12 ? -0.045 : -0.03], [0.023, 0], [-0.023, 0]]) if (Math.abs(y) > 0.07) ends.push([x, y, z]);     // but for the grip, which is in his fist
  for (let t = -1; t <= 1; t += 0.2) ends.push([t * 0.30, 0.40 - t * t * 0.10, 0.022]);
  const inside = (obj, what) => {
    const { P, T } = surface(obj), u = obj.userData, his = T.map((q, i) => i).filter(i => !['held', 'hand'].includes(T[i][0]));
    for (const e of ends) {
      const { x, y, z } = u.cross.localToWorld(at.set(...e)); let turns = 0;
      if (at.distanceTo(u.palm.clone().setX(-u.palm.x).applyMatrix4(u.handL.matrixWorld)) < 0.10) continue;      // nor what the other hand has hold of
      for (const i of his) {
        const [ax, ay, az, bx, by, bz, cx, cy, cz] = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(c => P[i * 9 + c] - [x, y, z][c % 3]), a = Math.hypot(ax, ay, az), b = Math.hypot(bx, by, bz), c = Math.hypot(cx, cy, cz);
        turns += Math.atan2(ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx), a * b * c + (ax * bx + ay * by + az * bz) * c + (bx * cx + by * cy + bz * cz) * a + (cx * ax + cy * ay + cz * az) * b) / (2 * Math.PI);
      }
      assert.ok(Math.abs(turns) < 0.6, `${what}: ${e.map(q => q.toFixed(2))} on it is inside him`);
    }
  };
  for (const [what, how] of [['standing', {}], ['walking', { speed: 1.4 }], ['ready', { alert: true }], ['running at him', { alert: true, speed: 3.4 }]]) { const obj = A.makeDeserter(); turn(obj, { n: 90, ...how }); inside(obj, what); }
  for (const k of [0.08, 0.2, 0.32, 0.4, 0.55, 0.64, 0.8]) { const obj = A.makeDeserter(); turn(obj, { alert: true }); for (let i = 1; i <= 40; i++) A.poseEnemy(obj, { t: 1 + i / 60, dt: 1 / 60, speed: 0, phase: 0, yaw: 0, alert: true, attack: k * i / 40, fwd: 1, side: 0, hurt: 0 }); inside(obj, `${k} of the way through a shot`); }
});

test('a bolt flies at him, point first', { skip }, async () => {
  const { Fight } = await import('../fight.js'), scene = new THREE.Scene();
  for (const [x, z] of [[0, 9], [-8, 3], [4, -11]]) {
    const game = { p: { x, y: 0, z }, projectiles: [], audio: { sfx() {} } };
    Fight.enemyShoot.call(game, { type: 'deserter', x: 1, y: 0, z: -5, scene, dmg: 9, stats: { height: 1.8 } });
    const [{ v, obj }] = game.projectiles, way = new THREE.Vector3(x, 1.1, z).sub(obj.position).normalize();
    assert.ok(Math.abs(v.length() - 60) < 1e-6 && v.clone().normalize().dot(way) > 0.999, 'it does not go at him');
    obj.updateMatrixWorld(true);
    assert.ok(new THREE.Vector3(0, 0, 1).transformDirection(obj.matrixWorld).dot(way) > 0.999, 'it flies sideways');
  }
});
