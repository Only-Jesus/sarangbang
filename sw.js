// 앱 파일만 저장해 오프라인에서도 열리게 한다. 기록은 여기 저장하지 않는다.
const CACHE = 'sarangbang-v16';
const FILES = ['./', 'demo.html', 'demo.json', 'styles.css', 'manifest.webmanifest', 'icons/icon-192.png', ...['app', 'views', 'model', 'vault', 'crypto', 'util', 'importer', 'memo', 'keywords', 'fmt', 'rt', 'pics', 'bible', 'files', 'config'].map((f) => `js/${f}.js`)];
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('sarangbang-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url), scope = new URL(self.registration.scope);
  const rel = u.pathname.slice(scope.pathname.length);
  if (e.request.method !== 'GET' || u.origin !== scope.origin || !(rel === '' || FILES.includes(rel) || /^bible\/\d\d\.json$/.test(rel))) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(CACHE).then((x) => x.put(rel || './', c))); } return r; }).catch(() => caches.match(rel || './', { cacheName: CACHE })));
});
