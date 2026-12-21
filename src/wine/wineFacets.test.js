import { test } from "node:test";
import assert from "node:assert/strict";

import { wineMatches, wineFacetOptions, UNKNOWN_VINTAGE, vintageLabel, decadeLabel } from "./wineFacets.js";
import { filterAndSortWines, SORT } from "./useWineDB.js";
import { createWine, WINE_LIST } from "./wineSchema.js";

const wine = (id, extra) => createWine({ id, quantity: 1, addedAt: "2026-01-01T00:00:00.000Z", ...extra });
const wines = [
  wine("a", { name: "Barolo Bussia", type: "Rødvin", country: "Italia", region: "Piemonte", grapes: ["Nebbiolo"], producer: "Prunotto", supplier: "Vinunic", vintage: 2016, myScore: 9, priceNOK: 450 }),
  wine("b", { name: "Chianti Classico", type: "Rødvin", country: "Italia", region: "Toscana", grapes: ["Sangiovese", "Canaiolo"], producer: "Fontodi", vintage: 2019, myScore: 7, priceNOK: 250, wantAgain: true }),
  wine("c", { name: "Chablis", type: "Hvitvin", country: "Frankrike", region: "Bourgogne", grapes: ["Chardonnay"], producer: "Fèvre", vintage: 2020, myScore: 8 }),
  wine("d", { name: "Rosé", type: "Rosévin", country: "Frankrike", region: "Provence", grapes: ["Grenache", "Cinsault"], vintage: 2021, priceNOK: 180 }),
  wine("e", { name: "Cava", type: "Musserende", country: "Spania", grapes: [], priceNOK: 150 }), // no vintage, score, region
  wine("f", { name: "Wish Riesling", type: "Hvitvin", country: "Tyskland", grapes: ["Riesling"], vintage: 2016, status: "ønske", quantity: 0, priceNOK: 300 }),
];
const ids = (filters) => wines.filter((w) => wineMatches(w, filters)).map((w) => w.id);

test("no filters matches everything", () => {
  assert.deepEqual(ids({}), ["a", "b", "c", "d", "e", "f"]);
  assert.deepEqual(ids({ types: [], countries: [], minScore: undefined }), ["a", "b", "c", "d", "e", "f"]);
});

test("one and several picked values (OR inside a facet)", () => {
  assert.deepEqual(ids({ countries: ["Italia"] }), ["a", "b"]);
  assert.deepEqual(ids({ countries: ["Italia", "Spania"] }), ["a", "b", "e"]);
  assert.deepEqual(ids({ types: ["Hvitvin", "Rosévin"] }), ["c", "d", "f"]);
});

test("matching ignores case and accents but needs the whole value", () => {
  assert.deepEqual(ids({ types: ["rosevin"] }), ["d"]);
  assert.deepEqual(ids({ producers: ["fevre"] }), ["c"]);
  assert.deepEqual(ids({ countries: ["Ital"] }), []);
});

test("grapes: a wine with several grapes matches any of them", () => {
  assert.deepEqual(ids({ grapes: ["Canaiolo"] }), ["b"]);
  assert.deepEqual(ids({ grapes: ["Sangiovese", "Nebbiolo"] }), ["a", "b"]);
});

test("region, producer and supplier", () => {
  assert.deepEqual(ids({ regions: ["Toscana"] }), ["b"]);
  assert.deepEqual(ids({ producers: ["Prunotto", "Fontodi"] }), ["a", "b"]);
  assert.deepEqual(ids({ suppliers: ["Vinunic"] }), ["a"]);
});

test("vintage and decade, with their own value for no vintage", () => {
  assert.deepEqual(ids({ vintages: [2016] }), ["a", "f"]);
  assert.deepEqual(ids({ vintages: [2016, 2021] }), ["a", "d", "f"]);
  assert.deepEqual(ids({ decades: [2010] }), ["a", "b", "f"]);
  assert.deepEqual(ids({ decades: [2020] }), ["c", "d"]);
  assert.deepEqual(ids({ vintages: [UNKNOWN_VINTAGE] }), ["e"]);
  assert.deepEqual(ids({ decades: [UNKNOWN_VINTAGE, 2020] }), ["c", "d", "e"]);
  assert.equal(vintageLabel(UNKNOWN_VINTAGE), "Uten årgang");
  assert.equal(decadeLabel(2010), "2010-tallet");
});

test("minimum score hides unrated wines", () => {
  assert.deepEqual(ids({ minScore: 8 }), ["a", "c"]);
  assert.deepEqual(ids({ minScore: 5 }), ["a", "b", "c"]);
  assert.deepEqual(ids({ minScore: 10 }), []);
});

test("maximum price hides wines without a price", () => {
  assert.deepEqual(ids({ maxPrice: 250 }), ["b", "d", "e"]);
  assert.deepEqual(ids({ maxPrice: 150 }), ["e"]);
  assert.deepEqual(ids({ maxPrice: 1000 }), ["a", "b", "d", "e", "f"]);
});

