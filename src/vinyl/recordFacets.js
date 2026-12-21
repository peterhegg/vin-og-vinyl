// Pure filter logic for the vinyl list: which records match, and which values a
// filter can offer. No React, no IndexedDB, so it runs in Node tests.
//
// Filters are stored as arrays of picked values (`artists: ["Miles Davis"]`).
// A record matches a facet when it has any one of the picked values (OR inside
// a facet); different facets must all match (AND between facets).

import { foldText as fold, matchesAllWords } from "../shared/localMatch.js";
import { facetText as text, facetTextList as textList, matchesFacets, countFacetValues, byLabel } from "../shared/facets.js";
import { musicYear, GOLDMINE_RANK } from "./recordSchema.js";

/** Filter value for records without a year. */
export const UNKNOWN_DECADE = "unknown";

export const decadeLabel = (d) => (d === UNKNOWN_DECADE ? "Ukjent år" : `${d}-tallet`);

/** Decade of the music (1970 for 1974), or UNKNOWN_DECADE. */
export function decadeOf(record) {
  const y = musicYear(record);
  return y == null ? UNKNOWN_DECADE : Math.floor(y / 10) * 10;
}

/**
 * The facets a user can filter on, in the order the dropdown lists them.
 * (Media condition comes last; it is a minimum grade, not a set of values.)
 */
export const FACETS = [
  { key: "artists", label: "Artist", valuesOf: (r) => textList([r.artist]) },
  { key: "genres", label: "Sjanger", valuesOf: (r) => textList(r.genres) },
  { key: "styles", label: "Stil", valuesOf: (r) => textList(r.styles) },
  { key: "labels", label: "Plateselskap", valuesOf: (r) => textList([r.label]) },
  { key: "formats", label: "Format", valuesOf: (r) => textList(r.formats) },
  { key: "decades", label: "Tiår", valuesOf: (r) => [decadeOf(r)] },
];

export const FACET_KEYS = FACETS.map((f) => f.key);

/** Everything the free-text search looks through, folded (K-08). */
export function recordSearchText(r) {
  return [
    r.artist, r.title, r.label, r.catalogNumber, r.pressingNote, r.myNotes, r.country,
    r.releaseYear, r.originalYear, r.storageLocation, r.barcode,
    ...(r.genres || []), ...(r.styles || []), ...(r.formats || []),
    ...(r.tracks || []).map((t) => t.title), ...(r.credits || []).map((c) => c.name),
  ]
    .map(fold)
    .join(" ");
}

/**
 * Does `record` pass the filters? `skip` names one facet key to ignore, which is
 * how a facet counts its own values without hiding its siblings.
 */
export function recordMatches(record, filters = {}, skip = null) {
  const { status, condition, search } = filters;
  if (status && record.status !== status) return false;
  if (!matchesFacets(record, FACETS, filters, skip)) return false;
  if (condition) {
    const rank = GOLDMINE_RANK[record.mediaCondition];
    if (rank == null || rank > GOLDMINE_RANK[condition]) return false;
  }
  if (search && !matchesAllWords(recordSearchText(record), search)) return false;
  return true;
}

/**
 * The values `facetKey` can offer, with how many records each would show given
 * every other filter. Values already picked stay listed even at zero, so they
 * can be unpicked. Artists, genres and the like are alphabetical; decades run
 * newest first with "Ukjent år" last.
 * @returns {{ value: string|number, label: string, count: number }[]}
 */
export function facetOptions(records, filters, facetKey) {
  const isDecade = facetKey === "decades";
  const rank = (v) => (v.value === UNKNOWN_DECADE ? -Infinity : v.value);
  return countFacetValues({
    records,
    facets: FACETS,
    filters,
    facetKey,
    matches: recordMatches,
    labelOf: isDecade ? decadeLabel : undefined,
    compare: isDecade ? (a, b) => rank(b) - rank(a) : byLabel,
  });
}
