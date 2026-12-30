/* ============================================================
   WORDS — what people say, and the few who have names

   Nothing here does anything: `folk.js` decides who says which line and when.
   Every word is written for the game, and none of it is out of the books. What
   is said indoors is in `indoors.js`, by the masters in `masters.js`, and on the lifts in `lifts.js`.
   ============================================================ */

import { INSIDE, ROOM_LINES } from './indoors.js';
import { ARTIFICERS, SHOP_LINES, MANET_IN, FELA_IN } from './artificers.js';
import { PHYSICKERS, WARD_LINES, MOLA_IN } from './physickers.js';
import { STEWARDS, LINE_LINES } from './hollows.js';
import { LISTS, LECTURE_LINES } from './mains.js';
import { ALCHEMISTS, ALCHEMY_LINES, SIMMON_IN } from './alchemists.js';
import { LENDER } from './devi.js';
import { LODGERS, LODGER_LINES, FRIENDS_HOME } from './lodgers.js';
import { MASTERS } from './masters.js';
import { makeNoble, makeTrapis, makeDeoch, makeThrepe, makeNina, makeElder, makeSwineherd, makePorter, makeHouseholder, makeScholar, makeAdem, makeShehyn } from './actors.js';

/* ---------------- named people ----------------
   Figures the books put somewhere specific, standing where they
   belong, each with a body of their own. A named person is a role with a fixed script rather than a
   shuffled deck — they say the same thing twice because they are the
   same person twice, which is the whole difference between somebody
   worth finding and another body in the square.

   dx/dz are offsets from the town centre, in world metres. `plan` is the
   same in the town's own plan, which turns to face its road. */
