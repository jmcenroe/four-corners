/* ============================================================
   ATLAS — the shape of the Four Corners

   The coast, the islands, the lakes, the ranges and the old forest,
   plotted point by point from the map in the front of the book. It is
   the one thing in the world that is not rolled: a file's seed bends
   the edge of it by a few metres and decides the hills inside it, and
   that is all.

   Plotted in units of that sheet, 1860 across and 1270 down, from its
   top left corner. A unit is four and a half metres of game. Points
   past the edge of the sheet are where the land runs off it.

   Everything else asks `Shape`, which turns a set of rings into one
   question: how far in from the edge is this, in units, below zero
   outside.
   ============================================================ */

export const SHEET = { w: 1860, h: 1270, scale: 8400 / 1860 };

/** A place on the sheet, in metres of game. North is -z, east is +x. */
export const onSheet = (u, v) => ({ x: (u - SHEET.w / 2) * SHEET.scale, z: (v - SHEET.h / 2) * SHEET.scale });

const MAINLAND = [
    [265, 35], [290, 30], [305, 8], [330, 10], [350, 20], [385, 45], [400, 62], [437, 75], [430, 120],
    [428, 150], [450, 185], [472, 200], [480, 243], [510, 268], [545, 275], [560, 297], [590, 300],
    [607, 308], [630, 300], [640, 285], [680, 268], [705, 270], [710, 290], [712, 318], [735, 325],
    [740, 340], [725, 355], [705, 345], [690, 355], [697, 370], [735, 372], [780, 360], [800, 350],
    [822, 330], [822, 310], [812, 300], [815, 290], [795, 270], [788, 315], [768, 302], [772, 292],
    [768, 270], [753, 258], [752, 230], [768, 226], [780, 205], [835, 183], [860, 215], [898, 250],
    [905, 290], [928, 310], [932, 360], [950, 375], [980, 380], [985, 395], [1010, 395], [1012, 380],
    [1040, 365], [1062, 350], [1064, 325], [1100, 310], [1118, 285], [1114, 260], [1140, 235], [1170, 215],
    [1178, 193], [1210, 188], [1240, 195], [1270, 180], [1290, 160], [1275, 130], [1262, 100], [1250, 75],
    [1238, 56], [1300, 62], [1330, 75], [1370, 87], [1395, 102], [1420, 105], [1440, 90], [1450, 70],
    [1470, 60], [1510, 62], [1570, 42], [1615, 32], [1640, 8], [1660, -40], [1960, -60], [1960, 1330],
    [1010, 1330], [1015, 1245], [1035, 1230], [1082, 1220], [1085, 1190], [1110, 1165], [1180, 1160],
    [1165, 1140], [1145, 1130], [1155, 1090], [1150, 1055], [1125, 1030], [1100, 1010], [1098, 990],
    [1130, 965], [1150, 925], [1132, 905], [1145, 885], [1135, 867], [1100, 860], [1060, 867], [1040, 875],
    [990, 868], [985, 890], [992, 915], [985, 930], [975, 920], [972, 910], [930, 905], [930, 893],
    [917, 890], [915, 920], [905, 918], [870, 918], [855, 900], [835, 915], [800, 920], [790, 922],
    [768, 920], [750, 905], [725, 885], [738, 865], [738, 850], [725, 848], [715, 862], [698, 860],
    [685, 840], [680, 820], [635, 820], [625, 840], [600, 847], [580, 843], [550, 835], [537, 820],
    [533, 790], [527, 783], [480, 780], [455, 782], [430, 795], [400, 810], [368, 850], [370, 900],
    [362, 925], [335, 945], [310, 975], [297, 970], [300, 940], [310, 925], [335, 915], [338, 895],
    [325, 895], [320, 885], [322, 870], [332, 855], [325, 830], [305, 822], [275, 825], [250, 860],
    [250, 895], [258, 908], [240, 912], [235, 935], [232, 970], [210, 975], [198, 995], [220, 1010],
    [235, 1030], [240, 1055], [230, 1070], [215, 1060], [210, 1045], [180, 1055], [173, 1075], [200, 1092],
    [220, 1090], [230, 1112], [265, 1125], [268, 1140], [250, 1150], [255, 1175], [245, 1198], [215, 1190],
    [210, 1210], [180, 1230], [150, 1235], [125, 1220], [118, 1200], [92, 1180], [75, 1190], [40, 1175],
    [20, 1160], [25, 1140], [60, 1125], [65, 1105], [85, 1095], [85, 1060], [95, 1040], [85, 1020],
    [60, 1012], [35, 1030], [25, 1060], [35, 1085], [20, 1105], [5, 1095], [-10, 1060], [-40, 1030],
    [-40, 1000], [5, 1010], [5, 990], [30, 978], [55, 980], [70, 988], [105, 975], [110, 945], [130, 915],
    [135, 890], [150, 875], [165, 850], [178, 825], [163, 805], [175, 785], [165, 770], [173, 735],
    [163, 720], [150, 732], [135, 730], [120, 700], [122, 680], [135, 655], [150, 650], [165, 630],
    [200, 625], [210, 580], [230, 545], [255, 557], [265, 535], [275, 515], [285, 490], [270, 475],
    [240, 480], [220, 455], [200, 447], [185, 415], [160, 405], [145, 415], [120, 415], [118, 440],
    [105, 440], [95, 410], [110, 380], [125, 345], [150, 322], [155, 305], [178, 290], [160, 285],
    [125, 275], [120, 250], [125, 212], [152, 210], [120, 200], [108, 185], [115, 170], [140, 150],
    [180, 168], [210, 172], [220, 185], [255, 197], [275, 185], [285, 140], [283, 110], [300, 88],
    [285, 75], [280, 55],
];
const YLL = [
    [515, 885], [540, 877], [560, 862], [590, 861], [598, 882], [615, 874], [645, 872], [655, 887],
    [685, 880], [692, 900], [685, 935], [672, 952], [660, 945], [655, 925], [625, 935], [645, 955],
    [655, 990], [672, 1020], [680, 1005], [690, 1030], [705, 1025], [705, 1075], [700, 1085], [645, 1085],
    [630, 1075], [615, 1080], [592, 1085], [600, 1110], [600, 1130], [610, 1150], [590, 1158], [562, 1172],
    [565, 1195], [532, 1193], [532, 1201], [570, 1205], [595, 1240], [610, 1260], [580, 1262], [565, 1245],
    [545, 1230], [510, 1215], [495, 1225], [478, 1255], [455, 1245], [430, 1230], [405, 1225], [385, 1205],
    [370, 1190], [385, 1175], [415, 1165], [410, 1145], [405, 1130], [430, 1115], [415, 1080], [425, 1060],
    [418, 1045], [430, 1030], [443, 1018], [395, 1020], [390, 1045], [370, 1050], [345, 1040], [338, 1065],
    [320, 1065], [315, 1025], [325, 1010], [362, 1010], [370, 950], [385, 940], [430, 930], [455, 940],
    [463, 965], [470, 960], [470, 945], [500, 940], [510, 925], [530, 905], [530, 890],
];
const JUNPUI = [
    [978, 945], [993, 936], [1010, 948], [1022, 964], [1046, 969], [1060, 985], [1053, 1001], [1030, 1007],
    [1015, 1001], [1020, 988], [1004, 981], [988, 966], [979, 962],
];
const ISLETS = [
  [
    [-60, 50], [50, 48], [75, 40], [82, 25], [93, 45], [85, 70], [50, 80], [35, 110], [30, 140], [20, 155],
    [32, 170], [25, 178], [-60, 165],
  ],
  [
    [55, 105], [90, 95], [118, 105], [122, 135], [133, 145], [105, 170], [75, 175], [68, 203], [50, 200],
    [38, 165], [45, 130],
  ],
  [
    [670, 245], [695, 232], [715, 222], [730, 230], [715, 245], [690, 252],
  ],
  [
    [742, 290], [758, 290], [764, 300], [748, 314],
  ],
  [
    [768, 318], [775, 312], [782, 322], [776, 328], [768, 325],
  ],
  [
    [1135, -15], [1200, -30], [1225, 25], [1262, 32], [1255, 46], [1225, 42], [1205, 50], [1188, 68],
    [1180, 30], [1160, 15],
  ],
  [
    [1160, 30], [1172, 28], [1178, 42], [1170, 47],
  ],
  [
    [1195, 64], [1215, 56], [1225, 62], [1238, 77], [1232, 95], [1215, 92], [1210, 80], [1200, 75],
  ],
  [
    [868, 1150], [880, 1138], [900, 1138], [908, 1155], [905, 1168], [885, 1162], [870, 1160],
  ],
  [
    [345, 1062], [358, 1058], [369, 1065], [350, 1073],
  ],
  [
    [674, 985], [685, 977], [692, 985], [688, 996], [677, 994],
  ],
];
const LAKES = [
  [
    [535, 555], [550, 548], [560, 560], [600, 562], [640, 560], [700, 585], [703, 600], [680, 605],
    [660, 620], [625, 620], [580, 610], [550, 605], [545, 585], [532, 570],
  ],
  [
    [357, 360], [366, 351], [384, 351], [393, 360], [382, 370], [366, 369],
  ],
  [
    [345, 494], [360, 478], [362, 461], [385, 472], [405, 473], [414, 490], [400, 490], [390, 481],
    [368, 484],
  ],
  [
    [990, 722], [1030, 708], [1060, 722], [1100, 720], [1110, 770], [1080, 790], [1040, 770], [990, 765],
    [985, 755],
  ],
  [
    [905, 795], [930, 770], [960, 782], [995, 795], [990, 808], [965, 810], [950, 792], [925, 790],
  ],
  [
    [1475, 703], [1490, 695], [1512, 700], [1500, 722],
  ],
  [
    [1395, 820], [1412, 790], [1435, 780], [1450, 742], [1495, 738], [1498, 755], [1465, 775], [1470, 800],
    [1465, 820], [1430, 828],
  ],
  [
    [1490, 795], [1508, 793], [1518, 828], [1500, 828],
  ],
  [
    [1230, 915], [1260, 890], [1290, 890], [1300, 855], [1345, 872], [1365, 885], [1385, 868], [1440, 895],
    [1445, 925], [1400, 935], [1365, 945], [1310, 965], [1295, 940], [1255, 950],
  ],
];

