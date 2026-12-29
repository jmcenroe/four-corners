/* ============================================================
   OUTLAWS — the four with a price on them, and the oak in the Eld

   Three hold a camp that is on the land anyway, each further from the
   University than the last, and the fourth is under the great oak. Which camp
   is worked out from the land and never saved: `f.outlaws` has only who is
   down (1) and who is down and paid for (2). They are there on any path, and
   any inn pays. The first three are ours. The fourth is the second book's, who
   is never named here because nobody there would know.
   ============================================================ */

import { POI, TOWNS, OAK_AT, hash2 } from './world.js';
import { inCoin } from './trade.js';
import * as Money from './money.js';

/* `near` is the town whose camp it is, `men` who is with him, `with` what they
   are, `pays` drabs at any inn. `stats` go over those of his kind. */
export const OUTLAWS = [
  { id: 'pell', name: 'LONG PELL', near: 'IMRE', type: 'bandit', tier: 1, men: 2, pays: 60, blade: 2,
    stats: { hp: 50, dmg: 4, speed: 4.0, boss: true }, warn: 'HE ROBS CARTS  ·  THERE IS A PRICE ON HIM',
    line: 'He robs carts on the road by Imre, with two others' },
  { id: 'dorn', name: 'CAPTAIN DORN', near: 'ATUR', type: 'mercenary', tier: 1, men: 3, pays: 120, blade: 3,
    stats: { hp: 85, dmg: 7, boss: true }, warn: 'A SOLDIER ONCE  ·  HE IS SLOW, AND REACHES FAR',
    line: 'He sold his company and kept the pay chest. He is camped near Atur' },
  { id: 'voss', name: 'MASTER VOSS', near: 'SEVEREN', type: 'sympathist', tier: 2, men: 3, pays: 200, orbs: 1,
    stats: { hp: 75, dmg: 7, boss: true }, warn: 'HE THROWS FIRE  ·  GET CLOSE',
    line: 'The University turned him out, and he was never a master. He is camped outside Severen' },
  { id: 'mail', name: 'THE MAN IN BRIGHT MAIL', type: 'captain', tier: 0, men: 4, pays: 350, orbs: 2, blade: 3, coins: 3,
    stats: {}, warn: 'ARROWS DO NOTHING TO HIM  ·  HE IS QUICK',
    line: 'The tax road has been robbed all year. They camp under a great oak in the Eld, and whoever leads them is no common thief' },
];
const FROM = 170;             // metres from the middle of the town, so that nobody is robbed on the doorstep

/** Which camp each of them has, as id -> poi. The nearest to his town that
    nobody before him took, and never one with a draccus coming down on it. */
export function outlawCamps(pois) {
  const out = {}, taken = new Set(), camps = pois.filter(p => p.kind === POI.CAMP);
  for (const o of OUTLAWS) {
    let best = null;
    if (!o.near) best = camps.find(p => p.oak);
    else {
      const t = TOWNS.find(t => t.name === o.near), off = p => Math.hypot(p.x - t.x, p.z - t.z);
      for (const p of camps) if (!p.oak && !taken.has(p.id) && off(p) > FROM && !(p.size >= 4 && p.y > 110) && (!best || off(p) < off(best))) best = p;
    }
    if (best) { out[o.id] = best; taken.add(best.id); }
  }
  return out;
}

export const Outlaws = {
  get camps() {
    if (this._campsOf !== this.pois) { this._campsOf = this.pois; this._camps = outlawCamps(this.pois); }
    return this._camps;
  },
  isDown(id) { return !!(this.f.outlaws && this.f.outlaws[id]); },
  /** Whoever still holds a camp, or null. */
  outlawAt(campId) { return OUTLAWS.find(o => this.camps[o.id] && this.camps[o.id].id === campId && !this.isDown(o.id)) || null; },
  /** Where one of them is, for the flag. */
  outlawSpot(id) { const p = this.camps[id]; return p ? [p.x, p.z] : null; },

  sendOutlaw(o, poi) {
    const a = hash2(Math.round(poi.x), Math.round(poi.z), 19) * Math.PI * 2;
    this.sendFor(o.type, poi.x + Math.sin(a) * 4, poi.z + Math.cos(a) * 4, { tier: o.tier, campId: poi.id, home: [poi.x, poi.z], named: o });
  },
  /** What he had on him, over what one of his kind would. */
  outlawLoot(e, at) {
    const o = e.named;
    if (o.blade) at('blade', { tier: o.blade });
    for (let i = 0; i < (o.orbs || 0); i++) at('orb');
    for (let i = 0; i < (o.coins || 0); i++) at('talent', { kind: 3 });
    at('draught', { strong: true });
  },
  outlawFalls(e) {
    const o = e.named, f = this.f;
    (f.outlaws = f.outlaws || {})[o.id] = 1;
    if (o.id === 'mail') {                       // there is no body
      this.ui.flash('#9fd0ff', 0.5);
      this.ui.bigTitle('HE IS GONE', 'THERE IS NO BODY  ·  ANY INN WILL PAY YOU');
    } else this.ui.bigTitle(o.name, 'IS DEAD  ·  ANY INN WILL PAY YOU');
    this.audio.sfx('upgrade');
    this.save();
  },

  /** The first of them he has not been paid for. */
  bountyOwed() { return OUTLAWS.find(o => (this.f.outlaws || {})[o.id] === 1) || null; },
  payBounty() {
    const o = this.bountyOwed();
    if (!o) return;
    const coin = this.coinage, v = inCoin(o.pays, coin);
    this.f.outlaws[o.id] = 2;
    Money.add(this.f.purse, coin, v);
    this.audio.sfx('talent');
    this.ui.bigTitle(Money.long(v, coin), 'THE PRICE ON ' + o.name);
    this.save();
  },

  /** How near anybody has to be to see him, against how near they would. */
  get unseen() { return this.f.shaed && this.inShadow ? 0.6 : 1; },

  /** The oak over the camp in the Eld: one of the wood's own, and very old. */
  plantOak(camp) {
    const [x, z] = OAK_AT, u = camp.userData;
    camp.add(this.trees.single({ x, y: -0.7, z, rot: 1.1, scale: 2.7, high: 0.95, r: 0.92, g: 0.95, b: 0.88 }, 0));
    u.rounds = [...u.rounds, [x, z, 1.9]];
  },
};
