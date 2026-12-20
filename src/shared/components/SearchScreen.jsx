import { useEffect, useMemo, useState } from "react";
import { filterAndSortWines } from "../../wine/useWineDB.js";
import { filterAndSortRecords } from "../../vinyl/useRecordDB.js";
import WineRow from "../../wine/components/WineRow.jsx";
import RecordRow from "../../vinyl/components/RecordRow.jsx";
import { winesByBarcode, recordsByBarcode } from "../localMatch.js";
import { plural } from "../format.js";
import BarcodeScanner from "./BarcodeScanner.jsx";
import IconButton from "./IconButton.jsx";
import SearchField from "./SearchField.jsx";

/**
 * "Søk": one field across both collections, and a scan that answers "do I have
 * this?". This screen sits above the two collections on purpose, so it is the
 * one shared component that reads both.
 *
 * `query` is { term, ean } and lives in App, so it survives a visit to a hit.
 */
export default function SearchScreen({
  wines,
  records,
  ready,
  query,
  onQuery,
  startScanning,
  onScanStarted,
  onOpenWine,
  onOpenRecord,
  onAdd,
}) {
  const [scanning, setScanning] = useState(startScanning);
  useEffect(() => {
    if (startScanning) onScanStarted();
    // Consumed once, when the screen opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { term, ean } = query;
  const q = term.trim();

  const wineHits = useMemo(
    () => (ean ? winesByBarcode(wines, ean) : q ? filterAndSortWines(wines, { search: q }) : []),
    [wines, q, ean]
  );
  const recordHits = useMemo(
    () => (ean ? recordsByBarcode(records, ean) : q ? filterAndSortRecords(records, { search: q }) : []),
    [records, q, ean]
  );
  const asked = Boolean(ean || q);
  const none = asked && ready && wineHits.length + recordHits.length === 0;

  return (
    <div className="screen">
      <header className="head-row">
        <h1 className="t-screen">Søk</h1>
      </header>
      <div className="searchrow">
        <SearchField
          value={term}
          onChange={(value) => onQuery({ term: value, ean: null })}
          label="Søk i hele samlingen"
          placeholder="Vin, artist, tittel, produsent"
          autoFocus={!startScanning && !asked}
        />
        <IconButton icon="barcode" label="Skann strekkode" outlined onClick={() => setScanning(true)} />
      </div>

      <div aria-live="polite">
        {asked && ready && !none && (
          <p className="sr-only">{plural(wineHits.length + recordHits.length, "treff", "treff")}</p>
        )}
        {!asked && <p className="hint pad">Søker i både viner og plater. Skann en strekkode for å se om du har den.</p>}
        {ean && (
          <p className="summary">
            Strekkode <strong>{ean}</strong>
          </p>
        )}
        {none && (
          <div className="empty">
            <p>{ean ? "Ingen vin eller plate i samlingen har denne koden." : `Ingen treff på «${q}».`}</p>
            <div className="empty-actions">
              <button
                type="button"
                className="btn btn-secondary btn-block"
                onClick={() => onAdd("wine", ean ? { ean } : { term: q })}
              >
                Legg til som vin
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-block"
                onClick={() => onAdd("vinyl", ean ? { ean } : { term: q })}
              >
                Legg til som plate
              </button>
            </div>
          </div>
        )}
      </div>

      {wineHits.length > 0 && (
        <section aria-labelledby="search-wine">
          <h2 id="search-wine" className="group-head">
            Vin · {plural(wineHits.length, "treff", "treff")}
          </h2>
          <ul className="list">
            {wineHits.map((w) => (
              <li key={w.id}>
                <WineRow wine={w} onOpen={(wine) => onOpenWine(wine.id)} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {recordHits.length > 0 && (
        <section aria-labelledby="search-vinyl">
          <h2 id="search-vinyl" className="group-head">
            Vinyl · {plural(recordHits.length, "treff", "treff")}
          </h2>
          <ul className="list">
            {recordHits.map((r) => (
              <li key={r.id}>
                <RecordRow record={r} onOpen={(record) => onOpenRecord(record.id)} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {scanning && (
        <BarcodeScanner
          onDetected={(code) => onQuery({ term: "", ean: code })}
          onClose={() => setScanning(false)}
          closeOnBack
        />
      )}
    </div>
  );
}
