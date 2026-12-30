/* ============================================================
   THE GAME, PLAYED IN A BROWSER
   Opens the real page in headless Chromium on the four seeds, at a desk
   and on a phone, and plays the first minutes of it with real keys, clicks
   and fingers. GitHub runs it (.github/workflows/qa.yml) and posts what it
   writes. It is not one of the `*.test.mjs`, so `node --test` leaves it be.

     npm --prefix standalone ci && npm --prefix standalone run build
     npm --prefix checks ci && npx --prefix checks playwright install chromium
     node checks/browser-qa.mjs                 everything
     node checks/browser-qa.mjs --only phone    sittings with that in the name
     node checks/browser-qa.mjs --at-once 2      on a machine with room for it
     node checks/browser-qa.mjs --changed a.js,b.js    and the places those build

   out: qa/report.md, and a picture of whatever went wrong. Leaves 1 on FAIL.

   The page is the repo's own files, with three out of standalone/node_modules
   and two things put in as they are served: `window.__g`, and a seed that can
   be asked for. Neither is ever in the repo. Frames are turned over by hand,
   a sixtieth of a second each, so a slow machine plays the same game as a
   fast one; most are not drawn, because drawing in software is what is slow.
   ============================================================ */
import http from 'node:http';
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { availableParallelism } from 'node:os';

const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = fileURLToPath(new URL('../', import.meta.url)), OUT = join(ROOT, 'qa');
const SEEDS = [20261204, 12345, 777, 20260101];
const arg = name => { const i = process.argv.indexOf('--' + name); return i < 0 ? null : process.argv[i + 1] || ''; };
const ONLY = arg('only') || '', SHA = process.env.QA_SHA || 'the working copy';
const CHANGED = arg('changed') === null ? null : arg('changed').split(/[\s,]+/).filter(Boolean);
const SITTING = 12 * 60e3, ALL_OF_IT = 21 * 60e3;          // nothing honest takes longer

/* ---------------- what a changed file is worth going to look at ---------------- */
const ALL = 'everywhere';
const PLACES = {
  'trebon.js': 'TREBON', 'farm.js': 'TREBON', 'barrow.js': 'TREBON', 'haert.js': 'HAERT', 'levinshir.js': 'LEVINSHIR', 'docks.js': 'TARBEAN', 'eaters.js': 'TARBEAN',
  'severen.js': 'SEVEREN', 'lifts.js': 'SEVEREN', 'gates.js': 'SEVEREN', 'haven.js': 'HAVEN', 'asylum.js': 'HAVEN',
  'college.js': 'THE UNIVERSITY', 'fishery.js': 'THE UNIVERSITY', 'artificers.js': 'THE UNIVERSITY', 'medica.js': 'THE UNIVERSITY',
  'physickers.js': 'THE UNIVERSITY', 'masters.js': 'THE UNIVERSITY', 'student.js': 'THE UNIVERSITY', 'rival.js': 'THE UNIVERSITY', 'inns.js': 'THE UNIVERSITY',
  'halls.js': 'THE UNIVERSITY', 'hollows.js': 'THE UNIVERSITY', 'mains.js': 'THE UNIVERSITY', 'crucible.js': 'THE UNIVERSITY', 'alchemists.js': 'THE UNIVERSITY', 'mews.js': 'THE UNIVERSITY', 'lodgers.js': 'THE UNIVERSITY', 'devi.js': 'IMRE',
  'archives.js': 'THE UNIVERSITY', 'under.js': 'THE UNIVERSITY', 'undermap.js': 'THE UNIVERSITY', 'warren.js': 'THE UNIVERSITY',
};
const toVisit = () => {
  if (CHANGED === null) return ALL;
  const game = CHANGED.filter(f => /^[\w-]+\.js$/.test(f) || f === 'index.html');
  return game.some(f => !PLACES[f]) ? ALL : [...new Set(game.map(f => PLACES[f]))];
};

/* ---------------- the page, served ---------------- */
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.txt': 'text/plain', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const swap = (s, from, to, what) => {
  if (s.split(from).length !== 2) throw new Error(`browser-qa: expected one ${what} to swap`);
  return s.replace(from, () => to);
};
const asPlayed = {
  '/index.html': s => {
    const own = s.replaceAll(/https:\/\/cdn\.jsdelivr\.net\/npm\/three@[\d.]+\//g, '/three/');
    if (own === s) throw new Error('browser-qa: index.html no longer names three where this looks for it');
    return swap(own, /<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]*>/, '', 'font link');
  },
  '/main.js': s => s + '\nwindow.__g = game;\n',
  '/world.js': s => swap(s, 'return (Math.random() * 0xffffffff) >>> 0;', 'return window.__seed;', 'random seed'),
};
const serve = (root, change = {}) => new Promise(done => {
  const server = http.createServer((q, r) => {
    let u = normalize(decodeURIComponent(q.url.split('?')[0]));
    if (u === '/') u = '/index.html';
    try {
      const body = readFileSync(u.startsWith('/three/') ? join(ROOT, 'standalone/node_modules', u) : join(root, u));
      const out = change[u] ? change[u](body.toString()) : body;
      r.writeHead(200, { 'content-type': TYPES[extname(u)] || 'application/octet-stream', 'cache-control': 'no-store' });
      r.end(out);
    } catch (e) {
      if (e.code !== 'ENOENT' && e.code !== 'EISDIR') console.error(e.message);
      r.writeHead(e.code === 'ENOENT' ? 404 : 500); r.end();
    }
  }).listen(0, '127.0.0.1', () => done({ url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() }));
});

