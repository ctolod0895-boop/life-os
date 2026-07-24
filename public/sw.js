const CACHE_NAME = "lifeos-v1";
const STATIC_ASSETS = [
  "/",
  "/today",
  "/habits",
  "/lift",
  "/metrics",
  "/tasks",
  "/calendar",
  "/journal",
  "/work",
  "/settings",
  "/manifest.json",
];

// Install: cache static assets
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch(() => {
        // Ignore cache failures on install
      });
    })
  );
  self.skipWaiting();
});

// Activate: clean old caches
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

// Fetch: network first, fallback to cache
self.addEventListener("fetch", (event) => {
  const { request } = event;

  // Skip non-GET and API/Supabase requests
  if (
    request.method !== "GET" ||
    request.url.includes("/api/") ||
    request.url.includes("supabase.co")
  ) {
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        // Cache successful responses
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return response;
      })
      .catch(() => {
        // Offline fallback
        return caches.match(request).then((cached) => {
          if (cached) return cached;
          // Return cached root for navigation requests
          if (request.mode === "navigate") {
            return caches.match("/today");
          }
        });
      })
  );
});
