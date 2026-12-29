/* ============================================================
   STUDENT — being at the University, a term at a time

   A term is a season. The masters ask five questions at Hollows, and what he
   gets right sets his tuition; the bursar takes it in the basement there; and
   until it is paid there are no lectures and no work in the Fishery. Every
   question is the matter of some lecture, so whoever goes to them knows the
   answers. Devi lends to whoever is short.

   All of it is `f.student`, null for a man who has never sat admissions, and
   it is open to him whatever path he is on. A lecture is a row in `LECTURES`
   and gives him nothing but what it says. Bindings and Alar are not in here.
   What the books say of this, and what they leave open, is in LORE.md.

   Money is in drabs: a talent is a hundred.
   ============================================================ */

import { SEASON_DAYS, SEASONS, FIRST_SEASON } from './season.js';
import { chance } from './trade.js';
import * as Money from './money.js';

/* Who asks, and what the course is called on the board in Mains. */
export const COURSES = {
  dal: { who: 'MASTER ELXA DAL', name: 'PRINCIPLES OF SYMPATHY', at: 'mains' },
  herma: { who: 'MASTER HERMA', name: 'LANGUAGES', at: 'mains' },
  lorren: { who: 'MASTER LORREN', name: 'THE USE OF THE ARCHIVES', at: 'mains' },
  hemme: { who: 'MASTER HEMME', name: 'RHETORIC', at: 'mains' },
  brandeur: { who: 'MASTER BRANDEUR', name: 'ARITHMETIC', at: 'mains' },
  arwyl: { who: 'MASTER ARWYL', name: 'PHYSIC', at: 'mains' },
  elodin: { who: 'MASTER ELODIN', name: 'NAMING, PERHAPS', at: 'mains' },
  mandrag: { who: 'MASTER MANDRAG', name: 'ALCHEMY', at: 'crucible' },
  kilvin: { who: 'MASTER KILVIN', name: 'BASIC ARTIFICING', at: 'fishery' },
};

/* `says` is the lecture. `asks` is the question that comes of it, `right` the
   answer and `wrong` two that are not. */
export const LECTURES = [
  { id: 'dal1', by: 'dal',
    says: 'Two things that are alike can be made to act as one. The more alike they are, the better the link, and the less you lose. A coin will lift a coin. It will hardly stir a candle.',
    asks: 'I have a drab in my hand. What would I link it to, if I wanted the best link?', right: 'ANOTHER DRAB', wrong: ['A CANDLE', 'A LARGER STONE'] },
  { id: 'dal2', by: 'dal',
    says: 'You never get more out of a link than you put in. You always get less. What goes missing is called slippage, and it goes into you. That is why a careless sympathist is cold, or on fire.',
    asks: 'What is slippage?', right: 'WHAT A LINK LOSES', wrong: ['A LINK THAT BREAKS', 'HEAT FROM NOWHERE'] },
  { id: 'herma1', by: 'herma',
    says: 'The Cealdish speak Siaru, and they gave us our coin. So when you count money you are using their words, whether or not you have ever seen the Shalda.',
    asks: 'Whose language is Siaru?', right: 'THE CEALDISH', wrong: ['THE YLLISH', 'THE ADEM'] },
  { id: 'herma2', by: 'herma',
    says: 'There was writing in Yll before there was ink there. They told their stories in knots, on cord, and a person who knew how could read one with their fingers in the dark.',
    asks: 'How did the old Yllish write down a story?', right: 'IN KNOTS', wrong: ['ON CLAY', 'THEY DID NOT'] },
  { id: 'lorren1', by: 'lorren',
    says: 'Be quiet. Respect the books. Do as the scrivs tell you. Bring no food, no water and no fire. I will not say this again, and I will ask you about it.',
    asks: 'What may you carry into the Archives to read by?', right: 'NO FLAME OF ANY KIND', wrong: ['ONE CANDLE', 'A SHUTTERED LANTERN'] },
  { id: 'lorren2', by: 'lorren',
    says: 'Each master sets out books in Tomes before admissions. Those are the books you will be asked about. You would be surprised how many students have to be told this.',
    asks: 'Where are the books a student should read before admissions?', right: 'IN TOMES', wrong: ['IN THE DEEP STACKS', 'WITH THE BURSAR'] },
  { id: 'hemme1', by: 'hemme',
    says: 'If you cannot answer an argument, you may be tempted to attack whoever made it. That is a fault in reasoning. It is also, I am told, very satisfying.',
    asks: 'A man says the bridge is unsafe. You reply that he is a drunk. What have you shown?', right: 'NOTHING ABOUT THE BRIDGE', wrong: ['THAT IT IS SAFE', 'THAT HE IS WRONG'] },
  { id: 'hemme2', by: 'hemme',
    says: 'Rain makes the road wet. The road is wet. Has it rained? You cannot know. A cart may have lost its water barrel. Most of what you believe is a wet road.',
    asks: 'When it rains the road is wet. The road is wet. What follows?', right: 'NOTHING FOR CERTAIN', wrong: ['IT HAS RAINED', 'IT HAS NOT RAINED'] },
  { id: 'brandeur1', by: 'brandeur',
    says: 'Ten drabs to a jot. Ten jots to a talent. If the changer keeps four in the hundred, you walk away with ninety-six. Do it in your head before you do it at his table.',
    asks: 'You change a talent. The changer keeps four in the hundred. How many drabs do you have?', right: 'NINETY-SIX', wrong: ['NINETY-FOUR', 'NINE AND A HALF'] },
  { id: 'brandeur2', by: 'brandeur',
    says: 'Borrow four talents at half as much again each term. After one term you owe six. After two you owe eight. In two terms the interest is as large as the loan. I advise you to remember that when you are in Imre.',
    asks: 'Four talents are lent at half as much again each term. What is owed after two terms?', right: 'EIGHT TALENTS', wrong: ['SIX TALENTS', 'FIVE TALENTS'] },
  { id: 'arwyl1', by: 'arwyl',
    says: 'You will want to say what is wrong with a patient. Do not. Look, write down what you see, and fetch somebody of a higher rank. More people are hurt by a quick guess than by a slow walk down the hall.',
    asks: 'You are new in the Medica. A patient is feverish and short of breath. What do you do first?', right: 'FETCH SOMEBODY SENIOR', wrong: ['NAME THE SICKNESS', 'GIVE THEM A TONIC'] },
  { id: 'arwyl2', by: 'arwyl',
    says: 'Hot metal gives off fumes, and the fumes will make you ill. It looks like any other fever: chills, a dry mouth, a sweet taste. So always ask what a patient does all day.',
    asks: 'A student has chills and a sweet taste in the mouth. Where do you guess they work?', right: 'IN THE FISHERY', wrong: ['IN THE ARCHIVES', 'IN THE KITCHENS'] },
  { id: 'elodin1', by: 'elodin',
    says: 'You are all looking at me. Stop it. Looking is easy. Goats look. E\'lir is an old word, and it means somebody who sees. Go outside until you have seen something.',
    asks: 'What does the word E\'lir mean?', right: 'ONE WHO SEES', wrong: ['ONE WHO SERVES', 'ONE WHO BEGINS'] },
  { id: 'elodin2', by: 'elodin',
    says: 'Here is a stone. I can tell you what it weighs and where it came from, and you will know a good deal about a stone. That is not its name. Its name is all of it at once, and it will not fit in your ear.',
    asks: 'I have told you a stone\'s weight and where it was dug up. Do you know its name?', right: 'NO', wrong: ['YES', 'ONLY IF IT IS A SMALL STONE'] },
  { id: 'mandrag1', by: 'mandrag',
    says: 'Chemistry takes a thing apart to see what it is made of. Alchemy takes out what a thing does and puts it somewhere else. They use the same glass. They are not the same art, and that mistake has killed people.',
    asks: 'Is alchemy a kind of chemistry?', right: 'NO, A DIFFERENT ART', wrong: ['YES, THE HARD PART', 'YES, WITH MORE HEAT'] },
  { id: 'mandrag2', by: 'mandrag',
    says: 'Pour the acid into the water, slowly. Never the water into the acid, or it boils where it lands and comes up to meet you. Say it on the stairs. Say it in your sleep.',
    asks: 'You have a flask of acid and a flask of water. Which do you pour?', right: 'ACID INTO WATER', wrong: ['WATER INTO ACID', 'EITHER, IF YOU ARE QUICK'] },
  { id: 'kilvin1', by: 'kilvin',
    says: 'A rune is a word. Sygaldry is the sentence. Scratch one word out of a sentence and it may mean nothing. Or it may mean something else, and that is worse. So we check the work, and then we check it.',
    asks: 'One rune on a heat funnel is scratched through. What will it do?', right: 'YOU CANNOT TRUST IT', wrong: ['THE SAME, BUT WEAKER', 'THE SAME AS BEFORE'] },
  { id: 'kilvin2', by: 'kilvin',
    says: 'Before you know anything else in my shop, know where the drenches are. When there is fire on your sleeve you will not have time to look.',
    asks: 'What should you know in my shop before anything else?', right: 'WHERE THE DRENCHES ARE', wrong: ['WHAT A LAMP SELLS FOR', 'HOW TO LIGHT A FORGE'] },
];
const lecture = id => LECTURES.find(l => l.id === id);
const of = by => LECTURES.filter(l => l.by === by);

