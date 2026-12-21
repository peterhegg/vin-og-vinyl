// Facts the barcode lookup does not return (producer, alcohol, grapes, ...), read
// from the data embedded in the public product page on vinmonopolet.no. Used by the
// Worker. Anything missing or unreadable is simply left out.

import { readTextCapped } from "../shared/bodyLimit.js";

const ORIGIN = "https://www.vinmonopolet.no";
const MAX_PAGE_CHARS = 2_000_000;

const text = (value, max = 200) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const names = (list) => (Array.isArray(list) ? list.map((i) => text(i?.name, 100)).filter(Boolean).slice(0, 32) : []);

export function parseProductPage(html) {
  const m = /<script type="application\/json">(\{"product":[\s\S]*?)<\/script>/.exec(html.slice(0, MAX_PAGE_CHARS));
  let p;
  try {
    p = JSON.parse(m[1]).product;
  } catch {
    return {};
  }
  if (!p) return {};

  const out = {};
  const producer = text(p.main_producer?.name);
  if (producer) out.producer = producer;
  const supplier = text(p.main_wholesaler?.name);
  if (supplier) out.supplier = supplier;

  for (const [key, value] of [
    ["color", p.color],
    ["aroma", p.smell],
    ["taste", p.taste],
    ["method", p.method],
    ["storagePotential", p.content?.storagePotential?.formattedValue],
  ]) {
    if (text(value, 1000)) out[key] = text(value, 1000);
  }
  // "Fylde, 7 av 12"
  const characteristics = (Array.isArray(p.content?.characteristics) ? p.content.characteristics : [])
    .map((c) => text(c?.readableValue, 100))
    .filter(Boolean)
    .join(" · ");
  if (characteristics) out.characteristics = characteristics;

  const traits = Array.isArray(p.content?.traits) ? p.content.traits : [];
  const trait = (name) => text(traits.find((t) => t?.name === name)?.formattedValue, 100);
  if (trait("Sukker")) out.sugar = trait("Sukker");
  if (trait("Syre")) out.acid = trait("Syre");
  const alcohol = /^(\d{1,2}(?:[.,]\d+)?)\s*%/.exec(trait("Alkohol"));
  if (alcohol) out.alcoholPct = Number(alcohol[1].replace(",", "."));

  const grapes = names(p.content?.ingredients);
  if (grapes.length) out.grapes = grapes;
  const food = names(p.content?.isGoodFor);
  if (food.length) out.foodPairing = food.join(", ");

  const year = Number(p.year);
  if (Number.isInteger(year) && year >= 1800 && year <= 2200) out.vintage = year;
  return out;
}

/**
 * One plain request for the page at `path` (from the barcode answer). Resolves to
 * the extra fields, or `{}` when the page cannot be had: no retry, no workaround.
 */
export async function fetchProductFacts(path, { userAgent, timeoutMs }) {
  if (typeof path !== "string" || !/^\/Land\/[^?#\\]*\/p\/\d+$/.test(path)) return {};
  const url = new URL(path, ORIGIN);
  if (url.origin !== ORIGIN || !url.pathname.startsWith("/Land/")) return {};
  try {
    const res = await fetch(url.toString(), {
      headers: { "User-Agent": userAgent, Accept: "text/html" },
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
    });
    // Read no further than the parser looks: the page's size is not ours to trust.
    return res.ok ? parseProductPage(await readTextCapped(res, MAX_PAGE_CHARS * 2)) : {};
  } catch {
    return {};
  }
}
