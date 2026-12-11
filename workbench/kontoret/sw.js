/* Kontoret moved to https://logopedhakan.github.io/kontoret/ (2026-12-11).
   This worker replaces the old one at this address: it takes over at once,
   lets go of the address and reloads open pages, which then go to the new one.
   It removes no caches: the new Kontoret, on the same site, cleans up the old
   copies (kontoret-…) itself. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  await self.registration.unregister();
  for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url);
})()));
