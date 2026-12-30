/* ============================================================
   SYMPATHY — binding heat into something, and what it costs him

   A binding is as good as the likeness it is made through. What the link
   loses he has to make up out of his own Alar, so the same blow costs him
   more through a poor one. The closest link he has to hand is always the one
   he uses. Heart of Stone, as Master Elxa Dal teaches it, takes a third off
   whatever is left. `game.js` takes `Sympathy` on as methods of its own.
   What is the books' here and what is ours is in LORE.md.
   ============================================================ */

import { makeBurst } from './props.js';
import * as Money from './money.js';

/* From the poorest to the closest. `keeps` is how much of the heat gets there. */
export const LINKS = {
  chalk: { keeps: 0.40, by: 'A BIT OF CHALK' },
  iron: { keeps: 0.60, by: 'IRON TO IRON' },
  hair: { keeps: 0.75, by: 'A HAIR' },
  blood: { keeps: 0.95, by: 'BLOOD' },
};
/* What each of them has that he could be linked to. Whatever is not here has
   nothing: a shamble-man is straw, and there is nothing inside a scrael. */
export const LIKENESS = {
  bandit: ['iron', 'hair', 'blood'],
  mercenary: ['iron', 'hair', 'blood'],
  sympathist: ['hair', 'blood'],          // he knows better than to carry iron
  nightwing: ['hair', 'blood'],
  captain: ['iron'],                      // it is only the mail that answers
  draccus: ['iron', 'blood'],             // there is iron in its scales
  wolf: ['hair', 'blood'],
  deserter: ['iron', 'hair', 'blood'],
  taken: ['hair', 'blood'],                // the body is still a man's
  eater: ['hair', 'blood'],
  draug: ['iron', 'hair'],                // what was in him dried up long ago
};

export const HEAT = 7;                    // what a binding does when it lands
export const REACH = 24;                  // metres
export const PRACTICE = 10;               // close bindings before Elxa Dal will teach him
const SPENT = 0.2, STONE = 2 / 3, AGAIN = 0.9;

/** The closest link there is to one of `type`. `taken` is what a blow has
    left him holding, and `iron` whether he has any about him. */
export function linkTo(type, taken, iron) {
  const has = LIKENESS[type] || [];
  return taken && has.includes(taken) ? taken : iron && has.includes('iron') ? 'iron' : 'chalk';
}
/** What a blow leaves in his hand: blood on a blade, a hair from a fist. */
export function takenFrom(type, armed, had) {
  const has = LIKENESS[type] || [], got = armed ? 'blood' : 'hair';
  return had === 'blood' || !has.includes(got) ? had : got;
}
/** The Alar one binding takes. */
export const bindingCost = (link, stone, dal) => SPENT / LINKS[link].keeps * (stone ? STONE : 1) * (dal ? 0.9 : 1);   // `dal`: he spoke for him

export const Sympathy = {
  /** Whoever a binding made now would go to. */
  boundFor() {
    const e = this.lockTarget && this.lockTarget.alive ? this.lockTarget : this.enemyAhead(REACH);
    return e && Math.hypot(e.x - this.p.x, e.z - this.p.z) <= REACH ? e : null;
  },

  closestLink(e) {
    const f = this.f;
    return linkTo(e.type, e.taken, f.weapon > 0 || f.iron > 0 || f.arrows > 0 || Money.amount(f.purse, Money.CEALD) > 0);
  },

  bindHeat() {
    const p = this.p, f = this.f;
    if (this.time < (p.bindNext || 0)) return;
    const e = this.boundFor();
    if (!e) { this.audio.sfx('error'); this.ui.toast('NOTHING NEAR ENOUGH TO BIND'); return; }
    const link = this.closestLink(e), cost = bindingCost(link, f.stoneHeart, f.student && f.student.sponsor === 'dal'), high = e.stats.height * 0.6;
    // he has to see it: the way there stops short of whatever he is binding
    const from = new window.THREE.Vector3(p.x, p.y + 1.35, p.z), way = new window.THREE.Vector3(e.x, e.y + high, e.z).sub(from);
    if (this.wallAhead({ kind: 'binding', scene: e.scene, obj: { position: from }, v: way.multiplyScalar(0.9) }, 1)) {
      this.audio.sfx('error'); this.ui.toast('YOU CANNOT SEE IT FROM HERE'); return;
    }
    if (f.alar < cost) { this.audio.sfx('alar_empty'); this.ui.toast('NOT ENOUGH ALAR'); return; }
    f.alar -= cost;
    p.bindNext = this.time + AGAIN;
    p.bindT = 0.45;
    p.yaw = Math.atan2(e.x - p.x, e.z - p.z);
    this.audio.sfx('bow_shoot', { vol: 0.5 });
    // the heat where it was sent, and round his own hand as much as was lost
    const flare = (x, y, z, n, size) => {
      const obj = makeBurst(0xff8a3a, n);
      obj.position.set(x, y, z); obj.scale.setScalar(size);
      e.scene.add(obj);
      this.effects.push({ kind: 'burst', obj, t: 0, life: 0.5, scene: e.scene });
    };
    const lost = 1 - LINKS[link].keeps;
    flare(e.x, e.y + high, e.z, 12, 0.9);
    flare(p.x + Math.sin(p.yaw) * 0.6, p.y + 1.3, p.z + Math.cos(p.yaw) * 0.6, Math.ceil(lost * 10), 0.3);

    if (link !== 'chalk') f.closeBinds = (f.closeBinds || 0) + 1;
    if (link !== 'chalk' && f.closeBinds === PRACTICE && !f.stoneHeart) this.ui.toast('TEN CLOSE BINDINGS  ·  ELXA DAL WILL TEACH YOU NOW');
    else if (link !== this._lastLink) this.ui.toast('BOUND BY ' + LINKS[link].by + '  ·  ' + Math.round(lost * 100) + '% LOST');
    this._lastLink = link;
    this.hurtEnemy(e, HEAT, 0, 0, 'fire');
  },

  /** Elxa Dal. He teaches it once he has seen some care taken over links, and
      otherwise says what he is waiting for every other time he is asked. */
  askDal(rec) {
    const f = this.f, who = this.folkName(rec), n = f.closeBinds || 0;
    this.audio.sfx('text');
    rec.wait = Math.max(rec.wait || 0, 7); rec.look = 7;
    if (!f.stoneHeart && n >= PRACTICE) {
      this.ui.choice(who, 'You have stopped wasting heat. Good. Now the other half of it.\n\n'
        + 'You know Heart of Stone already, and whoever taught you taught you well. But you let go of it when somebody swings at you, and that is when you need it. I can show you how to keep hold.', [
        { label: 'LEARN IT', run: () => {
          f.stoneHeart = 1;
          this.audio.sfx('upgrade');
          this.ui.bigTitle('HEART OF STONE', 'EVERY BINDING TAKES A THIRD LESS ALAR');
          this.save();
        } },
        { label: 'NOT TODAY', run: () => {} },
      ]);
      return;
    }
    rec.asked = !rec.asked;
    if (!f.stoneHeart && rec.asked) {
      this.ui.speech(rec, who, 'Your Alar is strong and you waste half of it. Use a closer link. Iron for iron, or a hair. Blood is closest, and binding a man by his blood is malfeasance, so do not tell me about it. Make ten close bindings and come back.',
        `<b>CLOSE BINDINGS</b> ${n} OF ${PRACTICE}`);
      return;
    }
    this.ui.speech(rec, who, this.pickLine(rec, 'talk'), this.folkNote(rec));
  },
};
