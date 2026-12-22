/**
 * Vin og vinyl proxy — hides upstream API keys, adds CORS, and keeps the browser
 * from ever talking to Vinmonopolet or Discogs directly.
 *
 * Secrets (set with `wrangler secret put ...`):
 *   VINMONOPOLET_KEY   Ocp-Apim-Subscription-Key from developer.vinmonopolet.no
 *   DISCOGS_TOKEN      optional: the owner's personal access token. The app talks to
 *                      Discogs straight from the phone with its own token, so this one
 *                      only serves phones without a token. Without it the Discogs API
 *                      routes answer 503 and /discogs/image keeps working.
 *   DEVICE_KEY_<NAME>  one personal key per phone, made by `npm run koble-telefon`. When
 *                      there is at least one, only these open the Worker.
 *   CLIENT_TOKEN       LEGACY_TOKEN: the old shared value, equal to the client's
 *                      VITE_APP_TOKEN and public in its bundle. Good only while there is
 *                      no DEVICE_KEY_*.
 *   ANTHROPIC_API_KEY  optional: turns on POST /vision/record (find a record from a
 *                      photo). Every call costs the owner money.
 *
 * Vars (wrangler.toml [vars]):
 *   ALLOWED_ORIGINS    comma-separated list of allowed browser origins (production only)
 *   BARCODE_LOOKUP     "on" enables GET /barcode; anything else answers 501
 *   VISION_LOOKUP      "on" enables POST /vision/record, if the key is set too
 *   VISION_DAILY_LIMIT, VISION_MONTHLY_LIMIT  hard caps on paid lookups (20 and 150)
 *   VISION_MODEL       Claude model for the lookup (default claude-opus-5-6)
 *   EVENING_AI         "on" enables POST /evening/plan ("Forbedre med AI"), if the key is set too
 *   EVENING_DAILY_LIMIT, EVENING_MONTHLY_LIMIT  hard caps on paid plans (10 and 40), counted apart
 *   EVENING_MODEL      Claude model for the plan (default claude-sonnet-5-6)
 *
 * Bindings (wrangler.toml [[ratelimits]]): RL_API, RL_IMG, RL_AUTH, RL_VISION, RL_EVENING — per-IP
 * budgets. With the VISION_BUDGET Durable Object (the caps above) they limit what one
 * caller can spend of the upstream keys.
 *
 * Client calls, all with header  Authorization: Bearer <device key>. Without a good one
 * the answer is 401 { error: "device_key_required" }:
 *   GET /device-key                 → { deviceKeys: true, valid } — valid says whether a
 *                                    device key was sent. The 401 carries the same fields,
 *                                    so anyone can see that this Worker knows device keys
 *   GET /search?q=<term>            → Vinmonopolet name search
 *   GET /barcode?ean=<ean>          → one product by EAN   → { found, product? }
 *                                    (unpublished vinmonopolet.no endpoint, see below)
 *   GET /discogs/search?q=<term>    → Discogs release search    → { results: [...] }
 *   GET /discogs/search?catno=<no>  → same, by catalog number   → { results: [...] }
 *   GET /discogs/versions/<id>      → vinyl pressings of a master (?page=)
 *                                                              → { versions, page, pages }
 *   GET /discogs/barcode?ean=<ean>  → Discogs barcode search    → { results: [...] }
 *   GET /discogs/release/<id>       → one release, trimmed      → { ... }
 *   GET /discogs/cover/<id>         → the release's cover art as image bytes
 *   GET /discogs/image?u=<url>      → one image from Discogs' CDN (allowlisted hosts only)
 *   GET /features                   → { vision: boolean, eveningAi: boolean }
 *   POST /evening/plan              → the app's plan request → { plan }
 *   POST /vision/record             → { images: [base64 JPEG, …] } → { record }
 *
 * Security notes for the Discogs routes:
 *   - API URLs are built here from validated input. The one client-supplied URL,
 *     /discogs/image, must be https on an allowlisted Discogs image host, carries no
 *     token, and refuses redirects, so the proxy cannot be turned into an open relay.
 *   - Cover art is fetched from the image URL that *Discogs itself* returned, and only
 *     after the host is checked against an allowlist, the scheme is https and redirects
 *     are refused — two independent controls, in case Discogs ever serves a URL off
 *     its own CDN.
 *   - DISCOGS_TOKEN goes to api.discogs.com and nowhere else: never to the CDN, never
 *     back to the client, never inside an error body.
 *   - Upstream responses are projected onto a fixed field list before they reach the
 *     client. Nothing unexpected from Discogs is forwarded, and a release response
 *     drops from ~150 kB to ~1 kB.
 */

