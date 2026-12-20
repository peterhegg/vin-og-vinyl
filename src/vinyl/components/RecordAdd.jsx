import { useEffect, useMemo, useState } from "react";
import { useDiscogs, mapReleaseToRecord, hitSummary, splitCombinedTitle } from "../useDiscogs.js";
import { filterAndSortRecords } from "../useRecordDB.js";
import { RECORD_STATUS_LABEL, musicYear, recordLabel } from "../recordSchema.js";
import { recordsByBarcode, recordForHit } from "../../shared/localMatch.js";
import AddScreen from "../../shared/components/AddScreen.jsx";
import LocalMatches from "../../shared/components/LocalMatches.jsx";
import { searchErrorText } from "../../shared/searchErrors.js";

const MAX_LOCAL = 5;

const toItem = (r) => ({
  id: r.id,
  title: recordLabel(r),
  meta: [musicYear(r), r.label, r.mediaCondition, r.storageLocation].filter(Boolean).join(" · "),
  tag: RECORD_STATUS_LABEL[r.status],
});

/**
 * Add a record. Looks in the user's own records first ("do I have this?"),
 * then Discogs. Discogs hits the user already has are marked.
 */
export default function RecordAdd({ records, add, online, onSelect, onManual, onOpenExisting, onRemember, onBack }) {
  const { results, loading, error, search, lookupByBarcode, getRelease, getCover, clear } = useDiscogs();
  const [term, setTerm] = useState(add?.term ?? "");
  const [notFound, setNotFound] = useState(false);
  const [pickingId, setPickingId] = useState(null);
  // What the last lookup was: { kind: "text", term } or { kind: "scan", ean }.
  const [lookup, setLookup] = useState(null);

  const scannedEan = lookup?.kind === "scan" ? lookup.ean : null;

  const searchText = (q) => {
    setNotFound(false);
    setLookup({ kind: "text", term: q });
    search(q);
  };

  // Own records first; only an unknown code costs a Discogs lookup.
  const handleBarcode = async (ean) => {
    setNotFound(false);
    clear();
    setLookup({ kind: "scan", ean });
    if (recordsByBarcode(records, ean).length) return;
    const hits = await lookupByBarcode(ean);
    if (!hits.length) setNotFound(true);
  };

  // Opened with a code or a term (from the search tab, or on the way back from
  // the form): show that lookup again.
  useEffect(() => {
    if (add?.ean) handleBarcode(add.ean);
    else if (add?.term) searchText(add.term);
    // Read once, when the screen opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const changeTerm = (value) => {
    setTerm(value);
    if (!value) {
      clear();
      setLookup(null);
      setNotFound(false);
    }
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

  const unknownCode = scannedEan && !local.length && !loading && (notFound || Boolean(error));

  return (
    <AddScreen
      title="Legg til plate"
      searchLabel="Søk etter plate på Discogs"
      placeholder="Artist eller tittel"
      add={add}
      term={term}
      onTerm={changeTerm}
      onSubmit={searchText}
      onBarcode={handleBarcode}
      onManual={() => onManual(manualInitial())}
      onRemember={onRemember}
      onBack={onBack}
    >
      {!online && (
        <p className="hint pad">Uten nett kan du ikke søke i Discogs, men du kan legge inn plata manuelt.</p>
      )}

      <div aria-live="polite" className="pad stack-sm">
        {scannedEan && (
          <p className="t-meta">
            Strekkode <strong>{scannedEan}</strong>.{" "}
            {local.length > 0 ? "Du har denne fra før." : "Ingen av platene dine har denne koden."}
          </p>
        )}
        {error && <p className="error-text">{searchErrorText(error, "Discogs")}</p>}
        {loading && <p className="hint">Søker…</p>}
        {pickingId != null && <p className="hint">Henter utgivelsen…</p>}
        {notFound && !error && (
          <p className="hint">
            Discogs fant ingen plate med den strekkoden. Strekkoden følger med inn i skjemaet.
          </p>
        )}
        {unknownCode && (
          <button type="button" className="btn btn-primary btn-block" onClick={() => onManual(manualInitial())}>
            Legg inn plata selv
          </button>
        )}
      </div>

      {/* Own records first: it answers "do I have this?" even when the search fails. */}
      <LocalMatches heading="Du har fra før" items={local.map(toItem)} onOpen={onOpenExisting} />

      {results.length > 0 && (
        <section aria-label="Treff på Discogs">
          <h2 className="group-head">Fra Discogs</h2>
          <ul className="list">
            {results.map((hit, i) => {
              const { artist, title } = splitCombinedTitle(hit.title);
              const owned = recordForHit(records, hit);
              const summary = hitSummary(hit);
              return (
                <li key={hit.id ?? i}>
                  <button type="button" className="hit" onClick={() => choose(hit)} disabled={pickingId != null}>
                    <span className="hit-text">
                      <span className="t-name">{artist ? title : hit.title}</span>
                      {artist && <span className="t-meta">{artist}</span>}
                      {summary && <span className="t-small soft">{summary}</span>}
                    </span>
                    {owned && <span className="badge">{RECORD_STATUS_LABEL[owned.status]}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </AddScreen>
  );
}
