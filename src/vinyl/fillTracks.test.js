import test from "node:test";
import assert from "node:assert/strict";
import { fillPatch, needsFill, runFill } from "./fillTracks.js";
import { createRecord } from "./recordSchema.js";
import { sidesOf } from "../evening/sides.js";

const track = (position, duration) => ({ position, title: "t", duration, artists: "" });
const release = { masterId: 77, tracks: [track("A1", "10:00"), track("B1", "12:30")] };
const rec = (o) => createRecord({ id: "r", artist: "A", title: "T", discogsId: 5, ...o });

test("needsFill: Discogs record without tracks, or with a known master and no original year", () => {
  assert.equal(needsFill(rec({})), true);
  assert.equal(needsFill(createRecord({ id: "x", artist: "A", title: "T" })), false);
  assert.equal(needsFill(rec({ tracks: release.tracks })), false);
  assert.equal(needsFill(rec({ tracks: release.tracks, discogsMasterId: 77 })), true);
  assert.equal(needsFill(rec({ tracks: release.tracks, discogsMasterId: 77, originalYear: 1959 })), false);
});

test("fillPatch adds only what is missing and never overwrites", () => {
  const p = fillPatch(rec({ releaseYear: 2015 }), release, 1959);
  assert.deepEqual(Object.keys(p).sort(), ["discogsMasterId", "originalYear", "tracks"]);
  const own = rec({ tracks: [track("A1", "1:00")], originalYear: 1960, discogsMasterId: 3 });
  assert.equal(fillPatch(own, release, 1959), null);
  // a master year after the pressing in hand is a mismatch
  assert.equal(fillPatch(rec({ releaseYear: 1950, tracks: release.tracks, discogsMasterId: 77 }), null, 1959), null);
  assert.equal(fillPatch(rec({}), { masterId: null, tracks: [] }, null), null);
});

test("filled tracks give real side times in the evening plan", () => {
  const before = sidesOf(rec({ formats: ["LP"] }));
  assert.ok(before.every((s) => s.estimated));
  const after = sidesOf({ ...rec({ formats: ["LP"] }), ...fillPatch(rec({}), release, null) });
  assert.deepEqual(after.map((s) => [s.side, s.minutes, !!s.estimated]), [["A", 10, false], ["B", 13, false]]);
});

function harness(records, { getRelease, getMaster } = {}) {
  const stored = new Map(records.map((r) => [r.id, r]));
  const calls = [];
  let clock = 0;
  const waits = [];
  return {
    stored, calls, waits,
    run: (extra = {}) => runFill({
      records,
      getRelease: getRelease ?? (async (id) => { calls.push(["release", id]); return release; }),
      getMaster: getMaster ?? (async (id) => { calls.push(["master", id]); return { year: 1959 }; }),
      update: async (id, make) => {
        const patch = make(stored.get(id));
        if (!patch) return false;
        stored.set(id, { ...stored.get(id), ...patch });
        return true;
      },
      now: () => clock,
      wait: async (ms) => { waits.push(ms); clock += ms; },
      ...extra,
    }),
  };
}

test("runFill fills each record, one call per second", async () => {
  const a = rec({ id: "a", discogsId: 1 });
  const b = rec({ id: "b", discogsId: 2, tracks: release.tracks, discogsMasterId: 77 });
  const h = harness([a, b]);
  const out = await h.run();
  assert.deepEqual([out.filled, out.failed, out.stopped, out.cancelled], [2, 0, null, false]);
  assert.deepEqual(h.calls, [["release", 1], ["master", 77], ["master", 77]]);
  assert.equal(h.stored.get("a").originalYear, 1959);
  assert.equal(h.stored.get("b").tracks.length, 2);
  assert.deepEqual(h.waits, [1000, 1000]);
});

