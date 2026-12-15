/* 서비스 워커 — 앱 껍데기 캐시 + HTML은 네트워크 우선(항상 최신) */
const CACHE = 'aptiv-shell-v2';
const SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icons/dispatch-192.png',
  './icons/dispatch-512.png',
  './icons/dispatch-apple-180.png',
  './icons/dispatch-32.png',
  './icons/dispatch-banner.png',
  './icons/dispatch-emblem.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => Promise.all(
      SHELL.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => {}))
    )).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  /* 다른 출처(Supabase·CDN·폰트)는 건드리지 않는다 — 실시간 동기화에 영향 없음 */
  if (url.origin !== self.location.origin) return;

  /* 페이지 이동은 네트워크 우선: 새로 배포한 index.html이 바로 반영됨 */
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put('./index.html', copy)).catch(() => {});
        return res;
      }).catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html')))
    );
    return;
  }

  /* 아이콘·매니페스트 등 정적 자원은 캐시 우선 */
  if (/\/icons\/|manifest\.json$/.test(url.pathname)) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        return res;
      }).catch(() => hit))
    );
  }
});
