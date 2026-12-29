/* ============================================================
   RIVAL — the trouble with Ambrose Jakis

   It starts once he is E'lir, and it is kept as `f.student.feud`: how far it
   has come (`at`, one of the numbers in `STEP`), and what he did on the way.
   He makes a song of Ambrose or he walks away, and either way men are hired.
   One of them has a compass that points at him, which can be proved. After
   that something burns him now and then from a long way off, which cannot be,
   and a gram puts a stop to it. Then he may bring a charge at Hollows, and he
   wins it only if he charges what he can prove.

   Nothing here can kill him by itself, and nothing in it can be missed for
   good. What is the books' and what is ours is in LORE.md.
   ============================================================ */

import { TOWNS, townEdge } from './world.js';
import * as Money from './money.js';

export const STEP = { MEET: 0, SING: 1, MEN: 2, BURNS: 3, CHARGE: 4, OVER: 5 };

/* `falls` is the method for when one of them is brought down. */
const HIRED = { name: 'A HIRED MAN', falls: 'hiredFalls', stats: { hp: 24, dmg: 3 } };
const OUT = 45, FIRST = 25, AGAIN = 150;      // metres clear of any town; seconds until they come, and come back
const BURN = [130, 110];                      // seconds from one burn to the next, at least and over that
export const TIP = 12;                        // what a house throws in for the song, once each
export const AWARD = 300, SONG_COSTS = 100;   // the fine that comes to him, and what the song takes off it

/** What each charge comes to. Only the first can be proved. */
export const CHARGES = [
  { id: 'men', label: 'HE HIRED MEN TO ATTACK ME', won: true },
  { id: 'burns', label: 'HE BURNED ME FROM FAR AWAY', won: false,
    says: 'Malfeasance is the worst thing one of us can be charged with, and you have brought us a feeling in your arm. We cannot find a man guilty of that. The charge fails, and it cannot be brought again.' },
  { id: 'spite', label: 'HE IS CRUEL TO EVERYBODY', won: false,
    says: 'I dare say. If that were against the rules, this table would be shorter. The charge fails, and it cannot be brought again.' },
];

const say = n => Money.long(n, Money.CEALD).toLowerCase();

