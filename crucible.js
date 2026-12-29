/* ============================================================
   THE CRUCIBLE — the inside of the alchemists' hall

     the hall          aprons, a basin, and a notice that is worth reading
     the laboratory    six stone tables, a flue over every burner, and in the
                       middle of it Anisat, who teaches chemistry
     the lecture room  Master Mandrag, when he is not out on the grounds
     the stills        a furnace, two coppers and a vat
     the stores        everything in jars, and who hands it out
     the scrubbing room  a stone sink, and a chain to pull if you are on fire
     a workroom        with Simmon in it, and a shallow iron pan

   What the books say of it and what is ours is in LORE.md. The rooms are laid
   by `halls.js`; hearing Mandrag is `student.js`, and the people are in
   `alchemists.js`. He comes in at +z looking toward -z.
   ============================================================ */

import { L, STEP_IN, drips } from './masonry.js';
import { kit, finish, floorOf } from './rooms.js';
import { shell, baseOf, roomAt, clean, painted, DARK, BRASS } from './halls.js';
import { slate, chalk } from './mains.js';
import { makeFlare } from './fire.js';

const PI = Math.PI;
const OAK = 0x7a5c42, LEAD = 0x5a5f64, COPPER = 0xb8734a, TOP = 0x44474a;
/* No two walls in here are one colour, and nobody painted any of them. */
const STAINED = [0x8d9484, 0x9a8c78, 0x8a8a96, 0x9a8a5e, 0x94807a, 0x7f9490];
const LIME = 0xb6ac94;

export const ROOMS = {
  hall: { x0: -6.5, x1: 6.5, z0: 7.2, z1: 11.5, high: 3.9, low: [L.ASHLAR, STAINED[1]], dado: 1.5, wall: [L.PLASTER, LIME], floor: [L.FLAG, 0x8c867a], beams: 0x4a382a, name: 'THE CRUCIBLE' },
  lab: { x0: -6.5, x1: 6.5, z0: -5, z1: 7, high: 4.8, low: [L.ASHLAR, STAINED[0]], dado: 1.9, wall: [L.PLASTER, 0xa8a894], floor: [L.FLAG, 0x827f76], roof: 0x9a9484, beams: 0x4a382a, name: 'THE LABORATORY' },
  store: { x0: -12.5, x1: -6.7, z0: 3.2, z1: 11.5, high: 3.3, wall: [L.RUBBLE, 0xa09a8c], floor: [L.FLAG, 0x7e7a70], name: 'THE STORES' },
  stills: { x0: -12.5, x1: -6.7, z0: -5, z1: 3, high: 4.4, low: [L.BRICK, 0x8a6250], dado: 1.6, wall: [L.ASHLAR, STAINED[4]], floor: [L.FLAG, 0x78736a], beams: 0x3c2e24, name: 'THE STILLS' },
  lecture: { x0: 6.7, x1: 14.2, z0: -2.5, z1: 11.5, high: 4.3, low: [L.PLANK, 0x6e543e], dado: 1.4, wall: [L.PLASTER, 0xb0a88c], floor: [L.PLANK, 0x86694e], beams: 0x4a382a, name: 'A LECTURE ROOM' },
  simmon: { x0: -6.5, x1: -0.1, z0: -10.5, z1: -5.2, high: 3.2, low: [L.ASHLAR, STAINED[5]], dado: 1.2, wall: [L.PLASTER, LIME], floor: [L.FLAG, 0x8a857a], name: 'A WORKROOM' },
  wash: { x0: 0.1, x1: 6.5, z0: -10.5, z1: -5.2, high: 3.2, wall: [L.ASHLAR, STAINED[2]], floor: [L.FLAG, 0x7c7c7a], name: 'THE SCRUBBING ROOM' },
};
export const DOORS = [
  ['z', 7.1, 0, 2.4], ['x', -6.6, 9.6, 1.3], ['x', 6.6, 9.4, 1.5], ['x', 6.6, 2.4, 1.3], ['x', -6.6, -1.7, 1.4], ['z', 3.1, -9.6, 1.3], ['z', -5.1, -4.4, 1.2], ['z', -5.1, 4.4, 1.3],
];
export const crucibleRoom = (x, z) => roomAt(ROOMS, x, z);
/** Where he gets up from after a lecture: the side of the room, by the wall. */
export const RAIL = { x: 7.6, z: 7.4 };
/** Simmon's pan, and the top of the table that it is on. */
export const PAN = { x: -3.0, y: 0.90, z: -7.9 };
/** The tables in the laboratory: the middle of each, and half of it. */
export const TABLES = [-0.9, 1.75, 4.4].flatMap(z => [-3.1, 3.1].map(x => ({ x, z, hw: 1.95, hd: 0.43 })));

