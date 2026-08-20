/* Service worker — écrit à la main.
 *
 *  Règle cardinale : /api/* n'est JAMAIS mis en cache, jamais servi depuis le cache.
 *  Un contenu de jour qui traînerait dans un cache serait un contenu qu'on ne peut
 *  plus reverrouiller. Le reste — coquille de l'application, polices, icônes — est
 *  mis en cache pour que le calendrier s'ouvre même dans le métro.
 */

const VERSION = 'forsides-v1';
const COQUILLE = ['/', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png', '/Logo.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(COQUILLE))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cles) => Promise.all(cles.filter((c) => c !== VERSION).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Contenu et authentification : réseau uniquement, aucune interception.
  if (url.pathname.startsWith('/api/')) return;

  // Navigation : réseau d'abord, cache en secours si l'on est hors ligne.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((reponse) => {
          const copie = reponse.clone();
          caches.open(VERSION).then((cache) => cache.put(request, copie));
          return reponse;
        })
        .catch(() => caches.match(request).then((cache) => cache ?? caches.match('/'))),
    );
    return;
  }

  // Ressources statiques : on sert le cache et on rafraîchit en arrière-plan.
  event.respondWith(
    caches.match(request).then((cache) => {
      const reseau = fetch(request)
        .then((reponse) => {
          if (reponse.ok) {
            const copie = reponse.clone();
            caches.open(VERSION).then((c) => c.put(request, copie));
          }
          return reponse;
        })
        .catch(() => cache);
      return cache ?? reseau;
    }),
  );
});
