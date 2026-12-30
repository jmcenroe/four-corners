/* ============================================================
   PERSISTENCE — three travelling files
   A file lives in the viewer's private artifact store when the
   page is signed in, so a day's walk begun on a laptop picks
   up on a phone. localStorage is the fallback when it isn't.
   ============================================================ */

import { blankPurse } from './money.js';

const LS_KEY = 'fourcorners.open.files.v1';
const CONNECT_TIMEOUT = 10000;

/* A file written before the purse existed carries a flat `talents`
   integer. One old talent becomes one drab, which keeps the numbers
   people already have looking like the numbers they had — a hundred
   talents was always more of a handful than a fortune. */
export function migrate(f) {
  if (!f.purse || typeof f.purse !== 'object') f.purse = blankPurse();
  if (typeof f.talents === 'number' && f.talents > 0) {
    f.purse.drabs = (f.purse.drabs || 0) + f.talents;
  }
  delete f.talents;
  if (typeof f.purse.drabs !== 'number') f.purse.drabs = 0;
  if (typeof f.purse.bits !== 'number') f.purse.bits = 0;
  return f;
}

/* A greystone's id is its position, and it stands on the highest ground
   near its site — so a change to the land can move it out from under a
   file that has already woken it. Carry each such record to the stone
   that is there now, or the player finds it asleep and wakes one door
   twice. Stones are hundreds of metres apart, so the nearest within
   STRAY is the same stone; anything further off is left alone. */
const STRAY = 160;
export function resettleWaystones(f, pois) {
  const stones = pois.filter(p => p.kind === 'waystone');
  const ids = new Set(stones.map(p => p.id));
  for (const id of Object.keys(f.waystones)) {
    if (ids.has(id)) continue;
    const [, x, z] = id.split(':').map(Number);
    let best = null, bd = STRAY;
    for (const p of stones) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < bd) { bd = d; best = p; }
    }
    if (!best) continue;
    delete f.waystones[id];
    f.waystones[best.id] = 1;
  }
}

/* The whole world was laid out again when it was built on the map from the
   book, and nothing in an older file is where it was. `land` in a file says
   which layout it was last open on. These are where the ten stones stood
   before, in `region` order, so a woken one can be told from its position. */
export const LAND = 2;
const OLD_STONES = [[-170, -470], [50, -390], [880, 20], [-380, -560], [820, -600],
  [1360, -260], [-250, 1240], [1120, 380], [1440, -800], [-700, -1040]];

/** Bring a file onto the land as it is now. True if it had to be carried
    over from the old one: the stones stay woken and he stands by the one he
    was nearest, but the map he had walked is a map of somewhere else. */
export function resettle(f, pois) {
  if (f.land === LAND) { resettleWaystones(f, pois); return false; }
  const stones = pois.filter(p => p.kind === 'waystone').sort((a, b) => a.region - b.region);
  const off = (x, z, i) => Math.hypot(x - OLD_STONES[i][0], z - OLD_STONES[i][1]);
  /* A stone was nudged to high ground, up to 720 m from its place, so the
     surest pairs are settled first and no stone is given out twice. */
  const pairs = Object.keys(f.waystones).flatMap(id => {
    const [, x, z] = id.split(':').map(Number);
    return OLD_STONES.map((_, i) => ({ id, i, d: off(x, z, i) }));
  }).sort((a, b) => a.d - b.d);
  const done = new Set(), given = new Set();
  f.waystones = {};
  for (const { id, i } of pairs) {
    if (done.has(id) || given.has(i)) continue;
    done.add(id); given.add(i);
    if (stones[i]) f.waystones[stones[i].id] = 1;
  }
  if (f.pos) {
    let near = 0;
    for (let i = 1; i < OLD_STONES.length; i++) if (off(...f.pos, i) < off(...f.pos, near)) near = i;
    if (stones[near]) f.pos = [stones[near].x + 6, stones[near].z + 6];
  }
  f.seen = {}; f.trail = []; f.cleared = {}; f.smashed = {}; f.felled = {}; f.job = null; f.sign = null; f.struck = {};
  f.land = LAND;
  return true;
}

/** A name as a file keeps it; '' if there is nothing in it. */
export const cleanName = s => String(s || '').trim().toUpperCase().slice(0, 10).trim();

