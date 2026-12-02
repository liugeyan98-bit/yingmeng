/* EnglishPro Service Worker —— 由 build.js 生成，请勿手改 */
const VERSION = "ep-f3cd529d72";
const CORE = [
  "./", "./index.html", "./mobile.html",
  "./manifest.webmanifest", "./manifest-mobile.webmanifest",
  "./icon-180.png", "./icon-192.png", "./icon-512.png"
];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(VERSION).then(function (c) {
      return Promise.all(CORE.map(function (u) {
        return c.add(new Request(u, { cache: "reload" })).catch(function () {});
      }));
    })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== VERSION; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

/* 新版本装好后先待命，等用户点「更新」再切：避免老页面配新资源 */
self.addEventListener("message", function (e) {
  if (e.data && e.data.type === "SKIP_WAITING") self.skipWaiting();
  /* 页面首屏跑完后，让 SW 在后台把大包补进缓存（不抢首屏带宽，离线仍可用） */
  if (e.data && e.data.type === "WARM" && e.data.urls && e.data.urls.length) {
    e.waitUntil(caches.open(VERSION).then(function (c) {
      return Promise.all(e.data.urls.map(function (u) {
        return c.add(new Request(u, { cache: "reload" })).catch(function () {});
      }));
    }));
  }
});

self.addEventListener("fetch", function (e) {
  const req = e.request;
  if (req.method !== "GET") return;
  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  /* 只接管同源资源；CDN（OCR 引擎、语言包）走网络 */
  if (url.origin !== location.origin) return;

  if (req.mode === "navigate") {
    /* 按真实路径分别缓存：手机版导航不能覆盖电脑版那份离线副本 */
    const pageKey = url.pathname;
    const pageFallback = /\/mobile\.html$/.test(url.pathname) ? "./mobile.html" : "./index.html";
    /* 有缓存就先给（秒开），同时后台静默更新一份 */
    e.respondWith(
      caches.match(pageKey).then(function (hit) {
        const netUpdate = fetch(req).then(function (r) {
          const cp = r.clone();
          caches.open(VERSION).then(function (c) { c.put(pageKey, cp); });
          return r;
        }).catch(function () { return null; });
        if (hit) { e.waitUntil(netUpdate); return hit; }
        return netUpdate.then(function (r) {
          return r || caches.match(pageFallback);
        });
      }).catch(function () {
        return caches.match(req).then(function (hit) {
          return hit || caches.match(pageKey).then(function (h2) {
            return h2 || caches.match(pageFallback);
          });
        });
      })
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (r) {
        if (r && r.status === 200 && r.type === "basic") {
          const cp = r.clone();
          caches.open(VERSION).then(function (c) { c.put(req, cp); });
        }
        return r;
      }).catch(function () { return hit; });
    })
  );
});
