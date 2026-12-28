// 通信できないときだけ、控え（src/ui/offline.js が作る）を返す。
// 通信できるときは必ず最新を読むので、古い版に留まらない。ここでは控えを書き換えない
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

async function saved(request) {
  const hit = await caches.match(request, { ignoreSearch: true });
  if (hit) return hit;
  return request.mode === 'navigate' ? caches.match(self.registration.scope) : undefined;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith(fetch(request).catch(async (error) => {
    const hit = await saved(request);
    if (hit) return hit;
    throw error;
  }));
});
