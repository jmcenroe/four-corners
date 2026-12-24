/* ============================================================
   ORCHESTRA — players made of arithmetic

   Nothing can be downloaded, so every instrument is worked out here, once,
   as a few seconds of sound at every third semitone, and then played back
   at the pitch wanted. That costs a note one buffer and one filter, where
   building a section out of oscillators would cost it a hundred.

   A desk of strings is several players who do not agree: each has their own
   tuning, their own vibrato and their own moment of starting. The body of
   each instrument is a fixed set of resonances that the note moves under,
   which is what makes a cello a cello at any pitch.

   The first half draws the sound and needs no browser. `Orchestra` plays it.
   ============================================================ */
export const RATE = 24000;
const TAU = Math.PI * 2, SIZE = 2048, STEP = 3;
const SINE = Float32Array.from({ length: SIZE }, (_, i) => Math.sin(TAU * i / SIZE));
const hz = m => 440 * 2 ** ((m - 69) / 12);

/* `body` is resonances: [Hz, how strong, how wide in octaves]. `slope` is how
   fast the partials fall away before the body has them, `hc` where they stop.
   `soft` is how much duller it starts than it goes on. */
const BOWED = { slope: 1.0, vib: 13, rate: 5.6, noise: 0.012, detune: 8, late: 0.03, attack: 0.09, soft: 0.6 };
const BLOWN = { players: 1, slope: 1, vib: 5, rate: 5.1, swell: 0.05, noise: 0.01, detune: 0, late: 0, attack: 0.05, soft: 0.5 };
const VOICE = { ...BOWED, slope: 0.9, body: [[150, 0.5, 0.8], [620, 1.6, 0.24], [1040, 1.1, 0.2], [2500, 0.3, 0.2]], hc: 3400, vib: 16, rate: 5.2, noise: 0.012, detune: 10, late: 0.05, attack: 0.11, soft: 0.5 };
const ROUND = [[150, 0.6, 0.8], [440, 1.8, 0.26], [780, 0.8, 0.22], [2600, 0.16, 0.2]];
export const PLAYERS = {
  violins: { ...BOWED, players: 9, body: [[290, 0.9, 0.35], [480, 1.3, 0.35], [950, 0.7, 0.4], [2500, 0.75, 0.6]], hc: 5200, pan: -0.35, vol: 0.76, wet: 0.40 },
  seconds: { ...BOWED, players: 7, body: [[280, 1, 0.35], [450, 1.3, 0.35], [900, 0.8, 0.4], [2200, 0.55, 0.6]], hc: 4300, pan: -0.1, vol: 0.52, wet: 0.45 },
  violas: { ...BOWED, players: 6, body: [[220, 1.1, 0.4], [370, 1.2, 0.35], [750, 0.8, 0.4], [1700, 0.5, 0.6]], hc: 3600, pan: 0.18, vol: 0.44, wet: 0.45, rate: 5.3 },
  celli: { ...BOWED, players: 6, body: [[105, 0.9, 0.4], [190, 1.2, 0.4], [420, 0.8, 0.5], [1300, 0.45, 0.7]], hc: 3000, pan: 0.38, vol: 0.72, wet: 0.40, rate: 5.1, attack: 0.10 },
  basses: { ...BOWED, players: 4, body: [[70, 1.1, 0.5], [130, 1.1, 0.5], [300, 0.7, 0.6], [800, 0.3, 0.7]], hc: 1800, pan: 0.5, vol: 0.48, wet: 0.35, rate: 4.6, vib: 7, attack: 0.12 },
  cello: { ...BOWED, players: 1, body: [[110, 0.9, 0.4], [200, 1.2, 0.35], [430, 0.9, 0.45], [1500, 0.5, 0.6]], hc: 3400, pan: 0.2, vol: 1.15, wet: 0.45, vib: 17, detune: 0, late: 0 },
  fiddle: { ...BOWED, players: 1, body: [[280, 0.9, 0.35], [470, 1.2, 0.35], [1000, 0.9, 0.4], [2700, 0.9, 0.6]], hc: 5600, pan: -0.2, vol: 0.95, wet: 0.35, vib: 11, detune: 0, late: 0, attack: 0.05, noise: 0.016 },
  flute: { ...BLOWN, slope: 2.1, body: [[650, 1, 1.6]], hc: 3800, noise: 0.030, swell: 0.12, pan: -0.12, vol: 0.95, wet: 0.5 },
  oboe: { ...BLOWN, slope: 0.7, body: [[1150, 1.3, 0.55], [2900, 0.7, 0.45], [500, 0.35, 0.8]], hc: 5000, vib: 8, pan: 0.08, vol: 0.9, wet: 0.5 },
  clarinet: { ...BLOWN, slope: 1.05, even: 0.12, body: [[700, 1, 1.5], [1900, 0.35, 0.6]], hc: 3200, vib: 1.5, swell: 0.02, pan: -0.05, vol: 1.15, wet: 0.5 },
  bassoon: { ...BLOWN, slope: 0.8, body: [[470, 1.3, 0.5], [1150, 0.5, 0.5], [150, 0.35, 0.9]], hc: 2600, pan: 0.15, vol: 0.6, wet: 0.5 },
  horns: { ...BLOWN, players: 3, slope: 0.95, body: [[360, 1.3, 0.8], [750, 0.5, 0.6]], hc: 1500, vib: 2, detune: 5, late: 0.02, attack: 0.08, soft: 0.95, swell: 0.02, pan: -0.45, vol: 0.46, wet: 0.65 },
  trumpets: { ...BLOWN, players: 2, slope: 0.6, body: [[1200, 1.2, 0.8], [2300, 0.6, 0.6]], hc: 4200, vib: 3, detune: 5, late: 0.012, attack: 0.04, soft: 0.8, pan: 0.3, vol: 0.32, wet: 0.55 },
  // men, on an open vowel and a round one: the throat stays where it is and the note moves under it
  choir: { ...VOICE, players: 7, pan: 0, vol: 1, wet: 1.15 },
  harp: { pluck: true, ring: 3.2, dark: 0.62, at: 0.32, pan: -0.55, vol: 0.34, wet: 0.45 },
  choirO: { ...VOICE, players: 7, body: ROUND, pan: 0, vol: 1, wet: 1.15 },
  // and one of them by himself
  cantor: { ...VOICE, players: 1, vib: 12, detune: 0, late: 0, pan: -0.12, vol: 1.15, wet: 1.1 },
  cantorO: { ...VOICE, players: 1, vib: 12, detune: 0, late: 0, body: ROUND, pan: -0.12, vol: 1.15, wet: 1.1 },
  lute: { pluck: true, ring: 1.7, dark: 0.5, at: 0.17, pan: -0.15, vol: 0.55, wet: 0.35 },
  pizz: { pluck: true, ring: 0.55, dark: 0.85, at: 0.2, players: 4, pan: 0.05, vol: 0.30, wet: 0.40 },
  timpani: { modes: [[1, 1, 1.5], [1.5, 0.55, 1.1], [1.99, 0.35, 0.8], [2.44, 0.2, 0.6], [2.89, 0.1, 0.4]], thump: 0.35, pan: 0.1, vol: 0.5, wet: 0.45 },
  tabor: { modes: [[1, 1, 0.22], [1.59, 0.6, 0.16], [2.14, 0.45, 0.12], [2.65, 0.3, 0.09]], thump: 0.9, pan: 0.22, vol: 0.34, wet: 0.35 },
  celesta: { modes: [[1, 1, 1.5], [3.0, 0.06, 0.5], [4.0, 0.22, 0.6], [8.2, 0.03, 0.15]], thump: 0.02, pan: -0.4, vol: 0.32, wet: 0.5 },
  triangle: { modes: [[1, 0.5, 1.4], [1.71, 0.8, 1.1], [2.38, 0.7, 0.9], [3.13, 0.5, 0.7]], thump: 0, pan: 0.35, vol: 0.09, wet: 0.5 },
  bell: { modes: [[0.5, 0.5, 5], [1, 0.8, 3.6], [1.19, 0.6, 3], [1.5, 0.3, 2.2], [2, 0.7, 2.4], [2.51, 0.25, 1.4], [3.0, 0.2, 1.1], [4.1, 0.12, 0.7]], thump: 0.03, pan: 0.05, vol: 0.36, wet: 0.8 },
};

