/* ============================================================
   PIECES — the music itself, one to a place

   Written in the notation `scores.js` reads. The first thing said about
   each is what it is trying to be; the sections follow in order. All of it
   is original.
   ============================================================ */
/** Wait so many bars, and then this. */
const after = (n, line, beats = 4) => `r:${beats} | `.repeat(n) + line;
const again = (n, bar) => Array(n).fill(bar).join(' | ');

/* ---- Trebon ----
   A mining town at harvest: a fiddle has a dance, the band takes it up, and it
   goes round until everyone has had it. Under the middle of it the basses stay
   on a low E while the oboe plays, the bell goes once, and nobody remarks on it. */
const T_TUNE = 'G4:1.5 A4:.5 B4 D5 | C5 B4 A4:2 | B4:1.5 C5:.5 D5 E5 | D5:3 B4 | E5:1.5 D5:.5 C5 E5 | D5 B4 G4:2 | A4 B4:.5 A4:.5 F#4 D4 | G4:3 r';
const T_HARM = 'G | C:2 D:2 | G | G:2 Em:2 | C | G/B | Am:2 D:2 | G';
const T_UNDER = 'D4:2 G4:2 | E4:2 F#4:2 | G4:2 F#4 E4 | D4:3 G4 | G4:2 E4 G4 | G4:2 D4:2 | E4:2 C4:2 | B3:4';
const T_TURN = 'E5:1.5 D5:.5 B4 G4 | A4 B4 E4:2 | G4:1.5 A4:.5 B4 D5 | A4:3 B4 | C5:1.5 D5:.5 E5 C5 | B4 G4 D5:2 | C5 B4:.5 A4:.5 G4 F#4 | A4:4';
const T_SHADE = 'Em | Em | G | D | C | G/B | Am:2 D:2 | D7';
const T_SONG = 'G3:3 A3 | B3:2 D4:2 | C4:3 B3 | A3:4 | B3:3 C4 | D4:2 G4:2 | E4:2 D4 C4 | D4:4';
const TABOR = 'D3 D3:.5 D3:.5 D3 D3', tabor = (n, v) => ({ who: 'tabor', line: again(n, TABOR), v });
export const trebon = {
  bpm: 104, beats: 4,
  form: [
    { chords: 'G5 | G5 | C/G | D/G', dyn: [0.4, 0.5], parts: [
      { who: 'pizz', play: 'step', lo: 43 }, tabor(4, 0.7), { who: 'violas', play: 'hold', n: 2, lo: 50, hi: 64, v: 0.7 },
      { who: 'clarinet', line: 'r:4 | r:4 | r:2 G4 E4 | F#4:2 A4:2', v: 1 }] },
    { chords: T_HARM, dyn: [0.48, 0.54], parts: [
      { who: 'fiddle', line: T_TUNE, up: 12, v: 1.2 }, { who: 'pizz', play: 'step', lo: 43 }, tabor(8, 0.65),
      { who: 'violas', play: 'hold', n: 2, lo: 50, hi: 64, v: 0.7 }, { who: 'clarinet', line: T_UNDER, v: 0.8, in: 4 }] },
    { chords: T_HARM, dyn: [0.6, 0.7], parts: [
      { who: 'violins', line: T_TUNE, up: 12, v: 1 }, { who: 'flute', line: T_TUNE, up: 12, v: 0.8 }, { who: 'seconds', line: T_UNDER, up: 12, v: 0.8 },
      { who: ['horns', 'clarinet'], line: T_UNDER, v: 0.75 }, { who: 'violas', play: 'pulse', n: 2, lo: 52, hi: 67, v: 0.8 },
      { who: 'celli', play: 'bass', lo: 40, v: 0.85 }, { who: 'pizz', play: 'step', lo: 43 }, { who: 'basses', play: 'bass', lo: 28, v: 0.8 }, tabor(8, 0.8), { who: 'triangle', line: again(8, 'r C7 r C7') }] },
    { chords: T_SHADE, dyn: [0.42, 0.5], parts: [
      { who: 'oboe', line: T_TURN, v: 1.3 }, { who: 'violas', play: 'pulse', n: 2, lo: 50, hi: 65, v: 0.75 }, { who: 'celli', play: 'hold', n: 2, lo: 43, hi: 57, v: 0.7 },
      { who: 'basses', line: 'E2:4 | E2:4 | E2:4 | D2:4 | C2:4 | B1:4 | A1:2 D2:2 | D2:4', v: 0.9 }, { who: 'bell', line: 'E4:4', v: 0.9 },
      { who: 'harp', line: 'E3 B3 E4 B4 | r:4 | G3 D4 G4 B4 | F#3 A3 D4 A4 | C3 G3 C4 E4 | B2 G3 D4 G4 | r:4 | D3 A3 D4 F#4', v: 0.9 },
      { who: 'clarinet', line: after(4, 'G4:4 | G4:2 B4:2 | E4:2 D4:2 | F#4:4'), v: 0.75 }] },
    { chords: 'G | G/B | C | D | G/B | Em | C:2 Am:2 | D7', dyn: [0.5, 0.8], parts: [
      { who: ['celli', 'cello'], line: T_SONG, v: 1.55 }, { who: 'horns', line: T_SONG, v: 0.85, in: 4 },
      { who: 'violins', line: 'B5:4 | G5:2 B5:2 | E5:2 G5:2 | F#5:2 A5:2 | G5:3 A5 | B5:2 E6:2 | C6:2 B5 A5 | F#5 A5 C6 D6', v: 0.65 },
      { who: 'seconds', play: 'hold', n: 2, lo: 60, hi: 76, v: 0.7 }, { who: 'violas', play: 'pulse', n: 2, lo: 54, hi: 69, v: 0.75 }, { who: 'basses', play: 'bass', lo: 28 },
      { who: 'harp', play: 'ripple', lo: 48, hi: 83, v: 0.7 }, { who: 'flute', line: after(6, 'r:2 B5:.5 C6:.5 A5 | F#5:.5 G5:.5 A5:.5 B5:.5 C6 D6'), v: 0.9 },
      { who: 'timpani', line: after(6, 'r:2 A2 A2 | ' + 'D3:.5 '.repeat(8).trim()), v: 0.7 }] },
    { chords: T_HARM, dyn: [0.86, 0.94], parts: [
      { who: 'violins', line: T_TUNE, up: 12, v: 1.1 }, { who: ['flute', 'oboe'], line: T_TUNE, up: 12, v: 0.8 }, { who: ['seconds', 'horns'], line: T_UNDER, v: 0.95 },
      { who: 'trumpets', line: 'D5:2 B4:2 | G4:2 A4:2 | D5:4 | D5:2 B4:2 | C5:4 | D5:4 | C5:2 A4:2 | B4:4', v: 0.5 }, { who: 'clarinet', line: T_UNDER, up: 12, v: 0.7 },
      { who: 'violas', play: 'pulse', n: 3, lo: 52, hi: 69, v: 0.75 }, { who: 'celli', play: 'bass', lo: 40 }, { who: 'bassoon', play: 'bass', lo: 41, v: 0.8 }, { who: 'pizz', play: 'step', lo: 43 }, { who: 'basses', play: 'bass', lo: 28 },
      tabor(8, 1), { who: 'timpani', line: 'G2:2 D3:2 | C3:2 D3:2 | G2:2 D3:2 | G2:4 | C3:2 G2:2 | B2:4 | A2:2 D3:2 | G2 D3 G2 r', v: 0.7 }, { who: 'triangle', line: again(8, 'r C7 r C7') }] },
    { chords: T_SHADE.replace('D7', 'D'), dyn: [0.8, 0.5], parts: [
      { who: 'violins', line: T_TURN, up: 12, v: 1 }, { who: 'fiddle', line: T_TURN, v: 0.8 }, { who: 'seconds', play: 'hold', n: 2, lo: 60, hi: 75, v: 0.7 }, { who: 'violas', play: 'pulse', n: 2, lo: 52, hi: 67, v: 0.8 },
      { who: 'celli', play: 'bass', lo: 40, v: 0.9 }, { who: 'basses', play: 'bass', lo: 28 }, { who: 'horns', play: 'hold', n: 2, lo: 50, hi: 64, v: 0.8, out: 6 }, { who: 'pizz', play: 'step', lo: 43 }, tabor(8, 0.8) ] },
    { chords: T_HARM, dyn: [0.52, 0.4], parts: [
      { who: 'clarinet', line: T_TUNE, v: 1.2 }, { who: 'fiddle', line: after(4, 'G5:2 E5 G5 | G5:2 D5:2 | E5:2 C5:2 | B4:4'), v: 0.8 }, { who: 'pizz', play: 'step', lo: 43 }, tabor(8, 0.55),
      { who: 'violas', play: 'hold', n: 2, lo: 50, hi: 64, v: 0.7 }, { who: 'celli', play: 'bass', lo: 40, v: 0.7 }] },
  ],
};

