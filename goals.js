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

import { POI } from './world.js';
import { ENOUGH, heardOf, readyForRank } from './student.js';

/** How often he has to have seen the world go wrong before Bast will trade. */
export const SIGNS_FOR_BAST = 3;

const woken = f => Object.keys(f.waystones || {}).length;
const nextStone = game => { const w = game.nearestWaystone(); return w && [w.x, w.z]; };

const sat = f => (f.student ? f.student.sat : 0), terms = f => (f.student ? f.student.terms : 0), ranked = f => !!(f.student && f.student.rank);
const hollows = game => game.doorAt('hollows'), lectures = game => game.doorAt(game.enrolled ? 'mains' : 'hollows');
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
    ending: 'You have a place in the Arcanum, and a second term paid for',
    pick: 'STUDY AT THE UNIVERSITY',
    goals: [
      { id: 'admit', title: 'SIT YOUR ADMISSIONS', at: hollows,
        line: () => 'The masters are at Hollows, on the University grounds, by day. Listen at the back first if you like',
        done: f => sat(f) > 0 },
      { id: 'tuition', title: 'PAY THE BURSAR', at: hollows,
        line: () => 'He is in the basement of Hollows. If you are short, Devi lends, over the butcher\'s in Imre',
        done: f => terms(f) > 0 },
      { id: 'lectures', title: 'LEARN ENOUGH FOR THE ARCANUM', at: lectures,
        line: (f, stones, now) => now === false ? LAPSED : `Lectures are in Mains, the Crucible and the Fishery. ${Math.min(heardOf(f.student), ENOUGH)} of ${ENOUGH} heard, and both on sympathy have to be among them`,
        done: f => ranked(f) || readyForRank(f.student) },
      { id: 'elir', title: 'ASK FOR A PLACE', at: hollows,
        line: (f, stones, now) => now === false ? LAPSED : 'You know enough. Ask at Hollows for a place in the Arcanum',
        done: ranked },
      { id: 'again', title: 'PAY FOR ANOTHER TERM', at: hollows,
        line: () => 'The masters sit again on the last day of the season. The Fishery pays best for deck lamps, now that you are E\'lir',
        done: f => terms(f) > 1 },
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
      'The old stones by the road have started to wake, and something is coming through. Or there is the University, if you can pay for it.\n\nNothing is closed to you either way. You can choose again from the menu.',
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
