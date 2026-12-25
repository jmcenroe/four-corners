/* The newest version when there is a connection, the last one when there is
   not. The whole game is one page, so there is nothing to fall out of step. */
const CACHE = 'four-corners';
const FILES = ['./', './app.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png'];
const PATIENCE = 6000;

addEventListener('install', e => {
  skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
});
addEventListener('activate', e => e.waitUntil(clients.claim()));

addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.endsWith('/version.txt')) return;
  const key = e.request.mode === 'navigate' ? './' : e.request;
  const fresh = fetch(e.request).then(async res => {
    if (res.ok && !res.redirected) await (await caches.open(CACHE)).put(key, res.clone());
    return res;
  });
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith((async () => {
    const kept = await caches.match(key);
    if (!kept) return fresh;
    let timer;
    const late = new Promise(done => { timer = setTimeout(done, PATIENCE, kept); });
    return Promise.race([fresh.then(res => res.ok ? res : kept, () => kept), late]).finally(() => clearTimeout(timer));
  })());
});
