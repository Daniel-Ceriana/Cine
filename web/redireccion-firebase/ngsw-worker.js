// Reemplaza al service worker de la app vieja, y por eso se llama igual. Quien la tenía instalada o la visitó antes la sigue abriendo
// desde la copia guardada en su navegador, sin pasar por Firebase: este borra la copia, se da de baja y recarga la página.
self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    (async () => {
      for (const nombre of await caches.keys()) await caches.delete(nombre);
      await self.clients.claim();
      await self.registration.unregister();
      for (const pestania of await self.clients.matchAll({ type: 'window' })) pestania.navigate(pestania.url);
    })(),
  );
});
