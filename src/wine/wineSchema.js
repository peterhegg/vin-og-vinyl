// Field definitions for one wine. Single source of truth for the data model.

import {
  safeExternalUrl,
  safeImageDataUrl,
  safeText,
  safeTextOrNull,
  safeNumber,
  safeCount,
  safeId,
  safeIsoDate,
  changedAt,
} from "../shared/sanitize.js";
import { photoIdList } from "../shared/photos.js";

// Re-exported so existing imports of these helpers keep working.
export { safeExternalUrl, safeImageDataUrl };

const YEAR = { min: 1800, max: 2200, integer: true };

/**
 * How the wine is, as free text: filled from Vinmonopolet after a scan where they
 * say, and editable. Kept apart from the user's own note.
 */
export const TASTE_FIELDS = [
  ["color", "Farge"],
  ["aroma", "Lukt"],
  ["taste", "Smak"],
  ["characteristics", "Fylde og friskhet"],
  ["sugar", "Sukker"],
  ["acid", "Syre"],
  ["method", "Metode"],
  ["storagePotential", "Lagring"],
];

/** Bounded on both axes: an import file must not be able to define 10 000 grapes. */
function grapeList(v) {
  if (!Array.isArray(v)) return [];
  const out = [];
  for (const g of v) {
    if (typeof g !== "string") continue;
    const trimmed = g.slice(0, 100).trim();
    if (trimmed) out.push(trimmed);
    if (out.length >= 32) break;
  }
  return out;
}

export const WINE_STATUS = {
  TASTED: "smakt",
  WISH: "ønske",
};

export const WINE_STATUS_LABEL = {
  [WINE_STATUS.TASTED]: "Smakt",
  [WINE_STATUS.WISH]: "Ønskeliste",
};

/** Upper bound for a vintage the user can type: nothing is bottled further ahead. */
export const vintageMax = () => new Date().getFullYear() + 1;
export const YEAR_RANGE = YEAR;

/**
 * The one rule for `tastedAt`: a tasted wine keeps its first tasting date (or
 * gets today), a wish-list wine has none. Used by the form, the screen and the
 * detail view's status switch.
 */
export function withStatus(wine, status = wine.status) {
  return {
    ...wine,
    status,
    tastedAt: status === WINE_STATUS.TASTED ? wine.tastedAt ?? new Date().toISOString() : null,
  };
}

export const WINE_TYPES = [
  "Rødvin",
  "Hvitvin",
  "Rosévin",
  "Musserende",
  "Dessertvin",
  "Sterkvin",
];

/**
 * Returns a fresh, fully-shaped wine object with sensible defaults.
 * Every persisted wine has exactly these keys, with exactly these types, so
 * queries/indexes stay stable.
 *
 * Every field is coerced here rather than in normalizeWine: this is the single
 * gate every write passes through — `dbPutWine` calls it directly — so a field
 * validated only in normalizeWine would still be reachable from the UI path.
 */
export function createWine(partial = {}) {
  const addedAt = safeIsoDate(partial.addedAt, new Date().toISOString());
  return {
    id: safeId(partial.id),
    status: partial.status === WINE_STATUS.WISH ? WINE_STATUS.WISH : WINE_STATUS.TASTED,
    addedAt,
    // Last change, for merging with another device (ADR-H2). Older entries have
    // none and count as last changed when they were added.
    updatedAt: changedAt(partial.updatedAt, addedAt),
    tastedAt: safeIsoDate(partial.tastedAt),

    // From Vinmonopolet or manual entry
    name: safeText(partial.name, 300),
    producer: safeText(partial.producer, 200),
    supplier: safeText(partial.supplier, 200),
    country: safeText(partial.country, 100),
    region: safeText(partial.region, 100),
    subregion: safeText(partial.subregion, 100),
    grapes: grapeList(partial.grapes),
    ...Object.fromEntries(TASTE_FIELDS.map(([key]) => [key, safeText(partial[key])])),
    vintage: safeNumber(partial.vintage, YEAR),
    type: safeText(partial.type, 60),
    alcoholPct: safeNumber(partial.alcoholPct, { min: 0, max: 100 }),
    volumeLitre: safeNumber(partial.volumeLitre, { min: 0, max: 100 }),
    priceNOK: safeNumber(partial.priceNOK, { min: 0, max: 1e9 }),
    vinmonopoletId: safeTextOrNull(partial.vinmonopoletId, 60),
    vinmonopoletUrl: safeExternalUrl(partial.vinmonopoletUrl),
    barcode: safeTextOrNull(partial.barcode, 32),

    // User fields
    myScore: clampScore(partial.myScore), // 1–10 corks
    myNotes: safeText(partial.myNotes),
    foodPairing: safeText(partial.foodPairing),
    purchasedAt: safeText(partial.purchasedAt, 200),
    wantAgain: Boolean(partial.wantAgain),

    // Cellar / inventory
    quantity: safeCount(partial.quantity),
    cellarLocation: safeText(partial.cellarLocation, 200),
    drinkFrom: safeNumber(partial.drinkFrom, YEAR), // year (number) or null
    drinkBy: safeNumber(partial.drinkBy, YEAR), // year (number) or null

    // Image
    labelImageBase64: safeImageDataUrl(partial.labelImageBase64),
    photoIds: photoIdList(partial.photoIds), // the other photos (photos.js)
  };
}

// Keys that must never be lost on update/import merge.
export const WINE_KEYS = Object.keys(createWine());

/**
 * Coerce an arbitrary (imported/parsed) object into a valid wine, or reject it.
 * The field-by-field coercion lives in createWine.
 */
export function normalizeWine(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  return createWine(raw);
}

export function clampScore(v) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return null;
  if (n < 1) return null;
  return Math.min(10, n);
}
