/* Being a student: the questions can be learned, a term cannot be lost, and
   the money is hard without being impossible. */
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.window = {};
const S = await import('../student.js');
const { BLANK } = await import('../save.js');
const { goalOf } = await import('../goals.js');
const { SEASON_DAYS } = await import('../season.js');
const { COURSES, LECTURES, PIECES, QUESTIONS, ENOUGH, A_DAY, DOORS, Student, paperFor, boardFor, tuitionFor, owedOn, termOf } = S;

/** A game with nothing in it but a file, a clock and a panel that is answered
    by `pick`, which is given the choices and says which. */
function world(more = {}) {
  const g = Object.create(null, Object.getOwnPropertyDescriptors(Student));
  const said = [];
  Object.assign(g, { said, pick: () => null, f: { ...BLANK(), seed: 5 }, save() {}, newFaces() {},
    audio: { sfx() {} }, sky: { day: 0, time: 0.4, get hour() { return this.time * 24; }, wakeAt(t) { this.time = t; } },
    ui: { flash() {}, toast: t => said.push(t), bigTitle: t => said.push(t), dialog: (who, t) => said.push(who + ': ' + t),
      choice: (who, t, opts) => { said.push(who + ': ' + t); g.last = opts; const o = opts.find(o => g.pick(o.label, who)); if (o) o.run(); } }, ...more });
  return g;
}
const answers = right => { const all = new Set(LECTURES.map(l => l.right)); return l => l === 'SIT YOUR ADMISSIONS' || l === 'GO BACK IN' || all.has(l) === right && l !== 'LATER'; };
const sit = (g, right = true) => { g.pick = answers(right); g.sitAdmissions(g.sitsFor); g.pick = () => null; };

test('every lecture has a question that can be answered, and every course has two', () => {
  assert.equal(new Set(LECTURES.map(l => l.id)).size, LECTURES.length);
  for (const by of Object.keys(COURSES)) assert.equal(LECTURES.filter(l => l.by === by).length, 2, by);
  for (const l of LECTURES) {
    assert.ok(l.says.length > 60 && l.asks.length > 10, l.id);
    assert.equal(new Set([l.right, ...l.wrong]).size, 3, l.id);
    for (const a of [l.right, ...l.wrong]) assert.ok(a.length <= 28, a);
  }
});

test('a term asks five different masters, the same five however often he comes back', () => {
  const firsts = new Set();
  for (let seed = 1; seed < 9; seed++) for (let term = 0; term < 6; term++) {
    const p = paperFor(seed, term);
    assert.equal(new Set(p.map(q => q.by)).size, QUESTIONS);
    assert.deepEqual(p, paperFor(seed, term));
    for (const q of p) assert.ok(q.answers.includes(q.right) && q.answers.length === 3);
    firsts.add(p[0].by + p[0].answers.indexOf(p[0].right));
  }
  assert.ok(firsts.size > 8, 'the papers are all alike');
});

test('answering better never costs more, and less than nothing happens once', () => {
  for (const o of [{ first: true }, {}, { rank: 1 }, { rank: 2 }]) for (let n = 1; n <= QUESTIONS; n++) assert.ok(tuitionFor(n, o) < tuitionFor(n - 1, o));
  assert.ok(tuitionFor(QUESTIONS, { first: true }) < 0);
  assert.ok(tuitionFor(QUESTIONS) > 0 && tuitionFor(QUESTIONS, { rank: 1 }) > tuitionFor(QUESTIONS));
});

test('every lecture can be heard inside one term', () => {
  const heard = {}, st = { heard };
  for (let day = 0; day < SEASON_DAYS; day++) for (const place of ['mains', 'crucible', 'fishery']) {
    const board = boardFor(place, day);
    assert.equal(new Set(board).size, board.length);
    for (const by of board) { const l = S.nextOf(st, by); if (l) heard[l.id] = 1; }
  }
  assert.equal(Object.keys(heard).length, LECTURES.length);
});

test('admissions, the bursar, lectures, a rank and a second term', () => {
  const g = world(), at = () => goalOf({ ...g.f, path: 'student' }, 10)?.id;
  assert.equal(at(), 'admit');
  assert.equal(g.enrolled, false);
  g.mains('mains');
  assert.match(g.said.at(-1), /not on the list/);
  sit(g);
  assert.equal(g.f.student.owes, -300);
  assert.equal(at(), 'tuition');
  assert.equal(g.sitsFor, null, 'he can sit the same term twice');
  g.payBursar();
  assert.deepEqual([g.f.purse.drabs, g.enrolled, at()], [300, true, 'lectures']);
  for (let day = 0; !S.readyForRank(g.f.student) && day < SEASON_DAYS; day++) {
    g.sky.day = day; g.sky.time = 0.34;
    for (let i = 0; i < 4; i++) { g.pick = l => /HOURS$/.test(l); g.mains('mains'); }
  }
  g.pick = () => null;
  assert.equal(at(), 'elir');
  g.raise();
  assert.equal(at(), 'ambrose');
  g.f.student.feud = { at: 5, songs: {} };
  assert.equal(at(), 'again');
  g.sky.day = SEASON_DAYS - 1;
  assert.equal(g.sitsFor, 1, 'the masters do not sit on the last day');
  sit(g);
  assert.equal(g.f.student.owes, tuitionFor(QUESTIONS, { rank: 1 }));
  g.sky.day = SEASON_DAYS;
  assert.equal(g.enrolled, false);
  g.payBursar();
  assert.equal(g.enrolled, false, 'he paid with money he has not got');
  g.f.purse.drabs = 5000;
  g.payBursar();
  assert.deepEqual([g.enrolled, at()], [true, 'more']);
});

