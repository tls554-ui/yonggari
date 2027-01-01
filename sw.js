/* 용가리마켓 — 최소 안전 서비스 워커
 * - HTML(문서 이동)은 항상 네트워크 우선: 링크/버튼을 고쳐 배포해도 옛 캐시에 갇히지 않음. 오프라인일 때만 마지막 캐시 사용.
 * - 아이콘·매니페스트 같은 정적 파일만 가볍게 캐시(캐시 우선).
 * - 같은 출처(./ 아래)만 다룸. 쿠팡·티스토리 등 외부 링크 요청은 손대지 않고 그대로 통과.
 */
'use strict';

var CACHE = 'yonggari-v7';
var SCOPE = new URL('./', self.location.href).pathname;
var CORE = ['./', './manifest.webmanifest', './favicon.png', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) {
        return Promise.all(CORE.map(function (u) {
          return cache.add(new Request(u, { cache: 'reload' })).catch(function () {});
        }));
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (k) {
          if (k !== CACHE) return caches.delete(k);
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf(SCOPE) !== 0) return;

  var accept = req.headers.get('accept') || '';
  var isHTML = req.mode === 'navigate' || accept.indexOf('text/html') !== -1;

  if (isHTML) {
    // 네트워크 우선 — 실패(오프라인) 시에만 캐시로 폴백
    event.respondWith(
      fetch(req, { cache: 'no-store' })
        .then(function (res) {
          if (res && res.ok && res.type === 'basic') {
            var copy = res.clone();
            caches.open(CACHE).then(function (cache) { cache.put('./', copy); }).catch(function () {});
          }
          return res;
        })
        .catch(function () {
          return caches.match('./', { ignoreSearch: true }).then(function (hit) {
            return hit || caches.match(req, { ignoreSearch: true });
          });
        })
    );
    return;
  }

  // 정적 파일 — 캐시 우선, 없으면 네트워크(성공 시 캐시)
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(req, copy); }).catch(function () {});
        }
        return res;
      });
    })
  );
});
