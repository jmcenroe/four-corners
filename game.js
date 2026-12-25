/* ============================================================
   THE FOUR CORNERS — the game
   Third-person controller, spring camera with lock-on, combat,
   climbing, wind-calling, swimming, enemies, delves, and the world
   streaming that keeps it all in front of you.
   ============================================================ */

import {
  WORLD, TREBON, heightAt, slopeAt, biomeAt, BIOME, hash2, buildPOIs, buildHeightmap, POI, UNIVERSITY, START,
  reseed, snowfallAt, snowLies, randomSeed, bakeTerrain, roadProject, roadPointAt, ROAD_LENGTH, TOWNS, ROADS, BRIDGE, bridgeGrade, bridgeRise, bridgeSlope, townEdge, docksDist,
  eldDepth, FAE_RING, levelSites, bakedField, placeNameAt,
} from './world.js';

const SAFE_TOWNS = TOWNS.filter(t => t.safe), QUIET_TOWNS = TOWNS.filter(t => t.quiet);

/* Which prop kinds lie on the pitch of the ground instead of standing
   level. Read off the builders once and cached, so a new prop only has
   to set `faceDownhill` in its own userData to be treated that way. */
const PROP_MAKERS = {
  [POI.DELVE]: makeDelve, [POI.INN]: () => makeWayside(1), [POI.STATUE]: makeStatue,
  [POI.CHEST]: makeChest, [POI.CAMP]: makeCamp, [POI.WAYSTONE]: makeWaystone,
};

/* An inn beside the road: a house, a stable, a sign, and a door that opens. */
const makeWayside = (seed, ground = () => 0) => makeTown(seed, 8, 'wayside', ground, null, { x: 0, y: 0, z: 0, yaw: 0, keep: [] });

const facesDownhill = (() => {
  const cache = {};
  return kind => {
    if (cache[kind] === undefined) {
      const mk = PROP_MAKERS[kind];
      cache[kind] = mk ? !!mk().userData.faceDownhill : false;
    }
    return cache[kind];
  };
})();
import { hydraulic, thermal, flowMap } from './erode.js';
import { Terrain, Sea, Footprints, makeToonGradient, drawnAt } from './terrain.js';
import { Sky, Rain, Snow } from './sky.js';
import { makeGrass, makeTrees, makeRocks, makeBushes, makeKerbs, updateWind, setYear, growRound, View } from './flora.js';
import {
  makePlayer, posePlayer, strideRate, poseEnemy, addOutline, setActorGradient, ENEMY_BUILDERS, makeTraveller, makeNoble, makeBast, makeTrapis, makeDeoch, makeThrepe, makeNina, makeElder, makeSwineherd, makePorter, makeGuard, makeDocker, makeHouseholder, makeStudent, makeScholar, CLOAKS, makeHorse, makeCart, makeCoach,
} from './actors.js';
import {
  setPropGradient, basePad, baseExtent, makeWaystone, makeDelve, makeChest, makeRune, makeRuneSeed, makeStatue,
  makeCamp, makeUniversity, makeBridge, makeFaeRing, makeDelveRoom, makeArrow, makeBomb, makeSlash,
  makeBurst, makeFlame, makeSmoke, makeSpiritOrb, makeTalent, makeHeartPickup, makeTorch,
  makeDraught, makeBladeDrop, stoneGeometry, RUNE_RING, KERB_STONES, ROOM,
} from './props.js';
import { makeTown } from './town.js';
import { tickDocks, deckAt, DERRICK } from './docks.js';
import { TOWN_MUSIC } from './scores.js';
import { DOOR as HAVEN_DOOR } from './haven.js';
import { Indoors, INSIDE, ROOM_LINES } from './indoors.js';
import { pushFromRound, nearestOn } from './solids.js';
import { makeArchive, archiveRoom, START_IN, Archive } from './archives.js';
import { Under } from './under.js';
import { hiddenShelves } from './severen.js';
import { Lifts, FARES } from './lifts.js';
import { nameOf } from './warren.js';
import { lensFor, openTo, Bounds, measureProp, girthOf, gapTo } from './bounds.js';
import { TOWNLIGHT } from './masonry.js';
import { Wreck, Pieces } from './wreck.js';
import { Score } from './audio.js';
import { makeComposer } from './post.js';
import { letGo, rehearse, ask } from './stage.js';
import { solid, setGradient as setLookGradient, setRenderer as setLookRenderer, setStyle, updateEnv, applyHulls, style as lookStyle, tickLook, snowOutside, AIR } from './look.js';
import { setTextureAniso } from './textures.js';
import { tickFire, flicker, burnBlue } from './fire.js';
import * as Money from './money.js';
import { Trade, COATS } from './trade.js';
import { SaveStore, BLANK, LAND, resettle } from './save.js';
import { loadAssets, modelFor, assetSlots } from './assets.js';

const THREE = window.THREE;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
const rnd = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

/* ---------------- the people on the road ----------------
   Travellers and townsfolk are not scenery. You can walk into them, you
   can speak to them, and — because a world where the only thing you can
   swing at is a monster is not a world — you can raise a hand against
   them, which is its own kind of answer. */
const FOLK = (role = 'traveller') => ({
  person: role, hp: role === 'adem' ? 34 : 12, bulk: 0.46,
});
const BEAST = () => ({ beast: true, hp: 20, bulk: 0.95, box: [0.34, -1.0, 1.25] });

/* Who is actually on the Great Stone Road: mostly people going about
   their business, and now and then somebody worth stopping for. */
const ROAD_ROLES = ['traveller', 'traveller', 'traveller', 'traveller',
  'student', 'trouper', 'tinker', 'adem'];
const TOWN_ROLES = ['townsfolk', 'townsfolk', 'townsfolk', 'townsfolk',
  'townsfolk', 'student', 'trouper', 'tinker', 'changer'];
/* Imre lives by its players, so a third of the people in it are carrying
   something to play. */
const CROWDS = { IMRE: ['imrefolk', 'imrefolk', 'imrefolk', 'imrefolk', 'musician', 'musician', 'musician', 'student', 'changer'],
  // nobody comes to Trebon who does not live there, bar a tinker
  'THE UNIVERSITY': ['student', 'student', 'student', 'student', 'student', 'collegefolk', 'collegefolk', 'collegefolk', 'musician', 'tinker'],
  // down on the quay, and a few of them up in the town
  DOCKS: ['docker', 'docker', 'docker', 'docker', 'docker', 'docker', 'townsfolk', 'changer', 'tinker'],
  TARBEAN: ['townsfolk', 'townsfolk', 'townsfolk', 'townsfolk', 'townsfolk', 'docker', 'docker', 'student', 'trouper', 'tinker', 'changer'],
  // everybody's business at the bottom, and the few it is all for at the top
  SEVEREN: ['severenfolk', 'severenfolk', 'severenfolk', 'severenfolk', 'severenfolk', 'severenfolk', 'musician', 'tinker', 'changer'],
  'SEVEREN-HIGH': ['courtier', 'courtier', 'courtier', 'courtier', 'servant', 'servant', 'servant'],
  TREBON: ['trebonfolk', 'trebonfolk', 'trebonfolk', 'miner', 'miner', 'miner', 'tinker'] };
/* Who stands where on the quay, and what the gang on the rope call out. */
const PORT_POSTS = { haul: 'docker', bosun: 'foreman', tally: 'tally', fishwife: 'fishwife', skipper: 'shipmaster' };
/* And who has a post in Severen. */
const SEVEREN_POSTS = { freightLow: 'liftman', freightHigh: 'liftman', horseLow: 'groom', horseHigh: 'groom', gateman: 'gateman', maersman: 'maersman' };
const HEAVES = ['And up!', 'Heave, and hold her!', 'All together, now!', 'Up she comes!', 'Lean on it!'];
const roleFrom = t => t[(Math.random() * t.length) | 0];

/* Each person keeps their own shuffled hand of these, so two travellers
   on one stretch of road do not say the same thing and talking to someone
   twice is not an echo. */
/* ---------------- named people ----------------
   Figures the books put somewhere specific, standing where they
   belong, each with a body of their own. A named person is a role with a fixed script rather than a
   shuffled deck — they say the same thing twice because they are the
   same person twice, which is the whole difference between somebody
   worth finding and another body in the square.

   dx/dz are offsets from the town centre, in world metres. `plan` is the
   same in the town's own plan, which turns to face its road. */
const NAMED = [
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
    key: 'bredon', town: 'SEVEREN', plan: [-30.4, -22.2], turn: 0.5, build: () => makeNoble(1),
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
    key: 'simmon', town: 'THE UNIVERSITY', plan: [-11.4, 37.2], turn: 2.3, build: () => makeScholar('simmon'),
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
    key: 'wilem', town: 'THE UNIVERSITY', plan: [-9.6, 38.6], turn: -2.1, build: () => makeScholar('wilem'),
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
    key: 'kilvin', town: 'THE UNIVERSITY', plan: [-33, -19.4], turn: 0.2, build: () => makeScholar('kilvin'),
    name: 'MASTER KILVIN',
    note: '<b>MASTER ARTIFICER</b> · <b>KEEPS THE FISHERY</b>',
    lines: [
      'You have both your eyebrows. Good. That is the beginning of the craft.',
      'I am eleven years at a lamp that will not go out. The first ten were for learning what does not work.',
      'Do not bring me clever. Bring me a thing that is sound, and then we will see if it is clever.',
      'There is one drench in the yard and one by my office. Know where they are before you know anything else.',
    ],
  },
  {
    key: 'elodin', town: 'THE UNIVERSITY', plan: [22.6, 3.2], turn: -0.8, build: () => makeScholar('elodin'),
    name: 'MASTER ELODIN',
    note: '<b>MASTER NAMER</b> · <b>HAS NO SHOES ON</b>',
    lines: [
      'Quick. What is the opposite of a goose? Too slow. It has flown.',
      'I had shoes. They kept telling me where the ground was, and I already knew.',
      'You want to be taught. The grass does not want to be taught, and look how well it is doing.',
      'Do you hear that? Neither do I. Isn\'t it good?',
      'I would jump off something for you, but you would only try to learn from it.',
    ],
  },
  {
    key: 'mola', town: 'THE UNIVERSITY', plan: [-4, -36.8], turn: 0.1, build: () => makeScholar('mola'),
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
    key: 'manet', town: 'THE UNIVERSITY', plan: [-19.4, 7.4], turn: 0.4, build: () => makeScholar('manet'),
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
    key: 'fela', town: 'THE UNIVERSITY', plan: [7.6, 27.2], turn: 0.5, build: () => makeScholar('fela'),
    name: 'FELA',
    note: '<b>WORKS IN THE ARCHIVES</b>',
    lines: [
      'I have been on the desk since morning. A man asked me where the books were.',
      'If you want something out of the Stacks, ask kindly and write clearly. It is astonishing how few manage both.',
      'I have stopped listening for bells. The Fishery has one, and once was enough.',
    ],
  },
  {
    key: 'ambrose', town: 'THE UNIVERSITY', by: 'THE GOLDEN PONY', build: () => makeNoble(2),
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
  /* Haven. Its door is locked, and the grounds are empty. */
  {
    key: 'haven-door', town: 'HAVEN', plan: [3, -3.4], turn: 0, build: () => makePorter(0),
    name: 'JEREMY',
    note: '<b>HAS THE DOOR OF HAVEN</b> · <b>NOBODY GOES IN TODAY</b>',
    lines: [
      'Not without one of the masters. It is locked for them, not against you.',
      'We do not say cells. We say rooms, and we say guests. You would be surprised how much it helps.',
      'They were all somebody\'s cleverest child. You think about that, at night, with the lamps down.',
      'Quiet, is it not? The walls are as thick as I am tall. Somebody asked for them to be.',
      'There is a wall on the east side that is newer than the rest. I was here when it needed to be. I do not tell that one.',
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
const NAMED_BY_KEY = { ...Object.fromEntries(NAMED.map(n => [n.key, n])), ...INSIDE };

/* What a counter says when you walk up to it, and what it says when you
   cannot pay. The trade keys match the signs in props.js. */
const SHOPS = {
  smith: {
    who: 'A SMITH',
    greet: 'Steel, and the grinding of steel. I do not haggle and I do not take promises.',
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
const BOOKS = [
  ['A CHAPBOOK, SPLIT DOWN THE SPINE', 'On the grey stones.\n\nThe author walked to nineteen of them and slept against eleven. He reports no dreams, and then, in another hand, one.'],
  ['A STUDENT\'S COPYBOOK', 'Heat goes from the warm to the cold and asks for nothing. Bind it, and it asks.\n\nUnder this somebody has drawn a very good goose.'],
  ['HOUSEHOLD REMEDIES', 'For a burn, honey. For a cough, honey. For a broken heart, work.\n\nThe page on iron over the door has been torn out and used for something.'],
  ['A HISTORY OF THE STONE ROAD', 'It is older than every city it goes to. The writer finds this strange for forty pages and then changes the subject.'],
  ['NURSERY RHYMES, COLLECTED', 'Seven of them, and every one has a door in it.\n\nIn the margin: ask why the children in Trebon know a verse that the children in Imre leave out.'],
  ['A TREATISE ON SHADOWS', 'A shadow leans away from the light. Where it does not, says the author, look again for the light, and do not stay to look a third time.'],
];

const FOLK_LINES = {
  ...ROOM_LINES,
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
  adem: [
    'You are loud. Not your mouth. Your walking.',
    'I am paid to go to Severen. Speaking to you is not in it.',
    'The Lethani is not a rule. It is the question you ask before the rule.',
    'Your hands are wrong. Everything after the hands will also be wrong.',
    'In Haert we would not have this conversation. We would both be working.',
    'A sword with a name has a history. Yours does not have either.',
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
const BUMP_LINES = {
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
  docker: [
    'Load coming through!',
    'Mind your back. Mind mine, too.',
    'Do that at the edge and you will be swimming.',
    'I have been leaned on by barrels. You are nothing.',
  ],
  tally: ['Thirty-seven, thirty- now look.', 'You have made me lose my place.'],
  foreman: ['Off the rope side, you!', 'Not there. Nobody stands there twice.'],
  fishwife: ['Mind the table! That is a day\'s catch.', 'Push the fish about, not me.'],
  child: ['Ow! That is my hand.', 'There is no room. Look. No room.', 'Sit down, then!'],
  shipmaster: ['Steady, now. You are not at sea yet.', 'My deck, my elbows.'],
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

/* What the holes in the hills are called when you are down one. The
   Underthing is a place of its own, under the University: see warren.js. */
const DELVES = [
  ['A DRY WELL', 'WATER SOMEWHERE BELOW, AND NO WAY TO IT'],
  ['AN OLD CELLAR', 'SOMEBODY LEFT IN A HURRY, LONG AGO'],
  ['A LOW VAULT', 'THE WHOLE HILL IS RESTING ON IT'],
  ['A CRACKED ROOM', 'A CRACK, AND COLD AIR COMING THROUGH IT'],
  ['A DEEP PLACE', 'OLDER THAN THE ROAD ABOVE IT'],
];

/* Seven of them, and nobody who talks about them lives where they can be
   overheard. A sign is never attributed in play — the world simply goes
   wrong for a moment, and the more doors you have opened, the oftener. */
const SIGNS = [
  ['THE FIRE BURNS BLUE', 'NOBODY SAYS ANYTHING ABOUT IT'],
  ['RUST, ON GOOD IRON', 'IT WAS BRIGHT THIS MORNING'],
  ['COLD, WITH NO WIND IN IT', 'THE AIR HAS GONE STILL AND WRONG'],
  ['ROT IN A SOUND TREE', 'IT WAS GREEN YESTERDAY'],
  ['THE SHADOWS FALL WRONG', 'EVERYTHING LEANS AWAY FROM NOTHING'],
];

/* ---------------- tuning ---------------- */
const WALK = 4.4, RUN = 7.6, SPRINT = 12.4;
/* Out of breath: slower than a run, so that it is felt, until this much Alar
   is back. A set amount and not a share, or a bigger wheel would mean a
   longer wait. */
const WINDED = 5.4, SECOND_WIND = 0.8;

/* How fast you can take a grade, as a multiple of your speed on the
   flat. Positive is uphill. Downhill is quicker, with the gain tailing
   off — you cannot keep accelerating down a mountainside — and uphill
   falls away hard enough that a steep face has to be climbed rather
   than jogged up. */
function gradeSpeed(g) {
  if (g > 0) return 1 / (1 + 3.2 * g + 2.2 * g * g);
  const u = -g;
  return Math.min(1.28, 1 + 0.55 * u / (1 + 1.1 * u));
}

/* The same rule for anything else that walks. `sl` is one slopeAt for
   the mover's position; the direction decides how much of that slope it
   is actually taking. A hill is a hill whoever is climbing it. */
function gradeMul(sl, ax, az, load = 1) {
  if (!sl) return 1;
  const g = -(ax * sl.nx + az * sl.nz) / (sl.ny || 1);
  /* `load` is how much more of the hill a thing feels than a walker
     does. A loaded cart labours up a rise a man would barely notice,
     and coming down it is held back rather than let run — a ton of
     oak and turnips on a slope is a problem, not a free ride. */
  if (g > 0) return gradeSpeed(g * load);
  return 1 + (gradeSpeed(g) - 1) / load;
}
const LAMP_LAYER = 30;     // lamps waiting to be lent a light; no camera draws it
/* Weight. Metres per second gained or lost each second on foot: getting
   to a run, the longer pull from a run to a sprint, stopping, and
   changing direction. Raise them for a lighter hero, lower for a heavier. */
const ACCEL = 24, ACCEL_SPRINT = 13, BRAKE = 28, TURN = 38;
const COYOTE = 0.11;       // seconds you may still jump after leaving an edge
const JUMP_EARLY = 0.14;   // seconds a jump pressed before landing is held for
/** Lamps lent real light at once, by quality tier. */
const LAMPS = [3, 4, 5, 6, 8];
const GRAVITY = 26, JUMP_V = 8.4, GLIDE_FALL = 2.3, GLIDE_SPEED = 11.5;
const CLIMB_SPEED = 2.6, SWIM_SPEED = 4.2;
// too deep to walk, and shallow enough to stand again: apart, or he flickers between
const SWIM_IN = 1.15, SWIM_OUT = 1.0;
const STAM_SPRINT = 0.26, STAM_CLIMB = 0.13, STAM_GLIDE = 0.055, STAM_SWIM = 0.08;
const STAM_REGEN = 0.42, STAM_JUMP_CLIMB = 0.22, STAM_SPIN = 0.5;
const RIM = 90;                       // the land runs on off the sheet: this far short of the edge he stops
const SURVEYED = 10;                  // how far round a woken stone the map fills in, in cells of 128 m
const PLAYER_R = 0.42, EYE = 1.5;

const WEAPONS = [
  { name: 'THE KETAN', dmg: 2, reach: 1.1 },
  { name: "A TRAVELLER'S SWORD", dmg: 5, reach: 1.5 },
  { name: 'VINTISH ARMING SWORD', dmg: 9, reach: 1.7 },
  { name: 'ADEMIC STEEL', dmg: 14, reach: 1.9 },
  { name: 'A NAMED BLADE', dmg: 22, reach: 2.0 },
];

const BOMB_DMG = 18;

/* Health that has had a NaN taken off it is never `<= 0` again, so one blow
   with no number in it makes its target immortal. Such a blow is refused. */
const soundBlow = n => Number.isFinite(n) || (console.error('a blow with no number in it', n), false);

const ENEMY_STATS = {
  bandit: { hp: 13, dmg: 3, speed: 3.6, sight: 34, reach: 2.0, windup: 0.5, talent: 0.5, height: 1.5 },
  mercenary: { hp: 42, dmg: 7, speed: 3.2, sight: 40, reach: 3.4, windup: 0.75, talent: 0.8, height: 2.7 },
  /* Hard as stone and nothing inside: a blade does `hard` of its work, an
     arrow the same, and fire does more than its own. They come in threes. */
  scrael: { hp: 18, dmg: 4, speed: 5.4, sight: 38, reach: 1.9, windup: 0.4, talent: 0.7, height: 1.0, hard: 0.5, burns: 1.5 },
  creeper: { hp: 9, dmg: 2, speed: 2.1, sight: 20, reach: 1.4, windup: 0.6, talent: 0.3, height: 1.0 },
  nightwing: { hp: 4, dmg: 1, speed: 6.2, sight: 26, reach: 1.2, windup: 0.3, talent: 0.2, height: 0.5, fly: true },
  husk: { hp: 10, dmg: 3, speed: 3.9, sight: 30, reach: 1.9, windup: 0.45, talent: 0.4, height: 1.5 },
  sympathist: { hp: 28, dmg: 6, speed: 0, sight: 42, reach: 26, windup: 1.1, talent: 1.0, height: 1.9, ranged: true, fly: true },
  sentry: { hp: 50, dmg: 9, speed: 3.0, sight: 30, reach: 22, windup: 1.4, talent: 0.9, height: 1.8, ranged: true },
  /* Six feet at the shoulder, fifteen long and five tons: the book's own
     figures. It eats trees and wants to be left alone, so it notices you at
     `shy` metres and not at `sight` until you have hurt it. It bites what
     is close and breathes fire as far as `breath`. */
  draccus: { hp: 140, dmg: 14, speed: 6.6, sight: 72, shy: 11, reach: 3.4, breath: 10, windup: 0.55, talent: 3, height: 1.9, scale: 0.95, boss: true },
};

/* ============================================================
   Input
   ============================================================ */
/* ----------------------------------------------------------
   Input — keyboard, gamepad, and two pointing-device schemes.

   'mouse'    : click to capture the pointer, then raw movement
                steers the camera and the wheel zooms.
   'trackpad' : nothing is captured. A two-finger swipe steers
                (browsers deliver that as a wheel event with both
                axes), pinch zooms, and a one-finger tap attacks
                while a one-finger drag steers.
   'auto'     : starts as mouse and flips to trackpad the first
                time a wheel event looks like a trackpad.
   ---------------------------------------------------------- */
class Input {
  constructor(canvas) {
    this.k = {};
    this.pressed = {};
    this.pressAt = {};        // for the input buffer
    this.buttons = {};
    this.locked = false;
    this.canvas = canvas;
    this.padPrev = {};

    this.scheme = 'auto';        // 'auto' | 'mouse' | 'trackpad'
    this.trackpadSeen = false;
    this.invertY = false;
    this.swipeFlip = false;      // false: a two-finger swipe leads the view
    this.lookDX = 0;             // every look source funnels through here
    this.lookDY = 0;
    this.zoom = 0;               // in camera-distance units
    this.drag = null;
    this.gestureScale = 1;
    this.onSchemeChange = null;

    /* ---- touch ----
       A phone has no keyboard and no pointer lock (iOS Safari has never
       had it), so the trackpad scheme is the one to extend rather than
       adding a third path. The stick feeds `moveDir` directly as an
       axis pair; buttons set `this.buttons`, which `down`/`hit` already
       read, so no action needs to know touch exists. */
    this.touch = (navigator.maxTouchPoints || 0) > 0
      && matchMedia('(pointer: coarse)').matches;
    this.stick = { x: 0, z: 0 };        // -1..1, already dead-zoned
    this.fingers = new Map();           // on the world itself, not on a button
    // a thumb has a hand's width to turn in, where a mouse has the desk
    this.lookGain = this.touch ? 3.6 : 1.7;

    canvas.style.touchAction = 'none';
    // the canvas has to be focusable, or a click on the world can leave the
    // keyboard talking to the page around us and keys appear to do nothing
    canvas.tabIndex = 0;
    canvas.style.outline = 'none';

    addEventListener('keydown', e => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (!this.k[e.code]) this.press(e.code);
      this.k[e.code] = true;
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyQ',
           'Minus', 'Equal'].includes(e.code)) e.preventDefault();
    });
    addEventListener('keyup', e => { this.k[e.code] = false; });
    // a pointerup can go missing (alt-tab mid-drag, pointer leaves the frame);
    // without this the attack button sticks down and the player charges forever
    const releaseAll = () => { this.k = {}; this.buttons = {}; this.drag = null; this.fingers.clear(); };
    for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, e => this.fingers.delete(e.pointerId));
    addEventListener('blur', releaseAll);
    document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });
    canvas.addEventListener('pointerleave', e => {
      if (this.drag && e.pointerId === this.drag.id && !this.canvas.hasPointerCapture?.(e.pointerId)) {
        if (this.drag.charging) this.buttons['Mouse0'] = false;
        this.drag = null;
      }
    });

    /* ---- pointer: one path for mouse, trackpad and touch ---- */
    canvas.addEventListener('pointerdown', e => {
      this.focusCanvas();
      if (this.locked) {
        this.buttons['Mouse' + e.button] = true;
        this.press('Mouse' + e.button);
        return;
      }
      if (e.button === 2) { this.press('Mouse2'); return; }
      if (e.button !== 0) return;
      if (this.wantsPointerLock) { this.requestLock(); return; }
      if (e.pointerType === 'touch') {
        // a second finger is a pinch, and neither of them is a swing
        this.fingers.set(e.pointerId, [e.clientX, e.clientY]);
        if (this.fingers.size > 1) {
          if (this.drag && this.drag.charging) this.buttons['Mouse0'] = false;
          this.drag = null;
          try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* a nicety */ }
          return;
        }
      }
      this.drag = {
        id: e.pointerId, x: e.clientX, y: e.clientY,
        moved: 0, t: performance.now(), looking: false, charging: false,
      };
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* capture is a nicety */ }
    });

    addEventListener('pointermove', e => {
      if (this.locked) { this.lookDX += e.movementX; this.lookDY += e.movementY; return; }
      const f = this.fingers.get(e.pointerId);
      if (f) {
        const other = [...this.fingers].find(([id]) => id !== e.pointerId);
        const gap = () => Math.hypot(f[0] - other[1][0], f[1] - other[1][1]);
        const was = other && gap();
        f[0] = e.clientX; f[1] = e.clientY;
        if (other) { this.zoom -= (gap() - was) * 0.035; return; }
      }
      const d = this.drag;
      if (!d || e.pointerId !== d.id) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      d.x = e.clientX; d.y = e.clientY;
      d.moved += Math.hypot(dx, dy);
      if (d.moved > 7 && !d.charging) {
        d.looking = true;
        this.lookDX += dx * this.lookGain;
        this.lookDY += dy * this.lookGain;
      }
    });

    const endDrag = e => {
      if (this.locked) { this.buttons['Mouse' + e.button] = false; return; }
      const d = this.drag;
      if (!d || e.pointerId !== d.id) return;
      this.drag = null;
      if (d.charging) { this.buttons['Mouse0'] = false; return; }   // releasing a held charge
      if (!d.looking) this.press('Mouse0');                         // a clean tap is a swing
    };
    addEventListener('pointerup', endDrag);
    addEventListener('pointercancel', e => {
      if (this.drag && e.pointerId === this.drag.id) {
        if (this.drag.charging) this.buttons['Mouse0'] = false;
        this.drag = null;
      }
    });

    /* ---- wheel: zoom under a mouse, look under a trackpad ---- */
    addEventListener('wheel', e => {
      // menus scroll normally; only the world takes the wheel as a control
      const onWorld = e.target === canvas || e.target === document.body
        || e.target === document.documentElement
        || !!e.target.closest?.('#minimapBox');   // a swipe that crosses the dial still looks
      if (!onWorld) return;
      if (e.ctrlKey) {                       // pinch arrives as ctrl+wheel
        this.zoom += e.deltaY * 0.035;
        this.markTrackpad();
        e.preventDefault();
        return;
      }
      this.sniffDevice(e);
      // a real wheel notch is one big whole step on one axis — zoom with it
      // even under the trackpad scheme, so a mouse on a Mac still behaves
      const notch = e.deltaX === 0 && Math.abs(e.deltaY) >= 60 && Number.isInteger(e.deltaY);
      if (this.usingTrackpad && !notch) {
        // natural scrolling reports the opposite of what the fingers did
        const way = this.swipeFlip ? 1 : -1;
        this.lookDX += e.deltaX * 1.25 * way;
        this.lookDY += e.deltaY * 1.25 * way;
        e.preventDefault();
      } else {
        this.zoom += Math.sign(e.deltaY) * 0.9;
      }
    }, { passive: false });

    // Safari reports trackpad pinch as its own gesture events
    canvas.addEventListener('gesturestart', e => { e.preventDefault(); this.gestureScale = e.scale; });
    canvas.addEventListener('gesturechange', e => {
      e.preventDefault();
      if (this.touch) return;       // an iPhone reports its fingers twice; they are counted above
      this.zoom -= (e.scale - this.gestureScale) * 16;
      this.gestureScale = e.scale;
      this.markTrackpad();
    });
    canvas.addEventListener('gestureend', e => e.preventDefault());

    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      if (this.onLockChange) this.onLockChange(this.locked);
    });
  }

  /** True when the camera should be driven by captured pointer movement. */
  get usingTrackpad() {
    if (this.scheme === 'trackpad') return true;
    if (this.scheme === 'mouse') return false;
    return this.trackpadSeen;
  }
  get wantsPointerLock() { return !this.usingTrackpad && !this.locked; }

  markTrackpad() {
    if (this.trackpadSeen) return;
    this.trackpadSeen = true;
    if (this.scheme === 'auto' && this.onSchemeChange) this.onSchemeChange('trackpad');
  }

  /** A mouse wheel ticks in big whole steps on one axis; a trackpad does not. */
  sniffDevice(e) {
    if (this.trackpadSeen || this.scheme !== 'auto') return;
    const fine = e.deltaMode === 0 && Math.abs(e.deltaY) < 36 && Math.abs(e.deltaY) > 0;
    if (Math.abs(e.deltaX) > 0.5 || (fine && !Number.isInteger(e.deltaY))) this.markTrackpad();
  }

  setScheme(s) {
    this.scheme = s;
    if (s === 'trackpad' && this.locked) document.exitPointerLock?.();
  }

  requestLock() {
    try {
      const r = this.canvas.requestPointerLock && this.canvas.requestPointerLock();
      if (r && r.catch) r.catch(() => { this.markTrackpad(); });
    } catch (err) { this.markTrackpad(); }
  }

  /** Holding still with the button down charges; it is not a drag. */
  updateDrag() {
    const d = this.drag;
    if (!d) return;
    const held = performance.now() - d.t;
    if (!d.looking && !d.charging && held > 260) {
      d.charging = true;
      this.buttons['Mouse0'] = true;
    }
    /* Nobody charges for six seconds; this is a pointerup we never received.
       A look is another matter: a thumb rests on the glass for minutes. */
    if (d.charging && held > 6000) {
      this.buttons['Mouse0'] = false;
      this.drag = null;
    }
  }

  pollPad() {
    this.updateDrag();
    const pads = navigator.getGamepads ? navigator.getGamepads() : null;
    const p = pads && pads[0];
    this.pad = null;
    if (!p) return;
    const dz = v => Math.abs(v) < 0.18 ? 0 : v;
    this.pad = {
      lx: dz(p.axes[0] || 0), ly: dz(p.axes[1] || 0),
      rx: dz(p.axes[2] || 0), ry: dz(p.axes[3] || 0),
      a: p.buttons[0]?.pressed, b: p.buttons[1]?.pressed, x: p.buttons[2]?.pressed, y: p.buttons[3]?.pressed,
      lb: p.buttons[4]?.pressed, rb: p.buttons[5]?.pressed,
      lt: (p.buttons[6]?.value || 0) > 0.4, rt: (p.buttons[7]?.value || 0) > 0.4,
      start: p.buttons[9]?.pressed, select: p.buttons[8]?.pressed,
      l3: p.buttons[10]?.pressed,
    };
    for (const key in this.pad) {
      const v = this.pad[key];
      if (typeof v === 'boolean') {
        if (v && !this.padPrev[key]) this.press('Pad_' + key);
        this.padPrev[key] = v;
      }
    }
  }

  press(code) { this.pressed[code] = true; this.pressAt[code] = performance.now(); }

  /* ---------------------------------------------------------
     Bind the on-screen controls. Everything here ends up in the
     same two places the keyboard does — `press()` for an edge and
     `buttons` for a held key — so no action in the game needs to
     know whether a finger or a key sent it.

     The stick pad swallows its own pointer events (the overlay sits
     above the canvas), which is why the right half of the screen is
     still free to drive the existing drag-to-look path.
     --------------------------------------------------------- */
  bindTouch(root) {
    if (!this.touch || !root) return;
    document.body.classList.add('touch');

    /* A short buzz on press is the only feedback a glass button can give
       that your thumb registers without looking. Android honours it;
       iOS ignores it and nothing breaks. */
    const buzz = navigator.vibrate ? ms => { try { navigator.vibrate(ms); } catch (e) {} } : () => {};

    /* Idle, the controls sink back out of the way. Any touch wakes them
       and a few seconds of nothing lets them fade again, so standing
       still and looking at the world is not done through a grid of
       buttons. */
    const groups = [root.querySelector('#touchBtns'), root.querySelector('#touchTop'),
                    root.querySelector('#stickPad')].filter(Boolean);
    let restT = 0;
    const rest = v => { for (const el of groups) el.classList.toggle('rest', v); };
    const wake = () => {
      rest(false);
      clearTimeout(restT);
      restT = setTimeout(() => rest(true), 4000);
    };
    root.addEventListener('pointerdown', wake, true);
    this.canvas.addEventListener('pointerdown', wake);
    wake();

    /* ---- left thumbstick ---- */
    const pad = root.querySelector('#stickPad');
    const nub = root.querySelector('#stickNub');
    const R = 52;                       // travel in px before the nub pins

    /* Sprint: double-tap the stick and hold.

       It used to be full deflection, which is wrong — running hard in a
       straight line is the single most ordinary thing you do with a
       thumbstick, so Alar drained whenever you were simply going
       somewhere. A dedicated button is the obvious alternative and is
       also wrong: sprint is *sustained*, so a button on the right side
       pins the thumb that HIT and the camera need. Double-tap keeps it
       on the thumb already committed to the stick, and nobody taps
       twice inside 300 ms by accident. */
    const DOUBLE_TAP = 300;
    let id = null, lastUp = -1e9, latched = false;

    const set = (dx, dy) => {
      const d = Math.hypot(dx, dy);
      if (d > R) { dx *= R / d; dy *= R / d; }
      nub.style.transform = `translate(${dx}px, ${dy}px)`;
      // dead zone first, then renormalise so the usable range is the full 0..1
      const m = Math.min(1, Math.hypot(dx, dy) / R);
      const live = m < 0.18 ? 0 : (m - 0.18) / 0.82;
      const k = m > 0 ? live / m : 0;
      this.stick.x = (dx / R) * k;
      this.stick.z = (dy / R) * k;
      // the latch still needs you to actually be moving, so a double-tap
      // that comes to rest in the dead zone does not quietly burn Alar
      const sprint = latched && live > 0.5;
      this.buttons['ShiftLeft'] = sprint;
      pad.classList.toggle('sprint', sprint);
    };
    const clear = () => {
      if (id !== null) lastUp = performance.now();
      id = null; latched = false;
      this.stick.x = 0; this.stick.z = 0;
      this.buttons['ShiftLeft'] = false;
      nub.style.transform = '';
      pad.classList.remove('live', 'sprint');
    };
    pad.addEventListener('pointerdown', e => {
      e.preventDefault();
      id = e.pointerId;
      latched = performance.now() - lastUp < DOUBLE_TAP;
      pad.classList.add('live');
      buzz(latched ? 16 : 8);
      // capture is a nicety — a finger that slides off the pad keeps
      // steering — but never let it swallow the press itself
      try { pad.setPointerCapture(e.pointerId); } catch (err) {}
      const r = pad.getBoundingClientRect();
      set(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
    });
    pad.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return;
      e.preventDefault();
      const r = pad.getBoundingClientRect();
      set(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
    });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) {
      pad.addEventListener(ev, e => { if (e.pointerId === id) clear(); });
    }
    addEventListener('blur', clear);
    document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); });

    /* ---- the tray ----
       Only HIT, JUMP and this toggle stay on screen; the rest open
       upward out of it. It shuts again as soon as you have used
       something, because every one of those is a one-shot action and
       leaving it open just puts a wall back over the world. */
    const cluster = root.querySelector('#touchBtns');
    let trayT = 0;
    const setTray = open => {
      cluster.classList.toggle('open', open);
      clearTimeout(trayT);
      if (open) trayT = setTimeout(() => cluster.classList.remove('open'), 6000);
    };

    /* ---- action buttons ----
       `hold` buttons mirror a key being held (attack charges, the bow
       draws); the rest fire a single edge the way a keypress does.
       `tray` ones live behind the toggle and close it on release. */
    const BTN = {
      tbHit:   { code: 'Mouse0', hold: true },
      tbJump:  { code: 'Space' },
      tbUse:   { code: 'KeyE' },
      tbDrink: { code: 'KeyF', tray: true },
      tbBomb:  { code: 'KeyG', tray: true },
      tbBow:   { code: 'KeyR', hold: true, tray: true },
      tbLock:  { code: 'KeyQ', tray: true },
      tbMenu:  { code: 'Escape' },
    };

    const more = root.querySelector('#tbMore');
    if (more) {
      more.addEventListener('pointerdown', e => {
        e.preventDefault();
        buzz(9);
        setTray(!cluster.classList.contains('open'));
      });
      more.addEventListener('contextmenu', e => e.preventDefault());
    }
    for (const id2 in BTN) {
      const el = root.querySelector('#' + id2);
      if (!el) continue;
      const { code, hold, tray } = BTN[id2];
      el.addEventListener('pointerdown', e => {
        e.preventDefault();
        this.focusCanvas();
        this.press(code);
        buzz(hold ? 12 : 9);
        // the tray must not time out from under a thumb that is holding
        // one of its buttons — the bow is drawn for as long as you like
        if (tray) clearTimeout(trayT);
        try { el.setPointerCapture(e.pointerId); } catch (err) {}
        if (hold) { this.buttons[code] = true; el.classList.add('on'); }
      });
      const off = () => {
        if (hold) { this.buttons[code] = false; el.classList.remove('on'); }
        if (tray) setTray(false);
      };
      for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(ev, off);
      addEventListener('blur', off);
      el.addEventListener('contextmenu', e => e.preventDefault());
    }
  }

  focusCanvas() {
    try { if (document.activeElement !== this.canvas) this.canvas.focus({ preventScroll: true }); } catch (e) {}
  }

  /* An edge survives for a short window instead of only the frame it landed
     on, so an attack pressed during the last swing's recovery still lands
     rather than being silently eaten. */
  buffered(...codes) {
    const now = performance.now();
    return codes.some(c => now - (this.pressAt[c] || -1e9) < 190);
  }
  consume(...codes) { for (const c of codes) { this.pressAt[c] = -1e9; this.pressed[c] = false; } }

  down(...codes) { return codes.some(c => !!this.k[c] || !!this.buttons[c]); }
  hit(...codes) {
    for (const c of codes) if (this.pressed[c]) { this.pressed[c] = false; return true; }
    return false;
  }
  endFrame() { this.pressed = {}; this.lookDX = 0; this.lookDY = 0; this.zoom = 0; }
}

