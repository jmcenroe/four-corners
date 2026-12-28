/* ============================================================
   LEVINSHIR: one dirt road, and the houses down both sides of it.

   Two or three hundred people, counting the farms. Everybody has a porch, and
   everybody can see everybody else's. A tavern, a smith, a shop, a well, and
   at the far end the mayor's house, which has an upstairs.

   The road, the porches, the tavern and where the mayor lives are the second
   book's. The rest is ours. x and z are the plan's own metres, with +z the
   end you come in by. The kit is the one in `town.js`.
   ============================================================ */

import { L } from './masonry.js';

const PI = Math.PI, OAK = 0x7d6046, GREY = 0x857866;

const STYLE = {
  walls: [[L.PLASTER, 0xe6dcc4], [L.PLANK, 0x9a8468], [L.PLASTER, 0xdacdb0], [L.PLANK, 0x877560], [L.PLASTER, 0xe9dfca], [L.PLANK, 0xa68e6e]],
  base: [L.RUBBLE, 0x9a9384], timber: 0x6e5844, frame: 'sparse', roof: { lay: L.SLATE, tints: [0x8a725a, 0x7c6a58, 0x94805f, 0x857460], pitch: 0.95 },
  floors: [1, 1], storey: 2.6, gable: 0, shutter: [0x5f7563, 0x7a5444, 0x54697c, 0x8a7a50], stack: [L.RUBBLE, 0x98907f], lit: 0.75, box: 0.35, hood: false, step: 0x948c7c,
};
const TALL = { ...STYLE, floors: [2, 2], storey: 2.7, jetty: 0 };

/** The middle of the road, `z` metres along it, and half its width. */
export const laneAt = z => Math.sin(z * 0.052) * 2.4;
export const LANE = 3.1;
/** What stands on each side, from the near end in: [z, what]. 1 is the side the sun rises on. */
export const LANE_LOTS = [
  [1, [[54, 'cot'], [41, 'cot'], [27, 'smith'], [13.5, 'cot'], [-1, 'tavern'], [-16, 'cot'], [-29, 'cot'], [-46, 'mayor']]],
  [-1, [[49, 'cot'], [35.5, 'cot'], [22, 'cot'], [6, 'provisioner'], [-9, 'cot'], [-23, 'cot'], [-36.5, 'cot'], [-50, 'cot']]],
];

