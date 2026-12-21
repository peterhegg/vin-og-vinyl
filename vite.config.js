import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

/**
 * index.html's CSP writes the proxy origin into connect-src as %VITE_PROXY_URL%.
 * Vite leaves the placeholder untouched when the variable is missing, and an
 * unrecognised source expression is simply dropped — so a build without it ships
 * a bundle where connect-src is 'self' and every proxy call is blocked, with no
 * error anywhere but the browser console. Fail the build instead.
 *
 * Only on `build`: `vite preview` also runs in production mode but produces
 * nothing — it just serves whatever dist/ already holds.
 */
function requireProxyUrl(mode, command) {
  const { VITE_PROXY_URL } = loadEnv(mode, process.cwd(), "VITE_");
  if (command === "build" && mode === "production" && !VITE_PROXY_URL) {
    throw new Error(
      "VITE_PROXY_URL is not set. The production CSP needs it in connect-src — " +
        "set it in .env or as a build secret before building."
    );
  }
}

/**
 * `npm run dev` without VITE_PROXY_URL left the bare placeholder in the CSP, and
 * the console flagged it as an invalid source on every load (Q2-14). The dev
 * server drops it instead; a production build still stops (requireProxyUrl).
 */
const devProxyPlaceholder = {
  name: "dev-proxy-placeholder",
  apply: "serve",
  transformIndexHtml: {
    order: "post",
    handler: (html) => html.replace(" %VITE_PROXY_URL%", ""),
  },
};

/**
 * The path the app is served under. GitHub Pages puts it at /vin-og-vinyl/; its
 * own origin (Cloudflare Pages, task U) serves it at the root, built with
 * APP_BASE=/. The manifest's start_url and scope and the service worker follow.
 */
function appBase(raw = "/vin-og-vinyl/") {
  const trimmed = String(raw).trim().replace(/^\/+|\/+$/g, "");
  return trimmed ? `/${trimmed}/` : "/";
}

export default defineConfig(({ mode, command }) => {
  requireProxyUrl(mode, command);
  const base = appBase(process.env.APP_BASE);
  return {
    base,
    // The barcode decoder runs in a module worker (see src/shared/barcode/).
    worker: { format: "es" },
    plugins: [
      react(),
      devProxyPlaceholder,
      VitePWA({
        // A new version waits for the user's "Oppdater" (UpdatePrompt.jsx), so an
        // open page never loses files it still needs (Q1-11). The app registers
        // the service worker itself through virtual:pwa-register/react.
        registerType: "prompt",
        injectRegister: false,
        strategies: "injectManifest",
        srcDir: "src",
        filename: "sw.js",
        // Precache the barcode decoder's WebAssembly too, so scanning works offline.
        injectManifest: {
          globPatterns: ["**/*.{js,css,html,wasm}"],
          maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        },
        manifest: {
          name: "Vin og vinyl",
          short_name: "Vin og vinyl",
          description: "Vinsamling og vinylsamling på ett sted",
          theme_color: "#faf8f5",
          background_color: "#faf8f5",
          display: "standalone",
          orientation: "portrait",
          start_url: base,
          scope: base,
          icons: [
            { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
            { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
            { src: "icons/icon-512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" }
          ]
        }
      })
    ]
  };
});
