// What the library holds, as the wizard shows it: counts of bottles, genres, decades.

import { foldText } from "../shared/localMatch.js";
import { inCellar, inMyWines, onWishList } from "../wine/wineSchema.js";
import { RECORD_STATUS, musicYear } from "../vinyl/recordSchema.js";
import { HIGH_SCORE, NO_GENRE } from "./plan.js";

/** Wines that "Hent fra listen" can draw on: tasted, scored 7 or more, no bottles at home. */
export const isTopWine = (w) => !inCellar(w) && !onWishList(w) && inMyWines(w) && (w.myScore ?? 0) >= HIGH_SCORE;

const byCountThenName = (a, b) => b.count - a.count || a.name.localeCompare(b.name, "nb");

export function libraryFacts({ wines = [], records = [] }, { wishlistRecords = true } = {}) {
  const eligible = records.filter((r) => r.status === RECORD_STATUS.OWNED || (wishlistRecords && r.status === RECORD_STATUS.WISH));
  const genres = new Map();
  const decades = new Map();
  const artists = new Map();
  let noGenre = 0;
  for (const r of eligible) {
    const labels = [...new Set([...(r.genres ?? []), ...(r.styles ?? [])])];
    if (!labels.length) noGenre += 1;
    const seen = new Set();
    for (const g of r.genres ?? []) {
      const key = foldText(g);
      if (seen.has(key)) continue;
      seen.add(key);
      genres.set(key, { name: g, count: (genres.get(key)?.count ?? 0) + 1 });
    }
    const year = musicYear(r);
    if (year != null) {
      const decade = Math.floor(year / 10) * 10;
      decades.set(decade, (decades.get(decade) ?? 0) + 1);
    }
    if (r.artist) artists.set(r.artist, (artists.get(r.artist) ?? 0) + 1);
  }
  const genreList = [...genres.values()].sort(byCountThenName);
  if (noGenre) genreList.push({ name: NO_GENRE, label: "Uten sjanger", count: noGenre });
  return {
    cellarBottles: wines.filter(inCellar).reduce((n, w) => n + w.quantity, 0),
    cellarWines: wines.filter(inCellar).length,
    topWines: wines.filter(isTopWine).length,
    ownedRecords: records.filter((r) => r.status === RECORD_STATUS.OWNED).length,
    wishRecords: records.filter((r) => r.status === RECORD_STATUS.WISH).length,
    genres: genreList,
    decades: [...decades.entries()].map(([decade, count]) => ({ decade, count })).sort((a, b) => a.decade - b.decade),
    artists: [...artists.entries()].map(([name, count]) => ({ name, count })).sort(byCountThenName).slice(0, 12),
  };
}