/* The open world's scene, which notices lamps as they come and go so that
   nobody has to walk the whole of it looking for them every frame. A lamp
   counts when what carries it joins the scene; one hung on something
   already standing there has to be shown to `keepLamps`. */
class World extends THREE.Scene {
  constructor() { super(); this.lamps = new Set(); }
  add(...objs) { super.add(...objs); for (const o of objs) this.keepLamps(o); return this; }
  remove(...objs) {
    super.remove(...objs);
    if (this.lamps.size) for (const o of objs) o.traverse(l => this.lamps.delete(l));
    return this;
  }
  keepLamps(obj) {
    obj.traverse(l => {
      if (!l.isPointLight || l.userData.lent) return;
      l.layers.set(LAMP_LAYER);
      l.userData.at = new THREE.Vector3();
      this.lamps.add(l);
    });
  }
}

/* ============================================================
   Game
   ============================================================ */
export class Game {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.ui = ui;
    this.input = new Input(canvas);
    this.input.bindTouch(document.getElementById('touch'));
    this.audio = new Score();
    this.store = new SaveStore();
    this.f = BLANK();
    this.slot = 0;
    this.state = 'title';
    this.time = 0;
    this.slowmo = 1;
    this.slowmoT = 0;

    /* Quality governs itself: the frame time decides how much the renderer
       is allowed to do, so a slow machine loses effects instead of frames.

       Tiers run 0-4, and 0 exists only for phones: half resolution, no
       shadow map, grass and full-detail trees pulled in close. A touch
       device starts at 1 rather than the desktop 4, because by the time
       the governor has measured 45 frames the first impression is spent
       and the governor only ever steps one tier at a time. */
    this.perfTier = this.input.touch ? 1 : 4;
    /* A machine that settled somewhere last time starts there, rather
       than opening every visit at the heaviest setting it already failed. */
    try {
      const was = parseInt(localStorage.getItem('fourcorners.open.tier'), 10);
      if (was >= 0 && was <= 4) this.perfTier = was;
    } catch (e) {}
    this._frameLog = [];
    this._tierT = 0;        // seconds before the tier may move again
    this._calmT = 0;        // seconds spent holding the display's own rate
    this._tryT = 99;        // seconds since the last step up
    this._tryFails = [0, 0, 0, 0, 0];

    /* MSAA is bought and never used — everything goes through the composer's
       render target, where the context's antialias flag does not apply — and
       on a tile-based mobile GPU asking for it still costs memory. SMAA in
       the post chain is what actually smooths edges here. */
    this.renderer = new THREE.WebGLRenderer({
      canvas, antialias: !this.input.touch, powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(this.tierPixelRatio(this.perfTier));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // keep r150-era light units and output, so the art does not shift under us
    if ('useLegacyLights' in this.renderer) this.renderer.useLegacyLights = true;
    if ('outputColorSpace' in this.renderer) this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;

    /* near 0.1 / far 4000 is a depth range of 40,000:1, and some phones
       only give you a 16-bit depth buffer to hold it — which reads as
       z-fighting shimmer across the whole landscape. Fog is opaque by
       1600 m, so nothing beyond 1800 was ever visible to begin with. */
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.25, 1800);
    this.scene = new World();
    this.gradient = makeToonGradient(5);
    setActorGradient(this.gradient);
    setPropGradient(this.gradient);
    setLookGradient(this.gradient);
    /* Both of these have to be settled before a single material is
       built — the textures are baked once and cached, and the style
       decides which materials exist at all. */
    setTextureAniso(this.input.touch ? 4 : 16);
    let want = 'natural';
    try { want = localStorage.getItem('fourcorners.open.look') || 'natural'; } catch (e) {}
    setStyle(want, []);
    setLookRenderer(this.renderer);

    this.enemies = [];
    this.above = { enemies: [], projectiles: [] };   // left on the surface while he is under it
    this.travellers = [];
    this.townsfolk = [];
    this.roads = ROADS.map(r => r.line);   // the maps draw them
    this.projectiles = [];
    this.effects = [];
    this.pickups = [];
    this.propNodes = new Map();
    this._sentFor = [];     // enemies on their way into the world
    this.labels = [];

    // camera rig
    this.cam = { yaw: Math.PI, pitch: 0.16, dist: 6.8, want: 6.8, boom: 6.8, lift: 0, liftTo: 0, near: 0.25, height: 1.68, shake: 0, manualT: 9, combat: 0, fov: 62 };
    this.lockTarget = null;
    this.paved = [];           // props with something to stand on

    addEventListener('resize', () => this.resize());
    this.resize();

    /* A phone throws away a page it has put in the background whenever it
       wants the memory, and never says so. Leaving is the last warning. */
    const leaving = () => { if (!['title', 'loading', 'dead'].includes(this.state)) this.save(false, true); };
    document.addEventListener('visibilitychange', () => { if (document.hidden) leaving(); });
    addEventListener('pagehide', leaving);

    // it takes the graphics back the same way. three rebuilds everything
    // but the light probe, which was drawn and not loaded
    canvas.addEventListener('webglcontextrestored', () => {
      if (this.sky) updateEnv(this.renderer, this.sky, true);
      this._resized = true;
    });
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this._w = w; this._h = h;
    // the budget is for this window, and a fold or a turn makes it another
    this.renderer.setPixelRatio(this.tierPixelRatio(this.perfTier));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = lensFor(this.cam.fov, w / h);        // a phone being turned has its new lens at once
    this.camera.updateProjectionMatrix();
    if (this.post) this.post.resize(w, h);
    this._resized = true;       // and the canvas is blank until something draws
  }

  /* ---------------- boot ---------------- */
  async boot(onProgress) {
    const step = async (label, fn) => { onProgress && onProgress(label); await new Promise(r => setTimeout(r, 0)); return fn(); };

    // external models if this build can reach any; a no-op in the artifact
    await step('looking for assets', () => loadAssets());

    /* Build the land that is about to be asked for: the one last walked in.
       A guess at random was thrown away on BEGIN, and a slow phone sat
       through the whole of it twice. */
    const last = this.store.loadLocal().filter(f => f.used && f.seed)
      .sort((a, b) => (b.updated || 0) - (a.updated || 0))[0];
    await this.buildWorld(last ? last.seed : randomSeed(), step);
    this._unwalked = !last;

    await step('cutting the deep places', () => {
      this.delveScene = new THREE.Scene();
      this.delveScene.background = new THREE.Color(0x05070c);
      this.delveScene.fog = new THREE.Fog(0x05070c, 10, 48);
      const amb = new THREE.AmbientLight(0x4a5f78, 0.8);
      this.delveScene.add(amb);
      const key = new THREE.DirectionalLight(0x9fd8ff, 0.55);
      key.position.set(6, 14, 8);
      this.delveScene.add(key);
      this.under = { amb, key, scene: this.delveScene };
      this.delveRoom = null;
      this.delvePieces = new Pieces(this.delveScene, 60);
    });

    await step('lighting the scene', async () => {
      this.post = await makeComposer(this.renderer, this.scene, this.camera);
      if (this.post) {
        this.applyPostForStyle();
        this.ui.setPostAvailable(true);
      }
    });

    await step('waking the traveller', () => {
      const ext = modelFor('player');
      if (ext) {
        this.player = new THREE.Group();
        this.player.add(ext);
      } else {
        this.player = makePlayer();
        addOutline(this.player, 0.021);
      }

      this.player.traverse(o => { if (o.isMesh) o.castShadow = true; });
      this.scene.add(this.player);
      this.p = {
        x: START.x, y: 0, z: START.z, vx: 0, vy: 0, vz: 0,
        yaw: 0, speed: 0, grounded: true, state: 'idle', phase: 0,
        attackT: 0, combo: 0, chargeT: 0, drawn: false, weapon: 'sword',
        invuln: 0, hurtT: 0, climbT: 0, gliding: false, swimming: false,
        lean: 0, turn: 0, headYaw: 0, dodgeT: 0, dodgeDir: [0, 0],
        aim: 0, bowDraw: 0, fallFrom: 0,
        coyote: 0, jumpBuf: 0, jumpHeld: false, land: 0, push: 0, rise: 0, riseV: 0,
        wetT: 0, lastGroundY: 0, winded: false, ranOut: false,
      };
      this.p.y = heightAt(this.p.x, this.p.z);
    });

    await step('gathering the company', () => this.rehearse());

    this.store.onStatus = s => this.ui.setSyncStatus(s);
    this.store.connect().then(() => this.ui.setFiles(this.store.files));
    onProgress && onProgress('ready');
    this.ui.setFiles(this.store.files);
    this.loop();
  }

  /* ---------------- people on the road ----------------
     The road exists to connect places, so somebody has to be using it.
     Travellers are placed by distance along the road rather than in the
     world, which keeps them on the paving however it bends, and they are
     only kept alive in the stretch the player can actually see. */
  updateTravellers(dt) {
    if (this.mode === 'delve') return;
    const p = this.p;
    const near = roadProject(p.x, p.z);
    const live = this.travellers;

    for (let i = live.length - 1; i >= 0; i--) {
      const tr = live[i];
      if (Math.abs(tr.s - near.s) > 340 || near.dist > 460) {
        for (const part of tr.parts) this.clearAway(part.obj);
        live.splice(i, 1);
      }
    }

    if (near.dist < 400) {
      while (live.length < 6) {
        const ahead = Math.random() < 0.5 ? 1 : -1;
        const s = near.s + ahead * (80 + Math.random() * 210);
        if (s < 14 || s > ROAD_LENGTH - 14) break;
        // asked before they are built: the longest party, facing either way, and a stride
        if (live.some(b => this.roadGap({ s, dir: 1, fore: 6, aft: -6 }, b) < 3)) break;
        const party = this.makeRoadParty(s);
        if (!party) break;
        live.push(party);
      }
    }

    /* Whoever is behind on the same side falls in behind, at the pace of
       the one in front, and never closer than a stride. The two sides of
       the road have room for each other, so nobody has to swerve. */
    for (const a of live) {
      a.hold = 1;
      for (const b of live) {
        if (a === b || a.dir !== b.dir || (b.s - a.s) * a.dir <= 0) continue;
        const gap = this.roadGap(a, b);
        if (gap < 7) a.hold = Math.min(a.hold, clamp((gap - 1.2) / 5.8, 0, 1));
      }
    }

    for (const tr of live) {
      const folk = this.inTheWay(tr);
      if (folk) { tr.hold = 0; if (folk.target && !folk.fixed) { folk.wait = 0; folk.speed = Math.max(folk.speed, 1.6); } }
      // frightened parties put their heads down and make distance
      if (tr.spook > 0) tr.spook -= dt;
      /* Even a graded road has grades on it, and a loaded cart feels
         them. The whole party takes the pace of the line it is on. */
      const here = roadPointAt(tr.s);
      // on the bridge it is the paving that counts, not the bed of the river
      const up = bridgeGrade(tr.s);
      const sl = up ? bridgeSlope(tr.s) : slopeAt(here.x, here.z, 1.2);
      const grade = gradeMul(sl, here.dx * tr.dir, here.dz * tr.dir, tr.load || 1);
      const pace = tr.speed * (tr.spook > 0 ? 2.1 : 1) * tr.hold * grade;
      // what the road is doing underfoot, for the pitch below
      tr.pitch = Math.atan(up ? up * tr.dir : -(here.dx * tr.dir * sl.nx + here.dz * tr.dir * sl.nz) / (sl.ny || 1));
      tr.s += tr.dir * pace * dt;
      /* The road runs out at a town. They stand there until nobody is
         looking and the other side is clear, and then they are on their
         way back: a coach cannot turn round in its own length. */
      const end = clamp(tr.s, 14, ROAD_LENGTH - 14);
      if (tr.s !== end) {
        tr.s = end;
        const c = this.camera.position, at = roadPointAt(end), dx = at.x - c.x, dz = at.z - c.z;
        const seen = Math.hypot(dx, dz) < 90 && dx * Math.sin(this.cam.yaw) + dz * Math.cos(this.cam.yaw) < 14;
        if (!seen) {
          tr.dir *= -1; tr.lane *= -1;
          if (live.some(b => b !== tr && b.dir === tr.dir && this.roadGap(tr, b) < 1.5)) { tr.dir *= -1; tr.lane *= -1; }
        }
      }
      tr.phase += pace * dt * 2.6;

      for (const part of tr.parts) {
        if (part.gone) continue;
        if (part.rides) {
          // carried by whatever it sits on, so only the pose is ours
          poseEnemy(part.obj, {
            t: this.time, dt, phase: tr.phase, speed: 0, seat: true,
            yaw: 0, attack: 0, alert: false, squash: 0,
          });
          this.seatPose(part, tr);
          // close enough for a shoulder or a blade: the saddle is never
          // more than a stride from the animal carrying it
          const par = part.obj.parent;
          if (par) { part.wx = par.position.x; part.wz = par.position.z; }
          continue;
        }
        // every member is placed by its own offset along the road, so a
        // team stays in front of the shafts however the road bends
        const pt = roadPointAt(tr.s + part.offs * tr.dir);
        const nx = -pt.dz, nz = pt.dx;
        // a shoulder knocks them off their line, and they drift back
        const x = pt.x + nx * (tr.lane + part.lat) + (part.shoveX || 0);
        const z = pt.z + nz * (tr.lane + part.lat) + (part.shoveZ || 0);
        const y = this.standAt(x, z);
        part.obj.position.set(x, y + (part.lift || 0), z);
        const heading = part.look > 0 && part.person
          ? Math.atan2(p.x - x, p.z - z)          // turned to see who that was
          : Math.atan2(pt.dx * tr.dir, pt.dz * tr.dir);
        /* People stay upright; a horse or a vehicle noses up the rise
           and down the fall, or a cart on a grade has one axle buried
           and the other in the air. */
        if (part.person) {
          part.obj.rotation.y = heading;
        } else {
          part.obj.rotation.order = 'YXZ';
          part.obj.rotation.set(-tr.pitch, heading, 0);
        }
        part.wx = x; part.wz = z; part.heading = heading;

        if (part.wheels) {
          for (const w of part.wheels) {
            const spin = w.userData.spin || w;
            // the party already faces the way it goes, so a wheel only ever rolls forward
            spin.rotation.z += (pace * dt) / (w.userData.r || 0.5);
          }
        } else if (part.pose) {
          poseEnemy(part.obj, {
            t: this.time, dt, phase: tr.phase + (part.phase || 0),
            speed: part.mounted ? 0 : pace, seat: part.mounted,
            yaw: 0, attack: 0, alert: false, squash: 0,
          });
          if (part.mounted) this.seatPose(part, tr);
        }
      }
    }
  }

  /** Clear road between two parties, end to end. Under nothing if they
      are alongside each other. */
  roadGap(a, b) {
    const span = t => t.dir > 0 ? [t.s + t.aft, t.s + t.fore] : [t.s - t.fore, t.s - t.aft];
    const [a0, a1] = span(a), [b0, b1] = span(b);
    return Math.max(b0 - a1, a0 - b1);
  }

  /** Is anybody standing in the road in front of them? They pull up, rather
      than push him along it or go through him. Says who. */
  inTheWay(tr) {
    const at = roadPointAt(tr.s + tr.fore * tr.dir), fx = at.dx * tr.dir, fz = at.dz * tr.dir;
    const x = at.x - at.dz * tr.lane, z = at.z + at.dx * tr.lane;
    const by = (px, pz) => {
      const dx = px - x, dz = pz - z, ahead = dx * fx + dz * fz;
      return ahead > -0.6 && ahead < 2.4 && Math.abs(dx * fz - dz * fx) < tr.wide + 0.5;
    };
    const p = this.p;
    if (by(p.x, p.z)) return p;
    for (const f of this.townsfolk) if (!f.gone && by(f.x, f.z)) return f;
    for (const e of this.enemies) if (e.alive && by(e.x, e.z)) return e;
    return null;
  }

  /* ---------------- people in the towns ----------------
     Townsfolk are not going anywhere in particular: they cross the
     square, stop at a stall or the well for a while, then pick
     somewhere else. That loitering is what separates a lived-in town
     from a set of empty buildings. */
  updateTownsfolk(dt) {
    if (this.mode === 'delve') return;
    const p = this.p;
    let town = null, best = Infinity;
    for (const t of TOWNS) {
      const d = Math.hypot(t.x - p.x, t.z - p.z);
      if (d < best) { best = d; town = t; }
    }
    const live = this.townsfolk;

    /* The crowd belongs to one town. Walking out of range clears it,
       and so does arriving somewhere else — without the second test a
       town's shopkeepers and named people follow you down the road,
       because every one of them is `fixed` and never walks home. */
    if (best > town.r + 150) town = null;
    const here = town ? town.name : null;
    if (this._folkTown !== here) {
      for (const f of live) this.clearAway(f.obj);
      live.length = 0;
      this._folkTown = here;
    }
    if (!here) return;

    const pp = this._pp || (this._pp = [0, 0]);
    /* A town this wide keeps people only where somebody is there to meet them,
       and they go between the places the plan says people go: its middle is
       the Archives, and nobody takes a stroll through those. Tarbean goes on
       down to the water. */
    const city = town.r > 100, tiers = !!town.tier, wide = city || town.docks || tiers, home = this.townNode(town), port = town.docks ? this.docksNode() : null;
    const haunts = wide && home ? this.hauntsOf(home, port) : null;
    if (wide) for (let i = live.length - 1; i >= 0; i--) {
      if (live[i].thief || (Math.hypot(live[i].x - p.x, live[i].z - p.z) < 78 && !(tiers && Math.abs(live[i].y - p.y) > 45))) continue;
      this.clearAway(live[i].obj); live.splice(i, 1);
    }
    const haunt = from => {
      let last = null;
      for (let k = 0; k < 10; k++) {
        const q = haunts[(Math.random() * haunts.length) | 0], slack = q[2] ?? 1.5, x = q[0] + rnd(-slack, slack), z = q[1] + rnd(-slack, slack);
        const d = from ? Math.hypot(x - from.x, z - from.z) : Math.hypot(x - p.x, z - p.z);
        if (d < (from ? 4 : 14) || d > (from ? 48 : 60) || !this.pushOutOfSolids(x, z, 0.46, pp) || Math.hypot(pp[0] - x, pp[1] - z) > 0.02 || !this.dryAt(x, z)) continue;
        if (tiers && Math.abs(this.standAt(x, z) - (from ? from.y : p.y)) > 14) continue;       // nobody walks off the Sheer to see a friend
        last = { x, z };
        if (!from) return last;
        let open = true;           // a way there that does not go through a house
        for (let t = 1.2; t < d && open; t += 1.2) {
          const ax = lerp(from.x, x, t / d), az = lerp(from.z, z, t / d);
          open = this.pushOutOfSolids(ax, az, 0.4, pp) && Math.hypot(pp[0] - ax, pp[1] - az) < 0.3 && this.dryAt(ax, az);
        }
        if (open) return last;
      }
      return last || from;
    };
    const pick = from => {
      if (wide) return haunts ? haunt(from) : from;
      // most errands are in the square; the rest are out among the houses.
      // Try a few times for somewhere that is not inside a wall, or they
      // spend the day walking into the back of a house.
      for (let k = 0; k < 6; k++) {
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() < 0.55 ? Math.random() * town.r * 0.3
                                       : town.r * (0.4 + Math.random() * 0.5);
        const x = town.x + Math.cos(a) * r, z = town.z + Math.sin(a) * r;
        // it can end where it began and still have found no room, in a crack between two houses
        if (this.pushOutOfSolids(x, z, 0.46, pp) && Math.hypot(pp[0] - x, pp[1] - z) < 0.02) return { x, z };
      }
      return { x: town.x, z: town.z };
    };

    /* ---- the people who stand still ----
       Shopkeepers and named figures are the same shape as everyone
       else, with `fixed` set so they never wander off their post and a
       `script` so they say their own things rather than drawing from
       the common deck. */
    let arrived = false;      // one a frame: a whole town at once is a stumble
    const planted = (person, x, z, yaw, build, extra = {}) => {
      if (arrived || (wide && Math.hypot(x - p.x, z - p.z) > 62) || (tiers && Math.abs(this.standAt(x, z) - p.y) > 40) || live.some(f => f.person === person && f.spot === extra.spot)) return;
      arrived = true;
      /* Nudge them out of whatever they would otherwise be standing in.
         The plan knows where a counter is; it does not know that a
         shrub seeded itself there, and hand-tuning offsets against a
         procedural world is a losing game. The push is small by
         construction — it only moves them clear of the thing they
         overlap — so they stay at their own shopfront. */
      const spot = this._pp || (this._pp = [0, 0]);
      [x, z] = this.pushOutOfSolids(x, z, 0.46, spot) ? spot : this.standingGround(x, z);
      const obj = build();
      addOutline(obj, 0.024);
      obj.traverse(o => { if (o.isMesh) o.castShadow = true; });
      this.scene.add(obj);
      live.push({
        obj, x, z, y: this.standAt(x, z), target: { x, z }, fixed: true,
        speed: 0, phase: 0, wait: 1e9, yaw,
        spook: 0, ...FOLK(person), ...extra,
      });
    };

    /* One keeper per shopfront the town plan laid out. The plan is the
       authority on where they stand; nothing here guesses. */
    const node = this.townNode(town);
    const shops = node && node.obj.userData.shops;
    if (shops) {
      for (let i = 0; i < shops.length; i++) {
        const sh = shops[i];
        const x = node.obj.position.x + sh.x, z = node.obj.position.z + sh.z;
        planted('keeper', x, z, sh.yaw,
          () => makeTraveller((i + 2) % 5),
          { spot: town.name + ':' + i, trade: sh.kind });
      }
    }

    if (port) {
      this.workDocks(port, dt);
      port.obj.userData.posts.forEach((q, i) => {
        const at = { spot: 'docks:' + i };
        if (q.name === 'haul') Object.assign(at, { gang: true, side: i & 1 ? 1 : -1 });
        planted(PORT_POSTS[q.name] || 'docker', q.x + port.poi.x, q.z + port.poi.z, q.yaw, () => q.name === 'haul' ? makeDocker(i, false) : q.name === 'fishwife' ? makeHouseholder(1) : makeTraveller([4, 0, 2][i % 3], false, true), at);
      });
    }

    if (tiers && node) (node.obj.userData.posts || []).forEach((q, i) => {
      const role = SEVEREN_POSTS[q.name], lift = q.name.startsWith('freight') ? 'freight' : q.name.startsWith('horse') ? 'horse' : undefined;
      planted(role, node.obj.position.x + q.x, node.obj.position.z + q.z, q.yaw, () => role === 'gateman' || role === 'maersman' ? makeGuard(i) : makeTraveller([4, 0, 2][i % 3], false, true), { spot: 'severen:' + i, lift });
    });

    /* Named people, where the books put them. A named figure is a role
       with a fixed script, not a new system. */
    for (const n of NAMED) {
      if (n.town !== town.name) continue;
      if (!node) continue;      // no walls yet, so nobody would know he was inside one
      let nx = town.x + (n.dx || 0), nz = town.z + (n.dz || 0), yaw = n.yaw || 0;
      const a = node.poi.gateYaw || 0;
      if (n.turn !== undefined) yaw = n.turn + a;
      if (n.by) {               // outside a door the plan found a place for
        const v = (node.obj.userData.venues || []).find(q => q.name === n.by);
        if (!v) continue;
        yaw = v.yaw; nx = town.x + v.x + Math.sin(yaw) * 1.6 + Math.cos(yaw) * 1.9; nz = town.z + v.z + Math.cos(yaw) * 1.6 - Math.sin(yaw) * 1.9;
      }
      if (n.post) {             // on the step of a house the plan found a place for
        const v = (node.obj.userData.posts || []).find(q => q.name === n.post);
        if (!v) continue;
        yaw = v.yaw; nx = town.x + v.x - Math.cos(yaw) * 1.5; nz = town.z + v.z + Math.sin(yaw) * 1.5;
      }
      if (n.plan) {
        const s = Math.sin(a), c = Math.cos(a), [px, pz] = n.plan;
        nx = town.x + px * c + pz * s; nz = town.z - px * s + pz * c;
      }
      planted(n.key, nx, nz, yaw,
        n.build,
        { spot: n.key, named: n.key });
    }

    /* Bast keeps the inn's yard in Newarre and does not go anywhere.
       He is the only person in the Four Corners who will trade you
       something for a thing you saw rather than a thing you own. */
    if (town.safe && node && !arrived && !live.some(f => f.person === 'bast')) {
      arrived = true;
      const obj = makeBast();
      addOutline(obj, 0.024);
      obj.traverse(o => { if (o.isMesh) o.castShadow = true; });
      this.scene.add(obj);
      const bx = town.x + 7, bz = town.z - 30;
      live.push({
        obj, x: bx, z: bz, target: { x: bx, z: bz }, fixed: true,
        speed: 0, phase: 0, wait: 1e9, yaw: 2.4,
        spook: 0, person: 'bast', hp: 999, bulk: 0.46,
      });
    }

    // anyone who ran off the edge of the map is not in the crowd any more
    for (let i = live.length - 1; i >= 0; i--) if (live[i].gone) live.splice(i, 1);

    // a town where blood has been spilt does not refill itself
    const crowd = wide ? live.reduce((n, f) => n + (f.fixed ? 0 : 1), 0) : live.length;
    const at = !arrived && !town.still && crowd < Math.max(2, (wide ? 12 : town.name === 'TREBON' ? 13 : 9) - (this.f.folkSlain || 0)) && pick();
    if (at) {
      const kind = (Math.random() * 5) | 0;
      const quay = port && docksDist(at.x, at.z) < 0;
      const above = tiers && this.standAt(at.x, at.z) - node.poi.y > 40;
      const noble = town.name !== 'TREBON' && !quay && Math.random() < (city || tiers ? 0.08 : 0.25);       // nobody dresses up to dig iron
      const role = roleFrom(CROWDS[quay ? 'DOCKS' : above ? 'SEVEREN-HIGH' : town.name] || TOWN_ROLES);
      const obj = role === 'courtier' ? makeNoble(kind) : role === 'docker' ? makeDocker(kind) : role === 'musician' ? makeTraveller(kind, true) : wide && role === 'student' ? makeStudent((Math.random() * 35) | 0) : noble && role !== 'servant' ? makeNoble(kind) : makeTraveller(kind);
      addOutline(obj, 0.024);
      obj.traverse(o => { if (o.isMesh) o.castShadow = true; });
      this.scene.add(obj);
      at.y = this.standAt(at.x, at.z);
      live.push({
        obj, x: at.x, z: at.z, y: at.y, target: pick(at),
        speed: 1.1 + Math.random() * 0.8,
        phase: Math.random() * 6.28, wait: Math.random() * 3,
        yaw: Math.random() * 6.28,
        spook: 0, ...FOLK(role),
      });
    }

    for (const f of live) {
      if (f.spook > 0) f.spook -= dt;
      /* A thief never picks a new errand — they keep heading for the
         edge, and once they are clear of the wall they are away and so
         is your purse. This has to run before the branch chain below,
         or re-targeting would land in the chain's `arrived` case and
         they would stand still with your money. */
      if (f.thief && !f.gone) {
        if (Math.hypot(f.x - town.x, f.z - town.z) > town.r + 36) {
          this.clearAway(f.obj);
          f.gone = true;
          this.ui.toast('AWAY WITH IT  ·  ' + Money.short(f.stole, f.stoleCoinage));
          continue;
        }
        if (Math.hypot(f.target.x - f.x, f.target.z - f.z) < 2.0) this.fleeTown(f, town);
      }
      if (f.gone) continue;
      const pace = f.speed * (f.spook > 0 ? 2.3 : 1);
      const dx = f.target.x - f.x, dz = f.target.z - f.z;
      const d = Math.hypot(dx, dz);
      let moving = 0;
      if (f.fixed) {
        f.phase += dt * 0.6;
      } else if (f.wait > 0 && f.spook <= 0) {
        f.wait -= dt;                       // standing and talking
      } else if (d < 1.2) {
        f.target = pick(f);
        f.wait = f.spook > 0 ? 0 : 1.5 + Math.random() * 5;   // a reason to stop
      } else {
        // the hill slows them the way it slows you
        const ax = dx / d, az = dz / d;
        const step = pace * gradeMul(this.slopeUnder(f.x, f.z, Infinity), ax, az) * dt;
        let tx = f.x + ax * step, tz = f.z + az * step;

        // walls and houses stop them the way they stop you, and so does
        // anyone else standing in the way
        pp[0] = tx; pp[1] = tz;
        this.settleStep(f, f.x, f.z, 0.46, pp);
        tx = pp[0]; tz = pp[1];
        if (!this.dryAt(tx, tz)) { tx = f.x; tz = f.z; }        // nobody walks off a quay

        /* If all that left them barely moving they are wedged, so give
           them somewhere else to be rather than grinding on a corner. */
        const went = Math.hypot(tx - f.x, tz - f.z);
        f.stuck = went < step * 0.3 ? (f.stuck || 0) + dt : 0;
        if (f.stuck > 0.8) { f.target = pick(f); f.stuck = 0; }

        f.x = tx; f.z = tz;
        f.yaw = Math.atan2(dx, dz);
        // the legs animate at the pace the hill actually allows
        moving = step / dt;
        f.phase += moving * dt * 2.8;
      }
      let sx = f.x + (f.shoveX || 0), sz = f.z + (f.shoveZ || 0);
      if (f.shoveX || f.shoveZ) {            // shoved, but not into the wall behind them
        if (this.pushOutOfSolids(sx, sz, 0.42, pp) && this.dryAt(pp[0], pp[1])) { sx = pp[0]; sz = pp[1]; } else { sx = f.x; sz = f.z; }
      }
      const y = this.standAt(sx, sz);
      f.obj.position.set(sx, y, sz);
      const face = f.look > 0 && !f.gang ? Math.atan2(p.x - sx, p.z - sz) : f.yaw;
      f.face = f.face === undefined ? face : f.face + angDiff(f.face, face) * (1 - Math.exp(-7 * dt));
      f.obj.rotation.y = f.face;
      f.wx = sx; f.wz = sz;
      poseEnemy(f.obj, {
        t: this.time, dt, speed: moving, phase: f.phase,
        yaw: 0, attack: 0, alert: false, squash: 0, haul: f.gang && port ? [this.heave, f.side, DERRICK.foot] : null,
      });
    }
  }

  /** The docks of Tarbean, when they are near enough to be standing. */
  docksNode() {
    for (const node of this.propNodes.values()) if (node.poi.kind === POI.DOCKS) return node;
    return null;
  }
  /** Where people go in a town, in the world: its own places, and its port's. */
  hauntsOf(home, port) {
    if (home.haunts && home.hauntsWith === port) return home.haunts;
    home.hauntsWith = port;
    return (home.haunts = [home, port].flatMap(n => n ? n.obj.userData.haunts.map(q => [n.poi.x + q[0], n.poi.z + q[1], q[2]]) : []));
  }
  /** Is there something here to stand on, or only water? */
  dryAt(x, z) { return this.standAt(x, z) > WORLD.seaLevel - 0.3; }

