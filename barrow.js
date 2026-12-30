/* ============================================================
   BARROW — Barrow Hill after dark

   Once he has the piece of the pot, and it is night, and he is at the farm:
   the empty house burns blue, and somebody with white hair stands looking at
   it with his back to him. He is gone when he is come near, or after a few
   seconds, and the four shamble-men put up round the yard for the harvest get
   down off their stakes. When the last is down
   the fire goes out, and `f.farm.night` is written. Until then nothing of it
   is on file, so whoever runs or dies finds it waiting another night.
   The daylight half, and what people say, is in `farm.js`.
   ============================================================ */

import { TREBON, heightAt } from './world.js';
import { solid } from './look.js';
import { makeWatcher, makeShamble, poseEnemy, addOutline } from './actors.js';
import { makeFire, burnBlue, flicker } from './fire.js';
import { CLUES, STANDS } from './farm.js';

const THREE = window.THREE;
const HERE = 34, GONE = 110, KEPT = 95;                  // metres from the middle: near enough for it to begin, so far that it is over, and kept clear for it
const LOOKS = 9, CLOSE = 5;                              // how many seconds he stays, and how near he lets anybody get

/* The farm's shamble-men. They stand on their stakes round the yard by day, put
   up for the harvest, and get down that night. `falls` is the method for when
   one of them is brought down. */
const FROM_BARROW = { name: 'A SHAMBLE-MAN', falls: 'barrowFalls', stats: {} };
const TALLEST = { name: 'THE TALLEST OF THEM', falls: 'barrowFalls', stats: { hp: 46, dmg: 5, speed: 2.9, scale: 1.3, height: 2.1, reach: 2.4, windup: 0.75 } };
export const RISEN = [[-16, 9, FROM_BARROW], [15, 15, FROM_BARROW], [18, 1, FROM_BARROW], [23, 21, TALLEST]];
const tierOf = named => named === TALLEST ? 0 : 1, WIDE = 0.55;

/* The windows and the door the fire shows at: across, up, out from the middle
   of the house, and how big. */
const HOUSE = [3.5, -4], LIT = [[-4.2, 0.95, 3.62, 0.8], [-0.6, 0.1, 3.62, 1.1], [2.4, 0.95, 3.62, 0.8], [4.6, 0.95, 3.62, 0.75], [-0.4, 3.75, 3.3, 0.7], [3.4, 3.75, 3.3, 0.7]];

/** The piece of the pot, lying where it was missed. */
export function makePiece() {
  const g = new THREE.Group(), clay = solid(0xb98a5e, 'default'), white = solid(0xe8e4da, 'default'), dark = solid(0x23303c, 'default');
  const put = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const shape = new THREE.Shape([[-0.13, -0.07], [-0.03, -0.12], [0.11, -0.08], [0.14, 0.05], [0.02, 0.13], [-0.10, 0.08]].map(p => new THREE.Vector2(...p)));
  put(new THREE.ExtrudeGeometry(shape, { depth: 0.022, bevelEnabled: false }), clay, 0, 0, 0);
  put(new THREE.BoxGeometry(0.20, 0.028, 0.004), dark, 0.005, -0.055, 0.024);
  put(new THREE.BoxGeometry(0.030, 0.085, 0.004), dark, 0.01, 0.0, 0.024);
  put(new THREE.BoxGeometry(0.026, 0.026, 0.004), white, 0.01, 0.056, 0.024);
  for (const [x, y] of [[-0.07, 0.03], [-0.05, -0.01], [0.08, 0.02], [0.06, 0.065], [-0.04, 0.07]]) put(new THREE.BoxGeometry(0.010, 0.010, 0.004), white, x, y, 0.024);
  g.rotation.set(-1.05, 0.5, 0.15, 'YXZ');
  return g;
}

