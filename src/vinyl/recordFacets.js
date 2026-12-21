// Pure filter logic for the vinyl list: which records match, and which values a
// filter can offer. No React, no IndexedDB, so it runs in Node tests.
//
// Filters are stored as arrays of picked values (`artists: ["Miles Davis"]`).
// A record matches a facet when it has any one of the picked values (OR inside
// a facet); different facets must all match (AND between facets).

import { foldText as fold, matchesAllWords } from "../shared/localMatch.js";
import { musicYear, GOLDMINE_RANK } from "./recordSchema.js";

/** Filter value for records without a year. */
export const UNKNOWN_DECADE = "unknown";

export const decadeLabel = (d) => (d === UNKNOWN_DECADE ? "Ukjent år" : `${d}-tallet`);

/** Decade of the music (1970 for 1974), or UNKNOWN_DECADE. */
export function decadeOf(record) {
  const y = musicYear(record);
  return y == null ? UNKNOWN_DECADE : Math.floor(y / 10) * 10;
}

const text = (v) => (typeof v === "string" ? v.trim() : "");
const textList = (list) => (Array.isArray(list) ? list : []).map(text).filter(Boolean);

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

const keyOf = (v) => (typeof v === "number" ? v : fold(v));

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
  for (const facet of FACETS) {
    if (facet.key === skip) continue;
    const picked = filters[facet.key];
    if (!picked || picked.length === 0) continue;
    const have = new Set(facet.valuesOf(record).map(keyOf));
    if (!picked.some((p) => have.has(keyOf(p)))) return false;
  }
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
  const facet = FACETS.find((f) => f.key === facetKey);
  if (!facet) return [];
  const byKey = new Map();
  const add = (value, count) => {
    const k = keyOf(value);
    const hit = byKey.get(k);
    if (hit) hit.count += count;
    else byKey.set(k, { value, label: facetKey === "decades" ? decadeLabel(value) : value, count });
  };
  for (const r of records) {
    if (!recordMatches(r, filters, facetKey)) continue;
    // A record counts once per value, even if it lists the same one twice.
    const seen = new Set();
    for (const v of facet.valuesOf(r)) {
      const k = keyOf(v);
      if (seen.has(k)) continue;
      seen.add(k);
      add(v, 1);
    }
  }
  for (const p of filters[facetKey] || []) {
    if (!byKey.has(keyOf(p))) add(p, 0);
  }
  const out = [...byKey.values()];
  if (facetKey === "decades") {
    const rank = (v) => (v.value === UNKNOWN_DECADE ? -Infinity : v.value);
    return out.sort((a, b) => rank(b) - rank(a));
  }
  return out.sort((a, b) => a.label.localeCompare(b.label, "no", { sensitivity: "base" }));
}
