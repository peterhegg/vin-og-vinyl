// Run with `npm test` (node:test, no packages). Covers the pure parts of
// merging between devices (ADR-H2): the merge and restore plans, the backup
// file reader and the change clock. IndexedDB itself is checked in the browser.

import { test } from "node:test";
import assert from "node:assert/strict";
import { planMerge, planRestore, planWrites, planReplaces, changedAtOf } from "./merge.js";
import { parseBackup, normalizeImport, normalizeTombstones, BackupError } from "./backup.js";
import { nextStamp, observeStamp } from "./syncMeta.js";
import { createWine } from "../wine/wineSchema.js";
import { createRecord } from "../vinyl/recordSchema.js";
import { safeStamp } from "./sanitize.js";
import { planPhotoChange, photoIdList, MAX_PHOTOS } from "./photos.js";

// ---- Helpers: a device is three maps, and ops are applied the way commitOps does ----

const T = (min) => new Date(Date.UTC(2026, 11, 1, 12, min)).toISOString();
const IMG = "data:image/jpeg;base64,AAAA";
const IMG2 = "data:image/jpeg;base64,BBBB";

function device({ wines = [], records = [], tombstones = [], covers = {}, photos = {} } = {}) {
  const d = {
    wines: new Map(wines.map((w) => [w.id, createWine(w)])),
    records: new Map(records.map((r) => [r.id, createRecord(r)])),
    tombstones: { wine: new Map(), record: new Map() },
    covers: new Map(Object.entries(covers)),
    photos: new Map(Object.entries(photos)),
  };
  for (const t of tombstones) d.tombstones[t.collection].set(t.id, t);
  return d;
}

function apply(d, { ops }) {
  for (const id of ops.deletePhotos) d.photos.delete(id);
  for (const { id, full } of ops.putPhotos) d.photos.set(id, full);
  for (const id of ops.deleteWines) d.wines.delete(id);
  for (const id of ops.deleteRecords) {
    d.records.delete(id);
    d.covers.delete(id);
  }
  for (const t of ops.putTombstones) d.tombstones[t.collection].set(t.id, t);
  for (const [c, id] of ops.deleteTombstones) d.tombstones[c].delete(id);
  for (const w of ops.putWines) d.wines.set(w.id, w);
  for (const { entry, full } of ops.putRecords) {
    d.records.set(entry.id, entry);
    if (full) d.covers.set(entry.id, full);
  }
}

/** What createBackupBlob would write for this device, as parsed JSON. */
function exportOf(d) {
  const withPhotos = (entry) => {
    const photos = (entry.photoIds ?? []).map((id) => ({ id, full: d.photos.get(id) }));
    return photos.length ? { ...entry, photos } : entry;
  };
  return {
    app: "vin-og-vinyl",
    version: 2,
    wines: [...d.wines.values()].map(withPhotos),
    records: [...d.records.values()].map((r) =>
      withPhotos(d.covers.has(r.id) ? { ...r, coverImageBase64: d.covers.get(r.id) } : r)
    ),
    tombstones: [...d.tombstones.wine.values(), ...d.tombstones.record.values()],
  };
}

const incomingFrom = (file) => normalizeImport(parseBackup(JSON.stringify(file)));

async function mergeInto(target, source) {
  const plan = planMerge(await incomingFrom(exportOf(source)), target);
  apply(target, plan);
  return plan;
}

const wine = (id, extra = {}) => ({ id, name: `Vin ${id}`, addedAt: T(0), ...extra });
const record = (id, extra = {}) => ({ id, artist: "A", title: `Plate ${id}`, addedAt: T(0), ...extra });
const snapshot = (d) => JSON.stringify({
  w: [...d.wines.values()].sort((a, b) => a.id.localeCompare(b.id)),
  r: [...d.records.values()].sort((a, b) => a.id.localeCompare(b.id)),
  c: [...d.covers.entries()].sort(),
});

// ---- Schema ----

