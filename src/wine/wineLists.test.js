// The three wine lists, and what happens to them across a backup file.

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createWine,
  withStatus,
  openBottle,
  markBought,
  listsOf,
  firstFilledList,
  WINE_LIST,
  WINE_STATUS,
} from "./wineSchema.js";
import { wineStats } from "./wineStats.js";
import { filterAndSortWines } from "./useWineDB.js";
import { normalizeImport, parseBackup } from "../shared/backup.js";
import { planMerge, planRestore, planWrites } from "../shared/merge.js";

const { CELLAR, MINE, WISH } = WINE_LIST;
const wine = (extra = {}) => createWine({ id: "a", name: "Vin", addedAt: "2026-01-01T00:00:00.000Z", ...extra });

test("wines stored before the lists existed sort themselves", () => {
  assert.deepEqual(listsOf(wine({ status: "smakt", quantity: 3 })), [CELLAR]);
  assert.deepEqual(listsOf(wine({ status: "smakt", quantity: 3, myScore: 8 })), [CELLAR, MINE]);
  assert.deepEqual(listsOf(wine({ status: "smakt", quantity: 0, myScore: 8 })), [MINE]);
  // Owned once, never rated, no bottles left: still somewhere to be found.
  assert.deepEqual(listsOf(wine({ status: "smakt", quantity: 0 })), [MINE]);
  assert.deepEqual(listsOf(wine({ status: "ønske" })), [WISH]);
  assert.deepEqual(listsOf(wine({ status: "ønske", quantity: 2 })), [CELLAR, WISH]);
  assert.deepEqual(listsOf(wine({ status: "ønske", myScore: 10 })), [MINE, WISH]);
});

test("every combination is in at least one list", () => {
  for (const status of Object.values(WINE_STATUS)) {
    for (const quantity of [0, 1]) {
      for (const myScore of [null, 5]) {
        assert.ok(listsOf(wine({ status, quantity, myScore })).length > 0);
      }
    }
  }
});

test("opening a bottle counts down and puts the wine in both lists while bottles remain", () => {
  const before = wine({ quantity: 2 });
  const once = withStatus(openBottle(before, "2026-12-20T18:00:00.000Z"));
  assert.equal(once.quantity, 1);
  assert.equal(once.openedAt, "2026-12-20T18:00:00.000Z");
  assert.ok(once.tastedAt);
  assert.deepEqual(listsOf(once), [CELLAR, MINE]);
  const twice = withStatus(openBottle(once, "2026-12-21T18:00:00.000Z"));
  assert.equal(twice.quantity, 0);
  assert.deepEqual(listsOf(twice), [MINE]);
  assert.equal(openBottle(twice).quantity, 0);
});

test("a bottle waiting in the cellar has no tasting date", () => {
  assert.equal(withStatus(wine({ quantity: 1 })).tastedAt, null);
  assert.ok(withStatus(wine({ quantity: 1, myScore: 7 })).tastedAt);
  assert.ok(withStatus(wine()).tastedAt);
  assert.equal(withStatus(wine({ tastedAt: "2025-05-05T00:00:00.000Z", quantity: 1 })).tastedAt, "2025-05-05T00:00:00.000Z");
  assert.equal(withStatus(wine({ status: "ønske", tastedAt: "2025-05-05T00:00:00.000Z" })).tastedAt, null);
});

test("a bought wish moves to the cellar", () => {
  assert.deepEqual(listsOf(markBought(wine({ status: "ønske" }))), [CELLAR]);
  assert.equal(markBought(wine({ status: "ønske", quantity: 6 })).quantity, 6);
});

test("the first list shown is one with something in it", () => {
  assert.equal(firstFilledList([]), CELLAR);
  assert.equal(firstFilledList([wine({ status: "ønske" })]), WISH);
  assert.equal(firstFilledList([wine({ status: "ønske" }), wine({ quantity: 1 })]), CELLAR);
});

test("filtering by list, and statistics that count a wished wine you also have", () => {
  const wines = [wine({ id: "a", quantity: 2 }), wine({ id: "b", status: "ønske" }), wine({ id: "c", status: "ønske", quantity: 1 })];
  assert.deepEqual(filterAndSortWines(wines, { list: CELLAR }).map((w) => w.id).sort(), ["a", "c"]);
  const stats = wineStats(wines);
  assert.equal(stats.bottles, 3);
  assert.equal(stats.count, 2);
  assert.equal(stats.wish, 2);
  assert.equal(stats.wishOnly, 1);
});

// ---- Backup files ----

const fileWith = (wines) => normalizeImport(parseBackup(JSON.stringify({ app: "vin-og-vinyl", version: 2, wines, records: [] })));
const phone = (...wines) => ({
  wines: new Map(wines.map((w) => [w.id, w])),
  records: new Map(),
  tombstones: { wine: new Map(), record: new Map() },
});
const later = "2026-12-01T00:00:00.000Z";

test("an old file sorts into the lists, v1 included", async () => {
  const v1 = await normalizeImport(parseBackup(JSON.stringify([{ id: "x", name: "Gammel", quantity: 4 }])));
  assert.deepEqual(listsOf(v1.wines[0].entry), [CELLAR]);
  const { wines } = await fileWith([{ id: "y", name: "Ønsket", status: "ønske" }]);
  assert.deepEqual(listsOf(wines[0].entry), [WISH]);
});

test("a file from before the lists keeps the phone's opened bottle", async () => {
  const mine = wine({ quantity: 1, openedAt: "2026-11-01T00:00:00.000Z" });
  const old = { id: "a", name: "Vin", addedAt: mine.addedAt, updatedAt: later, quantity: 1, myNotes: "fra den andre" };
  const incoming = await fileWith([old]);
  for (const plan of [planMerge(incoming, phone(mine)), planRestore(incoming, phone(mine))]) {
    assert.equal(plan.ops.putWines[0].openedAt, mine.openedAt);
    assert.equal(plan.ops.putWines[0].myNotes, "fra den andre");
  }
});

test("an opened bottle travels to another device, and the same file twice changes nothing", async () => {
  const before = wine({ quantity: 2 });
  const after = createWine({ ...openBottle(before, later), updatedAt: later });
  const incoming = await fileWith([after]);
  const merged = planMerge(incoming, phone(before)).ops.putWines[0];
  assert.equal(merged.quantity, 1);
  assert.equal(merged.openedAt, later);
  assert.equal(planWrites(planMerge(incoming, phone(merged))), false);
});