/** Glass, and what goes with it. Everything stands on `y`, in the mason's frame. */
export function glassware(k) {
  const { m, rnd, pick } = k, IRON = 0x34363a;
  const TINTS = [0x5a8a5a, 0x9a6a2a, 0x4a6a9a, 0x8a4a4a, 0xb0a040, 0x7a5a8a, 0x8ab0b0], G = 0xb4c8c8;
  const turned = (x, y, z, ring, n, lay, tint, o) => m.turned(x, y, z, ring, n, lay, tint, o), g = {};
  /* A flask with a flat foot, and something in the bottom third of it. */
  g.flask = (x, y, z, s = 1, tint = pick(TINTS)) => { turned(x, y, z, [[0.062 * s, 0], [0.066 * s, 0.012 * s], [0.045 * s, 0.065 * s]], 9, L.GLASS, tint, { sh: 1.05 }); turned(x, y, z, [[0.045 * s, 0.065 * s], [0.018 * s, 0.125 * s], [0.018 * s, 0.175 * s], [0.024 * s, 0.18 * s]], 9, L.GLASS, G, { lid: L.GLASS }); };
  g.round = (x, y, z, s = 1, tint = pick(TINTS)) => { turned(x, y, z, [[0.01 * s, 0], [0.055 * s, 0.022 * s], [0.070 * s, 0.065 * s]], 10, L.GLASS, tint); turned(x, y, z, [[0.070 * s, 0.065 * s], [0.052 * s, 0.112 * s], [0.018 * s, 0.13 * s], [0.018 * s, 0.21 * s], [0.024 * s, 0.215 * s]], 10, L.GLASS, G, { lid: L.GLASS }); };
  g.bottle = (x, y, z, r = 0.04, h = 0.18, tint = pick(TINTS)) => turned(x, y, z, [[r, 0], [r, h * 0.62], [r * 0.4, h * 0.78], [r * 0.4, h * 0.92], [r * 0.55, h]], 8, L.GLASS, tint, { lid: L.PLANK });
  g.jar = (x, y, z, r = 0.09, h = 0.24, tint = 0xa89c86) => { turned(x, y, z, [[r * 0.8, 0], [r, h * 0.3], [r, h * 0.75], [r * 0.66, h * 0.9], [r * 0.7, h]], 11, L.ASHLAR, tint, { lid: L.CLOTH, lidTint: 0xd8cca8, sh: [0.75, 1, 1, 0.9, 1] }); };
  g.rack = (x, y, z, n = 6) => { m.box(x, y + 0.02, z, n * 0.036 + 0.04, 0.02, 0.07, L.PLANK, OAK); m.box(x, y + 0.09, z, n * 0.036 + 0.04, 0.012, 0.07, L.PLANK, OAK); for (const q of [-1, 1]) m.box(x + q * (n * 0.018 + 0.014), y + 0.06, z, 0.012, 0.12, 0.07, L.PLANK, OAK); for (let i = 0; i < n; i++) { const a = x + (i - (n - 1) / 2) * 0.036; turned(a, y + 0.03, z, [[0.006, 0], [0.011, 0.01], [0.011, 0.05]], 6, L.GLASS, pick(TINTS)); turned(a, y + 0.08, z, [[0.011, 0], [0.011, 0.075]], 6, L.GLASS, G, { lid: L.GLASS }); } };
  /* Gas out of a brass tap, a flame you can hardly see, and what stands over it. */
  g.burner = (x, y, z, o = {}) => {
    turned(x, y, z, [[0.05, 0], [0.045, 0.012], [0.012, 0.022], [0.012, 0.10]], 9, L.IRON, BRASS); k.burner(x, y + 0.130, z, 0.017);
    for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3 + 0.5; m.box(x + Math.sin(a) * 0.085, y + 0.10, z + Math.cos(a) * 0.085, 0.009, 0.20, 0.009, L.IRON, IRON); }
    turned(x, y + 0.195, z, [[0.095, 0], [0.095, 0.010]], 12, L.IRON, IRON, { lid: L.IRON });
    if (!o.bare) g.round(x, y + 0.206, z, o.size || 1.1, o.tint);
  };
  /* A glass with a long neck bent over, and what it drips into. */
  g.retort = (x, y, z, way = 1) => {
    g.burner(x, y, z, { bare: true }); turned(x, y + 0.206, z, [[0.01, 0], [0.07, 0.03], [0.085, 0.08], [0.06, 0.13], [0.03, 0.155], [0.001, 0.165]], 10, L.GLASS, pick(TINTS));
    m.box(x + way * 0.17, y + 0.285, z, 0.32, 0.026, 0.026, L.GLASS, G, { lean: -way * 0.42 }); g.flask(x + way * 0.33, y, z, 0.95);
  };
  g.scales = (x, y, z) => { turned(x, y, z, [[0.09, 0], [0.02, 0.03], [0.014, 0.28]], 10, L.IRON, BRASS); m.box(x, y + 0.28, z, 0.36, 0.012, 0.012, L.IRON, BRASS, { lean: 0.05 }); for (const q of [-1, 1]) { m.box(x + q * 0.17, y + 0.20, z, 0.004, 0.15, 0.004, L.IRON, BRASS); turned(x + q * 0.17, y + 0.115, z, [[0.01, 0], [0.055, 0.016]], 10, L.IRON, BRASS); } };
  g.mortar = (x, y, z) => turned(x, y, z, [[0.07, 0], [0.05, 0.03], [0.095, 0.08], [0.11, 0.15], [0.095, 0.15], [0.05, 0.08]], 14, L.PLASTER, 0xe4e2da, { lid: L.EARTH, lidTint: pick([0x6a5a3a, 0x8a8a4a, 0x7a3a2a]) });
  g.shelf = (len, y, z = 0.15, deep = 0.28) => { m.as('trim', () => m.box(0, y - 0.02, z, len, 0.04, deep, L.PLANK, DARK, { skip: 'b' })); };
  g.row = (len, y, what, z = 0.15) => { for (let e = -len / 2 + 0.12; e < len / 2 - 0.08; e += 0.13 + rnd() * 0.10) { if (rnd() < 0.10) continue; if (what === 'jars') { g.jar(e, y, z, 0.05 + rnd() * 0.03, 0.15 + rnd() * 0.12, pick([0xa89c86, 0x8a7a68, 0xc0b8a4, 0x6e6a62])); e += 0.05; } else if (rnd() < 0.18) g.flask(e, y, z, 1.1); else g.bottle(e, y, z, 0.032 + rnd() * 0.022, 0.14 + rnd() * 0.12); } };
  return g;
}

