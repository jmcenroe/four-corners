/* ============================================================
   INDOORS — going into places, and who is in them

   A door outside is a `venue`, which a town or an inn says it has: where it
   is, which way it looks, and the kind of room behind it. Going in builds
   the room (`rooms.js`), puts it where the delves go, and fills it with
   people a body a frame. Coming out puts him on the step.

   `this.indoors` is the venue he is in, or null. `mode` is 'delve' in
   there as well, because to the rest of the game it is the same thing: he
   is out of the world, and the world waits.
   ============================================================ */

import { makeRoom, makeShade } from './rooms.js';
import { TOWNLIGHT } from './masonry.js';
import { lengthOf } from './audio.js';
import { settle, reachHand } from './motion.js';
import { HELD, hold, reachOut, makePin, makeLute, makeFiddle, makePipe } from './instruments.js';
import { tickFire, flicker } from './fire.js';
import {
  addOutline, poseEnemy, rest, makeTraveller, makeNoble, makeThrepe, makeStanchion, makeSkarpi, makeBarkeep, makeChild, makeCup, giveMug,
} from './actors.js';
import { FISHERY } from './artificers.js';
import { MEDICA } from './physickers.js';
import { HOLLOWS } from './hollows.js';
import { MAINS } from './mains.js';
import { CRUCIBLE } from './alchemists.js';
import { DEVIS } from './devi.js';
import { MEWS } from './lodgers.js';
import * as Money from './money.js';

const THREE = window.THREE;
const PI = Math.PI, TAU = PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const _q = new THREE.Quaternion(), _e = new THREE.Euler();
const _lip = new THREE.Vector3(), _at = new THREE.Vector3(), _hold = new THREE.Vector3(), _out = new THREE.Vector3(), _h = new THREE.Quaternion(), _c = new THREE.Quaternion();
const wrap = a => { a %= TAU; return a > PI ? a - TAU : a < -PI ? a + TAU : a; };
const pick = a => a[(Math.random() * a.length) | 0];
const smooth = k => k * k * (3 - 2 * k);
const S_HAND = 1.04;        // how high two people shake hands
const MOST = 48;            // people in a room, at the very most
const DRABS_JOT = 10, DRABS_TALENT = 100;

/* ------------------------------------------------------------
   What is said in there
   ------------------------------------------------------------ */
export const ROOM_LINES = {
  patron: [
    'Sit anywhere. That one wobbles. That one also wobbles.',
    'Roads are dry, beer is wet. I have no complaints.',
    'I only came in to get out of the wind. That was at noon.',
    'They water it. Everybody waters it. Here they do it kindly.',
    'My brother says he saw a man walk into a grey stone. My brother drinks here too.',
    'Do not play corners with the one by the fire. She never loses and never smiles.',
    'You have the look of somebody with a long road behind him.',
    'If the stair creaks at night, it is the stair. Mostly it is the stair.',
    'Half the stories told in here are true. Nobody will tell you which half.',
    'There is stew. There has always been stew. I think it is the same stew.',
  ],
  quiet: [
    'Quiet tonight. It is always quiet tonight.',
    'Best kept inn for thirty miles, and four of us to sit in it.',
    'We had a man through last span who said there was fighting. There is always fighting.',
    'Iron in the pocket, that is all I say. Costs you nothing.',
    'Too many rooms, this place. He must have thought there would be more road.',
  ],
  listener: [
    'Hush. Wait for the end, then talk.',
    'I come every night, and one night in ten I hear something I take home with me.',
    'Watch their hands if you like. I watch the door. You can see who stops talking when they come in.',
    'You pay to try. That keeps out the ones who are only curious.',
    'I saw a man win his pipes here. He forgot to put his lute down. Slept with it, they say.',
    'Third gallery is for people who want to be alone. It is always full.',
    'The boy with the bad boots is the best fiddler in the city. Do not tell him.',
    'A string went on her in the middle of the hard part, and she never looked down.',
  ],
  child: [
    'You cannot talk while he talks. That is the rule. The other one is about the drab.',
    'I gave him a whole drab. I found it, so it was mine.',
    'You are too big for the floor. You can stand at the back.',
    'I want the one with the gate. I have had it four times.',
    'My mother thinks I am at the rope-walk.',
    'If you have no money he does not mind. He looks at the ceiling so you do not have to say.',
    'He does all the voices. The dead ones as well.',
    'There is a warm chimney behind the salt house. Do not tell.',
  ],
  playgoer: [
    'It is the one with the duke. It is always the one with the duke.',
    'If you stand at the rail you can see them waiting behind the curtain.',
    'She dies at the end. I have seen it nine times and I still think she might not.',
    'The villain is a baker by day. Lovely bread.',
    'Mind your purse in the yard. The other thieves are on the stage.',
    'He forgot his words last night and made up better ones.',
  ],
};
const HOSTS = {
  wayside: { who: 'THE INNKEEPER', hi: 'Come in, shut the wind out. What will it be?' },
  dock: { who: 'THE KEEPER OF THE HALF-MAST', hi: 'Wipe the salt off, and mind the children if it is their hour. What are you having?' },
  hill: { who: 'THE KEEPER OF THE TALLOW WICK', hi: 'We burn more candles than we sell beer. Sit where it is bright. What can I get you?' },
  atur: { who: 'THE KEEPER OF THE THIRD BELL', hi: 'You have until the third bell. Then the Church would like us to be quiet. What will you have?' },
  severen: { who: 'THE KEEPER OF THE UNDER STAIR', hi: 'Up the stair they drink wine and say nothing. Down here it is the other way about. What will you have?' },
  imre: { who: 'THE KEEPER OF THE SPARE STRING', hi: 'If you play, there is a corner. If you do not, there is a bar. What will it be?' },
  anker: { who: 'ANKER', hi: 'Mind the step, mind the lute, and wipe your feet if you came in by the door. What will it be?' },
  horse: { who: 'CAVERIN', hi: 'Welcome to the best house this side of the river. I say so because it is mine, and because it is true. What can I offer you?' },
  pony: { who: 'THE KEEPER OF THE GOLDEN PONY', hi: 'It is gilt, not gold. I tell everybody that on the first night, and it saves the saws. What may I bring you?' },
  hart: { who: 'THE KEEPER OF THE WHITE HART', hi: 'Good evening. He was white when he was alive as well, or so I was told by the man who sold him to me. What will you have?' },
  crown: { who: "THE KEEPER OF THE QUEEN'S CROWN", hi: 'The big chair is kept for the queen. She has not been in yet. You may sit anywhere else. What may I bring you?' },
  oak: { who: 'THE KEEPER OF THE ROYAL OAK', hi: 'Mind the roots. The tree was here first, and it does not let us forget it. In the autumn there are leaves in the soup. What will you have?' },
  holly: { who: 'THE KEEPER OF THE HOLLYBUSH', hi: 'Sit by the window, it is the best of the day. Do not lean on anything green. What may I bring you?' },
  shepherd: { who: "THE KEEPER OF THE SHEPHERD'S REST", hi: 'Shut the door after you, there are people asleep by the fire. Some of them have paid. What will it be?' },
  boar: { who: "THE KEEPER OF THE BOAR'S HEAD", hi: 'There is pork. There is also pork with an apple. Push in anywhere there is bench. What are you drinking?' },
  dog: { who: 'THE KEEPER OF THE DOG IN THE WALL', hi: 'Rub his nose on your way by, everybody does before admissions. I never heard that it helped. What are you having?' },
  staves: { who: 'THE KEEPER OF THE STAVES', hi: 'My father was a cooper, and he only knew how to build the one thing. What can I draw you?' },
  tabard: { who: 'THE KEEPER OF THE TABARD', hi: 'Every coat on that wall was left for a bill. Yours would look well by the door. What will you have?' },
  nosympathy: { who: 'THE KEEPER OF THE COLD CANDLE', hi: 'You read the sign. Beer goes from the jug to the cup by way of my hand, and in no other way whatever. What are you having?' },
  trebon: { who: 'THE INNKEEPER AT TREBON', hi: 'If you are buying, sit. If you are asking about the farm, there is the door. What will you have?' },
  levinshir: { who: 'THE KEEPER AT LEVINSHIR', hi: 'A stranger, is it? Then you had better have the good chair. Mind the barrel on the porch, it is only there because I am proud of it. What will you have?' },
  newarre: { who: 'THE BAR', hi: 'There is nobody behind the bar. There is a slate, a cloth folded square, and a jar for the money. Bast is out, as he mostly is, and would tell you to help yourself.' },
  eolian: { who: 'BEHIND THE BAR', hi: 'Keep your voice down when somebody is up. What are you drinking?' },
  playhouse: { who: 'A SELLER OF NUTS AND SMALL BEER', hi: 'Nuts, beer, nuts. It is a long second half. What will you have?' },
};
/* A place that is not an inn says for itself who is in it and what there is to
   do: `crew`, `pose`, `tick` and `touch`, with a `mood` and how much `talk`. */
const HOUSES = { fishery: FISHERY, medica: MEDICA, hollows: HOLLOWS, mains: MAINS, crucible: CRUCIBLE, devi: DEVIS, mews: MEWS };
/** Does a kind of place keep hours, and is it shut at this one? */
export const isShut = (kind, hour) => { const h = HOUSES[kind] && HOUSES[kind].hours; return !!h && (hour < h[0] || hour >= h[1]); };
const hostOf = v => HOSTS[v.kind];
/* People inside with a name. The same shape as `NAMED` in game.js, which
   takes these in as well. */
