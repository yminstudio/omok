/* 게임 화면(index.html)은 인터넷이 되면 늘 새것을 먼저 받고, 2.5초 안에 안 오거나 인터넷이 없으면 저장본으로 연다.
   글꼴·아이콘 같은 나머지 파일은 저장본으로 바로 열고 뒤에서 새로 받아 둔다. */
const CACHE = "omok-v2", WAIT = 2500;
const FILES = ["./", "manifest.webmanifest", "jua.woff2", "icon-192.png", "icon-512.png", "icon-maskable-512.png"];
const PAGE = self.registration.scope;

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    const old = (await caches.keys()).filter(k => k.startsWith("omok-") && k !== CACHE);
    await Promise.all(old.map(k => caches.delete(k)));
    await self.clients.claim();
    // 첫 버전(omok-v1)은 스스로 새로 고칠 줄 몰라서, 그때만 여기서 한 번 다시 열어 준다. 두던 판은 기기에 저장돼 있다.
    if (old.includes("omok-v1")) for (const c of await self.clients.matchAll({ type: "window" })) c.navigate(c.url).catch(() => {});
  })());
});

const version = html => { const m = /name="omok-version" content="(\d+)"/.exec(html); return m ? +m[1] : 0; };
const keep = async (key, r) => { try { await (await caches.open(CACHE)).put(key, r); } catch (e) {} };   // 저장 공간이 없어도 게임은 열린다

// 진짜 게임 화면일 때만 쓰고(와이파이 로그인 화면 등 제외), 저장본보다 옛 버전이 오면 저장본을 지킨다
async function freshPage() {
  const r = await fetch(PAGE, { cache: "no-cache" }), v = r.ok && !r.redirected ? version(await r.clone().text()) : 0;
  if (!v) throw new Error("not the game");
  const saved = await caches.match(PAGE);
  if (saved && version(await saved.clone().text()) > v) return saved;
  await keep(PAGE, r.clone());
  return r;
}
async function page(fresh) {
  const saved = await caches.match(PAGE);
  if (!saved) return fresh;
  return Promise.race([fresh.catch(() => saved), new Promise(ok => setTimeout(ok, WAIT, saved))]);
}
async function freshFile(req) {
  const r = await fetch(req, { cache: "no-cache" });
  if (r.ok && !r.redirected) await keep(req, r.clone());
  return r;
}
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url); url.search = url.hash = "";
  if (e.request.method !== "GET" || !url.href.startsWith(PAGE)) return;
  const isPage = e.request.mode === "navigate" || url.href === PAGE || url.href === PAGE + "index.html";
  const fresh = isPage ? freshPage() : freshFile(e.request);
  e.waitUntil(fresh.catch(() => {}));
  // 게임이 스스로 새 버전을 확인하는 요청(화면 이동이 아닌 것)에는 저장본이 아니라 늘 인터넷의 것을 준다
  e.respondWith(!isPage ? caches.match(e.request).then(hit => hit || fresh) : e.request.mode === "navigate" ? page(fresh) : fresh);
});
