// Service Worker: يخزّن كل ملفات التطبيق لتعمل دون إنترنت.
// عند أي تعديل على الملفات: غيّر رقم VERSION ليُحدَّث التخزين لدى المستخدم.
const VERSION = 'lifehub-v1.0.3';
// الخط في كاش مستقل يبقى بين الإصدارات (لا يُحذف عند تحديث VERSION)
const FONT_CACHE = 'lifehub-fonts-v1';
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap';

const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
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
  './js/views/ideas.js',
  './js/views/insights.js',
  './js/views/today.js',
];

// تثبيت متسامح: ملف ناقص لا يُفشل تثبيت الـ SW كله (addAll يفشل كليًا عند أي 404).
// cache:'reload' يتجاوز كاش HTTP (GitHub Pages يخزّن الملفات ~10 دقائق) فلا تختلط النسخ.
// يحفظ CSS الخط وملفات woff2 (العربية واللاتينية) أثناء التثبيت إن كان الإنترنت متاحًا؛ الفشل صامت
async function precacheFonts() {
  try {
    const cache = await caches.open(FONT_CACHE);
    const res = await fetch(FONT_CSS);
    if (!res.ok) return;
    const css = await res.clone().text();
    await cache.put(FONT_CSS, res);
    const re = /\/\*\s*(?:arabic|latin)\s*\*\/\s*@font-face\s*\{[^}]*?url\((https:[^)]+)\)/g;
    const urls = [...css.matchAll(re)].map((m) => m[1]);
    await Promise.allSettled(
      urls.map(async (u) => {
        if (await cache.match(u)) return;
        const r = await fetch(u);
        if (r.ok) await cache.put(u, r);
      })
    );
  } catch {
    /* لا إنترنت: يُخزَّن الخط عند أول طلب ناجح لاحقًا */
  }
}

async function fontRequest(req) {
  const cache = await caches.open(FONT_CACHE);
  const hit = await cache.match(req, { ignoreVary: true });
  if (hit) return hit;
  try {
    const res = await fetch(req);
    if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
    return res;
  } catch {
    return Response.error();
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((c) => Promise.allSettled(ASSETS.map((a) => c.add(new Request(a, { cache: 'reload' })))))
      .then(() => precacheFonts())
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== FONT_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (FONT_HOSTS.includes(url.hostname)) {
    event.respondWith(fontRequest(req));
    return;
  }
  if (url.origin !== location.origin) return;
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
