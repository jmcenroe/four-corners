/* ============================================================
   SHOPS — everybody who takes your money, or gives you some

   Which coin a price is in, what each counter sells and for how much, the
   tinker, the money-changer, a bed at an inn, and what the Iron Wheel asks.
   `game.js` takes `Shops` on as methods of its own. Goods by the load and
   work from the inns are in `trade.js`, the coin itself is in `money.js`,
   and what the counters say is in `words.js`.
   ============================================================ */

import { POI } from './world.js';
import { CLOAKS } from './actors.js';
import { WEAPONS, FORGED } from './arms.js';
import { COATS } from './trade.js';
import { SHOPS, BOOKS } from './words.js';
import { less, more } from './haggle.js';
import * as Money from './money.js';

export const Shops = {
  /* ---------------- money ----------------
     Which coin prices are in where you are standing, and the two
     conveniences every caller wants: what you can pay there, and
     putting something into the purse. */
  get coinage() { return Money.coinageAt(...this.here); },
  get localPurse() { return Money.good(this.f.purse, this.coinage); },

  /** Coin into the local purse, with the toast that says so. */
  takeCoin(n, coinage = this.coinage) {
    if (n <= 0) return;
    Money.add(this.f.purse, coinage, n);
    this.ui.toast('+' + Money.short(n, coinage));
  },

  /** Pay a price said in `coinage`. False if he cannot. */
  paysFor(n, coinage = this.coinage) {
    return Money.pay(this.f.purse, coinage, n);
  },

  /* ---------------- what a counter has left ----------------
     A shop with real inventory is bookkeeping: a number nobody sees,
     decremented, and refilled by a timer nobody sees either. What a
     finite shop actually *feels* like is that the second one costs
     more than the first, so that is what this models. Every purchase
     heats that line in that town; the heat decides the price and
     burns off at dusk, on the same clock market day runs on.

     The effect is that buying three tonics in a row costs more than
     three tonics across three days, and that walking to the next town
     is sometimes cheaper than staying put — which is the whole point
     of having more than one town. */
  priceHeat(id) {
    const town = this.nearestTown();
    if (!town) return 0;
    return (this.f.priceHeat || {})[town.name + ':' + id] || 0;
  },

  /** Mark a line as bought here today. Caps, or a run on one shop
      reaches a price nobody would ever pay and the line is dead. */
  heatPrice(id) {
    const town = this.nearestTown();
    if (!town) return;
    const heat = this.f.priceHeat || (this.f.priceHeat = {});
    const k = town.name + ':' + id;
    heat[k] = Math.min(5, (heat[k] || 0) + 1);
  },

  /** 1.0 fresh, up to 2.0 after five of the same thing in one day. */
  heatMul(id) { return 1 + this.priceHeat(id) * 0.2; },

  /* ---------------- shops ----------------
     Each trade sells a short list, priced in the coin of the ground it
     stands on. A village marks everything up because it can; a city
     has competition. A smith makes
     swords out of the iron he is brought, and wants paying as well. */
  shopStock(trade) {
    const town = this.nearestTown();
    const mul = town && town.r >= 72 ? 1 : town && town.r >= 60 ? 1.15 : 1.35;
    const vint = this.coinage === Money.VINT ? 0.75 : 1;
    const market = this.f.marketDay ? 0.78 : 1;
    /* `id` is what the day's heat is counted against, so it has to be
       stable across towns and shops — buying arrows from a smith and
       then from a provisioner is still buying arrows twice. */
    const deal = this.dealWith(trade), off = deal ? deal.off : 0;       // what he has talked them down by
    const p = (id, n) => less(Math.max(1,
      Math.round(n * mul * vint * market * this.heatMul(id))), off);
    const f = this.f;
    switch (trade) {
      case 'smith': {
        const out = [];
        // any that is better than his own, out of the iron he brings
        for (let i = f.weapon + 1; i < FORGED.length; i++) out.push({
          id: 'blade' + i, label: `${WEAPONS[i].name}  ·  ${FORGED[i].iron} PIG IRON`, iron: FORGED[i].iron, cost: p('blade' + i, FORGED[i].cost),
          run: () => { f.iron -= FORGED[i].iron; this.takeSword(i, 'MADE FROM YOUR OWN PIG IRON'); },
        });
        out.push({ id: 'arrow', label: 'ARROWS  ×20', cost: p('arrow', 24),
          run: () => { f.arrows += 20; } });
        const coat = COATS[(f.coat || 0) + 1];
        if (coat) out.push({ id: 'coat', label: coat.name + '  ·  A BLOW DOES ' + Math.round((1 - coat.takes) * 100) + '% LESS', cost: p('coat', coat.cost),
          run: () => { f.coat = (f.coat || 0) + 1; this.ui.bigTitle(coat.name, 'WORN UNDER THE CLOAK'); } });
        if (f.weapon && !this.keen) out.push({ id: 'grind', label: 'A KEEN EDGE FOR A DAY  ·  A QUARTER MORE', cost: p('grind', 30),
          run: () => { f.keen = f.playtime + this.sky.dayLength; } });
        return out;
      }
      case 'apothecary':
        return [
          { id: 'tonic', label: 'A MEDICA TONIC', cost: p('tonic', 20),
            run: () => { f.tonics = Math.min(9, (f.tonics || 0) + 1); } },
          { id: 'tonic3', label: 'TONICS  ×3', cost: p('tonic3', 54),
            run: () => { f.tonics = Math.min(9, (f.tonics || 0) + 3); } },
          { id: 'draught', label: 'A DRAUGHT OF ALAR', cost: p('draught', 50),
            run: () => { f.draughts = Math.min(9, (f.draughts || 0) + 1); } },
        ];
      case 'provisioner':
        return [
          { id: 'arrow', label: 'ARROWS  ×20', cost: p('arrow', 26),
            run: () => { f.arrows += 20; } },
          { id: 'bomb', label: 'BOMBS  ×5', cost: p('bomb', 46),
            run: () => { f.bombs += 5; } },
          { id: 'food', label: 'A NIGHT\'S FOOD', cost: p('food', 12),
            run: () => { f.hearts = Math.min(f.maxHearts, f.hearts + 1); } },
        ];
      case 'bookseller': {
        const out = [{ id: 'book', label: 'A SECOND-HAND BOOK', cost: p('book', 15), run: () => this.readBook() }];
        const w = this.unseenStone();
        if (w) out.push({ id: 'map', label: 'A MAP WITH A GREYSTONE ON IT', cost: p('map', 60),
          run: () => { this.revealAround(w.x, w.z, 5); this.ui.mapDirty = true; this.ui.bigTitle(w.name, 'MARKED ON YOUR MAP'); } });
        return out;
      }
      case 'tailor':
        return CLOAKS.map((c, i) => ({ id: 'cloak', label: c.name, cost: c.given ? 0 : p('cloak', c.cost), i,
          run: () => { f.cloak = i; this.dressPlayer(); } })).filter(c => c.i !== (f.cloak || 0) && (!CLOAKS[c.i].given || f.shaed));
      case 'glassblower':
        return [
          { id: 'bomb', label: 'FLASKS, FILLED  ×5', cost: p('bomb', 38), run: () => { f.bombs += 5; } },
          { id: 'bomb12', label: 'A STRAW BOX OF THEM  ×12', cost: p('bomb12', 84), run: () => { f.bombs += 12; } },
        ];
      case 'baker':
        return [
          { id: 'loaf', label: 'A HOT LOAF', cost: p('loaf', 8), run: () => { f.hearts = Math.min(f.maxHearts, f.hearts + 1); } },
          { id: 'pie', label: 'A MEAT PIE', cost: p('pie', 15), run: () => { f.hearts = Math.min(f.maxHearts, f.hearts + 2); } },
        ];
      case 'bottles':
        return [
          { id: 'cup', label: 'A CUP AT THE COUNTER', cost: p('cup', 5), run: () => { f.alar = this.alarCap; } },
          { id: 'brandy', label: 'PLUM BRANDY', cost: p('brandy', 14),
            run: () => { f.alar = this.alarCap; f.hearts = Math.min(f.maxHearts, f.hearts + 1); } },
        ];
      case 'pawnbroker': {
        /* The one counter that pays you. Always less than the cheapest
           anybody sells it for, and less again for each one that day. */
        const give = (id, label, has, n, take) => ({ id: 'pawn-' + id, label, cost: more(Math.max(1, Math.round(n * vint / this.heatMul('pawn-' + id))), off), pays: true, has, run: take });
        return [
          give('arrow', 'ARROWS  ×20', f.arrows >= 20, 9, () => { f.arrows -= 20; }),
          give('bomb', 'BOMBS  ×5', f.bombs >= 5, 16, () => { f.bombs -= 5; }),
          give('tonic', 'A MEDICA TONIC', (f.tonics || 0) > 0, 8, () => { f.tonics--; }),
          give('draught', 'A DRAUGHT OF ALAR', (f.draughts || 0) > 0, 18, () => { f.draughts--; }),
        ].filter(it => it.has);
      }
      default:
        return [];
    }
  },

  /** The nearest greystone that is not on his map yet. */
  unseenStone() {
    const [hx, hz] = this.here, seen = this.f.seen;
    let best = null, bd = Infinity;
    for (const q of this.pois) {
      if (q.kind !== POI.WAYSTONE || seen[Math.round(q.x / 128) + ',' + Math.round(q.z / 128)]) continue;
      const d = Math.hypot(q.x - hx, q.z - hz);
      if (d < bd) { bd = d; best = q; }
    }
    return best;
  },

  /** What was in the box by the door. They come round again in the end. */
  readBook() {
    const n = this.f.booksRead || 0;
    this.f.booksRead = n + 1;
    this.ui.dialog(...BOOKS[n % BOOKS.length]);
  },

  /** What was settled, for the top of a counter's list. */
  agreed: (deal, pays) => deal && deal.off ? `\n\nYou have ${Math.round(deal.off * 100)} in the hundred ${pays ? 'more' : 'off'}, as agreed.` : '',

  /* One counter, one list, one purse. The changer is its own thing and
     goes through changeMoney instead. */
  shopWith(rec) {
    const trade = rec.trade;
    if (trade === 'changer') { this.changeMoney(rec); return; }
    const coinage = this.coinage;
    const stock = this.shopStock(trade);
    const opts = stock.map(it => ({
      label: it.label + '  ·  ' + (it.pays ? 'FOR ' : '') + Money.short(it.cost, coinage),
      run: () => {
        if (it.iron > (this.f.iron || 0)) {
          this.audio.sfx('error');
          this.ui.speech(rec, this.folkName(rec), `That takes ${it.iron} ${it.iron > 1 ? 'bars' : 'bar'} of pig iron, and you have ${this.f.iron || 'none'}. Bandits steal it, so look in their camps. There is some in the old cellars as well.`, this.folkNote(rec));
          return;
        }
        if (it.pays) Money.add(this.f.purse, coinage, it.cost);
        else if (!this.paysFor(it.cost, coinage)) {
          this.audio.sfx('error');
          this.ui.speech(rec, this.folkName(rec), SHOPS[trade].broke, this.folkNote(rec));
          return;
        }
        it.run();
        this.heatPrice(it.id);
        this.audio.sfx('talent');
        this.ui.toast(it.label);
        this.save();
      },
    }));
    if (trade === 'provisioner' && this.townHere()) opts.unshift({ label: 'BUY AND SELL BY THE LOAD', run: () => this.tradeGoods(rec) });
    const deal = this.dealWith(trade), pays = trade === 'pawnbroker';
    if (stock.length && this.canHaggle(deal)) opts.push({ label: 'HAGGLE', run: () => this.haggle({ who: SHOPS[trade].who, deal, more: pays, back: () => this.shopWith(rec) }) });
    opts.push({ label: 'NOTHING TODAY', run: () => {} });
    if (!stock.length) { this.ui.speech(rec, this.folkName(rec), SHOPS[trade].broke, this.folkNote(rec)); return; }
    // if you have already been through this counter today, it says so
    const picked = stock.some(it => this.priceHeat(it.id) > 0);
    this.ui.choice(SHOPS[trade].who,
      SHOPS[trade].greet + this.agreed(deal, pays) + (picked ? '\n\n' + SHOPS[trade].again : '')
      + '\n\nYou are carrying ' + Money.carrying(this.f.purse, coinage) + '.', opts);
  },

  /* ---------------- the people who take your money ----------------
     A tinker sells what a traveller runs out of. Prices are in the
     local coin and move with the town: a city tinker has competition,
     a village tinker has you. */
  tinkerStock(off = 0) {
    const town = this.nearestTown();
    const mul = town && town.r >= 72 ? 1 : town && town.r >= 60 ? 1.15 : 1.35;
    const p = (id, n) => less(Math.max(1, Math.round(n * mul * (this.f.marketDay ? 0.78 : 1)
      * (this.coinage === Money.VINT ? 0.75 : 1) * this.heatMul(id))), off);
    return [
      { id: 'arrow', label: 'ARROWS  ×10', cost: p('arrow', 14),
        run: () => { this.f.arrows += 10; } },
      { id: 'bomb', label: 'BOMBS  ×3', cost: p('bomb', 30),
        run: () => { this.f.bombs += 3; } },
      {
        id: 'tonic', label: 'A MEDICA TONIC', cost: p('tonic', 22),
        run: () => { this.f.tonics = Math.min(9, (this.f.tonics || 0) + 1); },
      },
      {
        id: 'draught', label: 'A DRAUGHT OF ALAR', cost: p('draught', 55),
        run: () => { this.f.draughts = Math.min(9, (this.f.draughts || 0) + 1); },
      },
    ];
  },

  tradeWith(rec) {
    const coinage = this.coinage;
    const deal = this.dealOf(rec), stock = this.tinkerStock(deal.off);
    const opts = stock.map(it => ({
      label: it.label + '  ·  ' + Money.short(it.cost, coinage),
      run: () => {
        if (!this.paysFor(it.cost, coinage)) {
          this.audio.sfx('error');
          this.ui.speech(rec, this.folkName(rec),
            'Come back when you can pay for it.', this.folkNote(rec));
          return;
        }
        it.run();
        this.heatPrice(it.id);
        this.audio.sfx('talent');
        this.ui.toast(it.label);
        this.save();
      },
    }));
    if (this.canHaggle(deal)) opts.push({ label: 'HAGGLE', run: () => this.haggle({ who: 'A TINKER', deal, back: () => this.tradeWith(rec) }) });
    opts.push({ label: 'NOTHING TODAY', run: () => {} });
    const picked = stock.some(it => this.priceHeat(it.id) > 0);
    this.ui.choice('A TINKER',
      'Everything a man wants on a road, and nothing he needs at home.' + this.agreed(deal)
      + (picked ? '\n\nWhat I have left of that, I am keeping for somebody else.' : '')
      + '\n\nYou are carrying ' + Money.carrying(this.f.purse, coinage) + '.', opts);
  },

  /* Cealdish is good everywhere, so there is only ever one way to
     change: Vintish coin, which stops at the border, into Cealdish. */
  changeMoney(rec) {
    const here = Money.CEALD, other = Money.VINT;
    const town = this.nearestTown();
    const cut = Money.changeRate(town ? town.r : 50);
    const have = Money.amount(this.f.purse, other);
    const pct = Math.round(cut * 100);
    if (have <= 0) {
      this.ui.speech(rec, 'A MONEY-CHANGER',
        'Cealdish spends anywhere. It is Vintish I change, and you have none.',
        '<b>CUT</b> ' + pct + '%');
      return;
    }
    const whole = Money.changed(have, other, here, cut);
    const half = Money.changed(Math.floor(have / 2), other, here, cut);
    const opts = [];
    if (whole > 0) {
      opts.push({
        label: 'ALL OF IT  ·  ' + Money.short(whole, here),
        run: () => {
          Money.spend(this.f.purse, other, have);
          Money.add(this.f.purse, here, whole);
          this.audio.sfx('talent');
          this.ui.toast(Money.short(whole, here));
          this.save();
        },
      });
    }
    if (half > 0) {
      opts.push({
        label: 'HALF  ·  ' + Money.short(half, here),
        run: () => {
          Money.spend(this.f.purse, other, Math.floor(have / 2));
          Money.add(this.f.purse, here, half);
          this.audio.sfx('talent');
          this.ui.toast(Money.short(half, here));
          this.save();
        },
      });
    }
    opts.push({ label: 'KEEP IT', run: () => {} });
    this.ui.choice('A MONEY-CHANGER',
      'You are carrying ' + Money.long(have, other) + ', which nobody '
      + 'outside Vintas will take.\n\nI will turn it into ' + Money.COINAGE[here].label
      + ' coin and keep ' + pct + ' in the hundred for the trouble.', opts);
  },

  /* What the Wheel asks for the short road: one iron spoke and a
     great deal of money. The price climbs each time, so coin can get
     you out of a hole but never replaces the work — and it climbs from
     a base that already costs a profitable run.

     This exists because the long road has a lock in it. Damage lands as
     `hearts -= amount / 4` and a draccus hits for 14, which is three
     and a half hearts; a traveller who has not bought a heart container
     yet is killed outright by the one thing that drops the spokes to buy
     one. Coin is the way out of that loop, and it is the only sink in
     the game big enough to be worth saving for. */
  wheelPrice(kind) {
    const base = kind === 'heart' ? 360 : 300;
    const bought = this.f.wheelCoin || 0;
    const n = base * (1 + bought * 0.6);
    return Math.max(1, Math.round(n * (this.coinage === Money.VINT ? 0.75 : 1)));
  },

  /* Said when he can afford nothing here. It names the thing he is short of:
     J read "You have 0 and 9 TALENTS" as the Wheel failing to see his money. */
  wheelRefusal(hp, vp) {
    const f = this.f, coinage = this.coinage, n = f.orbs, [hx, hz] = this.here;
    const rich = this.localPurse >= (vp || hp);
    let s = 'A heart container costs 4 iron spokes, or 1 spoke and ' + Money.long(hp, coinage) + '.';
    if (vp) s += ' An Alar vessel costs 4 spokes, or 1 spoke and ' + Money.long(vp, coinage) + '.';
    s += '\n\nYou have ' + n + (n === 1 ? ' iron spoke' : ' iron spokes') + ' and '
      + Money.carrying(f.purse, coinage) + '. '
      + (n >= 1 ? 'You need more coin, or more spokes.'
        : rich ? 'You have enough coin, but you need at least 1 iron spoke.'
          : 'You need at least 1 iron spoke, and more coin.');
    let best = null, near = Infinity;
    for (const q of this.pois) {
      if (q.kind !== POI.DELVE || f.delves[q.id]) continue;
      const d = Math.hypot(q.x - hx, q.z - hz);
      if (d < near) { near = d; best = q; }
    }
    if (best) {
      s += '\n\nThere is a spoke at the bottom of every delve. The nearest you have not finished is '
        + (best.title || best.name).toUpperCase() + ', ' + Math.round(near) + 'M ' + this.compass(best.x - hx, best.z - hz) + '.';
    }
    return s;
  },

  pray(node) {
    const f = this.f, coinage = this.coinage;
    const have = this.localPurse;
    const vesselFull = f.maxAlar >= 3 - 1e-6;

    const grantHeart = () => {
      f.maxHearts++; f.hearts = f.maxHearts;
      this.audio.sfx('upgrade'); this.ui.bigTitle('A STRONGER BODY'); this.save();
    };
    const grantVessel = () => {
      f.maxAlar = Math.min(3, f.maxAlar + 0.4); f.alar = this.alarCap;
      this.audio.sfx('upgrade'); this.ui.bigTitle('A DEEPER ALAR'); this.save();
    };

    const opts = [];
    if (f.orbs >= 4) {
      opts.push({ label: 'HEART CONTAINER  ·  4 SPOKES', run: () => { f.orbs -= 4; grantHeart(); } });
      if (!vesselFull) {
        opts.push({ label: 'ALAR VESSEL  ·  4 SPOKES', run: () => { f.orbs -= 4; grantVessel(); } });
      }
    }
    const hp = this.wheelPrice('heart'), vp = this.wheelPrice('vessel');
    if (f.orbs >= 1 && have >= hp) {
      opts.push({
        label: 'HEART CONTAINER  ·  1 SPOKE + ' + Money.short(hp, coinage),
        run: () => {
          f.orbs -= 1; this.paysFor(hp, coinage); f.wheelCoin = (f.wheelCoin || 0) + 1;
          grantHeart();
        },
      });
    }
    if (f.orbs >= 1 && have >= vp && !vesselFull) {
      opts.push({
        label: 'ALAR VESSEL  ·  1 SPOKE + ' + Money.short(vp, coinage),
        run: () => {
          f.orbs -= 1; this.paysFor(vp, coinage); f.wheelCoin = (f.wheelCoin || 0) + 1;
          grantVessel();
        },
      });
    }

    if (!opts.length) {
      this.ui.dialog('THE IRON WHEEL', this.wheelRefusal(hp, vesselFull ? 0 : vp));
      return;
    }
    opts.push({ label: 'NOT YET', run: () => {} });
    this.ui.choice('THE IRON WHEEL',
      'Something lasting, for something you have. ' + f.orbs + (f.orbs === 1 ? ' IRON SPOKE, ' : ' IRON SPOKES, ')
      + Money.carrying(f.purse, coinage) + '.', opts);
  },

  /* A bed costs money, which is the first thing in this world that
     does. Saving does not: walking away still writes the file, so a
     thin purse can never lock you out of your own progress — you
     just do not get the bed, the morning, or the mending. */
  restAtInn(host) {
    const coinage = this.coinage;
    const deal = this.dealAt((this.indoors ? this.indoors.name : host) + ':bed'), asked = this.roomPrice(coinage), price = less(asked, deal.off);
    if (this.localPurse < price) {
      this.ui.dialog(host,
        'A room is ' + Money.long(price, coinage) + ', and you have '
        + Money.carrying(this.f.purse, coinage) + '.\n\nThe bench by the '
        + 'door is free, and you are welcome to it, but you will not wake '
        + 'up any better than you lay down.');
      this.save();
      return;
    }
    this.ui.choice(host,
      'A room, a wash and a breakfast: ' + Money.long(price, coinage) + '.', [
        {
          label: 'TAKE IT  ·  ' + Money.short(price, coinage),
          run: () => {
            this.paysFor(price, coinage);
            this.sky.wakeAt(0.3);
            if (this.indoors) this.newFaces();
            this.f.hearts = this.f.maxHearts;
            this.f.alar = this.alarCap;
            this.audio.sfx('save');
            this.ui.flash('#000000', 0.9);
            this.ui.bigTitle('MORNING', 'RESTED, AND THE ROAD WAITS');
            this.save();
          },
        },
        ...(this.canHaggle(deal, asked) ? [{ label: 'HAGGLE', run: () => this.haggle({ who: host, deal, price: asked, coin: coinage, back: () => this.restAtInn(host) }) }] : []),
        { label: 'SLEEP ROUGH  ·  SAVE ONLY', run: () => { this.save(); } },
      ]);
  },

  /* Dearer in a city than a village, and dearer after dark, because
     the innkeeper can see you have nowhere else to go. */
  roomPrice(coinage) {
    const town = this.nearestTown();
    const base = town && town.r >= 72 ? 34 : town && town.r >= 60 ? 26 : 18;
    const late = this.sky.isNight ? 1.35 : 1;
    return Math.round(base * late * (coinage === Money.VINT ? 0.75 : 1));
  },
};
