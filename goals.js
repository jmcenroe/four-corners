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

import { TOWNS, POI } from './world.js';

/** How often he has to have seen the world go wrong before Bast will trade. */
export const SIGNS_FOR_BAST = 3;

const woken = f => Object.keys(f.waystones || {}).length;
const NEWARRE = TOWNS.find(t => t.name === 'NEWARRE');
const nextStone = game => { const w = game.nearestWaystone(); return w && [w.x, w.z]; };

export const PATHS = {
  story: {
    name: 'THE DOORS',
    ending: 'The Four-Plate Door is open',
    goals: [
      { id: 'wake', title: 'WAKE A GREYSTONE', at: nextStone,
        line: () => 'The old stones by the road are asleep. Put a hand on one',
        done: f => woken(f) > 0 },
      { id: 'signs', title: 'WATCH FOR THE SIGNS',
        line: f => `Waking a stone lets something through. Stay out on the road and see what goes wrong. ${Math.min(f.signsSeen || 0, SIGNS_FOR_BAST)} of ${SIGNS_FOR_BAST} seen`,
        done: f => !!f.box || (f.signsSeen || 0) >= SIGNS_FOR_BAST },
      { id: 'box', title: 'TELL BAST WHAT YOU SAW', at: () => [NEWARRE.x, NEWARRE.z],
        line: () => 'He is at Newarre, and he has kept something of yours',
        done: f => !!f.box },
      { id: 'stones', title: 'WAKE EVERY GREYSTONE', at: nextStone,
        line: (f, stones) => `${woken(f)} of ${stones} are awake`,
        done: (f, stones) => woken(f) >= stones },
      { id: 'door', title: 'OPEN THE FOUR-PLATE DOOR', at: game => game.archivesAt(),
        line: () => 'It is deep in the Stacks, under the Archives. Take the box with you',
        done: f => !!f.doorOpened },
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
    return { title: goal ? goal.title : path.name, line: goal ? goal.line(this.f, stones) : path.ending, did, all, over: !goal };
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