/* ---------------- the year ---------------- */
export const termOf = day => Math.floor((day || 0) / SEASON_DAYS);
export const lastDay = day => (day || 0) % SEASON_DAYS === SEASON_DAYS - 1;
const termName = n => SEASONS[(FIRST_SEASON + n) % SEASONS.length].toLowerCase();

/* ---------------- admissions ---------------- */
export const QUESTIONS = 5;
/* What so many right answers cost, none first. The first time he sits it, all
   five is less than nothing, as it was in the book. */
const TUITION = [1200, 1000, 800, 650, 500, 397], FIRST = [700, 600, 500, 400, 250, -300];
const HIGHER = [1, 1.35, 1.5];   // they ask more of the Arcanum, by rank
export function tuitionFor(right, { first = false, rank = 0 } = {}) {
  return first ? FIRST[right] : Math.round(TUITION[right] * HIGHER[rank]);
}
/** The five questions of a term. The same however often he comes back. */
export function paperFor(seed, term) {
  const roll = (...k) => chance(seed, term, 'admissions', ...k);
  return Object.keys(COURSES).sort((a, b) => roll(a) - roll(b)).slice(0, QUESTIONS).map(by => {
    const all = of(by), l = all[Math.floor(roll(by, 'which') * all.length)];
    return { ...l, answers: [l.right, ...l.wrong].sort((a, b) => roll(l.id, a) - roll(l.id, b)) };
  });
}

/* ---------------- lectures ---------------- */
const HOURS = 2, BOARD = 4;    // how long one takes; how many are on the board in Mains
/** What is given at a place on a day. Sympathy is every day, the rest in turn. */
export function boardFor(place, day) {
  const all = Object.keys(COURSES).filter(k => COURSES[k].at === place);
  if (all.length <= BOARD) return all;
  const rest = all.slice(1), n = BOARD - 1;
  return [all[0], ...Array.from({ length: n }, (_, i) => rest[(day * n + i) % rest.length])];
}
/** The next lecture of a course he has not heard, or undefined. */
export const nextOf = (st, by) => of(by).find(l => !st.heard[l.id]);