test("an entry without updatedAt counts as changed when it was added", () => {
  assert.equal(createWine({ addedAt: T(5) }).updatedAt, T(5));
  assert.equal(createRecord({ artist: "x", addedAt: T(5) }).updatedAt, T(5));
  assert.equal(changedAtOf({ addedAt: T(5) }), T(5));
  assert.equal(changedAtOf({ addedAt: T(5), updatedAt: T(9) }), T(9));
});

test("a stamp far in the future, or garbage, is not trusted", () => {
  assert.equal(safeStamp("9999-01-01T00:00:00Z"), null);
  assert.equal(safeStamp("1990-01-01T00:00:00Z"), null);
  assert.equal(safeStamp({}), null);
  assert.equal(createWine({ addedAt: T(1), updatedAt: "9999-01-01T00:00:00Z" }).updatedAt, T(1));
});

test("an entry with no dates at all is as old as can be, not 'now'", async () => {
  const { wines } = await normalizeImport({ wines: [{ id: "x", name: "Uten dato" }] });
  assert.equal(wines[0].time, "2000-01-01T00:00:00.000Z");
  assert.equal(wines[0].entry.updatedAt, wines[0].time);
});

// ---- Clock ----

test("local stamps always move forward, past anything seen", () => {
  const a = nextStamp(1_000_000_000_000);
  const b = nextStamp(1_000_000_000_000); // same clock reading
  assert.ok(b > a);
  observeStamp(new Date(Date.now() + 3_600_000).toISOString()); // another phone, an hour ahead
  const c = nextStamp();
  assert.ok(Date.parse(c) > Date.now() + 3_500_000);
});

// ---- File format ----

test("a v1 file (bare array) still reads, wines only", () => {
  const p = parseBackup(JSON.stringify([{ id: "1", name: "Gammel" }]));
  assert.equal(p.version, 1);
  assert.equal(p.wines.length, 1);
  assert.deepEqual(p.tombstones, []);
});

test("a v2 file from before merging (no tombstones, no updatedAt) still reads", () => {
  const p = parseBackup(JSON.stringify({ app: "vin-og-vinyl", version: 2, wines: [wine("1")], records: [record("r")] }));
  assert.equal(p.records.length, 1);
  assert.deepEqual(p.tombstones, []);
  assert.equal(p.deviceId, null);
});

test("a higher version is refused, a file with only tombstones is not empty", () => {
  assert.throws(() => parseBackup('{"version":3,"wines":[{}]}'), (e) => e instanceof BackupError && e.code === "future_version");
  const p = parseBackup(JSON.stringify({ version: 2, tombstones: [{ collection: "wine", id: "1", deletedAt: T(1) }] }));
  assert.equal(p.tombstones.length, 1);
  assert.throws(() => parseBackup('{"version":2,"wines":[],"records":[]}'), (e) => e.code === "empty");
});

test("tombstones from a file are sanitised and never invent an id", () => {
  const out = normalizeTombstones([
    { collection: "wine", id: " a ", deletedAt: T(1) },
    { collection: "record", id: 7, deletedAt: T(1) },
    { collection: "beer", id: "x", deletedAt: T(1) },
    { collection: "wine", id: {}, deletedAt: T(1) },
    { collection: "wine", id: "b", deletedAt: "9999-01-01T00:00:00Z" },
    null,
  ]);
  assert.deepEqual(out, [
    { collection: "wine", id: "a", deletedAt: T(1) },
    { collection: "record", id: "7", deletedAt: T(1) },
  ]);
});

// ---- Merge ----

test("merge: new entries are added, same file twice changes nothing", async () => {
  const a = device({ wines: [wine("1")], records: [record("r", { coverThumbBase64: IMG })], covers: { r: IMG } });
  const b = device();
  const first = await mergeInto(b, a);
  assert.equal(first.counts.wine.added, 1);
  assert.equal(first.counts.record.added, 1);
  assert.equal(b.covers.get("r"), IMG);
  const second = await mergeInto(b, a);
  assert.equal(planWrites(second), false);
  assert.equal(second.counts.wine.unchanged + second.counts.record.unchanged, 2);
});

