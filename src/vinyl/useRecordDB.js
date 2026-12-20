import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { openDB, reqToPromise, commitStores, getStore, STORE, tombstone } from "../shared/idb.js";
import { makeThumbnail } from "../shared/image.js";
import { planPhotoChange } from "../shared/photos.js";
import { dbGetPhotos, deleteWithPhotos } from "../shared/photoStore.js";
import { safeImageDataUrl } from "../shared/sanitize.js";
import { markCollectionChanged } from "../shared/backupStatus.js";
import { nextStamp, observeRows } from "../shared/syncMeta.js";
import { foldText as fold, matchesAllWords } from "../shared/localMatch.js";
import {
  createRecord,
  musicYear,
  GOLDMINE_RANK,
  RECORD_STATUS,
} from "./recordSchema.js";

// `cover` argument convention, used by every write below:
//   undefined → leave the stored cover untouched
//   null      → remove the cover
//   data URL  → replace the cover (a thumbnail is derived from it automatically)
const UNCHANGED = undefined;

// ---- Low-level DB operations ----

/**
 * Derive the inline thumbnail from a full cover before any transaction opens —
 * canvas work is async and would let an open IndexedDB transaction auto-commit.
 */
async function prepare(record, cover) {
  // Every save is a change: it gets a fresh `updatedAt` (ADR-H2).
  const entry = createRecord({ ...record, updatedAt: nextStamp() });
  if (cover === UNCHANGED) return { entry, coverOp: "skip" };
  if (cover === null) {
    entry.coverThumbBase64 = null;
    return { entry, coverOp: "delete" };
  }
  const full = safeImageDataUrl(cover);
  if (!full) {
    entry.coverThumbBase64 = null;
    return { entry, coverOp: "delete" };
  }
  entry.coverThumbBase64 = safeImageDataUrl(await makeThumbnail(full));
  return { entry, coverOp: "put", full };
}

/** A live record never has a tombstone, so any left for its id goes in the same transaction. */
export async function dbPutRecord(record, cover = UNCHANGED) {
  const db = await openDB();
  const { entry, coverOp, full } = await prepare(record, cover);

  const names = coverOp === "skip"
    ? [STORE.RECORDS, STORE.TOMBSTONES]
    : [STORE.RECORDS, STORE.COVERS, STORE.TOMBSTONES];
  await commitStores(db, names, (s) => {
    s[STORE.RECORDS].put(entry);
    s[STORE.TOMBSTONES].delete(["record", entry.id]);
    if (coverOp === "put") s[STORE.COVERS].put({ id: entry.id, full });
    else if (coverOp === "delete") s[STORE.COVERS].delete(entry.id);
  });
  return entry;
}

/**
 * Add, remove or re-order one record's photos (planPhotoChange). The main photo
 * is the cover; its thumbnail is made before the transaction opens.
 */
export async function dbChangeRecordPhotos(id, change) {
  const db = await openDB();
  const record = await dbGetRecord(id);
  if (!record) throw new Error("record_missing");
  // A file may have brought a thumbnail only: that is then the main photo.
  const main = (await dbGetCover(id)) ?? record.coverThumbBase64;
  const extras = await dbGetPhotos(record.photoIds);
  const next = planPhotoChange({ main, extras }, change);
  const entry = createRecord({ ...record, photoIds: next.photoIds, updatedAt: nextStamp() });
  if (next.mainChanged) {
    entry.coverThumbBase64 = next.main ? safeImageDataUrl(await makeThumbnail(next.main)) : null;
  }
  await commitStores(db, [STORE.RECORDS, STORE.COVERS, STORE.PHOTOS], (s) => {
    s[STORE.RECORDS].put(entry);
    if (next.mainChanged) {
      if (next.main) s[STORE.COVERS].put({ id, full: next.main });
      else s[STORE.COVERS].delete(id);
    }
    for (const photoId of next.remove) s[STORE.PHOTOS].delete(photoId);
    for (const row of next.put) s[STORE.PHOTOS].put(row);
  });
  return { entry, ...next };
}

/**
 * Record and cover go away together, in one transaction, and a tombstone stays
 * so another device learns it was deleted.
 */
export async function dbDeleteRecord(id) {
  const db = await openDB();
  await commitStores(db, [STORE.RECORDS, STORE.COVERS, STORE.PHOTOS, STORE.TOMBSTONES], (s) => {
    deleteWithPhotos(s[STORE.RECORDS], s[STORE.PHOTOS], id);
    s[STORE.COVERS].delete(id);
    s[STORE.TOMBSTONES].put(tombstone("record", id, nextStamp()));
  });
}

export async function dbGetRecord(id) {
  const db = await openDB();
  return reqToPromise(getStore(db, STORE.RECORDS).get(id));
}

export async function dbGetAllRecords() {
  const db = await openDB();
  return reqToPromise(getStore(db, STORE.RECORDS).getAll());
}

/** Full-resolution cover for one record, or null. Read by the detail view and export. */
export async function dbGetCover(id) {
  const db = await openDB();
  const row = await reqToPromise(getStore(db, STORE.COVERS).get(id));
  return safeImageDataUrl(row?.full) ?? null;
}

// ---- Pure filter + sort (client-side, used by the vinyl FilterBar) ----

export const SORT = {
  NEWEST: "newest",
  ARTIST_ASC: "artist-asc",
  TITLE_ASC: "title-asc",
  YEAR_DESC: "year-desc",
  YEAR_ASC: "year-asc",
  RATING_DESC: "rating-desc",
};

const norm = (s) => (s ?? "").toString().toLowerCase().trim();
const cmp = (a, b) => norm(a).localeCompare(norm(b), "no");
const hasAny = (list, term) => (list || []).some((v) => fold(v).includes(fold(term)));