/* ---------------- rank ---------------- */
export const RANKS = ['A STUDENT', 'E\'LIR', 'RE\'LAR'];
export const ENOUGH = 5;       // lectures before the masters will consider it, both of Dal's among them
export const heardOf = st => Object.keys((st && st.heard) || {}).length;
const sympathy = st => of('dal').filter(l => st && st.heard[l.id]).length;
export const readyForRank = st => !!st && !st.rank && heardOf(st) >= ENOUGH && sympathy(st) === of('dal').length;

/* Re'lar takes more lectures and a master to speak for him, and which one it
   is stays with him. `wants` is read off the file, never kept. */
export const RELAR = 10;
export const SPONSORS = [
  { id: 'kilvin', name: 'MASTER KILVIN', wants: 'something you made that is sound and is not plain work: a gram, or three deck lamps',
    done: f => !!(f.student.feud && f.student.feud.gram) || (f.student.lamps || 0) >= 3,
    gives: 'THE FISHERY PAYS YOU A TENTH MORE', says: 'I have looked at your work. I looked for what was wrong with it, and I was a long time looking. I will speak for you.' },
  { id: 'dal', name: 'MASTER ELXA DAL', wants: 'to see you keep hold of Heart of Stone, which he teaches on the grounds',
    done: f => !!f.stoneHeart,
    gives: 'EVERY BINDING TAKES A TENTH LESS ALAR', says: 'You keep hold of your Alar when somebody swings at you. I have El\'the who cannot. Of course I will speak for you.' },
  { id: 'elodin', name: 'MASTER ELODIN', wants: 'you to stand by a greystone in the dead of night until you hear something',
    done: f => !!f.student.heardWind,
    gives: 'ONE QUESTION FEWER AT ADMISSIONS', says: 'What did you hear? No, do not tell me. If you could tell me, it was not that. Yes, him. I want that one.' },
];
export const canBeRelar = st => !!st && st.rank === 1 && heardOf(st) >= RELAR;

/* ---------------- Devi ---------------- */
export const LOANS = [400, 600];
/** What it takes to be quit of her, and how much of that is only interest:
    half as much again for every term, and never less than one. */
export function owedOn(debt, term) {
  if (!debt) return { all: 0, interest: 0 };
  const interest = Math.max(0, Math.max(1, term - debt.term) * debt.sum / 2 - debt.paid);
  return { all: debt.sum + interest, interest };
}

/* ---------------- piecework ---------------- */
export const A_DAY = 2;        // pieces of work he can finish in a day
/* `rests` is how many days go by from one of them to the next: a lamp is
   twenty hours at the bench, and he is only asked to sit through ten. */
export const PIECES = [
  { id: 'plain', name: 'HEAT FUNNELS AND SIPHONS', size: 1, hours: 3, pays: 45, done: 'Four heat funnels, sound, and nobody will ever thank you for one.' },
  { id: 'rune', name: 'THE SAME, WITH A RUNE YOU FOUND', size: 1, hours: 3, pays: 75, rune: 1, done: 'It is an old rune, cut deeper than anybody cuts one now. It holds its heat better for it.' },
  { id: 'lamp', name: 'A DECK LAMP', size: 2, hours: 10, pays: 238, rank: 1, rests: 2, lamp: 1, done: 'It burns steady, and it will burn steady on a ship in a gale. Stores says there is a caravan asking for them.' },
  { id: 'catcher', name: 'AN ARROWCATCHER', size: 2, hours: 12, pays: 390, rank: 2, rests: 3, done: 'It sits by the road and snaps shut on anything quick with an iron head. Kilvin had Cammar shoot at it all afternoon. It missed one, and he has written down why.' },
];
/* ---------------- a bed in the Mews ----------------
   By the term, and with it a chit for the Mess, three meals a day. */
export const LODGINGS = {
  bunk: { price: 100, name: 'A BUNK', where: 'It is in the east wing, at the very top of the stair. The last one on the right, and you have the upper half.', arcane: 'You are of the Arcanum, so it is a proper bed: the west wing, one floor up. The last one on the right.', gives: 'YOUR MEALS' },
  shared: { price: 200, name: 'HALF A ROOM', where: 'Third floor, to the south, the last door on the left.', gives: 'YOUR MEALS, AND HIS NOTES' },
  own: { price: 300, name: 'A ROOM OF YOUR OWN', where: 'Third floor, to the south, the first door on the left. It has a desk, and nobody will knock.', gives: 'YOUR MEALS, AND A QUIET DESK' },
};
export const MEALS = 3;        // a day
export const READING_HOURS = 2;
export const GRAM = { hours: 8, costs: 60 };

/* ---------------- where ----------------
   Doors in the plans of the University and Imre, in the plan's metres. Each
   is gone into, and the file with its name has the inside of it. */
export const DOORS = {
  hollows: { town: 'THE UNIVERSITY', at: [-31, 13.4] },
  mains: { town: 'THE UNIVERSITY', at: [22.2, 0] },
  crucible: { town: 'THE UNIVERSITY', at: [-39, -58] },
  mews: { town: 'THE UNIVERSITY', at: [58, -51.9] },
  mess: { town: 'THE UNIVERSITY', at: [2, -82.4] },
  devi: { town: 'IMRE', at: [-16.9, -25.2] },                    // the foot of her stair
};

const blank = () => ({ rank: 0, terms: 0, paid: -1, set: -1, owes: 0, sat: 0, paper: null, heard: {}, went: {}, made: null, debt: null });
const say = n => Money.long(Math.abs(n), Money.CEALD).toLowerCase();
const short = n => Money.short(n, Money.CEALD);
const plainName = s => s.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
/** An answer off a button, said in a sentence. */
const plain = s => s.toLowerCase().replace(/\b(cealdish|yllish|adem|tomes|fishery)\b/g, w => w[0].toUpperCase() + w.slice(1));
const LATER = { label: 'LATER', run: () => {} };

