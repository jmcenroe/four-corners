/* ============================================================
   LODGERS — who lives in the Mews, and what having a bed there is worth

   People are out by day, back in the evening, and in bed at night, so there
   are three houses here and the hour says which. Simmon and Wilem go home at
   seven, and `folk.js` keeps the same hours for them out of doors.

   What a bed costs, and what goes with each kind, is `student.js`. This says
   where he stands to use it. `MEWS` is what `indoors.js` asks of a room that
   is not an inn. The rooms are `mews.js`.
   ============================================================ */

import { makeScholar, makeStudent, makeGiller, makePatient } from './actors.js';
import { followLamps } from './halls.js';
import { cover, lie, BLANKETS } from './physickers.js';
import { TALK } from './mains.js';
import { work } from './artificers.js';
import { BEDS, SINGLES, TUBS, READING, NOTES, mewsRoom, bedOf, besideBed } from './mews.js';

const PI = Math.PI;

/* The hours that Simmon and Wilem are at home, over midnight. */
export const FRIENDS_HOME = [19, 8];
const ABED = [23, 6.5], BACK = 17;
const abed = h => h >= ABED[0] || h < ABED[1];

export const LODGERS = {
  mewsward: { key: 'mewsward', name: 'THE STEWARD', note: '<b>LETS THE BEDS</b> · <b>KEEPS THE KEYS</b>', lines: [
    'Wipe your feet. I know everybody\'s feet.',
    'Three hundred beds, and every one of them has somebody in it who thinks that the next one is better.',
    'I have been asked for a room with no draught, no neighbours and no stairs. I sent him to the graveyard.',
    'The Mess rings a bell for supper. If you do not hear the bell, you are too far away for supper.',
    'I do not sleep. I sit here with my eyes shut and listen to who comes in late.',
  ] },
  basil: { key: 'basil', name: 'BASIL', note: '<b>FROM VINTAS</b> · <b>HAS THE NEXT BUNK</b>', lines: [
    'My father sells wool. He thinks that I am here to learn how to sell more wool.',
    'Did you really say that to Master Hemme? I have told eleven people that you did.',
    'All the lower bunks were gone by the first bell. You learn to sleep without rolling over.',
    'I heard that you were raised by the Edema Ruh. I also heard that you were raised by wolves. I only started one of those.',
    'I am hoping for a place in the Fishery. I would like to be somewhere warm.',
  ] },
};
export const LODGER_LINES = {
  lodger: [
    'It is a hundred and eleven steps from the baths to my bunk. I have counted them wet.',
    'Somebody in the west wing hums. Nobody will say who, and nobody can prove it.',
    'If you want hot water, be there before the bell. If you want warm water, be there at the bell.',
    'I have a trunk with a lock, a bed with a blanket, and nine talents of tuition. I try to think about the blanket.',
    'I lay awake all night going over my sums. Then I went to admissions, and he asked me about birds.',
    'There are beans at the Mess today. There were beans yesterday. I have some thoughts about tomorrow.',
  ],
  arcanist: [
    'The beds are better on this side. The people are not.',
    'I am not being rude. I am trying to finish this page.',
    'You hold your Alar all day, and at night you dream about holding it.',
    'He got his guilder in one term, and now he wants to talk about it. I would like to sleep.',
    'That desk is mine. The other desk is mine as well, until somebody comes.',
  ],
  sleeper: [
    'Mmf. Is it the bell?',
    'Go away. It is the middle of the night.',
    'I did hand it in. I handed it in, Master.',
    'If you are looking for Simmon, it is the next door. It is always the next door.',
  ],
};