export const BLANK = () => ({
  name: '',
  named: 0,             // when it was last renamed, so that name wins wherever he plays next
  used: false,
  // body
  maxHearts: 3,
  hearts: 3,
  maxAlar: 1,
  alar: 1,
  orbs: 0,              // iron spokes; the name is older than they are, and files hold it
  deaths: 0,
  // pockets
  /* Two coinages, each a whole number of its smallest coin. See
     money.js for why this is an integer and not a float. */
  purse: blankPurse(),
  arrows: 20,
  bombs: 8,
  rune: 0,
  weapon: 0,            // which of WEAPONS in arms.js, 0 no sword
  iron: 0,              // bars of pig iron
  firstBar: 0,          // whether he has the one near where he set out
  ketan: 0,             // whether Vashet has taught him
  bouts: 0,             // won in the yard at Haert, of three
  hasBow: true,
  hasGlider: false,
  // the world as you left it
  waystones: {},           // poi id -> true
  delves: {},          // poi id -> true
  chests: {},
  runes: {},
  camps: {},            // id -> time cleared, so camps refill after a long night
  cleared: {},          // wander cell -> playtime it was fought clear
  statues: {},
  smashed: {},          // 'poi id#number' -> playtime a jar or a cart was broken; whole again in a day
  felled: {},           // where a plant stood -> [playtime, x, y, z, stump]; grows back in a day
  seen: {},             // coarse map cells walked
  trail: [],            // x,z pairs of the route actually taken
  folkSlain: 0,         // travellers and townsfolk struck down; the towns thin out
  signsSeen: 0,         // how many of the signs he went to and saw
  signs: {},            // which of the seven kinds, in signs.js
  sign: null,           // the one going on: {k, id, left, where}
  struck: {},           // place -> [playtime, kind, whether he saw]; forgotten in a day
  passed: 0,            // how many running he has kept away from
  marketDay: 0,         // a town's counters are cheap until dusk
  wheelCoin: 0,         // times the Iron Wheel was paid in coin; its price climbs
  priceHeat: {},        // 'TOWN:line' -> times bought today; burns off at dusk
  haggled: {},          // 'TOWN:trade' -> how the talk about the price went there, until dusk
  goods: {},            // what is in his pack, in loads: see trade.js
  pack: 0,              // which size of pack, 0 the one he set out with
  coat: 0,              // what he wears under the cloak, 0 nothing
  keen: 0,              // playtime until which the blade is sharp
  job: null,            // the work he has taken on, one piece at a time
  worked: {},           // inn -> the day after the one work was last taken there on
  jobsDone: 0,
  nameLost: 0,          // dying costs your name; a greystone gives it back
  box: 0,               // the Lackless box — carried, and shut until `boxOpened`
  boxOpened: 0,      // the Lackless box, in front of the four-plate door; what is in it keeps his name
  under: {},            // the Underthing: what was found and given, the key, whether the last door is open, and `seen`, his map of it
  pipes: 0,             // the silver pipes of the Eolian
  eolianDay: 0,         // the day after the one he last paid at its door on, and
  playedDay: 0,         //   last played there on: 0 is never
  storyDay: 0,          // the same, for a story from Skarpi
  stories: 0,           // how many he has heard
  cloak: 0,             // which colour the tailor dyed it, 0 as it came
  booksRead: 0,         // second-hand books bought, so the next is another
  news: {},             // inn -> the same, for what the keeper had heard
  medicaOwes: 0,        // what he owes the Medica for being mended, in drabs
  tonics: 0,            // Medica glass: mends you
  draughts: 0,          // and the blue one, which fills your Alar
  faeSeen: 0,           // the ring of greystones in the Eld
  faeOpen: 0,
  faeBack: 0,           // times he has come back through it
  shaed: 0,             // the cloak of shadow from the other side
  farm: {},             // what he has found out about the Mauthens: see farm.js
  outlaws: {},          // the ones with names: id -> 1 brought down, 2 and paid for
  student: null,        // being at the University: see student.js
  path: '',             // which path he is on, in goals.js; '' was never asked
  closeBinds: 0,        // bindings made through a good link; Elxa Dal waits for ten
  stoneHeart: 0,        // whether he has taught him to keep hold of Heart of Stone
  land: 0,              // which layout of the world this was last open on
  seed: 0,              // filled on the first start; the land is this number
  pos: null,
  yaw: 0,
  timeOfDay: 0.42,
  day: 0,               // midnights gone by; season.js makes the year out of it
  playtime: 0,
  updated: 0,
});

