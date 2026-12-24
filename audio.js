/* ============================================================
   AUDIO — an original generative score
   Strings and a wind bed underneath, a harp figure on top, and a
   flute that answers it now and then. Nothing loops exactly, so
   long rides across the field never wear a groove.
   ============================================================ */

import { TUNES, CHORDS } from './tunes.js';
import { SCORES, compile } from './scores.js';
import { Orchestra } from './orchestra.js';

const NOTE = {};
(() => {
  const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  for (let o = 0; o <= 8; o++) for (let i = 0; i < 12; i++) {
    NOTE[names[i] + o] = 440 * Math.pow(2, (o * 12 + i - 57) / 12);
  }
})();
const N = n => NOTE[n] || 0;

/* ============================================================
   Themes

   Each mood has a written tune rather than a walk through its
   scale: the numbers are degrees of that mood's scale and how many
   beats they last, −1 being a rest. A tune can be recognised the
   second time round, which is the whole difference between music
   and a run of notes that happen to be in key.
   ============================================================ */
const THEMES = {
  /* The road: sixteen bars that keep moving. Phrases end on a note that
     steps into the next one rather than on a held tonic, so the line
     carries instead of stopping and restarting every two bars. */
  field: [
    [[0, 1], [2, 0.5], [3, 0.5], [4, 1], [3, 1]],
    [[2, 1], [4, 0.5], [5, 0.5], [4, 1], [2, 1]],
    [[3, 0.5], [2, 0.5], [1, 1], [2, 1], [4, 1]],
    [[5, 1], [4, 0.5], [3, 0.5], [2, 2]],
    [[4, 1], [5, 0.5], [6, 0.5], [7, 1], [6, 1]],
    [[5, 1], [4, 0.5], [3, 0.5], [4, 1], [5, 1]],
    [[6, 0.5], [5, 0.5], [4, 1], [3, 1], [2, 1]],
    [[1, 1], [2, 0.5], [3, 0.5], [2, 2]],
    [[0, 1], [2, 0.5], [3, 0.5], [4, 1], [5, 1]],
    [[6, 1], [5, 0.5], [4, 0.5], [5, 1], [3, 1]],
    [[4, 0.5], [3, 0.5], [2, 1], [3, 1], [1, 1]],
    [[2, 1], [3, 0.5], [4, 0.5], [3, 2]],
    [[2, 0.5], [3, 0.5], [4, 1], [5, 0.5], [6, 0.5], [5, 1]],
    [[4, 1], [3, 0.5], [2, 0.5], [3, 1], [4, 1]],
    [[3, 0.5], [2, 0.5], [1, 1], [2, 1], [1, 1]],
    [[0, 2], [2, 1], [0, 1]],
  ],
  // after dark: the same gait, slower, but still joined up
  night: [
    [[0, 1], [1, 1], [2, 2]],
    [[3, 1], [2, 1], [1, 2]],
    [[2, 1], [3, 1], [4, 2]],
    [[3, 1], [2, 1], [0, 2]],
    [[4, 1], [3, 1], [2, 2]],
    [[1, 1], [2, 1], [3, 2]],
    [[2, 1], [1, 1], [2, 2]],
    [[1, 2], [0, 2]],
  ],
  /* A fight: eight bars of unbroken sixteenth-and-eighth motion. The
     cell is pushed up a step each time it comes round and the gaps are
     filled in, so nothing in it ever gets to breathe. */
  combat: [
    [[0, 0.5], [0, 0.25], [1, 0.25], [2, 0.5], [0, 0.5], [2, 0.5], [1, 0.5], [0, 1]],
    [[3, 0.5], [2, 0.25], [1, 0.25], [2, 0.5], [0, 0.5], [1, 0.25], [2, 0.25], [0, 1]],
    [[0, 0.25], [1, 0.25], [2, 0.5], [3, 0.5], [2, 0.5], [4, 0.5], [3, 0.5], [2, 1]],
    [[3, 0.5], [2, 0.25], [0, 0.25], [1, 0.5], [0, 0.5], [2, 0.25], [1, 0.25], [0, 1]],
    [[2, 0.5], [2, 0.25], [3, 0.25], [4, 0.5], [2, 0.5], [4, 0.5], [3, 0.5], [2, 1]],
    [[5, 0.5], [4, 0.25], [3, 0.25], [4, 0.5], [2, 0.5], [3, 0.25], [4, 0.25], [2, 1]],
    [[2, 0.25], [1, 0.25], [2, 0.5], [3, 0.5], [4, 0.5], [3, 0.25], [2, 0.25], [1, 0.5], [0, 0.5]],
    [[1, 0.5], [0, 0.25], [1, 0.25], [2, 0.5], [1, 0.5], [0, 1], [0, 1]],
  ],
  // an inn or a market square: a dance, so it never stops moving
  inn: [
    [[0, 0.5], [1, 0.5], [2, 1], [3, 0.5], [2, 0.5], [1, 1]],
    [[2, 0.5], [3, 0.5], [4, 1], [3, 0.5], [2, 0.5], [1, 1]],
    [[0, 0.5], [2, 0.5], [1, 1], [2, 0.5], [3, 0.5], [4, 1]],
    [[3, 1], [2, 0.5], [1, 0.5], [2, 2]],
    [[2, 0.5], [3, 0.5], [4, 1], [5, 0.5], [4, 0.5], [3, 1]],
    [[4, 0.5], [5, 0.5], [6, 1], [5, 0.5], [4, 0.5], [3, 1]],
    [[2, 0.5], [3, 0.5], [2, 1], [1, 0.5], [2, 0.5], [3, 1]],
    [[2, 1], [1, 0.5], [0, 0.5], [0, 2]],
  ],
  // the deep places: sparse by design, but the line still joins up
  delve: [
    [[0, 2], [1, 2]],
    [[2, 2], [1, 1], [0, 1]],
    [[1, 2], [2, 2]],
    [[1, 1], [0, 1], [0, 2]],
    [[2, 2], [3, 2]],
    [[2, 1], [1, 1], [2, 2]],
    [[1, 2], [0, 2]],
    [[0, 4]],
  ],
  university: [
    [[0, 0.5], [1, 0.5], [2, 1], [1, 1], [2, 1]],
    [[3, 1], [2, 0.5], [1, 0.5], [2, 2]],
    [[4, 0.5], [3, 0.5], [2, 1], [3, 1], [1, 1]],
    [[2, 1], [1, 0.5], [0, 0.5], [0, 2]],
    [[2, 0.5], [3, 0.5], [4, 1], [3, 1], [2, 1]],
    [[1, 1], [2, 0.5], [3, 0.5], [2, 2]],
    [[0, 0.5], [1, 0.5], [2, 1], [1, 1], [0, 1]],
    [[0, 2], [-1, 2]],
  ],
  /* What is played on the stage of the Eolian, one instrument at a time. The
     lute's opens in single notes and fills out; the fiddle's is all long
     bows and turns; the pipe's is a thing somebody might whistle. */
  lute: [
    [[0, 1], [2, 1], [4, 1.5], [3, 0.5]],
    [[2, 1], [3, 0.5], [2, 0.5], [1, 2]],
    [[1, 1], [3, 1], [5, 1.5], [4, 0.5]],
    [[3, 1], [4, 0.5], [3, 0.5], [2, 2]],
    [[4, 0.5], [5, 0.5], [6, 0.5], [7, 0.5], [6, 1], [4, 1]],
    [[5, 0.5], [4, 0.5], [3, 0.5], [2, 0.5], [3, 1], [1, 1]],
    [[0, 0.5], [2, 0.5], [4, 0.5], [2, 0.5], [3, 0.5], [2, 0.5], [1, 1]],
    [[0, 1.5], [1, 0.5], [0, 2]],
  ],
  fiddle: [
    [[4, 1.5], [3, 0.5], [2, 1], [3, 1]],
    [[4, 0.5], [5, 0.5], [4, 0.5], [3, 0.5], [2, 2]],
    [[5, 1.5], [6, 0.5], [7, 1], [6, 1]],
    [[5, 0.5], [4, 0.5], [3, 1], [4, 2]],
    [[2, 0.5], [3, 0.5], [4, 1], [6, 0.5], [5, 0.5], [4, 1]],
    [[3, 0.5], [2, 0.5], [1, 1], [2, 0.5], [3, 0.5], [1, 1]],
    [[0, 1.5], [2, 0.5], [3, 0.5], [2, 0.5], [1, 1]],
    [[0, 3], [-1, 1]],
  ],
  flute: [
    [[2, 0.5], [4, 0.5], [5, 1], [4, 1], [2, 1]],
    [[3, 0.5], [2, 0.5], [1, 1], [2, 2]],
    [[2, 0.5], [4, 0.5], [5, 0.5], [6, 0.5], [7, 1], [5, 1]],
    [[4, 1], [3, 0.5], [4, 0.5], [2, 2]],
    [[6, 1], [5, 0.5], [4, 0.5], [5, 1], [3, 1]],
    [[4, 0.5], [3, 0.5], [2, 1], [1, 1], [-1, 1]],
    [[1, 0.5], [2, 0.5], [3, 0.5], [4, 0.5], [3, 1], [1, 1]],
    [[0, 2], [2, 1], [0, 1]],
  ],
  // under a play: a drum, a pipe, and room to hear the words
  play: [
    [[0, 0.5], [0, 0.5], [2, 1], [-1, 2]],
    [[3, 0.5], [2, 0.5], [1, 1], [-1, 2]],
    [[0, 0.5], [0, 0.5], [4, 1], [3, 1], [-1, 1]],
    [[2, 0.5], [1, 0.5], [0, 1], [-1, 2]],
  ],
  /* The Underthing: a small slow three, sixteen bars and four of quiet. It
     stops one note short of home. Only in Mantle is the last bar `HOMED`. */
  under: [
    [[5, 2], [7, 1]], [[8, 2], [7, 1]], [[5, 1], [4, 1], [3, 1]], [[4, 3]],
    [[5, 2], [7, 1]], [[8, 2], [10, 1]], [[9, 1], [8, 1], [7, 1]], [[8, 3]],
    [[6, 2], [8, 1]], [[7, 2], [5, 1]], [[6, 1], [5, 1], [4, 1]], [[3, 2], [1, 1]],
    [[4, 2], [5, 1]], [[6, 2], [4, 1]], [[5, 1], [4, 1], [2, 1]], [[4, 3]],
    [[-1, 3]], [[-1, 3]], [[-1, 3]], [[-1, 3]],
  ],
};
const HOMED = [[3, 3]];

