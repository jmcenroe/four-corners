/* ============================================================
   TRADE — reasons to carry a purse from one town to the next

   Goods: every town makes one thing, sells it by the load at the
   provisioner's, and buys what the others make. A load is worth more
   the further it has come, and more again where it is wanted.

   Work: the inns have it. A parcel for another town, or a camp that
   wants clearing. One piece of work at a time.

   All prices in here are in drabs. `inCoin` says them in the coin of
   the place. What makes what is this project's own, set by what the
   books say of each town: iron at Trebon, a port at Tarbean, lamps
   from the University, players in Imre.
   ============================================================ */

import { TOWNS, POI, docksDist } from './world.js';
import { onLoads } from './haggle.js';
import * as Money from './money.js';

/* `base` is what a load costs where it is made, in drabs. */
export const GOODS = {
  iron: { name: 'BAR IRON', from: 'TREBON', base: 18, wants: ['TARBEAN', 'THE UNIVERSITY', 'SEVEREN'] },
  salt: { name: 'SEA SALT', from: 'TARBEAN', base: 22, wants: ['TREBON', 'ATUR', 'NEWARRE'] },
  honey: { name: 'HONEY', from: 'NEWARRE', base: 20, wants: ['SEVEREN', 'ATUR'] },
  wax: { name: 'WAX CANDLES', from: 'ATUR', base: 26, wants: ['IMRE', 'THE UNIVERSITY', 'TREBON'] },
  strings: { name: 'LUTE STRINGS', from: 'IMRE', base: 34, wants: ['TARBEAN', 'SEVEREN', 'ATUR'] },
  cloth: { name: 'FINE CLOTH', from: 'SEVEREN', base: 60, wants: ['IMRE', 'ATUR', 'TARBEAN'] },
  lamps: { name: 'SYMPATHY LAMPS', from: 'THE UNIVERSITY', base: 70, wants: ['IMRE', 'ATUR', 'SEVEREN'] },
  barley: { name: 'BARLEY', from: 'LEVINSHIR', base: 17, wants: ['SEVEREN', 'NEWARRE', 'TREBON'] },
};

/* How many loads he can carry, and what the next size up costs. */
export const PACKS = [{ holds: 4 }, { holds: 7, cost: 90 }, { holds: 10, cost: 280 }, { holds: 14, cost: 700 }];
/* What a smith sells to go under the cloak: how much of a blow comes through. */
export const COATS = [
  { name: 'NOTHING BUT A SHIRT', takes: 1 },
  { name: 'A LEATHER COAT', takes: 0.8, cost: 220 },
  { name: 'A COAT OF RINGS', takes: 0.65, cost: 650 },
];

const EACH = 0.015;            // how far one load moves the price for the next
const LOW = 0.55;
const PER_KM = 0.10, WANTED = 0.42;

const townOf = name => TOWNS.find(t => t.name === name);
const km = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) / 1000;
/** The towns people live and trade in. Haert has no inn to leave a parcel at
    and no counter to sell a load over, so it is not one. */
export const MARKETS = TOWNS.filter(t => !t.still && t.name !== 'HAERT');

