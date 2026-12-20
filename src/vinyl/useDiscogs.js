import { useCallback, useRef, useState } from "react";
import { proxyJson, proxyBlob } from "../shared/proxyClient.js";
import { searchErrorKind } from "../shared/searchErrors.js";
import { compressImage, COVER_MAX_WIDTH } from "../shared/image.js";
import {
  getDiscogsToken,
  directSearch,
  directBarcode,
  directCatalogNumber,
  directVersions,
  directRelease,
  directCoverUrl,
} from "./discogsDirect.js";

/**
 * Discogs lookups. With the owner's own token saved in Settings, the phone talks to
 * Discogs directly (see discogsDirect.js for why); without it, through the Worker,
 * whose shared outgoing IPs often find the Discogs budget already spent. Both paths
 * return the same fixed projection (shared/discogsProjection.js).
 *
 * Flow the UI is built around: search returns hits whose `title` is Discogs' combined
 * "Artist - Title" string, the user picks one, and `getRelease(id)` then supplies
 * properly separated fields. Cover art is fetched separately, once, on selection —
 * search results carry no images, which keeps 25 hits to a single request.
 */

/** Discogs search hits combine artist and title. Split on the first " - " only. */
export function splitCombinedTitle(combined) {
  const s = (combined || "").trim();
  const i = s.indexOf(" - ");
  if (i === -1) return { artist: "", title: s };
  return { artist: s.slice(0, i).trim(), title: s.slice(i + 3).trim() };
}

/** The fields only a full release carries; also used to fill in an older record. */
export function releaseDetails(release) {
  return {
    releasedDate: release.releasedDate ?? "",
    tracks: release.tracks ?? [],
    credits: release.credits ?? [],
    companies: release.companies ?? [],
    runouts: release.runouts ?? [],
    releaseNotes: release.notes ?? "",
    discogsMasterId: release.masterId || null,
  };
}

/** Map a proxy release (or search hit) onto the fields recordSchema understands. */
export function mapReleaseToRecord(release) {
  if (!release || typeof release !== "object") return null;
  const { artist, title } = release.artist
    ? { artist: release.artist, title: release.title }
    : splitCombinedTitle(release.title);

  return {
    artist,
    title,
    releaseYear: release.year ?? null,
    // Discogs puts the original release year on the master, which is a separate
    // lookup. Left for the user to fill in rather than guessed at.
    originalYear: null,
    label: release.label ?? "",
    catalogNumber: release.catalogNumber ?? "",
    formats: Array.isArray(release.formats) ? release.formats : [],
    country: release.country ?? "",
    genres: Array.isArray(release.genres) ? release.genres : [],
    styles: Array.isArray(release.styles) ? release.styles : [],
    discogsId: release.id ?? null,
    ...releaseDetails(release),
    discogsUrl: release.id ? `https://www.discogs.com/release/${release.id}` : null,
    barcode: release.barcode ?? null,
  };
}

/** Short label for a search hit in the result list. */
export function hitSummary(hit) {
  return [hit.year, hit.country, hit.label, (hit.formats || []).join(", ")]
    .filter(Boolean)
    .join(" · ");
}

/**
 * Errors on the Worker path that the user's own token would avoid get a hint.
 * That includes a Worker without its own Discogs token (503
 * discogs_not_configured): the owner's token is meant to be taken out of the
 * Worker once the phone has one (Q1-01), and a phone without it must say how
 * to get search back.
 */
function withTokenHint(e) {
  const avoidable =
    e.code === 429 || e.reason === "upstream_auth" || searchErrorKind(e) === "not_configured";
  if (!getDiscogsToken() && avoidable) e.hint = "add_discogs_token";
  return e;
}

export function useDiscogs() {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const abortRef = useRef(null);

  const runSearch = useCallback(async (direct, path, params) => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);
    try {
      const data = getDiscogsToken()
        ? await direct(ctrl.signal)
        : await proxyJson(path, params, ctrl.signal);
      const hits = Array.isArray(data?.results) ? data.results : [];
      setResults(hits);
      return hits;
    } catch (e) {
      if (e.name === "AbortError") return [];
      setError(withTokenHint(e));
      setResults([]);
      // Not [], so a caller can tell "Discogs said no" from "Discogs found nothing".
      return null;
    } finally {
      if (abortRef.current === ctrl) setLoading(false);
    }
  }, []);

  /** By name ("artist title"), or with `by: "catno"` by catalog number. */
  const search = useCallback(
    (term, by) =>
      by === "catno"
        ? runSearch((signal) => directCatalogNumber(term, signal), "discogs/search", { catno: term })
        : runSearch((signal) => directSearch(term, signal), "discogs/search", { q: term }),
    [runSearch]
  );

  /** One page of a record's pressings, or null when the lookup failed. */
  const getVersions = useCallback(async (masterId, page = 1) => {
    setError(null);
    try {
      return getDiscogsToken()
        ? await directVersions(masterId, page)
        : await proxyJson(`discogs/versions/${encodeURIComponent(masterId)}`, { page });
    } catch (e) {
      setError(withTokenHint(e));
      return null;
    }
  }, []);

  const lookupByBarcode = useCallback(
    (ean) => runSearch((signal) => directBarcode(ean, signal), "discogs/barcode", { ean }),
    [runSearch]
  );

  /** One release, with artist and title already separated by the proxy. */
  const getRelease = useCallback(async (id) => {
    setError(null);
    try {
      return getDiscogsToken()
        ? await directRelease(id)
        : await proxyJson(`discogs/release/${encodeURIComponent(id)}`);
    } catch (e) {
      setError(withTokenHint(e));
      return null;
    }
  }, []);

  /**
   * Cover art, downscaled and ready to hand to useRecordDB.saveRecord().
   * Returns null when the release has no image — that is not an error.
   */
  const getCover = useCallback(async (id) => {
    try {
      let blob;
      if (getDiscogsToken()) {
        // The image itself still goes via the Worker: Discogs' CDN allows a browser
        // no CORS access. That route needs no Discogs token and costs no API budget.
        const url = await directCoverUrl(id);
        if (!url) return null;
        blob = await proxyBlob("discogs/image", { u: url.toString() });
      } else {
        blob = await proxyBlob(`discogs/cover/${encodeURIComponent(id)}`);
      }
      return await compressImage(blob, COVER_MAX_WIDTH);
    } catch (e) {
      if (e.code === 404) return null;
      setError(e);
      return null;
    }
  }, []);

  const clear = useCallback(() => {
    abortRef.current?.abort();
    setResults([]);
    setError(null);
    setLoading(false);
  }, []);

  return { results, loading, error, search, lookupByBarcode, getRelease, getVersions, getCover, clear };
}
