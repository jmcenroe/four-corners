/* ============================================================
   THE STANDALONE PAGE'S OWN PART
   Full screen, a place on the home screen, and opening with no
   connection. build.mjs puts this in the page ahead of the game;
   the artifact never sees it and the game does not know about it.
   ============================================================ */

const root = document.documentElement;
const installed = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const hosted = location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname);

const full = () => document.fullscreenElement || document.webkitFullscreenElement;

async function toggleFull() {
  try {
    if (full()) { await (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
    await (root.requestFullscreen || root.webkitRequestFullscreen).call(root, { navigationUI: 'hide' });
    /* Escape is the game's menu. Unless it is held for us the browser takes it
       to leave full screen, on every pause; a long press still leaves. */
    await navigator.keyboard?.lock?.(['Escape']);
  } catch (e) { /* refused: the game plays in the window */ }
}

if (!installed && (root.requestFullscreen || root.webkitRequestFullscreen)) {
  const buttons = [...document.querySelectorAll('#title .btnrow, #pause .btnrow')].map(row => {
    const b = document.createElement('button');
    b.className = 'btn';
    b.onclick = toggleFull;
    row.append(b);
    return b;
  });
  const label = () => { for (const b of buttons) b.textContent = full() ? 'LEAVE FULL SCREEN' : 'FULL SCREEN'; };
  for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, label);
  label();
}

/* On an iPhone the home screen is the way to full screen, and the icon keeps
   its own saves, apart from the browser's. So say it before he starts. */
if (apple && !installed && hosted) {
  const p = document.createElement('p');
  p.id = 'homeNote';
  p.textContent = 'For full screen: Share, then Add to Home Screen, and play from the icon. Do it before you begin, because the icon keeps its own saves.';
  document.querySelector('#title .kicker').after(p);
}

/* Ask that the saves not be cleared away when the device wants the room. */
navigator.storage?.persist?.().catch(() => {});

if (hosted && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});

/* The site is built again whenever the game changes, but a page left open, or an
   app a phone kept asleep for a week, is still the old one. So ask which version
   is up when he comes back to it and now and then, and change over only on the
   title page, where nothing is lost. Once for each version: a slow line can hand
   back the old page, and must not start it going round. */
let newer = null;
async function look() {
  try {
    const res = await fetch('./version.txt', { cache: 'no-store' });
    const v = res.ok ? (await res.text()).trim() : '';
    if (/^[0-9a-f]{12}$/.test(v) && v !== BUILD && sessionStorage.getItem('fourcorners.tried') !== v) newer = v;
  } catch (e) { /* no connection: what he has will do */ }
  change();
}
function change() {
  if (!newer || document.hidden || !document.getElementById('title').classList.contains('on')) return;
  if (document.activeElement?.id === 'nameInput') return;
  try { sessionStorage.setItem('fourcorners.tried', newer); } catch (e) { return; }
  location.reload();
}
if (hosted) {
  look();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) look(); });
  setInterval(look, 10 * 60e3);
  new MutationObserver(change).observe(document.getElementById('title'), { attributeFilter: ['class'] });
}