/* ---- The Mauthen farm ----
   Very little, and most of it low. Then the tune they are dancing to in the
   town, small and a long way off; it stops in the seventh bar, where the
   dancing stopped, and what comes after is one cello. */
const M_TUNE = 'E4:1.5 F#4:.5 G4 F#4 | E4 D4 E4:2 | G4:1.5 A4:.5 B4 A4 | G4 E4 F#4:2';
export const mauthen = {
  bpm: 58, beats: 4,
  form: [
    { chords: 'E5 | E5 | C/E | E5', dyn: [0.36, 0.51], parts: [
      { who: 'basses', play: 'bass', lo: 28 }, { who: 'violas', line: 'r:4 | B3:4 | C4:4 | B3:4', v: 0.9 }, { who: 'harp', line: 'r:4 | r:2 E4 B4 | r:4 | r:2 E4 G4', v: 1.1 }] },
    { chords: 'Em | Em:2 C:2 | G:3 D/F#:1 | Em:2 B:2 | Am/C | Em/B | B | E5', dyn: [0.54, 0.66], parts: [
      { who: 'oboe', line: M_TUNE + ' | E4:3 C4 | B3:4 | r:4 | r:4', up: 12, v: 1.25 }, { who: 'violas', play: 'hold', n: 2, lo: 50, hi: 64, v: 0.7, in: 2 }, { who: 'basses', play: 'bass', lo: 28, v: 0.8 },
      { who: 'celli', line: after(4, 'E3:4 | G3:2 E3:2 | F#3:2 D#3:2 | E3:4'), v: 0.8 }] },
    { chords: T_HARM.split(' | ').slice(0, 7).join(' | '), dyn: [0.42, 0.66], tempo: 1.79, parts: [
      { who: 'fiddle', line: T_TUNE.split(' | ').slice(0, 6).join(' | ') + ' | A4 B4:.5 A4:.5 F#4. r', up: 12, v: 0.95 }, { who: 'flute', line: after(4, 'E5:1.5 D5:.5 C5 E5 | D5 B4 G4:2 | A4 B4:.5 A4:.5 F#4. r'), up: 12, v: 0.6 },
      { who: 'pizz', play: 'step', lo: 43, v: 0.9, out: 6 }, { who: 'tabor', line: again(6, TABOR) + ' | D3', v: 0.6 }] },
    // it stops, and there is nobody there
    { chords: 'E5 | E5 | E5', dyn: [0.30, 0.42], parts: [{ who: 'basses', line: 'r:4 | r:2 E1:2 | E1:4' }, { who: 'violas', line: 'r:4 | r:4 | B3:4' }] },
    { chords: 'Em | Em:2 C:2 | G:3 D/F#:1 | Em:2 B:2 | Am/C | E5 | E5', dyn: [0.54, 0.33], slow: 0.82, parts: [
      { who: 'cello', line: M_TUNE + ' | E4:3 C4 | B3:4 | r:4', up: -12, v: 1.35 }, { who: 'violas', play: 'hold', n: 2, lo: 52, hi: 64, v: 0.7, in: 2 }, { who: 'basses', play: 'bass', lo: 28, v: 0.8 },
      { who: 'violins', line: after(4, 'A5:4 | B5:4 | B5:4'), v: 0.6 }] },
  ],
};

/* ---- The Archives ----
   A question asked quietly in a very large room, and more shelves behind it. It
   opens out once, in the middle, as the place does, and closes again. */
