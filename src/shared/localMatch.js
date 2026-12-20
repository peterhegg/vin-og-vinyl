// "Do I have this already?" — lookups against the user's own collection.
// Pure functions: no React, no IndexedDB, so they work offline and can be run in Node.

/**
 * Lower-case and strip accents for matching, so "rose" finds "Rosévin" and
 * "cote" finds "Côte". "å" is kept: it is a letter of its own in Norwegian, and
 * folding it to "a" would make "ål" match "al". (æ and ø never decompose.)
 */
export function foldText(value) {
  if (value == null) return "";
  return String(value)
    .normalize("NFC")
    .toLowerCase()
    .replace(/å/g, "\u0001")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\u0001/g, "å")
    .trim();
}

/**
 * True when every word of `query` occurs somewhere in `haystack`, which must
 * already be folded (this folds the query). Word order does not matter, and
 * separators like the " - " in "Artist - Title" are ignored, so the add screen's
 * search text finds the entry it describes.
 */
export function matchesAllWords(haystack, query) {
  const words = foldText(query)
    .split(/\s+/)
    .filter((w) => /[\p{L}\p{N}]/u.test(w));
  return words.every((w) => haystack.includes(w));
}

/**
 * Canonical form of a product barcode: digits only, leading zeros dropped. A
 * UPC-A (12 digits) and the same code read as EAN-13 ("0" + UPC) then compare
 * equal, and Discogs' spaced notation ("0 602547 42411 5") matches a scan.
 */
export function normalizeEan(value) {
  if (value == null) return "";
  return String(value).replace(/\D/g, "").replace(/^0+/, "");
}

const sameEan = (a, b) => {
  const na = normalizeEan(a);
  return na.length >= 6 && na === normalizeEan(b);
};

/** Wines with this barcode. */
export function winesByBarcode(wines, ean) {
  if (!normalizeEan(ean)) return [];
  return wines.filter((w) => sameEan(w.barcode, ean));
}

/** Records with this barcode. */
export function recordsByBarcode(records, ean) {
  if (!normalizeEan(ean)) return [];
  return records.filter((r) => sameEan(r.barcode, ean));
}

/** The stored wine a Vinmonopolet search hit refers to, if any. */
export function wineForHit(wines, hit) {
  if (!hit?.vinmonopoletId) return null;
  const id = String(hit.vinmonopoletId);
  return wines.find((w) => w.vinmonopoletId != null && String(w.vinmonopoletId) === id) || null;
}

/** The stored record a Discogs search hit (or release) refers to, if any. */
export function recordForHit(records, hit) {
  const id = Number(hit?.id ?? hit?.discogsId);
  if (!Number.isFinite(id) || id <= 0) return null;
  return records.find((r) => r.discogsId === id) || null;
}

// Letters and digits only, so punctuation and Discogs' "(2)" or "*" marks don't matter.
const namePart = (v) => foldText(v).replace(/\(\d+\)/g, "").replace(/[^\p{L}\p{N}]+/gu, "");

/**
 * Every stored pressing of an album — "do I have this record at all?". The Discogs
 * master id decides when both sides have one; otherwise artist and title.
 */
export function recordsOfAlbum(records, { masterId, artist, title }) {
  const master = Number(masterId) || null;
  const a = namePart(artist);
  const t = namePart(title);
  return records.filter((r) => {
    if (master && r.discogsMasterId) return r.discogsMasterId === master;
    return Boolean(a && t) && namePart(r.artist) === a && namePart(r.title) === t;
  });
}

/**
 * An existing wine that `wine` (being saved) duplicates: same Vinmonopolet
 * product or same barcode, and not the wine itself.
 */
export function findDuplicateWine(wines, wine) {
  return (
    wines.find((w) => {
      if (w.id === wine.id) return false;
      if (wine.vinmonopoletId && w.vinmonopoletId && String(w.vinmonopoletId) === String(wine.vinmonopoletId)) {
        return true;
      }
      return Boolean(wine.barcode) && sameEan(w.barcode, wine.barcode);
    }) || null
  );
}

/** Same for records: same Discogs release or same barcode (ADR-7, point 5). */
export function findDuplicateRecord(records, record) {
  return (
    records.find((r) => {
      if (r.id === record.id) return false;
      if (record.discogsId && r.discogsId === record.discogsId) return true;
      return Boolean(record.barcode) && sameEan(r.barcode, record.barcode);
    }) || null
  );
}
