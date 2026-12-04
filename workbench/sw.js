/* Blissverktyget (WinBliss²) — service worker.
   "Online med cache" (Håkan, 2026-10-28): with a network, every request goes
   to the network first so the newest version is always what you get; the
   answer is kept, and without a network the kept copy is served. CORE is
   cached up front at install, so the whole app also works offline right
   after the first visit.
   When you add a file the app needs, add it to CORE and bump VERSION — the
   new version then replaces the old cache on the next visit. */
'use strict';
const VERSION = '2026-12-04.2';
const CACHE = 'blissverktyget-' + VERSION;
const CORE = [
  'start.html', 'index.html', 'skriv.html', 'bildspel.html', 'bildspel-ny.html', 'gissa.html', 'memory.html', 'installningar.html', 'former.html', 'gravyr.html', 'almanacka.html',
  'manifest.webmanifest', 'css/wb-base.css', 'css/wb-fonts.css',
  'fonts/atkinson-hyperlegible-next-latin.woff2', 'fonts/atkinson-hyperlegible-next-latin-ext.woff2',
  'fonts/atkinson-hyperlegible-mono-latin.woff2', 'fonts/atkinson-hyperlegible-mono-latin-ext.woff2',
  'js/shared/lang.js', 'js/shared/styrning.js', 'js/shared/ikoner.js', 'js/shared/wbs.js', 'js/shared/vardagsord.js', 'js/shared/shortcuts.js', 'js/shared/switch.js', 'js/shared/pwa.js', 'js/shared/window.js', 'js/shared/speak.js', 'js/shared/hovertal.js',
  'js/shared/blisstext.js', 'js/shared/sv-morph.js', 'css/wb-blisstext.css',
  'js/shared/bliss-grammar.js', 'js/shared/bliss-skriv.js', 'js/shared/skriv-glosor.js',
  'js/data/bliss-skriv-data.js', 'js/data/bliss-synonymer.js', 'js/data/bliss-harledda.js',
  'js/engine/bliss-shapes.js', 'js/engine/bliss-engine.js', 'js/shared/motorvakt.js',
  'js/data/bliss-data.js', 'js/data/glosses.js', 'js/data/glosses-sv.js',
  'js/shared/pdf-vektor.js', 'js/shared/blissonline.js', 'js/data/blissonline-glyfer.js',
  'js/editor/app.js', 'js/editor/i18n.js', 'js/editor/ikoner.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png', 'icons/favicon.svg',
];

self.addEventListener('install', (ev) => {
  // 'no-cache' here too: a new version must not fill its cache with the old files
  // the browser still holds
  ev.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'no-cache' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', (ev) => {
  ev.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('blissverktyget-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (ev) => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  // only the app's own files (the typeface is one of them since 2026-11-08)
  if (!sameOrigin) return;
  const cacheP = caches.open(CACHE);
  const keptP = cacheP.then(c => c.match(req, { ignoreSearch: true })).catch(() => undefined);
  // the app's own files: ask the server every time (cache: 'no-cache' = a quick
  // "has it changed?" check, answered 304 when not). Without it the browser's
  // HTTP cache served a published update for up to 10 minutes — GitHub Pages
  // sends max-age=600 (Håkan, 2026-11-05). A navigation Request cannot be
  // re-made with options, so the URL is fetched instead.
  const netP = fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' });
  // the answer is kept only when the file has changed (2026-11-26): before, every
  // visit wrote all the app's files (some 4 MB) into the cache again
  ev.waitUntil(netP.then(async (res) => {
    if (!res.ok) return;
    const copy = res.clone(), kept = await keptP;
    if (!(kept && sameFile(kept, copy))) await (await cacheP).put(req, copy);
  }).catch(() => {}));
  ev.respondWith((async () => {
    const kept = await keptP;
    try {
      if (!kept) return await netP;
      // a slow network: after a few seconds the kept copy is shown; the newest
      // version is still fetched and kept, for the next visit
      const res = await Promise.race([netP, new Promise(r => setTimeout(r, SLOW_MS))]);
      return res || kept;
    } catch (err) {
      // offline: the kept copy; "?vy=skriv" and other parameters share one copy of their page
      if (kept) return kept;
      if (req.mode === 'navigate') return (await (await cacheP).match('start.html')) || Response.error();
      throw err;
    }
  })());
});
const SLOW_MS = 6000;
// the same file as the kept one: the server's version tag, else its date and size
function sameFile(a, b) {
  const h = (r, k) => r.headers.get(k);
  if (h(a, 'etag') && h(b, 'etag')) return h(a, 'etag') === h(b, 'etag');
  return !!h(a, 'last-modified') && h(a, 'last-modified') === h(b, 'last-modified') &&
    h(a, 'content-length') === h(b, 'content-length');
}