export const NAMED = [
  {
    key: 'trapis', town: 'TARBEAN', plan: [4, -45], yaw: -1.2, build: makeTrapis,
    name: 'TRAPIS',
    note: '<b>TENDS THE SICK</b> · <b>TAKES NOTHING</b>',
    lines: [
      'There is water in the barrel and room on the floor. Take what you '
      + 'need and no more than that.',
      'The children here know everything that happens in this city and '
      + 'nobody ever thinks to ask them.',
      'I have no coin for you, and you have nothing I would take.',
    ],
  },
  {
    key: 'bredon', town: 'SEVEREN', plan: [-30.4, -22.2], turn: 0.5, build: () => makeNoble(1, false, 'bredon'),
    name: 'BREDON',
    note: '<b>PLAYS A BEAUTIFUL GAME</b>',
    lines: [
      'Most people play to win. It is a waste of a perfectly good board.',
      'Watch how a man plays and you will know what he is afraid of.',
      'The court here is a long game with no stones and no board, and '
      + 'everyone in it is losing badly.',
    ],
  },
  {
    key: 'deoch', town: 'IMRE', plan: [2.55, -16.7], yaw: -0.15, build: makeDeoch,
    name: 'DEOCH',
    note: '<b>KEEPS THE DOOR OF THE EOLIAN</b>',
    lines: [
      'I have thrown bigger men than you out of better places than this.',
      'Pay what you owe, drink what you buy, and we will get on.',
      'Half of the Eolian is mine, and I still stand at the door. The door is where the people are.',
    ],
  },
  {
    key: 'threpe', town: 'IMRE', plan: [-8.6, -8.2], yaw: 0.9, build: makeThrepe,
    name: 'COUNT THREPE',
    note: '<b>PATRON OF THE ARTS</b>',
    lines: [
      'I play badly and often. Everyone is very kind about it, so I have never had to improve.',
      'Find somebody with talent and no supper, and see to the supper. That is all a patron is for.',
      'I know every good player in this city, and most of the bad ones are friends of mine.',
    ],
  },
  /* Trebon, the week after the wedding. The pages it comes from are the
     books'; none of what anybody says is. */
  {
    key: 'levmayor', town: 'LEVINSHIR', post: 'mayor', build: () => makeElder(1),
    name: 'THE MAYOR OF LEVINSHIR',
    note: '<b>THE LAST HOUSE ON THE ROAD</b>',
    lines: [
      'It is the biggest house because it has the big table. When there is something to settle, the whole town has to sit at it.',
      'We have one road. I have been asked to name it, and I have asked what for.',
      'There are more of us than you would think. Half the town is out in the fields until dark.',
      'If you want a bed, ask at the tavern. If you want an argument, I am here most evenings.',
    ],
  },
  {
    key: 'levgran', town: 'LEVINSHIR', post: 'gran', build: () => makeHouseholder(0),
    name: 'GRAN',
    note: '<b>SEES TO THE SICK IN LEVINSHIR</b>',
    lines: [
      'Everybody calls me Gran. I am only four of theirs, but I was there when most of the rest were born.',
      'I set bones, I bring down fevers, and I tell people to rest. The last one is the hardest to get anybody to take.',
      'You have been sleeping on the ground. I can see it in how you stand. Eat something hot tonight.',
      'The University sent a young man here once, to teach me about willow bark. I gave him tea made of it. He said it was very good tea.',
    ],
  },
  {
    key: 'shehyn', town: 'HAERT', post: 'shehyn', build: makeShehyn,
    name: 'SHEHYN',
    note: '<b>LEADS THE SCHOOL AT HAERT</b>',
    lines: [
      'You may walk where you like. If you should not be somewhere, a person will come and stand in front of you.',
      'I made this hat. It is warm, and it is yellow. Those are both good reasons.',
      'You look at my face to see what I think. Look at my hands. That is where I put it.',
      'There is a tree in the hollow behind the houses to the west. Sit and watch it in the wind for a while. Do not walk under it.',
    ],
  },
  {
    key: 'vashet', town: 'HAERT', post: 'vashet', build: () => makeAdem(1),
    name: 'VASHET',
    note: '<b>TEACHES AT THE SCHOOL</b>',
    lines: [
      'You hold your sword as if it were somebody else\'s dinner. Put it away and stand up straight. We begin with standing.',
      'I have taught worse. I will not tell you how that ended, because he still writes to me.',
      'The youngest in this yard is ten. She would like to know why you fall over so much. I told her it is a custom of yours.',
      'Go to the baths. I mean that kindly, and I also mean it.',
    ],
  },
  {
    key: 'nina', town: 'TREBON', plan: [3.4, -10.2], yaw: 0.35, build: makeNina,
    name: 'VERAINIA GREYFLOCK',
    note: '<b>CALLED NINA</b> · <b>SAW WHAT THEY DUG UP</b>',
    lines: [
      'Everybody calls me Nina. I stay by the church. The wheel is as big as a cart, so I think it must keep off big things.',
      'They dug it out of the hill when they were laying a wall. A pot, taller than my brother. There were people painted on it, and I wish I had not looked.',
      'One of them on the pot had no face. I do not mean it was rubbed off.',
      'I told the constable, and I told my mother, and they both told me I had dreamt it.',
    ],
  },
  {
    key: 'constable', town: 'TREBON', plan: [14.2, 3.4], yaw: -1.3, build: () => makeElder(0),
    name: 'THE CONSTABLE',
    note: '<b>KEEPS THE PEACE IN TREBON</b>',
    lines: [
      'A lamp went over. That is what happened, and that is what I wrote down.',
      'I went up and I looked and I came back. There is nothing on that hill that wants you.',
      'You ask a lot of questions for a lad with no mud on him.',
    ],
  },
  {
    key: 'mayor', town: 'TREBON', plan: [14.6, -2.6], yaw: -1.8, build: () => makeElder(1),
    name: 'THE MAYOR',
    note: '<b>HAS THE KEY TO THE TOWN HALL</b>',
    lines: [
      'We had a harvest fire planned. We have the wood stacked. We find we are not in the mood.',
      'There is water on the roof for every pump in this street. If you are looking for something to admire, admire that.',
      'People will talk, and in a month they will talk about something else. I am counting the days.',
    ],
  },
  {
    key: 'schiem', town: 'TREBON', dx: -146, dz: 15.6, yaw: 1.4, build: makeSwineherd,
    name: 'SCHIEM',
    note: '<b>KEEPS PIGS</b> · <b>THE FARM</b> IS UP THE TRACK',
    lines: [
      'Mind thee step, there be pigs in them trees. They will not bite. The big one will.',
      'That be Borrorill up there, and I never took the herd on it. Pigs do not like it, and a pig is no fool.',
      'Saw the fire that night, I did, from down here. It were the wrong colour, and I went home.',
      'Folk build on a barrow and then folk wonder. My gran would have told them for nothing.',
    ],
  },
  /* The University. Everybody here has a place the book gives them: the pole
     in the square, the Fishery, the Medica, the grass, a dear inn. */
  {
    key: 'simmon', town: 'THE UNIVERSITY', plan: [-11.4, 37.2], turn: 2.3, shift: SIMMON_IN, home: FRIENDS_HOME, build: () => makeScholar('simmon'),
    name: 'SIMMON',
    note: '<b>A FRIEND</b> · <b>STUDIES ALCHEMY</b>',
    lines: [
      'There you are. Wil has owed me a drink since noon and he is pretending not to know it.',
      'I have a new verse. No, I will not say it out here. People would hear.',
      'You are not eating. I can tell. Come to the Mess and sit near the bread and look sad.',
      'The Crucible smelled of violets this morning. Violets are bad. Everybody out, that is what violets means.',
      'If you are going to do something foolish, do it before supper, so that I can enjoy my supper.',
    ],
  },
  {
    key: 'wilem', town: 'THE UNIVERSITY', plan: [-9.6, 38.6], turn: -2.1, home: FRIENDS_HOME, build: () => makeScholar('wilem'),
    name: 'WILEM',
    note: '<b>A FRIEND</b> · <b>WORKS IN THE ARCHIVES</b>',
    lines: [
      'I owe him nothing. He was drunk, and I was counting.',
      'You have the face again. The one that comes before trouble.',
      'In the Archives there are four ways of shelving and a war about it. I shelve. I do not take sides.',
      'My grandfather had a saying about borrowed money. It is long, and at the end the man drowns.',
    ],
  },
  {
    key: 'mola', town: 'THE UNIVERSITY', plan: [-4, -36.8], turn: 0.1, shift: MOLA_IN, build: () => makeScholar('mola'),
    name: 'MOLA',
    note: '<b>WORKS IN THE MEDICA</b>',
    lines: [
      'If it is bleeding, sit down. If it is not bleeding, why are you limping?',
      'Boil it, then boil it again, and then wash your hands anyway. That is most of medicine.',
      'I have stitched you before and I will be asked to stitch you again. Try to space it out.',
      'Master Arwyl will want to know how it happened. I would think of something now.',
    ],
  },
  {
    key: 'manet', town: 'THE UNIVERSITY', plan: [-19.4, 7.4], turn: 0.4, shift: MANET_IN, build: () => makeScholar('manet'),
    name: 'MANET',
    note: '<b>THE OLDEST STUDENT HERE</b>',
    lines: [
      'Thirty years a student. There is no hurry. The place is not going anywhere, and I like the soup.',
      'Never be promoted by accident. It takes real care to stay where you are.',
      'You will hear that the drains under Mains go on for miles. I have heard it from better liars than me.',
      'Corners, later? Bring small coin. I am old, not kind.',
    ],
  },
  {
    key: 'fela', town: 'THE UNIVERSITY', plan: [7.6, 27.2], turn: 0.5, shift: FELA_IN, build: () => makeScholar('fela'),
    name: 'FELA',
    note: '<b>WORKS IN THE ARCHIVES</b>',
    lines: [
      'I have been on the desk since morning. A man asked me where the books were.',
      'If you want something out of the Stacks, ask kindly and write clearly. It is astonishing how few manage both.',
      'I have stopped listening for bells. The Fishery has one, and once was enough.',
    ],
  },
  {
    key: 'ambrose', town: 'THE UNIVERSITY', by: 'THE GOLDEN PONY', build: () => makeNoble(2, false, 'ambrose'),
    name: 'AMBROSE JAKIS',
    note: '<b>LODGES AT THE GOLDEN PONY</b> · <b>NO FRIEND OF YOURS</b>',
    lines: [
      'The deliveries are round at the back.',
      'I would offer you a drink, but they would have to burn the cup.',
      'My father owns more road than you have walked on. Do stand somewhere else on it.',
    ],
  },
  /* The two houses with the red lamps. The book counts them and says no more,
     so neither has a name, and nobody his age gets past the step. */
  {
    key: 'house-garden', town: 'THE UNIVERSITY', post: 'garden', build: () => makeHouseholder(0),
    name: 'THE LADY OF THE HOUSE',
    note: '<b>THE RED LAMP IS HERS</b> · <b>NOT OPEN TO YOU</b>',
    lines: [
      'There are two rules on this step. Nobody is rude to my people, and nobody comes in who is not grown. You have good manners, so that is one.',
      'I have a physicker from the Medica in every span, and I pay for it myself. Tell me which of your masters looks after his people as well.',
      'Who comes here is nobody\'s business. I have been offered money for a list, and I have never been able to spell.',
      'I own the house, the garden and the lamp. Come and admire the roses, if you like. The roses are for everybody.',
    ],
  },
  {
    key: 'house-step', town: 'THE UNIVERSITY', post: 'step', build: () => makeHouseholder(1),
    name: 'THE MAN ON THE STEP',
    note: '<b>MINDS A RED LAMP</b> · <b>NOT OPEN TO YOU</b>',
    lines: [
      'No. Come back when you shave.',
      'You are the fourth this evening to ask if this is the bookbinder\'s. The bookbinder has a sign.',
      'Somebody shouted at one of the girls last winter. Once. He walks quite well now.',
      'It is quiet work. I read. If you have finished with a book, I would give it a home.',
    ],
  },
  /* Haven. The grounds are empty; everybody else is in `asylum.js`. */
  {
    key: 'haven-door', town: 'HAVEN', plan: [3, -3.4], turn: 0, build: () => makePorter(0),
    name: 'JEREMY',
    note: '<b>HAS THE DOOR OF HAVEN</b> · <b>VISITORS MAY GO IN</b>',
    lines: [
      'You can go in. It is open while I am standing by it, and locked when I am not. Speak to Emmie at the desk first.',
      'We do not say cells. We say rooms, and we say guests. You would be surprised how much it helps.',
      'They were all somebody\'s cleverest child. You think about that, at night, with the lamps down.',
      'Quiet, is it not? The walls are as thick as I am tall. Somebody asked for them to be.',
      'There is a wall on the west side that is newer than the rest. I was here when it needed to be. I do not tell that one.',
    ],
  },
  {
    key: 'haven-gate', town: 'HAVEN', plan: [2.0, 37], turn: 0.3, build: () => makePorter(1),
    name: 'A GATEKEEPER',
    note: '<b>KEEPS THE GATE OF HAVEN</b>',
    lines: [
      'Walk where you like on the grass. Do not call up to the windows.',
      'Students come out here for a wager. They go home quieter.',
      'Nobody is out today. When the moon is getting fat, we keep them in, and it is kinder.',
    ],
  },
  {
    key: 'haven-gate-too', town: 'HAVEN', plan: [-2.0, 37], turn: -0.3, build: () => makePorter(2),
    name: 'A GATEKEEPER',
    note: '<b>KEEPS THE GATE OF HAVEN</b>',
    lines: [
      'You will have come up from the University. Everybody here did.',
      'They call it the Rookery, down there, and the Crockery. We call it Haven, and so would you, if you needed one.',
      'The fence? It is to keep people from wandering off into the wood. Mostly it is that.',
    ],
  },
];
export const NAMED_BY_KEY = { ...Object.fromEntries([...NAMED, ...MASTERS].map(n => [n.key, n])), ...INSIDE, ...ARTIFICERS, ...PHYSICKERS, ...STEWARDS, ...LISTS, ...ALCHEMISTS, ...LENDER, ...LODGERS };

