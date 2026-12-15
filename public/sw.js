// Wird von scripts/build-sw.mjs erzeugt – nicht direkt bearbeiten.
const VERSION = '19797e38ee45';
const ASSETS = [
  "./",
  "./brueckenwort.json",
  "./css/style.css",
  "./fourgroups.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/icon.svg",
  "./index.html",
  "./js/app.js",
  "./js/brueckenwort.js",
  "./js/cleverrechnen.js",
  "./js/farbecho.js",
  "./js/fourgroups.js",
  "./js/kofferpacken.js",
  "./js/logic/blitz.js",
  "./js/logic/bruecke.js",
  "./js/logic/echo.js",
  "./js/logic/economy.js",
  "./js/logic/generator.js",
  "./js/logic/groups.js",
  "./js/logic/knacker.js",
  "./js/logic/koffer.js",
  "./js/logic/ladder.js",
  "./js/logic/meaning.js",
  "./js/logic/quiz.js",
  "./js/logic/rechnen.js",
  "./js/logic/salat.js",
  "./js/logic/schaetz.js",
  "./js/schaetzma.js",
  "./js/storage.js",
  "./js/tutorial.js",
  "./js/wortblitz.js",
  "./js/wortknacker.js",
  "./js/wortquiz.js",
  "./js/wortsalat.js",
  "./knacker.json",
  "./levels.json",
  "./manifest.webmanifest",
  "./quiz.json",
  "./rechnen.json",
  "./schaetzma.json",
  "./words/allowed-4.json",
  "./words/allowed-5.json",
  "./words/allowed-6.json",
  "./words/base-4.json",
  "./words/base-5.json",
  "./words/puzzle-4.json",
  "./words/puzzle-5.json",
  "./wortblitz.json",
  "./wortsalat.json"
];
const CACHE = `wortleiter-${VERSION}`;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('wortleiter-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Cache zuerst (voll offline), Netz nur als Ersatz.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(e.request).catch(() =>
        e.request.mode === 'navigate' ? caches.match('./index.html') : Response.error(),
      );
    }),
  );
});