/** 0 to 1, always the same for the same words. */
export function chance(...what) {
  let h = 2166136261;
  for (const c of what.join('|')) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** What a load goes for in a town on a day, before anybody has bought or
    sold there. It moves by up to eight in the hundred from day to day. */
export function going(id, town, seed, day) {
  const g = GOODS[id], home = g.from === town;
  const k = home ? 1 : 0.86 + PER_KM * km(townOf(g.from), townOf(town)) + (g.wants.includes(town) ? WANTED : 0);
  return g.base * k * (0.92 + 0.16 * chance(seed, day, town, id));
}

/** What the next load costs, with `n` bought there today. */
export const askFor = (id, town, seed, day, n = 0, market = 1) =>
  Math.ceil(going(id, town, seed, day) * market * (1 + EACH * n));
/** What the next load fetches, with `n` sold there today. Taken back where
    it was made it fetches less than it ever costs there that day. */
export const giveFor = (id, town, seed, day, n = 0) =>
  Math.floor(going(id, town, seed, day) * (GOODS[id].from === town ? 0.7 : 1) * Math.max(LOW, 1 - EACH * n));

export const loadsIn = goods => Object.values(goods || {}).reduce((a, b) => a + b, 0);

/** Drabs, said in the coin of the place. Rounded against him either way. */
export const inCoin = (drabs, coinage, up) =>
  Math.max(1, (up ? Math.ceil : Math.floor)(Money.convert(drabs, Money.CEALD, coinage) + (up ? -1e-9 : 1e-9)));

/* ---------------- work ---------------- */
export const NEAR = 1.2;          // km: a parcel for the next town, or for a far one

/** What a parcel pays for so many kilometres, and how many days it has. */
export const parcelPay = d => Math.round(10 + 18 * d);
export const parcelDays = d => (d > 3 ? 2 : 1);
/** What a camp pays: by the head, and a draccus is a good deal more. */
export const campPay = poi => 20 + 12 * poi.size + (poi.size >= 4 && poi.y > 110 ? 80 : 0);

/** The work an inn has on a day: a parcel for near by, one for far off, and
    the nearest camp still lit. The same however often he asks. */
export function workAt({ inn, town, x, z }, { seed, day, pois, camps }) {
  const out = [], roll = k => chance(seed, day, inn, k);
  const others = MARKETS.filter(t => t.name !== town).map(t => ({ t, d: km(t, { x, z }) }));
  for (const [k, list] of [['near', others.filter(o => o.d <= NEAR)], ['far', others.filter(o => o.d > NEAR)]]) {
    if (!list.length) continue;
    const { t, d } = list[Math.floor(roll(k) * list.length)];
    out.push({ kind: 'parcel', to: t.name, pay: parcelPay(d), days: parcelDays(d), inn, x, z });
  }
  const camp = pois.filter(q => q.kind === POI.CAMP && !q.oak && !camps[q.id]).map(q => ({ q, d: km(q, { x, z }) }))
    .filter(o => o.d < 1.8).sort((a, b) => a.d - b.d)[0];
  if (camp) out.push({ kind: 'camp', worse: camp.q.size >= 4 && camp.q.y > 110, camp: camp.q.id, to: camp.q.title || 'THE CAMP', pay: campPay(camp.q), inn, x, z });
  return out;
}

const HANDS = [
  'Letters, mostly. Do not read them.',
  'It is not heavy and it does not tick. That is all I was told.',
  'Keep it dry, and keep it shut.',
  'A ring, for somebody who has been asking after it for a year.',
  'Medicine. So go straight there.',
];
const title = s => s.toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase());
/** A name in the middle of a sentence: 'the University', 'Imre'. */
export const said = s => title(s).replace(/^The /, 'the ');
const inside = s => (s.startsWith('THE ') ? 'at ' : 'in ') + said(s);
const among = list => list.length > 1 ? list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1] : list[0];

