/* 仅在 HTTPS / localhost 下注册；局域网 http 打开时浏览器本来就不允许 SW。 */
const CACHE = 'jiuko-shell-v2';
const ASSETS = [
  '/',
  '/index.html',
  '/styles.css',
  '/manifest.webmanifest',
  '/js/app.js',
  '/js/api.js',
  '/js/native.js',
  '/js/providers.js',
  '/js/native-bridge.js',
  '/js/db.js',
  '/js/draft.js',
  '/js/mock.js',
  '/js/nav.js',
  '/js/ui.js',
  '/js/vendor/qrcode.mjs',
  '/js/pages/welcome.js',
  '/js/pages/privacy.js',
  '/js/pages/home.js',
  '/js/pages/profile.js',
  '/js/pages/wardrobe.js',
  '/js/pages/generate.js',
  '/js/pages/result.js',
  '/js/pages/history.js',
  '/js/pages/mine.js',
  '/js/pages/phone.js',
  '/icons/icon-192.png',
  '/icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS).catch(() => undefined)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  event.respondWith(
    fetch(req)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => undefined);
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match('/index.html')))
  );
});
