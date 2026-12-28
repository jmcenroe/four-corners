/* ============================================================
   ARTIFICERS — who works in the Fishery, and what he can do there

   The room is `fishery.js`. It says where the work is (`jobs`), and this puts
   somebody at it: fifteen or twenty of them of a morning and twice that in
   the evening. Every one of them has tools in his hands and uses them. Tools
   are laid in the chest's own space and the hands are closed on them after,
   the way instruments are held in `instruments.js`.

   `FISHERY` is what `indoors.js` asks of a room that is not an inn.
   ============================================================ */

import { tickLamps } from './fishery.js';
import { makeArtificer, makeScholar, makeStudent, rest } from './actors.js';
import { bodyMaterial } from './humanoid.js';
import { buildSolid } from './skin.js';
import { lay, grip } from './instruments.js';
import { settle } from './motion.js';
import { mastersOut } from './masters.js';

const THREE = window.THREE;
const PI = Math.PI, TAU = PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = k => k * k * (3 - 2 * k);
const wrap = a => { a %= TAU; return a > PI ? a - TAU : a < -PI ? a + TAU : a; };

/* The hours these two are at work in here. They are out of doors the rest of
   the day, and `folk.js` keeps the same hours, so nobody is in two places. */
export const MANET_IN = [6, 12];
export const FELA_IN = [7, 11.5];
const within = ([a, b], h) => h >= a && h < b;

export const ARTIFICERS = {
  cammar: { key: 'cammar', name: 'CAMMAR', note: '<b>KILVIN\'S SECOND</b> · <b>WATCHES EVERYBODY\'S HANDS</b>', lines: [
    'You are wondering how I lost the eye. I was in a hurry. That is the whole story, and I tell it to everybody who comes in here.',
    'Tie your sleeves back. A sleeve does not know that it is on fire until you do.',
    'Before you light anything, point to the nearest drench. If you have to look for it, you are not ready to light anything.',
    'Good work is slow. Bad work is slow as well, because you have to do it twice.',
  ] },
  jaxim: { key: 'jaxim', name: 'JAXIM', note: '<b>HAS BEEN HERE SINCE BEFORE DAWN</b>', lines: [
    'Is it still morning? I have been on this one piece since yesterday.',
    'Check your seals, sleep, and then check them again. I have been doing it without the sleep, and I do not advise it.',
    'If you want copper wire you had better ask today. I signed for the last long piece.',
  ] },
};
export const SHOP_LINES = [
  'Mind the grates. Everything I drop goes down one of them.',
  'I sold a lamp last month. After the stores took their share I had enough left for a pair of socks.',
  'You get used to the noise. Then you go outside, and you cannot get used to the quiet.',
  'If anybody shouts, do not ask what it is. Go to the door first, and ask when you are out of it.',
  'This is the same rune cut forty times. One of them is wrong, and I do not know which.',
  'Kilvin looked at my work for a long time and said it was sound. I am going to tell my mother.',
  'The stair is safe. Go up and look at the lamps. Everybody does, on their first day.',
  'Do not lean on that. It is either finished or very hot, and I forget which.',
  'I came here to make wonders. So far I have made eleven door hinges.',
  'The glassblowers have the warmest corner in winter. They remember who was kind to them in summer.',
  'Your eyebrows grow back. It takes about two months.',
  'He has been after a lamp that never goes out for ten years. There are fifty up there, and he is not happy with any of them.',
];
const TITLES = { hammer: 'A SMITH AT THE ANVIL', stoke: 'SOMEBODY MINDING A FIRE', blow: 'A GLASSBLOWER', plane: 'A JOINER', pot: 'A POTTER', grind: 'SOMEBODY AT THE WHEEL' };

/* ------------------------------------------------------------
   Tools. Each has the end it is held by near the origin and its length up +y.
   ------------------------------------------------------------ */
