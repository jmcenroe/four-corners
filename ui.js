/* ============================================================
   UI — heads-up display, map, pause, dialogue
   ============================================================ */

import { PRACTICE } from './sympathy.js';
import { WORLD, BIOME, POI, PLACES } from './world.js';
import { FORGED } from './arms.js';
import * as Money from './money.js';
import { GOODS, COATS, loadsIn } from './trade.js';
import { RANKS } from './student.js';
import { SIGNS } from './signs.js';
import { recallUnder, underKnown, underPaper, underTitle, underNote, underMarks, makePaper, drawUnder, dialUnder } from './undermap.js';

const $ = id => document.getElementById(id);
const BARK_AT = new window.THREE.Vector3();
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/* The marks on the big map, each drawn about its own origin. The map
   and its key both draw from here, so the key cannot show a symbol the
   map does not use — which is what the old one did: it borrowed the
   menu icons, and not one of them matched. */
const MARK = {
  stoneWoken: `<path d="M0 -11 L7 6 L-7 6 Z" fill="#c8852a" stroke="#3a2b1e" stroke-width="1.4"/>`,
  stoneAsleep: `<path d="M0 -11 L7 6 L-7 6 Z" fill="rgba(58,43,30,.22)" stroke="#3a2b1e" stroke-width="1.4"/>`,
  delveDone: `<circle r="5" fill="#c8852a" stroke="#3a2b1e" stroke-width="1.4"/>`,
  delve: `<circle r="5" fill="#8d7f66" stroke="#3a2b1e" stroke-width="1.4"/>`,
  camp: `<circle r="3.4" fill="#9e3426" stroke="#3a2b1e" stroke-width="1.2"/>`,
  inn: `<rect x="-4" y="-4" width="8" height="8" fill="#c8852a" stroke="#3a2b1e" stroke-width="1.2"/>`,
  // walls seen from above, with the square in the middle
  town: `<g stroke="#3a2b1e" stroke-width="1.5" fill="#e8dcc0"><rect x="-5.5" y="-5.5" width="11" height="11"/>
    <rect x="-2" y="-2" width="4" height="4" fill="#3a2b1e" stroke="none"/></g>`,
  wheel: `<circle r="5.8" fill="#efe2c2" stroke="#3a2b1e" stroke-width="1.8"/><path d="M0 -5.8V5.8M-5 -2.9L5 2.9M-5 2.9L5 -2.9" stroke="#3a2b1e" stroke-width="1.1"/><circle r="1.7" fill="#3a2b1e"/>`,
  university: `<circle r="9" fill="rgba(158,52,38,.2)" stroke="#9e3426" stroke-width="2"/>`,
  bridge: `<g stroke="#3a2b1e" stroke-width="1.5" fill="none"><path d="M-8 -4 L-5 -2.4 H5 L8 -4 M-8 4 L-5 2.4 H5 L8 4"/></g>`,
  tree: `<path d="M-2.4 5.5 L-1.4 -3.5 L-0.5 -1.6 L0.5 -6 L1.4 -2.2 L2.4 5.5 Z" fill="#efe2c2" stroke="#3a2b1e" stroke-width="1.2"/>`,
  farm: `<path d="M-5 5 V-1 L0 -5.5 L5 -1 V5 Z" fill="#57483a" stroke="#3a2b1e" stroke-width="1.3"/>`,
  // a flag, planted at its foot
  // the same flag in gold: what he is after, where the red one is what he is paid for
  goal: `<path d="M0 0V-19" stroke="#2c2016" stroke-width="2.2" stroke-linecap="round"/><path d="M1 -19L14 -14.5L1 -10Z" fill="#e0a52c" stroke="#2c2016" stroke-width="1.3"/>`,
  sign: `<path d="M0 0V-19" stroke="#2c2016" stroke-width="2.2" stroke-linecap="round"/><path d="M1 -19L14 -14.5L1 -10Z" fill="#8fb4e8" stroke="#2c2016" stroke-width="1.3"/>`,
  job: `<path d="M0 0V-19" stroke="#2c2016" stroke-width="2.2" stroke-linecap="round"/><path d="M1 -19L14 -14.5L1 -10Z" fill="#d8432c" stroke="#2c2016" stroke-width="1.3"/>`,
  place: `<circle r="2.6" fill="#3a2b1e"/>`,
  you: `<path d="M0 -10 L7 8 L0 3 L-7 8 Z" fill="#9e3426" stroke="#2c2016" stroke-width="1.5"/>`,
  road: `<path d="M-11 0H11" stroke="#e8dcc2" stroke-width="4.2"/><path d="M-11 0H11" stroke="#3e2e20" stroke-width="1.5"/>
    <path d="M-10 0H11" stroke="#3e2e20" stroke-opacity=".5" stroke-width="4" stroke-dasharray="1 4"/>`,
  route: `<path d="M-11 5 Q-5 -7 2 -1 T11 -5" stroke="#8a4a22" stroke-width="2.2" fill="none" stroke-linecap="round"/>`,
  // the ladder up to it, the same on the dial
  grate: `<path d="M-4 -9V9M4 -9V9M-4 -5.5H4M-4 0H4M-4 5.5H4" stroke="#e4d6b8" stroke-width="6" stroke-linecap="round"/><path d="M-4 -9V9M4 -9V9M-4 -5.5H4M-4 0H4M-4 5.5H4" stroke="#1f5a66" stroke-width="2.4" stroke-linecap="round"/>`,
  doorShut: `<path d="M-5 8V-3A5 5 0 0 1 5 -3V8Z" fill="#8a5a34" stroke="#3a2b1e" stroke-width="1.5"/><circle cx="2.2" cy="2" r="1.2" fill="#3a2b1e"/>`,
  doorOpen: `<path d="M-5 8V-3A5 5 0 0 1 5 -3V8Z" fill="#e3c789" stroke="#3a2b1e" stroke-width="1.5"/><path d="M-5 8V-4L0 -1.5V10Z" fill="#8a5a34" stroke="#3a2b1e" stroke-width="1.2"/>`,
  auri: `<circle r="6.5" fill="#f4e6b4" stroke="#8a6a2a" stroke-width="1.4"/><path d="M0 -4.4L1.2 -1.2L4.4 0L1.2 1.2L0 4.4L-1.2 1.2L-4.4 0L-1.2 -1.2Z" fill="#c8852a"/>`,
  untried: `<path d="M-10 -4H10M-10 4H10" stroke="#9e3426" stroke-width="2" stroke-dasharray="3 3.6" stroke-linecap="round"/>`,
  stopped: `<path d="M-10 -5H3M-10 5H3" stroke="#3a2b1e" stroke-width="1.6"/><path d="M-3 -4L5 4M5 -4L-3 4" stroke="#3a2b1e" stroke-width="2"/>`,
  stair: `<circle r="8" fill="#e6dabd" stroke="#3a2b1e" stroke-width="1.4"/><path d="M0 -8V8M-8 0H8M-5.7 -5.7L5.7 5.7M-5.7 5.7L5.7 -5.7" stroke="#3a2b1e" stroke-width="1"/>`,
  crack: `<path d="M-10 -5L-4 -3L1 -5L10 -3V4L3 3L-3 5L-10 3Z" fill="#2a1e15"/>`,
  steps: `<path d="M-11 5Q-5 -7 2 -1" stroke="#8a4a22" stroke-opacity=".35" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M2 -1T11 -5" stroke="#8a4a22" stroke-width="2.2" fill="none" stroke-linecap="round"/>`,
  blank: `<rect x="-10" y="-7" width="20" height="14" fill="#e0d1b2" stroke="#3a2b1e" stroke-width=".8" stroke-dasharray="2 2"/>`,
};
const MAP_KEY = [
  ['you', 'You'],
  ['goal', 'What you are after'],
  ['sign', 'Something has gone wrong'],
  ['job', 'Your work'],
  ['stoneWoken', 'Waystone, woken'],
  ['stoneAsleep', 'Waystone, asleep'],
  ['delveDone', 'Delve, finished'],
  ['delve', 'Delve, not finished'],
  ['camp', 'Hostile camp'],
  ['inn', 'Inn'],
  ['wheel', 'Iron wheel'],
  ['town', 'Town'],
  ['university', 'The University'],
  ['bridge', 'Great Stone Bridge'],
  ['farm', 'Burnt farm'],
  ['tree', 'Lightning tree'],
  ['place', 'Named place'],
  ['road', 'Great Stone Road'],
  ['route', 'Your route'],
  ['blank', 'Not surveyed yet'],
];
const UNDER_KEY = [
  ['you', 'You'],
  ['grate', 'The way out, a ladder'],
  ['untried', 'Way not taken'],
  ['stopped', 'Way that is blocked'],
  ['stair', 'Iron stair'],
  ['crack', 'Crack to jump'],
  ['doorShut', 'Locked door'],
  ['auri', 'Auri, once you have met'],
  ['steps', 'Your last steps'],
];

/** What a place on the map is, in one short line, as things stand in this file. */
function mapNote(poi, f) {
  switch (poi.kind) {
    case POI.WAYSTONE: return f.waystones[poi.id] ? 'Waystone, woken'
      : 'Waystone, asleep. Wake it to fill in the map around it';
    case POI.DELVE: return f.delves[poi.id] ? 'Delve, finished' : 'Delve. An iron spoke waits below';
    case POI.CAMP: return `Hostile camp, ${poi.size} fighters`
      + (poi.size >= 4 && poi.y > 110 ? ' and a draccus' : '');
    case POI.INN: return 'Inn. Sleep, heal and save';
    case POI.STATUE: return 'Iron wheel. Trade iron spokes for a stronger body or more Alar';
    case POI.FARM: return 'A burnt farm on Barrow Hill. Nobody in Trebon will take you there';
    case POI.TREE: return 'A dead tree on a hill. The children of Newarre come here by day to trade with Bast';
    case POI.TOWN: return poi.plan === 'haven' ? 'The University\'s asylum. The door is open to visitors. Ask at the desk, and keep your voice down' : poi.plan === 'haert' ? 'A town of the Adem, low against the hill. The school is in the middle and the sword tree is in a hollow to the south-west' : poi.plan === 'lane' ? 'Village. One dirt road, a tavern, a smith and a shop' : poi.safe ? 'Village. Nothing hunts here' : 'Town. People and shops';
    case POI.UNIVERSITY: return 'A town of inns and booksellers round the Archives. The four-plate door is under them, through the doors that face the road. Behind Mains is a courtyard nobody uses';
    case POI.BRIDGE: return 'The road\'s end, and the way to the University';
  }
  return '';
}

const MAP_BIOME = {
  [BIOME.OCEAN]: [28, 62, 112],
  [BIOME.BEACH]: [214, 198, 148],
  [BIOME.FIELD]: [104, 146, 70],
  [BIOME.FOREST]: [66, 104, 56],
  [BIOME.HIGHLAND]: [136, 128, 110],
  [BIOME.SNOW]: [226, 234, 240],
  [BIOME.DESERT]: [208, 186, 128],
  [BIOME.MARSH]: [82, 116, 76],
  [BIOME.VOLCANO]: [104, 70, 62],
};

/* ============================================================
   Icons — small drawings so a menu reads at a glance instead of
   asking you to parse a number and a caption.
   ============================================================ */
