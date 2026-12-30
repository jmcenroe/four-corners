/* ============================================================
   FIGHT — blows, arrows and fire, whoever they come from

   What a swing reaches, what an arrow or a bomb does when it lands, the
   enemies from where they turn up to what they drop, and what he picks up
   off the ground and drinks. `game.js` takes `Fight` on as methods of its own.
   Hitting somebody who is not an enemy is in `folk.js`, breaking things is in
   `wreck.js`, and dying is still in `game.js`.
   ============================================================ */

import {
  TOWNS, POI, BIOME, heightAt, slopeAt, biomeAt, hash2, townEdge, wildness,
} from './world.js';
import { fearAt, fearsMore } from './fears.js';
import { poseEnemy, addOutline, ENEMY_BUILDERS, makeIronBar } from './actors.js';
import {
  makeArrow, makeBomb, makeSlash, makeBurst, makeFlame, makeSmoke, makeSpoke, makeTalent, makeHeartPickup, makeChest, makeRuneSeed, makeDraught, makeBladeDrop, ROOM,
} from './props.js';
import { GRAVITY, SNOW_SINK, snowPace, gradeMul, girthOf, gapTo } from './bounds.js';
import { nearestOn } from './solids.js';
import { soundBlow } from './folk.js';
import { takenFrom } from './sympathy.js';
import { bladeOn, ironOn } from './arms.js';
import * as Money from './money.js';

const THREE = window.THREE;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
const rnd = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const SAFE_TOWNS = TOWNS.filter(t => t.safe), QUIET_TOWNS = TOWNS.filter(t => t.quiet);

const BOMB_DMG = 18;
const DOWN = 2.2;                        // seconds from when a taken man drops to when he is on his feet

const ENEMY_STATS = {
  bandit: { hp: 13, dmg: 3, speed: 3.6, sight: 34, reach: 2.0, windup: 0.5, talent: 0.5, height: 1.5 },
  mercenary: { hp: 42, dmg: 7, speed: 3.2, sight: 40, reach: 3.4, windup: 0.75, talent: 0.8, height: 2.7 },
  /* Hard as stone and nothing inside: a blade does `hard` of its work, an
     arrow the same, and fire does more than its own. They come in threes. */
  scrael: { hp: 18, dmg: 4, speed: 5.4, sight: 38, reach: 1.9, windup: 0.4, talent: 0.7, height: 1.0, hard: 0.5, burns: 1.5 },
  wolf: { hp: 9, dmg: 2, speed: 4.6, sight: 24, reach: 1.6, windup: 0.6, talent: 0, height: 0.9 },
  nightwing: { hp: 4, dmg: 1, speed: 6.2, sight: 26, reach: 1.2, windup: 0.3, talent: 0.2, height: 0.5, fly: true },
  /* What each land is afraid of after dark; which is where, is in fears.js.
     Straw burns, and an arrow goes through it. The dead burn too. Whatever is
     in a taken man gets him up once more, unless it was fire that dropped him. */
  shamble: { hp: 11, dmg: 3, speed: 3.0, sight: 30, reach: 1.9, windup: 0.6, talent: 0, height: 1.6, burns: 2.2, dry: 0.4 },
  draug: { hp: 20, dmg: 5, speed: 2.7, sight: 28, reach: 2.2, windup: 0.7, talent: 0.9, height: 1.8, burns: 1.6 },
  taken: { hp: 13, dmg: 4, speed: 4.5, sight: 32, reach: 1.8, windup: 0.42, talent: 0.6, height: 1.6, rises: 0.5 },
  /* A man with the hunger on him, who feels nothing: a blow does not stop him.
     How he comes to it, and how to be rid of him without one, is in eaters.js. */
  eater: { hp: 14, dmg: 3, speed: 4.7, sight: 40, reach: 1.7, windup: 0.4, talent: 0, height: 1.6, numb: true },
  sympathist: { hp: 28, dmg: 6, speed: 0, sight: 42, reach: 26, windup: 1.1, talent: 1.0, height: 1.9, ranged: true, fly: true },
  /* Down in an old cellar, with a crossbow. */
  deserter: { hp: 50, dmg: 9, speed: 3.0, sight: 30, reach: 22, windup: 1.4, talent: 0.9, height: 1.8, ranged: true },
  /* Six feet at the shoulder, fifteen long and five tons: the book's own
     figures. It eats trees and wants to be left alone, so it notices you at
     `shy` metres and not at `sight` until you have hurt it. It bites what
     is close and breathes fire as far as `breath`. */
  /* The one under the oak. An arrow does nothing to him. */
  captain: { hp: 190, dmg: 7, speed: 4.3, sight: 44, reach: 2.3, windup: 0.42, talent: 1, height: 1.9, boss: true, noArrow: true },
  /* Somebody from the school at Haert, in the yard. `BOUTS` has the rest. */
  adem: { hp: 26, dmg: 2, speed: 3.4, sight: 40, reach: 1.7, windup: 0.5, talent: 0, height: 1.7 },
  draccus: { hp: 140, dmg: 14, speed: 6.6, sight: 72, shy: 11, reach: 3.4, breath: 10, windup: 0.55, talent: 3, height: 1.9, scale: 0.95, boss: true },
};