const WOOD = 0x9a7448, STEEL = 0x9aa0a8, BLACK = 0x4a4c52;
export const slab = (w, h, d, x, y, z, c) => ({ shape: new THREE.BoxGeometry(w, h, d), c, at: new THREE.Matrix4().makeTranslation(x, y, z) });
export const rod = (a, b, r, c) => ({ path: true, radial: 7, rings: [a, (a + b) / 2, b].map(y => ({ p: [0, y, 0], rx: r, rz: r, c })) });
const ball = (r, y, c) => ({ shape: new THREE.SphereGeometry(r, 10, 8), c, at: new THREE.Matrix4().makeTranslation(0, y, 0) });
const TOOLS = {
  mallet: () => [rod(-0.05, 0.24, 0.012, WOOD), slab(0.075, 0.09, 0.13, 0, 0.24, 0, 0x7a5a38)],
  hammer: () => [rod(-0.05, 0.33, 0.014, WOOD), slab(0.05, 0.055, 0.14, 0, 0.32, 0, BLACK)],
  chisel: () => [rod(-0.13, -0.01, 0.007, STEEL), rod(-0.02, 0.09, 0.014, 0x7a3c28)],
  file: () => [rod(-0.20, -0.06, 0.013, WOOD), slab(0.026, 0.30, 0.008, 0, 0.09, 0, STEEL)],
  tongs: () => [slab(0.010, 0.50, 0.012, -0.012, 0.20, 0, BLACK), slab(0.010, 0.50, 0.012, 0.012, 0.20, 0, BLACK)],
  stylus: () => [rod(-0.075, -0.03, 0.003, STEEL), rod(-0.035, 0.07, 0.006, WOOD)],
  plate: () => [slab(0.15, 0.015, 0.11, 0, 0, 0, 0xb8d4d8), slab(0.11, 0.018, 0.07, 0, 0, 0, 0xd4e6e6)],
  poker: () => [rod(-0.12, 1.15, 0.010, BLACK), rod(-0.12, 0.05, 0.016, WOOD)],
  pipe: () => [rod(0, 1.18, 0.011, STEEL), rod(0.18, 0.62, 0.017, WOOD), ball(0.075, 1.22, 0xffa850)],
  plane: () => [slab(0.30, 0.065, 0.075, 0, 0, 0, 0xb88a58), slab(0.03, 0.09, 0.03, -0.10, 0.06, 0, 0x7a4a2c), slab(0.04, 0.05, 0.04, 0.10, 0.05, 0, 0x7a4a2c)],
  bar: () => [rod(-0.20, 0.20, 0.012, STEEL)],
};
const USES = { chisel: ['mallet', 'chisel'], hammer: ['hammer', 'tongs'], file: ['file'], etch: ['stylus', 'plate'], blow: ['pipe'], stoke: ['poker'], plane: ['plane'], grind: ['bar'], pot: [] };
let MAT = null;
const make = what => { const o = buildSolid(TOOLS[what](), MAT || (MAT = bodyMaterial({ kind: 'wood' }))); o.castShadow = false; return o; };

/* ------------------------------------------------------------
   Working. Everything here is said in metres from where he stands: +z is in
   front of him, +x to his left, and the rig calls his right hand L.
   ------------------------------------------------------------ */
const _M = new THREE.Matrix4(), pool = Array.from({ length: 24 }, () => new THREE.Vector3());
let turn = 0, big = 1, sunk = 0;             // `sunk` is how far a seat has lowered him
const next = () => pool[turn = (turn + 1) % pool.length];
export const at = (x, y, z) => next().set(x / big, (y - sunk) / big, z / big).applyMatrix4(_M);
export const way = (x, y, z) => next().set(x, y, z).transformDirection(_M);
const mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
/** Put `tool` so that the point `along` its length is at `p`, and close a hand
    on it there. */
