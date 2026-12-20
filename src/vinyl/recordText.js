// How a record is written in the UI. Stored values are untouched.

import { RECORD_STATUS, musicYear } from "./recordSchema.js";

// The format a collector names first ("it's a 2xLP"); fall back to whatever is there.
const CARRIERS = ["3xLP", "2xLP", "LP", "Box", "12\"", "10\"", "7\""];
export const primaryFormat = (formats = []) => CARRIERS.find((c) => formats.includes(c)) || formats[0];

/** "1969 · Apple · LP · VG+" */
export const recordFacts = (r) =>
  [musicYear(r), r.label, primaryFormat(r.formats), r.mediaCondition].filter(Boolean).join(" · ");

/** The one badge a row may carry. */
export const recordBadge = (r) => (r.status === RECORD_STATUS.WISH ? "Ønskeliste" : null);
