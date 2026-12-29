/* ============================================================
   DEVI — her room over the butcher's in Imre, and what goes on in it

   One large room with no window in it, very well lit: a bed with its curtains
   drawn on one side, and on the other a fire, a desk and a wall of books. A
   door she keeps shut, and a workroom behind the books with not enough glass
   in it. The stair up to it is in `town.js`.

   She lends money: the sums are in `student.js`. She also lends books, and
   wants to talk about them, and she sews up whoever owes her. What the books
   say of her and what is ours is in LORE.md. She is good company, and that is
   all she is: Kvothe is not grown. He comes in at +z looking toward -z.
   ============================================================ */

import { L, STEP_IN } from './masonry.js';
import { kit, finish, floorOf } from './rooms.js';
import { shell, baseOf, roomAt, clean, followLamps, DARK, BRASS } from './halls.js';
import { glassware } from './crucible.js';
import { makeScholar } from './actors.js';
import { TALK } from './mains.js';
import { work } from './artificers.js';
import { COURSES } from './student.js';

const PI = Math.PI;
const WALNUT = 0x6a4a34, VELVET = 0x4a1f34, LIME = 0xd6c8a8;

export const ROOMS = {
  room: { x0: -5, x1: 5, z0: -4, z1: 4, high: 3.1, low: [L.PLANK, 0x6e543e], dado: 1.0, wall: [L.PLASTER, LIME], floor: [L.PLANK, 0x94704e], beams: 0x5a4432, name: 'DEVI\'S ROOM' },
  work: { x0: 0.2, x1: 5, z0: -7.2, z1: -4.2, high: 2.7, wall: [L.PLASTER, 0xb8ac90], floor: [L.PLANK, 0x7a6048], beams: 0x4a382a, name: 'A WORKROOM' },
};
export const DOORS = [['z', -4.1, 1.2, 1.0]];
/** Where he stands to do business, in front of the desk. */
export const DESK = { x: 2.3, z: -0.7 };

/* What is on her shelves that he has any use for. Whoever has read one well
   knows which of a master's answers is nonsense: see `sitAdmissions`. */
export const LOANED = [
  { id: 'mandrag', title: 'CELUM TINTURE', about: 'Alchemy, from the beginning. Half of it is lists. Somebody has written NO in the margin eleven times, in a small neat hand that you think is hers.',
    asks: 'So. He says that you can take the sleep out of a poppy and put it into a stone. What has the poppy lost?', right: 'WHAT IT DOES', wrong: ['WHAT IT WEIGHS', 'NOTHING AT ALL'], says: 'Good. Most people say nothing, because it still looks like a poppy.' },
  { id: 'arwyl', title: 'THE HEROBORICA', about: 'Every plant that is any use to anybody, with a drawing of each. The same leaf is on page after page: it mends you in a spoonful, and in a cupful it does the other thing.',
    asks: 'What is the difference between a medicine and a poison?', right: 'HOW MUCH OF IT', wrong: ['WHERE IT GROWS', 'WHO SELLS IT'], says: 'Yes. That is also the difference between a loan and a mistake.' },
  { id: 'dal', title: 'MALCAF, ON SEEING', about: 'It is a hard book. As far as you can tell, he thinks that the world leans a little toward whoever is most sure of it. He does not seem very sure of that.',
    asks: 'Malcaf thinks that being certain does something. Two people are certain of opposite things. What does he say then?', right: 'THE STRONGER ONE WINS', wrong: ['THEY ARE BOTH WRONG', 'HE WILL NOT SAY'], says: 'And that is all a duel is, up there in front of Master Dal. I used to be rather good at it.' },
  { id: 'hemme', title: 'TECCAM, THE SHORT ONE', about: 'Teccam lived in a cave, and he wrote as if ink were dear. Each page is one question. There are no answers at the back. You looked.',
    asks: 'Teccam has a man who has been told a secret, and a man who has worked it out for himself. Which of them has more trouble keeping it?', right: 'THE ONE WHO WORKED IT OUT', wrong: ['THE ONE WHO WAS TOLD', 'NEITHER OF THEM'], says: 'Because he is proud of it. I have made a good living out of proud people.' },
];
export const READING = 3;          // hours

