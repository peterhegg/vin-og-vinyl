// Fixed projections of Discogs API responses, shared by the Cloudflare Worker and the
// app's direct Discogs client. Whichever side talks to Discogs, the rest of the app
// sees exactly these fields and nothing else.

export const isEan = (v) => /^\d{8,14}$/.test(v);

// Discogs serves all release imagery from these hosts.
export const DISCOGS_IMAGE_HOSTS = new Set(["i.discogs.com", "img.discogs.com", "st.discogs.com"]);

const dedupe = (list) => [...new Set(list.filter((v) => typeof v === "string" && v.trim()))];

/** Discogs disambiguates duplicate artist names with a trailing "(2)". */
const cleanName = (name) => (name || "").replace(/\s*\(\d+\)\s*$/, "").trim();

/** "Talk Talk", or "Ella Fitzgerald & Louis Armstrong" when Discogs supplies join words. */
function joinArtists(artists) {
  if (!Array.isArray(artists)) return "";
  let out = "";
  artists.forEach((a, i) => {
    out += cleanName(a?.anv || a?.name);
    const join = (a?.join || "").trim();
    if (i < artists.length - 1) out += join ? ` ${join} ` : ", ";
  });
  return out.trim().replace(/[,\s]+$/, "");
}

/** Turn Discogs' nested format objects into flat labels a person would write down. */
function releaseFormats(formats) {
  const out = [];
  for (const f of formats || []) {
    const descriptions = Array.isArray(f?.descriptions) ? f.descriptions : [];
    const countable = descriptions.find((d) => /^(LP|EP|Single|12"|10"|7")$/i.test(d)) || f?.name;
    const qty = parseInt(f?.qty, 10);
    if (countable) out.push(Number.isFinite(qty) && qty > 1 ? `${qty}x${countable}` : countable);
    for (const d of descriptions) if (d !== countable) out.push(d);
    if (f?.text) out.push(f.text);
  }
  return dedupe(out).slice(0, 12);
}

function firstBarcode(identifiers) {
  if (!Array.isArray(identifiers)) return null;
  for (const i of identifiers) {
    if (String(i?.type || "").toLowerCase() !== "barcode") continue;
    const digits = String(i?.value || "").replace(/\D/g, "");
    if (isEan(digits)) return digits;
  }
  return null;
}

const asYear = (v) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) && n >= 1880 && n <= 2100 ? n : null;
};

/** Fixed projection of one release. Everything the client sees comes from this list. */
export function projectRelease(r) {
  const label = Array.isArray(r?.labels) ? r.labels[0] : null;
  return {
    id: Number(r?.id) || null,
    masterId: Number(r?.master_id) || null,
    artist: joinArtists(r?.artists),
    title: typeof r?.title === "string" ? r.title.trim() : "",
    year: asYear(r?.year),
    country: typeof r?.country === "string" ? r.country : "",
    label: cleanName(label?.name),
    catalogNumber: typeof label?.catno === "string" && label.catno !== "none" ? label.catno : "",
    formats: releaseFormats(r?.formats),
    genres: dedupe(r?.genres || []).slice(0, 8),
    styles: dedupe(r?.styles || []).slice(0, 8),
    barcode: firstBarcode(r?.identifiers),
    hasImage: Array.isArray(r?.images) && r.images.length > 0,
    // What tells two pressings of the same record apart, to compare with the disc.
    runouts: runouts(r?.identifiers),
    notes: boundedText(r?.notes, MAX_NOTES),
  };
}

const MAX_RUNOUTS = 24;
const MAX_NOTES = 600;

const boundedText = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** The strings etched or stamped next to the label ("run-out groove"). */
function runouts(identifiers) {
  if (!Array.isArray(identifiers)) return [];
  const out = [];
  for (const i of identifiers) {
    if (String(i?.type || "").toLowerCase() !== "matrix / runout") continue;
    const value = boundedText(i?.value, 200);
    if (!value) continue;
    out.push({ value, description: boundedText(i?.description, 100) });
    if (out.length >= MAX_RUNOUTS) break;
  }
  return out;
}

/** One row of a master's version list, shaped like a search hit without its title. */
function projectVersion(v) {
  const major = Array.isArray(v?.major_formats) ? v.major_formats : [];
  const detail = typeof v?.format === "string" ? v.format.split(",").map((f) => f.trim()) : [];
  return {
    id: Number(v?.id) || null,
    year: asYear(parseInt(v?.released, 10)),
    country: boundedText(v?.country, 100),
    label: cleanName(boundedText(v?.label, 200)),
    catalogNumber: v?.catno === "none" ? "" : boundedText(v?.catno, 100),
    formats: dedupe([...major, ...detail]).slice(0, 8),
    hasImage: Boolean(v?.thumb),
  };
}

/** `/masters/<id>/versions`: one page of the pressings of a record. */
export function projectVersions(raw) {
  const list = Array.isArray(raw?.versions) ? raw.versions : [];
  return {
    versions: list.map(projectVersion).filter((v) => v.id),
    page: Number(raw?.pagination?.page) || 1,
    pages: Number(raw?.pagination?.pages) || 1,
  };
}

/** Search hits have a flatter shape than releases; project them onto their own list. */
export function projectSearchHit(h) {
  return {
    id: Number(h?.id) || null,
    masterId: Number(h?.master_id) || null,
    // Discogs returns search titles as "Artist - Title". The client splits it only for
    // display and reads the clean fields from the release lookup that follows.
    title: typeof h?.title === "string" ? h.title.trim() : "",
    year: asYear(h?.year),
    country: typeof h?.country === "string" ? h.country : "",
    label: Array.isArray(h?.label) ? cleanName(h.label[0]) : "",
    catalogNumber: typeof h?.catno === "string" && h.catno !== "none" ? h.catno : "",
    formats: dedupe(h?.format || []).slice(0, 8),
    hasImage: Boolean(h?.cover_image),
  };
}

/**
 * The release's cover image as a URL object, or null. Only https URLs on Discogs'
 * own image hosts, without credentials, are accepted — anything else is treated as
 * "no cover" rather than fetched.
 */
export function coverImageUrl(release) {
  const images = Array.isArray(release?.images) ? release.images : [];
  const chosen = images.find((i) => i?.type === "primary") || images[0];
  return safeImageUrl(chosen?.uri);
}

export function safeImageUrl(raw) {
  if (typeof raw !== "string" || !raw) return null;
  let url;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || !DISCOGS_IMAGE_HOSTS.has(url.hostname)) return null;
  if (url.username || url.password) return null;
  return url;
}