export const Barrow = {
  /** Every frame, wherever he is. */
  tickFarm(dt) {
    const F = this.f.farm, B = this.barrow, p = this.p;
    if (this.mode === 'delve') return;
    const off = Math.hypot(p.x - TREBON.farm.x, p.z - TREBON.farm.z);
    this.layPiece(off);
    this.standStraw(off);
    if (!B) {
      if (!F || !F.piece || F.night || off > HERE || !this.sky.isNight || this.ui.bigT > 0 || this.enemies.some(e => this.contends(e))) { this._barrowT = Math.max(this._barrowT || 0, 1.5); return; }
      this._barrowT = (this._barrowT ?? 1.5) - dt;
      if (this._barrowT <= 0) this.barrowBegins();
      return;
    }
    if (off > GONE) { this.barrowEnds(); return; }
    B.t += dt;
    burnBlue(true);
    B.lamp.intensity = 1.5 * flicker(this.time, 3);
    if (B.who) {
      poseEnemy(B.who, { t: this.time, dt, speed: 0, phase: 0, yaw: 0, attack: 0, alert: false, squash: 0 });
      if (B.t > LOOKS || Math.hypot(B.who.position.x - p.x, B.who.position.z - p.z) < CLOSE) this.theyRise();
    } else if (!this._sentFor.length && (B.wait -= dt) <= 0 && !this.fromBarrow().length) {
      // there was no room for them, or they were lost: they come again
      B.wait = 6; this.sendDead();
    }
  },
  /** Nothing else hunts on the hill on a night that is still to come, or a bat
      could keep the whole of it from beginning. */
  hillKept(x, z) {
    const F = this.f.farm;
    return !!F && !!F.piece && !F.night && Math.hypot(x - TREBON.farm.x, z - TREBON.farm.z) < KEPT;
  },
  /** Whatever was about when he sat down to wait has gone by the time it is dark. */
  clearHill() {
    for (const e of this.enemies) if (this.hillKept(e.x, e.z)) { e.alive = false; this.clearAway(e.obj, e.scene); if (this.lockTarget === e) this.lockTarget = null; }
    this.enemies = this.enemies.filter(e => e.alive);
  },
  /** The straw men on their stakes, until they are off them or it is over. */
  standStraw(off) {
    const F = this.f.farm, want = off < 170 && !(F && F.night) && !(this.barrow && !this.barrow.who);
    if (want !== !!this.straw) {
      if (this.straw) for (const o of this.straw) this.clearAway(o);
      this.straw = want ? RISEN.map(([x, z, named], i) => {
        const o = makeShamble(tierOf(named)), [wx, wz] = this.onFarm([x, z]);
        addOutline(o, 0.026);
        o.traverse(m => { if (m.isMesh) m.castShadow = true; });
        o.scale.setScalar((1 + tierOf(named) * 0.12) * (named.stats.scale || 1));
        o.position.set(wx, heightAt(wx, wz), wz);
        o.rotation.y = this.strawFaces(x, z);
        poseEnemy(o, { t: i, dt: 1, speed: 0, phase: 0, yaw: 0, attack: 0, alert: false, staked: true });
        this.scene.add(o);
        return o;
      }) : null;
    }
    const p = this.p;
    if (this.straw) for (const { position: q } of this.straw) {        // they are there to be bumped into
      const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz);
      if (d < WIDE && d > 1e-4 && p.y - q.y < 1.8) { p.x = q.x + dx / d * WIDE; p.z = q.z + dz / d * WIDE; }
    }
  },
  /** Every one of them looks at the house. */
  strawFaces: (x, z) => Math.atan2(HOUSE[0] - x, HOUSE[1] - z),
  fromBarrow() { return this.enemies.filter(e => e.alive && e.named && e.named.falls === 'barrowFalls'); },

  barrowBegins() {
    const fires = new THREE.Group(), lamp = new THREE.PointLight(0x3f7cff, 1.5, 34, 1.4), [hx, hz] = this.onFarm(HOUSE), hy = heightAt(hx, hz);
    fires.position.set(hx, hy, hz);
    for (const [x, y, z, big] of LIT) {
      const lit = makeFire('camp', 1, 7).userData.lit;       // the flames of one, with nothing burning under them
      lit.position.set(x, y, z); lit.scale.set(big, big, big * 0.45);
      fires.add(lit);
    }
    lamp.position.set(0, 2.4, 6.2);
    fires.add(lamp);
    this.scene.add(fires);
    const who = makeWatcher(1), [x, z] = this.onFarm(STANDS);
    addOutline(who, 0.024);
    who.traverse(o => { if (o.isMesh) o.castShadow = true; });
    who.position.set(x, this.standAt(x, z), z);
    who.rotation.y = Math.PI;                                // he is looking at the house
    this.scene.add(who);
    this.barrow = { fires, lamp, who, t: 0, wait: 1 };
    this.audio.sfx('low_health');
    this.ui.bigTitle('THE HOUSE IS BURNING BLUE', 'SOMEBODY IS STANDING IN FRONT OF IT');
  },
  theyRise() {
    const B = this.barrow;
    this.watcherGoes(B); B.wait = 1;
    this.audio.sfx('low_health');
    this.ui.flash('#9fd0ff', 0.45);
    this.cam.shake = Math.max(this.cam.shake, 0.3);
    this.ui.bigTitle('HE IS GONE', 'THE SHAMBLE-MEN ARE GETTING DOWN');
    this.sendDead();
  },
  sendDead() {
    const home = this.onFarm(STANDS);
    for (const [x, z, named] of RISEN) this.sendFor('shamble', ...this.onFarm([x, z]), { home, named, tier: tierOf(named), yaw: this.strawFaces(x, z) });
  },
  barrowFalls(e) {
    const B = this.barrow, F = this.farmFile;
    if (F.night || !B || this.fromBarrow().some(q => q !== e) || this._sentFor.some(q => q[3] && q[3].named && q[3].named.falls === 'barrowFalls')) return;
    F.night = 1;
    this.barrowEnds();
    const y = heightAt(e.x, e.z);
    this.dropPickup('orb', e.x, y + 1, e.z);
    this.dropPickup('chestLoot', e.x + 0.8, y + 0.8, e.z);
    this.audio.sfx('upgrade');
    this.ui.bigTitle('THE FIRE GOES OUT', this.f.farm.told ? 'NOTHING ELSE COMES' : 'ASK SKARPI WHO THAT WAS  ·  THE HALF-MAST, IN TARBEAN');
    this.save(false, true);
  },
  /** The fire, whoever is at it, and those who got down, all taken away. */
  barrowEnds() {
    const B = this.barrow;
    if (!B) return;
    this.barrow = null;
    if (B.who) this.clearAway(B.who);
    this.clearAway(B.fires);
    burnBlue(false);
    for (const e of this.fromBarrow()) { e.alive = false; this.clearAway(e.obj, e.scene); if (this.lockTarget === e) this.lockTarget = null; }
    this.enemies = this.enemies.filter(e => e.alive);
  },

  /** The piece lies in the hole until he has it. */
  layPiece(off) {
    const want = off < 90 && !(this.f.farm && this.f.farm.piece);
    if (want === !!this.shard) return;
    if (!want) { this.clearAway(this.shard); this.shard = null; return; }
    const [x, z] = this.onFarm(CLUES[2].at);
    this.shard = makePiece();
    this.shard.position.set(x, heightAt(x, z) + 0.29, z);
    this.scene.add(this.shard);
  },
  /** Another file, or another land. */
  forgetFarm() {
    this.barrowEnds();
    if (this.shard) { this.clearAway(this.shard); this.shard = null; }
    if (this.straw) { for (const o of this.straw) this.clearAway(o); this.straw = null; }
    this._barrowT = undefined;
  },
};