/* What a counter says when you walk up to it, and what it says when you
   cannot pay. The trade keys match the signs in props.js. */
export const SHOPS = {
  smith: {
    who: 'A SMITH',
    greet: 'Bring me pig iron and I will make you a sword of it. I do not haggle and I do not take promises.',
    broke: 'Come back with the coin and the steel will still be here.',
    again: 'You have had the best of my morning already. What is left is dearer.',
  },
  apothecary: {
    who: 'AN APOTHECARY',
    greet: 'Measured, stoppered and honest. What is wrong with you?',
    broke: 'I have nothing that cures an empty purse.',
    again: 'I mixed what I had. The rest wants making, and making costs.',
  },
  provisioner: {
    who: 'A PROVISIONER',
    greet: 'Everything a road eats. Arrows, powder, and something hot.',
    broke: 'No coin, no sack. That is the whole of the arrangement.',
    again: 'The cart comes at the end of the span. Until then you are buying off my own shelf.',
  },
  changer: {
    who: 'A MONEY-CHANGER',
    greet: 'Vintish into Cealdish. I take a cut and I say so.',
    broke: 'There is nothing in your purse for me to work with.',
    again: 'Twice in a day is a lot of coin through one pair of hands.',
  },
  bookseller: {
    who: 'A BOOKSELLER',
    greet: 'Wash your hands, then touch what you like. I buy from students in the spring and sell to them in the autumn.',
    broke: 'Then read the spines. Those are free.',
    again: 'Another one today? Finish the first and I will believe you.',
  },
  tailor: {
    who: 'A TAILOR',
    greet: 'Stand up straight. No, straighter. Who did this hem to you? What colour would you have it?',
    broke: 'Cloth I can cut to fit. Prices I cannot.',
    again: 'You wore that one for an hour. I will dye it, but I will sigh.',
  },
  glassblower: {
    who: 'A GLASSBLOWER',
    greet: 'Retorts, lenses, flasks with thin walls. What the students do with the thin ones is between them and their eyebrows.',
    broke: 'You break it, you pay. You do not break it, you still pay.',
    again: 'I have only the two lungs. The next batch is dearer.',
  },
  baker: {
    who: 'A BAKER',
    greet: 'It is hot, so mind. The whole street wakes up by my oven.',
    broke: 'Come at closing. What is hard by then I give away.',
    again: 'You will spoil your supper. That is not a complaint.',
  },
  bottles: {
    who: 'A WINE SELLER',
    greet: 'Something for a sore heart, something for a cold night, or something for a friend you have not made yet?',
    broke: 'I gave credit to a student once. I tell that one at weddings.',
    again: 'Again? Well. The night is long.',
  },
  pawnbroker: {
    who: 'THE BENT PENNY',
    greet: 'I do not ask where it came from and you do not ask where it goes. I am buying today. What have you got?',
    broke: 'You cannot sell me what you have not got.',
    again: 'I have a shelf of those now. I cannot give what I gave this morning.',
  },
};

