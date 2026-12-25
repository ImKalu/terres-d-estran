// Fait fonctionner le jeu hors connexion. VERSION change à chaque assemblage.
const VERSION = 'VERSION_DU_JEU';
const CACHE = `estran-${VERSION}`;
const ESSENTIEL = ['./', 'manifest.webmanifest', 'icone-180.png', 'icone-192.png', 'icone-512.png'];

self.addEventListener('install', (ev) => {
  ev.waitUntil(caches.open(CACHE).then((c) => c.addAll(ESSENTIEL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (ev) => {
  ev.waitUntil(caches.keys()
    .then((noms) => Promise.all(noms.filter((n) => n.startsWith('estran-') && n !== CACHE).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

const garder = async (requete, reponse) => {
  if (reponse.ok && reponse.status === 200) await (await caches.open(CACHE)).put(requete, reponse.clone());
  return reponse;
};
// La page : la version en ligne si elle répond vite, sinon celle gardée sur le téléphone.
async function page() {
  const gardee = await caches.match('./');
  const enLigne = fetch('./', { cache: 'no-cache' }).then((r) => garder('./', r));
  if (!gardee) return enLigne;
  const valable = enLigne.then((r) => (r.ok ? r : gardee)).catch(() => gardee); // site en panne ou absent : la copie suffit
  const attente = new Promise((r) => { setTimeout(() => r(gardee), 2500); });
  return Promise.race([valable, attente]);
}

self.addEventListener('fetch', (ev) => {
  const url = new URL(ev.request.url);
  if (ev.request.method !== 'GET' || url.origin !== location.origin) return;
  if (ev.request.mode === 'navigate') { ev.respondWith(page()); return; }
  // La musique est rangée par la page elle-même (voir sons.js).
  if (url.pathname.endsWith('.m4a')) { ev.respondWith(caches.match(ev.request).then((r) => r || fetch(ev.request))); return; }
  // Le reste (icônes) ne change qu'avec la version : gardé une fois pour toutes.
  ev.respondWith(caches.match(ev.request).then((r) => r || fetch(ev.request).then((n) => garder(ev.request, n))));
});