/** Whether whoever is playing owns the page the game is published on, which
    is claude.ai's word and not something a file can say. Anywhere else, and
    for anybody signed out, no. Never kept: the next player may be another. */
export async function ownerHere() {
  try {
    const user = await window.claude.use('user');
    return (await user.isOwner()) === true;
  } catch (e) { return false; }
}

export class SaveStore {
  constructor() {
    this.db = null;
    this.uid = null;
    this.cloud = false;
    this.files = [BLANK(), BLANK(), BLANK()];
    this.status = 'local';
    this.onStatus = null;
  }

  _setStatus(s) { this.status = s; if (this.onStatus) this.onStatus(s); }

  loadLocal() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) for (let i = 0; i < 3; i++) this.files[i] = migrate({ ...BLANK(), ...(arr[i] || {}) });
      }
    } catch (e) { /* blocked storage — blanks are fine */ }
    return this.files;
  }

  async connect() {
    if (!window.claude || typeof window.claude.use !== 'function') { this._setStatus('local'); return false; }
    let timer;
    const timeout = new Promise(res => { timer = setTimeout(() => res([null, null]), CONNECT_TIMEOUT); });
    try {
      const [db, user] = await Promise.race([
        Promise.all([window.claude.use('db'), window.claude.use('user')]),
        timeout,
      ]);
      if (!db || !user) { this._setStatus('local'); return false; }
      this.db = db;
      this.uid = await user.id();
      if (!this.uid) { this._setStatus('local'); return false; }
      this.cloud = true;
      this._setStatus('syncing');
      await this.pullAll();
      this._setStatus('cloud');
      return true;
    } catch (e) {
      this._setStatus('local');
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  /* Collection paths need an odd segment count; 'data/users/<id>' is the
     viewer's own private subtree, so each file is a document inside it. */
  _col() { return this.db.collection('data/users/' + this.uid); }
  _docId(slot) { return 'fourcorners_open_' + slot; }

  async pullAll() {
    if (!this.cloud) return this.files;
    for (let i = 0; i < 3; i++) {
      try {
        const remote = await this._pull(i);
        if (remote && remote.name !== this.files[i].name && remote.updated === this.files[i].updated) await this._push(i);
      } catch (e) { /* missing doc == empty file */ }
    }
    this.flushLocal();
    return this.files;
  }

  _push(i) { return this._col().doc(this._docId(i)).set(JSON.parse(JSON.stringify(this.files[i]))); }

  /** One file from the account: whichever was played last, under whichever
      name was given last. Resolves to what the account held. */
  async _pull(i) {
    const snap = await this._col().doc(this._docId(i)).get();
    const remote = snap && (snap.data ? (typeof snap.data === 'function' ? snap.data() : snap.data) : null);
    if (!remote || !remote.used) return null;
    const local = this.files[i];
    if (!local.used || (remote.updated || 0) >= (local.updated || 0)) this.files[i] = migrate({ ...BLANK(), ...remote });
    // the seed says they are one adventure and not two that had the same slot
    if (local.used && local.seed === remote.seed) {
      const { name, named } = (local.named || 0) > (remote.named || 0) ? local : remote;
      Object.assign(this.files[i], { name, named: named || 0 });
    }
    return remote;
  }

  /** `updated` is left alone: a new name is not play, and must not make an
      old copy on this device look newer than what was played on another. */
  async rename(slot, to) {
    const name = cleanName(to), f = this.files[slot];
    if (!name || !f.used || name === f.name) return false;
    f.name = name; f.named = Date.now();
    this.flushLocal();
    if (this.cloud) {
      try {
        await this._pull(slot);          // it may have been played elsewhere since
        this.flushLocal();
        await this._push(slot);
      } catch (e) { /* kept here, and sent up the next time the page opens */ }
    }
    return true;
  }

  flushLocal() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(this.files)); } catch (e) {}
  }

  async write(slot, file) {
    file.updated = Date.now();
    file.used = true;
    this.files[slot] = file;
    this.flushLocal();
    if (!this.cloud) return 'local';
    try {
      await this._col().doc(this._docId(slot)).set(JSON.parse(JSON.stringify(file)));
      return 'cloud';
    } catch (e) { return 'local'; }
  }

  async erase(slot) {
    this.files[slot] = BLANK();
    this.flushLocal();
    if (!this.cloud) return;
    try { await this._col().doc(this._docId(slot)).delete(); } catch (e) {}
  }
}
