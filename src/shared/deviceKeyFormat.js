// What a device key looks like, and the pairing link that carries it. Pure, so the
// Worker, the app and scripts/koble-telefon.mjs share it.

/** 32 random bytes as base64url. */
export const DEVICE_KEY_PATTERN = /^[A-Za-z0-9_-]{43}$/;

const HASH_PREFIX = "#koble=";

/** The link in the QR code. The key sits in the hash, which is never sent to a server. */
export const pairingLink = (appUrl, key) => `${appUrl}${HASH_PREFIX}${key}`;

export const isPairingHash = (hash) => typeof hash === "string" && hash.startsWith(HASH_PREFIX);

/** The key in a location hash, or null when it is not exactly one key. */
export function keyFromHash(hash) {
  if (!isPairingHash(hash)) return null;
  const key = hash.slice(HASH_PREFIX.length);
  return DEVICE_KEY_PATTERN.test(key) ? key : null;
}

/** The key in a scanned or pasted text: the pairing link, or the key alone. */
export function keyFromText(text) {
  const t = String(text ?? "").trim();
  if (DEVICE_KEY_PATTERN.test(t)) return t;
  const at = t.indexOf("#");
  return /^https?:\/\//i.test(t) && at !== -1 ? keyFromHash(t.slice(at)) : null;
}
