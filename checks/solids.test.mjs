/* What a body or the camera cannot be inside. The fast answers here are
   checked against slow ones that are plainly right. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Hull, pushFromBox, pushFromRound, wayRound, nearestOn } from '../solids.js';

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

test('standing against a thing is not being in it', () => {
  for (let n = 0; n < 4000; n++) {
    const r = rnd(0.3, 3), at = [rnd(-1, 1) * r, rnd(-1, 1) * r];
    pushFromRound(0, 0, r, at);
    assert.equal(pushFromRound(0, 0, r, at), false, `pushed again at ${at}`);
    const b = { hw: rnd(0.1, 4), hd: rnd(0.1, 4), rot: rnd(-3.2, 3.2) }, q = [rnd(-4, 4), rnd(-4, 4)];
    pushFromBox(b, 0, 0, r, q);
    assert.equal(pushFromBox(b, 0, 0, r, q), false, `pushed again at ${q}`);
  }
});

/* Somebody holding a key down: a tenth of a metre at a time along +z, in a
   wood `rounds`, going round what he comes to. */
const walk = (rounds, boxes = [], wild = rounds.length) => {
  const at = [0, 0];
  let side = 0, least = Infinity;
  for (let i = 0; i < 400; i++) {
    const a = wayRound(at[0], at[1], 0.52, 0, 1, { rounds, boxes, wild, far: 4.6, near: 1.3, side });
    if (a) side = Math.sign(a);
    at[0] += Math.sin(a) * 0.1; at[1] += Math.cos(a) * 0.1;
    for (const q of rounds) { least = Math.min(least, Math.hypot(at[0] - q[0], at[1] - q[1]) - q[2]); pushFromRound(q[0], q[1], q[2] + 0.42, at); }
    for (const b of boxes) pushFromBox(b, b.x, b.z, 0.42, at);
  }
  return { at, least };
};

test('a tree met square is gone round without touching it', () => {
  for (const x of [0, 0.01, -0.3, 0.8]) for (const r of [0.3, 0.9, 2]) {
    const { at, least } = walk([[x, 8, r]]);
    assert.ok(at[1] > 36, `held up by a ${r} m trunk at ${x}: got ${at[1].toFixed(1)} m`);
    assert.ok(least > 0.41, `brushed it: ${least.toFixed(2)} m`);
  }
});

test('starting with his nose against it, he still gets past', () => {
  const { at } = walk([[0, 0.42 + 0.6, 0.6]]);
  assert.ok(at[1] > 34, `got ${at[1].toFixed(1)} m`);
});

test('two trees too close to pass between are one thing to go round', () => {
  const { at } = walk([[-0.6, 8, 0.4], [0.6, 8, 0.4]]);
  assert.ok(at[1] > 35, `got ${at[1].toFixed(1)} m`);
});

test('he gets through a wood', () => {
  for (let n = 0; n < 60; n++) {
    const wood = [];
    while (wood.length < 60) {
      const t = [rnd(-15, 15), rnd(3, 40), rnd(0.25, 0.8)];
      if (wood.every(q => Math.hypot(q[0] - t[0], q[1] - t[1]) > q[2] + t[2] + 1.1)) wood.push(t);
    }
    const { at } = walk(wood);
    assert.ok(at[1] > 28, `wood ${n}: got ${at[1].toFixed(1)} m of 40`);
  }
});

test('a wall met square is a wall, and one met at a slant is walked along', () => {
  const wall = rot => [{ x: 0, z: 8, hw: 30, hd: 0.5, rot }];
  assert.ok(walk([], wall(0)).at[1] < 7.2, 'he slid off along a wall he was facing');
  const from = Math.hypot(...walk([], wall(0.9)).at);
  assert.ok(from > 30, `only ${from.toFixed(1)} m along it`);
});

test('nothing in the way, nothing changed', () => {
  assert.equal(wayRound(0, 0, 0.52, 0, 1, { rounds: [[3, 5, 1], [0, -2, 1]], boxes: [], wild: 2, far: 5, near: 1.3, side: 0 }), 0);
});

test('a broken thing leaves the hull, its neighbours stay, and it can come back', () => {
  const box = { x: 3, z: -2, hw: 0.4, hd: 0.7, rot: 0.7, lo: 0, hi: 1 }, c = Math.cos(box.rot), s = Math.sin(box.rot);
  const P = (u, y, v) => [box.x + u * c + v * s, y, box.z - u * s + v * c];
  const T = [...P(-0.4, 0, -0.7), ...P(0.4, 1, 0.7), ...P(0.4, 0, 0.7),       // the crate
    ...P(-6, 0, -0.8), ...P(6, 0, -0.8), ...P(6, 5, -0.8)];                   // the wall behind it
  const h = new Hull(new Float32Array(T)), was = h.T.slice(), at = P(0.2, 0.5, 0.5);
  assert.ok(h.touch(...at, 0.3));
  const kept = h.remove([box]);
  assert.equal(kept.length, 1);
  assert.ok(!h.touch(...at, 0.3), 'still there');
  assert.ok(h.touch(...P(5, 2, -0.8), 0.2), 'took the wall with it');
  assert.equal(h.remove([box]).length, 0, 'broken twice');
  h.restore(kept);
  assert.deepEqual(h.T, was);
});

test('the nearest place on a box is on it, and nowhere nearer is', () => {
  for (let n = 0; n < 60; n++) {
    const b = { x: rnd(-3, 3), z: rnd(-3, 3), hw: rnd(0.2, 1.5), hd: rnd(0.2, 1.5), rot: rnd(0, 6.283) }, x = rnd(-6, 6), z = rnd(-6, 6);
    const q = nearestOn(b, x, z), c = Math.cos(b.rot), s = Math.sin(b.rot);
    let best = Infinity;
    for (let i = -20; i <= 20; i++) for (let k = -20; k <= 20; k++) {
      const u = i / 20 * b.hw, v = k / 20 * b.hd;
      best = Math.min(best, Math.hypot(b.x + u * c + v * s - x, b.z - u * s + v * c - z));
    }
    assert.ok(q.d <= best + 1e-9 && q.d > best - 0.12, `${q.d} against ${best}`);
  }
});
