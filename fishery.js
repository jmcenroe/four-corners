/* ============================================================
   THE FISHERY — the inside of the Artificery

   One shop as big as the inside of a granary: two dozen work tables, a fire
   pit in the middle, forges down the west side, kilns and a glass furnace at
   the back, fume hoods down the east side, and Master Kilvin's office in the
   corner. Fifty lamps hang among the rafters, all of them lit, and an iron
   stair goes up to walkways between them.

   What the book says of it and what is ours is in LORE.md. This file is the
   room and nothing that moves; who works in it is in `artificers.js`.

   The door is at +z, which is north, so east is on the left as he comes in.
   ============================================================ */

import { L, STEP_IN } from './masonry.js';
import { kit, finish } from './rooms.js';

const THREE = window.THREE;
const PI = Math.PI, TAU = PI * 2;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const W = 16, D = 12, EAVE = 9.4, RIDGE = 14, WALK = 7.6;
const OAK = 0x8a6a4c, DARK = 0x54402f, IRON = 0x3e4044, STEEL = 0x8a9096, BRASS = 0xb99a55, BRICK = 0x9a6452, STONE = 0x9c958a;
const roofAt = z => RIDGE - (RIDGE - EAVE) * Math.abs(z) / D;

/* The walkways, as [x0, x1, z0, z1]. They meet edge to edge and never lap, and
   the rails are worked out from that: a rail goes wherever there is no floor
   on the other side of it. */
export const WALKS = [[13.7, 14.05, 10.65, 11.85], [14.05, 15.15, 0.65, 11.85], [-11.9, 14.05, 0.65, 1.75], [-13, -11.9, -5.15, 1.75], [-11.9, 7.7, -5.15, -4.05], [7.7, 8.8, -5.15, 0.65]];
const STAIR = { x: 3.8, z: 11.25, len: 9.9, hw: 0.5, steps: 40 };
const TRUSSES = [-12, -6, 0, 6, 12];
const COLS = [-10.6, -7.1, -3.6, 3.6, 7.1], ROWS = [6.6, 3.4, 0.2, -3, -6.2];
export const TABLES = COLS.flatMap((x, i) => ROWS.map((z, j) => ({ x, z, i, j })));
export const DRAINS = [-8.85, -5.35, 5.35, 8.9].flatMap(x => [8.4, 5.0, 1.8, -1.4, -4.6, -8.2].map(z => [x, z]));
export const WELL = [0, -1.2, 1.42];
export const TANKS = [[-13.1, -7.2], [0, -7.0], [8.75, -9.0], [11.0, 7.6]];

/** How far the floor has gone down here, toward the nearest drain. */
const dip = (x, z) => {
  let d = 9;
  for (const [a, b] of DRAINS) d = Math.min(d, Math.hypot(x - a, z - b));
  const q = 1 - Math.min(1, d / 1.7);
  return 0.055 * q * q * (3 - 2 * q);
};

/* ------------------------------------------------------------
   Glass, what burns in it, and the light round it

   One sphere, one flame and one card, each drawn as many times as there are
   lamps. A place is `spot` (x, y, z, radius); `lamp` is colour and strength;
   `odd` is its own number and how much it wavers.
   ------------------------------------------------------------ */
const CLOCK = { value: 0 };
export const tickLamps = t => { CLOCK.value = t; };
const HEAD = `attribute vec4 spot; attribute vec4 lamp; attribute vec2 odd; uniform float uTime; varying vec4 vLamp;
  float beat() { float t = uTime + odd.x * 17.0; return 1.0 + odd.y * (0.12 * sin(t * 9.1 + 2.2 * sin(t * 2.3)) + 0.10 * sin(t * 17.0) + 0.12 * sin(t * 1.9)); }`;
let MATS = null;
const materials = () => MATS || (MATS = Object.fromEntries(Object.entries({
  glass: [`${HEAD} varying vec3 vN, vV;
    void main() {
      vLamp = vec4(lamp.rgb, lamp.a * beat());
      vec4 p = viewMatrix * vec4(position * spot.w + spot.xyz, 1.0);
      vN = (viewMatrix * vec4(normal, 0.0)).xyz; vV = -p.xyz; gl_Position = projectionMatrix * p;
    }`, `varying vec4 vLamp; varying vec3 vN, vV;
    void main() {
      vec3 n = normalize(vN), v = normalize(vV);
      float f = 1.0 - abs(dot(n, v)), rim = pow(f, 2.4), heart = pow(1.0 - f, 1.6);
      float shine = pow(max(dot(n, normalize(vec3(-0.45, 0.70, 0.55))), 0.0), 70.0);
      vec3 c = vLamp.rgb * vLamp.a * (0.34 * heart + 0.42 * rim) + vec3(0.42, 0.47, 0.50) * rim * 0.6 + vec3(0.8) * shine;
      gl_FragColor = vec4(c, 0.10 + rim * 0.45);
    }`, { blendDst: THREE.OneMinusSrcAlphaFactor }],
  flame: [`${HEAD}
    void main() {
      float t = uTime + odd.x * 17.0; vec3 p = position * spot.w; float up = max(position.y, 0.0);
      p.y *= 1.0 + odd.y * 0.28 * sin(t * 11.0 + sin(t * 3.0)); p.x += spot.w * odd.y * 0.30 * up * sin(t * 7.0); p.z += spot.w * odd.y * 0.24 * up * sin(t * 5.3 + 1.0);
      vLamp = vec4(mix(lamp.rgb, vec3(1.0), 0.45 - 0.25 * up), 1.0);
      vec4 seen = viewMatrix * vec4(p + spot.xyz, 1.0);
      // the lens can come nearer to a flame than anybody stands
      gl_Position = projectionMatrix * mix(viewMatrix * vec4(spot.xyz, 1.0), seen, smoothstep(0.30, 0.9, -seen.z));
    }`, 'varying vec4 vLamp; void main() { gl_FragColor = vec4(vLamp.rgb * 1.25, 1.0); }', { transparent: false, depthWrite: true, blending: THREE.NormalBlending }],
  halo: [`${HEAD} varying vec2 vP;
    void main() {
      vP = position.xy; vLamp = vec4(lamp.rgb, lamp.a * beat());
      vec4 p = viewMatrix * vec4(spot.xyz, 1.0); p.xy += position.xy * spot.w; gl_Position = projectionMatrix * p;
    }`, 'varying vec4 vLamp; varying vec2 vP; void main() { float r = max(0.0, 1.0 - length(vP)); gl_FragColor = vec4(vLamp.rgb * vLamp.a * 0.55 * r * r * r, 0.0); }', { blendDst: THREE.OneFactor }],
}).map(([name, [vertexShader, fragmentShader, o]]) => [name, new THREE.ShaderMaterial({
  vertexShader, fragmentShader, uniforms: { uTime: CLOCK }, transparent: true, depthWrite: false, fog: false,
  blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, ...o })])));

/** `list` is [x, y, z, radius, colour, strength, own number, waver]. */
function many(name, base, list, order) {
  const g = new THREE.InstancedBufferGeometry(), c = new THREE.Color();
  g.setIndex(base.index); g.setAttribute('position', base.attributes.position); if (name === 'glass') g.setAttribute('normal', base.attributes.normal);
  const put = (key, n, of) => g.setAttribute(key, new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(of)), n));
  put('spot', 4, q => q.slice(0, 4)); put('lamp', 4, q => { c.setHex(q[4]); return [c.r, c.g, c.b, q[5]]; }); put('odd', 2, q => [q[6], q[7]]);
  g.instanceCount = list.length;
  const mesh = new THREE.Mesh(g, materials()[name]);
  mesh.frustumCulled = false; mesh.renderOrder = order; mesh.userData.noOutline = true;
  return mesh;
}
function lightThem(g, glass) {
  const lit = glass.filter(q => q[5] > 0.2 && !q[8]);
  g.add(many('glass', new THREE.SphereGeometry(1, 16, 12), glass, 4));
  g.add(many('flame', new THREE.SphereGeometry(1, 7, 6).scale(0.8, 1.7, 0.8), lit.filter(q => !q[9]).map(q => [q[0], q[1] - q[3] * 0.12, q[2], q[3] * 0.24, ...q.slice(4, 8)]), 3));
  g.add(many('halo', new THREE.PlaneGeometry(2, 2), lit.map(q => [q[0], q[1], q[2], q[3] * 4.2 + 0.15, ...q.slice(4, 8)]), 5));
}

/* ------------------------------------------------------------
   The lamps with something to be said for them
   ------------------------------------------------------------ */