import { isEan, projectRelease, projectSearchHit, projectVersions, coverImageUrl, safeImageUrl } from "./src/shared/discogsProjection.js";

import { identifyCaller } from "./src/shared/deviceAuth.js";
import { fetchProductFacts } from "./src/wine/productPage.js";
import { readTextLimited } from "./src/shared/bodyLimit.js";
import { cacheKeyUrl } from "./src/shared/cacheKey.js";
import { MAX_BODY_BYTES, photosFrom, readPhotos, takeFromBudget, refundBudget, budgetLimit, peekBudget } from "./src/vinyl/visionWorker.js";
import { MAX_BODY_BYTES as EVENING_MAX_BYTES, eveningFrom, improvePlan } from "./src/evening/eveningWorker.js";

export { VisionBudget } from "./src/vinyl/visionWorker.js";

const VINMONOPOLET_UPSTREAM = "https://apis.vinmonopolet.no/products/v0/details-normal";
const DISCOGS_API = "https://api.discogs.com";

// The barcode lookup of vinmonopolet.no itself. It is NOT part of the open API and
// their API terms forbid unpublished APIs; the owner chose to use it for private use.
// One plain request per lookup: no key, no cookies, no retry, and a refusal (403, 429,
// bot check) is passed on, never worked around.
const VINMONOPOLET_BARCODE_UPSTREAM = "https://www.vinmonopolet.no/vmpws/v2/vmp/products/barCodeSearch";
const BARCODE_USER_AGENT = "VinOgVinyl/1.0 (private wine cellar app)";

// Discogs rejects requests without a descriptive User-Agent.
const USER_AGENT = "VinOgVinyl/1.0 (+https://github.com/peterhegg/vin-og-vinyl)";

const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const API_TIMEOUT_MS = 8000;
const IMAGE_TIMEOUT_MS = 12000;

// One Rate Limiting binding per budget; the numbers live in wrangler.toml. `api` covers
// every route that spends an upstream key (cover lookups included), `img` the
// token-free /discogs/image, and `auth` requests that never got past the token gate —
// without that one, a flood of bad keys would cost nothing.
const RATE_LIMITERS = { api: "RL_API", img: "RL_IMG", auth: "RL_AUTH", vision: "RL_VISION", evening: "RL_EVENING" };

// Vinmonopolet search: how many hits to ask for and pass on, and the shape a product id
// must have to be forwarded (the app builds a vinmonopolet.no link from it).
const VINMONOPOLET_MAX_RESULTS = 25;
const PRODUCT_ID = /^[A-Za-z0-9_-]{1,20}$/;

const CACHE_SECONDS = { search: 3600, release: 86400, cover: 2592000, barcode: 86400, barcodeMiss: 3600 };

// ---------------------------------------------------------------- CORS & responses

function corsHeaders(origin, allowed) {
  const headers = {
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  // No allowlist configured (local development): stay permissive.
  if (!allowed.length) headers["Access-Control-Allow-Origin"] = "*";
  else if (allowed.includes(origin)) headers["Access-Control-Allow-Origin"] = origin;
  // Otherwise no ACAO header at all — the browser blocks it, which is the point.
  return headers;
}

function json(body, status, cors, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "X-Content-Type-Options": "nosniff",
      ...cors,
      ...extra,
    },
  });
}

// ---------------------------------------------------------------- input validation


/** Free-text query: trimmed, length-capped, no control characters. */
function cleanQuery(raw) {
  const q = (raw || "").trim();
  if (!q || q.length > 100) return null;
  if (/[\u0000-\u001f\u007f]/.test(q)) return null;
  return q;
}

// ---------------------------------------------------------------- rate limiting

// One log line per binding and isolate, so `wrangler tail` shows a limiter that is
// missing or failing without flooding the log.
const warnedLimiters = new Set();

function warnLimiter(binding, problem) {
  if (warnedLimiters.has(binding)) return;
  warnedLimiters.add(binding);
  console.log(JSON.stringify({ rateLimiter: binding, problem }));
}

