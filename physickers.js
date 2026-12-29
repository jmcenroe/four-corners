/* ============================================================
   PHYSICKERS — who is in the Medica, and what he can do there

   The rooms are `medica.js`. Six or eight people are in the beds, a few wait
   on the benches, and the rest work: Mola at her reports, Geri with the linen,
   somebody at the book, the copper, the bandages and the mortar. Morning and
   afternoon Master Arwyl has a class round his table, and somebody is stitched
   while they watch. The rest of the day he is at his desk, unless he is out on
   the grounds, which `masters.js` decides.

   Kvothe can be mended by anyone who works here. He is seen to first and owes
   for it after, as anybody does, and what he owes he can pay or work off.

   `MEDICA` is what `indoors.js` asks of a room that is not an inn.
   ============================================================ */

import { MATTRESS, TABLE, medicaRoom } from './medica.js';
import { makeScholar, makeStudent, makeGiller, makePatient, makeTraveller, rest } from './actors.js';
import { bodyMaterial } from './humanoid.js';
import { buildSolid } from './skin.js';
import { grip } from './instruments.js';
import { work, wield, clasp, at, way, rod, slab } from './artificers.js';
import { mastersOut } from './masters.js';
import * as Money from './money.js';

const THREE = window.THREE;
const PI = Math.PI;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const within = (h, ...spans) => spans.some(([a, b]) => h >= a && h < b);

/* Mola is out of doors the rest of the day, and `folk.js` keeps the same hours. */
export const MOLA_IN = [9, 17];
const CLASS = [[9, 12], [14, 17]], ARWYL_IN = [6, 22];

export const PHYSICKERS = {
  geri: { key: 'geri', name: 'GERI', note: '<b>FETCHES</b> · <b>AND WATCHES</b>', lines: [
    'I stand by the door until somebody needs something. Then I run and get it.',
    'I have not fainted since the spring. Master Arwyl says that is progress.',
    'If you are looking for him and he is not here, he is in his study. It is the door at the side.',
  ] },
  clerk: { key: 'clerk', name: 'THE CLERK', note: '<b>KEEPS THE ACCOUNTS</b>', lines: [
    'You owe us nothing. I would like to keep it that way for you, but I have seen how you cross a roof.',
    'We have never sent anybody away for want of money. We do write it down, though.',
    'Most people settle. We are arcanists, and we have your bandages. People think about that.',
  ] },
};
/* What everybody else says, by who they are. */
export const WARD_LINES = {
  physicker: [
    'Wash first. Then ask me.',
    'I have walked this passage forty times today. I counted, to stay awake.',
    'Two hours a day on your feet here, and that is the easy part. Then he asks you questions.',
    'Boil the linen, boil the gut, boil the needle. If it cannot be boiled, wash it twice.',
    'The one by the window is doing well. He complains about the soup. That is always a good sign.',
    'Six terms I have been at this. I am allowed to hold the bowl.',
  ],
  patient: [
    'It only hurts when I laugh. The man in the next bed keeps telling jokes.',
    'The bed is all right. I think they make it hard on purpose, so that you will want to go home.',
    'I fell off a ladder. I was not even at the top of it.',
    'They have been kind to me. They have also stuck needles in me. I am trying to weigh the two up.',
    'It smells of vinegar and soap in here. You stop noticing after the first night.',
    'I came down from the hills with a cough. They did not ask what I had in my purse until I was better.',
    'A student did my stitches. She talked all the way through it, and it was over before I knew.',
  ],
  waiting: [
    'I have been here since the bell. The ones who are bleeding go first, and I suppose that is fair.',
    'It is only my hand. It was my wife who made me come.',
    'Somebody ran past me with a bowl. I did not look in it.',
    'I am not ill. I am waiting for my brother, who tried to lift an ox.',
  ],
  watcher: [
    'Not so loud. He asks questions of whoever is talking.',
    'You can see better from the step. You can also be seen better from the step.',
    'I am all right as long as I look at the needle and not at the arm.',
    'He never raises his voice. He takes off his spectacles and polishes them, and that is much worse.',
  ],
};
const TITLES = { roll: 'SOMEBODY ROLLING BANDAGES', stir: 'SOMEBODY MINDING THE COPPER', grind: 'AN APOTHECARY', stitch: 'A RE\'LAR WITH A NEEDLE', teach: 'ONE OF ARWYL\'S GILLERS' };

