// Al Ghadeer Installments — Lightweight PWA Service Worker
// Enables "Install App / Add to Home Screen" without ever caching stale API data.
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const url = event.request.url || '';
  if (url.includes('supabase.co') || event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});
