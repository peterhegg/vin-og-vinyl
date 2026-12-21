import { test } from "node:test";
import assert from "node:assert/strict";

import { recordMatches, facetOptions, decadeOf, decadeLabel, UNKNOWN_DECADE } from "./recordFacets.js";

const rec = (id, extra) => ({ id, status: "owned", genres: [], styles: [], formats: [], ...extra });
const records = [
  rec("a", { artist: "Miles Davis", title: "Kind of Blue", genres: ["Jazz"], styles: ["Modal"], originalYear: 1959, releaseYear: 1998, label: "Columbia", formats: ["LP"], mediaCondition: "NM" }),
  rec("b", { artist: "Miles Davis", title: "Bitches Brew", genres: ["Jazz", "Rock"], releaseYear: 1970, label: "Columbia", formats: ["2xLP"], mediaCondition: "VG" }),
  rec("c", { artist: "Björk", title: "Homogenic", genres: ["Electronic"], releaseYear: 1997, label: "One Little Indian", formats: ["LP"], mediaCondition: "VG+" }),
  rec("d", { artist: "Åge Aleksandersen", title: "Fire", genres: ["Rock"], releaseYear: 1979, status: "wishlist" }),
  rec("e", { artist: "Unknown Band", title: "Demo", genres: ["Rock"] }),
];
const ids = (filters) => records.filter((r) => recordMatches(r, filters)).map((r) => r.id);

test("no filters matches everything", () => {
  assert.deepEqual(ids({}), ["a", "b", "c", "d", "e"]);
  assert.deepEqual(ids({ artists: [], genres: [] }), ["a", "b", "c", "d", "e"]);
});

test("artist: one and several picked values", () => {
  assert.deepEqual(ids({ artists: ["Miles Davis"] }), ["a", "b"]);
  assert.deepEqual(ids({ artists: ["Miles Davis", "Björk"] }), ["a", "b", "c"]);
});

test("artist matching ignores case and accents but needs the whole name", () => {
  assert.deepEqual(ids({ artists: ["bjork"] }), ["c"]);
  assert.deepEqual(ids({ artists: ["Miles"] }), []);
});

test("genre: a record with several genres matches any of them", () => {
  assert.deepEqual(ids({ genres: ["Rock"] }), ["b", "d", "e"]);
  assert.deepEqual(ids({ genres: ["Jazz", "Electronic"] }), ["a", "b", "c"]);
});

test("decade comes from the original year, then the release year", () => {
  assert.equal(decadeOf(records[0]), 1950); // original 1959, reissued 1998
  assert.equal(decadeOf(records[1]), 1970);
  assert.deepEqual(ids({ decades: [1950] }), ["a"]);
  assert.deepEqual(ids({ decades: [1970, 1990] }), ["b", "c", "d"]);
  assert.deepEqual(ids({ decades: [1970] }), ["b", "d"]);
});

test("unknown year has its own decade value", () => {
  assert.equal(decadeOf(records[4]), UNKNOWN_DECADE);
  assert.deepEqual(ids({ decades: [UNKNOWN_DECADE] }), ["e"]);
  assert.deepEqual(ids({ decades: [UNKNOWN_DECADE, 1950] }), ["a", "e"]);
  assert.equal(decadeLabel(UNKNOWN_DECADE), "Ukjent år");
  assert.equal(decadeLabel(1970), "1970-tallet");
});

test("different facets combine with AND", () => {
  assert.deepEqual(ids({ artists: ["Miles Davis"], genres: ["Rock"] }), ["b"]);
  assert.deepEqual(ids({ genres: ["Rock"], decades: [1970] }), ["b", "d"]);
  assert.deepEqual(ids({ genres: ["Jazz"], decades: [1990] }), []);
});

test("facets combine with status, minimum condition and search", () => {
  assert.deepEqual(ids({ genres: ["Rock"], status: "wishlist" }), ["d"]);
  assert.deepEqual(ids({ artists: ["Miles Davis"], condition: "NM" }), ["a"]);
  assert.deepEqual(ids({ condition: "VG+" }), ["a", "c"]);
  assert.deepEqual(ids({ genres: ["Jazz"], search: "bitches" }), ["b"]);
});

test("facetOptions: artists alphabetical (Norwegian order) with counts", () => {
  const opts = facetOptions(records, {}, "artists");
  assert.deepEqual(opts.map((o) => o.label), ["Åge Aleksandersen", "Björk", "Miles Davis", "Unknown Band"].sort((x, y) => x.localeCompare(y, "no", { sensitivity: "base" })));
  assert.equal(opts.find((o) => o.value === "Miles Davis").count, 2);
});

test("facetOptions: genres counted per record", () => {
  const opts = facetOptions(records, {}, "genres");
  const count = Object.fromEntries(opts.map((o) => [o.value, o.count]));
  assert.deepEqual(count, { Electronic: 1, Jazz: 2, Rock: 3 });
});

test("facetOptions: decades newest first, unknown last, labelled", () => {
  const opts = facetOptions(records, {}, "decades");
  assert.deepEqual(opts.map((o) => o.value), [1990, 1970, 1950, UNKNOWN_DECADE]);
  assert.deepEqual(opts.map((o) => o.count), [1, 2, 1, 1]);
  assert.equal(opts.at(-1).label, "Ukjent år");
});

test("facetOptions respects the other filters but not its own", () => {
  // Only rock records: artists offered are those with a rock record.
  const artists = facetOptions(records, { genres: ["Rock"] }, "artists").map((o) => o.value);
  assert.deepEqual(artists.sort(), ["Miles Davis", "Unknown Band", "Åge Aleksandersen"].sort());
  // Picking Rock does not hide Jazz from the genre list.
  const genres = facetOptions(records, { genres: ["Rock"] }, "genres").map((o) => o.value);
  assert.ok(genres.includes("Jazz") && genres.includes("Rock"));
});

test("facetOptions keeps picked values at zero so they can be unpicked", () => {
  const opts = facetOptions(records, { artists: ["Björk"], decades: [1950] }, "artists");
  const bjork = opts.find((o) => o.value === "Björk");
  assert.equal(bjork.count, 0);
});

test("facetOptions follows the search and status", () => {
  const opts = facetOptions(records, { search: "blue" }, "artists");
  assert.deepEqual(opts.map((o) => o.value), ["Miles Davis"]);
  assert.deepEqual(facetOptions(records, { status: "wishlist" }, "decades").map((o) => o.value), [1970]);
});

test("facetOptions merges spellings that differ only in case and ignores blanks", () => {
  const rs = [rec("x", { artist: "ABBA" }), rec("y", { artist: "abba" }), rec("z", { artist: "  " })];
  const opts = facetOptions(rs, {}, "artists");
  assert.equal(opts.length, 1);
  assert.equal(opts[0].count, 2);
});

test("unknown facet key gives no options", () => {
  assert.deepEqual(facetOptions(records, {}, "nope"), []);
});
