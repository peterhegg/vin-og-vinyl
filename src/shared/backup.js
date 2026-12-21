// Backup file format v2 — one file for the whole app (docs/ARCHITECTURE.md, ADR-6).
//
// This module owns both directions. It is the only place that knows what a backup
// file looks like, so the writer and the reader can never drift apart.
//
//   {
//     "app": "vin-og-vinyl",
//     "version": 2,
//     "exportedAt": "2026-09-08T12:00:00.000Z",
//     "deviceId": "…",                 optional, which install wrote the file
//     "wines":   [ /* as in v1, plus optional updatedAt */ ],
//     "records": [ /* with coverImageBase64 joined in from the covers store */ ],
//                  (wines and records with extra photos also carry
//                   "photos": [ { "id": "…", "full": "data:…" } ] for their photoIds)
//     "tombstones": [ { "collection": "wine", "id": "…", "deletedAt": "…" } ]   optional
//   }
//
// `openedAt` on a wine is optional too. The three wine lists are not stored: they
// follow from `status`, `quantity`, the rating and `openedAt`, so older files
// sort themselves.
//
// `photoIds` and `photos` are optional additions to version 2 as well: an older
// app keeps the main photo and skips the rest.
//
// `deviceId`, `updatedAt` and `tombstones` came with merging between devices
// (ADR-H2). They are optional additions to version 2, not a version 3: an older
// app reads the file as before and skips what it does not know, while it would
// refuse a higher version outright.
//
// What leaves the phone is the two collections and their tombstones, nothing else.
// Tokens and preferences live in localStorage and are never read here.
//
// It sits in shared/ even though it imports both schemas: a backup spans the whole
// app by definition, so there is no collection-neutral place for it. The shared
// *components* rule (ADR-5) is untouched — nothing here renders.

import { openDB, reqToPromise, commitStores, getStore, getStores, STORE, tombstone } from "./idb.js";
import { safeImageDataUrl, safeStamp } from "./sanitize.js";
import { photoRows } from "./photos.js";
import { dbGetPhotos } from "./photoStore.js";
import { makeThumbnail } from "./image.js";
import { markExported, markCollectionChanged, requestPersistentStorage } from "./backupStatus.js";
import { getDeviceId, observeStamp } from "./syncMeta.js";
import { COLLECTIONS, changedAtOf, planMerge, planRestore, planReplaces, planWrites } from "./merge.js";
import { normalizeWine } from "../wine/wineSchema.js";
import { normalizeRecord } from "../vinyl/recordSchema.js";

export const BACKUP_APP = "vin-og-vinyl";
export const BACKUP_VERSION = 2;

const MIME = "application/json;charset=utf-8";

/** Entries serialised, with their images, before the buffer is flushed. */
const BATCH = 20;

/** Tombstones carry no images, so they only need a flush ceiling. */
const TOMBSTONE_FLUSH = 100;

/** More tombstones than any real shelf will ever have; a hand-made file gets no further. */
const MAX_TOMBSTONES = 100_000;

/**
 * Refuse a file this large before reading it. `file.text()` decodes the whole
 * thing into one JS string and `JSON.parse` builds a second copy of it; a few
 * hundred megabytes of that kills the tab on a phone with no message at all.
 * A shelf of covers is a few tens of megabytes; with several photos per entry it
 * can pass a hundred, and a file the app wrote must be one it can read back.
 */
export const MAX_BACKUP_BYTES = 256 * 1024 * 1024;

/** Thrown by parseBackup and readBackupFile. `code` drives the message the UI shows. */
export class BackupError extends Error {
  constructor(code) {
    super(code);
    this.name = "BackupError";
    this.code = code;
  }
}

export function backupFilename(date = new Date(), kind = "eksport") {
  return `vin-og-vinyl-${kind}-${date.toISOString().slice(0, 10)}.json`;
}

// ---- Writing ----

/**
 * Full covers live in their own store (ADR-4), so read them back a batch at a time.
 * Every get() is issued synchronously into the same transaction — awaiting between
 * two requests would let an idle transaction auto-commit.
 */
async function readCovers(db, ids) {
  const store = getStore(db, STORE.COVERS);
  const pairs = await Promise.all(
    ids.map(async (id) => {
      const row = await reqToPromise(store.get(id));
      return [id, safeImageDataUrl(row?.full)];
    })
  );
  return new Map(pairs.filter(([, full]) => full));
}