export const Trade = {
  /* ---------------- goods ---------------- */

  /** The town whose streets he is in, indoors or out, or null on the road. */
  townHere() {
    const [x, z] = this.here, t = this.nearestTown();
    if (docksDist(x, z) < 60) return townOf('TARBEAN');
    return t && !t.still && Math.hypot(t.x - x, t.z - z) < t.r + 45 ? t : null;
  },
  get packHolds() { return PACKS[this.f.pack || 0].holds; },

  /** The provisioner's other trade. `again` when he is still at the counter. */
  tradeGoods(rec, again) {
    const town = this.townHere();
    if (!town) return;
    const f = this.f, coin = this.coinage, day = this.sky.day, seed = f.seed, name = town.name;
    const goods = f.goods || (f.goods = {}), heat = f.priceHeat || (f.priceHeat = {});
    const key = (id, way) => name + ':' + way + '-' + id, n = (id, way) => heat[key(id, way)] || 0;
    const deal = this.dealWith('provisioner'), off = onLoads(deal ? deal.off : 0);
    const cost = (id, i) => inCoin(askFor(id, name, seed, day, i, (f.marketDay ? 0.78 : 1) * (1 - off)), coin, true);
    // nobody is talked into paying more for what is made here
    const gain = (id, i) => inCoin(giveFor(id, name, seed, day, i) * (GOODS[id].from === name ? 1 : 1 + off), coin);
    const sum = (one, id, way, many) => { let s = 0; for (let i = 0; i < many; i++) s += one(id, n(id, way) + i); return s; };
    const done = what => { this.audio.sfx('talent'); this.ui.toast(what); this.save(); this.tradeGoods(rec, true); };
    const short = v => Money.short(v, coin);
    const opts = [], made = Object.keys(GOODS).find(id => GOODS[id].from === name);

    for (const id of Object.keys(GOODS)) {
      const have = goods[id] || 0;
      if (!have) continue;
      const v = sum(gain, id, 'sell', have);
      opts.push({ label: `SELL ${GOODS[id].name}  ×${have}  ·  FOR ${short(v)}`, run: () => {
        Money.add(f.purse, coin, v);
        heat[key(id, 'sell')] = n(id, 'sell') + have;
        delete goods[id];
        done('+' + short(v));
      } });
    }
    const room = this.packHolds - loadsIn(goods), purse = this.localPurse;
    if (made) {
      const buy = many => {
        const v = sum(cost, made, 'buy', many);
        opts.push({ label: `BUY ${GOODS[made].name}  ×${many}  ·  ${short(v)}`, run: () => {
          if (!this.paysFor(v, coin)) { this.audio.sfx('error'); this.ui.toast('NOT WITH WHAT YOU ARE CARRYING'); return; }
          heat[key(made, 'buy')] = n(made, 'buy') + many;
          goods[made] = (goods[made] || 0) + many;
          done(GOODS[made].name + '  ×' + many);
        } });
      };
      if (room > 0) buy(1);
      let most = room;
      while (most > 1 && sum(cost, made, 'buy', most) > purse) most--;
      if (most > 1) buy(most);
    }
    const next = PACKS[(f.pack || 0) + 1];
    if (next) {
      const v = inCoin(next.cost, coin, true);
      opts.push({ label: `A BIGGER PACK, FOR ${next.holds}  ·  ${short(v)}`, run: () => {
        if (!this.paysFor(v, coin)) { this.audio.sfx('error'); this.ui.toast('NOT WITH WHAT YOU ARE CARRYING'); return; }
        f.pack = (f.pack || 0) + 1;
        done('YOUR PACK HOLDS ' + next.holds);
      } });
    }
    if (this.canHaggle(deal)) opts.push({ label: 'HAGGLE', run: () => this.haggle({ who: 'A PROVISIONER', deal, back: () => this.tradeGoods(rec, true) }) });
    opts.push({ label: again ? 'THAT IS ALL' : 'NOTHING TODAY', run: () => {} });
    const here = made ? `We make ${GOODS[made].name.toLowerCase()} here. ${among(GOODS[made].wants.map(said)).replace(/^t/, 'T')} pay best. ` : '';
    this.ui.choice('A PROVISIONER',
      (off ? `You have ${Math.round(off * 1000) / 10} in the hundred the better of it on loads, as agreed.\n\n` : '') + (again ? '' : here + 'The further a load has come, the more it fetches, and each one after the first moves the price.\n\n')
      + `Your pack has ${loadsIn(goods)} of ${this.packHolds} loads in it. You are carrying ${Money.carrying(f.purse, coin)}.`, opts);
    if (again) this.ui.dlg.i = this.ui.dlg.full.length;       // he has read it once
  },

  /* ---------------- work ---------------- */

  /** What has to be done, and is it done? */
  jobDone(job = this.f.job) {
    if (!job) return false;
    return job.kind === 'camp' ? !!this.f.camps[job.camp] || !this.pois.some(q => q.id === job.camp) : this.townHere()?.name === job.to;
  },
  /** Days since a file was opened, with the hour in them. */
  get now() { return this.sky.day + this.sky.time; },
  jobLate(job = this.f.job) { return job.kind === 'parcel' && this.now > job.due; },

  /** Where the work takes him next, on the map: [x, z], or null. */
  jobAt() {
    const job = this.f.job;
    if (!job) return null;
    if (job.kind === 'camp') {
      const q = !this.jobDone(job) && this.pois.find(p => p.id === job.camp);
      return q ? [q.x, q.z] : [job.x, job.z];
    }
    const t = townOf(job.to);
    if (!t) return null;
    // once the town is standing, the inn door nearest him
    let best = [t.x, t.z], bd = Infinity;
    const [hx, hz] = this.here;
    if (Math.hypot(t.x - hx, t.z - hz) < 200) for (const node of this.propNodes.values()) this.eachVenue(node, (v, x, z) => {
      if (v.kind === 'eolian' || v.kind === 'playhouse' || Math.hypot(x - t.x, z - t.z) > t.r + 160) return;
      const d = Math.hypot(x - hx, z - hz);
      if (d < bd) { bd = d; best = [x, z]; }
    });
    return best;
  },
  /** The work in one line, for the menu and the map. */
  jobLine() {
    const job = this.f.job;
    if (!job) return 'None. Ask at the bar of any inn';
    const pay = Money.short(job.pay, Money.CEALD);
    if (job.kind === 'camp') return this.jobDone(job) ? `The camp is quiet. Go back to ${title(job.inn)} for ${pay}` : `Clear ${title(job.to)}, then go back to ${title(job.inn)} for ${pay}`;
    const left = job.due - this.now;
    return `A parcel for any inn ${inside(job.to)}. ` + (left > 0 ? `${pay} if it is there within ${Math.ceil(left * 24)} hours, half after` : `Late, so half of ${pay}`);
  },

  /** Is the work he has finished at this bar? */
  jobEndsHere() {
    const job = this.f.job;
    return !!job && this.jobDone(job) && (job.kind === 'parcel' || job.inn === this.indoors.name);
  },
  endJob(who) {
    const f = this.f, job = f.job, coin = this.coinage, late = this.jobLate(job), v = inCoin(late ? job.pay / 2 : job.pay, coin);
    f.job = null;
    f.jobsDone = (f.jobsDone || 0) + 1;
    Money.add(f.purse, coin, v);
    this.audio.sfx('talent');
    this.ui.bigTitle(Money.long(v, coin), late ? 'HALF, BECAUSE IT WAS LATE' : 'PAID, AND EARNED');
    this.save();
  },

  /** `who` is whoever keeps the bar. */
  askForWork(who) {
    const f = this.f, day = this.sky.day, { name } = this.indoors, [x, z] = this.here, empty = this.indoors.kind === 'newarre';
    const pay = v => Money.short(inCoin(v, this.coinage), this.coinage);
    if (f.job) {
      this.ui.choice(who, (empty ? 'The slate has nothing on it for somebody who is already busy.' : 'One thing at a time. You have work already.') + '\n\n' + this.jobLine() + '.', [
        { label: 'I WILL SEE TO IT', run: () => {} },
        { label: 'GIVE IT UP', run: () => { f.job = null; this.ui.toast('YOU GIVE IT UP'); this.save(); } }]);
      return;
    }
    const took = f.worked || (f.worked = {});
    const list = took[name] === day + 1 ? [] : workAt({ inn: name, town: this.townHere()?.name, x, z }, { seed: f.seed, day, pois: this.pois, camps: f.camps });
    if (!list.length) {
      this.ui.dialog(who, empty ? 'The slate has been wiped clean. There may be something on it tomorrow.' : 'That was all I had. Ask me tomorrow, or ask at another house.');
      return;
    }
    const opts = list.map(job => ({
      label: (job.kind === 'camp' ? 'CLEAR ' + job.to.toUpperCase() : 'A PARCEL FOR ' + job.to) + '  ·  ' + pay(job.pay),
      run: () => {
        const { days, ...rest } = job;
        f.job = days ? { ...rest, due: this.now + days } : rest;
        took[name] = day + 1;
        if (job.kind === 'camp') { const q = this.pois.find(p => p.id === job.camp); this.revealAround(q.x, q.z, 3); }
        this.audio.sfx('discover');
        this.ui.bigTitle(job.kind === 'camp' ? job.to.toUpperCase() : 'A PARCEL FOR ' + job.to, 'MARKED ON YOUR MAP');
        this.save();
        this.ui.dialog(who, job.kind === 'camp'
          ? 'They have been stopping carts. Put their fire out and come back to me, and the money is yours.' + (job.worse ? ' There is something bigger than a man up there as well. That is why it pays.' : '')
          : (empty ? 'It is under the slate, tied with string. ' : HANDS[Math.floor(chance(f.seed, day, name) * HANDS.length)] + ' ')
            + `Any inn ${inside(job.to)} will take it and pay you. You have ${days > 1 ? 'two days' : 'until this time tomorrow'}. After that it is half.`);
      },
    }));
    opts.push({ label: 'NOT TODAY', run: () => {} });
    this.ui.choice(who, empty ? 'Somebody has written on the slate what wants doing, and what it pays.' : 'There is always somebody who wants something done. This is what I have.', opts);
  },

  /* ---------------- what the smith does for him ---------------- */

  /** How much of a blow gets through what he wears. Whole quarters of a heart. */
  throughCoat(amount) {
    const k = COATS[this.f.coat || 0].takes;
    return k === 1 ? amount : Math.max(1, Math.round(amount * k));
  },
  get keen() { return (this.f.keen || 0) > this.f.playtime; },
};
