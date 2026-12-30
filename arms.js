/* ============================================================
   ARMS — what he fights with, and where each of them comes from

   He starts with his hands. A bar of pig iron is worth picking up twice over:
   it is something to hit with until he has a sword, and it is what a smith
   makes a sword out of. Bandits carry what bandits would, and the last one is
   not for sale: the school at Haert gives it, for three bouts won with bare
   hands. That is also where he learns the Ketan, and not before.

   `f.weapon` is the sword he has, 0 for none, and is in people's files, so the
   order of `WEAPONS` never changes. `f.iron` is how many bars he has.
   ============================================================ */

import { HAERT, START } from './world.js';

export const WEAPONS = [
  { name: 'BARE HANDS', dmg: 2, reach: 1.1 },
  { name: 'A NOTCHED SWORD', dmg: 5, reach: 1.5 },
  { name: "A SOLDIER'S SWORD", dmg: 9, reach: 1.7 },
  { name: 'A VINTISH SWORD', dmg: 14, reach: 1.9 },
  { name: 'CAESURA', dmg: 22, reach: 2.0 },
];
export const IRON = { name: 'PIG IRON', dmg: 3, reach: 1.3 };
export const KETAN = { name: 'THE KETAN', dmg: 4, reach: 1.2 };
export const NAMED = 4;

/* What a smith asks for each: bars, and drabs before the town has its say. */
export const FORGED = [null, { iron: 1, cost: 40 }, { iron: 2, cost: 150 }, { iron: 4, cost: 400 }];

/** What is in his hand when he swings. */
export const armOf = (f, bare) => !bare && f.weapon ? WEAPONS[f.weapon]
  : f.ketan ? KETAN : !bare && f.iron ? IRON : WEAPONS[0];
/** Is it a bar that he is carrying? */
export const barInHand = f => armOf(f) === IRON;

/** The sword a man falls with, or 0. `roll` and `luck` are 0 to 1. A bandit with
    a club has none (see `makeBandit`), and one in eight of the others robbed
    somebody better off. */
export function bladeOn(type, tier, roll, luck) {
  if (type === 'bandit') return tier % 2 && roll < 0.30 ? (luck < 0.125 ? 2 : 1) : 0;
  if (type === 'mercenary' || type === 'deserter') return roll < 0.20 + tier * 0.07 ? 2 : 0;
  return 0;
}
/** Bars he has on him. Iron is worth stealing, and a draccus is full of it. */
export const ironOn = (type, roll) => type === 'draccus' ? 2 : type === 'bandit' || type === 'mercenary' ? +(roll < 0.08) : 0;

/* The three he meets in the yard, one after another. `yields` is the method for
   when one of them has had enough, because nobody is killed in it. */
export const BOUTS = [
  { name: 'A STUDENT', stats: { hp: 26, dmg: 2, speed: 3.4 } },
  { name: 'AN OLDER STUDENT', stats: { hp: 40, dmg: 3, speed: 3.9, windup: 0.45 } },
  { name: 'A TEACHER', stats: { hp: 56, dmg: 4, speed: 4.3, windup: 0.38 } },
].map(b => ({ ...b, yields: 'boutWon' }));
export const YARD = { x: HAERT.x + HAERT.yard.u, z: HAERT.z + HAERT.yard.v };
const RING = 24;              // metres from the middle of the yard, and he has walked away from it

/* A bar somebody dropped, a few steps along from where he sets out. */
export const FIRST_BAR = { x: START.x + Math.sin(START.yaw) * 11, z: START.z + Math.cos(START.yaw) * 11 };

