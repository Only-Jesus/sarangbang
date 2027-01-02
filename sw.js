// 앱 파일만 저장해 오프라인에서도 열리게 한다. 기록은 여기 저장하지 않는다.
// 앱 파일은 한 버전을 통째로 받아 두고 그것만 쓴다. 그래서 인터넷이 느리거나 끊겨도 바로 열리고, 새 버전과 옛 버전이 섞이지 않는다.
// 앱 파일을 고치면 CACHE 의 번호를 꼭 올린다.
const CACHE = 'sarangbang-v22', BIBLE = 'sarangbang-bible-1';
const FILES = ['./', 'demo.html', 'demo.json', 'styles.css', 'manifest.webmanifest', 'icons/icon-192.png', ...['app', 'views', 'model', 'vault', 'crypto', 'util', 'importer', 'memo', 'keywords', 'fmt', 'rt', 'pics', 'bible', 'files', 'config'].map((f) => `js/${f}.js`)];
const isBible = (rel) => /^bible\/\d\d\.json$/.test(rel);
self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(FILES.map(async (f) => {
    const r = await fetch(`${f}?${CACHE}`, { cache: 'reload' }); if (!r.ok) throw new Error(f); await c.put(f, r);
  }))));
});
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  const old = (await caches.keys()).filter((k) => k.startsWith('sarangbang-') && k !== CACHE && k !== BIBLE), keep = await caches.open(BIBLE);
  for (const k of old) {   // 받아 둔 성경은 남긴다
    const c = await caches.open(k); for (const q of await c.keys()) if (/\/bible\/\d\d\.json$/.test(new URL(q.url).pathname)) { const r = await c.match(q); if (r) await keep.put(q, r); }
    await caches.delete(k);
  }
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url), scope = new URL(self.registration.scope);
  const rel = u.pathname.slice(scope.pathname.length);
  if (e.request.method !== 'GET' || u.origin !== scope.origin || !(rel === '' || FILES.includes(rel) || isBible(rel))) return;
  const name = isBible(rel) ? BIBLE : CACHE;
  e.respondWith((async () => {
    const hit = await caches.match(rel || './', { cacheName: name }); if (hit) return hit;
    const r = await fetch(e.request); if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(name).then((x) => x.put(rel || './', c))); } return r;
  })());
});