export const LENDER = {
  devi: { key: 'devi', name: 'DEVI', note: '<b>LENDS MONEY TO STUDENTS</b> · <b>ONCE A RE\'LAR</b>', lines: [
    'I was Re\'lar, and then they asked me to leave. They kept my name in a book, and they kept the books. I mind about the books.',
    'If you ever find a way into the Archives that does not go past the front desk, come and see me before you see anybody else.',
    'Everybody thinks that this is about money. It is mostly about favours. Money is only for people who have no favours.',
    'The constable had this room to pieces once, looking for something to charge me with. I made him a cup of tea. He folded everything up again.',
    'It smells of cinnamon because downstairs smells of the butcher.',
    'My Alar? Think of the sea in bad weather. No, further out than that.',
  ] },
};

export function makeDevi(seed = 29) {
  const k = kit(seed), { m, rnd, pick } = k, H = shell(k, ROOMS, DOORS, { room: 'room', side: 'front', u: 0, w: 1.0, h: 2.1 });
  const { on, look, job, lamp, box, world } = H, glass = glassware(k), fine = fn => m.as('fine', fn), trim = fn => m.as('trim', fn);
  const hanging = (w, h, y, tint, band) => { m.box(0, y + h / 2, 0.035, w, h, 0.02, L.CLOTH, tint, { skip: 'b', foot: 0.85 }); for (const q of [0.10, 0.90]) m.box(0, y + h * q, 0.047, w, h * 0.05, 0.006, L.CLOTH, band, { skip: 'b' }); for (let i = 0; i < 5; i++) m.box((i - 2) * w / 5.4, y + h / 2, 0.048, w * 0.10, w * 0.10, 0.006, L.CLOTH, band, { skip: 'b', lean: PI / 4 }); trim(() => m.box(0, y + h + 0.02, 0.05, w + 0.16, 0.035, 0.035, L.BEAM, DARK)); };

  /* ---------------- the door, and what holds it ---------------- */
  on('room', 'front', 0.85, () => { trim(() => { for (const y of [0.7, 1.2, 1.7]) m.box(0, y, 0.07, 0.24, 0.07, 0.05, L.IRON, 0x34363a, { skip: 'b' }); m.box(0.32, 0.62, 0.10, 0.09, 1.24, 0.09, L.BEAM, DARK, { lean: 0.05 }); });
    look(0, 0.4, 1.2, 'THE DOOR', 'It is two inches of oak. It has a lock, an iron bolt, and a bar as thick as your arm. All three are on the inside.', 'DEVI\'S ROOM'); });

  /* ---------------- the bed ---------------- */
  m.at(-3.85, 0, -2.55, 0, () => {
    const w = 2.25, d = 2.0, top = 2.35;                        // lying along x, with its head to the wall
    m.box(0, 0.25, 0, w, 0.42, d, L.PLANK, WALNUT, { skip: 'd', foot: 0.7 }); m.box(0, 0.58, 0, w - 0.08, 0.26, d - 0.08, L.CLOTH, 0xd8ccb0);
    trim(() => { for (const a of [-1, 1]) for (const b of [-1, 1]) m.turned(a * (w / 2 - 0.05), 0, b * (d / 2 - 0.05), [[0.07, 0], [0.055, 0.5], [0.07, 0.9], [0.05, 1.6], [0.065, top]], 9, L.BEAM, WALNUT); m.box(0, top + 0.06, 0, w + 0.12, 0.14, d + 0.12, L.BEAM, WALNUT); });
    m.box(0, top - 0.10, d / 2 + 0.02, w, 0.22, 0.03, L.CLOTH, VELVET); m.box(w / 2 + 0.02, top - 0.10, 0, 0.03, 0.22, d, L.CLOTH, VELVET);
    const drape = (len, put) => { const n = Math.round(len / 0.09); for (let i = 0; i < n; i++) { const a = -len / 2 + len * i / n, b = a + len / n, f = q => 0.035 * Math.sin(q * 34), A = put(a, f(a)), B = put(b, f(b)), s = 0.82 + 0.22 * Math.sin((i + 0.5) / n * len * 34 + 1); m.quad([A[0], 0.06, A[1]], [B[0], 0.06, B[1]], [B[0], top, B[1]], [A[0], top, A[1]], L.CLOTH, VELVET, { sh: [s * 0.7, s * 0.7, s, s] }); } };
    drape(w - 0.06, (a, f) => [a, d / 2 + 0.03 + f]); drape(d - 0.06, (a, f) => [w / 2 + 0.03 + f, -a]);          // drawn
    box(0, 0, w / 2 + 0.06, d / 2 + 0.06, 2.4); k.mind([-w / 2, 0, d / 2 + 0.08], [w / 2 + 0.08, 0, d / 2 + 0.08], [w / 2 + 0.08, top, d / 2 + 0.08], [-w / 2, top, d / 2 + 0.08]); k.mind([w / 2 + 0.08, 0, d / 2 + 0.08], [w / 2 + 0.08, 0, -d / 2], [w / 2 + 0.08, top, -d / 2], [w / 2 + 0.08, top, d / 2 + 0.08]);
  });
  on('room', 'left', 0.15, () => {                                  // a chest of drawers by it
    m.box(0, 0.52, 0.25, 1.15, 1.04, 0.48, L.PLANK, WALNUT, { skip: 'bd', foot: 0.7 }); m.box(0, 1.06, 0.26, 1.25, 0.05, 0.54, L.PLANK, 0x7c5a40); box(0, 0.26, 0.6, 0.27, 1.2);
    fine(() => { for (let j = 0; j < 4; j++) { m.box(0, 0.15 + j * 0.245, 0.495, 1.05, 0.21, 0.02, L.PLANK, 0x7a583e, { skip: 'b' }); for (const q of [-1, 1]) m.turned(q * 0.3, 0.14 + j * 0.245, 0.51, [[0.018, 0], [0.018, 0.028]], 7, L.IRON, BRASS, { lid: L.IRON }); }
      m.turned(-0.35, 1.085, 0.24, [[0.08, 0], [0.10, 0.06], [0.05, 0.16], [0.06, 0.20]], 11, L.PLASTER, 0x6a8a9a, { lid: L.EARTH }); for (let i = 0; i < 9; i++) m.box(-0.35 + Math.sin(i * 2.4) * 0.05, 1.38, 0.24 + Math.cos(i * 2.4) * 0.05, 0.008, 0.26, 0.008, L.CLOTH, i % 2 ? 0x8a78b0 : 0x6a7a52, { lean: Math.sin(i * 2.4) * 0.25, tip: Math.cos(i * 2.4) * 0.25 }); }); k.candle(0.36, 1.085, 0.2, 0.12);
  });
  on('room', 'left', 2.35, () => { hanging(1.7, 1.7, 0.95, 0x7a3a34, 0xc8a45a); H.settle(1.8, WALNUT); look(0.4, 0.5, 1.2, 'A BUNCH OF LAVENDER', 'It is hung up over the bench to dry. Between that and the cinnamon you would hardly know that there is a butcher underneath you.\n\nYou would still know.', 'DEVI\'S ROOM'); });

  /* ---------------- the wash-stand, and a door that is not for him ---------------- */
  on('room', 'back', -1.75, () => k.door(0.85, 2.0, 0x6a4a36)); look(-1.75, -4, 1.0, 'A SHUT DOOR', 'You look at the door. Devi looks at you.\n\n"That is where I wash," she says. "If you want to see something, the workroom is open."', 'DEVI\'S ROOM');
  on('room', 'back', -0.35, () => {
    m.box(0, 0.44, 0.24, 1.0, 0.88, 0.46, L.PLANK, 0x7c5a40, { skip: 'bd', foot: 0.7 }); m.box(0, 0.90, 0.25, 1.08, 0.05, 0.52, L.FLAG, 0xc8c4b8); box(0, 0.25, 0.54, 0.26, 1.1);
    fine(() => { m.turned(-0.22, 0.925, 0.25, [[0.09, 0], [0.18, 0.09], [0.19, 0.10], [0.16, 0.04]], 16, L.PLASTER, 0xe8e4d8, { lid: L.GLASS, lidTint: 0xa8c0c4 }); m.box(0.28, 1.00, 0.22, 0.30, 0.15, 0.22, L.PLANK, WALNUT); m.box(0.28, 1.00, 0.335, 0.10, 0.03, 0.01, L.IRON, BRASS); for (let i = 0; i < 3; i++) m.box(0.28, 1.09 + i * 0.025, 0.22, 0.24, 0.022, 0.16, L.CLOTH, 0xf0ece0); });
    look(0, 0.5, 0.9, 'A LEATHER CASE', 'Curved needles, gut, a roll of clean linen, and a small knife for cutting thread. It is a better kit than some of the students have at the Medica.', 'DEVI\'S ROOM');
  });

  /* ---------------- the fire, the desk and the books ---------------- */
  on('room', 'right', 0.2, () => k.hearth(1.9, 1.05, L.ASHLAR, 0xa89c88, { ceiling: 3.1, mantel: WALNUT, deep: 0.6 })); box(4.68, 0.2, 0.32, 0.97, 2.2);
  m.at(3.72, 0, 1.75, 0, () => { fine(() => { for (const x of [-0.34, 0.34]) m.box(x, 0.62, 0, 0.05, 1.24, 0.05, L.BEAM, DARK); for (const y of [0.75, 1.18]) m.box(0, y, 0, 0.76, 0.04, 0.04, L.BEAM, DARK); for (const x of [-0.34, 0.34]) m.box(x, 0.03, 0, 0.06, 0.06, 0.40, L.BEAM, DARK); m.box(0, 0.98, 0.03, 0.46, 0.42, 0.03, L.CLOTH, 0x3a4a5a); }); const [x, , z] = world(0, 0, 0); k.post(x, z, 0.34, 0, 1.2); });          // a rack, for whoever comes in wet
  on('room', 'right', 2.9, () => hanging(1.0, 1.5, 1.1, 0x34506a, 0xd8c890));
  m.at(DESK.x - 0.3, 0, -1.75, 0, () => {
    H.desk(2.1, 0.95, WALNUT, 0.80); m.box(-0.79, 0.16, 0.39, 0.36, 0.20, 0.02, L.PLANK, 0x5a3c2a); fine(() => {
      m.box(-0.79, 0.18, 0.405, 0.07, 0.08, 0.012, L.IRON, BRASS); H.ledger(0.06, 0.80, -0.10); H.ink(0.52, 0.80, -0.12); H.books(-0.84, 0.80, 0.18, 4); H.papers(0.82, 0.80, 0.22, 5);
      // the bottle, the long pin, and wax to seal it with
      glass.bottle(0.50, 0.80, 0.26, 0.022, 0.085, 0x7a4a20); m.box(0.62, 0.806, 0.27, 0.13, 0.005, 0.005, L.IRON, 0xc8ccd0, { yaw: 0.3 }); m.box(0.42, 0.81, 0.33, 0.07, 0.016, 0.016, L.PLASTER, 0x9a2c24, { yaw: -0.4 });
      m.turned(-0.42, 0.8005, 0.24, [[0.085, 0.001], [0.085, 0.002], [0.065, 0.002]], 18, L.EARTH, 0x241a14); });
    k.candle(0.92, 0.80, -0.24, 0.16); k.candle(-0.52, 0.80, -0.28, 0.12);
    H.chair(0, -0.82, 0x5a3a28, 1.25); job('write', 0, -0.82, 0, { named: 'devi', high: 0.81, sit: 0.46 });
    H.chair(0.15, 0.98, 0x7a583e, 1.05, PI);
    look(-0.95, 0.75, 0.95, 'A BURNT RING', 'There is a black ring in the top of the desk, as wide as a saucer. Something very hot stood there, and somebody was very angry.\n\nShe could have had it planed out. She has put her cup beside it.', 'DEVI\'S DESK');
  });
  on('room', 'back', 2.75, () => H.shelf(1.7, [0.12, 0.52, 0.92, 1.32, 1.72], { full: 0.86, wood: WALNUT })); on('room', 'back', 4.32, () => H.shelf(1.1, [0.12, 0.52, 0.92, 1.32, 1.72], { full: 0.22, wood: 0x8a6444 }));
  m.quad([-0.6, 0.008, 2.3], [2.6, 0.008, 2.3], [2.6, 0.008, 0.2], [-0.6, 0.008, 0.2], L.CLOTH, 0x7a3c3c); m.quad([-0.4, 0.012, 2.1], [2.4, 0.012, 2.1], [2.4, 0.012, 0.4], [-0.4, 0.012, 0.4], L.CLOTH, 0xa88a5c); m.quad([-0.25, 0.016, 1.95], [2.25, 0.016, 1.95], [2.25, 0.016, 0.55], [-0.25, 0.016, 0.55], L.CLOTH, 0x5a2c34);

  /* ---------------- the workroom ---------------- */
  m.at(2.9, 0, -6.35, 0, () => {
    m.box(0, 0.86, 0, 2.6, 0.06, 0.80, L.PLANK, 0x7a5c42); trim(() => { for (const a of [-1, 1]) for (const b of [-1, 1]) m.box(a * 1.18, 0.42, b * 0.32, 0.09, 0.84, 0.09, L.BEAM, DARK, { skip: 'ud' }); }); box(0, 0, 1.32, 0.42, 1);
    fine(() => { glass.retort(-0.75, 0.89, 0, 1); glass.rack(0.15, 0.89, 0.16, 6); glass.flask(0.45, 0.89, -0.12, 1.1); glass.mortar(0.85, 0.89, 0.08); m.turned(1.12, 0.89, -0.1, [[0.05, 0], [0.05, 0.14]], 9, L.PLASTER, 0xc8c0b0, { lid: L.EARTH }); H.paper(0.1, 0.89, -0.15, 0.3); });
    look(-0.2, 0.5, 1.4, 'WHAT SHE HAS TO WORK WITH', 'One good retort, and a cracked one. A jam pot with a burner under it. Half a set of weights.\n\n"I know," says Devi, from the other room. "At the Crucible they have forty of everything, and they let people like Ambrose touch it."', 'THE WORKROOM');
  });
  on('work', 'right', -5.6, () => { for (const y of [1.3, 1.75]) { glass.shelf(1.8, y); fine(() => glass.row(1.8, y, y > 1.5 ? 'jars' : 'glass')); } });

  /* ---------------- the light ---------------- */
  lamp('room', 'front', -2.6, 0.9, 1.95); lamp('room', 'front', 2.0, 0.9, 1.95); lamp('room', 'left', -0.9 + 0.35 + 1.6, 0.8, 1.95); lamp('room', 'back', 0.42, 0.9, 1.95); lamp('room', 'back', 1.80, 0.8, 2.15); lamp('room', 'right', -2.6, 0.9, 1.95); lamp('work', 'left', -5.6, 0.8, 1.9); lamp('work', 'front', 3.6, 0.6, 1.9);
  k.light(4.2, 0.9, 0.2, 1.3, 8, 0xff9a4a);
  for (let i = 0; i < 4; i++) k.light(0, 2.0, 2, 0.8, 11, 0xffcf96);

  const g = clean(finish(k, {
    kind: 'devi', sides: [[1, 0, 5], [-1, 0, 5], [0, 1, 4], [0, -1, 7.2]], high: 3.0, start: [0, 4 - STEP_IN + 0.7, PI], out: [0, 4 - 0.5], open: false, stage: null, bar: [0, 99, 0],
    amb: [0xf0dcc4, 0.36], key: [0xffe4c0, 0.12, [3, 12, 5]], fog: [0x1a120c, 16, 44], floor: floorOf(k, baseOf(ROOMS, DOORS)),
    jobs: H.jobs, looks: H.looks, lit: H.lamps, seats: H.seats, desks: [],
  }));
  return g;
}

