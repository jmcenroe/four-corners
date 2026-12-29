/* ============================================================
   HAGGLE — asking for it cheaper

   Everybody who sells has a mark: the most they will take off that day. He
   is not told it. He is told how they look, which is true but not exact, and
   he asks once.

     at the mark or under   he has what he asked for, and no more than that
     one step over          they name a smaller figure; he can take it, or hold
                            out, which gets him all of it or nothing
     further over           they are offended, and the price stands

   Then it is settled until dusk, one way or the other. A counter's mark is
   dealt from the file, the day and the counter, so asking again or opening the
   file again does not change it. People on the road carry their own.
   ============================================================ */

import { chance } from './trade.js';
import * as Money from './money.js';

export const STEP = 0.05;
export const ASKS = [0.05, 0.10, 0.15, 0.20];
export const MOST = 0.20;
const DUSK = 0.80;
const YIELDS = 0.4;            // how often holding out works

/* Three ways to find somebody, and the marks each of them may have. */
export const TEMPERS = [
  { key: 'keen', marks: [0.10, 0.15, 0.20], looks: [
    'It has been a slow day, and you were seen coming from a long way off.',
    'You are the first today. That matters to some people, and you can tell that it matters here.',
    'The purse on that belt is flat, and the smile is wide.'] },
  { key: 'even', marks: [0.05, 0.10, 0.15], looks: [
    'It is an ordinary day, with ordinary takings. There may be some room in the price.',
    'You are looked up and down, once, and not unkindly.',
    'Nobody here is in a hurry to sell, and nobody is in a hurry to see you go.'] },
  { key: 'hard', marks: [0, 0.05, 0.05], looks: [
    'It has been a good day already. Your coin would be welcome, but it is not needed.',
    'The arms are folded before you have said a word.',
    'Somebody has tried this once today, and you can see how it went.'] },
];
const SAYS = {
  yes: ['Done, before I think better of it.', 'All right. Tell nobody.', 'That I can do. Your hand on it.'],
  near: ['You are not far off, but I cannot go that low.', 'Close. Not that close.'],
  no: ['No. The price is what I said it was.', 'I have children, and they eat. No.', 'You have a good face for that, but no.'],
  far: ['Do I look as if I found it in a ditch? The price stands.', 'That is not an offer, that is an insult. The price stands.'],
  yields: ['You are a hard man to feed. Have it your way.', 'Enough. Yes. Take it before I weep.'],
};

/** Who he is dealing with, from two numbers between 0 and 1. */
export function dealFrom(a, b) {
  const temper = Math.min(2, Math.floor(a * 3)), k = Math.min(2, Math.floor(b * 3));
  return { temper, mark: TEMPERS[temper].marks[k], look: Math.floor(b * 997) % 3, off: 0, done: 0 };
}
/** What comes of asking for `ask` off: 'yes', 'near' with what they would
    settle at, 'no' or 'far'. */
export function answer(mark, ask) {
  const over = Math.round((ask - mark) / STEP);
  if (over <= 0) return { say: 'yes', off: ask };
  if (over === 1 && mark > 0) return { say: 'near', off: Math.max(0.03, mark - STEP) };
  return { say: over === 1 ? 'no' : 'far', off: 0 };
}
/** A price with that much off it, never rounded against him, never free. */
export const less = (n, off) => off ? Math.max(1, Math.floor(n * (1 - off) + 1e-9)) : n;
/** And what somebody buying pays, with that much more on it. */
export const more = (n, off) => off ? Math.ceil(n * (1 + off) - 1e-9) : n;
/** Loads move by the dozen, so they move by half as much. */
export const onLoads = off => off / 2;

export const Haggle = {
  /** The day as a counter reckons it, which turns over at dusk. */
  get tradingDay() { return Math.floor(this.sky.day + this.sky.time - DUSK); },

  /** What stands between him and a counter today. Dealt the first time. */
  dealAt(key) {
    const all = this.f.haggled || (this.f.haggled = {}), day = this.tradingDay, was = all[key];
    if (was && was.day === day) return was;
    for (const k in all) if (all[k].day !== day) delete all[k];
    return (all[key] = { day, ...dealFrom(chance(this.f.seed, day, key, 'temper'), chance(this.f.seed, day, key, 'mark')) });
  },
  /** The deal at a shop's counter. The smith has said that he does not. */
  dealWith(trade) {
    const town = this.nearestTown();
    return town && trade !== 'smith' ? this.dealAt(town.name + ':' + trade) : null;
  },
  /** And with somebody who is not at a counter, who keeps it to himself. */
  dealOf(rec) { return rec.deal || (rec.deal = dealFrom(Math.random(), Math.random())); },

  /** `who` is on the panel. `price` is what is asked, in `coin`, where there is
      one price to talk about; without it the talk is in hundredths. `more` is
      for a counter that pays him. `back` is where he goes when it is over. */
  haggle({ who, deal, price = 0, coin = this.coinage, more: up = false, back }) {
    const pct = off => Math.round(off * 100) + ' IN THE HUNDRED ' + (up ? 'MORE' : 'OFF');
    const says = kind => SAYS[kind][Math.floor(Math.random() * SAYS[kind].length)];
    const figure = off => price ? Money.short(less(price, off), coin) : pct(off);
    const settle = (off, line) => {
      deal.off = off; deal.done = 1;
      this.audio.sfx(off ? 'talent' : 'error');
      this.save();
      const now = !off ? 'There will be no more talk of it' + (price ? '.' : ' before dusk.')
        : price ? `It is ${Money.long(less(price, off), coin)} now.` : `You have ${pct(off).toLowerCase()}, until dusk.`;
      this.ui.choice(who, line + '\n\n' + now, [{ label: off ? 'GOOD' : 'VERY WELL', run: back }]);
    };
    const ask = off => {
      const got = answer(deal.mark, off);
      if (got.say !== 'near') { settle(got.off, says(got.say)); return; }
      /* Written down before he is asked, or closing the page is a way to
         hear the figure and then ask for it. */
      deal.off = got.off; deal.done = 1;
      this.save();
      this.ui.choice(who, says('near') + `\n\nThe answer is ${figure(got.off).toLowerCase()}. If you hold out, you may get what you asked for, or nothing at all.`, [
        { label: 'TAKE IT  ·  ' + figure(got.off), run: () => settle(got.off, says('yes')) },
        { label: 'HOLD OUT FOR ' + figure(off), run: () => Math.random() < YIELDS ? settle(off, says('yields')) : settle(0, says('no')) },
      ]);
    };
    const seen = new Set([price]);
    const opts = ASKS.filter(off => !price || (!seen.has(less(price, off)) && seen.add(less(price, off))))
      .map(off => ({ label: (price ? 'OFFER ' : 'ASK FOR ') + figure(off), run: () => ask(off) }));
    opts.push({ label: 'THINK BETTER OF IT', run: back });
    this.ui.choice(who, TEMPERS[deal.temper].looks[deal.look]
      + (price ? `\n\nThe price is ${Money.long(price, coin)}.` : '') + ' You can ask once. Ask for too much and the price stands.', opts);
  },
  /** Is there anything left to say, and any coin small enough to say it in? */
  canHaggle: (deal, price) => !!deal && !deal.done && (price === undefined || less(price, MOST) < price),
};
