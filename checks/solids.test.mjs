/* What a body or the camera cannot be inside. The fast answers here are
   checked against slow ones that are plainly right. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Hull, pushFromBox, pushFromRound } from '../solids.js';

let seed = 7;
const rnd = (a = 0, b = 1) => { seed = seed * 16807 % 2147483647; return a + (b - a) * seed / 2147483647; };
const soup = n => {
  const T = [];
  for (let i = 0; i < n; i++) {
    const x = rnd(-9, 9), y = rnd(0, 6), z = rnd(-9, 9);
    for (let k = 0; k < 3; k++) T.push(x + rnd(-2, 2), y + rnd(-2, 2), z + rnd(-2, 2));
  }
  return new Float32Array(T);
};
/* The nearest point of a triangle by looking at a lot of them. */
const nearest = (T, i, p) => {
  let best = Infinity;
  for (let a = 0; a <= 60; a++) for (let b = 0; a + b <= 60; b++) {
    const u = a / 60, v = b / 60, q = k => T[i + k] + (T[i + 3 + k] - T[i + k]) * u + (T[i + 6 + k] - T[i + k]) * v;
    best = Math.min(best, Math.hypot(q(0) - p[0], q(1) - p[1], q(2) - p[2]));
  }
  return best;
};

test('touch finds a triangle that is near, and only then', () => {
  const T = soup(40), h = new Hull(T);
  let yes = 0;
  for (let n = 0; n < 200; n++) {
    const p = [rnd(-10, 10), rnd(-1, 7), rnd(-10, 10)], r = 0.5;
    let d = Infinity;
    for (let i = 0; i < T.length; i += 9) d = Math.min(d, nearest(T, i, p));
    if (Math.abs(d - r) < 0.05) continue;            // too close for the slow way to call
    assert.equal(h.touch(...p, r), d < r, `${p} is ${d.toFixed(3)} away`);
    if (d < r) yes++;
  }
  assert.ok(yes > 10, 'hardly anything was near');
});

test('cast gives the same answer however the triangles are filed', () => {
  const T = soup(120), h = new Hull(T, 1), all = new Hull(T, 1000);
  let hits = 0;
  for (let n = 0; n < 400; n++) {
    const o = { x: rnd(-12, 12), y: rnd(0, 6), z: rnd(-12, 12) }, a = rnd(0, 6.283), e = rnd(-0.8, 0.8);
    const d = { x: Math.sin(a) * Math.cos(e), y: Math.sin(e), z: Math.cos(a) * Math.cos(e) };
    const got = h.cast(o, d, 14);
    assert.ok(Math.abs(got - all.cast(o, d, 14)) < 1e-6);
    if (got < 14) hits++;
  }
  assert.ok(hits > 50, `only ${hits} met anything`);
});

test('a wall is met where it stands', () => {
  const h = new Hull(new Float32Array([5, 0, -5, 5, 0, 5, 5, 4, 5, 5, 0, -5, 5, 4, 5, 5, 4, -5]));
  assert.ok(Math.abs(h.cast({ x: 0, y: 1, z: 0.3 }, { x: 1, y: 0, z: 0 }, 9) - 5) < 1e-6);
  assert.equal(h.cast({ x: 0, y: 6, z: 0.3 }, { x: 1, y: 0, z: 0 }, 9), 9);
  assert.equal(h.cast({ x: 0, y: 1, z: 0.3 }, { x: -1, y: 0, z: 0 }, 9), 9);
});

test('nobody is left inside a box, at any angle', () => {
  for (let n = 0; n < 2000; n++) {
    const b = { hw: rnd(0.1, 4), hd: rnd(0.1, 4), rot: rnd(-3.2, 3.2) }, r = rnd(0.1, 1), at = [rnd(-6, 6), rnd(-6, 6)];
    pushFromBox(b, 0, 0, r, at);
    const c = Math.cos(b.rot), s = Math.sin(b.rot), x = Math.abs(at[0] * c - at[1] * s), z = Math.abs(at[0] * s + at[1] * c);
    assert.ok(Math.hypot(Math.max(0, x - b.hw), Math.max(0, z - b.hd)) > r - 1e-6, `${r} m round, box turned ${b.rot.toFixed(2)}`);
    const was = [...at];
    pushFromBox(b, 0, 0, r - 1e-6, at);
    assert.deepEqual(at, was, 'pushed twice');
  }
});

test('nobody is left inside a round thing, even at its middle', () => {
  for (const p of [[0, 0], [0.2, -0.1], [0.9, 0]]) {
    const at = [...p];
    assert.ok(pushFromRound(0, 0, 1, at));
    assert.ok(Math.hypot(...at) > 1 - 1e-6);
  }
});
