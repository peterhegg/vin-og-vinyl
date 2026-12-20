import { test } from "node:test";
import assert from "node:assert/strict";

import { toSeconds, formatSeconds, playingTimeText, bySide } from "./tracklist.js";
import { createRecord } from "./recordSchema.js";
import { projectRelease } from "../shared/discogsProjection.js";

const t = (position, duration, extra = {}) => ({ position, title: position, duration, heading: false, ...extra });

test("durations are read and written", () => {
  assert.equal(toSeconds("4:32"), 272);
  assert.equal(toSeconds("1:02:10"), 3730);
  assert.equal(toSeconds(""), null);
  assert.equal(toSeconds("4:75"), null);
  assert.equal(formatSeconds(272), "4:32");
  assert.equal(formatSeconds(3730), "1:02:10");
});

test("playing time says when tracks lack a duration", () => {
  assert.equal(playingTimeText([t("A1", "1:00"), t("A2", "2:00")]), "3:00");
  assert.equal(playingTimeText([t("A1", "1:00"), t("A2", "")]), "minst 1:00 (1 spor uten tid)");
  assert.equal(playingTimeText([t("A1", "")]), null);
});

test("tracks are grouped by side, headings with the track after them", () => {
  const heading = { position: "", title: "Part two", duration: "", heading: true };
  const groups = bySide([t("A1", ""), t("A2", ""), heading, t("B1", ""), t("C", "")]);
  assert.deepEqual(
    groups.map((g) => [g.side, g.tracks.map((x) => x.title)]),
    [["A", ["A1", "A2"]], ["B", ["Part two", "B1"]], ["C", ["C"]]]
  );
  assert.deepEqual(bySide([t("1", ""), t("2", "")]).map((g) => g.side), [null]);
});

test("release details survive projection and the record gate", () => {
  const release = projectRelease({
    id: 1,
    released: "2025-10-03",
    tracklist: [
      { type_: "track", position: "A1", title: "One", duration: "3:00", extraartists: [{ role: "Vocals", name: "Enya (2)" }] },
      { type_: "index", title: "Suite", sub_tracks: [{ position: "A2", title: "Two", duration: "2:00" }] },
    ],
    extraartists: [{ name: "Howard Shore", role: "Composed By" }, { role: "no name" }],
    companies: [{ name: "Optimal Media GmbH", entity_type_name: "Pressed By" }],
    community: { have: 10, want: 2, rating: { average: 4.5, count: 4 } },
  });
  assert.deepEqual(release.community, { have: 10, want: 2, votes: 4, rating: 4.5 });
  const record = createRecord({ artist: "A", title: "B", ...release });
  assert.deepEqual(record.tracks.map((x) => [x.title, x.heading]), [["One", false], ["Suite", true], ["Two", false]]);
  assert.equal(record.tracks[0].credits, "Vocals: Enya");
  assert.deepEqual(record.credits, [{ name: "Howard Shore", role: "Composed By" }]);
  assert.deepEqual(record.companies, [{ name: "Optimal Media GmbH", role: "Pressed By" }]);
  assert.equal(record.releasedDate, "2025-10-03");
  assert.deepEqual(createRecord({ tracks: "x", credits: [null, {}] }).tracks, []);
});