test("merge: the newer edit wins, in both directions", async () => {
  const a = device({ wines: [wine("1", { myNotes: "A", updatedAt: T(10) })] });
  const b = device({ wines: [wine("1", { myNotes: "B", updatedAt: T(20) })] });
  const ab = await mergeInto(a, b);
  assert.equal(ab.counts.wine.updated, 1);
  assert.equal(a.wines.get("1").myNotes, "B");
  const b2 = device({ wines: [wine("1", { myNotes: "B", updatedAt: T(20) })] });
  const a2 = device({ wines: [wine("1", { myNotes: "A", updatedAt: T(10) })] });
  const ba = await mergeInto(b2, a2);
  assert.equal(ba.counts.wine.kept, 1);
  assert.equal(b2.wines.get("1").myNotes, "B");
  assert.equal(planReplaces(ba), false);
});

test("merge: a deletion on the other device deletes here, cover too", async () => {
  const a = device({ records: [record("r", { updatedAt: T(1), coverThumbBase64: IMG })], covers: { r: IMG } });
  const b = device({ tombstones: [{ collection: "record", id: "r", deletedAt: T(5) }] });
  const plan = await mergeInto(a, b);
  assert.equal(plan.counts.record.deleted, 1);
  assert.equal(planReplaces(plan), true);
  assert.equal(a.records.has("r"), false);
  assert.equal(a.covers.has("r"), false);
  assert.equal(a.tombstones.record.get("r").deletedAt, T(5));
});

test("merge: an edit here after the deletion there survives", async () => {
  const a = device({ wines: [wine("1", { updatedAt: T(9) })] });
  const b = device({ tombstones: [{ collection: "wine", id: "1", deletedAt: T(5) }] });
  const plan = await mergeInto(a, b);
  assert.equal(plan.counts.wine.kept, 1);
  assert.ok(a.wines.has("1"));
});

test("merge: a deletion here after the edit there is not undone", async () => {
  const a = device({ tombstones: [{ collection: "wine", id: "1", deletedAt: T(9) }] });
  const b = device({ wines: [wine("1", { updatedAt: T(5) })] });
  const plan = await mergeInto(a, b);
  assert.equal(plan.counts.wine.kept, 1);
  assert.equal(a.wines.has("1"), false);
});

test("merge: an entry edited there after it was deleted here comes back", async () => {
  const a = device({ tombstones: [{ collection: "wine", id: "1", deletedAt: T(5) }] });
  const b = device({ wines: [wine("1", { updatedAt: T(9) })] });
  const plan = await mergeInto(a, b);
  assert.equal(plan.counts.wine.added, 1);
  assert.ok(a.wines.has("1"));
  assert.equal(a.tombstones.wine.has("1"), false);
});

test("merge: a tie between two entries from before stamps keeps the phone's copy", async () => {
  const a = device({ wines: [wine("1", { myNotes: "edited here" })] });
  const old = device({ wines: [wine("1", { myNotes: "old" })] });
  const plan = await mergeInto(a, old);
  assert.equal(a.wines.get("1").myNotes, "edited here");
  assert.equal(plan.counts.wine.kept, 1);
});

test("merge: a file without a cover never removes the phone's cover", async () => {
  const a = device({ records: [record("r", { updatedAt: T(1), coverThumbBase64: IMG })], covers: { r: IMG2 } });
  const b = device({ records: [record("r", { updatedAt: T(5), myNotes: "ny" })] });
  const plan = await mergeInto(a, b);
  assert.equal(plan.counts.coversKept, 1);
  assert.equal(a.records.get("r").coverThumbBase64, IMG);
  assert.equal(a.covers.get("r"), IMG2);
  assert.equal(a.records.get("r").myNotes, "ny");
});

