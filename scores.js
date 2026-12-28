/* ============================================================
   SCORES — music written for the players in `orchestra.js`

   A piece is sections, and a section is a row of chords and the parts played
   over them. A part either has a `line`, written out, or a way of playing the
   chords (`WAYS`), which finds its own notes and moves each voice as little
   as it can.

     line    'E4:1.5 F#4:.5 G4 | r:3'   a note and its beats, bars between |
             a dot after it is a short one
     chords  'Em:2 C:2 | G/B'           beats if there is more than one
     dyn     how loud it begins and ends, 0 to 1
     tempo   against the piece's own; `slow` is what the last bars come down to
   The pieces themselves are in `pieces.js`. All of them are original.
   ============================================================ */
import * as PIECES from './pieces.js';

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const KINDS = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], dim: [0, 3, 6], sus: [0, 5, 7], 5: [0, 7] };
const pcOf = s => (PC[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' ? 11 : 0)) % 12;
export const midiOf = s => { const [, n, a, o] = /^([A-G])([#b]?)(\d)$/.exec(s); return PC[n] + (a === '#' ? 1 : a === 'b' ? -1 : 0) + 12 * (+o + 1); };

export function readChords(text, beats) {
  return text.split('|').map(bar => {
    let at = 0; const said = bar.trim().split(/\s+/);
    return said.map(c => {
      const [name, len] = c.split(':'), [, root, kind, low] = /^([A-G][#b]?)(m7|maj7|dim|sus|m|7|5|)(?:\/([A-G][#b]?))?$/.exec(name);
      const r = pcOf(root), q = { at, len: len ? +len : beats / said.length, tones: KINDS[kind].map(i => (r + i) % 12), bass: low ? pcOf(low) : r };
      at += q.len; return q;
    });
  });
}
export function readLine(text) {
  return text.split('|').map(bar => {
    let at = 0; const out = [];
    for (const w of bar.trim().split(/\s+/)) {
      const [, n, dot, len] = /^([A-G][#b]?\d|r)(\.?)(?::([\d.]+))?$/.exec(w), beats = len ? +len : 1;
      if (n !== 'r') out.push({ at, len: beats, m: midiOf(n), short: !!dot });
      at += beats;
    }
    out.beats = at;
    return out;
  });
}

/* Each way is given the chords of a bar and says what is played. `v` is
   the voicing it carries from bar to bar. */
const lowest = (pc, from) => from + ((pc - from) % 12 + 12) % 12;
function voice(tones, n, lo, hi, was) {
  const all = []; for (let m = lo; m <= hi; m++) if (tones.includes(m % 12)) all.push(m);
  let best = null, cost = Infinity;
  const pick = (from, got) => {
    if (got.length === n) {
      const has = new Set(got.map(m => m % 12));
      let c = 0;
      for (let i = 0; i < Math.min(tones.length, 4); i++) if (!has.has(tones[i])) c += i === 2 ? 3 : 9;      // the fifth is missed least
      for (let i = 1; i < n; i++) { const d = got[i] - got[i - 1]; if (d < 3) c += 4; if (d > 9) c += d - 9; }
      if (was) got.forEach((m, i) => { c += Math.abs(m - was[i]) * 0.9; }); else c += Math.abs(got[0] - lo - 3) * 0.3;
      if (c < cost) { cost = c; best = got.slice(); }
      return;
    }
    for (let i = from; i < all.length; i++) { got.push(all[i]); pick(i + 1, got); got.pop(); }
  };
  pick(0, []);
  return best;
}
const WAYS = {
  // held under everything, one chord to the next
  hold: (bar, p, s) => bar.flatMap(q => (s.v = voice(q.tones, p.n || 3, p.lo, p.hi, s.v)).map(m => ({ at: q.at, len: q.len, m }))),
  bass: (bar, p) => bar.map(q => ({ at: q.at, len: q.len, m: lowest(q.bass, p.lo) })),
  // held, but with the bow going to and fro: every half beat
  pulse: (bar, p, s, beats) => Array.from({ length: beats * 2 }, (_, i) => { const q = bar.filter(q => q.at <= i / 2).pop(); if (!i || q.at === i / 2) s.v = voice(q.tones, p.n || 2, p.lo, p.hi, s.v); return s.v.map(m => ({ at: i / 2, len: 0.5, m, k: i % 2 ? 0.72 : i ? 0.85 : 1 })); }).flat(),
  // the first beat, and the other two
  one: (bar, p) => [{ at: 0, len: 1, m: lowest(bar[0].bass, p.lo), short: true }],
  twothree: (bar, p, s) => [1, 2].flatMap(b => { const q = bar.filter(q => q.at <= b).pop(); return (s.v = voice(q.tones, p.n || 3, p.lo, p.hi, s.v)).map(m => ({ at: b, len: 1, m, short: true, k: b === 2 ? 0.8 : 1 })); }),
  // up and down again, two to a beat
  ripple: (bar, p, s, beats) => Array.from({ length: beats * 2 }, (_, i) => {
    const q = bar.filter(q => q.at <= i / 2).pop(), all = []; for (let m = lowest(q.tones[0], p.lo); m <= p.hi; m++) if (q.tones.includes(m % 12)) all.push(m);
    const span = beats * 2 - 2, j = i <= span / 2 + 1 ? i : span + 2 - i;
    return { at: i / 2, len: 0.5, m: all[Math.min(all.length - 1, j)], k: i % 2 ? 0.75 : 1 };
  }),
  // the bass on the strong beats and the chord on the weak
  step: (bar, p, s, beats) => Array.from({ length: beats }, (_, b) => {
    const q = bar.filter(q => q.at <= b).pop();
    if (b % 2 === 0) return [{ at: b, len: 1, m: lowest(b ? q.tones[2] ?? q.bass : q.bass, p.lo), short: true }];
    return (s.v = voice(q.tones, 3, p.lo + 10, p.lo + 27, s.v)).map(m => ({ at: b, len: 1, m, short: true, k: 0.7 }));
  }).flat(),
};

/* It is played while he does something else, so nobody gets very loud. The swells
   written in a piece are kept, at under half their size, and the last bars slow
   down by half as much as they say: it is about to begin again. */
const under = d => 0.44 + (d - 0.5) * 0.4;

/** The whole piece as bars: { secs, notes: [who, midi, start, length, loud, to],
    from: the first bar of its section }. */
export function compile(piece) {
  const bars = [], beats = piece.beats;
  for (const s of piece.form) {
    const chords = readChords(s.chords, beats), n = chords.length, from = under(s.dyn[0]), to = under(s.dyn[1] ?? s.dyn[0]), slow = s === piece.form.at(-1) && s.slow ? (1 + s.slow) / 2 : s.slow;
    const first = bars.length, lines = s.parts.map(p => p.line ? readLine(p.line) : null), carried = s.parts.map(() => ({}));
    for (let b = 0; b < n; b++) {
      const easing = slow ? 1 + (slow - 1) * Math.max(0, (b - n + 4) / 3) : 1, beat = 60 / (piece.bpm * (s.tempo || 1) * easing), notes = [];
      const loud = x => from + (to - from) * (b + x / beats) / n;
      s.parts.forEach((p, i) => {
        if (b < (p.in || 0) || b >= (p.out || n)) return;
        const got = lines[i] ? lines[i][b] || [] : WAYS[p.play](chords[b], p, carried[i], beats);
        for (const q of got) {
          // a downbeat is leant on a little, and a held note is let run into the next
          const k = (p.v || 1) * (q.k || 1) * (q.at === 0 ? 1.06 : 1), len = q.len * beat;
          const cap = v => Math.max(0.05, Math.min(1, v * k));
          for (const who of [].concat(p.who)) notes.push([who, q.m + (p.up || 0), q.at * beat, q.short ? Math.min(len * 0.55, 0.3) : len * 1.02, cap(loud(q.at)), cap(loud(q.at + q.len))]);
        }
      });
      bars.push({ secs: beat * beats, notes, from: first });
    }
  }
  return bars;
}

/** Every piece there is, by the name of its mood. */
export const SCORES = { ...PIECES };

/** What is played out of doors in each of `TOWNS`, by its name. */
export const TOWN_MUSIC = {
  TARBEAN: 'tarbean', ATUR: 'atur', SEVEREN: 'severen', NEWARRE: 'newarre', IMRE: 'imre', TREBON: 'trebon',
  'THE UNIVERSITY': 'university', HAVEN: 'haven', LEVINSHIR: 'newarre', HAERT: 'field',
};
