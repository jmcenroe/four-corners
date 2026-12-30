/* ============================================================
   GOALS — what he is trying to do, and what comes after it

   A path is a list of goals, taken in order. What he is after is the first
   one on his path that is not done, and "done" is always read from what the
   file already knows, never kept a second time. So a file from before there
   were goals opens at the right one, and something done early is skipped
   when its turn comes.

   A goal has a `title`, a `line` for the menu and the map, `done`, and an
   `at` where there is somewhere to go. `done` and `line` are given the file
   and how many greystones the world has.
   ============================================================ */

import { POI, FAE_RING } from './world.js';
import { OUTLAWS } from './outlaws.js';
import { ENOUGH, RELAR, SPONSORS, heardOf, readyForRank } from './student.js';
import { STEP } from './rival.js';
import { CLUES, searched, foundThere } from './farm.js';
import { FORGED } from './arms.js';

/** How often he has to have seen the world go wrong before Bast will trade. */
export const SIGNS_FOR_BAST = 3;

const woken = f => Object.keys(f.waystones || {}).length;
const nextStone = game => { const w = game.nearestWaystone(); return w && [w.x, w.z]; };

const sat = f => (f.student ? f.student.sat : 0), terms = f => (f.student ? f.student.terms : 0), ranked = f => !!(f.student && f.student.rank);
const hollows = game => game.doorAt('hollows'), lectures = game => game.doorAt(game.enrolled ? 'mains' : 'hollows');
const relar = f => !!f.student && f.student.rank > 1;
/** Has the trouble with Ambrose got past one of its steps? */
const past = step => f => !!(f.student && f.student.feud && f.student.feud.at > step);
const down = (f, id) => !!(f.outlaws && f.outlaws[id]);
const hunt = id => { const o = OUTLAWS.find(o => o.id === id); return { id, title: 'FIND ' + o.name, at: game => game.outlawSpot(id), line: () => o.line, done: f => down(f, id) }; };
/** What it takes to stand up to whoever is under the oak. */
export const FIT = { weapon: 3, hearts: 4 };
const LAPSED = 'This term is not paid for. See the masters at Hollows, and then the bursar';