export function wield(u, side, tool, p, length, fingers, o = {}) {
  const l = way(...length), q = at(...p);
  lay(tool, next().copy(q).addScaledVector(l, -(o.along || 0)), l, way(...(o.face || [0, 0.2, 1])));
  grip(u, side, q, l, way(...fingers), way(side === 'L' ? -0.8 : 0.8, -1, -0.35));
}
export const clasp = (u, side, p, length, fingers) => grip(u, side, at(...p), way(...length), way(...fingers), way(side === 'L' ? -0.8 : 0.8, -1, -0.35));
const AHEAD = [0, -0.35, 1], UNDER = [0, -1, 0.35];
/* Up slowly and down fast. `c` goes from 0 to 1 and the blow lands at 1. */
const swing = c => c < 0.70 ? smooth(c / 0.70) : 1 - Math.pow((c - 0.70) / 0.30, 2);

const WORK = {
  chisel(u, [mallet, chisel], s) {
    const r = lerp(0.2, swing(s.beat), s.busy);
    wield(u, 'R', chisel, [0.04, 1.045, 0.41], [0.10, 1, -0.35], [-0.5, -0.1, 1]);
    wield(u, 'L', mallet, mix([-0.17, 1.13, 0.31], [-0.20, 1.24, 0.27], r), mix([0.86, 0.02, 0.28], [0.55, 0.85, 0.05], r), AHEAD);
  },
  hammer(u, [hammer, tongs], s) {
    const r = lerp(0.1, swing(s.beat), s.busy);
    wield(u, 'R', tongs, [0.20, 0.99, 0.36], [-0.42, -0.16, 1], UNDER);
    wield(u, 'L', hammer, mix([-0.15, 1.00, 0.36], [-0.27, 1.42, 0.20], r), mix([0.40, -0.08, 0.90], [0.10, 0.95, -0.30], r), mix([0, -0.8, 0.4], [0.2, 0.1, 1], r));
  },
  file(u, [file], s) {
    const z = 0.40 + 0.055 * Math.sin(s.t * 5.2) * s.busy;
    wield(u, 'L', file, [-0.05, 1.07, z - 0.12], [0.12, 0.02, 1], UNDER, { along: -0.13, face: [0, 1, 0] });
    clasp(u, 'R', [-0.02, 1.085, z + 0.10], [0.12, 0.02, 1], UNDER);
  },
  etch(u, [stylus, plate], s) {
    const a = s.t * 1.7, x = Math.sin(a) * 0.022 * s.busy, z = Math.cos(a * 1.6) * 0.014 * s.busy;
    lay(plate, at(0.05, 1.045, 0.40), way(0, 1, -0.30), way(0, 0.30, 1));
    clasp(u, 'R', [0.125, 1.045, 0.38], [0.2, 0.3, 1], [-1, 0.1, 0.2]);
    wield(u, 'L', stylus, [0.01 + x, 1.125, 0.375 + z], [-0.32, 0.88, -0.35], [0.4, -0.4, 1]);
  },
  blow(u, [pipe], s) {
    const p = next().copy(u.head.position).add(u.neck.position), y = p.y - 0.045 * u.head.scale.y, l = way(0, -0.30, 1);
    lay(pipe, next().set(0, y, p.z + 0.150), l, way(Math.cos(s.t * 1.8), Math.sin(s.t * 1.8), 0));
    const on = d => next().copy(pipe.position).addScaledVector(l, d);
    grip(u, 'L', on(0.30), l, way(0.2, -1, 0.3), way(-0.8, -1, -0.3)); grip(u, 'R', on(0.50), l, way(-0.2, 0.9, 0.3), way(0.8, -1, -0.3));
  },
  stoke(u, [poker], s) {
    const z = 0.09 * Math.sin(s.t * 1.5) * s.busy;
    wield(u, 'L', poker, [-0.14, 1.06, 0.20 + z], [0.10, -0.13, 1], UNDER);
    clasp(u, 'R', [-0.105, 1.01, 0.52 + z], [0.10, -0.13, 1], UNDER);
  },
  plane(u, [plane], s) {
    const x = 0.17 * Math.sin(s.t * 2.6) * s.busy;
    lay(plane, at(x, 1.055, 0.42), way(0, 1, 0), way(0, 0, 1));
    clasp(u, 'L', [x - 0.10, 1.12, 0.41], [0.1, 1, 0], AHEAD); clasp(u, 'R', [x + 0.10, 1.12, 0.42], [-0.1, 1, 0], AHEAD);
  },
  grind(u, [bar], s) {
    const x = 0.05 * Math.sin(s.t * 1.9) * s.busy;
    lay(bar, at(x, 1.0, 0.40), way(1, 0, 0), way(0, 1, 0));
    clasp(u, 'L', [x - 0.13, 1.0, 0.40], [1, 0, 0], AHEAD); clasp(u, 'R', [x + 0.13, 1.0, 0.40], [1, 0, 0], AHEAD);
  },
  pot(u, tools, s) {
    const w = 0.012 * Math.sin(s.t * 1.1) * s.busy, y = 0.84 + 0.03 * Math.sin(s.t * 0.6);
    for (const q of [-1, 1]) clasp(u, q < 0 ? 'L' : 'R', [q * (0.135 + w), y + 0.02, 0.57], [-q * 0.1, 1, 0], [-q * 0.25, -0.2, 1]);
  },
};
/* How far he bends to it, and how fast the blows come. */
const LEAN = { chisel: 0.26, hammer: 0.20, file: 0.24, etch: 0.30, blow: 0.04, stoke: 0.16, plane: 0.30, grind: 0.24, pot: 0.34 }, BLOWS = { chisel: 1.7, hammer: 0.95 };