export const INSIDE = {
  stanchion: { key: 'stanchion', name: 'STANCHION', note: '<b>HAS THE MUSIC OF THE EOLIAN</b>', lines: ['Find a seat before the next one starts. I stop the drinks for nobody, but I do stop the talk.'] },
  skarpi: {
    key: 'skarpi', name: 'SKARPI', note: '<b>ONE STORY A DAY</b> · <b>SIXTH BELL, MORE OR LESS</b>',
    lines: [
      'You want one with a king in it? They all have a king in them, if you go back far enough.',
      'There was a city once that kept its gates open for three hundred years. Ask me who shut them.',
      'More stories than one can be true. It is only the tellers who cannot all be right.',
      'A man may lose his name and keep his shadow, or the other way about. I would keep the name.',
      'Seven cities, and one that remembered. I have been thirsty in the ruins of all of them.',
      'The old roads had stones along them before they had people. Think about who that was for.',
    ],
  },
  houseplayer: { key: 'houseplayer', name: 'WHOEVER IS PLAYING', note: '<b>PLAYS FOR SUPPER</b>', lines: ['I will take requests when I know more than six songs.', 'One more, and then the soup, and then one more.', 'If you know the words, keep them to yourself. Everybody knows different ones.'] },
};
/* The plays. Each is a few lines to and fro, and nobody ever sees the end. */
/** Where an actor crosses to on his lines, from his first mark: in toward the
    other, and down toward the house. */
const CROSS = [[0, 0], [-0.55, 0.40], [0.10, 0.10], [-0.35, 0.55]];

const PLAYS = [
  { name: 'THE DUKE WHO SOLD HIS NAME', lines: [
    [0, 'Who knocks so late, and wears my face to do it?'], [1, 'The man you sold, my lord. I have come about the price.'], [0, 'I had a fair one! Ten good years and rain in each of them.'],
    [1, 'And now the rain has stopped, and nobody can call you in from it.'], [0, 'Then tell me what I was. You have it there. Say it.'], [1, 'I would, but I have grown so fond of being somebody.'] ] },
  { name: 'THREE SONS AND A FERRY', lines: [
    [1, 'One coin, one crossing. That is all the law I have.'], [0, 'My brother paid you with a ring.'], [1, 'He did, and he is over there, and see how small he looks.'],
    [0, 'And if I gave you nothing but a song?'], [1, 'Then I would hear it twice, and row you halfway.'], [0, 'Halfway! What does a man do halfway?'], [1, 'Most of them learn to swim.'] ] },
  { name: 'THE MOON IN THE MILLER\'S BUCKET', lines: [
    [0, 'I have her! Wife, come look! I have her in the bucket!'], [1, 'You have a bucket. She has you.'], [0, 'I shall be rich. I shall charge the tide.'],
    [1, 'And who will grind the corn, with you up all night guarding water?'], [0, 'Hush. She moved.'], [1, 'You breathed on her, you great fool.'] ] },
];

/* Who comes to the Eolian to play, by which of them it is, and what Stanchion
   says about it. He is not told how it will go any more than the house is. */
const PLAYERS = ['Tamsel Orrin, off the Tarbean boats', 'Corrin Ashby, up from Atur on foot', 'Ysolt Verrin, who has come from Renere'];
const INTRO = [
  ['Glasses down, please. This is one for the pipes.', 'Here is NAME. The talent is paid. Now listen.'],
  ['Friends. Somebody has put a talent in my hand.', 'NAME, and going for the pipes. Be fair, and be quiet.'],
  ['You at the back can finish that later.', 'This is NAME, playing for a set of pipes tonight.'],
];
const WON = ['I stopped wiping the bar. I never stop wiping the bar.', 'Nobody has lifted a glass since you began. They are yours.', 'I have nothing to say to that. Here. Wear them.'];
const LOST = [
  ['Not tonight. But I have heard worse win.', 'Come on. The first drink is mine.'],
  ['You had them, and then you noticed you had them.', 'Come and sit down. It happens to the good ones.'],
  ['Nearly. Nearly is a long way up those steps.', 'To the bar with you. Nobody pays after that.'],
];

/* ------------------------------------------------------------
   How people hold themselves indoors
   ------------------------------------------------------------ */
/** Sit, lean, drink, clap, or watch. Every joint is written every frame.
    `table` is what his hands are on: how high the top of it is off the floor he
    is on, and how far in front of him the edge is. `floor` and `yaw` are where
    that floor is and which way the table lies, because he may have turned on
    his stool. */
export function poseGuest(rig, s) {
  const u = rig.userData, { t, own } = s, slow = Math.sin(t * 0.9 + own * 7), sway = Math.sin(t * 0.43 + own * 5);
  rest(u); if (u.spine) u.spine.rotation.set(0, 0, 0);
  const look = clamp(s.look, -1.5, 1.5);
  if (s.sit) {
    const drop = 0.10;
    u.legL.rotation.set(-PI / 2 + drop + 0.02 * slow, 0, -0.13 - own * 0.08); u.legR.rotation.set(-PI / 2 + drop, 0, 0.11 + own * 0.1);
    const tuck = own > 0.6 ? 0.28 : own > 0.3 ? -0.12 : 0.05;
    u.kneeL.rotation.x = PI / 2 - drop + tuck; u.kneeR.rotation.x = PI / 2 - drop + tuck * 0.4; u.footL.rotation.x = -tuck * 0.8; u.footR.rotation.x = -tuck * 0.3;
    u.chest.rotation.set((s.table ? 0.13 : 0.05) + slow * 0.015, look * 0.32, sway * 0.03); u.hips.rotation.set(0.04, 0, 0);
    // forearms on the knees, for anybody with no table
    u.armL.rotation.set(-0.55, 0.15, -0.16); u.elbowL.rotation.x = -0.73; u.armR.rotation.set(-0.44 + 0.05 * sway, -0.2, 0.18); u.elbowR.rotation.x = -0.77;
  } else {
    // at a rail: elbows on it, weight on one leg
    const b = 0.10;
    u.hips.rotation.set(0.20, 0, 0.05 * (own > 0.5 ? 1 : -1)); u.body.position.z = -0.06; u.chest.rotation.set(0.24 + slow * 0.012, look * 0.3, 0);
    u.legL.rotation.set(-0.26 + b * own, 0, -0.05); u.kneeL.rotation.x = 0.10 + own * 0.25; u.legR.rotation.set(-0.16, 0, 0.05); u.kneeR.rotation.x = 0.04; u.footL.rotation.x = 0.02; u.footR.rotation.x = -0.06;
    u.armL.rotation.set(-0.70, 0.2, -0.20); u.elbowL.rotation.x = -1.30; u.armR.rotation.set(-0.72, -0.2, 0.22); u.elbowR.rotation.x = -1.26;
  }
  u.neck.rotation.set(-u.chest.rotation.x * 0.8 - 0.02 - (s.up || 0), look * 0.55, sway * 0.04);
  const on = s.table || (u.mug && s.sit ? [s.sit + 0.17, 0.20] : null);          // a mug with no table is stood on his knee
  const beat = 0.5 + 0.5 * Math.sin(t * (17 + own * 5) + own * 9), loud = s.clap || 0;
  if (loud && !u.mug) for (const [arm, elbow, q] of [[u.armL, u.elbowL, -1], [u.armR, u.elbowR, 1]]) { arm.rotation.set(lerp(arm.rotation.x, -0.72, loud), lerp(arm.rotation.y, -q * (0.38 - beat * 0.24), loud), lerp(arm.rotation.z, q * 0.02, loud)); elbow.rotation.x = lerp(elbow.rotation.x, -1.35, loud); }
  else if (on) {
    const g = s.drink > 0 ? Math.sin(clamp(s.drink, 0, 1) * PI) : 0, e = g * g * (3 - 2 * g), size = rig.scale.y, yaw = s.yaw === undefined ? rig.rotation.y : s.yaw;
    u.neck.rotation.x -= 0.14 * e;
    u.chest.updateWorldMatrix(true, false);
    _c.setFromRotationMatrix(u.chest.matrixWorld).invert();
    for (const q of [-1, 1]) {
      const R = q > 0, arm = R ? u.armR : u.armL, elbow = R ? u.elbowR : u.elbowL, hand = R ? u.handR : u.handL, mug = R && u.mug, out = on[1] + (mug ? 0.095 : 0.075), side = q * 0.17;
      // thumb uppermost and fingers forward, which is also how a mug is level
      _q.copy(_c).multiply(rig.quaternion).multiply(_h.setFromEuler(_e.set(-PI / 2 - (mug ? 0.75 * e : 0), 0, 0)));
      _at.set(rig.position.x + Math.sin(yaw) * out + Math.cos(yaw) * side, (s.floor || 0) + on[0] + 0.057 * size, rig.position.z + Math.cos(yaw) * out - Math.sin(yaw) * side);
      _at.y += loud * (mug ? 0.20 + 0.03 * beat : 0.06 * beat);                   // a mug is lifted to them, and the other hand beats the table
      u.chest.worldToLocal(_at).sub(_hold.copy(u.palm).setX(q * u.palm.x).applyQuaternion(_q));
      if (mug && e) _at.lerp(_lip.set(0, -0.075, 0.150).add(u.head.position).applyQuaternion(u.neck.quaternion).add(u.neck.position).sub(_hold.copy(u.palm).add(u.mug.userData.rim).applyQuaternion(_q)), e);
      reachHand(arm, elbow, hand, _at, _out.set(q, -1, -0.2));
      hand.quaternion.copy(_h.copy(arm.quaternion).multiply(elbow.quaternion).invert().multiply(_q));
    }
  }
  settle(u, s.sit ? 'sat' : 'leaning', 0.3, s.dt);
}

