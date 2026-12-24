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
   All of it is original. The tunes are the ones in `tunes.js`, grown up.
   ============================================================ */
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

/** The whole piece as bars: { secs, notes: [who, midi, start, length, loud, to],
    from: the first bar of its section }. */
export function compile(piece) {
  const bars = [], beats = piece.beats;
  for (const s of piece.form) {
    const chords = readChords(s.chords, beats), n = chords.length, from = s.dyn[0], to = s.dyn[1] ?? from;
    const first = bars.length, lines = s.parts.map(p => p.line ? readLine(p.line) : null), carried = s.parts.map(() => ({}));
    for (let b = 0; b < n; b++) {
      const easing = s.slow ? 1 + (s.slow - 1) * Math.max(0, (b - n + 4) / 3) : 1, beat = 60 / (piece.bpm * (s.tempo || 1) * easing), notes = [];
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

/* ---- Trebon ----
   The church bell; the tune on an oboe by itself; the cellos take it, with the
   violins over them; a hymn that climbs. Then for a few bars it is the dance it
   was meant to be, a long way off, and it stops where the dance stopped. */
const T_TUNE = 'E4:1.5 F#4:.5 G4 F#4 | E4 D4 E4:2 | G4:1.5 A4:.5 B4 A4 | G4 E4 F#4:2 | B4:1.5 C5:.5 B4 G4 | A4 F#4 A4:2 | E4:1.5 F#4:.5 G4 F#4 | E4 B3 E4:2';
const T_HARM = 'Em | Em:2 C:2 | G:3 D/F#:1 | Em:2 B:2 | G:2 Em:2 | D | C:2 G/B:1 B:1 | Em';
const trebon = {
  bpm: 60, beats: 4,
  form: [
    { chords: 'E5 | E5 | C/E | B5', dyn: [0.22, 0.34], parts: [
      { who: 'bell', line: 'E4:4 | r:4 | r:4 | r:4', v: 1.8 },
      { who: 'basses', play: 'bass', lo: 28 }, { who: 'celli', play: 'hold', n: 2, lo: 40, hi: 55 },
      { who: 'violas', line: 'r:4 | B3:4 | C4:4 | B3:2 A3:2' }, { who: 'horns', line: 'r:4 | r:4 | r:2 E3:2 | F#3:4', v: 0.8 }] },
    { chords: T_HARM, dyn: [0.36, 0.44], parts: [
      { who: 'oboe', line: T_TUNE, up: 12, v: 1.35 },
      { who: 'violas', play: 'hold', n: 2, lo: 52, hi: 66, v: 0.75 }, { who: 'celli', play: 'hold', n: 2, lo: 43, hi: 57, v: 0.75 }, { who: 'basses', play: 'bass', lo: 28, v: 0.8, in: 4 },
      { who: 'harp', line: 'r:4|r:4|r:4|r:4|G3 B3 E4 G4|F#3 A3 D4 F#4|r:4|E3 B3 E4 B4', v: 0.8 },
      { who: 'clarinet', line: 'r:4 | r:4 | r:4 | r:4 | D4:2 E4:2 | F#4:3 D4 | C4:2 B3 D#4 | B3:4', v: 0.9 }] },
    { chords: T_HARM, dyn: [0.44, 0.62], parts: [
      { who: ['celli', 'cello'], line: T_TUNE, v: 1.3 },
      { who: 'violins', line: 'B4:3 A4 | G4:2 E5:2 | D5:3 F#5 | E5:2 D#5:2 | D5:2 B4:2 | F#5:3 D5 | E5:2 D5 D#5 | E5:2 G5:2', v: 0.9 },
      { who: 'seconds', play: 'hold', n: 2, lo: 58, hi: 72, v: 0.7 }, { who: 'violas', play: 'hold', n: 2, lo: 50, hi: 64, v: 0.75 },
      { who: 'basses', play: 'bass', lo: 28 }, { who: 'harp', play: 'ripple', lo: 52, hi: 83, v: 0.55 },
      { who: 'horns', play: 'hold', n: 2, lo: 48, hi: 62, v: 0.6, in: 4 }] },
    { chords: 'C | G/B | Am | Em/G | F | C/E | Am:2 F#dim:2 | B7', dyn: [0.5, 0.95], slow: 0.88, parts: [
      { who: 'violins', line: 'G4:2 C5 D5 | B4:3 D5 | C5:2 E5 D5 | B4:4 | A4:2 C5 F5 | E5:3 G5 | A5:2 F#5:2 | F#5:2 D#5:2', up: 12, v: 0.95 },
      { who: 'seconds', line: 'G4:2 C5 D5 | B4:3 D5 | C5:2 E5 D5 | B4:4 | A4:2 C5 F5 | E5:3 G5 | A5:2 F#5:2 | F#5:2 D#5:2' },
      { who: 'horns', line: 'E4:2 C4:2 | D4:3 B3 | A3:2 C4:2 | B3:2 E4:2 | C4:2 A3:2 | C4:2 E4:2 | E4:2 C4:2 | B3:2 A3:2', v: 1 },
      { who: 'violas', play: 'hold', n: 3, lo: 50, hi: 67 }, { who: 'celli', line: 'C3:2 E3 G3 | B2:2 D3 G3 | A2:2 C3 E3 | G2:2 B2 E3 | F2:2 A2 C3 | E3:2 C3 G2 | A2:2 F#2:2 | B2:4' },
      { who: 'basses', play: 'bass', lo: 28 }, { who: 'flute', line: 'r:4|r:4|r:4|r:4|A4:2 C5 F5|E5:3 G5|A5:2 F#5:2|F#5:2 D#5:2', up: 12, v: 0.8 }, { who: 'oboe', line: 'r:4|r:4|r:4|r:4|A4:2 C5 F5|E5:3 G5|A5:2 F#5:2|F#5:2 D#5:2', v: 0.8 },
      { who: 'bassoon', play: 'bass', lo: 41, v: 0.7, in: 4 }, { who: 'trumpets', line: 'r:4|r:4|r:4|r:4|r:4|r:2 E4 G4|A4:2 F#4:2|B4:4', v: 0.75 },
      { who: 'timpani', line: 'r:4|r:4|r:4|r:4|r:4|r:4|A2:2 F#2:2|B2:.5 B2:.5 B2:.5 B2:.5 B2:.5 B2:.5 B2:.5 B2:.5', v: 0.7 }] },
    { chords: 'Em | Em:2 C:2 | G:3 D/F#:1 | Em:2 B:2 | C | Am/C | B7 | E5', dyn: [0.95, 0.24], parts: [
      { who: 'violins', line: 'E4:1.5 F#4:.5 G4 F#4 | E4 D4 E4:2 | G4:1.5 A4:.5 B4 A4 | G4 E4 F#4:2 | G4:3 E4 | E4:2 C4:2 | D#4:4 | E4:4', up: 24, out: 6 },
      { who: 'seconds', line: 'E4:1.5 F#4:.5 G4 F#4 | E4 D4 E4:2 | G4:1.5 A4:.5 B4 A4 | G4 E4 F#4:2 | G4:3 E4 | E4:2 C4:2 | D#4:4 | E4:4', up: 12 },
      { who: 'violas', play: 'hold', n: 3, lo: 50, hi: 67 }, { who: 'celli', line: 'E3:2 G3 B3 | E3:2 C3:2 | G2:2 B2 D3 | E3:2 B2:2 | C3:4 | C3:2 A2:2 | B2:4 | E2:4' }, { who: 'basses', play: 'bass', lo: 28 },
      { who: 'horns', line: 'B3:2 E4:2 | B3:2 C4:2 | D4:3 A3 | B3:4 | E4:4 | C4:2 E4:2 | r:4 | r:4' }, { who: 'trumpets', line: 'B4:4 | r:4 | D5:3 A4 | B4:4', v: 0.6 },
      { who: 'flute', line: 'r:4|r:4|r:4|r:4|r:2 G5 E5|C5:4|r:4|r:4' }, { who: 'timpani', line: 'E2:4|r:4|G2:4|B2:4|r:4|r:4|r:4|r:4', v: 0.9 },
      { who: 'harp', line: 'r:4|r:4|r:4|r:4|r:4|r:4|r:4|E3 B3 E4 B4', v: 1.2 }] },
    { chords: 'G | G | G:3 D:1 | G:2 D:2 | G | D7 | G', dyn: [0.26, 0.46], tempo: 2.1, parts: [
      { who: ['flute', 'clarinet'], line: 'G4:1.5 A4:.5 B4 A4 | G4 D4 G4:2 | B4:1.5 C5:.5 D5 C5 | B4 G4 A4:2 | D5:1.5 E5:.5 D5 B4 | C5 A4 C5:2 | B4.', up: 12, v: 1.1 },
      { who: 'pizz', play: 'step', lo: 43, v: 1, out: 6 }, { who: 'seconds', line: 'D5:4|B4:4|D5:4|D5:2 F#5:2|G5:4|F#5:4', v: 0.6 }, { who: 'triangle', line: 'C7 r r r|r r C7 r|C7 r r r|r r C7 r|C7 r r r|C7 r r r' }] },
    // it stops, and there is nobody there
    { chords: 'E5 | E5', dyn: [0.2, 0.26], parts: [{ who: 'bell', line: 'r:2 E4:2 | r:4', v: 2 }, { who: 'basses', line: 'r:4 | E1:4' }, { who: 'celli', line: 'r:4 | E2:4' }] },
    { chords: 'Em | Em:2 C:2 | G:3 D/F#:1 | Em:2 B:2 | Am/C | E5 | E5', dyn: [0.34, 0.2], slow: 0.8, parts: [
      { who: 'cello', line: 'E3:1.5 F#3:.5 G3 F#3 | E3 D3 E3:2 | G3:1.5 A3:.5 B3 A3 | G3 E3 F#3:2 | E3:4 | E3 B2 r:2 | r:4', v: 1.5 },
      { who: 'violas', play: 'hold', n: 2, lo: 52, hi: 64, v: 0.8 }, { who: 'basses', play: 'bass', lo: 28, v: 0.9 },
      { who: 'violins', line: 'r:4|r:4|r:4|r:4|A5:4|B5:4|B5:4', v: 0.7 }, { who: 'bell', line: 'r:4|r:4|r:4|r:4|r:4|r:4|E4:4', v: 1.8 }] },
  ],
};

/* ---- Imre ----
   A waltz for a city with a stage in it. A clarinet has the tune, then the
   strings; the cellos have another of their own; then everybody. */
const I_TUNE = 'G4 B4 D5 | E5:2 D5 | C5 B4 A4 | B4:3 | A4 C5 E5 | D5:2 B4 | A4 B4:.5 A4:.5 F#4 | G4:3 | G5:2 F#5 | E5 D5 B4 | C5:2 E5 | D5:3 | E5 C5 A4 | B4 G4 E4 | F#4 A4 C5 | B4 G4:2';
const I_HARM = 'G | C | D7 | Em | Am | G/B | D7 | G | Em | G/D | Am/C | D7 | Am | Em | D7 | G';
const I_UNDER = 'D4:2 B3 | G3:2 C4 | A3:2 F#3 | G3:2 B3 | C4:2 A3 | B3:2 G3 | C4:2 A3 | B3:3 | E4:2 B3 | B3:2 D4 | A3:2 C4 | F#3 A3 D4 | C4:2 E4 | B3:2 G3 | A3:2 C4 | B3:3';
const I_SECOND = 'E4:2 D4 | D4:2 B3 | C4:2 E4 | B3:3 | A3 C4 F4 | E4:2 C4 | D4 E4 F#4 | G4:3 | E4:2 G4 | D4:2 G4 | C4:2 E4 | D#4:2 F#4 | E4:2 G4 | C#4 E4 G4 | F#4:3 | D4 F#4 A4';
const RUNS = 'r:3 | r:3 | r:3 | r G5:.5 B5:.5 D6 | r:3 | r:3 | r:3 | r D5:.5 G5:.5 B5 | r:3 | r:3 | r:3 | r F#5:.5 A5:.5 D6 | r:3 | r:3 | r:3 | r D6:.5 B5:.5 G5';
const PING = 'C7 r r | r:3 | C7 r r | r:3', ping = n => Array(n / 4).fill(PING).join('|');
const pluck = [{ who: 'pizz', play: 'one', lo: 38, v: 1.15 }, { who: 'pizz', play: 'twothree', lo: 55, hi: 72, v: 0.75 }];
const imre = {
  bpm: 144, beats: 3,
  form: [
    { chords: 'G | C/G | G | D7', dyn: [0.48, 0.52], parts: [...pluck, { who: 'harp', play: 'ripple', lo: 55, hi: 86, v: 0.8 }, { who: 'flute', line: 'r:3 | r:3 | r D5 G5 | A5:3', v: 0.9 }, { who: 'triangle', line: PING }] },
    { chords: I_HARM, dyn: [0.42, 0.52], parts: [...pluck,
      { who: 'clarinet', line: I_TUNE, v: 1.3 }, { who: 'oboe', line: Array(8).fill('r:3').join('|') + '|' + I_TUNE.split('|').slice(8).join('|'), v: 1 }, { who: 'flute', line: RUNS },
      { who: 'violas', play: 'hold', n: 2, lo: 55, hi: 69, v: 0.55, in: 8 }, { who: 'horns', play: 'hold', n: 2, lo: 50, hi: 64, v: 0.55, in: 8 }] },
    { chords: I_HARM, dyn: [0.56, 0.74], parts: [
      { who: 'violins', line: I_TUNE, up: 12, v: 1.05 }, { who: 'seconds', line: I_TUNE, v: 0.95 }, { who: 'celli', line: I_UNDER, v: 1 }, { who: 'horns', line: I_UNDER, v: 0.7 },
      { who: 'violas', play: 'twothree', lo: 55, hi: 71, v: 0.8 }, { who: 'pizz', play: 'one', lo: 38 }, { who: 'basses', play: 'one', lo: 28, v: 1.1 },
      { who: 'harp', play: 'ripple', lo: 55, hi: 86, v: 0.7 }, { who: ['flute', 'celesta'], line: RUNS, up: 0, v: 1 }, { who: 'triangle', line: ping(16) }] },
    { chords: 'C | G/B | Am | Em/G | F | C/E | D7 | G | C | G/B | Am | B7 | Em | A7 | D | D7', dyn: [0.46, 0.86], tempo: 0.9, slow: 0.9, parts: [
      { who: 'celli', line: I_SECOND, v: 1.6 }, { who: 'bassoon', line: I_SECOND, v: 0.7 },
      { who: 'violas', play: 'hold', n: 2, lo: 55, hi: 69, v: 0.7 }, { who: 'seconds', play: 'hold', n: 2, lo: 64, hi: 79, v: 0.6 }, { who: 'basses', play: 'bass', lo: 28, v: 0.9 },
      { who: 'harp', play: 'ripple', lo: 48, hi: 84, v: 0.8 }, { who: 'clarinet', line: 'r:3|r:3|r:3|r B4:.5 E5:.5 G5|r:3|r:3|r:3|r B4:.5 D5:.5 G5', v: 0.9 },
      { who: 'violins', line: 'r:3|r:3|r:3|r:3|r:3|r:3|r:3|r:3| G5:3 | B5:3 | A5:2 C6 | B5:3 | B5:2 G5 | A5:2 G5 | F#5 A5 D6 | C6:3', v: 0.95 },
      { who: 'flute', line: 'r:3|r:3|r:3|r:3|r:3|r:3|r:3|r:3| G5:3 | B5:3 | A5:2 C6 | B5:3 | B5:2 G5 | A5:2 G5 | F#5 A5 D6 | C6:3', v: 0.7 },
      { who: 'horns', play: 'hold', n: 3, lo: 50, hi: 67, v: 0.75, in: 8 }, { who: 'timpani', line: 'r:3|r:3|r:3|r:3|r:3|r:3|r:3|r:3|r:3|r:3|r:3|r:3|r:3|r:3|D3 r D3|D3:.5 D3:.5 D3:.5 D3:.5 D3:.5 D3:.5', v: 0.65 }] },
    { chords: I_HARM, dyn: [0.88, 0.96], parts: [
      { who: 'violins', line: I_TUNE, up: 12, v: 1.1 }, { who: 'seconds', line: I_TUNE, v: 1 }, { who: ['flute', 'oboe'], line: I_TUNE, up: 12, v: 0.8 },
      { who: ['horns', 'celli'], line: I_UNDER, v: 1 }, { who: 'violas', play: 'twothree', lo: 55, hi: 71, v: 0.9 }, { who: 'trumpets', play: 'twothree', n: 2, lo: 62, hi: 76, v: 0.5 },
      { who: ['basses', 'pizz'], play: 'one', lo: 31, v: 1 }, { who: 'bassoon', play: 'one', lo: 43, v: 0.8 }, { who: 'harp', play: 'ripple', lo: 55, hi: 91, v: 0.8 },
      { who: 'timpani', line: 'G2 r r|r:3|D3 r r|r:3|A2 r r|r:3|D3 r r|G2 r r|r:3|D3 r r|A2 r r|D3 D3 D3|A2 r r|r:3|D3 r D3|G2 r r', v: 0.8 }, { who: 'triangle', line: ping(16), v: 1 }] },
    { chords: 'G | Cm/G | G | Cm/G | G/D | D7 | G | G | G | C/G | G | D7/G', dyn: [0.8, 0.3], parts: [
      { who: 'violins', line: 'D5:3 | Eb5:2 C5 | D5:3 | Eb5:2 C5 | B4 D5 G5 | A5 F#5 D5 | G5:3 | r:3', up: 12 }, { who: 'seconds', line: 'B4:3 | C5:2 G4 | B4:3 | C5:2 G4 | G4 B4 D5 | C5:3 | B4:3 | r:3' },
      { who: 'horns', play: 'hold', n: 3, lo: 50, hi: 67, out: 7, v: 0.8 }, { who: 'celli', play: 'bass', lo: 43, out: 7 }, { who: 'basses', play: 'bass', lo: 31, out: 7 },
      { who: 'violas', play: 'hold', n: 2, lo: 55, hi: 67, out: 7 }, { who: 'timpani', line: 'G2 r r|r:3|G2 r r|r:3|D3 r r|D3 D3 D3|G2 r r', v: 0.8 },
      { who: 'harp', play: 'ripple', lo: 55, hi: 91 }, { who: 'pizz', play: 'twothree', lo: 55, hi: 72, in: 7 }, { who: 'pizz', play: 'one', lo: 43, in: 7 },
      { who: 'celesta', line: 'r:3|r:3|r:3|r:3|r:3|r:3|r:3|r G5:.5 B5:.5 D6|r:3|r E5:.5 G5:.5 C6|r:3|r F#5:.5 A5:.5 C6', v: 1.2 }] },
  ],
};
export const SCORES = { trebon, imre };