/**
 * Serialise the whole collection into a Blob without ever holding the finished
 * JSON as one string. A shelf of a few hundred covers is tens of megabytes, and a
 * single JSON.stringify of that can fail outright on a phone (ADR-6).
 *
 * Each entry is stringified on its own and the buffer is folded into the Blob every
 * batch, so the JS heap only ever holds one window of the file at a time — the rest
 * is already in browser-managed (disk-backed) blob storage.
 */
export async function createBackupBlob() {
  let blob = new Blob([], { type: MIME });
  let parts = [];

  const flush = () => {
    if (!parts.length) return;
    blob = new Blob([blob, ...parts], { type: MIME });
    parts = [];
  };

  // Read from the database, not from what a screen holds: a list that failed to
  // load, or another tab's newer writes, must not leave entries out of the file.
  // One transaction, so entries and tombstones are from the same moment.
  const db = await openDB();
  const { stores } = getStores(db, [STORE.WINES, STORE.RECORDS, STORE.TOMBSTONES]);
  const [wines, records, tombstones] = await Promise.all([
    reqToPromise(stores[STORE.WINES].getAll()),
    reqToPromise(stores[STORE.RECORDS].getAll()),
    reqToPromise(stores[STORE.TOMBSTONES].getAll()),
  ]);
  let deviceId = null;
  try {
    deviceId = await getDeviceId();
  } catch {
    // Only used to say "this file came from this phone"; the backup matters more.
  }

  parts.push(
    "{\n" +
      `  "app": ${JSON.stringify(BACKUP_APP)},\n` +
      `  "version": ${BACKUP_VERSION},\n` +
      `  "exportedAt": ${JSON.stringify(new Date().toISOString())},\n` +
      (deviceId ? `  "deviceId": ${JSON.stringify(deviceId)},\n` : "") +
      '  "wines": ['
  );

  // Images live in their own stores (ADR-4). The file is meant to be
  // self-contained: they are joined back in, only where there are any.
  const writeEntries = async (entries, hasCover) => {
    for (let i = 0; i < entries.length; i += BATCH) {
      const slice = entries.slice(i, i + BATCH);
      const covers = hasCover ? await readCovers(db, slice.map((r) => r.id)) : null;
      for (const [j, item] of slice.entries()) {
        const full = covers?.get(item.id);
        const photos = await dbGetPhotos(item.photoIds);
        const entry = {
          ...item,
          ...(full ? { coverImageBase64: full } : null),
          ...(photos.length ? { photos } : null),
        };
        parts.push(`${i + j ? "," : ""}\n    ${JSON.stringify(entry)}`);
      }
      flush();
    }
  };

  await writeEntries(wines, false);
  parts.push('\n  ],\n  "records": [');
  await writeEntries(records, true);

  parts.push('\n  ],\n  "tombstones": [');
  tombstones.forEach(({ collection, id, deletedAt }, i) => {
    parts.push(`${i ? "," : ""}\n    ${JSON.stringify({ collection, id, deletedAt })}`);
    if (parts.length >= TOMBSTONE_FLUSH) flush();
  });

  parts.push("\n  ]\n}\n");
  flush();
  return blob;
}

/**
 * The same file, wrapped for the share sheet, or null when this browser cannot
 * share files. Chrome on Android refuses `.json` in a share (it is not on its
 * list of permitted file types), so a plain-text copy with the same JSON inside
 * is the fallback; "Hent fra fil" reads both.
 */
export function shareableFile(blob, date = new Date()) {
  if (typeof navigator.share !== "function" || typeof navigator.canShare !== "function") return null;
  const name = backupFilename(date, "deling");
  const candidates = [
    new File([blob], name, { type: "application/json" }),
    new File([blob], name.replace(/\.json$/, ".txt"), { type: "text/plain" }),
  ];
  return candidates.find((file) => {
    try {
      return navigator.canShare({ files: [file] });
    } catch {
      return false;
    }
  }) ?? null;
}

/** Hands the blob to the browser as a download. */
export function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  // Firefox only follows the click when the anchor is in the document.
  document.body.appendChild(a);
  a.click();
  a.remove();
  // A large blob must stay alive until the download has actually started.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/**
 * Export both collections to a downloaded file. Returns the filename.
 * Also records the export, which resets the backup reminder (backupStatus.js).
 */
