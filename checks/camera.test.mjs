/* The camera in tight places: a wall behind him, an alley with a corner in it,
   and a thumb on the glass. `bounds.js` is asked with a room made of plain walls. */
import { test } from 'node:test';
import assert from 'node:assert/strict';

class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.set(x, y, z); }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  copy(v) { return this.set(v.x, v.y, v.z); }
  addScaledVector(v, k) { return this.set(this.x + v.x * k, this.y + v.y * k, this.z + v.z * k); }
  divideScalar(k) { return this.set(this.x / k, this.y / k, this.z / k); }
  length() { return Math.hypot(this.x, this.y, this.z); }
}
const any = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : any, apply: () => any, construct: () => any, set: () => true });
const THREE = { Vector3: any };
globalThis.window = { THREE: new Proxy(THREE, { get: (t, k) => t[k] || any }) }; globalThis.document = any;
await import('../props.js');              // what it draws with needs no real numbers; what is asked about here does
THREE.Vector3 = Vector3;
const { Bounds, lensFor } = await import('../bounds.js');
const { Hull } = await import('../solids.js');

/** Walls four metres high, each from (a, b) to (c, d) on the plan. */
const walls = list => new Hull(new Float32Array(list.flatMap(([a, b, c, d]) => [a, 0, b, c, 0, d, c, 4, d, a, 0, b, c, 4, d, a, 4, b])));
const DT = 1 / 60;
function stand(list, x, z, yaw) {
  const g = Object.assign(Object.create(Bounds), {
    mode: 'delve', indoors: {}, camera: { fov: 62, aspect: 896 / 414 },
    delveRoom: { userData: { indoors: true, hull: walls(list), lamps: [], sides: [], high: 99 } },
    p: { x, z, vx: 0, vz: 0 }, o: new Vector3(), v: new Vector3(),
    cam: { yaw, pitch: 0.17, dist: 6.8, want: 6.8, boom: 6.8, lift: 0, liftTo: 0, fresh: true },
  });
  g.step = (tip = 0) => {
    const { p, cam } = g;
    p.x += p.vx * DT; p.z += p.vz * DT; cam.pitch += tip; cam.tipped = tip;
    g.o.set(p.x, 1.68, p.z);
    const L = g.gatherForLens(p.x, p.z, 8.3);
    g.reachBack(L, g.o, g.v, 0, DT);
    assert.ok(!g.lensHits(L, g.o, g.v, cam.boom, cam.near), 'a wall is in the lens');
    assert.ok(g.sight(L, g.o, g.v, cam.boom) >= cam.boom, 'a wall is between them');
    return cam.boom;
  };
  g.looks = () => Math.asin(g.v.y);
  return g;
}

test('set down with his back to a wall, the camera is there already', () => {
  const g = stand([[-5, -1, 5, -1]], 0, 0, Math.PI), first = g.step(), up = g.looks();
  assert.ok(first > 1.5, `${first.toFixed(2)} m behind him`);
  for (let i = 0; i < 60; i++) g.step();
  assert.ok(Math.abs(g.cam.boom - first) < 0.3 && Math.abs(g.looks() - up) < 0.05, 'it had somewhere else to go');
});

test('going round the corner of an alley does not haul it in', () => {
  // two metres wide: north to south, and off to the east at the foot of it
  const g = stand([[-1, -12, -1, 8], [1, -12, 1, 6], [1, 6, 14, 6], [-1, 8, 14, 8]], 0, -2, Math.PI);
  let was = g.step(), worst = 0;
  const go = n => { for (let i = 0; i < n; i++) { const b = g.step(); worst = Math.max(worst, was - b); was = b; } };
  g.p.vz = 5; go(108); g.p.vz = 0; g.p.vx = 5; go(90);
  assert.ok(was < 6, 'the corner never came between them');
  assert.ok(worst < 1.2, `in by ${worst.toFixed(2)} m in one frame`);
});

test('the view stays where a thumb brought it down to', () => {
  const g = stand([[-5, -1, 5, -1]], 0, 0, Math.PI);
  for (let i = 0; i < 30; i++) g.step();
  for (let i = 0; i < 40; i++) g.step(-0.01);
  const left = g.looks();
  g.p.vz = 5; for (let i = 0; i < 90; i++) g.step();         // and away from the wall
  assert.ok(g.looks() > -0.05 && g.looks() > left - 0.3, `it swung from ${left.toFixed(2)} down to ${g.looks().toFixed(2)}`);
});

test('held upright a phone sees more from side to side, and on its side the same as ever', () => {
  const rad = Math.PI / 180, across = a => 2 * Math.atan(Math.tan(lensFor(62, a) * rad / 2) * a) / rad;
  for (const a of [1, 4 / 3, 896 / 414]) assert.ok(Math.abs(lensFor(62, a) - 62) < 1e-9, `${a} was changed`);
  assert.ok(across(414 / 896) > 42, `${across(414 / 896).toFixed(1)} degrees`);
  let was = 0;
  for (let a = 0.4; a < 2.2; a += 0.01) {
    assert.ok(lensFor(72, a) < 96, `${lensFor(72, a).toFixed(1)} top to bottom at ${a.toFixed(2)}`);
    assert.ok(across(a) > was, 'a wider picture shows less'); was = across(a);
  }
});

test('with a wall at his back, a thumb still brings the view down', () => {
  const g = stand([[-5, -1, 5, -1]], 0, 0, Math.PI);
  for (let i = 0; i < 30; i++) g.step();
  const from = g.looks();
  assert.ok(from > 0.5, 'the wall had not lifted it');
  for (let i = 0; i < 40; i++) g.step(-0.01);
  assert.ok(from - g.looks() > 0.36, `asked for 0.40, it moved ${(from - g.looks()).toFixed(2)}`);
  const held = g.looks();
  for (let i = 0; i < 60; i++) g.step();
  assert.ok(Math.abs(g.looks() - held) < 0.02, 'and it sprang back');
});
