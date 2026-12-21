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
    releasedDate: /^\d{4}(-\d{2}){0,2}$/.test(r?.released) ? r.released : "",
    tracks: tracklist(r?.tracklist),
    credits: named(r?.extraartists, MAX_CREDITS, (a) => ({
      name: cleanName(boundedText(a?.anv || a?.name, 200)),
      role: boundedText(a?.role, 300),
    })),
    companies: named(r?.companies, MAX_COMPANIES, (c) => ({
      name: cleanName(boundedText(c?.name, 200)),
      role: boundedText(c?.entity_type_name, 100),
    })),
    community: community(r?.community),
  };
}

/** A Discogs master: only the year the record first came out is kept. */
export function projectMaster(m) {
  return { id: Number(m?.id) || null, year: asYear(m?.year) };
}

const MAX_TRACKS = 200;
const MAX_CREDITS = 150;
const MAX_COMPANIES = 40;

function named(list, max, shape) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, max).map(shape).filter((row) => row.name);
}

/** How many Discogs users own and want this pressing, and how they rate it. */
function community(c) {
  const count = (v) => (Number.isInteger(v) && v >= 0 ? v : 0);
  const rating = Number(c?.rating?.average);
  return {
    have: count(c?.have),
    want: count(c?.want),
    votes: count(c?.rating?.count),
    rating: rating > 0 && rating <= 5 ? rating : null,
  };
}

/** Flat list of tracks in playing order; headings are rows of their own. */
function tracklist(list) {
  const out = [];
  const add = (t, heading) => {
    const extra = Array.isArray(t?.extraartists) ? t.extraartists : [];
    const row = {
      position: boundedText(t?.position, 20),
      title: boundedText(t?.title, 300),
      duration: boundedText(t?.duration, 12),
      artists: joinArtists(t?.artists).slice(0, 300),
      credits: extra
        .map((a) => [a?.role, cleanName(a?.anv || a?.name)].filter(Boolean).join(": "))
        .join(" · ")
        .slice(0, 300),
      heading,
    };
    if ((row.title || row.position) && out.length < MAX_TRACKS) out.push(row);
  };
  for (const t of Array.isArray(list) ? list : []) {
    if (t?.type_ === "index" && Array.isArray(t.sub_tracks)) {
      add({ title: t.title }, true);
      t.sub_tracks.forEach((sub) => add(sub, false));
    } else add(t, t?.type_ === "heading");
  }
  return out;
}

const MAX_RUNOUTS = 24;
const MAX_NOTES = 2000;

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
    // Bounded like the release fields: a hit is untrusted text of any length or type.
    title: boundedText(h?.title, 300),
    year: asYear(h?.year),
    country: boundedText(h?.country, 100),
    label: Array.isArray(h?.label) ? cleanName(boundedText(h.label[0], 200)) : "",
    catalogNumber: h?.catno !== "none" ? boundedText(h?.catno, 100) : "",
    formats: dedupe(Array.isArray(h?.format) ? h.format.map((f) => boundedText(f, 60)) : []).slice(0, 8),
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
