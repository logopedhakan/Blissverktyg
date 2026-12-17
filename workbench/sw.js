/* Blissverktyget (WinBliss²) — service worker.
   "Online med cache" (Håkan, 2026-10-28): with a network, a page comes from the
   network so the newest version is always what you get; without one (or on a
   very slow one) the kept copy is served. CORE is cached up front at install,
   so the whole app also works offline right after the first visit, and a page
   never mixes the two (see "One page, one source" below).
   When you add a file the app needs, add it to CORE and bump VERSION — the
   new version then replaces the old cache on the next visit. */
'use strict';
const VERSION = '2026-12-17.11';
const CACHE = 'blissverktyget-' + VERSION;
const CORE = [
  'start.html', 'index.html', 'skriv.html', 'bildspel.html', 'bildspel-ny.html', 'gissa.html', 'memory.html', 'svara.html', 'installningar.html', 'former.html', 'gravyr.html', 'almanacka.html',
  'manifest.webmanifest', 'css/wb-base.css', 'css/wb-fonts.css',
  'fonts/atkinson-hyperlegible-next-latin.woff2', 'fonts/atkinson-hyperlegible-next-latin-ext.woff2',
  'fonts/atkinson-hyperlegible-mono-latin.woff2', 'fonts/atkinson-hyperlegible-mono-latin-ext.woff2',
  'js/shared/lang.js', 'js/shared/styrning.js', 'js/shared/ikoner.js', 'js/shared/wbs.js', 'js/shared/vardagsord.js', 'js/shared/shortcuts.js', 'js/shared/switch.js', 'js/shared/flikar.js', 'js/shared/pwa.js', 'js/shared/window.js', 'js/shared/speak.js', 'js/shared/hovertal.js',
  'js/shared/blisstext.js', 'js/shared/sv-morph.js', 'css/wb-blisstext.css',
  'js/shared/bliss-grammar.js', 'js/shared/bliss-skriv.js', 'js/shared/skriv-glosor.js',
  'js/data/bliss-skriv-data.js', 'js/data/bliss-synonymer.js', 'js/data/bliss-harledda.js',
  'js/engine/bliss-shapes.js', 'js/engine/bliss-engine.js', 'js/shared/motorvakt.js',
  'js/data/bliss-data.js', 'js/data/glosses.js', 'js/data/glosses-sv.js',
  'js/shared/pdf-vektor.js', 'js/shared/blissonline.js', 'js/data/blissonline-glyfer.js',
  'js/editor/app.js', 'js/editor/i18n.js', 'js/editor/ikoner.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png', 'icons/favicon.svg', 'img/arvsfonden-positiv.png', 'img/arvsfonden-negativ.png',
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

/* One page, one source (2026-12-09). A page and all its files come either from the
   network or all from the kept copy — never some of each. Before, each file chose by
   itself (the network, or the kept copy after a few slow seconds), and the kept copy
   was patched file by file with newer ones: right after an update, on a slow net, a
   page could get a new page with old scripts (or the other way) and not load fully.
   · The page itself (a navigation) asks the network; if it has not answered in
     SLOW_MS and a copy is kept, the kept copy is used. The choice is remembered for
     that page, by its client id.
   · A file of a page from the network asks the network and waits (no timer), and
     falls back to the kept copy only when there is no network at all.
   · A file of a page from the kept copy comes from the kept copy.
   · The kept copy is the installed version as a whole (CORE, fetched at install).
     A new version installs a new copy, all at once; only files that are not in it
     yet are added as they are fetched. */
const SLOW_MS = 6000;
const modeOf = new Map();                     // page (client id) -> 'net' | 'kept'
function remember(id, mode) {
  if (!id) return;
  modeOf.set(id, mode);
  if (modeOf.size > 60) modeOf.delete(modeOf.keys().next().value);   // the oldest first
}
self.addEventListener('fetch', (ev) => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // only the app's own files (the typeface is one of them since 2026-11-08)
  if (url.origin !== self.location.origin) return;
  ev.respondWith(answer(ev, req));
});
async function answer(ev, req) {
  const cache = await caches.open(CACHE);
  // "?vy=skriv" and other parameters share one copy of their page
  const kept = await cache.match(req, { ignoreSearch: true }).catch(() => undefined);
  // the app's own files: ask the server every time (cache: 'no-cache' = a quick
  // "has it changed?" check, answered 304 when not). Without it the browser's
  // HTTP cache served a published update for up to 10 minutes — GitHub Pages
  // sends max-age=600 (Håkan, 2026-11-05). A navigation Request cannot be
  // re-made with options, so the URL is fetched instead.
  const fromNet = () => fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' });
  // a file the kept copy does not have yet is added; what it has stays the installed version
  const keepNew = (res) => { if (res && res.ok && !kept) ev.waitUntil(cache.put(req, res.clone()).catch(() => {})); return res; };

  if (req.mode === 'navigate') {
    const page = ev.resultingClientId || '';
    try {
      const net = fromNet();
      const res = kept ? await Promise.race([net, new Promise(r => setTimeout(r, SLOW_MS))]) : await net;
      if (res) { remember(page, 'net'); return keepNew(res); }
      // a slow network: the kept copy now, and the page's files from it too
      net.catch(() => {});
      remember(page, 'kept');
      return kept;
    } catch (err) {
      // offline: the kept copy, or the start page
      remember(page, 'kept');
      return kept || (await cache.match('start.html')) || Response.error();
    }
  }
  // a file of a page: from where its page came
  if (modeOf.get(ev.clientId) === 'kept' && kept) return kept;
  try {
    return keepNew(await fromNet());
  } catch (err) {
    if (kept) return kept;                    // no network at all
    throw err;
  }
}