/**
 * Per-IP budget through Cloudflare's Rate Limiting binding. Its counters are kept per
 * Cloudflare location and are approximate by design: this caps abuse rather than
 * enforcing an exact number.
 *
 * Not Workers KV, which an earlier version used: KV allows one write per second to a
 * key (and 1 000 writes a day on the free plan), so two quick calls from one phone
 * made `put` throw.
 *
 * A limiter that is missing or fails lets the request through — it must never be the
 * thing that takes search down. Both cases are logged, so `wrangler tail` shows that
 * the cap is off.
 */
async function overRateLimit(env, ip, bucket) {
  const binding = RATE_LIMITERS[bucket];
  const limiter = env[binding];
  if (!limiter || typeof limiter.limit !== "function") {
    warnLimiter(binding, "unbound");
    return false;
  }
  try {
    const { success } = await limiter.limit({ key: ip });
    return success === false;
  } catch {
    warnLimiter(binding, "failed");
    return false;
  }
}

// ---------------------------------------------------------------- Vinmonopolet

/**
 * Fixed projection of a Vinmonopolet search response, like the Discogs ones: the app
 * reads only `basic.productId` and `basic.productShortName`, so nothing else is
 * forwarded, and both are coerced to bounded strings here. An object where a name
 * belongs would otherwise reach React and take the whole app down.
 */
function projectVinmonopolet(data) {
  const list = Array.isArray(data) ? data : Array.isArray(data?.products) ? data.products : [];
  const out = [];
  for (const p of list) {
    if (out.length >= VINMONOPOLET_MAX_RESULTS) break;
    const rawId = p?.basic?.productId;
    const rawName = p?.basic?.productShortName;
    const id = typeof rawId === "number" && Number.isFinite(rawId) ? String(rawId) : rawId;
    const productId = typeof id === "string" && PRODUCT_ID.test(id.trim()) ? id.trim() : null;
    const productShortName = typeof rawName === "string" ? rawName.trim().slice(0, 200) : "";
    if (productId || productShortName) out.push({ basic: { productId, productShortName } });
  }
  return out;
}

// main_category.code → the app's wine types. Unlisted categories get no type.
const TYPE_BY_MAIN_CATEGORY = new Map([
  ["rødvin", "Rødvin"],
  ["hvitvin", "Hvitvin"],
  ["rosévin", "Rosévin"],
  ["musserende_vin", "Musserende"],
  ["sterkvin", "Sterkvin"],
]);

// Names that really are hyphenated; every other hyphen in a URL slug stands for a space.
const HYPHENATED = new Set(["Sør-Afrika", "Bosnia-Hercegovina"]);

function slugText(slug) {
  let text;
  try {
    text = decodeURIComponent(slug);
  } catch {
    return "";
  }
  return (HYPHENATED.has(text) ? text : text.replace(/-/g, " ")).slice(0, 100).trim();
}

/** "/Land/<country>/<region>/<subregion>/<slug>/p/<code>" → the place names in it. */
function placeFromPath(path) {
  const seg = typeof path === "string" ? path.split("/").filter(Boolean) : [];
  if (seg[0] !== "Land" || seg.at(-2) !== "p") return {};
  const [country, region, subregion] = seg.slice(1, -3).map(slugText);
  return { country, region, subregion };
}

/** Only the fields the app uses, each type-checked. Null when there is no name. */
function projectBarcodeProduct(p) {
  const name = typeof p?.name === "string" ? p.name.trim().slice(0, 200) : "";
  if (!name) return null;
  const out = { name };
  if (typeof p.code === "string" && PRODUCT_ID.test(p.code)) out.code = p.code;
  const type = TYPE_BY_MAIN_CATEGORY.get(p.main_category?.code);
  if (type) out.type = type;
  const cl = p.volume?.value;
  if (Number.isFinite(cl) && cl > 0 && cl <= 10000) out.volumeLitre = Math.round(cl * 10) / 1000;
  const price = p.price?.value;
  if (Number.isFinite(price) && price > 0 && price < 1e9) out.priceNOK = price;
  for (const [key, value] of Object.entries(placeFromPath(p.url))) if (value) out[key] = value;
  return out;
}