/** On the floor: legs crossed, or knees up and held. `g` is how far down. */
export function poseOnFloor(rig, s) {
  const u = rig.userData, { t, own } = s, slow = Math.sin(t * 0.8 + own * 9), sway = Math.sin(t * 0.37 + own * 13), look = clamp(s.look, -1.2, 1.2);
  rest(u); u.spine.rotation.set(0, 0, 0);
  const cross = own < 0.55;
  for (const [leg, knee, foot, q] of [[u.legL, u.kneeL, u.footL, -1], [u.legR, u.kneeR, u.footR, 1]]) {
    if (cross) { leg.quaternion.setFromEuler(_e.set(-1.42, 0, 0)).multiply(_q.setFromEuler(_e.set(0, 0, q * 0.80))).multiply(_q.setFromEuler(_e.set(0, q * 1.25, 0))); knee.rotation.x = 2.05 + q * 0.12; foot.rotation.x = 0.5; }
    else { leg.rotation.set(-2.22 + q * 0.04, 0, q * 0.10); knee.rotation.x = 2.24; foot.rotation.x = 0; }
    const a = q < 0 ? u.armL : u.armR, e = q < 0 ? u.elbowL : u.elbowR;
    if (cross) { a.rotation.set(-0.62 + 0.03 * slow, 0, q * 0.20); e.rotation.x = -0.72; } else { a.rotation.set(-1.02, 0, q * 0.06); e.rotation.set(-0.72, 0, -q * 0.5); }
  }
  u.hips.rotation.set(cross ? 0.05 : -0.12, 0, 0);
  u.chest.rotation.set((cross ? 0.16 : 0.24) + slow * 0.02, look * 0.3, sway * 0.05);
  u.neck.rotation.set(-0.46 - own * 0.08, look * 0.5, sway * 0.10);       // looking up at him
  settle(u, 'floor', 0.45, s.dt);
}

export function arm(obj, what) {
  const u = obj.userData;
  let k;
  if (what === 'lute') k = makeLute();
  else if (what === 'fiddle') { const f = makeFiddle(); k = f.fiddle; k.userData.bow = f.bow; u.chest.add(f.bow); } else k = makePipe();
  u.chest.add(k); u.plays = what; u.tool = k;
}

