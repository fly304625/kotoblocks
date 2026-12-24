// Offline support for the installed game. Same-origin files only; nothing is sent anywhere.
// The file list and VERSION are filled in by tools/sw-list.js.
const VERSION = '4ee5be98fb';
const FILES = ["./","index.html","pad.html","privacy.html","style.css","manifest.webmanifest","src/audio.js","src/backup.js","src/blocks.js","src/cafe.js","src/campus.js","src/cats.js","src/decor.js","src/deeds.js","src/fair.js","src/farm.js","src/festive.js","src/fireworks.js","src/friends.js","src/glooms.js","src/home.js","src/homework.js","src/i18n.js","src/life.js","src/link.js","src/main.js","src/map.js","src/metro.js","src/net.js","src/noise.js","src/outfit.js","src/pad.js","src/people.js","src/play.js","src/remote.js","src/rides.js","src/shelter.js","src/stickers.js","src/textures.js","src/treasure.js","src/tv.js","src/vehicles.js","src/wardrobe.js","src/world.js","vendor/three.module.js","vendor/three.core.js","vendor/trystero.mjs","vendor/qrcode.mjs","icons/apple-touch-180.png","icons/icon-192.png","icons/icon-512.png","icons/maskable-512.png"];
const CACHE = 'kotoblocks-' + VERSION;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('kotoblocks-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Network first, so a new version shows up as soon as there is internet; the cache is used offline.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('index.html')))
  );
});
