import { useCallback, useEffect, useMemo, useState } from "react";
import { createWine, isInList } from "./wineSchema.js";
import { planPhotoChange } from "../shared/photos.js";
import { dbGetPhotos, deleteWithPhotos } from "../shared/photoStore.js";
import { openDB, reqToPromise, commitStores, getStore, STORE, tombstone } from "../shared/idb.js";
import { markCollectionChanged } from "../shared/backupStatus.js";
import { nextStamp, observeRows } from "../shared/syncMeta.js";
import { wineMatches } from "./wineFacets.js";

// The database itself is owned by src/shared/idb.js — name, version and upgrade
// ladder live there so the wine and vinyl hooks can never disagree (ADR-3).
const tx = (db, mode) => getStore(db, STORE.WINES, mode);

// ---- Low-level DB operations ----

/**
 * Every save is a change: it gets a fresh `updatedAt` (ADR-H2). A live wine never
 * has a tombstone, so any left for its id goes in the same transaction.
 * Writes resolve on commit, not on request success (Q1-04): wines carry the
 * label photo inline, so they are the writes most likely to hit the quota.
 */
async function dbPutWine(wine) {
  const db = await openDB();
  const record = createWine({ ...wine, updatedAt: nextStamp() }); // ensure full shape
  await commitStores(db, [STORE.WINES, STORE.TOMBSTONES], (s) => {
    s[STORE.WINES].put(record);
    s[STORE.TOMBSTONES].delete(["wine", record.id]);
  });
  return record;
}

export const dbAddWine = dbPutWine;
export const dbUpdateWine = dbPutWine;

/** The wine goes, and a tombstone stays so another device learns it was deleted. */
export async function dbDeleteWine(id) {
  const db = await openDB();
  await commitStores(db, [STORE.WINES, STORE.PHOTOS, STORE.TOMBSTONES], (s) => {
    deleteWithPhotos(s[STORE.WINES], s[STORE.PHOTOS], id);
    s[STORE.TOMBSTONES].put(tombstone("wine", id, nextStamp()));
  });
}

/** Add, remove or re-order one wine's photos (planPhotoChange), in one transaction. */
export async function dbChangeWinePhotos(id, change) {
  const db = await openDB();
  const wine = await dbGetWine(id);
  if (!wine) throw new Error("wine_missing");
  const extras = await dbGetPhotos(wine.photoIds);
  const next = planPhotoChange({ main: wine.labelImageBase64, extras }, change);
  const entry = createWine({ ...wine, labelImageBase64: next.main, photoIds: next.photoIds, updatedAt: nextStamp() });
  await commitStores(db, [STORE.WINES, STORE.PHOTOS], (s) => {
    s[STORE.WINES].put(entry);
    for (const photoId of next.remove) s[STORE.PHOTOS].delete(photoId);
    for (const row of next.put) s[STORE.PHOTOS].put(row);
  });
  return { entry, ...next };
}

export async function dbGetWine(id) {
  const db = await openDB();
  return reqToPromise(tx(db, "readonly").get(id));
}

export async function dbGetAllWines() {
  const db = await openDB();
  return reqToPromise(tx(db, "readonly").getAll());
}

// ---- Pure filter + sort (client-side, used by FilterBar) ----

export const SORT = {
  SCORE_DESC: "score-desc",
  NEWEST: "newest",
  PRICE_ASC: "price-asc",
  NAME_ASC: "name-asc",
};

const norm = (s) => (s ?? "").toString().toLowerCase().trim();

/**
 * The wines that pass `filters` (see wineFacets.js), in `sort` order. `list`
 * limits the result to one of the three wine lists.
 */
export function filterAndSortWines(wines, filters = {}) {
  const { list, sort = SORT.NEWEST } = filters;

  // Matching folds case and accents ("rose" finds "Rosévin"); sorting keeps them.
  let out = wines.filter((w) => (!list || isInList(w, list)) && wineMatches(w, filters));

  out = out.slice().sort((a, b) => {
    switch (sort) {
      case SORT.SCORE_DESC:
        return (b.myScore ?? -1) - (a.myScore ?? -1);
      case SORT.PRICE_ASC:
        return (a.priceNOK ?? Infinity) - (b.priceNOK ?? Infinity);
      case SORT.NAME_ASC:
        return norm(a.name).localeCompare(norm(b.name), "no");
      case SORT.NEWEST:
      default:
        return (b.addedAt ?? "").localeCompare(a.addedAt ?? "");
    }
  });

  return out;
}

/** Async DB-backed query. */
export async function queryWines(filters = {}) {
  const all = await dbGetAllWines();
  return filterAndSortWines(all, filters);
}

// ---- React hook ----

export function useWineDB() {
  const [wines, setWines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    try {
      const all = await dbGetAllWines();
      observeRows(all);
      setWines(all);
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

  // Upsert in state too: a second save of the same new wine (double tap, retry)
  // must replace, not append — the DB already does `put` by id (K-05).
  const addWine = useCallback(async (wine) => {
    const rec = await dbAddWine(wine);
    markCollectionChanged();
    setWines((prev) => {
      const i = prev.findIndex((w) => w.id === rec.id);
      return i === -1 ? [...prev, rec] : prev.map((w) => (w.id === rec.id ? rec : w));
    });
    return rec;
  }, []);

  const updateWine = useCallback(async (wine) => {
    const rec = await dbUpdateWine(wine);
    markCollectionChanged();
    setWines((prev) => prev.map((w) => (w.id === rec.id ? rec : w)));
    return rec;
  }, []);

  const changePhotos = useCallback(async (id, change) => {
    const result = await dbChangeWinePhotos(id, change);
    markCollectionChanged();
    setWines((prev) => prev.map((w) => (w.id === id ? result.entry : w)));
    return result;
  }, []);

  const deleteWine = useCallback(async (id) => {
    await dbDeleteWine(id);
    markCollectionChanged();
    setWines((prev) => prev.filter((w) => w.id !== id));
  }, []);

  const getWine = useCallback(
    async (id) => wines.find((w) => w.id === id) ?? (await dbGetWine(id)),
    [wines]
  );

  const stats = useMemo(() => {
    const bottles = wines.reduce((sum, w) => sum + (w.quantity || 0), 0);
    return { total: wines.length, bottles };
  }, [wines]);

  return {
    wines,
    loading,
    error,
    stats,
    refresh,
    addWine,
    updateWine,
    deleteWine,
    changePhotos,
    getWine,
  };
}
