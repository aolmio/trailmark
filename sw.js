importScripts('version.js');

const SHELL_CACHE = 'trailmark-shell-' + self.APP_VERSION;
const FONT_CACHE = 'trailmark-fonts-v1';
const SHELL = [
  './',
  'index.html',
  'styles.css',
  'app.js',
  'config.js',
  'version.js',
  'manifest.webmanifest',
  'favicon.svg',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png',
  'apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      await Promise.all(
        SHELL.map(async (u) => {
          try {
            const res = await fetch(new Request(u, { cache: 'reload' }));
            if (res.ok) await cache.put(u, res);
          } catch (e) {}
        })
      );
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== SHELL_CACHE && k !== FONT_CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', (event) => {
  const type = event.data && event.data.type;
  if (type === 'SKIP_WAITING') self.skipWaiting();
});

async function clean(res) {
  if (!res.redirected) return res;
  const body = await res.blob();
  return new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers });
}

async function networkFirst(req, url) {
  const cache = await caches.open(SHELL_CACHE);
  const key = new Request(url.origin + url.pathname);
  try {
    const res = await clean(await fetch(new Request(req.url, { cache: 'no-cache', credentials: 'same-origin' })));
    if (res.ok && res.type === 'basic') cache.put(key, res.clone());
    return res;
  } catch (e) {
    const hit =
      (await cache.match(key)) ||
      (req.mode === 'navigate' ? (await cache.match('index.html')) || (await cache.match('./')) : null);
    if (hit) return hit;
    return new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
  }
}

async function staleWhileRevalidate(req) {
  const cache = await caches.open(FONT_CACHE);
  const hit = await cache.match(req);
  const net = fetch(req)
    .then((res) => {
      if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
      return res;
    })
    .catch(() => null);
  return hit || (await net) || Response.error();
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.searchParams.has('nc')) return;
  if (url.origin === self.location.origin) {
    event.respondWith(networkFirst(req, url));
    return;
  }
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(staleWhileRevalidate(req));
  }
});

self.addEventListener('notificationclick', (event) => {
  const n = event.notification;
  const d = n.data || {};
  n.close();
  if (event.action === 'snooze' && d.u && d.s) {
    event.waitUntil(
      fetch(d.u + '/push/snooze', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({ token: d.s, mins: 30 })
      }).catch(() => null)
    );
    return;
  }
  event.waitUntil(
    (async () => {
      const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      if (list.length) return list[0].focus();
      return self.clients.openWindow('./');
    })()
  );
});

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = {};
  }
  const title = data.t || 'Trailmark';
  const body = data.b || 'Time to check in on your habits.';
  const opts = {
    body,
    tag: data.tag || 'trailmark',
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    renotify: true,
    data: { u: data.u || '', s: data.s || '' }
  };
  if (data.u && data.s) opts.actions = [{ action: 'snooze', title: 'Snooze 30 min' }, { action: 'open', title: 'Open' }];
  const jobs = [self.registration.showNotification(title, opts)];
  if (typeof data.bd === 'number' && self.navigator && 'setAppBadge' in self.navigator) {
    jobs.push((data.bd > 0 ? self.navigator.setAppBadge(data.bd) : self.navigator.clearAppBadge()).catch(() => null));
  }
  event.waitUntil(Promise.all(jobs));
});