const A_TUNE = 'D4:3 F4 | E4:4 | D4:2 A4:2 | B4:4 | C5:2 B4 G4 | A4:4 | G4:2 F4 E4 | D4:4';
const A_HARM = 'Dm | Am/C | Dm | G/B | C:2 G/B:2 | Am | Em:2 Am:2 | Dm';
const A_WIDE = 'A4:2 D5:2 | C5:3 B4 | A4:2 F4 G4 | A4:4 | Bb4:2 D5:2 | C5:3 A4 | G4:2 E4 C#4 | D4:4';
const A_SKY = 'Dm | Am | F | Dm | Bb | F/A | Gm:2 A:2 | Dm';
export const archives = {
  bpm: 58, beats: 4,
  form: [
    { chords: 'D5 | D5 | Bb/D | D5', dyn: [0.28, 0.34], parts: [
      { who: 'basses', play: 'bass', lo: 28 }, { who: 'celli', play: 'hold', n: 2, lo: 45, hi: 58, v: 0.7 }, { who: 'celesta', line: 'r:4 | r:2 A5 D6 | r:4 | r D6 A5:2' }, { who: 'harp', line: 'D3 A3 D4:2 | r:4 | Bb2 F3 D4:2 | r:4', v: 1.1 }] },
    { chords: A_HARM, dyn: [0.36, 0.46], parts: [
      { who: 'clarinet', line: A_TUNE, v: 1.25 }, { who: 'violas', play: 'hold', n: 2, lo: 50, hi: 63, v: 0.7 }, { who: 'celli', play: 'bass', lo: 40, v: 0.75 }, { who: 'basses', play: 'bass', lo: 28, v: 0.75, in: 4 },
      { who: 'celesta', line: 'r:4 | r:2 E5 A5 | r:4 | r:2 D6 B5 | r:4 | r:2 C6 E6 | r:4 | r:2 A5 D6', v: 0.9 }] },
    { chords: A_SKY, dyn: [0.44, 0.58], parts: [
      { who: ['celli', 'cello'], line: A_WIDE, up: -12, v: 1.3 }, { who: 'violas', play: 'hold', n: 2, lo: 55, hi: 69, v: 0.75 }, { who: 'seconds', play: 'hold', n: 2, lo: 62, hi: 76, v: 0.6, in: 2 },
      { who: 'basses', play: 'bass', lo: 28 }, { who: 'harp', play: 'ripple', lo: 50, hi: 84, v: 0.75 }, { who: 'flute', line: after(4, 'F5:4 | F5:2 A5:2 | D5:2 E5:2 | F5:4'), v: 0.8 }] },
    { chords: A_SKY.replace(/Dm$/, 'D'), dyn: [0.62, 0.82], parts: [
      { who: 'violins', line: A_WIDE, up: 12, v: 1.05 }, { who: 'seconds', line: A_WIDE, v: 0.95 }, { who: 'horns', line: 'D4:2 F4:2 | E4:3 D4 | C4:4 | D4:2 F4:2 | F4:4 | F4:2 C4:2 | Bb3:2 A3:2 | A3:4', v: 0.95 },
      { who: 'violas', play: 'pulse', n: 2, lo: 53, hi: 69, v: 0.85 }, { who: 'celli', line: 'D3:2 A3:2 | A2:2 E3:2 | F3:2 C4:2 | D3:2 A3:2 | Bb2:2 F3:2 | A2:2 F3:2 | G2:2 A2:2 | D3:4' }, { who: 'basses', play: 'bass', lo: 28 },
      { who: 'harp', play: 'ripple', lo: 50, hi: 86, v: 0.8 }, { who: 'trumpets', line: after(4, 'F4:4 | A4:4 | D5:2 C#5:2 | D5:4'), v: 0.55 }, { who: 'timpani', line: after(6, 'G2:2 A2:2 | D3:4'), v: 0.7 }] },
    { chords: A_HARM, dyn: [0.5, 0.36], parts: [
      { who: 'oboe', line: A_TUNE.split(' | ').slice(0, 4).join(' | '), up: 12, v: 1 }, { who: 'clarinet', line: after(4, 'C5:2 B4 G4 | A4:4 | G4:2 F4 E4 | D4:4'), v: 1.2 },
      { who: 'violas', play: 'hold', n: 2, lo: 50, hi: 63, v: 0.75 }, { who: 'celli', play: 'bass', lo: 40, v: 0.75 }, { who: 'basses', play: 'bass', lo: 28, v: 0.7 }, { who: 'celesta', line: 'r D5 A5 D6 | r C5 E5 A5 | r D5 A5 D6 | r D5 G5 B5 | r:4 | r C5 E5 A5 | r:4 | r D5 A5 D6' }] },
    { chords: 'Bb/D | D5 | C/D | D5', dyn: [0.34, 0.26], parts: [
      { who: 'basses', play: 'bass', lo: 28 }, { who: 'celli', play: 'hold', n: 2, lo: 45, hi: 58, v: 0.7 }, { who: 'horns', line: 'r:4 | A3:4 | G3:4 | A3:4', v: 0.7 }, { who: 'celesta', line: 'r F5 Bb5 D6 | r:4 | r E5 G5 C6 | r:4' }] },
  ],
};

/* ---- Haven ----
   A music box for a child, that cannot keep hold of whether it is happy: every
   E in it is flat the next time it comes round. Then the strings are very kind
   to it, which is worse. */
