// 離線快取：App 外殼可離線開啟；資料由 Firestore 自己的離線快取處理
const VERSION = 'ft-v23';
const SHELL = ['./', './index.html', './app.js', './fb.js', './config.js', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    if (url.pathname.includes('/__/')) return; // 登入、設定、AI 一律走網路
    // 自己的檔案：先拿網路最新版，離線時用快取
    e.respondWith(fetch(req, { cache: 'no-cache' }).then(res => {  // 一定向伺服器確認有沒有新版，不用瀏覽器的舊快取
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then(r => r || (req.mode === 'navigate' ? caches.match('./index.html') : undefined))));
    return;
  }
  // Firebase SDK 與字型：有快取就用快取
  if (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/') ||
      url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    })));
  }
});