export function makeCrucible(seed = 23) {
  const k = kit(seed), { m, rnd, pick } = k, H = shell(k, ROOMS, DOORS, { room: 'hall', side: 'front', u: 0, w: 1.6 });
  const { on, look, job, lamp, box, world } = H, desks = [], glass = glassware(k);
  const fine = fn => m.as('fine', fn), trim = fn => m.as('trim', fn);
  /* Something has seeped down this wall for years, from the ceiling: `h` is how far. */
  const run = (x, y, w, h, tint) => drips(m, x, y, w, h, tint, 0.012);
  const flue = (x, y, z, r, top) => m.turned(x, y, z, [[r, 0], [r, top - y]], 9, L.IRON, LEAD);

  /* ---------------- the hall ---------------- */
  on('hall', 'back', -3.9, () => {
    trim(() => { m.box(0, 1.72, 0.05, 3.4, 0.12, 0.05, L.BEAM, DARK, { skip: 'b' }); for (let i = 0; i < 9; i++) m.box(-1.5 + i * 0.375, 1.72, 0.12, 0.03, 0.03, 0.12, L.BEAM, OAK); });
    for (let i = 0; i < 9; i++) {
      if (i === 3 || i === 7) continue;
      const x = -1.5 + i * 0.375, t = pick([0x6a4a30, 0x5a4230, 0x7a5a3c, 0x4e4438]), w = 0.15 + rnd() * 0.02;
      m.quad([x - w, 0.72, 0.07], [x + w, 0.70, 0.07], [x + 0.055, 1.71, 0.15], [x - 0.055, 1.71, 0.15], L.CLOTH, t, { sh: [0.7, 0.7, 1, 1] });
      fine(() => { for (let j = 0; j < 3; j++) m.box(x + (rnd() - 0.5) * 0.18, 0.95 + rnd() * 0.35, 0.115, 0.05, 0.05, 0.02, L.CLOTH, pick([0x1c1612, 0x2a2018, 0x3a3a24]), { tip: -0.08, lean: rnd() }); });
    }
    look(0, 0.5, 1.6, 'THE APRONS', 'Leather, all of them, and all with holes in the front. Each hole is somebody who was standing too close.\n\nTwo of the pegs are empty. One has a name under it, crossed out.', 'THE CRUCIBLE');
  });
  on('hall', 'back', 3.9, () => {
    m.box(0, 1.85, 0.03, 1.9, 1.45, 0.05, L.PLANK, 0x5c4632, { skip: 'b' });
    look(0, 0.4, 1.7, 'THE NOTICE', 'WHAT TO DO IF YOU SMELL:\n\nALMONDS. Open a window.\nVINEGAR. Somebody has spilled the vinegar.\nPEARS. Sit down before you fall down.\nVIOLETS. Leave by the nearest door. Do not go back for your cloak.\n\nIF YOU SMELL NOTHING AT ALL, and you could a minute ago, tell somebody at once.', 'THE CRUCIBLE');
  });
  on('hall', 'front', 3.9, () => H.settle(3.4, OAK)); on('hall', 'front', -4.4, () => H.settle(2.4, OAK));
  for (const u of [-2.0, 2.0]) on('hall', 'front', u, () => k.window(0, 1.7, 0.8, 1.5, DARK));

  /* ---------------- the laboratory ---------------- */
  const { lab } = ROOMS;
  TABLES.forEach((t, n) => m.at(t.x, 0, t.z, 0, () => {
    m.box(0, 0.86, 0, t.hw * 2, 0.12, t.hd * 2, L.FLAG, TOP); for (const q of [-1, 1]) m.box(q * (t.hw - 0.34), 0.40, 0, 0.30, 0.80, t.hd * 2 - 0.16, L.ASHLAR, STAINED[(n + (q > 0 ? 1 : 3)) % 6], { skip: 'ud', foot: 0.7 });
    box(0, 0, t.hw + 0.02, t.hd + 0.02, 1.0);
    trim(() => { m.box(0, 0.40, 0, t.hw * 2 - 0.9, 0.04, 0.5, L.PLANK, OAK); m.box(0, 0.955, -0.30, t.hw * 2 - 0.4, 0.026, 0.026, L.IRON, BRASS);       // the gas goes along the back
      for (const x of [-0.95, 0.95]) { m.turned(x, 1.86, -0.08, [[0.36, 0], [0.34, 0.03], [0.12, 0.26], [0.075, 0.32]], 14, L.IRON, LEAD); m.turned(x, 1.86, -0.08, [[0.10, 0.26], [0.33, 0.02], [0.36, 0]], 14, L.IRON, 0x2c2e30); flue(x, 2.16, -0.08, 0.075, lab.high); } });
    fine(() => {
      for (const x of [-0.95, 0.95]) { if ((n + (x > 0 ? 1 : 0)) % 3 === 2) glass.retort(x - 0.05, 0.92, -0.10, 1); else glass.burner(x, 0.92, -0.10); }
      for (let i = 0; i < 5; i++) glass.bottle(-1.75 + i * 0.09, 0.42, (i & 1) * 0.1, 0.035, 0.2);
      glass.rack(0.02, 0.92, -0.16, 7); if (n % 2) glass.scales(1.62, 0.92, -0.14); else H.books(1.62, 0.92, -0.10, 3);
    });
    /* Three can work at one. Each kind of work has its own things in front of it. */
    [-1.35, 0, 1.35].forEach((x, i) => {
      const what = ['pour', 'write', 'grind', 'write', 'pour', 'write', 'grind', 'pour', 'write'][(n * 3 + i + (n >> 1)) % 9];
      fine(() => { if (what === 'pour') { glass.flask(x + 0.03, 0.92, 0.33, 1.15); glass.bottle(x + 0.32, 0.92, 0.18); H.paper(x - 0.30, 0.92, 0.22, 0.2); } else if (what === 'grind') glass.mortar(x, 0.92, 0.30); else { H.paper(x + 0.05, 0.92, 0.28, 0.1); H.paper(x - 0.16, 0.92, 0.25, -0.2); H.ink(x + 0.28, 0.92, 0.18); } });
      job(what, x, 0.80, PI, { high: 0.93, lab: true });
    });
  }));
  m.at(0, 0, -3.35, 0, () => {                                   // Anisat's own table
    m.box(0, 0.86, 0, 3.0, 0.12, 0.80, L.FLAG, TOP); for (const q of [-1, 1]) m.box(q * 1.16, 0.40, 0, 0.34, 0.80, 0.66, L.ASHLAR, STAINED[q > 0 ? 0 : 5], { skip: 'ud', foot: 0.7 }); box(0, 0, 1.52, 0.42, 1.0);
    m.box(0, 0.44, 0.30, 2.0, 0.72, 0.04, L.PLANK, OAK);
    fine(() => {
      H.ledger(0.02, 0.92, -0.12); H.ink(0.46, 0.92, -0.05); for (let i = 0; i < 3; i++) H.books(-1.18 + i * 0.30, 0.92, 0.06, 3 - i); glass.burner(1.18, 0.92, 0.05);
      m.box(0.80, 1.18, 0.10, 0.012, 0.52, 0.012, L.IRON, 0x34363a); m.box(0.80, 0.93, 0.10, 0.16, 0.02, 0.12, L.IRON, 0x34363a); m.turned(0.86, 1.10, 0.10, [[0.004, 0], [0.012, 0.03], [0.012, 0.36]], 7, L.GLASS, 0xb4c8c8); m.box(0.83, 1.32, 0.10, 0.07, 0.014, 0.014, L.IRON, BRASS); glass.flask(0.86, 0.92, 0.10, 0.9, 0xb86a8a);
    });
    job('tells', 0, -0.88, 0, { named: 'anisat', high: 0.96 });
  });
  on('lab', 'back', 0, () => { m.box(0, 2.1, 0.03, 3.6, 1.55, 0.05, L.BEAM, DARK, { skip: 'b' }); m.box(0, 1.30, 0.10, 3.6, 0.05, 0.14, L.PLANK, DARK, { skip: 'b' }); });
  for (const [side, u, len] of [['left', 4.0, 3.4], ['right', -2.6, 2.8], ['right', 5.4, 2.4]]) on('lab', side, u, () => { for (const y of [1.45, 1.92, 2.39]) { glass.shelf(len, y); fine(() => glass.row(len, y, 'glass')); } });
  on('lab', 'left', -3.7, () => { run(0.4, 4.78, 1.1, 2.0, 0x8c9c80); }); on('lab', 'right', 0.4, () => run(0, 4.78, 1.3, 2.3, 0x9a8a90)); on('lab', 'back', 2.9, () => run(-0.1, 4.78, 0.8, 1.6, 0x8a989a));
  m.at(-5.95, 0, 6.45, 0, () => {                                   // the water, off by itself in a corner
    m.turned(0, 0.34, 0, [[0.30, 0], [0.32, 0.05], [0.32, 1.02], [0.29, 1.08], [0.12, 1.18], [0.12, 1.24]], 18, L.IRON, 0xa8b0b4, { lid: L.IRON }); trim(() => { for (const a of [0.8, 2.9, 5]) m.box(Math.sin(a) * 0.24, 0.17, Math.cos(a) * 0.24, 0.05, 0.34, 0.05, L.IRON, 0x34363a, { skip: 'u' }); for (const y of [0.52, 1.2]) m.turned(0, y, 0, [[0.326, 0], [0.33, 0.04]], 18, L.IRON, BRASS); });
    fine(() => { m.box(0.20, 0.52, -0.30, 0.03, 0.03, 0.12, L.IRON, BRASS, { yaw: -0.6 }); m.box(0.23, 0.57, -0.34, 0.09, 0.015, 0.02, L.IRON, BRASS, { yaw: -0.6 }); }); const [x, y, z] = world(0, 0, 0); k.post(x, z, 0.36, y, y + 1.5);
    look(0.1, -0.1, 1.4, 'THE WATER', 'A steel tank as tall as your chest, with a tap. There is one just like it in the Fishery. The water in it has been boiled and caught again until there is nothing in it but water.\n\nA card says: THIS IS THE ONLY THING IN THE ROOM THAT YOU MAY DRINK.', 'THE LABORATORY');
  });

  /* ---------------- the stores ---------------- */
  on('store', 'left', 7.4, () => { for (const y of [0.18, 0.72, 1.26, 1.80, 2.34]) { glass.shelf(7.6, y, 0.18, 0.34); fine(() => glass.row(7.6, y, y < 1 ? 'jars' : rnd() < 0.4 ? 'jars' : 'glass', 0.18)); } box(0, 0.18, 3.8, 0.18, 2.8);
    look(0.9, 0.4, 1.6, 'THE BOTTOM SHELF', 'Stone jars, sealed with wax. NAPHTHA. SULFURJACK. TWICELIME. They are on the bottom shelf so that they do not have far to fall.\n\nThe jar at the end is kept under oil. The label says: DO NOT LET THE AIR AT IT.', 'THE STORES');
    look(-2.4, 0.4, 1.4, 'AN EMPTY PLACE', 'There is a ring in the dust where a big jar used to stand. The label is still here. TRANSPORTING AGENT. IT GOES THROUGH GLOVES. IT GOES THROUGH YOU.\n\nSomebody has written under it: MOVED TO WHERE STUDENTS CANNOT FIND IT.', 'THE STORES'); });
  on('store', 'front', -10.6, () => { for (const y of [0.18, 0.80, 1.42, 2.04]) { glass.shelf(3.2, y, 0.18, 0.34); fine(() => glass.row(3.2, y, 'jars', 0.18)); } box(0, 0.18, 1.6, 0.18, 2.5); });
  m.at(-9.0, 0, 7.6, 0, () => {                                    // the counter, and the book that everything is written in
    m.box(0, 0.45, 0, 0.62, 0.90, 3.0, L.PLANK, OAK, { skip: 'du', foot: 0.7 }); m.box(0, 0.93, 0, 0.78, 0.06, 3.2, L.PLANK, 0x94704e); box(0, 0, 0.38, 1.6, 1.0);
    fine(() => { m.at(0, 0, 0.1, -PI / 2, () => { H.ledger(0, 0.96, 0); H.ink(0.45, 0.96, -0.1); }); glass.scales(0, 0.96, -0.95); for (let i = 0; i < 5; i++) glass.jar(0.05, 0.96, 0.85 + i * 0.13, 0.05, 0.14); });
    job('write', -0.80, 0.1, PI / 2, { named: 'pell', high: 0.99 });
  });
  for (const [x, z] of [[-7.3, 4.0], [-7.2, 4.9], [-8.0, 3.8]]) k.barrel(x, 0, z, 0.32, 0.9), k.post(x, z, 0.33, 0, 1);

  /* ---------------- the stills ---------------- */
  on('stills', 'back', -9.6, () => k.hearth(2.8, 1.25, L.BRICK, 0x8a5c4c, { ceiling: 4.4, mantel: 0x4a3626 })); box(-9.6, -4.62, 1.42, 0.40, 2.4);
  look(-9.6, -3.9, 1.5, 'THE FURNACE', 'It was lit in the spring, some years ago. They take turns to sit up with it. A furnace that goes out has to be begun again, and so does everything that was cooking on it.', 'THE STILLS');
  for (const [z, s] of [[-2.2, 1], [-0.1, 0.86]]) m.at(-11.5, 0, z, 0, () => {
    m.turned(0, 0, 0, [[0.72, 0], [0.72, 0.62], [0.62, 0.66]], 18, L.BRICK, 0x8a6250, { lid: L.BRICK, sh: [0.65, 1, 1] });
    m.turned(0, 0.64, 0, [[0.40 * s, 0], [0.60 * s, 0.16 * s], [0.62 * s, 0.50 * s], [0.46 * s, 0.80 * s], [0.20 * s, 0.92 * s], [0.17 * s, 1.02 * s], [0.26 * s, 1.16 * s], [0.25 * s, 1.34 * s], [0.10 * s, 1.50 * s], [0.08 * s, 1.60 * s]], 20, L.IRON, COPPER, { sh: [0.6, 0.85, 1, 1, 0.9, 0.9, 1, 1.05, 1, 1] });
    trim(() => { for (const y of [0.18, 0.52]) m.turned(0, 0.64 + y * s, 0, [[0.625 * s, 0], [0.63 * s, 0.03]], 20, L.IRON, BRASS); const y = 0.64 + 1.56 * s, P = [[0, y], [0.18, y + 0.08], [0.55, y - 0.16], [0.95, y - 0.62], [1.02, y - 1.0]]; for (let i = 0; i < 4; i++) m.brace(P[i][0], P[i][1], P[i + 1][0], P[i + 1][1], -0.05, 0.11, 0.10, L.IRON, COPPER); });
    m.turned(1.05, 0, 0, [[0.30, 0], [0.34, 0.45], [0.30, 0.92], [0.26, 0.92], [0.26, 0.80]], 14, L.PLANK, 0x8a6a48, { lid: L.GLASS, lidTint: 0x8aa8a8, sh: [0.7, 1, 0.95, 0.9, 0.7] }); for (const y of [0.14, 0.70]) m.turned(1.05, y, 0, [[0.335, 0], [0.34, 0.05]], 14, L.IRON, 0x3a3c40);
    const [x, y, w] = world(0, 0, 0), [x2, , w2] = world(1.05, 0, 0); k.post(x, w, 0.74, y, y + 2.2); k.post(x2, w2, 0.36, y, y + 1.0);
  });
  look(-10.6, -1.2, 1.5, 'THE STILLS', 'Two copper bellies with long necks. What goes in at the bottom is mud and seaweed. What comes out at the end of the pipe is as clear as water, and it is not water.\n\nEach one drips about once a second. Somebody has to count.', 'THE STILLS');
  m.at(-8.0, 0, 1.9, 0, () => {                                    // a vat of something that has to be kept moving
    m.turned(0, 0, 0, [[0.70, 0], [0.70, 0.88], [0.62, 0.94], [0.56, 0.94], [0.54, 0.80]], 18, L.BRICK, 0x8a6250, { sh: [0.6, 0.95, 1, 0.9, 0.7] }); m.turned(0, 0.86, 0, [[0.55, 0], [0.01, 0.01]], 18, L.PLASTER, 0x5f7038);
    const [x, y, z] = world(0, 0, 0); k.post(x, z, 0.72, y, y + 1); job('stir', -1.0, -0.05, PI / 2);
  });
  on('stills', 'right', 1.1, () => run(0.3, 4.38, 1.0, 1.9, 0x7c6254)); on('stills', 'left', 1.6, () => { for (const y of [1.3, 1.8]) { glass.shelf(1.9, y); fine(() => glass.row(1.9, y, 'jars')); } });

  /* ---------------- the lecture room ---------------- */
  const { lecture } = ROOMS, mid = (lecture.x0 + lecture.x1) / 2;
  m.at(mid, 0, -0.15, 0, () => {
    m.box(0, 0.86, 0, 3.4, 0.12, 0.86, L.FLAG, TOP); for (const q of [-1, 1]) m.box(q * 1.3, 0.40, 0, 0.36, 0.80, 0.70, L.ASHLAR, STAINED[q > 0 ? 3 : 4], { skip: 'ud', foot: 0.7 }); box(0, 0, 1.72, 0.45, 1.0); m.box(0, 0.44, 0.30, 2.2, 0.72, 0.04, L.PLANK, OAK);
    fine(() => { glass.retort(-1.2, 0.92, 0.05, 1); glass.flask(-0.35, 0.92, 0.12, 1.4, 0x4a6a9a); glass.flask(-0.10, 0.92, 0.12, 1.4, 0xb0a040); glass.rack(0.45, 0.92, 0.10, 8); H.papers(0.95, 0.92, -0.05, 4); glass.jar(1.35, 0.92, 0.12, 0.10, 0.24, 0x6a3a4a); });
    look(1.35, 0.7, 1.2, 'A JAR OF PLUMS', 'The label says PLUM BOB, and there is a small neat skull on it. The jar is empty.\n\nMaster Mandrag tells the story to every class. Nobody died in it. One man felt very well, forgot what shame was for a night and a day, and has never since been able to go home.', 'A LECTURE ROOM');
  });
  on('lecture', 'back', mid, () => { m.box(0, 2.1, 0.03, 4.4, 1.65, 0.05, L.BEAM, DARK, { skip: 'b' }); m.box(0, 1.24, 0.10, 4.4, 0.05, 0.14, L.PLANK, DARK, { skip: 'b' }); });
  for (let i = 0; i < 4; i++) m.at(11.4, 0, 4.1 + i * 1.65, 0, () => {
    trim(() => { m.box(0, 0.75, 0, 5.4, 0.05, 0.40, L.PLANK, 0xa07a54); m.box(0, 0.40, -0.16, 5.4, 0.66, 0.04, L.PLANK, OAK); for (const q of [-1, 0, 1]) m.box(q * 2.6, 0.37, 0, 0.06, 0.74, 0.34, L.BEAM, DARK, { skip: 'ud' }); m.box(0, 0.44, 0.58, 5.4, 0.05, 0.32, L.PLANK, 0x94704e); for (const q of [-1, 0, 1]) m.box(q * 2.4, 0.21, 0.58, 0.07, 0.42, 0.26, L.BEAM, DARK, { skip: 'ud' }); });
    box(0, 0, 2.7, 0.20, 0.85); box(0, 0.58, 2.7, 0.15, 0.5);
    for (let j = 0; j < 6; j++) { const [x, y, z] = world((j - 2.5) * 0.88, 0, 0.58); desks.push({ x, y, z, yaw: PI, sit: 0.47, row: i, table: [0.775, 0.36] }); if (rnd() < 0.5) fine(() => H.paper((j - 2.5) * 0.88 + 0.1, 0.777, 0, (rnd() - 0.5) * 0.4)); }
  });
  for (const u of [5.2, 8.6]) on('lecture', 'right', u, () => k.window(0, 1.7, 1.3, 1.7, DARK)); on('lecture', 'right', 0.3, () => run(0, 4.28, 1.1, 1.5, 0x9a9a98));

  /* ---------------- Simmon's workroom ---------------- */
  m.at(PAN.x - 0.3, 0, PAN.z, 0, () => {
    m.box(0, 0.86, 0, 2.6, 0.08, 0.95, L.PLANK, 0x7a5c42); trim(() => { for (const a of [-1, 1]) for (const b of [-1, 1]) m.box(a * 1.18, 0.41, b * 0.38, 0.1, 0.82, 0.1, L.BEAM, DARK, { skip: 'ud' }); m.box(0, 0.30, 0, 2.2, 0.04, 0.7, L.PLANK, OAK); }); box(0, 0, 1.3, 0.48, 1);
    fine(() => {
      m.turned(0.3, 0.90, 0, [[0.07, 0], [0.05, 0.05]], 9, L.IRON, BRASS); for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3; m.box(0.3 + Math.sin(a) * 0.13, 1.0, Math.cos(a) * 0.13, 0.012, 0.20, 0.012, L.IRON, 0x26241f); } k.burner(0.3, 1.02, 0, 0.026);
      m.turned(0.3, 1.09, 0, [[0.16, 0], [0.21, 0.035], [0.20, 0.035], [0.155, 0.010]], 18, L.IRON, 0x26241f, { lid: L.IRON, lidTint: 0x1c1a18 }); m.box(0.60, 1.12, 0.02, 0.34, 0.018, 0.03, L.IRON, 0x26241f);
      glass.retort(-1.05, 0.90, -0.15, 1); glass.rack(-0.55, 0.90, 0.24, 6); glass.jar(0.86, 0.90, 0.16, 0.055, 0.09, 0xd8d8cc); glass.flask(-0.22, 0.90, -0.20, 1.15, 0x8a4a4a); glass.bottle(-0.5, 0.90, -0.28); for (let i = 0; i < 4; i++) glass.bottle(1.12, 0.90, -0.30 + i * 0.12); H.paper(-0.3, 0.90, 0.24, 0.3); H.books(0.2, 0.32, 0, 4);
    });
    job('pour', -0.25, -0.66, 0, { named: 'simmon', high: 0.91 });
  });
  on('simmon', 'back', -4.8, () => { for (const y of [1.3, 1.75, 2.2]) { glass.shelf(2.6, y); fine(() => glass.row(2.6, y, 'glass')); } });
  on('simmon', 'back', -1.6, () => k.window(0, 1.5, 0.9, 1.1, DARK));
  on('simmon', 'right', -8.4, () => { m.box(0, 1.6, 0.02, 0.30, 0.42, 0.01, L.PLASTER, 0xf0e8d0, { skip: 'b', lean: 0.04 }); fine(() => { for (let i = 0; i < 8; i++) m.box(-0.03 + (i % 3) * 0.01, 1.74 - i * 0.042, 0.027, 0.16 + (i * 5 % 4) * 0.02, 0.006, 0.002, L.PLASTER, 0x5a4a3c, { skip: 'b' }); });
    look(0, 0.4, 1.3, 'A PAGE ON THE WALL', 'It is a poem, or it wants to be one. The word HAIR has been crossed out and written in again four times.\n\nIn the margin, in different ink: WIL SAYS IT IS TOO LONG. WIL SAYS EVERYTHING IS TOO LONG.', 'SIMMON\'S WORKROOM'); });
  k.stool(-5.5, -6.4);

  /* ---------------- the scrubbing room ---------------- */
  on('wash', 'right', -8.0, () => {
    m.box(0, 0.42, 0.40, 3.2, 0.84, 0.76, L.ASHLAR, 0x8a8a86, { skip: 'bdu', foot: 0.7 }); for (const [x, w] of [[-1.53, 0.14], [0, 0.14], [1.53, 0.14]]) m.box(x, 0.84, 0.40, w, 0.10, 0.78, L.ASHLAR, 0x9a9a94); for (const z of [0.07, 0.74]) m.box(0, 0.84, z, 3.2, 0.10, 0.12, L.ASHLAR, 0x9a9a94); m.box(0, 0.74, 0.40, 3.0, 0.02, 0.6, L.PLASTER, 0x86a09e, { skip: 'dlrfb' }); box(0, 0.40, 1.62, 0.40, 1);
    trim(() => { for (const x of [-0.8, 0.8]) { m.box(x, 1.25, 0.06, 0.05, 0.62, 0.05, L.IRON, BRASS); m.box(x, 1.20, 0.18, 0.04, 0.04, 0.26, L.IRON, BRASS); } }); fine(() => { for (let i = 0; i < 4; i++) m.box(-0.35 + i * 0.13, 0.92, 0.75, 0.10, 0.05, 0.06, L.PLASTER, 0xd8d0b0); });
  });
  m.at(1.5, 0, -9.2, 0, () => {                                    // a tub of cold water with a chain on it
    m.turned(0, 0, 0, [[0.62, 0], [0.62, 0.06], [0.50, 0.03]], 16, L.ASHLAR, 0x9a9a94, { lid: L.IRON, lidTint: 0x3a3c40 }); m.turned(0, 2.42, 0, [[0.36, 0], [0.40, 0.62], [0.36, 0.62]], 14, L.IRON, 0x8a9296, { lid: L.IRON }); m.turned(0, 2.24, 0, [[0.16, 0], [0.10, 0.12], [0.06, 0.20]], 12, L.IRON, BRASS, { sh: 0.9 }); trim(() => m.box(0.30, 1.98, 0, 0.016, 0.9, 0.016, L.IRON, BRASS)); fine(() => m.box(0.30, 1.50, 0, 0.12, 0.04, 0.04, L.PLANK, 0xa03a2c));
  });
  for (const u of [2.6, 5.2]) on('wash', 'back', u, () => k.window(0, 1.6, 0.9, 1.0, DARK));
  fine(() => { m.at(2.9, 0, -6.4, 0.4, () => { m.turned(0, 0, 0, [[0.14, 0], [0.18, 0.28], [0.165, 0.28], [0.13, 0.20]], 12, L.PLANK, 0x8a6a48, { lid: L.GLASS, lidTint: 0x8a9a90 }); m.box(0.5, 0.03, 0.1, 0.26, 0.05, 0.10, L.PLANK, 0x9a7a50); }); });
  for (const [x, z, q] of [[2.6, -7.2, 0.42], [3.0, -7.0, 0.30], [2.25, -7.35, 0.24], [2.85, -7.55, 0.26], [3.35, -7.25, 0.13], [2.1, -6.9, 0.10]]) m.turned(x, 0.004 + q * 0.004, z, [[q, 0], [q * 0.9, 0.001], [0.01, 0.001]], 16, L.PLASTER, 0x9c9464);
  look(2.7, -7.2, 1.3, 'A STAIN', 'Somebody has scrubbed this for an hour, and it is still yellow. It smells of a stable.\n\nIf you spill it, you clean it up. You clean the floor first, and yourself afterwards.', 'THE SCRUBBING ROOM');

  /* ---------------- the light ---------------- */
  lamp('hall', 'back', -1.7, 0.9, 2.3); lamp('hall', 'back', 1.7, 0.9, 2.3); lamp('hall', 'left', 8.2, 0.7); lamp('hall', 'right', 11.0, 0.7);
  lamp('lab', 'left', 6.0 - 0.5, 0.9, 2.95); lamp('lab', 'left', 2.0, 0.9, 2.95); lamp('lab', 'left', -3.0, 0.8, 2.4); lamp('lab', 'right', 3.9, 0.9, 2.5); lamp('lab', 'right', 0.9, 0.9, 2.95); lamp('lab', 'back', -2.4, 0.9, 2.4); lamp('lab', 'back', 2.4, 0.9, 2.4); lamp('lab', 'front', -2.6, 0.8, 2.5); lamp('lab', 'front', 2.6, 0.8, 2.5);
  lamp('store', 'right', 7.6, 0.8); lamp('store', 'back', -11.4, 0.7); lamp('store', 'front', -8.0, 0.7); lamp('stills', 'right', -3.6, 0.7); lamp('stills', 'front', -11.2, 0.7); lamp('stills', 'left', -4.3, 0.6);
  lamp('lecture', 'back', 7.4, 0.9, 2.3); lamp('lecture', 'back', 13.5, 0.9, 2.3); lamp('lecture', 'left', 5.6, 0.8); lamp('lecture', 'left', 8.0, 0.8); lamp('lecture', 'right', 2.6, 0.8); lamp('lecture', 'right', 10.8, 0.7);
  lamp('simmon', 'left', -7.4, 0.6); lamp('simmon', 'front', -2.4, 0.6); lamp('simmon', 'right', -6.4, 0.6); lamp('wash', 'front', 2.4, 0.6); lamp('wash', 'back', 3.9, 0.6); lamp('wash', 'left', -7.8, 0.6);
  k.light(-9.6, 0.9, -3.9, 1.6, 9, 0xff9a48);                    // the furnace, or whatever goes up; and then four that go about with him
  for (let i = 0; i < 4; i++) k.light(0, 2.2, 9, 0.8, 12, 0xffcf96);

  const g = clean(finish(k, {
    kind: 'crucible', sides: [[1, 0, 14.2], [-1, 0, 12.5], [0, 1, 11.5], [0, -1, 10.5]], high: 4.7, start: [0, 11.5 - STEP_IN, PI], out: [0, 11.5 - 0.5], open: true, stage: null, bar: [0, 99, 0],
    amb: [0xdcdccc, 0.25], key: [0xe4ecf0, 0.13, [4, 14, 6]], fog: [0x181813, 24, 64], floor: floorOf(k, baseOf(ROOMS, DOORS)),
    jobs: H.jobs, looks: H.looks, lit: H.lamps, seats: H.seats, desks,
  }));
  const u = g.userData;
  u.notice = painted(1.72, 1.28, 200, 3.9, 1.85, 7.27, 0); u.sums = painted(3.4, 1.36, 180, 0, 2.1, -4.935, 0); u.slate = painted(4.2, 1.46, 180, mid, 2.1, -2.435, 0);
  g.add(u.notice, u.sums, u.slate);
  u.notice.userData.set('n', (c, w, h) => {
    c.fillStyle = '#e8dfc6'; c.fillRect(0, 0, w, h); c.fillStyle = '#3a2c22'; c.textAlign = 'center'; c.textBaseline = 'middle';
    ['IF YOU SMELL', 'ALMONDS', 'VINEGAR', 'PEARS', 'VIOLETS'].forEach((t, i) => { c.font = `600 ${Math.round(h * (i ? 0.085 : 0.12))}px Georgia, "Times New Roman", serif`; if (i === 4) c.fillStyle = '#9a2c22'; c.fillText(t, w / 2, h * (0.16 + i * 0.17 + (i ? 0.03 : 0))); });
  });
  u.sums.userData.set('s', (c, w, h) => { slate(c, w, h); titration(c, w, h); });
  u.slate.userData.set('m', (c, w, h) => { slate(c, w, h); chalk(c, w, h, POURING); });
  u.flare = makeFlare(0.92); u.flare.position.set(PAN.x, 1.10, PAN.z); u.flare.visible = false; g.add(u.flare); u.burn = 0;
  return g;
}

