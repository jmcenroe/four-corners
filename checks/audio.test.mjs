/* The score, played to nobody: a stand-in for Web Audio that refuses what a
   browser would refuse. It cannot say how anything sounds. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROOMS } from '../warren.js';
import { Score, MOOD_NAMES, UNDER_KINDS } from '../audio.js';

const ok = v => assert.ok(Number.isFinite(v), `not a number: ${v}`);
function listening() {
  const heard = [];
  const param = () => ({ value: 0,
    setValueAtTime(v, t) { ok(v); ok(t); this.first ??= v; }, setTargetAtTime(v, t, k) { ok(v); ok(t); ok(k); },
    exponentialRampToValueAtTime(v, t) { ok(t); assert.ok(v > 0, 'a ramp to nothing'); } });
  const node = more => ({ connect() {}, gain: param(), frequency: param(), detune: param(), Q: param(), ...more });
  const s = new Score();
  s.ctx = { currentTime: 0, sampleRate: 8000, createGain: () => node(), createBiquadFilter: () => node(),
    createBufferSource: () => node({ start: ok, stop: ok }),
    createOscillator() { const o = node({ start(t) { ok(t); if (o.frequency.first) heard.push({ t, f: o.frequency.first }); }, stop: ok }); return o; } };
  s.musicBus = s.sfxBus = node(); s.nextBar = 0;
  return { s, heard };
}

test('every mood can be played through', () => {
  for (const mood of MOOD_NAMES) {
    const { s, heard } = listening();
    s.setMood(mood);
    for (let i = 0; i < 48; i++) s._nextBar();
    assert.equal(heard.length > 0, mood !== 'quiet', mood);
  }
});

test('every room of the Underthing has its own way of playing the tune', () => {
  for (const r of Object.values(ROOMS)) assert.ok(UNDER_KINDS.includes(r.kind), r.kind + ' has no music');
  for (const kind of UNDER_KINDS) {
    const { s, heard } = listening();
    s.setPlace(kind, 1); s.setMood('under');
    for (let i = 0; i < 40; i++) s._nextBar();
    assert.ok(Math.abs(s.nextBar - 40 * 3 * 60 / 63) < 1e-6);
    for (const h of heard) assert.ok(h.f > 60 && h.f < 5500, `${kind}: ${h.f} Hz`);
    assert.ok(heard.length / s.nextBar < 25, `${kind}: ${(heard.length / s.nextBar).toFixed(1)} voices a second`);
  }
});

test('the tune comes home in Mantle and nowhere else', () => {
  const D4 = 440 * 2 ** (-7 / 12);
  for (const kind of UNDER_KINDS.filter(k => k !== 'machines')) {
    const { s, heard } = listening();
    s.setPlace(kind, 1); s.setMood('under'); s.bar = 15; s._nextBar();
    // what she hums in the last bar
    assert.equal(heard.some(h => Math.abs(h.f - D4) < 0.1 && Math.abs(h.t - 0.05) < 1e-9), kind === 'home', kind);
  }
});