export const Rival = {
  /** The trouble as it stands, or null for anybody who is not of the Arcanum. */
  get feud() {
    const st = this.f.student;
    return st && st.rank ? st.feud || (st.feud = { at: STEP.MEET, songs: {} }) : null;
  },
  /** Where Ambrose stands by day: outside the Golden Pony. */
  ambroseAt() {
    const poi = this.pois.find(q => q.kind === 'town' && q.name === 'THE UNIVERSITY'), node = poi && this.propNodes.get(poi.id);
    const v = node && node.obj && (node.obj.userData.venues || []).find(q => q.name === 'THE GOLDEN PONY');
    return v ? [poi.x + v.x, poi.z + v.z] : poi && [poi.x, poi.z];
  },

  askAmbrose(rec) {
    const F = this.feud, who = 'AMBROSE JAKIS';
    this.audio.sfx('text');
    if (!F || (F.at !== STEP.MEET && F.at !== STEP.OVER)) { this.ui.speech(rec, who, this.pickLine(rec, 'talk'), this.folkNote(rec)); return; }
    if (F.at === STEP.OVER) {
      this.ui.speech(rec, who, { won: 'I have paid your three talents. I spend more than that on gloves. Do not speak to me again.',
        lost: 'You stood in front of nine masters and told them your arm hurt. I have been telling everybody.' }[F.end]
        || 'I hear you had something to say about me at Hollows, and did not say it. That was wise.', this.folkNote(rec));
      return;
    }
    const go = song => () => {
      F.at = song ? STEP.SING : STEP.MEN; F.song = song;
      this._menT = FIRST;
      this.ui.toast(song ? 'SING IT IN ANY TAPROOM  ·  ASK AT THE BAR' : 'YOU WALK AWAY  ·  HE IS STILL TALKING');
      this.save(false, true);
    };
    this.ui.choice(who, 'So they gave you a place in the Arcanum. I told them it was a mistake. I have been telling everybody, in fact. They let you in for a joke, and nobody has had the heart to say so.\n\n'
      + 'Everybody on the step is waiting to see what you do.', [
      { label: 'MAKE UP A SONG ABOUT HIM', run: go(1) },
      { label: 'WALK AWAY', run: go(0) }]);
  },

  /** Something to add to what is asked at a bar, or null. */
  songAt(house) {
    const F = this.feud;
    if (!F || !F.song || F.songs[house] || F.at > STEP.CHARGE) return null;
    return { label: 'SING THEM THE SONG ABOUT AMBROSE', run: () => {
      F.songs[house] = 1;
      const coin = this.coinage;
      Money.add(this.f.purse, coin, TIP);
      if (F.at === STEP.SING) { F.at = STEP.MEN; this._menT = FIRST; }
      this.audio.sfx('talent');
      if (this.clapFor && this.guests && this.show) this.clapFor(1);
      this.ui.bigTitle('THE WHOLE ROOM SINGS IT', 'A DONKEY WHO WANTED TO BE AN ARCANIST  ·  ' + Money.short(TIP, coin));
      this.save(false, true);
    } };
  },

  /** Every frame. Out in the open the men come, and later the burning does. */
  tickFeud(dt) {
    const st = this.f.student;
    if (!st || !st.feud || this.mode === 'delve' || this.aboard || this.p.state === 'swim' || this.p.state === 'glide') return;
    const F = st.feud;
    if (F.at === STEP.MEN) this.menCome(dt);
    else if (F.at === STEP.BURNS && !F.gram && F.watched !== this.sky.day + 1) this.burns(dt);
  },

  menCome(dt) {
    if (this.enemies.some(e => e.named === HIRED) || this._sentFor.length) return;
    const p = this.p;
    if (this._menT === undefined) this._menT = FIRST;
    if (TOWNS.some(t => townEdge(t, p.x, p.z) < OUT) || this.enemies.some(e => this.contends(e))) return;
    this._menT -= dt;
    if (this._menT > 0 || this.ui.bigT > 0) return;
    const n = this.feud.song ? 2 : 1, a = p.yaw, spots = [];
    for (let i = 0; i < n; i++) {
      const b = a + (i ? 0.5 : -0.2), x = p.x + Math.sin(b) * 17, z = p.z + Math.cos(b) * 17;
      if (this.dryAt(x, z)) spots.push([x, z]);
    }
    if (spots.length < n) { this._menT = 4; return; }
    this._menT = AGAIN;                       // if he gets away from them, or does not get up
    this._menLeft = n;
    for (const [x, z] of spots) this.sendFor('bandit', x, z, { home: [p.x, p.z], named: HIRED });
    this.audio.sfx('error');
    this.ui.bigTitle(n > 1 ? 'TWO MEN STOP YOU' : 'A MAN STOPS YOU', n > 1 ? 'THEY KNOW YOUR NAME' : 'HE KNOWS YOUR NAME');
  },
  hiredFalls(e) {
    const F = this.feud;
    if (!F || F.at !== STEP.MEN || this.enemies.some(q => q !== e && q.alive && q.named === HIRED)) return;
    F.at = STEP.BURNS;
    this._burnT = 40;
    this.audio.sfx('discover');
    this.ui.bigTitle('HE HAD A COMPASS', 'ONE OF YOUR HAIRS IS IN IT, AND IT POINTS AT YOU');
    this.save(false, true);
  },

  /** Half a heart, and never the last of him, nor while he is fighting. */
  burns(dt) {
    if (this._burnT === undefined) this._burnT = BURN[0];
    this._burnT -= dt;
    if (this._burnT > 0 || this.ui.bigT > 0 || this.enemies.some(e => this.contends(e))) return;
    this._burnT = BURN[0] + Math.random() * BURN[1];
    if (this.f.hearts > 1) this.f.hearts -= 0.5;
    this.audio.sfx('hurt');
    this.ui.flash('#ff8a3a', 0.4);
    this.ui.toast('YOUR ARM BURNS, AND THERE IS NO FIRE  ·  YOU NEED A GRAM');
  },

  /** The Fishery's ledger asks this for the gram, while he needs one. */
  get needsGram() { const F = this.feud; return !!F && F.at === STEP.BURNS && !F.gram; },
  wearGram() {
    const F = this.feud;
    F.gram = 1; F.at = STEP.CHARGE;
    this.audio.sfx('upgrade');
    this.ui.bigTitle('A GRAM', 'NOBODY CAN BURN YOU FROM FAR AWAY  ·  SYMPATHISTS HURT YOU HALF AS MUCH');
    this.save(false, true);
  },
  /** What is left of a sympathist's fire by the time it is through the gram. */
  throughGram(dmg) { const st = this.f.student; return st && st.feud && st.feud.gram ? dmg / 2 : dmg; },

  /* ---------------- Hollows ---------------- */
  get canCharge() { const F = this.feud; return !!F && F.at === STEP.CHARGE; },
  bringCharge() {
    const F = this.feud, over = end => { F.at = STEP.OVER; F.end = end; this.save(false, true); };
    this.ui.choice('THE MASTERS', 'Nine masters sit at the table with two horns. Ambrose stands at one end of it, and you stand at the other. You have the compass in your pocket.\n\nMaster Herma asks what you are charging him with. You may bring one charge.', [
      ...CHARGES.map(c => ({ label: c.label, run: () => {
        if (!c.won) { over('lost'); this.audio.sfx('error'); this.ui.dialog('MASTER HERMA', c.says); return; }
        const pay = AWARD - (F.song ? SONG_COSTS : 0);
        over('won');
        Money.add(this.f.purse, Money.CEALD, pay);
        this.audio.sfx('discover');
        this.ui.dialog('MASTER HERMA', 'You put the compass on the table. The needle swings round and points at you, and it goes on pointing at you while Master Kilvin walks it round the room.\n\nThat is enough for me. Ambrose will pay you ' + say(AWARD) + '.'
          + (F.song ? ' Master Hemme has asked me to mention a song. I have heard it. That is ' + say(SONG_COSTS) + ' back.' : ''));
      } })),
      { label: 'LET IT GO', run: () => { over('let'); this.ui.toast('YOU KEEP THE COMPASS, AND SAY NOTHING'); } }]);
  },
};