/* What a drab or two buys at a bookseller's. Written for the game: none of
   it is out of the books this world comes from. */
export const BOOKS = [
  ['A CHAPBOOK, SPLIT DOWN THE SPINE', 'On the grey stones.\n\nThe author walked to nineteen of them and slept against eleven. He writes that he never dreamed beside any of them.\n\nBelow that, somebody else has written: I did.'],
  ['A STUDENT\'S COPYBOOK', 'Heat flows from warm to cold by itself. A sympathist puts it to work on the way.\n\nUnder this somebody has drawn a very good goose.'],
  ['HOUSEHOLD REMEDIES', 'For a burn, honey. For a cough, honey. For a broken heart, work.\n\nThe page on iron over the door has been torn out and used for something.'],
  ['A HISTORY OF THE STONE ROAD', 'It is older than every city it goes to. The writer finds this strange for forty pages and then changes the subject.'],
  ['NURSERY RHYMES, COLLECTED', 'Seven of them, and every one has a door in it.\n\nIn the margin: ask why the children in Trebon know a verse that the children in Imre leave out.'],
  ['A TREATISE ON SHADOWS', 'A shadow leans away from the light. Where it does not, says the author, look again for the light, and do not stay to look a third time.'],
];

/* Each person keeps their own shuffled hand of these, so two travellers
   on one stretch of road do not say the same thing and talking to someone
   twice is not an echo. */