/* ---------------- what was found ---------------- */
const RANK = ['blocker', 'should fix', 'minor'];
const found = new Map(), table = [], went = [];
function find(where, severity, title, { steps, expected, actual }) {
  const at = found.get(title);
  if (at) { if (!at.on.includes(where)) at.on.push(where); return; }
  found.set(title, { severity, title, on: [where], steps, expected, actual: String(actual).replace(/\x1b\[\d+m/g, '').slice(0, 700) });
}

/* Runs in the page before any of it does. */
const inPage = seed => {
  window.__seed = seed;
  let due = [], now = 0;
  window.requestAnimationFrame = f => due.push(f);
  window.__step = (frames, draw) => {
    const g = window.__g, r = g.renderer, info = r.info, own = Object.hasOwn(g, 'draw') ? g.draw : null, render = r.render;
    g.governQuality = () => {};
    now = now || performance.now();
    /* A swing is good for 190 ms after the key by the clock on the wall, which a slow
       machine can spend before the next frame is asked for. A press no frame has seen
       yet is as new as the frame that is about to see it. */
    for (const c in g.input.pressed) if (g.input.pressed[c]) g.input.pressAt[c] = performance.now();
    info.autoReset = false;
    for (let i = 0; i < frames; i++) {
      /* A frame nobody looks at asks the card for nothing. While rain comes or
         goes the sky's reflections are painted again every few frames, whether
         or not the world is drawn. Played faster than a machine without a card
         can paint, they queued until the memory was gone. */
      if (i < frames - 1 || !draw) { g.draw = () => {}; r.render = () => {}; }
      else { r.render = render; if (own) g.draw = own; else delete g.draw; }
      info.reset();
      now += 1000 / 60;
      for (const f of due.splice(0)) f(now);
    }
    if (own) g.draw = own; else delete g.draw;
    r.render = render;
    // and nothing more is asked until it has done what it was
    const gl = r.getContext();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    if (!draw) return null;
    // still the same task, so the picture is still there to be read
    const c = document.createElement('canvas'); c.width = 32; c.height = 18;
    const x = c.getContext('2d'); x.drawImage(g.canvas, 0, 0, 32, 18);
    const d = x.getImageData(0, 0, 32, 18).data, tones = new Set();
    for (let i = 0; i < d.length; i += 4) tones.add((d[i] >> 3) + ',' + (d[i + 1] >> 3) + ',' + (d[i + 2] >> 3));
    return { triangles: info.render.triangles, calls: info.render.calls, tones: tones.size };
  };
};

/* ---------------- a sitting: one seed on one device ---------------- */
class Sitting {
  constructor(name, seed, url) { Object.assign(this, { name, seed, url, errors: 0, warnings: 0, frames: [], laps: [], doing: 'opening the page' }); }

  /** What he is at, for the report, and how long the last thing took, for the log. */
  set doing(what) { const t = Date.now(); if (this._doing) this.laps.push(`${((t - this._since) / 1000).toFixed(0)} ${this._doing}`); this._doing = what; this._since = t; }
  get doing() { return this._doing; }

  find(severity, title, o) { find(this.name, severity, title, { steps: o.steps || `Open the game (${this.name}); ${this.doing}.`, ...o }); }

  async open(browser, options) {
    this.context = await browser.newContext(options);
    const page = this.page = await this.context.newPage();
    page.setDefaultTimeout(20e3);
    if (this.seed) await page.addInitScript(inPage, this.seed);
    const optional = u => u.endsWith('/assets/manifest.json') || u.endsWith('/favicon.ico');      // assets.js looks, and does without
    page.on('pageerror', e => { this.errors++; this.find('blocker', `Uncaught error: ${e.message.split('\n')[0]}`, { expected: 'no uncaught errors', actual: e.stack || e.message }); });
    page.on('console', m => {
      if (m.type() === 'warning') this.warnings++;
      if (m.type() !== 'error' || optional(m.location().url)) return;
      this.errors++;
      const said = m.text();
      if (/^Failed to load resource/.test(said)) return;                    // told below, with its address
      this.find('blocker', `Console error: ${said.split('\n')[0].slice(0, 160)}`, { expected: 'a clean console', actual: `${said}\n${m.location().url.replace(this.url, '')}:${m.location().lineNumber}` });
    });
    const lost = (u, why) => {
      if (optional(u)) return;
      const own = u.startsWith(this.url), what = own ? u.slice(this.url.length) : new URL(u).host;
      this.find('blocker', own ? `Request failed: ${what}` : `Asks another host for something: ${what}`,
        { expected: own ? 'every file of the game loads' : 'nothing is fetched from anywhere else; the artifact blocks it', actual: `${u}: ${why}` });
    };
    page.on('response', r => { if (r.status() >= 400) lost(r.url(), r.status()); });
    page.on('requestfailed', r => { if (r.url().startsWith(this.url) && !/ERR_ABORTED/.test(r.failure()?.errorText)) lost(r.url(), r.failure()?.errorText); });
    await this.context.route(u => /^https?:$/.test(u.protocol) && !u.href.startsWith(this.url), r => { lost(r.request().url(), 'refused by the check'); return r.abort(); });
  }

  step(frames = 1, draw = false) { return this.page.evaluate(([n, d]) => window.__step(n, d), [frames, draw]); }
  ask(fn, arg) { return this.page.evaluate(fn, arg); }
  state() { return this.ask(() => window.__g.state); }

  /** Draw where he stands, note what it cost, and see that it is a picture. */
  async look(where) {
    const f = await this.step(2, true);
    this.frames.push({ where, ...f });
    if (f.tones < 6 || !f.triangles) this.find('blocker', `Nothing to see: ${where}`, { expected: 'a picture of the world', actual: `${f.tones} colours in the frame, ${f.triangles} triangles` });
  }

  /** From the page to the title. */
  async boot() {
    this.doing = 'waiting for the title';
    if (this.page.url() === 'about:blank') await this.page.goto(this.url); else await this.page.reload();
    await this.page.waitForFunction(() => document.querySelector('#title.on') || /could not start/.test(document.querySelector('#loadstep').textContent), null, { timeout: 180e3, polling: 250 });
    const said = await this.page.textContent('#loadstep');
    if (/could not start/.test(said)) throw new Error(said);
    /* On a desktop the world is painted at half its size each way, under a page
       at its full size. At a dot for a dot one picture took GitHub's machine half
       a minute, and the browser put on memory all the while, once until it closed. */
    if (!this.phone) await this.page.evaluate(() => { const g = window.__g; if (g) { g.tierPixelRatio = () => 0.5; g.resize(); } });
  }

  async begin() {
    this.doing = 'pressing BEGIN';
    await this.press('#btnStart');
    await this.page.waitForSelector('#hud.on', { timeout: 120e3 });
  }

  /** Press a thing the way he would, with a finger or the mouse. */
  async press(what) {
    const el = this.page.locator(what).first();
    if (this.phone) await el.tap(); else await el.click();
  }

  /** The question a new file opens with. */
  async choosePath() {
    this.doing = 'pressing BEGIN on a new file and picking the first path offered';
    for (let i = 0; i < 40 && !(await this.page.$('#dlgChoices button')); i++) await this.step(30);
    if (await this.state() !== 'dialog') return this.find('should fix', 'A new file is not asked which path it wants', { expected: 'the choice of paths', actual: 'state is ' + await this.state() });
    try { await this.press('#dlgChoices button'); } catch (e) {
      const held = await this.ask(() => document.pointerLockElement?.id || '');
      this.find('should fix', 'The choice of path cannot be clicked', {
        expected: 'clicking a path takes it',
        actual: held ? `the mouse pointer is captured by #${held} while the choice is up, so it is hidden and every click goes to the world behind` : e.message.split('\n').slice(0, 8).join('\n'),
      });
      await this.ask(() => { document.exitPointerLock?.(); document.querySelector('#dlgChoices button').click(); });
    }
    await this.step(2);
    if (!await this.ask(() => window.__g.f.path)) this.find('should fix', 'The path chosen is not kept', { expected: 'the file says which path', actual: 'it is empty' });
  }

  async standing(when) {
    const at = await this.ask(async () => {
      const W = await import('./world.js'), g = window.__g, p = g.p;
      return { state: g.state, seed: g.worldSeed, x: p.x, y: p.y, z: p.z, land: W.heightAt(p.x, p.z), sea: W.WORLD.seaLevel, in: Math.abs(p.x) < W.WORLD.halfX && Math.abs(p.z) < W.WORLD.halfZ, swims: p.swimming };
    });
    const place = `x ${at.x?.toFixed(1)}, y ${at.y?.toFixed(2)}, z ${at.z?.toFixed(1)}; land ${at.land?.toFixed(2)}, sea ${at.sea}`;
    if (at.state !== 'play') this.find('blocker', `Not in play ${when}`, { expected: 'state "play"', actual: `state "${at.state}"` });
    if (at.seed !== this.seed) this.find('blocker', 'The land is not the one the file asks for', { expected: this.seed, actual: at.seed });
    if (![at.x, at.y, at.z].every(Number.isFinite) || !at.in) this.find('blocker', `Off the map ${when}`, { expected: 'somewhere on it', actual: place });
    else if (at.y < at.sea || at.land < at.sea || at.swims) this.find('blocker', `In the sea ${when}`, { expected: 'on dry land, above sea level', actual: place });
    else if (at.y < at.land - 0.6) this.find('blocker', `Under the ground ${when}`, { expected: 'on it', actual: place });
    return at;
  }

  async walks(start, stop, how) {
    this.doing = how;
    const was = await this.ask(() => [window.__g.p.x, window.__g.p.z]);
    await start(); await this.step(50); await stop(); await this.step(20);
    const is = await this.ask(() => [window.__g.p.x, window.__g.p.z]), far = Math.hypot(is[0] - was[0], is[1] - was[1]);
    if (!(far > 1)) this.find('blocker', `He does not walk: ${how}`, { expected: 'more than a metre in a second', actual: `${far.toFixed(2)} m` });
  }

  /** Here nobody owns the page, so nobody may spin or glide. */
  async visitor(key) {
    this.doing = 'holding J and letting go, then jumping in the air';
    const did = new Set(), watch = async n => { for (let i = 0; i < n; i++) { await this.step(4); did.add(await this.ask(() => window.__g.p.state)); } };
    await key.down('KeyJ'); await watch(20); await key.up('KeyJ'); await watch(15);
    if (!did.has('attack')) this.find('blocker', 'He does not swing', { expected: 'a swing', actual: [...did].join(', ') });
    await this.ask(() => { const g = window.__g; g.f.hasGlider = true; g.f.alar = 1; g.p.y += 12; g.p.vy = 0; g.p.grounded = false; });
    await this.step(6); await key.down('Space'); await this.step(2); await key.up('Space'); await watch(30);
    for (const no of ['charge', 'spin', 'glide']) if (did.has(no)) this.find('should fix', `A visitor can ${no}`, { expected: 'only for the owner of the page', actual: [...did].join(', ') });
  }

  async map(open, shut, how) {
    this.doing = how;
    await open(); await this.step(2);
    const up = await this.ask(() => {
      const c = document.querySelector('#mapcanvas'), tones = new Set();
      if (c.width && c.height) { const s = document.createElement('canvas'); s.width = s.height = 24; const x = s.getContext('2d'); x.drawImage(c, 0, 0, 24, 24); const d = x.getImageData(0, 0, 24, 24).data; for (let i = 0; i < d.length; i += 4) tones.add(d[i] << 16 | d[i + 1] << 8 | d[i + 2]); }
      return { state: window.__g.state, on: document.querySelector('#map').classList.contains('on'), tones: tones.size };
    });
    if (up.state !== 'map' || !up.on) return this.find('should fix', `The map does not open: ${how}`, { expected: 'the map', actual: JSON.stringify(up) });
    if (up.tones < 4) this.find('should fix', 'The map is blank', { expected: 'land and sea on it', actual: `${up.tones} colours` });
    try { await shut(); } catch (e) { this.find('should fix', `The map does not close: ${how}`, { expected: 'it closes', actual: e.message.split('\n')[0] }); await this.ask(() => { window.__g.closeMap(); window.__g.state = 'play'; }); }
    await this.step(2);
    if (await this.state() !== 'play' || await this.ask(() => document.querySelector('#map').classList.contains('on'))) {
      this.find('should fix', `The map does not close: ${how}`, { expected: 'back in play, map gone', actual: 'state is ' + await this.state() });
      await this.ask(() => { window.__g.closeMap(); window.__g.state = 'play'; });
    }
  }

  /** Give the chosen file another name on the title page. */
  async rename(to) {
    this.doing = 'renaming the file on the title page';
    await this.press('#nameInput');
    await this.page.fill('#nameInput', to);
    await this.page.press('#nameInput', 'Enter');
    const says = await this.page.textContent('.file.sel .nm');
    if (says !== to) this.find('should fix', 'A file cannot be renamed', { expected: to, actual: says });
  }

  /** Up to a door and in at it, then up to somebody and a word out of them. */
  async uses(press, how) {
    this.doing = `standing at the door of an inn and ${how}`;
    const back = await this.ask(() => { const p = window.__g.p; return [p.x, p.z]; });
    const door = await this.ask(async () => {
      const g = window.__g, t = (await import('./world.js')).TOWNS.find(t => t.name === 'IMRE');
      g.setDownAt(t.x, t.z); g.refreshProps(true);
      let at = null;
      for (const node of g.propNodes.values()) g.eachVenue(node, (v, x, z) => { if (!at && v.kind !== 'eolian' && Math.hypot(x - t.x, z - t.z) < 130) at = [x + Math.sin(v.yaw) * 0.9, z + Math.cos(v.yaw) * 0.9]; });
      if (at) g.setDownAt(...at);
      return at;
    });
    if (!door) this.find('should fix', 'Imre has no door to try', { expected: 'an inn', actual: 'none' });
    else {
      await this.step(3);
      const said = await this.ask(() => document.querySelector('#prompt').classList.contains('on') ? document.querySelector('#promptText').textContent : '');
      try { await press(); } catch (e) { this.find('blocker', `Nothing to press at a door, ${how}`, { expected: 'the button', actual: `prompt "${said}"; ${e.message.split('\n')[0]}` }); }
      await this.step(3);
      if (!await this.ask(() => !!window.__g.indoors)) this.find('blocker', `A door does not open: ${how}`, { expected: 'he goes in', actual: `prompt "${said}", and he is still outside` });
      await this.ask(() => { if (window.__g.mode === 'delve') window.__g.exitDelve(true); window.__g.state = 'play'; });
    }
    this.doing = `standing in front of somebody in the street and ${how}`;
    // somebody plain, who answers with a line over his head and not a counter's worth of choices
    const who = await this.ask(() => {
      const g = window.__g, plain = r => r.person && r.obj && !r.named && !r.trade && !r.master && !r.gone && !r.room && !/bast|tinker|changer|farmer|driver|sweeteater/.test(r.person);
      // they come out a few at a time
      for (let wait = 0; wait < 10; wait++, window.__step(30)) for (const r of g.townsfolk.filter(plain)) for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4;
        g.setDownAt(r.wx + Math.sin(a) * 1.5, r.wz + Math.cos(a) * 1.5); g.p.yaw = a + Math.PI; r.spook = 0;
        window.__step(2);
        if (document.querySelector('#prompt.on') && document.querySelector('#promptText').textContent === 'SPEAK' && g.nearestPerson(2.9) === r) return r.person;
      }
      return null;
    });
    if (!who) this.find('minor', 'browser-qa.mjs found nobody in Imre to speak to', { expected: 'SPEAK beside somebody', actual: 'nobody' });
    else {
      await press(); await this.step(2);
      if (!await this.ask(() => !!window.__g.ui.say)) this.find('blocker', `Nobody answers: ${how}`, { expected: `the ${who} says something`, actual: 'not a word' });
      await this.ask(() => window.__g.ui.clearSpeech());
    }
    await this.ask(([x, z]) => { const g = window.__g; g.setDownAt(x, z); g.refreshProps(true); g.state = 'play'; }, back);
    await this.step(3);
  }

  /** Save from the menu, open the page again, and see that it is all there. */
  async saveAndReload(menu) {
    this.doing = 'saving from the menu, reloading the page and pressing BEGIN';
    // enough about him that a blank file could not pass for his
    await this.ask(() => { const f = window.__g.f; f.purse.drabs = 137; f.bombs = 3; f.arrows = 11; f.maxHearts = 5; f.hearts = 4; });
    await menu(); await this.step(2);
    if (await this.state() !== 'pause') this.find('should fix', 'The menu does not open', { expected: 'the menu', actual: 'state is ' + await this.state() });
    await this.press('#btnSave');
    const kept = () => this.ask(() => { const f = JSON.parse(JSON.stringify(window.__g.f)); for (const k of ['updated', 'named', 'playtime', 'timeOfDay', 'seen', 'trail', 'alar']) delete f[k]; return f; });
    const was = await kept();
    await this.boot();
    await this.rename(was.name = 'BRAMBLE');
    await this.begin(); await this.step(1);
    const is = await kept(), gone = [];
    for (const k of new Set([...Object.keys(was), ...Object.keys(is)])) {
      const same = k === 'pos' ? was.pos && is.pos && Math.hypot(was.pos[0] - is.pos[0], was.pos[1] - is.pos[1]) < 3 : k === 'yaw' ? Math.abs(was.yaw - is.yaw) < 0.1 : JSON.stringify(was[k]) === JSON.stringify(is[k]);
      if (!same) gone.push(`${k}: ${JSON.stringify(was[k])} became ${JSON.stringify(is[k])}`);
    }
    if (gone.length) this.find('blocker', 'A saved file does not come back as it was', { expected: 'the same file', actual: gone.join('\n') });
    await this.standing('after a reload');
  }

  /** Out of the river by the University and up the steepest bank there is near by,
      jumping as he goes. He once went on up through the air. */
  async climbs() {
    this.doing = 'swimming to a steep bank, jumping, and holding forward';
    const at = await this.ask(async () => {
      const W = await import('./world.js'), g = window.__g, U = W.TOWNS.find(t => t.name === 'THE UNIVERSITY'), sea = W.WORLD.seaLevel;
      let best = null;
      for (let x = U.x - 450; x < U.x + 450; x += 5) for (let z = U.z - 450; z < U.z + 450; z += 5) {
        const q = W.slopeAt(x, z, 1.2);
        if (q.steep < 0.67 || (best && q.steep <= best.steep) || W.heightAt(x, z) < sea + 1) continue;
        const l = Math.hypot(q.nx, q.nz), dx = -q.nx / l, dz = -q.nz / l;
        for (let i = 1; i < 25; i++) if (W.heightAt(x - dx * i, z - dz * i) < sea - 1.6) { best = { steep: q.steep, x: x - dx * i, z: z - dz * i, dx, dz }; break; }
      }
      if (!best) return null;
      g.setDownAt(best.x, best.z); g.refreshProps(true); g.setDownAt(best.x, best.z);
      g.f.alar = g.alarCap; g.f.hearts = g.f.maxHearts; g.p.state = 'idle';
      g.moveDir = () => ({ x: best.dx, z: best.dz, mag: 1 });
      return best;
    });
    if (!at) return;
    const [climbed, over, worst] = await this.ask(() => {
      const g = window.__g, p = g.p, key = type => window.dispatchEvent(new KeyboardEvent(type, { code: 'Space', key: ' ', bubbles: true }));
      let climbed = 0, over = 0, worst = 0;
      for (let i = 0; i < 130; i++) {
        if (i < 60 && i % 12 === 5) key('keydown');
        window.__step(4);
        if (i < 60 && i % 12 === 5) key('keyup');
        if (p.state !== 'climb') continue;
        const gap = p.y - g.standAt(p.x, p.z, p.y);
        climbed++; worst = Math.max(worst, gap);
        if (gap > 0.6) over++;
      }
      delete g.moveDir;
      return [climbed, over, worst];
    });
    if (over > 3) this.find('blocker', 'He climbs in the air', { expected: 'he keeps to the face, and stands up at the top of it', actual: `${worst.toFixed(1)} m above the ground, still climbing` });
    if (!climbed) this.find('should fix', 'He does not climb a steep bank', { expected: 'a climb', actual: JSON.stringify(at) });
  }

  /** Nothing he presses may lie under something else, or off the glass. */
  async hud(how, inset) {
    this.doing = how;
    const seen = await this.ask(() => {
      const open = document.querySelector('#touchBtns').classList.contains('open');
      return ['#stickPad', '#minimapBox', '#hearts', '#gear', '#topright', ...[...document.querySelectorAll('#touch .tbtn')].map(b => '#' + b.id)].flatMap(id => {
        const el = document.querySelector(id), r = el.getBoundingClientRect(), s = getComputedStyle(el);
        if (!r.width || !r.height || s.visibility === 'hidden' || (el.closest('#tbTray') && !open)) return [];
        return [{ id, x: r.x, y: r.y, w: r.width, h: r.height, round: s.borderRadius === '50%', press: !/hearts|gear|topright/.test(id) }];
      });
    });
    const { width, height } = this.page.viewportSize(), at = b => `${b.id} ${[b.x, b.y, b.x + b.w, b.y + b.h].map(Math.round)}`;
    for (const b of seen) if (b.x < inset.left - 1 || b.y < inset.top - 1 || b.x + b.w > width - inset.right + 1 || b.y + b.h > height - inset.bottom + 1) this.find('should fix', `${b.id} is off the screen or under the notch, ${how}`, { expected: `inside ${width}x${height}, clear of ${JSON.stringify(inset)}`, actual: at(b) });
    const near = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    for (const [i, a] of seen.entries()) for (const b of seen.slice(i + 1)) {
      if (!a.press && !b.press) continue;
      let gap;
      const mid = c => [c.x + c.w / 2, c.y + c.h / 2];
      if (a.round && b.round) gap = Math.hypot(mid(a)[0] - mid(b)[0], mid(a)[1] - mid(b)[1]) - a.w / 2 - b.w / 2;
      else if (a.round || b.round) { const [c, r] = a.round ? [a, b] : [b, a], [x, y] = mid(c); gap = Math.hypot(x - near(x, r.x, r.x + r.w), y - near(y, r.y, r.y + r.h)) - c.w / 2; }
      else gap = Math.max(a.x - b.x - b.w, b.x - a.x - a.w, a.y - b.y - b.h, b.y - a.y - a.h);
      if (gap < -1) this.find('should fix', `${a.id} and ${b.id} overlap, ${how}`, { expected: 'nothing lies over a control', actual: `by ${(-gap).toFixed(0)} px: ${at(a)}; ${at(b)}` });
    }
    return seen.length;
  }

  /** Go and stand in each place, look at it, and go in at every door it has. */
  async visit(which) {
    const towns = (await this.ask(async () => (await import('./world.js')).TOWNS.map(t => t.name))).filter(t => which === ALL || which.includes(t));
    if (which !== ALL) for (const w of which) if (!towns.includes(w)) this.find('minor', `browser-qa.mjs looks for ${w}, which is not a town any more`, { expected: 'PLACES names towns there are', actual: w });
    const go = async (name, fn, arg) => {
      this.doing = `going to ${name}`;
      try { await this.ask(fn, arg); await this.step(20); await this.look(name); went.push(name); } catch (e) { this.find('blocker', `Cannot go to ${name}`, { expected: 'he gets there', actual: e.message }); }
    };
    const out = () => this.ask(() => { if (window.__g.mode === 'delve') window.__g.exitDelve(true); window.__g.state = 'play'; });
    for (const name of towns) {
      await go(name, async n => {
        const g = window.__g, t = (await import('./world.js')).TOWNS.find(t => t.name === n);
        // set down in the open first, so that the town is there to be stood clear of
        g.setDownAt(t.x, t.z); g.refreshProps(true); g.setDownAt(...g.standingGround(t.x, t.z)); g.f.hearts = g.f.maxHearts;
      }, name);
      await this.standing(`in ${name}`);
      const doors = await this.ask(() => {
        const g = window.__g; window.__doors = [];
        for (const node of g.propNodes.values()) if (Math.hypot(node.poi.x - g.p.x, node.poi.z - g.p.z) < 130) g.eachVenue(node, (v, x, z) => window.__doors.push({ ...v, x, z, node, name: v.name || String(node.poi.title || v.kind).toUpperCase() }));
        return window.__doors.map(v => `${v.name} (${v.kind})`);
      });
      for (const [i, door] of doors.entries()) { await go(`${door}, inside`, i => window.__g.enterVenue(window.__doors[i]), i); await out(); }
      if (name === 'TREBON') {
        await go('the Mauthen farm after dark', async () => {
          const g = window.__g, F = (await import('./world.js')).TREBON.farm;
          Object.assign(g.farmFile, { asked: 1, rust: 1, rot: 1, piece: 1 });
          g.setDownAt(F.x, F.z + 9); g.refreshProps(true); g.waitForDark(); g.ui.bigT = 0;
          for (let i = 0; i < 20 && !g.barrow; i++) window.__step(20);
          if (!g.barrow) throw new Error('nobody comes');
        });
        await this.ask(() => { const g = window.__g; g.forgetFarm(); g.f.farm = {}; g.sky.setTime(0.4); });
      }
      if (name === 'THE UNIVERSITY') {
        const node = `[...window.__g.propNodes.values()].find(n => n.obj.userData.grate)`;
        await go('the Archives', new Function(`window.__g.enterDelve(${node})`)); await out();
        await go('the Underthing', new Function(`window.__g.enterUnder(${node})`)); await out();
      }
    }
    if (which === ALL) {
      await go('a delve', async () => {
        const g = window.__g, d = g.pois.find(p => p.kind === 'delve');
        g.setDownAt(d.x, d.z); g.refreshProps(true); g.enterDelve(g.propNodes.get(d.id));
      });
      await out();
      await go('the camp under the oak', async () => { const g = window.__g, o = g.pois.find(p => p.oak); g.setDownAt(o.x, o.z + 14); g.refreshProps(true); g.f.hearts = g.f.maxHearts; });
      await go('the other side of the ring', async () => { const g = window.__g, r = g.pois.find(p => p.kind === 'faering'); g.setDownAt(r.x, r.z); g.refreshProps(true); g.enterFae(); });
      await out();
    }
  }
}