export const Student = {
  get term() { return termOf(this.sky.day); },
  /** Is this term paid for? */
  get enrolled() { return !!this.f.student && this.f.student.paid >= this.term; },
  /** The term the masters will see him about today, or null. */
  get sitsFor() {
    const st = this.f.student, t = this.enrolled ? (lastDay(this.sky.day) ? this.term + 1 : null) : this.term;
    return t === null || (st && (st.set >= t || st.paid >= t)) ? null : t;
  },
  /** Has a tuition been set that he can still pay? */
  get billed() { const st = this.f.student; return !!st && st.set > st.paid && st.set >= this.term; },

  /** One of `DOORS`, in the world. */
  doorAt(key) {
    return this.studentSpot(DOORS[key].at, DOORS[key].town);
  },
  /** A place in a town's plan, in the world. */
  studentSpot([x, z], town = 'THE UNIVERSITY') {
    const poi = this.pois.find(q => q.kind === 'town' && q.name === town);
    if (!poi) return null;
    const yaw = this.yawOf(poi), c = Math.cos(yaw), s = Math.sin(yaw);
    return [poi.x + x * c + z * s, poi.z - x * s + z * c];
  },

  /** So many hours gone. False if that would take him past midnight. */
  spendHours(n) {
    if (this.sky.time + n / 24 >= 1) { this.audio.sfx('error'); this.ui.toast('IT IS TOO LATE IN THE DAY'); return false; }
    this.sky.wakeAt(this.sky.time + n / 24);
    this.ui.flash('#000000', 0.9);
    return true;
  },
  tooPoor() { this.audio.sfx('error'); this.ui.toast('NOT WITH WHAT YOU ARE CARRYING'); },

  /* ---------------- Hollows ----------------
     Each of these is a place to stand in there, and `hollows.js` says where. */

  /** In the light, with whoever is behind the table. */
  masters() {
    const st = this.f.student, sits = this.sitsFor, opts = [];
    if (canBeRelar(st) && this.enrolled) opts.push({ label: 'ASK WHO WOULD SPEAK FOR YOU', run: () => this.askSponsors() });
    if (readyForRank(st) && this.enrolled) opts.push({ label: 'ASK FOR A PLACE IN THE ARCANUM', run: () => this.raise() });
    if (sits !== null) opts.push({ label: st && st.paper ? 'GO ON WITH IT' : 'SIT YOUR ADMISSIONS', run: () => this.sitAdmissions(sits) });
    if (!opts.length) {
      this.ui.dialog('MASTER HERMA', this.billed ? 'We have finished with you, I think. The bursar is down the stair in the hall. It is him you want now.'
        : 'You are paid up until the end of ' + termName(st.paid) + '. We sit again on the last day of the season. Go and learn something.');
      return;
    }
    this.ui.choice('THE MASTERS', sits === null ? 'You stand in the light. Nine people look down at you, and one of them is smiling.\n\nMaster Herma asks what you have come for.'
      : st && st.paper ? 'You step back into the light. The masters have not moved. They are waiting to finish with you.'
        : 'You stand in the light, and you cannot see anything outside it but nine faces, higher up than yours.\n\nThey will ask you ' + QUESTIONS + ' questions. The better you answer, the less you pay for ' + (sits > this.term ? 'next term.' : 'the term.')
          + (st && st.sat ? '' : ' If you would like to hear somebody else do it first, there is room at the back.'), [...opts, LATER]);
  },

  /** At his window, in the basement. */
  bursar() {
    const st = this.f.student, who = 'THE BURSAR';
    if (!this.billed) {
      this.ui.dialog(who, this.sitsFor !== null ? 'You have no tuition set. Go up the stair and see the masters, and come back when they have told you what you cost.'
        : 'You are paid until the end of ' + termName(st.paid) + '. I have it written down here. Was there something else? No? Good.');
      return;
    }
    const less = st.owes < 0;
    this.ui.choice(who, less ? 'It says here that I am to pay you ' + say(st.owes) + '. I have read it twice. I sent a boy up to ask if it was a joke, and he says that it is not.'
      : 'Your tuition is ' + say(st.owes) + '. I do not give credit.\n\nYou are carrying ' + Money.carrying(this.f.purse, Money.CEALD).toLowerCase() + '.'
        + (Money.amount(this.f.purse, Money.CEALD) < st.owes && !st.debt ? ' If you are short, I hear that there is a woman in Imre who lends to students, over the butcher\'s shop. I did not tell you that.' : ''), [
      { label: less ? 'HOLD OUT YOUR HAND  ·  HE OWES YOU ' + short(-st.owes) : 'PAY HIM  ·  ' + short(st.owes), run: () => this.payBursar() }, LATER]);
  },

  /** The steward knows where everybody should be. */
  steward() {
    const st = this.f.student, there = 'The masters are through the big doors in the hall. ';
    this.ui.dialog('JAMISON', this.canCharge ? 'You are the one with the complaint against Ambrose Jakis. I have your letter. It is the next room, through that door. Stand where the floor is worn, and say only what you can prove.'
      : this.sitsFor !== null ? there + (st && st.sat ? 'They are sitting now. ' : 'You are new, so there will be questions. ') + 'Walk until you are in the light, and wait to be spoken to.'
        : this.billed ? (st.owes < 0 ? 'The bursar has been up here to ask me about you. He is not pleased. Go down and see him.' : 'You have a tuition to pay. The bursar is down the stair, on the other side of the hall.')
          : this.enrolled && (readyForRank(st) || canBeRelar(st)) ? there + 'I think that they may have something for you, if you ask.'
            : 'Your name is on the list and your tuition is paid. There is nothing you need from me, which is how I like it. The lectures are in Mains.');
  },

  /** He sits where he is not seen, and hears three of what he will be asked. */
  listen(term) {
    const heard = paperFor(this.f.seed, term).slice(0, 3);
    this.ui.choice('AT THE BACK', 'Nobody looks up here. You hear three people questioned, one after another.\n\n'
      + heard.map(q => COURSES[q.by].who[0] + COURSES[q.by].who.slice(1).toLowerCase().replace(/ (\w)/g, (_, c) => ' ' + c.toUpperCase()) + ' asks: ' + q.asks + ' The answer is: ' + plain(q.right) + '.').join('\n\n'),
      [{ label: 'THAT IS ENOUGH', run: () => {} }]);
  },

  sitAdmissions(term) {
    const f = this.f, st = f.student || (f.student = blank());
    if (!st.paper || st.paper.term !== term) st.paper = st.sponsor === 'elodin' ? { term, n: 1, right: 1 } : { term, n: 0, right: 0 };
    const paper = paperFor(f.seed, term), q = paper[st.paper.n];
    if (!q) { this.setTuition(); return; }
    this.ui.choice(COURSES[q.by].who, `Question ${st.paper.n + 1} of ${QUESTIONS}.\n\n${q.asks}`, q.answers.filter(a => !((st.read || {})[q.by] && a === q.wrong[0])).map(a => ({ label: a, run: () => {
      const good = a === q.right;
      st.paper.n++; st.paper.right += good ? 1 : 0;
      this.audio.sfx(good ? 'talent' : 'error');
      this.ui.toast(good ? 'THAT IS RIGHT' : 'NO  ·  ' + q.right);
      this.save(false, true);
      this.sitAdmissions(term);
    } })));
  },

  setTuition() {
    const f = this.f, st = f.student, { term, right } = st.paper, first = !st.sat;
    st.owes = tuitionFor(right, { first, rank: st.rank });
    st.set = term; st.sat++; st.paper = null;
    this.audio.sfx('discover');
    this.save(false, true);
    this.ui.choice('MASTER HERMA', `${right} of ${QUESTIONS}. ` + (st.owes < 0
      ? 'We have talked it over, and some of us talked loudly. Your tuition is set at less ' + say(st.owes) + '. Yes, less. Go and see the bursar, and be kind to him.'
      : 'Your tuition is set at ' + say(st.owes) + '. ' + (term > this.term ? 'Pay the bursar before the new term, or during it.' : 'Pay the bursar, and the lecture halls are open to you.')),
      [{ label: 'THANK THEM', run: () => this.ui.toast('THE BURSAR IS DOWN THE STAIR IN THE HALL') }]);
  },

  payBursar() {
    const f = this.f, st = f.student, less = st.owes < 0;
    if (less) Money.add(f.purse, Money.CEALD, -st.owes);
    else if (!Money.pay(f.purse, Money.CEALD, st.owes)) { this.tooPoor(); return; }
    const n = st.owes;
    st.paid = st.set; st.owes = 0; st.terms++;
    this.audio.sfx('talent');
    this.ui.bigTitle(less ? 'PAID TO STUDY' : 'TUITION PAID', less ? 'THE BURSAR COUNTS OUT ' + short(-n) + ', SLOWLY' : 'UNTIL THE END OF ' + termName(st.paid).toUpperCase());
    this.save(false, true);
  },

  raise() {
    const st = this.f.student;
    st.rank = 1;
    this.audio.sfx('discover');
    this.ui.bigTitle('E\'LIR', 'YOU ARE OF THE ARCANUM');
    this.save(false, true);
  },

  askSponsors() {
    const f = this.f;
    this.ui.choice('MASTER HERMA', 'To be Re\'lar you need one master to speak for you. The word means somebody who speaks, and it is their word as well as yours.\n\n'
      + SPONSORS.map(s => plainName(s.name) + ' wants ' + s.wants + '.' + (s.done(f) ? ' You have done it.' : '')).join('\n\n'), [
      ...SPONSORS.filter(s => s.done(f)).map(s => ({ label: `ASK ${s.name}  ·  ${s.gives}`, run: () => this.raiseRelar(s) })), LATER]);
  },
  raiseRelar(s) {
    const st = this.f.student;
    st.rank = 2; st.sponsor = s.id;
    this.audio.sfx('discover');
    this.save(false, true);
    this.ui.choice(s.name, s.says, [{ label: 'THANK HIM', run: () => this.ui.bigTitle('RE\'LAR', s.gives) }]);
  },
  /** Elodin's errand: a greystone, the middle of the night, and standing still. */
  listenForWind(dt) {
    const st = this.f.student, h = this.sky.hour, p = this.p;
    if (!canBeRelar(st) || st.heardWind || this.mode === 'delve' || (h < 23 && h >= 4)) { this._windT = 0; return; }
    const w = this.nearestStone(), still = w && Math.hypot(w.x - p.x, w.z - p.z) < 6 && Math.hypot(p.vx, p.vz) < 0.3 && p.grounded;
    this._windT = still ? (this._windT || 0) + dt : 0;
    if (this._windT < 8) return;
    st.heardWind = 1;
    this.audio.sfx('discover');
    this.ui.bigTitle('YOU HEAR THE WIND', 'FOR A MOMENT YOU NEARLY KNOW WHAT IT IS CALLED');
    this.save(false, true);
  },
  /** The nearest greystone, whether it is awake or not. */
  nearestStone() {
    const { x, z } = this.p;
    let best = null, bd = 40;
    for (const q of this.pois) if (q.kind === 'waystone') { const d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; best = q; } }
    return best;
  },

  notes() {
    const st = this.f.student, mine = LECTURES.filter(l => st.heard[l.id]);
    const page = i => this.ui.choice(COURSES[mine[i].by].name, mine[i].says, [
      ...(i + 1 < mine.length ? [{ label: `TURN THE PAGE  ·  ${i + 1} OF ${mine.length}`, run: () => page(i + 1) }] : []),
      { label: 'CLOSE THE BOOK', run: () => {} }]);
    page(0);
  },

  /* ---------------- lectures ---------------- */
  /** What there is to hear at a place today, as choices. */
  lecturesAt(place) {
    const st = this.f.student, day = this.sky.day;
    return boardFor(place, day).filter(by => nextOf(st, by) && st.went[by] !== day + 1).map(by => ({
      by, label: `${COURSES[by].name}  ·  ${HOURS} HOURS`, run: () => {
        const l = nextOf(st, by);
        if (!this.spendHours(HOURS)) return;
        st.heard[l.id] = 1; st.went[by] = day + 1;
        this.save(false, true);
        const room = place !== 'fishery' && this.indoors && this.delveRoom.userData.house;
        if (room) room.attend(this, by);            // and there they are, on the stage
        this.ui.dialog(COURSES[by].who, l.says);
      } }));
  },
  notEnrolled(who) {
    this.ui.dialog(who, this.billed ? 'Your name is on the list, and there is no mark beside it. Pay the bursar at Hollows first.'
      : 'Your name is not on the list for this term. The masters are sitting at Hollows. See them first.');
  },
  mains(key) {
    const who = key === 'crucible' ? 'THE CRUCIBLE' : 'MAINS';
    if (!this.enrolled) { this.notEnrolled(who); return; }
    const opts = this.lecturesAt(key);
    if (!opts.length) {
      const done = Object.keys(COURSES).every(by => COURSES[by].at !== key || !nextOf(this.f.student, by));
      this.ui.dialog(who, done ? 'There is nothing on the board you have not heard.' : 'That is all there is for you today. There will be more tomorrow.');
      return;
    }
    this.ui.choice(who, key === 'crucible' ? 'It smells of vinegar and burnt sugar in here. There is room on a bench near the front, for some reason.' : 'Which of today\'s will you sit through? They are chalked on the board in the hall.', [...opts, LATER]);
  },

  /* ---------------- the Fishery ---------------- */
  /** At the stores ledger: Basic Artificing, and work by the piece. */
  storesLedger(it) {
    const f = this.f, st = f.student, look = () => this.ui.dialog(it.title, it.text);
    if (!this.enrolled) {
      this.ui.choice(it.title, 'Materials go to students, and only while their tuition is paid.' + (st ? '' : ' Admissions are at Hollows.'), [{ label: 'READ THE LEDGER', run: look }, LATER]);
      return;
    }
    const day = this.sky.day, made = st.made && st.made.day === day ? st.made.n : 0;
    const work = PIECES.filter(w => (w.rank || 0) <= st.rank && w.size <= A_DAY - made && (!w.rune || f.rune > 0) && (!w.rests || st.lamp === undefined || day - st.lamp >= w.rests)).map(w => (st.sponsor === 'kilvin' ? { ...w, pays: Math.round(w.pays * 1.1) } : w));
    const gone = run => () => { if (run() !== false) this.newFaces(); };
    const opts = [...this.lecturesAt('fishery').map(o => ({ ...o, run: gone(o.run) })), ...work.map(w => ({
      label: `${w.name}  ·  ${w.hours} HOURS  ·  FOR ${short(w.pays)}`, run: gone(() => {
        if (!this.spendHours(w.hours)) return false;
        st.made = { day, n: made + w.size };
        if (w.rune) f.rune -= w.rune;
        if (w.rests) st.lamp = day;
        if (w.lamp) st.lamps = (st.lamps || 0) + 1;
        Money.add(f.purse, Money.CEALD, w.pays);
        this.audio.sfx('talent');
        this.save(false, true);
        this.ui.dialog(it.title, w.done + '\n\nYour share is ' + say(w.pays) + '.');
      }) }))];
    if (this.needsGram) opts.unshift({ label: `A GRAM  ·  ${GRAM.hours} HOURS  ·  COSTS ${short(GRAM.costs)}`, run: gone(() => {
      if (Money.amount(f.purse, Money.CEALD) < GRAM.costs) { this.tooPoor(); return false; }
      if (!this.spendHours(GRAM.hours)) return false;
      Money.pay(f.purse, Money.CEALD, GRAM.costs);
      this.wearGram();
    }) });
    opts.push({ label: 'READ THE LEDGER', run: look }, LATER);
    this.ui.choice(it.title, this.needsGram ? 'Kilvin will not show an E\'lir how to make a gram. Manet draws it for you on the back of a bill, and says that he never did. It wants gold wire, and you pay for that yourself.' : work.length && st.rank && st.lamp !== undefined && day - st.lamp < 2 ? 'Your last lamp is still being tested, and Kilvin will not let you start another until it has burned for a day. There is plain work.' : work.length ? 'You sign for tin, wire and a bench. What you make goes back to Stores, and your share of the price comes to you.'
      : 'You have done a day\'s work here already. Your hands say so.', opts);
  },

  /* ---------------- Devi ---------------- */
  devi() {
    const f = this.f, st = f.student, debt = st && st.debt, purse = Money.amount(f.purse, Money.CEALD);
    if (!st || !st.sat) {
      this.ui.dialog('DEVI', 'You have the wrong stair, I think. I do business with students. Come back when the masters have told you what you cost.');
      return;
    }
    if (!debt) {
      this.ui.choice('DEVI', 'It is four talents at the least, and half as much again each term. I do not want your name on anything. I want three drops of your blood, in a bottle, until we are even.\n\nYou are carrying ' + Money.carrying(f.purse, Money.CEALD).toLowerCase() + '.', [
        ...LOANS.map(n => ({ label: 'BORROW ' + short(n), run: () => {
          st.debt = { sum: n, term: this.term, paid: 0 };
          Money.add(f.purse, Money.CEALD, n);
          this.audio.sfx('talent');
          this.ui.bigTitle(Money.long(n, Money.CEALD), 'AND DEVI HAS THREE DROPS OF YOUR BLOOD');
          this.save(false, true);
        } })), { label: 'NOT TODAY', run: () => {} }]);
      return;
    }
    const { all, interest } = owedOn(debt, this.term), pay = (n, run) => () => {
      if (!Money.pay(f.purse, Money.CEALD, n)) { this.tooPoor(); return; }
      run(); this.audio.sfx('talent'); this.save(false, true);
    };
    const opts = [{ label: 'PAY ALL OF IT  ·  ' + short(all), run: pay(all, () => { st.debt = null; this.ui.bigTitle('YOU OWE DEVI NOTHING', 'SHE GIVES YOU BACK THE BOTTLE'); }) }];
    if (interest) opts.push({ label: 'PAY THE INTEREST  ·  ' + short(interest), run: pay(interest, () => { debt.paid += interest; this.ui.toast('THE DEBT STANDS AT ' + short(debt.sum)); }) });
    opts.push(LATER);
    this.ui.choice('DEVI', (this.term - debt.term > 1 && interest ? 'I was starting to wonder about you. I would not have had to wonder for long. I still have the bottle. ' : 'You look tired. Sit down. ')
      + 'You owe me ' + say(all) + (interest ? ', and ' + say(interest) + ' of that is interest.' : '. The interest is paid until the term turns.') + '\n\nYou are carrying ' + Money.long(purse, Money.CEALD).toLowerCase() + '.', opts);
  },

  /* ---------------- the Mews ----------------
     `st.beds` is what he has paid for, by the term. */
  /** Which of `LODGINGS` he has this term, or undefined. */
  get lodging() { const st = this.f.student; return st && st.beds ? st.beds[this.term] : undefined; },
  /** Which bed in there that comes to: the Arcanum sleeps in the west wing. */
  get bedKind() { const kind = this.lodging; return kind === 'bunk' && this.f.student.rank ? 'west' : kind; },

  /** At the steward's desk. */
  askForBed() {
    const f = this.f, st = f.student, who = 'THE STEWARD', next = st && st.paid > this.term, now = this.enrolled;
    if (!now && !next) {
      this.ui.dialog(who, 'The beds are for students, and you are not on my list for this term.\n\n' + (this.billed ? 'You have a tuition to pay. See the bursar, in the basement of Hollows, and then come back to me.' : 'The masters are sitting at Hollows. See them, pay the bursar, and then come back to me.'));
      return;
    }
    const has = this.lodging, mine = has && LODGINGS[has], arcane = st.rank > 0;
    const offer = (term, from) => Object.entries(LODGINGS).filter(([, b]) => b.price > from).map(([kind, b]) => ({
      label: `${kind === 'bunk' && arcane ? 'A BED' : b.name}  ·  ${short(b.price - from)}  ·  ${b.gives}`, run: () => {
        if (!Money.pay(f.purse, Money.CEALD, b.price - from)) { this.tooPoor(); return; }
        (st.beds || (st.beds = {}))[term] = kind;
        for (const t in st.beds) if (+t < this.term) delete st.beds[t];
        this.audio.sfx('talent');
        this.save(false, true);
        this.ui.dialog(who, (kind === 'bunk' && arcane ? b.arcane : b.where) + '\n\nHere is your meal chit. Show it at the door of the Mess, across the lawn, up to three times a day. The baths are through the north door, down here.');
      } }));
    const later = next && !(st.beds && st.beds[this.term + 1]) ? [{ label: 'PAY FOR NEXT TERM', run: () => this.ui.choice(who, 'You are paid up for next term, so I can put your name down now. Which will it be?', [...offer(this.term + 1, 0), LATER]) }] : [];
    if (!now) { this.ui.choice(who, 'Your tuition is paid for next term, and I can put you down for that. I have nothing for you until then.', [...later, LATER]); return; }
    if (mine) {
      const better = offer(this.term, mine.price);
      this.ui.choice(who, 'You have ' + (has === 'bunk' && arcane ? 'a bed' : mine.name.toLowerCase()) + ' until the end of ' + termName(this.term) + '. ' + (has === 'bunk' && arcane ? mine.arcane : mine.where) + (better.length ? '\n\nIf you want something better, you only pay the difference.' : ''), [...better, ...later, LATER]);
      return;
    }
    this.ui.choice(who, 'You want a bed. I let them by the term, and this one ends with ' + termName(this.term) + '. Your meals at the Mess are in the price.\n\nA bunk is one talent. Half a room is two. A room of your own is three, and it is quiet enough to read in.\n\nYou are carrying ' + Money.carrying(f.purse, Money.CEALD).toLowerCase() + '.', [...offer(this.term, 0), ...later, LATER]);
  },

  /** A night, wherever in there he spends it. */
  sleepTill(title, line) {
    const f = this.f, u = this.indoors && this.delveRoom.userData;
    this.sky.wakeAt(0.3);
    if (u && u.house && u.house.changeShift) u.house.changeShift(this);
    f.hearts = f.maxHearts; f.alar = this.alarCap;
    this.audio.sfx('save');
    this.ui.flash('#000000', 0.9);
    this.ui.bigTitle(title, line);
    this.save(false, true);
  },
  goToBed() {
    const kind = this.bedKind, u = this.delveRoom.userData;
    this.ui.choice('YOUR BED', { bunk: 'It is a long way up, and narrow. The sheets are clean.', west: 'The bed is all right. The boy in the next one has turned his back to you.', shared: 'The other half of the room is asleep, or is being polite about it.', own: 'You shut the door. Nobody else is in the room.' }[kind], [
      { label: 'SLEEP UNTIL MORNING', run: () => { this.sleepTill('MORNING', 'RESTED, AND IT COST YOU NOTHING'); u.house.rise(this, kind); } }, { label: 'NOT YET', run: () => {} }]);
  },
  /** Something that is only for whoever has a bed in there. */
  lodgersOnly() { this.audio.sfx('error'); this.ui.toast('YOU NEED A BED HERE FIRST  ·  ASK THE STEWARD BY THE DOOR'); },
  bathe() {
    const st = this.f.student, day = this.sky.day + 1;
    if (!this.lodging) { this.lodgersOnly(); return; }
    if (st.bathed === day) { this.audio.sfx('error'); this.ui.toast('ONE BATH A DAY  ·  THERE IS A LINE'); return; }
    if (!this.spendHours(0.5)) return;
    st.bathed = day; this.f.alar = this.alarCap;
    this.audio.sfx('splash', { vol: 0.5 });
    this.ui.bigTitle('CLEAN', 'AND YOUR ALAR IS WHOLE AGAIN');
    this.save(false, true);
  },
  /** At his own desk: he picks a master, and one wrong answer goes from what
      that master asks. The same thing that a book of Devi's does. */
  readAtDesk() {
    const st = this.f.student, day = this.sky.day + 1, left = Object.keys(COURSES).filter(by => !(st.read || {})[by]);
    if (st.studied === day) { this.audio.sfx('error'); this.ui.toast('YOU HAVE READ ENOUGH FOR ONE DAY'); return; }
    if (!left.length) { this.ui.dialog('YOUR DESK', 'You have been through everything that the masters set out. There is nothing more to get out of it by reading.'); return; }
    this.ui.choice('YOUR DESK', 'The masters\' books are set out in Tomes, and you have brought some of them back in your head. Which will you go over?\n\nAt admissions, you will know one wrong answer of that master\'s when you hear it.', [
      ...left.slice(0, 5).map(by => ({ label: COURSES[by].name, run: () => {
        if (!this.spendHours(READING_HOURS)) return;
        (st.read || (st.read = {}))[by] = 1; st.studied = day;
        this.audio.sfx('discover');
        this.ui.toast(COURSES[by].name + '  ·  YOU KNOW ONE WRONG ANSWER WHEN YOU HEAR IT');
        this.save(false, true);
      } })), LATER]);
  },
  /** Whoever has the other half of the room goes to everything. Once a term. */
  copyNotes() {
    const st = this.f.student, l = LECTURES.find(l => !st.heard[l.id] && l.by !== 'dal') || LECTURES.find(l => !st.heard[l.id]);
    if (st.copied === this.term) { this.ui.dialog('HIS NOTES', 'He has written NEXT TERM on the cover, and he has underlined it.'); return; }
    if (!l) { this.ui.dialog('HIS NOTES', 'You have heard everything that is in here. Your own notes are better.'); return; }
    this.ui.choice('HIS NOTES', 'He goes to everything, and he writes it all down. He says that you may copy one lecture a term, if you give him his pen back.\n\nThis one is ' + COURSES[l.by].who.toLowerCase().replace(/\b\w/g, c => c.toUpperCase()) + '\'s.', [
      { label: 'COPY IT  ·  1 HOUR', run: () => {
        if (!this.spendHours(1)) return;
        st.heard[l.id] = 1; st.copied = this.term;
        this.save(false, true);
        this.ui.dialog(COURSES[l.by].name, l.says + '\n\nIt counts as a lecture heard.');
      } }, LATER]);
  },

  /** The door of the Mess, across the lawn. True if he is at it. */
  messInteraction() {
    const at = this.mode !== 'delve' && this.doorAt('mess'), p = this.p;
    if (!at || Math.hypot(at[0] - p.x, at[1] - p.z) > 2.4) return false;
    const st = this.f.student, day = this.sky.day + 1, h = this.sky.hour, had = st && st.ate && st.ate.day === day ? st.ate.n : 0;
    if (h < 6 || h >= 21) { this.ui.setPrompt('THE MESS  ·  SHUT UNTIL SIX', 'KeyE'); return true; }
    this.ui.setPrompt(this.lodging && had < MEALS ? `EAT AT THE MESS  ·  ${MEALS - had} LEFT TODAY` : 'THE MESS', 'KeyE');
    if (!this.input.hit('KeyE', 'Pad_a')) return true;
    if (!this.lodging) { this.audio.sfx('text'); this.ui.dialog('THE MESS', 'There is a man at the door who looks at chits. You do not have one.\n\nWhoever has a bed in the Mews has their meals here as well. The steward is inside the Mews, by the door.'); return true; }
    if (had >= MEALS) { this.audio.sfx('error'); this.ui.toast('THAT IS THREE MEALS  ·  COME BACK TOMORROW'); return true; }
    if (!this.spendHours(0.5)) return true;
    st.ate = { day, n: had + 1 };
    this.f.hearts = Math.min(this.f.maxHearts, this.f.hearts + 1);
    this.audio.sfx('talent');
    this.ui.toast(['BROWN BREAD AND BACON', 'BEANS, AND MORE BEANS', 'SOUP, ON A TIN TRAY'][had] + '  ·  ONE HEART BETTER');
    this.save(false, true);
    return true;
  },

  /** For the menu: how he stands with the University. */
  studentLine() {
    const st = this.f.student;
    if (!st) return 'Not a student. The masters sit at Hollows, on the University grounds';
    const debt = st.debt ? `. You owe Devi ${short(owedOn(st.debt, this.term).all)}` : '';
    return (this.enrolled ? `Paid until the end of ${termName(st.paid)}` : this.billed ? `Tuition is ${st.owes < 0 ? 'less ' : ''}${short(Math.abs(st.owes))}, and not paid` : 'Not paid for this term. The masters are sitting at Hollows') + (this.lodging ? `. ${{ bunk: st.rank ? 'A bed in the west wing' : 'A bunk in the east wing', shared: 'Half a room', own: 'A room of your own' }[this.lodging]} at the Mews` : '') + debt;
  },
};