/* How each kind of room in `warren.js` plays that one tune. `lead` is who has
   it and `up` how far from where it is written; `bars` leaves some of it out;
   `echo` is how many times the room gives a note back; `hum` the pipes, `pad`
   the bowed notes, `lute` a figure under it. `slow` is half speed. */
const UNDER = {
  pipes: { lead: 'glass', up: 2, vol: 0.8, bars: b => b % 8 < 4, echo: 2, hum: 1 },
  canyon: { lead: 'glass', up: 2, vol: 1, echo: 2, hum: 0.5, pad: 1 },
  leaves: { lead: 'glass', up: 2, vol: 0.9, echo: 1, hum: 0.3, pad: 0.6, turn: 1 },
  home: { lead: 'glass', up: 2, vol: 0.8, echo: 0, pad: 0.5, lute: 1, homed: true },
  water: { lead: 'glass', up: 4, vol: 0.7, bars: b => b % 4 < 2, echo: 1, hum: 0.5, pad: 0.4 },
  props: { lead: 'lute', up: 1, vol: 1, echo: 0, hum: 0.5, pad: 0.4 },
  rubble: { lead: 'lute', up: 1, vol: 0.7, bars: b => b % 8 < 4, echo: 1, hum: 0.7 },
  cracks: { lead: 'lute', up: 1, vol: 0.8, bars: b => b % 4 === 0, echo: 3, hum: 1.3 },
  machines: { lead: 'horn', up: 0.5, vol: 1, echo: 1, hum: 0.8, pad: 1, slow: true, iron: true },
  wind: { lead: 'breath', up: 1, vol: 0.9, bars: b => b % 8 < 3, echo: 2, hum: 1.1 },
};


/* Chord sets per mood. Each entry: [root notes for the pad, scale degrees].
   The road music leans on the plucked voice and a thin bowed line under it —
   lute and fiddle rather than orchestra, which is what the inns here keep. */
const MOODS = {
  field: {
    bpm: 68, chords: [['C3', 'G3', 'E4'], ['A2', 'E3', 'C4'], ['F2', 'C3', 'A3'], ['G2', 'D3', 'B3']],
    scale: ['C4', 'D4', 'E4', 'G4', 'A4', 'C5', 'D5', 'E5', 'G5'],
    harp: 0.92, flute: 0.26, strings: 0.42, bright: 1.0,
  },
  night: {
    bpm: 52, chords: [['A2', 'E3', 'C4'], ['F2', 'C3', 'A3'], ['D2', 'A2', 'F3'], ['E2', 'B2', 'G3']],
    scale: ['A3', 'C4', 'D4', 'E4', 'G4', 'A4', 'C5', 'D5'],
    harp: 0.52, flute: 0.34, strings: 0.6, bright: 0.52,
  },
  combat: {
    bpm: 132, chords: [['D2', 'A2', 'F3'], ['D2', 'A2', 'F3'], ['A#1', 'F2', 'D3'], ['C2', 'G2', 'E3']],
    scale: ['D4', 'E4', 'F4', 'A4', 'A#4', 'D5', 'E5', 'F5'],
    harp: 0.44, flute: 0.14, strings: 0.86, bright: 0.68, drums: true,
  },
  delve: {
    bpm: 46, chords: [['D2', 'A2', 'E3'], ['D2', 'A2', 'E3'], ['C2', 'G2', 'D3'], ['C2', 'G2', 'D3']],
    scale: ['D4', 'E4', 'F#4', 'A4', 'B4', 'D5', 'E5'],
    harp: 0.2, flute: 0.25, strings: 0.4, bright: 0.3, bell: true,
  },
  inn: {
    bpm: 104, chords: [['G2', 'D3', 'B3'], ['C3', 'G3', 'E4'], ['D3', 'A3', 'F#4'], ['G2', 'D3', 'B3']],
    scale: ['G4', 'A4', 'B4', 'D5', 'E5', 'G5'],
    harp: 1.05, flute: 0.42, strings: 0.5, bright: 1.15,
  },
  university: {
    bpm: 108, chords: [['C2', 'G2', 'D#3'], ['A#1', 'F2', 'C#3'], ['G#1', 'D#2', 'B2'], ['G1', 'D2', 'A#2']],
    scale: ['C4', 'D#4', 'F4', 'G4', 'G#4', 'C5', 'D#5'],
    harp: 0.34, flute: 0.12, strings: 0.95, bright: 0.42, drums: true,
  },
  /* `solo` is one player in a room and nothing else: no strings, no bass,
     only their own instrument. `quiet` is nobody playing. */
  lute: {
    bpm: 84, chords: [['D3', 'A3', 'F4'], ['C3', 'G3', 'E4'], ['A#2', 'F3', 'D4'], ['A2', 'E3', 'C#4']],
    scale: ['D4', 'E4', 'F4', 'G4', 'A4', 'A#4', 'C5', 'D5'], solo: 'lute', harp: 0, strings: 0, bright: 1.0,
  },
  fiddle: {
    bpm: 72, chords: [['A2', 'E3', 'C4'], ['G2', 'D3', 'B3'], ['F2', 'C3', 'A3'], ['E2', 'B2', 'G#3']],
    scale: ['A3', 'B3', 'C4', 'D4', 'E4', 'F4', 'G4', 'A4'], solo: 'fiddle', harp: 0, strings: 0, bright: 0.8,
  },
  flute: {
    bpm: 96, chords: [['G2', 'D3', 'B3'], ['C3', 'G3', 'E4'], ['G2', 'D3', 'B3'], ['D3', 'A3', 'F#4']],
    scale: ['D5', 'E5', 'F#5', 'G5', 'A5', 'B5', 'D6', 'E6'], solo: 'flute', harp: 0, strings: 0, bright: 0.8,
  },
  play: {
    bpm: 88, chords: [['D2', 'A2', 'F3'], ['D2', 'A2', 'F3'], ['G2', 'D3', 'B3'], ['A2', 'E3', 'C#4']],
    scale: ['D4', 'E4', 'F4', 'G4', 'A4', 'C5', 'D5'], solo: 'flute', soft: 0.35, tabor: true, harp: 0, strings: 0, bright: 0.6,
  },
  // the Underthing: `three` in a bar, and arranged by the room (`UNDER`)
  under: {
    bpm: 63, three: true, chords: ['D', 'G', 'Bm', 'A', 'D', 'G', 'A', 'Bm', 'Em', 'D', 'C', 'G', 'Em', 'C', 'A', 'A', 'D', 'A', 'D', 'A'].map(c => ({
      D: ['D3', 'A3', 'F#4'], G: ['G2', 'D3', 'B3'], Bm: ['B2', 'F#3', 'D4'], A: ['A2', 'E3', 'B3'], Em: ['E3', 'B3', 'G4'], C: ['C3', 'G3', 'E4'],
    }[c])),
    scale: ['A3', 'B3', 'C#4', 'D4', 'E4', 'F#4', 'G4', 'A4', 'B4', 'C#5', 'D5'], harp: 0, strings: 0, bright: 0.6,
  },
  quiet: { bpm: 80, chords: [['C3']], scale: ['C4'], quiet: true, harp: 0, strings: 0, bright: 0 },
};
// and the tune of each place, from `tunes.js`
Object.assign(MOODS, TUNES);
// and where a place has a whole score, that instead
for (const k in SCORES) MOODS[k] = { bpm: SCORES[k].bpm, score: SCORES[k] };
const barsOf = m => m.bars || (m.bars = compile(m.score));
/** How long a piece takes to play through, in seconds. */
export const lengthOf = mood => THEMES[mood].length * 4 * 60 / MOODS[mood].bpm;
/** What there is to play, for `checks/audio.test.mjs`. */
export const MOOD_NAMES = Object.keys(MOODS), UNDER_KINDS = Object.keys(UNDER);


