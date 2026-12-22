// Every call to the Cloudflare Worker proxy goes through here. The Vinmonopolet key
// and the Worker's Discogs token stay in the Worker. (A user may also save their own
// Discogs token on the phone; that one only ever goes to api.discogs.com — see
// vinyl/discogsDirect.js.)

import { PROXY_URL } from "../constants.js";
import { getDeviceKey } from "./deviceKey.js";
import { legacyAppToken } from "./legacyToken.js"; // LEGACY_TOKEN

/** Images larger than this are refused; the proxy enforces the same ceiling. */
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** Whether this build has a Worker. A phone without a key still gets a clear error from it. */
export const proxyConfigured = () => Boolean(PROXY_URL);

/** What the Worker answers without a good device key, and what we answer without any. */
const KEY_REQUIRED = "device_key_required";

const credential = () =>
  getDeviceKey() ??
  legacyAppToken() ?? // LEGACY_TOKEN
  null;

// A refused key is not sent again for a while: every try would be refused too, and
// they count against the Worker's limit for rejected calls.
const REFUSED_MS = 60_000;
let refused = { token: null, until: 0 };
const recentlyRefused = (token) => token === refused.token && Date.now() < refused.until;

function proxyError(code, reason) {
  const err = new Error(reason ? `proxy_${code}_${reason}` : `proxy_${code}`);
  err.code = code;
  // The proxy's own error string ("discogs_not_configured", "upstream_rate_limited", …).
  err.reason = reason ?? null;
  return err;
}

function buildUrl(path, params) {
  const base = PROXY_URL.endsWith("/") ? PROXY_URL : PROXY_URL + "/";
  const url = new URL(path.replace(/^\//, ""), base);
  for (const [k, v] of Object.entries(params || {})) {
    if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, v);
  }
  return url;
}

async function request(path, params, signal, accept, body) {
  if (!proxyConfigured()) throw proxyError("not_configured");
  const token = credential();
  if (!token || recentlyRefused(token)) throw proxyError(401, KEY_REQUIRED);
  let res;
  try {
    const headers = { Authorization: `Bearer ${token}`, Accept: accept };
    if (body) headers["Content-Type"] = "application/json";
    res = await fetch(buildUrl(path, params), {
      method: body ? "POST" : "GET",
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (e) {
    if (e.name === "AbortError") throw e;
    throw proxyError("network");
  }
  if (!res.ok) {
    // The proxy answers with { error: "<code>" }; anything else is ignored.
    let reason = null;
    try {
      reason = (await res.clone().json())?.error ?? null;
    } catch {
      /* non-JSON body — the status alone has to do */
    }
    if (res.status === 401 && reason === KEY_REQUIRED) refused = { token, until: Date.now() + REFUSED_MS };
    throw proxyError(res.status, typeof reason === "string" ? reason : null);
  }
  return res;
}

/**
 * Asks the Worker about one key, stored or not. Resolves to "valid", "rejected",
 * "unsupported" (a Worker from before device keys), "rate_limited", "network",
 * "not_configured" or "other". Throws only when aborted.
 */
export async function checkDeviceKey(key, signal) {
  if (!proxyConfigured()) return "not_configured";
  let res;
  let body = null;
  try {
    res = await fetch(buildUrl("device-key"), {
      headers: { Authorization: `Bearer ${key}`, Accept: "application/json" },
      cache: "no-store",
      signal,
    });
    body = await res.json().catch(() => null);
  } catch (e) {
    if (e.name === "AbortError") throw e;
    return "network";
  }
  if (res.status === 429) return "rate_limited";
  if (res.ok && body?.valid === true) {
    if (refused.token === key) refused = { token: null, until: 0 };
    return "valid";
  }
  if (res.status === 401 || res.status === 404) return body?.deviceKeys === true ? "rejected" : "unsupported";
  return "other";
}

export async function proxyJson(path, params, signal) {
  const res = await request(path, params, signal, "application/json");
  return res.json();
}

export async function proxyPost(path, body, signal) {
  const res = await request(path, undefined, signal, "application/json", body);
  return res.json();
}

/** Binary fetch used for cover art. Refuses anything that is not a bounded image. */
export async function proxyBlob(path, params, signal) {
  const res = await request(path, params, signal, "image/*");
  const declared = parseInt(res.headers.get("Content-Length") || "", 10);
  if (Number.isFinite(declared) && declared > MAX_IMAGE_BYTES) throw proxyError("too_large");
  const blob = await res.blob();
  if (blob.size > MAX_IMAGE_BYTES) throw proxyError("too_large");
  if (!/^image\//.test(blob.type)) throw proxyError("not_an_image");
  return blob;
}