/* Where along the row over the middle of the shop, from the stair's end. */
export const NOTED = [
  { at: 16, r: 0.12, tint: 0xf4f8ff, power: 1.25, still: true, name: 'A STILL WHITE FLAME', text: 'A wick on a silver wire, with a white flame that does not move at all. A tag hangs from the chain. It says SEVENTY DAYS, in Kilvin\'s hand, and under that: NOT YET.' },
  { at: 13, r: 0.11, tint: 0x4a90ff, power: 1.2, name: 'ONE OF A PAIR: THE BLUE', text: 'This lamp and the one next to it were blown from the same gather of glass. This one burns blue and gives no heat.' },
  { at: 12, r: 0.11, tint: 0xff6a1c, power: 1.2, name: 'ONE OF A PAIR: THE ORANGE', text: 'The twin of the blue one. It burns the orange of iron just out of the forge, and it is too hot to touch.' },
  { at: 9, r: 0.16, tint: 0x9aa0a6, power: 0.5, smoke: true, name: 'SMOKE', text: 'There is no flame in it. Grey smoke rolls round and round inside the glass, and now and then something flickers in the smoke.' },
  { at: 6, r: 0.10, tint: 0xff3418, power: 1.15, name: 'AN ANGRY RED FLAME', text: 'A piece of black coal and a piece of white chalk are clamped together, and the flame burns where they touch. It looks angry about it.' },
  { at: 3, r: 0.12, tint: 0xa8d8a0, power: 0.9, name: 'GREEN WAX', text: 'A knob of greenish wax with a flame the same colour. It smells of a pond. Nobody has written down how long it has burned.' },
  { at: 0, r: 0.17, tint: 0xffc070, power: 1.0, name: 'OIL AND A WICK', text: 'Good lamp oil and a cotton wick. It is here so that all the others have something to be better than.' },
];
const WARM = [0xffc070, 0xffb050, 0xffd890, 0xffe8b8, 0xffa850];

function hangLamps(k, glass) {
  const { m, rnd } = k, lamps = [];
  const hang = (x, y, z, r, tint, power, o = {}) => {
    const top = roofAt(z) - 0.1;
    m.as('fine', () => { m.box(x, (y + r + top) / 2, z, 0.014, top - y - r, 0.014, L.IRON, IRON, { skip: 'ud' }); m.turned(x, y + r * 0.90, z, [[r * 0.40, 0], [r * 0.34, r * 0.28], [0.012, r * 0.42]], 7, L.IRON, BRASS); });
    glass.push([x, y, z, r, tint, power, rnd(), o.still ? 0 : 1, false, !!o.smoke]);
    lamps.push({ x, y, z, r, tint, name: o.name, text: o.text });
  };
  // the row, at the height of a face for anybody on either walkway
  for (let i = 0; i < 17; i++) {
    const q = NOTED.find(n => n.at === i), x = 6.9 - i * 1.12;
    if (q) hang(x, 9.05, -1.75, q.r, q.tint, q.power, q);
    else hang(x, 8.7 + rnd() * 0.8, -1.75 + (rnd() - 0.5) * 0.5, 0.075 + rnd() * 0.09, k.pick(WARM), 0.8 + rnd() * 0.3);
  }
  // and the rest wherever there was a beam to hang one from
  const nearWalk = (x, z) => WALKS.some(([a, b, c, d]) => Math.hypot(Math.max(a - x, 0, x - b), Math.max(c - z, 0, z - d)) < 0.75);
  for (let go = 0; lamps.length < 50 && go < 4000; go++) {
    const x = (rnd() * 2 - 1) * 14.6, z = (rnd() * 2 - 1) * 10.4, y = lerp(8.0, Math.max(8.3, roofAt(z) - 0.9), rnd());
    if (nearWalk(x, z) || TRUSSES.some(t => Math.abs(t - x) < 0.4) || (x > 3 && z > 9.8) || lamps.some(q => Math.hypot(q.x - x, q.z - z) < 1.15)) continue;
    hang(x, y, z, 0.08 + rnd() * 0.11, k.pick(WARM), 0.8 + rnd() * 0.3);
  }
  return lamps;
}

/* ------------------------------------------------------------
   What lies about on the tables
   ------------------------------------------------------------ */
function strew(k, glass, w, d, n) {
  const { m, rnd, pick } = k, T = 0.9;
  const world = (x, y, z) => [m.o[0] + x * m.c + z * m.s, m.o[1] + y, m.o[2] - x * m.s + z * m.c];
  const things = [
    () => { m.box(0, T + 0.02, 0, 0.30, 0.028, 0.03, L.BEAM, 0x9a7448); m.box(0.14, T + 0.03, 0, 0.05, 0.05, 0.13, L.IRON, STEEL); },                                  // a hammer
    () => { for (let i = 0; i < 4; i++) { m.box(0, T + 0.012, i * 0.05 - 0.08, 0.13, 0.014, 0.014, L.IRON, STEEL); m.box(0.10, T + 0.015, i * 0.05 - 0.08, 0.09, 0.026, 0.026, L.BEAM, pick([0x9a7448, 0x6a3c28])); } },       // chisels in a row
    () => { m.turned(0, T, 0, [[0.075, 0], [0.075, 0.012], [0.03, 0.014], [0.03, 0.10], [0.075, 0.102], [0.075, 0.115]], 10, L.PLANK, OAK, { lid: L.PLANK }); m.turned(0, T + 0.018, 0, [[0.052, 0], [0.056, 0.04], [0.052, 0.08]], 10, L.IRON, 0xc8783c); },        // copper wire
    () => { m.box(0, T + 0.09, 0, 0.24, 0.18, 0.17, L.FLAG, 0x4a4a50, { yaw: 0.3 }); },                                                                                // basalt
    () => { m.turned(0, T, 0, [[0.11, 0], [0.11, 0.03], [0.07, 0.04]], 12, L.IRON, BRASS); glass.push([...world(0, T + 0.10, 0), 0.10, 0xbfd8e0, 0.12, rnd(), 0, true]); },         // a globe half cut
    () => { m.turned(0, T, 0, [[0.055, 0], [0.06, 0.05], [0.045, 0.14], [0.058, 0.16], [0.058, 0.18]], 10, L.IRON, STEEL, { lid: L.IRON, lidTint: 0x2a2c30 }); m.box(0.065, T + 0.08, 0, 0.02, 0.05, 0.02, L.IRON, BRASS); },     // a hand lamp with its shutter down
    () => { for (let i = 0; i < 3; i++) m.turned(i * 0.075 - 0.07, T, (i & 1) * 0.05, [[0.028, 0], [0.030, 0.07], [0.012, 0.095], [0.014, 0.12]], 7, L.PLASTER, pick([0x6a8a6a, 0x9a7a3a, 0x7a4a4a, 0x8aa0a8, 0x4a5a7a]), { lid: L.PLANK }); },         // reagents
    () => { m.box(0, T + 0.004, 0, 0.30, 0.006, 0.22, L.PLASTER, 0xe8dcc0, { yaw: rnd() - 0.5 }); m.box(0.03, T + 0.010, 0.02, 0.28, 0.006, 0.2, L.PLASTER, 0xdccfae, { yaw: rnd() }); },                            // drawings
    () => { m.turned(0, T, 0, [[0.09, 0], [0.09, 0.022], [0.024, 0.023], [0.024, 0.05]], 12, L.IRON, BRASS, { lid: L.IRON }); m.turned(0.13, T, 0.03, [[0.055, 0], [0.055, 0.02]], 10, L.IRON, STEEL, { lid: L.IRON }); },                    // cogs
    () => { m.box(0, T + 0.07, 0, 0.15, 0.14, 0.11, L.IRON, IRON); m.box(0, T + 0.17, 0.05, 0.16, 0.07, 0.03, L.IRON, STEEL); m.box(0, T + 0.17, -0.02, 0.16, 0.07, 0.03, L.IRON, STEEL); m.box(0, T + 0.12, 0.15, 0.02, 0.02, 0.16, L.IRON, STEEL); },                  // a vice
    () => { m.box(0, T + 0.05, 0, 0.26, 0.10, 0.18, L.PLANK, 0x9a7850, { yaw: 0.2 }); m.box(0, T + 0.115, 0, 0.12, 0.03, 0.03, L.BEAM, DARK, { yaw: 0.2 }); },                                                  // somebody's box
    () => { m.turned(0, T, 0, [[0.10, 0], [0.13, 0.06], [0.12, 0.062], [0.09, 0.02]], 12, L.IRON, 0xc8783c, { lid: L.IRON, lidTint: 0x6a7a5a }); },                                                             // a bowl of something green
  ];
  let last = -1;
  m.as('fine', () => { for (let i = 0; i < n; i++) {
    let q = (rnd() * things.length) | 0; if (q === last) q = (q + 1) % things.length; last = q;
    m.at((i + 0.5 - n / 2) * (w - 0.2) / n + (rnd() - 0.5) * 0.08, 0, (rnd() - 0.5) * (d - 0.40), (rnd() - 0.5) * 1.6, things[q]);
  } });
}
/* Thick timbers and a thicker top, or a slab of stone where there is heat. */
function bench(k, x, z, w, d, stone, yaw = 0) {
  const { m } = k, tint = k.pick([0x8a6a4c, 0x7c5f45, 0x94744f]);
  m.at(x, 0, z, yaw, () => {
    m.box(0, 0.83, 0, w, 0.14, d, stone ? L.FLAG : L.PLANK, stone ? 0x9a968e : tint);
    m.as('trim', () => {
      for (const q of [-1, 1]) for (const e of [-1, 1]) m.box(q * (w / 2 - 0.16), 0.35, e * (d / 2 - 0.14), 0.15, 0.82, 0.15, L.BEAM, DARK, { skip: 'ud' });
      m.box(0, 0.24, 0, w - 0.3, 0.05, d - 0.3, L.PLANK, 0x6a523c);
      for (const e of [-1, 1]) m.box(0, 0.68, e * (d / 2 - 0.14), w - 0.4, 0.14, 0.08, L.BEAM, DARK, { skip: 'lr' });
    });
  });
  k.solid(x, z, w / 2, d / 2, yaw, 0, 0.95);
}