test("merge: a tombstone for something never here is kept, so it travels on", async () => {
  const a = device();
  const b = device({ tombstones: [{ collection: "wine", id: "gone", deletedAt: T(3) }] });
  const plan = await mergeInto(a, b);
  assert.equal(plan.counts.wine.deleted, 0);
  assert.equal(a.tombstones.wine.get("gone").deletedAt, T(3));
});

test("merge: two devices round-trip to the same collection", async () => {
  const a = device({
    wines: [wine("w1", { updatedAt: T(1) }), wine("w2", { updatedAt: T(1) })],
    records: [record("r1", { updatedAt: T(1), coverThumbBase64: IMG })],
    covers: { r1: IMG },
  });
  const b = device();
  await mergeInto(b, a); // A → B: B gets everything

  // Both sides change things in parallel.
  a.wines.set("w1", createWine({ ...a.wines.get("w1"), myNotes: "A", updatedAt: T(10) }));
  a.wines.delete("w2");
  a.tombstones.wine.set("w2", { collection: "wine", id: "w2", deletedAt: T(11) });
  b.records.set("r1", createRecord({ ...b.records.get("r1"), plays: 4, updatedAt: T(12) }));
  b.wines.set("w3", createWine(wine("w3", { addedAt: T(13), updatedAt: T(13) })));

  await mergeInto(a, b);
  await mergeInto(b, a);
  assert.equal(snapshot(a), snapshot(b));
  assert.equal(a.wines.get("w1").myNotes, "A");
  assert.equal(a.wines.has("w2"), false);
  assert.equal(b.wines.has("w2"), false);
  assert.equal(a.records.get("r1").plays, 4);
  assert.ok(a.wines.has("w3"));
  assert.equal(a.covers.get("r1"), IMG);

  // And once in step, another round changes nothing either way.
  assert.equal(planWrites(await mergeInto(a, b)), false);
  assert.equal(planWrites(await mergeInto(b, a)), false);
});

test("merge: duplicates inside one file resolve to the newest", async () => {
  const file = { version: 2, wines: [wine("1", { myNotes: "new", updatedAt: T(9) }), wine("1", { myNotes: "old", updatedAt: T(2) })] };
  const plan = planMerge(await incomingFrom(file), device());
  assert.equal(plan.ops.putWines.length, 1);
  assert.equal(plan.ops.putWines[0].myNotes, "new");
});

// ---- Restore ----

test("restore: the file replaces, nothing is deleted, tombstones are ignored", async () => {
  const a = device({
    wines: [wine("1", { myNotes: "newer here", updatedAt: T(20) }), wine("2")],
    tombstones: [{ collection: "wine", id: "3", deletedAt: T(5) }],
  });
  const file = {
    version: 2,
    wines: [wine("1", { myNotes: "file", updatedAt: T(1) }), wine("3", { updatedAt: T(1) })],
    tombstones: [{ collection: "wine", id: "2", deletedAt: T(30) }],
  };
  const plan = planRestore(await incomingFrom(file), a);
  apply(a, plan);
  assert.equal(a.wines.get("1").myNotes, "file");
  assert.ok(a.wines.has("2"));
  assert.ok(a.wines.has("3"));
  assert.equal(a.tombstones.wine.has("3"), false);
  assert.equal(plan.counts.wine.updated, 1);
  assert.equal(plan.counts.wine.added, 1);
});

test("restore: the same file twice writes nothing the second time", async () => {
  const file = { version: 2, wines: [wine("1")], records: [record("r", { coverThumbBase64: IMG, coverImageBase64: IMG })] };
  const a = device();
  apply(a, planRestore(await incomingFrom(file), a));
  const again = planRestore(await incomingFrom(file), a);
  assert.equal(planWrites(again), false);
});

// ---- Several photos per entry ----

const IMG3 = "data:image/jpeg;base64,CCCC";
const ids = () => {
  let n = 0;
  return () => `new${++n}`;
};
const merge = async (into, from) => apply(into, planMerge(await incomingFrom(exportOf(from)), into));
const withPhoto = (at, extra = {}) =>
  device({ wines: [wine("1", { updatedAt: T(at), labelImageBase64: IMG, photoIds: ["p1"], ...extra })], photos: { p1: IMG2 } });