/* What Mandrag has drawn: the one flask into the other, and not the other way about. */
const POURING = [
  ['l', 0.02, 0.80, 0.30, 0.80], ['l', 0.02, 0.80, 0.12, 0.45], ['l', 0.30, 0.80, 0.20, 0.45], ['l', 0.12, 0.45, 0.12, 0.28], ['l', 0.20, 0.45, 0.20, 0.28], ['l', 0.06, 0.66, 0.26, 0.66], ['t', 0.16 * 0.75 + 0.115, 0.91, 'WATER'],
  ['l', 0.70, 0.80, 0.98, 0.80], ['l', 0.70, 0.80, 0.80, 0.45], ['l', 0.98, 0.80, 0.88, 0.45], ['l', 0.80, 0.45, 0.80, 0.28], ['l', 0.88, 0.45, 0.88, 0.28], ['l', 0.74, 0.66, 0.94, 0.66], ['t', 0.755, 0.91, 'ACID'],
  ['l', 0.66, 0.38, 0.36, 0.38], ['l', 0.36, 0.38, 0.42, 0.32], ['l', 0.36, 0.38, 0.42, 0.44], ['t', 0.5, 0.18, 'SLOWLY'],
];
/* Anisat's: three tries at one measure, in a hand like print. */
function titration(c, w, h) {
  const rows = [['TRY', 'BEFORE', 'AFTER', 'USED'], ['1', '0.0', '12.4', '12.4'], ['2', '12.4', '24.9', '12.5'], ['3', '24.9', '37.3', '12.4']];
  c.textAlign = 'center'; rows.forEach((r, j) => r.forEach((t, i) => { c.font = `${j ? 500 : 600} ${Math.round(h * 0.10)}px Georgia, "Times New Roman", serif`; c.fillText(t, w * (0.14 + i * 0.24), h * (0.16 + j * 0.17)); }));
  c.beginPath(); c.moveTo(w * 0.05, h * 0.245); c.lineTo(w * 0.95, h * 0.245); c.stroke();
  c.font = `500 ${Math.round(h * 0.085)}px Georgia, "Times New Roman", serif`; c.fillText('IF IT IS NOT WRITTEN DOWN, IT DID NOT HAPPEN', w / 2, h * 0.87);
}