export async function exportBackup() {
  const filename = backupFilename();
  saveBlob(await createBackupBlob(), filename);
  markExported();
  requestPersistentStorage();
  return filename;
}

// ---- Reading ----

/**
 * Recognise a backup file and hand back the raw lists. Nothing is sanitised
 * here — normalizeImport does that, so a caller cannot skip it by accident.
 *
 * v2  → both collections, plus tombstones and the writer's deviceId when present.
 * v1  → a bare array, or `{ wines: [...] }` with no version. Wines only.
 * v3+ → rejected outright rather than half-read.
 */
export function parseBackup(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new BackupError("invalid_json");
  }

  let version = 1;
  let wines = [];
  let records = [];
  let tombstones = [];
  let deviceId = null;
  let exportedAt = null;

  if (Array.isArray(parsed)) {
    wines = parsed; // oldest shape: the wine array on its own
  } else if (parsed && typeof parsed === "object") {
    version = Number.isFinite(+parsed.version) ? Math.trunc(+parsed.version) : 1;
    if (version > BACKUP_VERSION) throw new BackupError("future_version");
    if (Array.isArray(parsed.wines)) wines = parsed.wines;
    // v1 had no records; anything calling itself one in a v1 file is not ours.
    if (version >= 2) {
      if (Array.isArray(parsed.records)) records = parsed.records;
      if (Array.isArray(parsed.tombstones)) tombstones = parsed.tombstones;
      if (typeof parsed.deviceId === "string") deviceId = parsed.deviceId.slice(0, 100);
      exportedAt = safeStamp(parsed.exportedAt);
    }
  } else {
    throw new BackupError("not_a_backup");
  }

  if (!wines.length && !records.length && !tombstones.length) throw new BackupError("empty");
  return { version, wines, records, tombstones, deviceId, exportedAt };
}

export async function readBackupFile(file) {
  if (file?.size > MAX_BACKUP_BYTES) throw new BackupError("too_large");
  return parseBackup(await file.text());
}

/** The same id rule as safeId, except that a bad id is dropped instead of replaced. */
function tombstoneId(value) {
  if (typeof value === "string" && value.trim() && value.length <= 200) return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return null;
}

export function normalizeTombstones(list) {
  const out = [];
  if (!Array.isArray(list)) return out;
  for (const raw of list) {
    if (out.length >= MAX_TOMBSTONES) break;
    if (!raw || typeof raw !== "object" || !COLLECTIONS.includes(raw.collection)) continue;
    const id = tombstoneId(raw.id);
    const deletedAt = safeStamp(raw.deletedAt);
    if (id && deletedAt) out.push(tombstone(raw.collection, id, deletedAt));
  }
  return out;
}

/** A raw entry's extra photos, or null when the file predates them. */
const filePhotos = (raw) => (Array.isArray(raw?.photoIds) ? photoRows(raw.photos) : null);

/**
 * Sanitise everything a file brings, once, before either plan looks at it. Each
 * entry carries `time`, when it last changed, worked out from the raw entry: an
 * entry with no dates at all is as old as can be, not "now".
 *
 * Async because a hand-edited file may carry a full cover but no thumbnail, and
 * deriving one needs a canvas. That happens here, before any transaction opens.
 */
export async function normalizeImport({ wines = [], records = [], tombstones = [] } = {}) {
  const wineItems = [];
  for (const raw of wines) {
    const entry = normalizeWine(raw);
    if (!entry) continue;
    const time = changedAtOf(raw);
    entry.updatedAt = time;
    // Files from before the wine lists say nothing about opened bottles.
    wineItems.push({ entry, time, photos: filePhotos(raw), hasOpenedAt: "openedAt" in raw });
  }

  const recordItems = [];
  for (const raw of records) {
    const entry = normalizeRecord(raw);
    if (!entry) continue;
    const time = changedAtOf(raw);
    entry.updatedAt = time;
    const full = safeImageDataUrl(raw?.coverImageBase64);
    if (full && !entry.coverThumbBase64) {
      try {
        entry.coverThumbBase64 = safeImageDataUrl(await makeThumbnail(full));
      } catch {
        // A cover we cannot decode is not worth losing the record over.
      }
    }
    recordItems.push({ entry, full, time, photos: filePhotos(raw) });
  }

  return { wines: wineItems, records: recordItems, tombstones: normalizeTombstones(tombstones) };
}