/** A hood against a wall: three sides that narrow as they go up, seen from
    inside as well as out. */
function funnel(m, x, z, y0, w0, d0, y1, w1, d1, lay, tint) {
  const C = (y, w, d, i, j) => [x + i * w / 2, y, z + (j > 0 ? d : 0)];
  const lo = [C(y0, w0, d0, -1, 1), C(y0, w0, d0, 1, 1), C(y0, w0, d0, 1, -1), C(y0, w0, d0, -1, -1)], hi = [C(y1, w1, d1, -1, 1), C(y1, w1, d1, 1, 1), C(y1, w1, d1, 1, -1), C(y1, w1, d1, -1, -1)];
  for (let i = 0; i < 3; i++) { const a = [0, 1, 3][i], b = [1, 2, 0][i]; m.quad(lo[a], lo[b], hi[b], hi[a], lay, tint, { sh: [1, 1, 0.75, 0.75] }); m.quad(lo[b], lo[a], hi[a], hi[b], lay, 0x3a302a, { sh: [0.7, 0.7, 0.3, 0.3] }); }
}

/* ------------------------------------------------------------
   The room
   ------------------------------------------------------------ */
export function makeFishery(seed = 5) {
  const k = kit(seed), { m, rnd } = k, glass = [], jobs = [], looks = [];
  /* Work on a wall, standing in the room and looking at it: +z is toward you. */
  const on = (side, u, fn) => side === 'north' ? m.at(u, 0, D, PI, fn) : side === 'south' ? m.at(u, 0, -D, 0, fn) : side === 'east' ? m.at(-W, 0, u, PI / 2, fn) : m.at(W, 0, u, -PI / 2, fn);
  const world = (x, y, z) => [m.o[0] + x * m.c + z * m.s, m.o[1] + y, m.o[2] - x * m.s + z * m.c];
  const box = (x, z, hw, hd, hi, yaw = 0) => { const [a, , b] = world(x, 0, z); k.solid(a, b, hw, hd, Math.atan2(m.s, m.c) + yaw, 0, hi); };
  /* Solid, and with no shadow under it, for there is no floor there to take one. */
  const aloft = (x, z, hw, hd, rot, lo, hi) => { k.solid(x, z, hw, hd, rot, lo, hi); k.bars[k.bars.length - 1].bare = true; };
  const job = (what, x, z, yaw, o = {}) => { const [a, , b] = world(x, 0, z); jobs.push({ job: what, x: a, z: b, yaw: Math.atan2(m.s, m.c) + yaw, ...o }); };

  /* ---------------- walls, floor and roof ---------------- */
  const shell = (len, y0, y1, lay, tint, sh) => k.wall([-len, y0, 0], [len, y0, 0], [len, y1, 0], [-len, y1, 0], lay, tint, { sh });
  for (const [side, len] of [['south', W], ['east', D], ['west', D]]) on(side, 0, () => {
    shell(len, -0.1, 1.5, L.ASHLAR, 0x9c958a, [0.55, 0.55, 0.85, 0.85]); shell(len, 1.5, EAVE, L.RUBBLE, STONE, [0.85, 0.85, 0.6, 0.6]);
    m.as('trim', () => m.box(0, 1.5, 0.04, len * 2, 0.14, 0.12, L.ASHLAR, 0xa8a196, { skip: 'blr' }));
    if (side !== 'south') k.wall([-D, EAVE, 0], [D, EAVE, 0], [0, RIDGE, 0], [0, RIDGE, 0], L.RUBBLE, STONE, { sh: [0.6, 0.6, 0.4, 0.4] });
  });
  // the wall with the door in it, in three pieces round the opening
  const GW = 2.1, GH = 3.6;
  on('north', 0, () => {
    for (const q of [-1, 1]) {
      const a = q < 0 ? -W : GW, b = q < 0 ? -GW : W;
      k.wall([a, -0.1, 0], [b, -0.1, 0], [b, 1.5, 0], [a, 1.5, 0], L.ASHLAR, 0x9c958a, { sh: [0.55, 0.55, 0.85, 0.85] });
      k.wall([a, 1.5, 0], [b, 1.5, 0], [b, EAVE, 0], [a, EAVE, 0], L.RUBBLE, STONE, { sh: [0.85, 0.85, 0.6, 0.6] });
      m.quad(...(q < 0 ? [[-GW, 0, -0.5], [-GW, 0, 0], [-GW, GH, 0], [-GW, GH, -0.5]] : [[GW, 0, 0], [GW, 0, -0.5], [GW, GH, -0.5], [GW, GH, 0]]), L.ASHLAR, 0xa8a196, { sh: 0.8 });
      m.as('trim', () => { m.box(q * (GW + 0.2), GH / 2, 0.06, 0.4, GH, 0.16, L.ASHLAR, 0xa8a196, { skip: 'b' }); });
    }
    k.wall([-GW, GH, 0], [GW, GH, 0], [GW, EAVE, 0], [-GW, EAVE, 0], L.RUBBLE, STONE, { sh: [0.8, 0.8, 0.6, 0.6] });
    m.quad([-GW, GH, 0], [-GW, GH, -0.5], [GW, GH, -0.5], [GW, GH, 0], L.ASHLAR, 0xa8a196, { sh: 0.5 });
    m.quad([-GW, 0, 0], [GW, 0, 0], [GW, 0, -0.5], [-GW, 0, -0.5], L.FLAG, 0xa09a90);
    k.mind([-GW, 0, -0.3], [GW, 0, -0.3], [GW, GH, -0.3], [-GW, GH, -0.3]);
    m.as('trim', () => m.box(0, GH + 0.2, 0.08, GW * 2 + 1.0, 0.42, 0.24, L.ASHLAR, 0xa8a196, { skip: 'b' }));
    // the day outside, for the doors stand open
    k.panes.push([world(-GW, 0, -0.5), world(GW, 0, -0.5), world(GW, GH, -0.5), world(-GW, GH, -0.5)]);
  });
  const P = 0.8, nx = W * 2 / P, nz = D * 2 / P;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = i * P - W, z = j * P - D, c = [[x, z + P], [x + P, z + P], [x + P, z], [x, z]].map(([a, b]) => [a, -dip(a, b), b]);
    m.quad(...c, L.FLAG, 0x857f76, { u0: x, v0: -z - P, sh: c.map(p => 0.94 + p[1] * 7 - 0.3 * Math.pow(Math.max(Math.abs(p[0]) / W, Math.abs(p[2]) / D), 8)) });
  }
  m.as('fine', () => { for (const [x, z] of DRAINS) { const y = -0.055; m.turned(x, y - 0.004, z, [[0.24, 0], [0.24, 0.018], [0.19, 0.018]], 12, L.IRON, IRON, { lid: L.IRON, lidTint: 0x101012 }); for (let i = -2; i <= 2; i++) m.box(x + i * 0.075, y + 0.02, z, 0.024, 0.016, 0.40 - Math.abs(i) * 0.05, L.IRON, 0x5a5c60, { skip: 'd' }); } });
  for (const q of [-1, 1]) {
    const a = [q * -W, EAVE, q * D], b = [q * W, EAVE, q * D];
    k.wall(b, a, [q * -W, RIDGE, 0], [q * W, RIDGE, 0], L.PLANK, 0x7a604a, { sh: [0.62, 0.62, 0.42, 0.42] });
  }
  m.as('trim', () => {
    for (const z of [-9, -6, -3, 0, 3, 6, 9]) m.box(0, roofAt(z) - (z ? 0.12 : 0.22), z, W * 2, 0.2, 0.18, L.BEAM, DARK, { skip: 'ulr' });
    const run = Math.hypot(D, RIDGE - EAVE), lean = Math.atan2(RIDGE - EAVE, D);
    for (const x of TRUSSES) {
      const near = x === 12 ? 9.6 : D;                   // the last one stops short of the stair, on a post of its own
      m.box(x, WALK - 0.24, (near - D) / 2, 0.30, 0.34, D + near, L.BEAM, DARK, { skip: 'fb' });
      for (const q of [-1, 1]) {
        m.box(x, (EAVE + RIDGE) / 2 - 0.34, q * D / 2, 0.24, 0.30, run, L.BEAM, DARK, { tip: q * lean, skip: 'fb' });
        m.box(x, (WALK + roofAt(3.0)) / 2 - 0.15, q * 3.0, 0.20, roofAt(3.0) - WALK - 0.2, 0.20, L.BEAM, DARK, { skip: 'ud' });
        aloft(x, q * 3.0, 0.11, 0.11, 0, WALK - 0.2, 12);
        if (!(x === 12 && q > 0)) { const low = x ? 3.6 : 4.2; m.box(x, (low + 7.3) / 2, q * (D - 0.14), 0.32, 7.3 - low, 0.28, L.BEAM, DARK, { skip: 'ud' }); m.box(x, low - 0.14, q * (D - 0.16), 0.46, 0.30, 0.34, L.ASHLAR, 0xa8a196, { skip: 'u' }); m.box(x, 6.4, q * (D - 0.95), 0.20, 2.2, 0.20, L.BEAM, DARK, { tip: -q * 0.72, skip: 'ud' }); }
      }
      m.box(x, roofAt(3) - 0.42, 0, 0.18, 0.22, 6, L.BEAM, DARK, { skip: 'fb' });
    }
    m.box(12, WALK / 2 - 0.2, 9.6, 0.30, WALK - 0.4, 0.30, L.BEAM, DARK, { skip: 'ud' });
  });
  k.solid(12, 9.6, 0.16, 0.16, 0, 0, WALK);
  for (const [side, at] of [['north', [-9, -3, 9, 3]], ['south', [-9, -3, 3, 9]], ['east', [-6.5, -1, 4.5, 9]], ['west', [-9, 0, 9]]]) for (const u of at) on(side, u, () => k.window(0, side === 'north' && Math.abs(u) < 4 ? 5.2 : 4.4, 1.7, 2.3, 0x6a5440));

  /* ---------------- the stair and the walkways ---------------- */
  const S = STAIR, rise = WALK / S.steps, go = S.len / S.steps, up = x => (x - S.x) / S.len * WALK;
  k.ramps.push({ x: S.x, z: S.z, yaw: PI / 2, len: S.len + 0.02, hw: S.hw + 0.05, y0: 0, y1: WALK, steps: S.steps });
  m.as('trim', () => {
    for (let i = 0; i < S.steps; i++) m.box(S.x + go * (i + 0.5), rise * (i + 1) - 0.02, S.z, go + 0.03, 0.04, S.hw * 2, L.IRON, 0x55585e);
    m.at(0, 0, S.z, 0, () => { for (const q of [-1, 1]) {
      m.brace(S.x, -0.02, S.x + S.len, WALK - 0.02, q * S.hw - 0.02, 0.24, 0.05, L.IRON, IRON);
      m.brace(S.x + S.len, WALK - 0.02, S.x, -0.02, q * S.hw + 0.02, 0.24, -0.05, L.IRON, IRON, 0.8);
      for (const h of [0.52, 0.98]) for (const f of [1, -1]) m.brace(f > 0 ? S.x : S.x + S.len, (f > 0 ? rise : WALK) + h, f > 0 ? S.x + S.len : S.x, (f > 0 ? WALK : rise) + h, q * S.hw - f * 0.02, h > 0.6 ? 0.055 : 0.03, f * 0.04, L.IRON, IRON);
    } });
    for (let i = 0; i <= S.steps; i += 4) for (const q of [-1, 1]) m.box(S.x + go * i, i * rise + 0.5, S.z + q * S.hw, 0.035, 1.05, 0.035, L.IRON, IRON, { skip: 'ud' });
  });
  const cuts = 12;
  for (let i = 0; i < cuts; i++) {
    const a = S.x + S.len * i / cuts, w = S.len / cuts / 2, x = a + w;
    for (const q of [-1, 1]) aloft(x, S.z + q * (S.hw + 0.04), w, 0.04, 0, up(a) - 0.2, up(a + w * 2) + 1.05);
    if (up(a) < 2.0) aloft(x + 0.35, S.z, w, S.hw, 0, -1, up(a) + 0.2);     // nobody walks in under the low end of it
  }
  k.mind([S.x, 0, S.z + S.hw], [S.x + S.len, WALK, S.z + S.hw], [S.x + S.len, WALK, S.z - S.hw], [S.x, 0, S.z - S.hw]);
  k.slabs = WALKS.map(([a, b, c, d]) => ({ x: (a + b) / 2, z: (c + d) / 2, hw: (b - a) / 2 + 0.01, hd: (d - c) / 2 + 0.01, y: WALK }));
  for (const [a, b, c, d] of WALKS) {
    const x = (a + b) / 2, z = (c + d) / 2;
    m.as('trim', () => m.box(x, WALK - 0.03, z, b - a, 0.06, d - c, L.IRON, 0x5c5f66));
    // bars across, to be seen from below and from above
    m.as('fine', () => { const long = b - a > d - c, n = Math.round((long ? b - a : d - c) / 0.5); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; m.box(long ? lerp(a, b, t) : x, WALK - 0.02, long ? z : lerp(c, d, t), long ? 0.05 : b - a, 0.1, long ? d - c : 0.05, L.IRON, IRON, { skip: 'lr' }); } });
    k.mind([a, WALK, d], [b, WALK, d], [b, WALK, c], [a, WALK, c]);
  }
  for (const r of railsOf(WALKS, [[13.6, 13.7, S.z - S.hw, S.z + S.hw]])) {
    const { x, z, yaw, len } = r;
    m.at(x, WALK, z, yaw, () => m.as('trim', () => {
      m.box(0, 0.98, 0, len, 0.055, 0.055, L.IRON, IRON); m.box(0, 0.52, 0, len, 0.03, 0.03, L.IRON, IRON, { skip: 'lr' }); m.box(0, 0.06, 0, len, 0.12, 0.02, L.IRON, IRON, { skip: 'lr' });
      for (let i = 0, n = Math.max(1, Math.round(len / 1.3)); i <= n; i++) m.box((i / n - 0.5) * (len - 0.04), 0.5, 0, 0.04, 1.0, 0.04, L.IRON, IRON, { skip: 'ud' });
    }));
    aloft(x, z, len / 2, 0.04, yaw, WALK - 0.2, WALK + 1.1);
  }

  /* ---------------- the tables ---------------- */
  for (const { x, z, i, j } of TABLES) {
    const stone = (i * 2 + j) % 5 === 1, q = i & 1 ? 1 : -1;
    bench(k, x, z, 2.6, 1.1, stone);
    m.at(x, 0, z, 0, () => {
      if (i || j) strew(k, glass, 2.6, 1.1, 6);
      for (const e of [-0.62, 0.62]) if (i || j || e < 0) job(['chisel', 'etch', 'file', 'chisel', 'file'][(i + j * 2 + (e > 0 ? 2 : 0)) % 5], e, q * 0.90, q > 0 ? PI : 0, { late: e > 0 ? 1 : 0 });
    });
  }
  // the cold canister, on a table with nothing else on it
  { const [x, z] = [COLS[0] + 0.45, ROWS[0]];
    m.turned(x, 0.9, z, [[0.31, 0], [0.32, 0.03], [0.30, 0.05], [0.30, 1.08], [0.32, 1.10], [0.32, 1.15], [0.24, 1.21], [0.10, 1.23]], 24, L.IRON, 0xd4e2ea, { lid: L.IRON, lidTint: 0xc8d4dc, sh: [1.1, 1.1, 1, 0.9, 1, 1.1, 1.1, 1.1] });
    m.as('fine', () => { for (const h of [0.3, 0.8]) m.turned(x, 0.9 + h, z, [[0.305, 0], [0.315, 0.01], [0.315, 0.05], [0.305, 0.06]], 24, L.IRON, BRASS); m.turned(x, 2.12, z, [[0.05, 0], [0.05, 0.09], [0.09, 0.10], [0.09, 0.13]], 10, L.IRON, BRASS, { lid: L.IRON }); });
    k.post(x, z, 0.32, 0.9, 2.2);
    looks.push({ x, z, near: 1.75, label: 'THE COLD CANISTER', title: 'REGIM IGNAUL NERATUM', text: 'A polished metal drum as high as his chest, white with frost. Two seals are stamped in the lid. A card is wired to the tap: BONE-TAR. IT BOILS AT THE WARMTH OF A ROOM, AND THE VAPOUR BURNS. IF IT IS DRIPPING, DO NOT STAY TO READ THIS.' });
  }

  /* ---------------- the fire pit in the middle ---------------- */
  { const [x, z, R] = WELL, r = 1.12;
    m.turned(x, 0, z, [[R, -0.1], [R, 0.86], [R + 0.05, 0.88], [R + 0.05, 0.98], [R, 1.0], [r, 1.0], [r, 0.94], [r, -0.12]], 28, L.ASHLAR, 0x8c857b, { sh: [0.6, 0.95, 1, 1, 1, 1, 0.7, 0.35] });
    m.turned(x, -0.12, z, [[r, 0], [0.01, 0.02]], 28, L.FLAG, 0x3a3430, { sh: [0.6, 0.9] });
    m.as('fine', () => { for (let i = 0; i < 14; i++) { const a = rnd() * TAU, q = Math.sqrt(rnd()) * 0.7; m.box(x + Math.sin(a) * q, -0.05, z + Math.cos(a) * q, 0.08 + rnd() * 0.10, 0.08, 0.08 + rnd() * 0.08, L.EARTH, 0x1a1614, { yaw: rnd() * 3 }); } });
    k.post(x, z, R + 0.05, 0, 1.0);
    looks.push({ x, z, near: 2.75, label: 'THE FIRE PIT', title: 'THE FIRE PIT', text: 'A round pit of bare stone with a wall up to his waist. It is where a thing goes when nobody is sure what it will do. The stone is black, and in one place it has run like wax.' });
  }

  /* ---------------- drenches ---------------- */
  const drench = (x, z, i) => {
    m.as('trim', () => {
      for (const q of [-1, 1]) for (const e of [-1, 1]) m.box(x + q * 0.56, 1.17, z + e * 0.56, 0.09, 2.46, 0.09, L.IRON, IRON, { skip: 'ud' });
      m.turned(x, 2.36, z, [[0.30, 0], [0.80, 0.06], [0.83, 0.10], [0.83, 0.17], [0.79, 0.18]], 20, L.IRON, 0x94783e); m.turned(x, 3.42, z, [[0.80, 0], [0.83, 0.02], [0.83, 0.09], [0.50, 0.24], [0.12, 0.27]], 20, L.IRON, BRASS, { lid: L.IRON });
      for (let a = 0; a < 6; a++) m.box(x + Math.sin(a * TAU / 6) * 0.80, 2.96, z + Math.cos(a * TAU / 6) * 0.80, 0.05, 0.95, 0.05, L.IRON, BRASS, { yaw: a * TAU / 6, skip: 'ud' });
      m.turned(x, 2.12, z, [[0.30, 0], [0.26, 0.10], [0.10, 0.16], [0.10, 0.26]], 14, L.IRON, BRASS);
      m.box(x + 0.72, 1.86, z, 0.025, 1.0, 0.025, L.IRON, STEEL, { skip: 'u' }); m.box(x + 0.72, 1.34, z, 0.06, 0.06, 0.26, L.BEAM, 0xa03a28);
    });
    for (const q of [-1, 1]) for (const e of [-1, 1]) k.post(x + q * 0.56, z + e * 0.56, 0.06, 0, 2.4);
    return { x, z, i };
  };
  const tanks = TANKS.map(([x, z], i) => drench(x, z, i));

  /* ---------------- the east side: fume hoods ---------------- */
  for (const [i, z] of [-4.7, -2.0, 0.7, 3.4, 6.1].entries()) on('east', z, () => {
    m.box(0, 0.42, 0.56, 2.3, 0.84, 1.0, L.BRICK, BRICK, { skip: 'bd', foot: 0.75 }); m.box(0, 0.88, 0.58, 2.4, 0.08, 1.12, L.FLAG, 0x8a8880, { skip: 'b' });
    m.quad([-1.15, 0.92, 0.03], [1.15, 0.92, 0.03], [1.15, 2.1, 0.03], [-1.15, 2.1, 0.03], L.BRICK, 0x5a4a42, { sh: [0.9, 0.9, 0.5, 0.5] });
    funnel(m, 0, 0, 2.05, 2.4, 1.2, 3.15, 0.6, 0.6, L.IRON, 0x9a7448);
    m.as('trim', () => { m.box(0, 2.03, 0.6, 2.46, 0.09, 1.24, L.IRON, BRASS, { skip: 'dub' }); m.box(0, 2.03, 1.2, 2.46, 0.09, 0.05, L.IRON, BRASS); for (const q of [-1, 1]) m.box(q * 1.16, 1.48, 1.1, 0.05, 1.12, 0.05, L.IRON, BRASS, { skip: 'ud' }); });
    m.box(0, (3.15 + EAVE) / 2, 0.3, 0.56, EAVE - 3.1, 0.56, L.IRON, 0x8a6a44, { skip: 'bud' });
    m.as('fine', () => { for (let n = 0; n < 4; n++) {
      const x = -0.8 + n * 0.5 + rnd() * 0.12, d = 0.40 + rnd() * 0.30;
      if ((n + i) % 3 === 0) { for (let a = 0; a < 3; a++) m.box(x + Math.sin(a * 2.1) * 0.08, 1.02, d + Math.cos(a * 2.1) * 0.08, 0.014, 0.2, 0.014, L.IRON, IRON); m.turned(x, 1.11, d, [[0.09, 0], [0.09, 0.012]], 9, L.IRON, IRON); k.flame(x, 0.98, d, 0.022); glass.push([...world(x, 1.22, d), 0.10, k.pick([0x68b070, 0xc0803a, 0x7a8ad0]), 0.35, rnd(), 0, true]); m.turned(x, 1.30, d, [[0.022, 0], [0.022, 0.10], [0.03, 0.11]], 7, L.PLASTER, 0xc8d8d8); }
      else m.turned(x, 0.92, d, [[0.045, 0], [0.05, 0.12], [0.02, 0.16], [0.024, 0.20]], 8, L.PLASTER, k.pick([0x6a8a6a, 0x9a7a3a, 0x7a4a4a, 0x8aa0a8]), { lid: L.PLANK });
    } });
    box(0, 0.56, 1.2, 0.56, 2.0);
    job('etch', 0, 1.55, PI, { late: i & 1 });
  });

  /* ---------------- the west side: two forges and the smelter ---------------- */
  for (const z of [-2.7, 2.3]) on('west', z, () => {
    m.box(0, 0.40, 0.80, 2.3, 0.84, 1.6, L.BRICK, BRICK, { skip: 'bd', foot: 0.7 });
    for (const [x, d, w, l] of [[-0.98, 0.8, 0.34, 1.6], [0.98, 0.8, 0.34, 1.6], [0, 1.5, 1.7, 0.2]]) m.box(x, 0.88, d, w, 0.14, l, L.BRICK, 0x84564a, { skip: 'db' });
    m.quad([-0.81, 0.83, 1.4], [0.81, 0.83, 1.4], [0.81, 0.83, 0.05], [-0.81, 0.83, 0.05], L.EARTH, 0x2a2220);
    m.quad([-1.15, 0.84, 0.03], [1.15, 0.84, 0.03], [1.15, 2.6, 0.03], [-1.15, 2.6, 0.03], L.BRICK, 0x3a2c26, { sh: [1, 1, 0.4, 0.4] });
    funnel(m, 0, 0, 2.15, 2.5, 1.65, 3.5, 0.62, 0.56, L.IRON, 0x5a5c62);
    m.as('trim', () => { m.box(0, 2.12, 1.64, 2.56, 0.12, 0.06, L.IRON, IRON); for (const q of [-1, 1]) { m.box(q * 1.25, 2.12, 0.82, 0.06, 0.12, 1.64, L.IRON, IRON); m.box(q * 1.22, 1.5, 1.6, 0.06, 1.3, 0.06, L.IRON, IRON, { skip: 'ud' }); } });
    m.box(0, (3.5 + EAVE) / 2, 0.28, 0.58, EAVE - 3.4, 0.54, L.BRICK, BRICK, { skip: 'bud' });
    k.fires.push([...world(0, 0.80, 0.78), Math.atan2(m.s, m.c), 1.25, 'forge']);
    box(0, 0.8, 1.16, 0.8, 1.6);
    // the bellows beside it, on a frame, with a pole to pull
    m.at(1.86, 0, 0.9, 0, () => { for (const [y, t] of [[0.72, 0.10], [1.04, -0.12]]) m.box(0, y, 0, 0.62, 0.05, 1.2, L.PLANK, OAK, { tip: t }); m.box(0, 0.88, 0.05, 0.5, 0.26, 1.0, L.CLOTH, 0x5a3a28); m.as('trim', () => { for (const q of [-1, 1]) m.box(q * 0.34, 0.36, 0.2, 0.08, 0.74, 0.08, L.BEAM, DARK); m.box(0, 1.5, 0.3, 0.05, 0.05, 1.5, L.BEAM, OAK, { tip: 0.2 }); m.box(0, 1.25, -0.3, 0.02, 0.4, 0.02, L.IRON, IRON); }); box(0, 0, 0.36, 0.62, 1.2); });
    // the anvil on its block, a trough to quench in, and tongs along the edge
    m.at(-0.1, 0, 2.95, 0.25, () => {
      m.turned(0, 0, 0, [[0.27, -0.05], [0.25, 0.5]], 12, L.BEAM, 0x7a5c40, { lid: L.PLANK });
      m.as('trim', () => { m.box(0, 0.55, 0, 0.30, 0.10, 0.20, L.IRON, 0x55585e); m.box(0, 0.65, 0, 0.18, 0.12, 0.12, L.IRON, 0x55585e); m.box(0, 0.77, 0, 0.46, 0.13, 0.16, L.IRON, 0x8a8f96); m.box(-0.32, 0.79, 0, 0.22, 0.08, 0.10, L.IRON, 0x8a8f96, { lean: 0.12 }); m.box(0.02, 0.85, 0, 0.36, 0.03, 0.035, L.IRON, 0xffb070, { glow: -1.6 }); });
    });
    { const [x, , w] = world(-0.1, 0, 2.95); k.post(x, w, 0.30, 0, 0.95); }
    m.at(-1.75, 0, 2.2, 0, () => { m.box(0, 0.26, 0, 0.62, 0.56, 1.1, L.PLANK, 0x6a4e38); m.quad([-0.26, 0.50, 0.50], [0.26, 0.50, 0.50], [0.26, 0.50, -0.50], [-0.26, 0.50, -0.50], L.IRON, 0x2a3a42); box(0, 0, 0.33, 0.57, 0.8); });
    m.as('fine', () => { for (let i = 0; i < 4; i++) m.box(-0.7 + i * 0.42, 1.55 - (i & 1) * 0.1, 1.68, 0.02, 0.9, 0.03, L.IRON, STEEL, { lean: (i - 1.5) * 0.03 }); });
    job('hammer', -0.1, 3.58, PI); job('stoke', 0.72, 2.12, PI, { late: 1 });
  });
  on('west', 7.6, () => {                                       // where the ore is smelted, and what it pours into
    m.at(0, 0, 1.45, 0, () => { m.turned(0, 0, 0, [[1.40, -0.1], [1.32, 1.4], [1.05, 2.8], [0.62, 3.8], [0.50, 4.2]], 18, L.BRICK, BRICK, { sh: [0.6, 0.95, 0.8, 0.6, 0.5] }); m.as('trim', () => { for (const y of [0.5, 1.5, 2.5]) m.turned(0, y, 0, [[lerp(1.40, 1.05, y / 2.8) + 0.02, 0], [lerp(1.40, 1.05, y / 2.8) + 0.01, 0.10]], 18, L.IRON, IRON); }); });
    m.box(0, 0.62, 2.72, 0.95, 1.14, 0.5, L.BRICK, 0x84564a, { skip: 'bd' }); m.quad([-0.28, 0.35, 2.98], [0.28, 0.35, 2.98], [0.28, 0.90, 2.98], [-0.28, 0.90, 2.98], L.EARTH, 0xffa050, { glow: -3.2, sh: [1.2, 1.2, 0.7, 0.7] });
    m.box(0, 0.10, 3.45, 0.24, 0.16, 0.9, L.FLAG, 0x5a5048); m.box(0, 0.19, 3.4, 0.10, 0.02, 0.8, L.EARTH, 0xff9040, { glow: -2.4 });
    m.box(0, 6.8, 0.4, 0.6, 5.4, 0.56, L.BRICK, BRICK, { skip: 'bud' }); m.box(0, 4.3, 0.9, 0.6, 0.6, 1.1, L.BRICK, BRICK);
    { const [x, , w] = world(0, 0, 1.45); k.post(x, w, 1.42, 0, 4); } box(0, 2.72, 0.5, 0.28, 1.4); box(0, 3.5, 0.16, 0.5, 0.6);
    for (let i = 0; i < 5; i++) m.box(-2.2 + (i % 3) * 0.05, 0.10 + (i / 2 | 0) * 0.11, 3.1 + (i % 2) * 0.24, 0.56, 0.10, 0.18, L.IRON, i & 1 ? 0xb87848 : STEEL);
    box(-2.15, 3.2, 0.34, 0.26, 0.6);
    job('stoke', 0.95, 3.5, PI + 0.55);
  });

  /* ---------------- the back: kilns, and the glass furnace ---------------- */
  const oven = (x, z, r, h, mouths, tint, glow) => {
    m.at(x, 0, z, 0, () => {
      m.turned(0, 0, 0, [[r + 0.06, -0.1], [r + 0.06, 0.3], [r, 0.34], [r, h * 0.55], [r * 0.86, h * 0.78], [r * 0.5, h * 0.95], [0.28, h]], 20, L.BRICK, tint, { sh: [0.55, 0.8, 0.95, 0.95, 0.85, 0.75, 0.65] });
      m.box(0, (h + roofAt(z)) / 2, 0, 0.5, roofAt(z) - h + 0.3, 0.5, L.BRICK, tint, { skip: 'ud' });
      for (const [a, y, w, hh] of mouths) m.at(0, 0, 0, a, () => { m.box(0, y + hh / 2, r - 0.04, w + 0.4, hh + 0.36, 0.34, L.BRICK, 0x84564a, { skip: 'b' }); m.quad([-w / 2, y, r + 0.14], [w / 2, y, r + 0.14], [w / 2, y + hh, r + 0.14], [-w / 2, y + hh, r + 0.14], L.EARTH, 0xffa858, { glow: -glow, sh: [1.2, 1.2, 0.8, 0.8] }); });
    });
    k.post(x, z, r + 0.12, 0, h);
  };
  oven(-13.6, -10.2, 1.45, 2.6, [[0.35, 0.5, 0.7, 0.75]], 0xa06a54, 1.2);
  oven(-9.9, -10.3, 1.35, 2.5, [[0, 0.45, 0.75, 0.8]], 0x94604e, 2.6);
  oven(-4.4, -10.2, 1.40, 2.7, [[0, 0.95, 0.42, 0.42], [-0.95, 0.95, 0.36, 0.36], [0.95, 0.95, 0.36, 0.36]], 0xb48a6a, 3.6);
  m.at(-11.75, 0, -11.3, 0, () => { for (let i = 0; i < 18; i++) m.box((i % 3 - 1) * 0.26, 0.06 + (i / 6 | 0) * 0.12, ((i / 3 | 0) % 2) * 0.26 - 0.13, 0.24, 0.10, 0.24, L.BRICK, k.pick([0x7a9a9a, 0xb0704a, 0xc8b890])); box(0, 0, 0.42, 0.28, 0.7); });         // tiles, waiting their turn
  job('stoke', -9.9, -8.25, PI, { named: 'manet' });
  job('blow', -4.4, -8.05, PI); job('blow', -2.45, -8.95, PI + 0.95, { late: 1 });
  m.box(-1.75, 0.42, -10.7, 0.9, 0.84, 0.7, L.IRON, 0x6a6e74); k.solid(-1.75, -10.7, 0.46, 0.36, 0, 0, 0.9);                       // the plate hot glass is rolled on
  m.as('fine', () => { for (let i = 0; i < 5; i++) m.box(-6.9 + i * 0.16, 0.92, -11.8, 0.026, 1.8, 0.026, L.IRON, STEEL, { tip: 0.10 }); for (let i = 0; i < 6; i++) glass.push([-7.35 + (i % 3) * 0.3, 0.98, -11.5 + (i > 2 ? 0.28 : 0), 0.11, [0x9ad0c0, 0xd0a870, 0x90b0e0][i % 3], 0.16, rnd(), 0, true]); });
  bench(k, -7.05, -11.4, 1.3, 0.75, true);
  // the stores: a shut door, a hatch, and the ledger beside it
  on('south', 4.2, () => k.door(1.1, 2.15, 0x6a4a34)); on('south', 1.9, () => { m.box(0, 1.25, 0.2, 1.5, 0.08, 0.42, L.PLANK, OAK, { skip: 'b' }); m.box(0, 1.85, 0.03, 1.4, 1.1, 0.04, L.PLANK, 0x3a2c20, { skip: 'b' }); m.as('trim', () => { for (const q of [-1, 1]) m.box(q * 0.75, 1.85, 0.06, 0.12, 1.3, 0.12, L.BEAM, DARK, { skip: 'b' }); m.box(0, 2.48, 0.06, 1.7, 0.14, 0.14, L.BEAM, DARK, { skip: 'b' }); }); });
  m.at(5.55, 0, -11.4, 0, () => { m.box(0, 0.52, 0, 0.5, 1.04, 0.42, L.PLANK, OAK, { skip: 'd' }); m.box(0, 1.10, 0.02, 0.62, 0.05, 0.5, L.PLANK, OAK, { tip: 0.28 }); m.as('fine', () => { for (const q of [-1, 1]) m.box(q * 0.13, 1.15, 0.02, 0.25, 0.03, 0.34, L.PLASTER, 0xeadfc4, { tip: 0.28 }); }); box(0, 0, 0.3, 0.24, 1.1); });
  looks.push({ x: 5.55, z: -11.4, near: 1.8, ledger: true, label: 'THE STORES LEDGER', title: 'THE STORES LEDGER', text: 'Everything that leaves the stores is written here, with a name against it. The last lines say: copper wire, forty feet, Jaxim. Lens, flawed, one, Fela. Blackboard chalk, one box, Kilvin, and under it in another hand: paid.' });

  /* ---------------- by the door: wood, clay, and a wheel to grind on ---------------- */
  bench(k, -6.9, 10.7, 3.0, 0.8, false); m.at(-6.9, 0, 10.7, 0, () => { strew(k, glass, 1.4, 0.7, 2); m.as('fine', () => { m.box(0.9, 0.96, 0, 0.9, 0.12, 0.16, L.PLANK, 0xc8a070); m.box(0.8, 1.05, 0, 0.24, 0.07, 0.07, L.BEAM, 0x7a4a2c); }); job('plane', 0.9, -0.74, 0); });
  on('north', 10.4, () => { for (let i = 0; i < 6; i++) m.box(i * 0.22 - 0.5, 1.5, 0.35 - i * 0.02, 0.2, 3.0, 0.05, L.PLANK, k.pick([0xc8a070, 0xb08a5c, 0x94704a]), { tip: -0.09 }); box(0, 0.3, 0.66, 0.26, 2); });
  m.at(-3.7, 0, 10.2, 0, () => { m.turned(0, 0, 0, [[0.42, 0.02], [0.42, 0.10], [0.06, 0.12], [0.05, 0.66], [0.24, 0.68], [0.24, 0.72]], 16, L.PLANK, OAK, { lid: L.PLANK }); m.turned(0, 0.72, 0, [[0.08, 0], [0.13, 0.08], [0.12, 0.17], [0.09, 0.21], [0.10, 0.23]], 14, L.PLASTER, 0xa86a48, { lid: L.EARTH, lidTint: 0x4a2c1c }); });
  k.post(-3.7, 10.2, 0.42, 0, 0.9); k.stool(-3.7, 9.60, 0.001); jobs.push({ job: 'pot', x: -3.7, z: 9.60, yaw: 0, sit: 0.46 });
  on('north', 3.45, () => { for (let i = 0; i < 3; i++) { m.box(0, 1.5 + i * 0.5, 0.16, 1.8, 0.05, 0.3, L.PLANK, DARK, { skip: 'b' }); m.as('fine', () => { for (let x = -0.72; x < 0.8; x += 0.29) { const r = 0.07 + rnd() * 0.04; m.turned(x, 1.525 + i * 0.5, 0.16, [[r * 0.6, 0], [r, r * 1.1], [r * 0.8, r * 2], [r * 0.9, r * 2.3]], 9, L.PLASTER, k.pick([0xa86a48, 0x8a9a8a, 0xd0c0a0, 0x5a6a7a]), { lid: L.EARTH, lidTint: 0x2a1c14 }); } }); } });
  m.at(6.6, 0, 9.3, 0, () => { m.as('trim', () => { for (const q of [-1, 1]) { m.box(q * 0.24, 0.40, 0, 0.09, 0.82, 0.10, L.BEAM, DARK); m.box(q * 0.24, 0.06, 0, 0.10, 0.12, 0.9, L.BEAM, DARK); } }); wheelOf(m, 0, 0.72, 0, 0.42, 0.14, 0xa8a090); box(0, 0, 0.32, 0.46, 1.2); job('grind', 0, -0.72, 0); });
  m.at(11.2, 0, 11.1, 0, () => { m.turned(0, 0, 0, [[1.05, 0], [0.8, 0.28], [0.42, 0.55], [0.05, 0.68]], 14, L.EARTH, 0x24221f); k.post(11.2, 11.1, 0.95, 0, 0.8); });                    // coal
  // the obsidian table, out of the way in the corner
  bench(k, -13.5, 9.3, 1.9, 0.95, true); m.at(-13.5, 0, 9.3, 0, () => { m.as('fine', () => { m.box(0.02, 1.00, -0.24, 0.30, 0.19, 0.19, L.IRON, 0x121318, { yaw: 0.2, taper: 0.8 }); for (let i = 0; i < 12; i++) m.box((rnd() - 0.5) * 0.9, 0.912, (rnd() - 0.5) * 0.6, 0.05, 0.02, 0.03, L.IRON, 0x1a1c22, { yaw: rnd() * 3 }); m.box(-0.6, 0.93, 0.1, 0.22, 0.05, 0.12, L.CLOTH, 0x8a7a5a); }); job('chisel', 0, -0.76, 0, { named: 'fela' }); });

  /* ---------------- Kilvin's office ---------------- */
  const OX = 9.7, OZ = -6.5, OH = 3.2, door = [10.3, 11.5], pane = [12.5, 15.0, 1.05, 2.35], T = 0.07;
  const part = (x0, x1, y0, y1) => { m.box((x0 + x1) / 2, (y0 + y1) / 2, OZ, x1 - x0, y1 - y0, T * 2, L.PLANK, 0x86684c, { foot: 0.85 }); k.mind([x0, y0, OZ], [x1, y0, OZ], [x1, y1, OZ], [x0, y1, OZ]); };
  part(OX, door[0], 0, OH); part(door[0], door[1], 2.2, OH); part(door[1], pane[0], 0, OH); part(pane[0], pane[1], 0, pane[2]); part(pane[0], pane[1], pane[3], OH); part(pane[1], W, 0, OH);
  k.solid((OX + door[0]) / 2, OZ, (door[0] - OX) / 2, T, 0, 0, OH); k.solid((door[1] + W) / 2, OZ, (W - door[1]) / 2, T, 0, 0, OH);
  m.box(OX, OH / 2, (OZ - D) / 2, T * 2, OH, D + OZ, L.PLANK, 0x86684c, { foot: 0.85 }); k.mind([OX, 0, -D], [OX, 0, OZ], [OX, OH, OZ], [OX, OH, -D]); k.solid(OX, (OZ - D) / 2, T, (D + OZ) / 2, 0, 0, OH);
  m.as('trim', () => {
    m.box((OX + W) / 2, OH + 0.06, OZ, W - OX + 0.1, 0.14, 0.24, L.BEAM, DARK); m.box(OX, OH + 0.06, (OZ - D) / 2, 0.24, 0.14, D + OZ, L.BEAM, DARK);
    for (const x of door) m.box(x, 1.1, OZ, 0.12, 2.3, 0.22, L.BEAM, DARK, { skip: 'ud' }); m.box((door[0] + door[1]) / 2, 2.26, OZ, 1.4, 0.14, 0.24, L.BEAM, DARK);
    for (const x of [pane[0], (pane[0] + pane[1]) / 2, pane[1]]) m.box(x, (pane[2] + pane[3]) / 2, OZ, 0.07, pane[3] - pane[2], 0.16, L.BEAM, DARK, { skip: 'ud' }); for (const y of [pane[2], pane[3]]) m.box((pane[0] + pane[1]) / 2, y, OZ, pane[1] - pane[0] + 0.2, 0.09, 0.26, L.BEAM, DARK);
    m.at(door[0] + 0.06, 0, OZ - 0.08, PI / 2 + 0.12, () => m.box(0.56, 1.08, 0, 1.12, 2.12, 0.06, L.PLANK, 0x6a4a34));       // it stands open
    // curtains, drawn back
    for (const q of [-1, 1]) for (let i = 0; i < 3; i++) m.box((pane[0] + pane[1]) / 2 + q * (1.12 - i * 0.09), 1.70, OZ - 0.16 - (i & 1) * 0.03, 0.10, 1.42, 0.05, L.CLOTH, 0x6a3a30);
    m.box((pane[0] + pane[1]) / 2, 2.44, OZ - 0.18, 2.8, 0.03, 0.03, L.IRON, BRASS);
  });
  k.solid(door[0] + 0.12, OZ - 0.68, 0.05, 0.54, 0, 0, 2.2);
  bench(k, 13.7, -9.5, 2.5, 1.0, false); m.at(13.7, 0, -9.5, 0, () => { m.at(-0.55, 0, 0, 0, () => strew(k, glass, 1.2, 0.8, 3));
    // a hemisphere of glass on a ring, half its signs cut
    m.as('fine', () => { m.turned(0.35, 0.9, 0.08, [[0.20, 0], [0.20, 0.03], [0.15, 0.03]], 16, L.IRON, BRASS); m.box(0.85, 0.91, 0.2, 0.34, 0.008, 0.26, L.PLASTER, 0xe8dcc0, { yaw: 0.3 }); }); glass.push([14.05, 0.98, -9.42, 0.17, 0xc8e0e8, 0.22, 0.3, 0, true]);
    job('etch', 0.35, -0.88, 0, { named: 'kilvin' }); });
  k.stool(12.0, -10.6, 0.001);
  on('south', 13.0, () => {                                   // the slate, black from side to side with working
    m.box(0, 1.75, 0.13, 3.0, 1.5, 0.05, L.PLASTER, 0x1c211f, { skip: 'b' });
    m.as('trim', () => { for (const q of [-1, 1]) { m.box(q * 1.54, 1.75, 0.10, 0.09, 1.66, 0.18, L.BEAM, DARK, { skip: 'b' }); m.box(0, 1.75 + q * 0.79, 0.10, 3.16, 0.09, 0.18, L.BEAM, DARK, { skip: 'b' }); } m.box(0, 0.94, 0.20, 3.0, 0.03, 0.12, L.BEAM, DARK); });
    m.as('fine', () => { for (let r = 0; r < 7; r++) for (let x = -1.35 + rnd() * 0.2; x < (r % 3 ? 1.2 : 0.3); x += 0.10 + rnd() * 0.16) m.box(x, 2.32 - r * 0.19, 0.159, 0.03 + rnd() * 0.08, 0.012 + rnd() * 0.05, 0.004, L.PLASTER, 0xd8dcd4, { lean: (rnd() - 0.5) * 1.2, skip: 'bud' }); for (let i = 0; i < 20; i++) { const a = i * TAU / 20; m.box(0.95 + Math.cos(a) * 0.3, 1.62 + Math.sin(a) * 0.3, 0.159, 0.09, 0.012, 0.004, L.PLASTER, 0xe4e8e0, { lean: a + PI / 2, skip: 'bud' }); } });
  });
  looks.push({ x: 13.0, z: -11.5, near: 1.5, label: 'THE SLATE', title: 'KILVIN\'S SLATE', text: 'A drawing of a lamp, and round it more arithmetic than anybody could do in a day. One line near the bottom has been rubbed out and written again so often that the slate is worn there.' });
  on('west', -8.4, () => { for (let i = 0; i < 2; i++) m.box(0, 1.25 + i * 0.62, 0.17, 2.8, 0.05, 0.32, L.PLANK, OAK, { skip: 'b' }); });
  const small = (x, y, z, s) => { m.as('fine', () => { m.turned(x, y, z, [[0.07, 0], [0.075, 0.02], [0.06, 0.07], [0.03, 0.09]], 10, L.IRON, BRASS); m.turned(x, y + 0.24, z, [[0.05, 0], [0.02, 0.04]], 8, L.IRON, BRASS); }); glass.push([x, y + 0.165, z, 0.078, 0xffc070, 1.0, s, 0.7, false]); };
  small(15.8, 1.28, -9.4, 0.1); small(15.8, 1.28, -7.6, 0.4); small(15.8, 1.90, -8.5, 0.7); small(12.72, 0.9, -9.7, 0.2); small(14.75, 0.9, -9.25, 0.9); small(11.35, 0.95, -11.86, 0.6);
  m.as('trim', () => m.box(11.35, 0.92, -11.84, 0.3, 0.05, 0.3, L.PLANK, DARK));
  m.as('fine', () => { m.turned(15.8, 1.28, -8.9, [[0.035, 0], [0.035, 0.13], [0.014, 0.15], [0.016, 0.18]], 8, L.PLASTER, 0x8ab0a0, { lid: L.PLANK }); m.box(15.78, 1.33, -8.3, 0.16, 0.10, 0.24, L.IRON, 0xb87848); });
  looks.push({ x: 15.8, z: -8.6, near: 1.25, label: 'KILVIN\'S SHELF', title: 'WHAT HE KEEPS READY', text: 'Lamps that nearly worked. Between them are a stoppered vial, and a copper box that drinks heat. Both are kept where a hand can find them in smoke. There is no dust on either.' });

  /* ---------------- the lamps overhead, and the light ---------------- */
  const lamps = hangLamps(k, glass);
  k.light(13.0, 1.7, -0.2, 1.5, 13, 0xff7a30);                          // the forges: the first one flickers
  k.light(-8.4, 1.5, -8.0, 1.1, 11, 0xff8840);
  k.light(-5.0, 6.4, 1.0, 1.25, 30, 0xffc080);
  k.light(12.9, 2.5, -9.0, 0.7, 7.5, 0xffb870);
  k.light(5.0, 6.4, 3.0, 1.0, 26, 0xffc080);

  const g = finish(k, {
    kind: 'fishery', sides: [[1, 0, W], [-1, 0, W], [0, 1, D], [0, -1, D]], high: RIDGE - 0.6, start: [0, D - STEP_IN, PI], out: [0, D - 0.5], open: true, stage: null, bar: [0, 99, 0],
    amb: [0xa8a0a0, 0.17], key: [0xd8dce6, 0.09, [4, 14, 6]], fog: [0x15110d, 26, 74],
    jobs, looks, tanks, overhead: lamps, walk: WALK,
  });
  lightThem(g, [...glass, ...TANKS.map(([x, z]) => [x, 2.96, z, 0.62, 0x5aa8c8, 0.34, 0.5, 0, true])]);
  const base = g.userData.floor;
  g.userData.floor = (x, z, from, foot) => base(x, z, from, foot) || -dip(x, z);
  return g;
}