const masters = by => COURSES[by].who.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());

export const DEVIS = {
  subtitle: 'IT SMELLS OF CINNAMON AND HONEY',
  mood: 'quiet', talk: 0,

  /** Only ever her. */
  crew(game, u) {
    const j = u.jobs.find(q => q.named === 'devi');
    return [{ x: j.x, y: j.y, z: j.z, yaw: j.yaw, sit: j.sit, build: () => makeScholar('devi'), person: null, more: { fixed: true, named: 'devi', work: 'write', high: j.high } }];
  },
  pose(game, g, dt, want) { if (!g.work) return false; work(game, g, dt, want, TALK); return true; },
  tick(game) {
    const u = game.delveRoom.userData, p = game.p;
    followLamps(u, p, roomAt(ROOMS, p.x, p.z));
  },

  touch(game, u, use) {
    const p = game.p, who = game.nearestPerson(2.6);
    if (who && p.z > -1.5) { use('TALK TO DEVI', () => { game.audio.sfx('text'); this.call(game, who); }); return true; }
    const it = u.looks.filter(q => Math.hypot(q.x - p.x, q.z - p.z) < q.near).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (it) use('LOOK  ·  ' + it.label, () => { game.audio.sfx('text'); game.ui.dialog(it.title, it.text); });
    return !!it;
  },

  /** Everything he can ask of her, across the desk. */
  call(game, who) {
    const f = game.f, st = f.student, day = game.sky.day;
    if (!st || !st.sat) { game.devi(); return; }
    const opts = [{ label: st.debt ? 'TALK ABOUT WHAT YOU OWE' : 'ASK FOR A LOAN', run: () => game.devi() }];
    if (f.hearts < f.maxHearts && st.debt && st.sewn !== day + 1) opts.push({ label: 'LET HER SEE TO THAT CUT', run: () => {
      if (!game.spendHours(1)) return;
      f.hearts = f.maxHearts; st.sewn = day + 1;
      game.audio.sfx('save'); game.save(false, true);
      game.ui.dialog('DEVI', 'Hold still. This is not kindness. You owe me money, and I look after my investments.\n\nThere. Eleven stitches, and I did not charge you for one of them. Do not do it again before the end of the term.');
    } });
    const next = LOANED.filter(b => !(st.read || {})[b.id]);
    if (next.length) opts.push({ label: 'ASK TO BORROW A BOOK', run: () => this.shelf(game, next) });
    opts.push({ label: 'JUST TALK', run: () => game.ui.dialog('DEVI', game.pickLine(who, 'talk')) }, { label: 'NOT TODAY', run: () => {} });
    game.ui.choice('DEVI', st.debt ? 'It is you. Good. I like it when people come back.' : 'Sit down, and tell me what you want. I never do business on the landing, but I will do nearly anything in here.', opts);
  },

  shelf(game, list) {
    game.ui.choice('DEVI', 'You read it here, by the fire, and it does not leave the room. Then you tell me what you made of it. Nobody I lend money to ever wants to talk about books.', [
      ...list.map(b => ({ label: `${b.title}  ·  ${READING} HOURS`, run: () => { if (game.spendHours(READING)) game.ui.choice(b.title, b.about, [{ label: 'SHUT IT AND LOOK UP', run: () => this.discuss(game, b) }]); } })), { label: 'ANOTHER TIME', run: () => {} }]);
  },

  /** She wants to know if he understood it, or only turned the pages. */
  discuss(game, b) {
    const st = game.f.student, i = LOANED.indexOf(b) % 3, all = [...b.wrong]; all.splice(i, 0, b.right);
    game.ui.choice('DEVI', b.asks, all.map(a => ({ label: a, run: () => {
      if (a !== b.right) { game.audio.sfx('error'); game.ui.dialog('DEVI', 'No. You read all the words, I will give you that. Come back, and read it again slower.'); return; }
      (st.read || (st.read = {}))[b.id] = 1;
      game.audio.sfx('talent'); game.save(false, true);
      game.ui.dialog('DEVI', b.says + `\n\nIf ${masters(b.id)} asks you anything at admissions, you will know one wrong answer when you hear it.`);
    } })));
  },
};