export const FOLK_LINES = {
  ...ROOM_LINES,
  artificer: SHOP_LINES, ...WARD_LINES, ...LINE_LINES, ...LECTURE_LINES, ...ALCHEMY_LINES, ...LODGER_LINES,
  traveller: [
    'Long way yet. The stones hold, at least.',
    'Keep to the paving after dark. The verge is where things wait.',
    'Four days out of Tarbean and my boots know every one of them.',
    'Mind the cutting ahead. The wind funnels straight through it.',
    'There is a greystone off the road a way. I do not camp near it.',
    'Saw a light under the hill last night. Did not go and look.',
    'They say the roads were safe once. I am not old enough to say.',
    'Something took a sheep off the Hallows road. Not a wolf.',
    'A road is just a promise that somebody went first.',
    'If you are carrying coin, carry it quietly. Drabs on top, talents under.',
    'Tax collectors twice this season. Twice. For this road.',
    'My sister walks this the other way. We have not met once in nine years.',
  ],
  farmer: [
    'Cart is full, so the horse walks and I walk. That is the arrangement.',
    'Market by evening, if the axle holds.',
    'They dug this flat through the spur before my grandfather. Still flat.',
    'Turnips. Before you ask. It is always turnips.',
    'Give the horse room. She has views about strangers.',
    'Bad business out past Trebon. A whole wedding party, they say.',
    'I leave the grey stone in the top field alone and it leaves me alone.',
    'Weight on a slope like this used to break a cart a season.',
    'You are walking light. Either rich or desperate.',
    'Iron on the door and the fire banked high. Costs nothing to be careful.',
  ],
  noble: [
    'Stand aside, or do not. The horse has opinions either way.',
    'A good road is worth more than a good army. Write that down.',
    'I am expected at Severen. I am always expected at Severen.',
    'They tax the paving and call it upkeep. Look at the paving.',
    'The Maer taxes the road, the Church taxes the soul, and I pay both.',
    'My father rode this when it was mud to the knee. He still complains.',
    'One does not hurry. One arrives.',
    'If you reach the town before me, say nothing of it.',
  ],
  driver: [
    'Two inside, and neither of them says please.',
    'I drive it, I do not own it. Different trades entirely.',
    'Flat is money. Every rise costs me a horse an hour.',
    'Step wide of the wheels. They do not stop for apologies.',
    'Eleven years with this team. They know the turns better than I do.',
    'Would not take this road at night. Not for a Vintish noble, not for two.',
    'Whatever you are selling, the people inside have already bought one.',
  ],
  collegefolk: [
    'Two of everything in this town, and four of anything with pages in it.',
    'You can tell the hour by who is running. Morning lecture is the slow ones.',
    'My windows have gone twice this year. I do not ask. I put in smaller panes.',
    'They come here to learn the names of things and cannot remember mine.',
    'Rent goes up at admissions. So does the crying.',
    'If you are hungry, the baker by Anker\'s sets out yesterday\'s loaves before it is light.',
    'The Horse and Four has clean sheets and a man who counts them. I would sooner have Anker\'s.',
    'Somebody nailed a sign up over the Candle. He is a patient man. It must have been a bad night.',
    'I do the washing for forty scholars. It is mostly ink. I hope it is mostly ink.',
    'The Bent Penny will give you a fair price, if you have never heard of any other price.',
  ],
  student: [
    'Three terms in and my tuition went up again. They set it to what hurts.',
    'I am on the Archives list. Reading, not shelving. There is a difference.',
    'Do not go to the Medica with something you could have slept off.',
    'Kilvin will not sign off on the lamp. The lamp is fine. The lamp is excellent.',
    'They put a student on the horns last month. I watched. I would rather not again.',
    'Naming is not a subject. It is a thing that occasionally happens to you.',
    'There is a door down in the Archives with four copper plates on it.',
    'Nobody has opened it. Not the Chancellor. Not anyone.',
    'There is a courtyard in Mains with an apple tree in it, and no door to it from inside. You have to walk round.',
    'Somebody lives under this place. I left half a loaf on the grate and in the morning there was a button.',
    'I spent a term reading about the Amyr and came out knowing less.',
    'Sympathy is just believing two things at once. The trick is the believing.',
    'If you have Alar you have everything. I have about half of one.',
    'Ask me again when I have slept.',
    'Mews has a wing where nobody can keep a candle lit. The rent is lower.',
    'Sit under the pole when there is a wind and watch the leaves. They never go the same way twice, and I have been keeping notes.',
    'You can walk from Mains to Mains and still be lost in Mains.',
    'Every wall of Crucible has been a different colour, and none of it was paint.',
  ],
  trouper: [
    'Edema Ruh. We were somewhere last night and we will be somewhere tomorrow.',
    'There is one family of us, and you are looking at a piece of it.',
    'Play for your supper and you eat better than most men who work.',
    'We do not sing the old Lanre song any more. Nobody will say why.',
    'A troupe went quiet on the Levinshir road. Just stopped arriving places.',
    'Give me a fire, a lute and somebody who has not heard the ending.',
    'Half the towns think we steal children. We can barely feed the ones we have.',
    'My father says a good story is true whether it happened or not.',
    'Seven of them in the stories. Always seven. Count them next time.',
  ],
  changer: [
    'Cealdish, Vintish, or something you would rather not name the owner of?',
    'Coin is only worth what the next man will take for it. Here, that is me.',
    'Past the border they will laugh at Vintish coin. I will not.',
    'I keep a cut. Everyone keeps a cut. I am only honest about mine.',
    'A talent is a talent wherever you carry it. A noble stops at the border.',
  ],
  tinker: [
    'Pots mended, knives ground, news carried. Which are you short of?',
    'A tinker\'s debt is always paid. Remember that, it will matter.',
    'I have string, salt, a good blanket and three things you do not need yet.',
    'Buy the lot and I will tell you what is on the Eld road.',
    'Take the second one. The second one is always the one.',
    'I sold a man a whistle last spring. It saved his life. I charged him a jot.',
    'Iron is dear this year. Ask yourself why that would be.',
    'Nothing I carry is cursed. Nothing I carry is free, either.',
  ],
  // the children who go out to the lightning tree. All of it is ours
  treechild: [
    'You have to be shorter than the stone. You are not. I would go home.',
    'I came on my own. You are meant to come on your own. She came on her own as well.',
    'I am not telling you what I asked him for. That is most of the rule.',
    'He knows where everything is. He knew where our cat was.',
    'I have a good secret. It is worth two favours, or one and a bun.',
    'Do not tell my mother I am here. Do not tell her I have her good spoon.',
    'If you lie to him he knows. He just looks sorry for you.',
    'There are fish in the brook as long as my hand. My other hand.',
  ],
  adem: [
    'You are loud. Not your mouth. Your walking.',
    'I am paid to go to Severen. Speaking to you is not in it.',
    'The Lethani is not a rule. It is the question you ask before the rule.',
    'Your hands are wrong. Everything after the hands will also be wrong.',
    'In Haert we would not have this conversation. We would both be working.',
    'A sword with a name has a history. Yours does not have either.',
  ],
  sweeteater: [
    'Spare a drab. It is for bread. It is not for bread, but spare one.',
    'I had a boat. I had half a boat. Have you got a drab?',
    'It is only the shaking. It stops, after. Have you got anything? Anything small.',
    'I was going to stop when the weather turned. Then it turned.',
  ],
  docker: [
    'Grain up from the valley, wine down from Junpui. I have carried both and been given neither.',
    'You feel it in the knees first. Then one day you feel it in the purse, and that is the end of you.',
    'Pull together or do not pull. One man out of time and the whole load knows it.',
    'Tide does not wait, the master does not wait, and the pay always does.',
    'We sing because it hurts less. Nobody ever told us why, and nobody has asked.',
    'Keep off the edge when it is wet. We fish out two a month, and one of them can swim.',
    'That big crane needs six men walking in the wheels. This one needs four and a rope.',
    'If a crate is marked for the Church, we set it down gently. If it is marked for a baron, we do not.',
    'There are boys asleep in half the empty boxes on this quay. You learn to knock.',
    'Up the hill they say they can smell us. Good. They can smell their dinner coming.',
    'There is an old man in the Half-Mast, up behind the harbour office, who tells stories. Sixth bell, more or less. Go in behind the children.',
  ],
  tally: [
    'Forty in, thirty-nine out. It is always thirty-nine. I would like to meet the fortieth.',
    'If it is not in the book it did not land, and if it did not land nobody can steal it.',
    'I write small because paper costs. I charge large for the same reason.',
    'Sacks are counted twice. Men are counted at the end of the day.',
  ],
  foreman: [
    'Together! No, together. That was four men doing four things.',
    'I had a good singing voice once. This is where it went.',
    'Stand under a load if you like, but tell me your name first, so I can tell your mother.',
    'She lifts what I say she lifts. The rope has never argued yet.',
  ],
  fishwife: [
    'Caught this morning. Do not ask it, ask me.',
    'You want the eyes clear and the gills red. Goes for husbands too.',
    'By noon it is cheap. By night it is for the cats. Pick your hour.',
    'My mother stood at this table, and hers, and the smell is older than all of us.',
  ],
  shipmaster: [
    'Out on the turn of the tide, if they ever finish filling her.',
    'She is not pretty and she is not quick, but she has always come home. I say the same of myself.',
    'Junpui, then Anilin if the wind is kind. It is not a kind wind.',
    'Come aboard and look, by all means. Mind the hatch. Everybody says they will mind the hatch.',
  ],
  levinfolk: [
    'One road in, and it is the same road out. You will not get lost.',
    'We do not see many strangers. You will have been talked about in every kitchen by supper.',
    'The barley is standing well this year. Say it quietly, or it will hear.',
    'My cousin lives two miles north. We think of him as a traveller.',
    'The tavern brews its own. If you do not like it, say it is unusual. That is what we all say.',
    'If you have cut yourself, go to Gran. If you have only cut your thumb, go to Gran and be laughed at.',
    'Everybody here has a porch. It saves going round to people\'s houses to find out what they are doing.',
    'I went to Severen once. It was very tall. I came home.',
  ],
  haertfolk: [
    'You smile a great deal. Are you unwell?',
    'The houses are low because the wind is not. You will understand in the winter.',
    'We have no walls. Nobody has ever wanted to climb one to get at us.',
    'The baths are down the hill, on the west side. They never close. Please use them.',
    'My sister fights for a merchant in Tarbean. Every house in this town is built on somebody\'s pay.',
    'There is no inn. Why would we have an inn? Everybody who comes here has a mother here.',
    'You play music for strangers, with your face showing? I will not tell anybody.',
    'No chimneys. We burn wood in iron, and the wall keeps the heat. A fire you can see is a fire you are wasting.',
  ],
  ademhome: [
    'I am home for one month. I have slept for half of it.',
    'Red is for work. It saves washing, and it saves explaining.',
    'I have been paid to stand behind a great many frightened men. It is quieter here.',
    'The young ones practise in the yard by the school. Watch their feet, and never mind the swords.',
    'You carry a sword to the shops. We carry ours when we are paid to.',
  ],
  trebonfolk: [
    'We do not get many through. The road stops short of us, and so does everybody on it.',
    'If it is about the wedding, I was not there. Nobody was there. Ask anybody.',
    'We ought to have had the shamble-men down by now. You take yours down first and tell me how you sleep.',
    'Straw man on the step, iron over the door, and I still get up twice a night to look.',
    'Best wheat in the valley is on the south side. Best iron is on the north. We eat one and sell the other.',
    'That church took three summers. Every stone in it was cut by somebody buried behind it.',
    'It is quiet for harvest. Somebody should be playing something. Nobody wants to be the one to start.',
    'There is a bed at the inn, if you do not mind being looked at.',
    'They were good people up there. That is all I will say, and I have said it.',
    'The rust has been bad this year. Do not lean on that hinge.',
  ],
  miner: [
    'Iron. All of it, all the way down. You stop tasting it after a year or so.',
    'You sleep sound with good black ore under the bed. That is what my father told me, and he slept like a stone.',
    'Every wheel on the Great Stone Road has a bit of this hill in it.',
    'It is warmer below than up here in winter, and nobody asks you how your day was.',
    'Dark rock is honest rock. It is the pale sort that comes down on you.',
    'We found an old working last spring that none of us dug. We bricked it up again.',
    'I would sooner be half a mile underground than up on that hill after dark.',
    'Pay is every span, and it is gone by the second night. That is what the inn is for.',
  ],
  imrefolk: [
    'There are three plays on tonight and I have promised to be at all of them.',
    'The lamps came from across the river. We do not ask what makes them burn.',
    'Clever people over that bridge. I would not want one for a neighbour.',
    'When the drains fail we send to the University. When they are bored they come to us.',
    'My nephew writes poetry. We tell people he is unwell.',
    'That fountain cost more than my street. Worth it, on a warm evening.',
    'You can hear the Eolian from my window. I pay extra for that window.',
    'I have sat for two painters and a sculptor. None of them got the nose.',
    'If somebody here says they are resting, they are out of work.',
    'Half the city arrived with an instrument and one good shirt.',
  ],
  musician: [
    'One jot on the door at the Eolian, and that is before anybody has listened to you.',
    'I am going to try for my pipes. Not tonight. Soon.',
    'I broke a string in the middle of the best thing I have ever played.',
    'They clapped. It was the polite kind. I know the polite kind.',
    'A patron, a warm room and a full set of strings. I would settle for two.',
    'Anyone can play for people who are listening. Try it at a market.',
    'The stage on the green is free, if you can stand what gets shouted at you.',
    'I know a man with silver pipes. He says it is only a pin. He never takes it off.',
  ],
  /* Severen. The Sheer, the two halves, the lifts and who will not ride in
     them are the second book's; the talk is ours. */
  severenfolk: [
    'Low is where the work is. High is where they look at it.',
    'Free by the stairs, a penny by the freight lift. My knees are worth a penny.',
    'I was born down here and I have been to the top twice. It is flat.',
    'Never stand right under the Sheer after rain. It lets go of things.',
    'They charge silver for the horse lift so that nobody like me is in it.',
    'My mother says the freight lift runs on something out of the University. She takes the stairs. All of them.',
    'You can tell the time by when the Sheer takes the sun off us.',
    'Anything you want is down here. Anything you want to be is up there. So they say, up there.',
    'Three gates, and a guard on each who would like to know your business.',
    'If your hat goes over the edge up there, some child down here has a new hat.',
    'The big house on the rock is the Maer\'s. You can see it from everywhere. That is the idea of it.',
    'Two flights up you stop talking. Four flights up you stop thinking.',
    'My brother is a carter. He knows sundown to the minute, and what he owes the guard for missing it.',
  ],
  courtier: [
    'One does not go down. One sends.',
    'Sit by the rail and you will see everybody worth seeing come up in the horse lift. So will they see you.',
    'You came up by the stairs? How very thorough of you.',
    'The Maer has not been seen at dinner. I have not said so, and nor have you.',
    'A ring is worth more than a letter here, and what it is made of is worth more than the ring.',
    'I never look over the edge. It only encourages it.',
    'That tower has a red lamp in it at all hours. Medicine, one is told.',
    'Everyone in this street is somebody\'s cousin, and most of us are sorry about it.',
  ],
  servant: [
    'Four times down and four times up, and it is not noon.',
    'I take the freight lift. The house pays the penny, and I am not proud.',
    'If you are lost, look rich or look busy. Busy is cheaper.',
    'The flowers in the big garden are selas. I am to say I do not know who they are for.',
    'Mind the walk by the lift. The horses come first there, and they know it.',
    'Quality in the front, coal in the back. I have been both sides of the door and the back is warmer.',
  ],
  liftman: [
    'Penny up, halfpenny down. It is harder to fall upward.',
    'It takes a horse and a wagon. It will take you.',
    'It is not witchery. It is arithmetic, only with more humming.',
    'Half of them will not get on and the other half will not shut up about it.',
  ],
  groom: [
    'One silver bit. The horses do not haggle and nor do I.',
    'Twenty of them, in turns. You see the ones on the walk. The rest are at breakfast.',
    'New rope every season. Do not ask about the old rope.',
    'They walk out and you go up. They walk home and you come down. That is the whole secret.',
  ],
  gateman: [
    'In or out, but not in the middle.',
    'Three gates. This is the good one. They all say that.',
    'Peace-bound, if you are wearing it. That is the custom, and I am the custom.',
    'Straight on for the Sheer. You cannot miss it. People have tried.',
    'We shut at sundown. Out is free after that. In is a penny.',
    'Every night somebody runs the last hundred yards. I do like to watch that.',
  ],
  maersman: [
    'The gardens you may look at. The house you may look at from the gardens.',
    'His Grace is not receiving.',
    'Keep to the gravel.',
    'If you had an appointment I would know your name.',
  ],
  townsfolk: [
    'Mind the well. The rope is older than I am.',
    'Everything costs talents. Even the asking.',
    'My cousin buys salt at the docks and sells it a long way inland. He has a house now.',
    'If you want work, ask at a bar. If you want rest, ask at the same bar.',
    'Ten drabs to a jot, ten jots to a talent, and none of it stays in my hand.',
    'Market was thin today. It is thin most days now.',
    'If you want a bed, ask at the inn before the light goes.',
    'My boy walked out along the road last spring. Still waiting on word.',
    'Strangers used to be news. Now they are just weather.',
    'The stones in the square came off the road. Same quarry, they reckon.',
    'Tehlin came through preaching about the road. Took a collection. Left.',
    'Do not buy the bread after noon. That is all the advice I have.',
    'There is a greystone up the hill. Children dare each other. I did too.',
    'Quiet here. I would not call it peaceful.',
  ],
};

