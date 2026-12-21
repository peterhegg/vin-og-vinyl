// What importing a backup file would do, in either of the two modes (ADR-H2):
//
//   restore — the file's entries replace the phone's, upsert on `id`. Nothing is
//             deleted. The behaviour the app has always had.
//   merge   — per entry, the newest change wins, on either side. A deletion on
//             the other device (a tombstone in the file) deletes here too, unless
//             the entry was changed here later. The same file twice is a no-op.
//
// Pure: no IndexedDB and no DOM. The caller reads what the phone holds, hands it
// in as `local`, and writes the returned `ops` in one transaction. That keeps the
// rule testable on its own (src/shared/merge.test.js).
//
// Inputs
//   incoming = {
//     wines:      [{ entry, time, photos, hasOpenedAt }],  entry from normalizeWine
//                 hasOpenedAt = false when the file predates opened bottles
//     records:    [{ entry, full, time, photos }], full = cover data URL or null
//                 photos = [{ id, full }] for entry.photoIds, or null when the
//                 file predates extra photos
//     tombstones: [{ collection, id, deletedAt }],
//   }                                         time = changedAtOf(raw entry)
//   local = {
//     wines:      Map<id, stored wine>,
//     records:    Map<id, stored record>,
//     tombstones: { wine: Map<id, tombstone>, record: Map<id, tombstone> },
//   }

import { createWine } from "../wine/wineSchema.js";
import { createRecord } from "../vinyl/recordSchema.js";
import { changedAt, safeStamp, STAMP_MIN } from "./sanitize.js";

export const COLLECTIONS = ["wine", "record"];

/** When an entry — from a file or from the phone — last changed, as an ISO stamp. */
export const changedAtOf = (raw) => changedAt(raw?.updatedAt, raw?.addedAt);

const ms = (iso) => {
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : STAMP_MIN;
};

const CREATE = { wine: createWine, record: createRecord };

/** Same entry apart from when it was changed. Fields are compared one by one, images included. */
export function sameContent(collection, a, b) {
  const x = CREATE[collection](a);
  const y = CREATE[collection](b);
  for (const key of Object.keys(x)) {
    if (key === "updatedAt") continue;
    const u = x[key];
    const v = y[key];
    if (u === v) continue;
    // Lists can hold objects (a record's tracks, credits, run-outs). Both sides went
    // through the same normaliser, so their keys come in the same order.
    if (Array.isArray(u) && Array.isArray(v) && JSON.stringify(u) === JSON.stringify(v)) continue;
    return false;
  }
  return true;
}

const emptyOps = () => ({
  putWines: [],
  putRecords: [], // { entry, full }
  deleteWines: [],
  deleteRecords: [],
  putTombstones: [],
  deleteTombstones: [], // [collection, id]
  putPhotos: [], // { id, full }
  deletePhotos: [], // photo ids
});

const emptyCounts = () => ({ added: 0, updated: 0, deleted: 0, kept: 0, unchanged: 0 });

/**
 * A file without a cover says nothing about the phone's cover — it may predate it.
 * The phone keeps its own cover, and the entry keeps the phone's thumbnail.
 */
function withKeptCover(collection, item, row) {
  if (collection !== "record" || item.full || !row?.coverThumbBase64) return { item, keptCover: false };
  return {
    item: { ...item, entry: { ...item.entry, coverThumbBase64: row.coverThumbBase64 } },
    keptCover: true,
  };
}

/**
 * Extra photos (photos.js). A file without them says nothing about the phone's,
 * as with covers. An id that neither the file nor the phone has data for is
 * dropped.
 */
function withKeptPhotos(item, row) {
  const mine = row?.photoIds ?? [];
  const inFile = new Set((item.photos ?? []).map((p) => p.id));
  const photoIds = item.photos
    ? (item.entry.photoIds ?? []).filter((id) => inFile.has(id) || mine.includes(id))
    : mine;
  return { ...item, entry: { ...item.entry, photoIds } };
}

/** A file without `openedAt` says nothing about the phone's, as with photos. */
function withKeptOpened(item, row) {
  if (item.hasOpenedAt !== false || !row?.openedAt) return item;
  return { ...item, entry: { ...item.entry, openedAt: row.openedAt } };
}

/** The file's entry, with what the file is too old to know taken from the phone. */
function completed(collection, item, row) {
  return withKeptCover(collection, withKeptOpened(withKeptPhotos(item, row), row), row);
}

/** Write `item` over `row`, with the photo rows that come and go with it. */
function put(ops, collection, item, row) {
  const mine = row?.photoIds ?? [];
  const next = item.entry.photoIds;
  ops.putPhotos.push(...(item.photos ?? []).filter((p) => next.includes(p.id) && !mine.includes(p.id)));
  ops.deletePhotos.push(...mine.filter((id) => !next.includes(id)));
  if (collection === "wine") ops.putWines.push(item.entry);
  else ops.putRecords.push({ entry: item.entry, full: item.full ?? null });
}