/* ------------------------------------------------------------
   What they do with their hands. As in `artificers.js`: metres from where
   each of them stands, and the rig calls his right hand L.
   ------------------------------------------------------------ */
const LINEN = 0xf4f0e2, WOOD = 0x9a7448;
const TOOLS = {
  quill: () => [rod(-0.07, 0.02, 0.0025, 0x3a3028), slab(0.022, 0.16, 0.004, 0.004, 0.10, 0, 0xf0ece0)],
  roll: () => [rod(-0.045, 0.045, 0.034, LINEN), slab(0.002, 0.09, 0.16, 0.034, 0, 0.08, 0xe4dcc8)],
  paddle: () => [rod(-0.55, 0.62, 0.014, WOOD), slab(0.10, 0.34, 0.018, 0, 0.72, 0, 0xb09064)],
  pestle: () => [rod(-0.10, 0.08, 0.011, 0xe4e2da), rod(-0.12, -0.08, 0.018, 0xe4e2da)],
  needle: () => [rod(-0.035, 0.012, 0.0016, 0xa8b0b8), rod(-0.17, -0.034, 0.0012, 0x3a2c24)],
  vial: () => [rod(-0.10, 0.035, 0.017, 0xb8ccd0), rod(0.03, 0.075, 0.009, 0xc8d8da), rod(-0.095, -0.03, 0.0175, 0x4a7ab0)],
  linen: () => [0, 1, 2, 3].map(i => slab(0.38 - i * 0.006, 0.05, 0.27, 0.004 * (i & 1), i * 0.055, 0, i & 1 ? 0xe8e2d0 : LINEN)),
};
const AHEAD = [0, -0.35, 1], UNDER = [0, -1, 0.35];
const DOES = {
  write(u, [quill], s) {
    const H = s.g.high, line = (s.t * 0.16) % 1, x = -0.12 + 0.13 * (line < 0.9 ? line / 0.9 : (1 - line) / 0.1) * s.busy;
    wield(u, 'L', quill, [x, H + 0.085 + 0.003 * Math.sin(s.t * 19) * s.busy, 0.40], [-0.30, 0.90, -0.42], [0.3, -0.5, 1]);
    clasp(u, 'R', [0.17, H + 0.045, 0.40], [1, 0, 0.35], [-0.35, -0.12, 1]);
  },
  roll(u, [roll], s) {
    const H = s.g.high + 0.12, a = s.t * 2.6 * s.busy;
    wield(u, 'L', roll, [-0.025, H, 0.37], [1, 0, 0], UNDER, { along: 0, face: [0, Math.cos(a), Math.sin(a)] });
    clasp(u, 'R', [0.075, H + 0.008 * Math.sin(a), 0.38], [1, 0, 0], [0, -0.8 + 0.3 * Math.sin(a), 1]);
  },
  stir(u, [paddle], s) {
    const a = s.t * 1.1, x = 0.16 * Math.sin(a) * s.busy, z = 0.10 * Math.cos(a) * s.busy, d = [x * 0.6, -0.62 + z * 0.4, 1], l = Math.hypot(...d), low = [-0.06 + x * 0.4, 1.20, 0.42 + z * 0.4];
    wield(u, 'R', paddle, low, d, UNDER, { along: 0.05 });
    clasp(u, 'L', low.map((v, i) => v - d[i] / l * 0.34), d, UNDER);
  },
  grind(u, [pestle], s) {
    const a = s.t * 4.2, H = s.g.high;
    wield(u, 'L', pestle, [0.0 + Math.sin(a) * 0.022 * s.busy, H + 0.20, 0.50 + Math.cos(a) * 0.022 * s.busy], [Math.sin(a) * 0.22, 1, Math.cos(a) * 0.22], AHEAD);
    clasp(u, 'R', [0.115, H + 0.10, 0.48], [0.1, 1, 0], [-0.4, 0, 1]);
  },
  stitch(u, [needle], s) {
    const q = 0.5 - 0.5 * Math.cos(s.t * 1.5), k = q * q * s.busy, H = s.g.high;
    wield(u, 'L', needle, [-0.02 - k * 0.10, H + 0.075 + k * 0.20, 0.46 - k * 0.10], [-0.15, 0.55 + k * 0.5, -0.45 + k * 0.4], [0.3, -0.7, 1]);
    clasp(u, 'R', [0.12, H + 0.055, 0.45], [1, 0, 0], [-0.2, -0.5, 1]);
  },
  /* Out of a small bottle, a little at a time, into one that stands in front of him. */
  pour(u, [vial], s) {
    const q = 0.5 - 0.5 * Math.cos(s.t * 0.9), k = q * q * (3 - 2 * q) * s.busy, H = s.g.high;
    wield(u, 'L', vial, [-0.085 - 0.02 * (1 - k), H + 0.27 + 0.02 * (1 - k), 0.46], [0.10 + 0.85 * k, 1 - 1.12 * k, 0.05], [0.25, -0.15, 1]);
    clasp(u, 'R', [0.095, H + 0.10, 0.46], [0.1, 1, 0], [-0.45, 0, 1]);
  },
  /* He strokes his lip with a finger while he thinks, and holds that elbow. */
  teach(u, tools, s) {
    const p = new THREE.Vector3().copy(u.head.position).applyQuaternion(u.neck.quaternion).add(u.neck.position);
    p.x -= 0.02 + 0.012 * Math.sin(s.t * 1.9); p.y -= 0.095; p.z += 0.150;
    grip(u, 'L', p, way(0.55, -0.35, 0.75), way(0.55, 0.9, -0.05), way(-0.5, -1, 0.1));
    clasp(u, 'R', [-0.11, 1.03, 0.235], [-0.5, 0.75, 0.3], [-1, -0.1, 0.1]);
  },
  fetch(u, [linen]) {
    linen.position.copy(at(0, 1.02, 0.31)); linen.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(way(1, 0, 0).clone(), way(0, 1, 0).clone(), way(0, 0, 1).clone()));
    for (const q of [-1, 1]) clasp(u, q < 0 ? 'L' : 'R', [q * 0.145, 0.985, 0.30], [0, 0, 1], [-q, -0.1, 0]);
  },
};
let MAT = null;
export const make = what => { const o = buildSolid(TOOLS[what](), MAT || (MAT = bodyMaterial({ kind: 'wood' }))); o.castShadow = false; return o; };
/* Hollows and Mains write with the same pens. */
export const CRAFT = {
  does: DOES, make, blows: {}, ring() {},
  uses: { write: ['quill'], roll: ['roll'], stir: ['paddle'], grind: ['pestle'], stitch: ['needle'], teach: [], fetch: ['linen'], pour: ['vial'] },
  lean: { write: 0.24, roll: 0.14, stir: 0.20, grind: 0.18, stitch: 0.36, teach: 0.07, fetch: 0, pour: 0.18 },
};

