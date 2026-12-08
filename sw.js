// Service Worker: يخزّن كل ملفات التطبيق لتعمل دون إنترنت.
// عند أي تعديل على الملفات: غيّر رقم VERSION ليُحدَّث التخزين لدى المستخدم.
const VERSION = 'lifehub-v1.0.4';

const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  // الخط المحلي (ضعه في مجلد fonts/). غيابه لا يعطّل التثبيت: يُخزَّن عند أول طلب ناجح.
  './fonts/IBMPlexSansArabic-Regular.woff2',
  './fonts/IBMPlexSansArabic-Medium.woff2',
  './fonts/IBMPlexSansArabic-Bold.woff2',
  './js/app.js',
  './js/db.js',
  './js/export.js',
  './js/lock.js',
  './js/models.js',
  './js/notify.js',
  './js/recurrence.js',
  './js/sheets.js',
  './js/store.js',
  './js/ui.js',
  './js/util.js',
  './js/views/common.js',
  './js/views/finance.js',
  './js/views/insights.js',
  './js/views/tasks.js',
  './js/views/today.js',
];

// تثبيت متسامح: ملف ناقص لا يُفشل تثبيت الـ SW كله (addAll يفشل كليًا عند أي 404).
// cache:'reload' يتجاوز كاش HTTP (GitHub Pages يخزّن الملفات ~10 دقائق) فلا تختلط النسخ.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((c) => Promise.allSettled(ASSETS.map((a) => c.add(new Request(a, { cache: 'reload' })))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== location.origin) return; // لا نتدخل في أي طلب خارجي
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(
      (hit) =>
        hit ||
        fetch(req)
          .then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(VERSION).then((c) => c.put(req, copy));
            }
            return res;
          })
          .catch(() => (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()))
    )
  );
});

// النقر على إشعار: افتح التطبيق أو ركّز عليه
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) if ('focus' in c) return c.focus();
      return self.clients.openWindow('./');
    })
  );
});