test("different filters combine with AND, also with the flag and search", () => {
  assert.deepEqual(ids({ countries: ["Italia"], types: ["Rødvin"], minScore: 8 }), ["a"]);
  assert.deepEqual(ids({ countries: ["Italia"], wantAgain: true }), ["b"]);
  assert.deepEqual(ids({ decades: [2010], maxPrice: 300 }), ["b", "f"]);
  assert.deepEqual(ids({ types: ["Hvitvin"], search: "riesling" }), ["f"]);
  assert.deepEqual(ids({ countries: ["Frankrike"], minScore: 9 }), []);
});

test("an unknown picked value matches nothing and does not throw", () => {
  assert.deepEqual(ids({ countries: ["Atlantis"] }), []);
  assert.deepEqual(ids({ vintages: [1850] }), []);
});

test("wineFacetOptions: counts per wine, alphabetical (Norwegian order)", () => {
  const countries = wineFacetOptions(wines, {}, "countries");
  assert.deepEqual(
    Object.fromEntries(countries.map((o) => [o.value, o.count])),
    { Frankrike: 2, Italia: 2, Spania: 1, Tyskland: 1 }
  );
  assert.deepEqual(countries.map((o) => o.value), ["Frankrike", "Italia", "Spania", "Tyskland"]);
  const grapes = wineFacetOptions(wines, {}, "grapes");
  assert.equal(grapes.find((o) => o.value === "Nebbiolo").count, 1);
  assert.equal(grapes.length, 7);
});

test("wineFacetOptions: types follow the wine list's order", () => {
  assert.deepEqual(wineFacetOptions(wines, {}, "types").map((o) => o.value), ["Rødvin", "Hvitvin", "Rosévin", "Musserende"]);
});

test("wineFacetOptions: vintages and decades newest first, unknown last", () => {
  const vintages = wineFacetOptions(wines, {}, "vintages");
  assert.deepEqual(vintages.map((o) => o.value), [2021, 2020, 2019, 2016, UNKNOWN_VINTAGE]);
  assert.deepEqual(vintages.map((o) => o.count), [1, 1, 1, 2, 1]);
  assert.equal(vintages.at(-1).label, "Uten årgang");
  const decades = wineFacetOptions(wines, {}, "decades");
  assert.deepEqual(decades.map((o) => o.value), [2020, 2010, UNKNOWN_VINTAGE]);
  assert.deepEqual(decades.map((o) => o.label), ["2020-tallet", "2010-tallet", "Uten årgang"]);
});

test("wineFacetOptions respects the other filters but not its own", () => {
  const regions = wineFacetOptions(wines, { countries: ["Italia"] }, "regions").map((o) => o.value);
  assert.deepEqual(regions, ["Piemonte", "Toscana"]);
  const countries = wineFacetOptions(wines, { countries: ["Italia"] }, "countries").map((o) => o.value);
  assert.ok(countries.includes("Italia") && countries.includes("Frankrike"));
  // Thresholds and search narrow the counts too.
  assert.deepEqual(wineFacetOptions(wines, { minScore: 8 }, "countries").map((o) => o.value), ["Frankrike", "Italia"]);
  assert.deepEqual(wineFacetOptions(wines, { maxPrice: 200 }, "types").map((o) => o.value), ["Rosévin", "Musserende"]);
  assert.deepEqual(wineFacetOptions(wines, { search: "chab" }, "producers").map((o) => o.value), ["Fèvre"]);
});

test("wineFacetOptions keeps picked values at zero so they can be unpicked", () => {
  const opts = wineFacetOptions(wines, { countries: ["Spania"], types: ["Rødvin"] }, "countries");
  assert.equal(opts.find((o) => o.value === "Spania").count, 0);
  const ghost = wineFacetOptions(wines, { grapes: ["Merlot"] }, "grapes");
  assert.equal(ghost.find((o) => o.value === "Merlot").count, 0);
});

test("wineFacetOptions merges spellings that differ only in case and ignores blanks", () => {
  const ws = [wine("x", { producer: "ABBA" }), wine("y", { producer: "abba" }), wine("z", { producer: "  " })];
  const opts = wineFacetOptions(ws, {}, "producers");
  assert.equal(opts.length, 1);
  assert.equal(opts[0].count, 2);
});

test("unknown facet key gives no options", () => {
  assert.deepEqual(wineFacetOptions(wines, {}, "nope"), []);
});

test("filters work together with the three lists and sorting", () => {
  const out = (filters) => filterAndSortWines(wines, filters).map((w) => w.id);
  assert.deepEqual(out({ list: WINE_LIST.CELLAR, countries: ["Italia", "Spania"], sort: SORT.NAME_ASC }), ["a", "e", "b"]);
  assert.deepEqual(out({ list: WINE_LIST.WISH, types: ["Hvitvin"] }), ["f"]);
  assert.deepEqual(out({ list: WINE_LIST.WISH, types: ["Rødvin"] }), []);
  assert.deepEqual(out({ list: WINE_LIST.MINE, minScore: 8, sort: SORT.SCORE_DESC }), ["a", "c"]);
  // Counts per list, as the tabs show them: the filter is the same, the list differs.
  const matching = filterAndSortWines(wines, { decades: [2010] });
  assert.equal(matching.filter((w) => w.quantity > 0).length, 2);
});
