import { useEffect, useMemo, useRef, useState } from "react";
import { useDiscogs, mapReleaseToRecord, hitSummary, splitCombinedTitle } from "../useDiscogs.js";
import { filterAndSortRecords } from "../useRecordDB.js";
import { RECORD_STATUS, RECORD_STATUS_LABEL, musicYear, recordLabel } from "../recordSchema.js";
import { recordsByBarcode, recordForHit, recordsOfAlbum } from "../../shared/localMatch.js";
import AddScreen from "../../shared/components/AddScreen.jsx";
import CarriedBarcode from "../../shared/components/CarriedBarcode.jsx";
import LocalMatches from "../../shared/components/LocalMatches.jsx";
import KeyRequiredNotice from "../../shared/components/KeyRequiredNotice.jsx";
import SearchError from "../../shared/components/SearchError.jsx";
import { isKeyRequired } from "../../shared/searchErrors.js";
import SegmentedToggle from "../../shared/components/SegmentedToggle.jsx";
import { onBackPress } from "../../shared/useNav.js";
import { filterVersions } from "../versionFilter.js";
import PressingSheet from "./PressingSheet.jsx";
import PhotoPicker, { preparePhoto, photoData } from "./PhotoPicker.jsx";
import { proxyConfigured, proxyJson, proxyPost } from "../../shared/proxyClient.js";
import { compressImage, COVER_MAX_WIDTH } from "../../shared/image.js";
import DiscogsTokenSettings from "../../shared/components/DiscogsTokenSettings.jsx";
import { readBarcode, readName, fieldsFromPhoto, fillFromPhoto, photoErrorText } from "../photoFacts.js";

const MAX_LOCAL = 5;

const SEARCH_BY = [
  { value: "name", label: "Navn" },
  { value: "catno", label: "Katalognummer" },
];

const toItem = (r) => ({
  id: r.id,
  title: recordLabel(r),
  meta: [musicYear(r), r.label, r.mediaCondition, r.storageLocation].filter(Boolean).join(" · "),
  tag: RECORD_STATUS_LABEL[r.status],
});

/** What the user's own collection says about a Discogs hit, or null. */
function ownedLabel(records, hit) {
  const same = recordForHit(records, hit);
  if (same) return RECORD_STATUS_LABEL[same.status];
  const others = recordsOfAlbum(records, { masterId: hit.masterId, ...splitCombinedTitle(hit.title) });
  if (others.some((r) => r.status === RECORD_STATUS.OWNED)) return "Har annen utgave";
  return others.length ? "Ønsket, annen utgave" : null;
}

/**
 * Add a record. Looks in the user's own records first ("do I have this?"),
 * then Discogs. Discogs hits the user already has are marked. A hit opens as a
 * pressing to check against the disc; from there all pressings can be listed.
 *
 * A scanned code is kept through name searches (also on the way back from the
 * form) and goes with whatever record is added next, until "Fjern" or a new scan.
 */
