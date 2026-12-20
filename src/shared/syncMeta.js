// Change stamps and device identity, for merging collections between devices
// (docs/analysis/H-foto-synk.md, ADR-H2).

import { openDB, txDone, getStore, STORE } from "./idb.js";
import { safeStamp } from "./sanitize.js";

/** Latest change stamp seen this session, in ms. */
let high = 0;

/** Remember a stamp seen anywhere — a stored row, an imported file — so the next local one is later. */
export function observeStamp(value) {
  const iso = safeStamp(value);
  if (iso) high = Math.max(high, Date.parse(iso));
}

export function observeRows(rows) {
  for (const row of rows) observeStamp(row?.updatedAt);
}

/**
 * Stamp for a change made here: now, or 1 ms after the latest stamp seen, whichever
 * is later. A phone whose clock runs behind therefore never loses its newest edit
 * to an older one from another device.
 */
export function nextStamp(now = Date.now()) {
  high = Math.max(now, high + 1);
  return new Date(high).toISOString();
}

let deviceIdPromise = null;

/**
 * A random id for this install, made once and kept in the `meta` store. Read and
 * written in one transaction, so two tabs opening at once still agree on one id.
 */
export function getDeviceId() {
  if (!deviceIdPromise) {
    deviceIdPromise = (async () => {
      const db = await openDB();
      const store = getStore(db, STORE.META, "readwrite");
      const done = txDone(store.transaction);
      let id = null;
      const req = store.get("deviceId");
      req.onsuccess = () => {
        id = typeof req.result?.value === "string" ? req.result.value : null;
        if (!id) {
          id = crypto.randomUUID();
          store.put({ key: "deviceId", value: id });
        }
      };
      await done;
      return id;
    })();
    deviceIdPromise.catch(() => {
      deviceIdPromise = null;
    });
  }
  return deviceIdPromise;
}