export const PATHS = {
  story: {
    name: 'THE DOORS',
    pick: 'FOLLOW THE OLD STONES',
    ending: 'The box is open, and the Four-Plate Door is still shut',
    goals: [
      { id: 'wake', title: 'WAKE A GREYSTONE', at: nextStone,
        line: () => 'The old stones by the road are asleep. Put a hand on one',
        done: f => woken(f) > 0 },
      { id: 'signs', title: 'SEE WHAT GOES WRONG', at: game => game.signSpot(),
        line: f => (f.sign ? `Something is wrong at ${f.sign.where}. Go and see, or keep away and let it pass.` : 'Waking a stone lets something through. Stay out on the road, and it will show itself.')
          + ` ${Math.min(f.signsSeen || 0, SIGNS_FOR_BAST)} of ${SIGNS_FOR_BAST} seen`,
        done: f => !!f.box || (f.signsSeen || 0) >= SIGNS_FOR_BAST },
      { id: 'box', title: 'TELL BAST WHAT YOU SAW', at: game => game.bastAt(),
        line: () => 'By day he is at the lightning tree, south of Newarre. After dark he is in the yard of the inn. He has kept something of yours',
        done: f => !!f.box },
      { id: 'wedding', title: 'ASK ABOUT THE WEDDING', at: game => game.ninaAt(),
        line: () => 'Everybody at a wedding near Trebon was killed. Nobody in the town will talk about it, but a girl called Nina, by the church, saw something',
        done: f => !!f.farm && !!(f.farm.asked || foundThere(f)) },
      { id: 'farm', title: 'SEARCH THE MAUTHEN FARM', at: game => game.clueAt(),
        line: f => `It is on Barrow Hill, west of Trebon. Look round the yard, at the barn and behind the house. ${foundThere(f)} of ${CLUES.length} things found`,
        done: searched },
      { id: 'pot', title: 'ASK SKARPI ABOUT THE POT', at: game => game.skarpiAt(),
        line: f => 'He tells stories at the Half-Mast, by the docks in Tarbean. Show him the piece' + (f.farm && f.farm.night ? '' : '. Or go back to the farm after dark first, and see who comes'),
        done: f => !!f.farm && !!f.farm.told },
      { id: 'stones', title: 'WAKE EVERY GREYSTONE', at: nextStone,
        line: (f, stones) => `${woken(f)} of ${stones} are awake`,
        done: (f, stones) => woken(f) >= stones },
      { id: 'door', title: 'TAKE THE BOX TO THE DOOR', at: game => game.archivesAt(),
        line: () => 'The Four-Plate Door is deep in the Stacks, under the Archives. Hold the box up to it',
        done: f => !!f.boxOpened },
    ],
  },
  /* `now` is whether this term is paid for: whoever lets one lapse is sent
     back to Hollows, whichever goal he had come to. */
  student: {
    name: 'THE ARCANUM',
    ending: 'You are Re\'lar, and a master spoke for you',
    pick: 'STUDY AT THE UNIVERSITY',
    goals: [
      { id: 'admit', title: 'SIT YOUR ADMISSIONS', at: hollows,
        line: () => 'The masters are at Hollows, on the University grounds, by day. Listen at the back first if you like',
        done: f => sat(f) > 0 },
      { id: 'tuition', title: 'PAY THE BURSAR', at: hollows,
        line: () => 'He is in the basement of Hollows. If you are short, Devi lends, over the butcher\'s in Imre',
        done: f => terms(f) > 0 },
      { id: 'bed', title: 'FIND SOMEWHERE TO SLEEP', at: game => game.doorAt('mews'),
        line: () => 'The steward at the Mews lets beds by the term, with your meals. One talent is the least. Or stay at an inn, and go to a lecture',
        done: f => ranked(f) || heardOf(f.student) > 0 || !!(f.student && f.student.beds) },
      { id: 'lectures', title: 'LEARN ENOUGH FOR THE ARCANUM', at: lectures,
        line: (f, stones, now) => now === false ? LAPSED : `Lectures are in Mains, the Crucible and the Fishery. ${Math.min(heardOf(f.student), ENOUGH)} of ${ENOUGH} heard, and both on sympathy have to be among them`,
        done: f => ranked(f) || readyForRank(f.student) },
      { id: 'elir', title: 'ASK FOR A PLACE', at: hollows,
        line: (f, stones, now) => now === false ? LAPSED : 'You know enough. Ask at Hollows for a place in the Arcanum',
        done: ranked },
      { id: 'ambrose', title: 'SEE WHAT AMBROSE WANTS', at: game => game.ambroseAt(),
        line: () => 'Ambrose Jakis is saying they let you in for a joke. He stands outside the Golden Pony, by the University',
        done: past(STEP.MEET) },
      { id: 'song', title: 'SING THE SONG', at: () => null,
        line: () => 'Ask at the bar in any taproom, or at the Eolian. Every house pays you for it once',
        done: past(STEP.SING) },
      { id: 'men', title: 'WATCH THE ROAD', at: () => null,
        line: () => 'Ambrose has money, and he does not do his own fighting. Go out on the road, away from any town, and be ready',
        done: past(STEP.MEN) },
      { id: 'gram', title: 'MAKE A GRAM', at: game => game.fisheryAt(),
        line: (f, stones, now) => now === false ? LAPSED : 'Somebody is burning you from far away. A gram stops it. Ask at the stores ledger in the Fishery, by day, with six jots',
        done: past(STEP.BURNS) },
      { id: 'charge', title: 'ANSWER FOR IT AT HOLLOWS', at: hollows,
        line: () => 'You can bring one charge against Ambrose. Think about which one you can prove',
        done: past(STEP.CHARGE) },
      { id: 'again', title: 'PAY FOR ANOTHER TERM', at: hollows,
        line: () => 'The masters sit again on the last day of the season. The Fishery pays best for deck lamps, now that you are E\'lir',
        done: f => terms(f) > 1 },
      { id: 'more', title: 'HEAR MORE LECTURES', at: lectures,
        line: (f, stones, now) => now === false ? LAPSED : `To be Re'lar you have to have heard ${RELAR}. You have heard ${Math.min(heardOf(f.student), RELAR)}`,
        done: f => relar(f) || heardOf(f.student) >= RELAR },
      { id: 'relar', title: 'FIND A MASTER TO BACK YOU', at: game => SPONSORS.some(s => s.done(game.f)) ? game.doorAt('hollows') : null,
        line: (f, stones, now) => now === false ? LAPSED : SPONSORS.some(s => f.student && s.done(f)) ? 'One of them will. Ask at Hollows' : 'Ask at Hollows what each of them wants to see first',
        done: relar },
    ],
  },
  /* Each further from the University than the last, and into the Eld at the end. */
  adventure: {
    name: 'THE TAX ROAD',
    pick: 'HUNT OUTLAWS ON THE ROAD',
    ending: 'The road is safer than it was, and you wear a shadow for a cloak',
    goals: [
      { id: 'camp', title: 'PUT OUT A CAMPFIRE', at: game => game.nearestCamp(),
        line: () => 'Bandits camp off the road. Clear out one camp. Any inn has word of them, and pays for it',
        done: f => Object.keys(f.camps || {}).length > 0 },
      hunt('pell'), hunt('dorn'), hunt('voss'),
      { id: 'fit', title: 'GET READY FOR THE ELD', at: () => null,
        line: f => `You want a Vintish sword${f.weapon >= FIT.weapon ? ' (you have one as good)' : f.iron >= FORGED[FIT.weapon].iron ? '. You have the pig iron for it, so take it to a smith' : `, which a smith makes from ${FORGED[FIT.weapon].iron} bars of pig iron. Camps and old cellars have it`}, and ${FIT.hearts} hearts${f.maxHearts >= FIT.hearts ? ' (you have them)' : '. An iron wheel by the road gives one for 4 iron spokes, or for 1 and some coin'}`,
        done: f => (f.weapon >= FIT.weapon && f.maxHearts >= FIT.hearts) || down(f, 'mail') },
      hunt('mail'),
      { id: 'ring', title: 'GO THROUGH THE RING', at: () => [FAE_RING.x, FAE_RING.z],
        line: f => f.shaed ? 'You have what you came for. Walk round the two tall stones to get home'
          : 'He went somewhere. There is a ring of greystones in the Eld, not far from the oak. Stand in it, go through, and bring something back',
        done: f => !!f.shaed && !!f.faeBack },
    ],
  },
};