export default function RecordAdd({ records, add, online, onSelect, onManual, onOpenExisting, onRemember, onBack }) {
  const { results, loading, error, search, lookupByBarcode, getRelease, getVersions, getCover, clear } =
    useDiscogs();
  const [term, setTerm] = useState(add?.term ?? "");
  const [notFound, setNotFound] = useState(false);
  const [picking, setPicking] = useState(false);
  // What the search field holds: a name, or a catalog number.
  const [by, setBy] = useState(add?.by ?? "name");
  // The pressing being looked at: { hit, release, loading }.
  const [preview, setPreview] = useState(null);
  // All pressings of one record: { masterId, artist, title, items, page, pages, loading }.
  const [versions, setVersions] = useState(null);
  const [versionQuery, setVersionQuery] = useState("");
  // What the last lookup was: { kind: "text", term } or { kind: "scan", ean }.
  const [lookup, setLookup] = useState(null);
  // The scanned code the next added record gets. Outlives name searches.
  const [ean, setEan] = useState(add?.ean ?? null);
  // What was read off the photos, and the state of that lookup.
  const [seen, setSeen] = useState(add?.seen ?? null);
  const [photo, setPhoto] = useState({ available: false, busy: false, error: null });
  // The Worker does not know this phone. Said once, whichever call found out.
  const [refused, setRefused] = useState(false);
  // Bumped by every lookup the user starts by hand, so a photo answer that arrives
  // afterwards does not run its own Discogs search over theirs.
  const userLookup = useRef(0);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  // The photos that were read, as data URLs: the front of the sleeve can be the cover.
  const [photoUrls, setPhotoUrls] = useState([]);

  // The Worker says whether it has a key for reading photos.
  useEffect(() => {
    if (!online || !proxyConfigured()) return;
    proxyJson("features")
      .then((f) => setPhoto((p) => ({ ...p, available: f?.vision === true })))
      .catch((e) => setRefused(isKeyRequired(e)));
  }, [online]);

  // The photos are done with once read: a fresh picker, and the answer on screen.
  const [round, setRound] = useState(0);
  const seenRef = useRef(null);
  useEffect(() => {
    if (round) seenRef.current?.scrollIntoView({ block: "start" });
  }, [round]);

  const forgetPhoto = () => {
    setSeen(null);
    setPhotoUrls([]);
    onRemember({ seen: null });
  };

  /** The photo of the front of the sleeve, sized like a Discogs cover, or null. */
  const photoCover = async () => {
    const url = seen?.frontCover ? photoUrls[seen.frontCover - 1] : null;
    return url ? compressImage(url, COVER_MAX_WIDTH).catch(() => null) : null;
  };

  const scannedEan = lookup?.kind === "scan" ? lookup.ean : null;
  // A code one of the user's records already has is placed: it is not carried
  // on to the next record (the scan result shows that record instead).
  const carriedEan = useMemo(
    () => (ean && !recordsByBarcode(records, ean).length ? ean : null),
    [records, ean]
  );

  const closeLists = () => {
    setPreview(null);
    setVersions(null);
  };

  // Android's back gesture leaves the list of pressings, not the whole screen.
  const listingVersions = Boolean(versions);
  useEffect(() => (listingVersions ? onBackPress(() => setVersions(null)) : undefined), [listingVersions]);

  const searchText = (q, kind = by) => {
    userLookup.current += 1;
    // The long number printed by the catalog number is the barcode, also on
    // sleeves that carry no bars.
    const digits = q.replace(/[\s-]/g, "");
    if (/^\d{12,14}$/.test(digits)) {
      handleBarcode(digits);
      return;
    }
    setNotFound(false);
    closeLists();
    setLookup({ kind: "text", term: q });
    search(q, kind);
  };

  const changeBy = (value) => {
    setBy(value);
    onRemember({ by: value });
    closeLists();
    clear();
    setLookup(null);
    setNotFound(false);
  };

  // Own records first; only an unknown code costs a Discogs lookup.
  // Resolves to "owned", the Discogs hits, null when Discogs refused, or false
  // when a newer lookup cancelled this one.
  const handleBarcode = async (code) => {
    setNotFound(false);
    closeLists();
    clear();
    setEan(code);
    setLookup({ kind: "scan", ean: code });
    if (recordsByBarcode(records, code).length) return "owned";
    const hits = await lookupByBarcode(code);
    if (hits === false) return false;
    if (!hits?.length) setNotFound(true);
    return hits;
  };

  // The most exact lookup first: barcode, catalog number, name. A barcode or
  // catalog number hit is the pressing itself, so it opens at once, ready to
  // pick. Stops when Discogs refuses: the next try would be refused too.
  const findOnDiscogs = async (record, photoCode) => {
    const code = readBarcode(record) || photoCode;
    if (code) {
      onRemember({ ean: code, term: null });
      const found = await handleBarcode(code);
      if (found === "owned" || found === null || found === false) return;
      if (found.length) {
        open(found[0]);
        return;
      }
    }
    const tries = [
      ["catno", record.catalogNumber],
      ["name", readName(record)],
    ];
    for (const [kind, value] of tries) {
      if (!value) continue;
      setBy(kind);
      setTerm(value);
      onRemember({ by: kind, term: value });
      closeLists();
      setNotFound(false);
      setLookup({ kind: "text", term: value });
      const hits = await search(value, kind);
      // Refused, or the user started a lookup of their own meanwhile.
      if (hits === null || hits === false) return;
      if (hits.length) {
        if (kind === "catno" || hits.length === 1) open(hits[0]);
        return;
      }
    }
  };

  // Reads the photos (data URLs), then looks the record up on Discogs.
  // `photoCode` is a barcode the scanner already found in the photo.
  const identify = async (urls, photoCode = null) => {
    setPhoto((p) => ({ ...p, busy: true, error: null }));
    const lookupBefore = userLookup.current;
    let record;
    try {
      ({ record } = await proxyPost("vision/record", { images: urls.map(photoData) }));
    } catch (e) {
      setRefused(isKeyRequired(e));
      setPhoto((p) => ({ ...p, busy: false, error: isKeyRequired(e) ? null : photoErrorText(e) }));
      return;
    }
    // The screen was left meanwhile: its history entry is no longer this one.
    if (!mounted.current) return;
    setPhoto((p) => ({ ...p, busy: false }));
    if (!record?.isRecord) {
      setPhoto((p) => ({ ...p, error: "Fant ingen plate på bildene." }));
      return;
    }
    setSeen(record);
    setPhotoUrls(urls);
    onRemember({ seen: record });
    setRound((n) => n + 1);
    if (userLookup.current !== lookupBefore) return;
    await findOnDiscogs(record, photoCode);
  };

  // After the token is saved: the same lookup again, now straight to Discogs.
  const retryDiscogs = () => {
    clear();
    if (seen) findOnDiscogs(seen, ean);
    else if (lookup?.kind === "scan") handleBarcode(lookup.ean);
    else if (lookup?.kind === "text") searchText(lookup.term);
  };

  const removeEan = () => {
    setEan(null);
    onRemember({ ean: null });
  };

  // Opened with a code or a term (from the search tab, or on the way back from
  // the form): show that lookup again.
  // A term means the name search came last (a scan clears it).
  useEffect(() => {
    if (add?.term) searchText(add.term);
    else if (add?.ean) handleBarcode(add.ean);
    // Read once, when the screen opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const changeTerm = (value) => {
    setTerm(value);
    if (!value) {
      closeLists();
      clear();
      setLookup(null);
      setNotFound(false);
      forgetPhoto();
    }
  };

  const open = async (hit) => {
    setPreview({ hit, release: null, loading: true });
    const release = await getRelease(hit.id);
    setPreview((p) => (p?.hit.id === hit.id ? { hit, release, loading: false } : p));
  };

  const pick = async () => {
    if (picking || !preview) return;
    const { hit, release } = preview;
    setPicking(true);
    try {
      const mapped = mapReleaseToRecord(release) || mapReleaseToRecord(hit);
      if (!mapped) return;
      // Keep the code the user actually scanned, also when the record was then
      // found by name: Discogs only reports the release's first barcode, which
      // may not be the one on this copy (K-02).
      const code = scannedEan || carriedEan;
      if (code) mapped.barcode = code;
      const cover = (hit.hasImage ? await getCover(hit.id).catch(() => null) : null) || (await photoCover());
      onSelect({ record: fillFromPhoto(mapped, seen), cover });
    } finally {
      setPicking(false);
    }
  };

  const loadVersions = async (base, page) => {
    setVersions({ ...base, loading: true });
    const data = await getVersions(base.masterId, page);
    setVersions((v) => {
      // Closed, or another record's list was opened meanwhile.
      if (v?.masterId !== base.masterId) return v;
      if (!data) return { ...v, loading: false };
      return { ...v, items: [...base.items, ...data.versions], page: data.page, pages: data.pages, loading: false };
    });
  };

  const showVersions = () => {
    const { hit, release } = preview;
    const combined = splitCombinedTitle(hit.title);
    setPreview(null);
    setVersionQuery("");
    loadVersions(
      {
        masterId: release?.masterId || hit.masterId,
        artist: release?.artist || combined.artist,
        title: release?.title || combined.title,
        items: [],
        page: 0,
        pages: 1,
      },
      1
    );
  };

  // Recomputed per lookup, not per keystroke in the search field.
  const local = useMemo(() => {
    if (lookup?.kind === "scan") return recordsByBarcode(records, lookup.ean);
    if (lookup?.kind === "text") return filterAndSortRecords(records, { search: lookup.term }).slice(0, MAX_LOCAL);
    return [];
  }, [records, lookup]);

  // A photo taken in the scanner, with the barcode the scanner found in it, if any.
  const identifyCover = async (file, hit) => {
    forgetPhoto();
    const code = hit?.code ?? null;
    // A copy the user already has needs no paid lookup.
    if (code && recordsByBarcode(records, code).length) {
      onRemember({ ean: code, term: null });
      handleBarcode(code);
      return;
    }
    setPhoto((p) => ({ ...p, busy: true, error: null }));
    let url;
    try {
      url = await preparePhoto(file);
    } catch {
      setPhoto((p) => ({ ...p, busy: false, error: "Klarte ikke å åpne bildet." }));
      return;
    }
    identify([url], code);
  };

  // Everything read off the photos, and the front of the sleeve as the cover.
  const enterFromPhoto = async () => {
    onSelect({ record: manualInitial(), cover: await photoCover() });
  };

  // "Do I have this?" straight from the photo, also when Discogs finds nothing.
  const seenOwned = useMemo(() => {
    if (!seen) return [];
    const listed = new Set(local.map((r) => r.id));
    return recordsOfAlbum(records, { artist: seen.artist, title: seen.title }).filter((r) => !listed.has(r.id));
  }, [records, seen, local]);

  const seenFacts = seen
    ? [
        seen.catalogNumber,
        seen.label,
        seen.year || (seen.originalYear && `først utgitt ${seen.originalYear}`),
        seen.format,
      ]
        .filter(Boolean)
        .join(" · ")
    : "";

  // Manual entry keeps what the user already typed or scanned (B-design tiltak 6).
  const manualInitial = () => {
    if (seen) return { ...fieldsFromPhoto(seen), ...(scannedEan || carriedEan ? { barcode: scannedEan || carriedEan } : {}) };
    const initial = {};
    const q = term.trim();
    if (q && by === "catno") initial.catalogNumber = q;
    else if (q) {
      const { artist, title } = splitCombinedTitle(q);
      if (artist) {
        initial.artist = artist;
        initial.title = title;
      } else {
        initial.artist = q;
      }
    }
    const code = scannedEan || carriedEan;
    if (code) initial.barcode = code;
    return initial;
  };

  // A scanned code none of the records has can still be an album they have.
  const haveAlbum =
    Boolean(scannedEan) &&
    !local.length &&
    results.some((hit) => ownedLabel(records, hit) != null);

  const unknownCode = scannedEan && !local.length && !loading && (notFound || Boolean(error));

  return (
    <AddScreen
      title="Legg til plate"
      searchLabel={by === "catno" ? "Søk på katalognummer på Discogs" : "Søk etter plate på Discogs"}
      placeholder={by === "catno" ? "f.eks. SHVL 804" : "Artist eller tittel"}
      add={add}
      term={term}
      onTerm={changeTerm}
      onSubmit={(q) => {
        forgetPhoto();
        searchText(q);
      }}
      onBarcode={(code) => {
        forgetPhoto();
        handleBarcode(code);
      }}
      onManual={() => onManual(manualInitial())}
      onRemember={onRemember}
      onBack={onBack}
      cover={
        online && photo.available
          ? {
              label: "Ta bilde av plata",
              hint: "Ingen strekkode? Ta bilde av omslaget. Bildet sendes da til Anthropic for gjenkjenning.",
              onPhoto: identifyCover,
            }
          : null
      }
    >
      <div className="pad stack-xs">
        <SegmentedToggle ariaLabel="Søk på" options={SEARCH_BY} value={by} onChange={changeBy} />
        {by === "catno" && (
          <p className="hint">
            Står på ryggen av omslaget, på baksiden eller på etiketten. Et tall på 12–13 siffer ved siden av er
            strekkoden, og kan også skrives her.
          </p>
        )}
      </div>

      {(refused || isKeyRequired(error)) && (
        <div className="pad pad-top">
          <KeyRequiredNotice />
        </div>
      )}

      {photo.busy && (
        <p className="hint pad" role="status">
          Leser bildet…
        </p>
      )}

      {online && photo.available && !seen && (
        <PhotoPicker key={round} busy={photo.busy} error={photo.error} onIdentify={identify} />
      )}

      {seen && (
        <div ref={seenRef} className="pad pad-top stack-xs" aria-live="polite">
          <p className="t-meta">
            Fra bildet: <strong>{[seen.artist, seen.title].filter(Boolean).join(" – ") || "ukjent plate"}</strong>
          </p>
          {seenFacts && <p className="t-small soft">{seenFacts}</p>}
          {seen.clues && <p className="hint">{seen.clues}</p>}
          <button type="button" className="btn btn-secondary btn-block" onClick={enterFromPhoto}>
            Legg inn med det som ble lest
          </button>
        </div>
      )}
      <LocalMatches heading="Du har dette albumet" items={seenOwned.map(toItem)} onOpen={onOpenExisting} />

      {!online && (
        <p className="hint pad">Uten nett kan du ikke søke i Discogs, men du kan legge inn plata manuelt.</p>
      )}

      <div aria-live="polite" className="pad stack-sm">
        {scannedEan && (
          <p className="t-meta">
            Strekkode <strong>{scannedEan}</strong>.{" "}
            {local.length > 0
              ? "Du har denne fra før."
              : haveAlbum
                ? "Du har dette albumet i en annen utgave."
                : "Ingen av platene dine har denne koden."}
          </p>
        )}
        {!isKeyRequired(error) && <SearchError error={error} service="Discogs" tip={false} />}
        {loading && <p className="hint">Søker…</p>}
        {lookup?.kind === "text" && !loading && !error && !results.length && (
          <p className="hint">
            {by === "catno"
              ? "Discogs fant ingen plate med det katalognummeret. Prøv uten bindestrek og mellomrom, eller søk på navn."
              : "Discogs fant ingen treff."}
          </p>
        )}
        {notFound && !error && (
          <p className="hint">
            Discogs fant ingen plate med den strekkoden. Strekkoden følger med inn i skjemaet.
          </p>
        )}
        {unknownCode && !seen && (
          <>
            <p className="hint">
              Kjenner du plata, søk på artist eller tittel over. Da lagres strekkoden på plata du velger.
            </p>
            <button type="button" className="btn btn-primary btn-block" onClick={() => onManual(manualInitial())}>
              Legg inn plata selv
            </button>
          </>
        )}
      </div>

      {online && error?.hint === "add_discogs_token" && <DiscogsTokenSettings inline onSaved={retryDiscogs} />}

      {carriedEan && !scannedEan && <CarriedBarcode ean={carriedEan} item="plata" onRemove={removeEan} />}

      {/* Own records first: it answers "do I have this?" even when the search fails. */}
      <LocalMatches heading="Du har fra før" items={local.map(toItem)} onOpen={onOpenExisting} />

      {versions ? (
        <section aria-label="Alle utgaver">
          <h2 className="group-head">Utgaver av {versions.title}</h2>
          <div className="pad stack-sm">
            <button type="button" className="btn btn-secondary" onClick={() => setVersions(null)}>
              Tilbake til treffene
            </button>
            <div className="field">
              <label htmlFor="versionQuery">Snevre inn</label>
              <input
                id="versionQuery"
                autoComplete="off"
                placeholder="Land, år eller katalognummer"
                value={versionQuery}
                onChange={(e) => setVersionQuery(e.target.value)}
              />
            </div>
          </div>
          <ul className="list">
            {filterVersions(versions.items, versionQuery).map((v) => {
              const hit = { ...v, title: `${versions.artist} - ${versions.title}`, masterId: versions.masterId };
              const owned = recordForHit(records, hit);
              return (
                <li key={v.id}>
                  <button type="button" className="hit" onClick={() => open(hit)}>
                    <span className="hit-text">
                      <span className="t-name">
                        {[v.country || "Ukjent land", v.year].filter(Boolean).join(" · ")}
                      </span>
                      <span className="t-meta">{[v.label, v.catalogNumber].filter(Boolean).join(" · ")}</span>
                      <span className="t-small soft">{(v.formats || []).join(", ")}</span>
                    </span>
                    {owned && <span className="badge">{RECORD_STATUS_LABEL[owned.status]}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="pad stack-sm" aria-live="polite">
            {versions.loading && <p className="hint">Henter utgaver…</p>}
            {!versions.loading && versions.items.length > 0 && !filterVersions(versions.items, versionQuery).length && (
              <p className="hint">
                Ingen av de {versions.items.length} hentede utgavene passer.
              </p>
            )}
            {!versions.loading && versions.page < versions.pages && (
              <button
                type="button"
                className="btn btn-secondary btn-block"
                onClick={() => loadVersions(versions, versions.page + 1)}
              >
                Hent flere utgaver
              </button>
            )}
          </div>
        </section>
      ) : (
        results.length > 0 && (
          <section aria-label="Treff på Discogs">
            <h2 className="group-head">Fra Discogs</h2>
            <ul className="list">
              {results.map((hit, i) => {
                const { artist, title } = splitCombinedTitle(hit.title);
                const owned = ownedLabel(records, hit);
                const summary = [hitSummary(hit), hit.catalogNumber].filter(Boolean).join(" · ");
                return (
                  <li key={hit.id ?? i}>
                    <button type="button" className="hit" onClick={() => open(hit)}>
                      <span className="hit-text">
                        <span className="t-name">{artist ? title : hit.title}</span>
                        {artist && <span className="t-meta">{artist}</span>}
                        {summary && <span className="t-small soft">{summary}</span>}
                      </span>
                      {owned && <span className="badge">{owned}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )
      )}

      {online && photo.available && seen && (
        <PhotoPicker key={round} compact busy={photo.busy} error={photo.error} onIdentify={identify} />
      )}

      {preview && (
        <PressingSheet
          records={records}
          hit={preview.hit}
          release={preview.release}
          loading={preview.loading}
          error={error}
          picking={picking}
          onPick={pick}
          onVersions={!versions && (preview.release?.masterId || preview.hit.masterId) ? showVersions : null}
          onClose={() => setPreview(null)}
        />
      )}
    </AddScreen>
  );
}