const H_TUNE = 'G4 E4 C4 | D4:3 | G4 Eb4 C4 | D4:3 | G4 Ab4 G4 | E4:2 D4 | Eb4:3 | r:3 | C5 B4 G4 | Ab4:3 | G4 E4 D4 | Eb4:2 C4 | D4 C4 B3 | D4:3 | C4:3 | r:3';
const H_HARM = 'C | G/B | Cm | G/B | Cm | C | Cm | Cm | C | Fm | C/G | Cm | G | G7 | Cm | Cm';
const H_KIND = 'C5:2 Bb4 | Ab4:3 | Bb4:2 Ab4 | G4:3 | F4:2 Ab4 | C5:2 Eb5 | D5:3 | B4:3', H_KINDLY = 'Ab | Fm | Eb | Cm | Fm | Ab | G | G7';
export const haven = {
  bpm: 88, beats: 3,
  form: [
    { chords: H_HARM, dyn: [0.44, 0.46], parts: [
      { who: 'celesta', line: H_TUNE, up: 24, v: 1.35 }, { who: 'harp', line: again(8, 'C4 r r | G3 r r').replace(/G3 r r$/, 'C4 r r'), v: 0.8 }, { who: 'seconds', play: 'hold', n: 2, lo: 60, hi: 72, v: 0.55, in: 8 }] },
    { chords: H_KINDLY, dyn: [0.44, 0.56], parts: [
      { who: 'violins', line: H_KIND, up: 12, v: 1 }, { who: 'seconds', play: 'hold', n: 2, lo: 60, hi: 74, v: 0.7 }, { who: 'violas', play: 'hold', n: 2, lo: 51, hi: 65, v: 0.75 }, { who: 'celli', play: 'bass', lo: 36, v: 0.9 }, { who: 'harp', play: 'ripple', lo: 48, hi: 80, v: 0.7 }] },
    { chords: H_KINDLY, dyn: [0.56, 0.72], slow: 0.88, parts: [
      { who: 'violins', line: H_KIND, up: 12, v: 1.05 }, { who: 'horns', line: 'Eb4:3 | C4:2 Ab3 | G3:2 Bb3 | C4:3 | C4:3 | C4:2 Ab3 | B3:3 | D4:3', v: 0.9 }, { who: 'flute', line: 'r Eb5 Ab5 | C6:3 | r Eb5 G5 | C6:3 | r F5 Ab5 | C6:2 Ab5 | G5 B5 D6 | F5:3', v: 0.9 },
      { who: 'seconds', play: 'hold', n: 2, lo: 60, hi: 74, v: 0.75 }, { who: 'violas', play: 'pulse', n: 2, lo: 51, hi: 65, v: 0.75 }, { who: 'celli', play: 'bass', lo: 36 }, { who: 'basses', play: 'bass', lo: 28 }, { who: 'harp', play: 'ripple', lo: 48, hi: 84, v: 0.75 }] },
    { chords: H_HARM, dyn: [0.62, 0.66], parts: [
      { who: 'violins', line: H_TUNE, up: 12, v: 1.05 }, { who: 'pizz', play: 'one', lo: 40 }, { who: 'pizz', play: 'twothree', n: 2, lo: 55, hi: 70, v: 0.8 }, { who: 'celli', play: 'one', lo: 36, v: 0.8 }, { who: 'violas', play: 'hold', n: 2, lo: 51, hi: 65, v: 0.55 },
      { who: 'oboe', line: 'r:3 | r B5 G5 | r:3 | r B5 G5 | r:3 | r:3 | r G5 Eb5 | C5 Eb5 G5 | r:3 | r C6 Ab5 | r:3 | r Eb5 G5 | r:3 | r F5 D5 | r G5 Eb5 | C5:3', v: 0.85 },
      { who: 'bassoon', line: after(8, 'C3 G3 E3 | F3 C4 Ab3 | G2 E3 C3 | C3 G3 Eb3 | G2 D3 B2 | G2 F3 D3 | C3 Eb3 G3 | C3:3', 3), v: 0.8 }] },
    // it is wound down, and somebody winds it up again
    { chords: 'C | Cm | C | Cm | Fm/C | C | Cm | C5', dyn: [0.42, 0.34], slow: 0.6, parts: [
      { who: 'celesta', line: 'G4 E4 C4 | r:3 | G4 Eb4 C4 | r:3 | Ab4 G4 F4 | E4:3 | Eb4:3 | r:3', up: 24, v: 1.35 }, { who: 'celli', line: 'C3:3 | C3:3 | C3:3 | C3:3 | C3:3 | C3:3 | C3:3 | C3:3', v: 0.7 }, { who: 'violas', play: 'hold', n: 2, lo: 51, hi: 64, v: 0.6 },
      { who: 'clarinet', line: 'r:3 | G4:2 Eb4 | r:3 | G4:2 Eb4 | r:3 | r:3 | r:3 | r:3', v: 0.8 }] },
  ],
};

/* ---- The Eld ----
   The old wood: something like a heart, a flute a long way in, and horns that
   answer it from further. When the trees open the strings are enormous, and
   then there is only the breathing again. */
const E_CALL = 'A4:3 Bb4 | A4:4 | r:4 | C5:2 D5 C5 | E5:4 | r:4 | F5:1.5 E5:.5 D5:2 | Bb4:2 D5 Bb4 | A4:4 | r:4';
const E_HARM = 'Am | Am | Am | F/A | Am | Am | Dm/A | Bb | Am | Am';
const HEART = 'A2 A2:.5 r:2.5', heart = (n, v) => ({ who: 'timpani', line: again(n, HEART + ' | r:4'), v });
export const eld = {
  bpm: 54, beats: 4,
  form: [
    { chords: 'A5 | A5 | Bb/A | A5', dyn: [0.26, 0.36], parts: [
      heart(2, 0.9), { who: 'basses', play: 'bass', lo: 28 }, { who: 'celli', play: 'hold', n: 2, lo: 45, hi: 58, v: 0.8 }, { who: 'choir', line: 'r:4 | r:4 | r:2 Bb3:2 | A3:4', v: 0.8 }] },
    { chords: E_HARM, dyn: [0.34, 0.42], parts: [
      { who: 'flute', line: E_CALL, v: 1.35 }, heart(5, 0.8), { who: 'basses', play: 'bass', lo: 28, v: 0.8 }, { who: 'violas', play: 'hold', n: 2, lo: 52, hi: 65, v: 0.7 },
      { who: 'horns', line: 'r:4 | r:4 | r:2 E3:2 | F3:4 | r:4 | r:2 A3 B3 | r:4 | r:4 | r:2 E3:2 | A3:4', v: 0.8 }, { who: 'harp', line: 'r:4 | r:4 | A3 E4 A4 E5 | r:4 | r:4 | A3 E4 A4 C5 | r:4 | Bb3 F4 Bb4 D5 | r:4 | A3 E4 A4 E5', v: 0.9 }] },
    { chords: E_HARM, dyn: [0.44, 0.58], parts: [
      { who: ['horns', 'cello'], line: E_CALL, up: -12, v: 1.6 }, { who: 'choir', play: 'hold', n: 2, lo: 50, hi: 64, v: 0.5 }, heart(5, 0.8), { who: 'celli', play: 'hold', n: 2, lo: 40, hi: 55, v: 0.55 }, { who: 'basses', play: 'bass', lo: 28 },
      { who: 'clarinet', line: 'r:4 | r:2 E5 D5 | C5:4 | r:4 | r:4 | B4 C5 D5 E5 | r:4 | r:4 | r:2 E5 D5 | C5:4', v: 0.8 }, { who: 'violins', line: after(4, 'E5:4 | E5:4 | F5:4 | F5:4 | E5:4 | E5:4'), up: 12, v: 0.45 }] },
    { chords: 'Am | F | Dm | E | Am | F | Bb/D | E', dyn: [0.6, 0.92], parts: [
      { who: ['violins', 'flute'], line: 'E5:4 | F5:3 E5 | D5:2 F5 A5 | G#5:4 | A5:3 B5 | C6:2 A5:2 | Bb5:4 | G#5:4', v: 1.1 }, { who: 'seconds', line: 'C5:4 | A4:3 C5 | A4:2 D5 F5 | E5:4 | E5:4 | F5:4 | F5:2 D5:2 | E5:4', v: 0.95 },
      { who: 'horns', line: 'A3:2 E4:2 | F4:4 | D4:2 A3:2 | B3:4 | C4:2 E4:2 | F4:2 C4:2 | D4:2 F4:2 | E4:4', v: 1 }, { who: 'choir', play: 'hold', n: 3, lo: 52, hi: 69, v: 0.65 }, { who: 'violas', play: 'pulse', n: 2, lo: 50, hi: 66, v: 0.7 },
      { who: 'celli', line: 'A2:2 E3 A3 | F2:2 C3 F3 | D3:2 A2 D3 | E3:2 B2 E2 | A2:2 E3 A3 | F2:2 C3 F3 | D3:2 F3 Bb3 | E3:4' }, { who: 'basses', play: 'bass', lo: 28 }, { who: 'trumpets', line: after(4, 'A4:4 | A4:2 C5:2 | Bb4:4 | B4:4'), v: 0.6 },
      { who: 'timpani', line: 'A2:4 | r:4 | D3:4 | E3:4 | A2:4 | r:2 A2:2 | D3:2 D3 D3 | ' + 'E3:.5 '.repeat(8).trim(), v: 0.8 }, { who: 'harp', play: 'ripple', lo: 45, hi: 84, v: 0.7 }] },
    { chords: 'Am | F/A | Bb/A | A5 | A5 | A5', dyn: [0.56, 0.24], slow: 0.85, parts: [
      { who: 'choir', play: 'hold', n: 2, lo: 50, hi: 64, v: 0.8, out: 4 }, { who: 'flute', line: 'r:4 | C5:2 D5 C5 | Bb4:3 A4 | A4:4 | r:4 | r:4', v: 1.2 }, { who: 'basses', play: 'bass', lo: 28 }, { who: 'celli', play: 'hold', n: 2, lo: 45, hi: 58, v: 0.8 }, heart(3, 1) ] },
  ],
};

