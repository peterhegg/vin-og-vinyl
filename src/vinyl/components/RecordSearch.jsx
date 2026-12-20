import { useMemo, useState } from "react";
import { useDiscogs, mapReleaseToRecord, hitSummary, splitCombinedTitle } from "../useDiscogs.js";
import { filterAndSortRecords } from "../useRecordDB.js";
import { RECORD_STATUS, musicYear } from "../recordSchema.js";
import { recordsByBarcode, recordForHit } from "../../shared/localMatch.js";
import BarcodeScanner from "../../shared/components/BarcodeScanner.jsx";
import LocalMatches from "../../shared/components/LocalMatches.jsx";
import { searchErrorText } from "../../shared/searchErrors.js";

const MAX_LOCAL = 5;

// "Eier" reads oddly as a badge; in a list of hits "I samlingen" says what it means.
const statusTag = (r) => (r.status === RECORD_STATUS.WISH ? "Ønskeliste" : "I samlingen");

const toItem = (r) => ({
  id: r.id,
  title: [r.artist, r.title].filter(Boolean).join(" – ") || "Uten tittel",
  meta: [musicYear(r), r.label, r.mediaCondition, r.storageLocation].filter(Boolean).join(" · "),
  tag: statusTag(r),
});

/**
 * Search-first entry point. Looks in the user's own shelf first ("do I have
 * this?"), then Discogs. Discogs hits the user already has are marked.
 */
export default function RecordSearch({ records, onSelect, onManual, onOpenExisting }) {
  const { results, loading, error, search, lookupByBarcode, getRelease, getCover, clear } = useDiscogs();
  const [term, setTerm] = useState("");
  const [scanning, setScanning] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [pickingId, setPickingId] = useState(null);
  // What the last lookup was: { kind: "text", term } or { kind: "scan", ean }.
  const [lookup, setLookup] = useState(null);

  const scannedEan = lookup?.kind === "scan" ? lookup.ean : null;

  const submit = (e) => {
    e.preventDefault();
    const q = term.trim();
    if (!q) return;
    setNotFound(false);
    setLookup({ kind: "text", term: q });
    search(q);
  };

  // Own shelf first; only an unknown code costs a Discogs lookup.
  const handleBarcode = async (ean) => {
    setNotFound(false);
    clear();
    setLookup({ kind: "scan", ean });
    if (recordsByBarcode(records, ean).length) return;
    const hits = await lookupByBarcode(ean);
    if (!hits.length) setNotFound(true);
  };

  const choose = async (hit) => {
    if (pickingId != null) return;
    setPickingId(hit.id);
    try {
      const release = (await getRelease(hit.id)) || hit;
      const mapped = mapReleaseToRecord(release) || mapReleaseToRecord(hit);
      if (!mapped) return;
      // Keep the code the user actually scanned: Discogs only reports the
      // release's first barcode, which may not be the one on this copy (K-02).
      if (scannedEan) mapped.barcode = scannedEan;
      const cover = hit.hasImage ? await getCover(hit.id).catch(() => null) : null;
      onSelect({ record: mapped, cover });
    } finally {
      setPickingId(null);
    }
  };

  // Recomputed per lookup, not per keystroke in the search field.
  const local = useMemo(() => {
    if (lookup?.kind === "scan") return recordsByBarcode(records, lookup.ean);
    if (lookup?.kind === "text") return filterAndSortRecords(records, { search: lookup.term }).slice(0, MAX_LOCAL);
    return [];
  }, [records, lookup]);

  // Manual entry keeps what the user already typed or scanned (B-design tiltak 6).
  const manualInitial = () => {
    const initial = {};
    const q = term.trim();
    if (q) {
      const { artist, title } = splitCombinedTitle(q);
      if (artist) {
        initial.artist = artist;
        initial.title = title;
      } else {
        initial.artist = q;
      }
    }
    if (scannedEan) initial.barcode = scannedEan;
    return initial;
  };

  return (
    <div className="stack" style={{ gap: "var(--sp-3)" }}>
      <form onSubmit={submit} className="row">
        <input
          type="search"
          className="input"
          style={{ flex: 1, width: "auto" }}
          placeholder="Søk artist eller tittel…"
          value={term}
          onChange={(e) => {
            setTerm(e.target.value);
            if (!e.target.value) {
              clear();
              setLookup(null);
              setNotFound(false);
            }
          }}
          aria-label="Søk etter plate i samlingen og på Discogs"
        />
        <button
          type="button"
          className="btn btn-ghost"
          aria-label="Skann strekkode"
          onClick={() => setScanning(true)}
          title="Skann strekkode"
        >
          📷
        </button>
        <button type="submit" className="btn btn-primary" disabled={!term.trim()}>
          Søk
        </button>
      </form>

      <div aria-live="polite" className="stack-sm">
        {scannedEan && (
          <p className="hint" style={{ margin: 0 }}>
            Strekkode lest: <strong style={{ color: "var(--text)" }}>{scannedEan}</strong>.{" "}
            {local.length > 0 ? "Du har denne i samlingen." : "Ingen plate i samlingen har denne koden."}
          </p>
        )}
      </div>

      {/* Own shelf first: it answers "do I have this?" even when the search fails. */}
      <LocalMatches
        heading={scannedEan ? "I samlingen" : "I samlingen fra før"}
        items={local.map(toItem)}
        onOpen={onOpenExisting}
      />

      <div aria-live="polite">
        {error && <p className="error-text">{searchErrorText(error, "Discogs")}</p>}
        {loading && <p className="hint">Søker…</p>}
        {pickingId != null && <p className="hint">Henter utgivelsen…</p>}
        {notFound && !error && (
          <p className="hint">
            Discogs fant ingen plate med den strekkoden. Legg inn plata selv — strekkoden er fylt inn.
          </p>
        )}
      </div>

      {results.length > 0 && (
        <ul className="plain-list">
          {results.map((hit, i) => {
            const { artist, title } = splitCombinedTitle(hit.title);
            const owned = recordForHit(records, hit);
            return (
              <li key={hit.id ?? i}>
                <button
                  type="button"
                  className="result-item"
                  onClick={() => choose(hit)}
                  disabled={pickingId != null}
                >
                  <span className="card-title-row">
                    <span className="item-name result-title">{artist || title}</span>
                    {owned && <span className="tag">{statusTag(owned)}</span>}
                  </span>
                  {artist && <span className="result-meta">{title}</span>}
                  {hitSummary(hit) && <span className="result-meta">{hitSummary(hit)}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <button type="button" className="btn btn-ghost" onClick={() => onManual(manualInitial())}>
        <span aria-hidden="true">+</span>{" "}
        {scannedEan ? "Ny plate med denne strekkoden" : "Legg til manuelt"}
      </button>

      {scanning && <BarcodeScanner onDetected={handleBarcode} onClose={() => setScanning(false)} />}
    </div>
  );
}
