// Shared IndexedDB access.
//
// This module owns the database name, the version number and the whole upgrade
// ladder. No hook opens the database on its own — two openers with different
// version constants would race, and whichever loaded first would decide whether
// the other got a VersionError or a blocked upgrade. See docs/ARCHITECTURE.md (ADR-3).

// Internal key only, never shown to the user. Deliberately still the old name so
// existing installs keep their data — see docs/PLAN.md.
const DB_NAME = "vinkjeller-db";
const DB_VERSION = 4;

export const STORE = {
  WINES: "wines",
  RECORDS: "records",
  COVERS: "covers",
  TOMBSTONES: "tombstones",
  META: "meta",
  PHOTOS: "photos",
};

let dbPromise = null;

/** v0 → v1. Never change this: it must produce the same shape an old install already has. */
function createWineStore(db) {
  const store = db.createObjectStore(STORE.WINES, { keyPath: "id" });
  store.createIndex("status", "status", { unique: false });
  store.createIndex("country", "country", { unique: false });
  store.createIndex("region", "region", { unique: false });
  store.createIndex("grapes", "grapes", { unique: false, multiEntry: true });
  store.createIndex("type", "type", { unique: false });
  store.createIndex("myScore", "myScore", { unique: false });
  store.createIndex("wantAgain", "wantAgain", { unique: false });
  store.createIndex("addedAt", "addedAt", { unique: false });
}

/**
 * v1 → v2. Adds the vinyl collection. Indexes are deliberately minimal: the read
 * path is getAll() + filtering in memory, so extra indexes would only cost on write.
 */
function createRecordStores(db) {
  const records = db.createObjectStore(STORE.RECORDS, { keyPath: "id" });
  records.createIndex("status", "status", { unique: false });
  records.createIndex("addedAt", "addedAt", { unique: false });
  records.createIndex("artist", "artist", { unique: false });
  records.createIndex("discogsId", "discogsId", { unique: false });

  // Full-resolution cover art, keyed by record id. Kept out of the record itself so
  // getAll() stays cheap — the record carries only a small thumbnail (ADR-4).
  db.createObjectStore(STORE.COVERS, { keyPath: "id" });
}

/**
 * v2 → v3. What syncing between devices needs (docs/analysis/H-foto-synk.md, ADR-H2).
 * Purely additive: "wines", "records" and "covers" are not touched, and no row is
 * rewritten — a row without `updatedAt` is read as `updatedAt = addedAt`.
 *
 * - tombstones: one row per deleted entry, `{ collection, id, deletedAt }`, written
 *   in the same transaction as the delete, so a merge can tell "deleted here" from
 *   "never had it". Never pruned: a tombstone is under 100 bytes, and pruning would
 *   let a device that was away longer bring deleted entries back.
 * - meta: small key/value rows (`deviceId`).
 */
function createSyncStores(db) {
  if (!db.objectStoreNames.contains(STORE.TOMBSTONES)) {
    db.createObjectStore(STORE.TOMBSTONES, { keyPath: ["collection", "id"] });
  }
  if (!db.objectStoreNames.contains(STORE.META)) {
    db.createObjectStore(STORE.META, { keyPath: "key" });
  }
}

/**
 * v3 → v4. Extra photos of wines and records, one row per photo, `{ id, full }`
 * (see photos.js). Purely additive: the main photos stay where they were.
 */
function createPhotoStore(db) {
  if (!db.objectStoreNames.contains(STORE.PHOTOS)) {
    db.createObjectStore(STORE.PHOTOS, { keyPath: "id" });
  }
}

/**
 * Each step is independent and guarded, so any starting version lands on the same
 * shape and re-running a step is harmless.
 */
function upgrade(db, oldVersion) {
  if (oldVersion < 1 && !db.objectStoreNames.contains(STORE.WINES)) {
    createWineStore(db);
  }
  if (oldVersion < 2 && !db.objectStoreNames.contains(STORE.RECORDS)) {
    createRecordStores(db);
  }
  if (oldVersion < 3) {
    createSyncStores(db);
  }
  if (oldVersion < 4) {
    createPhotoStore(db);
  }
}

export function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = (event) => upgrade(req.result, event.oldVersion);

    req.onsuccess = () => {
      const db = req.result;
      // Another tab wants to upgrade: let go of our connection instead of blocking it.
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      // The browser closed it (storage cleared, an iOS app put to sleep): the next
      // call opens a new one instead of failing on a dead connection.
      db.onclose = () => {
        dbPromise = null;
      };
      resolve(db);
    };

    req.onblocked = () => {
      dbPromise = null;
      const err = new Error("idb_blocked");
      err.code = "blocked";
      reject(err);
    };

    req.onerror = () => {
      dbPromise = null;
      reject(req.error);
    };
  });
  return dbPromise;
}

/** Test hook: drop the cached connection so the next openDB() reopens from scratch. */
export function resetDBCache() {
  dbPromise = null;
}

export function reqToPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Resolves when the transaction commits, rejects if it aborts or errors. */
export function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error("tx_aborted"));
    tx.onerror = () => reject(tx.error);
  });
}

/**
 * Queue writes on `store` and resolve only once its transaction has committed.
 * A request's success is not enough: the transaction can still abort after it
 * (Chrome reports QuotaExceededError at commit), and a save that resolved early
 * would close the form and show the item while it was never stored (Q1-04).
 */
export function commitWrite(store, write) {
  const done = txDone(store.transaction);
  try {
    write(store);
  } catch (e) {
    done.catch(() => {});
    try {
      store.transaction.abort();
    } catch {
      /* already finished */
    }
    throw e;
  }
  return done;
}

/**
 * Several stores, one readwrite transaction, resolved on commit. Same contract as
 * commitWrite: a synchronous throw from `write` (a value IndexedDB cannot store)
 * aborts the transaction, so the writes queued before it never commit.
 */
export function commitStores(db, names, write) {
  const tx = db.transaction(names, "readwrite");
  const done = txDone(tx);
  const stores = {};
  for (const name of names) stores[name] = tx.objectStore(name);
  try {
    write(stores);
  } catch (e) {
    done.catch(() => {});
    try {
      tx.abort();
    } catch {
      /* already finished */
    }
    throw e;
  }
  return done;
}

/** A tombstone row. `collection` is "wine" or "record"; ids are only unique per collection. */
export const tombstone = (collection, id, deletedAt) => ({ collection, id, deletedAt });

/** One store, one transaction. */
export function getStore(db, name, mode = "readonly") {
  return db.transaction(name, mode).objectStore(name);
}

/**
 * Several stores in a single transaction — the reason both collections live in one
 * database. Returns the transaction plus each store by name.
 */
export function getStores(db, names, mode = "readonly") {
  const tx = db.transaction(names, mode);
  const stores = {};
  for (const name of names) stores[name] = tx.objectStore(name);
  return { tx, stores };
}