/* ---- Severen ----
   The Maer's city: a slow court dance, with every step in its place, and a hymn
   in the middle of it for people who like to be seen listening to one. */
const S_TUNE = 'A4:2 G4 F#4 | G4 F#4:.5 E4:.5 F#4:2 | B4:2 A4 G4 | F#4 E4 E4:2 | F#4 G4 A4 B4 | D5:2 C#5 B4 | A4 G4:.5 F#4:.5 E4 G4 | F#4 E4 D4:2';
const S_HARM = 'D | A7/C#:2 D:2 | G | D/F#:1 A:3 | D | Bm:3 G:1 | A7 | D/A:1 A:1 D:2';
const S_UNDER = 'F#4:2 D4:2 | E4:2 D4:2 | D4:2 B3:2 | D4 C#4 C#4:2 | D4:2 F#4:2 | F#4:2 F#4 D4 | C#4:2 E4:2 | D4 C#4 A3:2';
const S_WINDS = 'F#5:2 E5 D5 | C#5 A4 B4:2 | E5:2 D5 C#5 | A4:2 D5:2 | D5:2 E5 F#5 | G5:2 F#5 E5 | E5 D5 C#5:2 | D5:4', S_MINOR = 'Bm | F#m:2 Bm:2 | A | D/F# | Bm | Em | Em:2 A:2 | D';
const S_HYMN = 'B3:3 C4 | D4:2 B3:2 | E4:3 D4 | C#4:2 D4:2 | G4:2 F#4 E4 | D4:2 B3 G3 | A3 B3 C4 B3 | A3:4', S_CHOIR = 'G | G/B | C | A7:2 D:2 | Em | G/B | Am:2 D7:2 | A7';
const STEPS = 'D3:2 D3 D3', steps = (n, v) => ({ who: 'tabor', line: again(n, STEPS), v });
export const severen = {
  bpm: 88, beats: 4,
  form: [
    { chords: 'D | G/D | A | D', dyn: [0.6, 0.54], parts: [
      { who: 'trumpets', line: 'A4:2 D5 A4 | B4:2 G4:2 | A4:1.5 G4:.5 E4 C#5 | D5:4', v: 0.75 }, { who: 'horns', line: 'F#4:2 F#4 D4 | D4:4 | C#4:2 C#4 E4 | D4:4', v: 0.9 }, { who: ['basses'], play: 'bass', lo: 28 }, { who: 'celli', play: 'hold', n: 2, lo: 40, hi: 55, v: 0.8 }, { who: 'timpani', line: 'D3:2 D3 D3 | D3:4 | A2:2 A2 A2 | D3:4', v: 0.8 }] },
    { chords: S_HARM, dyn: [0.44, 0.5], parts: [
      { who: 'violins', line: S_TUNE, v: 1.05 }, { who: 'violas', line: S_UNDER, v: 0.85 }, { who: 'celli', play: 'bass', lo: 38, v: 0.8 }, { who: 'pizz', play: 'step', lo: 38, v: 0.85 }, steps(8, 0.5), { who: 'harp', line: 'D4 A4 D5 F#5 | r:4 | G3 D4 G4 B4 | r:4 | D4 A4 D5 F#5 | r:4 | A3 E4 G4 C#5 | r:4', v: 0.8 }] },
    { chords: S_HARM, dyn: [0.54, 0.64], parts: [
      { who: ['oboe', 'flute'], line: S_TUNE, up: 12, v: 1.2 }, { who: 'clarinet', line: S_UNDER, up: 12, v: 0.85 }, { who: 'bassoon', play: 'bass', lo: 38, v: 0.9 }, { who: 'violins', play: 'hold', n: 2, lo: 62, hi: 76, v: 0.38 }, { who: 'violas', play: 'hold', n: 2, lo: 54, hi: 67, v: 0.7 }, { who: 'pizz', play: 'step', lo: 38 }, steps(8, 0.65)] },
    { chords: S_MINOR, dyn: [0.5, 0.6], parts: [
      { who: 'violins', line: S_WINDS, v: 1.05 }, { who: 'cello', line: 'B3:2 F#3:2 | A3:2 F#3:2 | C#4:2 A3:2 | F#3:2 A3:2 | B3:2 C#4 D4 | B3:2 G3:2 | G3:2 E3:2 | F#3:4', v: 1.15 }, { who: 'seconds', play: 'hold', n: 2, lo: 57, hi: 71, v: 0.65 }, { who: 'violas', play: 'pulse', n: 2, lo: 50, hi: 64, v: 0.7 }, { who: 'basses', play: 'bass', lo: 28, v: 0.9 },
      { who: 'harp', play: 'ripple', lo: 50, hi: 83, v: 0.7 }, { who: 'flute', line: 'r:4 | r:2 F#5 B5 | r:4 | r F#5 A5 D6 | r:4 | r:2 B5:2 | r:4 | r F#5 A5 D6', v: 0.8 }] },
    { chords: S_CHOIR, dyn: [0.52, 0.8], parts: [
      { who: 'horns', line: S_HYMN, v: 1.3 }, { who: ['celli', 'cello'], line: S_HYMN, v: 1.05 }, { who: 'violins', line: after(4, 'B5:2 A5 G5 | G5:2 D5:2 | E5:2 F#5:2 | G5:2 E5 C#5'), v: 0.7 }, { who: 'seconds', play: 'hold', n: 2, lo: 59, hi: 74, v: 0.55 }, { who: 'violas', play: 'hold', n: 2, lo: 52, hi: 67, v: 0.8 },
      { who: 'bassoon', play: 'bass', lo: 40, v: 0.8 }, { who: 'basses', play: 'bass', lo: 28 }, { who: 'trumpets', line: after(6, 'E4:2 F#4:2 | G4:2 A4:2'), v: 0.7 }, { who: 'timpani', line: after(6, 'A2:2 D3:2 | ' + 'A2:.5 '.repeat(8).trim()), v: 0.75 }] },
    { chords: S_HARM, dyn: [0.84, 0.94], parts: [
      { who: 'violins', line: S_TUNE, up: 12, v: 1.1 }, { who: ['flute', 'oboe'], line: S_TUNE, up: 12, v: 0.75 }, { who: 'seconds', line: S_TUNE, v: 0.95 }, { who: ['horns', 'violas'], line: S_UNDER, v: 0.95 }, { who: 'trumpets', line: 'D5:2 A4:2 | A4:2 A4:2 | B4:2 D5:2 | A4 C#5 C#5:2 | A4:2 D5:2 | B4:4 | C#5:4 | D5 C#5 D5:2', v: 0.75 },
      { who: ['celli', 'basses'], play: 'bass', lo: 36 }, { who: 'bassoon', play: 'bass', lo: 38, v: 0.8 }, { who: 'pizz', play: 'step', lo: 38 }, steps(8, 0.9), { who: 'timpani', line: 'D3:2 D3 D3 | A2:2 D3:2 | G2:4 | A2:2 A2 A2 | D3:2 D3 D3 | B2:3 G2 | A2:2 A2 A2 | A2:2 D3:2', v: 0.8 }, { who: 'triangle', line: again(8, 'D7:4') }] },
    { chords: 'G/D | D | A7/E | D', dyn: [0.62, 0.42], parts: [
      { who: 'violins', line: 'B4:2 A4 G4 | A4:2 F#4:2 | G4:2 E4:2 | F#4:4', v: 0.95 }, { who: 'violas', play: 'hold', n: 2, lo: 50, hi: 64, v: 0.8 }, { who: 'clarinet', line: 'D4:4 | D4:4 | C#4:4 | D4:4', v: 0.8 }, { who: ['celli', 'basses'], play: 'bass', lo: 36, v: 0.9 }, { who: 'harp', play: 'ripple', lo: 50, hi: 81, v: 0.7, out: 3 }, steps(4, 0.5)] },
  ],
};

