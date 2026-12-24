/* ============================================================
   TUNES — what each place plays

   One written tune to a place, and who plays it. Nothing here makes a
   sound: `audio.js` reads it, in `_placeBar`.

     tune     bars of [degree of `scale`, beats], and -1 for a rest
     chords   one for each bar, by name, from `CHORDS`
     lead     who has the tune, and `then` who has it every second time
     up       how far from where it is written
     vol      how loud the lead is
     comp     the lute under it: [beat, which note of the chord, how loud]
     pad      bowed notes under that
     drone    two notes that never move
     drum     the beats of a hand on a skin
     bell     [every so many bars, which note, how loud]
     three    three beats in a bar and not four
   ============================================================ */
export const CHORDS = {
  C: ['C3', 'G3', 'E4'], Cm: ['C3', 'G3', 'D#4'], D: ['D3', 'A3', 'F#4'], Dm: ['D3', 'A3', 'F4'],
  Em: ['E3', 'B3', 'G4'], F: ['F2', 'C3', 'A3'], Fm: ['F2', 'C3', 'G#3'], G: ['G2', 'D3', 'B3'],
  A: ['A2', 'E3', 'C#4'], Am: ['A2', 'E3', 'C4'], Bb: ['A#2', 'F3', 'D4'], Bm: ['B2', 'F#3', 'D4'],
};
const DORIAN = ['A3', 'C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5', 'D5'];
const WALTZ = [[0, 0, 1], [1, 1, 0.55], [2, 2, 0.55]];
const WALK = [[0, 0, 1], [1, 1, 0.5], [2, 2, 0.7], [3, 1, 0.5]];

