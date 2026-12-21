// Generic multi-value filters ("facets") shared by the wine and vinyl lists.
// Pure functions: no React, no IndexedDB, so they run in Node tests.
//
// A facet is { key, label, valuesOf(record) -> value[] }. Filters store the
// picked values per facet key (`artists: ["Miles Davis"]`). A record matches a
// facet when it has any one of the picked values (OR inside a facet); different
// facets must all match (AND between facets).

import { foldText as fold } from "./localMatch.js";

/** Values compare folded (case and accents); numbers compare as they are. */
export const facetValueKey = (v) => (typeof v === "number" ? v : fold(v));

/** Trimmed text, or "" for anything that is not a string. */
export const facetText = (v) => (typeof v === "string" ? v.trim() : "");

/** Trimmed, non-empty strings of a list; anything else gives []. */
export const facetTextList = (list) => (Array.isArray(list) ? list : []).map(facetText).filter(Boolean);

/** Does `record` pass every facet's picked values? `skip` names one facet key to ignore. */
export function matchesFacets(record, facets, filters = {}, skip = null) {
  for (const facet of facets) {
    if (facet.key === skip) continue;
    const picked = filters[facet.key];
    if (!picked || picked.length === 0) continue;
    const have = new Set(facet.valuesOf(record).map(facetValueKey));
    if (!picked.some((p) => have.has(facetValueKey(p)))) return false;
  }
  return true;
}

/**
 * The values `facetKey` can offer, with how many records each would show given
 * every other filter (`matches(record, filters, skipKey)`). Values already
 * picked stay listed even at zero, so they can be unpicked. A record counts once
 * per value, even if it lists the same one twice.
 * `labelOf(value)` gives the text shown; `compare(a, b)` orders the options.
 * @returns {{ value: string|number, label: string, count: number }[]}
 */
export function countFacetValues({ records, facets, filters, facetKey, matches, labelOf = (v) => v, compare }) {
  const facet = facets.find((f) => f.key === facetKey);
  if (!facet) return [];
  const byKey = new Map();
  const add = (value, count) => {
    const k = facetValueKey(value);
    const hit = byKey.get(k);
    if (hit) hit.count += count;
    else byKey.set(k, { value, label: labelOf(value), count });
  };
  for (const r of records) {
    if (!matches(r, filters, facetKey)) continue;
    const seen = new Set();
    for (const v of facet.valuesOf(r)) {
      const k = facetValueKey(v);
      if (seen.has(k)) continue;
      seen.add(k);
      add(v, 1);
    }
  }
  for (const p of filters[facetKey] || []) {
    if (!byKey.has(facetValueKey(p))) add(p, 0);
  }
  return [...byKey.values()].sort(compare ?? byLabel);
}

/** Alphabetical in Norwegian order (å last), ignoring case and accents. */
export const byLabel = (a, b) => a.label.localeCompare(b.label, "no", { sensitivity: "base" });