test('a term that is missed, or never paid for, can always be come back from', () => {
  const g = world();
  sit(g, false);
  assert.equal(g.f.student.owes, tuitionFor(0, { first: true }));
  g.sky.day = SEASON_DAYS * 5;
  assert.deepEqual([g.billed, g.sitsFor], [false, 5]);
  sit(g);
  assert.deepEqual([g.f.student.owes, g.billed], [397, true]);
});

test('leaving in the middle of an examination does not start it again', () => {
  const g = world();
  let n = 0;
  g.pick = l => n < 2 && answers(false)(l) && ++n > 0;
  g.sitAdmissions(0);
  assert.deepEqual(g.f.student.paper, { term: 0, n: 2, right: 0 });
  sit(g);
  assert.equal(g.f.student.owes, tuitionFor(3, { first: true }));
});

test('a book read at Devi\'s takes away one wrong answer, and never the right one', () => {
  const g = world(); sit(g);
  const again = world(), q = paperFor(5, 0)[0];
  again.f.student = { ...g.f.student, paper: null, read: { [q.by]: 1 } };
  again.sitAdmissions(0);
  const left = again.last.map(o => o.label);
  assert.deepEqual([left.length, left.includes(q.right), left.includes(q.wrong[0])], [q.answers.length - 1, true, false]);
});

test('Devi is owed what the book says, and not until he is a student', () => {
  assert.deepEqual(owedOn(null, 3), { all: 0, interest: 0 });
  const debt = { sum: 400, term: 0, paid: 0 };
  assert.deepEqual([0, 1, 2].map(t => owedOn(debt, t).all), [600, 600, 800]);
  const g = world();
  g.devi();
  assert.equal(g.f.student, null);
  sit(g, false);
  g.pick = l => l.startsWith('BORROW 4T');
  g.devi();
  assert.equal(g.f.purse.drabs, 400);
  g.pick = l => l.startsWith('PAY THE INTEREST');
  g.devi();
  assert.deepEqual([g.f.purse.drabs, owedOn(g.f.student.debt, 1).all, owedOn(g.f.student.debt, 2).all], [200, 400, 600]);
  g.f.purse.drabs = 400;
  g.pick = l => l.startsWith('PAY ALL');
  g.devi();
  assert.deepEqual([g.f.purse.drabs, g.f.student.debt], [0, null]);
});

test('the Fishery pays students, two pieces a day, and a term of it is worth about a term', () => {
  const g = world(), it = { title: 'T', text: 'x' };
  g.storesLedger(it);
  assert.ok(!g.last.some(o => /FOR/.test(o.label)));
  sit(g); g.payBursar();
  g.f.purse.drabs = 0; g.f.rune = 1;
  g.pick = l => /FOR .*(T|j|d)/.test(l);
  for (let i = 0; i < 5; i++) g.storesLedger(it);
  assert.equal(g.f.purse.drabs, 2 * PIECES[0].pays);
  assert.equal(g.f.student.made.n, A_DAY);
  g.sky.day++; g.sky.time = 0.34;
  g.pick = l => l.startsWith('THE SAME, WITH A RUNE');
  g.storesLedger(it); g.storesLedger(it);
  assert.deepEqual([g.f.rune, g.f.purse.drabs], [0, 165]);
  const plain = PIECES[0].pays * A_DAY * SEASON_DAYS, lamps = (PIECES[2].pays + PIECES[0].pays * A_DAY) * SEASON_DAYS / 2;
  assert.ok(plain < tuitionFor(QUESTIONS), 'the dullest work pays for everything');
  assert.ok(lamps > tuitionFor(QUESTIONS, { rank: 1 }));
});

test('a deck lamp is every other day, and plain work goes on between', () => {
  const g = world(), it = { title: 'T', text: 'x' }, offered = () => { g.sky.time = 0.34; g.storesLedger(it); return g.last.some(o => o.label.startsWith('A DECK LAMP')); };
  sit(g); g.payBursar(); g.raise();
  g.pick = l => l.startsWith('A DECK LAMP');
  g.storesLedger(it);
  assert.equal(g.f.purse.drabs, 300 + PIECES[2].pays);
  g.pick = () => null;
  g.sky.day = 1; assert.equal(offered(), false);
  assert.ok(g.last.some(o => o.label.startsWith('HEAT FUNNELS')));
  g.sky.day = 2; assert.equal(offered(), true);
});

test('nothing takes him past midnight', () => {
  const g = world();
  g.sky.time = 0.95;
  assert.equal(g.spendHours(2), false);
  assert.equal(g.sky.time, 0.95);
});

test('the doors are where the plans have a town', () => {
  for (const D of Object.values(DOORS)) assert.ok(Math.hypot(...D.at) < 80);
  assert.equal(termOf(undefined), 0);
});