export const Indoors = {
  poseSeated: poseGuest,

  /* ---------------- in and out ---------------- */

  /** The doors of a prop, in the world: [venue, x, z]. */
  eachVenue(node, fn) { for (const v of node.obj.userData.venues || []) fn(v, node.poi.x + v.x, node.poi.z + v.z); },

  /** Ask at every door near him. True if he is at one. */
  venueInteraction() {
    const p = this.p;
    let at = null;
    for (const node of this.propNodes.values()) {
      if (!node.obj.userData.venues || Math.hypot(node.poi.x - p.x, node.poi.z - p.z) > 130) continue;
      this.eachVenue(node, (v, x, z) => {
        const dx = p.x - x, dz = p.z - z, out = dx * Math.sin(v.yaw) + dz * Math.cos(v.yaw), across = Math.abs(dx * Math.cos(v.yaw) - dz * Math.sin(v.yaw));
        // in front of it, and not on a roof over it
        if (out > -0.6 && out < 2.1 && across < (v.wide || (v.kind === 'eolian' ? 1.7 : 1.25)) && Math.abs(p.y - this.standAt(x + Math.sin(v.yaw) * 0.8, z + Math.cos(v.yaw) * 0.8, p.y)) < 1.6) at = { ...v, x, z, node };
      });
    }
    if (!at) return false;
    const name = at.name || at.node.poi.title.toUpperCase();
    if (isShut(at.kind, this.sky.hour)) { this.ui.setPrompt('SHUT UNTIL MORNING', 'KeyE'); return true; }
    this.ui.setPrompt((at.knock ? 'KNOCK  ·  ' : 'GO IN  ·  ') + name, 'KeyE');
    if (this.input.hit('KeyE', 'Pad_a')) this.enterVenue({ ...at, name });
    return true;
  },

  /** Put `room` where the delves go and him in it at (x, z), looking `yaw`.
      Whoever was about outside stays there. The way in of every room there is. */
  stepInto(room, x, z, yaw, outside) {
    const p = this.p;
    this.mode = 'delve';
    this.savedOverworldPos = outside || [p.x, p.z, p.y];
    if (this.delveRoom) this.clearAway(this.delveRoom, this.delveScene);
    this.delveRoom = room;
    this.delveScene.add(room);
    this.leaveAbove();
    this.scene.remove(this.player);
    this.delveScene.add(this.player);
    p.x = x; p.z = z; p.y = 0;
    p.vx = p.vy = p.vz = 0; p.yaw = yaw; p.fallFrom = 0; p.grounded = true;
    this.cancelSwing();
    p.dodgeT = 0; p.hurtT = 0; p.state = 'idle'; p.aim = 0; p.bowDraw = 0;
    this.aimCamera(yaw + PI);
    this.lockTarget = null;
  },

  enterVenue(v) {
    if (v.kind === 'haven') { this.enterHaven(v); return; }
    const seed = Math.round(Math.abs(v.x * 7 + v.z * 13)) + 1;
    if (v.kind === 'eolian' && !this.payTheDoor()) return;
    const room = makeRoom(v.kind, seed), u = room.userData, far = v.step || 1.3, out = [v.x + Math.sin(v.yaw) * far, v.z + Math.cos(v.yaw) * far];
    this.inArchive = false; this.delveId = ''; this.indoors = v; u.house = HOUSES[v.kind];
    this.stepInto(room, ...u.start, [...out, this.p.y]);
    if (this.p.drawn) this.p.drawn = false;          // nobody walks into a taproom with a blade out
    this.dressRoom(u);
    this.audio.sfx('door');
    this.ui.flash('#140c06', 0.9);
    this.guests = []; this.spots = null; this.recital = null;
    this.feet = makeShade(MOST + 1); this.delveRoom.add(this.feet);
    this.show = { act: 'quiet', t: 0, n: 0, wait: 5 };
    this.moodIndoors(true);
    this.ui.bigTitle(v.name, u.house ? u.house.subtitle : { eolian: 'THEY ARE LISTENING', playhouse: 'THERE IS A PLAY TODAY', newarre: 'QUIET, AND SWEPT', dock: 'TARBEAN, WATERSIDE', hill: 'TARBEAN, HILLSIDE', atur: 'ATUR', severen: 'SEVEREN, BELOW THE SHEER', imre: 'IMRE', levinshir: 'THEY HAVE KEPT YOU A CHAIR', trebon: 'THE TALK STOPS, AND STARTS AGAIN', anker: 'BY THE UNIVERSITY', horse: 'THE BEST THIS SIDE OF THE RIVER', pony: 'IT IS NOT REAL GOLD', hart: 'WHITE STONE, AND A FIDDLE', crown: 'ONE CHAIR IS KEPT', oak: 'THE TREE WAS HERE FIRST', holly: 'GREEN ALL WINTER', shepherd: 'SOMEBODY IS ASLEEP', boar: 'PORK, AND PORK', dog: 'RUB HIS NOSE, FOR LUCK', staves: 'THE INSIDE OF A BARREL', tabard: 'COATS LEFT FOR BILLS', nosympathy: 'THE SIGN MEANS IT', wayside: 'A FIRE, AND A ROOF' }[v.kind]);
  },

  /** A jot at the door of the Eolian, once a day. Nobody is turned away for
      want of one: Deoch has a kindness for people with nothing. */
  payTheDoor() {
    const f = this.f, day = this.sky.day;
    if (f.eolianDay === day + 1) return true;
    f.eolianDay = day + 1;
    if (this.paysFor(DRABS_JOT, Money.CEALD)) this.ui.toast('A JOT AT THE DOOR');
    else this.ui.toast('DEOCH LOOKS AT YOUR PURSE, AND THEN AWAY');
    return true;
  },

  /** The light a room is seen by, over what the delves have. */
  dressRoom(u) {
    const { amb, key, scene } = this.under;
    if (!this._under) this._under = { a: amb.color.getHex(), ai: amb.intensity, k: key.color.getHex(), ki: key.intensity, at: key.position.toArray(), f: scene.fog.color.getHex(), near: scene.fog.near, far: scene.fog.far };
    amb.color.setHex(u.amb[0]); amb.intensity = u.amb[1];
    key.color.setHex(u.key[0]); key.intensity = u.key[1]; key.position.set(...u.key[2]);
    scene.fog.color.setHex(u.fog[0]); scene.background.setHex(u.fog[0]); scene.fog.near = u.fog[1]; scene.fog.far = u.fog[2];
  },
  undressRoom() {
    const { amb, key, scene } = this.under, w = this._under;
    if (!w) return;
    amb.color.setHex(w.a); amb.intensity = w.ai; key.color.setHex(w.k); key.intensity = w.ki; key.position.set(...w.at);
    scene.fog.color.setHex(w.f); scene.background.setHex(0x05070c); scene.fog.near = w.near; scene.fog.far = w.far;
    this._under = null;
  },

  /** Everything a room had in it goes with it. `exitDelve` calls this. */
  shutRoom() {
    this.newFaces();
    this.putDownLute();
    this.recital = null;
    this.ui.clearSpeech();
    this.ui.strip(null);
    this.undressRoom();
    this.audio.setRoom(0, 0);
    this.indoors = null;
  },

  /** A night has gone by: other people at the tables. */
  newFaces() {
    for (const g of this.guests) this.clearAway(g.obj, this.delveScene);
    this.guests = []; this.spots = null; this.show = { act: 'quiet', t: 0, n: 0, wait: 6 };
  },

  /* ---------------- while he is in there ---------------- */
  updateRoom(dt) {
    const u = this.delveRoom.userData, t = this.time;
    // daylight in the windows, and the lamps a little up when there is none
    this.sky.update(dt, this.camera.position, t);
    const night = this.sky.uniforms.uNight.value;
    TOWNLIGHT.value = 1;
    if (u.panes) u.panes.material.color.setHex(0xc4d6e4).lerp(_night, night);
    if (u.open) { this.under.amb.intensity = u.amb[1] * lerp(1.45, 0.8, night); this.under.key.intensity = u.key[1] * lerp(1.6, 0.3, night); }
    u.lights.forEach((l, i) => { l.intensity = l.userData.full * (u.fires.length && !i ? flicker(t) : 1); });
    tickFire(t);
    if (u.fires.length && Math.random() < dt * 2.2) this.audio.crackle(clamp(1.3 - Math.hypot(this.p.x - u.fires[0].position.x, this.p.z - u.fires[0].position.z) / 12, 0.15, 1));
    this.seatGuests();
    if (u.house) u.house.tick(this, dt);
    if (u.tale) this.runTale(dt, u.tale);
    this.runShow(dt);
    this.moveGuests(dt);
    this.shadeFeet();
    if (this.recital) this.runRecital(dt);
  },

  /** What is to be heard: somebody playing, or only people talking. */
  moodIndoors(now) {
    const { kind } = this.indoors, s = this.show, u = this.delveRoom.userData;
    const on = s.act === 'play' ? 1 : 0;
    const mood = u.house ? u.house.mood : this.recital ? 'quiet' : kind === 'eolian' ? (on ? s.what : 'quiet') : kind === 'playhouse' ? (on ? 'play' : 'quiet') : kind === 'newarre' || kind === 'dock' ? 'quiet' : 'inn';
    if (mood !== this._roomMood || now) { this.audio.setMood(mood, true); this._roomMood = mood; }
    const talk = u.house ? u.house.talk : kind === 'newarre' ? 0.1 : on && u.stage && u.stage.players !== 'house' ? 0.12 : s.act === 'intro' || s.act === 'verdict' ? 0.2 : kind === 'wayside' ? 0.45 : u.tale && this.taleHour() ? 0.35 : 0.85;
    this.audio.setRoom(this.recital ? 0.04 : talk, u.fires.length ? 1 : 0);
  },

  /** Something dark under everybody, him included. */
  shadeFeet() {
    const p = this.p, put = this.feet.userData.put;
    let n = 0;
    for (const g of this.guests) if (!g.away && n < MOST) put(n++, g.x, g.y, g.z, g.child ? 0.34 : g.sit ? 0.52 : 0.42, g.child ? 0.38 : g.sit ? 0.62 : 0.42, g.face);
    const y = this.standAt(p.x, p.z, p.y), r = 0.44 / (1 + Math.max(0, p.y - y));
    put(n++, p.x, y, p.z, r, r);
    this.feet.count = n;
  },

  /* ---------------- who is there ---------------- */
  seatGuests() {
    const u = this.delveRoom.userData, kind = this.indoors.kind;
    if (!this.spots && u.house) this.spots = u.house.crew(this, u).slice(0, MOST);
    if (!this.spots) {
      /* More of them in the evening, and as many as the machine can carry.
         They fill up from all over the room, not from one end. */
      const eve = this.sky.time > 0.62 || this.sky.time < 0.12 ? 1 : 0.7;
      const most = Math.round([10, 15, 22, 30, 38][this.perfTier] * (kind === 'eolian' || kind === 'playhouse' ? 1 : 0.55) * eve * (u.few ? 0.35 : 1));
      const all = u.spots.map(s => ({ s, k: Math.random() + (s.y > 5 ? 0.25 : 0) + (s.bar ? -0.2 : 0) })).sort((a, b) => a.k - b.k).slice(0, most).map(q => q.s);
      this.spots = [...this.company(u, kind), ...(u.tale && this.taleHour() ? this.children(u.tale) : []), ...all.map(s => ({ ...s, build: null }))];
    }
    const s = this.spots.shift();
    if (!s) return;
    const own = Math.random(), look = (Math.random() * 60) | 0;
    const obj = s.build ? s.build() : own < (kind === 'eolian' ? 0.35 : kind === 'playhouse' ? 0.2 : u.rich ? 0.35 : 0.05) ? makeNoble(look, true) : makeTraveller(look, false, true);
    addOutline(obj, 0.024);
    this.delveScene.add(obj);
    const rec = {
      obj, x: s.x, y: s.y || 0, z: s.z, wx: s.x, wz: s.z, yaw: s.yaw, face: s.yaw, own, sit: s.sit, lean: s.lean, table: s.table, phase: own * 6,
      person: s.more && s.more.actor !== undefined ? null : s.person || (kind === 'eolian' ? 'listener' : kind === 'playhouse' ? 'playgoer' : u.few ? 'quiet' : 'patron'), hp: 12, bulk: s.sit ? 0.3 : 0.4, room: true, ...s.more,
    };
    if (s.plays) arm(obj, s.plays);
    if ((rec.table || s.cup) && own < 0.75 && !s.plays) giveMug(obj.userData);
    if (rec.sit) rec.drop = rec.sit + 0.075 - obj.userData.hips.position.y * obj.scale.y;
    this.guests.push(rec);
  },

  /** The people a room always has: whoever minds the bar, and whoever is up. */
  company(u, kind) {
    const out = [], still = { fixed: true };
    if (kind !== 'newarre') { const [x, z, yaw] = u.bar; out.push({ x, z, yaw, build: kind === 'dock' ? makeBarkeep : () => makeTraveller(kind.length % 5, false, true), person: 'patron', more: { ...still, tends: true } }); }
    const S = u.stage;
    if (kind === 'eolian') {
      const [x, z, yaw] = u.host;
      out.push({ x, z, yaw, build: makeStanchion, more: { ...still, named: 'stanchion' } });
      const wings = (i, what, build, name) => out.push({ x: S.from[0], z: S.from[1] + (i - 1) * 0.5, y: S.y, yaw: S.yaw, build, plays: what, more: { ...still, actor: i, name } });
      wings(0, 'lute', () => makeTraveller(3, false, true)); wings(1, 'fiddle', () => makeTraveller(1, false, true)); wings(2, 'flute', () => makeNoble(3, true));
    } else if (kind === 'playhouse') {
      out.push({ x: -1, z: S.from[1], y: S.y, yaw: 0, build: () => makeNoble(0), more: { ...still, actor: 0 } }, { x: 1, z: S.from[1], y: S.y, yaw: 0, build: () => makeTraveller(4), more: { ...still, actor: 1 } });
    } else if (S && S.players === 'teller') out.push({ x: S.x, z: S.z, y: S.y, yaw: S.yaw, sit: S.sit, build: makeSkarpi, more: { ...still, named: 'skarpi', table: false } });
    else if (S) out.push({ x: S.x, z: S.z, y: S.y, yaw: S.yaw, sit: S.sit, build: () => makeTraveller(kind === 'atur' ? 0 : 1, false, true), plays: u.plays || (kind === 'severen' ? 'flute' : kind === 'hill' ? 'fiddle' : 'lute'), more: { ...still, named: 'houseplayer', band: true } });
    return out;
  },

  /* ---------------- the children, and who they come for ----------------
     They sit at his feet at sixth bell, more or less, until he has told the
     day's story, and then they go home by the door, those that have one. */
  taleHour() { const t = this.sky.time; return t > 0.68 && t < 0.90 && this.f.storyDay !== this.sky.day + 1; },

  children({ circle }, from = null) {
    const n = [8, 11, 14, 17, 20][this.perfTier], off = this.sky.day * 5;
    return circle.slice(0, n).map(([x, z, yaw], i) => ({
      x: from ? from[0] : x, z: from ? from[1] : z, yaw, build: () => makeChild(i + off), person: 'child',
      more: { child: true, floor: true, bulk: 0.2, low: from ? 0 : 1, seat: [x, z, yaw], wait: from ? 0.4 + i * 0.7 : 0, away: !!from },
    }));
  },

  runTale(dt, T) {
    const due = this.taleHour(), kids = this.guests.filter(g => g.child), old = this.guests.find(g => g.named === 'skarpi');
    if (!this.guests.length || this.spots.length) return;
    // the bell goes while he is in there
    if (due && !kids.length) { this.spots.push(...this.children(T, T.door[0])); return; }
    const mood = due ? 1 : 0;
    if (mood !== T.due) { T.due = mood; this.moodIndoors(); }
    for (const g of kids) {
      if (g.wait > 0) { if ((g.wait -= dt) <= 0) { if (g.away) { g.away = false; this.sendOff(g, [T.door[1], g.seat], g.seat[2]); } else { g.leaving = true; this.sendOff(g, [T.door[1], T.door[0]], 0); } } continue; }
      if (!due && !g.leaving && !g.route) { g.wait = 0.6 + Math.random() * 9; continue; }
      if (g.leaving && !g.route) { this.clearAway(g.obj, this.delveScene); g.gone = true; continue; }
      if (!g.route || g.low < 0.05) this.walkOn(g, dt);
    }
    if (kids.some(g => g.gone)) this.guests = this.guests.filter(g => !g.gone);
    /* His cup stands on its rim when it is empty. When the story is told he
       turns it over and is brought a beer. */
    if (!T.clay) { T.clay = makeCup(); T.clay.position.set(...T.cup); this.delveRoom.add(T.clay); }
    if (T.full && this.state === 'play') T.full = false;
    T.clay.rotation.x = T.full ? PI : 0; T.clay.position.y = T.cup[1] + (T.full ? 0.088 : 0);
    if (old && !old.mug && !T.full && this.f.storyDay === this.sky.day + 1) { giveMug(old.obj.userData); old.mug = true; old.own = 0.4; }
  },

  /* ---------------- what is on ----------------
     quiet, on, play, clap, off, and round again with somebody else. A play
     is the same with two people and words. One in three at the Eolian is
     somebody trying for the pipes, and Stanchion has his part in that: call,
     intro, on, play, clap, verdict, away. */
  runShow(dt) {
    const s = this.show, u = this.delveRoom.userData, S = u.stage;
    if (!S || !S.from || this.recital) return;
    const actors = this.guests.filter(g => g.actor !== undefined);
    if (actors.length < (S.players === 'play' ? 2 : 3)) return;
    s.t += dt;
    const next = act => { s.act = act; s.t = 0; this.moodIndoors(); };
    const music = S.players === 'music', free = music ? actors.filter(a => !a.route && !a.atBar) : actors;
    if (music) this.runPipes(dt, s, u, actors, next);
    if (s.act === 'quiet' && s.t > s.wait && free.length) {
      // whoever is stood with Stanchion, when it is time; or else not whoever was up last
      const hopeful = music && s.n >= (s.due || 0) && actors.find(a => a.waiting && !a.route);
      const fresh = free.filter(a => a.actor !== s.turn);
      s.trying = hopeful ? { won: Math.random() < 0.3, say: pick(INTRO), line: -1 } : null;
      s.turn = music ? (hopeful || pick(fresh.length ? fresh : free)).actor : s.n % 3; s.n++;
      if (S.players === 'play') { s.piece = PLAYS[s.turn]; s.up = actors; } else { s.up = [actors.find(a => a.actor === s.turn)]; s.what = ['lute', 'fiddle', 'flute'][s.turn]; }
      s.line = -1;
      if (s.trying) {
        // Stanchion goes ahead, and stops by the steps; the player goes behind him to the middle
        const a = s.up[0]; a.waiting = false; a.atBar = 0; s.due = s.n + 2;
        this.sendOff(s.host, [...u.walk, [S.x + 0.15, S.z + 0.95]], S.yaw);
        this.sendOff(a, [...u.walk, [S.x - 1.0, S.z + 1.2], [S.x - 0.5, S.z + 0.15], [S.x, S.z]], S.yaw, s.host);
        next('call');
      } else next('on');
    } else if (s.act === 'on' && s.t > (music ? 4 : 2.6) && !(s.trying && s.host.route && s.t < 14)) {
      if (s.piece) this.ui.toast(s.piece.name);
      next('play');
    } else if (s.act === 'play') {
      if (s.piece) {
        const i = Math.floor((s.t - 1) / 4.4);
        if (i >= s.piece.lines.length + 0.5) { this.clapFor(0.8); next('clap'); } else if (i > s.line && i >= 0 && s.piece.lines[i]) { s.line = i; const [who, what] = s.piece.lines[i]; s.says = who; if (i) actors[who].cross = (actors[who].cross || 0) + 1; this.ui.bark(actors[who], what, 4.2); }
      } else if (s.t > lengthOf(s.what) + 0.4) {
        this.clapFor(s.trying && !s.trying.won ? 0.55 : 1);
        if (s.trying) this.sendOff(s.host, [...u.walk.slice(-2), [S.x + 0.05, S.z + 0.80]], PI);
        next('clap');
      }
    } else if (s.act === 'clap' && !s.trying && s.t > 4) next('off');
    else if (s.act === 'off' && s.t > 2.6) { s.up = null; s.wait = 9 + Math.random() * 8; next('quiet'); }
    /* To the front of the stage, and back behind the cloth. A mark stays put
       until there is a line to cross on: when it drifted, every other frame
       was a step two centimetres long, and he spun round to take it. */
    const pair = S.players === 'play';
    for (const a of actors) {
      const on = s.up && s.up.includes(a) && s.act !== 'quiet', out = on && s.act !== 'off', side = a.actor ? 1 : -1;
      if (music) {
        // up when he is there to play it, and down at his side to walk with
        const up = !a.route && !a.atBar && (s.act === 'play' || s.act === 'clap' && s.t < 2 || s.act === 'on' && Math.abs(a.x - S.x) < 0.4);
        a.carry = clamp((a.carry ?? 1) + (up ? -dt : dt) / 0.9, 0, 1);
        if (a.route || a.atBar) { a.away = false; a.obj.visible = true; continue; }
      }
      if (!on) a.cross = 0;
      const [cx, cz] = CROSS[(a.cross || 0) % CROSS.length];
      const tx = out ? S.x + (pair ? side * (1.3 + cx) : 0) : pair ? side * 0.3 : S.from[0];
      const tz = out ? S.z + (pair ? cz : 0) : pair ? S.from[1] - 1.0 : S.from[1] + (a.actor - 1) * 0.5;
      const dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz);
      // up to a walk, and down out of it as he gets there
      const top = s.act === 'play' && d > 0.15 ? clamp(Math.cos(Math.atan2(dx, dz) - a.face), 0.1, 1) : 1.6, pace = Math.min(top, (a.pace || 0) + 4 * dt, Math.sqrt(5 * d) + 0.05), go = Math.min(d, dt * pace);
      a.pace = d > 1e-3 ? pace : 0;
      if (a.pace) { a.x += dx / d * go; a.z += dz / d * go; }
      a.yaw = d > 0.15 ? Math.atan2(dx, dz) : pair && on ? -0.75 * side : s.act === 'verdict' ? (s.trying.toHouse ? S.yaw : 0) : S.yaw;
      a.obj.visible = !!on; a.away = !on;
    }
  },

  /* ---------------- somebody after the pipes ---------------- */
  /** Set a person walking through a list of places, to stand looking `yaw`. */
  sendOff(g, route, yaw, after = null) { g.route = route.map(q => q); g.then = yaw; g.after = after; g.stuck = 0; },

  /** One step along it. He waits for whoever he follows, and for a while for
      anybody who is stood in his way. */
  walkOn(g, dt) {
    if (!g.route) return;
    const [x, z] = g.route[0], last = g.route.length === 1, dx = x - g.x, dz = z - g.z, d = Math.hypot(dx, dz), p = this.p;
    if (d < (last ? 0.02 : 0.18)) {
      g.route.shift();
      if (last) { g.route = null; g.pace = 0; g.yaw = g.then; g.after = null; }
      return;
    }
    g.yaw = d > 0.05 ? Math.atan2(dx, dz) : g.yaw;
    const hx = p.x - g.x, hz = p.z - g.z, h = Math.hypot(hx, hz), barred = h < 1.0 && Math.abs(p.y - g.y) < 1 && hx * dx + hz * dz > 0.3 * h * d;
    g.stuck = barred ? g.stuck + dt : Math.max(0, g.stuck - dt * 0.3);
    const behind = g.after && g.after.route && Math.hypot(g.after.x - g.x, g.after.z - g.z) < 1.25;
    const top = behind || barred && g.stuck < 3 ? 0 : 1.5 * clamp(Math.cos(g.yaw - g.face), 0.1, 1);
    g.pace = Math.min(top, (g.pace || 0) + 4 * dt, last ? Math.sqrt(5 * d) + 0.05 : 9);
    const go = Math.min(d, g.pace * dt);
    g.x += dx / d * go; g.z += dz / d * go; g.y = this.standAt(g.x, g.z, g.y + 0.2);
  },

  /** Back behind the cloth, where nobody saw him come from. */
  toTheWings(a) {
    const S = this.delveRoom.userData.stage;
    a.x = S.from[0]; a.z = S.from[1] + (a.actor - 1) * 0.5; a.y = S.y; a.yaw = a.face = S.yaw; a.pace = 0;
    a.route = null; a.atBar = 0; a.waiting = a.leaving = false; a.carry = 1; a.away = true; a.obj.visible = false;
  },

  runPipes(dt, s, u, actors, next) {
    const S = u.stage, k = s.trying, host = s.host = this.guests.find(g => g.named === 'stanchion'), a = s.up && s.up[0];
    if (!host) return;
    for (const g of [host, ...actors]) this.walkOn(g, dt);
    // a drink at the bar, and then home by the door like anybody
    for (const g of actors) if (g.atBar && !g.route) {
      if (g.leaving) this.toTheWings(g); else if (!g.waiting && (g.atBar += dt) > 30) { g.leaving = true; this.sendOff(g, u.leave, 0); }
    }
    /* Whoever is next for the pipes is at the bar with him well before. The
       first is there already; the rest come in by the door when there is room. */
    if (!k && !actors.some(g => g.atBar || g.route)) {
      const able = actors.filter(g => !g.pin && g.away), other = able.filter(g => g.actor !== s.turn), g = pick(other.length ? other : able);
      if (g) {
        const [x, z, yaw] = u.beside, way = [...u.leave].reverse();
        g.waiting = true; g.atBar = 1; g.y = 0;
        if (s.n) { [g.x, g.z] = way[0]; g.face = PI; this.sendOff(g, [...way, [x, z]], yaw); } else { g.x = x; g.z = z; g.yaw = g.face = yaw; }
      }
    }
    host.onStage = k && (s.act === 'intro' || s.act === 'verdict');
    if (!k) return;
    const say = (i, at, text) => { if (k.line < i && s.t > at) { k.line = i; this.ui.bark(host, text.replace('NAME', PLAYERS[a.actor]), 4.0); } };
    if (s.act === 'call' && (!host.route && !a.route || s.t > 45)) { k.line = -1; next('intro'); }
    else if (s.act === 'intro') {
      say(0, 0.5, k.say[0]); say(1, 5.0, k.say[1]);
      if (s.t > 9.2) { this.sendOff(host, [...u.walk.slice(-2).reverse(), u.walk[u.walk.length - 3]], -2.5); next('on'); }
    } else if (s.act === 'clap' && s.t > 2.6 && (!host.route || s.t > 20)) { k.line = -1; k.words = pick(k.won ? WON : LOST); next('verdict'); }
    else if (s.act === 'verdict') {
      const { t } = s;
      if (k.won) {
        say(0, 0.4, k.words);
        if (t > 4.4 && !a.pin) { a.pin = makePin(a.obj.userData); this.audio.sfx('orb'); }
        if (t > 6.2 && !k.toHouse) { k.toHouse = true; this.clapFor(1.2); }
      } else { say(0, 0.4, k.words[0]); say(1, 4.7, k.words[1]); }
      if (t > (k.won ? 10.4 : 7.6)) {
        const down = [...u.walk].reverse(), [x, z, yaw] = u.beside;
        this.sendOff(host, [...down, u.host], u.host[2]); this.sendOff(a, [...down, [x, z]], yaw, host);
        a.atBar = 1; next('away');
      }
    } else if (s.act === 'away' && !host.route && !a.route) { s.up = s.trying = null; s.wait = 7 + Math.random() * 6; next('quiet'); }
  },

  /** What two people do with their hands and backs over a set of pipes. */
  poseVerdict(g) {
    const s = this.show, k = s && s.trying, a = s && s.up && s.up[0], host = s && s.host;
    if (!k || s.act !== 'verdict' || g !== host && g !== a) return;
    const t = s.t, over = (from, to, soft = 0.5) => { const q = clamp(Math.min(t - from, to - t) / soft, 0, 1); return q * q * (3 - 2 * q); };
    if (k.won) {
      const shake = over(2.4, 5.8);
      if (shake) reachOut(g.obj, (host.x + a.x) / 2, S_HAND + g.y + Math.sin(clamp(t - 3.0, 0, 2.2) / 2.2 * TAU * 4) * 0.035, (host.z + a.z) / 2, shake);
      const bow = g === a ? over(7.0, 9.6, 0.9) : 0, q = g.obj.userData;
      if (bow) { q.chest.rotateX(0.85 * bow); q.neck.rotateX(0.25 * bow); }
    } else if (g === host) { const pat = over(1.0, 4.4, 0.6); if (pat) { g.obj.userData.chest.rotateX(0.22 * pat); reachOut(g.obj, a.x + 0.19, a.y + 1.31, a.z + 0.10, pat, true); } }
  },

  /** The house shows what it thought. `k` is how much of it liked it. */
  clapFor(k) { for (const g of this.guests) if (!g.fixed || g.named === 'stanchion') g.clapT = g.own < k ? 2.6 + g.own * 1.6 : 0; if (k > 0) this.audio.applause(k * clamp(this.guests.length / 16, 0.4, 1.2), 3.8); },

  moveGuests(dt) {
    const s = this.show, u = this.delveRoom.userData, S = u.stage, p = this.p, t = this.time;
    const front = this.recital ? { x: S.x, z: S.z, y: S.y } : s && s.act !== 'quiet' && s.act !== 'away' && S ? S : u.tale && this.taleHour() ? S : null;
    for (const g of this.guests) {
      if (g.away) continue;
      g.clapT = Math.max(0, (g.clapT || 0) - dt);
      const near = g.look > 0 && Math.abs(p.y - g.y) < 2, tx = near ? p.x : front ? front.x : g.x + Math.sin(g.yaw + Math.sin(t * 0.11 + g.own * 30) * 0.8), tz = near ? p.z : front ? front.z : g.z + Math.cos(g.yaw + Math.sin(t * 0.11 + g.own * 30) * 0.8);
      const want = Math.hypot(tx - g.x, tz - g.z) > 0.2 ? wrap(Math.atan2(tx - g.x, tz - g.z) - g.face) : 0;
      if (u.house && u.house.pose(this, g, dt, want)) continue;
      if (g.floor) {
        g.low = clamp(g.low + (g.route ? -dt : dt) / 0.6, 0, 1);
        const down = g.low > 0.02 && !g.pace, want2 = wrap(Math.atan2((front || S).x - g.x, (front || S).z - g.z) - g.face), k = smooth(g.low), scale = g.obj.scale.y;
        g.face += clamp(wrap(g.yaw - g.face) * (1 - Math.exp(-7 * dt)), -6 * dt, 6 * dt);
        g.phase += dt * (g.pace ? g.pace * 3.6 : 0.6);
        g.wx = g.x; g.wz = g.z;
        g.obj.position.set(g.x, g.y + (0.085 - g.obj.userData.hips.position.y) * scale * k, g.z); g.obj.rotation.y = g.face;
        if (down) poseOnFloor(g.obj, { t, dt, own: g.own, look: near ? clamp(want, -1.2, 1.2) : want2 });
        else poseEnemy(g.obj, { t: t + g.own * 9, dt, speed: g.pace || 0, phase: g.phase, yaw: 0, attack: 0, alert: false, squash: 0 });
        continue;
      }
      if (g.sit || g.lean) {
        /* A man on a stool turns on it; one on a bench turns his head. */
        const turn = g.sit && g.table && front && !near ? clamp(want, -0.9, 0.9) : 0;
        g.face += wrap(g.yaw + turn - g.face) * (1 - Math.exp(-1.6 * dt));
        g.eye = (g.eye || 0) + (clamp(want, -1.5, 1.5) - (g.eye || 0)) * (1 - Math.exp(-3 * dt));
        const cup = (t * 0.09 + g.own * 5) % 1, drink = g.obj.userData.mug && !g.clapT && g.own < 0.75 && cup < 0.16 ? cup / 0.16 : 0;
        const up = front && g.y < 1 ? clamp(Math.atan2(front.y + 1.4 - 1.2, 6), 0, 0.2) : 0;
        g.obj.position.set(g.x, g.y + (g.sit ? g.drop : 0), g.z); g.obj.rotation.y = g.face;
        poseGuest(g.obj, { t, dt, own: g.own, sit: g.sit, table: g.table, floor: g.y, yaw: g.yaw, look: g.eye, up: g.lean && front ? -clamp((g.y - front.y) / 14, 0, 0.35) : up, clap: g.plays ? 0 : clamp(g.clapT * 2, 0, 1), drink });
      } else {
        if (g.tends && u.counter) {                    // whoever minds a long bar comes down it to him
          const c = u.counter, to = p.y < 1 ? this.counterAt(c) : null, a = (Math.atan2(g.x, g.z) + TAU) % TAU, far = to === null ? 0 : clamp(to, c.a0 + 0.08, c.a1 - 0.08) - a;
          const go = clamp(far, -dt * 0.24, dt * 0.24), b = a + go;
          g.pace = Math.abs(far) > 0.02 ? Math.abs(go) * 10 / Math.max(dt, 1e-4) : 0;
          if (g.pace) { g.x = Math.sin(b) * 10; g.z = Math.cos(b) * 10; }
          g.yaw = g.pace ? b + Math.sign(go) * PI / 2 : b + PI;
        }
        const sx = g.x + (g.shoveX || 0), sz = g.z + (g.shoveZ || 0), face = near && g.actor === undefined && !g.route && !g.onStage ? Math.atan2(p.x - sx, p.z - sz) : g.yaw;
        const most = g.actor === undefined && g.named !== 'stanchion' ? 99 : 4.5 * dt;      // nobody spins on his heel in front of a house
        g.face += clamp(wrap(face - g.face) * (1 - Math.exp(-7 * dt)), -most, most);
        g.phase += dt * (g.pace ? g.pace * 2.8 : 0.6);
        g.obj.position.set(sx, g.y, sz); g.obj.rotation.y = g.face; g.wx = sx; g.wz = sz;
        poseEnemy(g.obj, { t: t + g.own * 9, dt, speed: g.pace || 0, phase: g.phase, yaw: 0, attack: 0, alert: false, squash: 0 });
        const q = g.obj.userData;
        if (S && S.players === 'play' && g.actor !== undefined) {      // he talks with his arms
          /* Into it and out of it by degrees. `talk` is how far his arms have
             left the pose he was put in, `k` how much of the talking is his. */
          const ease = (v, to, r) => v + (to - v) * (1 - Math.exp(-r * dt)), mine = s.act === 'play' && s.says === g.actor;
          g.talk = ease(g.talk || 0, s.act === 'play' ? 1 : 0, 4); g.mine = ease(g.mine || 0, mine ? 1 : 0, 4);
          const k = 0.25 + 0.75 * g.mine, w = Math.sin(t * 2.1 + g.actor), v = Math.sin(t * 1.3);
          const to = (j, x, y, z) => j.quaternion.slerp(_q.setFromEuler(_e.set(x, y, z)), g.talk);
          to(q.armL, -0.5 * k - 0.5 * k * w, 0.2, -0.35 * k); to(q.elbowL, -0.5 - 0.4 * k * v, 0, 0);
          to(q.armR, -0.7 * k + 0.4 * k * v, -0.2, 0.4 * k); to(q.elbowR, -0.5 + 0.3 * k * w, 0, 0);
          to(q.neck, g.mine * (-0.1 + 0.05 * w), 0, 0);
        }
      }
      const q = g.obj.userData;
      if (q.plays) { const busy = q.busy = lerp(q.busy || 0, g.band || s.act === 'play' ? 1 : 0, 1 - Math.exp(-5 * dt)); hold(q, t * { lute: 1.4, fiddle: 1.2, flute: 1.6 }[q.plays], busy, smooth(g.carry || 0)); }
      if (s && s.trying) this.poseVerdict(g);
    }
  },

  /* ---------------- what he can do there ---------------- */
  roomInteractions() {
    const p = this.p, inp = this.input, u = this.delveRoom.userData;
    if (this.recital) return;
    const use = (label, fn) => { this.ui.setPrompt(label, 'KeyE'); if (inp.hit('KeyE', 'Pad_a')) fn(); };
    if (p.y < 0.5 && Math.hypot(p.x - u.out[0], p.z - u.out[1]) < (this.indoors.kind === 'eolian' || this.indoors.kind === 'playhouse' ? 2.3 : 1.5)) { use('STEP OUTSIDE', () => this.exitDelve()); return; }
    if (u.house) { if (!u.house.touch(this, u, use)) this.folkInteraction(); return; }
    const T = u.tale, old = T && this.guests.find(g => g.named === 'skarpi'), to = old ? Math.hypot(p.x - old.x, p.z - old.z) : 9;
    if (old && to < 2.3 && to < Math.hypot(p.x - u.bar[0], p.z - u.bar[1])) { use(this.f.storyDay === this.sky.day + 1 || this.pieceForSkarpi() ? 'SPEAK TO SKARPI' : 'ASK FOR A STORY', () => this.askSkarpi(old)); return; }
    // the bar is wider than a man's reach, and so is whoever stands behind it
    const [bx, bz] = u.bar, at = this.guests.find(g => g.tends), d = Math.hypot(p.x - bx, p.z - bz);
    const who = this.nearestPerson(1.6);
    if (p.y < 1 && (u.counter ? this.counterAt(u.counter) !== null : d < 2.5) && (!who || who.tends)) { use(at ? 'ASK AT THE BAR' : 'THE BAR', () => this.atBar(at)); return; }
    this.folkInteraction();
  },

  /** Where along a bent bar he is standing, or null if he is not at it. */
  counterAt({ r, a0, a1 }) {
    const { x, z } = this.p, a = (Math.atan2(x, z) + TAU) % TAU, d = r - Math.hypot(x, z);
    return d > 0 && d < 1.9 && a > a0 && a < a1 ? a : null;
  },

  atBar(rec) {
    const { kind, name } = this.indoors, H = hostOf(this.indoors), coin = this.coinage, f = this.f, inn = kind !== 'eolian' && kind !== 'playhouse';
    const k = coin === Money.VINT ? 0.75 : 1, cup = Math.max(1, Math.round(4 * k)), dish = Math.max(1, Math.round(9 * k));
    const buy = (cost, what, run) => ({ label: what + '  ·  ' + Money.short(cost, coin), run: () => {
      if (!this.paysFor(cost, coin)) { this.audio.sfx('error'); this.ui.toast('NOT WITH WHAT YOU ARE CARRYING'); return; }
      run(); this.audio.sfx('talent'); this.save();
    } });
    const opts = [];
    if (inn) opts.push({ label: 'A ROOM FOR THE NIGHT', run: () => this.restAtInn(H.who) });
    opts.push(buy(cup, kind === 'playhouse' ? 'SMALL BEER' : kind === 'eolian' ? 'CINNAMON MEAD' : 'SOMETHING TO DRINK', () => { f.alar = this.alarCap; this.ui.toast('IT WARMS YOU THROUGH'); }));
    opts.push(buy(dish, kind === 'playhouse' ? 'HOT NUTS' : 'SOMETHING TO EAT', () => { f.hearts = Math.min(f.maxHearts, f.hearts + 1); this.ui.toast('BETTER'); }));
    const song = this.songAt(name);
    if (song) opts.unshift(song);
    if (inn) {
      if (this.bountyOwed()) opts.unshift({ label: 'ABOUT THE BOUNTY ON ' + this.bountyOwed().name, run: () => this.payBounty() });
      if (this.jobEndsHere()) opts.unshift({ label: f.job.kind === 'camp' ? 'THAT CAMP IS QUIET NOW' : 'I HAVE A PARCEL FOR THIS TOWN', run: () => this.endJob(H.who) });
      else opts.push({ label: 'IS THERE ANY WORK?', run: () => this.askForWork(H.who) });
    }
    if (inn && kind !== 'newarre') opts.push({ label: 'WHAT IS THE NEWS?', run: () => this.newsAt(rec, name) });
    opts.push({ label: 'NOTHING JUST NOW', run: () => {} });
    this.ui.choice(H.who, H.hi + '\n\nYou are carrying ' + Money.carrying(f.purse, coin) + '.', opts);
  },

  /** One piece of news from each house a day, and it goes on the map. */
  newsAt(rec, name) {
    const f = this.f, day = this.sky.day + 1, heard = f.news || (f.news = {});
    const say = text => this.ui.speech(rec, hostOf(this.indoors).who, text, this.folkNote(rec));
    if (heard[name] === day) { say('You have had all there is today. Ask me tomorrow, when somebody else has been through.'); return; }
    heard[name] = day;
    const [x, z] = this.here, known = q => f.seen[Math.round(q.x / 128) + ',' + Math.round(q.z / 128)];
    const about = this.pois.filter(q => q.title && !known(q) && Math.hypot(q.x - x, q.z - z) < 1600).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
    const q = about[(Math.random() * Math.min(4, about.length)) | 0];
    if (!q) { say('Nothing new under the sun, and precious little under the moon.'); this.save(); return; }
    this.revealAround(q.x, q.z, 4); this.ui.mapDirty = true;
    const way = { N: 'north', NE: 'north-east', E: 'east', SE: 'south-east', S: 'south', SW: 'south-west', W: 'west', NW: 'north-west' }[this.compass(q.x - x, q.z - z)];
    say(pick(['A carter was in who had come by ', 'Two men were arguing over ', 'Somebody left without paying, and was going to ']) + q.title + ', off to the ' + way + '. I will mark it for you.');
    this.save();
  },

  /* ---------------- the Eolian ---------------- */
  askStanchion(rec) {
    const f = this.f, s = this.show, today = f.playedDay === this.sky.day + 1, busy = s.act !== 'quiet';
    const talk = t => this.ui.speech(rec, 'STANCHION', t, INSIDE.stanchion.note);
    if (busy) { talk('After this one. You do not talk business over somebody\'s music, not in here.'); return; }
    if (today) { talk(f.pipes ? 'You have given them one tonight. Leave them wanting it.' : 'Once a night, and you have had yours. Come back tomorrow with it mended.'); return; }
    if (f.pipes) {
      this.ui.choice('STANCHION', 'There he is, with his pipes on. The house is asking if you will play.\n\nDrinks are mine if you do.', [
        { label: 'GIVE THEM ONE', run: () => this.startRecital(rec) }, { label: 'NOT TONIGHT', run: () => {} }]);
      return;
    }
    this.ui.choice('STANCHION',
      'So you want to try for your pipes. A talent to go up, and you do not get it back. That is not for me, it is so you will think about it.\n\n'
      + 'Play one song, and play it well. If the house and I agree, you have a set of silver pipes and this is your place for life. There is a lute behind the bar if you came without.', [
        { label: 'PAY THE TALENT AND GO UP', run: () => {
          if (!this.paysFor(DRABS_TALENT, Money.CEALD)) { this.audio.sfx('error'); talk('That is not a talent. Come back when it is.'); return; }
          this.audio.sfx('talent'); this.startRecital(rec);
        } },
        { label: 'WHAT ARE THEY LIKE, TO PLAY FOR?', run: () => talk('Kind to a player who is nervous. Not kind to one who is bored. Hit your notes as they come to the mark, and if anything goes wrong, do not stop.') },
        { label: 'ANOTHER NIGHT', run: () => {} }]);
  },

  /** He plays. A press for each note as it comes to the mark, on whatever
      he has under his thumb; and two thirds of the way in, a string goes. */
  startRecital(rec) {
    const p = this.p, S = this.delveRoom.userData.stage;
    this.f.playedDay = this.sky.day + 1;
    const beat = 60 / 92, notes = [];
    let t = 3.2, snapAt = 0;
    TUNE.forEach((bar, i) => {
      if (i === SNAP_BAR) { snapAt = t; t += beat * 3; }
      for (const [m, b] of bar) { notes.push({ t, m, dur: b * beat, hit: 0 }); t += b * beat; }
    });
    this.recital = { t: 0, notes, snapAt, snapped: false, beat, bar: 0, next: 0, strays: 0, end: t + 0.6, rec };
    this.show.act = 'quiet'; this.show.t = 0; this.show.up = null;
    for (const g of this.guests) if (g.actor !== undefined) this.toTheWings(g);
    p.x = S.x; p.z = S.z; p.y = S.y; p.vx = p.vy = p.vz = 0; p.yaw = S.yaw; p.drawn = false; p.state = 'idle'; p.grounded = true;
    arm(this.player, 'lute');
    this.input.consume('KeyE', 'Pad_a', 'Mouse0', 'Space', 'Enter');
    this.ui.clearSpeech();
    this.aimCamera(S.yaw + PI);
    this.moodIndoors(true);
    this.ui.bigTitle('THE HOUSE GOES QUIET', 'PLAY EACH NOTE AS IT REACHES THE MARK');
  },

  runRecital(dt) {
    const r = this.recital, a = this.audio, inp = this.input, now = a.ctx ? a.ctx.currentTime : 0;
    r.t += dt;
    const hz = m => 440 * Math.pow(2, (m - 69) / 12);
    let press = false;
    for (const c of ['KeyE', 'Space', 'KeyJ', 'Enter', 'Mouse0', 'Pad_a']) if (inp.hit(c)) press = true;
    inp.consume('KeyJ', 'Mouse0', 'Space');
    if (!r.snapped && r.t >= r.snapAt) {
      r.snapped = true; a.sfx('string'); this.cam.shake = 0.2; r.wince = 1;
      this.ui.toast('A STRING GOES  ·  KEEP PLAYING');
    }
    // his thumb goes on by itself, under the tune
    const first = r.notes[0].t;
    if (r.t > first && r.t < r.end - 1 && !(r.snapped && r.t < r.snapAt + r.beat * 3)) {
      const b = Math.floor((r.t - first) / r.beat);
      if (b !== r.bar) { r.bar = b; if (a.ctx) a._pluck(hz([38, 45, 41, 45, 36, 43, 40, 43][b % 8]), now, 0.9, 0.045, 0.7); }
    }
    if (press) {
      let best = null, bd = 0.2;
      for (const n of r.notes) if (!n.hit && Math.abs(n.t - r.t) < bd) { bd = Math.abs(n.t - r.t); best = n; }
      if (best) {
        best.hit = bd < 0.09 ? 2 : 1; best.at = r.t;
        if (a.ctx) a.sound('lute', hz(best.m), now, best.dur, best.hit === 2 ? 1.3 : 1, 1);
      } else if (r.t > first - 0.5) { r.strays++; if (a.ctx) a.sound('lute', hz(56), now, 0.12, 0.4, 0.4); }
    }
    for (const n of r.notes) if (!n.hit && r.t > n.t + 0.2) n.hit = -1;
    r.wince = Math.max(0, (r.wince || 0) - dt);
    this.ui.strip(r, this);
    if (r.t > r.end) this.endRecital();
  },

  endRecital() {
    const r = this.recital, f = this.f, good = r.notes.filter(n => n.hit > 0).length;
    const share = clamp((good - r.strays * 0.5) / r.notes.length, 0, 1), won = share >= WINS;
    this.recital = null;
    this.ui.strip(null);
    this.putDownLute();
    this.moodIndoors(true);
    this.show.t = 0; this.show.wait = 12;
    this.clapFor(won ? 1.2 : 0.45);
    if (!f.pipes) {
      if (won) {
        f.pipes = 1;
        this.audio.sfx('orb'); this.ui.flash('#ffe9a8', 0.5);
        this.ui.bigTitle('SILVER PIPES', 'YOU HAVE A PLACE HERE FOR LIFE');
      } else this.ui.bigTitle('NOT TONIGHT', good + ' OF ' + r.notes.length + '. THEY WANTED YOU TO HAVE IT');
    } else {
      const pay = Math.round(8 + share * 32);
      this.takeCoin(pay, Money.CEALD);
      f.alar = this.alarCap;
      this.ui.bigTitle(won ? 'THEY WANT ANOTHER' : 'KINDLY RECEIVED', good + ' OF ' + r.notes.length);
    }
    this.save();
  },

  putDownLute() {
    const u = this.player.userData;
    if (!u.tool) return;
    this.clearAway(u.tool, u.chest); u.tool = u.plays = null;
  },

  /** His own arms, once `posePlayer` has done with the rest of him. */
  holdLute() {
    const u = this.player.userData, r = this.recital;
    HELD.lute(u, u.tool, r.t / r.beat * 0.5, r.t > 2.8 && !r.wince ? 1 : 0);
    u.neck.rotation.x = r.wince ? 0.35 : 0.16; u.neck.rotation.y = 0.15 * Math.sin(r.t * 0.7);
  },

  /** He is seen from the house while he plays. */
  watchRecital(dt) {
    const { from, at } = this.delveRoom.userData.view, r = this.recital, c = this.camera, w = Math.sin(r.t * 0.11) * 0.9;
    c.position.set(from[0], from[1], from[2] + w); c.lookAt(at[0], at[1], at[2]);
    c.updateMatrixWorld();
  },

  /* ---------------- the Half-Mast ---------------- */
  askSkarpi(rec) {
    const f = this.f, day = this.sky.day + 1, coin = this.coinage;
    const pot = this.pieceForSkarpi();
    if (f.storyDay === day && pot) { this.ui.choice('SKARPI', 'One story a day, and you have had it. But you are holding something, and you did not come here to drink.', [pot, { label: 'ANOTHER TIME', run: () => {} }]); return; }
    if (f.storyDay === day) { this.ui.speech(rec, 'SKARPI', pick(INSIDE.skarpi.lines), INSIDE.skarpi.note); return; }
    const T = this.delveRoom.userData.tale, kids = this.guests.some(g => g.child && !g.away);
    const tell = ([title, text], coined) => {
      f.storyDay = day; f.stories = (f.stories || 0) + 1; T.full = true; T.clay.rotation.x = PI; T.clay.position.y = T.cup[1] + 0.088;
      this.ui.dialog(title, text);
      const w = coined && this.nearestWaystone();
      if (w) { this.revealAround(w.x, w.z, 4); this.ui.mapDirty = true; this.ui.toast('HE DREW IT IN SPILLED WINE  ·  A GREYSTONE ON YOUR MAP'); }
      this.save();
    };
    const asked = story => this.ui.choice('SKARPI', 'He looks at the cup, and then at the ceiling, for as long as it takes. A small coin goes on the bar, if you have one to spare. If you have not, he will tell it anyway.', [
      { label: 'PUT ONE DOWN  ·  ' + Money.short(1, coin), run: () => { const paid = this.paysFor(1, coin); if (paid) this.audio.sfx('talent'); else this.ui.toast('NOTHING TO SPARE'); tell(story, paid); } },
      { label: 'I HAVE NONE TO SPARE', run: () => tell(story, false) }]);
    this.ui.choice('SKARPI', kids
      ? 'Every child on the floor is shouting for a different one. He lets them, until they have worn themselves out, and then he looks over their heads at you.\n\nWell? What would you like to hear?'
      : 'He is as thin and brown as a strip of old leather, up on the tall stool with his back to the bar. By his elbow there is a wide clay cup, standing upside down.\n\nThe children come at sixth bell, more or less. But one of you is enough. What would you like to hear?',
      [...(pot ? [pot] : []), ...STORIES.map(q => ({ label: q[0], run: () => asked(q) })), { label: 'ANOTHER TIME', run: () => {} }]);
  },
};

