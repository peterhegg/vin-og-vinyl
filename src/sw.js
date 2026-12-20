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

// SPA fallback — serve the app shell for navigations, keep asset/API requests off it
const handler = createHandlerBoundToURL("/vin-og-vinyl/index.html");
const navigationRoute = new NavigationRoute(handler, {
  denylist: [/^\/__/, /\/[^/?]+\.[^/]+$/],
});
registerRoute(navigationRoute);