/** The two islands big enough to have a name, and the name. */
const ISLANDS = [['YLL', YLL], ['JUNPUI', JUNPUI]];

/** Which named island a point is on, or null. A seed moves the shore by up to
    a dozen units, so just off the drawn edge counts, if the mainland is
    further off than that. */
export function islandAt(u, v) {
  const off = ring => toLine([...ring, ring[0]], u, v);
  for (const [name, ring] of ISLANDS) {
    let inside = false;
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      if ((a[1] > v) !== (b[1] > v) && u < a[0] + (v - a[1]) * (b[0] - a[0]) / (b[1] - a[1])) inside = !inside;
    });
    if (inside) return name;
    const d = off(ring);
    if (d < 16 && d < off(MAINLAND)) return name;
  }
  return null;
}

/** Rings, by even and odd: a lake inside the mainland is water again. */
export const COAST = [MAINLAND, YLL, JUNPUI, ...ISLETS, ...LAKES];

export const OLD_WOOD = [[
    [1115, 575], [1230, 545], [1330, 575], [1380, 630], [1310, 710], [1340, 740], [1300, 765], [1230, 768],
    [1180, 720], [1140, 690], [1130, 620],
]];

/** Where the mountains stand: a line, and how far they reach either side of it. */
export const RANGES = [
  { half: 95, line: [[1800, -40], [1800, 250], [1790, 480], [1810, 700], [1860, 900]] },   // the Stormwal
  { half: 50, line: [[1700, 220], [1700, 450], [1690, 560], [1740, 690]] },   // and its western shoulder
  { half: 42, line: [[1275, 85], [1420, 175], [1540, 275], [1630, 370], [1660, 480]] },   // the arm that runs north-west to the coast of Modeg
  { half: 34, line: [[330, 40], [345, 110], [400, 230], [480, 290], [570, 340], [650, 420], [680, 520]] },   // down the spine of Ceald
  { half: 30, line: [[160, 380], [240, 440], [300, 510], [360, 565], [470, 583]] },   // the bow south of it
  { half: 24, line: [[165, 215], [165, 260]] },   // the Ceald coast
  { half: 26, line: [[190, 640], [185, 850], [130, 960], [130, 1060]] },   // the western coast
  { half: 16, line: [[355, 1020], [425, 960]] },   // Yll
  { half: 16, line: [[450, 1060], [540, 1080]] },   // Yll
  { half: 16, line: [[470, 1160], [550, 1140]] },   // Yll
];