/* A second of silence as a data URI, built rather than pasted — a
   literal long enough not to retrigger hundreds of times a second is
   ten kilobytes of base64, and a two-sample one loops pathologically.
   8-bit unsigned mono at 8 kHz; silence is 0x80, not zero. */
function silentWav(seconds) {
  const rate = 8000, n = rate * seconds, len = 44 + n;
  const b = new Uint8Array(len), v = new DataView(b.buffer);
  const tag = (off, str) => { for (let i = 0; i < str.length; i++) b[off + i] = str.charCodeAt(i); };
  tag(0, 'RIFF'); v.setUint32(4, len - 8, true); tag(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);        // fmt chunk size
  v.setUint16(20, 1, true);         // PCM
  v.setUint16(22, 1, true);         // mono
  v.setUint32(24, rate, true);
  v.setUint32(28, rate, true);      // byte rate: 1 byte per sample
  v.setUint16(32, 1, true);         // block align
  v.setUint16(34, 8, true);         // bits
  tag(36, 'data'); v.setUint32(40, n, true);
  b.fill(0x80, 44);
  let s = '';
  for (let i = 0; i < len; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return 'data:audio/wav;base64,' + btoa(s);
}

const ORCH = 0.6;                            // the orchestra beside everything else

export class Score {
  constructor() {
    this.ctx = null;
    this.mood = null;
    this.pendingMood = 'field';
    this.timer = null;
    this.bar = 0;
    this.place = 'pipes';                    // which room of the Underthing
    this.near = 0;                           // and how near Auri is, 0 to 1
    this.muted = false;
    this.musicVol = 0.42;
    this.sfxVol = 0.85;
  }

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this._unlockForPhone();
    const ctx = this.ctx = new AC();

    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 24; comp.ratio.value = 4;
    this.master.connect(comp); comp.connect(ctx.destination);

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = this.musicVol;
    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = this.sfxVol;

    // a plate-ish reverb keeps everything in one room
    this.verb = ctx.createConvolver();
    this.verb.buffer = this._impulse(2.6, 2.4);
    this.verbGain = ctx.createGain();
    this.verbGain.gain.value = 0.3;
    this.verb.connect(this.verbGain);
    this.verbGain.connect(this.master);

    /* Plucked strings in a room have almost nothing left above a few
       kilohertz; additive synthesis has far too much, and that excess is
       what reads as harsh. A gentle shelf and a lowpass take it off. */
    this.musicTone = ctx.createBiquadFilter();
    this.musicTone.type = 'lowpass';
    this.musicTone.frequency.value = 3400;
    this.musicTone.Q.value = 0.5;
    this.musicAir = ctx.createBiquadFilter();
    this.musicAir.type = 'highshelf';
    this.musicAir.frequency.value = 2200;
    this.musicAir.gain.value = -7;
    this.musicBus.connect(this.musicAir);
    this.musicAir.connect(this.musicTone);
    this.musicTone.connect(this.master);
    this.musicBus.connect(this.verb);
    this.sfxBus.connect(this.master);
    const sfxVerb = ctx.createGain();
    sfxVerb.gain.value = 0.22;
    this.sfxBus.connect(sfxVerb);
    sfxVerb.connect(this.verb);

    /* The orchestra has a hall of its own, and none of the filters: those are
       there for the glare of plucked strings, and would take its air away. */
    this.orchBus = ctx.createGain();
    this.orchBus.gain.value = this.musicVol * ORCH;
    this.orchBus.connect(this.master);
    this.orch = new Orchestra(ctx, this.orchBus);

    this.noiseBuf = this._noise(2.0);
    this._startWindBed();
    this._startMusic();
  }

  // after a call or the lock button an iPhone says 'interrupted', not 'suspended'
  resume() {
    if (!this.ctx || this.ctx.state === 'running') return;
    const p = this.ctx.resume();
    if (p && p.catch) p.catch(() => {});
  }

  /* ----------------------------------------------------------
     Getting a phone to make a sound at all.

     Two separate problems, neither of which exists on a desktop:

     1. iOS silences Web Audio outright when the ring/silent switch is
        on — unless the page has declared itself to be media playback
        rather than incidental UI noise. `navigator.audioSession` says
        so directly on iOS 16.4 and later. Before that the only way to
        say it is to actually be playing an <audio> element, so a
        looping silent clip stands in; it costs nothing and the data
        URI keeps it inside the artifact's CSP.
     2. The context is suspended whenever the tab goes to the
        background, which on a phone is every time a call, a
        notification or the lock button happens — and nothing was ever
        waking it back up. `armWake` below does.
     ---------------------------------------------------------- */
  _unlockForPhone() {
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
    } catch (e) { /* not supported; the silent clip below is the fallback */ }
    try {
      if (!this._silent) {
        const a = this._silent = new Audio(silentWav(1));
        a.loop = true;
        a.volume = 0.0001;
        a.setAttribute('playsinline', '');
      }
      const p = this._silent.play();
      if (p && p.catch) p.catch(() => {});
    } catch (e) { /* no media element, or the CSP refused it */ }
  }

  /** Wake the context on any touch, and whenever the tab comes back. */
  armWake(canvas) {
    if (this._armed) return;
    this._armed = true;
    const wake = () => {
      this.resume();
      if (this._silent && this._silent.paused) {
        const p = this._silent.play();
        if (p && p.catch) p.catch(() => {});
      }
    };
    // Safari lets a finger start sound as it lifts, not as it lands
    for (const ev of ['pointerdown', 'pointerup', 'touchend']) {
      addEventListener(ev, wake, { capture: true, passive: true });
      if (canvas) canvas.addEventListener(ev, wake, { passive: true });
    }
    /* Having said it is media, the page would go on playing in your pocket. */
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) { wake(); return; }
      if (this._silent) this._silent.pause();
      if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
    });
  }
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : 0.9; }
  setMusicVolume(v) { this.musicVol = v; if (this.musicBus) { this.musicBus.gain.value = v; this.orchBus.gain.value = v * ORCH; } }

  _impulse(seconds, decay) {
    const rate = this.ctx.sampleRate, len = Math.floor(rate * seconds);
    const buf = this.ctx.createBuffer(2, len, rate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
    }
    return buf;
  }

  _noise(seconds) {
    const rate = this.ctx.sampleRate, len = Math.floor(rate * seconds);
    const buf = this.ctx.createBuffer(1, len, rate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  /* ---------------- ambient wind ---------------- */
  _startWindBed() {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 0.8;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 120;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.05;
    src.connect(lp); lp.connect(hp); hp.connect(this.windGain);
    this.windGain.connect(this.master);
    src.start();
    this.windFilter = lp;

    // slow swells
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain); lfoGain.connect(lp.frequency);
    lfo.start();

    // rain layer, muted until it rains
    const rsrc = ctx.createBufferSource();
    rsrc.buffer = this.noiseBuf; rsrc.loop = true;
    const rhp = ctx.createBiquadFilter();
    rhp.type = 'highpass'; rhp.frequency.value = 1400;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0;
    rsrc.connect(rhp); rhp.connect(this.rainGain);
    this.rainGain.connect(this.master);
    rsrc.start();
  }

  setWeather(rain, windSpeed = 0.5) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.rainGain.gain.setTargetAtTime(rain * 0.035, t, 1.5);
    this.windGain.gain.setTargetAtTime(0.035 + windSpeed * 0.05, t, 2.0);
  }

  /* ---------------- voices ---------------- */
  /* A lute, built from what actually makes a plucked string sound like
     an object rather than an oscillator:

       · partials are stretched, not exact multiples — real strings are
         stiff, so the upper ones run sharp
       · each one decays at its own rate, the high ones first, which is
         why a note darkens as it rings
       · the pitch starts a touch sharp and settles, because a plucked
         string is under extra tension at the moment of release
       · the soundbox rings around 230 Hz regardless of the note
       · nothing is identical twice: tension, brightness and the exact
         tuning of each course drift from pluck to pluck

     Those irregularities are the whole difference. Perfectly repeated,
     perfectly harmonic notes are what the ear files as a synthesiser. */
  _pluck(freq, t, dur, vol = 0.07, bright = 1) {
    if (!this.ctx || !freq) return;
    const R = (a2, b2) => a2 + Math.random() * (b2 - a2);

    // this pluck's own character
    const hard = R(0.78, 1.22);                 // how hard it was struck
    const tone = bright * R(0.86, 1.14);
    const B = 0.0009;                            // string stiffness

    // decay factors are multiples of the note length now, so a string
    // rings on past its own note the way a real one does
    const partials = [
      [1, 1.00, 1.85],
      [2, 0.20 * tone, 1.25],
      [3, 0.10 * tone, 0.85],
      [4, 0.055 * tone, 0.58],
      [5, 0.035 * tone, 0.42],
      [6, 0.015 * tone, 0.32],
    ];

    for (const [n, amp, decay] of partials) {
      // stretched: the nth partial sits above n times the fundamental
      const f = freq * n * Math.sqrt(1 + B * n * n);
      if (f > 5200) continue;          // nothing up there but glare
      const d = Math.min(5.0, Math.max(0.18, dur * decay * R(0.9, 1.1)));
      // the two strings of a course, never quite together
      const courses = n <= 2 ? [R(-7, -3), R(3, 7)] : [R(-2, 2)];
      for (const cents of courses) {
        this._voice(f, t, d, {
          type: n === 1 ? 'triangle' : 'sine',
          vol: vol * amp * hard * (courses.length > 1 ? 0.55 : 1),
          attack: 0.004 + 0.004 * (1 - hard * 0.5),   // not a click
          release: d * 0.97,
          detune: cents,
          // the string settles back as the extra tension comes off
          slide: n === 1 ? R(0.9975, 0.9992) : 0,
        });
      }
    }

    // the soundbox: the same low ring under every note, barely there
    /* The soundbox is not one note. A lute body has the air resonance
       low down, the top plate above it and a broader bloom higher still;
       spreading the ring across all three is what gives it width instead
       of a single hum under everything. */
    const bodyD = Math.min(2.2, dur * 1.4);
    for (const [bf, ba, bq] of [[118, 0.13, 1.6], [232, 0.22, 1.4], [412, 0.12, 1.1]]) {
      this._voice(bf * R(0.985, 1.015), t, bodyD, {
        type: 'sine', vol: vol * ba * hard, attack: 0.012,
        release: bodyD * 0.95, filter: bf * 2.6, q: bq,
      });
    }

    // the nail leaving the string: brief, and pitched by the note
    this._noiseHit(t, 0.016, {
      vol: vol * 0.16 * hard, hp: Math.min(900, freq * 1.1), lp: 2600, bus: this.musicBus,
    });
  }

  _voice(freq, t, dur, {
    type = 'sine', vol = 0.1, attack = 0.02, release = 0.3, filter = 0, q = 1,
    detune = 0, bus = null, vibrato = 0, slide = 0,
  } = {}) {
    if (!this.ctx || !freq) return;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
    if (detune) o.detune.setValueAtTime(detune, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + attack);
    g.gain.setValueAtTime(Math.max(0.0002, vol), t + Math.max(attack, dur - release));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o;
    if (filter) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.setValueAtTime(filter, t); f.Q.value = q;
      o.connect(f); node = f;
    }
    node.connect(g);
    g.connect(bus || this.musicBus);
    if (vibrato) {
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 5.2;
      const lg = ctx.createGain();
      lg.gain.value = vibrato;
      lfo.connect(lg); lg.connect(o.frequency);
      lfo.start(t); lfo.stop(t + dur + 0.1);
    }
    o.start(t); o.stop(t + dur + 0.05);
  }

  _noiseHit(t, dur, { vol = 0.3, hp = 300, lp = 7000, bus = null, q = 1 } = {}) {
    if (!this.ctx) return;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const f1 = this.ctx.createBiquadFilter(); f1.type = 'highpass'; f1.frequency.value = hp;
    const f2 = this.ctx.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = lp; f2.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f1); f1.connect(f2); f2.connect(g);
    g.connect(bus || this.sfxBus);
    s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }

  /* ---------------- the score ---------------- */
  setMood(name, now = false) {
    if (!MOODS[name]) return;
    if (name !== this.pendingMood || !this._asked) { this._asked = true; this._rehearse(name); }
    this.pendingMood = name;
    if (!this.mood) this.mood = name;
    /* Somebody has started playing, or stopped: from the first bar, and not
       when the tune before it is ready to give way. */
    if (now && this.ctx) { this.mood = name; this.bar = 0; this.nextBar = this.ctx.currentTime + 0.15; }
  }

  /* A score needs its players first. They are drawn a few milliseconds at a
     time while the music before goes on, and it gives way when they are ready. */
  _rehearse(name) {
    const m = MOODS[name];
    if (!m.score || !this.orch) return;
    this.orch.want(barsOf(m).flatMap(b => b.notes));
    if (this._drawing) return;
    this._drawing = true;
    const go = () => { if (this.orch.work(3)) this._drawing = false; else setTimeout(go, 14); };
    go();
  }

  /** Where he is in the Underthing: the tune goes on, and is played as that
      kind of room plays it from the next bar. Auri hums it when he is by her. */
  setPlace(kind, near = 0) {
    if (UNDER[kind]) this.place = kind;
    this.near = near;
  }

  /* ---------------- a room with people in it ----------------
     Talk, with no words in it: noise through three narrow bands about where
     vowels are, each swelling and falling by itself. */
  setRoom(talk, fire = 0) {
    this._fire = fire;
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    if (!this.talkGain) {
      this.talkGain = ctx.createGain(); this.talkGain.gain.value = 0; this.talkGain.connect(this.sfxBus);
      for (const [f, q, rate, pan] of [[310, 3.2, 0.61, -0.5], [560, 4.0, 0.83, 0.45], [1050, 4.5, 1.13, 0]]) {
        const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain();
        src.buffer = this.noiseBuf; src.loop = true; src.playbackRate.value = 0.7 + rate * 0.2;
        bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
        g.gain.value = f > 1000 ? 0.16 : 0.5; lfo.frequency.value = rate * 2.3; depth.gain.value = g.gain.value * 0.55;
        lfo.connect(depth); depth.connect(g.gain); src.connect(bp); bp.connect(g);
        if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(this.talkGain); } else g.connect(this.talkGain);
        src.start(0, Math.random()); lfo.start();
      }
    }
    this.talkGain.gain.setTargetAtTime(talk * 0.16, t, 0.7);
    if (fire > 0 || talk > 0) { this.windGain.gain.setTargetAtTime(0.004, t, 0.6); this.rainGain.gain.setTargetAtTime(0, t, 0.6); }
  }

  /** A crackle from the hearth, now and then. */
  crackle(vol = 1) {
    if (!this.ctx || !vol) return;
    const t = this.ctx.currentTime;
    for (let i = 0, n = 1 + Math.random() * 3; i < n; i++) this._noiseHit(t + Math.random() * 0.2, 0.012 + Math.random() * 0.03, { vol: vol * (0.03 + Math.random() * 0.05), hp: 900, lp: 5200 });
  }

  /** `many` pairs of hands, for `secs` seconds. */
  applause(many = 1, secs = 3.2) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, n = Math.round(secs * 34 * many);
    for (let i = 0; i < n; i++) {
      const f = Math.random(), at = f * secs, k = Math.min(1, at / 0.25) * Math.min(1, (secs - at) / (secs * 0.55));
      this._noiseHit(t + at, 0.03 + Math.random() * 0.02, { vol: 0.055 * k * (0.5 + Math.random()), hp: 500 + Math.random() * 500, lp: 1900 + Math.random() * 2200 });
    }
  }

  /** One note of a tune somebody is playing, on the instrument they have. */
  sound(what, f, t, dur, vol = 1, bright = 1) {
    if (what === 'lute') { this._pluck(f, t, Math.min(dur * 1.5, 2.6), 0.10 * vol, bright); return; }
    if (what === 'fiddle') {
      for (const [k, a] of [[1, 0.05], [2, 0.014]]) this._voice(f * k, t, dur * 1.03, { type: 'sawtooth', vol: a * vol, attack: 0.07, release: Math.min(0.16, dur * 0.4), filter: 1900, q: 0.8, detune: k * 2, vibrato: dur > 0.5 ? f * 0.006 : 0 });
      this._noiseHit(t, 0.05, { vol: 0.012 * vol, hp: 1500, lp: 4200, bus: this.musicBus });
      return;
    }
    this._voice(f, t, dur * 0.97, { type: 'sine', vol: 0.085 * vol, attack: 0.05, release: Math.min(0.12, dur * 0.35), vibrato: dur > 0.6 ? f * 0.005 : 0 });
    this._voice(f * 2, t, dur * 0.95, { type: 'triangle', vol: 0.014 * vol, attack: 0.06, release: 0.1 });
    this._noiseHit(t, 0.09, { vol: 0.012 * vol, hp: 2400, lp: 6000, bus: this.musicBus });
  }

  _startMusic() {
    this.mood = this.pendingMood;
    this.nextBar = this.ctx.currentTime + 0.2;
    this.bar = 0;
    const tick = () => {
      if (!this.ctx) return;
      const horizon = this.ctx.currentTime + 1.5;
      let guard = 0;
      while (this.nextBar < horizon && guard++ < 8) {
        this._nextBar();
      }
      this.timer = setTimeout(tick, 320);
    };
    tick();
  }

  _nextBar() {
    this._scheduleBar(this.nextBar);
    const m = MOODS[this.mood];
    this.nextBar += m.score ? barsOf(m)[(this.bar - 1) % barsOf(m).length].secs : (60 / m.bpm) * (m.three ? 3 : 4);
  }

  _scheduleBar(t) {
    // a mood change lands on a bar line, never mid-phrase
    const next = MOODS[this.pendingMood];
    if (this.pendingMood !== this.mood && this.bar % 2 === 0 && !(next.score && this.orch && !this.orch.ready)) {
      if (MOODS[this.mood].score) this._left = { mood: this.mood, bar: this.bar, t };
      this.mood = this.pendingMood;
      // a place begins at the beginning, unless he was only gone for a fight
      const back = this._left && this._left.mood === this.mood && t - this._left.t < 90;
      if (next.tune) this.bar = 0;
      if (next.score) { const bars = barsOf(next); this.bar = back ? bars[this._left.bar % bars.length].from : 0; if (this.orch) this.orch.trim(); }
    }
    const m = MOODS[this.mood];
    if (m.score) {
      const b = barsOf(m)[this.bar++ % barsOf(m).length];
      if (this.orch) for (const [who, midi, at, len, loud, to] of b.notes) this.orch.play(who, midi, t + at + 0.02 + Math.random() * 0.016, len, loud * (0.94 + Math.random() * 0.1), to);
      return;
    }
    const beat = 60 / m.bpm;
    const barLen = beat * 4;
    const chord = m.chords[this.bar % m.chords.length];
    const nextChord = m.chords[(this.bar + 1) % m.chords.length];
    if (m.quiet) { this.bar++; return; }
    if (m.tune) { this._placeBar(t, beat, m); this.bar++; return; }
    if (m.three) { this._underBar(t, beat, m); this.bar++; return; }
    // a piece is played once: the bars after it would be heard under the clapping
    if (m.solo) { if (m.tabor || this.bar < THEMES[this.mood].length) this._soloBar(t, beat, m, chord); this.bar++; return; }

    // strings: a sustained bed with a slow swell
    for (let i = 0; i < chord.length; i++) {
      const f = N(chord[i]);
      this._voice(f, t, barLen * 1.05, {
        type: 'sawtooth', vol: 0.028 * m.strings, attack: barLen * 0.35, release: barLen * 0.5,
        filter: 420 + m.bright * 520, q: 0.7, detune: -5,
      });
      this._voice(f, t, barLen * 1.05, {
        type: 'sawtooth', vol: 0.022 * m.strings, attack: barLen * 0.4, release: barLen * 0.5,
        filter: 380 + m.bright * 460, q: 0.7, detune: 7,
      });
      // a soft octave shimmer on top
      if (i === chord.length - 1) {
        this._voice(f * 2, t + beat * 0.5, barLen * 0.8, {
          type: 'triangle', vol: 0.014 * m.bright, attack: beat * 0.8, release: beat,
        });
      }
    }

    // bass
    this._voice(N(chord[0]) / 2, t, barLen * 0.95, {
      type: 'triangle', vol: 0.085, attack: 0.04, release: beat * 1.2, filter: 300,
    });

    /* the tune: this mood's written theme, one bar of it per bar */
    const theme = THEMES[this.mood] || THEMES.field;
    const line = theme[this.bar % theme.length];
    let when = t;
    for (const [deg, beats] of line) {
      const dur = beat * beats;
      if (deg >= 0) {
        const idx = Math.max(0, Math.min(m.scale.length - 1, deg));
        // every second pass lifts the phrase an octave, so a repeat is
        // heard as a repeat rather than as a loop
        const oct = (Math.floor(this.bar / theme.length) % 2 === 1 && m.bright > 0.6) ? 2 : 1;
        this._pluck(N(m.scale[idx]) * oct, when, Math.min(dur, 2.2), 0.075, m.bright);
      }
      when += dur;
    }

    /* accompaniment on the off-beats, filling the gaps in the tune rather
       than sounding underneath it */
    if (m.harp > 0.2) {
      for (let b = 0; b < 4; b++) {
        const at = t + b * beat + beat * 0.5;
        const c = chord[(b + 1) % chord.length];
        this._pluck(N(c) * (b % 2 ? 2 : 1), at, beat * 0.45, 0.026 * m.harp, m.bright * 0.8);
      }
    }

    if (m.bell && this.bar % 2 === 0) {
      const f = N(m.scale[Math.floor(Math.random() * m.scale.length)]) * 2;
      this._voice(f, t + beat * 2, 3.4, { type: 'sine', vol: 0.05, attack: 0.005, release: 3.0 });
      this._voice(f * 2.01, t + beat * 2, 2.2, { type: 'sine', vol: 0.02, attack: 0.005, release: 2.0 });
    }

    if (m.drums) {
      for (let b = 0; b < 4; b++) {
        const when = t + b * beat;
        if (b % 2 === 0) {
          this._voice(58, when, 0.3, { type: 'sine', vol: 0.22, attack: 0.002, release: 0.28, slide: 0.55, bus: this.musicBus });
        }
        if (b === 1 || b === 3) this._noiseHit(when, 0.18, { vol: 0.12, hp: 900, lp: 7000, bus: this.musicBus });
        this._noiseHit(when + beat * 0.5, 0.05, { vol: 0.035, hp: 5000, bus: this.musicBus });
      }
    }
    this.bar++;
  }

  /* A bar from one player. A lute keeps itself company, a fiddle leans on an
     open string under the long notes, and a pipe has only itself. */
  _soloBar(t, beat, m, chord) {
    const theme = THEMES[this.mood], line = theme[this.bar % theme.length], vol = m.soft || 1;
    let when = t;
    for (const [deg, beats] of line) {
      if (deg >= 0) this.sound(m.solo, N(m.scale[Math.min(deg, m.scale.length - 1)]), when, beat * beats, vol, m.bright);
      when += beat * beats;
    }
    if (m.solo === 'lute') for (let b = 0; b < 4; b++) {
      this._pluck(N(chord[b % 2 ? 1 + (b >> 1) : 0]) * (b ? 1 : 0.5), t + b * beat, beat * 1.4, 0.042, 0.8);
      if (this.bar > 3) this._pluck(N(chord[2]), t + (b + 0.5) * beat, beat * 0.7, 0.026, 0.8);
    }
    if (m.solo === 'fiddle') this._voice(N(chord[0]) * 2, t, beat * 3.9, { type: 'sawtooth', vol: 0.014, attack: 0.3, release: beat, filter: 900, q: 0.7 });
    if (m.tabor) for (const b of [0, 1.5, 2, 3]) { this._noiseHit(t + b * beat, 0.09, { vol: 0.05, hp: 120, lp: 900, bus: this.musicBus }); this._voice(130, t + b * beat, 0.12, { type: 'sine', vol: 0.05, attack: 0.002, release: 0.11, slide: 0.7 }); }
  }

  /* ---------------- the Underthing ----------------
     A glass rung with a fingertip: nearly all one note, slow to go. */
  _glass(f, t, dur, vol) {
    for (const [n, a, d, cents] of [[1, 1, 1, -3], [1, 0.5, 0.8, 4], [2, 0.16, 0.55, 0], [4.1, 0.05, 0.2, 0]]) {
      if (f * n > 5000) continue;
      this._voice(f * n, t, dur * d, { type: 'sine', vol: vol * a, attack: 0.012, release: dur * d * 0.96, detune: cents });
    }
  }

  /** Somebody humming to herself, with her mouth shut. */
  _hum(f, t, dur, vol) {
    this._voice(f, t, dur, { type: 'triangle', vol, attack: 0.14, release: Math.min(0.3, dur * 0.4), filter: 760, q: 0.8, vibrato: dur > 1.2 ? f * 0.007 : f * 0.003 });
    this._voice(f * 2, t, dur * 0.95, { type: 'sine', vol: vol * 0.10, attack: 0.18, release: Math.min(0.3, dur * 0.4) });
  }

  /** One note of a tune, by whoever has it. */
  _say(lead, f, t, dur, vol) {
    if (lead === 'fiddle' || lead === 'flute') this.sound(lead, f, t, dur, vol);
    else if (lead === 'reed') {          // pinched, and not quite in tune with itself
      for (const cents of [-9, 8]) this._voice(f, t, dur * 0.98, { type: 'square', vol: 0.022 * vol, attack: 0.035, release: Math.min(0.12, dur * 0.35), filter: 1500, q: 1.6, detune: cents });
    } else if (lead === 'glass') this._glass(f, t, Math.max(2.4, dur * 1.7), 0.08 * vol);
    else if (lead === 'lute') this._pluck(f, t, Math.min(dur * 1.5, 2.6), 0.115 * vol, 0.6);
    else if (lead === 'horn') {          // big, and a long way off
      for (const cents of [-6, 6]) this._voice(f, t, dur * 1.08, { type: 'sawtooth', vol: 0.048 * vol, attack: 0.35, release: dur * 0.5, filter: 520, q: 0.6, detune: cents });
      this._voice(f * 2, t, dur, { type: 'sine', vol: 0.02 * vol, attack: 0.4, release: dur * 0.5 });
    } else {                             // the wind, finding a hole to blow across
      this._voice(f, t, dur * 1.05, { type: 'sine', vol: 0.08 * vol, attack: 0.3, release: dur * 0.45, vibrato: f * 0.006 });
      this._voice(f * 2, t, dur, { type: 'triangle', vol: 0.008 * vol, attack: 0.35, release: dur * 0.45 });
      this._noiseHit(t, dur * 0.8, { vol: 0.016 * vol, hp: f * 1.5, lp: f * 4, bus: this.musicBus });
    }
  }

  /** An iron bell: its partials do not agree. */
  _bell(f, t, vol) {
    for (const [n, a, d] of [[1, 1, 5], [2, 0.5, 3.6], [2.4, 0.4, 2.8], [3.0, 0.2, 2.0], [5.4, 0.08, 0.7]]) this._voice(f * n, t, d, { type: 'sine', vol: 0.05 * vol * a, attack: 0.006, release: d * 0.97 });
  }

  /** Two notes that are always there, leaning on each other. */
  _drone(pair, t, long, vol) {
    pair.forEach((n, i) => { for (const cents of [-5, 6]) this._voice(N(n), t, long * 1.5, { type: 'triangle', vol: 0.028 * (i ? 0.45 : 1) * vol, attack: long * 0.45, release: long * 0.6, filter: 520, detune: cents + Math.random() * 4 - 2 }); });
  }

  /** Bowed notes, one bar long. */
  _pad(notes, t, long, vol) {
    notes.forEach((f, i) => this._voice(f, t, long * 1.15, { type: 'sawtooth', vol: 0.020 * vol, attack: long * 0.4, release: long * 0.5, filter: 620, q: 0.6, detune: i * 5 - 5 }));
  }

  /* ---------------- a place ----------------
     A bar of the tune in `tunes.js` that belongs to wherever he is. */
  _placeBar(t, beat, m) {
    const at = this.bar % m.tune.length, pass = Math.floor(this.bar / m.tune.length), long = beat * (m.three ? 3 : 4);
    const notes = CHORDS[m.chords[at]].map(N), lead = pass % 2 && m.then || m.lead, late = () => Math.random() * 0.02;
    if (m.drone) this._drone(m.drone, t, long, 0.8);
    if (m.pad) this._pad(notes, t, long, m.pad);
    for (const [b, c, v] of m.comp || []) this._pluck(notes[c], t + b * beat + late(), beat * 1.3, 0.055 * v, 0.7);
    for (const b of m.drum || []) {
      this._noiseHit(t + b * beat, 0.09, { vol: b ? 0.03 : 0.045, hp: 90, lp: 700, bus: this.musicBus });
      this._voice(92, t + b * beat, 0.2, { type: 'sine', vol: b ? 0.05 : 0.08, attack: 0.002, release: 0.19, slide: 0.7 });
    }
    if (m.bell && at % m.bell[0] === m.bell[0] - 1) this._bell(N(m.bell[1]), t, m.bell[2]);
    let when = t;
    for (const [deg, beats] of m.tune[at]) {
      const dur = beats * beat, f = N(m.scale[deg]) * m.up, v = m.vol * (0.9 + Math.random() * 0.2);
      if (deg >= 0) {
        this._say(lead, f, when + late(), dur, v);
        if (m.fifth) this._say(lead, f / 1.5, when + late(), dur, v * 0.6);
      }
      when += dur;
    }
  }

  _underBar(t, beat, m) {
    const u = UNDER[this.place], theme = THEMES.under, long = beat * 3, R = (a, b) => a + Math.random() * (b - a);
    /* At half speed each bar of the tune fills two, so the second of the pair
       plays what falls in its own half. */
    const at = (u.slow ? this.bar >> 1 : this.bar) % theme.length, from = u.slow && this.bar % 2 ? 3 : 0, k = u.slow ? 2 : 1;
    const homed = u.homed && at === 15;
    const line = homed ? HOMED : theme[at], notes = m.chords[homed ? 0 : at].map(N);

    if (u.hum) this._drone(['D3', 'A3'], t, long, u.hum);          // the pipes
    if (u.pad) this._pad(notes, t, long, u.pad);
    if (u.iron && this.bar % 8 === 0) {  // something heavy, that has finished moving
      this._voice(73.4, t, 4.5, { type: 'sine', vol: 0.10, attack: 0.02, release: 4.2 });
      this._voice(203, t, 2.6, { type: 'triangle', vol: 0.022, attack: 0.01, release: 2.5 });
    }
    if (u.lute) [0, 1, 2, 1, 2].forEach((c, i) => this._pluck(notes[c], t + beat * [0, 0.5, 1, 1.5, 2][i] + R(0, 0.02), beat * 1.3, i ? 0.036 : 0.052, 0.6));
    if (u.turn) for (let i = 0; i < 6; i++) if (Math.random() < 0.6) this._glass(notes[(i + this.bar) % 3] * 4, t + beat * i / 2 + R(0, 0.05), 1.1, 0.009);

    if (!u.bars || u.bars(this.bar)) {
      let b = 0;
      for (const [deg, beats] of line) {
        const start = b * k - from, dur = beats * k * beat;
        b += beats;
        if (deg < 0 || start < 0 || start >= 3) continue;
        const f = N(m.scale[deg]) * u.up, when = t + start * beat + R(0, 0.03), v = u.vol * R(0.88, 1.08);
        this._say(u.lead, f, when, dur, v);
        for (let e = 1; e <= u.echo; e++) this._say(u.lead, f, when + e * beat * 0.75, dur * 0.8, v * 0.3 ** e);
      }
    }
    // she knows how it goes, whatever the room is doing with it
    if (this.near > 0.05 && !u.slow) {
      let b = 0;
      for (const [deg, beats] of line) {
        if (deg >= 0) this._hum(N(m.scale[deg]), t + b * beat + 0.05, beats * beat * 0.94, 0.055 * this.near);
        b += beats;
      }
    }
  }

  /* ---------------- sound effects ---------------- */
  sfx(kind, opts = {}) {
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const v = opts.vol ?? 1;
    switch (kind) {
      case 'swing':
        this._noiseHit(t, 0.16, { vol: 0.16 * v, hp: 700, lp: 5200, q: 3 });
        this._voice(620, t, 0.14, { type: 'sine', vol: 0.05 * v, attack: 0.005, release: 0.12, slide: 0.35 });
        break;
      case 'swing_heavy':
        this._noiseHit(t, 0.3, { vol: 0.22 * v, hp: 320, lp: 3600, q: 3 });
        this._voice(300, t, 0.26, { type: 'sine', vol: 0.07 * v, attack: 0.006, release: 0.22, slide: 0.3 });
        break;
      case 'hit_flesh':
        this._noiseHit(t, 0.14, { vol: 0.24 * v, hp: 160, lp: 1500 });
        this._voice(160, t, 0.14, { type: 'triangle', vol: 0.12 * v, attack: 0.002, release: 0.12, slide: 0.5 });
        break;
      case 'hit_metal':
        this._voice(1750, t, 0.4, { type: 'square', vol: 0.06 * v, attack: 0.001, release: 0.38, filter: 5200 });
        this._voice(2610, t, 0.3, { type: 'square', vol: 0.035 * v, attack: 0.001, release: 0.28 });
        this._noiseHit(t, 0.12, { vol: 0.14 * v, hp: 2600 });
        break;
      case 'parry':
        this._voice(1320, t, 0.5, { type: 'sine', vol: 0.12 * v, attack: 0.001, release: 0.48 });
        this._voice(1980, t, 0.42, { type: 'sine', vol: 0.08 * v, attack: 0.001, release: 0.4 });
        this._noiseHit(t, 0.2, { vol: 0.16 * v, hp: 3000 });
        break;
      case 'hurt':
        this._voice(300, t, 0.32, { type: 'sawtooth', vol: 0.14 * v, attack: 0.003, release: 0.3, slide: 0.45, filter: 1400 });
        this._noiseHit(t, 0.2, { vol: 0.14 * v, hp: 180, lp: 1800 });
        break;
      case 'die':
        [440, 392, 330, 262].forEach((f, i) =>
          this._voice(f, t + i * 0.22, 0.6, { type: 'triangle', vol: 0.1, attack: 0.01, release: 0.5 }));
        break;
      case 'enemy_die':
        this._noiseHit(t, 0.4, { vol: 0.22 * v, hp: 200, lp: 3000 });
        this._voice(220, t, 0.35, { type: 'sawtooth', vol: 0.08 * v, attack: 0.002, release: 0.33, slide: 0.35 });
        break;
      case 'step': {
        const f = 90 + Math.random() * 50;
        this._noiseHit(t, 0.1, { vol: 0.055 * v, hp: 260, lp: 2200 + Math.random() * 900 });
        this._voice(f, t, 0.07, { type: 'sine', vol: 0.03 * v, attack: 0.002, release: 0.06 });
        break;
      }
      case 'step_grass':
        this._noiseHit(t, 0.13, { vol: 0.05 * v, hp: 1800, lp: 8000 });
        break;
      case 'door':                 // a latch, a hinge, and it shuts behind him
        this._noiseHit(t, 0.03, { vol: 0.16 * v, hp: 900, lp: 5000 });
        this._voice(240, t + 0.06, 0.34, { type: 'sawtooth', vol: 0.012 * v, attack: 0.05, release: 0.2, slide: 1.35, filter: 1200 });
        this._noiseHit(t + 0.46, 0.2, { vol: 0.24 * v, hp: 60, lp: 700 });
        this._voice(88, t + 0.46, 0.2, { type: 'sine', vol: 0.12 * v, attack: 0.002, release: 0.18, slide: 0.6 });
        break;
      case 'string':               // a lute string going
        this._voice(740, t, 0.5, { type: 'sawtooth', vol: 0.10 * v, attack: 0.001, release: 0.48, slide: 0.35, filter: 3000 });
        this._noiseHit(t, 0.06, { vol: 0.3 * v, hp: 1800, lp: 8000 });
        break;
      case 'step_water':
        this._noiseHit(t, 0.22, { vol: 0.09 * v, hp: 500, lp: 4200 });
        break;
      case 'splash':             // the slap, the body of it, and the spray coming down
        this._noiseHit(t, 0.10, { vol: 0.13 * v, hp: 300, lp: 2600 });
        this._noiseHit(t + 0.03, 0.55, { vol: 0.12 * v, hp: 220, lp: 3200 });
        this._noiseHit(t + 0.22, 0.60, { vol: 0.045 * v, hp: 2200, lp: 9000 });
        this._voice(120, t, 0.22, { type: 'sine', vol: 0.10 * v, attack: 0.004, release: 0.2, slide: 0.45 });
        break;
      case 'land':
        this._noiseHit(t, 0.2, { vol: 0.16 * v, hp: 120, lp: 1600 });
        this._voice(90, t, 0.16, { type: 'sine', vol: 0.09 * v, attack: 0.002, release: 0.14, slide: 0.5 });
        break;
      case 'jump':
        this._voice(380, t, 0.18, { type: 'sine', vol: 0.06 * v, attack: 0.004, release: 0.16, slide: 1.7 });
        break;
      case 'climb':
        this._noiseHit(t, 0.12, { vol: 0.07 * v, hp: 700, lp: 3400 });
        break;
      case 'glide':
        this._noiseHit(t, 0.5, { vol: 0.1 * v, hp: 300, lp: 2200 });
        break;
      case 'bow_draw':
        this._noiseHit(t, 0.3, { vol: 0.06 * v, hp: 900, lp: 3400 });
        this._voice(180, t, 0.3, { type: 'sine', vol: 0.03 * v, attack: 0.2, release: 0.1, slide: 1.4 });
        break;
      case 'bow_shoot':
        this._noiseHit(t, 0.12, { vol: 0.18 * v, hp: 1800, lp: 9000 });
        this._voice(900, t, 0.1, { type: 'sine', vol: 0.05 * v, attack: 0.002, release: 0.09, slide: 0.4 });
        break;
      /* A jar is a crack and then a handful of pieces landing, each ringing
         at a pitch of its own; wood is the same with the ring taken out. */
      case 'smash_clay':
        this._noiseHit(t, 0.12, { vol: 0.24 * v, hp: 1400, lp: 9000 });
        for (let i = 0; i < 6; i++) {
          const at = t + 0.02 + i * 0.035 + Math.random() * 0.03;
          this._voice(1500 + Math.random() * 1900, at, 0.09, { type: 'triangle', vol: 0.035 * v, attack: 0.001, release: 0.08 });
          this._noiseHit(at, 0.04, { vol: 0.06 * v, hp: 2600 });
        }
        break;
      case 'smash_wood':
        this._noiseHit(t, 0.2, { vol: 0.3 * v, hp: 180, lp: 2600 });
        this._voice(150, t, 0.16, { type: 'triangle', vol: 0.14 * v, attack: 0.001, release: 0.14, slide: 0.5 });
        for (let i = 0; i < 5; i++) this._noiseHit(t + 0.05 + i * 0.05 + Math.random() * 0.04, 0.05, { vol: 0.09 * v, hp: 500, lp: 3200 });
        break;
      // a latch, and then the weight of it going round on the hinge
      case 'door_oak':
        this._noiseHit(t, 0.06, { vol: 0.16 * v, hp: 500, lp: 3000 });
        this._voice(92, t + 0.08, 0.7, { type: 'sawtooth', vol: 0.018 * v, attack: 0.2, release: 0.3, slide: 1.35 });
        this._noiseHit(t + 0.95, 0.14, { vol: 0.14 * v, hp: 90, lp: 700 });
        break;
      case 'cricket':
        for (let i = 0; i < 3; i++) this._voice(4100 + Math.random() * 400, t + i * 0.055, 0.035, { type: 'triangle', vol: 0.020 * v, attack: 0.006, release: 0.02 });
        break;
      case 'drip':
        this._voice(880 + Math.random() * 500, t, 0.07, { type: 'sine', vol: 0.05 * v, attack: 0.002, release: 0.06, slide: 1.7 });
        break;
      case 'iron':                               // a heavy grate, up and over
        this._voice(138, t, 0.8, { type: 'sawtooth', vol: 0.02 * v, attack: 0.15, release: 0.4, slide: 1.25 });
        this._noiseHit(t + 0.75, 0.2, { vol: 0.22 * v, hp: 200, lp: 2400 });
        this._voice(310, t + 0.75, 0.5, { type: 'triangle', vol: 0.06 * v, attack: 0.001, release: 0.45 });
        break;
      case 'door_stone':
        this._noiseHit(t, 1.25, { vol: 0.24 * v, hp: 50, lp: 420 });
        this._voice(46, t, 1.2, { type: 'triangle', vol: 0.12 * v, attack: 0.2, release: 0.5, slide: 0.85 });
        this._noiseHit(t + 1.2, 0.25, { vol: 0.3 * v, hp: 40, lp: 500 });
        break;
      case 'chop':
        this._noiseHit(t, 0.07, { vol: 0.22 * v, hp: 300, lp: 2200 });
        this._voice(210 + Math.random() * 50, t, 0.09, { type: 'triangle', vol: 0.12 * v, attack: 0.001, release: 0.08, slide: 0.6 });
        break;
      case 'cut':
        this._noiseHit(t, 0.15, { vol: 0.10 * v, hp: 2200, lp: 9000 });
        break;
      case 'tree_fall':                          // the last of the trunk giving way
        for (let i = 0; i < 7; i++) this._noiseHit(t + i * 0.09 + Math.random() * 0.06, 0.05, { vol: (0.08 + i * 0.012) * v, hp: 500, lp: 2800 });
        this._noiseHit(t + 0.5, 1.2, { vol: 0.09 * v, hp: 1200, lp: 7000 });
        break;
      case 'tree_land':
        this._noiseHit(t, 0.5, { vol: 0.32 * v, hp: 50, lp: 900 });
        this._noiseHit(t, 0.7, { vol: 0.12 * v, hp: 1600, lp: 8000 });
        this._voice(62, t, 0.35, { type: 'sine', vol: 0.2 * v, attack: 0.003, release: 0.32, slide: 0.6 });
        break;
      case 'arrow_hit':
        this._noiseHit(t, 0.1, { vol: 0.14 * v, hp: 1200, lp: 6000 });
        break;
      case 'bomb_place':
        this._voice(520, t, 0.14, { type: 'sine', vol: 0.06 * v, attack: 0.004, release: 0.12, slide: 1.5 });
        break;
      case 'bomb':
        this._noiseHit(t, 0.9, { vol: 0.4 * v, hp: 40, lp: 1200 });
        this._voice(70, t, 0.7, { type: 'sawtooth', vol: 0.2 * v, attack: 0.003, release: 0.65, slide: 0.3, filter: 600 });
        break;
      case 'lock_on':
        this._voice(880, t, 0.14, { type: 'sine', vol: 0.09, attack: 0.002, release: 0.12 });
        this._voice(1320, t + 0.05, 0.16, { type: 'sine', vol: 0.07, attack: 0.002, release: 0.14 });
        break;
      case 'lock_off':
        this._voice(660, t, 0.12, { type: 'sine', vol: 0.06, attack: 0.002, release: 0.1, slide: 0.7 });
        break;
      case 'menu':
        this._voice(1046, t, 0.09, { type: 'sine', vol: 0.07, attack: 0.002, release: 0.08 });
        break;
      case 'select':
        this._voice(784, t, 0.12, { type: 'sine', vol: 0.08, attack: 0.002, release: 0.1 });
        this._voice(1175, t + 0.04, 0.14, { type: 'sine', vol: 0.06, attack: 0.002, release: 0.12 });
        break;
      case 'talent':
        this._voice(1318, t, 0.12, { type: 'sine', vol: 0.1, attack: 0.002, release: 0.1 });
        this._voice(1976, t + 0.07, 0.18, { type: 'sine', vol: 0.09, attack: 0.002, release: 0.16 });
        break;
      case 'heart':
        this._voice(1046, t, 0.14, { type: 'sine', vol: 0.1, attack: 0.003, release: 0.12 });
        this._voice(1568, t + 0.1, 0.2, { type: 'sine', vol: 0.09, attack: 0.003, release: 0.18 });
        break;
      case 'chest':
        this._noiseHit(t, 0.3, { vol: 0.14, hp: 200, lp: 2400 });
        [523, 659, 784, 1046].forEach((f, i) =>
          this._voice(f, t + 0.25 + i * 0.1, 0.5, { type: 'triangle', vol: 0.09, attack: 0.004, release: 0.45 }));
        break;
      case 'rune':
        [784, 988, 1175, 1568, 1319, 1568].forEach((f, i) =>
          this._voice(f, t + i * 0.085, 0.4, { type: 'sine', vol: 0.08, attack: 0.003, release: 0.35, vibrato: 4 }));
        break;
      case 'delve_activate':
        [330, 392, 494, 659].forEach((f, i) =>
          this._voice(f, t + i * 0.18, 2.4, { type: 'sine', vol: 0.09, attack: 0.05, release: 2.2 }));
        this._voice(165, t, 3.2, { type: 'triangle', vol: 0.07, attack: 0.4, release: 2.6 });
        break;
      case 'waystone_rise':
        this._voice(110, t, 4.0, { type: 'sawtooth', vol: 0.1, attack: 1.2, release: 2.4, filter: 900, slide: 2.2 });
        this._noiseHit(t, 3.4, { vol: 0.1, hp: 120, lp: 1400 });
        [262, 330, 392, 523, 659].forEach((f, i) =>
          this._voice(f, t + 1.4 + i * 0.22, 1.6, { type: 'sine', vol: 0.08, attack: 0.03, release: 1.5 }));
        break;
      case 'orb':
        [659, 880, 1174, 1568].forEach((f, i) =>
          this._voice(f, t + i * 0.13, 1.6, { type: 'sine', vol: 0.09, attack: 0.01, release: 1.4 }));
        break;
      case 'upgrade':
        [523, 659, 784, 1046, 1318].forEach((f, i) =>
          this._voice(f, t + i * 0.12, 1.4, { type: 'triangle', vol: 0.1, attack: 0.01, release: 1.2 }));
        break;
      case 'discover':
        [392, 523, 659, 784].forEach((f, i) =>
          this._voice(f, t + i * 0.1, 1.2, { type: 'sine', vol: 0.08, attack: 0.02, release: 1.1 }));
        break;
      case 'alar_empty':
        this._voice(220, t, 0.4, { type: 'triangle', vol: 0.09, attack: 0.01, release: 0.36, slide: 0.6 });
        break;
      case 'low_health':
        this._voice(1760, t, 0.1, { type: 'sine', vol: 0.05, attack: 0.002, release: 0.09 });
        this._voice(1760, t + 0.16, 0.1, { type: 'sine', vol: 0.05, attack: 0.002, release: 0.09 });
        break;
      case 'save':
        [523, 784, 1046].forEach((f, i) =>
          this._voice(f, t + i * 0.1, 0.8, { type: 'sine', vol: 0.08, attack: 0.01, release: 0.7 }));
        break;
      case 'warp':
        this._voice(220, t, 1.4, { type: 'sine', vol: 0.1, attack: 0.05, release: 1.3, slide: 5 });
        this._noiseHit(t, 1.2, { vol: 0.12, hp: 400, lp: 6000 });
        break;
      case 'text':
        this._voice(1400 + Math.random() * 300, t, 0.03, { type: 'sine', vol: 0.035, attack: 0.002, release: 0.025 });
        break;
      case 'error':
        this._voice(180, t, 0.22, { type: 'square', vol: 0.07, attack: 0.004, release: 0.2, filter: 900 });
        break;
      case 'sentry_charge':
        this._voice(300, t, 1.2, { type: 'sawtooth', vol: 0.1, attack: 0.6, release: 0.5, slide: 2.6, filter: 2600 });
        break;
      case 'sentry_fire':
        this._voice(1400, t, 0.5, { type: 'sawtooth', vol: 0.14, attack: 0.002, release: 0.48, slide: 0.2, filter: 4200 });
        this._noiseHit(t, 0.4, { vol: 0.2, hp: 800 });
        break;
    }
  }
}
