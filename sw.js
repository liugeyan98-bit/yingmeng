/* EnglishPro Service Worker — PWA for GitHub Pages (relative paths) */
var VERSION = "ep-pwa-20261129-5";
var CORE = [
  "./",
  "./index.html",
  "./mobile.html",
  "./data-ex.js",
  "./manifest.webmanifest",
  "./manifest-mobile.webmanifest",
  "./icon-180.png",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-splash-1125-2436.png",
  "./apple-splash-1170-2532.png",
  "./apple-splash-1179-2556.png",
  "./apple-splash-1284-2778.png",
  "./apple-splash-1290-2796.png",
  "./apple-splash-1206-2622.png",
  "./apple-splash-750-1334.png",
  "./apple-splash-828-1792.png"
];

function isMobilePath(pathname) {
  return /(^|\/)mobile\.html$/.test(pathname);
}

function isHtmlPath(url) {
  var p = url.pathname || "";
  if (/(^|\/)(index|mobile)\.html$/.test(p)) return true;
  if (url.searchParams && (url.searchParams.has("app"))) return true;
  /* project Pages root, e.g. /yingmeng/ or /yingmeng */
  if (p === "/" || /\/$/.test(p)) return true;
  return false;
}

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(VERSION).then(function (c) {
      return Promise.all(CORE.map(function (u) {
        return c.add(new Request(u, { cache: "reload" })).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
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

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== location.origin) return;

  var networkFirst = (req.mode === "navigate") || isHtmlPath(url);
  if (networkFirst) {
    e.respondWith(
      fetch(req).then(function (r) {
        if (r && r.ok && (r.type === "basic" || r.type === "cors")) {
          var cp = r.clone();
          caches.open(VERSION).then(function (c) { c.put(req, cp); });
        }
        return r;
      }).catch(function () {
        return caches.match(req).then(function (hit) {
          if (hit) return hit;
          var fallback = isMobilePath(url.pathname) ? "./mobile.html" : "./index.html";
          return caches.match(fallback).then(function (page) {
            return page || caches.match("./index.html") || caches.match("./mobile.html");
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
          var cp = r.clone();
          caches.open(VERSION).then(function (c) { c.put(req, cp); });
        }
        return r;
      }).catch(function () { return hit; });
    })
  );
});
