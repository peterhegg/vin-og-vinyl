// Talks to the Discogs API straight from the phone, with the owner's own personal
// access token. Why not through the Worker: Discogs counts its 60-requests-a-minute
// budget per source IP, and Cloudflare Workers share outgoing IPs with everyone
// else's Workers — the budget was spent before our first call. From the phone, the
// budget is the phone's own.
//
// The token is the user's, typed into Settings on this device, and stays in this
// device's localStorage. It goes to api.discogs.com only, never to the Worker, and
// is not part of the backup file.

import { projectRelease, projectSearchHit, projectVersions, projectMaster, coverImageUrl } from "../shared/discogsProjection.js";

const API = "https://api.discogs.com";
const TOKEN_KEY = "vin-og-vinyl.discogsToken";
const USER_KEY = "vin-og-vinyl.discogsUser";
export const DISCOGS_TOKEN_EVENT = "vin-og-vinyl:discogs-token";

function readStorage(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    if (value == null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    /* storage unavailable — the app falls back to the Worker */
  }
}

export const getDiscogsToken = () => readStorage(TOKEN_KEY) || null;
export const getDiscogsUser = () => readStorage(USER_KEY) || null;

export function saveDiscogsToken(token, username) {
  writeStorage(TOKEN_KEY, token || null);
  writeStorage(USER_KEY, token ? username || "" : null);
  window.dispatchEvent(new Event(DISCOGS_TOKEN_EVENT));
}

/** Same shape as the proxy's errors, so the UI reads both alike. */
function directError(code, reason) {
  const err = new Error(`discogs_${code}_${reason ?? ""}`);
  err.code = code;
  err.reason = reason ?? null;
  return err;
}

async function discogsGet(path, signal, token = getDiscogsToken()) {
  if (!token) throw directError("not_configured", "discogs_not_configured");
  let res;
  try {
    res = await fetch(`${API}${path}`, {
      headers: { Authorization: `Discogs token=${token}`, Accept: "application/json" },
      signal,
    });
  } catch (e) {
    if (e.name === "AbortError") throw e;
    if (typeof navigator !== "undefined" && navigator.onLine === false) throw directError("network");
    // Discogs answers a rejected token, and possibly a throttled call, without CORS
    // headers, so the browser reports only a failed fetch. Being online, that is
    // the likeliest reading.
    throw directError("blocked", "discogs_blocked");
  }
  if (res.ok) return res.json();
  if (res.status === 401 || res.status === 403) throw directError(res.status, "discogs_token_invalid");
  if (res.status === 429) throw directError(429, "upstream_rate_limited");
  if (res.status === 404) throw directError(404, "not_found");
  throw directError(502, "upstream_error");
}

/**
 * Vinyl first, so CD and cassette pressings don't crowd out the LP; if that leaves
 * nothing (sparse format data), once more without the filter. Mirrors the Worker.
 */
async function searchReleases(query, signal) {
  const base = `/database/search?${query}&type=release&per_page=25`;
  let data = await discogsGet(`${base}&format=Vinyl`, signal);
  if (!Array.isArray(data?.results) || data.results.length === 0) {
    data = await discogsGet(base, signal);
  }
  const results = (Array.isArray(data?.results) ? data.results : [])
    .map(projectSearchHit)
    .filter((r) => r.id);
  return { results };
}

export const directSearch = (term, signal) =>
  searchReleases(`q=${encodeURIComponent(term.trim().slice(0, 100))}`, signal);

export const directCatalogNumber = (catno, signal) =>
  searchReleases(`catno=${encodeURIComponent(catno.trim().slice(0, 100))}`, signal);

/** Every vinyl pressing of one record (a Discogs "master"), oldest first. */
export async function directVersions(masterId, page, signal) {
  const query = `format=Vinyl&sort=released&sort_order=asc&per_page=100&page=${page}`;
  return projectVersions(await discogsGet(`/masters/${encodeURIComponent(masterId)}/versions?${query}`, signal));
}

export const directBarcode = (ean, signal) =>
  searchReleases(`barcode=${encodeURIComponent(ean)}`, signal);

// The release lookup already carries the cover URL; keeping it here saves the
// cover step a second API call against the per-minute budget.
const coverUrls = new Map();

export async function directRelease(id, signal) {
  const raw = await discogsGet(`/releases/${encodeURIComponent(id)}`, signal);
  const projected = projectRelease(raw);
  if (!projected.id) throw directError(404, "not_found");
  coverUrls.set(String(projected.id), coverImageUrl(raw));
  return projected;
}

/** The master of a record: the year its music first came out. */
export async function directMaster(id, signal) {
  return projectMaster(await discogsGet(`/masters/${encodeURIComponent(id)}`, signal));
}

/** The release's cover URL on Discogs' CDN, or null when it has none. */
export async function directCoverUrl(id) {
  const key = String(id);
  if (!coverUrls.has(key)) await directRelease(id);
  return coverUrls.get(key) ?? null;
}

/** Checks a token before it is saved. Resolves to the Discogs username. */
export async function verifyDiscogsToken(token) {
  const me = await discogsGet("/oauth/identity", undefined, token);
  return typeof me?.username === "string" ? me.username : "";
}
