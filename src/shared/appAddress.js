// Where the app lives, and where it is moving to (Q1-02, task U).
//
// The app started on peterhegg.github.io/vin-og-vinyl/, an origin it shares with
// the owner's other apps: one "clear site data" there wipes the collection too.
// Its own origin is a Cloudflare Pages project. A browser keeps storage per
// origin, so nothing follows along by itself: the old address shows a notice
// with a backup button, and the new address reads that file through the normal
// import. The old address keeps working until the owner has moved.
//
// VITE_MOVED_TO is set only on the old address's build, and only once the new
// one is live (a repository variable, see docs/analysis/U-egen-adresse.md).

/** The origin this app shares with the owner's other apps. */
export const SHARED_ORIGIN = "https://peterhegg.github.io";

/**
 * The address the app has moved to, as an absolute URL, or null when there is
 * nothing to point at: no value, not a URL, not https (localhost aside, for
 * testing), or the address this page is already on.
 */
export function movedTarget(raw, currentOrigin) {
  if (typeof raw !== "string" || !raw.trim()) return null;
  let url;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (url.protocol !== "https:" && !(local && url.protocol === "http:")) return null;
  if (url.username || url.password) return null;
  if (url.origin === currentOrigin) return null;
  return url.href;
}

/** The host name alone, for display: "vin-og-vinyl.pages.dev". */
export const displayHost = (href) => new URL(href).host;

const currentOrigin = () => (typeof location === "undefined" ? "" : location.origin);

/** Where to send the owner, or null on the new address and on builds without one. */
export const MOVED_TO = movedTarget(import.meta.env?.VITE_MOVED_TO, currentOrigin());

/** True on the shared origin, where clearing site data takes the other apps along. */
export const onSharedOrigin = () => currentOrigin() === SHARED_ORIGIN;