/* A trade is what is done with the hands (`does`), the tools of it (`uses`,
   `make`), how far he bends to it (`lean`), and what lands and how often
   (`blows`, `ring`). The Medica has one of its own, in `physickers.js`. */
const SHOP = { does: WORK, uses: USES, lean: LEAN, blows: BLOWS, make, ring };
export function work(game, g, dt, want, trade = SHOP) {
  const u = g.obj.userData, t = game.time, { own } = g, near = g.look > 0;
  if (!g.tools) { g.tools = trade.uses[g.work].map(trade.make); for (const k of g.tools) u.chest.add(k); g.beat = own; g.busy = 1; }
  // he works for a while, stops to look at it, and goes on; and he stops for anybody who speaks to him
  const on = !near && Math.sin(t * 0.23 + own * 40) > -0.72;
  g.busy += ((on ? 1 : 0) - g.busy) * (1 - Math.exp(-5 * dt));
  g.eye = (g.eye || 0) + ((near ? clamp(want, -1.2, 1.2) : 0) - (g.eye || 0)) * (1 - Math.exp(-4 * dt));
  if (trade.blows[g.work] && on) { g.beat += dt * trade.blows[g.work] * (0.9 + own * 0.2); if (g.beat >= 1) { g.beat %= 1; trade.ring(game, g); } }
  const T = t + own * 31, slow = Math.sin(T * 0.9);
  g.face = g.yaw; g.wx = g.x; g.wz = g.z;
  g.obj.position.set(g.x, g.y + (g.sit ? g.drop : 0), g.z); g.obj.rotation.y = g.face;
  rest(u); u.spine.rotation.set(0, 0, 0);
  const lean = trade.lean[g.work] * (1 - 0.35 * Math.min(1, Math.abs(g.eye)));
  if (g.sit) {
    for (const [leg, knee, foot, q] of [[u.legL, u.kneeL, u.footL, -1], [u.legR, u.kneeR, u.footR, 1]]) { leg.rotation.set(-1.48, 0, q * 0.42); knee.rotation.x = 1.50; foot.rotation.x = 0; }
  } else {
    // one foot forward and the knee over it
    u.legL.rotation.set(0.10, 0, -0.07); u.kneeL.rotation.x = 0.06; u.footL.rotation.x = -0.16;
    u.legR.rotation.set(-0.20, 0, 0.07); u.kneeR.rotation.x = 0.24; u.footR.rotation.x = -0.04;
  }
  u.hips.rotation.set(lean * 0.35, 0, 0);
  if (!g.sit) { u.legL.rotation.x -= lean * 0.35; u.legR.rotation.x -= lean * 0.35; }
  u.chest.rotation.set(lean * 0.65 + 0.012 * slow, (g.work === 'hammer' ? 0.10 * (1 - swing(g.beat)) : 0) + g.eye * 0.15, 0);
  u.neck.rotation.set(g.work === 'blow' ? 0 : 0.20 * (1 - Math.abs(g.eye) * 0.6) - (near ? lean + 0.10 : 0), g.eye * 0.75, 0.02 * slow);
  u.chest.updateWorldMatrix(true, false);
  _M.copy(u.chest.matrixWorld).invert().multiply(g.obj.matrixWorld);
  big = g.obj.scale.y; sunk = g.sit ? g.drop : 0;
  trade.does[g.work](u, g.tools, { t: T, beat: g.beat, busy: g.busy, g });
  settle(u, 'work', 0.3, dt);
}

