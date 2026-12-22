// LEGACY_TOKEN — the old shared app token, in one place so it can be deleted.
//
// It ships in the public bundle, so anyone can read it. It is accepted only while
// the Worker has no DEVICE_KEY_* secret, and sent only by a phone without a key.
//
// To remove it (a later round): delete this file, then every line that a search
// for LEGACY_TOKEN finds. docs/ARCHITECTURE.md (ADR-11) has the full list.

/** Worker: the token accepted when no device key is set, or null. */
export const legacyWorkerToken = (env) => env.CLIENT_TOKEN || null;

/** Client: the token built into the bundle, or null. */
export const legacyAppToken = () => import.meta.env?.VITE_APP_TOKEN || null;
