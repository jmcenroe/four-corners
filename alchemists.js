/* ============================================================
   ALCHEMISTS — who is in the Crucible, when, and what they do

   Mandrag lectures, Anisat teaches chemistry in the laboratory, and Simmon has
   a table of his own behind it. `CRUCIBLE` is what `indoors.js` asks of a room
   that is not an inn. The rooms are `crucible.js`. Nothing in here gives him a
   power: he comes away knowing something, or with his eyebrows singed.
   ============================================================ */

import { makeScholar, makeStudent, makeGiller } from './actors.js';
import { followLamps } from './halls.js';
import { TALK } from './mains.js';
import { work } from './artificers.js';
import { mastersOut } from './masters.js';
import { crucibleRoom, PAN, RAIL } from './crucible.js';

const PI = Math.PI;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const within = (h, ...spans) => spans.some(([a, b]) => h >= a && h < b);

/* Simmon is out of doors the rest of the day, and `folk.js` keeps the same hours. */
export const SIMMON_IN = [9, 16];
const HOURS = [7, 19], CLASS = [[8, 12], [14, 18]];

export const ALCHEMISTS = {
  anisat: { key: 'anisat', name: 'ANISAT', note: '<b>MANDRAG\'S GILLER</b> · <b>TEACHES CHEMISTRY</b>', lines: [
    'I do not care what you think happened. I care what you wrote down.',
    'One of them spilled something this morning. I had him mop the floor before he washed himself. He will not spill it again.',
    'You may be clever. Clever people are the ones who forget to write the date.',
    'Do it once and you have a story. Do it three times and you have a number.',
    'He asks me why it turns blue. It turns blue at twelve and four tenths. That is the part that matters.',
  ] },
  pell: { key: 'pell', name: 'PELL', note: '<b>HANDS OUT THE JARS</b>', lines: [
    'Name, jar, how much, and what for. If you do not know what for, you cannot have it.',
    'Everything that leaves this room is in the book. Some of it comes back. Most of it goes up the chimney.',
    'Somebody changed the labels on two of my salts last year. I know who. I cannot prove it.',
    'Naphtha goes to the Fishery by the barrel. I do not ask what they do with it. I can see the smoke.',
    'Do not lean on that shelf. Do not lean on any shelf in here.',
  ] },
};
export const ALCHEMY_LINES = {
  alchemist: [
    'It is meant to be green. It was green yesterday.',
    'Anisat made me do it four times. The first one was right. I had spelled the date wrong.',
    'You stop noticing the smell. Then you go to the Eolian, and everybody else notices it.',
    'Never lick your fingers in here. You would be surprised how hard that is to remember.',
    'There is a chimney for every burner. At night they look like a forest with no leaves on it.',
    'If it hums, step back. If it stops humming, run.',
    'I came here to turn lead into gold. So far I have turned bread money into soot.',
  ],
  alchemyclass: [
    'He has told us about the plums. He tells every class about the plums.',
    'Look at his hands. Every colour on them is something that went wrong once.',
    'It is not chemistry. He asks you that, and it is the first thing he asks.',
    'I am writing it all down. My notes smell of vinegar already.',
  ],
  scrubber: [
    'Do not come any closer. I have only washed one side.',
    'It was the size of a teacup, what I spilled. It has gone a very long way.',
    'He said the floor first and me second. I have thought about that a good deal.',
  ],
};
const TITLES = { pour: 'SOMEBODY WITH A STEADY HAND', grind: 'SOMEBODY WITH A MORTAR', write: 'SOMEBODY WRITING IT DOWN', stir: 'SOMEBODY MINDING THE VAT' };

/* Which of three pages Anisat would keep. */
const PAGES = [
  { label: '12.4, 12.4, 12.4, 12.4', says: 'Four tries, and no two hands on earth are that steady. This student did it once and copied it three times. Look again.' },
  { label: '12.4, 12.6, 12.3, 12.5', good: true, says: 'Yes. It wanders a little, because it is true. Somebody stood there and looked four times.\n\nYou may touch the burette. Do not touch anything else.' },
  { label: 'ABOUT TWELVE', says: 'About. I have had that word taken out of students like a tooth.' },
];