/* What somebody says when you walk straight into them. */
/* What somebody on the road says of a place that has gone wrong since
   yesterday. They will say to keep off it, and never why. */
export const KEEP_OFF = [
  'I would not go by % just now. Do not ask me why.',
  'Everybody is walking the long way round %. So should you.',
  'Something was at % last night. I did not look, and I am glad of it.',
  'If you are going by %, go by it quickly.',
];
/* What people are afraid of where he meets them, and what is to be done about
   it; which land has which is in fears.js. */
export const FEAR_LINES = {
  eater: [
    'If a man down there smiles at you and his teeth are very white, run.',
    'Denner does that to the teeth. They chew it like toffee, and then they sell their shoes.',
    'He had a cooper\'s shop, that one. Now he would cut you for a jot. So give him the jot.',
  ],
  shamble: [
    'They laugh about shamble-men in the city. Out here we carry a torch.',
    'If a straw man is not where it was yesterday, go home. An arrow is no use. Burn it.',
    'It is cold and it is hungry, and it is made of straw. That is all my mother would say.',
  ],
  taken: [
    'A demon looks like anybody. Look at the eyes, and then run.',
    'They put him down at the crossroads and he got up again. You have to use fire.',
    'The priest says the wheel keeps demons off. I keep a lamp lit as well.',
  ],
  draug: [
    'The dead do not all stay in the barrow. Some of them are buried with their swords.',
    'Salt, iron or fire, depending on who you ask. I would start with fire.',
    'A draug is slow. That is the only good thing anybody has ever said of one.',
  ],
};
export const BUMP_LINES = {
  traveller: [
    'Oi — eyes up.',
    'Mind yourself!',
    'Plenty of road for the both of us.',
    'Steady on.',
    'You walk like the paving owes you money.',
    'Watch where you are putting those boots.',
  ],
  farmer: [
    'Careful, you will have the cart over.',
    'Walk round, not through.',
    'There is a whole road there and you found me.',
    'Easy! Easy.',
  ],
  noble: [
    'Do you know who I am? No. Evidently not.',
    'Kindly keep your distance.',
    'That was my shoulder, and it is not yours to move.',
    'Extraordinary.',
  ],
  driver: [
    'Off the wheels, I said!',
    'You will lose a foot doing that.',
    'Mind the team, they spook.',
    'I cannot stop this for you.',
  ],
  collegefolk: [
    'Eyes up out of the book!',
    'Look where you are going. They cannot be teaching you that.',
    'Mind. This is a street, not a corridor.',
  ],
  student: [
    'Mind the notes! Those are a term of notes.',
    'I am already on report, do not help.',
    'Was that sympathy? That was not sympathy, that was you.',
    'Some of us are thinking.',
  ],
  trouper: [
    'Mind the lute. Mind the lute.',
    'You will pay for anything you break, friend.',
    'That is an instrument, not a doorpost.',
    'Careful. We are poorer than we look.',
  ],
  musician: [
    'Mind the neck! Not mine. The lute\'s.',
    'I have a performance tonight and only the two elbows.',
    'If that is out of tune now, I will find you.',
  ],
  sweeteater: ['Do not. Please. I bruise.', 'Was that a drab I heard?'],
  docker: [
    'Load coming through!',
    'Mind your back. Mind mine, too.',
    'Do that at the edge and you will be swimming.',
    'I have been leaned on by barrels. You are nothing.',
  ],
  tally: ['Thirty-seven, thirty- now look.', 'You have made me lose my place.'],
  foreman: ['Off the rope side, you!', 'Not there. Nobody stands there twice.'],
  fishwife: ['Mind the table! That is a day\'s catch.', 'Push the fish about, not me.'],
  treechild: ['Not on the stone! I am on the stone.', 'You are too big for this game.', 'Mind the frog. I have a frog.'],
  child: ['Ow! That is my hand.', 'There is no room. Look. No room.', 'Sit down, then!'],
  shipmaster: ['Steady, now. You are not at sea yet.', 'My deck, my elbows.'],
  levinfolk: ['Oh! I thought you were my brother.', 'There is a whole road to walk on.', 'No harm done. Mind the ruts.'],
  haertfolk: ['You fell into me. I will assume that you fell.', 'Watch your feet. They are not watching themselves.', 'A child here would have stepped round me.'],
  ademhome: ['No. Again, and this time go round.', 'I let you do that. I will not let you do it twice.'],
  trebonfolk: [
    'Watch it. We are none of us at our best.',
    'You will wake the neighbours, and they only just got off.',
    'Mud all over town and you walk into me.',
  ],
  miner: [
    'I have been hit by bigger rocks than you.',
    'Mind the pick, lad.',
    'That will be black by morning. Yours, not mine.',
  ],
  imrefolk: [
    'Oh! You have quite spoiled my entrance.',
    'This coat has been painted, you know. In oils.',
    'Do look where you are going. Everybody else does.',
  ],
  changer: [
    'The scales, man, mind the scales.',
    'Jostle me again and the rate goes up.',
  ],
  tinker: [
    'Mind the pack! There is glass in the pack.',
    'You could have asked and I would have moved.',
    'Three drabs says you do that again.',
    'Walk round, lad. Walk round.',
  ],
  adem: [
    'You are in my way. That is twice now.',
    'Do not touch me again.',
    'That was clumsy. Be better.',
  ],
  townsfolk: [
    'Here — watch it!',
    'Some of us are standing still on purpose.',
    'Was that necessary?',
    'Mind my basket.',
    'There is room enough, surely.',
  ],
};