/* ---- Tarbean ----
   The docks: a hauling song from the bottom of the orchestra, with a stamp in
   it. In the middle somebody looks up and sees the water, and then back to work. */
const B_TUNE = 'A3 A3:.5 B3:.5 C4 A3 | E4:1.5 D4:.5 C4 B3 | C4 B3:.5 A3:.5 G3:2 | A3:2 E3:2 | E4 E4:.5 F#4:.5 G4 E4 | A4:1.5 G4:.5 E4 D4 | C4 D4:.5 C4:.5 B3 G3 | A3:3 r';
const B_HARM = 'Am | C:3 G/B:1 | C:2 G:2 | Am:2 Em:2 | Em | Am | C:2 G:2 | Am';
const B_SEA = 'E5:3 D5 | C5:2 A4:2 | D5:3 C5 | B4:4 | C5:3 B4 | A4:2 F#4:2 | G4:2 A4:2 | G#4:4', B_WATER = 'Am | F | G | Em | C | D | C:2 F:2 | E';
const B_HAUL = 'A2. r E2. A2:.5 G2:.5', STAMP = 'A2:1.5 A2:.5 A2:2', stamp = (n, v) => ({ who: 'tabor', line: again(n, STAMP), v });
export const tarbean = {
  bpm: 100, beats: 4,
  form: [
    { chords: 'A5 | A5 | A5 | A5', dyn: [0.44, 0.6], parts: [{ who: ['celli', 'bassoon'], line: again(4, B_HAUL) }, { who: 'pizz', line: again(4, B_HAUL) }, stamp(4, 1), { who: 'violas', line: after(2, 'E4:4 | E4:2 D4:2'), v: 0.8 }] },
    { chords: B_HARM, dyn: [0.54, 0.62], parts: [
      { who: ['bassoon', 'cello'], line: B_TUNE, v: 1.25 }, { who: 'pizz', play: 'step', lo: 40 }, { who: 'violas', play: 'hold', n: 2, lo: 52, hi: 65, v: 0.65 }, { who: 'basses', play: 'bass', lo: 28, v: 0.8 }, stamp(8, 0.8)] },
    { chords: B_HARM, dyn: [0.64, 0.76], parts: [
      { who: ['clarinet', 'oboe'], line: B_TUNE, up: 12, v: 1 }, { who: ['violas', 'horns'], line: B_TUNE, v: 0.95 }, { who: 'violins', line: 'r:3 E5 | G5:3 D5 | E5:2 D5:2 | C5:2 B4:2 | r:3 B4 | C5:2 E5:2 | E5:2 D5:2 | C5:4', v: 0.7 },
      { who: 'seconds', play: 'pulse', n: 2, lo: 57, hi: 71, v: 0.75 }, { who: 'celli', play: 'bass', lo: 40 }, { who: 'pizz', play: 'step', lo: 40 }, { who: 'basses', play: 'bass', lo: 28 }, stamp(8, 0.95)] },
    { chords: B_WATER, dyn: [0.5, 0.62], parts: [
      { who: 'violins', line: B_SEA, up: 0, v: 1.1 }, { who: 'flute', line: B_SEA, up: 12, v: 0.6 }, { who: 'harp', play: 'ripple', lo: 45, hi: 81, v: 0.85 }, { who: 'violas', play: 'hold', n: 2, lo: 52, hi: 66, v: 0.75 }, { who: 'celli', play: 'hold', n: 2, lo: 40, hi: 55, v: 0.75 }, { who: 'basses', play: 'bass', lo: 28 },
      { who: 'horns', line: 'r:4 | r:2 F3 A3 | B3:4 | r:4 | r:2 E3 G3 | F#3:2 A3:2 | r:4 | B3:4', v: 0.9 }] },
    { chords: B_WATER, dyn: [0.66, 0.88], parts: [
      { who: 'violins', line: B_SEA, up: 12, v: 1.1 }, { who: 'seconds', line: B_SEA, v: 0.95 }, { who: 'horns', line: 'A3:2 C4:2 | C4:2 A3:2 | B3:2 D4:2 | E4:4 | E4:2 G4:2 | F#4:2 D4:2 | E4:2 F4:2 | E4:4', v: 1 }, { who: 'violas', play: 'pulse', n: 2, lo: 52, hi: 67, v: 0.85 }, { who: 'celli', line: 'A2:2 E3 A3 | F2:2 C3 F3 | G2:2 D3 G3 | E2:2 B2 E3 | C3:2 G3 C4 | D3:2 A3 D4 | C3:2 F3:2 | E3 D3 C3 B2' },
      { who: 'basses', play: 'bass', lo: 28 }, { who: 'harp', play: 'ripple', lo: 45, hi: 84, v: 0.8 }, { who: 'timpani', line: 'A2:4 | F2:4 | G2:4 | E2:4 | C3:4 | D3:4 | C3:2 F2:2 | ' + 'E2:.5 '.repeat(8).trim(), v: 0.75 }, { who: 'trumpets', line: after(4, 'G4:4 | A4:4 | G4:2 C5:2 | B4:4'), v: 0.65 }] },
    { chords: B_HARM, dyn: [0.9, 0.96], parts: [
      { who: ['violins'], line: B_TUNE, up: 24, v: 0.95 }, { who: ['seconds', 'oboe', 'clarinet'], line: B_TUNE, up: 12, v: 0.9 }, { who: ['horns', 'violas'], line: B_TUNE, v: 1 }, { who: 'trumpets', line: 'A4:3 C5 | C5:3 B4 | G4:2 B4:2 | C5:2 B4:2 | B4:4 | C5:4 | C5:2 B4:2 | A4:3 r', v: 0.8 },
      { who: ['celli', 'bassoon'], play: 'bass', lo: 40 }, { who: 'basses', play: 'bass', lo: 28 }, { who: 'pizz', play: 'step', lo: 40 }, stamp(8, 1.1), { who: 'timpani', line: 'A2:2 A2:2 | C3:3 B2 | C3:2 G2:2 | A2:2 E2:2 | E2:2 E2:2 | A2:2 A2:2 | C3:2 G2:2 | A2 A2 A2 r', v: 0.8 }] },
    { chords: 'A5 | A5 | A5 | A5', dyn: [0.7, 0.4], parts: [{ who: ['celli', 'bassoon'], line: again(4, B_HAUL) }, { who: 'pizz', line: again(4, B_HAUL) }, stamp(4, 0.9), { who: 'clarinet', line: 'E5 D5:.5 C5:.5 A4:2 | r:4 | C4 B3:.5 C4:.5 A3:2 | r:4', v: 0.9 }] },
  ],
};