/** The path a file is on. One that was never asked is on the first there was. */
export const pathOf = f => PATHS[f.path] || PATHS.story;
/** The goal a file has come to, or null when its path is walked to the end. */
export const goalOf = (f, stones) => pathOf(f).goals.find(g => !g.done(f, stones)) || null;

export const Goals = {
  get stoneCount() { return this.pois.reduce((n, p) => n + (p.kind === POI.WAYSTONE), 0); },

  /** The doors of the Archives, or the middle of the place from far off. */
  archivesAt() {
    const poi = this.pois.find(p => p.kind === POI.UNIVERSITY), node = poi && this.propNodes.get(poi.id);
    return node ? this.archiveDoors(node) : poi && [poi.x, poi.z];
  },

  fisheryAt() { return this.studentSpot([-32, -20]); },

  /** The nearest camp still lit that nobody with a name is at. */
  nearestCamp() {
    const [x, z] = this.here;
    let best = null, bd = Infinity;
    for (const p of this.pois) if (p.kind === POI.CAMP && !p.oak && !this.f.camps[p.id] && !this.outlawAt(p.id)) { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = [p.x, p.z]; } }
    return best;
  },

  /** What he is after, for the menu: its name, a line on it, and how far along. */
  goalCard() {
    const path = pathOf(this.f), stones = this.stoneCount, goal = goalOf(this.f, stones), all = path.goals.length;
    const did = path.goals.filter(g => g.done(this.f, stones)).length;
    return { title: goal ? goal.title : path.name, line: goal ? goal.line(this.f, stones, this.enrolled) : path.ending, did, all, over: !goal };
  },

  /** Which path. It locks nothing: it is only what the flag points at. */
  askPath() {
    const now = this.f.path;
    this.ui.choice('WHAT ARE YOU AFTER?',
      'The old stones by the road have started to wake, and something is coming through. There is the University, if you can pay for it. And there are men with a price on them.\n\nNothing is closed to you either way. You can choose again from the menu.',
      Object.keys(PATHS).map(id => ({ label: PATHS[id].pick + (id === now ? '  ·  AS YOU ARE' : ''), run: () => { this.f.path = id; this.startGoals(); this.save(false, true); } })));
  },

  /** A file has been opened: say what it is after once the screen is clear. */
  startGoals() { this._goal = undefined; this._goalT = 0; this.goalSpot = null; },

  /** Twice a second. A new goal waits until nothing else is being said. */
  tickGoals(dt) {
    this._goalT -= dt;
    if (this._goalT > 0) return;
    this._goalT = 0.5;
    const goal = goalOf(this.f, this.stoneCount), id = goal ? goal.id : '';
    this.goalSpot = (goal && goal.at && goal.at(this)) || null;
    if (id === this._goal || this.ui.bigT > 0 || this.ui.toastT > 0) return;
    this._goal = id;
    if (goal) this.ui.bigTitle(goal.title, 'WHAT YOU ARE AFTER');
  },
};