export const TUNES = {
  /* The week after the wedding: a tune somebody meant to dance to, gone slow,
     on one fiddle. It breaks off before the end, and the church bell goes. */
  trebon: {
    bpm: 58, lead: 'fiddle', then: 'flute', up: 1, vol: 1.25, pad: 1, bell: [10, 'E3', 1],
    scale: ['B3', 'D4', 'E4', 'F#4', 'G4', 'A4', 'B4', 'C5', 'D5', 'E5'],
    chords: ['Em', 'Em', 'G', 'D', 'G', 'D', 'C', 'Em', 'Em', 'Em'],
    tune: [
      [[2, 1.5], [3, 0.5], [4, 1], [3, 1]], [[2, 1], [1, 1], [2, 2]], [[4, 1.5], [5, 0.5], [6, 1], [5, 1]], [[4, 1], [2, 1], [3, 2]],
      [[6, 1.5], [7, 0.5], [6, 1], [4, 1]], [[5, 1], [3, 1], [5, 2]], [[2, 1.5], [3, 0.5], [4, 1], [3, 1]], [[2, 1], [0, 1], [-1, 2]],
      [[-1, 4]], [[-1, 4]],
    ],
  },
  /* A question, a long wait, and another question. Nobody raises their voice. */
  archives: {
    bpm: 52, lead: 'lute', then: 'glass', up: 1, vol: 0.8, pad: 1.1, drone: ['D3', 'A3'], scale: DORIAN,
    chords: ['Dm', 'Am', 'Am', 'G', 'Dm', 'Dm', 'G', 'C', 'C', 'F', 'Am', 'Am'],
    tune: [
      [[2, 3], [4, 1]], [[3, 4]], [[-1, 4]], [[2, 2], [5, 2]], [[6, 4]], [[-1, 4]],
      [[7, 2], [6, 1], [4, 1]], [[5, 4]], [[-1, 4]], [[4, 2], [3, 1], [2, 1]], [[1, 4]], [[-1, 4]],
    ],
  },
  /* A music box for a child, that cannot keep hold of whether it is happy. */
  haven: {
    bpm: 76, three: true, lead: 'glass', up: 2, vol: 0.9, pad: 0.9, drone: ['C3', 'G3'],
    scale: ['G3', 'C4', 'D4', 'D#4', 'E4', 'G4', 'G#4', 'B4', 'C5'],
    chords: ['C', 'G', 'Cm', 'G', 'Cm', 'C', 'Cm', 'Cm', 'C', 'Fm', 'C', 'Cm', 'G', 'G', 'Cm', 'Cm'],
    tune: [
      [[5, 1], [4, 1], [1, 1]], [[2, 3]], [[5, 1], [3, 1], [1, 1]], [[2, 3]],
      [[5, 1], [6, 1], [5, 1]], [[4, 2], [2, 1]], [[3, 3]], [[-1, 3]],
      [[8, 1], [7, 1], [5, 1]], [[6, 3]], [[5, 1], [4, 1], [2, 1]], [[3, 2], [1, 1]],
      [[2, 1], [1, 1], [0, 1]], [[2, 3]], [[-1, 3]], [[-1, 3]],
    ],
  },
  /* The old wood: a breath, a long way in, and something like a heart. */
  eld: {
    bpm: 50, lead: 'breath', then: 'horn', up: 2, vol: 0.9, pad: 0.5, drone: ['A2', 'E3'], drum: [0, 0.6],
    scale: ['E3', 'G3', 'A3', 'A#3', 'C4', 'D4', 'E4', 'F4', 'G4', 'A4'],
    chords: ['Am', 'Am', 'Am', 'F', 'Am', 'Am', 'Dm', 'Bb', 'Am', 'Am'],
    tune: [
      [[2, 3], [3, 1]], [[2, 4]], [[-1, 4]], [[4, 2], [5, 1], [4, 1]], [[6, 4]], [[-1, 4]],
      [[7, 1.5], [6, 0.5], [5, 2]], [[3, 2], [5, 1], [3, 1]], [[2, 4]], [[-1, 4]],
    ],
  },
  // the city of the arts, showing off a little
  imre: {
    bpm: 132, three: true, lead: 'lute', then: 'fiddle', up: 1, vol: 1.2, pad: 0.5, comp: WALTZ,
    scale: ['D4', 'E4', 'F#4', 'G4', 'A4', 'B4', 'C5', 'D5', 'E5', 'F#5', 'G5'],
    chords: ['G', 'C', 'D', 'Em', 'Am', 'G', 'D', 'G', 'Em', 'G', 'Am', 'D', 'Am', 'Em', 'D', 'G'],
    tune: [
      [[3, 1], [5, 1], [7, 1]], [[8, 2], [7, 1]], [[6, 1], [5, 1], [4, 1]], [[5, 3]],
      [[4, 1], [6, 1], [8, 1]], [[7, 2], [5, 1]], [[4, 1], [5, 0.5], [4, 0.5], [2, 1]], [[3, 3]],
      [[10, 2], [9, 1]], [[8, 1], [7, 1], [5, 1]], [[6, 2], [8, 1]], [[7, 3]],
      [[8, 1], [6, 1], [4, 1]], [[5, 1], [3, 1], [1, 1]], [[2, 1], [4, 1], [6, 1]], [[3, 3]],
    ],
  },
  // the Maer's city: a slow court dance, with every step in its place
  severen: {
    bpm: 80, lead: 'fiddle', then: 'lute', up: 1, vol: 1, pad: 0.8, comp: WALK, drum: [0, 2, 3],
    scale: ['A3', 'B3', 'C#4', 'D4', 'E4', 'F#4', 'G4', 'A4', 'B4', 'C#5', 'D5'],
    chords: ['D', 'D', 'G', 'A', 'D', 'Bm', 'A', 'D'],
    tune: [
      [[7, 2], [6, 1], [5, 1]], [[6, 1], [5, 0.5], [4, 0.5], [5, 2]], [[8, 2], [7, 1], [6, 1]], [[5, 1], [4, 1], [4, 2]],
      [[5, 1], [6, 1], [7, 1], [8, 1]], [[10, 2], [9, 1], [8, 1]], [[7, 1], [6, 0.5], [5, 0.5], [4, 1], [6, 1]], [[5, 1], [4, 1], [3, 2]],
    ],
  },
  // the docks: a hauling song, on something with a cracked reed
  tarbean: {
    bpm: 88, lead: 'reed', then: 'fiddle', up: 1, vol: 1.1, comp: WALK, drum: [0, 1.5, 2], drone: ['A2', 'E3'],
    scale: ['E3', 'G3', 'A3', 'B3', 'C4', 'D4', 'E4', 'F#4', 'G4', 'A4'],
    chords: ['Am', 'C', 'G', 'Am', 'Em', 'Am', 'G', 'Am'],
    tune: [
      [[2, 1], [2, 0.5], [3, 0.5], [4, 1], [2, 1]], [[6, 1.5], [5, 0.5], [4, 1], [3, 1]], [[4, 1], [3, 0.5], [2, 0.5], [1, 1], [1, 1]], [[2, 2], [0, 2]],
      [[6, 1], [6, 0.5], [7, 0.5], [8, 1], [6, 1]], [[9, 1.5], [8, 0.5], [6, 1], [5, 1]], [[4, 1], [5, 0.5], [4, 0.5], [3, 1], [1, 1]], [[2, 3], [-1, 1]],
    ],
  },
  // the Empire and its Church: a chant in step, with iron ringing over it
  atur: {
    bpm: 68, lead: 'horn', up: 1, vol: 1.25, fifth: true, pad: 0.7, drum: [0, 2], bell: [4, 'D4', 0.7], scale: DORIAN,
    chords: ['Dm', 'C', 'Dm', 'Am', 'F', 'G', 'C', 'Dm'],
    tune: [
      [[2, 1], [3, 1], [4, 1], [3, 1]], [[5, 2], [3, 2]], [[6, 1], [5, 1], [4, 1], [5, 1]], [[6, 4]],
      [[6, 1], [7, 1], [8, 1], [6, 1]], [[7, 2], [5, 2]], [[4, 1], [5, 1], [3, 1], [1, 1]], [[2, 4]],
    ],
  },
  // a village with nothing to prove: one lute on a step, in no hurry
  newarre: {
    bpm: 72, lead: 'lute', up: 1, vol: 1.2, pad: 0.45, comp: [[0, 0, 1], [1.5, 1, 0.5], [2.5, 2, 0.5]],
    scale: ['G3', 'A3', 'C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'C5'],
    chords: ['C', 'Am', 'C', 'G', 'C', 'F', 'G', 'C', 'F', 'C'],
    tune: [
      [[4, 1], [6, 1], [4, 1], [3, 1]], [[2, 2], [1, 2]], [[2, 1], [3, 1], [4, 1], [6, 1]], [[3, 4]],
      [[4, 1], [6, 1], [7, 1], [6, 1]], [[5, 1], [4, 1], [2, 2]], [[3, 1], [4, 0.5], [3, 0.5], [1, 1], [0, 1]], [[2, 4]],
      [[-1, 4]], [[-1, 4]],
    ],
  },
};

/** What is played out of doors in each of `TOWNS`, by its name. */
export const TOWN_MUSIC = {
  TARBEAN: 'tarbean', ATUR: 'atur', SEVEREN: 'severen', NEWARRE: 'newarre', IMRE: 'imre', TREBON: 'trebon',
  'THE UNIVERSITY': 'university', HAVEN: 'haven',
};