  /* The derrick goes round for as long as there is a gang to pull it, and
     they pull in time with it. Somebody calls the heave now and then. */
  workDocks(port, dt) {
    const rig = port.obj.userData.rig, gang = this.townsfolk.filter(f => f.gang && !f.gone);
    if (rig.t === undefined) rig.t = 0;
    if (gang.length) rig.t += dt * Math.min(1, gang.length / 2);
    const q = tickDocks(rig, rig.t);
    if (q.pull !== null && this.heave !== null && q.pull < this.heave && Math.random() < 0.3) {
      const f = gang[(Math.random() * gang.length) | 0];
      if (f && Math.hypot(f.x - this.p.x, f.z - this.p.z) < 26) this.ui.bark(f, HEAVES[(Math.random() * HEAVES.length) | 0], 1.6);
    }
    this.heave = q.pull;
  }

  /** Sit a figure down: thighs forward, knees under, hands on the reins. */
  seatPose(part, tr) {
    const u = part.obj.userData;
    // up and down with the back under him
    const mount = part.obj.parent && part.obj.parent.userData;
    u.body.position.y = (mount && mount.lift) || 0;
    const sway = Math.sin(tr.phase * 0.5) * 0.05;
    // astride a horse the legs drop and splay; on a bench they reach
    // forward to the footboard
    const thigh = part.astride ? -0.22 : -1.4;
    const knee = part.astride ? 0.95 : 1.5;
    const splay = part.astride ? 0.72 : 0.06;   // legs out around the barrel, not into it
    if (u.legL) { u.legL.rotation.x = thigh + sway; u.legL.rotation.z = -splay; }
    if (u.legR) { u.legR.rotation.x = thigh - sway; u.legR.rotation.z = splay; }
    if (u.kneeL) u.kneeL.rotation.x = knee;
    if (u.kneeR) u.kneeR.rotation.x = knee;
    if (u.chest) u.chest.rotation.x = 0.12;
    if (u.armL) u.armL.rotation.x = -0.7 + sway * 0.5;
    if (u.armR) u.armR.rotation.x = -0.7 - sway * 0.5;
    if (u.elbowL) u.elbowL.rotation.x = -0.4;
    if (u.elbowR) u.elbowR.rotation.x = -0.4;
  }

  /** One unit of traffic: who is travelling together and in what. */
  makeRoadParty(s) {
    const roll = Math.random();
    const add = (obj, offs, lat, extra = {}) => {
      addOutline(obj, 0.024);
      obj.traverse(o => { if (o.isMesh) o.castShadow = true; });
      this.scene.add(obj);
      return { obj, offs, lat, ...extra };
    };
    const dir = Math.random() < 0.5 ? 1 : -1;
    const base = {
      s, dir,
      lane: 0,
      phase: Math.random() * 6.28, parts: [],
    };
    const kind = (Math.random() * 5) | 0;

    if (roll < 0.40) {
      // on foot
      base.speed = 1.5 + Math.random() * 1.0;
      base.load = 1.0;                       // on foot, like you
      base.parts.push(add(makeTraveller(kind), 0, 0,
        { pose: true, ...FOLK(roleFrom(ROAD_ROLES)) }));
      if (Math.random() < 0.35) {
        base.parts.push(add(makeTraveller((kind + 2) % 5), -1.3, 0.7,
          { pose: true, phase: 1.7, ...FOLK(roleFrom(ROAD_ROLES)) }));
      }
    } else if (roll < 0.60) {
      // a nobleman riding
      base.speed = 3.8 + Math.random() * 1.4;
      base.load = 0.85;                      // a horse takes a rise well
      const horse = makeHorse(kind);
      base.parts.push(add(horse, 0, 0, { pose: true, ...BEAST() }));
      // sat on the horse itself, so he stays in the saddle through every
      // bend rather than being placed near it and drifting off
      const rider = makeNoble(kind);
      rider.scale.setScalar(0.96);
      rider.position.set(0, 0.62, -0.28);   // saddle height less his hip height
      horse.add(rider);
      base.parts.push({ obj: rider, rides: true, mounted: true, astride: true, ...FOLK('noble') });
    } else if (roll < 0.80) {
      // a farm cart behind a single horse
      base.speed = 2.1 + Math.random() * 0.7;
      base.load = 2.1;                       // one horse, and a full bed
      const cart = makeCart(kind);
      base.parts.push(add(cart, 0, 0, { wheels: cart.userData.wheels, bulk: 1.5, box: [0.9, -1.1, 2.4] }));
      base.parts.push(add(makeHorse((kind + 1) % 5), 3.3, 0, { pose: true, ...BEAST() }));
      const farmer = makeTraveller((kind + 3) % 5);
      farmer.position.set(0, 0.38, 0.70);       // hips on the plank
      cart.add(farmer);
      base.parts.push({ obj: farmer, rides: true, mounted: true, ...FOLK('farmer') });
    } else {
      // a coach and pair
      base.speed = 3.4 + Math.random() * 1.0;
      base.load = 1.7;                       // heavier, but a pair to pull it
      const coach = makeCoach(kind);
      base.parts.push(add(coach, 0, 0, { wheels: coach.userData.wheels, bulk: 1.9, box: [0.98, -1.6, 3.4] }));
      base.parts.push(add(makeHorse(kind), 4.4, -0.55, { pose: true, ...BEAST() }));
      base.parts.push(add(makeHorse((kind + 2) % 5), 4.4, 0.55, { pose: true, phase: 2.1, ...BEAST() }));
      const driver = makeTraveller((kind + 1) % 5);
      driver.position.set(0, 0.78, 1.40);       // hips on the bench
      coach.add(driver);
      base.parts.push({ obj: driver, rides: true, mounted: true, ...FOLK('driver') });
    }
    /* How long and how wide they are, and so how far over they keep. */
    base.fore = base.aft = base.wide = 0;
    for (const q of base.parts) {
      if (q.rides) continue;
      const [hw, back, front] = q.box || [0.4, -0.4, 0.4];
      base.fore = Math.max(base.fore, q.offs + front); base.aft = Math.min(base.aft, q.offs + back);
      base.wide = Math.max(base.wide, Math.abs(q.lat) + hw);
    }
    base.lane = dir * (base.wide + 0.25 + Math.random() * 0.35);
    return base;
  }

  /* ---------------- the land ----------------
     Every file carries its own seed, so one traveller's coastline is not
     another's. Walking back into a file rebuilds exactly the land it had. */
  async buildWorld(seed, step) {
    const stage = step || (async (label, fn) => fn());
    reseed(seed);
    this.worldSeed = WORLD.seed;

    // the land is eroded before anything is placed on it, because where the
    // water ends up decides where everything else belongs
    await stage('surveying the Four Corners', () => {});
    await bakeTerrain(hydraulic, thermal, flowMap, label => {
      if (step) this.ui.loadStep ? this.ui.loadStep(label) : null;
    });
    this.heightmap = await stage('drawing the map', () => buildHeightmap());
    this.pois = await stage('setting the waystones', () => buildPOIs());

    /* Dig the building sites. A prop with a flat base needs flat
       ground, not a slab pretending there is some — so the land is
       cut to fit before anything is built on it. Which props get a pad
       and how wide is the prop's own business, measured off its
       geometry once and cached. Waystones, chests, camps and runes are
       left out on purpose: a standing stone on a hillside is right,
       and so is a camp. */
    /* Two different answers to the same problem, because the props
       are two different kinds of thing.

       An inn is a built building: people dug it a level site, so it
       gets a pad. A delve is a hole in a hill, and the right answer
       there is not to flatten the hill but to lie the stonework on it
       — handled in `buildProp`, which pitches anything `faceDownhill`
       to the local slope. Levelling one of those would only fight the
       pitch, so it is deliberately left out of the dig. */
    await stage('digging the building sites', () => {
      const PADDED = { [POI.INN]: () => makeWayside(1), [POI.STATUE]: makeStatue };
      const radius = {};
      const sites = [];
      for (const poi of this.pois) {
        // anything that lies on the slope needs its heading settled first
        if (facesDownhill(poi.kind)) {
          const n = slopeAt(poi.x, poi.z, 8);
          poi.yaw = n.steep > 0.04 ? Math.atan2(n.nx, n.nz)
            : hash2(Math.round(poi.x), Math.round(poi.z), 77) * TAU;
        }
        if (poi.kind === POI.FARM) sites.push(poi);      // it carries its own `r`
        const make = PADDED[poi.kind];
        if (!make) continue;
        if (radius[poi.kind] === undefined) {
          const gauge = make();          // built to be measured, and never drawn
          radius[poi.kind] = basePad(gauge) * 1.1;
          gauge.traverse(o => { if (o.geometry) o.geometry.dispose(); });
        }
        poi.r = radius[poi.kind];
        sites.push(poi);
      }
      levelSites(sites);        // writes each site's new `y` back onto the poi
    });
    this.poiById = new Map(this.pois.map(p => [p.id, p]));

    await stage('raising the land', () => {
      if (this.sea) this.sea.dispose(this.scene);
      if (this.terrain) this.terrain.rebuild();
      else this.terrain = new Terrain(this.scene, this.gradient);
      this.sea = new Sea(this.scene, bakedField());
      if (this.sky) this.sky.lying.newLand();
      else {
        this.sky = new Sky(this.scene);
        this.sky.dayLength = this.ui.dayMinutes * 60;
        this.rain = new Rain(this.scene);
        this.snow = new Snow(this.scene);
        this.prints = new Footprints(this.scene);
      }
    });

    /* The towns are laid out now and kept. A town takes a fifth of a second
       to build, which on the road is a stumble at the edge of sight. */
    await stage('building the towns', () => {
      for (const node of (this.towns || new Map()).values()) {
        this.scene.remove(node.obj);
        node.obj.traverse(o => { if (o.geometry) o.geometry.dispose(); });
      }
      this.towns = new Map();
      for (const poi of this.pois) if (poi.kind === POI.TOWN || poi.kind === POI.FARM || poi.kind === POI.DOCKS) this.towns.set(poi.id, this.buildProp(poi));
    });

    await stage('sowing the fields', () => {
      growRound(this.pois.flatMap(poi => this.footOf(poi)));
      if (!this.grass) {
        this.grass = makeGrass(this.scene, this.gradient);
        this.trees = makeTrees(this.scene, this.gradient);
        this.rocks = makeRocks(this.scene, this.gradient);
        this.bushes = makeBushes(this.scene, this.gradient);
        this.makeWreck();
      } else {
        // a second file in one sitting is a second land, and the meadow kept
        // from the first one hung in the air over it
        for (const s of [...this.grass.bands, ...this.trees.scatters, this.rocks, ...this.bushes.scatters]) s.forget();
      }
      // kerbs are laid against the road's actual ground, so they are rebuilt
      // with the land rather than kept from whatever world came before
      if (this.kerbs) {
        for (const m of this.kerbs.live.values()) this.scene.remove(m);
        this.kerbs.live.clear();
      }
      this.kerbs = makeKerbs(this.scene);
      this.prints.forget();
      // the starting tier was chosen before any of this existed; push it
      // through now so a phone never renders one frame at desktop reach
      this.applyTier();
    });
  }

  /** One of everything the road can bring, drawn once before play. */
  rehearse() {
    const all = [
      ...Object.values(ENEMY_BUILDERS).map(make => make(0)),
      makeTraveller(0), makeNoble(0), makeHorse(0), makeCart(0), makeCoach(0),
      makeWaystone(), makeDelve(), makeChest(true), makeRune(), makeRuneSeed(), makeStatue(),
      makeCamp(), makeUniversity(UNIVERSITY.tall), makeBridge(BRIDGE, bridgeRise), makeFaeRing(FAE_RING.r),
      makeArrow(), makeBomb(true), makeSlash(), makeBurst(), makeSmoke(), makeSpiritOrb(),
      makeTalent(), makeHeartPickup(), makeTorch(), makeFlame(), makeDraught(), makeBladeDrop(0),
    ];
    for (const o of all.slice(0, Object.keys(ENEMY_BUILDERS).length + 5)) {
      addOutline(o, 0.024);
      o.traverse(m => { if (m.isMesh) m.castShadow = true; });
    }
    // towns are standing by already, and one will do for them all
    const town = [...this.towns.values()].find(n => !n.obj.parent);
    if (town) all.push(town.obj);
    this.sky.update(0, this.camera.position, this.time);
    updateEnv(this.renderer, this.sky);
    applyHulls(this.scene);
    // the weather and the footprints stand in the world already, out of sight
    const hidden = [this.rain.points, this.snow.points, this.prints.mesh, this.pieces.mesh, this.stumps].filter(o => !o.visible);
    this.cast = rehearse(this.scene, all, () => {
      this.lendLights();                 // the right number of lamps, first
      // asking for all of them before using any lets the driver share the work
      ask(this.renderer, this.scene, this.camera, [this.scene])();
      for (const o of hidden) o.visible = true;
      this.draw(this.scene);
      for (const o of hidden) o.visible = false;
    });
  }

  /* ---------------- files ---------------- */
  async startFile(slot, name) {
    this.slot = slot; this.aboard = null;
    const existing = this.store.files[slot];
    this.f = existing && existing.used ? JSON.parse(JSON.stringify(existing)) : BLANK();
    // a new file takes the land rolled at boot, if nobody has set foot in it
    if (!this.f.seed) this.f.seed = this._unwalked ? this.worldSeed : randomSeed();
    this._unwalked = false;
    if (this.f.seed !== this.worldSeed) {
      this.ui.showLoading('walking out the road');
      await this.buildWorld(this.f.seed, async (label, fn) => {
        this.ui.loadStep(label);
        await new Promise(r => setTimeout(r, 0));
        return fn();
      });
      this.ui.hideLoading();
    }
    this.dressPlayer();
    if (!this.f.used) this.f.land = LAND;
    const moved = resettle(this.f, this.pois);
    if (moved) for (const q of this.pois) if (this.f.waystones[q.id]) this.revealAround(q.x, q.z, SURVEYED);
    if (!this.f.used) {
      this.f.name = (name || 'KVOTHE').toUpperCase().slice(0, 10);
      this.f.used = true;
      this.f.pos = [START.x, START.z]; this.f.yaw = START.yaw;
    }
    const pos = this.f.pos || [START.x, START.z];
    this.p.x = pos[0]; this.p.z = pos[1];
    this.p.y = heightAt(this.p.x, this.p.z) + 0.2;
    this.p.vx = this.p.vy = this.p.vz = 0;
    this.p.yaw = this.f.yaw || 0;
    this.aimCamera(this.p.yaw + Math.PI);
    this.sky.setTime(this.f.timeOfDay ?? 0.34);
    this.sky.day = this.f.day || 0;
    this._season = this.sky.season;
    this.sky.update(0, { x: this.p.x, y: this.p.y, z: this.p.z }, this.time);      // open in the weather it has there

    this.clearWorldActors();
    for (const tr of this.travellers) for (const part of tr.parts) this.clearAway(part.obj);
    this.travellers.length = 0;
    for (const f of this.townsfolk) this.clearAway(f.obj);
    this.townsfolk.length = 0;
    this.loadWreck();
    this.terrain.prime(this.p.x, this.p.z);
    this.grass.update(this.p.x, this.p.z, 999);
    this.trees.update(this.p.x, this.p.z, 999);
    this.rocks.update(this.p.x, this.p.z, 999);
    this.bushes.update(this.p.x, this.p.z, 999);
    if (this.kerbs) this.kerbs.update(this.p.x, this.p.z, 999);
    this.refreshProps(true);

    /* The land under an old file can have changed since it was written, and
       a file can be closed out at sea. Only now are the walls and the trees
       there to be checked against. */
    const [sx, sz] = this.standingGround(this.p.x, this.p.z);
    if (sx !== this.p.x || sz !== this.p.z) this.setDownAt(sx, sz);
    if (this.f.hearts <= 0) {          // the file was last written by dying
      this.f.hearts = this.f.maxHearts;
      this.f.alar = this.alarCap;
    }

    this.state = 'play';
    this.ui.hideMenus();
    this.ui.setHudVisible(true);
    this.audio.init();
    this.audio.setMood(this.sky.isNight ? 'night' : 'field');
    this.save();
    this.ui.toast(moved ? 'THE MAP HAS BEEN DRAWN AGAIN, ' + this.f.name + '. YOUR WAYSTONES CAME WITH IT'
      : 'THE ROAD IS OPEN, ' + this.f.name);
  }

  /** `dying` keeps the last safe place on file, since that is where you
      come back, and says nothing over the death screen. */
  async save(dying, quiet) {
    if (!dying) {
      // underground, p.x and p.z are places in the room, not in the world
      const out = this.mode === 'delve' && this.savedOverworldPos;
      this.f.pos = out ? [out[0], out[1]] : [this.p.x, this.p.z];
      this.f.yaw = this.p.yaw;
    }
    this.f.timeOfDay = this.sky.time;
    this.f.day = this.sky.day;
    const res = await this.store.write(this.slot, JSON.parse(JSON.stringify(this.f)));
    this.ui.setFiles(this.store.files);
    if (dying || quiet) return;
    this.ui.toast(res === 'cloud' ? 'ADVENTURE LOG SYNCED' : 'SAVED ON THIS DEVICE');
    this.audio.sfx('save');
  }

  clearWorldActors() {
    this.enemies.push(...this.above.enemies.splice(0));
    this.projectiles.push(...this.above.projectiles.splice(0));
    for (const e of this.enemies) this.clearAway(e.obj, e.scene);
    for (const p of this.projectiles) this.clearAway(p.obj, p.scene);
    for (const e of this.effects) this.clearAway(e.obj, e.scene);
    for (const p of this.pickups) this.clearAway(p.obj);
    this.enemies = []; this._sentFor.length = 0;
    this.travellers = [];
    this.townsfolk = []; this.projectiles = []; this.effects = []; this.pickups = [];
    for (const [, node] of this.propNodes) this.clearProp(node);
    this.propNodes.clear();
  }

  /* ============================================================
     Props — spawn what is close, retire what is not
     ============================================================ */
  refreshProps(force) {
    const px = this.p.x, pz = this.p.z;
    const RANGE = 460, FAR = 2600;
    const wanted = new Set();
    for (const poi of this.pois) {
      const d = Math.hypot(poi.x - px, poi.z - pz);
      const range = poi.kind === POI.UNIVERSITY ? FAR : poi.kind === POI.TOWN || poi.kind === POI.FARM || poi.kind === POI.DOCKS ? 900
        : poi.kind === POI.WAYSTONE ? 1500 : poi.kind === POI.BRIDGE ? 1200 : RANGE;
      if (d > range) continue;
      wanted.add(poi.id);
      if (this.propNodes.has(poi.id)) continue;
      const node = this.towns.get(poi.id) || this.buildProp(poi);
      if (node) { this.propNodes.set(poi.id, node); this.scene.add(node.obj); }
    }
    for (const [id, node] of this.propNodes) {
      if (!wanted.has(id)) { this.clearProp(node); this.propNodes.delete(id); }
    }
    this.paved = [...this.propNodes.values()].filter(node => node.treads);
  }

  /* What the land put inside a town before the town was laid out: a
     greystone, a rune, an inn. The plan builds round them. */
  standingIn(town, c, si) {
    const R = { waystone: 3.6, inn: 7.5, delve: 4.5, statue: 2.6, camp: 4, chest: 1.6, rune: 1.6 }, out = [];
    for (const p of this.pois) {
      const dx = p.x - town.x, dz = p.z - town.z;
      if (R[p.kind] && Math.hypot(dx, dz) < town.radius * 1.5) out.push([dx * c - dz * si, dx * si + dz * c, R[p.kind]]);
    }
    return out;
  }

  /* The live prop node for a town, or null if we have not walked close
     enough for it to be built yet. The town plan is the only thing that
     knows where its shopfronts are. */
  townNode(town) {
    for (const node of this.propNodes.values()) {
      if (node.poi.kind !== POI.TOWN) continue;
      if (Math.hypot(node.poi.x - town.x, node.poi.z - town.z) < 4) return node;
    }
    return null;
  }

  /* What the grass grows up against at a place: [x, z, radius, brush], and
     whether a low shrub or two should be growing beside it. */
  footOf(poi) {
    const stones = poi.kind === POI.WAYSTONE ? [...KERB_STONES, [0, 0, 1.5]]
      : poi.kind === POI.RUNE ? (poi.style === 1 ? RUNE_RING : [[0, 0, poi.style ? 0.7 : 1.0]])
      : poi.kind === POI.CHEST ? [[0, 0, 0.6]] : [];
    const yaw = this.yawOf(poi), c = Math.cos(yaw), si = Math.sin(yaw);
    return stones.map(([x, z, r], i) =>
      [poi.x + x * c + z * si, poi.z - x * si + z * c, r, i === 0 && poi.kind !== POI.CHEST]);
  }

  /** Most props are turned by a hash, which is as good as any other answer. */
  yawOf(poi) {
    if (poi.kind === POI.TOWN) return poi.gateYaw || 0;
    if (poi.kind === POI.FARM) return 0;
    return poi.yaw !== undefined ? poi.yaw : hash2(Math.round(poi.x), Math.round(poi.z), 77) * TAU;
  }

  buildProp(poi) {
    let obj = null, extra = {};
    switch (poi.kind) {
      case POI.WAYSTONE: obj = modelFor('waystone') || makeWaystone(); break;
      case POI.DELVE: obj = modelFor('delve') || makeDelve(); break;
      case POI.CHEST: obj = modelFor('chest') || makeChest(poi.loot >= 4); break;
      case POI.RUNE: {
        // runes hide: under a rock, inside a ring of stones, up a tree
        obj = new THREE.Group();
        const k = makeRune();
        k.visible = false;
        obj.add(k);
        extra.rune = k;
        if (poi.style === 0) {
          const r = new THREE.Mesh(stoneGeometry(1.0),
            solid(0x8d8676, 'rock'));
          r.userData.bed = 1.0; r.castShadow = true;
          obj.add(r);
          obj.userData.loose = [r];
          extra.cover = r;
        } else if (poi.style === 1) {
          const ring = new THREE.Group();
          for (const [x, z, r] of RUNE_RING) {
            const s = new THREE.Mesh(stoneGeometry(r),
              solid(0x8d8676, 'rock'));
            s.position.set(x, 0, z);
            s.rotation.y = x * 5;
            s.userData.bed = r;
            s.castShadow = true;
            ring.add(s);
          }
          obj.add(ring);
          obj.userData.loose = ring.children.slice();
          extra.ring = ring;
          extra.gapAngle = 7 / 8 * TAU;
        } else {
          const r = new THREE.Mesh(stoneGeometry(0.7),
            solid(0x8d8676, 'rock'));
          r.userData.bed = 0.7; r.castShadow = true;
          obj.add(r);
          obj.userData.loose = [r];
          extra.cover = r;
        }
        // what hides it is solid until it is lifted
        const lies = poi.style === 1 ? RUNE_RING : [[0, 0, poi.style ? 0.7 : 1.0]];
        obj.userData.rounds = lies.map(([x, z, r]) => [x, z, r * 1.15, extra.cover]);
        break;
      }
      case POI.STATUE: obj = modelFor('statue') || makeStatue(); break;
      case POI.CAMP: obj = makeCamp(); break;
      case POI.INN: {
        const c = Math.cos(this.yawOf(poi)), si = Math.sin(this.yawOf(poi));
        obj = modelFor('inn') || makeWayside(Math.round(Math.abs(poi.x * 3 + poi.z)),
          (dx, dz) => heightAt(poi.x + dx * c + dz * si, poi.z - dx * si + dz * c) - poi.y);
        break;
      }
      case POI.DOCKS: {
        const c = Math.cos(poi.yaw), si = Math.sin(poi.yaw);
        obj = makeTown(31, 42, 'docks', (dx, dz) => deckAt(dx, dz) ?? heightAt(poi.x + dx * c + dz * si, poi.z - dx * si + dz * c) - poi.y, null, { x: poi.x, y: poi.y, z: poi.z, yaw: poi.yaw, keep: [] });
        break;
      }
      case POI.FARM: obj = makeTown(77, 20, 'farm', (dx, dz) => heightAt(poi.x + dx, poi.z + dz) - poi.y, null, { x: poi.x, y: poi.y, z: poi.z, yaw: 0, keep: [] }); break;
      case POI.UNIVERSITY: obj = modelFor('university')
        || makeUniversity(UNIVERSITY.tall, Math.atan2(BRIDGE.x - poi.x, BRIDGE.z - poi.z) - this.yawOf(poi)); break;
      case POI.BRIDGE: obj = makeBridge(BRIDGE, bridgeRise); break;
      case POI.FAERING: obj = makeFaeRing(FAE_RING.r); break;
      case POI.TOWN: {
        /* The plan asks for the ground in its own space and is turned to
           face the road afterwards, so the question is turned here by the
           same angle. Unturned, a wall is seated on the ground at the
           place it would have stood, metres clear of where it does. */
        const c = Math.cos(poi.gateYaw || 0), si = Math.sin(poi.gateYaw || 0);
        obj = modelFor('town') || makeTown(poi.seed, poi.radius, poi.plan,
          (dx, dz) => heightAt(poi.x + dx * c + dz * si, poi.z - dx * si + dz * c) - poi.y,
          poi.through, { name: poi.name, x: poi.x, y: poi.y, z: poi.z, yaw: poi.gateYaw || 0, keep: this.standingIn(poi, c, si) });
        break;
      }
      default: return null;
    }
    if (!obj) return null;
    obj.position.set(poi.x, poi.y, poi.z);
    /* A few props are not free to face anywhere: a stair into a hillside has to
       face out of it, or the arch stands in the air on the downhill
       side and the steps climb into solid ground on the other. The
       surface normal's horizontal part points downhill, and the mouth
       is built along local +z. On flat ground there is no downhill, so
       it falls back to the hash rather than snapping to noise. */
    obj.rotation.y = this.yawOf(poi);

    /* Lie it on the ground rather than insisting the ground lie flat.

       This is the part levelling could never do. A cell of the field is
       four metres: a ledge the size of
       a five-metre slab spans barely one of them and bilinear
       sampling puts the slope straight back under it. Making the pad
       big enough to beat that means a terrace far wider than the
       thing standing on it — which is the unnatural answer.

       So the slab takes the pitch of the hill instead. A stone arch
       set into a slope at eight degrees reads as built into it; the
       same arch held level reads as dropped on it. The angle is
       clamped, not the normal: scaling the normal's horizontal part
       looks like a clamp and let the pitch reach thirty degrees. What
       the clamp leaves over is dug in, or the downhill edge hangs. */
    const { lie, loose } = obj.userData;
    if (lie) {
      const n = slopeAt(poi.x, poi.z, lie.over);
      const angle = Math.acos(Math.max(-1, Math.min(1, n.ny)));
      const tilt = Math.min(angle, lie.max * Math.PI / 180);
      const m = Math.hypot(n.nx, n.nz);
      if (m > 1e-4 && tilt > 1e-3) {
        const sn = Math.sin(tilt);
        const normal = new THREE.Vector3(n.nx / m * sn, Math.cos(tilt), n.nz / m * sn);
        obj.quaternion.premultiply(
          new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal));
        obj.position.y -= lie.half * (Math.tan(angle) - Math.tan(tilt));
      }
    }
    /* Each loose piece goes on the ground beneath it, asked for where it
       ends up once the prop is turned. Asked for before the turn, a ring
       of stones was seated on the other side of the hill and hung in the
       air on this one.

       A stone is bedded, not set down: into the lowest ground under its
       rim, so the downhill side is not left hanging, and to half
       its height, past the widest part, or it perches like an egg. */
    if (loose) {
      const ground = (x, z) => Math.min(heightAt(x, z), drawnAt(x, z));
      const c = Math.cos(obj.rotation.y), si = Math.sin(obj.rotation.y);
      for (const o of loose) {
        const wx = poi.x + o.position.x * c + o.position.z * si;
        const wz = poi.z - o.position.x * si + o.position.z * c;
        const here = ground(wx, wz);
        o.position.y += here - poi.y;
        const r = o.userData.bed;
        if (!r) continue;
        const box = o.geometry.boundingBox || (o.geometry.computeBoundingBox(), o.geometry.boundingBox);
        const lo = box.min.y * o.scale.y, tall = (box.max.y - box.min.y) * o.scale.y;
        let rim = here;
        for (let i = 0; i < 6; i++) {
          rim = Math.min(rim, ground(wx + Math.cos(i * TAU / 6) * r * 0.8 * o.scale.x, wz + Math.sin(i * TAU / 6) * r * 0.8 * o.scale.x));
        }
        // on a cliff the rim is far below, and would take the stone with it
        o.position.y -= lo + tall * 0.5 + Math.min(here - rim, tall * 0.3);
      }
    }
    const yaw = this.yawOf(poi), node = { poi, obj, ...extra };
    // the places the shopkeepers stand are authored in plan space, and turn with it
    const c = Math.cos(yaw), si = Math.sin(yaw);
    for (const sh of obj.userData.shops || []) {
      const x = sh.x * c + sh.z * si, z = -sh.x * si + sh.z * c;
      sh.x = x; sh.z = z; sh.yaw += yaw;
    }
    // and so are the doors that open
    for (const v of obj.userData.posts || []) {
      [v.x, v.z] = [v.x * c + v.z * si, -v.x * si + v.z * c];
      v.yaw += yaw;
    }
    for (const q of obj.userData.haunts || []) [q[0], q[1]] = [q[0] * c + q[1] * si, -q[0] * si + q[1] * c];
    for (const v of obj.userData.venues || []) {
      [v.x, v.z] = [v.x * c + v.z * si, -v.x * si + v.z * c];
      v.yaw += yaw;
    }
    measureProp(node, yaw);
    this.applyWreck(node);
    // a town has settled for itself what is worth a shadow
    if (!obj.userData.lit) obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