export function levinshirPlan(K) {
  const { m, at, stand, house, block, some, span, pick, clear, light, lantern, lamp, barrel, logs, cart, trough, bench, well, shopfront, opens, floorOf, ramp, haunts, posts } = K;
  const plots = [];                                                  // (folk.js stands people a step and a half to one side of a post)

  /* A roof on posts across the front, and boards under it. Steps up are not
     wanted: the floor is a hand's breadth off the road. */
  const porch = (w, d, eave, tint, deep = 1.7) => m.at(0, 0, d / 2, 0, () => {
    const W = w - 0.5, top = Math.min(eave - 0.12, 2.55), n = Math.max(3, Math.round(W / 2.1));
    m.box(0, -0.14, deep / 2, W, 0.22, deep, L.PLANK, 0x8d7a60, { skip: 'b', foot: 0.7 });
    m.tread([-W / 2, -0.03, deep], [W / 2, -0.03, deep], [W / 2, -0.03, 0], [-W / 2, -0.03, 0]);
    for (let i = 0; i < n; i++) if (Math.abs((i / (n - 1) - 0.5) * (W - 0.3)) > 0.9 || n > 3) m.box((i / (n - 1) - 0.5) * (W - 0.3), top / 2 - 0.1, deep - 0.14, 0.14, top - 0.05, 0.14, L.BEAM, OAK, { skip: 'ud' });
    m.box(0, top - 0.12, deep - 0.14, W + 0.1, 0.16, 0.18, L.BEAM, OAK);
    const a = [-W / 2 - 0.15, top - 0.02, deep + 0.18], b = [W / 2 + 0.15, top - 0.02, deep + 0.18], c = [W / 2 + 0.15, top + 0.42, -0.02], e = [-W / 2 - 0.15, top + 0.42, -0.02];
    m.quad(a, b, c, e, L.SLATE, tint); m.quad(b, a, e, c, L.PLANK, 0x6a5a48, { sh: 0.45 });
    m.quad([a[0], a[1] - 0.09, a[2]], [b[0], b[1] - 0.09, b[2]], b, a, L.SLATE, tint, { sh: 0.6 });
  });
  const posted = (x, z, yaw, w, d, deep = 1.7) => {
    const W = w - 0.5, n = Math.max(3, Math.round(W / 2.1)), c = Math.cos(yaw), s = Math.sin(yaw);
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1) - 0.5) * (W - 0.3), b = d / 2 + deep - 0.14;
      if (Math.abs(a) > 0.9 || n > 3) block(x + a * c + b * s, z - a * s + b * c, 0.1, 0.1, yaw, at(x, z) - 0.5, at(x, z) + 2.5);
    }
  };

  for (const [side, lots] of LANE_LOTS) for (const [z, what] of lots) {
    const yaw = side > 0 ? -PI / 2 : PI / 2, mid = laneAt(z), off = LANE + 1.1;
    if (what === 'smith' || what === 'provisioner') { shopfront(mid + side * (off + 1.6 + 3.25), z, yaw, what, STYLE, { floors: 1, gable: false }); haunts.push([mid, z]); continue; }
    const inn = what === 'tavern', big = inn || what === 'mayor', w = big ? (inn ? 12 : 10.5) : span(7.4, 8.8), d = big ? 7.4 : span(5.4, 6.2), deep = big ? 2.0 : 1.7;
    const x = mid + side * (off + deep + d / 2 + (big ? 0.4 : span(0, 1.0))), door = w > 9 ? 0 : undefined;
    // the plain ones have their door off to one side, clear of the posts
    const tint = pick(STYLE.roof.tints), H = house(x, z, yaw, w, d, big ? TALL : STYLE, {
      back: 'open', oneWall: true, gable: false, doorX: door ?? 0, roofTint: tint, wall: inn ? [L.PLASTER, 0xe2d2ae] : what === 'mayor' ? [L.PLASTER, 0xefe8d6] : undefined, stack: undefined,
      extra: ({ eave }) => {
        porch(w, d, big ? 2.75 : eave, tint, deep);
        m.at(0, 0, d / 2, 0, () => {
          if (big) for (const q of [-1, 1]) lantern(q * 0.95, 1.95, 0.3, true);
          if (inn) m.as('trim', () => {                              // the board over the porch: a jug, and a barrel out for company
            m.box(3.9, 3.75, 0.95, 0.09, 0.09, 1.7, L.BEAM, OAK); m.box(3.9, 3.2, 1.2, 0.08, 0.85, 0.95, L.PLANK, 0x5a4a34);
            m.box(3.9, 3.14, 1.14, 0.12, 0.44, 0.34, L.PLASTER, 0xe8d8b0); m.box(3.9, 3.2, 1.4, 0.12, 0.22, 0.08, L.PLASTER, 0xe8d8b0); m.box(3.9, 3.4, 1.14, 0.12, 0.08, 0.42, L.PLASTER, 0xe8d8b0);
          });
        });
      },
    });
    posted(x, z, yaw, w, d, deep);
    plots.push([x, z, side, w, d]);
    const s = Math.sin(yaw), c = Math.cos(yaw), P = (a, b) => [x + a * c + b * s, z - a * s + b * c];
    if (inn) {
      opens(...P(0, d / 2 + 0.3), yaw, 'levinshir', 'THE TAVERN AT LEVINSHIR');
      const [bx, bz] = P(-3.6, d / 2 + 0.95); stand(bx, bz, 0, () => barrel(0, 0, 1.0)); block(bx, bz, 0.34, 0.34, 0, at(bx, bz), at(bx, bz) + 1);
      bench(...P(3.4, d / 2 + 0.6), yaw);
    } else if (what === 'mayor') {
      const [px, pz] = P(1.9 + 1.5, d / 2 + 1.0); posts.push({ name: 'mayor', x: px, z: pz, yaw });
      bench(...P(-3.0, d / 2 + 0.6), yaw);
    } else if (z === 22) { const [px, pz] = P(1.7 + 1.5, d / 2 + 0.9); posts.push({ name: 'gran', x: px, z: pz, yaw }); }
    else if (some(0.6)) { const [bx, bz] = P(2.3, d / 2 + 0.55); bench(bx, bz, yaw); }
    if (big || some(0.35)) { const [lx, lz] = P(0, d / 2 + 1.4); light(lx, at(lx, lz) + 2.2, lz, big ? 1.6 : 1.0, big ? 24 : 16); }
    const [hx, hz] = P(0, d / 2 + deep + 1.3); haunts.push([hx, hz]);
    // wood for the winter, against the end wall
    if (some(0.7)) { const [ax, az] = P(w / 2 + 0.55, 0); stand(ax, az, yaw + PI / 2, () => m.at(0, 0, -0.35, 0, () => logs(2.0, span(0.8, 1.3), 0.6))); block(ax, az, 1.0, 0.36, yaw + PI / 2, at(ax, az), at(ax, az) + 1.1); }
  }

  /* Behind the houses: a bean row, a fence, and past it the fields begin. */
  const fence = (ax, az, bx, bz) => {
    const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / 2)), yaw = Math.atan2(-(bz - az), bx - ax);
    for (let i = 0; i < n; i++) {
      const P = f => [ax + (bx - ax) * f, az + (bz - az) * f], [x, z] = P((i + 0.5) / n), a = at(...P(i / n)) - at(x, z), b = at(...P((i + 1) / n)) - at(x, z), h = len / n / 2;
      stand(x, z, yaw, () => m.as('trim', () => {
        m.box(-h, a + 0.4, 0, 0.11, 1.3, 0.11, L.BEAM, GREY, { lean: span(-0.05, 0.05) });
        for (const y of [0.42, 0.82]) m.box(0, (a + b) / 2 + y + span(-0.03, 0.03), 0.06, h * 2 + 0.14, 0.11, 0.06, L.BEAM, GREY, { lean: Math.atan2(b - a, h * 2) });
      }));
    }
    block((ax + bx) / 2, (az + bz) / 2, len / 2, 0.08, yaw, at((ax + bx) / 2, (az + bz) / 2) - 1, at((ax + bx) / 2, (az + bz) / 2) + 1);
  };
  plots.forEach(([x, z, side, w, d], i) => {
    const back = x + side * (d / 2), far = side * 29;
    stand(back + side * 4.2, z, 0, () => {
      for (let a = 0; a < 3; a++) for (let k = 0; k < 7; k++) m.card((a - 1) * 1.1, i % 3 === a ? 0.5 : 0.22, (k - 3) * 0.85, 0.65, i % 3 === a ? 1.1 : 0.55, span(0, 3), 0, pick([0x6f9a4a, 0x88a850, 0x5c8a48]), 0.95, [0, 1, 0]);
    });
    if (i % 2 === 0) fence(back + side * 1.0, z - w / 2 - 1.6, far, z - w / 2 - 1.6);
  });
  fence(29, -56, 29, -8); fence(29, 4, 29, 58); fence(-29, 57, -29, 14); fence(-29, 2, -29, -57);
  for (const [x, z] of [[25.5, 47], [-25, -30], [25, -21]]) {         // hay
    if (!clear(x, z, 1.6)) continue;
    stand(x, z, 0, () => m.turned(0, 0, 0, [[1.35, -0.4], [1.5, 0.5], [1.25, 1.5], [0.6, 2.3], [0.05, 2.7]], 12, L.THATCH, 0xd0b070, { sh: [0.6, 0.85, 1, 1, 1] }));
    block(x, z, 1.32, 1.32, 0, at(x, z), at(x, z) + 2.2);
  }

  /* In the road itself. */
  well(laneAt(-62) + 0.2, -62, { ...STYLE, timber: OAK });
  trough(laneAt(17) + LANE + 0.7, 20.4, PI / 2, 0x9a907c);
  cart(laneAt(62) - 5.6, 61, 0.35);
  for (const [z, side] of [[60, 1], [28.8, -1], [-3, -1], [-38, 1]]) lamp(laneAt(z) + side * (LANE + 0.55), z, side > 0 ? -PI / 2 : PI / 2);
  for (let z = 60; z > -58; z -= 9) haunts.push([laneAt(z), z]);

  floorOf(76, (x, z) => {
    const off = Math.abs(x - laneAt(z)), end = ramp(-73, -66, z) * (1 - ramp(68, 75, z));
    let e = (1 - ramp(LANE - 0.6, LANE + 1.5, off)) * end;
    e = Math.max(e, 1 - ramp(2.4, 4.6, Math.hypot(x - laneAt(-62), z + 62)));
    for (const [px, pz, side, , d] of plots) if (Math.abs(z - pz) < 2.6 && (x - laneAt(z)) * side > 0 && Math.abs(x) < Math.abs(px) - d / 2 + 1) e = Math.max(e, 0.7 * (1 - ramp(1.2, 2.6, Math.abs(z - pz))));
    if (e <= 0 && Math.abs(x) > 15) return null;          // a square with a corner left out is not laid, so it has to fade out first
    const rut = Math.exp(-Math.pow((off - 0.85) / 0.42, 2));
    return { edge: e, stone: -1, lay: L.EARTH, tint: 0xb79c74 - (rut > 0.5 ? 0x1c1a16 : 0) };
  });
}