/* ---- Atur ----
   The Empire and its Church: a chant in step, men's voices first and nothing
   else, then the whole of the state behind them, and iron ringing over it. */
const C_TUNE = 'D4 E4 F4 E4 | G4:2 E4:2 | A4 G4 F4 G4 | A4:4 | A4 B4 C5 A4 | B4:2 G4:2 | F4 G4 E4 C4 | D4:4', C_HARM = 'Dm | C | Dm | Am | F | G | F:2 C:2 | Dm';
const C_FOURTH = 'A3 B3 C4 B3 | D4:2 C4:2 | E4 D4 C4 D4 | E4:4 | E4 F4 G4 E4 | G4:2 D4:2 | C4 D4 B3 G3 | A3:4';
const C_PLEA = 'F5:2 E5 D5 | C5:2 A4:2 | Bb4:2 A4 G4 | A4:4 | D5:2 C5 Bb4 | A4:2 D5:2 | Bb4:2 C#5:2 | D5:4', C_LONG = 'Dm | F/C | Gm/Bb | A | Bb | Dm/A | Gm:2 A:2 | Dm';
export const atur = {
  bpm: 72, beats: 4,
  form: [
    { chords: 'D5 | D5 | C/D | D5', dyn: [0.4, 0.46], parts: [{ who: 'bell', line: 'D4:4 | r:4 | D4:4', v: 1.1 }, { who: 'basses', play: 'bass', lo: 28 }, { who: 'celli', play: 'hold', n: 2, lo: 38, hi: 52, v: 0.8 }, { who: 'horns', line: 'r:4 | D3:4 | E3:4 | D3:4', up: 12, v: 0.7 }, { who: 'timpani', line: 'D3:4 | r:4 | D3:4 | r:4', v: 0.7 }] },
    { chords: C_HARM, dyn: [0.52, 0.56], parts: [{ who: 'choir', line: C_TUNE, up: -12, v: 1.3 }, { who: 'choir', line: C_FOURTH, up: -12, v: 0.9, in: 4 }, { who: 'basses', line: again(8, 'D2:4'), v: 0.8 }, { who: 'celli', line: again(8, 'D3:4'), v: 0.5 }] },
    { chords: C_HARM, dyn: [0.6, 0.7], parts: [
      { who: 'choir', line: C_TUNE, up: -12, v: 1.3 }, { who: 'horns', line: C_TUNE, v: 1 }, { who: 'violas', line: C_FOURTH, v: 0.8 }, { who: 'violins', line: 'A5:4 | G5:4 | A5:4 | C6:4 | C6:4 | B5:4 | A5:2 G5:2 | A5:4', v: 0.65 }, { who: 'seconds', play: 'hold', n: 2, lo: 60, hi: 74, v: 0.65 },
      { who: 'celli', play: 'bass', lo: 38 }, { who: 'basses', play: 'bass', lo: 28 }, { who: 'timpani', line: again(4, 'D3:2 D3:2 | A2:2 A2:2'), v: 0.6 }, { who: 'bell', line: 'D4:4 | r:4 | r:4 | r:4 | D4:4', v: 0.9 }] },
    { chords: C_LONG, dyn: [0.46, 0.66], parts: [
      { who: 'violins', line: C_PLEA, v: 1.05 }, { who: 'oboe', line: C_PLEA, v: 0.7, in: 4 }, { who: 'seconds', line: 'D5:2 C5 Bb4 | A4:2 F4:2 | G4:2 F4 D4 | E4:4 | F4:2 F4 D4 | F4:4 | G4:2 G4:2 | F4:4', v: 0.7 }, { who: 'violas', play: 'hold', n: 2, lo: 50, hi: 64, v: 0.8 }, { who: 'celli', line: 'D3:2 E3 F3 | C3:2 F3:2 | Bb2:2 D3:2 | A2:4 | Bb2:2 D3 F3 | A2:2 F3:2 | G2:2 A2:2 | D3:4' }, { who: 'basses', play: 'bass', lo: 28, v: 0.9 }] },
    { chords: C_HARM.replace(/Dm$/, 'D'), dyn: [0.84, 0.96], parts: [
      { who: 'choir', line: C_TUNE, up: -12, v: 1.4 }, { who: 'violins', line: C_TUNE, up: 12, v: 1.05 }, { who: ['seconds', 'horns'], line: C_TUNE, v: 0.95 }, { who: 'trumpets', line: 'D5:4 | C5:4 | D5:4 | E5:4 | A4:4 | D5:4 | C5:2 G4:2 | F#4:4', v: 0.8 }, { who: 'violas', play: 'hold', n: 3, lo: 52, hi: 67, v: 0.9 },
      { who: ['celli', 'bassoon'], line: 'D3:2 A2:2 | C3 D3 E3 C3 | D3 E3 F3 D3 | A2 B2 C3 A2 | F3 G3 A3 F3 | G3 F3 E3 D3 | A2:2 C3:2 | D3:4', v: 1.05 }, { who: 'basses', play: 'bass', lo: 28 }, { who: 'timpani', line: 'D3:2 A2:2 | C3:2 C3:2 | D3:2 A2:2 | A2 A2 A2 A2 | F2:2 F2:2 | G2:2 G2:2 | A2:2 C3:2 | D3 A2 D3:2', v: 0.8 }, { who: 'bell', line: 'D4:4 | r:4 | D4:4 | r:4 | r:4 | D4:4 | r:4 | D4:4', v: 1 }] },
    { chords: 'Bb/D | D5 | C/D | D5', dyn: [0.52, 0.36], parts: [{ who: 'choir', line: 'F4:2 D4:2 | D4:4 | E4:2 C4:2 | D4:4', up: -12, v: 1.3 }, { who: 'basses', line: again(4, 'D2:4') }, { who: 'violas', play: 'hold', n: 2, lo: 50, hi: 64, v: 0.6 }, { who: 'bell', line: 'r:4 | D4:4', v: 0.9 }] },
  ],
};