    // apply remembered state
    if (poi.kind === POI.WAYSTONE && this.f.waystones[poi.id]) this.litWaystone(node);
    if (poi.kind === POI.DELVE && this.f.delves[poi.id]) this.litDelve(node);
    if (poi.kind === POI.CHEST && this.f.chests[poi.id]) { obj.userData.open = true; obj.userData.lid.rotation.x = -2.1; }
    if (poi.kind === POI.RUNE && this.f.runes[poi.id]) { obj.visible = false; }
    return node;
  }

  litWaystone(node) {
    for (const l of node.obj.userData.lights) l.material.color.setHex(0xffb44a);
    if (!node.light) {
      node.light = new THREE.PointLight(0xffb44a, 2.6, 60, 1.5);
      node.light.position.y = 13;
      node.obj.add(node.light);
      if (node.obj.parent === this.scene) this.scene.keepLamps(node.light);
    }
  }
  litDelve(node) {
    for (const l of node.obj.userData.lights) l.material.color.setHex(0xffb44a);
    if (!node.light) {
      node.light = new THREE.PointLight(0xffb44a, 2.0, 24, 1.6);
      node.light.position.y = 4;
      node.obj.add(node.light);
      if (node.obj.parent === this.scene) this.scene.keepLamps(node.light);
    }
  }

  /* ============================================================
     Main loop
     ============================================================ */
  /** Step the quality tier from measured frame time.

      Every clock here runs in seconds and is advanced every frame. The
      cooldown used to lose one frame's worth per forty-five-frame window,
      so its two seconds lasted eighteen hundred frames and a slow machine
      spent four and a half minutes at settings it could not run. */
  governQuality(dt) {
    const log = this._frameLog;
    this._tierT -= dt;
    this._tryT += dt;
    if (this._next) {
      // three seconds is long enough to wait for a driver that says nothing
      this._next.wait -= dt;
      if (this._next.ready() || this._next.wait <= 0) this.changeTier(this._next.tier);
      log.length = 0;
      return;
    }
    log.push(dt * 1000);
    if (log.length < 45) return;
    const sorted = log.slice().sort((a, b) => a - b);
    const med = sorted[sorted.length >> 1];
    const span = log.reduce((a, b) => a + b, 0) / 1000;
    log.length = 0;
    this._calmT = med < 18 ? this._calmT + span : 0;
    if (this._tierT > 0) return;

    let tier = this.perfTier;
    /* A phone saving its battery draws thirty frames a second and no more,
       whatever it is given to draw. If even the bottom tier runs at exactly
       that, dropping bought nothing: go back to where it started, and stay
       until the rate is something other than thirty. */
    const thirty = Math.abs(med - 33.3) < 1.2;
    if (this._capped && !thirty) { this._capped = false; this._fellFrom = 0; }
    if (thirty && !this._capped && tier === 0 && this._fellFrom > 0) {
      this._capped = true;
      tier = this._fellFrom;
    } else if (this._capped) {
      return;
    } else if (med > 24 && tier > 0) {
      if (!thirty) this._fellFrom = 0;
      else if (!this._fellFrom) this._fellFrom = tier;
      // under 25 fps, one step at a time is just more bad seconds
      const next = Math.max(0, tier - (med > 40 ? 2 : 1));
      if (this._tryT < 15) this._tryFails[tier]++;   // the last step up was a mistake
      tier = next;
    } else if (tier < 4 && this._tryFails[tier + 1] < 2) {
      /* Going up. A display that waits for vsync never reports faster than
         its own refresh, so spare capacity cannot be read off the clock at
         60 Hz: the only way to know is to try. Hold the rate for a while
         first, wait longer after a failure, and stop after the second. */
      const patience = med < 13 ? 4 : 25 * (1 + this._tryFails[tier + 1] * 2);
      if (this._calmT >= patience) { tier++; this._tryT = 0; }
    }
    if (tier === this.perfTier) return;
    this._next = { tier, ready: this.askForTier(tier), wait: 3 };
  }

  /** The tier decides how many lamps there are, whether there are shadows and
      which passes run, and all of that is written into the shaders. Ask for
      the new ones while the old are still drawing. */
  askForTier(tier) {
    const passes = this.post ? this.post.shapes(tier) : [];
    const step = ask(this.renderer, this.scene, this.camera,
      [...this.scene.children, ...this.cast.children, this.sea.shape(tier), ...passes], 4);
    return () => {
      const lamps = this._lightPool, map = this.renderer.shadowMap, had = map.enabled;
      const was = lamps.map(l => l.visible);
      lamps.forEach((l, i) => { l.visible = i < LAMPS[tier]; });
      map.enabled = tier > 0;
      const done = step();
      lamps.forEach((l, i) => { l.visible = was[i]; });
      map.enabled = had;
      return done;
    };
  }

  changeTier(tier) {
    this._next = null;
    this.perfTier = tier;
    this._tierT = 2.0;
    this._calmT = 0;
    try { localStorage.setItem('fourcorners.open.tier', String(tier)); } catch (e) {}
    this.applyTier();
  }

  /* ----------------------------------------------------------
     Resolution is a pixel budget, not a device-pixel ratio.

     A ratio is the wrong unit, because what costs money is the number
     of pixels shaded and that depends on how big the screen is, not
     how dense it is. A phone is dense and *tiny*: 375x812 CSS points
     at devicePixelRatio 2 is 1.2 megapixels, barely a third of what a
     desktop window at ratio 1.25 asks for. Pick the ratio that hits
     the tier's budget on this screen, then clamp it to what the
     display actually has. The floor is 0.8 — below that the image
     turns to mud, and a blurry 60fps is not worth having.
     ---------------------------------------------------------- */
  tierPixelRatio(t) {
    const MEGAPIXELS = [0.9, 1.4, 2.0, 2.8, 3.6][t];
    const area = Math.max(1, innerWidth * innerHeight);
    const want = Math.sqrt((MEGAPIXELS * 1e6) / area);
    return Math.max(0.8, Math.min(devicePixelRatio, want));
  }

  applyTier() {
    const t = this.perfTier;
    this.renderer.setPixelRatio(this.tierPixelRatio(t));
    /* Shadows cost a second pass over every caster: measured at +145 draw
       calls and +396k triangles, easily the largest single item in the
       frame. They are also most of what grounds anything in the world, so
       they stay on everywhere except tier 0 — the tier that only exists
       because a device has already told us it cannot keep up. */
    const wantShadow = t > 0;
    if (this.renderer.shadowMap.enabled !== wantShadow) {
      this.renderer.shadowMap.enabled = wantShadow;
      this.scene.traverse(o => { if (o.isMesh && o.material) o.material.needsUpdate = true; });
    }
    if (this.sky && this.sky.sun) {
      this.sky.setShadowExtent([46, 46, 62, 86, 86][t]);
      const sm = [512, 1024, 1024, 2048, 2048][t];
      const map = this.sky.sun.shadow;
      if (map.mapSize.x !== sm) {
        map.mapSize.set(sm, sm);
        map.map?.dispose();
        map.map = null;
      }
    }
    this.resize();
    if (this.sea) this.sea.setQuality(t);
    if (this.post) this.applyPostForStyle();
    if (this.grass && this.grass.bands) {
      // the near band is the expensive one; shorten it before anything visible
      const reach = [16, 19, 21, 22, 22][t];
      for (const b of this.grass.bands) {
        if (b.minRadius === 0 && b.radius < 30) { b.radius = reach; b.lastKey = null; }
      }
    }
    /* Full-detail trees too: the Eld is dense enough that its near band
       is the heaviest thing in the world, and a forest at a lower tier
       still reads as a forest because the reduced LOD takes over. */
    if (this.trees && this.trees.scatters) {
      const tr = [28, 33, 38, 44, 44][t];
      for (const sc of this.trees.scatters) {
        if (sc.minRadius === 0) { sc.radius = tr; sc.lastKey = null; }
        else if (sc.minRadius > 0 && sc.minRadius < 100) { sc.minRadius = tr; sc.lastKey = null; }
      }
    }
  }

  loop() {
    let last = performance.now();
    const frame = now => {
      let dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      // a phone being turned can say 'resize' before it knows its new size
      if (innerWidth !== this._w || innerHeight !== this._h) this.resize();
      /* Only play is worth judging. A menu is light and a loading screen is
         not a frame rate, and the tier they led to was remembered. */
      if (this.state === 'play') this.governQuality(dt);
      else this._frameLog.length = 0;
      this.time += dt;
      this.input.pollPad();
      try { this.update(dt); } catch (err) { console.error(err); }
      this.input.endFrame();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  update(dt) {
    const inp = this.input;

    if (inp.hit('KeyM')) {
      this.audio.setMuted(!this.audio.muted);
      this.ui.toast(this.audio.muted ? 'SOUND OFF' : 'SOUND ON');
      const box = document.getElementById('optMute');
      if (box) box.checked = !this.audio.muted;   // the options pane must agree
      this.ui.keepOption('sound', !this.audio.muted);
    }

    if (this.state === 'title' || this.state === 'loading') {
      this.sky.update(dt, this.camera.position, this.time);
      updateEnv(this.renderer, this.sky);
      this.draw(this.scene);
      return;
    }

    if (this.state === 'dialog') {
      this.ui.updateDialog(this, dt);
      this.renderWorld(dt, 0);
      return;
    }

    if (this.state === 'map') {
      if (inp.hit('Escape') || inp.hit('Tab') || inp.hit('Pad_select')) this.closeMap();
      else this.ui.steerMap(inp, dt);
      /* The world is only a blur behind the paper, so its last frame stays
         up for as long as the map does and the machine has the time for the
         map. The hour stands still with it. Only a resize, which wipes the
         canvas, asks for another. */
      if (this._resized) this.renderWorld(0, 0);
      return;
    }

    if (this.state === 'pause') {
      if (inp.hit('Escape') || inp.hit('Pad_start')) this.closePause();
      this.renderWorld(dt, 0);
      return;
    }

    if (this.state === 'dead') {
      this.renderWorld(dt, dt);
      return;
    }

    // ---- live play ----
    if (inp.hit('Escape') || inp.hit('Pad_start')) { this.openPause(); return; }
    if (inp.hit('KeyH')) { this.openPause('controls'); return; }
    if (inp.hit('Tab', 'Pad_select')) { this.openMap(); return; }

    // flurry-rush slow motion
    if (this.slowmoT > 0) {
      this.slowmoT -= dt;
      this.slowmo = damp(this.slowmo, 0.28, 10, dt);
      if (this.slowmoT <= 0) this.slowmo = 1;
    } else this.slowmo = damp(this.slowmo, 1, 6, dt);
    const sdt = dt * this.slowmo;

    this.ui.clearPrompt();
    if (this.recital) this.watchRecital(dt); else this.updateCamera(dt);
    if (this.mode === 'delve') this.updateDelve(sdt);
    if (this.mode !== 'delve') this.runLifts(sdt);
    this.updatePlayer(sdt);
    this.updateEnemies(sdt);
    this.updateTravellers(sdt);
    this.updateTownsfolk(sdt);
    this.tickDayClock();
    this.updateTownEvents(sdt);
    this.updateFolkReactions(sdt);
    this.updateSigns(sdt);
    this.updateProjectiles(sdt);
    this.updateEffects(sdt);
    this.updateWreck(sdt);
    this.updatePickups(sdt);
    this.updateInteractions(dt);

    if (this.mode !== 'delve') {
      this.streamWorld(dt);
      this.markSeen();
      this.markTrail();
    }
    this.f.playtime += dt;
    this.hideFromLens();
    this.renderWorld(dt, sdt);
    this.ui.tick(this, dt);
  }

  /* Candles are lit at dusk. By day a lamp is a lamp on a post, and the
     small work on a town is only drawn from where it can be made out. */
  lightTowns(camPos) {
    const night = this.sky.uniforms.uNight.value;
    TOWNLIGHT.value = night;
    for (const node of this.propNodes.values()) {
      if (!node.obj.userData.lit) continue;
      for (const l of node.obj.userData.lights || []) l.intensity = l.userData.full * night;
      const at = this._townAt || (this._townAt = new THREE.Vector3());
      const reach = [60, 75, 95, 120, 140][this.perfTier], frames = [90, 120, 200, 300, 360][this.perfTier];
      let gone = null;
      if (node.obj.userData.lifts) {                 // the Sheer hides one half of Severen from the other
        const a = node.obj.rotation.y, c = Math.cos(a), s = Math.sin(a), dx = camPos.x - node.obj.position.x, dz = camPos.z - node.obj.position.z;
        gone = hiddenShelves(dx * c - dz * s, dx * s + dz * c, camPos.y - node.obj.position.y);
      }
      for (const m of node.obj.children) {
        if (gone && m.userData.shelf) { m.visible = !gone[m.userData.shelf]; if (!m.visible) continue; }
        const far = m.userData.grade === 'fine' ? reach : m.userData.grade === 'trim' ? frames : 0;
        if (!far) continue;
        at.copy(m.geometry.boundingSphere.center).applyMatrix4(node.obj.matrixWorld);
        m.visible = at.distanceTo(camPos) - m.geometry.boundingSphere.radius < far;
      }
    }
  }

  renderWorld(dt, sdt) {
    this._resized = false;
    const camPos = this.camera.position;
    if (this.mode === 'delve') {
      AIR.uAirGlow.value.setScalar(0);     // no sun in the air down here; the sky puts it back
      snowOutside(false);
      this.draw(this.delveScene);
      return;
    }
    snowOutside(true);
    this.sky.update(dt, camPos, this.time);
    /* Under the Eld it is darker and greener than the hour says — a
       closed canopy takes most of the sky before it reaches you. */
    const shade = eldDepth(this.p.x, this.p.z);
    if (shade > 0.01 || this._shade > 0.01) {
      this._shade = damp(this._shade || 0, shade, 2.2, dt);
      const k = 1 - this._shade * 0.52;
      this.sky.sun.intensity *= k;
      this.sky.hemi.intensity *= 1 - this._shade * 0.34;
      this.sky.sun.color.offsetHSL(0, this._shade * 0.03, 0);
    }
    this.lightTowns(camPos);
    tickFire(this.time);
    tickLook(this.time, this.sky.cloud + this.sky.rain * 0.4, this.camera.position);
    updateEnv(this.renderer, this.sky);
    this.sea.update(dt, camPos, this.sky, this.time);
    const cold = this.sky.cold = snowfallAt(this.p.x, this.p.z, undefined, this.sky.winter), wet = this.sky.rain * (1 - cold);
    this.rain.update(dt, camPos, wet);
    this.snow.update(dt, camPos, this.sky.rain * cold, this.sky.uniforms.uNight.value);
    this.prints.update(dt, this.sky.rain * cold);
    setYear(this.sky.year);
    updateWind(this.time, this.sky.rain * 0.6 + Math.sin(this.time * 0.17) * 0.25 + 0.25,
      this.camera.position, this.p, dt);
    this.audio.setWeather(wet, 0.4 + Math.sin(this.time * 0.11) * 0.2);
    this.draw(this.scene);
  }

  /** One place that knows whether the composer is in play. */
  /** Swap the whole pipeline between the ink and the natural look. */
  restyle(mode) {
    const away = this.towns ? [...this.towns.values()].map(n => n.obj).filter(o => !o.parent) : [];
    const swap = setStyle(mode, [this.scene, this.delveScene, ...away]);
    // the terrain hands its material to every chunk it streams in later, so
    // the stashed reference has to follow the switch too
    if (this.terrain && swap && swap.has(this.terrain.material)) {
      this.terrain.material = swap.get(this.terrain.material);
    }
    applyHulls(this.scene);
    applyHulls(this.delveScene);
    if (this.post) this.applyPostForStyle();
    updateEnv(this.renderer, this.sky, true);
    try { localStorage.setItem('fourcorners.open.look', mode); } catch (e) {}
  }

  applyPostForStyle() {
    const nat = lookStyle() === 'natural';
    this.post.setQuality({
      ssao: nat && this.ui.fx === 'full' && this.perfTier >= 4,
      bloom: this.ui.fx !== 'fast' && (nat || !!this.ui.fxBloom) && this.perfTier >= 3,
      smaa: this.ui.fx !== 'fast' && this.perfTier >= 2,
      // it is a no-op copy under this renderer's settings; skip it where
      // a wasted fullscreen pass actually costs something
      output: this.perfTier >= 3,
      grade: nat ? 1 : 0,
    });
    if (this.post.bloom) {
      this.post.bloom.threshold = nat ? 0.92 : 0.96;
      this.post.bloom.strength = nat ? 0.18 : 0.22;
    }
  }

  /* A fixed handful of lights, lent to whichever lamps are nearest.

     Every point light in a forward renderer is worked out for every lit
     pixel on the screen, in range or not, and the world hangs one on
     each lamp, gate, campfire and woken stone: eight on the open road,
     twenty by Severen. The count is also compiled into every shader, so
     merely walking toward a town rebuilt them all.

     So the lamps in the world are only descriptions. They sit on a layer
     no camera looks at, and each frame the nearest few are copied into
     real lights whose number never changes within a tier. The last in
     line dims as it comes to be replaced, so nothing snaps off. */
  lendLights() {
    const N = LAMPS[this.perfTier];
    let pool = this._lightPool;
    if (!pool) {
      pool = this._lightPool = [];
      for (let i = 0; i < 8; i++) {
        const l = new THREE.PointLight(0xffffff, 0, 1, 1.6);
        l.userData.lent = true;
        this.scene.add(l);
        pool.push(l);
      }
    }
    const lamps = this._lamps || (this._lamps = []);
    lamps.length = 0;
    for (const o of this.scene.lamps) {
      let seen = o;
      while (seen && seen.visible) seen = seen.parent;
      if (seen) continue;                    // it, or what it hangs on, is hidden
      const at = o.getWorldPosition(o.userData.at);
      // near counts, and so does reach: a big light far off can still matter
      o.userData.rank = Math.hypot(at.x - this.p.x, at.y - this.p.y, at.z - this.p.z)
        - o.distance - o.intensity * 2;
      lamps.push(o);
    }
    lamps.sort((a, b) => a.userData.rank - b.userData.rank);
    const edge = lamps.length > N ? lamps[N].userData.rank : Infinity;
    for (let i = 0; i < pool.length; i++) {
      const l = pool[i], src = i < N ? lamps[i] : null;
      l.visible = i < N;
      if (!src) { l.intensity = 0; continue; }
      l.position.copy(src.userData.at);
      l.color.copy(src.color);
      l.distance = src.distance;
      l.decay = src.decay;
      l.intensity = src.intensity * Math.min(1, (edge - src.userData.rank) / 8);
    }
  }

  /** Leave out the trees, shrubs and stones that are not in the picture. */
  thinOut() {
    if (!this.trees) return;
    const { sun } = this.sky, view = this._view || (this._view = new View());
    view.look(this.camera, sun, this.renderer.shadowMap.enabled ? this.sky.shadowExtent : 0);
    for (const s of this.trees.scatters) s.thin(view);
    for (const s of this.bushes.scatters) s.thin(view);
    this.rocks.thin(view);
  }

  draw(scene) {
    if (scene === this.scene) { this.lendLights(); this.thinOut(); }
    if (!this.post) { this.renderer.render(scene, this.camera); return; }
    this.post.use(scene, this.camera);
    this._outlined = this._outlined || [];
    this._outlined.length = 0;
    if (this.player && this.player.parent === scene) this._outlined.push(this.player);
    for (const e of this.enemies) if (e.alive && e.scene === scene) this._outlined.push(e.obj);
    for (const [, node] of this.propNodes) {
      if (node.poi.kind === 'chest' || node.poi.kind === 'rune') this._outlined.push(node.obj);
    }
    this.post.setOutlined(this._outlined);
    this.post.render();
  }

  streamWorld(dt) {
    const px = this.p.x, pz = this.p.z;
    this.terrain.update(px, pz, 1);
    /* The grass bands cover four times the ground they used to, so a
       fourteen-cell budget could not keep up with a running player and
       the middle distance went bare until you stopped. */
    this.grass.update(px, pz, 20);
    this.trees.update(px, pz, 10);
    this.rocks.update(px, pz, 10);
    this.bushes.update(px, pz, 10);
    this._propT = (this._propT || 0) - dt;
    if (this._sentFor.length) this.spawnEnemy(...this._sentFor.shift());
    else if (this._propT <= 0) { this._propT = 0.6; this.refreshProps(); this.spawnEnemiesNearby(); }

    // the score follows the situation
    const fighting = this.enemies.some(e => this.contends(e) && Math.hypot(e.x - px, e.z - pz) < 40);
    const nearInn = [...this.propNodes.values()].some(n => n.poi.kind === POI.INN && Math.hypot(n.poi.x - px, n.poi.z - pz) < 26);
    const nearUniversity = Math.hypot(px - UNIVERSITY.x, pz - UNIVERSITY.z) < 300;
    // of two towns side by side, the one he is nearer to
    const [town, off] = TOWNS.map(t => [t, townEdge(t, px, pz)]).sort((a, b) => a[1] - b[1])[0];
    // as far as the town's own music comes, so nothing else gets in between
    const atMauthens = Math.hypot(px - TREBON.farm.x, pz - TREBON.farm.z) < 130;
    const mood = fighting ? 'combat' : atMauthens ? 'mauthen' : docksDist(px, pz) < 40 ? TOWN_MUSIC.TARBEAN : off < 40 ? TOWN_MUSIC[town.name] : nearUniversity ? 'university'
      : nearInn ? 'inn' : eldDepth(px, pz) > 0.35 ? 'eld' : this.sky.isNight ? 'night' : 'field';
    this.audio.setMood(mood);
  }

  /* A record of the ground you have covered, sampled sparsely. Fog of war
     tells you which squares you have seen; this tells you the route you
     took through them, which is what people actually want from a map. */
  markTrail() {
    const f = this.f;
    if (!f.trail) f.trail = [];
    const n = f.trail.length;
    if (n >= 2) {
      const dx = this.p.x - f.trail[n - 2], dz = this.p.z - f.trail[n - 1];
      if (dx * dx + dz * dz < 100) return;            // every ten metres
    }
    f.trail.push(Math.round(this.p.x), Math.round(this.p.z));
    if (f.trail.length > 4000) f.trail.splice(0, 400);  // keep it bounded
    this.ui.mapDirty = true;
  }

  markSeen() {
    const cx = Math.round(this.p.x / 128), cz = Math.round(this.p.z / 128);
    const k = cx + ',' + cz;
    if (!this.f.seen[k]) { this.f.seen[k] = 1; this.ui.mapDirty = true; }
  }

  /* ============================================================
     Camera
     ============================================================ */
  updateCamera(dt) {
    const inp = this.input, cam = this.cam, p = this.p;

    /* ---- what the player asked for ---- */
    const sens = 0.0022 * (this.ui.sensitivity || 1) * (inp.locked ? 1 : 0.62);
    const invert = inp.invertY ? -1 : 1;
    const pitchWas = cam.pitch;
    let manual = false;
    if (inp.lookDX || inp.lookDY) {
      cam.yaw -= inp.lookDX * sens;
      cam.pitch += inp.lookDY * sens * invert;
      manual = true;
    }
    if (inp.pad && (Math.abs(inp.pad.rx) > 0.05 || Math.abs(inp.pad.ry) > 0.05)) {
      cam.yaw -= inp.pad.rx * dt * 2.6;
      cam.pitch += inp.pad.ry * dt * 1.9 * invert;
      manual = true;
    }
    if (inp.down('ArrowLeft')) { cam.yaw += dt * 2.2; manual = true; }
    if (inp.down('ArrowRight')) { cam.yaw -= dt * 2.2; manual = true; }
    if (inp.down('ArrowUp')) { cam.pitch -= dt * 1.6 * invert; manual = true; }
    if (inp.down('ArrowDown')) { cam.pitch += dt * 1.6 * invert; manual = true; }
    cam.manualT = manual ? 0 : cam.manualT + dt;
    cam.tipped = cam.pitch - pitchWas;                    // up or down, by hand
    if (inp.down('Minus')) cam.want += dt * 6;
    if (inp.down('Equal')) cam.want -= dt * 6;
    if (inp.zoom) cam.want += inp.zoom;
    cam.want = clamp(cam.want, 2.2, 14);

    if (inp.hit('KeyQ', 'Mouse2', 'Pad_lb')) this.toggleLock();
    if (this.lockTarget && (!this.lockTarget.alive || Math.hypot(this.lockTarget.x - p.x, this.lockTarget.z - p.z) > 42)) {
      this.lockTarget = null;
      this.audio.sfx('lock_off');
    }

    /* ---- who is trying to hit us ---- */
    let threats = 0, tx = 0, tz = 0, nearest = Infinity;
    for (const e of this.enemies) {
      if (!this.contends(e)) continue;
      const d = Math.hypot(e.x - p.x, e.z - p.z);
      if (d > 26) continue;
      threats++; tx += e.x; tz += e.z;
      nearest = Math.min(nearest, d);
    }
    cam.combat = damp(cam.combat || 0, threats ? 1 : 0, threats ? 3 : 1.2, dt);

    /* ---- and what the camera decides on its own ----
       Auto work only ever happens after the player has let go for a moment,
       and it ramps in, so it never fights a hand on the stick. */
    const mode = this.ui.autoCam == null ? 2 : this.ui.autoCam;
    if (mode > 0 && !this.lockTarget) {
      const ease = clamp((cam.manualT - 0.5) / 0.9, 0, 1);
      const gain = mode === 2 ? 1 : 0.5;
      const moving = clamp((p.speed - 1.0) / (RUN - 1.0), 0, 1);

      /* Drift round behind the hero as he runs, and only that. The keys mean
         directions on the screen, so every turn the camera makes turns the
         keys with it: chasing the whole angle put a man who ran toward it
         into a spin, three quarters of a turn a second with S held down.
         So it goes by the sine. Bearing off eases it round, running straight
         at it leaves it alone, and standing still it does not move at all. */
      // going round a tree is not bearing off: the view keeps to the way he is asked to go
      const off = Math.sin(angDiff(cam.yaw, (p.skirtT > 0 ? p.askYaw : p.yaw) + Math.PI));
      cam.yaw += off * Math.min(1, moving * 1.5) * 0.35 * ease * gain * dt;

      // settle the height: lower and flatter at speed, lifted on a wall,
      // well above the horizon under the wind-calling, pulled up in a fight
      let wantPitch = 0.17 - moving * 0.07;
      if (p.state === 'climb') wantPitch = 0.05;
      else if (p.state === 'glide') wantPitch = 0.42;
      else if (p.state === 'swim') wantPitch = 0.24;
      else if (!p.grounded && p.vy < -6) wantPitch = 0.34;     // look where you will land
      cam.pitch += (wantPitch - cam.pitch) * Math.min(1, dt * 1.1 * ease * gain);
    }
    cam.pitch = clamp(cam.pitch, -0.95, 1.15);

    /* ---- distance ---- */
    let targetDist = cam.want;
    if (p.aim > 0.5) targetDist = 2.0;
    else if (this.lockTarget) {
      // frame the pair: step back as the gap between them opens
      const sep = Math.hypot(this.lockTarget.x - p.x, this.lockTarget.z - p.z);
      targetDist = clamp(cam.want * 0.92 + sep * 0.34, 5.0, 13.5);
    } else {
      targetDist = cam.want;
    }
    // a wide lens makes him small, so upright it stands a little nearer
    if (p.aim <= 0.5) targetDist *= Math.pow(openTo(this.camera.aspect), -0.35);
    cam.dist = damp(cam.dist, targetDist, 6, dt);

    if (this.lockTarget) {
      const t = this.lockTarget;
      const want = Math.atan2(t.x - p.x, t.z - p.z) + Math.PI;
      cam.yaw += angDiff(cam.yaw, want) * Math.min(1, dt * 6);
      const d = Math.hypot(t.x - p.x, t.z - p.z);
      const wantPitch = clamp(0.12 + (t.y + t.stats.height * 0.6 - p.y - 1.2) / Math.max(4, d) * -1.0, -0.3, 0.7);
      cam.pitch += (wantPitch - cam.pitch) * Math.min(1, dt * 4);
    }

    /* ---- place it ---- */
    // down at the water with him, and following his body rather than his feet
    cam.low = damp(cam.low || 0, p.state === 'swim' ? 0.95 : 0, 3, dt);
    const focusY = p.y + p.rise + cam.height - cam.low + (p.aim > 0.5 ? 0.3 : 0);
    const side = p.aim > 0.5 ? 0.75 : 0;
    const rightX = Math.cos(cam.yaw), rightZ = -Math.sin(cam.yaw);
    const org = this._camOrg || (this._camOrg = new THREE.Vector3());
    const dir = this._camDir || (this._camDir = new THREE.Vector3());
    org.set(p.x, this.mode === 'delve' ? focusY : Math.max(focusY, this.underLens(p.x, p.z) + 0.45), p.z);
    const lens = this.gatherForLens(p.x, p.z, cam.dist + 1.5);
    this.reachBack(lens, org, dir, side, dt);

    const at = this.camera.position;
    at.copy(org).addScaledVector(dir, cam.boom);
    if (cam.shake > 0) {
      cam.shake = Math.max(0, cam.shake - dt * 2.4);
      // a blow shakes the picture, but not through a wall
      const k = cam.shake * 0.5 * clamp((cam.boom - 1) / 2, 0, 1);
      const sx = (Math.random() - 0.5) * k, sy = (Math.random() - 0.5) * k;
      at.x += sx; at.y += sy;
      const v = at.clone().sub(org), l = v.length();
      if (this.lensHits(lens, org, v.divideScalar(l), l, cam.near)) at.copy(org).addScaledVector(dir, cam.boom);
    }
    const look = new THREE.Vector3(p.x + rightX * side, org.y, p.z + rightZ * side);
    if (this.lockTarget) {
      const t = this.lockTarget;
      const sep = Math.hypot(t.x - p.x, t.z - p.z);
      look.lerp(new THREE.Vector3(t.x, t.y + t.stats.height * 0.5, t.z), clamp(0.22 + sep * 0.018, 0.22, 0.45));
    }
    this.camera.lookAt(look);
    this.camera.near = cam.near;
    cam.fov = damp(cam.fov,
      62 + (p.speed > RUN ? 7 : 0) + cam.combat * 3 - (p.aim > 0.5 ? 16 : 0), 5, dt);
    this.camera.fov = lensFor(cam.fov, this.camera.aspect);
    this.camera.updateProjectionMatrix();
  }

  toggleLock() {
    if (this.lockTarget) { this.lockTarget = null; this.audio.sfx('lock_off'); return; }
    const p = this.p;
    let best = null, bestScore = Infinity;
    const fx = Math.sin(this.cam.yaw + Math.PI), fz = Math.cos(this.cam.yaw + Math.PI);
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const dx = e.x - p.x, dz = e.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d > 38) continue;
      const dot = (dx * fx + dz * fz) / (d || 1);
      if (dot < 0.1) continue;
      const score = d * (1.6 - dot);
      if (score < bestScore) { bestScore = score; best = e; }
    }
    if (best) { this.lockTarget = best; this.audio.sfx('lock_on'); }
    else this.audio.sfx('error');
  }

  /* ============================================================
     Player
     ============================================================ */
  moveDir() {
    const inp = this.input;
    let ix = 0, iz = 0;
    if (inp.down('KeyW')) iz -= 1;
    if (inp.down('KeyS')) iz += 1;
    if (inp.down('KeyA')) ix -= 1;
    if (inp.down('KeyD')) ix += 1;
    if (inp.pad) { ix += inp.pad.lx; iz += inp.pad.ly; }
    // the thumbstick is an axis pair like the gamepad's, not fake keys
    if (inp.stick) { ix += inp.stick.x; iz += inp.stick.z; }
    const m = Math.hypot(ix, iz);
    if (m < 0.02) return null;
    const nx = ix / Math.max(1, m), nz = iz / Math.max(1, m);
    // relative to where the camera looks
    const c = Math.cos(this.cam.yaw), s = Math.sin(this.cam.yaw);
    return { x: nx * c + nz * s, z: -nx * s + nz * c, mag: Math.min(1, m) };
  }

  /** Move the player's velocity toward a target by at most `rate` a second.
      Straight-line, so it takes the same time at any frame rate, and a
      reversal costs what it should: stop first, then go. */
  steer(tx, tz, rate, dt) {
    const p = this.p, dx = tx - p.vx, dz = tz - p.vz, d = Math.hypot(dx, dz);
    const k = d > 1e-5 ? Math.min(1, rate * dt / d) : 1;
    p.vx += dx * k; p.vz += dz * k;
  }

  updatePlayer(dt) {
    const p = this.p, inp = this.input;
    p.invuln = Math.max(0, p.invuln - dt);
    p.hurtT = Math.max(0, p.hurtT - dt);
    p.wetT = Math.max(0, p.wetT - dt);
    if (this.aboard) { this.finishPlayerFrame(dt, p.y, false); return; }       // the lift has him

    const gy = this.standAt(p.x, p.z, p.y);
    const slope = this.mode === 'delve' ? { steep: 0, nx: 0, nz: 0 } : this.slopeUnder(p.x, p.z, p.y);
    /* Depth below the waterline, which is WORLD.seaLevel and not zero.
       Measuring from zero meant the swim test could never fire: inside
       the playable radius the ground never goes below it. */
    const SEA = WORLD.seaLevel;
    const waterDepth = this.mode === 'delve' ? -1 : SEA - gy;
    const inWater = this.mode !== 'delve' && p.y <= SEA + 0.01
      && waterDepth > (p.state === 'swim' ? SWIM_OUT : SWIM_IN);
    if (p.state === 'swim' && !inWater) {
      // his feet have found the bottom: stand him up from where he was floating
      p.rise += p.y - gy; p.riseV = 0;
      p.y = gy; p.state = 'idle'; p.grounded = true;
    }
    // on foot in it: how deep, for the drag and the splashing
    p.wade = this.mode !== 'delve' && !inWater ? clamp(SEA - p.y, 0, SWIM_IN) : 0;

    /* Where he is asked to go, and where he goes: round whatever is in the
       way, and back onto the line he was given once he is past it. */
    const dir = this.recital ? null : this.moveDir(), house = !!this.indoors, quiet = house || (this.mode === 'delve' && (this.inArchive || this.inUnder));
    p.skirtT = Math.max(0, (p.skirtT || 0) - dt);
    if (dir && p.state !== 'climb') {
      p.askYaw = Math.atan2(dir.x, dir.z);
      const m = dir.mag || 1, a = this.pathRound(dir.x / m, dir.z / m);
      if (a) {
        const c = Math.cos(a), s = Math.sin(a), { x, z } = dir;
        dir.x = x * c + z * s; dir.z = z * c - x * s;
        p.skirt = Math.sign(a); p.skirtT = 0.35;
      }
    }
    const askSprint = inp.down('ShiftLeft', 'ShiftRight') || !!(inp.pad && inp.pad.l3);
    /* Once he has run himself out, a held key waits for a full wheel, or he
       would be off again in short bursts. A fresh press need not wait. */
    if (!askSprint) p.ranOut = false;
    const wantSprint = askSprint && !p.ranOut;

    /* ----- delve / mode-independent action input ----- */
    const ATTACK = ['Mouse0', 'KeyJ', 'KeyZ', 'Pad_y'];
    const attackPressed = inp.buffered(...ATTACK);
    const attackHeld = inp.down('Mouse0', 'KeyJ', 'KeyZ') || (inp.pad && inp.pad.y);
    const bowHeld = (inp.down('KeyR') || (inp.pad && inp.pad.rt)) && this.f.hasBow && this.f.arrows > 0;
    const jumpPressed = !this.recital && inp.hit('Space', 'Pad_a');
    const jumpDown = inp.down('Space') || !!(inp.pad && inp.pad.a);
    if (jumpPressed) { p.jumpBuf = JUMP_EARLY; p.jumpHeld = jumpDown; }
    else p.jumpBuf = Math.max(0, p.jumpBuf - dt);
    p.land = Math.max(0, p.land - dt * 3.6);

    /* ----- states that take over the controller ----- */
    if (p.hurtT > 0) {
      p.state = 'hurt';
      this.cancelSwing();            // a hit mid-swing cancels it outright
    } else if (p.dodgeT > 0) {
      p.dodgeT -= dt;
      p.state = 'dodge';
      p.dodgeK = 1 - p.dodgeT / 0.42;
      this.cancelSwing();
      p.vx = p.dodgeDir[0] * 13 * Math.max(0.2, p.dodgeT / 0.42);
      p.vz = p.dodgeDir[1] * 13 * Math.max(0.2, p.dodgeT / 0.42);
      if (p.dodgeT <= 0) p.state = 'idle';
    } else if (p.attackT > 0 && (p.state === 'attack' || p.state === 'spin')) {
      p.attackT += dt / (p.state === 'spin' ? 0.75 : 0.42);
      const own = WEAPONS[this.f.weapon], w = this.keen && this.f.weapon ? { ...own, dmg: own.dmg * 1.25 } : own;
      if (p.state === 'attack' && !p.hitDone && p.attackT > 0.34) { p.hitDone = true; this.swingHit(w, 1); }
      if (p.state === 'spin') {
        p.yaw += dt * 16;
        if (!p.spinHits) p.spinHits = 0;
        if (p.attackT > 0.2 && p.spinHits < 1) { p.spinHits = 1; this.swingHit(w, 1.5, true); }
      }
      if (p.attackT >= 1) { p.state = 'idle'; p.attackT = 0; p.hitDone = false; p.spinHits = 0; }
      // slide forward a touch on a swing
      const f = p.state === 'attack' ? Math.max(0, 1 - p.attackT * 2) * 4 : 0;
      p.vx = damp(p.vx, Math.sin(p.yaw) * f, 10, dt);
      p.vz = damp(p.vz, Math.cos(p.yaw) * f, 10, dt);
    }

    const busy = p.hurtT > 0 || p.dodgeT > 0 || (p.attackT > 0 && (p.state === 'attack' || p.state === 'spin'));

    /* ----- climbing ----- */
    if (p.state === 'climb' || inWater) p.coyote = 0;   // no edge to have just left
    if (p.state === 'climb') {
      const stam = this.f.alar;
      if (stam <= 0 || inWater) { p.state = 'air'; p.vy = 0; }
      else {
        // forward climbs the face, sideways traverses it
        if (dir) {
          const climbUp = -(dir.x * slope.nx + dir.z * slope.nz);
          p.y += clamp(climbUp, -1, 1) * CLIMB_SPEED * dt;
          const sideX = -slope.nz, sideZ = slope.nx;
          const sideAmt = (dir.x * sideX + dir.z * sideZ);
          p.vx = sideX * sideAmt * CLIMB_SPEED; p.vz = sideZ * sideAmt * CLIMB_SPEED;
          this.moveWithCollision(dt);
          p.phase += dt * 5;
        }
        p.yaw = Math.atan2(-slope.nx, -slope.nz);
        this.f.alar -= (dir ? STAM_CLIMB : STAM_CLIMB * 0.1) * dt;
        p.vy = 0;
        if (this.time - (p.lastClimbSfx || 0) > 0.55 && dir) { p.lastClimbSfx = this.time; this.audio.sfx('climb'); }
        if (jumpPressed && this.f.alar > STAM_JUMP_CLIMB) {
          this.f.alar -= STAM_JUMP_CLIMB;
          p.y += 1.5; p.vy = 4.2;
          this.audio.sfx('jump');
        }
        const nowGround = this.standAt(p.x, p.z, p.y);
        if (p.y <= nowGround + 0.05) { p.state = 'idle'; p.y = nowGround; }
        if (this.slopeUnder(p.x, p.z, p.y).steep < 0.5 && p.y > nowGround + 0.3) {
          // reached the lip: step over
          p.state = 'idle';
        }
        // jump lets go of a wall too, because a phone has no C key
        if (inp.hit('KeyC') || jumpPressed) p.state = 'air';
        this.finishPlayerFrame(dt, gy, inWater);
        return;
      }
    }

    /* ----- swimming ----- */
    if (inWater && p.state !== 'climb') {
      p.state = 'swim';
      if (p.dodgeT > 0) {
        // the water takes a dodge off him, or he skims on across it
        const k = Math.min(1, SWIM_SPEED / Math.max(0.01, Math.hypot(p.vx, p.vz)));
        p.vx *= k; p.vz *= k; p.dodgeT = 0;
      }
      if (p.wasState !== 'swim') {
        /* His root goes to the surface; the picture of him gets there on a
           spring, so a fall carries him under and he bobs back. */
        p.rise = p.y - SEA; p.riseV = p.vy * 0.45;
        const hard = clamp(-p.vy / 14, 0, 1);
        if (hard > 0.15) this.plunge(-p.vy);
        else { this.sea.splash(p.x, p.z, 0.12, p.vx, p.vz); this.audio.sfx('step_water'); }
      }
      p.y = SEA; p.vy = 0; p.grounded = false; p.fallFrom = p.y;
      const sp = SWIM_SPEED * (this.f.alar > 0 ? 1 : 0.4);
      if (dir) {
        p.vx = damp(p.vx, dir.x * sp, 5, dt);
        p.vz = damp(p.vz, dir.z * sp, 5, dt);
        p.yaw += angDiff(p.yaw, Math.atan2(dir.x, dir.z)) * Math.min(1, dt * 7);
        this.f.alar -= STAM_SWIM * dt;
      } else {
        p.vx = damp(p.vx, 0, 3, dt);
        p.vz = damp(p.vz, 0, 3, dt);
      }
      if (this.f.alar <= 0) {
        this.damagePlayer(1, p.x, p.z, true);
        this.f.alar = 0.3;
        // and the water leaves him on the nearest ground he can stand on
        const [sx, sz] = this.standingGround(p.x, p.z);
        if (this.state !== 'dead' && (sx !== p.x || sz !== p.z)) {
          this.setDownAt(sx, sz);
          p.state = 'idle'; p.grounded = true;
          p.wetT = 3;
          this.finishPlayerFrame(dt, p.y, false);
          return;
        }
      }
      this.moveWithCollision(dt);
      p.wetT = 3;
      this.finishPlayerFrame(dt, gy, inWater);
      return;
    }

    /* ----- gliding ----- */
    let folded = false;
    if (p.state === 'glide') {
      if (this.f.alar <= 0 || p.y <= gy + 0.3) { p.state = 'air'; }
      else {
        this.f.alar -= STAM_GLIDE * dt;
        p.vy = damp(p.vy, -GLIDE_FALL, 4, dt);
        const fwd = dir || { x: Math.sin(p.yaw), z: Math.cos(p.yaw), mag: 1 };
        p.vx = damp(p.vx, fwd.x * GLIDE_SPEED, 2.2, dt);
        p.vz = damp(p.vz, fwd.z * GLIDE_SPEED, 2.2, dt);
        if (dir) p.yaw += angDiff(p.yaw, Math.atan2(dir.x, dir.z)) * Math.min(1, dt * 3);
        // the press that folds it must not be the one that opens it again below
        if (jumpPressed || inp.hit('KeyC')) { p.state = 'air'; folded = true; }
      }
    }

    /* ----- grounded / air locomotion ----- */
    if (!busy && p.state !== 'glide') {
      const onGround = p.y <= gy + 0.06;
      p.grounded = onGround;

      if (p.aim > 0.5) p.state = 'bow';
      else if (!onGround) p.state = 'air';
      else if (p.speed > 0.6) p.state = 'run';
      else p.state = 'idle';

      let target = 0;
      if (dir) {
        const canSprint = wantSprint && !p.winded && this.f.alar > 0 && p.aim < 0.5;
        const base = p.aim > 0.5 ? WALK * 0.5 : p.winded ? WINDED : house ? (canSprint ? RUN * 0.8 : RUN * 0.55) : canSprint ? SPRINT : RUN;   // nobody runs in a taproom
        /* The land has a say in how fast you cross it. slope.nx/nz point
           downhill, so the rise over the run in the direction you are
           actually travelling is -(dir . nh) / ny. */
        const ny = slope.ny || 1;
        p.grade = onGround ? -(dir.x * slope.nx + dir.z * slope.nz) / ny : 0;
        target = base * dir.mag
          * (onGround ? gradeSpeed(p.grade) : 1)
          * (onGround ? (1 - (p.brush || 0)) * (1 - 0.55 * clamp((p.wade - 0.2) / 0.9, 0, 1)) : 1);
        p.sprinting = canSprint && !house;
        if (p.sprinting) {
          /* A hill used to charge you twice: a higher rate per second,
             and more seconds on the hill because being steep already
             slows you down. Those compounded to over five times the
             Alar per metre of ground covered on a moderate slope.

             So the drain follows the ground you actually cover, with a
             floor so that toiling slowly uphill is never free, and a
             modest surcharge for the climb itself. A descent costs
             less, but never nothing — holding a sprint together
             downhill is its own kind of work. */
          const pace = gradeSpeed(p.grade);
          const effort = 0.45 + 0.55 * pace;
          const climb = p.grade >= 0 ? 1 + p.grade * 0.9
                                     : Math.max(0.6, 1 + p.grade * 0.8);
          this.f.alar -= STAM_SPRINT * dt * effort * climb;
          if (this.f.alar <= 0) { this.f.alar = 0; p.winded = p.ranOut = true; this.audio.sfx('alar_empty'); }
        }
        const tx = dir.x * target, tz = dir.z * target;
        if (onGround) {
          // 1 while carrying straight on, falling away as he turns off it
          const along = p.speed > 0.5
            ? (p.vx * dir.x + p.vz * dir.z) / (p.speed * (dir.mag || 1)) : 1;
          let rate = p.speed > target ? BRAKE : p.speed > RUN ? ACCEL_SPRINT : ACCEL;
          rate += (TURN - rate) * clamp((0.95 - along) / 0.6, 0, 1);
          // a fight is footwork: keep it as sharp as it was
          if (this.lockTarget || p.aim > 0.5) rate = Math.max(rate, 60);
          this.steer(tx, tz, rate, dt);
        } else {
          p.vx = damp(p.vx, tx, 3.2, dt);
          p.vz = damp(p.vz, tz, 3.2, dt);
        }
        const wantYaw = this.lockTarget && p.aim < 0.5 && onGround
          ? Math.atan2(this.lockTarget.x - p.x, this.lockTarget.z - p.z)
          : p.aim > 0.5 ? this.cam.yaw + Math.PI : Math.atan2(dir.x, dir.z);
        const turn = angDiff(p.yaw, wantYaw);
        p.turn = damp(p.turn, turn, 8, dt);
        // quick on the spot, wider at a sprint
        p.yaw += turn * (1 - Math.exp(-dt * (onGround ? lerp(14, 7, clamp(p.speed / SPRINT, 0, 1)) : 5)));
      } else {
        p.sprinting = false;
        if (onGround) this.steer(0, 0, this.lockTarget ? 60 : BRAKE, dt);
        else { p.vx = damp(p.vx, 0, 1.6, dt); p.vz = damp(p.vz, 0, 1.6, dt); }
        p.turn = damp(p.turn, 0, 6, dt);
        if (this.lockTarget || p.aim > 0.5) {
          const wantYaw = this.lockTarget && p.aim < 0.5
            ? Math.atan2(this.lockTarget.x - p.x, this.lockTarget.z - p.z) : this.cam.yaw + Math.PI;
          p.yaw += angDiff(p.yaw, wantYaw) * Math.min(1, dt * 8);
        }
      }

      /* jump / dodge / glide. A jump asked for just before landing is kept
         until the ground arrives, and one asked for just after running off
         an edge still counts: both are what the player meant. */
      p.coyote = onGround ? COYOTE : Math.max(0, p.coyote - dt);
      if (onGround && p.jumpBuf > 0 && this.lockTarget && dir) {
        // sidestep or backflip while locked on
        p.jumpBuf = 0;
        p.dodgeT = 0.42;
        p.dodgeDir = [dir.x, dir.z];
        p.invuln = Math.max(p.invuln, 0.3);
        this.audio.sfx('jump');
        if (p.wade > 0.06) this.sea.splash(p.x, p.z, 0.45, dir.x * 9, dir.z * 9);
        this.checkPerfectDodge();
      } else if (p.coyote > 0 && p.jumpBuf > 0) {
        p.jumpBuf = 0; p.coyote = 0;
        p.vy = JUMP_V;
        p.y += 0.05;
        this.audio.sfx('jump');
        // he takes some of it up with him
        if (p.wade > 0.06) this.sea.splash(p.x, p.z, 0.22 + p.wade * 0.12, p.vx, p.vz, true);
      } else if (jumpPressed && !folded && !house && this.f.hasGlider && p.vy < 1.5 && this.f.alar > 0.05) {
        p.jumpBuf = 0;
        p.state = 'glide';
        this.audio.sfx('glide');
      }

      // start a climb by walking into a wall
      if (onGround === false && slope.steep > 0.62 && dir && this.f.alar > 0.03 && this.mode !== 'delve') {
        const into = -(dir.x * slope.nx + dir.z * slope.nz);
        if (into > 0.3) p.state = 'climb';
      }
      if (onGround && slope.steep > 0.66 && dir && this.mode !== 'delve') {
        const into = -(dir.x * slope.nx + dir.z * slope.nz);
        p.climbT = into > 0.35 ? p.climbT + dt : 0;
        if (p.climbT > 0.18 && this.f.alar > 0.03) { p.state = 'climb'; p.climbT = 0; p.y += 0.25; }
      } else p.climbT = 0;
    }

    /* ----- attacks ----- */
    if (quiet) {
      p.chargeT = 0;
      if (inp.hit('KeyJ', 'KeyZ', 'KeyG', 'KeyR')) this.ui.toast('NOT IN HERE');
      if (inp.hit('KeyF')) this.drink();
    } else if (!busy && p.state !== 'glide' && p.state !== 'climb') {
      if (bowHeld) {
        p.aim = damp(p.aim, 1, 9, dt);
        p.bowDraw = Math.min(1, p.bowDraw + dt * 1.8);
        p.weapon = 'bow';
        if (p.bowDraw < 0.1) this.audio.sfx('bow_draw');
      } else if (p.aim > 0.01) {
        if (p.bowDraw > 0.25) this.shootArrow(p.bowDraw);
        p.bowDraw = 0;
        p.aim = damp(p.aim, 0, 9, dt);
        p.weapon = 'sword';
      }

      if (p.aim < 0.5) {
        if (attackHeld) {
          p.chargeT += dt;
          if (p.chargeT > 0.42) p.state = 'charge';
        }
        if (!attackHeld && p.chargeT > 0) {
          if (p.chargeT > 0.42 && this.f.alar >= STAM_SPIN) {
            this.f.alar -= STAM_SPIN;
            p.state = 'spin'; p.attackT = 0.001; p.spinHits = 0;
            inp.consume(...ATTACK);
            this.audio.sfx('swing_heavy');
            this.cam.shake = 0.5;
          }
          p.chargeT = 0;
        }
        if (attackPressed && p.state !== 'charge' && p.state !== 'attack' && p.state !== 'spin') {
          inp.consume(...ATTACK);
          p.drawn = true;
          p.state = 'attack';
          p.attackT = 0.001;
          p.hitDone = false;
          p.combo = (p.combo + 1) % 3;
          this.audio.sfx(p.combo === 2 ? 'swing_heavy' : 'swing');
          if (this.lockTarget) {
            p.yaw = Math.atan2(this.lockTarget.x - p.x, this.lockTarget.z - p.z);
            const d = Math.hypot(this.lockTarget.x - p.x, this.lockTarget.z - p.z);
            if (d > 2 && d < 9) { p.vx = Math.sin(p.yaw) * 9; p.vz = Math.cos(p.yaw) * 9; }
          }
        }
      }

      if (inp.hit('KeyG', 'Pad_b') && this.f.bombs > 0) this.throwBomb();
      if (inp.hit('KeyF')) this.drink();
    }
    if (!p.drawn && (p.state === 'attack' || p.state === 'charge')) p.drawn = true;
    if (!quiet && inp.hit('KeyX')) { p.drawn = !p.drawn; this.audio.sfx('menu'); }

    /* ----- integrate ----- */
    const wasAir = !p.grounded;
    const wasGrounded = p.grounded;
    /* Let go early and the jump is cut short. Only for a jump that began
       with a key held: the on-screen button is a tap and always gets the
       whole thing. */
    const cut = p.jumpHeld && !jumpDown && p.vy > 0 ? 2.2 : 1;
    if (p.vy <= 0) p.jumpHeld = false;
    const g = GRAVITY * cut * (p.state === 'glide' ? 0.12 : 1);
    this.moveWithCollision(dt);
    const wasY = p.y;
    // the half-step term makes the arc the same height at any frame rate
    p.y += p.vy * dt - 0.5 * g * dt * dt;
    p.vy -= g * dt;

    const groundNow = this.standAt(p.x, p.z, p.y);

    /* Ground snapping. Running downhill, the land drops away about ten
       times faster than gravity can pull you into it over the first
       frame, so every descent was a string of little hops. If we began
       the frame on the ground, are not on the way up, and the surface
       is no more than a stride below, stay on it. The allowance scales
       with speed so a fast descent holds, and stays small enough that
       running off a real edge still drops you. */
    const snap = 0.3 + p.speed * dt * 2.4;
    if (wasGrounded && p.vy <= 0 && p.state !== 'glide'
        && p.y > groundNow && p.y - groundNow <= snap) {
      p.y = groundNow;
      p.vy = 0;
    }

    // feet through the surface, whether or not there is ground close under it
    if (wasAir && wasY > SEA && Math.max(p.y, groundNow) < SEA - 0.05 && p.vy < -2 && this.mode !== 'delve') this.plunge(-p.vy);

    if (p.y <= groundNow) {
      if (wasAir && p.vy < -4) p.land = Math.min(1, -p.vy / 18);    // knees take it
      if (wasAir && p.vy < -8) {
        const fall = p.fallFrom - p.y;
        this.audio.sfx('land');
        this.cam.shake = Math.min(0.6, fall * 0.02);
        if (fall > 16 && p.state !== 'glide') this.damagePlayer(Math.floor((fall - 16) / 6) + 1, p.x, p.z, true);
      }
      p.y = groundNow;
      p.vy = 0;
      p.grounded = true;
      p.fallFrom = p.y;
      if (p.state === 'glide' || p.state === 'air') p.state = 'idle';
    } else {
      p.grounded = false;
      if (p.vy > 0) p.fallFrom = p.y;
    }

    this.finishPlayerFrame(dt, groundNow, inWater);
  }

  /** Clear everything the swing owns. Called wherever a swing can be
      interrupted, so its clock can never outlive the state that reads it. */
  cancelSwing() {
    const p = this.p;
    p.attackT = 0; p.hitDone = false; p.spinHits = 0; p.chargeT = 0;
  }

  /** Coming down into water from a jump or a fall, `v` metres a second. Once
      for each time: a fall out of his depth is seen by two parts of the
      controller, one frame after the other. */
  plunge(v) {
    const p = this.p;
    if (this.time - (p.plungeT ?? -9) < 0.25) return;
    p.plungeT = this.time;
    const hard = clamp(v / 8.4, 0.35, 1.7);       // 1 is his own jump on the flat
    this.sea.splash(p.x, p.z, hard * 1.25, p.vx, p.vz, true);
    this.audio.sfx('splash', { vol: 0.6 + hard * 0.5 });
  }

  finishPlayerFrame(dt, gy, inWater) {
    const p = this.p;
    // belt and braces: if nothing is swinging, the swing clock reads zero
    if (p.state !== 'attack' && p.state !== 'spin') {
      p.attackT = 0; p.hitDone = false; p.spinHits = 0;
    }
    p.speed = Math.hypot(p.vx, p.vz);

    // alar recovery
    /* Spending is a matter of what you are doing, not how fast it is
       getting you there: a grade slows a sprint below the old speed
       test, which quietly refilled your Alar while you toiled up a
       mountainside. */
    const spending = p.state === 'climb' || p.state === 'glide' || p.state === 'swim'
      || p.sprinting;       // in the air too, or a run of hops is a free sprint
    const cap = this.alarCap;
    if (!spending) this.f.alar = Math.min(cap, this.f.alar + STAM_REGEN * dt);
    this.f.alar = clamp(this.f.alar, 0, cap);
    if (p.winded && this.f.alar >= Math.min(cap, SECOND_WIND)) p.winded = false;
    if (this.f.alar >= cap) p.ranOut = false;

    // animation params
    const was = p.phase;
    p.phase += dt * (p.state === 'climb' ? 0            // the climb turns it itself
      : p.state === 'swim' ? lerp(2.8, 5.6, clamp(p.speed / SWIM_SPEED, 0, 1))
      : p.speed > 0.4 ? strideRate(p.speed) : 0);
    p.wasState = p.state;
    p.riseV += (-p.rise * 42 - p.riseV * 9) * dt;
    p.rise += p.riseV * dt;
    if (Math.abs(p.rise) < 0.002 && Math.abs(p.riseV) < 0.01) p.rise = p.riseV = 0;
    // lean into a start, back against a stop, and over into a turn
    p.push = damp(p.push, clamp((p.speed - (p.wasSpeed || 0)) / Math.max(dt, 1e-3) / 60, -0.3, 0.2), 9, dt);
    p.wasSpeed = p.speed;
    p.lean = damp(p.lean, clamp((p.speed - 1) / SPRINT, 0, 1) * 0.24 + p.push, 9, dt);
    p.bank = damp(p.bank || 0, p.grounded ? clamp(p.turn, -0.6, 0.6) * clamp(p.speed / SPRINT, 0, 1) * 0.5 : 0, 7, dt);

    // a foot lands, or a swimmer's hand goes in, twice a turn
    const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
    const beat = Math.floor(p.phase / Math.PI), struck = beat !== Math.floor(was / Math.PI);
    if (struck && p.state === 'swim') {
      const hand = beat % 2 ? 0.24 : -0.24, going = clamp(p.speed / SWIM_SPEED, 0, 1);
      if (going > 0.35) {
        this.sea.splash(p.x + sy * 1.15 + cy * hand, p.z + cy * 1.15 - sy * hand, 0.13, p.vx, p.vz);
        this.sea.splash(p.x - sy * 0.75, p.z - cy * 0.75, 0.10, 0, 0, true);         // and the kick
        this.audio.sfx('step_water', { vol: 0.6 });
      } else this.sea.ripple(p.x, p.z, 0.35);
    } else if (struck && p.grounded && p.speed > 1.2 && p.state !== 'climb') {
      if (p.wade > 0.06) {
        /* The faster the foot, the more it throws, and steeply so, so that a
           sprint is plainly another thing from a walk. Judged by what his
           legs are doing: deep water slows him without making him gentle. */
        const pace = p.speed / (1 - 0.55 * clamp((p.wade - 0.2) / 0.9, 0, 1)) / SPRINT;
        const foot = beat % 2 ? 0.13 : -0.13, size = 0.02 + 0.65 * Math.pow(pace, 2.6);
        this.sea.splash(p.x + sy * 0.3 + cy * foot, p.z + cy * 0.3 - sy * foot, size, p.vx, p.vz);
        this.audio.sfx('step_water', { vol: 0.35 + pace * 1.1 });
      } else {
        const b = this.mode === 'delve' ? -1 : biomeAt(p.x, p.z, gy, 0);
        const white = b >= 0 && snowLies(p.x, p.z, gy, this.sky.lying.at(p.x, p.z));
        this.audio.sfx(!white && (b === BIOME.FIELD || b === BIOME.FOREST || b === BIOME.MARSH) ? 'step_grass' : 'step',
          { vol: Math.min(1, p.speed / RUN) * 0.7 });
        if (white) {
          const foot = beat % 2 ? 1 : -1;
          this.prints.press(p.x + sy * 0.3 + cy * foot * 0.12, p.z + cy * 0.3 - sy * foot * 0.12, p.yaw, foot);
        }
      }
    }
    if (this.sea) this.sea.setBody(p.x, p.z, p.yaw, p.state === 'swim' ? 1 : clamp(p.wade * 3, 0, 1), p.speed);
    p.headYaw = this.lockTarget
      ? clamp(angDiff(p.yaw, Math.atan2(this.lockTarget.x - p.x, this.lockTarget.z - p.z)), -0.8, 0.8)
      : damp(p.headYaw, 0, 4, dt);

    // afloat, he goes up and down with the swell
    this.player.position.set(p.x, p.y + p.rise + (p.state === 'swim' ? this.sea.swell(p.x, p.z, p.y - gy) : 0), p.z);
    this.player.rotation.y = p.yaw;
    if (p.state === 'climb') this.player.position.y = p.y + 0.1;

    // the land under each foot, relative to the land under the body
    const under = (fx, fz) => this.aboard ? 0 : this.footAt(p.x + fx * cy + fz * sy, p.z - fx * sy + fz * cy, p.y) - p.y;
    /* A foot is as long as a step is deep. Where the ground breaks under it,
       toe, heel and sole all have to clear the highest of it. */
    const lift = (fx, fz) => {
      const y = under(fx, fz), toe = under(fx, fz + 0.15), heel = under(fx, fz - 0.10), top = Math.max(y, toe, heel);
      return top - Math.min(y, toe, heel) > 0.09 ? Math.min(top, y + 0.3) : y;
    };
    const plant = p.grounded && !['swim', 'climb', 'glide', 'air', 'dodge'].includes(p.state);

    /* Which way he is going against the way he faces, for walking sideways
       round someone he is watching. */
    const vf = p.state === 'dodge' ? p.dodgeDir : p.speed > 0.3 ? [p.vx / p.speed, p.vz / p.speed] : [sy, cy];
    const near = 1 - Math.exp(-14 * dt);
    p.goF = lerp(p.goF ?? 1, vf[0] * sy + vf[1] * cy, near);
    p.goS = lerp(p.goS || 0, vf[0] * cy - vf[1] * sy, near);

    posePlayer(this.player, {
      fwd: p.goF, side: p.goS, vy: p.vy, draw: p.bowDraw,
      lift, plant, bank: p.bank, crouch: p.grounded ? p.land * 0.24 : 0,
      pitch: plant ? (lift(0, 0.25) - lift(0, -0.25)) / 0.5 : 0,
      t: this.time, dt, speed: p.speed, state: p.state, phase: p.phase,
      lean: p.lean, turn: p.turn, headYaw: p.headYaw, combo: p.combo,
      attackT: p.state === 'dodge' ? (p.dodgeK || 0) : p.attackT,
      drawn: p.state !== 'swim' && (p.drawn || p.state === 'attack' || p.state === 'charge' || p.state === 'spin'),
      weapon: p.aim > 0.5 || p.weapon === 'bow' ? 'bow' : 'sword',
      hasSword: this.f.weapon > 0, ground: p.grounded, near: this.roundHisCloak(),
    });
    if (this.recital) this.holdLute();

    if (this.f.hearts <= 1 && this.f.hearts > 0) {
      this._beep = (this._beep || 0) - dt;
      if (this._beep <= 0) { this._beep = 1.4; this.audio.sfx('low_health'); }
    }
  }

  /** The nearest place to (x, z) a person can stand: out of the water, clear
      of anything solid, and not on a face he would slide off. Where he
      already is counts however steep it is. */
  standingGround(x, z) {
    const spot = [0, 0], limX = WORLD.halfX - RIM, limZ = WORLD.halfZ - RIM;
    const clear = (px, pz) => {
      if (heightAt(px, pz) < WORLD.seaLevel - 0.3) return false;
      return this.pushOutOfSolids(px, pz, PLAYER_R, spot) && Math.hypot(spot[0] - px, spot[1] - pz) < 0.02;
    };
    let found = clear(x, z) ? [x, z] : null;
    for (let r = 2; !found && r < 2000; r += r < 60 ? 2 : 6) {
      const n = Math.max(8, Math.round(TAU * r / (r < 60 ? 2 : 6)));
      for (let i = 0; i < n && !found; i++) {
        const px = x + Math.cos(i / n * TAU) * r, pz = z + Math.sin(i / n * TAU) * r;
        if (Math.abs(px) > limX || Math.abs(pz) > limZ) continue;
        if (heightAt(px, pz) < WORLD.seaLevel - 0.3 || slopeAt(px, pz, 2).steep > 0.18) continue;
        if (clear(px, pz)) found = [px, pz];
      }
    }
    return found || [x, z];
  }

  /** Put him down somewhere else, with the land there to receive him. */
  setDownAt(x, z) {
    const p = this.p, far = Math.hypot(x - p.x, z - p.z) > 40;
    p.x = x; p.z = z; p.y = this.standAt(x, z) + 0.05;
    p.vx = p.vy = p.vz = 0; p.rise = p.riseV = 0;
    if (far) this.terrain.prime(x, z);
  }

  moveWithCollision(dt) {
    const p = this.p, at = this._pp || (this._pp = [0, 0]);
    const dx = p.vx * dt, dz = p.vz * dt, limX = WORLD.halfX - RIM, limZ = WORLD.halfZ - RIM;
    /* A swing needs room. The blade reaches a metre and a half and would go
       through the wall he is facing, so he gives ground as he starts one. */
    const swinging = p.state === 'attack' || p.state === 'spin' || p.state === 'charge';
    p.room = damp(p.room || PLAYER_R, swinging ? 1.3 : p.drawn ? 0.55 : PLAYER_R, swinging ? 12 : 6, dt);
    // short steps, or a sprint lands him on the far side of a fence
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.3));
    let x = p.x, z = p.z, drag = 0;
    for (let i = 0; i < n; i++) {
      at[0] = x + dx / n; at[1] = z + dz / n;
      const [ax, az] = at;
      let ok = this.pushOutOfSolids(ax, az, p.room, at, p.y);
      if (!ok) ok = this.pushOutOfSolids(ax, az, PLAYER_R, at, p.y);
      drag = this.drag;
      if (!ok) break;                       // no room there: he stays where he was
      /* People and animals take up room. Walking clean through a traveller
         is the one thing that most makes a road read as wallpaper. */
      const bx = at[0], bz = at[1];
      this.pushOutOfBodies(p, PLAYER_R, at, (who, mx, mz) => {
        const d = Math.hypot(mx, mz);
        if (d > 1e-4 && who.bulk && !who.box) this.jostle(who, -mx / d, -mz / d);
      });
      if ((at[0] !== bx || at[1] !== bz) && !this.pushOutOfSolids(at[0], at[1], PLAYER_R, at, p.y)) break;
      x = clamp(at[0], -limX, limX); z = clamp(at[1], -limZ, limZ);
    }
    p.brush = drag;
    /* Down off the Sheer onto somebody's roof: he slides off it, and is not
       put out in the street all at once. */
    const thrown = Math.hypot(x - p.x, z - p.z), most = Math.hypot(dx, dz) + 7 * dt + 0.08;
    if (!p.grounded && thrown > most && this.mode !== 'delve') {
      x = p.x + (x - p.x) * most / thrown; z = p.z + (z - p.z) * most / thrown;
      p.vy = Math.max(p.vy, -3);
    }
    /* Whatever stopped you took that much of your speed. Now that speed
       takes time to turn round, keeping it would glue you to the wall you
       ran into until you had braked. */
    if (dt > 0) {
      const gx = (x - p.x) / dt, gz = (z - p.z) / dt;
      if (Math.hypot(gx, gz) < Math.hypot(p.vx, p.vz) - 0.01) { p.vx = gx; p.vz = gz; }
    }
    p.x = x; p.z = z;
  }

  checkPerfectDodge() {
    for (const e of this.enemies) {
      if (!e.alive || !e.alert) continue;
      if (e.attackT > 0.1 && e.attackT < 0.72 && Math.hypot(e.x - this.p.x, e.z - this.p.z) < e.stats.reach + 2.2) {
        this.slowmoT = 1.3;
        this.p.invuln = 0.9;
        this.audio.sfx('parry');
        this.ui.flash('#fffbe8', 0.35);
        this.ui.toast('A CLEAN TURN');
        return;
      }
    }
  }

  /* ---------------- combat ---------------- */
  swingHit(weapon, mult = 1, all = false) {
    const p = this.p;
    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
    const reach = weapon.reach + 0.9;
    let any = false;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const dx = e.x - p.x, dz = e.z - p.z;
      const d = Math.hypot(dx, dz);
      // something fifteen metres long is hit where it is nearest
      const long = girthOf(e).length > 1;
      if (long ? gapTo(e, p.x, p.z) > reach : d > reach + e.radius) continue;
      if (!all) {
        const dot = (dx * fx + dz * fz) / (d || 1);
        if (dot < 0.25 && !(long && gapTo(e, p.x + fx * 1.4, p.z + fz * 1.4) < 0.6)) continue;
      }
      this.hurtEnemy(e, Math.round(weapon.dmg * mult * (p.combo === 2 ? 1.4 : 1)), fx, fz);
      any = true;
    }

    /* ...and whoever else happens to be standing there. A single swing
       takes the nearest one only — a spin takes everybody in reach. */
    const dmg = Math.round(weapon.dmg * mult * (p.combo === 2 ? 1.4 : 1));
    const struck = this._struck || (this._struck = []);
    struck.length = 0;
    let near = null, nd = Infinity;
    this.eachPerson((rec) => {
      if (!rec.person && !rec.beast) return;
      if (rec.hp <= 0) return;
      // up on a cart he is out of reach: it is the cart that takes the blow
      if (rec.rides && !rec.astride) return;
      const dx = rec.wx - p.x, dz = rec.wz - p.z;
      const d = Math.hypot(dx, dz);
      if (d > reach + rec.bulk) return;
      if (!all && (dx * fx + dz * fz) / (d || 1) < 0.25) return;
      if (all) struck.push(rec);
      else if (d < nd) { nd = d; near = rec; }
    });
    if (near) struck.push(near);
    for (const rec of struck) { this.hurtPerson(rec, rec.host, dmg, fx, fz); any = true; }

    // the swing also uncovers runes, and `strikeWorld` breaks what will break
    const sx = p.x + fx * reach * 0.7, sz = p.z + fz * reach * 0.7;
    const slash = makeSlash();
    /* The streak lies in the plane the blade went through: tipped over for
       the two cuts across him, on edge for the one that comes straight down. */
    slash.position.set(p.x, p.y + 1.0, p.z);
    slash.quaternion.setFromEuler(new THREE.Euler(0, p.yaw, all ? 0 : [0.5, 0.7, 1.45][p.combo], 'YXZ'))
      .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, -2.906)));
    slash.userData.size = 0.82 * mult;
    slash.scale.setScalar(slash.userData.size);
    this.scene.add(slash);
    this.effects.push({ kind: 'slash', obj: slash, t: 0, life: 0.18 });
    if (any) this.cam.shake = Math.max(this.cam.shake, 0.3);
    this.cutProps(sx, sz);
    this.strikeWorld(weapon.reach + 0.5, dmg, all);
  }

  cutProps(x, z) {
    for (const [id, node] of this.propNodes) {
      if (node.poi.kind !== POI.RUNE || this.f.runes[id]) continue;
      if (Math.hypot(node.poi.x - x, node.poi.z - z) > 2.2) continue;
      if (node.cover) this.revealRune(node);
    }
  }

  hurtEnemy(e, dmg, fx, fz, how = 'steel') {
    if (!e || !e.alive || !soundBlow(dmg + fx + fz)) return;
    const s = e.stats, hard = !!s.hard && how !== 'fire';
    dmg = Math.max(1, Math.round(dmg * (hard ? s.hard : how === 'fire' && s.burns || 1)));
    if (hard && !this._toldHard) { this._toldHard = 1; this.ui.toast('STEEL BARELY MARKS IT  ·  FIRE WILL'); }
    e.hurt = 1;
    e.hp -= dmg;
    e.hurtT = 0.25;
    e.alert = true;
    e.stagger = 0.3;
    e.vx += fx * 7; e.vz += fz * 7;
    this.audio.sfx(e.type === 'sentry' || hard ? 'hit_metal' : 'hit_flesh');
    this.ui.damageNumber(e.x, e.y + e.stats.height, e.z, dmg, this);
    const burst = makeBurst(e.type === 'sentry' ? 0xff9a4a : s.hard ? 0x8c8c90 : 0xff5a5a, 6);
    burst.position.set(e.x, e.y + e.stats.height * 0.6, e.z);
    this.scene.add(burst);
    this.effects.push({ kind: 'burst', obj: burst, t: 0, life: 0.5 });
    if (e.hp <= 0) this.killEnemy(e);
  }

  /* What comes off a body. Men carry coin and steel and whatever the
     Medica sold them; the things out of the Fae carry nothing you could
     spend, but a sympathist's binding stone is worth having. Tier
     scales it, so a third-tier mercenary is worth the fight. */
  dropLoot(e) {
    const s = e.stats, tier = e.tier || 0;
    const coinage = Money.coinageAt(e.x, e.z);
    const at = (k, o) => this.dropPickup(k, e.x + rnd(-0.9, 0.9), e.y + 1,
      e.z + rnd(-0.9, 0.9), k === 'talent' ? { coinage, ...o } : o);
    const human = e.type === 'bandit' || e.type === 'mercenary' || e.type === 'sympathist';
    const roll = Math.random();

    // coin: everything drops some, men drop more
    const purse = (human ? 2 : 1) * (1 + tier) * (s.talent || 0.4);
    const coins = Math.round(purse * (0.6 + Math.random() * 0.9));
    for (let i = 0; i < Math.min(4, coins); i++) {
      at('talent', { kind: Math.random() < 0.55 ? 0 : Math.random() < 0.7 ? 1 : 2 });
    }

    if (human) {
      // the blade he was swinging at you
      const bladeTier = e.type === 'mercenary' ? 2 + (tier > 1 ? 1 : 0)
        : e.type === 'sympathist' ? 1 : 1 + (tier > 1 ? 1 : 0);
      if (roll < 0.14 + tier * 0.07) at('blade', { tier: Math.min(3, bladeTier) });
      // and what he was carrying for his own wounds
      if (Math.random() < 0.2) at('draught', { strong: false });
      if (Math.random() < 0.07 + tier * 0.03) at('draught', { strong: true });
      if (Math.random() < 0.22) at('chestLoot');          // arrows, bombs, coin
    } else {
      // things out of the Fae leave stranger salvage
      if (Math.random() < 0.12) at('draught', { strong: Math.random() < 0.4 });
    }
    if (e.type === 'sympathist' && Math.random() < 0.45) at('seed');
    if (s.boss) {
      at('orb');
      for (let i = 0; i < 3; i++) at('talent', { kind: 3 });
      at('blade', { tier: 3 });
      at('draught', { strong: true });
    }
    if (Math.random() < 0.3) at('heart');
  }

  killEnemy(e) {
    e.alive = false;
    /* A patch that has been fought clear stays clear for a while. Without
       this the cell only checks for living enemies, so killing a wanderer
       frees its cell to repopulate on the next tick — which is what made
       them feel endless. */
    if (e.cellKey) {
      this.f.cleared = this.f.cleared || {};
      this.f.cleared[e.cellKey] = this.f.playtime;
    }
    e.dieT = 0;
    this.audio.sfx('enemy_die');
    const smoke = makeSmoke();
    smoke.position.set(e.x, e.y + e.stats.height * 0.4, e.z);
    this.scene.add(smoke);
    this.effects.push({ kind: 'smoke', obj: smoke, t: 0, life: 0.9 });
    if (this.lockTarget === e) this.lockTarget = null;

    this.dropLoot(e);
    if (e.campId) {
      const camp = this.enemies.filter(x => x.campId === e.campId && x.alive);
      if (!camp.length) {
        this.f.camps[e.campId] = 1;
        const where = this.pois.find(q => q.id === e.campId);
        this.ui.toast((where && where.title ? where.title.toUpperCase() : 'THE CAMP') + ' IS QUIET');
        this.audio.sfx('discover');
        const node = this.propNodes.get(e.campId);
        if (node) this.dropPickup('chestLoot', node.poi.x, node.poi.y + 1.2, node.poi.z + 2.5);
      }
    }
    if (this.delveGuard === e) {
      this.delveGuard = null;
      this.completeDelvePuzzle();
    }
    this.clearAway(e.obj, e.scene);
    this.enemies = this.enemies.filter(x => x !== e);
  }

  /** Take something out of the world for good, and off the graphics card.
      A walk of three kilometres used to leave two hundred megabytes behind,
      in the shapes and bones of everyone met on the way. */
  clearAway(obj, scene = this.scene) {
    scene.remove(obj);
    letGo(obj);
  }

  /** Towns are kept built, so they only leave the scene. */
  clearProp(node) {
    if (this.towns.has(node.poi.id)) this.scene.remove(node.obj);
    else this.clearAway(node.obj);
  }

  damagePlayer(amount, sx, sz, unavoidable) {
    const p = this.p;
    if ((p.invuln > 0 && !unavoidable) || !soundBlow(amount)) return;
    if (!unavoidable) amount = this.throughCoat(amount);       // no coat helps with a fall
    this.f.hearts = Math.max(0, this.f.hearts - amount / 4);
    p.invuln = 1.0;
    p.hurtT = 0.4;
    const a = Math.atan2(p.x - sx, p.z - sz);
    p.vx = Math.sin(a) * 7; p.vz = Math.cos(a) * 7; p.vy = 3.4;
    this.audio.sfx('hurt');
    this.cam.shake = 0.7;
    this.ui.flash('#c8182e', 0.5);
    if (this.f.hearts <= 0) this.die();
  }

  /** What your Alar is actually capped at. Dying costs you your name,
      and a man without his name does not hold two things at once as
      well as he used to. */
  get alarCap() {
    return this.f.maxAlar * (this.f.nameLost ? 0.55 : 1);
  }

  die() {
    this.state = 'dead';
    this.audio.sfx('die');
    this.audio.setMood('night');
    this.f.deaths++;
    this.f.nameLost = 1;
    // written down at once, or a reload is the cheap way to keep your name
    this.save(true);
    this.ui.showGameOver(this);
  }

  reviveAtLastSafe() {
    this.f.hearts = this.f.maxHearts;
    this.f.alar = this.alarCap;
    this.cancelSwing(); this.aboard = null;
    this.p.dodgeT = 0; this.p.state = 'idle'; this.p.aim = 0; this.p.bowDraw = 0;
    const pos = this.f.pos || [START.x, START.z];
    this.p.x = pos[0]; this.p.z = pos[1];
    this.p.y = heightAt(this.p.x, this.p.z) + 0.3;
    this.p.vx = this.p.vy = this.p.vz = 0;
    this.p.hurtT = 0; this.p.invuln = 1.5;
    this.lockTarget = null;
    if (this.mode === 'delve') this.exitDelve(true);
    this.terrain.prime(this.p.x, this.p.z);
    this.state = 'play';
    this.ui.hideMenus();
  }

  shootArrow(power) {
    if (this.f.arrows <= 0) { this.audio.sfx('error'); return; }
    this.f.arrows--;
    const p = this.p;
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    const obj = makeArrow();
    const origin = new THREE.Vector3(p.x, p.y + 1.35, p.z).add(dir.clone().multiplyScalar(0.8));
    obj.position.copy(origin);
    obj.lookAt(origin.clone().add(dir));
    (this.mode === 'delve' ? this.delveScene : this.scene).add(obj);
    this.projectiles.push({
      kind: 'arrow', obj, from: 'player',
      v: dir.multiplyScalar(42 + power * 28), t: 0, life: 6,
      dmg: Math.round(6 + power * 10), scene: this.mode === 'delve' ? this.delveScene : this.scene,
    });
    this.audio.sfx('bow_shoot');
    this.cam.shake = 0.18;
  }

  throwBomb() {
    this.f.bombs--;
    const p = this.p;
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    const obj = makeBomb(true);
    obj.position.set(p.x + dir.x * 1.1, p.y + 1.3, p.z + dir.z * 1.1);
    const scene = this.mode === 'delve' ? this.delveScene : this.scene;
    scene.add(obj);
    this.projectiles.push({
      kind: 'bomb', obj, from: 'player', scene,
      v: new THREE.Vector3(dir.x * 13, 6 + dir.y * 12, dir.z * 13),
      t: 0, life: 3.2, fuse: 2.6, dmg: BOMB_DMG,
    });
    this.audio.sfx('bomb_place');
  }

  /** `struck` is the enemy it burst against, who gets all of it. */
  explode(x, y, z, struck = null, radius = 5, dmg = BOMB_DMG) {
    const scene = this.mode === 'delve' ? this.delveScene : this.scene;
    const burst = makeBurst(0xffc46a, 18);
    burst.position.set(x, y, z);
    burst.scale.setScalar(2.2);
    scene.add(burst);
    this.effects.push({ kind: 'burst', obj: burst, t: 0, life: 0.7, scene });
    const smoke = makeSmoke();
    smoke.position.set(x, y, z);
    smoke.scale.setScalar(2.4);
    scene.add(smoke);
    this.effects.push({ kind: 'smoke', obj: smoke, t: 0, life: 1.4, scene });
    const light = new THREE.PointLight(0xffa040, 10, 30, 1.6);
    light.position.set(x, y + 1, z);
    scene.add(light);
    this.effects.push({ kind: 'flashlight', obj: light, t: 0, life: 0.35, scene });
    this.audio.sfx('bomb');
    this.cam.shake = 1.0;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const d = Math.hypot(e.x - x, e.z - z);
      const share = e === struck ? 1 : 1 - d / radius;
      if (share > 0) this.hurtEnemy(e, Math.max(1, Math.round(dmg * share)), (e.x - x) / (d || 1), (e.z - z) / (d || 1), 'fire');
    }
    const pd = Math.hypot(this.p.x - x, this.p.z - z);
    if (pd < radius * 0.8) this.damagePlayer(4, x, z);
    this.blast(x, y, z, radius);
    // cracked delve wall
    if (this.mode === 'delve' && this.delveRoom) {
      const w = this.delveRoom.userData.pieces.crackedWall;
      if (w && w.visible && Math.hypot(x - w.position.x, z - w.position.z) < radius + 2) {
        w.visible = false;
        this.audio.sfx('discover');
        this.completeDelvePuzzle();
      }
    }
    for (const [id, node] of this.propNodes) {
      if (node.poi.kind === POI.RUNE && !this.f.runes[id] && node.cover
        && Math.hypot(node.poi.x - x, node.poi.z - z) < radius) this.revealRune(node);
    }
  }

  /* ============================================================
     Enemies
     ============================================================ */
  spawnEnemiesNearby() {
    if (this.mode === 'delve') return;
    const px = this.p.x, pz = this.p.z;
    const night = this.sky.isNight;
    if (this._sentFor.length) return;        // the last lot is still arriving

    // camps
    for (const [id, node] of this.propNodes) {
      if (node.poi.kind !== POI.CAMP) continue;
      if (this.f.camps[id]) continue;
      if (this.enemies.some(e => e.campId === id)) continue;
      if (Math.hypot(node.poi.x - px, node.poi.z - pz) > 170) continue;
      const n = node.poi.size;
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU + hash2(i, n, 5) * 1.2;
        const r = 3 + hash2(i, n, 7) * 5;
        const roll = hash2(Math.round(node.poi.x) + i, Math.round(node.poi.z), 13);
        let type = 'bandit';
        if (roll > 0.88) type = 'mercenary';
        else if (night && roll < 0.25) type = 'husk';
        const tier = Math.min(3, Math.floor(hash2(i, Math.round(node.poi.x), 17) * 3));
        this.sendFor(type, node.poi.x + Math.cos(a) * r, node.poi.z + Math.sin(a) * r, { tier, campId: id, home: [node.poi.x, node.poi.z] });
      }
      // the biggest fires, high up, bring a draccus down to put them out
      if (node.poi.size >= 4 && node.poi.y > 110) {
        this.sendFor('draccus', node.poi.x + 6, node.poi.z + 6, { campId: id, home: [node.poi.x, node.poi.z] });
      }
    }

    // wanderers, deterministic per cell so the world feels inhabited
    const CELL = 170;
    const c0x = Math.round(px / CELL), c0z = Math.round(pz / CELL);
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++) {
        const cx = c0x + i, cz = c0z + j;
        const key = 'w' + cx + ':' + cz;
        if (this.enemies.some(e => e.cellKey === key)) continue;
        // cleared ground refills slowly: a full in-game day, not instantly
        const clearedAt = this.f.cleared && this.f.cleared[key];
        if (clearedAt !== undefined && this.f.playtime - clearedAt < this.sky.dayLength) continue;
        const roll = hash2(cx, cz, night ? 91 : 89);
        if (roll > 0.62) continue;
        const x = cx * CELL + (hash2(cx, cz, 31) - 0.5) * CELL * 0.7;
        const z = cz * CELL + (hash2(cx, cz, 37) - 0.5) * CELL * 0.7;
        if (Math.hypot(x - px, z - pz) > 150) continue;
        const h = heightAt(x, z);
        if (h < 1.5) continue;
        // nothing hunts in Newarre, which is the entire point of Newarre
        if (SAFE_TOWNS.some(t => townEdge(t, x, z) < 90)) continue;
        // and nobody robs a street full of sympathists
        if (QUIET_TOWNS.some(t => townEdge(t, x, z) < 14)) continue;
        const b = biomeAt(x, z, h, 0);
        let type;
        if (night) type = roll < 0.22 ? 'husk' : roll < 0.4 ? 'nightwing' : roll < 0.5 ? 'sympathist' : 'bandit';
        else if (b === BIOME.MARSH || b === BIOME.OCEAN) type = 'creeper';
        else if (h > 140) type = 'scrael';
        else type = roll < 0.18 ? 'creeper' : roll < 0.3 ? 'nightwing' : roll < 0.42 ? 'scrael' : 'bandit';
        const count = type === 'nightwing' || type === 'scrael' ? 3 : 1 + Math.floor(hash2(cx, cz, 43) * 2);
        for (let k = 0; k < count; k++) {
          this.sendFor(type, x + rnd(-6, 6), z + rnd(-6, 6), {
            tier: Math.floor(hash2(cx + k, cz, 47) * 3), cellKey: key, home: [x, z],
          });
        }
      }
    }

    // retire anything far away
    for (const e of [...this.enemies]) {
      if (Math.hypot(e.x - px, e.z - pz) > 230) {
        this.clearAway(e.obj, e.scene);
        this.enemies = this.enemies.filter(x => x !== e);
        if (this.lockTarget === e) this.lockTarget = null;
      }
    }
  }

  /** A body takes a few milliseconds to build and a camp is six of them, so
      they are built one to a frame, out where nobody can count. */
  sendFor(...who) { this._sentFor.push(who); }

  spawnEnemy(type, x, z, opts = {}) {
    const stats = ENEMY_STATS[type];
    if (!stats) return null;
    // a hard cap keeps the draw-call budget (and the frame) honest
    if (!opts.scene && this.enemies.length >= 14) return null;
    const build = ENEMY_BUILDERS[type];
    const tier = opts.tier || 0;
    const obj = build(tier);
    addOutline(obj, 0.026);
    obj.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = true;
      // a skinned body already builds its own material; everything else is
      // shared from a cache and has to be cloned so the hit flash stays local
      if (o.material && o.material.isMeshToonMaterial && !o.isSkinnedMesh) {
        o.material = o.material.clone();
      }
    });
    const scene = opts.scene || this.scene;
    scene.add(obj);
    const y = opts.y != null ? opts.y : (scene === this.delveScene ? 0 : heightAt(x, z));
    const tierScale = 1 + tier * 0.12;
    const e = {
      type, obj, stats, tier, scene,
      x, y, z, vx: 0, vz: 0, vy: 0, yaw: Math.random() * TAU,
      hp: Math.round(stats.hp * tierScale), maxHp: Math.round(stats.hp * tierScale),
      dmg: Math.round(stats.dmg * tierScale),
      alive: true, alert: false, alertT: 0, attackT: 0, cooldown: rnd(0.5, 2),
      phase: Math.random() * TAU, hurtT: 0, stagger: 0, squash: 0, hop: 0,
      radius: 0.5 + stats.height * 0.2, campId: opts.campId, cellKey: opts.cellKey,
      home: opts.home || [x, z], wander: rnd(0, TAU), wanderT: 0, sleep: false,
    };
    obj.scale.setScalar(tierScale * (stats.scale || 1));
    const at = [x, z];
    // not in the campfire, nor in a crack he would never get out of
    const room = this.pushOutOfSolids(x, z, girthOf(e)[0][1], at) || scene === this.delveScene;
    [e.x, e.z] = room ? at : this.standingGround(x, z);
    this.enemies.push(e);
    return e;
  }

  /* Say what it will actually do to you, in blows. Damage lands as
     `hearts -= amount / 4`, so the arithmetic is the player's to make
     and this just makes it out loud. */
  warnOfBoss(e) {
    const perBlow = this.throughCoat(e.dmg) / 4;
    const blows = Math.max(1, Math.ceil(this.f.hearts / perBlow));
    const WORD = ['', 'ONE BLOW', 'TWO BLOWS', 'THREE BLOWS', 'FOUR BLOWS'];
    const count = WORD[blows] || blows + ' BLOWS';
    this.audio.sfx('error');
    this.ui.flash('#e8465a', 0.35);
    this.ui.bigTitle('A DRACCUS',
      blows <= 2 ? count + ' AND YOU ARE DEAD' : count + ' IN YOU');
    if (blows <= 2) {
      this.ui.toast(this.f.maxHearts < 6
        ? 'THE IRON WHEEL SELLS HEARTS  ·  ALAR OR COIN'
        : 'IT EATS TREES  ·  LET IT BE');
    } else this.ui.toast('IT EATS TREES  ·  LET IT BE');
  }

  /** In a fight with him, not merely looking up as he goes over. The music
      and the camera both ask. */
  contends(e) {
    const p = this.p;
    return e.alive && e.alert && (p.grounded || p.hurtT > 0 || p.y - e.y < e.stats.height + 1.5);
  }

  updateEnemies(dt) {
    const p = this.p;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      e.hurtT = Math.max(0, e.hurtT - dt);
      e.stagger = Math.max(0, e.stagger - dt);
      e.cooldown -= dt;
      const dx = p.x - e.x, dz = p.z - e.z;
      const dist = Math.hypot(dx, dz);
      const toPlayer = Math.atan2(dx, dz);
      const s = e.stats;
      /* How far off he is with his height counted, less what a jump or a
         slope accounts for. In plan alone, a man on the ground saw and
         struck a glider thirty metres over his head. */
      const off = Math.hypot(dist, Math.max(0, Math.abs(p.y - e.y) - s.height - 1));

      /* A boss is the one thing that can kill you from full health, and
         nothing in the world said so. Scaling its damage to how many
         hearts you have would quietly undo the reward for having
         earned them, so it says the true number instead and leaves the
         decision where it belongs. */
      if (s.boss && !e.warned && dist < 120) {
        e.warned = 1;
        this.warnOfBoss(e);
      }

      // notice
      const sight = s.shy && !e.hurt ? s.shy : s.sight;
      if (!e.alert && off < sight && p.state !== 'swim') {
        const facing = Math.abs(angDiff(e.yaw, toPlayer)) < 1.5;
        if (facing || off < sight * 0.4) {
          e.alert = true;
          e.alertT = 0;
        }
      } else if (e.alert && off > sight * 1.7) {
        e.alert = false;
      }

      // one sample for this mover this frame; the branches below read it
      const sl = (s.fly || e.scene === this.delveScene) ? null : slopeAt(e.x, e.z, 1.2);

      let speed = 0;
      if (e.stagger > 0) {
        e.vx = damp(e.vx, 0, 6, dt); e.vz = damp(e.vz, 0, 6, dt);
      } else if (e.alert) {
        e.alertT += dt;
        // a man can step out of a breath, if it cannot turn its head as fast as he runs
        e.yaw += angDiff(e.yaw, toPlayer) * Math.min(1, dt * (e.breathing && e.attackT > 0.35 ? 0.9 : 6));
        if (e.attackT > 0) {
          e.attackT += dt / (s.windup + 0.45);
          if (e.breathing) {
            e.vx = damp(e.vx, 0, 6, dt); e.vz = damp(e.vz, 0, 6, dt);
            if (e.attackT > 0.5 && e.attackT < 0.9) this.breatheFire(e, dt);
          } else if (!e.hitDone && e.attackT > 0.62) {
            e.hitDone = true;
            if (s.ranged) this.enemyShoot(e);
            else if (off < s.reach + 1.0) this.damagePlayer(e.dmg, e.x, e.z);
          }
          if (e.attackT >= 1) { e.attackT = 0; e.hitDone = false; e.breathing = false; e.cooldown = rnd(0.6, 1.5) / (1 + e.tier * 0.2); }
        } else if (off < (s.ranged ? s.reach : s.breath || s.reach + 0.4) && e.cooldown <= 0) {
          e.attackT = 0.001;
          e.hitDone = false;
          e.breathing = !!s.breath && (off > s.reach + 0.4 || Math.random() < 0.3);
          if (s.ranged) this.audio.sfx(e.type === 'sentry' ? 'sentry_charge' : 'swing', { vol: 0.5 });
        } else if (dist > (s.ranged ? s.reach * 0.65 : s.reach - 0.3)) {
          speed = s.speed * (e.type === 'nightwing' ? (1 + Math.sin(this.time * 4 + e.phase) * 0.3) : 1);
          const ax = Math.sin(toPlayer), az = Math.cos(toPlayer);
          speed *= gradeMul(sl, ax, az);
          e.vx = damp(e.vx, ax * speed, 5, dt);
          e.vz = damp(e.vz, az * speed, 5, dt);
        } else {
          // strafe when in range but cooling down
          const sidewaysA = toPlayer + Math.PI / 2 * (e.phase > 3 ? 1 : -1);
          const ax = Math.sin(sidewaysA), az = Math.cos(sidewaysA);
          const v = s.speed * 0.4 * gradeMul(sl, ax, az);
          e.vx = damp(e.vx, ax * v, 4, dt);
          e.vz = damp(e.vz, az * v, 4, dt);
        }
      } else {
        // idle wander around home
        e.wanderT -= dt;
        if (e.wanderT <= 0) { e.wanderT = rnd(2, 5); e.wander = Math.random() * TAU; e.resting = Math.random() < 0.45; }
        const hx = e.home[0] - e.x, hz = e.home[1] - e.z;
        const hd = Math.hypot(hx, hz);
        const a = hd > 18 ? Math.atan2(hx, hz) : e.wander;
        const ax = Math.sin(a), az = Math.cos(a);
        const target = (e.resting && hd < 18 ? 0 : s.speed * 0.3) * gradeMul(sl, ax, az);
        e.vx = damp(e.vx, ax * target, 3, dt);
        e.vz = damp(e.vz, az * target, 3, dt);
        if (target > 0) e.yaw += angDiff(e.yaw, a) * Math.min(1, dt * 3);
      }

      const to = this._to || (this._to = [0, 0]);
      to[0] = e.x + e.vx * dt; to[1] = e.z + e.vz * dt;
      this.settleEnemy(e, to);
      e.x = to[0]; e.z = to[1];
      const gy = this.standAt(e.x, e.z, e.y);
      if (s.fly) {
        e.y = damp(e.y, gy + (e.type === 'nightwing' ? 2.2 + Math.sin(this.time * 2 + e.phase) * 0.7 : 1.1), 4, dt);
      } else {
        /* Same ground snapping as the player: without it anything
           running downhill hops, because the land falls away faster
           than gravity pulls it down over a single frame. */
        const wasDown = e.grounded !== false;
        e.vy -= GRAVITY * dt;
        e.y += e.vy * dt;
        const snap = 0.3 + Math.hypot(e.vx, e.vz) * dt * 2.4;
        if (wasDown && e.vy <= 0 && e.y > gy && e.y - gy <= snap) { e.y = gy; e.vy = 0; }
        if (e.y <= gy) { e.y = gy; e.vy = 0; e.grounded = true; } else e.grounded = false;
      }
      if (e.type === 'creeper') {
        /* 0.66 s in the air is what gravity gives a hop this high; only the
           wait on the ground changes with pace. Its own clock: `phase` runs
           with speed, and hopped it eight times a second. */
        const AIR = 0.66, wait = lerp(0.8, 0.3, Math.min(1, Math.hypot(e.vx, e.vz) / s.speed));
        e.beat = (e.beat ?? Math.random() * 2) + dt / (e.beat % 2 < 1 ? AIR : wait);
        const k = e.beat % 1, up = e.beat % 2 < 1;
        e.hop = up ? 4 * k * (1 - k) * 0.55 : 0;
        // long on the way up and down, flat where it lands
        e.squash = up ? -0.25 * Math.abs(Math.sin(k * TAU)) : 0.5 * Math.sin(k * Math.PI);
      }

      const sp = Math.hypot(e.vx, e.vz);
      e.phase += dt * (3 + sp * 1.6);
      e.obj.position.set(e.x, e.y + (e.hop || 0), e.z);
      e.obj.rotation.y = e.yaw;
      poseEnemy(e.obj, {
        t: this.time, dt, speed: sp, phase: e.phase, alert: e.alert,
        // which way he is going against the way he faces: circling is not walking
        fwd: sp > 0.2 ? (e.vx * Math.sin(e.yaw) + e.vz * Math.cos(e.yaw)) / sp : 1,
        side: sp > 0.2 ? (e.vx * Math.cos(e.yaw) - e.vz * Math.sin(e.yaw)) / sp : 0,
        attack: e.attackT, breathing: e.breathing, squash: e.squash, hop: 0, yaw: 0, hurt: e.hurtT,
      });

      // hit flash
      if (e.hurtT > 0) {
        const on = Math.floor(this.time * 30) % 2 === 0;
        e.obj.traverse(o => { if (o.isMesh && o.material && o.material.emissive) o.material.emissive.setHex(on ? 0x992222 : 0x000000); });
        e._flashed = true;
      } else if (e._flashed) {
        e._flashed = false;
        e.obj.traverse(o => { if (o.isMesh && o.material && o.material.emissive) o.material.emissive.setHex(0x000000); });
      }
    }
  }

  /** Walls stop them, and so do you and each other. A long body is kept out
      of things all along its length. */
  settleEnemy(e, to) {
    const hide = girthOf(e);
    if (hide.length === 1) { this.settleStep(e, e.x, e.z, hide[0][1], to); return; }
    const s = Math.sin(e.yaw), c = Math.cos(e.yaw), q = [0, 0];
    for (const [a, r] of hide) {
      q[0] = to[0] + s * a; q[1] = to[1] + c * a;
      const x = q[0], z = q[1];
      this.settleStep(e, x, z, r, q);
      to[0] += q[0] - x; to[1] += q[1] - z;
    }
  }

  /** A gout of blue fire out of the mouth, a few pieces a frame. */
  breatheFire(e, dt) {
    e.gout = (e.gout || 0) + dt * 60;
    const s = Math.sin(e.yaw), c = Math.cos(e.yaw), k = e.obj.scale.x, p = this.p;
    const x = e.x + s * 2.5 * k, z = e.z + c * 2.5 * k, y = e.y + 1.2 * k;
    const drop = clamp((p.y + 0.9 - y) / Math.max(3, Math.hypot(p.x - x, p.z - z)), -0.5, 0.5);
    let lamp = !e.hitDone;                    // one light to a breath: more bleach the ground
    if (lamp) { e.hitDone = true; this.audio.sfx('bomb', { vol: 0.5 }); }
    for (; e.gout >= 1; e.gout--) {
      const obj = makeFlame(), a = e.yaw + rnd(-0.14, 0.14), v = rnd(11, 15);
      obj.position.set(x, y, z);
      if (lamp) { lamp = false; obj.add(new THREE.PointLight(0x5a9cff, 0.9, 11, 1.6)); }   // before it joins the scene
      e.scene.add(obj);
      this.projectiles.push({ kind: 'fire', obj, from: 'enemy', scene: e.scene, t: 0, life: rnd(0.55, 0.72),
        v: new THREE.Vector3(Math.sin(a) * v, (drop + rnd(-0.08, 0.10)) * v, Math.cos(a) * v), dmg: Math.round(e.dmg * 0.6) });
    }
  }

  enemyShoot(e) {
    const p = this.p;
    const scene = e.scene;
    const from = new THREE.Vector3(e.x, e.y + e.stats.height * 0.75, e.z);
    const to = new THREE.Vector3(p.x, p.y + 1.1, p.z);
    const dir = to.sub(from).normalize();
    if (e.type === 'sentry') {
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1, 6),
        new THREE.MeshBasicMaterial({ color: 0xff6a3a }));
      beam.position.copy(from);
      scene.add(beam);
      this.projectiles.push({ kind: 'beam', obj: beam, from: 'enemy', scene, v: dir.multiplyScalar(60), t: 0, life: 1.6, dmg: e.dmg });
      this.audio.sfx('sentry_fire');
    } else {
      const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 1),
        new THREE.MeshBasicMaterial({ color: e.tier % 4 === 1 ? 0x6fc8ff : 0xff8a3a }));
      orb.position.copy(from);
      orb.add(new THREE.PointLight(0xff9a50, 2, 12, 1.6));   // before it joins the scene
      scene.add(orb);
      this.projectiles.push({ kind: 'magic', obj: orb, from: 'enemy', scene, v: dir.multiplyScalar(18), t: 0, life: 3.4, dmg: e.dmg });
      this.audio.sfx('bow_shoot', { vol: 0.5 });
    }
  }

  /* ---------------- projectiles ---------------- */

  /** Does it meet a wall in this frame? A bomb comes back off one, and
      everything else is spent on it. */
  wallAhead(pr, dt) {
    const o = pr.obj.position, l = pr.v.length() * dt;
    if (l < 1e-5) return false;
    const v = pr.v.clone().normalize(), far = l + 0.3;
    let met = false;
    if (pr.scene === this.delveScene) {
      const x = o.x + v.x * far, z = o.z + v.z * far, u = this.delveRoom && this.delveRoom.userData;
      if (u && u.own) met = !!u.hull && u.hull.cast(o, v, far) < far || u.bars.some(b => b.mesh && nearestOn(b, x, z).d < 0.1 && o.y > b.lo && o.y < b.hi);
      else met = Math.max(Math.abs(x), Math.abs(z)) > ROOM.half || o.y + v.y * far > ROOM.high
        || !!u && u.bars.some(b => b.mesh.visible && Math.abs(x - b.x) < b.hw && Math.abs(z - b.z) < b.hd + 0.1 && o.y < b.hi);
    } else for (const node of this.propNodes.values()) {
      if (node.obj.visible && node.hull && node.hull.cast(o, v, far) < far) { met = true; break; }
    }
    if (!met || pr.kind !== 'bomb') return met;
    pr.v.x *= -0.3; pr.v.z *= -0.3;
    return false;
  }

  updateProjectiles(dt) {
    const p = this.p;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.t += dt;
      if (pr.kind !== 'beam' && pr.kind !== 'fire') pr.v.y -= (pr.kind === 'bomb' ? GRAVITY : GRAVITY * 0.35) * dt;
      const wall = this.wallAhead(pr, dt);
      pr.obj.position.addScaledVector(pr.v, dt);
      if (pr.kind === 'arrow') pr.obj.lookAt(pr.obj.position.clone().add(pr.v));
      if (pr.kind === 'fire') {
        const k = pr.t / pr.life;
        const fat = (0.5 + k * 2.4) * pr.obj.userData.fat;
        pr.v.y += 2.5 * dt;                    // it is flame, so it lifts
        pr.obj.scale.set(fat, fat, fat * lerp(3.2, 1.5, k));
        pr.obj.lookAt(pr.obj.position.x + pr.v.x, pr.obj.position.y + pr.v.y, pr.obj.position.z + pr.v.z);
        pr.obj.material.opacity = 0.6 * (1 - k * k);
      }
      if (pr.kind === 'beam') {
        pr.obj.scale.set(1, 3.4, 1);
        pr.obj.lookAt(pr.obj.position.clone().add(pr.v));
        pr.obj.rotateX(Math.PI / 2);
      }
      if (pr.kind === 'bomb') {
        pr.obj.rotation.x += dt * 3; pr.obj.rotation.z += dt * 2;
        const flash = Math.sin(pr.t * (6 + pr.t * 6)) > 0;
        for (const s of pr.obj.userData.seams) s.material.color.setHex(flash ? 0xffffff : 0x6fe8ff);
      }

      const pos = pr.obj.position;
      const gy = this.standAt(pos.x, pos.z);
      let dead = pr.t > pr.life || wall;
      if (pr.kind === 'arrow' && pr.from === 'player' && (wall || this.mode === 'delve') && this.shotBreaks(pos, pr.v)) dead = true;

      if (pr.kind === 'bomb') {
        if (pos.y <= gy + 0.3) {
          pos.y = gy + 0.3;
          pr.v.set(pr.v.x * 0.4, Math.abs(pr.v.y) * 0.25, pr.v.z * 0.4);
        }
        if (pr.t > pr.fuse) {
          this.explode(pos.x, pos.y, pos.z);
          dead = true;
        }
      } else if (pos.y <= gy) {
        dead = true;
      }

      if (!dead && pr.from === 'player' && this.mode !== 'delve') {
        // an arrow does not ask who it is pointed at
        let shot = null, sd = Infinity;
        this.eachPerson((rec) => {
          if ((!rec.person && !rec.beast) || rec.hp <= 0) return;
          const gh = heightAt(rec.wx, rec.wz);
          const d = Math.hypot(pos.x - rec.wx, pos.z - rec.wz);
          if (d > rec.bulk + 0.6 || pos.y < gh || pos.y > gh + 2.1) return;
          if (d < sd) { sd = d; shot = rec; }
        });
        if (shot) {
          this.hurtPerson(shot, shot.host, Math.round(pr.dmg), pr.v.x * 0.1, pr.v.z * 0.1);
          if (pr.kind === 'bomb') this.explode(pos.x, pos.y, pos.z);
          else this.audio.sfx('arrow_hit');
          dead = true;
        }
      }

      if (!dead && pr.from === 'player') {
        for (const e of this.enemies) {
          if (!e.alive) continue;
          if (pr.kind === 'bomb') {
            /* It bursts on whatever it touches. Measured as a post rather
               than a ball round the chest, or one rolling along the ground
               goes under anything tall. */
            if ((girthOf(e).length > 1 ? gapTo(e, pos.x, pos.z) > 0.3 : Math.hypot(pos.x - e.x, pos.z - e.z) > e.radius + 0.3)
              || pos.y < e.y - 0.3 || pos.y > e.y + e.stats.height + 0.3) continue;
            this.explode(pos.x, pos.y, pos.z, e);
            dead = true;
            break;
          }
          if (girthOf(e).length > 1 ? gapTo(e, pos.x, pos.z) > 0.2 || pos.y > e.y + e.stats.height
            : pos.distanceTo(new THREE.Vector3(e.x, e.y + e.stats.height * 0.6, e.z)) > e.radius + 0.5) continue;
          const head = pos.y > e.y + e.stats.height * 0.78;
          this.hurtEnemy(e, Math.round(pr.dmg * (head ? 2.4 : 1)), pr.v.x * 0.1, pr.v.z * 0.1);
          if (head) this.ui.toast('HEADSHOT');
          this.audio.sfx('arrow_hit');
          dead = true;
          break;
        }
      } else if (!dead && pr.from === 'enemy') {
        if (pos.distanceTo(new THREE.Vector3(p.x, p.y + 1.0, p.z)) < 0.9) {
          this.damagePlayer(pr.dmg, pos.x, pos.z);
          dead = true;
        }
      }
      if (dead) { this.clearAway(pr.obj, pr.scene); this.projectiles.splice(i, 1); }
    }
  }

  updateEffects(dt) {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.t += dt;
      const k = e.t / e.life;
      if (e.kind === 'slash') {
        e.obj.scale.setScalar(e.obj.userData.size * (1 + k * 0.18));
        e.obj.material.opacity = 0.9 * (1 - k);
      } else if (e.kind === 'burst') {
        for (const c of e.obj.children) {
          c.position.addScaledVector(c.userData.v, dt);
          c.userData.v.y -= 14 * dt;
          c.rotation.x += dt * 9; c.rotation.y += dt * 7;
          c.material.opacity = 1 - k;
        }
      } else if (e.kind === 'smoke') {
        for (const c of e.obj.children) {
          c.position.addScaledVector(c.userData.v, dt);
          c.userData.v.multiplyScalar(1 - dt * 2);
          c.scale.setScalar(1 + k * 1.6);
          c.material.opacity = 0.6 * (1 - k);
        }
      } else if (e.kind === 'flashlight') {
        e.obj.intensity = 10 * (1 - k);
      }
      if (e.t >= e.life) {
        this.clearAway(e.obj, e.scene);
        this.effects.splice(i, 1);
      }
    }
  }

  /* ---------------- pickups ---------------- */
  /* Drink: the tonic first while you are hurt, the draught of Alar
     otherwise. One key, because fumbling through a menu mid-fight is
     not a mechanic. */
  drink() {
    const f = this.f;
    const hurt = f.hearts < f.maxHearts;
    if (hurt && (f.tonics || 0) > 0) {
      f.tonics--;
      f.hearts = Math.min(f.maxHearts, f.hearts + 3);
      this.audio.sfx('heart');
      this.ui.toast('A MEDICA TONIC  ·  ' + f.tonics + ' LEFT');
      this.ui.flash('#ff8a9c', 0.22);
      return;
    }
    if ((f.draughts || 0) > 0 && f.alar < this.alarCap - 0.05) {
      f.draughts--;
      f.alar = this.alarCap;
      this.audio.sfx('upgrade');
      this.ui.toast('A DRAUGHT OF ALAR  ·  ' + f.draughts + ' LEFT');
      this.ui.flash('#9fd0ff', 0.22);
      return;
    }
    if ((f.tonics || 0) + (f.draughts || 0) === 0) this.ui.toast('NOTHING TO DRINK');
    else this.audio.sfx('error');
  }

  dropPickup(kind, x, y, z, opts = {}) {
    let obj;
    if (kind === 'talent') obj = makeTalent(opts.kind || 0);
    else if (kind === 'draught') obj = makeDraught(!!opts.strong);
    else if (kind === 'blade') obj = makeBladeDrop();
    else if (kind === 'heart') obj = makeHeartPickup();
    else if (kind === 'orb') obj = makeSpiritOrb();
    else if (kind === 'seed') obj = makeRuneSeed();
    else if (kind === 'chestLoot') obj = makeChest(false);
    else obj = makeTalent(0);
    // not inside the wall he died against
    const clear = [x, z];
    if (this.pushOutOfSolids(x, z, 0.3, clear)) [x, z] = clear;
    obj.position.set(x, y, z);
    const scene = this.mode === 'delve' ? this.delveScene : this.scene;
    scene.add(obj);
    const item = { kind, obj, x, y, z, vy: kind === 'talent' || kind === 'heart' ? 4 : 0, t: 0, scene, opts, magnet: kind !== 'chestLoot' };
    this.pickups.push(item);
    return item;
  }

  updatePickups(dt) {
    const p = this.p;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const it = this.pickups[i];
      it.t += dt;
      /* Grass stands near a metre here, so loot resting on the ground is
         loot you never find. Float it clear of the blade line and let
         it turn — the convention costs nothing and reads instantly. */
      const lift = it.kind === 'chestLoot' ? 0.4 : 1.05;
      const gy = it.scene === this.delveScene ? 0.3 : this.standAt(it.x, it.z) + lift;
      if (it.magnet) {
        it.vy -= GRAVITY * dt;
        it.y += it.vy * dt;
        if (it.y < gy) { it.y = gy; it.vy = 0; }
        const d = Math.hypot(p.x - it.x, p.z - it.z);
        if (d < 3.2) {
          it.x = damp(it.x, p.x, 7, dt);
          it.z = damp(it.z, p.z, 7, dt);
          it.y = damp(it.y, p.y + 0.9, 7, dt);
        }
        it.obj.rotation.y += dt * 2.6;
        it.obj.position.set(it.x, it.y + Math.sin(it.t * 3) * 0.08, it.z);
        if (d < 1.0 && Math.abs(p.y + 0.9 - it.y) < 1.6) { this.collect(it); this.pickups.splice(i, 1); }
      } else {
        it.obj.rotation.y += dt * 1.5;
        it.obj.position.set(it.x, gy + Math.sin(it.t * 2.2) * 0.1, it.z);
        if (Math.hypot(p.x - it.x, p.z - it.z) < 2.4) {
          this.ui.setPrompt('OPEN', 'KeyE');
          if (this.input.hit('KeyE', 'Pad_a')) { this.collect(it); this.pickups.splice(i, 1); }
        }
      }
    }
  }

  collect(it) {
    const scene = it.scene || this.scene;
    this.clearAway(it.obj, scene);
    switch (it.kind) {
      case 'talent': {
        /* The coin's kind *is* its denomination now — the drop code
           already rolled a tier, so a bandit carries drabs and jots
           rather than an abstract 2.0 talents. Which metal it is
           depends on whose country you killed him in. */
        const vals = [1, 5, 20, 50, 100, 300];
        const coinage = it.opts.coinage || this.coinage;
        const v = vals[it.opts.kind || 0];
        Money.add(this.f.purse, coinage, v);
        this.audio.sfx('talent');
        this.ui.toast('+' + Money.short(v, coinage));
        break;
      }
      case 'heart':
        this.f.hearts = Math.min(this.f.maxHearts, this.f.hearts + 1);
        this.audio.sfx('heart');
        break;
      case 'seed':
        this.f.rune++;
        this.audio.sfx('rune');
        this.ui.toast('RUNE RUBBING  ×' + this.f.rune);
        break;
      case 'orb':
        this.f.orbs++;
        this.audio.sfx('orb');
        this.ui.toast('ALAR  ×' + this.f.orbs);
        break;
      case 'draught': {
        if (it.opts.strong) {
          this.f.draughts = Math.min(9, (this.f.draughts || 0) + 1);
          this.ui.toast('A DRAUGHT OF ALAR  ×' + this.f.draughts);
        } else {
          this.f.tonics = Math.min(9, (this.f.tonics || 0) + 1);
          this.ui.toast('A MEDICA TONIC  ×' + this.f.tonics);
        }
        this.audio.sfx('orb');
        break;
      }
      case 'blade': {
        const tier = it.opts.tier || 1;
        if (tier > this.f.weapon) {
          this.f.weapon = tier;
          this.audio.sfx('upgrade');
          this.ui.bigTitle(WEAPONS[tier].name, 'YOU TAKE IT OFF THE BODY');
          this.save();
        } else {
          // no use to you, but the steel is worth something
          const v = 15 + tier * 20;
          Money.add(this.f.purse, this.coinage, v);
          this.audio.sfx('talent');
          this.ui.toast('SCRAP STEEL  +' + Money.short(v, this.coinage));
        }
        break;
      }
      case 'chestLoot': {
        const roll = Math.random();
        if (roll < 0.3) { this.f.arrows += 10; this.ui.toast('ARROW ×10'); }
        else if (roll < 0.55) { this.f.bombs += 5; this.ui.toast('BOMB ×5'); }
        else if (roll < 0.8) this.takeCoin(50);
        else if (this.f.weapon < 3) { this.f.weapon++; this.ui.toast(WEAPONS[this.f.weapon].name); }
        else this.takeCoin(100);
        this.audio.sfx('chest');
        break;
      }
    }
  }

  /* ============================================================
     Interactions
     ============================================================ */
  updateInteractions(dt) {
    const p = this.p, inp = this.input;
    if (this.mode === 'delve') { this.delveInteractions(dt); return; }

    for (const [id, node] of this.propNodes) {
      const poi = node.poi;
      const d = Math.hypot(poi.x - p.x, poi.z - p.z);

      if (poi.kind === POI.WAYSTONE) {
        // light the pedestal once you reach the crown
        // you wake it by putting a hand on it, not by climbing it
        const atTop = d < 5.0;
        if (atTop && !this.f.waystones[id]) {
          this.ui.setPrompt('WAKE THE WAYSTONE', 'KeyE');
          if (inp.hit('KeyE', 'Pad_a')) this.activateWaystone(node);
        } else if (atTop && this.f.nameLost) {
          this.ui.setPrompt('TAKE YOUR NAME BACK', 'KeyE');
          if (inp.hit('KeyE', 'Pad_a')) this.reclaimName();
        }
      } else if (poi.kind === POI.DELVE) {
        if (d < 6) {
          const done = this.f.delves[id];
          this.ui.setPrompt('GO DOWN  ·  ' + poi.title.toUpperCase(), 'KeyE');
          if (inp.hit('KeyE', 'Pad_a')) this.enterDelve(node);
        }
      } else if (poi.kind === POI.CHEST) {
        if (d < 2.4 && !this.f.chests[id]) {
          this.ui.setPrompt('OPEN CHEST', 'KeyE');
          if (inp.hit('KeyE', 'Pad_a')) this.openChest(node);
        }
      } else if (poi.kind === POI.STATUE) {
        if (d < 4.5) {
          this.ui.setPrompt('SIT A WHILE', 'KeyE');
          if (inp.hit('KeyE', 'Pad_a')) this.pray(node);
        }
      } else if (poi.kind === POI.RUNE) {
        if (this.f.runes[id]) continue;
        if (node.rune && node.rune.visible) {
          node.rune.rotation.y += dt * 2;
          node.rune.position.y = 0.3 + Math.sin(this.time * 3) * 0.1;
          if (d < 2.4) {
            this.ui.setPrompt('TAKE A RUBBING', 'KeyE');
            if (inp.hit('KeyE', 'Pad_a')) this.takeRune(node);
          }
        } else if (node.ring && d < 6) {
          this.ui.setPrompt('A RING OF STONES  ·  SET THE LAST ONE', 'KeyE');
          if (inp.hit('KeyE', 'Pad_a')) this.revealRune(node);
        } else if (node.cover && d < 2.6) {
          this.ui.setPrompt('LIFT THE STONE', 'KeyE');
          if (inp.hit('KeyE', 'Pad_a')) this.revealRune(node);
        }
      }

      if (poi.plan === 'haven') {
        const [u, v] = HAVEN_DOOR, a = poi.gateYaw;
        if (Math.hypot(p.x - poi.x - u * Math.cos(a) - v * Math.sin(a), p.z - poi.z + u * Math.sin(a) - v * Math.cos(a)) < 1.4) {
          this.ui.setPrompt('TRY THE DOOR', 'KeyE');
          if (inp.hit('KeyE', 'Pad_a')) { this.audio.sfx('step'); this.ui.toast('LOCKED  ·  AND YOU CANNOT HEAR A THING BEHIND IT'); }
        }
      }

      if (poi.kind === POI.FARM && Math.hypot(p.x - poi.x + 5.2, p.z - poi.z - 5.6) < 2) {
        this.ui.setPrompt('TRY THE PUMP', 'KeyE');
        if (inp.hit('KeyE', 'Pad_a')) { this.audio.sfx('step'); this.ui.toast('IT COMES APART IN YOUR HAND  ·  RUST, ALL THE WAY THROUGH'); }
      }

      // campfire flicker
      if (poi.kind === POI.CAMP) {
        const u = node.obj.userData;
        const alive = !this.f.camps[id];
        u.fire.userData.lit.visible = alive;
        u.light.visible = alive;
        if (alive) {
          u.light.intensity = 2.3 * flicker(this.time, poi.x);
          // nobody at the fire will remark on it, and it passes
          const blue = this.blueFlameT > 0;
          burnBlue(blue);
          if (u.wasBlue !== blue) { u.wasBlue = blue; u.light.color.setHex(blue ? 0x6fa8ff : 0xffae5a); }
        }
      }
      if (poi.kind === POI.FAERING) {
        const u = node.obj.userData;
        if (u.lights && u.lights[0]) {
          u.lights[0].intensity = 0.7 + Math.sin(this.time * 0.8) * 0.3
            + (this.f.faeSeen ? 0.5 : 0);
        }
        if (d < FAE_RING.r + 3) {
          this.ui.setPrompt(this.f.faeSeen ? 'STEP THROUGH' : 'STAND IN THE RING', 'KeyE');
          if (inp.hit('KeyE', 'Pad_a')) this.faeRing();
        }
      }

      if (poi.kind === POI.UNIVERSITY) {
        const u = node.obj.userData;
        u.night.intensity = 1.6 * this.sky.uniforms.uNight.value;
        // the doors are on the side the road comes from
        const [doorX, doorZ] = this.archiveDoors(node), away = Math.hypot(doorX - p.x, doorZ - p.z);
        /* Three sides of it are blank wall, so whoever comes up to one
           of those is told which way round to go, once a visit. */
        if (d > 130) this._toldDoors = false;
        else if (d < 85 && away > 30 && !this._toldDoors) {
          this._toldDoors = true;
          this.ui.toast('THE DOORS OF THE ARCHIVES ARE TO THE '
            + [...this.compass(doorX - p.x, doorZ - p.z)].map(c => ({ N: 'NORTH', E: 'EAST', S: 'SOUTH', W: 'WEST' })[c]).join('-'));
        } else if (away < 30) this._toldDoors = true;
        /* The stone doors swing in, and he goes through once they are open.
           They close behind him, and on anybody who thinks better of it. */
        this.grateInteraction(node);
        if (away > 7) u.entry.want = 0;
        u.entry.tick(dt);
        if (u.entry.want && u.entry.ajar === 1) this.enterDelve(node);
        else if (away < 4.5 && !u.entry.want) {
          this.ui.setPrompt('OPEN THE DOORS  ·  THE ARCHIVES', 'KeyE');
          if (inp.hit('KeyE', 'Pad_a')) { u.entry.way = 1; u.entry.want = 1; this.audio.sfx('door_stone'); }
        }
      }
      if (poi.kind === POI.WAYSTONE && this.f.waystones[id] && node.light) {
        node.light.intensity = 2.6 + Math.sin(this.time * 1.4) * 0.6;
      }
    }

    if (!this.venueInteraction() && !this.liftInteraction()) this.folkInteraction();
  }

  /* ---------------- the people ---------------- */

  /** Everyone standing in the world right now, road and town alike. */
  eachPerson(fn) {
    if (this.mode === 'delve') {
      if (this.indoors) for (const g of this.guests) if (!g.away) fn(g, null);
      return;
    }
    for (const tr of this.travellers) {
      for (const part of tr.parts) {
        if (part.gone || part.wx === undefined) continue;
        part.host = tr;
        fn(part, tr);
      }
    }
    for (const f of this.townsfolk) {
      if (f.gone || f.wx === undefined) continue;
      f.host = null;
      fn(f, null);
    }
  }

  /** Whoever is closest and in front, within arm's reach. */
  nearestPerson(range) {
    const p = this.p;
    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
    let best = null, bd = Infinity;
    this.eachPerson((rec) => {
      if (!rec.person || (rec.room && Math.abs(rec.y - p.y) > 1.4)) return;
      const dx = rec.wx - p.x, dz = rec.wz - p.z;
      const d = Math.hypot(dx, dz);
      if (d > range + rec.bulk) return;
      if ((dx * fx + dz * fz) / (d || 1) < 0.1) return;
      if (d < bd) { bd = d; best = rec; }
    });
    return best;
  }

  folkInteraction() {
    const rec = this.nearestPerson(2.9);
    if (!rec) return;
    if (rec.spook > 0 || (rec.host && rec.host.spook > 0)) {
      this.ui.setPrompt('THEY WILL NOT STOP', 'KeyE');
      return;
    }
    this.ui.setPrompt('SPEAK', 'KeyE');
    if (this.input.hit('KeyE', 'Pad_a')) this.speakTo(rec);
  }

  /** A line from this person's own shuffled hand, refilled when spent. */
  pickLine(rec, kind) {
    // a named person has their own short script and no shuffled deck
    if (rec.named && kind !== 'bump') {
      const lines = NAMED_BY_KEY[rec.named].lines;
      rec.namedAt = ((rec.namedAt || 0) + 1) % lines.length;
      return lines[rec.namedAt];
    }
    const table = kind === 'bump' ? BUMP_LINES : FOLK_LINES;
    const pool = table[rec.person] || table.traveller;
    const key = kind === 'bump' ? 'bumpDeck' : 'talkDeck';
    let deck = rec[key];
    if (!deck || !deck.length) {
      deck = pool.map((_, i) => i);
      for (let i = deck.length - 1; i > 0; i--) {
        const j = (Math.random() * (i + 1)) | 0;
        const t = deck[i]; deck[i] = deck[j]; deck[j] = t;
      }
      rec[key] = deck;
    }
    return pool[deck.pop()];
  }

  /* ---------------- money ----------------
     Which coin prices are in where you are standing, and the two
     conveniences every caller wants: what you can pay there, and
     putting something into the purse. */
  /** Where he is on the map, which underground or indoors is not where he
      stands: there p.x and p.z are places in the room. */
  get here() { return this.mode === 'delve' && this.savedOverworldPos ? this.savedOverworldPos.slice(0, 2) : [this.p.x, this.p.z]; }
  get coinage() { return Money.coinageAt(...this.here); }
  get localPurse() { return Money.good(this.f.purse, this.coinage); }

  /** Coin into the local purse, with the toast that says so. */
  takeCoin(n, coinage = this.coinage) {
    if (n <= 0) return;
    Money.add(this.f.purse, coinage, n);
    this.ui.toast('+' + Money.short(n, coinage));
  }

  /** Pay a price said in `coinage`. False if he cannot. */
  paysFor(n, coinage = this.coinage) {
    return Money.pay(this.f.purse, coinage, n);
  }

  folkName(rec) {
    if (rec.named) return NAMED_BY_KEY[rec.named].name;
    if (rec.trade) return SHOPS[rec.trade].who;
    if (rec.person === 'child') return 'A CHILD';
    if (rec.room) return rec.sit ? 'SOMEBODY AT A TABLE' : 'SOMEBODY AT THE RAIL';
    return ({
      bast: 'BAST',
      townsfolk: 'A TOWNSFOLK',
      imrefolk: 'A TOWNSFOLK',
      trebonfolk: 'A TOWNSFOLK',
      collegefolk: 'A TOWNSFOLK',
      severenfolk: 'A TOWNSFOLK',
      courtier: 'SOMEBODY AT COURT',
      servant: 'IN SERVICE',
      liftman: 'WORKS THE FREIGHT LIFT',
      groom: 'WORKS THE HORSE LIFT',
      gateman: 'A GUARD ON THE GATE',
      maersman: 'ONE OF THE MAER\'S MEN',
      miner: 'A MINER',
      docker: 'A DOCKER',
      tally: 'A TALLY CLERK',
      foreman: 'A FOREMAN',
      fishwife: 'A FISH SELLER',
      shipmaster: 'A SHIP\'S MASTER',
      musician: 'A MUSICIAN',
      noble: 'A RIDER IN GOOD CLOTH',
      farmer: 'A CARTER',
      driver: 'A COACHMAN',
      student: 'A STUDENT OF THE UNIVERSITY',
      trouper: 'ONE OF THE EDEMA RUH',
      tinker: 'A TINKER',
      changer: 'A MONEY-CHANGER',
      keeper: 'A SHOPKEEPER',
      adem: 'AN ADEM MERCENARY',
    })[rec.person] || 'A TRAVELLER';
  }

  /* What this person is actually worth stopping for.

     A line of flavour on its own tells you nothing you can act on, so
     every bubble carries a footer: what they are, and the one fact
     their trade would really give you — a carter knows the road, a
     student knows where the University is, an Adem knows what is
     waiting up ahead. */
  folkNote(rec) {
    if (rec.named) return NAMED_BY_KEY[rec.named].note;
    const bits = [], [hx, hz] = this.here;
    const place = (name, x, z) => {
      const d = Math.hypot(x - hx, z - hz);
      return `<b>${name}</b> ${Math.round(d)}M ${this.compass(x - hx, z - hz)}`;
    };
    const town = this.nearestTown();
    switch (rec.person) {
      case 'farmer': case 'driver': case 'noble': case 'trouper':
        if (town) bits.push(place(town.name, town.x, town.z));
        break;
      case 'student': {
        const w = this.nearestWaystone();
        if (w) bits.push(place('WAYSTONE', w.x, w.z));
        break;
      }
      case 'adem': {
        const e = this.nearestEnemy(220);
        bits.push(e ? `<b>TROUBLE</b> ${Math.round(e.d)}M ${this.compass(e.x - this.p.x, e.z - this.p.z)}`
          : '<b>THE ROAD IS QUIET</b>');
        break;
      }
      case 'tinker':
        bits.push('<b>WILL TRADE</b>');
        if (town) bits.push(place(town.name, town.x, town.z));
        break;
      case 'changer': {
        bits.push(`<b>CHANGES ${Money.COINAGE[Money.VINT].name}</b>`);
        bits.push(`<b>CUT</b> ${Math.round(Money.changeRate(town ? town.r : 50) * 100)}%`);
        break;
      }
      case 'trebonfolk':                       // they will not say where it is, but they look
        bits.push(place('BARROW HILL', TREBON.farm.x, TREBON.farm.z));
        break;
      case 'miner':
        bits.push(place('GREYSTONES', TREBON.stone.x, TREBON.stone.z));
        break;
      case 'severenfolk': case 'servant': case 'gateman': case 'liftman': case 'groom': {      // the ways up, or down
        const node = this.liftNode();
        if (node) for (const q of node.obj.userData.lifts) {
          const end = rec.y - node.poi.y > 40 ? 1 : 0;
          if (rec.lift === q.kind) bits.push(`<b>${Money.short(FARES[q.kind].up, Money.VINT).toUpperCase()}</b> UP, <b>${Money.short(FARES[q.kind].down, Money.VINT).toUpperCase()}</b> DOWN`);
          else if (!rec.lift) bits.push(place(FARES[q.kind].name, ...this.inTown(node, ...(end ? q.head : q.foot))));
        }
        break;
      }
      case 'docker': case 'foreman': case 'tally': case 'fishwife': case 'shipmaster':
        for (const node of this.propNodes.values()) for (const v of node.obj.userData.venues || []) if (v.kind === 'dock') bits.push(place(v.name, node.poi.x + v.x, node.poi.z + v.z));
        break;
      default:
        if (town) bits.push(place(town.name, town.x, town.z));
    }
    bits.push(this.sky.isNight ? '<b>AFTER DARK</b>' : `<b>${this.sky.clockText()}</b>`);
    return bits.join(' · ');
  }

  /** Eight points, in the same handedness the minimap arrow uses. */
  compass(dx, dz) {
    const a = Math.atan2(dx, -dz);                       // 0 = north (-z)
    return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][
      (Math.round(a / (Math.PI / 4)) + 8) % 8];
  }

  nearestTown() {
    let best = null, bd = Infinity;
    const [x, z] = this.here;
    for (const t of TOWNS) {
      const d = Math.hypot(t.x - x, t.z - z);
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  }

  /** The nearest one you have not woken yet; failing that, any of them. */
  nearestWaystone() {
    let best = null, bd = Infinity, bestAny = null, ba = Infinity;
    const [x, z] = this.here;
    for (const poi of this.pois) {
      if (poi.kind !== POI.WAYSTONE) continue;
      const d = Math.hypot(poi.x - x, poi.z - z);
      if (d < ba) { ba = d; bestAny = poi; }
      if (!this.f.waystones[poi.id] && d < bd) { bd = d; best = poi; }
    }
    return best || bestAny;
  }

  nearestEnemy(within) {
    let best = null, bd = within;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const d = Math.hypot(e.x - this.p.x, e.z - this.p.z);
      if (d < bd) { bd = d; best = { x: e.x, z: e.z, d }; }
    }
    return best;
  }

  /* ---------------- things that happen ----------------
     A town that only reacts to you is a set of buildings with opinions.
     This is a slow clock that fires while you are inside a town and
     does something small and real — not a toast pretending to be an
     event. Each one either costs you, pays you, or tells you
     something you could not otherwise know. */
  updateTownEvents(dt) {
    if (this.state !== 'play' || this.mode === 'delve') return;
    const town = this.nearestTown();
    if (!town) { this._eventT = 0; return; }
    const inside = Math.hypot(town.x - this.p.x, town.z - this.p.z) < town.r;
    if (!inside) { this._eventT = 0; return; }

    this._eventT = (this._eventT || 0) + dt;
    if (this._eventT < 26 + Math.random() * 34) return;
    this._eventT = 0;
    this.townEvent(town);
  }

  /** Somebody in the square, close enough to be worth looking at. */
  _anyFolk(where) {
    const pool = this.townsfolk.filter(f => f.obj && f.obj.parent && !f.gone
      && Math.hypot(f.x - this.p.x, f.z - this.p.z) < 26
      && (!where || where(f)));
    return pool.length ? pool[(Math.random() * pool.length) | 0] : null;
  }

  /** Point someone at the nearest way out and keep them pointed there. */
  fleeTown(rec, town) {
    const ax = rec.x - town.x, az = rec.z - town.z;
    const m = Math.hypot(ax, az) || 1;
    rec.target = { x: town.x + ax / m * (town.r + 50), z: town.z + az / m * (town.r + 50) };
  }

  townEvent(town) {
    const coinage = this.coinage;
    const who = this._anyFolk();
    const roll = Math.random();

    /* A cutpurse, with a body. The coin does not vanish — it goes into
       somebody's pocket, and that somebody runs for the edge of town.
       Hit them and they drop it; let them reach the wall and it is
       gone. This is the one event that used to only take from you. */
    if (roll < 0.17 && this.localPurse > 20) {
      const thief = this._anyFolk(f => !f.fixed && !f.thief);
      // nothing to chase, or no room in your head to chase it
      if (!thief || this.lockTarget || this.p.state === 'attack') return;
      const took = Math.max(4, Math.round(this.localPurse * (0.04 + Math.random() * 0.08)));
      this.paysFor(took, coinage);
      thief.thief = 1;
      thief.stole = took;
      thief.stoleCoinage = coinage;
      thief.speed = 3.6;              // faster than a walk, slower than a sprint
      thief.wait = 0;
      thief.spook = 1e9;              // the loop doubles pace while this is up
      this.fleeTown(thief, town);
      this.audio.sfx('error');
      this.ui.toast('A HAND IN YOUR PURSE  ·  −' + Money.short(took, coinage));
      this.ui.bark(thief, ['Sorry — coming through!', 'Out of it!',
        'Not today, friend.'][(Math.random() * 3) | 0]);
      this.save();
      return;
    }

    // market day: everything is cheaper until the sun goes down
    if (roll < 0.3 && !this.f.marketDay) {
      this.f.marketDay = 1;
      this.ui.bigTitle('MARKET DAY', 'EVERY COUNTER IN ' + town.name + ' IS CHEAPER');
      this.save();
      return;
    }

    // a stranger pays you for news of the road
    if (roll < 0.44) {
      const paid = 12 + Math.round(Math.random() * 30);
      this.takeCoin(paid, coinage);
      if (who) this.ui.bark(who, 'You came down the road? What did you see?');
      this.save();
      return;
    }

    // somebody tells you where something is, and the map remembers
    if (roll < 0.62) {
      const w = this.nearestWaystone();
      if (w) {
        this.revealAround(w.x, w.z, 5);
        this.ui.toast('WORD OF A WAYSTONE  ·  ' + Math.round(
          Math.hypot(w.x - this.p.x, w.z - this.p.z)) + 'M '
          + this.compass(w.x - this.p.x, w.z - this.p.z));
        if (who) this.ui.bark(who, 'There are old stones out that way. Nobody goes.');
        this.save();
        return;
      }
    }

    // a brawl: two people who have had enough of each other
    if (roll < 0.8 && who) {
      this.ui.bark(who, ['Say that again.', 'That is my cart you are leaning on.',
        'Put it down and we will talk about it.'][(Math.random() * 3) | 0]);
      this.audio.sfx('menu');
      return;
    }

    // the watch, or the weather, or a bell
    if (who) {
      this.ui.bark(who, this.sky.isNight
        ? 'Bell goes soon. Be off the street when it does.'
        : 'Make way, make way.');
    }
  }

  /* Rub the fog off the map around a point, the way a woken waystone
     does. The cell key is x/128 rounded, same as everywhere else that
     writes to `f.seen`; `r` is in those cells, not metres. */
  revealAround(x, z, r) {
    const cx = Math.round(x / 128), cz = Math.round(z / 128);
    for (let j = -r; j <= r; j++) {
      for (let i = -r; i <= r; i++) {
        if (Math.hypot(i, j) > r) continue;
        this.f.seen[(cx + i) + ',' + (cz + j)] = 1;
      }
    }
    this.ui.mapDirty = true;
  }

  /* ---------------- what a counter has left ----------------
     A shop with real inventory is bookkeeping: a number nobody sees,
     decremented, and refilled by a timer nobody sees either. What a
     finite shop actually *feels* like is that the second one costs
     more than the first, so that is what this models. Every purchase
     heats that line in that town; the heat decides the price and
     burns off at dusk, on the same clock market day runs on.

     The effect is that buying three tonics in a row costs more than
     three tonics across three days, and that walking to the next town
     is sometimes cheaper than staying put — which is the whole point
     of having more than one town. */
  priceHeat(id) {
    const town = this.nearestTown();
    if (!town) return 0;
    return (this.f.priceHeat || {})[town.name + ':' + id] || 0;
  }

  /** Mark a line as bought here today. Caps, or a run on one shop
      reaches a price nobody would ever pay and the line is dead. */
  heatPrice(id) {
    const town = this.nearestTown();
    if (!town) return;
    const heat = this.f.priceHeat || (this.f.priceHeat = {});
    const k = town.name + ':' + id;
    heat[k] = Math.min(5, (heat[k] || 0) + 1);
  }

  /** 1.0 fresh, up to 2.0 after five of the same thing in one day. */
  heatMul(id) { return 1 + this.priceHeat(id) * 0.2; }

  /** Dusk clears the market and cools every counter in the world. */
  tickDayClock() {
    if (this.sky && this.sky.season !== this._season) {
      this._season = this.sky.season;
      this.ui.toast({ SPRING: 'THE LEAVES ARE COMING OUT', SUMMER: 'SUMMER ON THE ROAD',
        AUTUMN: 'THE LEAVES ARE TURNING', WINTER: 'WINTER, AND THE TREES ARE BARE' }[this._season]);
    }
    const night = !!(this.sky && this.sky.isNight);
    if (night && !this._wasNight) {
      if (this.f.marketDay) { this.f.marketDay = 0; this.ui.toast('THE MARKET PACKS UP'); }
      if (this.f.priceHeat && Object.keys(this.f.priceHeat).length) this.f.priceHeat = {};
    }
    this._wasNight = night;
  }

  /* ---------------- shops ----------------
     Each trade sells a short list, priced in the coin of the ground it
     stands on. A village marks everything up because it can; a city
     has competition. The smith is the only place a weapon can be
     bought, which is the thing the purse was missing a sink for. */
  shopStock(trade) {
    const town = this.nearestTown();
    const mul = town && town.r >= 72 ? 1 : town && town.r >= 60 ? 1.15 : 1.35;
    const vint = this.coinage === Money.VINT ? 0.75 : 1;
    const market = this.f.marketDay ? 0.78 : 1;
    /* `id` is what the day's heat is counted against, so it has to be
       stable across towns and shops — buying arrows from a smith and
       then from a provisioner is still buying arrows twice. */
    const p = (id, n) => Math.max(1,
      Math.round(n * mul * vint * market * this.heatMul(id)));
    const f = this.f;
    switch (trade) {
      case 'smith': {
        const out = [];
        // one rung at a time, and only upward
        const next = f.weapon + 1;
        if (WEAPONS[next]) {
          out.push({
            id: 'blade' + next, label: WEAPONS[next].name,
            cost: p('blade' + next, [0, 90, 240, 520, 900][next] || 900),
            run: () => {
              f.weapon = next;
              this.ui.bigTitle(WEAPONS[next].name, 'BOUGHT AND PAID FOR');
            },
          });
        }
        out.push({ id: 'arrow', label: 'ARROWS  ×20', cost: p('arrow', 24),
          run: () => { f.arrows += 20; } });
        const coat = COATS[(f.coat || 0) + 1];
        if (coat) out.push({ id: 'coat', label: coat.name + '  ·  A BLOW DOES ' + Math.round((1 - coat.takes) * 100) + '% LESS', cost: p('coat', coat.cost),
          run: () => { f.coat = (f.coat || 0) + 1; this.ui.bigTitle(coat.name, 'WORN UNDER THE CLOAK'); } });
        if (f.weapon && !this.keen) out.push({ id: 'grind', label: 'A KEEN EDGE FOR A DAY  ·  A QUARTER MORE', cost: p('grind', 30),
          run: () => { f.keen = f.playtime + this.sky.dayLength; } });
        return out;
      }
      case 'apothecary':
        return [
          { id: 'tonic', label: 'A MEDICA TONIC', cost: p('tonic', 20),
            run: () => { f.tonics = Math.min(9, (f.tonics || 0) + 1); } },
          { id: 'tonic3', label: 'TONICS  ×3', cost: p('tonic3', 54),
            run: () => { f.tonics = Math.min(9, (f.tonics || 0) + 3); } },
          { id: 'draught', label: 'A DRAUGHT OF ALAR', cost: p('draught', 50),
            run: () => { f.draughts = Math.min(9, (f.draughts || 0) + 1); } },
        ];
      case 'provisioner':
        return [
          { id: 'arrow', label: 'ARROWS  ×20', cost: p('arrow', 26),
            run: () => { f.arrows += 20; } },
          { id: 'bomb', label: 'BOMBS  ×5', cost: p('bomb', 46),
            run: () => { f.bombs += 5; } },
          { id: 'food', label: 'A NIGHT\'S FOOD', cost: p('food', 12),
            run: () => { f.hearts = Math.min(f.maxHearts, f.hearts + 1); } },
        ];
      case 'bookseller': {
        const out = [{ id: 'book', label: 'A SECOND-HAND BOOK', cost: p('book', 15), run: () => this.readBook() }];
        const w = this.unseenStone();
        if (w) out.push({ id: 'map', label: 'A MAP WITH A GREYSTONE ON IT', cost: p('map', 60),
          run: () => { this.revealAround(w.x, w.z, 5); this.ui.mapDirty = true; this.ui.bigTitle(w.name, 'MARKED ON YOUR MAP'); } });
        return out;
      }
      case 'tailor':
        return CLOAKS.map((c, i) => ({ id: 'cloak', label: c.name, cost: p('cloak', c.cost), i,
          run: () => { f.cloak = i; this.dressPlayer(); } })).filter(c => c.i !== (f.cloak || 0));
      case 'glassblower':
        return [
          { id: 'bomb', label: 'FLASKS, FILLED  ×5', cost: p('bomb', 38), run: () => { f.bombs += 5; } },
          { id: 'bomb12', label: 'A STRAW BOX OF THEM  ×12', cost: p('bomb12', 84), run: () => { f.bombs += 12; } },
        ];
      case 'baker':
        return [
          { id: 'loaf', label: 'A HOT LOAF', cost: p('loaf', 8), run: () => { f.hearts = Math.min(f.maxHearts, f.hearts + 1); } },
          { id: 'pie', label: 'A MEAT PIE', cost: p('pie', 15), run: () => { f.hearts = Math.min(f.maxHearts, f.hearts + 2); } },
        ];
      case 'bottles':
        return [
          { id: 'cup', label: 'A CUP AT THE COUNTER', cost: p('cup', 5), run: () => { f.alar = this.alarCap; } },
          { id: 'brandy', label: 'PLUM BRANDY', cost: p('brandy', 14),
            run: () => { f.alar = this.alarCap; f.hearts = Math.min(f.maxHearts, f.hearts + 1); } },
        ];
      case 'pawnbroker': {
        /* The one counter that pays you. Always less than the cheapest
           anybody sells it for, and less again for each one that day. */
        const give = (id, label, has, n, take) => ({ id: 'pawn-' + id, label, cost: Math.max(1, Math.round(n * vint / this.heatMul('pawn-' + id))), pays: true, has, run: take });
        return [
          give('arrow', 'ARROWS  ×20', f.arrows >= 20, 9, () => { f.arrows -= 20; }),
          give('bomb', 'BOMBS  ×5', f.bombs >= 5, 16, () => { f.bombs -= 5; }),
          give('tonic', 'A MEDICA TONIC', (f.tonics || 0) > 0, 8, () => { f.tonics--; }),
          give('draught', 'A DRAUGHT OF ALAR', (f.draughts || 0) > 0, 18, () => { f.draughts--; }),
        ].filter(it => it.has);
      }
      default:
        return [];
    }
  }

  /** The nearest greystone that is not on his map yet. */
  unseenStone() {
    const [hx, hz] = this.here, seen = this.f.seen;
    let best = null, bd = Infinity;
    for (const q of this.pois) {
      if (q.kind !== POI.WAYSTONE || seen[Math.round(q.x / 128) + ',' + Math.round(q.z / 128)]) continue;
      const d = Math.hypot(q.x - hx, q.z - hz);
      if (d < bd) { bd = d; best = q; }
    }
    return best;
  }

  /** What was in the box by the door. They come round again in the end. */
  readBook() {
    const n = this.f.booksRead || 0;
    this.f.booksRead = n + 1;
    this.ui.dialog(...BOOKS[n % BOOKS.length]);
  }

  /** His clothes as the file has them: the cloak he last had dyed. */
  dressPlayer() {
    const want = this.f.cloak || 0, was = this.player;
    if (modelFor('player') || (was.userData.dye || 0) === want) return;
    const now = makePlayer(want);
    addOutline(now, 0.021);
    now.traverse(o => { if (o.isMesh) o.castShadow = true; });
    now.position.copy(was.position); now.rotation.copy(was.rotation);
    was.parent.add(now);
    this.player = now;
    this.clearAway(was, was.parent);
  }

  /* One counter, one list, one purse. The changer is its own thing and
     goes through changeMoney instead. */
  shopWith(rec) {
    const trade = rec.trade;
    if (trade === 'changer') { this.changeMoney(rec); return; }
    const coinage = this.coinage;
    const stock = this.shopStock(trade);
    const opts = stock.map(it => ({
      label: it.label + '  ·  ' + (it.pays ? 'FOR ' : '') + Money.short(it.cost, coinage),
      run: () => {
        if (it.pays) Money.add(this.f.purse, coinage, it.cost);
        else if (!this.paysFor(it.cost, coinage)) {
          this.audio.sfx('error');
          this.ui.speech(rec, this.folkName(rec), SHOPS[trade].broke, this.folkNote(rec));
          return;
        }
        it.run();
        this.heatPrice(it.id);
        this.audio.sfx('talent');
        this.ui.toast(it.label);
        this.save();
      },
    }));
    if (trade === 'provisioner' && this.townHere()) opts.unshift({ label: 'BUY AND SELL BY THE LOAD', run: () => this.tradeGoods(rec) });
    opts.push({ label: 'NOTHING TODAY', run: () => {} });
    if (!stock.length) { this.ui.speech(rec, this.folkName(rec), SHOPS[trade].broke, this.folkNote(rec)); return; }
    // if you have already been through this counter today, it says so
    const picked = stock.some(it => this.priceHeat(it.id) > 0);
    this.ui.choice(SHOPS[trade].who,
      SHOPS[trade].greet + (picked ? '\n\n' + SHOPS[trade].again : '')
      + '\n\nYou are carrying ' + Money.carrying(this.f.purse, coinage) + '.', opts);
  }

  /* ---------------- the people who take your money ----------------
     A tinker sells what a traveller runs out of. Prices are in the
     local coin and move with the town: a city tinker has competition,
     a village tinker has you. */
  tinkerStock() {
    const town = this.nearestTown();
    const mul = town && town.r >= 72 ? 1 : town && town.r >= 60 ? 1.15 : 1.35;
    const p = (id, n) => Math.max(1, Math.round(n * mul * (this.f.marketDay ? 0.78 : 1)
      * (this.coinage === Money.VINT ? 0.75 : 1) * this.heatMul(id)));
    return [
      { id: 'arrow', label: 'ARROWS  ×10', cost: p('arrow', 14),
        run: () => { this.f.arrows += 10; } },
      { id: 'bomb', label: 'BOMBS  ×3', cost: p('bomb', 30),
        run: () => { this.f.bombs += 3; } },
      {
        id: 'tonic', label: 'A MEDICA TONIC', cost: p('tonic', 22),
        run: () => { this.f.tonics = Math.min(9, (this.f.tonics || 0) + 1); },
      },
      {
        id: 'draught', label: 'A DRAUGHT OF ALAR', cost: p('draught', 55),
        run: () => { this.f.draughts = Math.min(9, (this.f.draughts || 0) + 1); },
      },
    ];
  }

  tradeWith(rec) {
    const coinage = this.coinage;
    const stock = this.tinkerStock();
    const opts = stock.map(it => ({
      label: it.label + '  ·  ' + Money.short(it.cost, coinage),
      run: () => {
        if (!this.paysFor(it.cost, coinage)) {
          this.audio.sfx('error');
          this.ui.speech(rec, this.folkName(rec),
            'Come back when you can pay for it.', this.folkNote(rec));
          return;
        }
        it.run();
        this.heatPrice(it.id);
        this.audio.sfx('talent');
        this.ui.toast(it.label);
        this.save();
      },
    }));
    opts.push({ label: 'NOTHING TODAY', run: () => {} });
    const picked = stock.some(it => this.priceHeat(it.id) > 0);
    this.ui.choice('A TINKER',
      'Everything a man wants on a road, and nothing he needs at home.'
      + (picked ? '\n\nWhat I have left of that, I am keeping for somebody else.' : '')
      + '\n\nYou are carrying ' + Money.carrying(this.f.purse, coinage) + '.', opts);
  }

  /* Cealdish is good everywhere, so there is only ever one way to
     change: Vintish coin, which stops at the border, into Cealdish. */
  changeMoney(rec) {
    const here = Money.CEALD, other = Money.VINT;
    const town = this.nearestTown();
    const cut = Money.changeRate(town ? town.r : 50);
    const have = Money.amount(this.f.purse, other);
    const pct = Math.round(cut * 100);
    if (have <= 0) {
      this.ui.speech(rec, 'A MONEY-CHANGER',
        'Cealdish spends anywhere. It is Vintish I change, and you have none.',
        '<b>CUT</b> ' + pct + '%');
      return;
    }
    const whole = Money.changed(have, other, here, cut);
    const half = Money.changed(Math.floor(have / 2), other, here, cut);
    const opts = [];
    if (whole > 0) {
      opts.push({
        label: 'ALL OF IT  ·  ' + Money.short(whole, here),
        run: () => {
          Money.spend(this.f.purse, other, have);
          Money.add(this.f.purse, here, whole);
          this.audio.sfx('talent');
          this.ui.toast(Money.short(whole, here));
          this.save();
        },
      });
    }
    if (half > 0) {
      opts.push({
        label: 'HALF  ·  ' + Money.short(half, here),
        run: () => {
          Money.spend(this.f.purse, other, Math.floor(have / 2));
          Money.add(this.f.purse, here, half);
          this.audio.sfx('talent');
          this.ui.toast(Money.short(half, here));
          this.save();
        },
      });
    }
    opts.push({ label: 'KEEP IT', run: () => {} });
    this.ui.choice('A MONEY-CHANGER',
      'You are carrying ' + Money.long(have, other) + ', which nobody '
      + 'outside Vintas will take.\n\nI will turn it into ' + Money.COINAGE[here].label
      + ' coin and keep ' + pct + ' in the hundred for the trouble.', opts);
  }

  speakTo(rec) {
    if (rec.person === 'bast') { this.bastTrade(); return; }
    if (rec.trade) { this.shopWith(rec); return; }
    if (rec.named === 'stanchion') { this.askStanchion(rec); return; }
    if (rec.named === 'skarpi') { this.askSkarpi(rec); return; }
    if (rec.person === 'tinker') { this.tradeWith(rec); return; }
    if (rec.person === 'changer') { this.changeMoney(rec); return; }
    this.audio.sfx('text');
    // a bubble over their head, not a panel over the world
    this.ui.speech(rec, this.folkName(rec), this.pickLine(rec, 'talk'), this.folkNote(rec));
  }

  /* He deals in secrets, favours and bargains, and he is bored enough
     to want yours. You are Kvothe, so what he gives up for it is your own:
     a box you once had him lock in a chest and not hand back too soon. */
  bastTrade() {
    this.audio.sfx('text');
    if (this.f.box) {
      this.ui.dialog('BAST',
        'You still have it, then. Good.\n\nI would not open it, if I were '
        + 'you. Not that I think you could.\n\nCome back when you have '
        + 'seen something new.');
      return;
    }
    const seen = this.f.signsSeen || 0;
    if (seen < 3) {
      this.ui.dialog('BAST',
        'You want something from me. Everyone does.\n\nI trade, I do not '
        + 'give. Bring me something true that nobody else has told me — '
        + 'something you saw go wrong out there — and we will talk.');
      return;
    }
    this.ui.choice('BAST',
      'Three times now you have watched the world go wrong and said '
      + 'nothing to anybody. I can see it on you.\n\nTell me, and I will '
      + 'give you back a thing of yours. You had me put it in a chest with '
      + 'three locks, and told me not to listen when you asked for it.', [
      {
        label: 'TELL HIM WHAT YOU SAW', run: () => {
          this.f.box = 1;
          this.audio.sfx('chest');
          this.ui.bigTitle('THE LACKLESS BOX',
            'ROAH WOOD. NO HINGE, NO LID, AND SOMETHING INSIDE IT');
          this.save();
        },
      },
      { label: 'KEEP IT TO YOURSELF', run: () => {} },
    ]);
  }

  /* Walking into someone. They give ground, they turn on you, and they
     say so — a person you can shoulder straight through is furniture. */
  jostle(rec, awayX, awayZ) {
    /* Giving ground, but only so much: the push is re-applied every frame
       you stay pressed against them, so without a cap a steady lean walks
       a traveller clean off the road. */
    const give = rec.beast ? 0.14 : 0.3;    // a horse gives less ground
    const cap = rec.beast ? 0.35 : 0.7;
    let sx = (rec.shoveX || 0) + awayX * give;
    let sz = (rec.shoveZ || 0) + awayZ * give;
    const m = Math.hypot(sx, sz);
    if (m > cap) { sx = sx / m * cap; sz = sz / m * cap; }
    rec.shoveX = sx; rec.shoveZ = sz;
    rec.look = 1.8;
    if (rec.bumpT > 0) return;
    rec.bumpT = 3.4 + Math.random() * 2.4;
    if (rec.beast) { this.audio.sfx('step'); return; }
    if (!rec.person) return;
    this.audio.sfx('text');
    this.ui.bark(rec, this.pickLine(rec, 'bump'));
  }

  /* ---------------- the signs ----------------
     Every door you open is noticed. Nothing is ever named and nobody in
     the world will discuss it; the air simply goes wrong for a while,
     and the more waystones you have woken the oftener it happens. */
  updateSigns(dt) {
    if (this.mode === 'delve') return;
    if (this.blueFlameT > 0) this.blueFlameT -= dt;
    const doors = Object.keys(this.f.waystones || {}).length;
    if (!doors) return;
    if (this.signT === undefined) this.signT = 220;
    this.signT -= dt * (0.7 + doors * 0.3);
    if (this.signT > 0) return;
    this.signT = 260 + Math.random() * 280;

    const i = (Math.random() * SIGNS.length) | 0;
    this.f.signsSeen = (this.f.signsSeen || 0) + 1;
    this.ui.bigTitle(SIGNS[i][0], SIGNS[i][1]);
    this.audio.sfx('low_health');
    if (i === 0) this.blueFlameT = 26;               // the fire burns blue
    if (i === 2) this.ui.flash('#9fd0ff', 0.22);     // cold, with no wind
    if (i === 4) this.cam.shake = Math.max(this.cam.shake, 0.25);
  }

  /** Let the shove ease out and the turned head come back round. */
  updateFolkReactions(dt) {
    const k = Math.exp(-2.0 * dt);
    this.eachPerson(rec => {
      if (rec.bumpT > 0) rec.bumpT -= dt;
      if (rec.look > 0) rec.look -= dt;
      if (rec.shoveX) rec.shoveX *= k;
      if (rec.shoveZ) rec.shoveZ *= k;
    });
  }

  /* Raising a hand against someone who is not a monster. They do not
     fight back — they bleed, they run, and the road remembers. */
  hurtPerson(rec, host, dmg, fx, fz) {
    if (!rec || rec.gone || rec.hp <= 0 || !soundBlow(dmg)) return;
    const y0 = heightAt(rec.wx, rec.wz);
    /* Catching a cutpurse is one hit, not a killing. The purse falls
       before the damage is even applied, so a swing that happens to
       finish them still gives the coin back — and `wasThief` keeps
       `strikeDown` from counting it against you, because a fix you
       are punished for using is not a fix. */
    if (rec.stole) {
      const took = rec.stole, coinage = rec.stoleCoinage || Money.CEALD;
      rec.stole = 0; rec.thief = 0; rec.wasThief = 1;
      rec.speed = 1.2;
      Money.add(this.f.purse, coinage, took);
      this.audio.sfx('talent');
      this.ui.toast('YOU HAVE IT BACK  ·  ' + Money.short(took, coinage));
      this.ui.bark(rec, 'All right! All right, take it.');
      this.save();
    }
    rec.hp -= dmg;
    const y = y0;
    this.audio.sfx('hit_flesh');
    this.ui.damageNumber(rec.wx, y + (rec.beast ? 1.4 : 1.6), rec.wz, dmg, this);
    const burst = makeBurst(0xff5a5a, 6);
    burst.position.set(rec.wx, y + 1.0, rec.wz);
    this.scene.add(burst);
    this.effects.push({ kind: 'burst', obj: burst, t: 0, life: 0.5 });
    this.spookNearby(rec);
    if (rec.hp <= 0) this.strikeDown(rec, host);
  }

  /** Word travels: everyone who could have seen it makes distance. */
  spookNearby(from) {
    const sp = roadProject(this.p.x, this.p.z).s;
    const p = this.p;
    this.eachPerson((rec, host) => {
      if (Math.hypot(rec.wx - from.wx, rec.wz - from.wz) > 30) return;
      if (host) {
        host.spook = 16;
        host.dir = host.s > sp ? 1 : -1;
      } else {
        const ax = rec.wx - p.x, az = rec.wz - p.z, m = Math.hypot(ax, az) || 1;
        rec.spook = 14; rec.wait = 0;
        rec.target = { x: rec.wx + ax / m * 34, z: rec.wz + az / m * 34 };
      }
    });
  }

  strikeDown(rec, host) {
    rec.gone = true; rec.hp = 0;
    const y = heightAt(rec.wx, rec.wz);
    const smoke = makeSmoke();
    smoke.position.set(rec.wx, y + 0.6, rec.wz);
    this.scene.add(smoke);
    this.effects.push({ kind: 'smoke', obj: smoke, t: 0, life: 0.9 });
    if (rec.obj.parent) this.clearAway(rec.obj, rec.obj.parent);
    this.audio.sfx('enemy_die');
    if (rec.person && !rec.wasThief) {
      this.f.folkSlain = (this.f.folkSlain || 0) + 1;
      this.ui.toast(this.f.folkSlain === 1 ? 'THAT WAS A PERSON' : 'THE ROAD IS WATCHING');
      this.dropPickup('talent', rec.wx + rnd(-0.6, 0.6), y + 1, rec.wz + rnd(-0.6, 0.6),
        { kind: 1 });
    }
    if (!host) {
      const i = this.townsfolk.indexOf(rec);
      if (i >= 0) this.townsfolk.splice(i, 1);
    }
  }

  /* Down in the Archives, under everything: copper plates, a word, and
     no hinge or handle anywhere on it. It does not open for
     anything you are carrying yet. */
  fourPlateDoor() {
    const woken = Object.keys(this.f.waystones || {}).length;
    const total = this.pois.filter(p => p.kind === POI.WAYSTONE).length || 10;
    if (woken >= total && this.f.box) {
      this.f.doorOpened = 1;
      if (this.delveRoom?.userData.seam) this.delveRoom.userData.seam.visible = true;
      this.audio.sfx('waystone_rise');
      this.ui.flash('#ffffff', 0.9);
      this.ui.bigTitle('THE DOOR IS OPEN', 'IT WAS NEVER KEEPING YOU OUT');
      this.save();
      this.ui.dialog('THE FOUR-PLATE DOOR',
        'Every greystone in the Four Corners stands open a crack. The box '
        + 'is in your hand and it is warm, which it has never been.\n\n'
        + 'The plates turn. Not one of the four keyholes ever had a key, '
        + 'because it was never locked — the door was holding, and you have stopped '
        + 'it holding.\n\nSomething on the other side has been waiting a '
        + 'very long time, and it is not surprised to see you.');
      return;
    }
    if (woken >= total) {
      this.ui.dialog('THE FOUR-PLATE DOOR',
        'Every greystone in the Four Corners stands open a crack, and the '
        + 'door knows it.\n\nThere is still a thing tight-held in keeping, '
        + 'and you are not holding it.\n\nNot yet.');
      return;
    }
    this.ui.dialog('THE FOUR-PLATE DOOR',
      'Four copper plates, and a keyhole in each. No hinge, no handle, and one word '
      + 'cut into the stone that you can read and cannot say.\n\nYou have '
      + 'woken ' + woken + ' of ' + total + ' greystones. The door is '
      + 'patient about it.');
  }

  /* A hand on the stone and the will to mean it. Nobody else can give
     it back to you — that is the whole trouble with names. */
  reclaimName() {
    this.f.nameLost = 0;
    this.f.alar = this.alarCap;
    this.audio.sfx('upgrade');
    this.ui.flash('#ffb44a', 0.4);
    this.ui.bigTitle('YOU TAKE YOUR NAME BACK', 'YOUR ALAR IS WHOLE');
    this.save();
  }

  /* The ring in the Eld. Nothing in the world points you at it; you
     find it by walking far enough into the old wood. */
  faeRing() {
    this.audio.sfx('waystone_rise');
    if (!this.f.faeSeen) {
      this.f.faeSeen = 1;
      this.ui.flash('#7fd8c8', 0.7);
      this.ui.bigTitle('THE AIR GOES THIN', 'SOMETHING ON THE OTHER SIDE NOTICES');
      this.ui.dialog('A RING OF GREYSTONES',
        'Eight stones, leaning, and the grass inside them has not grown '
        + 'in a long time.\n\nStanding in the middle, the light comes from '
        + 'the wrong direction and the wood has gone quiet in a way woods '
        + 'do not.\n\nThere is a door here. It is not open, and you are '
        + 'fairly sure you do not want it to be.');
      this.save();
      return;
    }
    this.ui.flash('#9ff0e0', 0.9);
    this.ui.bigTitle('THE WAY IS OPEN', 'AND YOU ARE EXPECTED');
    this.ui.dialog('A RING OF GREYSTONES',
      'The stones are warm this time.\n\nStep through and the Eld is still '
      + 'there, but the colours are all slightly wrong and the sun is in a '
      + 'part of the sky it has no business being in.\n\nSomewhere not far '
      + 'off, something is glad you came.');
    this.f.faeOpen = 1;
    this.save();
  }

  activateWaystone(node) {
    this.f.waystones[node.poi.id] = 1;
    this.litWaystone(node);
    this.audio.sfx('waystone_rise');
    this.ui.flash('#ffb44a', 0.6);
    this.ui.bigTitle(node.poi.name, 'THE WAYSTONE WAKES');
    // reveal the map around the waystone
    this.revealAround(node.poi.x, node.poi.z, SURVEYED);
    if (!this.f.hasGlider) {
      this.f.hasGlider = true;
      this.ui.bigTitle('CALLING THE WIND', 'HOLD JUMP IN THE AIR');
    }
    this.save();
  }

  openChest(node) {
    this.f.chests[node.poi.id] = 1;
    node.obj.userData.open = true;
    this.audio.sfx('chest');
    const lid = node.obj.userData.lid;
    const anim = { t: 0 };
    const spin = () => {
      anim.t += 0.05;
      lid.rotation.x = -2.1 * Math.min(1, anim.t);
      if (anim.t < 1) requestAnimationFrame(spin);
    };
    spin();
    const loot = node.poi.loot;
    if (loot === 0) { this.f.arrows += 10; this.ui.bigTitle('ARROW ×10'); }
    else if (loot === 1) { this.f.bombs += 5; this.ui.bigTitle('BOMB ×5'); }
    else if (loot === 2) {
      Money.add(this.f.purse, this.coinage, 100);
      this.ui.bigTitle(Money.long(100, this.coinage));
    } else if (loot === 3) {
      Money.add(this.f.purse, this.coinage, 50); this.f.arrows += 5;
      this.ui.bigTitle('A TRAVELLER\'S CACHE');
    }
    else if (loot === 4 && this.f.weapon < 3) { this.f.weapon++; this.ui.bigTitle(WEAPONS[this.f.weapon].name); }
    else {
      Money.add(this.f.purse, this.coinage, 200);
      this.ui.bigTitle(Money.long(200, this.coinage));
    }
    this.save();
  }

  /* What the Wheel asks for the short road: one measure of Alar and a
     great deal of money. The price climbs each time, so coin can get
     you out of a hole but never replaces the work — and it climbs from
     a base that already costs a profitable run.

     This exists because the long road has a lock in it. Damage lands as
     `hearts -= amount / 4` and a draccus hits for 14, which is three
     and a half hearts; a traveller who has not bought a heart container
     yet is killed outright by the one thing that drops the Alar to buy
     one. Coin is the way out of that loop, and it is the only sink in
     the game big enough to be worth saving for. */
  wheelPrice(kind) {
    const base = kind === 'heart' ? 360 : 300;
    const bought = this.f.wheelCoin || 0;
    const n = base * (1 + bought * 0.6);
    return Math.max(1, Math.round(n * (this.coinage === Money.VINT ? 0.75 : 1)));
  }

  pray(node) {
    const f = this.f, coinage = this.coinage;
    const have = this.localPurse;
    const vesselFull = f.maxAlar >= 3 - 1e-6;

    const grantHeart = () => {
      f.maxHearts++; f.hearts = f.maxHearts;
      this.audio.sfx('upgrade'); this.ui.bigTitle('A STRONGER BODY'); this.save();
    };
    const grantVessel = () => {
      f.maxAlar = Math.min(3, f.maxAlar + 0.4); f.alar = this.alarCap;
      this.audio.sfx('upgrade'); this.ui.bigTitle('A DEEPER ALAR'); this.save();
    };

    const opts = [];
    if (f.orbs >= 4) {
      opts.push({ label: 'HEART CONTAINER  ·  4 ALAR', run: () => { f.orbs -= 4; grantHeart(); } });
      if (!vesselFull) {
        opts.push({ label: 'ALAR VESSEL  ·  4 ALAR', run: () => { f.orbs -= 4; grantVessel(); } });
      }
    }
    const hp = this.wheelPrice('heart'), vp = this.wheelPrice('vessel');
    if (f.orbs >= 1 && have >= hp) {
      opts.push({
        label: 'HEART CONTAINER  ·  1 ALAR + ' + Money.short(hp, coinage),
        run: () => {
          f.orbs -= 1; this.paysFor(hp, coinage); f.wheelCoin = (f.wheelCoin || 0) + 1;
          grantHeart();
        },
      });
    }
    if (f.orbs >= 1 && have >= vp && !vesselFull) {
      opts.push({
        label: 'ALAR VESSEL  ·  1 ALAR + ' + Money.short(vp, coinage),
        run: () => {
          f.orbs -= 1; this.paysFor(vp, coinage); f.wheelCoin = (f.wheelCoin || 0) + 1;
          grantVessel();
        },
      });
    }

    if (!opts.length) {
      this.ui.dialog('THE IRON WHEEL',
        'Four measures of Alar will buy you something lasting. One measure '
        + 'and ' + Money.long(hp, coinage) + ' will buy the same thing, and '
        + 'the Wheel does not care which.\n\nYou have ' + f.orbs + ' and '
        + Money.carrying(f.purse, coinage) + '.');
      return;
    }
    opts.push({ label: 'NOT YET', run: () => {} });
    this.ui.choice('THE IRON WHEEL',
      'Something lasting, for something you have. ' + f.orbs + ' ALAR, '
      + Money.carrying(f.purse, coinage) + '.', opts);
  }

  /* A bed costs money, which is the first thing in this world that
     does. Saving does not: walking away still writes the file, so a
     thin purse can never lock you out of your own progress — you
     just do not get the bed, the morning, or the mending. */
  restAtInn(host) {
    const coinage = this.coinage;
    const price = this.roomPrice(coinage);
    if (this.localPurse < price) {
      this.ui.dialog(host,
        'A room is ' + Money.long(price, coinage) + ', and you have '
        + Money.carrying(this.f.purse, coinage) + '.\n\nThe bench by the '
        + 'door is free, and you are welcome to it, but you will not wake '
        + 'up any better than you lay down.');
      this.save();
      return;
    }
    this.ui.choice(host,
      'A room, a wash and a breakfast: ' + Money.long(price, coinage) + '.', [
        {
          label: 'TAKE IT  ·  ' + Money.short(price, coinage),
          run: () => {
            this.paysFor(price, coinage);
            this.sky.wakeAt(0.3);
            if (this.indoors) this.newFaces();
            this.f.hearts = this.f.maxHearts;
            this.f.alar = this.alarCap;
            this.audio.sfx('save');
            this.ui.flash('#000000', 0.9);
            this.ui.bigTitle('MORNING', 'RESTED, AND THE ROAD WAITS');
            this.save();
          },
        },
        { label: 'SLEEP ROUGH  ·  SAVE ONLY', run: () => { this.save(); } },
      ]);
  }

  /* Dearer in a city than a village, and dearer after dark, because
     the innkeeper can see you have nowhere else to go. */
  roomPrice(coinage) {
    const town = this.nearestTown();
    const base = town && town.r >= 72 ? 34 : town && town.r >= 60 ? 26 : 18;
    const late = this.sky.isNight ? 1.35 : 1;
    return Math.round(base * late * (coinage === Money.VINT ? 0.75 : 1));
  }

  revealRune(node) {
    if (node.rune.visible) return;
    node.rune.visible = true;
    node.rune.position.y = 0.3;
    if (node.cover) {
      node.cover.visible = false;
      const burst = makeBurst(0x9ad46a, 8);
      burst.position.set(node.poi.x, node.poi.y + 0.7, node.poi.z);
      this.scene.add(burst);
      this.effects.push({ kind: 'burst', obj: burst, t: 0, life: 0.6 });
    }
    if (node.ring) node.ring.visible = true;
    this.audio.sfx('rune');
    this.ui.toast('A RUNE, CUT DEEP');
  }

  takeRune(node) {
    this.f.runes[node.poi.id] = 1;
    node.obj.visible = false;
    this.f.rune++;
    this.audio.sfx('rune');
    this.ui.bigTitle('RUNE RUBBING', 'YOU HAVE ' + this.f.rune);
    this.save();
  }

  /* ============================================================
     Delves
     ============================================================ */
  enterDelve(node) {
    const poi = node.poi, archive = this.inArchive = poi.kind === POI.UNIVERSITY;
    this.inUnder = false;
    this.delveId = poi.id;
    this.delveDone = !!this.f.delves[poi.id];
    this.audio.sfx('warp');
    this.audio.setMood(archive ? 'archives' : 'delve', archive);
    this.ui.flash('#e8c89a', 0.8);

    this.stepInto(archive ? makeArchive(this.f.doorOpened) : makeDelveRoom(poi.variant), 0, archive ? START_IN.z : ROOM.start, Math.PI);
    if (archive) { this.dressRoom(this.delveRoom.userData); this._leaving = false; this._archiveRoom = ''; this.p.drawn = false; }
    (this.delveRoom.userData.frails || []).forEach((q, i) => this.setBroken({}, q, (this.f.smashed || {})[poi.id + '#' + i] !== undefined));

    const pieces = this.delveRoom.userData.pieces;
    if (pieces.combat && !this.delveDone) {
      this.delveGuard = this.spawnEnemy('sentry', 0, -5, { scene: this.delveScene, y: 0 });
    }
    if (this.delveDone) {
      if (pieces.barrier) pieces.barrier.visible = false;
      if (pieces.crackedWall) pieces.crackedWall.visible = false;
      this.delvePuzzleDone = true;
    } else {
      this.delvePuzzleDone = !pieces.barrier && !pieces.crackedWall && !pieces.combat;
    }
    if (archive) this.ui.bigTitle('THE ARCHIVES', 'EVERY BOOK THERE IS, OR NEARLY');
    else this.ui.bigTitle(DELVES[poi.variant % DELVES.length][0],
      DELVES[poi.variant % DELVES.length][1]);
  }

  /** Whoever is about when he goes down stays up there, and stands still
      until he is back. Left in the list they were held inside the walls of
      the room like anybody else, and struck him there without being seen. */
  leaveAbove() {
    this.above.enemies.push(...this.enemies.splice(0));
    this.above.projectiles.push(...this.projectiles.splice(0));
  }

  /** Put the camera at `yaw` round him now, level and at its full distance,
      rather than letting it swing there. */
  aimCamera(yaw) {
    const c = this.cam;
    c.yaw = yaw; c.pitch = 0.17; c.low = 0;
    c.lift = c.liftTo = 0; c.yawWas = null; c.fresh = true;
    c.dist = c.boom = c.want;
  }

  /** Where the doors of the Archives are in the world. */
  archiveDoors({ poi, obj }) {
    const yaw = this.yawOf(poi), [x, z] = obj.userData.doors, c = Math.cos(yaw), s = Math.sin(yaw);
    return [poi.x + x * c + z * s, poi.z - x * s + z * c];
  }

  updateDelve(dt) {
    const room = this.delveRoom;
    if (!room) return;
    if (this.indoors) { this.updateRoom(dt); return; }
    if (this.inArchive) { this.updateArchive(dt); return; }
    if (this.inUnder) { this.updateUnder(dt); return; }
    const pieces = room.userData.pieces;
    // rolling ball onto the plate
    for (const b of pieces.balls) {
      const m = b.mesh;
      const dx = m.position.x - this.p.x, dz = m.position.z - this.p.z;
      const d = Math.hypot(dx, dz);
      if (d < 1.5 && this.p.speed > 1) {
        b.vx += (dx / d) * this.p.speed * dt * 4;
        b.vz += (dz / d) * this.p.speed * dt * 4;
      }
      b.vx *= 1 - dt * 1.2; b.vz *= 1 - dt * 1.2;
      // it rolls off the walls and the altar, and he cannot walk into it
      const at = [m.position.x + b.vx * dt, m.position.z + b.vz * dt];
      pushFromRound(this.p.x, this.p.z, 1.02 + PLAYER_R, at);
      const [wx, wz] = at;
      this.pushOutOfSolids(wx, wz, 1.02, at);
      if (Math.abs(at[0] - wx) > 1e-4) b.vx *= -0.4;
      if (Math.abs(at[1] - wz) > 1e-4) b.vz *= -0.4;
      m.position.x = at[0]; m.position.z = at[1];
      at[0] = this.p.x; at[1] = this.p.z;
      if (pushFromRound(m.position.x, m.position.z, 1 + PLAYER_R, at)) {      // pinned against a wall, it stops him
        this.pushOutOfSolids(at[0], at[1], PLAYER_R, at);
        this.p.x = at[0]; this.p.z = at[1];
      }
      m.rotation.x += b.vz * dt * 1.2;
      m.rotation.z -= b.vx * dt * 1.2;
      for (const pl of pieces.plates) {
        const on = Math.hypot(m.position.x - pl.pos.x, m.position.z - pl.pos.z) < 1.7;
        pl.ring.material.color.setHex(on ? 0x6fe8ff : 0xd87a2a);
        if (on && !this.delvePuzzleDone) this.completeDelvePuzzle();
      }
    }
    if (room.userData.monkGlow) room.userData.monkGlow.scale.setScalar(1 + Math.sin(this.time * 2) * 0.08);
  }

  completeDelvePuzzle() {
    if (this.delvePuzzleDone) return;
    this.delvePuzzleDone = true;
    const pieces = this.delveRoom.userData.pieces;
    if (pieces.barrier) pieces.barrier.visible = false;
    this.audio.sfx('delve_activate');
    this.ui.toast('THE WAY OPENS');
  }

  delveInteractions(dt) {
    if (this.indoors) { this.roomInteractions(); return; }
    const p = this.p, inp = this.input;
    if (this.inArchive) { this.archiveInteractions(); return; }
    if (this.inUnder) { this.underInteractions(); return; }
    const altarD = Math.hypot(p.x - 0, p.z + 9.5);
    if (altarD < 4.2 && this.delvePuzzleDone) {
      if (this.f.delves[this.delveId]) {
        this.ui.setPrompt('CLIMB OUT', 'KeyE');
        if (inp.hit('KeyE', 'Pad_a')) this.exitDelve();
      } else {
        this.ui.setPrompt('TAKE WHAT IS HERE', 'KeyE');
        if (inp.hit('KeyE', 'Pad_a')) {
          this.f.delves[this.delveId] = 1;
          this.f.orbs++;
          this.audio.sfx('orb');
          this.ui.bigTitle('ALAR', 'YOUR WILL HOLDS ' + this.f.orbs);
          this.ui.flash('#ffe9a8', 0.7);
          this.save();
        }
      }
    }
    if (Math.hypot(p.x, p.z - 11) < 2.2) {
      this.ui.setPrompt('CLIMB OUT', 'KeyE');
      if (inp.hit('KeyE', 'Pad_a')) this.exitDelve();
    }
  }

  exitDelve(silent) {
    const venue = this.indoors;
    if (venue) this.shutRoom();
    const below = this.inUnder && !venue;
    this.inUnder = false;
    if ((this.inArchive || below) && !venue) { this.undressRoom(); this.ui.clearSpeech(); }
    this.mode = null;
    this.delveScene.remove(this.player);
    this.scene.add(this.player);
    if (this.delveRoom) { this.clearAway(this.delveRoom, this.delveScene); this.delveRoom = null; }
    for (const e of this.enemies.filter(e => e.scene === this.delveScene)) this.clearAway(e.obj, e.scene);
    this.enemies = this.enemies.filter(e => e.scene !== this.delveScene);
    for (const pr of this.projectiles.filter(p => p.scene === this.delveScene)) this.clearAway(pr.obj, pr.scene);
    this.projectiles = this.projectiles.filter(p => p.scene !== this.delveScene);
    this.enemies.push(...this.above.enemies.splice(0));
    this.projectiles.push(...this.above.projectiles.splice(0));
    this.delveGuard = null;
    const node = this.propNodes.get(this.delveId);
    if (node && this.f.delves[this.delveId]) this.litDelve(node);
    if (node && node.obj.userData.entry && !below) { node.obj.userData.entry.put(1); node.obj.userData.entry.want = 0; }      // and they swing to behind him
    const [x, z] = this.savedOverworldPos || [START.x, START.z];
    // where he was standing when he went down, with the way in behind him
    [this.p.x, this.p.z] = this.standingGround(x, z);
    this.p.y = this.standAt(this.p.x, this.p.z);
    this.p.vx = this.p.vy = this.p.vz = 0;
    this.cancelSwing();
    this.p.dodgeT = 0; this.p.hurtT = 0; this.p.state = 'idle';
    if (!silent) { this.audio.sfx(venue ? 'door' : below ? 'iron' : this.inArchive ? 'door_stone' : 'warp'); this.ui.flash(venue ? '#140c06' : '#e8c89a', 0.7); }
    this.audio.setMood(this.sky.isNight ? 'night' : 'field');
    this.terrain.prime(this.p.x, this.p.z);
    if (venue) this.p.yaw = venue.yaw;
    else if (node) this.p.yaw = Math.atan2(this.p.x - node.poi.x, this.p.z - node.poi.z);
    this.aimCamera(this.p.yaw + Math.PI);
  }

  /** Capture the pointer only under the mouse scheme; trackpads never need it,
      and some embeds refuse it outright. Dragging always works either way. */
  lockPointer() {
    if (this.input.usingTrackpad) return;
    this.input.requestLock();
  }

  /* ---------------- menus ---------------- */
  openPause(tab) { this.state = 'pause'; this.ui.openPause(this, tab); document.exitPointerLock?.(); this.audio.sfx('menu'); }
  closePause() { this.state = 'play'; this.ui.closePause(); this.lockPointer(); }
  openMap() { this.state = 'map'; this.ui.openMap(this); document.exitPointerLock?.(); this.audio.sfx('menu'); }
  closeMap() { this.state = 'play'; this.ui.closeMap(); this.lockPointer(); }

  /* ---------------- helpers for UI ---------------- */
  project(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight, behind: v.z > 1 };
  }
  get weaponName() { return WEAPONS[this.f.weapon].name; }
  get regionName() {
    if (this.indoors) return this.indoors.name;
    if (this.mode === 'delve' && this.inUnder) return nameOf(this.p.x, this.p.z);
    if (this.mode === 'delve' && this.inArchive) return (archiveRoom(this.p.x, this.p.z) || { name: 'THE ARCHIVES' }).name;
    return placeNameAt(...this.here, this.pois);
  }
}

Object.assign(Game.prototype, Bounds, Wreck, Indoors, Archive, Under, Lifts);
// it has getters, and `assign` would ask them for a number instead of keeping them
Object.defineProperties(Game.prototype, Object.getOwnPropertyDescriptors(Trade));

export { WEAPONS, ENEMY_STATS };