/** The river between the University and Imre, from its lake to the Reft. */
const BENDS = [[700, 605], [690, 640], [640, 680], [560, 665], [550, 700], [550, 736], [540, 762], [530, 783]];

/** A line with its corners cut, twice over, because water does not turn on a point. */
const eased = line => line.length < 3 ? line : [line[0], ...line.slice(1).flatMap(([x, y], i) => {
  const [a, b] = line[i], at = t => [a + (x - a) * t, b + (y - b) * t];
  return [at(0.25), at(0.75)];
}), line[line.length - 1]];
export const OMETHI = eased(eased(BENDS));

/** The Great Stone Road: dead straight, from the foot of the Stormwal to
    the bridge over the Omethi. `along` gives the point on it at `u`. */
export const STONE_ROAD = [[552, 736], [1628, 550]];
export const along = u => {
  const [[a, b], [c, d]] = STONE_ROAD;
  return b + (u - a) * (d - b) / (c - a);
};

/** How far a point is from a run of straight pieces. */
export function toLine(line, u, v) {
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i++) best = Math.min(best, toPiece(line[i], line[i + 1], u, v));
  return Math.sqrt(best);
}
function toPiece([ax, ay], [bx, by], u, v) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((u - ax) * dx + (v - ay) * dy) / (dx * dx + dy * dy || 1)));
  const x = u - ax - dx * t, y = v - ay - dy * t;
  return x * x + y * y;
}

