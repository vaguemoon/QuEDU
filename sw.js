'use strict';

var CACHE_NAME = 'lianzi-cache';
var MAGIC_E_CACHE = 'magic-e-data-v1';

/* ── 安裝：只預先快取入口頁，其餘資源等第一次存取時再快取 ── */
self.addEventListener('install', function(e) {
  e.waitUntil(
    caches.open(CACHE_NAME)
      .then(function(cache) {
        return cache.addAll([
          '/QuEDU/',
          '/QuEDU/index.html'
        ]);
      })
      .then(function() { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function(e) {
  e.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(keys.filter(function(k) { return /^magic-e-data-/.test(k) && k !== MAGIC_E_CACHE; })
        .map(function(k) { return caches.delete(k); }));
    }).then(function() { return self.clients.claim(); })
  );
});

/* ── 攔截請求：Network First ── */
self.addEventListener('fetch', function(e) {
  var url = e.request.url;

  /* 外部服務（Firebase、CDN、字型）直接走網路，不快取 */
  if (url.includes('firebase') ||
      url.includes('googleapis') ||
      url.includes('gstatic') ||
      url.includes('jsdelivr') ||
      url.includes('cdnjs') ||
      url.includes('fonts.g')) {
    return;
  }

  /* 魔法 e 配音劇場的大檔（語音辨識模型、示範音、函式庫，合計約 8MB）：Cache First，
     第二次起不用再下載。檔案內容改了就把 MAGIC_E_CACHE 的版本號加一，舊快取會被換掉 */
  if (/\/magic-e\/(data|vendor)\//.test(url)) {
    e.respondWith(
      caches.open(MAGIC_E_CACHE).then(function(cache) {
        return cache.match(e.request).then(function(hit) {
          return hit || fetch(e.request).then(function(response) {
            if (response && response.ok) cache.put(e.request, response.clone());
            return response;
          });
        });
      })
    );
    return;
  }

  e.respondWith(
    fetch(e.request)
      .then(function(response) {
        /* 有網路：存到快取後回傳最新版本 */
        if (response && response.ok) {
          var clone = response.clone();
          caches.open(CACHE_NAME).then(function(cache) {
            cache.put(e.request, clone);
          });
        }
        return response;
      })
      .catch(function() {
        /* 離線：從快取取出備份 */
        return caches.match(e.request);
      })
  );
});