const ICON = {
  heart: `<path d="M16 27 5.6 16.3a6.6 6.6 0 0 1 0-9.3 6.3 6.3 0 0 1 9.2.3l1.2 1.3 1.2-1.3a6.3 6.3 0 0 1 9.2-.3 6.6 6.6 0 0 1 0 9.3Z"
      fill="#e8465a" stroke="#efe7d4" stroke-width="1.6" stroke-linejoin="round"/>`,
  alar: `<circle cx="16" cy="16" r="10.5" fill="none" stroke="rgba(239,231,212,.22)" stroke-width="4"/>
      <circle cx="16" cy="16" r="10.5" fill="none" stroke="#a8e05a" stroke-width="4" stroke-linecap="round"
        stroke-dasharray="50 66" transform="rotate(-90 16 16)"/>`,
  spoke: `<g fill="none" stroke="#5d616b" stroke-width="2"><circle cx="16" cy="16" r="11.5"/><path d="M16 16 4.5 16M16 16 10.2 6M16 16 21.8 26M16 16 10.2 26M16 16H27.5"/></g>
      <path d="M16 16 21.8 6" stroke="#ffd98a" stroke-width="4" stroke-linecap="round"/><circle cx="16" cy="16" r="3" fill="#8b8f99"/>`,
  rune: `<path d="M10 28V11l6-7 6 7v17Z" fill="#7a756a" stroke="#3f3c36" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M13 14h6M13 19l6 2M13 25h6" stroke="#ffb44a" stroke-width="1.7" stroke-linecap="round"/>`,
  talent: `<circle cx="16" cy="16" r="11" fill="#d8bd72" stroke="#8e7330" stroke-width="1.6"/>
      <circle cx="16" cy="16" r="7.4" fill="none" stroke="#8e7330" stroke-width="1.1" opacity=".8"/>
      <path d="M16 9.5v13M11.5 13.5h9M11.5 18.5h9" stroke="#8e7330" stroke-width="1.5" stroke-linecap="round"/>`,
  pack: `<path d="M9 12Q16 3 23 12" fill="none" stroke="#d8bd72" stroke-width="2"/><rect x="6" y="11" width="20" height="17" rx="4" fill="#7a5230" stroke="#d8bd72" stroke-width="1.4"/>
      <path d="M6 17h20" stroke="#d8bd72" stroke-width="1.4"/><rect x="13.5" y="15" width="5" height="5" rx="1" fill="#d8bd72"/>`,
  coat: `<path d="M11 4 5 8 3 18l5 1v9h16v-9l5-1-2-10-6-4-5 4Z" fill="#6b4a2e" stroke="#d8bd72" stroke-width="1.4" stroke-linejoin="round"/><path d="M16 8v20M8 22h16" stroke="#d8bd72" stroke-width="1.2"/>`,
  sword: `<path d="M16 3 19 9v12h-6V9Z" fill="#dfe7f2" stroke="#8d94a3" stroke-width="1.2"/>
      <rect x="8" y="20.5" width="16" height="3" rx="1" fill="#d8b64a"/>
      <rect x="14.5" y="23.5" width="3" height="5" fill="#3f5fa8"/>
      <circle cx="16" cy="29" r="1.8" fill="#d8b64a"/>`,
  bow: `<path d="M10 4a17 17 0 0 1 0 24" fill="none" stroke="#9a6a30" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M10 4v24" stroke="#e8e8d0" stroke-width="1.2"/>
      <path d="M10 16h16" stroke="#d8c090" stroke-width="2"/><path d="M26 16 21 13.5v5Z" fill="#dfe7f2"/>`,
  bomb: `<circle cx="15" cy="19" r="9" fill="#33302a" stroke="#d8bd72" stroke-width="1.3"/>
      <path d="M15 10V5" stroke="#c8a050" stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="15" cy="4" r="2.6" fill="#ff8030"/>
      <ellipse cx="11.5" cy="16" rx="2.4" ry="1.6" fill="#ffd98a" opacity=".4"/>`,
  glider: `<path d="M3 13 16 9l13 4-6 2.5H9Z" fill="#2f4a6e" stroke="#cfc6a8" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M16 9v6.5" stroke="#cfc6a8" stroke-width="1.2"/>
      <path d="M9 15.5 16 25l7-9.5" fill="none" stroke="#cfc6a8" stroke-width="1.2"/>
      <circle cx="16" cy="25.5" r="2.4" fill="#d8bd72"/>`,
  waystone: `<path d="M12 29V9l4-6 4 6v20Z" fill="#4a4f58" stroke="#2a2e35" stroke-width="1.2"/>
      <path d="M8 9h16l-2.5 3.5h-11Z" fill="#343940"/>
      <path d="M12 14h8M12 19h8M12 24h8" stroke="#ffb44a" stroke-width="1.6"/>
      <circle cx="16" cy="6.5" r="2" fill="#ffb44a"/>`,
  delve: `<path d="M8 28V13l8-9 8 9v15Z" fill="#4a4f58" stroke="#2a2e35" stroke-width="1.2"/>
      <ellipse cx="16" cy="16" rx="5.5" ry="3.4" fill="#e8862a"/>
      <circle cx="16" cy="16" r="1.8" fill="#1b2026"/>
      <path d="M11 21.5l1.5 3M16 22v3.5M21 21.5l-1.5 3" stroke="#e8862a" stroke-width="1.5" stroke-linecap="round"/>`,
  camp: `<path d="M16 26c-5 0-8-3.2-8-7.5 0-5 4-6.5 4-11 3 2 3.5 4 3.5 6 1-1.5 1-3.5.5-5.5 4 2.5 8 6 8 10.5 0 4.3-3 7.5-8 7.5Z"
        fill="#e8862a" stroke="#c0541a" stroke-width="1.3"/>
      <path d="M16 24c-2.4 0-3.8-1.6-3.8-3.6 0-2.3 2-3 2.3-5.4 1.6 1.2 3.3 3 3.3 5.4 0 2-.9 3.6-1.8 3.6Z" fill="#ffd98a"/>`,
  clock: `<circle cx="16" cy="16" r="11.5" fill="none" stroke="#d8bd72" stroke-width="1.8"/>
      <path d="M16 8.5V16l5 3.5" stroke="#efe7d4" stroke-width="2" stroke-linecap="round" fill="none"/>`,
  grave: `<path d="M9 29V15a7 7 0 0 1 14 0v14Z" fill="#7d7668" stroke="#4c483f" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M16 11v9M12 15h8" stroke="#4c483f" stroke-width="1.8"/>`,
  map: `<path d="M4 7l8-3 8 3 8-3v21l-8 3-8-3-8 3Z" fill="#2b3340" stroke="#d8bd72" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M12 4v21M20 7v21" stroke="#d8bd72" stroke-width="1.1" opacity=".6"/>
      <circle cx="16" cy="15" r="2.4" fill="#e8465a"/>`,
  inn: `<path d="M4 15 16 5l12 10v13H4Z" fill="#a0623c" stroke="#5c3722" stroke-width="1.4" stroke-linejoin="round"/>
      <rect x="12" y="19" width="8" height="9" fill="#5c3722"/>
      <circle cx="16" cy="12" r="3" fill="#8a5a34"/>`,
  you: `<path d="M16 4 25 27l-9-6-9 6Z" fill="#ffffff" stroke="#0a0d13" stroke-width="1.6" stroke-linejoin="round"/>`,
  boot: `<path d="M11 3h7v13l8 4.5v6H11Z" fill="#8a5a30" stroke="#4d3119" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M11 20h15" stroke="#4d3119" stroke-width="1.3"/>
      <path d="M12 7h5M12 11h5" stroke="#d8bd72" stroke-width="1.2"/>`,
  eye: `<path d="M2 16s5.5-8 14-8 14 8 14 8-5.5 8-14 8S2 16 2 16Z" fill="none" stroke="#d8bd72" stroke-width="1.8" stroke-linejoin="round"/>
      <circle cx="16" cy="16" r="4.6" fill="#d8bd72"/><circle cx="16" cy="16" r="1.8" fill="#0e1218"/>`,
  hand: `<path d="M11 18V7a2 2 0 0 1 4 0v8V5a2 2 0 0 1 4 0v10V8a2 2 0 0 1 4 0v12c0 4-3 7-7 7h-2c-4 0-6-3-6-6l-2-6a2 2 0 0 1 3.4-2Z"
        fill="#f0c69a" stroke="#9a6a42" stroke-width="1.4" stroke-linejoin="round"/>`,
  university: `<path d="M5 28V12h4V7l3 3 4-5 4 5 3-3v5h4v16Z" fill="#6e6a62" stroke="#3b3934" stroke-width="1.3" stroke-linejoin="round"/>
      <rect x="13" y="19" width="6" height="9" fill="#2b2a26"/>
      <circle cx="16" cy="3.5" r="2.4" fill="#c86a3a"/>`,
};

/* One control map, rendered into both the title screen and the pause menu, so
   the two can never drift. Pointer rows resolve against the active scheme. */
const CONTROLS = [
  {
    group: 'On foot', icon: 'boot', rows: [
      { act: 'Move', keys: ['W', 'A', 'S', 'D'], pad: 'Left stick', touch: 'The thumbstick', note: 'Always relative to where the camera looks' },
      { act: 'Sprint', keys: ['Shift'], pad: 'L3', touch: 'Double-tap the stick and hold', note: 'Spends your Alar while you hold it' },
      { act: 'Jump', keys: ['Space'], pad: 'A', touch: 'JUMP' },
      { owned: true, act: 'Call the wind', keys: ['Space'], pad: 'A', touch: 'JUMP again', note: 'Press again in the air — you need a woken waystone first' },
      { act: 'Climb', gesture: 'Walk into a cliff', note: 'Keep pushing forward; your Alar drains as you go' },
      { act: 'Let go of a wall', keys: ['C'], touch: 'JUMP' },
      { act: 'Swim', gesture: 'Wade in', note: 'Run the bar dry out there and you wash ashore' },
    ],
  },
  {
    group: 'Fighting', icon: 'sword', rows: [
      { act: 'Attack', mouse: ['LMB'], trackpad: ['Tap'], alt: ['J', 'Z'], pad: 'Y', touch: 'HIT', note: 'Three swings in a row if you keep going' },
      { owned: true, act: 'Spin attack', mouseGesture: 'Hold, then release', trackpadGesture: 'Hold, then release', touch: 'Hold HIT, then let go', note: 'Costs Alar; hits everything around you' },
      { act: 'Lock on', keys: ['Q'], mouse: ['RMB'], trackpadGesture: 'Two-finger tap', pad: 'LB', touch: 'LOCK', note: 'The camera frames the target and you strafe' },
      { act: 'Dodge', keys: ['Space'], pad: 'A', touch: 'JUMP', note: 'While locked on, with a direction. Time it and the world slows' },
      { act: 'Bow', keys: ['R'], pad: 'RT', touch: 'Hold BOW', note: 'Hold to aim, let go to loose. Headshots hit for 2.4×' },
      { act: 'Bomb', keys: ['G'], pad: 'B', touch: 'BOMB', note: 'The only thing that opens a cracked wall' },
      { act: 'Bind heat into it', keys: ['V'], pad: 'X', touch: 'BIND', note: 'Costs Alar, and less through a closer link. Hands leave you a hair, a blade leaves you blood' },
      { act: 'Sheathe or draw', keys: ['X'] },
    ],
  },
  {
    group: 'The world', icon: 'hand', rows: [
      { act: 'Interact', keys: ['E'], pad: 'A', touch: 'USE', note: 'Waystones, delves, chests, rune stones, iron wheels, the doors of inns' },
      { act: 'Drink', keys: ['F'], touch: 'DRINK', note: 'A Medica tonic if you are hurt, a draught of Alar if you are not' },
      { act: 'Open the map', keys: ['Tab'], mouseGesture: 'Click the mini map', trackpadGesture: 'Click the mini map', pad: 'Select', touch: 'Tap the mini map' },
      { act: 'Status and controls', keys: ['Esc'], pad: 'Start', touch: 'MENU' },
      { act: 'Jump straight to this page', keys: ['H'] },
      { act: 'Save', gesture: 'In the menu', note: 'Taking a room at an inn saves too, and mends you' },
      { act: 'Mute', keys: ['M'] },
    ],
  },
  {
    group: 'Camera', icon: 'eye', rows: [
      { act: 'Look', mouseGesture: 'Click once, then move the mouse', trackpadGesture: 'Two-finger swipe', pad: 'Right stick', touch: 'Drag anywhere off the controls' },
      { act: 'Look (alternative)', trackpadGesture: 'Drag one finger', mouseGesture: 'Drag with the button down' },
      { act: 'Look with keys', keys: ['↑', '↓', '←', '→'], note: 'Works with no pointer at all' },
      { act: 'Zoom', mouse: ['Wheel'], trackpadGesture: 'Pinch', alt: ['−', '='], touch: 'Pinch' },
      { act: 'Auto camera', gesture: 'Options tab', note: 'It swings in behind you and frames a fight on its own; take over any time' },
      { act: 'Sensitivity, invert Y, pointer type', gesture: 'Options tab' },
    ],
  },
];

const keyChips = arr => arr.map(k => `<kbd>${esc(k)}</kbd>`).join('');

function controlRow(r, trackpad, touch) {
  const bits = [];
  /* On a phone the only honest answer is the name on the button; a chip
     reading "Shift" is advice you cannot take. Rows with no touch answer
     fall through and show the gesture, which is still true. */
  if (touch) {
    if (r.touch) return `<div class="ctrl-row">
      <span><span class="ctrl-act">${esc(r.act)}</span>${r.note ? `<span class="ctrl-note">${esc(r.note)}</span>` : ''}</span>
      <span class="ctrl-keys"><span class="gesture">${esc(r.touch)}</span></span>
    </div>`;
    if (!r.gesture && !r.trackpadGesture) return '';
  }
  const pointer = trackpad
    ? (r.trackpad || r.mouse && null)
    : (r.mouse || null);
  const pointerGesture = trackpad ? r.trackpadGesture : r.mouseGesture;
  if (pointerGesture) bits.push(`<span class="gesture">${esc(pointerGesture)}</span>`);
  if (pointer) bits.push(keyChips(pointer));
  if (r.keys) bits.push(keyChips(r.keys));
  if (r.alt) bits.push(keyChips(r.alt));
  if (r.gesture) bits.push(`<span class="gesture">${esc(r.gesture)}</span>`);
  if (r.pad) bits.push(`<span class="pad">${esc(r.pad)}</span>`);
  const keys = bits.filter(Boolean).join('<span class="plus">·</span>');
  return `<div class="ctrl-row">
    <span><span class="ctrl-act">${esc(r.act)}</span>${r.note ? `<span class="ctrl-note">${esc(r.note)}</span>` : ''}</span>
    <span class="ctrl-keys">${keys}</span>
  </div>`;
}

/* `owned` rows are only for the owner of the page: see `ownerHere` in save.js. */
function renderControls(el, trackpad, touch, owned) {
  el.innerHTML = CONTROLS.map(g => `<div class="ctrl-group">
    <div class="ctrl-head">${icon(g.icon, 17)}${esc(g.group)}</div>
    ${g.rows.filter(r => owned || !r.owned).map(r => controlRow(r, trackpad, touch)).join('')}
  </div>`).join('');
}

const icon = (name, size = 28) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true">${ICON[name] || ''}</svg>`;

const cardHTML = c => `<div class="icard${c.dim ? ' dim' : ''}">
  <span class="ico">${icon(c.icon)}</span>
  <span><span class="nm">${esc(c.name)}</span><span class="ds">${esc(c.desc)}</span></span>
  <span class="val">${c.val == null ? '' : c.val}</span>
</div>`;

const renderCards = (el, list) => { el.innerHTML = list.map(cardHTML).join(''); };

const OPTIONS_KEY = 'fourcorners.open.options';

export class UI {
  constructor() {
    this.game = null;
    this.selFile = 0;
    this.sensitivity = 1;
    this.mapDirty = true;
    this.toastT = 0;
    this.bigT = 0;
    this.dmgNodes = [];
    this.barkNodes = [];
    this.dlg = null;
    this.baseMap = null;
    this.parchment = null;
    this.mini = $('minimap').getContext('2d');
    this.heartCache = -1;
    this._wire();
  }

