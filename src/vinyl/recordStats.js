// What the statistics screen says about the records. Pure, so it can be run in Node.

import { GOLDMINE, GOLDMINE_LABEL, RECORD_STATUS, musicYear } from "./recordSchema.js";
import { primaryFormat } from "./recordText.js";
import { countValues, ratingSummary, valueSummary } from "../shared/stats.js";

/** Records per decade of the music, oldest first. */
function decades(records) {
  const { rows, missing } = countValues(records, (r) => {
    const year = musicYear(r);
    return year == null ? null : `${Math.floor(year / 10) * 10}-tallet`;
  });
  return { rows: rows.sort((a, b) => a.label.localeCompare(b.label)), missing };
}

/** Media grades in Goldmine order, best first. */
function grades(records) {
  const rows = GOLDMINE.map((g) => ({
    label: GOLDMINE_LABEL[g],
    count: records.filter((r) => r.mediaCondition === g).length,
  })).filter((row) => row.count > 0);
  return { rows, missing: records.length - rows.reduce((sum, row) => sum + row.count, 0) };
}

/** The wish list is not part of the collection: it is only counted. */
export function recordStats(records) {
  const own = records.filter((r) => r.status !== RECORD_STATUS.WISH);
  return {
    count: own.length,
    wish: records.length - own.length,
    rating: ratingSummary(own, (r) => r.myRating),
    estimated: valueSummary(own, (r) => r.estimatedValueNOK),
    paid: valueSummary(own, (r) => r.purchasePriceNOK),
    genres: countValues(own, (r) => r.genres),
    styles: countValues(own, (r) => r.styles),
    decades: decades(own),
    formats: countValues(own, (r) => primaryFormat(r.formats)),
    grades: grades(own),
    countries: countValues(own, (r) => r.country),
  };
}