/* A stone wheel on its edge, its axle along x. */
function wheelOf(m, x, y, z, r, w, tint) {
  const n = 22, P = (a, q, e) => [x + e * w / 2, y + Math.cos(a) * q, z + Math.sin(a) * q];
  for (let i = 0; i < n; i++) {
    const a = i * TAU / n, b = a + TAU / n;
    m.quad(P(a, r, 1), P(b, r, 1), P(b, r, -1), P(a, r, -1), L.PLASTER, tint);
    for (const e of [-1, 1]) m.quad(P(a, 0, e), ...(e > 0 ? [P(b, r, e), P(a, r, e)] : [P(a, r, e), P(b, r, e)]), P(a, 0, e), L.PLASTER, tint, { sh: [1, 0.8, 0.8, 1] });
  }
  m.as('fine', () => { m.box(x, y, z, w + 0.5, 0.05, 0.05, L.IRON, IRON); m.box(x + w / 2 + 0.28, y - 0.10, z, 0.04, 0.24, 0.04, L.IRON, IRON); });
}

/** The edges of a set of floors that touch and do not lap, less where one goes
    on into another or into one of `open`. */
export function railsOf(walks, open = []) {
  const out = [], all = [...walks, ...open];
  for (const [x0, x1, z0, z1] of walks) for (const [along, c, o, a, b] of [['x', z0, -1, x0, x1], ['x', z1, 1, x0, x1], ['z', x0, -1, z0, z1], ['z', x1, 1, z0, z1]]) {
    const q = c + o * 0.03;
    let runs = [[a, b]];
    for (const [p0, p1, q0, q1] of all) {
      const [lo, hi, s, e] = along === 'x' ? [q0, q1, p0, p1] : [p0, p1, q0, q1];
      if (q < lo || q > hi) continue;
      runs = runs.flatMap(([i, j]) => [[i, Math.min(j, s)], [Math.max(i, e), j]].filter(([u, v]) => v - u > 0.12));
    }
    for (const [i, j] of runs) out.push(along === 'x' ? { x: (i + j) / 2, z: c, yaw: 0, len: j - i } : { x: c, z: (i + j) / 2, yaw: PI / 2, len: j - i });
  }
  return out;
}