/* ------------------------------------------------------------
   In bed
   ------------------------------------------------------------ */
/* The blanket, over somebody, with a hand's breadth of sheet turned down over
   the top of it. Along z: his head is at -z. */
let COVER = null, WOOL = null;
export function cover(tint) {
  if (!COVER) {
    const nx = 26, nz = 22, half = 0.80, P = [], ix = [];
    const step = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const s = (i / nx * 2 - 1) * half, z = lerp(-0.36, 0.95, j / nz), side = 0.455, over = Math.max(0, Math.abs(s) - side), x = Math.sign(s) * (Math.min(Math.abs(s), side) + Math.min(over, 0.03));
      const legs = step(0.05, 0.45, z), g = (c, w) => Math.exp(-Math.pow((x - c) / w, 2));
      const body = lerp(0.27 * Math.pow(g(0, 0.30), 0.6), 0.225 * Math.min(1, g(0.11, 0.12) + g(-0.11, 0.12)) * (1 - step(0.90, 0.95, z)), legs) + 0.17 * step(0.56, 0.74, z) * (1 - step(0.90, 0.95, z)) * Math.min(1, g(0.1, 0.09) + g(-0.1, 0.09));
      P.push(x + (over ? Math.sign(s) * 0.012 * Math.sin(z * 17) : 0), 0.012 + body - Math.max(0, over - 0.03) + 0.006 * Math.sin(z * 23 + x * 9) * (over ? 0 : 1), z);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    COVER = { P: new Float32Array(P), ix, turn: 4 * (nx + 1) };
  }
  const g = new THREE.BufferGeometry(), n = COVER.P.length / 3, C = new Float32Array(n * 3), wool = new THREE.Color(tint), sheet = new THREE.Color(LINEN);
  for (let i = 0; i < n; i++) (i < COVER.turn ? sheet : wool).toArray(C, i * 3);
  g.setAttribute('position', new THREE.BufferAttribute(COVER.P.slice(), 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(COVER.ix); g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, WOOL || (WOOL = bodyMaterial({ kind: 'cloth' })));
  mesh.userData.noOutline = true;
  return mesh;
}
export const BLANKETS = [0x5f7480, 0x6e7a62, 0x7c6a58, 0x64697c];
/** Flat on his back, breathing. His feet are `half` a man from the middle of
    the bed, and what turns him over is the whole of him. */
export function lie(game, g, dt, want) {
  const u = g.obj.userData, near = g.look > 0, t = game.time + g.own * 40, breath = Math.sin(t * 1.25), H = u.height * g.obj.scale.y, out = H * 0.5 + (g.up ?? 0.04);
  g.face = g.yaw; g.wx = g.x - Math.sin(g.yaw) * 0.55; g.wz = g.z - Math.cos(g.yaw) * 0.55;
  g.obj.rotation.order = 'YXZ'; g.obj.rotation.set(-PI / 2, g.yaw, 0);
  g.obj.position.set(g.x + Math.sin(g.yaw) * out, g.y + g.top + 0.115, g.z + Math.cos(g.yaw) * out);
  rest(u); u.spine.rotation.set(0, 0, 0);
  // his head on the pillow, and round to whoever is speaking to him
  const to = Math.atan2(game.p.x - g.wx, game.p.z - g.wz) - g.yaw, turn = near ? clamp(Math.sin(to) * 1.0, -0.8, 0.8) : (g.own - 0.5) * 0.9 + 0.12 * Math.sin(t * 0.13);
  g.eye = (g.eye || 0) + (turn - (g.eye || 0)) * (1 - Math.exp(-2.5 * dt));
  u.neck.rotation.set(0.24, g.eye, 0);
  u.chest.rotation.x = 0.02 * breath;
  for (const [leg, foot, q] of [[u.legL, u.footL, -1], [u.legR, u.footR, 1]]) { leg.rotation.set(0, 0, q * 0.03); foot.rotation.set(0.35, 0, q * 0.2); }
  if (g.onTable) { u.armL.rotation.set(-0.12, 0, -0.12); u.elbowL.rotation.x = -0.25; u.armR.rotation.set(-0.06, 0, 0.20); u.elbowR.rotation.x = -0.05; return; }
  // hands on top of the covers
  u.armL.rotation.set(-0.30 - 0.02 * breath, 0, -0.16); u.elbowL.rotation.set(-0.14, 0, 0.95);
  u.armR.rotation.set(-0.26 - 0.02 * breath, 0, 0.16); u.elbowR.rotation.set(-0.10, 0, -0.75);
}

/* ------------------------------------------------------------
   The Medica, as a place to be in
   ------------------------------------------------------------ */
/* One of them goes all the way round: the ward, the quiet room, the linen, the
   dispensary, the hall, and the ward again. Each stop is the way to it, and
   which way he looks when he is there. */
export const ROUND = [
  [[[-11.5, 11.0]], -PI / 2], [[[-11.5, 3.9]], -PI / 2], [[[-11.5, -2.4], [-5.6, -2.4], [-4.3, 0.9]], 0],
  [[[-4.3, 0.4], [2.8, 0.4], [6.2, -1.3]], PI], [[[8.4, 0.9], [8.4, 5.8], [8.3, 7.6]], PI / 2], [[[8.0, 9.2], [5.4, 9.4], [1.0, 9.6]], PI * 0.8], [[[-5.6, 8.6], [-8.4, 8.6]], -PI / 2],
];
const PER_HEART = 4, PER_HOUR = 5, LIMIT = 40;            // drabs; what he may owe before he is handed a mop

export const MEDICA = {
  subtitle: 'WASH YOUR HANDS',
  mood: 'university', talk: 0.14,

  crew(game, u) {
    const h = game.sky.hour, day = game.sky.day, tier = game.perfTier, still = { fixed: true }, out = [], teaching = within(h, ...CLASS), awake = within(h, [6, 21]);
    const jobAt = (test, more, build, person = 'physicker') => { const j = u.jobs.find(typeof test === 'string' ? q => q.named === test : test); out.push({ x: j.x, z: j.z, y: j.y, yaw: j.yaw, sit: j.sit, build, person, more: { ...still, work: j.job === 'watch' ? undefined : j.job, high: j.high, title: TITLES[j.job], ...more } }); };
    const inside = within(h, ARWYL_IN) && !mastersOut(day, h).some(o => o.master.key === 'arwyl'), arwyl = () => makeScholar('arwyl');
    if (inside) jobAt(teaching ? 'arwyl' : 'desk', { named: 'arwyl', medic: true }, arwyl); else if (teaching) jobAt('arwyl', { medic: true }, () => makeGiller(3));
    if (within(h, MOLA_IN)) jobAt('mola', { named: 'mola', medic: true }, () => makeScholar('mola'));
    jobAt('clerk', { named: 'clerk' }, () => makeGiller(8));
    if (teaching) {
      jobAt('stitcher', { medic: true }, () => makeGiller(6));
      out.push({ x: TABLE.x, z: TABLE.z, yaw: -PI / 2, build: () => makePatient(day, 0, true), person: 'patient', more: { ...still, lies: true, onTable: true, top: TABLE.y + 0.02, title: 'SOMEBODY BEING BRAVE', bulk: 0.5 } });
      u.jobs.filter(j => j.class).slice(0, 2 + tier).forEach((j, i) => jobAt(q => q === j, { title: 'ONE OF ARWYL\'S STUDENTS' }, () => makeStudent(day + i * 3 + 1), 'watcher'));
    }
    if (awake) jobAt('geri', { named: 'geri' }, () => makeGiller(11));
    // whoever goes round, and at night there is nobody but them
    for (const i of tier > 1 ? [1, 5] : [1]) { const [path, yaw] = ROUND[i], [x, z] = path[path.length - 1]; out.push({ x, z, yaw, build: () => makeGiller(day + i), person: 'physicker', more: { round: i, pause: 3 + i, medic: true, title: 'ONE OF ARWYL\'S GILLERS' } }); }
    u.jobs.filter(j => ['roll', 'stir', 'grind'].includes(j.job) && (awake ? !j.late || tier > 1 : j.job === 'stir')).forEach((j, i) => jobAt(q => q === j, { medic: j.job !== 'stir' }, () => makeGiller(day * 2 + i * 3 + 2)));
    /* The beds: the same faces all day, and others tomorrow. */
    const n = [3, 4, 6, 7, 8][tier];
    u.beds.map((b, i) => ({ b, i, k: (i * 5 + day * 3) % 8 })).sort((p, q) => p.k - q.k).slice(0, n).forEach(({ b, i }) => out.push({ x: b.x, z: b.z, yaw: b.yaw, build: () => makePatient(day + i * 3, undefined, true), person: 'patient', more: { ...still, lies: true, top: MATTRESS, blanket: BLANKETS[i % 4], title: 'SOMEBODY IN BED', bulk: 0.6 } }));
    if (awake) for (let i = 0, k = 1 + tier; i < k; i++) { const s = u.seats[(i * 3 + day) % u.seats.length]; out.push({ ...s, build: () => i % 3 === 1 ? makePatient(day + i + 1, [2, 1][i % 2]) : makeTraveller((day + i * 2) % 5, false, true), person: 'waiting', more: { ...still, title: 'SOMEBODY WAITING' } }); }
    return out;
  },

  pose(game, g, dt, want) {
    if (g.lies) {
      if (g.blanket && !g.cover) { g.cover = cover(g.blanket); g.cover.position.set(g.x, g.top, g.z); g.cover.rotation.y = g.yaw; game.delveRoom.add(g.cover); }
      lie(game, g, dt, want);
      return true;
    }
    if (!g.work) return false;
    work(game, g, dt, want, CRAFT);
    return true;
  },

  tick(game, dt) {
    const u = game.delveRoom.userData, p = game.p;
    // the beds nobody is in are made, and that waits until everybody has been put somewhere
    if (!u.made && game.spots && !game.spots.length) {
      u.made = [];
      for (const b of u.beds) if (!game.guests.some(g => g.lies && g.x === b.x && g.z === b.z)) { const c = cover(BLANKETS[u.made.length % 4]); c.scale.y = 1; flat(c); c.position.set(b.x, MATTRESS, b.z); c.rotation.y = b.yaw; game.delveRoom.add(c); u.made.push(c); }
    }
    for (const c of game.guests) if (c.round !== undefined) {
      if (c.route) { if (!(c.look > 0)) game.walkOn(c, dt); else c.pace = 0; } else if (!(c.look > 0) && (c.pause -= dt) <= 0) {
        c.round = (c.round + 1) % ROUND.length; c.pause = 5 + Math.random() * 7;
        game.sendOff(c, ...ROUND[c.round]);
      }
    }
    /* Four lights go about with him, to the nearest lamps in the room he is in.
       A lamp gives its light up by degrees, so none is ever seen to go out. */
    const here = medicaRoom(p.x, p.z), near = u.lit.map(q => ({ q, d: Math.hypot(q.x - p.x, q.z - p.z) + (q.room === here ? 0 : 4) })).sort((a, b) => a.d - b.d), edge = near[4].d;
    for (let i = 0; i < 4; i++) { const { q, d } = near[i], l = u.lights[i + 1]; l.position.set(q.x, q.y, q.z); l.userData.full = q.power * clamp((edge - d) / 2 + 0.12, 0, 1); }
    const hearth = Math.hypot(u.lights[0].position.x - p.x, u.lights[0].position.z - p.z);
    u.lights[0].userData.full = 1.3 * clamp((11 - hearth) / 4, 0, 1);
  },

  touch(game, u, use) {
    const p = game.p, f = game.f, who = game.nearestPerson(2.2);
    if (who && who.medic && f.hearts < f.maxHearts) { use('ASK TO BE SEEN TO', () => this.mend(game, who)); return true; }
    if (who && who.named === 'clerk' && f.medicaOwes > 0) { use('ASK WHAT YOU OWE', () => this.settle(game)); return true; }
    if (who) return false;
    const close = (q, r) => Math.hypot(q.x - p.x, q.z - p.z) < r;
    if (u.basins.some(q => close(q, 1.15))) { use('WASH YOUR HANDS', () => { game.audio.sfx('splash', { vol: 0.4 }); game.ui.toast('CLEAN  ·  DO IT AGAIN IN A MINUTE'); }); return true; }
    const it = u.looks.filter(q => close(q, q.near)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (it) use('LOOK  ·  ' + it.label, () => { game.audio.sfx('text'); game.ui.dialog(it.title, it.text); });
    return !!it;
  },

  /** Seen to first, and asked for the money afterwards. */
  mend(game, who) {
    const f = game.f, cost = Math.ceil(f.maxHearts - f.hearts) * PER_HEART, name = game.folkName(who);
    game.audio.sfx('text');
    game.ui.choice(name, 'Sit down. Let me look at it.\n\nI can mend that. It will be ' + Money.long(cost, Money.CEALD).toLowerCase() + ', and you may pay when you are well. The clerk in the hall will write it down.', [
      { label: 'HAVE IT SEEN TO', run: () => {
        f.hearts = f.maxHearts; f.medicaOwes += cost;
        game.sky.wakeAt((game.sky.time + 0.5 / 24) % 1);
        game.audio.sfx('save'); game.ui.flash('#000000', 0.9);
        if (f.medicaOwes > LIMIT) { this.toil(game, 'YOUR ACCOUNT WAS LONG, SO YOU WORKED IT OFF'); return; }
        game.ui.bigTitle('MENDED', 'YOU OWE THE MEDICA ' + Money.long(f.medicaOwes, Money.CEALD).toUpperCase());
        game.save();
      } },
      { label: 'IT IS NOTHING', run: () => {} },
    ]);
  },

  settle(game) {
    const f = game.f, owes = f.medicaOwes, hours = Math.ceil(owes / PER_HOUR);
    game.audio.sfx('text');
    game.ui.choice('THE CLERK', 'Here you are. ' + Money.long(owes, Money.CEALD).toLowerCase() + ', for mending.\n\nYou can pay it now. Or you can boil linen and scrub floors until we are even, which I make ' + hours + (hours === 1 ? ' hour.' : ' hours.'), [
      { label: 'PAY  ·  ' + Money.short(owes, Money.CEALD), run: () => {
        if (!game.paysFor(owes, Money.CEALD)) { game.audio.sfx('error'); game.ui.toast('NOT WITH WHAT YOU ARE CARRYING'); return; }
        f.medicaOwes = 0; game.audio.sfx('talent'); game.ui.toast('PAID  ·  THE CLERK DRAWS A LINE THROUGH YOUR NAME'); game.save();
      } },
      { label: 'WORK IT OFF', run: () => this.toil(game, 'THE LINEN IS CLEAN, AND SO IS YOUR ACCOUNT') },
      { label: 'LATER', run: () => {} },
    ]);
  },

  toil(game, line) {
    const f = game.f, hours = Math.ceil(f.medicaOwes / PER_HOUR);
    game.sky.wakeAt((game.sky.time + hours / 24) % 1); f.medicaOwes = 0;
    this.changeShift(game);
    game.audio.sfx('save'); game.ui.flash('#000000', 0.9); game.ui.bigTitle(hours + (hours === 1 ? ' HOUR LATER' : ' HOURS LATER'), line);
    game.save();
  },

  /** Time has gone by: whoever is here now, and the beds with them in. */
  changeShift(game) {
    const u = game.delveRoom.userData;
    for (const c of [...(u.made || []), ...game.guests.map(g => g.cover).filter(Boolean)]) { game.delveRoom.remove(c); c.geometry.dispose(); }
    u.made = null;
    game.newFaces();
  },
};
/* The same blanket with nobody under it. */
function flat(c) {
  const p = c.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.02) p.setY(i, 0.02 + 0.006 * Math.sin(p.getZ(i) * 9));
  c.geometry.computeVertexNormals();
}