/* ---- Newarre ----
   A village with nothing to prove: a lute on a step, in no hurry, and a few
   friends who come over to it one at a time. It never needs the brass. */
const N_TUNE = 'E4 G4 E4 D4 | C4:2 A3:2 | C4 D4 E4 G4 | D4:4 | E4 G4 A4 G4 | F4 E4 C4:2 | D4 E4:.5 D4:.5 B3 G3 | C4:4', N_HARM = 'C | Am | C | G | C | F | G | C';
const N_PICK = 'C3 G3:.5 C4:.5 E4 G3 | A2 E3:.5 A3:.5 C4 E3 | C3 G3:.5 C4:.5 E4 G3 | G2 D3:.5 G3:.5 B3 D3 | C3 G3:.5 C4:.5 E4 G3 | F2 C3:.5 F3:.5 A3 C3 | G2 D3:.5 G3:.5 B3 D3 | C3 G3:.5 C4:.5 E4:2';
const N_ROOF = 'A4:2 C5 A4 | G4:3 E4 | F4:2 A4 F4 | E4:4 | A4:2 C5 D5 | E5:2 D5 C5 | A4 C5:.5 A4:.5 G4 F4 | G4:4', N_OVER = 'F | C/E | Dm | Am | F | C/G | Dm:2 G:2 | G7';
const N_KEEP = 'F2 C3:.5 F3:.5 A3 C3 | E3 G3:.5 C4:.5 E4 G3 | D3 A3:.5 D4:.5 F4 A3 | A2 E3:.5 A3:.5 C4 E3 | F2 C3:.5 F3:.5 A3 C3 | G2 E3:.5 G3:.5 C4 E3 | D3 A3 G2 D3 | G2 D3:.5 F3:.5 B3 D3';
export const newarre = {
  bpm: 80, beats: 4,
  form: [
    { chords: 'C | G', dyn: [0.5, 0.5], parts: [{ who: 'lute', line: 'C3 G3:.5 C4:.5 E4 G3 | G2 D3:.5 G3:.5 B3 D3', v: 1 }] },
    { chords: N_HARM, dyn: [0.52, 0.54], parts: [{ who: 'lute', line: N_TUNE, up: 12, v: 1.35 }, { who: 'lute', line: N_PICK, v: 0.75 }, { who: 'violas', play: 'hold', n: 2, lo: 52, hi: 65, v: 0.5, in: 4 }] },
    { chords: N_HARM, dyn: [0.5, 0.56], parts: [{ who: 'fiddle', line: N_TUNE, up: 12, v: 1.4 }, { who: 'lute', line: N_PICK, v: 0.8 }, { who: 'violas', play: 'hold', n: 2, lo: 52, hi: 65, v: 0.7 }, { who: 'celli', play: 'bass', lo: 40, v: 0.7 }, { who: 'clarinet', line: after(4, 'G4:4 | A4:2 F4:2 | G4:2 D4:2 | E4:4'), v: 0.75 }] },
    { chords: N_OVER, dyn: [0.5, 0.64], parts: [
      { who: 'clarinet', line: N_ROOF, v: 1.45 }, { who: 'flute', line: after(4, 'F5:2 A5:2 | G5:2 E5:2 | F5:2 D5:2 | B4:2 D5:2'), v: 0.8 }, { who: 'lute', line: N_KEEP, v: 0.9 }, { who: 'violins', play: 'hold', n: 1, lo: 67, hi: 79, v: 0.5 }, { who: 'violas', play: 'hold', n: 2, lo: 53, hi: 67, v: 0.7 }, { who: 'celli', play: 'bass', lo: 40, v: 0.8 }] },
    { chords: N_HARM, dyn: [0.64, 0.72], parts: [
      { who: 'violins', line: N_TUNE, up: 12, v: 1.25 }, { who: 'oboe', line: N_TUNE, up: 12, v: 0.8 }, { who: 'cello', line: 'C4:2 G3:2 | A3:2 E3:2 | G3:2 C4:2 | B3:4 | C4:2 E4:2 | A3:2 F3:2 | B3:2 G3:2 | G3:4', v: 0.95 }, { who: 'seconds', play: 'hold', n: 2, lo: 60, hi: 73, v: 0.65 }, { who: 'violas', play: 'hold', n: 2, lo: 52, hi: 66, v: 0.75 },
      { who: 'horns', play: 'hold', n: 2, lo: 48, hi: 62, v: 0.55, in: 4 }, { who: 'lute', line: N_PICK, v: 1 }, { who: 'basses', play: 'bass', lo: 28, v: 0.8 }, { who: 'pizz', play: 'step', lo: 40, v: 0.8 }] },
    { chords: 'F/C | C | F/C | C', dyn: [0.52, 0.42], slow: 0.85, parts: [{ who: 'lute', line: 'F4 A4 C5 A4 | G4:4 | F4 E4 D4 F4 | E4:4', up: 12, v: 1.2 }, { who: 'lute', line: 'C3 A3 C4:2 | C3 G3 C4 E4 | C3 A3 C4:2 | C3 G3 C4:2', v: 0.8 }, { who: 'violas', play: 'hold', n: 2, lo: 52, hi: 65, v: 0.6 }, { who: 'celli', play: 'bass', lo: 36, v: 0.6 }] },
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
export const imre = {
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