test("runFill uses the stored record, so an edit made meanwhile survives", async () => {
  const a = rec({ id: "a", discogsId: 1 });
  const h = harness([a]);
  h.stored.set("a", { ...a, originalYear: 1961, tracks: [track("A1", "3:00")] });
  await h.run();
  assert.equal(h.stored.get("a").originalYear, 1961);
  assert.equal(h.stored.get("a").tracks.length, 1);
});

test("runFill stops on a rate limit and keeps what is done", async () => {
  const records = [rec({ id: "a", discogsId: 1 }), rec({ id: "b", discogsId: 2 }), rec({ id: "c", discogsId: 3 })];
  let n = 0;
  const h = harness(records, {
    getRelease: async () => { if (++n === 2) throw Object.assign(new Error("x"), { code: 429 }); return release; },
    getMaster: async () => ({ year: 1959 }),
  });
  const out = await h.run();
  assert.equal(out.filled, 1);
  assert.equal(out.stopped.code, 429);
  assert.equal(h.stored.get("c").tracks.length, 0);
});

test("runFill skips a missing release and goes on", async () => {
  const records = [rec({ id: "a", discogsId: 1 }), rec({ id: "b", discogsId: 2 })];
  let n = 0;
  const h = harness(records, {
    getRelease: async () => { if (++n === 1) throw Object.assign(new Error("x"), { code: 404 }); return release; },
  });
  const out = await h.run();
  assert.deepEqual([out.filled, out.failed, out.stopped], [1, 1, null]);
});

test("runFill can be cancelled", async () => {
  const ctrl = new AbortController();
  const records = [rec({ id: "a", discogsId: 1 }), rec({ id: "b", discogsId: 2 })];
  const h = harness(records, {
    getRelease: async () => { ctrl.abort(); return release; },
  });
  const out = await h.run({ signal: ctrl.signal });
  assert.equal(out.cancelled, true);
  assert.equal(h.stored.get("b").tracks.length, 0);
});

// Export, import and "Slå sammen" with the fields this feature writes.
import { parseBackup, normalizeImport } from "../shared/backup.js";
import { planMerge } from "../shared/merge.js";

const T = (min) => new Date(Date.UTC(2026, 11, 1, 12, min)).toISOString();
const fileOf = (records) => JSON.stringify({ app: "vin-og-vinyl", version: 2, wines: [], records, tombstones: [] });
const localOf = (records) => ({
  wines: new Map(),
  records: new Map(records.map((r) => [r.id, createRecord(r)])),
  tombstones: { wine: new Map(), record: new Map() },
  covers: new Map(),
  photos: new Map(),
});

test("filled tracks, original year and master survive export, import and merge; an old record is untouched", async () => {
  const filled = rec({ id: "r1", addedAt: T(0), updatedAt: T(10), ...fillPatch(rec({}), release, 1959) });
  const old = rec({ id: "r2", addedAt: T(0), updatedAt: T(1) });
  const incoming = await normalizeImport(parseBackup(fileOf(JSON.parse(JSON.stringify([filled, old])))));
  const [one, two] = incoming.records.map((r) => r.entry);
  assert.deepEqual([one.tracks.length, one.originalYear, one.discogsMasterId], [2, 1959, 77]);
  assert.deepEqual([two.tracks.length, two.originalYear, two.discogsMasterId], [0, null, null]);
  // newer filled copy wins over the phone's old one; an older filled copy does not
  const mine = localOf([{ id: "r1", artist: "A", title: "T", discogsId: 5, addedAt: T(0), updatedAt: T(5) }]);
  assert.equal(planMerge(incoming, mine).ops.putRecords.find((p) => p.entry.id === "r1").entry.tracks.length, 2);
  const newerMine = localOf([{ id: "r1", artist: "A", title: "T", discogsId: 5, addedAt: T(0), updatedAt: T(20) }]);
  assert.equal(planMerge(incoming, newerMine).ops.putRecords.find((p) => p.entry.id === "r1"), undefined);
});
