import { test } from "node:test";
import assert from "node:assert/strict";
import { STEP, moodTimes, stepCounter, wizardSteps } from "./wizard.js";
import { libraryFacts } from "./library.js";
import { formatTime, parseTime, NO_GENRE } from "./plan.js";
import { library } from "./testLibrary.js";

test("the counter counts the steps shown for the choice on the first screen", () => {
  const both = wizardSteps({ parts: "both", buyBottles: 1 });
  assert.equal(both.length, 9);
  assert.equal(stepCounter({ parts: "both", buyBottles: 1 }, 0).current, 2);
  assert.equal(stepCounter({ parts: "both", buyBottles: 1 }, 0).total, 10);
  assert.equal(stepCounter({ parts: "both", buyBottles: 1 }, 8).last, true);
  assert.deepEqual(wizardSteps({ parts: "both", buyBottles: 0 }).includes(STEP.PRICE), false);
  // Only wine: no music steps. Only vinyl: no wine steps, so no price either.
  const wine = wizardSteps({ parts: "wine", buyBottles: 2 });
  assert.deepEqual(wine, [STEP.GUESTS, STEP.WHEN, STEP.FOOD, STEP.BOTTLES, STEP.PRICE]);
  assert.equal(stepCounter({ parts: "wine", buyBottles: 2 }, 4).total, 6);
  const vinyl = wizardSteps({ parts: "vinyl", buyBottles: 3 });
  assert.deepEqual(vinyl, [STEP.GUESTS, STEP.WHEN, STEP.GENRES, STEP.MOODS, STEP.DECADES, STEP.ARTISTS]);
  for (const parts of ["both", "wine", "vinyl"]) {
    const n = wizardSteps({ parts, buyBottles: 1 }).length;
    assert.equal(stepCounter({ parts, buyBottles: 1 }, n - 1).current, stepCounter({ parts, buyBottles: 1 }, n - 1).total, parts);
  }
});

test("each mood gets an equal part of the evening, with clock times", () => {
  const parts = moodTimes({ start: "19:00", hours: 4, moods: ["relaxed", "social", "reflective"] }, formatTime, parseTime);
  assert.deepEqual(parts.map((p) => [p.id, p.from, p.to]), [
    ["relaxed", "19:00", "20:20"],
    ["social", "20:20", "21:40"],
    ["reflective", "21:40", "23:00"],
  ]);
});

test("library facts for the wizard: cellar, high-score list, genres, decades, artists", () => {
  const f = libraryFacts(library());
  assert.equal(f.cellarBottles, 2 + 1 + 2 + 1 + 3);
  assert.equal(f.topWines, 1, "only the tasted wine scored 7+ with no bottles (the wish stays out)");
  assert.equal(f.ownedRecords, 7);
  assert.equal(f.wishRecords, 1);
  assert.equal(f.genres[0].name, "Jazz");
  assert.equal(f.genres[0].count, 6);
  assert.deepEqual(f.decades.map((d) => d.decade), [1950, 1960, 1970]);
  assert.equal(f.artists[0].name, "Miles Davis");
  const noGenres = libraryFacts({ wines: [], records: [{ id: "x", artist: "A", title: "T", status: "owned", genres: [], styles: [] }] });
  assert.equal(noGenres.genres.at(-1).name, NO_GENRE);
  assert.equal(libraryFacts(library(), { wishlistRecords: false }).wishRecords, 1);
});
