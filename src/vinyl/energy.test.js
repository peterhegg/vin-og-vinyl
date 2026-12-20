// "Stemning" (energy) on a record: stored, exported, imported and merged without loss,
// and a file from before the field existed imports cleanly.

import { test } from "node:test";
import assert from "node:assert/strict";
import { createRecord, normalizeRecord } from "./recordSchema.js";
import { parseBackup, normalizeImport } from "../shared/backup.js";
import { planMerge } from "../shared/merge.js";

const T = (min) => new Date(Date.UTC(2026, 11, 1, 12, min)).toISOString();
const local = (records) => ({
  wines: new Map(),
  records: new Map(records.map((r) => [r.id, createRecord(r)])),
  tombstones: { wine: new Map(), record: new Map() },
  covers: new Map(),
  photos: new Map(),
});
const fileOf = (records) => JSON.stringify({ app: "vin-og-vinyl", version: 2, wines: [], records, tombstones: [] });

test("energy is a whole number 1 to 5 or null; anything else becomes null, and old records have none", () => {
  assert.equal(createRecord({ artist: "a", energy: 4 }).energy, 4);
  assert.equal(createRecord({ artist: "a" }).energy, null);
  for (const bad of [0, 6, "x", NaN, {}, [], true]) assert.equal(createRecord({ artist: "a", energy: bad }).energy, null, String(bad));
  assert.equal(normalizeRecord({ artist: "a", title: "b", energy: 5 }).energy, 5);
});

test("energy survives export, import and merge", async () => {
  const r = createRecord({ id: "r1", artist: "A", title: "T", energy: 2, addedAt: T(0), updatedAt: T(5) });
  const exported = JSON.parse(JSON.stringify({ app: "vin-og-vinyl", version: 2, wines: [], records: [r], tombstones: [] }));
  const incoming = await normalizeImport(parseBackup(JSON.stringify(exported)));
  assert.equal(incoming.records[0].entry.energy, 2);
  const target = local([]);
  const plan = planMerge(incoming, target);
  assert.equal(plan.ops.putRecords[0].entry.energy, 2);
});

test("a merge keeps the newer energy and a file from before the field imports without loss", async () => {
  const mine = local([{ id: "r1", artist: "A", title: "T", energy: 1, addedAt: T(0), updatedAt: T(5) }]);
  const newer = await normalizeImport(parseBackup(fileOf([{ id: "r1", artist: "A", title: "T", energy: 5, addedAt: T(0), updatedAt: T(10) }])));
  assert.equal(planMerge(newer, mine).ops.putRecords[0].entry.energy, 5);
  const older = await normalizeImport(parseBackup(fileOf([{ id: "r1", artist: "A", title: "T", energy: 5, addedAt: T(0), updatedAt: T(1) }])));
  assert.equal(planMerge(older, mine).ops.putRecords.length, 0);
  // An export from before the change has no `energy` at all.
  const legacy = await normalizeImport(parseBackup(fileOf([{ id: "r2", artist: "B", title: "U", addedAt: T(0), genres: ["Jazz"] }])));
  assert.equal(legacy.records[0].entry.energy, null);
  assert.deepEqual(legacy.records[0].entry.genres, ["Jazz"]);
  const plan = planMerge(legacy, mine);
  assert.equal(plan.ops.putRecords[0].entry.energy, null);
  assert.equal(mine.records.get("r1").energy, 1, "the local record is untouched");
});
