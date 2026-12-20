// How a record is written in the UI. Stored values are untouched.

import { RECORD_STATUS, musicYear } from "./recordSchema.js";

// The format a collector names first ("it's a 2xLP"); fall back to whatever is there.
const CARRIERS = ["3xLP", "2xLP", "LP", "Box", "12\"", "10\"", "7\""];
export const primaryFormat = (formats = []) => CARRIERS.find((c) => formats.includes(c)) || formats[0];

// "2001 (utg. 2025)" when this pressing is younger than the music.
const years = (r) =>
  r.originalYear && r.releaseYear && r.originalYear !== r.releaseYear
    ? `${r.originalYear} (utg. ${r.releaseYear})`
    : musicYear(r);

/** "1969 · Apple · LP · VG+" */
export const recordFacts = (r) =>
  [years(r), r.label, primaryFormat(r.formats), r.mediaCondition].filter(Boolean).join(" · ");

/** What tells a stored pressing from another one: "2025 · Europe · R1 48110 · VG+" */
export const pressingFacts = (r) =>
  [r.releaseYear, r.country, r.catalogNumber, r.mediaCondition].filter(Boolean).join(" · ") || "Ingen detaljer lagret";

/** The one badge a row may carry. */
export const recordBadge = (r) => (r.status === RECORD_STATUS.WISH ? "Ønskeliste" : null);
