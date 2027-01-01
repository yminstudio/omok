/* 처음 열 때 파일을 모두 저장해 두고, 다음부터는 저장본으로 바로 연다.
   인터넷이 되면 뒤에서 새 파일을 받아 두었다가 다음에 열 때 보여 준다. */
const CACHE = "omok-v1";
const FILES = ["./", "manifest.webmanifest", "jua.woff2", "icon-192.png", "icon-512.png", "icon-maskable-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("omok-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || !url.href.startsWith(self.registration.scope)) return;
  const key = e.request.mode === "navigate" ? self.registration.scope : e.request;
  const fresh = fetch(e.request.mode === "navigate" ? key : e.request, { cache: "no-cache" })
    .then(async r => { if (r.ok && !r.redirected) await (await caches.open(CACHE)).put(key, r.clone()); return r; });
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(caches.match(key).then(hit => hit || fresh));
});