/* ---------------- the sittings ---------------- */
async function desk(s, browser, { places, reloads, tier }) {
  await s.open(browser, { viewport: { width: 1280, height: 720 } });
  await s.page.addInitScript(t => localStorage.setItem('fourcorners.open.tier', t), String(tier));
  await s.boot(); await s.begin();
  await s.choosePath(); await s.step(30);
  await s.standing('at the start of a new file'); await s.look('the start');
  const key = s.page.keyboard;
  await s.walks(() => key.down('KeyW'), () => key.up('KeyW'), 'holding W');
  await s.map(() => key.press('Tab'), () => key.press('Tab'), 'pressing Tab twice');
  if (reloads) await s.uses(() => key.press('KeyE'), 'pressing E');
  await s.visitor(key);
  if (reloads) await s.saveAndReload(() => key.press('Escape'));
  if (reloads) await s.climbs();
  if (places.length) await s.visit(places);
}

async function phone(s, browser, { reloads }) {
  s.phone = true;
  await s.open(browser, { viewport: { width: 414, height: 896 }, hasTouch: true, isMobile: true });
  const cdp = await s.context.newCDPSession(s.page), page = s.page;
  const finger = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  // J's phone, an iPhone 11 Pro Max, upright and then on its side
  const turn = async (width, height, inset) => { await page.setViewportSize({ width, height }); await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: inset }); };
  const ways = [['held upright', 414, 896, { top: 44, bottom: 34, left: 0, right: 0 }], ['held sideways', 896, 414, { top: 0, bottom: 21, left: 44, right: 44 }]];
  await turn(...ways[0].slice(1));
  await s.boot(); await s.begin();
  if (!await s.ask(() => window.__g.input.touch)) s.find('blocker', 'A phone is not taken for one', { expected: 'touch controls', actual: 'none' });
  await s.choosePath(); await s.step(30);
  await s.standing('at the start of a new file');
  for (const [how, w, h, inset] of ways) {
    await turn(w, h, inset); await page.waitForTimeout(100); await s.step(2);
    await s.look(`the start, ${how}`);
    // USE is only there beside something to use, and has to fit when it is
    await s.ask(() => { window.__use = document.querySelector('#tbUse').hidden; document.querySelector('#tbUse').hidden = false; });
    await s.hud(`${how}`, inset);
    await s.press('#tbMore'); await page.waitForTimeout(350);
    if (!await s.ask(() => document.querySelector('#touchBtns').classList.contains('open'))) s.find('should fix', `The tray of buttons does not open, ${how}`, { expected: 'five more buttons', actual: 'none' });
    await s.hud(`${how} with the tray open`, inset);
    await s.press('#tbMore'); await page.waitForTimeout(350);
    await s.ask(() => { document.querySelector('#tbUse').hidden = window.__use; });
    const pad = await page.locator('#stickPad').boundingBox(), x = pad.x + pad.width / 2, y = pad.y + pad.height / 2;
    await s.walks(async () => { await finger('touchStart', x, y); await finger('touchMove', x, y - 45); await page.waitForTimeout(100); }, () => finger('touchEnd'), `pushing the stick, ${how}`);
    await s.map(() => s.press('#minimapBox'), () => s.press('#btnMapClose'), `tapping the mini map and then CLOSE, ${how}`);
    if (reloads) await s.uses(() => s.press('#tbUse'), `tapping USE, ${how}`);
  }
  if (reloads) await s.saveAndReload(() => s.press('#tbMenu'));
}

