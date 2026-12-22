// The Worker's gate: one personal key per phone, as secrets DEVICE_KEY_<NAME>.
// Runs in the Worker only. Never log anything from here.

import { DEVICE_KEY_PATTERN } from "./deviceKeyFormat.js";
import { legacyWorkerToken } from "./legacyToken.js"; // LEGACY_TOKEN

const PREFIX = "DEVICE_KEY_";

const digest = (text) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));

/**
 * Compares digests, so every comparison is over 32 bytes whatever was sent, and
 * goes through all the keys, so the time taken does not say which one was close.
 */
async function matchesAny(sent, keys) {
  const sentDigest = await digest(sent);
  let found = false;
  for (const key of keys) {
    const same = crypto.subtle.timingSafeEqual(sentDigest, await digest(key));
    found = same || found;
  }
  return found;
}

/**
 * Who is calling: "device" (a personal key), "legacy" (the old shared token) or
 * null (nobody we know). As soon as one DEVICE_KEY_* exists only those are good,
 * also when it is malformed: a botched key must close the door, not leave the
 * public token working.
 */
export async function identifyCaller(request, env) {
  const sent = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const names = Object.keys(env).filter((name) => name.startsWith(PREFIX));
  if (names.length) {
    const keys = names.map((name) => String(env[name]).trim()).filter((key) => DEVICE_KEY_PATTERN.test(key));
    return (await matchesAny(sent, keys)) ? "device" : null;
  }
  const legacy = legacyWorkerToken(env); // LEGACY_TOKEN
  if (legacy && (await matchesAny(sent, [legacy]))) return "legacy"; // LEGACY_TOKEN
  return null;
}