test("photos: the first added photo becomes the main one, the rest are extras", () => {
  const next = planPhotoChange({ main: null, extras: [] }, { type: "add", images: [IMG, "nope", IMG2] }, ids());
  assert.equal(next.main, IMG);
  assert.deepEqual(next.photoIds, ["new1"]);
  assert.deepEqual(next.put, [{ id: "new1", full: IMG2 }]);
});

test("photos: a new main photo swaps places with the old one", () => {
  const extras = [{ id: "a", full: IMG2 }, { id: "b", full: IMG3 }];
  const next = planPhotoChange({ main: IMG, extras }, { type: "main", id: "a" }, ids());
  assert.equal(next.main, IMG2);
  assert.deepEqual(next.photoIds, ["new1", "b"]);
  assert.deepEqual(next.put, [{ id: "new1", full: IMG }]);
  assert.deepEqual(next.remove, ["a"]);
});

test("photos: removing the main one promotes the next, removing an extra leaves it", () => {
  const extras = [{ id: "a", full: IMG2 }];
  const promoted = planPhotoChange({ main: IMG, extras }, { type: "remove", id: null });
  assert.deepEqual([promoted.main, promoted.photoIds, promoted.remove], [IMG2, [], ["a"]]);
  const extraGone = planPhotoChange({ main: IMG, extras }, { type: "remove", id: "a" });
  assert.deepEqual([extraGone.mainChanged, extraGone.photoIds, extraGone.remove], [false, [], ["a"]]);
  assert.equal(planPhotoChange({ main: IMG }, { type: "remove", id: null }).main, null);
});

test("photos: an entry never passes the limit, and bad id lists are cleaned", () => {
  const images = Array.from({ length: MAX_PHOTOS + 3 }, () => IMG);
  assert.equal(planPhotoChange({}, { type: "add", images }).photoIds.length, MAX_PHOTOS - 1);
  assert.deepEqual(photoIdList(["a", "a", 1, "", null, "b"]), ["a", "b"]);
  assert.deepEqual(createWine({ name: "old" }).photoIds, []);
});

test("merge: extra photos travel to the other device, and twice is a no-op", async () => {
  const a = withPhoto(2);
  const b = device();
  await merge(b, a);
  assert.deepEqual(b.wines.get("1").photoIds, ["p1"]);
  assert.equal(b.photos.get("p1"), IMG2);
  assert.equal(planWrites(planMerge(await incomingFrom(exportOf(a)), b)), false);
});

test("merge: a photo removed there is removed here; deleting the entry takes them all", async () => {
  const b = withPhoto(1);
  await merge(b, device({ wines: [wine("1", { updatedAt: T(3), labelImageBase64: IMG, photoIds: [] })] }));
  assert.equal(b.photos.size, 0);

  const c = withPhoto(1);
  await merge(c, device({ tombstones: [{ collection: "wine", id: "1", deletedAt: T(5) }] }));
  assert.equal(c.photos.size + c.wines.size, 0);
});

test("merge and restore: a file from before extra photos keeps the phone's", async () => {
  const old = { version: 2, wines: [{ id: "1", name: "Renamed", addedAt: T(0), updatedAt: T(9) }] };
  for (const plan of [planMerge, planRestore]) {
    const d = withPhoto(1);
    apply(d, plan(await incomingFrom(old), d));
    assert.equal(d.wines.get("1").name, "Renamed");
    assert.deepEqual(d.wines.get("1").photoIds, ["p1"]);
    assert.equal(d.photos.get("p1"), IMG2);
  }
});

test("merge: an id without image data is not kept", async () => {
  const d = device();
  apply(d, planMerge(await incomingFrom({ version: 2, wines: [wine("1", { photoIds: ["gone"] })] }), d));
  assert.deepEqual(d.wines.get("1").photoIds, []);
});