  attach(game) {
    this.game = game;
    $('btnResume').onclick = () => game.closePause();
    $('btnSave').onclick = () => game.save();
    $('btnPath').onclick = () => { game.closePause(); game.askPath(); };
    $('btnQuit').onclick = async () => { await game.save(); this.toTitle(); };
    // a click, not a press: the map would open under a finger still down
    $('minimapBox').onclick = () => { if (game.state === 'play') game.openMap(); };
    $('btnMapClose').onclick = () => game.closeMap();
    $('btnRevive').onclick = () => game.reviveAtLastSafe();
    $('btnDeathQuit').onclick = () => this.toTitle();

    /* What was chosen in Options, kept for next time. Each control is set
       from the store before it is listened to, so what it shows and what it
       does agree from the first frame. */
    const kept = this.options = (() => {
      try { return JSON.parse(localStorage.getItem(OPTIONS_KEY)) || {}; } catch (e) { return {}; }
    })();
    const bind = (key, id, out, fn, fmt = v => v.toFixed(2)) => {
      const el = $(id), o = $(out);
      const use = () => { const v = +el.value; o.textContent = fmt(v); fn(v); };
      if (typeof kept[key] === 'number') el.value = kept[key];      // the slider holds it in range
      el.oninput = () => { use(); this.keepOption(key, +el.value); };
      use();
    };
    bind('sens', 'optSens', 'optSensOut', v => { this.sensitivity = v; });
    bind('music', 'optMusic', 'optMusicOut', v => game.audio.setMusicVolume(v));
    bind('day', 'optDay', 'optDayOut', v => {
      this.dayMinutes = v;
      if (game.sky) game.sky.dayLength = v * 60;     // else the sky takes it when it is made
    }, v => String(v));

    game.input.invertY = $('optInvert').checked = !!kept.invert;
    $('optInvert').onchange = e => {
      game.input.invertY = e.target.checked;
      this.keepOption('invert', e.target.checked);
    };
    try { game.input.swipeFlip = localStorage.getItem('fourcorners.open.swipe') === '1'; } catch (e) {}
    $('optSwipe').checked = game.input.swipeFlip;
    $('optSwipe').onchange = e => {
      game.input.swipeFlip = e.target.checked;
      try { localStorage.setItem('fourcorners.open.swipe', e.target.checked ? '1' : '0'); } catch (err) {}
    };
    $('optMute').checked = kept.sound !== false;
    game.audio.setMuted(kept.sound === false);
    $('optMute').onchange = e => {
      // a phone has no M key, and this is the only other way to say it
      game.audio.init(); game.audio.resume();
      game.audio.setMuted(!e.target.checked);
      this.keepOption('sound', e.target.checked);
    };

    // a row of buttons, showing the stored choice if it is still one of them
    const choice = (id, attr, key, fallback) => {
      const all = [...$(id).querySelectorAll('button')];
      const now = all.some(x => x.dataset[attr] === String(kept[key])) ? String(kept[key]) : fallback;
      for (const x of all) x.classList.toggle('on', x.dataset[attr] === now);
      return now;
    };
    this.autoCam = +choice('autoCamSeg', 'auto', 'autoCam', '2');
    this.fx = choice('fxSeg', 'fx', 'fx', 'high');
    this.fxBloom = this.fx === 'full';

    // which rendering pipeline the world is drawn with
    try { this.look = localStorage.getItem('fourcorners.open.look') || 'natural'; } catch (e) { this.look = 'natural'; }
    for (const x of $('lookSeg').querySelectorAll('button')) x.classList.toggle('on', x.dataset.look === this.look);
    $('lookSeg').addEventListener('click', e => {
      const btn = e.target.closest('button[data-look]');
      if (!btn || btn.dataset.look === this.look) return;
      this.look = btn.dataset.look;
      for (const x of $('lookSeg').querySelectorAll('button')) x.classList.toggle('on', x === btn);
      game.restyle(this.look);
      game.audio.sfx('select');
      this.toast(this.look === 'ink' ? 'LOOK: INK AND BANDED LIGHT' : 'LOOK: NATURAL LIGHT');
    });
    $('fxSeg').addEventListener('click', e => {
      const btn = e.target.closest('button[data-fx]');
      if (!btn || !game.post) return;
      this.fx = btn.dataset.fx;
      for (const x of $('fxSeg').querySelectorAll('button')) x.classList.toggle('on', x === btn);
      this.fxBloom = this.fx === 'full';
      this.keepOption('fx', this.fx);
      // through the one place that also knows the tier; set directly, this
      // switched bloom on for machines the governor had taken it from
      game.applyPostForStyle();
      game.audio.sfx('select');
      this.toast('GRAPHICS: ' + btn.textContent);
    });

    $('autoCamSeg').addEventListener('click', e => {
      const b2 = e.target.closest('button[data-auto]');
      if (!b2) return;
      this.autoCam = +b2.dataset.auto;
      this.keepOption('autoCam', this.autoCam);
      for (const x of $('autoCamSeg').querySelectorAll('button')) x.classList.toggle('on', x === b2);
      game.audio.sfx('select');
      this.toast(['CAMERA: MANUAL', 'CAMERA: LIGHT ASSIST', 'CAMERA: FULL ASSIST'][this.autoCam]);
    });

    for (const id of ['schemeSeg', 'schemeSeg2']) {
      $(id).addEventListener('click', e => {
        const b = e.target.closest('button[data-scheme]');
        if (!b) return;
        this.setScheme(b.dataset.scheme, true);
      });
    }
    game.input.onSchemeChange = () => {
      this.renderScheme();
      if (game.state === 'play') this.toast('TRACKPAD DETECTED');
    };

    $('pauseTabs').addEventListener('click', e => {
      const b = e.target.closest('button[data-tab]');
      if (b) this.setTab(b.dataset.tab);
    });

    game.input.onLockChange = locked => {
      /* A lock is asked for as play resumes and granted a moment later, when a
         question may already be up. It would take the pointer that answers it. */
      if (locked && game.state !== 'play') document.exitPointerLock();
      this.renderHint();
    };
    this.armDialogTap();
    this.armMap(game);
    this.setScheme(this.detectScheme(), false);
    this.renderAllControls();
  }

  keepOption(key, value) {
    this.options[key] = value;
    try { localStorage.setItem(OPTIONS_KEY, JSON.stringify(this.options)); } catch (e) { /* no storage */ }
  }

  setTab(name) {
    this.tab = name;
    for (const b of $('pauseTabs').querySelectorAll('button')) b.classList.toggle('on', b.dataset.tab === name);
    for (const p of document.querySelectorAll('#pause .pane')) p.classList.toggle('on', p.dataset.pane === name);
    const panel = document.querySelector('#pause .panel');
    if (panel) panel.scrollTop = 0;
    if (this.game) this.game.audio.sfx('menu');
  }

  /** Both control sheets read the same map, resolved for the active scheme. */
  renderAllControls() {
    const trackpad = this.game ? this.game.input.usingTrackpad : false;
    const touch = this.game ? this.game.input.touch : false;
    const owned = !!(this.game && this.game.owned);
    renderControls($('titleControls'), trackpad, touch, owned);
    renderControls($('pauseControls'), trackpad, touch, owned);
  }

  /** Macs and most laptops are trackpad-first; start them there rather than
      asking for a pointer capture the first click will not deliver. */
  detectScheme() {
    // a touchscreen has no pointer lock to take, so it is trackpad whatever
    // a stored preference from some other device says
    if (this.game && this.game.input.touch) return 'trackpad';
    try {
      const saved = localStorage.getItem('fourcorners.open.scheme');
      if (saved === 'mouse' || saved === 'trackpad' || saved === 'auto') return saved;
    } catch (e) { /* no storage, fall through to sniffing */ }
    const mac = /Mac|iPad|iPhone/.test(navigator.platform || navigator.userAgent || '');
    const coarse = matchMedia && matchMedia('(pointer: coarse)').matches;
    return (mac || coarse) ? 'trackpad' : 'auto';
  }

  setScheme(s, fromUser) {
    const g = this.game;
    g.input.setScheme(s);
    try { if (fromUser) localStorage.setItem('fourcorners.open.scheme', s); } catch (e) {}
    this.renderScheme();
    if (fromUser) {
      g.audio.sfx('select');
      if (s !== 'mouse' && g.state === 'play') document.exitPointerLock?.();
      if (s === 'mouse' && g.state === 'play') g.lockPointer();
    }
  }

  renderScheme() {
    const g = this.game;
    const active = g.input.scheme;
    for (const id of ['schemeSeg', 'schemeSeg2']) {
      for (const b of $(id).querySelectorAll('button')) {
        b.classList.toggle('on', b.dataset.scheme === active);
      }
    }
    this.renderAllControls();
    const note = $('schemeNote');
    if (note) {
      note.textContent = g.input.usingTrackpad
        ? 'Two-finger swipe to look · tap to swing · pinch to zoom'
        : 'Click the world to capture the pointer · wheel to zoom';
    }
    this.renderHint();
  }

  renderHint() {
    const g = this.game;
    if (!g) return;
    const el = $('lockHint');
    const trackpad = g.input.usingTrackpad;
    el.textContent = g.input.touch ? 'STICK TO MOVE · DOUBLE-TAP IT TO SPRINT · DRAG THE RIGHT TO LOOK'
      : trackpad ? 'TWO-FINGER SWIPE OR DRAG TO LOOK' : 'CLICK TO LOOK AROUND';
    const show = g.state === 'play' && !g.input.locked && (!trackpad ? true : !this.hintSeen);
    el.classList.toggle('on', show);
    if (trackpad && show) {
      clearTimeout(this._hintT);
      this._hintT = setTimeout(() => { this.hintSeen = true; el.classList.remove('on'); }, 4200);
    }
  }

  selectFile(i) {
    this.rename();              // a finger on a row need not have left the box first
    this.selFile = i;
    this.disarmErase();
    const files = this.game.store.files;
    // a name typed for one empty slot will do for another
    if (files[i].used) this._nameShown = $('nameInput').value = files[i].name || 'KVOTHE';
    this.setFiles(files);
  }

  /** Give the chosen file the name in the box, if he has typed one. Leaving the
      box is what calls this, often between a press on a row and its click, so the
      rows are written on and not made again: a new row would never be clicked. */
  rename() {
    const { store } = this.game, box = $('nameInput'), f = store.files[this.selFile];
    if (!f.used || box.value === this._nameShown) return;
    store.rename(this.selFile, box.value);      // the name is changed at once, the account after
    this._nameShown = box.value = f.name || 'KVOTHE';
    this.disarmErase();
    document.querySelector('.file.sel .nm').textContent = box.value;
  }

  disarmErase() {
    clearTimeout(this._eraseT);
    this._eraseArm = null;
    $('btnErase').textContent = 'ERASE FILE';
  }

  _wire() {
    $('btnStart').onclick = () => this.begin();
    $('btnErase').onclick = async () => {
      const g = this.game; if (!g) return;
      const f = g.store.files[this.selFile];
      if (!f.used) return;
      /* Asked on the button itself. The page around an artifact answers
         every confirm() with no, so this used to do nothing at all. */
      const b = $('btnErase');
      if (this._eraseArm !== this.selFile) {
        this.disarmErase();
        this._eraseArm = this.selFile;
        b.textContent = `ERASE ${f.name || 'FILE ' + (this.selFile + 1)} FOR GOOD?`;
        this._eraseT = setTimeout(() => this.disarmErase(), 5000);
        return;
      }
      this.disarmErase();
      await g.store.erase(this.selFile);
      this.setFiles(g.store.files);
    };
    this._nameShown = $('nameInput').value;
    $('nameInput').addEventListener('keydown', e => {
      e.stopPropagation();
      // leaving the box renames, and puts a phone's keyboard away
      if (e.key === 'Enter' && !e.isComposing) e.target.blur();
    });
    $('nameInput').addEventListener('change', () => this.rename());     // he has left the box
    addEventListener('keydown', e => {
      const g = this.game;
      if (!g || g.state !== 'title') return;
      if (e.code === 'ArrowUp') this.selectFile((this.selFile + 2) % 3);
      if (e.code === 'ArrowDown') this.selectFile((this.selFile + 1) % 3);
      if (e.code === 'Enter') { e.preventDefault(); this.begin(); }
    });
  }

  /* ---------------- boot ---------------- */
  loadProgress(step, frac) {
    $('loadstep').textContent = step;
    $('loadbar').style.right = (100 - frac * 100) + '%';
  }
  loadDone() {
    $('loading').classList.add('gone');
    $('title').classList.add('on');
  }

  /* The same overlay comes back when a file asks for land we have not built
     yet, so switching files never shows a half-made world. */
  showLoading(label) {
    $('title').classList.remove('on');
    $('loading').classList.remove('gone');
    $('loadbar').style.right = '100%';
    $('loadstep').textContent = label || 'raising the land';
    this._loadTick = 0;
  }
  loadStep(label) {
    $('loadstep').textContent = label;
    this._loadTick = Math.min(5, (this._loadTick || 0) + 1);
    $('loadbar').style.right = (100 - this._loadTick / 5 * 100) + '%';
  }
  hideLoading() {
    $('loading').classList.add('gone');
  }

  begin() {
    const g = this.game;
    if (!g || g.state !== 'title') return;
    // this is the one guaranteed user gesture, so it is where a phone's
    // audio has to be unlocked; armWake keeps it awake afterwards
    g.audio.init(); g.audio.resume(); g.audio.armWake(g.canvas);
    this.rename();               // typed, and BEGIN pressed instead
    const nm = $('nameInput').value;
    Promise.resolve(g.startFile(this.selFile, nm)).then(() => {
      g.lockPointer();
      g.input.focusCanvas();   // so WASD and J work before the first click
    });
  }

  toTitle() {
    const g = this.game;
    if (g.mode === 'delve') g.exitDelve(true);     // or he is left down there, and the next file opens without him
    g.state = 'title';
    g.lockTarget = null;
    this.hideMenus();
    $('title').classList.add('on');
    this.setHudVisible(false);
    this.setFiles(g.store.files);
    document.exitPointerLock?.();
    $('lockHint').classList.remove('on');
    this.hintSeen = false;
  }

  hideMenus() {
    for (const id of ['title', 'pause', 'map', 'dialog', 'gameover']) $(id).classList.remove('on');
  }
  setHudVisible(v) {
    $('hud').classList.toggle('on', v);
    // the touch controls follow the HUD — a thumbstick over the title
    // screen is both useless and in the way of the file buttons
    $('touch').classList.toggle('on', v);
  }

  /** Grey the graphics control out if the post pipeline could not load. */
  setPostAvailable(ok) {
    $('fxSeg').style.opacity = ok ? '1' : '0.4';
    $('fxSeg').style.pointerEvents = ok ? '' : 'none';
  }

  setSyncStatus(s) {
    $('sync').className = s;
    $('synctext').textContent = s === 'cloud' ? 'adventure log synced'
      : s === 'syncing' ? 'syncing…' : 'saved on this device';
  }

  setFiles(files) {
    const el = $('files'), box = $('nameInput'), at = files[this.selFile];
    // what is in the box is the chosen file's name, unless he has typed there
    if (box.value === this._nameShown) this._nameShown = box.value = (at.used && at.name) || 'KVOTHE';
    el.innerHTML = '';
    files.forEach((f, i) => {
      const b = document.createElement('button');
      b.className = 'file' + (i === this.selFile ? ' sel' : '');
      const mins = Math.floor((f.playtime || 0) / 60);
      const meta = f.used
        ? `<span>${icon('delve', 15)}<b>${Object.keys(f.delves || {}).length}</b></span>
           <span>${icon('waystone', 15)}<b>${Object.keys(f.waystones || {}).length}</b></span>
           <span>${icon('heart', 15)}<b>${f.maxHearts}</b></span>
           <span>${icon('rune', 15)}<b>${f.rune || 0}</b></span>
           <span>${icon('clock', 15)}<b>${mins}m</b></span>`
        : '<span>empty slot</span>';
      b.innerHTML = `<span class="cur">◆</span><span class="nm">${f.used ? esc(f.name || 'KVOTHE') : 'NEW ADVENTURE'}</span><span class="meta">${meta}</span>`;
      b.onclick = () => this.selectFile(i);
      b.ondblclick = () => this.begin();
      el.appendChild(b);
    });
  }