export const Fight = {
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
  },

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
      e.taken = takenFrom(e.type, this.f.weapon > 0 && !this.bout, e.taken);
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
    if (this.bout) struck.length = 0;        // whoever is watching stands back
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
  },

  cutProps(x, z) {
    for (const [id, node] of this.propNodes) {
      if (node.poi.kind !== POI.RUNE || this.f.runes[id]) continue;
      if (Math.hypot(node.poi.x - x, node.poi.z - z) > 2.2) continue;
      if (node.cover) this.revealRune(node);
    }
  },

  hurtEnemy(e, dmg, fx, fz, how = 'steel') {
    if (!e || !e.alive || e.down > 0 || !soundBlow(dmg + fx + fz)) return;
    const s = e.stats, hard = !!s.hard && how !== 'fire';
    if (s.noArrow && how === 'arrow') {
      e.alert = true;
      this.audio.sfx('hit_metal');
      this.ui.toast('IT GOES IN, AND HE DOES NOT LOOK DOWN');
      return;
    }
    dmg = Math.max(1, Math.round(dmg * (hard ? s.hard : how === 'fire' && s.burns || how === 'arrow' && s.dry || 1)));
    if (hard && !this._toldHard) { this._toldHard = 1; this.ui.toast('STEEL BARELY MARKS IT  ·  FIRE WILL'); }
    e.hurt = 1;
    e.hp -= dmg;
    e.hurtT = 0.25;
    e.alert = true;
    e.stagger = s.numb ? 0 : 0.3;
    e.vx += fx * 7; e.vz += fz * 7;
    this.audio.sfx(hard ? 'hit_metal' : 'hit_flesh');
    this.ui.damageNumber(e.x, e.y + e.stats.height, e.z, dmg, this);
    const burst = makeBurst(s.hard ? 0x8c8c90 : 0xff5a5a, 6);
    burst.position.set(e.x, e.y + e.stats.height * 0.6, e.z);
    this.scene.add(burst);
    this.effects.push({ kind: 'burst', obj: burst, t: 0, life: 0.5 });
    if (s.dry && how === 'arrow' && !this._toldDry) { this._toldDry = 1; this.ui.toast('THE ARROW GOES THROUGH THE STRAW  ·  FIRE WILL NOT'); }
    if (e.hp <= 0) { if (e.named && e.named.yields) this[e.named.yields](e); else if (s.rises && !e.risen && how !== 'fire') this.fallAndRise(e); else this.killEnemy(e); }
  },
  /** He goes down, and what is in him gets him up again. */
  fallAndRise(e) {
    e.risen = 1; e.down = DOWN; e.stagger = DOWN; e.attackT = 0; e.hitDone = false; e.cooldown = 0.5;
    e.hp = Math.ceil(e.maxHp * e.stats.rises);
    this.audio.sfx('enemy_die');
    if (!this._toldRises) { this._toldRises = 1; this.ui.toast('HE IS GETTING UP AGAIN  ·  FIRE WOULD HAVE KEPT HIM DOWN'); }
  },

  /* What comes off a body. Men carry coin and steel and whatever the
     Medica sold them; the things out of the Fae carry nothing you could
     spend, but a sympathist's binding stone is worth having. Tier
     scales it, so a third-tier mercenary is worth the fight. */
  dropLoot(e) {
    const s = e.stats, tier = e.tier || 0;
    const coinage = Money.coinageAt(e.x, e.z);
    const at = (k, o) => this.dropPickup(k, e.x + rnd(-0.9, 0.9), e.y + 1,
      e.z + rnd(-0.9, 0.9), k === 'talent' ? { coinage, ...o } : o);
    const human = e.type === 'bandit' || e.type === 'mercenary' || e.type === 'sympathist' || e.type === 'deserter';
    const roll = Math.random();

    // coin: everything drops some, men drop more
    const purse = (human ? 2 : 1) * (1 + tier) * (s.talent ?? 0.4);
    const coins = Math.round(purse * (0.6 + Math.random() * 0.9));
    for (let i = 0; i < Math.min(4, coins); i++) {
      at('talent', { kind: Math.random() < 0.55 ? 0 : Math.random() < 0.7 ? 1 : 2 });
    }

    if (human) {
      // the blade he was swinging at you, or had on him
      const blade = bladeOn(e.type, tier, roll, Math.random());
      if (blade) at('blade', { tier: blade });
      // and what he was carrying for his own wounds
      if (Math.random() < 0.2) at('draught', { strong: false });
      if (Math.random() < 0.07 + tier * 0.03) at('draught', { strong: true });
      if (Math.random() < 0.22) at('chestLoot');          // arrows, bombs, coin
    } else if (e.type !== 'wolf') {
      // things out of the Fae leave stranger salvage
      if (Math.random() < 0.12) at('draught', { strong: Math.random() < 0.4 });
    }
    for (let n = ironOn(e.type, Math.random()); n > 0; n--) at('iron');
    if (e.type === 'sympathist' && Math.random() < 0.45) at('seed');
    if (e.named) { if (!e.named.falls) this.outlawLoot(e, at); }
    else if (s.boss) {
      at('orb');
      for (let i = 0; i < 3; i++) at('talent', { kind: 3 });
      at('draught', { strong: true });
    }
    if (Math.random() < 0.3) at('heart');
  },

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
    if (e.named) this[e.named.falls || 'outlawFalls'](e);
    if (e.campId) {
      const camp = this.enemies.filter(x => x.campId === e.campId && x.alive);
      if (!camp.length) {
        this.f.camps[e.campId] = 1;
        const where = this.pois.find(q => q.id === e.campId);
        this.ui.toast((where && where.title ? where.title.toUpperCase() : 'THE CAMP') + ' IS QUIET');
        this.audio.sfx('discover');
        const node = this.propNodes.get(e.campId);
        if (node) {
          this.dropPickup('chestLoot', node.poi.x, node.poi.y + 1.2, node.poi.z + 2.5);
          this.dropPickup('iron', node.poi.x + 1.6, node.poi.y + 1.2, node.poi.z + 2.2);      // they had robbed a cart
        }
      }
    }
    if (this.delveGuard === e) {
      this.delveGuard = null;
      this.completeDelvePuzzle();
    }
    this.clearAway(e.obj, e.scene);
    this.enemies = this.enemies.filter(x => x !== e);
  },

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
    if (this.f.hearts <= 0) { if (this.bout) this.boutLost(); else this.die(); }
  },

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
  },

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
  },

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
  },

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
      const outlaw = this.outlawAt(id);
      if ((this.f.camps[id] && !outlaw) || this.touched(id)) continue;
      if (this.enemies.some(e => e.campId === id)) continue;
      if (Math.hypot(node.poi.x - px, node.poi.z - pz) > 170) continue;
      if (outlaw) this.sendOutlaw(outlaw, node.poi);
      const n = outlaw ? outlaw.men : node.poi.size;
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU + hash2(i, n, 5) * 1.2;
        const r = 3 + hash2(i, n, 7) * 5;
        const roll = hash2(Math.round(node.poi.x) + i, Math.round(node.poi.z), 13);
        let type = 'bandit';
        if (roll > 0.88 && !(outlaw && outlaw.type === 'bandit')) type = 'mercenary';
        else if (night && roll < 0.25 && fearAt(node.poi.x, node.poi.z) === 'taken') type = 'taken';     // nobody there has noticed yet
        const tier = Math.min(3, Math.floor(hash2(i, Math.round(node.poi.x), 17) * 3));
        this.sendFor(type, node.poi.x + Math.cos(a) * r, node.poi.z + Math.sin(a) * r, { tier, campId: id, home: [node.poi.x, node.poi.z] });
      }
      // the biggest fires, high up, bring a draccus down to put them out
      if (node.poi.size >= 4 && node.poi.y > 110 && !outlaw) {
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
        if (this.hillKept(x, z)) continue;
        // nothing hunts in Newarre, which is the entire point of Newarre
        if (SAFE_TOWNS.some(t => townEdge(t, x, z) < 90)) continue;
        // and nobody robs a street full of sympathists
        if (QUIET_TOWNS.some(t => townEdge(t, x, z) < 14)) continue;
        const b = biomeAt(x, z, h, 0);
        let type;
        if (night) type = roll < (fearsMore(this.sky.year, x, z) ? 0.34 : 0.22) ? fearAt(x, z) : roll < 0.4 ? 'nightwing' : roll < 0.5 ? 'sympathist' : 'bandit';
        else if (b === BIOME.MARSH || b === BIOME.OCEAN) type = 'wolf';
        else if (h > 140) type = 'scrael';
        else type = roll < 0.18 ? 'wolf' : roll < 0.3 ? 'nightwing' : roll < 0.42 ? 'scrael' : 'bandit';
        // the further from a town, the worse whoever is met
        const wild = wildness(x, z);
        if (type === 'bandit' && wild > 0.6 && hash2(cx, cz, 53) < 0.4) type = 'mercenary';
        const count = type === 'nightwing' || type === 'scrael' ? 3 : 1 + Math.floor(hash2(cx, cz, 43) * 2);
        for (let k = 0; k < count; k++) {
          this.sendFor(type, x + rnd(-6, 6), z + rnd(-6, 6), {
            tier: Math.min(3, Math.floor(hash2(cx + k, cz, 47) * 2 + wild * 2)), cellKey: key, home: [x, z],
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
  },

  /** A body takes a few milliseconds to build and a camp is six of them, so
      they are built one to a frame, out where nobody can count. */
  sendFor(...who) { this._sentFor.push(who); },

  spawnEnemy(type, x, z, opts = {}) {
    const stats = opts.named ? { ...ENEMY_STATS[type], ...opts.named.stats } : ENEMY_STATS[type];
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
      x, y, z, vx: 0, vz: 0, vy: 0, yaw: opts.yaw ?? Math.random() * TAU,
      hp: Math.round(stats.hp * tierScale), maxHp: Math.round(stats.hp * tierScale),
      dmg: Math.round(stats.dmg * tierScale),
      alive: true, alert: false, alertT: 0, attackT: 0, cooldown: rnd(0.5, 2),
      phase: Math.random() * TAU, hurtT: 0, stagger: 0,
      radius: 0.5 + stats.height * 0.2, campId: opts.campId, cellKey: opts.cellKey,
      named: opts.named || null,
      home: opts.home || [x, z], wander: rnd(0, TAU), wanderT: 0, sleep: false,
    };
    obj.scale.setScalar(tierScale * (stats.scale || 1));
    const at = [x, z];
    // not in the campfire, nor in a crack he would never get out of
    const room = this.pushOutOfSolids(x, z, girthOf(e)[0][1], at) || scene === this.delveScene;
    [e.x, e.z] = room ? at : this.standingGround(x, z);
    this.enemies.push(e);
    return e;
  },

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
    this.ui.bigTitle(e.named ? e.named.name : 'A DRACCUS',
      blows <= 2 ? count + ' AND YOU ARE DEAD' : count + ' IN YOU');
    if (e.named) { this.ui.toast(e.named.warn); return; }
    if (blows <= 2) {
      this.ui.toast(this.f.maxHearts < 6
        ? 'THE IRON WHEEL SELLS HEARTS  ·  BRING IRON SPOKES'
        : 'IT EATS TREES  ·  LET IT BE');
    } else this.ui.toast('IT EATS TREES  ·  LET IT BE');
  },

  /** In a fight with him, not merely looking up as he goes over. The music
      and the camera both ask. */
  contends(e) {
    const p = this.p;
    return e.alive && e.alert && (p.grounded || p.hurtT > 0 || p.y - e.y < e.stats.height + 1.5);
  },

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
      const sight = (s.shy && !e.hurt ? s.shy : s.sight) * this.unseen;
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
      const deep = s.fly ? 0 : this.snowUnder(e), slog = snowPace(deep);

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
          if (s.ranged) this.audio.sfx(e.type === 'deserter' ? 'crossbow_span' : 'swing', { vol: 0.5 });
        } else if (dist > (s.ranged ? s.reach * 0.65 : s.reach - 0.3)) {
          speed = s.speed * (e.type === 'nightwing' ? (1 + Math.sin(this.time * 4 + e.phase) * 0.3) : 1);
          const ax = Math.sin(toPlayer), az = Math.cos(toPlayer);
          speed *= gradeMul(sl, ax, az) * slog;
          e.vx = damp(e.vx, ax * speed, 5, dt);
          e.vz = damp(e.vz, az * speed, 5, dt);
        } else {
          // strafe when in range but cooling down
          const sidewaysA = toPlayer + Math.PI / 2 * (e.phase > 3 ? 1 : -1);
          const ax = Math.sin(sidewaysA), az = Math.cos(sidewaysA);
          const v = s.speed * 0.4 * gradeMul(sl, ax, az) * slog;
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
        const target = (e.resting && hd < 18 ? 0 : s.speed * 0.3) * gradeMul(sl, ax, az) * slog;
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

      if (e.down > 0) e.down -= dt;
      const sp = Math.hypot(e.vx, e.vz);
      e.phase += dt * (3 + sp * 1.6);
      e.sunk = damp(e.sunk || 0, e.grounded ? deep * SNOW_SINK * Math.min(1, s.height) : 0, 10, dt);
      e.obj.position.set(e.x, e.y - e.sunk, e.z);
      e.obj.rotation.y = e.yaw;
      poseEnemy(e.obj, {
        t: this.time, dt, speed: sp, phase: e.phase, alert: e.alert,
        // which way he is going against the way he faces: circling is not walking
        fwd: sp > 0.2 ? (e.vx * Math.sin(e.yaw) + e.vz * Math.cos(e.yaw)) / sp : 1,
        side: sp > 0.2 ? (e.vx * Math.cos(e.yaw) - e.vz * Math.sin(e.yaw)) / sp : 0,
        down: e.down > 0 ? Math.min(1, (DOWN - e.down) / 0.35, e.down / 0.9) : 0,
        attack: e.attackT, breathing: e.breathing, yaw: 0, hurt: e.hurtT,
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
  },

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
  },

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
  },

  enemyShoot(e) {
    const p = this.p;
    const scene = e.scene;
    const from = new THREE.Vector3(e.x, e.y + e.stats.height * 0.75, e.z);      // his cheek, or the hand it leaves
    const to = new THREE.Vector3(p.x, p.y + 1.1, p.z);
    const dir = to.sub(from).normalize();
    if (e.type === 'deserter') {
      const bolt = makeArrow();
      from.addScaledVector(dir, 0.7);
      bolt.scale.set(1.3, 1.3, 0.5);
      bolt.position.copy(from); bolt.lookAt(from.add(dir));
      scene.add(bolt);
      this.projectiles.push({ kind: 'bolt', obj: bolt, from: 'enemy', scene, v: dir.multiplyScalar(60), t: 0, life: 1.6, dmg: e.dmg });
      this.audio.sfx('crossbow_loose');
    } else {
      const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 1),
        new THREE.MeshBasicMaterial({ color: e.tier % 4 === 1 ? 0x6fc8ff : 0xff8a3a }));
      orb.position.copy(from);
      orb.add(new THREE.PointLight(0xff9a50, 2, 12, 1.6));   // before it joins the scene
      scene.add(orb);
      this.projectiles.push({ kind: 'magic', obj: orb, from: 'enemy', scene, v: dir.multiplyScalar(18), t: 0, life: 3.4, dmg: e.dmg });
      this.audio.sfx('bow_shoot', { vol: 0.5 });
    }
  },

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
      if (node.obj.visible && node.hull && (node.hull.cast(o, v, far) < far || ((node.obj.userData.gates || node.obj.userData.hinged) && this.leafHulls(node).some(h => h.cast(o, v, far) < far)))) { met = true; break; }
    }
    if (!met || pr.kind !== 'bomb') return met;
    pr.v.x *= -0.3; pr.v.z *= -0.3;
    return false;
  },

  updateProjectiles(dt) {
    const p = this.p;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.t += dt;
      if (pr.kind !== 'bolt' && pr.kind !== 'fire') pr.v.y -= (pr.kind === 'bomb' ? GRAVITY : GRAVITY * 0.35) * dt;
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
          this.hurtEnemy(e, Math.round(pr.dmg * (head ? 2.4 : 1)), pr.v.x * 0.1, pr.v.z * 0.1, 'arrow');
          if (head && !e.stats.noArrow) this.ui.toast('HEADSHOT');
          this.audio.sfx('arrow_hit');
          dead = true;
          break;
        }
      } else if (!dead && pr.from === 'enemy') {
        if (pos.distanceTo(new THREE.Vector3(p.x, p.y + 1.0, p.z)) < 0.9) {
          this.damagePlayer(pr.kind === 'magic' ? this.throughGram(pr.dmg) : pr.dmg, pos.x, pos.z);
          dead = true;
        }
      }
      if (dead) { this.clearAway(pr.obj, pr.scene); this.projectiles.splice(i, 1); }
    }
  },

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
  },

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
  },

  dropPickup(kind, x, y, z, opts = {}) {
    let obj;
    if (kind === 'talent') obj = makeTalent(opts.kind || 0);
    else if (kind === 'draught') obj = makeDraught(!!opts.strong);
    else if (kind === 'blade') obj = makeBladeDrop();
    else if (kind === 'iron') obj = makeIronBar();
    else if (kind === 'heart') obj = makeHeartPickup();
    else if (kind === 'orb') obj = makeSpoke();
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
  },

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
  },

  collect(it) {
    const scene = it.scene || this.scene;
    this.clearAway(it.obj, scene);
    switch (it.kind) {
      case 'talent': {
        /* The coin's kind *is* its denomination now — the drop code
           already rolled a tier, so a bandit carries drabs and jots
           rather than an abstract 2.0 talents. Which metal it is
           depends on whose country you killed him in. */
        const coinage = it.opts.coinage || this.coinage;
        const v = Money.FOUND.coins[it.opts.kind || 0];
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
        this.ui.toast('IRON SPOKE  ×' + this.f.orbs);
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
        if (this.takeSword(tier, 'YOU TAKE IT OFF THE BODY')) this.save();
        else {
          // no use to you, but the steel is worth something
          const v = Money.FOUND.scrap(tier);
          Money.add(this.f.purse, this.coinage, v);
          this.audio.sfx('talent');
          this.ui.toast('SCRAP STEEL  +' + Money.short(v, this.coinage));
        }
        break;
      }
      case 'iron':
        this.takeIron();
        if (it.opts.first) this.f.firstBar = 1;
        this.save();
        break;
      case 'chestLoot': {
        const roll = Math.random();
        if (roll < 0.3) { this.f.arrows += 10; this.ui.toast('ARROW ×10'); }
        else if (roll < 0.55) { this.f.bombs += 5; this.ui.toast('BOMB ×5'); }
        else if (roll < 0.8) this.takeCoin(Money.FOUND.leavings[0]);
        else if (Math.random() < 0.7) { if (!this.takeSword(1, 'SOMEBODY WAS ROBBED OF IT')) this.takeIron(); }
        else this.takeCoin(Money.FOUND.leavings[1]);
        this.audio.sfx('chest');
        break;
      }
    }
  },
};