/** The one-page build, as far as it can be seen from outside. Its frames can't
    be driven from here, and drawn one on another by a machine without a card
    they leave no room for a click. So it is tiny, rests between frames until the
    game has begun, and BEGIN is pressed from inside the page. */
async function alone(s, browser) {
  await s.open(browser, { viewport: { width: 320, height: 180 } });
  const { page } = s;
  await page.addInitScript(() => {
    localStorage.setItem('fourcorners.open.tier', '0');
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = f => document.querySelector('#hud.on') ? raf(f) : setTimeout(() => raf(f), 2000);
  });
  await s.boot();
  s.doing = 'pressing BEGIN';
  page.setDefaultTimeout(240e3);          // about 120 frames go by before the question is put
  await page.locator('#btnStart').evaluate(b => b.click());
  await page.waitForSelector('#hud.on');
  s.doing = 'playing the built page';
  await page.waitForSelector('#dlgChoices button', { state: 'attached' });
  await page.waitForTimeout(1000);
}

/* ---------------- all of it ---------------- */
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT);
const began = Date.now(), places = toVisit();
const [repo, built] = await Promise.all([serve(ROOT, asPlayed), serve(join(ROOT, 'standalone/dist'))]);
const plan = [
  ['standalone build, desktop', 0, built.url, alone],
  // the land is made afresh by a reload, the slowest thing here: once at a desk and once on a phone
  ...SEEDS.flatMap((seed, i) => [
    [`desktop 1280x720, seed ${seed}`, seed, repo.url, (s, b) => desk(s, b, { places: i ? [] : places, reloads: i === 0, tier: i ? 2 : 4 })],
    [`phone 414x896 and 896x414, seed ${seed}`, seed, repo.url, (s, b) => phone(s, b, { reloads: i === 1 })],
  ]),
].filter(([name]) => name.includes(ONLY));
const queue = plan.slice();

