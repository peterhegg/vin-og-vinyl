import { test } from "node:test";
import assert from "node:assert/strict";

import { filterVersions } from "./versionFilter.js";
import { projectRelease, projectVersions } from "../shared/discogsProjection.js";
import { recordsOfAlbum } from "../shared/localMatch.js";

const versions = [
  { id: 1, year: 1973, country: "UK", label: "Harvest", catalogNumber: "SHVL 804", formats: ["Vinyl", "LP"] },
  { id: 2, year: 1973, country: "Norway", label: "Harvest", catalogNumber: "7E 062-05249", formats: ["Vinyl"] },
  { id: 3, year: 2016, country: "Europe", label: "Pink Floyd Records", catalogNumber: "PFRLP8", formats: ["Vinyl"] },
];
const ids = (q) => filterVersions(versions, q).map((v) => v.id);

test("filterVersions ignores spaces and dashes in catalog numbers", () => {
  assert.deepEqual(ids("shvl804"), [1]);
  assert.deepEqual(ids("SHVL-804"), [1]);
  assert.deepEqual(ids("062 05249"), [2]);
});

test("filterVersions needs every word", () => {
  assert.deepEqual(ids("norway 1973"), [2]);
  assert.deepEqual(ids("1973"), [1, 2]);
  assert.deepEqual(ids("  "), [1, 2, 3]);
  assert.deepEqual(ids("norway 2016"), []);
});

test("projectVersions keeps only the fields the app uses", () => {
  const out = projectVersions({
    pagination: { page: 2, pages: 3 },
    versions: [
      {
        id: 7,
        released: "1973-03-24",
        country: "UK",
        label: "Harvest (2)",
        catno: "none",
        format: "LP, Album",
        major_formats: ["Vinyl"],
        thumb: "",
        resource_url: "x",
      },
      { label: "no id" },
    ],
  });
  assert.deepEqual(out, {
    page: 2,
    pages: 3,
    versions: [
      { id: 7, year: 1973, country: "UK", label: "Harvest", catalogNumber: "", formats: ["Vinyl", "LP", "Album"], hasImage: false },
    ],
  });
  assert.deepEqual(projectVersions(null), { versions: [], page: 1, pages: 1 });
});

test("projectRelease lists run-out strings only", () => {
  const out = projectRelease({
    id: 1,
    identifiers: [
      { type: "Matrix / Runout", value: " SHVL 804 A-2 ", description: "Side A" },
      { type: "Barcode", value: "5099902895017" },
      { type: "Matrix / Runout", value: "" },
    ],
    notes: "n".repeat(3000),
  });
  assert.deepEqual(out.runouts, [{ value: "SHVL 804 A-2", description: "Side A" }]);
  assert.equal(out.notes.length, 2000);
});

test("recordsOfAlbum finds other pressings, and tells same-named albums apart", () => {
  const mine = [
    { id: "a", artist: "Howard Shore", title: "The Fellowship Of The Ring", discogsMasterId: null },
    { id: "b", artist: "Peter Gabriel", title: "Peter Gabriel", discogsMasterId: 1 },
  ];
  const ids = (q) => recordsOfAlbum(mine, q).map((r) => r.id);
  assert.deepEqual(ids({ masterId: 7, artist: "Howard Shore (2)", title: "The Fellowship of the Ring" }), ["a"]);
  assert.deepEqual(ids({ masterId: 2, artist: "Peter Gabriel", title: "Peter Gabriel" }), []);
  assert.deepEqual(ids({ masterId: 1, artist: "", title: "" }), ["b"]);
  assert.deepEqual(ids({ artist: "", title: "" }), []);
});