/** `{ found, product }`, or an error response; `seconds` is how long to cache it. */
async function barcodeLookup(ean, cors) {
  const res = await fetch(`${VINMONOPOLET_BARCODE_UPSTREAM}/${ean}?fields=FULL`, {
    headers: { "User-Agent": BARCODE_USER_AGENT, Accept: "application/json" },
    redirect: "manual",
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
  });

  const isJson = (res.headers.get("Content-Type") || "").includes("json");
  const data = isJson ? await res.json().catch(() => null) : null;

  if (res.ok && data) {
    const product = projectBarcodeProduct(data);
    if (product) {
      // The rest of the facts are on the product page. Without them the hit is still
      // good, but is kept only briefly so the next scan tries again.
      const facts = await fetchProductFacts(data.url, { userAgent: BARCODE_USER_AGENT, timeoutMs: API_TIMEOUT_MS });
      const seconds = Object.keys(facts).length ? CACHE_SECONDS.barcode : CACHE_SECONDS.barcodeMiss;
      return { response: json({ found: true, product: { ...product, ...facts } }, 200, cors), seconds };
    }
  }
  // Only their own "unknown product" answer is a miss: any other 404 means the
  // endpoint has moved.
  if (res.status === 404 && data?.errors?.[0]?.type === "UnknownProductError") {
    return { response: json({ found: false }, 200, cors), seconds: CACHE_SECONDS.barcodeMiss };
  }

  await logUpstreamFailure("vinmonopolet_barcode", res);
  // A refusal or a bot check (an HTML page instead of JSON).
  const blocked =
    res.status === 403 || res.status === 429 || res.headers.has("cf-mitigated") || (res.ok && !isJson);
  return { response: json({ error: blocked ? "upstream_blocked" : "upstream_error" }, 502, cors) };
}

// ---------------------------------------------------------------- Discogs helpers

function discogsFetch(path, env) {
  return fetch(`${DISCOGS_API}${path}`, {
    headers: {
      Authorization: `Discogs token=${env.DISCOGS_TOKEN}`,
      "User-Agent": USER_AGENT,
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
  });
}

/**
 * One log line per failed upstream call, visible in `wrangler tail`. Carries the
 * status, the upstream's rate-limit headers and the start of its error message —
 * never a request header, so no key or token can end up in the log.
 */
async function logUpstreamFailure(source, res) {
  let message = "";
  try {
    message = (await res.clone().text()).slice(0, 200);
  } catch {
    /* unreadable body — the status has to do */
  }
  console.log(
    JSON.stringify({
      upstreamFailure: source,
      status: res.status,
      retryAfter: res.headers.get("Retry-After"),
      rateLimit: res.headers.get("X-Discogs-Ratelimit"),
      rateLimitRemaining: res.headers.get("X-Discogs-Ratelimit-Remaining"),
      message,
    })
  );
}

function upstreamFailure(res, cors) {
  if (res.status === 429) {
    const retryAfter = res.headers.get("Retry-After");
    return json({ error: "upstream_rate_limited" }, 429, cors, retryAfter ? { "Retry-After": retryAfter } : {});
  }
  if (res.status === 404) return json({ error: "not_found" }, 404, cors);
  if (res.status === 401 || res.status === 403) return json({ error: "upstream_auth" }, 502, cors);
  return json({ error: "upstream_error", status: res.status }, 502, cors);
}

// ---------------------------------------------------------------- cover art

/**
 * Fetch the cover for a release. The image URL is never supplied by the client: it is
 * read out of the release Discogs just returned, then checked against the host
 * allowlist. Redirects are refused so an allowlisted host cannot bounce us elsewhere.
 */
async function fetchCover(id, env, cors) {
  const meta = await discogsFetch(`/releases/${id}`, env);
  if (!meta.ok) {
    await logUpstreamFailure("discogs_cover_meta", meta);
    return upstreamFailure(meta, cors);
  }

  const target = coverImageUrl(await meta.json());
  if (!target) return json({ error: "no_cover" }, 404, cors);
  return fetchImage(target, cors);
}

/**
 * Stream one image off Discogs' CDN. `target` has already passed safeImageUrl():
 * https, an allowlisted Discogs image host, no credentials.
 */
async function fetchImage(target, cors) {
  // No Discogs token here: the CDN does not need it, and it must not travel further
  // than api.discogs.com.
  const img = await fetch(target.toString(), {
    headers: { "User-Agent": USER_AGENT, Accept: "image/*" },
    redirect: "manual",
    signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS),
  });
  if (img.status >= 300 && img.status < 400) return json({ error: "cover_redirect_refused" }, 502, cors);
  if (!img.ok) return upstreamFailure(img, cors);

  const type = (img.headers.get("Content-Type") || "").split(";")[0].trim().toLowerCase();
  if (!ALLOWED_IMAGE_TYPES.has(type)) return json({ error: "cover_type_rejected" }, 502, cors);

  const declared = parseInt(img.headers.get("Content-Length") || "", 10);
  if (Number.isFinite(declared) && declared > MAX_IMAGE_BYTES) {
    return json({ error: "cover_too_large" }, 502, cors);
  }

  // Streamed straight through: nothing is buffered, so a large image cannot exhaust
  // the Worker's memory. Content-Length is advisory and absent on a chunked response,
  // so the ceiling is also enforced on the bytes as they pass.
  return new Response(img.body.pipeThrough(byteLimit(MAX_IMAGE_BYTES)), {
    status: 200,
    headers: {
      "Content-Type": type,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": `public, max-age=${CACHE_SECONDS.cover}`,
      ...cors,
    },
  });
}