export const MEWS = {
  subtitle: 'WIPE YOUR FEET',
  mood: 'university', talk: 0.10,

  /** Are Simmon and Wilem in, and are they up? */
  friends(game) {
    const h = game.sky.hour;
    return h < FRIENDS_HOME[0] && h >= FRIENDS_HOME[1] ? 'out' : game.needsGram ? 'watching' : abed(h) ? 'asleep' : 'up';
  },

  crew(game, u) {
    const h = game.sky.hour, day = game.sky.day, tier = game.perfTier, out = [], fixed = { fixed: true }, night = abed(h), back = h >= BACK && !night, mine = bedOf(game.bedKind);
    const jobAt = (j, build, person, more = {}) => out.push({ x: j.x, y: j.y, z: j.z, yaw: j.yaw, sit: j.sit, build, person, more: { ...fixed, work: j.job === 'watch' ? undefined : j.job, high: j.high, ...more } });
    const inBed = (b, i, title = 'SOMEBODY ASLEEP') => out.push({ x: b.x, y: b.y, z: b.z, yaw: b.yaw, build: () => makePatient(day + i * 3, 0, true), person: 'sleeper', more: { ...fixed, lies: true, top: b.top, blanket: BLANKETS[i % 4], title, bulk: 0.6, tucked: b.bunk !== undefined } });
    const want = i => (i * 37 + day * 11) % 19;
    jobAt(u.jobs.find(j => j.named === 'mewsward'), () => makeGiller(3), null, { named: 'mewsward', person: 'mewsward' });

    // whoever is waiting about by the door, in the day and the evening
    if (!night) { const all = u.seats.filter(s => !s.board && s.z < -3), n = tier > 1 ? 2 : 1; for (let i = 0; i < n && i < all.length; i++) out.push({ ...all[(i + day) % all.length], build: () => makeStudent(day + i * 4), person: 'lodger', more: { ...fixed, title: 'SOMEBODY WITH NOWHERE TO BE' } }); }

    /* The two friends. When somebody is burning him from far off they sit up. */
    const how = this.friends(game), at = (named, more) => jobAt(u.jobs.find(j => (more && more.second ? j.second : j.named === named)), () => makeScholar(named), null, { named, person: named });
    if (how === 'up') { at('simmon'); at('wilem'); }
    else if (how === 'watching') { at('wilem'); at('simmon', { second: true }); }
    else if (how === 'asleep') { const s = who => BEDS.find(b => b.whose === who); inBed(s('simmon'), 2, 'SIMMON, ASLEEP'); inBed(s('wilem'), 5, 'WILEM, ASLEEP'); }
    if (night) inBed(BEDS.find(b => b.whose === 'mate'), 7, 'WHOEVER HAS THE OTHER HALF');

    /* The west wing: at their desks, and then in their beds. */
    const wing = u.jobs.filter(j => j.west && SINGLES[j.desk] !== undefined), theirs = (list, n) => list.filter(q => !mine || Math.hypot(q.x - mine.x, q.z - mine.z) > 0.5).sort((a, b) => want(a.n) - want(b.n)).slice(0, n);
    if (night) theirs(BEDS.map((b, n) => ({ ...b, n })).filter(b => b.room === 'west'), [3, 4, 6, 7, 8][tier]).forEach(b => inBed(b, b.n));
    else theirs(wing.filter(j => !mine || mine.his !== 'west' || j.desk !== SINGLES.length - 1).map(j => ({ ...j, n: j.desk })), back ? [2, 3, 4, 6, 7][tier] : 2).forEach(j => jobAt(j, () => makeStudent(day * 3 + j.n + 20), 'arcanist', { title: 'SOMEBODY AT THEIR BOOKS' }));

    /* And the east. Basil sits on his own trunk's side of the last bunk but one. */
    const bunks = BEDS.map((b, n) => ({ ...b, n })).filter(b => b.bunk !== undefined);
    if (night) theirs(bunks, [5, 7, 10, 13, 16][tier]).forEach(b => inBed(b, b.n));
    else {
      if (back) { const b = bunks.find(q => q.bunk === 9), s = this.edge(b); out.push({ ...s, build: () => makeStudent(4), person: 'basil', more: { ...fixed, named: 'basil' } }); }
      bunks.filter(b => b.bunk !== 9 && b.bunk !== 11 && b.top < 1).sort((a, b) => want(a.n) - want(b.n)).slice(0, back ? [1, 2, 3, 4, 5][tier] : 1).forEach(b => out.push({ ...this.edge(b), build: () => makeStudent(day * 5 + b.n), person: 'lodger', more: { ...fixed, title: 'SOMEBODY ON A BUNK' } }));
      u.seats.filter(s => s.board).map((s, n) => ({ ...s, n })).sort((a, b) => want(a.n) - want(b.n)).slice(0, back ? [2, 2, 3, 4, 5][tier] : 1).forEach(({ n, board, ...s }) => out.push({ ...s, build: () => makeStudent(day * 2 + n + 50), person: 'lodger', more: { ...fixed, title: 'SOMEBODY AT THE TABLE' } }));
    }
    return out;
  },
  /** The end of a bed, for sitting on. */
  edge: b => ({ x: b.x + Math.sin(b.yaw) * 0.82, y: b.y, z: b.z, yaw: b.yaw, sit: b.top + 0.01 }),

  pose(game, g, dt, want) {
    if (g.lies) {
      if (!g.cover) { g.cover = cover(g.blanket); g.cover.position.set(g.x, g.y + g.top, g.z); g.cover.rotation.y = g.yaw; if (g.tucked) g.cover.scale.x = 0.92; game.delveRoom.add(g.cover); }
      g.cover.visible = !g.away;
      lie(game, g, dt, want);
      return true;
    }
    if (!g.work) return false;
    work(game, g, dt, want, TALK);
    return true;
  },

  tick(game, dt) {
    const u = game.delveRoom.userData, p = game.p, room = mewsRoom(p.x, p.z), up = room === 'hub' ? ['hub', 'south', 'west', 'east', 'baths'] : room === 'south' ? ['hub', 'south', 'sim', 'wil', 'own', 'shared'] : [room, 'hub', 'south'];
    // nobody is drawn who is behind two walls
    for (const g of game.guests) { const seen = up.includes(mewsRoom(g.x, g.z)); g.obj.visible = seen; g.away = !seen; if (g.cover) g.cover.visible = seen; }
    followLamps(u, p, room);
    const fire = u.lights[0]; fire.userData.full = 1.4 * Math.max(0, Math.min(1, (10 - Math.hypot(p.x - fire.position.x, p.z - fire.position.z, p.y)) / 4));
  },

  touch(game, u, use) {
    const p = game.p, room = mewsRoom(p.x, p.z), who = game.nearestPerson(2.6), kind = game.bedKind, bed = bedOf(kind);
    const close = (q, r) => Math.hypot(q.x - p.x, q.z - p.z) < r && Math.abs((q.y || 0) - p.y) < 1.2;
    if (who && who.named === 'mewsward') { use('ASK ABOUT A BED', () => { game.audio.sfx('text'); game.askForBed(); }); return true; }
    if (room === 'wil' && this.friends(game) === 'watching') { use('ASK THEM TO KEEP WATCH', () => this.watch(game)); return true; }
    if (bed && close(besideBed(bed), 0.95)) { use('GO TO BED', () => game.goToBed()); return true; }
    if (who && Math.hypot(who.x - p.x, who.z - p.z) < 1.9) return false;
    if (kind === 'own' && room === 'own' && Math.hypot(READING.x - p.x, READING.z - p.z) < 1.3) { use('READ  ·  2 HOURS', () => game.readAtDesk()); return true; }
    if (kind === 'shared' && room === 'shared' && Math.hypot(NOTES.x - p.x, NOTES.z - p.z) < 1.3) { use('ASK TO COPY HIS NOTES', () => game.copyNotes()); return true; }
    if (room === 'baths' && TUBS.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 1.9)) { use('HAVE A BATH', () => game.bathe()); return true; }
    const it = u.looks.filter(q => close(q, q.near)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (it) use('LOOK  ·  ' + it.label, () => { game.audio.sfx('text'); game.ui.dialog(it.title, it.text); });
    return !!it;
  },

  /** They sit up with him, and nothing gets through while they do. */
  watch(game) {
    game.audio.sfx('text');
    game.ui.choice('WILEM', 'You are burned again. Show me.\n\nLie down there. Sim will take the first half of the night, and I will take the second. We will hold our Alar around you, and whoever it is will have to get past us.\n\nIt will do for a night and a day. It is not as good as a gram. Ask at the Fishery.', [
      { label: 'SLEEP HERE', run: () => {
        const st = game.f.student;
        game.sleepTill('MORNING', 'NOTHING BURNED YOU IN THE NIGHT');
        st.feud.watched = game.sky.day + 1;
        game.save(false, true);
      } }, { label: 'NOT NOW', run: () => {} }]);
  },

  /** Time has gone by: whoever is here now, and the covers of whoever was. */
  changeShift(game) {
    for (const c of game.guests.map(g => g.cover).filter(Boolean)) { game.delveRoom.remove(c); c.geometry.dispose(); }
    game.newFaces();
  },
  /** He gets up beside the bed that he slept in. */
  rise(game, kind) {
    const b = bedOf(kind), p = game.p;
    if (!b) return;
    const at = besideBed(b);
    p.x = at.x; p.z = at.z; p.y = p.fallFrom = at.y; p.vx = p.vy = p.vz = 0; p.yaw = b.yaw;
    game.aimCamera(b.yaw + PI);
  },
};
