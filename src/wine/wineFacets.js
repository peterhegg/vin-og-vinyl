// Pure filter logic for the wine lists: which wines match, and which values a
// filter can offer. No React, no IndexedDB, so it runs in Node tests.
//
// Value filters are arrays of picked values (`countries: ["Italia"]`): a wine
// matches a facet when it has any one of them; different facets must all match.
// Three filters are thresholds, not value sets, and come last: `minScore`
// (my rating, at least), `maxPrice` (NOK, at most) and `wantAgain` (a flag).

import { foldText as fold, matchesAllWords } from "../shared/localMatch.js";
import { facetTextList as textList, matchesFacets, countFacetValues, byLabel } from "../shared/facets.js";
import { WINE_TYPES } from "./wineSchema.js";

/** Filter value for wines without a vintage. */
export const UNKNOWN_VINTAGE = "unknown";

export const vintageLabel = (v) => (v === UNKNOWN_VINTAGE ? "Uten årgang" : String(v));
export const decadeLabel = (d) => (d === UNKNOWN_VINTAGE ? "Uten årgang" : `${d}-tallet`);

const vintageOf = (w) => (Number.isFinite(w.vintage) ? w.vintage : UNKNOWN_VINTAGE);
const decadeOf = (w) => (Number.isFinite(w.vintage) ? Math.floor(w.vintage / 10) * 10 : UNKNOWN_VINTAGE);

/**
 * The facets a user can filter on, in the order the dropdown lists them. The
 * threshold filters (score, price) come after these.
 */
export const WINE_FACETS = [
  { key: "types", label: "Type", valuesOf: (w) => textList([w.type]) },
  { key: "countries", label: "Land", valuesOf: (w) => textList([w.country]) },
  { key: "regions", label: "Region", valuesOf: (w) => textList([w.region]) },
  { key: "grapes", label: "Drue", valuesOf: (w) => textList(w.grapes) },
  { key: "producers", label: "Produsent", valuesOf: (w) => textList([w.producer]) },
  { key: "suppliers", label: "Leverandør", valuesOf: (w) => textList([w.supplier]) },
  { key: "vintages", label: "Årgang", valuesOf: (w) => [vintageOf(w)] },
  { key: "decades", label: "Tiår", valuesOf: (w) => [decadeOf(w)] },
];

export const WINE_FACET_KEYS = WINE_FACETS.map((f) => f.key);

/** Everything the free-text search looks through, folded (K-08). */
export function wineSearchText(w) {
  return [
    w.name, w.producer, w.supplier, w.country, w.region, w.subregion, w.type,
    w.vintage, w.cellarLocation, w.barcode, w.myNotes, ...(w.grapes || []),
  ]
    .map(fold)
    .join(" ");
}

/**
 * Does `wine` pass the filters? `skip` names one facet key to ignore, which is
 * how a facet counts its own values without hiding its siblings. The list a
 * wine is in (`filters.list`) is not part of this; callers pick the list.
 */
export function wineMatches(wine, filters = {}, skip = null) {
  const { wantAgain, minScore, maxPrice, search } = filters;
  if (wantAgain && !wine.wantAgain) return false;
  if (!matchesFacets(wine, WINE_FACETS, filters, skip)) return false;
  if (minScore != null && !(wine.myScore != null && wine.myScore >= minScore)) return false;
  if (maxPrice != null && !(wine.priceNOK != null && wine.priceNOK <= maxPrice)) return false;
  if (search && !matchesAllWords(wineSearchText(wine), search)) return false;
  return true;
}

const typeRank = (label) => {
  const i = WINE_TYPES.indexOf(label);
  return i === -1 ? WINE_TYPES.length : i;
};

/**
 * The values `facetKey` can offer, with how many wines each would show given
 * every other filter. Values already picked stay listed even at zero. Types
 * follow the wine list's own order, vintages and decades run newest first with
 * "Uten årgang" last, the rest are alphabetical.
 * @returns {{ value: string|number, label: string, count: number }[]}
 */
export function wineFacetOptions(wines, filters, facetKey) {
  const byYear = (a, b) => {
    const rank = (v) => (v.value === UNKNOWN_VINTAGE ? -Infinity : v.value);
    return rank(b) - rank(a);
  };
  const config = {
    types: { compare: (a, b) => typeRank(a.label) - typeRank(b.label) || byLabel(a, b) },
    vintages: { labelOf: vintageLabel, compare: byYear },
    decades: { labelOf: decadeLabel, compare: byYear },
  }[facetKey];
  return countFacetValues({
    records: wines,
    facets: WINE_FACETS,
    filters,
    facetKey,
    matches: wineMatches,
    labelOf: config?.labelOf,
    compare: config?.compare ?? byLabel,
  });
}

/** Minimum scores the filter offers: the rating runs 1–10. */
export const SCORE_STEPS = [5, 6, 7, 8, 9, 10];

/** Price ceilings (NOK) the filter offers. */
export const PRICE_STEPS = [150, 200, 300, 400, 500, 750, 1000, 1500, 2000];
