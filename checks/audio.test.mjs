/* The score, played to nobody: a stand-in for Web Audio that refuses what a
   browser would refuse. It cannot say how anything sounds. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROOMS } from '../warren.js';
import { TOWNS } from '../world.js';
import { SCORES, TOWN_MUSIC, compile, readLine, readChords } from '../scores.js';
import { PLAYERS, drawSample, rootOf } from '../orchestra.js';
import { Score, MOOD_NAMES, UNDER_KINDS } from '../audio.js';

const ok = v => assert.ok(Number.isFinite(v), `not a number: ${v}`);
function listening() {
  const heard = [];
  const param = () => ({ value: 0,
    setValueAtTime(v, t) { ok(v); ok(t); this.first ??= v; }, setTargetAtTime(v, t, k) { ok(v); ok(t); ok(k); },
    exponentialRampToValueAtTime(v, t) { ok(t); assert.ok(v > 0, 'a ramp to nothing'); } });
  const node = more => ({ connect() {}, gain: param(), frequency: param(), detune: param(), Q: param(), ...more });
  const s = new Score();
  s.ctx = { currentTime: 0, sampleRate: 8000, createGain: () => node(), createBiquadFilter: () => node(),
    createBufferSource: () => node({ start: ok, stop: ok }),
    createOscillator() { const o = node({ start(t) { ok(t); if (o.frequency.first) heard.push({ t, f: o.frequency.first }); }, stop: ok }); return o; } };
  s.musicBus = s.sfxBus = node(); s.nextBar = 0;
  s.orch = { ready: true, want() {}, playIn() {}, work: () => true, trim() {}, play(who, midi, t, dur, loud, to) { [midi, t, dur, loud, to].forEach(ok); heard.push({ t, f: 440 * 2 ** ((midi - 69) / 12) }); } };
  return { s, heard };
}

test('every mood can be played through', () => {
  for (const mood of MOOD_NAMES) {
    const { s, heard } = listening();
    s.setMood(mood);
    for (let i = 0; i < 48; i++) s._nextBar();
    assert.equal(heard.length > 0, mood !== 'quiet', mood);
  }
});

test('every room of the Underthing has its own way of playing the tune', () => {
  for (const r of Object.values(ROOMS)) assert.ok(UNDER_KINDS.includes(r.kind), r.kind + ' has no music');
  for (const kind of UNDER_KINDS) {
    const { s, heard } = listening();
    s.setPlace(kind, 1); s.setMood('under');
    for (let i = 0; i < 40; i++) s._nextBar();
    assert.ok(Math.abs(s.nextBar - 40 * 3 * 60 / 63) < 1e-6);
    for (const h of heard) assert.ok(h.f > 60 && h.f < 5500, `${kind}: ${h.f} Hz`);
    assert.ok(heard.length / s.nextBar < 25, `${kind}: ${(heard.length / s.nextBar).toFixed(1)} voices a second`);
  }
});

test('the tune comes home in Mantle and nowhere else', () => {
  const D4 = 440 * 2 ** (-7 / 12);
  for (const kind of UNDER_KINDS.filter(k => k !== 'machines')) {
    const { s, heard } = listening();
    s.setPlace(kind, 1); s.setMood('under'); s.bar = 15; s._nextBar();
    // what she hums in the last bar
    assert.equal(heard.some(h => Math.abs(h.f - D4) < 0.1 && Math.abs(h.t - 0.05) < 1e-9), kind === 'home', kind);
  }
});

test('every town has music, and starts it from the first bar', () => {
  for (const t of TOWNS) assert.ok(MOOD_NAMES.includes(TOWN_MUSIC[t.name]), t.name);
  const { s } = listening();
  s.setMood('field'); for (let i = 0; i < 6; i++) s._nextBar();
  s.setMood('imre'); s._nextBar();
  assert.equal(s.mood, 'imre'); assert.equal(s.bar, 1);
});

test('a score wanted at once waits for its players, and loses none of its beginning', () => {
  const { s, heard } = listening();
  s.setMood('field'); s._nextBar(); s.orch.ready = false; s.orch.work = () => false; s._drawing = true;
  s.setMood('archives', true); heard.length = 0; s._nextBar(); s._nextBar(); s._nextBar();
  assert.equal(heard.length, 0);
  s.orch.ready = true; s._nextBar(); s._nextBar();
  assert.equal(s.mood, 'archives'); assert.equal(s.bar, 1); assert.ok(heard.length > 0);
});

test('every score begins again when it is over', () => {
  for (const k of Object.keys(SCORES)) {
    const n = compile(SCORES[k]).length, { s, heard } = listening();
    s.setMood(k, true);
    for (let i = 0; i < n; i++) s._nextBar();
    heard.length = 0;
    for (let i = 0; i < 4; i++) s._nextBar();
    assert.equal(s.mood, k); assert.ok(heard.length > 0, k + ' stops');
  }
});

test('every part of every score adds up, and is in reach of whoever plays it', () => {
  const REACH = { violins: [55, 100], seconds: [55, 91], violas: [48, 84], celli: [36, 76], cello: [36, 76], basses: [28, 55], flute: [60, 96], oboe: [58, 91], clarinet: [50, 91], bassoon: [34, 70], horns: [41, 77], trumpets: [54, 82], fiddle: [55, 100], choir: [43, 69], choirO: [43, 69], cantor: [45, 67], cantorO: [45, 67], lute: [38, 84], timpani: [38, 57] };
  for (const [k, piece] of Object.entries(SCORES)) {
    piece.form.forEach((s, i) => {
      const chords = readChords(s.chords, piece.beats);
      chords.forEach((c, b) => assert.equal(c.at(-1).at + c.at(-1).len, piece.beats, `${k}, section ${i + 1}, chords of bar ${b + 1}`));
      for (const p of s.parts) if (p.line) {
        const line = readLine(p.line);
        assert.ok(line.length <= chords.length, `${k}, section ${i + 1}: ${p.who} plays on`);
        line.forEach((b, n) => assert.ok(b.beats === piece.beats || n === line.length - 1 && b.beats < piece.beats, `${k}, section ${i + 1}, ${p.who}, bar ${n + 1}: ${b.beats}`));
      }
    });
    for (const [n, b] of compile(piece).entries()) for (const [who, midi, at, len, loud] of b.notes) {
      assert.ok(PLAYERS[who], who);
      const [lo, hi] = REACH[who] || [20, 110];
      assert.ok(midi >= lo && midi <= hi, `${k}, bar ${n + 1}: ${who} cannot play ${midi}`);
      assert.ok(at >= 0 && at < b.secs && len > 0 && loud > 0 && loud <= 1);
    }
  }
});

test('every player makes a sound, and it is in tune', () => {
  for (const [who, p] of Object.entries(PLAYERS)) {
    const root = rootOf({ violins: 72, seconds: 69, flute: 78, oboe: 75, celesta: 84, fiddle: 72, triangle: 96, bell: 64 }[who] || 51), job = drawSample(who, root, 1.2);
    let r; do r = job.next(); while (!r.done);
    const x = r.value[0]; let sum = 0;
    for (const v of x) { assert.ok(Number.isFinite(v)); sum += v * v; }
    assert.ok(sum > 1, who);
    if (p.modes) continue;
    // where the wave best falls on itself again, near where it ought to
    const rate = 24000, T = rate / (440 * 2 ** ((root - 69) / 12)), n = 24, from = 6000, fit = L => { let c = 0; const a = Math.floor(L), q = L - a; for (let i = from; i < from + 4000; i++) c += x[i] * (x[i + a] * (1 - q) + x[i + a + 1] * q); return c; };
    let best = 0, top = -Infinity;
    for (let c = -40; c <= 40; c++) { const v = fit(T * n * 2 ** (-c / 1200)); if (v > top) { top = v; best = c; } }
    assert.ok(Math.abs(best) <= 14, `${who} is ${best} cents out`);
  }
});
