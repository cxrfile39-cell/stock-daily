/* 一律先連網取得最新內容，離線時才用上次的副本 */
const C = "stock-daily-v16";
const SHELL = ["./", "style.css", "plan.js", "swat.js", "guide.js", "app.js", "manifest.webmanifest", "icons/icon-192.png", "data/tw.json", "data/us.json", "data/pool-tw.json", "data/pool-us.json", "data/history-tw.json", "data/history-us.json", "data/swat-tw.json", "data/swat-us.json", "data/fund-tw.json", "data/fund-us.json", "data/meta.json", "data/archive/index.json"];
self.addEventListener("install", e => e.waitUntil(caches.open(C).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith("stock-daily-") && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => {
    if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(C).then(c => c.put(e.request, k))); }
    return r;
  }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
});