export const CRUCIBLE = {
  subtitle: 'BREATHE THROUGH YOUR MOUTH',
  mood: 'university', talk: 0.14, hours: HOURS,

  /** Is it Mandrag in the lecture room, or somebody reading for him? */
  onStage(game, u) {
    const h = game.sky.hour;
    if (u.heard) return u.heard;
    if (!within(h, HOURS)) return null;
    return mastersOut(game.sky.day, h).some(o => o.master.key === 'mandrag') ? 'none' : 'mandrag';
  },

  crew(game, u) {
    const h = game.sky.hour, day = game.sky.day, tier = game.perfTier, out = [], by = this.onStage(game, u), fixed = { fixed: true };
    u.by = by;
    const jobAt = (j, build, more = {}, person = 'alchemist') => out.push({ x: j.x, y: j.y, z: j.z, yaw: j.yaw, build, person, more: { ...fixed, work: j.job, high: j.high, title: TITLES[j.job], ...more } });
    jobAt(u.jobs.find(j => j.job === 'stir'), () => makeStudent(day + 3));
    if (!by) return out;                                     // at night there is only whoever sits up with the furnace
    out.push({ x: 10.45, z: -1.35, yaw: 0, build: by === 'mandrag' ? () => makeScholar('mandrag') : () => makeGiller(day + 1), person: 'alchemyclass', more: { ...fixed, work: 'tells', title: 'A RE\'LAR, READING FOR HIS MASTER', ...(by === 'mandrag' ? { named: 'mandrag' } : {}) } });
    const teaching = within(h, ...CLASS);
    jobAt(u.jobs.find(j => j.named === 'anisat'), () => makeScholar('anisat'), { named: 'anisat', work: teaching ? 'tells' : 'write' });
    jobAt(u.jobs.find(j => j.named === 'pell'), () => makeGiller(6), { named: 'pell' });
    if (within(h, SIMMON_IN)) jobAt(u.jobs.find(j => j.named === 'simmon'), () => makeScholar('simmon'), { named: 'simmon' });
    out.push({ x: 4.9, z: -8.6, yaw: PI / 2, build: () => makeStudent(day + 11), person: 'scrubber', more: { ...fixed, title: 'SOMEBODY WHO SPILLED IT' } });
    const most = (teaching ? [6, 8, 11, 14, 16] : [3, 4, 5, 7, 8])[tier], want = i => (i * 37 + day * 11) % 19;
    u.jobs.map((j, i) => ({ j, i })).filter(q => q.j.lab).sort((a, b) => want(a.i) - want(b.i)).slice(0, most).forEach(({ j, i }) => jobAt(j, () => makeStudent(day * 5 + i), { bench: true, ...(teaching && i % 5 === 2 ? { work: undefined, title: 'SOMEBODY WATCHING HIM', class: true, at: [0, -4.2] } : {}) }));
    u.desks.map((d, k) => ({ ...d, k })).sort((a, b) => (a.row + want(a.k) / 9) - (b.row + want(b.k) / 9)).slice(0, [5, 7, 10, 13, 16][tier]).forEach(({ k, row, ...d }, i) => out.push({ ...d, build: () => makeStudent(day * 3 + k + 40), person: 'alchemyclass', more: { ...fixed, title: 'SOMEBODY LISTENING', class: true, seat: true, at: [10.45, -1.35], work: i % 3 ? undefined : 'write', high: 0.79 } }));
    return out;
  },

  pose(game, g, dt, want) {
    if (g.work) { work(game, g, dt, want, TALK); return true; }
    if (!g.class) return false;
    /* Whoever is not busy looks at whoever is teaching, or at him if he speaks. */
    const near = g.look > 0, to = near ? want : Math.atan2(g.at[0] - g.x, g.at[1] - g.z) - g.yaw, look = clamp(Math.atan2(Math.sin(to), Math.cos(to)) + 0.10 * Math.sin(game.time * 0.17 + g.own * 30), -1.3, 1.3);
    g.eye = (g.eye || 0) + (look - (g.eye || 0)) * (1 - Math.exp(-3 * dt));
    if (!g.sit) { work(game, Object.assign(g, { work: 'teach' }), dt, g.eye, TALK); g.work = undefined; return true; }
    g.wx = g.x; g.wz = g.z; g.obj.position.set(g.x, g.y + g.drop, g.z); g.obj.rotation.y = g.face = g.yaw;
    game.poseSeated(g.obj, { t: game.time, dt, own: g.own, sit: g.sit, table: g.table, floor: g.y, yaw: g.yaw, look: g.eye, up: 0.10, clap: 0, drink: 0 });
    return true;
  },

  tick(game, dt) {
    const u = game.delveRoom.userData, p = game.p, room = crucibleRoom(p.x, p.z), fire = u.lights[0];
    // nobody is drawn who is behind two walls
    for (const g of game.guests) if (g.seat || g.bench) { const seen = g.seat ? !['store', 'stills', 'simmon', 'wash'].includes(room) : room !== 'store'; g.obj.visible = seen; g.away = !seen; }
    followLamps(u, p, room);
    if (u.burn > 0) u.burn = Math.max(0, u.burn - dt);
    const up = u.burn > 0 ? Math.min(1, (3.4 - u.burn) * 6, u.burn * 1.4) : 0;
    u.flare.visible = up > 0; u.flare.scale.set(0.6 + 0.4 * up, Math.max(0.01, up), 0.6 + 0.4 * up);
    if (up) { fire.position.set(PAN.x, 1.75, PAN.z); fire.userData.full = 1.5 * up; }
    else { fire.position.set(-9.6, 0.9, -3.9); fire.userData.full = 1.6 * clamp((12 - Math.hypot(p.x + 9.6, p.z + 3.9)) / 5, 0, 1); }
  },

  touch(game, u, use) {
    const p = game.p, room = crucibleRoom(p.x, p.z), close = (x, z, r) => Math.hypot(x - p.x, z - p.z) < r, who = game.nearestPerson(2.6);
    if (who && who.named === 'simmon' && !u.shown) { use('ASK WHAT IS IN THE PAN', () => this.pan(game, u)); return true; }
    if (who && who.named === 'anisat' && !u.asked) { use('LET HIM ASK YOU SOMETHING', () => this.test(game, u)); return true; }
    if (room === 'wash' && close(1.5, -9.2, 1.2)) { use('PULL THE CHAIN', () => { game.audio.sfx('splash', { vol: 0.8 }); game.ui.toast('IT IS EXTREMELY COLD'); }); return true; }
    if (who && Math.hypot(who.x - p.x, who.z - p.z) < 2.2) return false;
    if (room === 'lecture' && u.by) { use('FIND A SEAT', () => { game.audio.sfx('text'); game.mains('crucible'); }); return true; }
    const it = u.looks.filter(q => close(q.x, q.z, q.near)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (it) use('LOOK  ·  ' + it.label, () => { game.audio.sfx('text'); game.ui.dialog(it.title, it.text); });
    return !!it;
  },

  /** Simmon has a lotion that keeps your hands from burning, and one thing to
      show anybody who thinks that he understands it. */
  pan(game, u) {
    const done = () => { u.shown = true; };
    game.audio.sfx('text');
    game.ui.choice('SIMMON', 'It is for your hands. You put it on, and you can hold a hot iron until it is used up. Then you are only holding a hot iron.\n\nSweat does not hurt it. A lot of water does. With a lot of water, it burns.', [
      { label: 'WATER DOES NOT BURN', run: () => game.ui.choice('SIMMON', 'That is chemistry. This is not chemistry. All right. There is water in that cup, and I have dipped one finger in it. You pour it into the pan. Lean back.', [
        { label: 'POUR IT IN', run: () => { done(); u.burn = 3.4; game.audio.sfx('sentry_fire'); const sim = game.guests.find(g => g.named === 'simmon'); if (sim) game.ui.bark(sim, 'Now tell me what you know about alchemy.', 5); game.ui.toast('NOTHING. YOU KNOW NOTHING ABOUT IT'); } },
        { label: 'TAKE HIS WORD FOR IT', run: () => { done(); game.ui.dialog('SIMMON', 'Oh. Nobody ever does that. I was looking forward to it.'); } }]) },
      { label: 'LEAVE IT ALONE', run: done }]);
  },

  /** Anisat wants to know if anybody can tell a true row of numbers. */
  test(game, u) {
    game.audio.sfx('text');
    const ask = says => game.ui.choice('ANISAT', says, [...PAGES.map(q => ({ label: q.label, run: () => { game.audio.sfx(q.good ? 'talent' : 'error'); u.asked = q.good; if (q.good) game.ui.dialog('ANISAT', q.says); else ask(q.says); } })), { label: 'WALK AWAY', run: () => { u.asked = true; } }]);
    ask('Three students measured the same thing, four times each. I will keep one of these pages, and the other two will do it again. Which do I keep?');
  },

  /** He has sat through one: it is later, and he is on his feet by the wall. */
  attend(game, by) {
    const p = game.p;
    game.delveRoom.userData.heard = by;
    game.newFaces();
    p.x = RAIL.x; p.z = RAIL.z; p.y = p.fallFrom = 0; p.vx = p.vy = p.vz = 0; p.yaw = PI;
    game.aimCamera(0);
  },
};
