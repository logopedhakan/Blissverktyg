/* Kontoret moved to https://johbom.github.io/kontoret/ (2026-12-15).
   This worker replaces the old one at this address: it takes over at once,
   removes the old app's copies (kontoret-…), lets go of the address and
   reloads open pages, which then go to the new one. The new Kontoret is on
   another site, so nothing else here cleans these copies up. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('kontoret-')) await caches.delete(k);
  await self.registration.unregister();
  for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url);
})()));
