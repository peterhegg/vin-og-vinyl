import { useCallback, useRef, useState } from "react";
import { proxyJson } from "../shared/proxyClient.js";
import { safeText, safeNumber } from "../shared/sanitize.js";
import { searchPhrase } from "./vinmonopoletSearch.js";
import { WINE_TYPES, TASTE_FIELDS } from "./wineSchema.js";

/**
 * Vinmonopolet's public "details-normal" endpoint only returns an index —
 * productId, productShortName and lastChanged — verified empirically against
 * the live API. No producer, price, country, alcohol, grapes, etc. are
 * available at this tier. Search is therefore a name lookup that prefills
 * only name + a link to the product's own page on vinmonopolet.no, where
 * the user reads off the rest and fills it in manually.
 */
export function mapProduct(p) {
  if (!p || typeof p !== "object") return null;
  const id = p?.basic?.productId ?? null;
  const name = p?.basic?.productShortName ?? "";
  if (!id && !name) return null;
  return {
    vinmonopoletId: id,
    name,
    vinmonopoletUrl: id ? `https://www.vinmonopolet.no/p/${encodeURIComponent(id)}` : null,
  };
}

/** Map the Worker's barcode answer onto wine-form fields; only what it actually knows. */
export function mapBarcodeProduct(p) {
  if (!p || typeof p !== "object") return null;
  const name = safeText(p.name, 300);
  if (!name) return null;
  const id = safeText(p.code, 20);
  const out = { ...(id ? mapProduct({ basic: { productId: id, productShortName: name } }) : { name }) };
  if (WINE_TYPES.includes(p.type)) out.type = p.type;
  for (const key of ["producer", "supplier", "foodPairing", "country", "region", "subregion"]) {
    const value = safeText(p[key], 100);
    if (value) out[key] = value;
  }
  for (const [key] of TASTE_FIELDS) {
    const value = safeText(p[key], 1000);
    if (value) out[key] = value;
  }
  const grapes = (Array.isArray(p.grapes) ? p.grapes : []).map((g) => safeText(g, 100)).filter(Boolean);
  if (grapes.length) out.grapes = grapes.slice(0, 32);
  const alcoholPct = safeNumber(p.alcoholPct, { min: 0, max: 100 });
  if (alcoholPct != null) out.alcoholPct = alcoholPct;
  const vintage = safeNumber(p.vintage, { min: 1800, max: 2200, integer: true });
  if (vintage != null) out.vintage = vintage;
  const volumeLitre = safeNumber(p.volumeLitre, { min: 0.01, max: 100 });
  if (volumeLitre != null) out.volumeLitre = volumeLitre;
  const priceNOK = safeNumber(p.priceNOK, { min: 0.01, max: 1e9 });
  if (priceNOK != null) out.priceNOK = priceNOK;
  return out;
}

/**
 * One barcode at Vinmonopolet, through the Worker. Resolves to the form fields, or
 * null when the code is unknown there or the lookup is switched off.
 */
export async function lookupVinmonopoletBarcode(ean, signal) {
  try {
    const data = await proxyJson("barcode", { ean }, signal);
    return data?.found ? mapBarcodeProduct(data.product) : null;
  } catch (e) {
    if (e.code === 501 || e.code === "not_configured") return null;
    throw e;
  }
}

/** Extract the product array from whatever shape the API/proxy returns. */
function extractProducts(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.products)) return data.products;
  if (data && typeof data === "object" && data.basic) return [data];
  return [];
}

export function useVinmonopolet() {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const abortRef = useRef(null);

  const run = useCallback(async (term) => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);
    try {
      const mapped = await searchPhrase(term, async (q) =>
        extractProducts(await proxyJson("search", { q }, ctrl.signal))
          .map((p) => mapProduct(p))
          .filter(Boolean)
      );
      setResults(mapped);
      return mapped;
    } catch (e) {
      if (e.name === "AbortError") return [];
      setError(e);
      setResults([]);
      return [];
    } finally {
      if (abortRef.current === ctrl) setLoading(false);
    }
  }, []);

  const search = run;
  const clear = useCallback(() => {
    abortRef.current?.abort();
    setResults([]);
    setError(null);
    setLoading(false);
  }, []);

  return { results, loading, error, search, clear };
}
