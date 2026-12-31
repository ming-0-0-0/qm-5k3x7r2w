/* 实训室课表 · 离线缓存
   HTML 与 data.enc 走 network-first（保证更新），其余静态资源 cache-first 并在后台更新。 */
var VER = 'qa-20261231a';
var CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './xlsx.js'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(VER).then(function (c) {
      return Promise.all(CORE.map(function (u) {
        return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (ks) {
      return Promise.all(ks.map(function (k) {
        if (k !== VER) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;

  var isHTML = req.mode === 'navigate' || /\.html?$/i.test(url.pathname) || url.pathname.slice(-1) === '/';
  var isData = /data\.enc$/i.test(url.pathname);

  if (isHTML || isData) {
    e.respondWith(
      fetch(req, { cache: 'no-store' }).then(function (res) {
        if (res && res.ok) {
          var cp = res.clone();
          caches.open(VER).then(function (c) { c.put(req, cp); }).catch(function () {});
        }
        return res;
      }).catch(function () {
        return caches.match(req).then(function (hit) {
          if (hit) return hit;
          if (isHTML) return caches.match('./index.html');
          return new Response('', { status: 504, statusText: 'offline' });
        });
      })
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) {
        fetch(req).then(function (res) {
          if (res && res.ok) caches.open(VER).then(function (c) { c.put(req, res.clone()); }).catch(function () {});
        }).catch(function () {});
        return hit;
      }
      return fetch(req).then(function (res) {
        if (res && res.ok) {
          var cp = res.clone();
          caches.open(VER).then(function (c) { c.put(req, cp); }).catch(function () {});
        }
        return res;
      });
    })
  );
});
