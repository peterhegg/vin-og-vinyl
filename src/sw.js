import { precacheAndRoute, cleanupOutdatedCaches, createHandlerBoundToURL } from "workbox-precaching";
import { registerRoute, NavigationRoute } from "workbox-routing";

// A new version waits until the user taps "Oppdater" (UpdatePrompt posts
// SKIP_WAITING) or every window is closed. Taking over an open page at once
// would delete the old precached files it may still ask for — the barcode
// decoder's worker and WebAssembly are loaded only when the scanner opens (Q1-11).
self.addEventListener("message", (e) => {
  if (e.data?.type === "SKIP_WAITING") self.skipWaiting();
});
// The very first install still takes control, so the first visit works offline.
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

// SPA fallback — serve the app shell for navigations, keep asset/API requests off it.
// Resolved against the worker's own scope, so the same build works under
// /vin-og-vinyl/ on GitHub Pages and at the root of its own origin (task U).
const handler = createHandlerBoundToURL(new URL("index.html", self.registration.scope).href);
const navigationRoute = new NavigationRoute(handler, {
  denylist: [/^\/__/, /\/[^/?]+\.[^/]+$/],
});
registerRoute(navigationRoute);

// Google Fonts (Q2-02): the typefaces live on Google's servers, which the
// precache cannot hold. Keep a copy here so the app keeps its look offline,
// and so a cold start offline does not wait on a request that cannot finish.
// The stylesheet is served from the copy and refreshed behind it; the font
// files have versioned URLs and never change.
const FONT_CACHE = "google-fonts-v1";
const FONT_CSS_HOST = "fonts.googleapis.com";
const FONT_FILE_HOST = "fonts.gstatic.com";

async function fromFontCache(event) {
  const cache = await caches.open(FONT_CACHE);
  const hit = await cache.match(event.request);
  const isFile = new URL(event.request.url).hostname === FONT_FILE_HOST;
  if (hit && isFile) return hit;
  const fresh = fetch(event.request).then(async (res) => {
    if (res.ok) await cache.put(event.request, res.clone());
    return res;
  });
  if (!hit) return fresh;
  event.waitUntil(fresh.catch(() => {}));
  return hit;
}

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const { hostname } = new URL(event.request.url);
  if (hostname !== FONT_CSS_HOST && hostname !== FONT_FILE_HOST) return;
  event.respondWith(fromFontCache(event));
});