  /* ---------------- messages ---------------- */
  toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('on');
    this.toastT = 2.0;
  }
  bigTitle(t, s = '') {
    const el = $('bigtitle');
    el.querySelector('.t').textContent = t;
    el.querySelector('.s').textContent = s;
    el.classList.add('on');
    this.bigT = 3.0;
  }
  flash(color, amount) {
    const el = $('flash');
    el.style.background = color;
    el.style.transition = 'none';
    el.style.opacity = String(amount);
    requestAnimationFrame(() => {
      el.style.transition = 'opacity .55s ease-out';
      el.style.opacity = '0';
    });
  }
  setPrompt(text, key) {
    this._prompt = { text, key };
  }
  clearPrompt() { this._prompt = null; }

  damageNumber(x, y, z, dmg, game) {
    const el = document.createElement('div');
    el.className = 'dmg';
    el.textContent = dmg;
    el.style.color = dmg >= 20 ? '#ffd27a' : '#ffffff';
    el.style.fontSize = (18 + Math.min(16, dmg * 0.5)) + 'px';
    $('hud').appendChild(el);
    this.dmgNodes.push({ el, x, y, z, t: 0, vy: 1.6 + Math.random() * 0.6, ox: (Math.random() - 0.5) * 30 });
  }

  /* A line said out in the world rather than in a panel. Being shouldered
     aside should not stop the game to open a dialogue box, so the words
     ride above the speaker's head and fade. */
  bark(rec, text, life = 3.0) {
    if (rec.barkNode) {
      const i = this.barkNodes.indexOf(rec.barkNode);
      if (i >= 0) this.barkNodes.splice(i, 1);
      rec.barkNode.el.remove();
    }
    const el = document.createElement('div');
    el.textContent = text;
    el.style.cssText = 'position:absolute;transform:translate(-50%,-100%);'
      + 'padding:5px 11px;background:rgba(13,17,24,.78);'
      + 'border:1px solid rgba(216,199,160,.32);color:#efe7d4;'
      + "font:13px/1.3 'Barlow Semi Condensed',system-ui,sans-serif;"
      + 'letter-spacing:.04em;width:max-content;max-width:min(82vw,560px);text-align:center;pointer-events:none;'
      + 'text-shadow:0 1px 4px rgba(0,0,0,.9);transition:opacity .2s';
    $('hud').appendChild(el);
    const node = { el, rec, t: 0, life };
    rec.barkNode = node;
    this.barkNodes.push(node);
  }

  /* A full line of speech, anchored over whoever said it.

     This replaces the panel for ordinary conversation. A panel stops
     the game, covers the world, and on a phone it covered the only
     controls that could have dismissed it. A bubble does none of that:
     the game keeps running, you can walk away mid-sentence, and the
     footer carries the thing a panel never did — what this person is
     actually good for. */
  speech(rec, who, text, note) {
    this.clearSpeech();
    const el = document.createElement('div');
    el.className = 'speech';
    const h = document.createElement('div'); h.className = 'who'; h.textContent = who;
    const b = document.createElement('div'); b.className = 'said';
    el.append(h, b);
    if (note) {
      const n = document.createElement('div'); n.className = 'note';
      n.innerHTML = note;
      el.appendChild(n);
    }
    $('hud').appendChild(el);
    this.say = { el, body: b, rec, full: text, i: 0, t: 0, life: 4.2 + text.length * 0.035 };
  }

  /* The tune he is playing, coming to him along a line. Each note is due
     when it reaches the ring. The whole of it can be tapped. */
  strip(r, game) {
    if (!r) { if (this.strp) this.strp.remove(); this.strp = null; document.body.classList.remove('playing'); return; }
    if (!this.strp) {
      const el = this.strp = document.createElement('canvas');
      el.id = 'strip';
      el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); game.input.pressed.KeyE = true; });
      document.body.appendChild(el);
      document.body.classList.add('playing');
    }
    const el = this.strp, W = el.clientWidth, H = el.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
    if (el.width !== Math.round(W * dpr)) { el.width = Math.round(W * dpr); el.height = Math.round(H * dpr); }
    const c = el.getContext('2d'), mark = Math.max(52, W * 0.2), pace = Math.min(230, W * 0.36);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    const y = m => H * 0.80 - (m - 57) / 17 * H * 0.52;
    c.strokeStyle = 'rgba(239,231,212,.16)'; c.lineWidth = 1;
    for (let i = 0; i < 5; i++) { if (r.snapped && !i) continue; const q = H * (0.28 + i * 0.13); c.beginPath(); c.moveTo(14, q); c.lineTo(W - 14, q); c.stroke(); }
    c.strokeStyle = 'rgba(216,189,114,.75)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(mark, H * 0.16); c.lineTo(mark, H * 0.90); c.stroke();
    for (const n of r.notes) {
      const x = mark + (n.t - r.t) * pace;
      if (x < 8 || x > W - 8) continue;
      const hit = n.hit > 0, gone = n.hit < 0, grow = hit ? Math.min(1, (r.t - n.at) * 4) : 0;
      if (grow >= 1) continue;
      c.globalAlpha = hit ? 1 - grow : gone ? 0.3 : Math.min(1, (W - x) / 60);
      c.beginPath(); c.arc(hit ? mark : x, y(n.m), 9 + grow * 16, 0, Math.PI * 2);
      c.fillStyle = gone ? '#8a4a3a' : n.hit === 2 ? '#fff3c8' : '#d8bd72';
      c.fill();
    }
    c.globalAlpha = 1;
    c.fillStyle = '#efe7d4'; c.font = "600 13px 'Barlow Semi Condensed',system-ui,sans-serif"; c.textAlign = 'center';
    const good = r.notes.filter(n => n.hit > 0).length;
    c.fillText((W < 480 ? 'TAP ON THE LINE' : (document.body.classList.contains('touch') ? 'TAP HERE' : 'PRESS E') + ' AS EACH NOTE REACHES THE LINE') + '   ·   ' + good + ' OF ' + r.notes.length, W / 2, 18);
  }

  clearSpeech() {
    if (!this.say) return;
    this.say.el.remove();
    this.say = null;
  }

  /* Typed out, skippable, and anchored every frame. Returns nothing —
     it never owns the game state, which is the whole point of it. */
  updateSpeech(game, dt) {
    const s = this.say;
    if (!s) return;
    s.t += dt;
    const r = s.rec, o = r && r.obj;
    if (!o || !o.parent || r.gone) { this.clearSpeech(); return; }

    const skip = game.input.hit('KeyE', 'Space', 'Enter', 'Mouse0');
    if (s.i < s.full.length) {
      const target = Math.min(s.full.length, Math.floor(s.t * 46));
      if (skip) s.i = s.full.length;
      else if (target > s.i) {
        s.i = target;
        if (s.full[s.i - 1] !== ' ') game.audio.sfx('text');
      }
      s.body.textContent = s.full.slice(0, s.i);
    } else {
      s.body.textContent = s.full;
      // a tap after the line has landed dismisses it; so does walking off
      if (skip && s.t > 0.35) { this.clearSpeech(); return; }
    }

    o.getWorldPosition(BARK_AT);
    const p = game.project(BARK_AT.x, BARK_AT.y + 2.25, BARK_AT.z);
    const far = Math.hypot(game.p.x - BARK_AT.x, game.p.z - BARK_AT.z) > 14;
    if (p.behind || far || s.t > s.life) { this.clearSpeech(); return; }

    /* Anchored over the speaker, but never off the edge of the screen —
       on a phone a bubble over someone standing to your right is half
       out of the viewport. Clamp it in, and slide the tail the other
       way by the same amount so it still points at whoever is talking. */
    const w = s.el.offsetWidth, h = s.el.offsetHeight, m = 10;
    const half = w / 2;
    const left = Math.max(half + m, Math.min(innerWidth - half - m, p.x));
    const top = Math.max(h + m + 52, p.y);        // clear of the top HUD band
    s.el.style.left = left + 'px';
    s.el.style.top = top + 'px';
    const tail = Math.max(-half + 14, Math.min(half - 14, p.x - left));
    s.el.style.setProperty('--tail', tail + 'px');
    s.el.style.opacity = String(Math.min(1, (s.life - s.t) / 0.5));
  }

  /* ---------------- dialogue ---------------- */
  dialog(who, text) {
    $('dlgWho').textContent = who;
    $('dlgText').textContent = '';
    $('dlgChoices').innerHTML = '';
    $('dialog').classList.add('on');
    this.dlg = { full: text, i: 0, t: 0, choices: null };
    this.game.state = 'dialog';
    document.exitPointerLock?.();
  }
  choice(who, text, options) {
    this.dialog(who, text);
    this.dlg.choices = options;
  }
  updateDialog(game, dt) {
    const d = this.dlg;
    if (!d) { game.state = 'play'; return; }
    d.t += dt;
    if (d.i < d.full.length) {
      const target = Math.min(d.full.length, Math.floor(d.t * 46));
      if (game.input.hit('KeyE', 'Space', 'Enter', 'Mouse0')) d.i = d.full.length;
      else if (target > d.i) {
        d.i = target;
        if (d.full[d.i - 1] !== ' ') game.audio.sfx('text');
      }
      $('dlgText').textContent = d.full.slice(0, d.i);
      return;
    }
    $('dlgText').textContent = d.full;
    if (d.choices && !d.rendered) {
      d.rendered = true;
      const box = $('dlgChoices');
      box.innerHTML = '';
      d.choices.forEach(c => {
        const b = document.createElement('button');
        b.className = 'btn';
        b.textContent = c.label;
        b.onclick = () => { this.closeDialog(game); c.run(); };
        box.appendChild(b);
      });
    } else if (!d.choices && d.t > 0.4 && game.input.hit('KeyE', 'Space', 'Enter', 'Mouse0', 'Escape')) {
      this.closeDialog(game);
    }
  }
  /* The panel survives for the set pieces that genuinely need a choice.
     On a phone it sits at z-index 30, over the touch controls, so none
     of the buttons that could dismiss it are reachable — a tap anywhere
     on it has to count. */
  armDialogTap() {
    if (this._dlgTapArmed) return;
    this._dlgTapArmed = true;
    $('dialog').addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;   // a choice is not a dismissal
      const g = this.game;
      if (!g || !this.dlg) return;
      if (this.dlg.i < this.dlg.full.length) this.dlg.i = this.dlg.full.length;
      else if (!this.dlg.choices && this.dlg.t > 0.3) this.closeDialog(g);
    });
  }

  closeDialog(game) {
    this.dlg = null;
    $('dialog').classList.remove('on');
    game.state = 'play';
    game.lockPointer();
  }

  /* ---------------- per-frame HUD ---------------- */
  tick(game, dt) {
    const f = game.f, p = game.p;

    // hearts
    if (this.heartCache !== f.maxHearts * 100 + Math.round(f.hearts * 4)) {
      this.heartCache = f.maxHearts * 100 + Math.round(f.hearts * 4);
      const out = [];
      for (let i = 0; i < f.maxHearts; i++) {
        const frac = Math.max(0, Math.min(1, f.hearts - i));
        const id = 'hg' + i;
        out.push(`<svg class="hp" viewBox="0 0 24 24">
          <defs><linearGradient id="${id}" x1="0" x2="1" y1="0" y2="0">
            <stop offset="${frac}" stop-color="#e8465a"/><stop offset="${frac}" stop-color="rgba(20,24,30,.78)"/>
          </linearGradient></defs>
          <path d="M12 21.2 3.8 13c-2.4-2.4-2.4-6.2 0-8.5 2.3-2.3 6-2.3 8.2.2 2.2-2.5 5.9-2.5 8.2-.2 2.4 2.3 2.4 6.1 0 8.5Z"
                fill="url(#${id})" stroke="rgba(239,231,212,.85)" stroke-width="1.5" stroke-linejoin="round"/>
        </svg>`);
      }
      $('hearts').innerHTML = out.join('');
      $('hearts').style.gridTemplateColumns = `repeat(${Math.min(10, f.maxHearts)}, ${innerWidth < 760 ? 19 : 26}px)`;
    }

    // alar wheel, drawn beside the hero the way the game does it
    const wheel = $('stamWrap');
    const cap = game.alarCap;
    const full = f.alar >= cap - 0.001;
    const show = !full || p.state === 'climb' || p.state === 'glide';
    wheel.classList.toggle('hidden', !show);
    if (show) {
      const s = game.project(p.x, p.y + 1.1, p.z);
      wheel.style.left = (s.x - 60 + 54) + 'px';
      wheel.style.top = (s.y - 60) + 'px';
      const arc = $('stamArc');
      const C = 2 * Math.PI * 38;
      const frac = Math.max(0, Math.min(1, f.alar / cap));
      arc.setAttribute('stroke-dasharray', `${C * frac} ${C}`);
      arc.setAttribute('stroke', game.p.winded || f.alar <= 0.001 ? '#e8862a' : full ? '#a8e05a' : '#cfe85a');
    }

    // counters
    $('g-bomb').textContent = f.bombs;
    const drinks = (f.tonics || 0) + (f.draughts || 0);
    const slot = $('g-drink');
    if (slot) {
      slot.textContent = drinks;
      slot.style.color = drinks ? '' : 'var(--ink-dim)';
      slot.parentElement.title = (f.tonics || 0) + ' tonic, ' + (f.draughts || 0) + ' draught';
    }
    $('g-arrow').textContent = f.arrows;
    if (game.input.touch) {
      // a button for something you cannot do is a button in the way
      $('tbBow').hidden = !(f.hasBow && f.arrows > 0);
      $('tbBomb').hidden = !f.bombs;
      $('tbBind').hidden = !game.boundFor();
      $('tbDrink').hidden = !drinks;
    }
    /* What you can pay where you stand, said in the coin prices are in. */
    const coinage = game.coinage;
    const here = Money.good(f.purse, coinage);
    $('g-talent').textContent = Money.short(here, coinage, 2);
    const tslot = $('g-talent').parentElement;
    if (tslot) {
      const k = tslot.querySelector('.k');
      if (k) k.textContent = Money.COINAGE[coinage].name;
    }
    $('g-weapon').textContent = game.weaponName.replace(/'S.*/, "'S").slice(0, 14);
    $('g-orb').textContent = `${f.orbs} SPOKE${f.orbs === 1 ? '' : 'S'} · ${f.rune} RUNES`;
    $('region').textContent = game.regionName;
    $('clock').textContent = game.sky.clockText();
    $('weather').textContent = game.sky.falling || (game.sky.isNight ? 'NIGHT' : 'CLEAR');

    // prompt
    const pr = $('prompt');
    if (this._prompt) {
      pr.classList.add('on');
      $('promptText').textContent = this._prompt.text;
      const key = this._prompt.key || 'KeyE';
      // on a phone the prompt names the button under your thumb, not a key
      $('promptKey').textContent = game.input.touch
        ? ({ KeyE: 'USE', KeyF: 'DRINK', KeyG: 'BOMB', Space: 'JUMP' }[key] || 'USE')
        : key.replace('Key', '');
    } else pr.classList.remove('on');
    /* USE shows itself. It is only ever meaningful when something is
       in reach, and that is exactly when the prompt is up — so the
       button appears with the prompt instead of sitting there dark. */
    if (game.input.touch) $('tbUse').hidden = !this._prompt;

    if (this._hintState !== game.state) { this._hintState = game.state; this.renderHint(); }

    $('crosshair').classList.toggle('on', p.aim > 0.5);

    // lock-on reticle
    const ret = $('reticle');
    if (game.lockTarget && game.lockTarget.alive) {
      const t = game.lockTarget;
      const s = game.project(t.x, t.y + t.stats.height * 0.72, t.z);
      ret.classList.toggle('on', !s.behind);
      ret.style.left = s.x + 'px';
      ret.style.top = s.y + 'px';
      const k = 1 + Math.sin(game.time * 5) * 0.06;
      ret.style.transform = `translate(-50%,-50%) scale(${k})`;
    } else ret.classList.remove('on');

    // damage numbers
    for (let i = this.dmgNodes.length - 1; i >= 0; i--) {
      const d = this.dmgNodes[i];
      d.t += dt;
      d.y += d.vy * dt;
      d.vy -= dt * 2.2;
      const s = game.project(d.x, d.y, d.z);
      d.el.style.left = (s.x + d.ox) + 'px';
      d.el.style.top = s.y + 'px';
      d.el.style.opacity = String(Math.max(0, 1 - d.t / 1.1));
      if (d.t > 1.1 || s.behind) { d.el.remove(); this.dmgNodes.splice(i, 1); }
    }

    // spoken lines, which follow whoever said them
    this.updateSpeech(game, dt);

    for (let i = this.barkNodes.length - 1; i >= 0; i--) {
      const b = this.barkNodes[i];
      b.t += dt;
      const r = b.rec;
      const o = r.obj;
      let drop = b.t > b.life || r.gone || !o || !o.parent;
      if (!drop) {
        o.getWorldPosition(BARK_AT);
        const s = game.project(BARK_AT.x, BARK_AT.y + 2.05, BARK_AT.z);
        if (s.behind) drop = true;
        else {
          // all of it on the page while he is, and off with him when he goes
          const half = (b.half || (b.half = b.el.offsetWidth / 2)) + 8, W = innerWidth;
          b.el.style.left = (s.x > 0 && s.x < W ? Math.max(half, Math.min(W - half, s.x)) : s.x) + 'px';
          b.el.style.top = s.y + 'px';
          b.el.style.opacity = String(Math.min(1, (b.life - b.t) / 0.5));
        }
      }
      if (drop) {
        b.el.remove();
        this.barkNodes.splice(i, 1);
        if (r.barkNode === b) r.barkNode = null;
      }
    }

    // transient panels
    if (this.toastT > 0) { this.toastT -= dt; if (this.toastT <= 0) $('toast').classList.remove('on'); }
    if (this.bigT > 0) { this.bigT -= dt; if (this.bigT <= 0) $('bigtitle').classList.remove('on'); }

    // hurt vignette
    $('hurtEdge').style.opacity = String(Math.max(
      p.hurtT > 0 ? 0.9 : 0,
      f.hearts <= 1 ? 0.3 + Math.sin(game.time * 4) * 0.12 : 0));

    this.drawMinimap(game);
    /* The dial is turned so the camera's view is up, so north goes round the
       rim to whatever angle is left over, and the pip has to show the player's
       own heading rather than the camera's — they are rarely the same,
       and with the camera trailing a turn the difference reads as the
       arrow pointing the wrong way entirely. */
    /* North is -z and a canvas counts y downward, so the land goes on the
       dial as it lies: one turn by the camera's yaw and nothing flipped. It
       was flipped once, and what was on your right was drawn on your left. */
    const dial = game.cam.yaw;
    $('compassN').style.transform = `rotate(${dial}rad)`;
    $('compassN').firstElementChild.style.transform = `rotate(${-dial}rad)`;   // the letter stays upright
    const pip = $('minimapPip');
    if (pip) {
      /* Work the arrow out through the same transform the dial itself
         uses, rather than deriving an angle by hand: put a point one
         step ahead along the direction of travel, run it through the
         rotation the canvas applies, and aim at where it lands. Doing
         the trigonometry separately is how it ended up mirrored. */
      const p = game.p;
      const moving = Math.hypot(p.vx, p.vz) > 0.6;
      const head = moving ? Math.atan2(p.vx, p.vz) : p.yaw;
      const ax = Math.sin(head), az = Math.cos(head);
      const cs = Math.cos(dial), sn = Math.sin(dial);
      const sx = ax * cs - az * sn;          // where the canvas puts it
      const sy = ax * sn + az * cs;
      pip.style.transform =
        `translate(-50%, -50%) rotate(${Math.atan2(sx, -sy)}rad)`;
    }
  }

  /* ---------------- minimap ---------------- */
  ensureBaseMap(game) {
    const hm = game.heightmap;
    if (this.baseMap && this.baseMapOf === hm) return this.baseMap;
    const { w: n, h: m } = hm;
    const cv = document.createElement('canvas');
    cv.width = n; cv.height = m;
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(n, m);
    const d = img.data;
    for (let j = 0; j < m; j++) {
      for (let i = 0; i < n; i++) {
        const k = j * n + i;
        const h = hm.data[k];
        const b = hm.biome[k];
        let [r, g, bl] = MAP_BIOME[b] || [100, 140, 70];
        if (h < 0) {
          const deep = Math.min(1, -h / 40);
          r = 24 + (1 - deep) * 36; g = 56 + (1 - deep) * 54; bl = 110 + (1 - deep) * 50;
        } else {
          // hillshade from the local gradient, light from the north-west
          const hl = hm.data[j * n + Math.max(0, i - 1)];
          const hr = hm.data[j * n + Math.min(n - 1, i + 1)];
          const hu = hm.data[Math.max(0, j - 1) * n + i];
          const hd = hm.data[Math.min(m - 1, j + 1) * n + i];
          const sx = (hl - hr) / (2 * hm.step), sz = (hu - hd) / (2 * hm.step);
          const shade = Math.max(0.35, Math.min(1.5, 1 + (sx * 0.9 + sz * 0.9) * 2.4));
          r = Math.min(255, r * shade); g = Math.min(255, g * shade); bl = Math.min(255, bl * shade);
        }
        d[k * 4] = r; d[k * 4 + 1] = g; d[k * 4 + 2] = bl; d[k * 4 + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    this.baseMap = cv; this.baseMapOf = hm;
    return cv;
  }

  drawMinimap(game) {
    const base = this.ensureBaseMap(game);
    const c = this.mini;
    const S = 296;
    const hm = game.heightmap;
    c.save();
    c.clearRect(0, 0, S, S);
    c.fillStyle = '#0a0d13';
    c.fillRect(0, 0, S, S);
    if (game.inUnder) {
      const { x, z } = game.p;
      c.translate(S / 2, S / 2);
      c.rotate(game.cam.yaw);
      dialUnder(c, { x, z, scale: S / 64, reach: S / 2 - 48, turn: game.cam.yaw, seen: recallUnder(game.f.under),
        auri: game.f.under.met && game.delveRoom ? { x: game.delveRoom.userData.auri.wx, z: game.delveRoom.userData.auri.wz } : null });
      c.restore();
      return;
    }
    // 420 m across the dial
    const span = 260;
    const [hx, hz] = game.here;
    const px = (hx + hm.halfX) / hm.step, pz = (hz + hm.halfZ) / hm.step;
    const srcSpan = span / hm.step;
    c.translate(S / 2, S / 2);
    c.rotate(game.cam.yaw);
    c.imageSmoothingEnabled = true;
    c.drawImage(base, px - srcSpan / 2, pz - srcSpan / 2, srcSpan, srcSpan, -S / 2, -S / 2, S, S);
    const scale = S / span;

    /* the road, drawn as the line it is: without it the dial is a green
       disc with dots on it and tells you nothing about where you are */
    {
      c.lineWidth = 7; c.strokeStyle = 'rgba(146,138,122,.85)';
      c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath();
      for (const line of game.roads) line.forEach(([rx, rz], i) => {
        const dx = (rx - hx) * scale, dz = (rz - hz) * scale;
        if (i) c.lineTo(dx, dz); else c.moveTo(dx, dz);
      });
      c.stroke();
      c.lineWidth = 2.4; c.strokeStyle = 'rgba(196,188,170,.6)';
      c.stroke();
    }

    // markers
    for (const poi of game.pois) {
      // the University is marked at its doors, which are what you are looking for
      const node = poi.kind === POI.UNIVERSITY && game.propNodes.get(poi.id);
      const [mx, mz] = node && node.obj.userData.doors ? game.archiveDoors(node) : [poi.x, poi.z];
      const dx = mx - hx, dz = mz - hz;
      if (Math.abs(dx) > span / 2 || Math.abs(dz) > span / 2) continue;
      if (poi.kind === POI.TOWN && poi.plan === 'college') continue;       // the mark at the Archives' doors is enough
      let col = null, r = 4;
      if (poi.kind === POI.WAYSTONE) { col = '#ffb44a'; r = 6; }
      else if (poi.kind === POI.DELVE) col = game.f.delves[poi.id] ? '#ffb44a' : '#9a8f7a';
      else if (poi.kind === POI.CAMP && !game.f.camps[poi.id]) col = '#e8465a';
      else if (poi.kind === POI.INN) col = '#d8bd72';
      else if (poi.kind === POI.TREE) col = '#e6dcc4';
      else if (poi.kind === POI.UNIVERSITY) { col = '#c86a3a'; r = 7; }
      else if (poi.kind === POI.TOWN) { col = '#e8c06a'; r = 6; }
      if (!col) continue;
      c.save();
      c.translate(dx * scale, dz * scale);
      c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2);
      c.fillStyle = col; c.fill();
      c.lineWidth = 1.4; c.strokeStyle = 'rgba(10,13,19,.85)'; c.stroke();
      c.restore();
    }

    /* Living things, which is most of what you actually want from a dial
       at this range: who is hostile, who is just on the road. */
    const blip = (wx, wz, r, fill, ring) => {
      const dx = wx - hx, dz = wz - hz;
      if (Math.abs(dx) > span / 2 || Math.abs(dz) > span / 2) return;
      c.save();
      c.translate(dx * scale, dz * scale);
      c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2);
      c.fillStyle = fill; c.fill();
      if (ring) { c.lineWidth = 1.2; c.strokeStyle = ring; c.stroke(); }
      c.restore();
    };
    for (const e of game.enemies) {
      if (!e.alive || e.scene !== game.scene) continue;
      blip(e.x, e.z, e.alert ? 4.2 : 3.2,
        e.alert ? '#ff5a4a' : 'rgba(216,84,70,.7)', 'rgba(10,13,19,.8)');
    }
    for (const tr of game.travellers || []) {
      for (const part of tr.parts) {
        if (part.rides || part.wheels) continue;
        const pos = part.obj.position;
        blip(pos.x, pos.z, 2.6, 'rgba(206,196,170,.85)');
      }
    }
    for (const f of game.townsfolk || []) {
      // the one with your purse is the one worth seeing
      if (f.thief) blip(f.x, f.z, 4.2, '#e8465a');
      else blip(f.x, f.z, 2.4, 'rgba(206,196,170,.7)');
    }

    /* Where the work is, a red flag, and what he is after, a gold one: kept
       upright, and on the rim of the dial while the place is further off
       than it shows. */
    for (const [job, cloth] of [[game.signSpot(), '#8fb4e8'], [game.goalSpot, '#f0b63c'], [game.jobAt(), '#ff5a3c']]) {
      if (!job) continue;
      const dx = (job[0] - hx) * scale, dz = (job[1] - hz) * scale, d = Math.hypot(dx, dz), k = Math.min(1, (S / 2 - 32) / (d || 1));
      c.save();
      c.translate(dx * k, dz * k);
      c.rotate(-game.cam.yaw);
      c.scale(2.1, 2.1);
      c.beginPath(); c.moveTo(0, 7); c.lineTo(0, -8);
      c.lineWidth = 4; c.lineCap = 'round'; c.strokeStyle = 'rgba(10,13,19,.85)'; c.stroke();
      c.beginPath(); c.moveTo(0, -8); c.lineTo(11, -4); c.lineTo(0, 0); c.closePath();
      c.fillStyle = cloth; c.fill();
      c.lineWidth = 1.6; c.stroke();
      c.beginPath(); c.moveTo(0, 7); c.lineTo(0, -8);
      c.lineWidth = 1.8; c.strokeStyle = '#f4ead0'; c.stroke();
      c.restore();
    }

    c.restore();

    // a ring at half range, so the dial has a sense of scale
    c.save();
    c.translate(S / 2, S / 2);
    c.beginPath(); c.arc(0, 0, S * 0.25, 0, Math.PI * 2);
    c.lineWidth = 1; c.strokeStyle = 'rgba(216,199,160,.14)'; c.stroke();
    c.restore();
  }

  /* ---------------- pause ---------------- */
  openPause(game, tab) {
    $('pause').classList.add('on');
    this.setTab(tab || 'status');
    this.renderAllControls();
    const f = game.f, touch = game.input.touch;
    $('pauseName').textContent = f.name || 'TRAVELLER';
    const mins = Math.floor(f.playtime / 60), hrs = Math.floor(mins / 60);
    $('pauseSub').textContent =
      `${game.regionName} · ${game.sky.season} · ${game.sky.clockText()} · ${hrs}h ${mins % 60}m on the road`;

    const w = game.arm;
    const aim = game.goalCard();
    renderCards($('pauseGoal'), [
      { icon: 'map', name: aim.title, val: `${aim.did}<small>/${aim.all}</small>`, dim: aim.over, desc: aim.line },
    ]);
    renderCards($('pauseGear'), [
      { icon: 'sword', name: w.name, val: w.dmg, dim: !f.weapon,
        desc: f.weapon
          ? `${w.dmg} damage${game.keen ? ', and a quarter more while it is keen' : ''} · ${w.reach.toFixed(1)} m reach · tap to swing${game.owned ? ', hold to spin' : ''}`
          : f.iron && !f.ketan ? 'A bar of pig iron. Better than your hands, and a smith can make a sword of it'
          : f.ketan ? 'What Vashet taught you. It wants nothing in your hands' : 'You walked out with nothing. Pick up pig iron if you see it' },
      { icon: 'camp', name: 'PIG IRON', val: f.iron || 0, dim: !f.iron,
        desc: `A smith makes a sword from ${FORGED[1].iron}, a better one from ${FORGED[2].iron}, and the best from ${FORGED[3].iron}, and wants coin too. Bandit camps have it, and old cellars` },
      { icon: 'bow', name: 'TRAVELLER\'S BOW', val: f.arrows,
        desc: (touch ? 'Hold BOW' : 'Hold R') + ' to aim · a shot to the head lands for 2.4×' },
      { icon: 'bomb', name: 'REMOTE BOMB', val: f.bombs,
        desc: (touch ? 'BOMB' : 'G') + ' to throw · the only thing that opens a cracked wall' },
      ...(game.owned ? [{ icon: 'glider', name: 'CALLING THE WIND', val: f.hasGlider ? '' : '—', dim: !f.hasGlider,
        desc: f.hasGlider ? `Jump, then ${touch ? 'JUMP' : 'Space'} again in the air — your Alar is your altitude`
          : 'Wake any waystone and the trick is yours' }] : []),
      { icon: 'heart', name: 'CONSTITUTION', val: f.maxHearts,
        desc: 'Each one is four quarters of life' },
      { icon: 'alar', name: f.nameLost ? 'ALAR  ·  NAME LOST' : 'ALAR',
        val: game.alarCap.toFixed(1) + '×', dim: !!f.nameLost,
        desc: `The will you spend climbing, running${game.owned ? ', binding and calling the wind' : ' and binding'}; it returns when you stand still` },
      { icon: 'rune', name: 'HEART OF STONE', val: f.stoneHeart ? '−33%' : `${Math.min(PRACTICE, f.closeBinds || 0)}<small>/${PRACTICE}</small>`, dim: !f.stoneHeart,
        desc: f.stoneHeart ? 'You keep hold of it in a fight now. Every binding takes a third less Alar'
          : (f.closeBinds || 0) >= PRACTICE ? 'Master Elxa Dal will teach you to hold it in a fight. He walks the University grounds'
          : `${touch ? 'BIND' : 'V'} sends heat into an enemy. Do it by iron, a hair or blood ten times, then find Master Elxa Dal at the University` },
      { icon: 'coat', name: 'UNDER THE CLOAK', val: f.coat ? '−' + Math.round((1 - COATS[f.coat].takes) * 100) + '%' : '—', dim: !f.coat,
        desc: f.coat ? COATS[f.coat].name[0] + COATS[f.coat].name.slice(1).toLowerCase() + '. Every blow does that much less' : 'A shirt. A smith sells better' },
      { icon: 'pack', name: 'YOUR PACK', val: `${loadsIn(f.goods)}<small>/${game.packHolds}</small>`, dim: !loadsIn(f.goods),
        desc: Object.keys(f.goods || {}).map(id => `${f.goods[id]} ${GOODS[id].name.toLowerCase()}`).join(', ') || 'No goods in it. A provisioner sells what the town makes, by the load' },
      { icon: 'rune', name: 'THE LACKLESS BOX', val: f.box ? '1' : '—', dim: !f.box,
        desc: f.boxOpened ? 'Open, with a piece of dark glass in it. It keeps your name, so dying does not cost you that now'
             : f.box ? 'Dark wood with a red grain, no hinge and no lid. It will not open for you'
                    : 'Somebody is keeping it, and it is not you' },
      { icon: 'talent', name: 'CEALDISH COIN',
        val: Money.short(Money.amount(f.purse, Money.CEALD), Money.CEALD),
        dim: !Money.amount(f.purse, Money.CEALD),
        desc: 'Ten drabs to a jot, ten jots to a talent. Good in every country there is' },
      { icon: 'talent', name: 'VINTISH COIN',
        val: Money.short(Money.amount(f.purse, Money.VINT), Money.VINT),
        dim: !Money.amount(f.purse, Money.VINT),
        desc: 'Four shims to a penny, five pennies to a bit, four bits to a noble. Good in Vintas only; a changer turns it into Cealdish and keeps a cut' },
    ]);

    const delves = game.pois.filter(p => p.kind === POI.DELVE).length;
    const waystones = game.pois.filter(p => p.kind === POI.WAYSTONE).length;
    const runes = game.pois.filter(p => p.kind === POI.RUNE).length;
    const camps = game.pois.filter(p => p.kind === POI.CAMP).length;
    renderCards($('pauseJourney'), [
      { icon: 'map', name: 'YOUR WORK', val: f.jobsDone || 0, dim: !f.job, desc: game.jobLine() },
      { icon: 'map', name: 'THE UNIVERSITY', val: f.student ? RANKS[f.student.rank] : '—', dim: !f.student, desc: game.studentLine() },
      { icon: 'delve', name: 'DELVES', val: `${Object.keys(f.delves).length}<small>/${delves}</small>`,
        desc: 'Each one holds a trial, and an iron spoke at the end of it' },
      { icon: 'waystone', name: 'WAYSTONES', val: `${Object.keys(f.waystones).length}<small>/${waystones}</small>`,
        desc: 'Wake one and the country around it is drawn onto your map' },
      { icon: 'spoke', name: 'IRON SPOKES', val: f.orbs,
        desc: 'Four, at an iron wheel, buy a heart or more Alar. So does one, and some coin' },
      { icon: 'rune', name: 'RUNE RUBBINGS', val: `${f.rune}<small>/${runes}</small>`,
        desc: 'Under stones, in rings of stone, up in the branches' },
      { icon: 'camp', name: 'CAMPS CLEARED', val: `${Object.keys(f.camps).length}<small>/${camps}</small>`,
        desc: 'Routed men do not come back to that fire' },
      { icon: 'clock', name: 'TIME ON THE ROAD', val: `${hrs}<small>h</small> ${mins % 60}<small>m</small>`,
        desc: `It is ${game.sky.clockText()} in ${game.sky.season.toLowerCase()} out here, and ${game.sky.falling ? game.sky.falling.toLowerCase() + 'ing' : game.sky.isNight ? 'dark' : 'clear'}` },
      { icon: 'grave', name: 'DEATHS', val: f.deaths,
        desc: f.deaths ? 'The road endures' : 'Not once' },
      { icon: 'rune', name: 'SIGNS SEEN', val: f.signsSeen || 0, dim: !f.signsSeen,
        desc: f.signsSeen ? `${Object.keys(f.signs || {}).length} of the seven kinds. Nobody else will discuss it`
                          : 'The world has not gone wrong near you yet' },
      { icon: 'map', name: 'LAND WALKED', val: Object.keys(f.seen).length,
        desc: 'Map squares you have seen with your own eyes' },
    ]);
  }
  closePause() { $('pause').classList.remove('on'); }

  /* ---------------- map ----------------
     The map is drawn the way a map in a book is drawn: ink on paper,
     not a satellite photo. Everything here is generated — the paper
     grain, the sea hatching, the contours and the coast outline all
     come out of the same height field the world is built from, which
     is the only way anything gets drawn inside the artifact.

     The colours are an ink palette rather than a biome palette: land
     is the paper with ink laid over it, and what separates field from
     forest from rock is how much ink and what kind, not hue. Hue is
     reserved for the few things that have to be found at a glance —
     the sea, a woken greystone, you.
  */
  openMap(game) {
    $('map').classList.add('on');
    const f = game.f, under = game.inUnder;
    document.querySelector('.maphead h2').textContent = under ? 'MAP OF THE UNDERTHING' : 'MAP OF THE FOUR CORNERS';
    const known = under && underKnown(recallUnder(f.under)), left = known && known.mouths.length;
    $('mapSub').textContent = under ? `${known.rooms.length} of ${known.all} rooms walked · ${left} ${left === 1 ? 'way' : 'ways'} not taken`
      : `${Object.keys(f.seen).length} squares walked · ${Object.keys(f.delves).length} delves found · ${Object.keys(f.waystones).length} waystones woken`;
    $('mapLegend').innerHTML = (under ? UNDER_KEY : MAP_KEY).map(([k, label]) =>
      `<span><svg viewBox="-12 -12 24 24" width="28" height="28">${k === 'job' || k === 'goal' || k === 'sign' ? `<g transform="translate(-4 9)">${MARK[k]}</g>` : MARK[k]}</svg>${label}</span>`).join('');
    $('mapHint').textContent = game.input.touch ? 'Drag to move · pinch to zoom · tap a symbol for its name'
      : game.input.usingTrackpad ? 'Two fingers to move · pinch to zoom · point at a symbol for its name'
        : 'Drag to move · wheel to zoom · point at a symbol for its name';
    this.mapSheet = under ? this.underPaper || (this.underPaper = makePaper()) : this.makeSheet(game);
    this.mapView = null;
    this.layoutMap();
  }
  closeMap() {
    $('map').classList.remove('on');
    this.mapView = null; this.mapPoint = null; this.mapPins = null; this.mapSheet = null;
    $('mapTip').classList.remove('on');
  }

  /* ---------------- moving about the map ----------------
     The sheet is `side` CSS pixels square and the view is a window onto
     it, centred on a world position. Fitting the whole sheet into the
     window was tidy and could not be read: on a laptop it came out near
     five hundred pixels, with ten-unit lettering drawn at eight. So it
     opens close, on you, and the whole sheet is one button away. */
  layoutMap() {
    if (!$('map').classList.contains('on')) return;
    const wrap = $('mapwrap'), cv = $('mapcanvas');
    const w = wrap.clientWidth, h = wrap.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    $('mapmarks').setAttribute('viewBox', `0 0 ${w} ${h}`);
    this.mapSize = { w, h, dpr };
    const [x, z] = this.mapMe();
    if (!this.mapView) this.mapView = { x, z, side: this.mapSides().open };
    this.zoomMap(1);
  }

  /** Where he is on the sheet that is up. Below, his place in the room is
      his place on the plan; in any other room he is at its door. */
  mapMe() {
    const g = this.game;
    return g.inUnder ? [g.p.x, g.p.z] : g.here;
  }

  /** The ground the sheet covers: half its width and height, and its middle. */
  mapGround() {
    if (this.game.inUnder) return underPaper(this.mapSize.w, this.mapSize.h);
    const { halfX, halfZ } = this.game.heightmap;
    return { halfX, halfZ, cx: 0, cz: 0 };
  }

  /** The three sizes that matter: the whole sheet, how it opens, and how close it goes. */
  mapSides() {
    const { w, h } = this.mapSize, { halfX, halfZ } = this.mapGround();
    const all = Math.min(w, h * halfX / halfZ);
    if (this.game.inUnder) {
      // nine pixels to the metre, or seventy metres across a small window
      const open = Math.max(all, 2 * halfX * Math.max(5.5, Math.min(9, Math.min(w, h) / 70)));
      return { all, open, max: open * 3 };
    }
    const open = Math.max(all, 2000, innerWidth * 1.5);
    return { all, open, max: open * 2.5 };
  }

  /** Zoom by a factor, holding still whatever is under (ax, ay) in the window. */
  zoomMap(by, ax, ay) {
    const v = this.mapView;
    if (!v) return;
    const { w, h } = this.mapSize, s = this.mapSides();
    const world = this.mapGround().halfX * 2;
    const next = Math.max(s.all, Math.min(s.max, v.side * by));
    if (ax !== undefined) {
      const k = world / v.side - world / next;
      v.x += (ax - w / 2) * k; v.z += (ay - h / 2) * k;
    }
    v.side = next;
    this._mapMarksDirty = true;
    this.panMap(0, 0);
  }

  /** Slide the window by CSS pixels, and never off the edge of the paper. */
  panMap(dx, dy) {
    const v = this.mapView;
    if (!v) return;
    const { w, h } = this.mapSize, { halfX, halfZ, cx, cz } = this.mapGround();
    const per = halfX * 2 / v.side;
    const hold = (at, span, half) => {
      const room = half - (span / 2) * per;
      return room <= 0 ? 0 : Math.max(-room, Math.min(room, at));
    };
    v.x = cx + hold(v.x - cx + dx * per, w, halfX); v.z = cz + hold(v.z - cz + dy * per, h, halfZ);
    if (this._mapFrame) return;
    this._mapFrame = requestAnimationFrame(() => {
      this._mapFrame = 0;
      if (this.mapView) this.drawBigMap(this.game);
    });
  }

  centreMap() {
    const v = this.mapView;
    if (!v) return;
    [v.x, v.z] = this.mapMe(); v.side = this.mapSides().open;
    this.zoomMap(1);
  }

  /** Held keys and a pad's sticks, once a frame while the map is up. */
  steerMap(inp, dt) {
    const pad = inp.pad || {};
    const on = (...c) => inp.down(...c) ? 1 : 0;
    const x = on('ArrowRight', 'KeyD') - on('ArrowLeft', 'KeyA') + (pad.lx || 0);
    const y = on('ArrowDown', 'KeyS') - on('ArrowUp', 'KeyW') + (pad.ly || 0);
    const z = on('Equal', 'NumpadAdd') - on('Minus', 'NumpadSubtract') - (pad.ry || 0);
    if (z) this.zoomMap(Math.exp(z * dt * 1.8));
    if (x || y) this.panMap(x * dt * 700, y * dt * 700);
  }

  armMap(game) {
    const root = $('map'), wrap = $('mapwrap');
    const at = e => {
      const r = wrap.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    $('mapIn').onclick = () => this.zoomMap(1.4);
    $('mapOut').onclick = () => this.zoomMap(1 / 1.4);
    $('mapAll').onclick = () => this.zoomMap(0);
    $('mapMe').onclick = () => this.centreMap();
    $('mapKeyBtn').onclick = () => root.classList.toggle('key');
    addEventListener('resize', () => this.layoutMap());

    /* The whole overlay listens, not just the paper: a pinch that lands
       on the key would otherwise zoom the browser page instead. */
    root.addEventListener('wheel', e => {
      const onPaper = wrap.contains(e.target);
      if (!e.ctrlKey && !onPaper) return;       // the key may need to scroll
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : 1;
      const [ax, ay] = at(e);
      const about = onPaper ? [ax, ay] : [];
      if (e.ctrlKey) {
        const d = Math.max(-40, Math.min(40, e.deltaY * unit));
        this.zoomMap(Math.exp(-d * 0.01), ...about);
        return;
      }
      game.input.sniffDevice(e);
      /* On a touchpad every swipe moves the paper, however hard: a fast
         one looks exactly like a wheel notch. It scrolls the way any
         page does on that machine. */
      const notch = !game.input.usingTrackpad && e.deltaX === 0
        && (e.deltaMode === 1 || Math.abs(e.deltaY) >= 60);
      if (notch) this.zoomMap(e.deltaY < 0 ? 1.2 : 1 / 1.2, ax, ay);
      else this.panMap(e.deltaX * unit, e.deltaY * unit);
    }, { passive: false });

    // Safari reports a trackpad pinch as gesture events; on a phone the pointers below do it
    let scale = 1;
    root.addEventListener('gesturestart', e => { e.preventDefault(); scale = e.scale; });
    root.addEventListener('gesturechange', e => {
      e.preventDefault();
      if (game.input.touch) return;
      this.zoomMap(e.scale / scale, ...(wrap.contains(e.target) ? at(e) : []));
      scale = e.scale;
    });

    /* Pointing shows a name; so does a tap, for a finger that cannot hover.
       The point is kept so a pan or a zoom under a still pointer is right. */
    const point = (e, reach) => {
      const on = e && !e.target.closest('button');
      this.mapPoint = on ? { x: at(e)[0], y: at(e)[1], reach } : null;
      if (this.mapAt) this.showMapTip();
    };
    wrap.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') point(e, 13); });
    wrap.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') point(null); });
    wrap.addEventListener('click', e => point(e, this.game.input.touch ? 26 : 13));
    const held = new Map();
    wrap.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      held.set(e.pointerId, at(e));
      try { wrap.setPointerCapture(e.pointerId); } catch (err) { /* a nicety */ }
    });
    wrap.addEventListener('pointermove', e => {
      const was = held.get(e.pointerId);
      if (!was) return;
      const now = at(e);
      if (held.size === 1) this.panMap(was[0] - now[0], was[1] - now[1]);
      else {
        const other = [...held].find(([id]) => id !== e.pointerId)[1];
        const gap = q => Math.max(20, Math.hypot(q[0] - other[0], q[1] - other[1]));
        const mid = q => [(q[0] + other[0]) / 2, (q[1] + other[1]) / 2];
        const a = mid(was), b = mid(now);
        this.panMap(a[0] - b[0], a[1] - b[1]);
        this.zoomMap(gap(now) / gap(was), b[0], b[1]);
      }
      held.set(e.pointerId, now);
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      wrap.addEventListener(ev, e => held.delete(e.pointerId));
    }
    wrap.addEventListener('dblclick', e => {
      if (!e.target.closest('button')) this.zoomMap(1.6, ...at(e));
    });
  }

  /* The engraved land, baked once per world. Separate from the minimap's
     base: the dial wants colour you can read in a glance out of the
     corner of your eye, and this wants ink. */
  ensureParchment(game) {
    const hm = game.heightmap;
    if (this.parchment && this.parchmentOf === hm) return this.parchment;
    const { w: n, h: m } = hm;
    const cv = document.createElement('canvas');
    cv.width = n; cv.height = m;
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(n, m);
    const d = img.data;

    const PAPER = [226, 211, 180];      // the page
    const INK = [52, 38, 26];           // the pen
    const SEA = [150, 152, 140];        // the wash the water gets

    /* paper grain: two octaves of value noise off a cheap hash, so the
       page has a tooth to it instead of being a flat fill */
    const h2 = (x, y) => {
      let v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
      return v - Math.floor(v);
    };
    const vnoise = (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y);
      const xf = x - xi, yf = y - yi;
      const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      const a = h2(xi, yi), b = h2(xi + 1, yi), c = h2(xi, yi + 1), e = h2(xi + 1, yi + 1);
      return (a + (b - a) * u) + ((c + (e - c) * u) - (a + (b - a) * u)) * v;
    };

    /* How much ink a biome asks for, and whether it is drawn as a tone
       or as a texture. A map does not colour a forest green; it stipples
       it. */
    const INKING = {
      [BIOME.FIELD]: 0.04, [BIOME.BEACH]: 0.02, [BIOME.MARSH]: 0.14,
      [BIOME.FOREST]: 0.20, [BIOME.HIGHLAND]: 0.16, [BIOME.SNOW]: 0.03,
      [BIOME.DESERT]: 0.05, [BIOME.VOLCANO]: 0.30, [BIOME.OCEAN]: 0,
    };

    const at = (i, j) => hm.data[Math.max(0, Math.min(m - 1, j)) * n + Math.max(0, Math.min(n - 1, i))];
    const sea = WORLD.seaLevel;

    for (let j = 0; j < m; j++) {
      for (let i = 0; i < n; i++) {
        const k = j * n + i;
        const h = hm.data[k];
        const b = hm.biome[k];
        const grain = vnoise(i * 0.42, j * 0.42) * 0.55 + vnoise(i * 0.09, j * 0.09) * 0.45;
        let ink = 0;                       // 0 bare paper, 1 full ink
        let tint = PAPER;

        if (h < sea) {
          /* the sea is a wash plus ruled hatching, closer together the
             deeper it gets — the ruling is what says "water" on a map
             where nothing is allowed to be blue enough to shout */
          tint = SEA;
          const deep = Math.min(1, (sea - h) / 26);
          ink = 0.10 + deep * 0.16;
          const period = 7 - Math.round(deep * 3);
          if (((j + Math.round(Math.sin(i * 0.07) * 1.6)) % period) === 0) ink += 0.22;
        } else {
          // hillshade, light from the north-west, as shading rather than colour
          const sx = (at(i - 1, j) - at(i + 1, j)) / (2 * hm.step);
          const sz = (at(i, j - 1) - at(i, j + 1)) / (2 * hm.step);
          const slope = Math.hypot(sx, sz);
          const lit = (sx * 0.78 + sz * 0.78);
          ink = (INKING[b] ?? 0.08) + Math.max(0, -lit) * 0.80 + slope * 0.22;

          /* hachures on anything properly steep: short strokes running
             with the fall line, which is how a range reads as a range
             and not as a grey smear */
          if (slope > 0.34) {
            const ang = Math.atan2(sz, sx);
            const along = i * Math.cos(ang) + j * Math.sin(ang);
            if ((Math.round(along) % 3) === 0) ink += Math.min(0.30, (slope - 0.34) * 0.85);
          }
          /* Keep the land this side of solid black. Ink that saturates
             stops carrying shape — a mountain and a cliff print the
             same — and the lettering has nothing to sit on. */
          ink = Math.min(ink, 0.66);

          // contours every 22 m, drawn faintly
          const band = 22;
          const lvl = Math.floor(h / band);
          if (lvl !== Math.floor(at(i + 1, j) / band) || lvl !== Math.floor(at(i, j + 1) / band)) {
            ink += 0.17;
          }

          // forest gets a stipple on top of its tone
          if (b === BIOME.FOREST && vnoise(i * 1.7, j * 1.7) > 0.72) ink += 0.26;
          if (b === BIOME.MARSH && (j % 4 === 0) && vnoise(i * 0.8, j * 0.8) > 0.55) ink += 0.2;
        }

        // the coast: an ink line wherever land meets water
        if (h >= sea && (at(i - 1, j) < sea || at(i + 1, j) < sea
          || at(i, j - 1) < sea || at(i, j + 1) < sea)) ink = 0.92;

        ink = Math.max(0, Math.min(1, ink + (grain - 0.5) * 0.09));
        const paper = 1 - (grain - 0.5) * 0.085;
        for (let ch = 0; ch < 3; ch++) {
          d[k * 4 + ch] = Math.max(0, Math.min(255, (tint[ch] * paper) * (1 - ink) + INK[ch] * ink));
        }
        d[k * 4 + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    this.parchment = cv; this.parchmentOf = hm;
    return cv;
  }

  /** The land with unsurveyed country papered over, made once per opening. */
  makeSheet(game) {
    const base = this.ensureParchment(game);
    const hm = game.heightmap, S = 2048, H = Math.round(S * hm.halfZ / hm.halfX);
    const cv = document.createElement('canvas');
    cv.width = S; cv.height = H;
    const c = cv.getContext('2d');
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';
    c.drawImage(base, 0, 0, S, H);

    /* Unsurveyed country goes back to bare paper rather than black.
       A map does not darken what the cartographer never saw — it just
       has nothing on it there, and the few marks that are there read
       all the louder for the space around them. Whole pixels only, or
       the translucent squares show a seam where they meet. */
    c.fillStyle = 'rgba(224,209,178,.86)';
    const px = (cell, half) => Math.round(((cell - 0.5) * 128 + half) / (hm.halfX * 2) * S);
    const nx = Math.ceil(hm.halfX / 128) + 1, nz = Math.ceil(hm.halfZ / 128) + 1;
    for (let cz = -nz; cz <= nz; cz++) {
      for (let cx = -nx; cx <= nx; cx++) {
        let lit = false;
        for (let j = -1; j <= 1 && !lit; j++) for (let i = -1; i <= 1; i++) {
          if (game.f.seen[(cx + i) + ',' + (cz + j)]) { lit = true; break; }
        }
        if (!lit) c.fillRect(px(cx, hm.halfX), px(cz, hm.halfZ), px(cx + 1, hm.halfX) - px(cx, hm.halfX), px(cz + 1, hm.halfZ) - px(cz, hm.halfZ));
      }
    }
    return cv;
  }

  /* Everything on the sheet is placed in sheet pixels, 0 to `side` across, and
     the window slides over that. Marks and lettering are laid out again
     only when the zoom changes; a pan just moves them. */
  drawBigMap(game) {
    const { w, h, dpr } = this.mapSize;
    const v = this.mapView, S = v.side;
    const under = game.inUnder, { halfX, halfZ, cx, cz } = this.mapGround();
    const k = S / (halfX * 2), H = halfZ * 2 * k;
    const toX = x => (x - cx + halfX) * k, toY = z => (z - cz + halfZ) * k;
    const ox = w / 2 - toX(v.x), oy = h / 2 - toY(v.z);
    // ink and lettering grow with the sheet, but only between legible and loud
    const u = Math.max(1.15, Math.min(w < 600 ? 1.3 : 1.6, under ? k / 6 : S / 1280));

    const c = $('mapcanvas').getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, w * dpr, h * dpr);
    c.setTransform(dpr, 0, 0, dpr, ox * dpr, oy * dpr);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';
    if (under) {                      // one tile of bare paper, at the same grain whatever the zoom
      const paper = c.createPattern(this.mapSheet, 'repeat');
      paper.setTransform(new DOMMatrix().scale(1.5));
      c.fillStyle = paper; c.fillRect(0, 0, S, H);
    } else c.drawImage(this.mapSheet, 0, 0, S, H);

    if (under) drawUnder(c, { X: toX, Z: toY, k, u, known: underKnown(recallUnder(game.f.under)), steps: game._underSteps || [] });

    // the roads, drawn as a surveyed line: a pale bed under ink
    if (!under) {
      c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath();
      for (const line of game.roads) line.forEach(([rx, rz], i) =>
        i ? c.lineTo(toX(rx), toY(rz)) : c.moveTo(toX(rx), toY(rz)));
      c.lineWidth = 4.2 * u; c.strokeStyle = 'rgba(232,220,194,.85)'; c.stroke();
      c.lineWidth = 1.5 * u; c.strokeStyle = 'rgba(62,46,32,.75)'; c.stroke();
      c.setLineDash([u, 5 * u]); c.lineWidth = 3.4 * u;
      c.strokeStyle = 'rgba(62,46,32,.45)'; c.stroke();
      c.setLineDash([]);
    }

    /* the route you actually walked, in a different hand from the
       printed road — this part of the map is yours */
    const tr = under ? null : game.f.trail;
    if (tr && tr.length > 3) {
      c.lineWidth = 2.1 * u; c.strokeStyle = 'rgba(138,74,34,.8)';
      c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath();
      for (let i = 0; i < tr.length; i += 2) {
        const x = toX(tr[i]), y = toY(tr[i + 1]);
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.stroke();
    }

    // a ruled frame, inside the paper rather than around it
    c.strokeStyle = 'rgba(62,46,32,.8)';
    c.lineWidth = 2.4; c.strokeRect(7, 7, S - 14, H - 14);
    c.lineWidth = 0.9; c.strokeRect(14, 14, S - 28, H - 28);

    if (this._mapMarksDirty) {
      this._mapMarksDirty = false;
      if (under) this.letterUnder(game, S, H, u, toX, toY);
      else this.letterMap(game, S, u);
    }
    $('mapWorld').setAttribute('transform', `translate(${ox} ${oy})`);
    this.mapAt = { ox, oy };
    this.showMapTip();
    $('mapNorth').setAttribute('transform', `translate(${w - 44} ${h - 42})`);
  }

  /** The name and one line about whatever is under the pointer, or was tapped. */
  showMapTip() {
    const tip = $('mapTip'), q = this.mapPoint;
    let near = null;
    if (q && this.mapView && this.mapPins) {
      let best = Infinity;
      for (const pin of this.mapPins) {
        const d = Math.hypot(pin.x + this.mapAt.ox - q.x, pin.y + this.mapAt.oy - q.y);
        if (d < best && d < Math.max(pin.r + 5, q.reach)) { best = d; near = pin; }
      }
    }
    tip.classList.toggle('on', !!near);
    if (!near) return;
    if (this._tipFor !== near) {
      this._tipFor = near;
      tip.firstElementChild.textContent = near.name;
      tip.lastElementChild.textContent = near.note;
    }
    const { w } = this.mapSize, tw = tip.offsetWidth, th = tip.offsetHeight;
    const x = near.x + this.mapAt.ox, y = near.y + this.mapAt.oy;
    const above = y - near.r - 8 - th;
    tip.style.left = Math.max(6, Math.min(w - tw - 6, x - tw / 2)) + 'px';
    tip.style.top = (above > 6 ? above : y + near.r + 8) + 'px';
  }

  /** What puts names on a sheet S by H without one crossing another. */
  lettering(S, H, u) {
    let written = '';
    /* Lettering is laid down in one pass at the end, not as each thing
       is drawn, because a map that lets its names overlap is unreadable
       and the only way to stop that is to know about all of them at
       once. Names are placed strongest first and anything that would
       land on top of a name already down is dropped — which is what a
       cartographer does, and why small places lose their labels on a
       crowded sheet and keep their dots. */
    const placed = [];
    /* A name printed over a symbol hides the thing it was meant to point
       at, so symbols hold their ground too: each spot costs what it
       crosses plus how far it strays, the cheapest wins, and symbols are
       drawn on top. Straying has to cost: without it THE ATURAN EMPIRE
       left Atur for the empty middle of the map. Names never cross. */
    const pins = [];
    const pin = (x, y, r) => pins.push([x - r * u, y - r * u, r * 2 * u, r * 2 * u]);
    const pen = this._mapPen || (this._mapPen = document.createElement('canvas').getContext('2d'));
    const widthOf = (text, st) => {
      pen.font = `${st.size * u}px "${st.family}"`;
      return pen.measureText(text).width + text.length * st.sp * u;
    };
    const crossed = (list, [bx, by, bw, bh]) => list.filter(q =>
      bx < q[0] + q[2] && bx + bw > q[0] && by < q[1] + q[3] && by + bh > q[1]).length;
    /** `spots` gives left-hand baselines to try, each as [x, y, cost of being there]. */
    const letter = (text, st, spots, most = Infinity) => {
      const w = widthOf(text, st), size = st.size * u, gap = 3 * u;
      const boxes = spots(w, size).map(([x, y, far = 0]) => ({ x, y, far, box: [x - gap, y - size * 0.8 - gap, w + gap * 2, size + gap * 2] }))
        .filter(({ x, y, box }) => x > 18 && x + w < S - 18 && y - size > 16 && y < H - 20 && !crossed(placed, box));
      let to = null, least = most;
      for (const b of boxes) {
        const n = crossed(pins, b.box) + b.far;
        if (n < least) { least = n; to = b; }
      }
      if (!to) return;
      placed.push(to.box);
      written += `<text x="${to.x}" y="${to.y}" opacity="${st.op}" fill="${st.fill}" font-size="${size}"
        font-family="${st.family}" letter-spacing="${st.sp * u}" stroke="#e4d6b8" stroke-width="${2.8 * u}"
        paint-order="stroke">${esc(text)}</text>`;
    };
    // a name beside a symbol of radius r: right of it, left, then under and over
    const beside = (x, y, r) => (w, size) => {
      const g = (r + 5) * u, mid = y + size * 0.35;
      return [[x + g, mid], [x - g - w, mid], [x - w / 2, y + g + size * 0.8], [x - w / 2, y - g],
        [x + g, mid + size], [x + g, mid - size], [x - g - w, mid + size], [x - g - w, mid - size]].map((q, i) => [...q, i * 0.1]);
    };
    return { pin, letter, beside, written: () => written };
  }

  letterMap(game, S, u) {
    const tips = this.mapPins = [];
    const hm = game.heightmap;
    // markers and lettering
    const marks = $('mapWorld');
    const per = S / (hm.halfX * 2), H = hm.halfZ * 2 * per;
    const toPx = (x, z) => [(x + hm.halfX) * per, (z + hm.halfZ) * per];
    let marked = '';                    // lettering goes under the symbols
    const add = html => { marked += html; };
    const mark = (k, x, y, turn = 0, size = u) =>
      `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})">${MARK[k]}</g>`;
    /* With the whole sheet in the window there are two hundred small places
       on it. They go down to dots without names, or the country is lost
       under them. */
    const far = S < this.mapSides().open * 0.7;

    const { pin, letter, beside, written } = this.lettering(S, H, u);

    /* The names of countries are common knowledge — a map you buy in
       Imre has them on it whether or not you have ever been. Towns and
       rivers you have to have seen. */
    const LABEL = {
      nation: { size: 15, family: 'Cinzel', sp: 3.4, fill: '#4a3626', op: 0.9 },
      range: { size: 12, family: 'Cinzel', sp: 3.0, fill: '#4a3626', op: 0.82 },
      wood: { size: 12, family: 'Cinzel', sp: 3.0, fill: '#3d5233', op: 0.9 },
      water: { size: 12, family: 'Cinzel', sp: 3.0, fill: '#4a5a62', op: 0.8 },
      city: { size: 10, family: 'Barlow Semi Condensed', sp: 1.6, fill: '#3a2b1e', op: 1 },
      town: { size: 9.5, family: 'Barlow Semi Condensed', sp: 1.5, fill: '#3a2b1e', op: 1 },
      poi: { size: 10, family: 'Barlow Semi Condensed', sp: 1.6, fill: '#3a2b1e', op: 1 },
      spot: { size: 8, family: 'Barlow Semi Condensed', sp: 0.3, fill: '#3a2b1e', op: 1 },
      univ: { size: 11, family: 'Cinzel', sp: 1.8, fill: '#3a2b1e', op: 1 },
    };

    /* Symbols first, and all of them: a dropped label still leaves a
       mark on the map, so you can see there is something there. */
    const named = [];        // waystones: the spine of the game
    const small = [];        // everything else, by the names in `title`
    const RANK = [POI.INN, POI.STATUE, POI.DELVE, POI.CAMP];
    const built = [];        // towns and the University: where people are
    for (const poi of game.pois) {
      const [mx, my] = toPx(poi.x, poi.z);
      const cx = Math.round(poi.x / 128), cz = Math.round(poi.z / 128);
      if (!game.f.seen[cx + ',' + cz] && poi.kind !== POI.UNIVERSITY) continue;
      if (poi.kind === POI.TOWN && poi.plan === 'college') continue;       // the University has a mark of its own
      const put = (k, r) => {
        if (far && poi.title) { r *= 0.5; add(mark(k, mx, my, 0, u * 0.5)); }
        else { add(mark(k, mx, my)); pin(mx, my, r); }
        if (poi.title && !far) small.push([mx, my, poi.title, r, RANK.indexOf(poi.kind)]);
        tips.push({ x: mx, y: my, r: r * u, name: poi.title || poi.name, note: mapNote(poi, game.f) });
      };
      if (poi.kind === POI.WAYSTONE) {
        put(game.f.waystones[poi.id] ? 'stoneWoken' : 'stoneAsleep', 9);
        named.push([mx, my, poi.name, LABEL.poi, 7]);
      } else if (poi.kind === POI.DELVE) put(game.f.delves[poi.id] ? 'delveDone' : 'delve', 6);
      else if (poi.kind === POI.CAMP && !game.f.camps[poi.id]) put('camp', 4);
      else if (poi.kind === POI.INN) put('inn', 5);
      else if (poi.kind === POI.STATUE) put('wheel', 7);
      else if (poi.kind === POI.TOWN) {
        put('town', 7);
        built.push([mx, my, poi.name, LABEL.univ, 6]);
      } else if (poi.kind === POI.UNIVERSITY) {
        put('university', 10);
        built.push([mx, my, 'THE UNIVERSITY', LABEL.univ, 10]);
      } else if (poi.kind === POI.BRIDGE) put('bridge', 6);
      else if (poi.kind === POI.FARM || poi.kind === POI.TREE) {
        put(poi.kind, 5);
        built.push([mx, my, poi.name, LABEL.spot, 5]);
      }
    }
    const [px, py] = toPx(...game.here);
    pin(px, py, 10);
    // every dot has to be down before the first name goes looking for room
    const dots = PLACES.filter(pl => (pl.kind === 'city' || pl.kind === 'town')
      && !named.concat(built).some(l => l[2] === pl.name)
      && game.f.seen[Math.round(pl.x / 128) + ',' + Math.round(pl.z / 128)]);
    for (const pl of dots) {
      const [x, y] = toPx(pl.x, pl.z);
      add(mark('place', x, y)); pin(x, y, 3);
      tips.push({ x, y, r: 3 * u, name: pl.name, note: 'Named place. Nothing to visit yet' });
    }

    const builtNames = new Set(built.map(l => l[2]));
    const taken = new Set([...named, ...built].map(l => l[2]));

    /* Order of precedence, and it matters: a country's name is the
       biggest thing on the sheet but the least use to anyone standing
       in it, so somewhere you can walk to is lettered first and the
       country takes whatever room is left. The first pass through this
       had it the other way round and Atur, Tinue and Severen all lost
       their names to THE ATURAN EMPIRE and THE SMALL KINGDOMS.

       A country can afford to be lettered off-centre, though — it is
       a region, not a point — so rather than being dropped when its
       middle is busy it hunts outward for clear paper. Putting it
       last without that had Ademre and the Stormwal vanish off a map
       that had plenty of room for both. */
    for (const l of built) letter(l[2], l[3], beside(l[0], l[1], l[4]));
    // a greystone standing in a town does not need the name written twice
    for (const l of named) if (!builtNames.has(l[2])) letter(l[2], l[3], beside(l[0], l[1], l[4]));
    /* The hunt is mostly up and down the page on purpose. A country
       can be lettered anywhere along its own length without lying,
       but slide one sideways far enough and it ends up written over
       its neighbour — the first version let ADEMRE wander seven
       hundred metres west and sit on the Eld. */
    const HUNT = [];
    for (let d = 0; d <= 98; d += 14) {
      for (const oy of d ? [-d, d] : [0]) for (const ox of [0, -21, 21, -42, 42]) HUNT.push([ox, oy]);
    }
    const k = S / 1000;                 // the hunt is over ground, not over paper
    for (const pl of PLACES) {
      if (pl.kind === 'city' || pl.kind === 'town') continue;
      if (taken.has(pl.name)) continue;
      const [lx, ly] = toPx(pl.x, pl.z);
      letter(pl.name, LABEL[pl.kind] || LABEL.nation, (w, size) =>
        HUNT.map(([ox, oy]) => [lx + ox * k - w / 2, ly + oy * k + size * 0.35, Math.hypot(ox * 1.6, oy) / 24]));
    }
    // and last, the names with nothing standing on them yet
    for (const pl of dots) {
      const [lx, ly] = toPx(pl.x, pl.z);
      letter(pl.name, LABEL[pl.kind], beside(lx, ly, 2));
    }

    /* The small places take what room is left, and only clean paper: a
       name crossing a symbol is worse than none when pointing at the
       symbol gives you the name anyway. Zoomed right in there is ground
       enough that the last few are let through regardless. */
    const most = S > this.mapSides().open * 2 ? Infinity : 1;
    for (const [x, y, text, r] of small.sort((a, b) => a[4] - b[4])) {
      letter(text, LABEL.spot, beside(x, y, r - 2), most);
    }

    /* The map is drawn north-up and unrotated, so world +x runs right and
       world +z runs down the page. The glyph points up at zero rotation,
       and SVG rotates clockwise, so a heading h wants 180deg - h — not h
       itself, which is the mirrored version the arrow used to show. */
    const moving = Math.hypot(game.p.vx, game.p.vz) > 0.6;
    const head = moving ? Math.atan2(game.p.vx, game.p.vz) : game.p.yaw;
    const a = 180 - head * 180 / Math.PI;
    const wrong = game.signSpot();
    if (wrong) {
      const [wx, wy] = toPx(...wrong), s = game.f.sign;
      add(mark('sign', wx, wy));
      tips.push({ x: wx + 6 * u, y: wy - 13 * u, r: 10 * u, name: SIGNS[s.k].line.toUpperCase(), note: `At ${s.where}. Go and see, or keep away and let it pass` });
    }
    const goal = wrong && game.goalSpot && wrong[0] === game.goalSpot[0] && wrong[1] === game.goalSpot[1] ? null : game.goalSpot;
    if (goal) {
      const [gx, gy] = toPx(...goal), card = game.goalCard();
      add(mark('goal', gx, gy));
      tips.push({ x: gx + 6 * u, y: gy - 13 * u, r: 10 * u, name: card.title, note: card.line });
    }
    const job = game.jobAt();
    if (job) {
      const [jx, jy] = toPx(...job);
      add(mark('job', jx, jy));
      tips.push({ x: jx + 6 * u, y: jy - 13 * u, r: 10 * u, name: 'YOUR WORK', note: game.jobLine() });
    }
    add(mark('you', px, py, a));
    marks.innerHTML = written() + marked;
  }

  /** The names and symbols on the map of the Underthing. */
  letterUnder(game, S, H, u, X, Y) {
    const had = game.f.under, { rooms, ways, mouths } = underKnown(recallUnder(had)), k = S / (this.mapGround().halfX * 2);
    const tips = this.mapPins = [], { pin, letter, written } = this.lettering(S, H, u);
    let marked = '';
    const mark = (m, x, y, turn = 0) => { marked += `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${u})">${MARK[m]}</g>`; };
    const symbols = underMarks(had), hit = new Set(symbols.map(q => q[3]));
    for (const [m, x, z, name, note] of symbols) {
      mark(m, X(x), Y(z)); pin(X(x), Y(z), 9);
      tips.push({ x: X(x), y: Y(z), r: 9 * u, name, note });
    }
    for (const [id, r] of rooms) {
      const name = underTitle(id, r), x = X(r.x), y = Y(r.z);
      // a long room is several places to point at
      const n = Math.max(1, Math.round(r.hz / r.hx)), step = r.hz * 2 / n;
      for (let i = 0; i < n; i++) if (!hit.has(name)) tips.push({ x, y: Y(r.z - r.hz + step * (i + 0.5)), r: Math.min(r.hx, r.hz) * k, name, note: underNote(id, r) });
      pin(x, y, Math.min(r.hx, r.hz) * k / u);
      if (n > 1) for (let i = 0; i < n * 2; i++) pin(x, Y(r.z - r.hz + step * (i + 0.5) / 2), r.hx * k / u);
    }
    for (const q of ways) for (let t = 0; t < q.len; t += 1.5) pin(X(q.ax + q.dx * t), Y(q.az + q.dz * t), q.w * 0.6 * k / u);
    for (const q of mouths) pin(X(q.x + q.dx * 2), Y(q.z + q.dz * 2), 1.8 * k / u);
    const [mx, mz] = this.mapMe();
    pin(X(mx), Y(mz), 10);

    const big = { size: S < 700 ? 9.5 : 13, family: 'Cinzel', sp: S < 700 ? 1.2 : 2.2, fill: '#4a3626', op: 0.95 }, small = { size: 9.5, family: 'Barlow Semi Condensed', sp: 1.4, fill: '#3a2b1e', op: 1 };
    const named = new Set();
    for (const [id, r] of [...rooms].sort((a, b) => b[1].hx * b[1].hz - a[1].hx * a[1].hz)) {
      const name = underTitle(id, r);
      if (named.has(name) || r.kind === 'pipes' && id !== 'grate') continue;
      named.add(name);
      const x = X(r.x), y = Y(r.z), W = r.hx * k, D = r.hz * k, g = 13 * u;
      letter(name, name === 'THE GRATE' || name === 'THE LAST DOOR' || r.hx < 4 ? small : big, (w, size) => {
        const mid = y + size * 0.35, out = [];
        if (W * 2 > w + 30 * u) out.push([x - w / 2, y + D * 0.62, -2], [x - w / 2, y - D * 0.62, -1.9]);
        for (const e of [0, 0.35, -0.35, 0.7, -0.7]) out.push([x + W + g, mid + e * D, Math.abs(e) * 0.4], [x - W - g - w, mid + e * D, 0.1 + Math.abs(e) * 0.4]);
        out.push([x - w / 2, y + D + g + size, 0.3], [x - w / 2, y - D - g, 0.35], [x + W + g * 2, mid - D, 0.9], [x - W - g * 2 - w, mid + D, 0.9]);
        return out;
      });
    }
    const p = game.p, head = Math.hypot(p.vx, p.vz) > 0.6 ? Math.atan2(p.vx, p.vz) : p.yaw;
    mark('you', X(mx), Y(mz), 180 - head * 180 / Math.PI);
    $('mapWorld').innerHTML = written() + marked;
  }

  /* ---------------- game over ---------------- */
  showGameOver(game) {
    $('gameover').classList.add('on');
    const f = game.f;
    renderCards($('deathStats'), [
      { icon: 'delve', name: 'DELVES FOUND', val: Object.keys(f.delves).length,
        desc: 'They stay open. So does everything else you found' },
      { icon: 'waystone', name: 'WAYSTONES WOKEN', val: Object.keys(f.waystones).length,
        desc: 'The map keeps what you walked for' },
      { icon: 'rune', name: 'RUNE RUBBINGS', val: f.rune, desc: 'Still rattling in your pocket' },
      { icon: 'grave', name: 'DEATHS', val: f.deaths, desc: 'This one included' },
    ]);
    document.exitPointerLock?.();
  }
}