export const Arms = {
  get arm() { return armOf(this.f, !!this.bout); },

  takeIron(n = 1) {
    const f = this.f, first = !f.iron && !f.weapon && !f.ketan;
    f.iron = (f.iron || 0) + n;
    this.audio.sfx(first ? 'upgrade' : 'orb');
    if (first) this.ui.bigTitle('PIG IRON', 'HIT THINGS WITH IT  ·  OR TAKE IT TO A SMITH, WHO CAN MAKE A SWORD OF IT');
    else this.ui.toast('PIG IRON  ×' + f.iron);
  },

  /** A sword found or taken. One no better than his own is sold for scrap by whoever calls. */
  takeSword(tier, how) {
    if (tier <= this.f.weapon) return false;
    this.f.weapon = tier;
    this.audio.sfx('upgrade');
    this.ui.bigTitle(WEAPONS[tier].name, how);
    return true;
  },

  /** Every frame, out of doors. */
  tickArms() {
    const f = this.f, p = this.p;
    if (this.mode === 'delve') { if (this.bout) this.endBout(); return; }
    if (!f.firstBar && Math.hypot(p.x - FIRST_BAR.x, p.z - FIRST_BAR.z) < 120 && !this.pickups.includes(this._bar))
      this._bar = this.dropPickup('iron', FIRST_BAR.x, p.y + 1, FIRST_BAR.z, { first: true });
    const b = this.bout;
    if (!b) return;
    if (!this.enemies.includes(b.e)) this.bout = null;          // another file, or another place
    else if (Math.hypot(p.x - YARD.x, p.z - YARD.z) > RING) { this.endBout(); this.ui.toast('YOU LEFT THE YARD  ·  THE BOUT IS OVER'); }
  },

  /* ---------------- the school at Haert ---------------- */
  askVashet(rec) {
    const f = this.f, who = this.folkName(rec), n = f.bouts || 0;
    if (this.bout) return;
    this.audio.sfx('text');
    if (!f.ketan) {
      this.ui.choice(who, 'You fight like a man putting out a fire. All arms.\n\nWe have a thing for that. It is called the Ketan. It is a way to stand, and a way to move, and after that it is a great many mornings. I can show you the start of it.', [
        { label: 'LEARN THE KETAN', run: () => {
          f.ketan = 1;
          this.audio.sfx('upgrade');
          this.ui.bigTitle('THE KETAN', 'YOUR BARE HANDS HIT TWICE AS HARD  ·  ASK HER FOR A BOUT');
          this.save();
        } },
        { label: 'NOT TODAY', run: () => {} }]);
      return;
    }
    if (f.weapon < NAMED && n < BOUTS.length) {
      this.ui.choice(who, [
        'Now we find out if you were listening. Three bouts, here in the yard, one at a time. No sword, no bow, no tricks. If you win all three, Shehyn will want to talk to you about a sword.',
        'That was not terrible. The next one has fought for money.',
        'One more. She teaches here. She has asked me if she may enjoy it, and I said yes.',
      ][n] + '\n\nNobody dies in my yard. You will be as well after it as you were before.', [
        { label: `BOUT ${n + 1} OF ${BOUTS.length}, WITH BARE HANDS`, run: () => this.startBout(n) },
        { label: 'NOT NOW', run: () => {} }]);
      return;
    }
    this.ui.speech(rec, who, this.pickLine(rec, 'talk'), this.folkNote(rec));
  },

  startBout(n) {
    const p = this.p, foe = BOUTS[n], a = Math.atan2(YARD.x - p.x, YARD.z - p.z);
    const e = this.spawnEnemy('adem', YARD.x + Math.sin(a) * 3, YARD.z + Math.cos(a) * 3, { tier: 0, named: foe, home: [YARD.x, YARD.z] });
    if (!e) { this.ui.toast('NOT WHILE THERE IS FIGHTING NEAR HERE'); return; }
    e.y = this.standAt(e.x, e.z);
    e.alert = true; e.cooldown = 1.6;
    e.yaw = Math.atan2(p.x - e.x, p.z - e.z);
    p.aim = p.bowDraw = 0; p.weapon = 'sword'; p.drawn = false;
    this.bout = { n, e, hearts: this.f.hearts };
    this.lockTarget = null;
    this.audio.sfx('discover');
    this.ui.bigTitle(foe.name, `BOUT ${n + 1} OF ${BOUTS.length}  ·  BARE HANDS ONLY`);
  },

  /** Over, however it went. He goes away with the hearts he came with. */
  endBout() {
    const b = this.bout;
    if (!b) return;
    this.bout = null;
    this.f.hearts = Math.max(this.f.hearts, b.hearts);
    b.e.alive = false;
    if (this.lockTarget === b.e) this.lockTarget = null;
    this.clearAway(b.e.obj, b.e.scene);
    this.enemies = this.enemies.filter(x => x !== b.e);
  },
  boutLost() {
    this.endBout();
    this.cancelSwing();
    this.audio.sfx('error');
    this.ui.bigTitle('YOU LOSE THE BOUT', 'NOBODY IS HURT  ·  ASK VASHET TO GO AGAIN');
  },
  boutWon() {
    const f = this.f, n = this.bout ? this.bout.n : f.bouts || 0;
    this.endBout();
    f.bouts = Math.max(f.bouts || 0, n + 1);
    this.audio.sfx('discover');
    if (f.bouts < BOUTS.length) {
      this.ui.bigTitle('YOU WIN THE BOUT', `${f.bouts} OF ${BOUTS.length}  ·  ASK VASHET FOR THE NEXT`);
      this.save();
      return;
    }
    f.weapon = NAMED;                      // on file before anything is said
    this.save();
    this.ui.dialog('SHEHYN', 'You won three times with nothing in your hands. So now a person may put something in them.\n\n'
      + 'This sword is Saicere. It is much older than this school. Others carried it before you, and their names are kept, and yours will be put after them. You do not own it. You carry it for a while.\n\n'
      + 'You tell her you will call it Caesura. She looks at your hands for some time, and says nothing about that at all.');
    this.ui.bigTitle('CAESURA', 'AN ADEM SWORD WITH A NAME AND A HISTORY');
  },
};