/* What he plays: a note and how many beats it has. The top string goes
   before the last bars, which stay below it. */
const TUNE = [
  [[62, 1], [65, 1], [69, 1.5], [67, 0.5]], [[65, 1], [64, 0.5], [65, 0.5], [62, 2]],
  [[69, 1], [70, 0.5], [69, 0.5], [67, 1], [65, 1]], [[64, 1], [67, 1], [69, 2]],
  [[74, 1], [72, 0.5], [70, 0.5], [69, 1], [65, 1]], [[67, 0.5], [69, 0.5], [70, 1], [69, 1], [67, 1]],
  [[65, 0.5], [67, 0.5], [69, 0.5], [65, 0.5], [64, 1], [61, 1]], [[62, 1], [65, 1], [69, 1], [74, 1]],
  [[57, 1], [62, 0.5], [64, 0.5], [65, 1], [62, 1]], [[64, 0.5], [65, 0.5], [67, 0.5], [64, 0.5], [60, 1], [64, 1]],
  [[65, 0.5], [64, 0.5], [62, 0.5], [57, 0.5], [58, 1], [61, 1]], [[62, 3]],
];
const SNAP_BAR = 8, WINS = 0.75;

const STORIES = [
  ['LANRE', 'Everybody asks for that one, and nobody likes how it goes.\n\nLanre was the best man they had with a sword, and the last day of the war killed him. Lyra knelt down on the field and told him his own name, over and over, until he gave in and came back to it. You would think that was the end. People had already started on the songs.\n\nThen it was her turn to die, and he had not her gift. He tried everything a grieving man can try, and some things he had to go a long way to be taught. When he saw he could not fetch her, he tried to follow her, and found that every way out was shut to him. A man who has been called back that hard does not get to leave.\n\nSo he thought it over, and decided that the kind thing would be to stop everything for everyone. He was very gentle about it. He opened the cities one at a time. The friend who caught him could not kill him either, and hung a darkness on him in place of it, where a face should be. If he ever put it down, nobody has come in here and told me.'],
  ['THE GATEKEEPER WHO COUNTED', 'There was a city with one gate, and a man who counted everybody in and everybody out. Forty years, and the numbers always met at dusk.\n\nThen came an evening with one too many. He counted the beds. He counted the graves. In the end he counted the shadows, and found a man who had brought none.\n\nHe asked him, politely, to step outside. And the man did, and thanked him, and that is the only city of the seven that anybody ever thanked.'],
  ['WHY THE STONES STAND', 'People will tell you the stones mark the road. Well, look at them. The road goes round.\n\nThey were standing before there was anywhere to go. Someone put a stone wherever the world was thin, the way you would put your hand flat on a door in a wind.\n\nSo when you lean on one and feel a little better, think about which of you is doing the holding.'],
  ['THE KING WHO WOULD NOT SLEEP', 'A king lost his wife, and swore he would not shut his eyes until he had found the door she went through.\n\nSleep came to him as a beggar, and he turned it away. It came as his mother, and he turned it away. It came as his wife, and that one he followed a good long road before he saw she cast no shadow.\n\nHe is walking yet. If you meet a man at night who asks you the way and does not say to where, tell him you are a stranger here yourself.'],
];
const _night = new THREE.Color(0x141c2e);
