/* ============================================================
   BOOT
   three is loaded as an ES module and published on window before
   anything else imports, so every module can keep reading it from
   there while the addon passes import it properly.
   ============================================================ */

import * as THREE from 'three';

THREE.ColorManagement.enabled = false;   // colours are authored for this pipeline
window.THREE = THREE;

const { Game } = await import('./game.js');
const { UI } = await import('./ui.js');

const ui = new UI();
const game = new Game(document.getElementById('stage'), ui);
ui.attach(game);

const STEPS = [
  'surveying the Four Corners', 'setting the waystones', 'raising the land',
  'sowing the fields', 'cutting the deep places', 'waking the traveller', 'ready',
];

game.boot(step => {
  const i = STEPS.indexOf(step);
  ui.loadProgress(step, (i < 0 ? 0 : i) / (STEPS.length - 1));
  if (step === 'ready') setTimeout(() => ui.loadDone(), 220);
}).catch(err => {
  console.error(err);
  document.getElementById('loadstep').textContent =
    'could not start: ' + (err && err.message ? err.message : err);
});

addEventListener('contextmenu', e => {
  if (e.target && e.target.id === 'stage') e.preventDefault();
});




















