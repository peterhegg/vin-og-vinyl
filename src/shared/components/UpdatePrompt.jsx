/**
 * "Ny versjon" line for the list screen (Q1-11).
 *
 * A new service worker used to take over the open app at once (skipWaiting +
 * clientsClaim) and drop the old precached files. Anything the old page loaded
 * later — the barcode decoder's worker and WebAssembly — was then gone from
 * both the cache and GitHub Pages. Now the new version waits until the user
 * taps "Oppdater" here, or until the app is closed. App.jsx registers the
 * service worker (it must, on every screen) and shows this only where nothing
 * unsaved can be lost: never in a form, a detail view or the scanner.
 */
export default function UpdatePrompt({ onUpdate, onLater }) {
  return (
    <div className="update-prompt" role="status">
      <p>Ny versjon av appen er klar.</p>
      <button type="button" className="btn btn-primary" onClick={onUpdate}>
        Oppdater
      </button>
      <button type="button" className="btn btn-ghost" onClick={onLater}>
        Senere
      </button>
    </div>
  );
}