/** Everything the free-text search looks through, folded (K-08). */
export function recordSearchText(r) {
  return [
    r.artist, r.title, r.label, r.catalogNumber, r.pressingNote, r.myNotes, r.country,
    r.releaseYear, r.originalYear, r.storageLocation, r.barcode,
    ...(r.genres || []), ...(r.styles || []), ...(r.formats || []),
    ...(r.tracks || []).map((t) => t.title), ...(r.credits || []).map((c) => c.name),
  ]
    .map(fold)
    .join(" ");
}

// Matching folds case and accents; sorting (cmp) keeps them for Norwegian order.
export function filterAndSortRecords(records, filters = {}) {
  const {
    status,
    artist,
    genre,
    style,
    format,
    label,
    decade, // e.g. 1970 → everything from 1970–1979
    condition, // minimum acceptable media grade
    search,
    sort = SORT.NEWEST,
  } = filters;

  const minRank = condition ? GOLDMINE_RANK[condition] : null;

  let out = records.filter((r) => {
    if (status && r.status !== status) return false;
    if (artist && !fold(r.artist).includes(fold(artist))) return false;
    if (label && !fold(r.label).includes(fold(label))) return false;
    if (genre && !hasAny(r.genres, genre)) return false;
    if (style && !hasAny(r.styles, style)) return false;
    if (format && !hasAny(r.formats, format)) return false;
    if (decade) {
      const y = musicYear(r);
      if (y == null || y < decade || y > decade + 9) return false;
    }
    if (minRank != null) {
      const rank = GOLDMINE_RANK[r.mediaCondition];
      if (rank == null || rank > minRank) return false;
    }
    if (search) {
      if (!matchesAllWords(recordSearchText(r), search)) return false;
    }
    return true;
  });

  // Unknown years sort last in both directions rather than clumping at one end.
  const byYear = (dir) => (a, b) => {
    const ya = musicYear(a);
    const yb = musicYear(b);
    if (ya == null && yb == null) return cmp(a.artist, b.artist);
    if (ya == null) return 1;
    if (yb == null) return -1;
    return dir === "asc" ? ya - yb : yb - ya;
  };

  out = out.slice().sort((a, b) => {
    switch (sort) {
      case SORT.ARTIST_ASC:
        return cmp(a.artist, b.artist) || (musicYear(a) ?? 0) - (musicYear(b) ?? 0);
      case SORT.TITLE_ASC:
        return cmp(a.title, b.title);
      case SORT.YEAR_DESC:
        return byYear("desc")(a, b);
      case SORT.YEAR_ASC:
        return byYear("asc")(a, b);
      case SORT.RATING_DESC:
        return (b.myRating ?? -1) - (a.myRating ?? -1);
      case SORT.NEWEST:
      default:
        return (b.addedAt ?? "").localeCompare(a.addedAt ?? "");
    }
  });

  return out;
}

/** Async DB-backed query, mirroring queryWines. */
export async function queryRecords(filters = {}) {
  return filterAndSortRecords(await dbGetAllRecords(), filters);
}

// ---- React hook ----

export function useRecordDB() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // Full covers are large; keep the ones already read this session.
  const coverCache = useRef(new Map());

  const refresh = useCallback(async () => {
    try {
      // An import writes behind the hook's back, so a reload cannot trust the cache.
      coverCache.current.clear();
      const all = await dbGetAllRecords();
      observeRows(all);
      setRecords(all);
      setError(null);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const saveRecord = useCallback(async (record, cover = UNCHANGED) => {
    const entry = await dbPutRecord(record, cover);
    markCollectionChanged();
    if (cover !== UNCHANGED) coverCache.current.delete(entry.id);
    setRecords((prev) => {
      const i = prev.findIndex((r) => r.id === entry.id);
      return i === -1 ? [...prev, entry] : prev.map((r) => (r.id === entry.id ? entry : r));
    });
    return entry;
  }, []);

  const addRecord = saveRecord;
  const updateRecord = saveRecord;

  const changePhotos = useCallback(async (id, change) => {
    const result = await dbChangeRecordPhotos(id, change);
    markCollectionChanged();
    if (result.mainChanged) coverCache.current.set(id, result.main);
    setRecords((prev) => prev.map((r) => (r.id === id ? result.entry : r)));
    return result;
  }, []);

  const deleteRecord = useCallback(async (id) => {
    await dbDeleteRecord(id);
    markCollectionChanged();
    coverCache.current.delete(id);
    setRecords((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const getRecord = useCallback(
    async (id) => records.find((r) => r.id === id) ?? (await dbGetRecord(id)),
    [records]
  );

  const getCover = useCallback(async (id) => {
    if (coverCache.current.has(id)) return coverCache.current.get(id);
    const full = await dbGetCover(id);
    coverCache.current.set(id, full);
    return full;
  }, []);

  const stats = useMemo(() => {
    const owned = records.filter((r) => r.status === RECORD_STATUS.OWNED);
    const wish = records.filter((r) => r.status === RECORD_STATUS.WISH);
    const spentNOK = owned.reduce((sum, r) => sum + (r.purchasePriceNOK || 0), 0);
    const plays = records.reduce((sum, r) => sum + (r.plays || 0), 0);
    return { total: records.length, owned: owned.length, wish: wish.length, spentNOK, plays };
  }, [records]);

  return {
    records,
    loading,
    error,
    stats,
    refresh,
    addRecord,
    updateRecord,
    saveRecord,
    deleteRecord,
    changePhotos,
    getRecord,
    getCover,
  };
}