/** What the phone holds now, in the shape merge.js plans against. One read transaction. */
async function readLocal() {
  const db = await openDB();
  const { stores } = getStores(db, [STORE.WINES, STORE.RECORDS, STORE.TOMBSTONES]);
  const [wines, records, tombs] = await Promise.all([
    reqToPromise(stores[STORE.WINES].getAll()),
    reqToPromise(stores[STORE.RECORDS].getAll()),
    reqToPromise(stores[STORE.TOMBSTONES].getAll()),
  ]);
  const tombstones = { wine: new Map(), record: new Map() };
  for (const t of tombs) tombstones[t.collection]?.set(t.id, t);
  return {
    wines: new Map(wines.map((w) => [w.id, w])),
    records: new Map(records.map((r) => [r.id, r])),
    tombstones,
  };
}

const plan = (mode, incoming, local) =>
  mode === "merge" ? planMerge(incoming, local) : planRestore(incoming, local);

/**
 * Write a plan's ops in a single transaction over every store they touch (ADR-3),
 * so a file that turns out to be bad halfway cannot leave the app half-imported:
 * a failed import changes nothing.
 */
async function commitOps(ops) {
  const db = await openDB();
  const names = [STORE.WINES, STORE.RECORDS, STORE.COVERS, STORE.PHOTOS, STORE.TOMBSTONES];
  await commitStores(db, names, (s) => {
    for (const id of ops.deletePhotos) s[STORE.PHOTOS].delete(id);
    for (const row of ops.putPhotos) s[STORE.PHOTOS].put(row);
    for (const id of ops.deleteWines) s[STORE.WINES].delete(id);
    for (const id of ops.deleteRecords) {
      s[STORE.RECORDS].delete(id);
      s[STORE.COVERS].delete(id);
    }
    for (const t of ops.putTombstones) s[STORE.TOMBSTONES].put(t);
    for (const key of ops.deleteTombstones) s[STORE.TOMBSTONES].delete(key);
    for (const wine of ops.putWines) s[STORE.WINES].put(wine);
    for (const { entry, full } of ops.putRecords) {
      s[STORE.RECORDS].put(entry);
      // No cover in the file: the phone keeps its own, and the plan kept the
      // matching thumbnail on the entry.
      if (full) s[STORE.COVERS].put({ id: entry.id, full });
    }
  });
}

/**
 * Import a normalised file in `mode` ("merge" or "restore"). The plan is made
 * again from what the phone holds right now — not reused from the preview — so a
 * change made in between is weighed too. Returns the plan that was written.
 *
 * `beforeReplace({ wines, records })` runs when that plan replaces or deletes
 * something, with exactly what the phone holds, before anything is written: the
 * caller saves its safety copy there. If it throws, nothing is imported.
 */
export async function applyImport(incoming, mode, { beforeReplace } = {}) {
  const local = await readLocal();
  const result = plan(mode, incoming, local);
  if (!planWrites(result)) return result;
  if (beforeReplace && planReplaces(result)) {
    await beforeReplace({ wines: [...local.wines.values()], records: [...local.records.values()] });
  }
  await commitOps(result.ops);

  for (const item of [...incoming.wines, ...incoming.records]) observeStamp(item.time);
  for (const t of incoming.tombstones) observeStamp(t.deletedAt);
  // A restore puts back what a file already holds. A merge makes a combination
  // that exists nowhere else yet, so it counts as a change worth backing up.
  if (mode === "merge") markCollectionChanged();
  // An import is often the first write on a new phone; it is worth keeping.
  requestPersistentStorage();
  return result;
}

/** Parse, normalise and apply in one call, without a confirmation step. */
export async function importBackup(lists, mode = "restore") {
  return applyImport(await normalizeImport(lists), mode);
}

/**
 * Read a picked file and work out both plans, so the user can see what each
 * mode would do before anything is written (Q1-05). Throws BackupError on a bad file.
 */
export async function prepareImportFile(file) {
  const parsed = await readBackupFile(file);
  const incoming = await normalizeImport(parsed);
  const local = await readLocal();
  let deviceId = null;
  try {
    deviceId = await getDeviceId();
  } catch {
    /* only used for the "made on this phone" hint */
  }
  return {
    version: parsed.version,
    exportedAt: parsed.exportedAt,
    fromThisDevice: Boolean(deviceId && parsed.deviceId === deviceId),
    incoming,
    plans: { merge: plan("merge", incoming, local), restore: plan("restore", incoming, local) },
  };
}
