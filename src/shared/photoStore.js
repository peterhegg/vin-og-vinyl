// The "photos" store: the extra photos of wines and records (see photos.js).

import { openDB, reqToPromise, getStore, STORE } from "./idb.js";
import { safeImageDataUrl } from "./sanitize.js";
import { photoIdList } from "./photos.js";

/** `[{ id, full }]` in the order of `ids`; a missing or unreadable row is skipped. */
export async function dbGetPhotos(ids) {
  const list = photoIdList(ids);
  if (!list.length) return [];
  const store = getStore(await openDB(), STORE.PHOTOS);
  // Every get() is issued at once: an idle transaction would auto-commit.
  const rows = await Promise.all(list.map((id) => reqToPromise(store.get(id))));
  return rows.flatMap((row, i) => {
    const full = safeImageDataUrl(row?.full);
    return full ? [{ id: list[i], full }] : [];
  });
}

/** Delete an entry and its photos inside the caller's transaction. */
export function deleteWithPhotos(store, photos, id) {
  const request = store.get(id);
  request.onsuccess = () => {
    for (const photoId of photoIdList(request.result?.photoIds)) photos.delete(photoId);
    store.delete(id);
  };
}
