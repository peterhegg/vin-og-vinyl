// Barcode lookup for wines in Open Food Facts (free, open, incomplete).
//
// An unknown wine barcode is tried here after the user's own cellar and
// Vinmonopolet (approved by the user, 2026-12-20). Only the
// barcode leaves the phone: no token, no account, nothing about the user. The
// answer is untrusted, so every field goes through the same sanitizers as an
// import file before it reaches the form.

import { safeText, safeNumber } from "../shared/sanitize.js";
import { WINE_TYPES } from "./wineSchema.js";

export const OFF_ORIGIN = "https://world.openfoodfacts.org";
const TIMEOUT_MS = 8000;
const FIELDS = [
  "code",
  "product_name",
  "product_name_nb",
  "product_name_no",
  "brands",
  "quantity",
  "categories_tags",
  "nutriments",
].join(",");

// Open Food Facts category tags → the app's wine types. First match wins, so
// the specific kinds come before the generic ones.
const TYPE_BY_CATEGORY = [
  ["sparkling-wines", "Musserende"],
  ["champagnes", "Musserende"],
  ["rose-wines", "Rosévin"],
  ["red-wines", "Rødvin"],
  ["white-wines", "Hvitvin"],
  ["dessert-wines", "Dessertvin"],
  ["sweet-wines", "Dessertvin"],
  ["fortified-wines", "Sterkvin"],
  ["ports", "Sterkvin"],
];

function wineType(tags) {
  if (!Array.isArray(tags)) return "";
  const plain = tags.filter((t) => typeof t === "string").map((t) => t.replace(/^[a-z]{2}:/, ""));
  for (const [cat, type] of TYPE_BY_CATEGORY) {
    if (plain.includes(cat) && WINE_TYPES.includes(type)) return type;
  }
  return "";
}

/** "75 cl", "750 ml", "0,75 l", "1.5L" → litres, or null. */
export function parseLitres(quantity) {
  const m = /(\d+(?:[.,]\d+)?)\s*(ml|cl|dl|l)\b/i.exec(safeText(quantity, 60));
  if (!m) return null;
  const n = Number(m[1].replace(",", "."));
  const factor = { ml: 0.001, cl: 0.01, dl: 0.1, l: 1 }[m[2].toLowerCase()];
  return safeNumber(Math.round(n * factor * 1000) / 1000, { min: 0.01, max: 100 });
}

// Crowd-edited text: also drop control characters and runs of whitespace.
const cleanText = (value, max) =>
  safeText(value, max).replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();

/** Map an Open Food Facts product onto wine-form fields (only what it plausibly knows). */
export function mapOffProduct(p) {
  if (!p || typeof p !== "object") return null;
  const name = cleanText(p.product_name_nb || p.product_name_no || p.product_name, 300);
  const producer = cleanText(safeText(p.brands, 200).split(",")[0], 200);
  if (!name && !producer) return null;
  const n = p.nutriments && typeof p.nutriments === "object" ? p.nutriments : {};
  return {
    name: name || producer,
    producer: name ? producer : "",
    type: wineType(p.categories_tags),
    volumeLitre: parseLitres(p.quantity),
    alcoholPct: safeNumber(n.alcohol_100g ?? n.alcohol_value ?? n.alcohol, { min: 0, max: 100 }),
  };
}

/**
 * Look a barcode up. Resolves to `{ found: true, product }`, `{ found: false }`
 * or throws an Error with `code` "network" | "timeout" | "http".
 */
export async function lookupWineBarcode(code, signal) {
  const digits = String(code).replace(/\D/g, "");
  if (!digits) return { found: false };
  const ctrl = new AbortController();
  const onAbort = () => ctrl.abort();
  signal?.addEventListener("abort", onAbort);
  const timer = setTimeout(() => ctrl.abort(new DOMException("timeout", "TimeoutError")), TIMEOUT_MS);
  let res;
  let data;
  // The timeout covers the body too: headers can arrive and the body still stall.
  try {
    try {
      res = await fetch(
        `${OFF_ORIGIN}/api/v2/product/${encodeURIComponent(digits)}.json?fields=${FIELDS}`,
        // No credentials, no referrer: the barcode is the only thing sent.
        { signal: ctrl.signal, credentials: "omit", referrerPolicy: "no-referrer" }
      );
    } catch (e) {
      if (signal?.aborted) throw e;
      const err = new Error("Open Food Facts lookup failed");
      err.code = ctrl.signal.aborted ? "timeout" : "network";
      throw err;
    }
    if (res.ok) {
      try {
        data = await res.json();
      } catch (e) {
        if (signal?.aborted) throw e;
        const err = new Error("Open Food Facts sent invalid JSON");
        err.code = ctrl.signal.aborted ? "timeout" : "http";
        throw err;
      }
    }
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
  // Unknown barcodes come back as 404 with status 0.
  if (res.status === 404) return { found: false };
  if (!res.ok) {
    const err = new Error(`Open Food Facts answered ${res.status}`);
    err.code = "http";
    throw err;
  }
  if (data?.status !== 1) return { found: false };
  const product = mapOffProduct(data.product);
  return product ? { found: true, product } : { found: false };
}