async function worker() {
  while (queue.length) {
    const [name, seed, url, play] = queue.shift(), s = new Sitting(name, seed, url), t = Date.now();
    const left = Math.min(SITTING, began + ALL_OF_IT - t);
    let browser, bell;
    console.log(`playing ${name}`);
    try {
      if (left < 60e3) throw new Error('no time was left for this one');
      // no --use-angle=swiftshader: that has the page itself drawn in software GL too, blurs and all, several times over
      browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--webgl-antialiasing-mode=none'] });
      await Promise.race([play(s, browser), new Promise((_, no) => { bell = setTimeout(() => no(new Error(`not done after ${(left / 60e3).toFixed(1)} minutes`)), left); })]);
      s.done = true;
    } catch (e) {
      s.find('blocker', `Could not go on, ${s.doing}`, { expected: 'the sitting is played to its end', actual: e.message.split('\n').slice(0, 6).join('\n') });
    }
    clearTimeout(bell);
    if ([...found.values()].some(f => f.on.includes(name))) await s.page?.screenshot({ path: join(OUT, name.replace(/\W+/g, '-') + '.png'), timeout: 20e3 }).catch(() => {});
    await Promise.race([browser?.close(), new Promise(r => setTimeout(r, 5e3))]);
    s.took = (Date.now() - t) / 1000; s.doing = 'done';
    table.push(s);
    console.log(`${s.done ? 'played ' : 'stopped'} ${name} in ${s.took.toFixed(0)} s: ${s.laps.join(', ')}`);
  }
}
// One at a time on GitHub's two processors: drawing in software fills both.
const atOnce = Number(arg('at-once')) || Math.max(1, Math.floor(availableParallelism() / 4));
await Promise.all(Array.from({ length: atOnce }, worker));