/* The distance to a coast of five hundred points is too much to work out
   three million times over, so it is worked out once on a grid of a unit
   and a half, exactly, and read between the points of that. */
const CELL = 1.5, EDGE = 60;
export class Shape {
  constructor(rings) {
    const W = this.W = Math.ceil((SHEET.w + EDGE * 2) / CELL) + 1, H = this.H = Math.ceil((SHEET.h + EDGE * 2) / CELL) + 1;
    const d = this.d = new Float32Array(W * H).fill(Infinity), near = new Int16Array(W * H).fill(-1);
    const sides = rings.flatMap(ring => ring.map((p, i) => [p, ring[(i + 1) % ring.length]]));
    const at = i => i * CELL - EDGE;
    const offer = (k, i, j, s) => {
      if (s < 0) return;
      const q = toPiece(sides[s][0], sides[s][1], at(i), at(j));
      if (q < d[k]) { d[k] = q; near[k] = s; }
    };
    // the cells each side passes through know it first
    sides.forEach(([a, b], s) => {
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / CELL) + 1;
      for (let q = 0; q <= n; q++) {
        const i = Math.floor((a[0] + (b[0] - a[0]) * q / n + EDGE) / CELL), j = Math.floor((a[1] + (b[1] - a[1]) * q / n + EDGE) / CELL);
        for (let y = j; y <= j + 1; y++) for (let x = i; x <= i + 1; x++) {
          if (x >= 0 && y >= 0 && x < W && y < H) offer(y * W + x, x, y, s);
        }
      }
    });
    // and tell their neighbours, down the sheet and back up it
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i;
      if (i) offer(k, i, j, near[k - 1]);
      if (j) { offer(k, i, j, near[k - W]); if (i) offer(k, i, j, near[k - W - 1]); if (i < W - 1) offer(k, i, j, near[k - W + 1]); }
    }
    for (let j = H - 1; j >= 0; j--) for (let i = W - 1; i >= 0; i--) {
      const k = j * W + i;
      if (i < W - 1) offer(k, i, j, near[k + 1]);
      if (j < H - 1) { offer(k, i, j, near[k + W]); if (i) offer(k, i, j, near[k + W - 1]); if (i < W - 1) offer(k, i, j, near[k + W + 1]); }
    }
    for (let j = 0; j < H; j++) {
      const y = at(j), cuts = [];
      for (const [a, b] of sides) if ((a[1] > y) !== (b[1] > y)) cuts.push(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1]));
      cuts.sort((p, q) => p - q);
      for (let i = 0, c = 0; i < W; i++) {
        while (c < cuts.length && cuts[c] <= at(i)) c++;
        d[j * W + i] = Math.sqrt(d[j * W + i]) * (c & 1 ? 1 : -1);
      }
    }
  }

  /** Units in from the edge; below zero outside it. */
  in(u, v) {
    const { d, W, H } = this;
    const x = Math.max(0, Math.min(W - 1.001, (u + EDGE) / CELL)), y = Math.max(0, Math.min(H - 1.001, (v + EDGE) / CELL));
    const i = x | 0, j = y | 0, p = x - i, q = y - j, k = j * W + i;
    return (d[k] * (1 - p) + d[k + 1] * p) * (1 - q) + (d[k + W] * (1 - p) + d[k + W + 1] * p) * q;
  }
}