/**
 * Cuts the stream off past `max` bytes. The client sees a truncated image rather
 * than an unbounded download; the headers are already sent by then, so erroring
 * the stream is the only signal available.
 */
function byteLimit(max) {
  let seen = 0;
  return new TransformStream({
    transform(chunk, controller) {
      seen += chunk.byteLength;
      if (seen > max) {
        controller.error(new Error("cover_too_large"));
        return;
      }
      controller.enqueue(chunk);
    },
  });
}

// ---------------------------------------------------------------- photo lookup

const visionOn = (env) =>
  env.VISION_LOOKUP === "on" && Boolean(env.ANTHROPIC_API_KEY) && Boolean(env.VISION_BUDGET);

/** Everything that can be refused is refused before a lookup is counted and paid for. */
async function visionRecord(request, env, ip, cors) {
  const allowed = allowedOrigins(env);
  if (allowed.length && !allowed.includes(request.headers.get("Origin"))) {
    return json({ error: "origin_rejected" }, 403, cors);
  }
  if (!visionOn(env)) return json({ error: "vision_off" }, 501, cors);
  if (await overRateLimit(env, ip, "vision")) return json({ error: "rate_limited" }, 429, cors);

  // The ceiling is enforced on the bytes read: a chunked body has no Content-Length.
  const raw = await readTextLimited(request, MAX_BODY_BYTES);
  let parsed = null;
  try {
    parsed = raw == null ? null : JSON.parse(raw);
  } catch {
    /* falls through to invalid_images */
  }
  const images = photosFrom(parsed);
  if (!images) return json({ error: "invalid_images" }, 400, cors);

  // A budget that cannot be read throws, and nothing is spent.
  const over = await takeFromBudget(env);
  if (over) return json({ error: over === "day" ? "vision_daily_limit" : "vision_monthly_limit" }, 429, cors);

  const { status, body, refund } = await readPhotos(images, env);
  if (refund) await refundBudget(env, "all");
  return json(body, status, cors);
}

// ---------------------------------------------------------------- evening plan

const eveningLimits = (env) => ({
  daily: budgetLimit(env.EVENING_DAILY_LIMIT, 10),
  monthly: budgetLimit(env.EVENING_MONTHLY_LIMIT, 40),
});

const eveningOn = (env) =>
  env.EVENING_AI === "on" && Boolean(env.ANTHROPIC_API_KEY) && Boolean(env.VISION_BUDGET);

