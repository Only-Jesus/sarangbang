// 앱 파일만 저장해 오프라인에서도 열리게 한다. 기록은 여기 저장하지 않는다.
// 앱 파일은 한 버전을 통째로 받아 두고 그것만 쓴다. 그래서 인터넷이 느리거나 끊겨도 바로 열리고, 새 버전과 옛 버전이 섞이지 않는다.
// 아래 SUMS 는 파일마다의 확인값이다. 앱 파일을 고치면 올리기 전에 꼭 python tests/stamp.py 를 돌린다.
// 받은 파일이 하나라도 확인값과 다르면(올리는 도중에 받았거나 깨진 경우) 그 버전은 쓰지 않고 쓰던 버전을 그대로 쓴다.
const SUMS = {"./": "a3f359ca68dd3731", "demo.html": "4818df5a0789c9ff", "demo.json": "ace8ca0c2ba325a3", "styles.css": "e8ffa960d66a38ce", "manifest.webmanifest": "016f7ae16d23dd91", "icons/icon-192.png": "aa59915111078c20", "js/app.js": "a5998ccc80fa6b17", "js/views.js": "704fd667290472e6", "js/model.js": "0496fea80e3746c3", "js/vault.js": "e266863dd7c866ad", "js/crypto.js": "84c6f00cad0dbe4a", "js/util.js": "b62ad5c65b6f76be", "js/importer.js": "350999f2e28c1e6c", "js/memo.js": "e4d82d6fec945125", "js/keywords.js": "ce48509def5e5f81", "js/fmt.js": "697cd5eb2ee26c0f", "js/rt.js": "90b23750ce8592ec", "js/pics.js": "72f2f656759422b5", "js/bible.js": "5e2c1b59857ed803", "js/files.js": "1a98ae3181da3524", "js/config.js": "d23402e9cd0047e4"};
const CACHE = 'sarangbang-app-56dd4c0405', BIBLE = 'sarangbang-bible-1';
const FILES = ['./', 'demo.html', 'demo.json', 'styles.css', 'manifest.webmanifest', 'icons/icon-192.png', ...['app', 'views', 'model', 'vault', 'crypto', 'util', 'importer', 'memo', 'keywords', 'fmt', 'rt', 'pics', 'bible', 'files', 'config'].map((f) => `js/${f}.js`)];
const sum = async (b) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].slice(0, 8).map((x) => x.toString(16).padStart(2, '0')).join('');
const isBible = (rel) => /^bible\/\d\d\.json$/.test(rel);
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const got = await Promise.all(FILES.map(async (f) => {
      const r = await fetch(`${f}?${CACHE}`, { cache: 'reload' }); if (!r.ok || await sum(await r.clone().arrayBuffer()) !== SUMS[f]) throw new Error(f); return [f, r];
    }));
    const c = await caches.open(CACHE); for (const [f, r] of got) await c.put(f, r);
    if ((await caches.keys()).some((k) => /^sarangbang-v\d+$/.test(k))) self.skipWaiting();   // v22 까지의 앱은 'go' 를 보내지 못한다
  })());
});
self.addEventListener('message', (e) => { if (e.data === 'go') self.skipWaiting(); });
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
