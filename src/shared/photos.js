// Several photos per entry. The main photo stays where it has always been
// (wine.labelImageBase64; a record's cover and thumbnail), so old data needs no
// migration and an older app still shows it. The other photos are rows in the
// "photos" store, listed in order on the entry as `photoIds`. A row is never
// rewritten: a changed image gets a new id, which is what merging relies on.
//
// Pure: no IndexedDB and no DOM, so it runs in Node tests.

import { safeId, safeImageDataUrl } from "./sanitize.js";

/** How many photos the app lets one entry have, the main one included. */
export const MAX_PHOTOS = 10;

/** Ceiling on what a file may list; above MAX_PHOTOS so nothing is cut quietly. */
const MAX_PHOTO_IDS = 30;

export function photoIdList(value) {
  if (!Array.isArray(value)) return [];
  const out = new Set();
  for (const id of value) {
    if (out.size >= MAX_PHOTO_IDS) break;
    if (typeof id === "string" && id.trim() && id.length <= 200) out.add(id.trim());
  }
  return [...out];
}

/** The `photos` a backup entry carries, as clean `{ id, full }` rows. */
export function photoRows(value) {
  if (!Array.isArray(value)) return [];
  const out = [];
  for (const raw of value.slice(0, MAX_PHOTO_IDS)) {
    const [id] = photoIdList([raw?.id]);
    const full = safeImageDataUrl(raw?.full);
    if (id && full) out.push({ id, full });
  }
  return out;
}

/**
 * What one change to an entry's photos means.
 *
 *   state  = { main: data URL | null, extras: [{ id, full }] }
 *   change = { type: "add", images: [data URL] }
 *          | { type: "main", id }          make that photo the main one
 *          | { type: "remove", id }        id null = the main photo
 *
 * Returns `{ main, mainChanged, photoIds, put, remove }`. Removing the main
 * photo hands the place to the next one, so an entry with photos always has one.
 */
export function planPhotoChange({ main = null, extras = [] }, change, newId = () => safeId()) {
  let nextMain = main;
  const next = [...extras];
  const put = [];
  const remove = [];
  const added = (full) => {
    const row = { id: newId(), full };
    put.push(row);
    return row;
  };
  const index = next.findIndex((p) => p.id === change.id);

  if (change.type === "add") {
    for (const raw of change.images) {
      const full = safeImageDataUrl(raw);
      if (!full || (nextMain ? 1 : 0) + next.length >= MAX_PHOTOS) continue;
      if (!nextMain) nextMain = full;
      else next.push(added(full));
    }
  } else if (change.type === "main" && index !== -1) {
    const [chosen] = next.splice(index, 1);
    remove.push(chosen.id);
    // The old main photo takes the chosen one's place.
    if (nextMain) next.splice(index, 0, added(nextMain));
    nextMain = chosen.full;
  } else if (change.type === "remove") {
    if (change.id == null) {
      const promoted = next.shift();
      if (promoted) remove.push(promoted.id);
      nextMain = promoted?.full ?? null;
    } else if (index !== -1) {
      remove.push(...next.splice(index, 1).map((p) => p.id));
    }
  }

  return { main: nextMain, mainChanged: nextMain !== main, photoIds: next.map((p) => p.id), put, remove };
}