/* What a blow sounds like from where he is. One at a time, and never two
   within a tenth of a second. */
function ring(game, g) {
  const p = game.p, d = Math.hypot(g.x - p.x, g.z - p.z, (p.y - g.y) * 0.6), v = 1 - d / 17;
  if (v <= 0 || game.time - (game.rang || 0) < 0.11 || game.state !== 'play') return;
  game.rang = game.time;
  game.audio.sfx(g.work === 'hammer' ? 'anvil' : 'chisel', { vol: v * v });
}

/* ------------------------------------------------------------
   The Fishery, as a place to be in
   ------------------------------------------------------------ */
/* Cammar's round: down one side of the middle aisle and up the other, with a
   look at somebody's table wherever there is one. */
const ROUND = [[-1.95, 6.6, -PI / 2], [-1.95, 3.4, -PI / 2], [-1.95, -3.0, -PI / 2], [1.95, -4.9, PI / 2], [1.95, 0.2, PI / 2], [1.95, 3.4, PI / 2], [1.95, 8.0, 0]];

export const FISHERY = {
  subtitle: 'FIFTY LAMPS, AND HE IS NOT HAPPY WITH ANY OF THEM',
  mood: 'university', talk: 0.30,

  /** Everybody who is there at this hour, the ones with names first. */
  crew(game, u) {
    const h = game.sky.hour, day = game.sky.day, out = [], still = { fixed: true };
    const post = (who, job, more, build = () => makeScholar(who)) => out.push({ x: job.x, z: job.z, yaw: job.yaw, build, person: 'artificer', more: { ...still, named: who, work: job.job, ...more } });
    const named = who => u.jobs.find(j => j.named === who);
    if (!mastersOut(day, h).some(o => o.master.key === 'kilvin') && h > 5 && h < 23.5) post('kilvin', named('kilvin'));
    if (within(MANET_IN, h)) post('manet', named('manet'));
    if (within(FELA_IN, h)) post('fela', named('fela'), {}, () => makeScholar('felaAtWork'));
    const [x, z, yaw] = ROUND[0];
    out.push({ x, z, yaw, build: () => makeScholar('cammar'), person: 'artificer', more: { named: 'cammar', stop: 0, pause: 4 } });
    const free = u.jobs.filter(j => !j.named).map(j => ({ j, k: Math.random() + (j.late ? 0.8 : 0) - (TITLES[j.job] ? 0.6 : 0) })).sort((a, b) => a.k - b.k).map(q => q.j);
    const bench = free.find(j => j.job === 'file');
    post('jaxim', bench); free.splice(free.indexOf(bench), 1);
    /* Fifteen or twenty of a morning and twice as many of an evening, on a
       machine that can carry them, and a few who never go to bed. */
    const many = Math.round([7, 9, 12, 15, 17][game.perfTier] * (h < 5.5 || h > 23 ? 0.35 : h > 17 ? 1.9 : 1));
    free.slice(0, many).forEach((j, i) => {
      const kind = day * 3 + i;
      out.push({ x: j.x, z: j.z, yaw: j.yaw, sit: j.sit, build: () => j.job === 'etch' && i % 3 === 0 ? makeStudent(kind) : makeArtificer(kind), person: 'artificer', more: { ...still, work: j.job, title: TITLES[j.job] || 'AN ARTIFICER' } });
    });
    return out;
  },

  /** One of them at work. False for anybody who is only standing or walking. */
  pose(game, g, dt, want) { if (!g.work) return false; work(game, g, dt, want); return true; },

  tick(game, dt) {
    tickLamps(game.time);
    const c = game.guests.find(g => g.named === 'cammar');
    if (c) {
      if (c.route) { if (!(c.look > 0)) game.walkOn(c, dt); else c.pace = 0; } else if (!(c.look > 0) && (c.pause -= dt) <= 0) {
        c.stop = (c.stop + 1) % ROUND.length; c.pause = 4 + Math.random() * 6;
        game.sendOff(c, [ROUND[c.stop]], ROUND[c.stop][2]);
      }
    }
    const u = game.delveRoom.userData, w = u.pour;
    if (!w) return;
    /* Down it comes: a moment to reach the floor, a while running, and thin at
       the end. */
    w.t += dt;
    const fall = clamp(w.t / 0.28, 0, 1), end = clamp((w.t - 2.4) / 0.5, 0, 1);
    w.mesh.visible = end < 1; w.mesh.scale.set(1 - end * 0.8, fall, 1 - end * 0.8); w.mesh.position.set(w.x, 2.14 * (1 - fall / 2), w.z);
    w.mesh.rotation.y = game.time * 9;
    w.pool.visible = w.t > 0.25; w.pool.scale.setScalar(0.3 + 1.0 * smooth(clamp(w.t / 1.6, 0, 1))); w.pool.position.set(w.x, 0.012, w.z); w.pool.material.opacity = 0.42 * (1 - clamp((w.t - 5) / 9, 0, 1));
    if (w.t > 0.3 && !w.wet && w.t < 2.4 && Math.hypot(game.p.x - w.x, game.p.z - w.z) < 0.6) { w.wet = true; game.ui.toast('VERY COLD, AND A GREAT DEAL OF IT'); }
    if (w.t > 14) { w.pool.visible = false; u.pour = null; }
  },

  /** What is near him to look at or to pull. True if there was something. */
  touch(game, u, use) {
    const p = game.p, near = (q, r) => Math.hypot(q.x - p.x, q.z - p.z) < r, read = q => () => { game.audio.sfx('text'); game.ui.dialog(q.title || q.name, q.text); };
    if (p.y > u.walk - 1) {
      const lamp = u.overhead.filter(q => q.text && Math.hypot(q.x - p.x, q.z - p.z) < 3.4).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
      if (lamp) use('LOOK AT THE LAMP  ·  ' + lamp.name, read(lamp));
      return !!lamp;
    }
    if (p.y > 0.5) return false;
    if (game.nearestPerson(1.5)) return false;
    const tank = u.tanks.find(q => near({ x: q.x + 0.72, z: q.z }, 1.15));
    if (tank) { if (!u.pour || u.pour.t > 3.5) use('PULL THE HANDLE', () => this.drench(game, u, tank)); return true; }
    const it = u.looks.find(q => near(q, q.near));
    if (it && it.ledger) use(it.label, () => { game.audio.sfx('text'); game.storesLedger(it); });
    else if (it) use('LOOK  ·  ' + it.label, read(it));
    return !!it;
  },

  drench(game, u, tank) {
    if (!u.water) {
      const blue = (opacity, o) => new THREE.MeshBasicMaterial({ color: 0xa8cfe0, transparent: true, opacity, depthWrite: false, ...o });
      const fall = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.30, 2.14, 9, 1, true), blue(0.5, { side: THREE.DoubleSide })), pool = new THREE.Mesh(new THREE.CircleGeometry(1, 28).rotateX(-PI / 2), blue(0.4, { color: 0x1c2a30, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
      fall.renderOrder = 6; pool.renderOrder = 2; fall.userData.noOutline = pool.userData.noOutline = true;
      game.delveRoom.add(fall, pool); u.water = [fall, pool];
    }
    u.pour = { x: tank.x, z: tank.z, t: 0, mesh: u.water[0], pool: u.water[1] };
    game.audio.sfx('splash'); game.audio.sfx('iron', { vol: 0.5 });
  },
};