/* The same players every time: a sample is part of the score, not chance. */
function dice(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const seedOf = (who, root) => { let h = root * 7919; for (const c of who) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h; };

/** One turn of the string or the reed, dull or bright. */
function wave(p, f, bright, rnd) {
  const out = new Float32Array(SIZE), top = Math.min(9500 / f, 160);
  for (let n = 1; n <= top; n++) {
    const h = f * n;
    let a = 0.12;
    for (const [c, g, w] of p.body) a += g * Math.exp(-((Math.log2(h / c) / w) ** 2));
    a *= n ** -(p.slope + (bright ? 0 : p.soft)) / (1 + (h / p.hc) ** 4);
    if (p.even && n % 2 === 0 && n < 9) a *= p.even;
    if (a < 1e-5) continue;
    const at = Math.floor(rnd() * SIZE);
    for (let i = 0; i < SIZE; i++) out[i] += a * SINE[(i * n + at) & (SIZE - 1)];
  }
  return out;
}
/** Make it as loud as every other, by ear and not by its highest point. */
function level(chans) {
  let sum = 0, n = 0;
  const to = Math.min(chans[0].length, RATE * 1.2);
  for (const c of chans) for (let i = Math.floor(RATE * 0.02); i < to; i++) { sum += c[i] * c[i]; n++; }
  const k = 0.12 / Math.sqrt(sum / n + 1e-12);
  for (const c of chans) for (let i = 0; i < c.length; i++) c[i] *= k;
  return chans;
}

function* sustained(p, root, rnd, secs) {
  const f = hz(root), len = Math.floor(RATE * secs), many = p.players, L = new Float32Array(len), R = many > 1 ? new Float32Array(len) : null;
  const tables = [];
  for (let i = 0; i < Math.min(many, 3); i++) { tables.push([wave(p, f, false, rnd), wave(p, f, true, rnd)]); yield; }
  for (let k = 0; k < many; k++) {
    const [dull, keen] = tables[k % tables.length], side = many > 1 ? (k + 0.5) / many * 1.4 - 0.7 : 0;
    const gl = Math.cos((side + 1) * Math.PI / 4) / Math.sqrt(many), gr = Math.sin((side + 1) * Math.PI / 4) / Math.sqrt(many);
    const cents = (rnd() * 2 - 1) * p.detune, late = Math.floor(rnd() * p.late * RATE), rate = p.rate * (0.92 + rnd() * 0.16), depth = p.vib * (0.7 + rnd() * 0.6), turn = rnd() * TAU;
    const rise = p.attack * (0.85 + rnd() * 0.4);
    let at = rnd() * SIZE, wob = 0, shake = 0, amp = 0, mix = 0, hiss = 0, hiss2 = 0;
    const CTRL = 48;
    for (let i = late; i < len; i += CTRL) {
      const t = (i - late) / RATE, on = Math.min(1, Math.max(0, (t - 0.12) / 0.45));
      // the hand is never quite still, on the bow or on the string
      wob += (rnd() * 2 - 1) * 1.3 - wob * 0.10; shake += (rnd() * 2 - 1) * 0.022 - shake * 0.06;
      const v = Math.sin(turn + TAU * rate * t), c = cents + wob + v * depth * on - 14 * Math.exp(-t / 0.03) * (many > 1 || p.vib > 6 ? 1 : 0.4);
      const inc = f * 2 ** (c / 1200) / RATE * SIZE;
      const env = 1 - Math.exp(-t * 3 / rise), want = env * (1 + shake + v * on * (p.swell || 0.03)), keenTo = Math.min(1, 0.35 + 0.65 * env) * (0.82 + shake * 2);
      const da = (want - amp) / CTRL, dm = (keenTo - mix) / CTRL, end = Math.min(len, i + CTRL), bite = 1 + 3 * Math.exp(-t / 0.05);
      for (let j = i; j < end; j++) {
        amp += da; mix += dm;
        const q = at & (SIZE - 1), fr = at - Math.floor(at), q2 = (q + 1) & (SIZE - 1);
        const a = dull[q] + (dull[q2] - dull[q]) * fr, b = keen[q] + (keen[q2] - keen[q]) * fr;
        hiss += ((rnd() * 2 - 1) - hiss) * 0.45; hiss2 += (hiss - hiss2) * 0.12;
        const s = (a + (b - a) * mix + (hiss - hiss2) * p.noise * 14 * bite) * amp;
        L[j] += s * gl; if (R) R[j] += s * gr;
        at += inc; if (at >= SIZE) at -= SIZE;
      }
    }
    yield;
  }
  return level(R ? [L, R] : [L]);
}

/** A string let go: noise going round a loop that dulls it a little each time. */
function* plucked(p, root, rnd) {
  const f = hz(root), many = p.players || 1, ring = p.ring * Math.min(1.6, (220 / f) ** 0.35), len = Math.floor(RATE * Math.min(5, ring * 1.3 + 0.2));
  const L = new Float32Array(len), R = many > 1 ? new Float32Array(len) : null;
  for (let k = 0; k < many; k++) {
    const own = f * 2 ** ((many > 1 ? (rnd() * 2 - 1) * 6 : 0) / 1200), d = p.dark * 0.5, wait = RATE / own - d, N = Math.ceil(wait) + 2, line = new Float32Array(N);
    const keep = 10 ** (-3 / (own * ring)), late = Math.floor(many > 1 ? rnd() * 0.012 * RATE : 0), first = Math.ceil(wait), pick = Math.max(1, Math.floor(first * p.at));
    const raw = new Float32Array(first); let lp = 0;
    for (let turns = 0; turns < 2; turns++) for (let i = 0; i < first; i++) { lp += ((turns ? 0 : rnd() * 2 - 1) - lp) * 0.38; raw[i] += lp; }
    let mean = 0; for (const v of raw) mean += v / first;
    const start = raw.map((v, i) => v - mean - (raw[(i - pick + first) % first] - mean));
    let w = 0, last = 0;
    const side = many > 1 ? (k + 0.5) / many * 1.2 - 0.6 : 0, gl = Math.cos((side + 1) * Math.PI / 4), gr = Math.sin((side + 1) * Math.PI / 4);
    for (let i = 0; i + late < len; i++) {
      let r = w - wait; if (r < 0) r += N;
      const a = Math.floor(r), fr = r - a, v = line[a] + (line[(a + 1) % N] - line[a]) * fr, y = (v * (1 - d) + last * d) * keep;
      last = v;
      line[w] = y + (i < first ? start[i] : 0);
      const s = line[w] * Math.min(1, i / 20) * Math.min(1, (len - late - i) / 900);
      L[i + late] += s * gl; if (R) R[i + late] += s * gr;
      w = (w + 1) % N;
    }
    yield;
  }
  return level(R ? [L, R] : [L]);
}

/** A thing struck: a few modes, each dying in its own time. */
function* struck(p, root, rnd) {
  const f = hz(root), len = Math.floor(RATE * Math.min(6, p.modes[0][2] * 1.5)), L = new Float32Array(len);
  for (const [n, a, d] of p.modes) for (const e of [-1, 1]) {
    const inc = f * n * (1 + e * 0.0006) / RATE * SIZE; if (f * n > 10500) continue;
    let at = rnd() * SIZE, g = a, k = 10 ** (-3 / (d * 1.6 * RATE));
    for (let i = 0; i < len; i++) { L[i] += SINE[at & (SIZE - 1)] * g * Math.min(1, i / 30); g *= k; at += inc; if (at >= SIZE) at -= SIZE; }
    yield;
  }
  let lp = 0; for (let i = 0; i < RATE * 0.12; i++) { lp += ((rnd() * 2 - 1) - lp) * 0.12; L[i] += lp * 6 * p.thump * Math.exp(-i / (RATE * 0.02)); }
  for (let i = 0; i < 1200; i++) L[len - 1 - i] *= i / 1200;
  yield;
  return level([L]);
}

/** The work of making one note, a millisecond or two at a time. */
export function drawSample(who, root, secs = 5) {
  const p = PLAYERS[who], rnd = dice(seedOf(who, root));
  return (p.pluck ? plucked : p.modes ? struck : sustained)(p, root, rnd, secs);
}
export const rootOf = midi => Math.round(midi / STEP) * STEP;

/* The rooms there are to play in: how long the sound lasts, how far off the
   walls are, and how much of what is heard comes straight from the players. */
const HALLS = { hall: { seconds: 2.9, far: 1, dry: 1, wet: 1 }, church: { seconds: 6.5, far: 3.4, dry: 0.6, wet: 4.4 } };
/** A room: a few walls first, then everything at once, the treble dying before
    the bass. Worked out a little at a time, like a note. */
export function* hallOf(rate, { seconds, far }) {
  const rnd = dice(77), len = Math.floor(rate * seconds), out = [new Float32Array(len), new Float32Array(len)];
  for (const [c, d] of out.entries()) {
    let lp = 0, dc = 0;
    const from = Math.floor(rate * 0.024);
    for (let i = from; i < len; i++) {
      const t = i / rate, cut = 0.10 + 0.62 * Math.exp(-t * 6.1 / seconds);
      lp += ((rnd() * 2 - 1) - lp) * cut; dc += (lp - dc) * 0.004;
      d[i] = (lp - dc) * Math.exp(-t * 6.9 / seconds) * Math.min(1, (t - 0.02) / (0.05 * far)) / Math.sqrt(cut);
      if (i % 8000 === 0) yield;
    }
    for (const [t, g] of [[0.017, 0.9], [0.026, 0.7], [0.034, 0.75], [0.047, 0.55], [0.061, 0.5], [0.078, 0.35]]) d[Math.floor(rate * (t * far + c * 0.0031 + rnd() * 0.002))] += g * (rnd() < 0.5 ? -1 : 1) * 1.6;
  }
  return out;
}

/* ------------------------------------------------------------
   Playing it
   ------------------------------------------------------------ */
export class Orchestra {
  constructor(ctx, out) {
    this.ctx = ctx;
    this.bus = ctx.createGain(); this.bus.connect(out);
    this.dry = ctx.createGain(); this.dry.connect(this.bus);
    this.wet = ctx.createGain(); this.rooms = {}; this.at = 'hall';
    const job = this.build('hall'); while (!job.next().done);
    this.desks = {}; this.kept = new Map(); this.queue = []; this.wanted = new Set();
  }

  /** Put up a room. */
  * build(name) {
    const h = yield* hallOf(this.ctx.sampleRate, HALLS[name]), buf = this.ctx.createBuffer(2, h[0].length, this.ctx.sampleRate);
    h.forEach((d, c) => buf.getChannelData(c).set(d));
    const send = this.ctx.createGain(), room = this.ctx.createConvolver();
    room.buffer = buf; send.gain.value = name === this.at ? 1 : 0;
    this.wet.connect(send); send.connect(room); room.connect(this.bus);
    this.rooms[name] = send;
  }
  /** Go and play in that one. What was sounding in the last dies away there. */
  playIn(name = 'hall') {
    if (name === this.at || !this.rooms[name]) return;
    this.at = name;
    for (const k in this.rooms) this.rooms[k].gain.value = k === name ? HALLS[k].wet : 0;
    this.dry.gain.value = HALLS[name].dry;
  }

  /** Get these notes ready: [who, midi, start, length]. Each is drawn only as
      long as the piece ever holds it. */
  want(notes, room = 'hall') {
    const long = new Map();
    for (const [who, m, , len] of notes) { const k = who + ':' + rootOf(m); long.set(k, Math.max(long.get(k) || 0, len)); }
    this.wanted = new Set(long.keys());
    this.queue = [...long].filter(([k, len]) => !(this.kept.get(k)?.holds >= len)).map(([k, len]) => { const [who, r] = k.split(':'); return { k, len, job: drawSample(who, +r, Math.min(9, len * 1.07 + 0.5)) }; });
    if (!this.rooms[room]) this.queue.unshift({ job: this.build(room) });
  }
  /** Let go of whatever the piece that is on now has no use for. */
  trim() { for (const k of this.kept.keys()) if (!this.wanted.has(k)) this.kept.delete(k); }
  get ready() { return !this.queue.length; }

  /** Do up to `ms` of what there is to do. */
  work(ms) {
    const until = performance.now() + ms;
    while (this.queue.length && performance.now() < until) {
      const { k, len, job } = this.queue[0], r = job.next();
      if (!r.done) continue;
      if (!k) { this.queue.shift(); continue; }
      const b = this.ctx.createBuffer(r.value.length, r.value[0].length, RATE);
      r.value.forEach((d, c) => b.getChannelData(c).set(d));
      b.holds = len; this.kept.set(k, b); this.queue.shift();
    }
    return this.ready;
  }

  desk(who) {
    if (this.desks[who]) return this.desks[who];
    const p = PLAYERS[who], g = this.ctx.createGain(), wet = this.ctx.createGain();
    g.gain.value = p.vol; wet.gain.value = p.wet * 0.10;
    let end = g;
    if (this.ctx.createStereoPanner) { end = this.ctx.createStereoPanner(); end.pan.value = p.pan; g.connect(end); }
    end.connect(this.dry); end.connect(wet); wet.connect(this.wet);
    return this.desks[who] = g;
  }

  /** One note, at `loud` to `to` (0 to 1), `dur` seconds long. */
  play(who, midi, t, dur, loud, to = loud) {
    const root = rootOf(midi), buf = this.kept.get(who + ':' + root);
    if (!buf) return;
    const p = PLAYERS[who], ctx = this.ctx, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), hit = p.pluck || p.modes;
    const rate = 2 ** ((midi - root) / 12), most = buf.length / RATE / rate, let_ = hit ? 0.35 : Math.min(0.28, 0.09 + dur * 0.12), len = Math.min(most - 0.02, hit ? Math.max(dur, p.modes ? 9 : who === 'harp' ? dur + 1.2 : 1) : dur);
    src.buffer = buf; src.playbackRate.value = rate;
    // quiet is duller as well as softer, which is most of what makes it sound far from loud
    const open = v => Math.min(11000, 900 + 9500 * v ** 1.3);
    f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.setValueAtTime(open(loud), t);
    const vol = v => 0.03 + 0.97 * v ** 1.25;
    g.gain.setValueAtTime(vol(loud), t);
    if (!hit && Math.abs(to - loud) > 0.01) { f.frequency.linearRampToValueAtTime(open(to), t + len); g.gain.linearRampToValueAtTime(vol(to), t + len); }
    else g.gain.setValueAtTime(vol(loud), t + len);
    g.gain.setTargetAtTime(0, t + len, let_ / 3);
    src.connect(f); f.connect(g); g.connect(this.desk(who));
    src.start(t); src.stop(t + Math.min(most, len + let_ * 1.7));
  }
}
