/* ============================================================
   EATERS — the sweet-eaters of Tarbean

   Denner resin, chewed like toffee, and it bleaches the teeth. By day one or
   two of them are about Dockside and Waterside, asking for a drab. After dark
   the hunger is on them, and one who gets near comes for his purse. A jot
   sends him away as surely as a sword, and nobody has to be hurt for it.

   He is one of the crowd until then (`folk.js`), one of the enemies while it
   lasts, and one of the crowd again when he has been paid. `rec.fed` is how
   long whoever has had something keeps to himself.
   ============================================================ */

import { TOWNS, docksDist } from './world.js';
import { addOutline, makeSweetEater } from './actors.js';
import * as Money from './money.js';

const PORT = TOWNS[0], ABOUT = 45, NEAR = 9, REACH = 4.2, DRAB = 1, JOT = 10;
const FED = 240;                                         // seconds
export const isEater = f => f.person === 'sweeteater';

export const Eaters = {
  /** Is there room among the crowd for another, where this one would stand? */
  wantsEater(town, x, z) {
    if (town !== PORT || docksDist(x, z) > ABOUT) return false;
    const n = this.townsfolk.filter(isEater).length + this.enemies.filter(e => e.type === 'eater').length;
    return n < (this.sky.isNight ? 3 : 2);
  },
  /** The first one out of an alley, after dark. */
  tickEaters(dt) {
    if (this.mode === 'delve') return;
    for (const f of this.townsfolk) if (f.fed > 0) f.fed -= dt;
    const p = this.p;
    if (!this.sky.isNight || this.enemies.some(e => e.type === 'eater')) {
      if (!this.sky.isNight) for (const e of this.enemies.filter(e => e.type === 'eater' && !e.alert)) this.eaterLeaves(e);
      return;
    }
    const f = this.townsfolk.find(f => isEater(f) && !f.gone && !(f.fed > 0) && Math.hypot(f.x - p.x, f.z - p.z) < NEAR && Math.abs(f.y - p.y) < 2.5);
    if (!f) return;
    const e = this.spawnEnemy('eater', f.x, f.z, { y: f.y, yaw: f.yaw, tier: f.kind });
    if (!e) return;
    e.obj.scale.setScalar(1);                             // a tier is only which of them he is
    e.alert = true;
    this.clearAway(f.obj); f.gone = true;
    this.townsfolk = this.townsfolk.filter(q => q !== f);
    this.audio.sfx('low_health');
    this.ui.toast('A SWEET-EATER, WITH THE HUNGER ON HIM  ·  COIN WILL STOP HIM');
  },
  /** The nearest that has come for him. */
  hungryOne() {
    const p = this.p;
    return this.enemies.find(e => e.alive && e.type === 'eater' && Math.hypot(e.x - p.x, e.z - p.z) < REACH && Math.abs(e.y - p.y) < 2.5);
  },
  eaterInteraction() {
    const e = this.hungryOne();
    if (!e) return false;
    this.ui.setPrompt('THROW HIM A JOT', 'KeyE');
    if (!this.input.hit('KeyE', 'Pad_a')) return true;
    if (!this.paysFor(JOT, Money.CEALD)) { this.ui.toast('YOU HAVE NOT GOT A JOT'); return true; }
    this.audio.sfx('talent');
    this.ui.toast('HE TAKES IT AND GOES  ·  −' + Money.short(JOT, Money.CEALD));
    this.eaterLeaves(e);
    this.save();
    return true;
  },
  /** Back among the crowd, and away from here. */
  eaterLeaves(e) {
    const obj = makeSweetEater(e.tier);
    addOutline(obj, 0.024);
    obj.traverse(o => { if (o.isMesh) o.castShadow = true; });
    this.scene.add(obj);
    e.alive = false; this.clearAway(e.obj, e.scene);
    this.enemies = this.enemies.filter(q => q !== e);
    if (this.lockTarget === e) this.lockTarget = null;
    const rec = { obj, x: e.x, z: e.z, y: e.y, target: { x: e.x, z: e.z }, speed: 1.4, phase: 0, wait: 0, yaw: e.yaw + Math.PI, spook: 9, person: 'sweeteater', hp: 12, bulk: 0.46, kind: e.tier, fed: FED };
    this.fleeTown(rec, PORT);
    this.townsfolk.push(rec);
  },
  /** By day he only asks. */
  askEater(rec) {
    rec.look = 6;
    this.audio.sfx('text');
    if (rec.fed > 0) { this.ui.speech(rec, this.folkName(rec), 'You are kind. Tehlu keep you. Do not come down here after dark.', ''); return; }
    this.ui.choice('A SWEET-EATER', this.pickLine(rec, 'talk'), [
      { label: 'GIVE HIM A DRAB', run: () => {
        if (!this.paysFor(DRAB, Money.CEALD)) { this.ui.toast('YOU HAVE NOT GOT A DRAB'); return; }
        rec.fed = this.sky.dayLength * 0.9;            // tonight, however long he has his days
        this.audio.sfx('talent'); this.save();
        this.ui.toast('HE WILL LEAVE YOU ALONE TONIGHT');
      } },
      { label: 'WALK ON', run: () => {} },
    ]);
  },
};