/* ---------------- the report ---------------- */
const list = [...found.values()].sort((a, b) => RANK.indexOf(a.severity) - RANK.indexOf(b.severity));
const failed = list.some(f => f.severity !== 'minor') || !table.length;
const code = s => '\n```\n' + String(s).replace(/```/g, "'''") + '\n```';
const k = n => n >= 1000 ? Math.round(n / 1000) + 'k' : String(n);
const frames = table.flatMap(s => s.frames.map(f => ({ ...f, on: s.name }))).sort((a, b) => b.triangles - a.triangles);
const report = `QA: ${failed ? 'FAIL' : 'PASS'}

Commit \`${SHA}\`, ${table.filter(s => s.done).length} of ${plan.length} sittings played to the end in ${((Date.now() - began) / 60e3).toFixed(1)} minutes.

${list.length ? list.map((f, i) => `### ${i + 1}. ${f.title}

- **Severity:** ${f.severity}
- **Seen on:** ${f.on.join('; ')}
- **Steps:** ${f.steps}
- **Expected:** ${f.expected}
- **Actual:** ${code(f.actual)}`).join('\n\n') : 'Nothing found.'}

<details><summary>What was played, and what it cost to draw</summary>

| Sitting | Finished | Console errors | Warnings | First view, triangles / draws |
|---|---|---|---|---|
${table.sort((a, b) => plan.findIndex(p => p[0] === a.name) - plan.findIndex(p => p[0] === b.name)).map(s => `| ${s.name} | ${s.done ? 'yes' : 'no'} | ${s.errors} | ${s.warnings} | ${s.frames[0] ? `${k(s.frames[0].triangles)} / ${s.frames[0].calls}` : 'not measured'} |`).join('\n')}

Counts are for a whole frame, shadows and effects with it. The heaviest: ${frames.slice(0, 5).map(f => `${f.where} ${k(f.triangles)} / ${f.calls}`).join(', ') || 'none'}.

Places gone to: ${went.join(', ') || 'only the start'}.

</details>

<details><summary>Not tested</summary>

- The world at full sharpness on a desktop: the page is 1280x720 and the world is painted at half that each way.
- Speed. This machine draws in software, so its frame rate says nothing.
- The top graphics setting on more than the first seed's desktop. The others are at the middle one, and phones at theirs.
- How it looks, beyond the picture not being blank.
- Safari, Firefox and a real phone or graphics card.
- Saving and reloading on every seed: once at a desk and once on a phone.
- Sound, fights, trade and riding.
- Saving to a Claude account: this is the save kept in the browser.
${places === ALL ? '- Places on the other three seeds: they are gone to on the first only.' : `- Places this change does not touch${places.length ? '' : ' (it touches none)'}.`}

</details>
`;
writeFileSync(join(OUT, 'report.md'), report);
console.log('\n' + report);
repo.close(); built.close();
process.exit(failed ? 1 : 0);