/** Same order as the photo lookup: everything refusable is refused before anything is counted or paid. */
async function eveningPlan(request, env, ip, cors) {
  const allowed = allowedOrigins(env);
  if (allowed.length && !allowed.includes(request.headers.get("Origin"))) {
    return json({ error: "origin_rejected" }, 403, cors);
  }
  if (!eveningOn(env)) return json({ error: "evening_off" }, 501, cors);
  if (await overRateLimit(env, ip, "evening")) return json({ error: "rate_limited" }, 429, cors);

  const raw = await readTextLimited(request, EVENING_MAX_BYTES);
  if (raw == null) return json({ error: "invalid_request" }, 400, cors);
  let parsed = null;
  try {
    parsed = JSON.parse(raw);
  } catch {
    /* falls through to invalid_request */
  }
  const evening = eveningFrom(parsed);
  if (!evening) return json({ error: "invalid_request" }, 400, cors);

  // A budget that cannot be read throws, and nothing is spent. Its own counters ("evening").
  const over = await takeFromBudget(env, "evening", eveningLimits(env));
  if (over) return json({ error: over === "day" ? "evening_daily_limit" : "evening_monthly_limit" }, 429, cors);

  const { status, body, refund } = await improvePlan(evening, env);
  if (refund) await refundBudget(env, "evening");
  return json(body, status, cors);
}

// ---------------------------------------------------------------- routing

/**
 * Routes are matched on the trailing path segments, not with an endsWith test: the
 * Vinmonopolet route "/search" would otherwise also swallow "/discogs/search".
 * Matching the tail keeps the proxy mountable under any path prefix.
 */
function matchRoute(pathname) {
  const seg = pathname.split("/").filter(Boolean);
  const last = seg.at(-1) || "";
  const prev = seg.at(-2) || "";
  const prev2 = seg.at(-3) || "";

  if (prev === "vision") return last === "record" ? { name: "vision_record" } : null;
  if (prev === "evening") return last === "plan" ? { name: "evening_plan" } : null;
  if (last === "features") return { name: "features" };
  if (last === "device-key") return { name: "device_key" };

  if (prev === "discogs") {
    if (last === "search") return { name: "discogs_search" };
    if (last === "barcode") return { name: "discogs_barcode" };
    if (last === "image") return { name: "discogs_image" };
    return null;
  }
  if (prev2 === "discogs" && /^\d{1,12}$/.test(last)) {
    if (prev === "release") return { name: "discogs_release", param: last };
    if (prev === "cover") return { name: "discogs_cover", param: last };
    if (prev === "versions") return { name: "discogs_versions", param: last };
    return null;
  }
  if (last === "search") return { name: "vinmonopolet_search" };
  if (last === "barcode") return { name: "vinmonopolet_barcode" };
  return null;
}

