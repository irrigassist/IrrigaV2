/* Irriga service worker. Bump VERSION on every release so phones pick up new files. */
var VERSION = 'irriga-v9';
var SHELL = [
  './', './index.html', './manifest.webmanifest',
  './css/base.css', './css/theme.css', './css/print.css',
  './js/config/firebase-config.js', './js/services/auth-service.js', './js/features/account/account-panel.js', './js/core/ids.js', './js/core/policy.js', './js/data/local-store.js', './js/data/repositories.js', './js/data/migrations.js', './js/data/memory-store.js', './js/data/persistence.js', './js/data/migrate.js', './js/data/idb-store.js', './js/boot.js', './js/features/reports/calc.js',
  './js/app.js', './js/pwa.js',
  './assets/icons/icon-192.png', './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-512.png', './assets/icons/apple-touch-icon.png'
];
// Third-party files the app needs (cached at runtime after the first online visit).
var EXTERNAL = ['cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com', 'www.gstatic.com'];   // www.gstatic.com serves the Firebase SDK files

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(SHELL); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('message', function (e) {
  if (e.data === 'skipWaiting') self.skipWaiting();
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  var same = url.origin === self.location.origin;
  if (!same && EXTERNAL.indexOf(url.hostname) === -1) return; // never touch other hosts (e.g. future Firebase calls)

  if (req.mode === 'navigate') {
    // open the app from cache first so it starts offline, refresh in background
    e.respondWith(
      caches.match('./index.html').then(function (hit) {
        var net = fetch(req).then(function (res) {
          if (res && res.ok) { var cp = res.clone(); caches.open(VERSION).then(function (c) { c.put('./index.html', cp); }); }
          return res;
        }).catch(function () { return hit; });
        return hit || net;
      })
    );
    return;
  }

  // everything else: cache first, fill from network, keep a copy
  e.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && (res.ok || res.type === 'opaque')) {
          var cp = res.clone();
          caches.open(VERSION).then(function (c) { c.put(req, cp); });
        }
        return res;
      });
    })
  );
});
