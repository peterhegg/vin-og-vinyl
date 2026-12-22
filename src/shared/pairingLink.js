// The pairing link, <app>#koble=<key>. Imported first in main.jsx, so the key is out
// of the address before anything else reads it. It is kept in memory only, until the
// app has checked it with the Worker (PairingLinkSheet.jsx).

import { isPairingHash, keyFromHash } from "./deviceKeyFormat.js";

let pending = null; // { key } — key is null when the link was not a whole one
const listeners = new Set();

function capture() {
  const { hash, pathname, search } = window.location;
  if (!isPairingHash(hash)) return;
  window.history.replaceState(window.history.state, "", pathname + search);
  pending = { key: keyFromHash(hash) };
  for (const listener of listeners) listener();
}

capture();
// The link opened in a window where the app already runs only changes the hash.
// popstate comes first, and this listener before useNav's.
window.addEventListener("popstate", capture);
window.addEventListener("hashchange", capture);

/** Hands over the link's content once: { key }, or null when there is none. */
export function takePairingLink() {
  const link = pending;
  pending = null;
  return link;
}

export function onPairingLink(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
