/* Kontoret — service worker (2026-12-11). Its scope is Kontoret's own folder.
   With a network, a page comes from the network, so the newest version is
   what you get; without one (or on a very slow one) the kept copy is served.
   CORE is kept at install, so the whole app works offline after the first
   visit. A page and its files come all from the network or all from the kept
   copy, never some of each.
   When you add a file the app needs, add it to CORE and raise VERSION: the new
   version then replaces the old copy at the next visit. Only Kontoret's own
   copies (kontoret-…) are ever removed. */
'use strict';
const VERSION = '2026-12-25.4';
const CACHE = 'kontoret-' + VERSION;
const CORE = [
  './', 'index.html', 'skriv.html', 'bildspel.html', 'almanacka.html', 'gravyr.html', 'kalkylator.html', 'installningar.html',
  'manifest.webmanifest', 'css/kt.css',
  'fonts/atkinson-hyperlegible-next-latin.woff2', 'fonts/atkinson-hyperlegible-next-latin-ext.woff2',
  'js/ikoner.js', 'js/kt.js', 'js/tal.js', 'js/styrning.js', 'js/flikar.js', 'js/helskarm.js', 'js/pwa.js', 'js/zip.js',
  'js/skriv-logik.js', 'js/almanacka-logik.js', 'js/gravyr-logik.js', 'js/bildspel-logik.js', 'js/pptx.js', 'js/kalkylator-logik.js', 'js/diktering.js',
  'icons/favicon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', (ev) => {
  // 'no-cache': a new version must not fill its copy with old files the browser still holds
  ev.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'no-cache' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', (ev) => {
  ev.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('kontoret-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const SLOW_MS = 6000;
const modeOf = new Map();                       // page (client id) -> 'net' | 'kept'
function remember(id, mode) {
  if (!id) return;
  modeOf.set(id, mode);
  if (modeOf.size > 60) modeOf.delete(modeOf.keys().next().value);
}
self.addEventListener('fetch', (ev) => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // only Kontoret's own files
  if (url.origin !== self.location.origin || !url.pathname.startsWith(new URL('./', self.location).pathname)) return;
  ev.respondWith(answer(ev, req));
});
async function answer(ev, req) {
  const cache = await caches.open(CACHE);
  const kept = await cache.match(req, { ignoreSearch: true }).catch(() => undefined);
  // ask the server every time ('no-cache' = a quick "has it changed?"); GitHub Pages
  // would otherwise let the browser keep an old file for ten minutes
  const fromNet = () => fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' });
  const keepNew = (res) => { if (res && res.ok && !kept) ev.waitUntil(cache.put(req, res.clone()).catch(() => {})); return res; };
  if (req.mode === 'navigate') {
    const page = ev.resultingClientId || '';
    try {
      const net = fromNet();
      const res = kept ? await Promise.race([net, new Promise(r => setTimeout(r, SLOW_MS))]) : await net;
      if (res) { remember(page, 'net'); return keepNew(res); }
      net.catch(() => {});
      remember(page, 'kept');
      return kept;
    } catch (err) {
      remember(page, 'kept');
      return kept || (await cache.match('index.html')) || Response.error();
    }
  }
  if (modeOf.get(ev.clientId) === 'kept' && kept) return kept;
  try {
    return keepNew(await fromNet());
  } catch (err) {
    if (kept) return kept;
    throw err;
  }
}