function allowedOrigins(env) {
  return String(env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export default {
  async fetch(request, env, ctx) {
    const cors = corsHeaders(request.headers.get("Origin") || "", allowedOrigins(env));
    // Anything that throws outside the upstream calls below (the cache, a binding, a
    // bug) still gets an answer with CORS headers. Without them the browser hides the
    // response, and the app reports a network error while the Worker is up.
    try {
      return await handle(request, env, ctx, cors);
    } catch {
      return json({ error: "internal_error" }, 500, cors);
    }
  },
};

async function handle(request, env, ctx, cors) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  const url = new URL(request.url);
  const route = matchRoute(url.pathname);
  const method = route?.name === "vision_record" || route?.name === "evening_plan" ? "POST" : "GET";
  if (request.method !== method) return json({ error: "method_not_allowed" }, 405, cors);

  const ip = request.headers.get("CF-Connecting-IP") || "unknown";

  const caller = await identifyCaller(request, env);
  if (!caller) {
    // Charged against its own budget so a flood of rejected calls still costs the
    // caller its per-IP allowance rather than our request quota.
    if (await overRateLimit(env, ip, "auth")) return json({ error: "rate_limited" }, 429, cors);
    const about = route?.name === "device_key" ? { deviceKeys: true, valid: false } : {};
    return json({ error: "device_key_required", ...about }, 401, cors, { "Cache-Control": "no-store" });
  }

  if (!route) return json({ error: "not_found" }, 404, cors);
  if (route.name === "device_key") {
    return json({ deviceKeys: true, valid: caller === "device" }, 200, cors, { "Cache-Control": "no-store" });
  }
  if (route.name === "features") {
    // It reads the budget object, so it is held to the per-IP budget like the other routes.
    if (await overRateLimit(env, ip, "api")) return json({ error: "rate_limited" }, 429, cors);
    const eveningAi = eveningOn(env);
    // Plans left today, so the sheet can say it. A budget that cannot be read only hides the number.
    const left = eveningAi
      ? await peekBudget(env, "evening", eveningLimits(env)).catch(() => null)
      : null;
    return json(
      { vision: visionOn(env), eveningAi, ...(left ? { eveningLeft: left.left, eveningDaily: left.daily } : {}) },
      200,
      cors,
      { "Cache-Control": "no-store" }
    );
  }
  if (route.name === "vision_record") return visionRecord(request, env, ip, cors);
  if (route.name === "evening_plan") return eveningPlan(request, env, ip, cors);

  const isDiscogs = route.name.startsWith("discogs_");
  // The image route only touches the CDN, which needs no token.
  if (isDiscogs && route.name !== "discogs_image" && !env.DISCOGS_TOKEN) {
    return json({ error: "discogs_not_configured" }, 503, cors);
  }
  // Without this check the header went out as the string "undefined" and the
  // missing secret surfaced as an opaque upstream 401.
  if (route.name === "vinmonopolet_search" && !env.VINMONOPOLET_KEY) {
    return json({ error: "vinmonopolet_not_configured" }, 503, cors);
  }

  const isBarcode = route.name === "vinmonopolet_barcode";
  const isWineSearch = route.name === "vinmonopolet_search";
  // Checked before the cache, so switching it off also hides what is cached.
  if (isBarcode && env.BARCODE_LOOKUP !== "on") return json({ error: "barcode_unsupported" }, 501, cors);

  // /discogs/cover looks the release up on the API before it fetches the image, so it
  // spends the Discogs token like a search and counts against `api`. Only the
  // token-free CDN fetch is `img`.
  const bucket = route.name === "discogs_image" ? "img" : "api";
  if (await overRateLimit(env, ip, bucket)) return json({ error: "rate_limited" }, 429, cors);

  // The cache is consulted only after the token check above, so it can never hand
  // data to an unauthorized caller. The key is built from the route and the
  // parameters it reads, so extra parameters or a path prefix cannot skip the cache.
  const cache = caches.default;
  const keyUrl = cacheKeyUrl(route, url.searchParams, url.origin);
  // Bumped when the barcode answer gains fields, so older cached answers are not served.
  if (isBarcode) keyUrl.searchParams.set("v", "3");
  const cacheKey = new Request(keyUrl.toString(), { method: "GET" });
  if (isDiscogs || isBarcode || isWineSearch) {
    // A cache that fails is a cache miss, not a failed search.
    const hit = await cache.match(cacheKey).catch(() => undefined);
    if (hit) {
      const headers = new Headers(hit.headers);
      // The origin is this caller's, never the one that filled the cache.
      headers.delete("Access-Control-Allow-Origin");
      for (const [k, v] of Object.entries(cors)) headers.set(k, v);
      headers.set("X-Proxy-Cache", "hit");
      return new Response(hit.body, { status: hit.status, headers });
    }
  }

  const store = (response, seconds) => {
    const copy = response.clone();
    const headers = new Headers(copy.headers);
    headers.delete("Access-Control-Allow-Origin");
    headers.set("Cache-Control", `public, max-age=${seconds}`);
    ctx.waitUntil(
      cache.put(cacheKey, new Response(copy.body, { status: copy.status, headers })).catch(() => {})
    );
    return response;
  };

  try {
    switch (route.name) {
      // ---- Vinmonopolet ----
      case "vinmonopolet_search": {
        const q = cleanQuery(url.searchParams.get("q"));
        if (!q) return json({ error: "missing_query" }, 400, cors);
        // Confirmed against the real API: the free-text parameter is
        // "productShortNameContains", and maxResults caps an otherwise unbounded
        // full-catalog response.
        const param = `productShortNameContains=${encodeURIComponent(q)}&maxResults=${VINMONOPOLET_MAX_RESULTS}`;
        const res = await fetch(`${VINMONOPOLET_UPSTREAM}?${param}`, {
          headers: { "Ocp-Apim-Subscription-Key": env.VINMONOPOLET_KEY, Accept: "application/json" },
          signal: AbortSignal.timeout(API_TIMEOUT_MS),
        });
        if (!res.ok) {
          await logUpstreamFailure("vinmonopolet", res);
          // Mapped like Discogs: an upstream 401 must not look like our own
          // token gate refusing the client.
          return upstreamFailure(res, cors);
        }
        // Cached like the Discogs searches, so repeated searches spend the
        // Vinmonopolet key once an hour, not once per call.
        return store(json(projectVinmonopolet(await res.json()), 200, cors), CACHE_SECONDS.search);
      }

      case "vinmonopolet_barcode": {
        const ean = (url.searchParams.get("ean") || "").trim();
        if (!isEan(ean)) return json({ error: "invalid_ean" }, 400, cors);
        const { response, seconds } = await barcodeLookup(ean, cors);
        return seconds ? store(response, seconds) : response;
      }

      // ---- Discogs ----
      case "discogs_search":
      case "discogs_barcode": {
        let query;
        if (route.name === "discogs_search") {
          const catno = cleanQuery(url.searchParams.get("catno"));
          const q = cleanQuery(url.searchParams.get("q"));
          if (!q && !catno) return json({ error: "missing_query" }, 400, cors);
          query = catno ? `catno=${encodeURIComponent(catno)}` : `q=${encodeURIComponent(q)}`;
        } else {
          const ean = (url.searchParams.get("ean") || "").trim();
          if (!isEan(ean)) return json({ error: "invalid_ean" }, 400, cors);
          query = `barcode=${encodeURIComponent(ean)}`;
        }
        // Vinyl only, so CD and cassette pressings of the same album don't crowd
        // out the LP. A barcode identifies one pressing already, but a vinyl and a
        // CD can share one, so the filter applies there too. If the filter leaves
        // nothing (sparse or odd format data), retry once without it.
        const base = `/database/search?${query}&type=release&per_page=25`;
        let res = await discogsFetch(`${base}&format=Vinyl`, env);
        if (!res.ok) {
          await logUpstreamFailure("discogs_search", res);
          return upstreamFailure(res, cors);
        }
        let data = await res.json();
        if (!Array.isArray(data?.results) || data.results.length === 0) {
          res = await discogsFetch(base, env);
          if (!res.ok) {
            await logUpstreamFailure("discogs_search_unfiltered", res);
            return upstreamFailure(res, cors);
          }
          data = await res.json();
        }
        const results = (Array.isArray(data?.results) ? data.results : [])
          .map(projectSearchHit)
          .filter((r) => r.id);
        return store(json({ results }, 200, cors), CACHE_SECONDS.search);
      }

      case "discogs_release": {
        const res = await discogsFetch(`/releases/${route.param}`, env);
        if (!res.ok) {
          await logUpstreamFailure("discogs_release", res);
          return upstreamFailure(res, cors);
        }
        const projected = projectRelease(await res.json());
        if (!projected.id) return json({ error: "not_found" }, 404, cors);
        return store(json(projected, 200, cors), CACHE_SECONDS.release);
      }

      case "discogs_versions": {
        const page = (url.searchParams.get("page") || "1").trim();
        if (!/^[1-9]\d{0,2}$/.test(page)) return json({ error: "invalid_page" }, 400, cors);
        const res = await discogsFetch(
          `/masters/${route.param}/versions?format=Vinyl&sort=released&sort_order=asc&per_page=100&page=${page}`,
          env
        );
        if (!res.ok) {
          await logUpstreamFailure("discogs_versions", res);
          return upstreamFailure(res, cors);
        }
        return store(json(projectVersions(await res.json()), 200, cors), CACHE_SECONDS.release);
      }

      case "discogs_cover": {
        const res = await fetchCover(route.param, env, cors);
        return res.status === 200 ? store(res, CACHE_SECONDS.cover) : res;
      }

      case "discogs_image": {
        // Used when the app talks to Discogs itself with the owner's token: it has
        // the image URL from the release already, but Discogs' CDN gives a browser
        // no CORS access. Only https URLs on Discogs' own image hosts pass, so this
        // is not an open relay.
        const target = safeImageUrl(url.searchParams.get("u"));
        if (!target) return json({ error: "cover_host_rejected" }, 400, cors);
        const res = await fetchImage(target, cors);
        return res.status === 200 ? store(res, CACHE_SECONDS.cover) : res;
      }

      default:
        return json({ error: "not_found" }, 404, cors);
    }
  } catch (e) {
    // Never echo an upstream body or an exception message: both can carry data we
    // have not inspected. A timeout is the one case worth naming.
    const timedOut = e?.name === "TimeoutError" || e?.name === "AbortError";
    return json({ error: timedOut ? "upstream_timeout" : "upstream_unreachable" }, 502, cors);
  }
}