function remove(ops, collection, id, row) {
  ops.deletePhotos.push(...(row?.photoIds ?? []));
  (collection === "wine" ? ops.deleteWines : ops.deleteRecords).push(id);
}

const entriesOf = (incoming, collection) =>
  (collection === "wine" ? incoming.wines : incoming.records) ?? [];
const rowsOf = (local, collection) =>
  (collection === "wine" ? local.wines : local.records) ?? new Map();
const tombsOf = (local, collection) => local.tombstones?.[collection] ?? new Map();

/**
 * The newest thing the file says about each id. Entries are read before
 * tombstones, and a tombstone must be strictly newer to beat an entry — so on a
 * tie the data survives.
 */
function newestInFile(incoming, collection) {
  const theirs = new Map();
  for (const item of entriesOf(incoming, collection)) {
    const id = item.entry.id;
    const cur = theirs.get(id);
    if (!cur || ms(item.time) >= ms(cur.time)) theirs.set(id, { kind: "entry", time: item.time, item });
  }
  for (const t of incoming.tombstones ?? []) {
    if (t.collection !== collection) continue;
    const cur = theirs.get(t.id);
    if (!cur || ms(t.deletedAt) > ms(cur.time)) theirs.set(t.id, { kind: "tomb", time: t.deletedAt, tomb: t });
  }
  return theirs;
}

/**
 * Merge: the newest change to each entry wins, whichever side made it.
 *
 * A tie keeps what the phone has. Two real stamps from different devices
 * landing on the same millisecond is next to impossible, so a tie means two
 * entries from before stamps existed, both dated by `addedAt` — and then the
 * phone's own copy, which may hold edits the file does not, must not be lost.
 */
export function planMerge(incoming, local) {
  const ops = emptyOps();
  const counts = { wine: emptyCounts(), record: emptyCounts(), coversKept: 0 };

  for (const collection of COLLECTIONS) {
    const rows = rowsOf(local, collection);
    const tombs = tombsOf(local, collection);
    const n = counts[collection];

    for (const [id, them] of newestInFile(incoming, collection)) {
      const row = rows.get(id);
      const tomb = row ? null : tombs.get(id);
      const mineTime = row ? changedAtOf(row) : tomb ? safeStamp(tomb.deletedAt) : null;
      const newer = mineTime == null || ms(them.time) > ms(mineTime);

      if (them.kind === "tomb") {
        if (row) {
          if (newer) {
            remove(ops, collection, id, row);
            ops.putTombstones.push(them.tomb);
            n.deleted++;
          } else {
            n.kept++; // changed here after it was deleted there
          }
        } else if (newer) {
          // Not here, or deleted here earlier: keep the newest tombstone so the
          // deletion travels on to the next device.
          ops.putTombstones.push(them.tomb);
        }
        continue;
      }

      const { item, keptCover } = completed(collection, them.item, row);
      if (!row) {
        if (newer) {
          put(ops, collection, item, row);
          if (tomb) ops.deleteTombstones.push([collection, id]);
          n.added++;
        } else {
          n.kept++; // deleted here after it was changed there
        }
      } else if (sameContent(collection, item.entry, row)) {
        n.unchanged++;
      } else if (newer) {
        put(ops, collection, item, row);
        if (keptCover) counts.coversKept++;
        n.updated++;
      } else {
        n.kept++;
      }
    }
  }
  return { mode: "merge", ops, counts };
}

/**
 * Restore: every entry in the file replaces the phone's copy with the same id;
 * later duplicates in the file win. Tombstones in the file are ignored and
 * nothing is deleted. An entry already identical is left alone.
 */
export function planRestore(incoming, local) {
  const ops = emptyOps();
  const counts = { wine: emptyCounts(), record: emptyCounts(), coversKept: 0 };

  for (const collection of COLLECTIONS) {
    const rows = rowsOf(local, collection);
    const tombs = tombsOf(local, collection);
    const n = counts[collection];
    const last = new Map();
    for (const item of entriesOf(incoming, collection)) last.set(item.entry.id, item);

    for (const [id, raw] of last) {
      const row = rows.get(id);
      const { item, keptCover } = completed(collection, raw, row);
      if (row && sameContent(collection, item.entry, row)) {
        n.unchanged++;
        continue;
      }
      put(ops, collection, item, row);
      if (tombs.has(id)) ops.deleteTombstones.push([collection, id]);
      if (keptCover) counts.coversKept++;
      if (row) n.updated++;
      else n.added++;
    }
  }
  return { mode: "restore", ops, counts };
}

/** Whether a plan writes anything at all. */
export function planWrites({ ops }) {
  return Object.values(ops).some((list) => list.length > 0);
}

/** Whether a plan replaces or deletes something the phone has — the cue for a safety copy. */
export function planReplaces({ counts }) {
  return COLLECTIONS.some((c) => counts[c].updated + counts[c].deleted > 0);
}
