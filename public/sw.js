// Only a static offline notice is cached. Never cache pages, API responses,
// documents or other user-specific content on a shared device.
const CACHE_NAME = "btcsante-plus-shell-v2";
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.add(OFFLINE_URL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    // Remove our old shell caches, including v1 which could contain the home page.
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith("btcsante-plus-shell-") && key !== CACHE_NAME).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || request.mode !== "navigate" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  event.respondWith(fetch(request).catch(async () => {
    const cache = await caches.open(CACHE_NAME);
    return (await cache.match(OFFLINE_URL)) || Response.error();
  }));
});

self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data?.json() || {}; } catch { /* keep a generic notification */ }
  const title = typeof data.title === "string" ? data.title.slice(0, 100) : "BTCsanté+";
  const body = typeof data.body === "string" ? data.body.slice(0, 300) : "Une notification est disponible.";
  event.waitUntil(self.registration.showNotification(title, {
    body,
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    data: { url: data.public === true ? "/" : "/espace" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  // Destinations are selected locally, never supplied as arbitrary push URLs.
  const path = event.notification.data?.url === "/" ? "/" : "/espace";
  const destination = new URL(path, self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (clients) => {
    const client = clients.find((item) => item.url === destination);
    if (client) return client.focus();
    return self.clients.openWindow(destination);
  }));
});
