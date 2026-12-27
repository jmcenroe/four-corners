/* ============================================================
   MASTERS — the nine who run the University, and where they are

   Nobody has a post. A master comes out of one of his doors, walks about the
   grounds for a while and goes in again, and the hours are worked out from the
   day and the time alone, so that nothing has to be saved and everybody has
   been out twice between dawn and dark. `folk.js` puts them there, `makeScholar`
   in actors.js dresses them. What each looks like is in LORE.md, with what the
   book says and what it leaves open. Every word they say is written for this.
   ============================================================ */

/* Doors and corners of the grounds, in the plan's metres, as in college.js. */
const AT = {
  fishery: [-32, -20], hollows: [-31, 15.4], medica: [2.5, -36], archives: [-8, 25.5], crucible: [-34, -53], mess: [8, -78],
  mews: [40, -48], tower: [27, -40.5], mains: [19.2, 4], court: [22.6, 3.2], square: [-9, 31], stables: [-6, -79],
};
export const MASTERS = [
  {
    key: 'herma', name: 'MASTER HERMA', rounds: [AT.hollows, AT.mains, AT.square],
    note: '<b>CHANCELLOR</b> · <b>MASTER LINGUIST</b>',
    lines: [
      'You are not in trouble today. I checked before I came out.',
      'I chair nine opinions and I am allowed one of them. Some weeks that is hard work.',
      'Learn another language before you need it. Afterwards it costs a great deal more.',
      'If you have a complaint, write it down. If it still looks like a complaint in the morning, bring it to me.',
    ],
  },
  {
    key: 'lorren', name: 'MASTER LORREN', rounds: [AT.archives, AT.hollows, AT.archives, AT.mews],
    note: '<b>MASTER ARCHIVIST</b> · <b>KEEPS THE ARCHIVES</b>',
    lines: [
      'Your hands are dirty. Wash them before you touch a book.',
      'There is no fire in the Archives. There will never be fire in the Archives.',
      'A book that is put back in the wrong place is lost. It may be lost for a hundred years.',
      'You may ask a question. I may not answer it.',
    ],
  },
  {
    key: 'hemme', name: 'MASTER HEMME', rounds: [AT.mews, AT.square, AT.mains],
    note: '<b>MASTER RHETORICIAN</b> · <b>NO FRIEND OF YOURS</b>',
    lines: [
      'I am busy. If I were not busy, I would still not be talking to you.',
      'You mistake being quick for being educated. It is a common fault in people who have been neither for long.',
      'Stand up straight when a master speaks to you.',
      'I shall remember this conversation when your tuition is set.',
    ],
  },
  {
    key: 'arwyl', name: 'MASTER ARWYL', rounds: [AT.medica, AT.mess, AT.medica, AT.tower],
    note: '<b>MASTER PHYSICKER</b> · <b>KEEPS THE MEDICA</b>',
    lines: [
      'Let me look at you. Hm. You need a meal and a night\'s sleep, and I can only prescribe them.',
      'People think the work is all blood. Mostly it is clean water, and listening.',
      'If it hurts when you do that, my boy, I would like to know why you were doing it.',
      'Come and see me before it goes green, not after.',
    ],
  },
  {
    key: 'mandrag', name: 'MASTER MANDRAG', rounds: [AT.crucible, AT.mess, AT.crucible, AT.tower],
    note: '<b>MASTER ALCHEMIST</b> · <b>KEEPS THE CRUCIBLE</b>',
    lines: [
      'The blue is from yesterday. The green has been there since I was a student. Neither washes off.',
      'Alchemy is not chemistry. If you mix up the two, stand further away from me.',
      'Never smell it to find out what it is. We have a wall of names for people who smelled it.',
      'Some of my best work was a mistake. I wrote the mistake down, and that is the difference.',
    ],
  },
  {
    key: 'brandeur', name: 'MASTER BRANDEUR', rounds: [AT.mains, AT.mess, AT.mews],
    note: '<b>MASTER ARITHMETICIAN</b> · <b>AGREES WITH HEMME</b>',
    lines: [
      'It is four hundred and twelve paces from here to my dinner, and you are in the way of the first.',
      'Show the working. A right answer with no working is only a lucky guess.',
      'Master Hemme has told me about you. I have added it up, and I do not like the total.',
    ],
  },
  {
    key: 'dal', name: 'MASTER ELXA DAL', rounds: [AT.tower, AT.hollows, AT.square],
    note: '<b>MASTER SYMPATHIST</b>',
    lines: [
      'People cross the road when they see me coming. It is the beard. I have thought about shaving it, and then I think of how quiet the road is.',
      'Fire does what you tell it. The trouble is that it does exactly what you tell it.',
      'Practise when you are tired. Nobody will wait for you to be rested before they test you.',
      'You are good. Do not let it make you careless. The careless ones were all good.',
    ],
  },
  {
    key: 'kilvin', name: 'MASTER KILVIN', rounds: [AT.fishery, AT.fishery, AT.crucible],
    note: '<b>MASTER ARTIFICER</b> · <b>KEEPS THE FISHERY</b>',
    lines: [
      'You have both your eyebrows. Good. That is the beginning of the craft.',
      'I am eleven years at a lamp that will not go out. The first ten were for learning what does not work.',
      'Do not bring me clever. Bring me a thing that is sound, and then we will see if it is clever.',
      'There is a drench by the hoods, one by the forge, one in the middle and one by my office. Know where they are before you know anything else.',
    ],
  },
  {
    key: 'elodin', name: 'MASTER ELODIN', rounds: [AT.court, AT.stables, AT.square, AT.tower],
    note: '<b>MASTER NAMER</b> · <b>HAS NO SHOES ON</b>',
    lines: [
      'Quick. What is the opposite of a goose? Too slow. It has flown.',
      'I had shoes. They kept telling me where the ground was, and I already knew.',
      'You want to be taught. The grass does not want to be taught, and look how well it is doing.',
      'Do you hear that? Neither do I. Isn\'t it good?',
      'I would jump off something for you, but you would only try to learn from it.',
    ],
  },
];
/** Every place one of them sets out from, for whoever else is walking there. */
export const MASTERS_DOORS = Object.values(AT);

const DAWN = 6, DUSK = 21, SPELL = 3, BY_DAY = 4;         // hours; how many are out at once
/* The order they take their turns in, so that it is not always the same four. */
const TURNS = [7, 0, 4, 2, 8, 3, 6, 1, 5], ELODIN = 8;
/** Who is out at this hour of this day, and by which door: [{ master, from }]. */
export function mastersOut(day, hour) {
  const lit = hour >= DAWN && hour < DUSK, out = [];
  const add = (i, turn) => { const m = MASTERS[i]; if (!out.some(o => o.master === m)) out.push({ master: m, from: m.rounds[turn % m.rounds.length] }); };
  if (lit) {
    const n = day * ((DUSK - DAWN) / SPELL) + Math.floor((hour - DAWN) / SPELL);
    for (let q = n * BY_DAY; q < (n + 1) * BY_DAY; q++) add(TURNS[q % TURNS.length], Math.floor(q / TURNS.length));
  } else {                                                 // after dark, one of them on his way to bed, and Elodin
    add(TURNS[(hour < DAWN ? day + 8 : day) % TURNS.length], day);
    add(ELODIN, day);
  }
  return out;
}
