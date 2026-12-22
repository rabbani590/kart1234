// Pakkinti Basket offline cache, for weak village networks.
// - App code, fonts and icons (/_next/static, /icons): served from the phone after the first visit.
// - Pages: always tried online first; if the network is down or too slow (6 s),
//   the last copy saved on the phone is shown instead.
const VERSION = "kart-v2";
const STATIC = `${VERSION}-static`;
const PAGES = `${VERSION}-pages`;
const MAX_PAGES = 40;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(PAGES).then((c) => c.add("/")).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function trim(cache) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - MAX_PAGES; i++) await cache.delete(keys[i]);
}

async function cacheFirst(req) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) (await caches.open(STATIC)).put(req, res.clone());
  return res;
}

async function networkFirst(req) {
  const cache = await caches.open(PAGES);
  // Saved for next time even when the cached copy was shown because it came late.
  const live = fetch(req).then((res) => {
    if (res.ok) cache.put(req, res.clone()).then(() => trim(cache));
    return res;
  });
  live.catch(() => {});
  try {
    return await Promise.race([live, new Promise((_, reject) => setTimeout(() => reject(new Error("slow")), 6000))]);
  } catch (err) {
    const hit = (await cache.match(req, { ignoreSearch: false })) || (await cache.match(req, { ignoreSearch: true }));
    if (hit) return hit;
    // Slow but not offline: keep waiting for the real page.
    if (err && err.message === "slow") return live;
    return (await cache.match("/")) || Response.error();
  }
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    e.respondWith(cacheFirst(req));
  } else if (req.mode === "navigate") {
    e.respondWith(networkFirst(req));
  }
});
