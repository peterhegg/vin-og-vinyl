import { useMemo, useState } from "react";
import { useVinmonopolet } from "../useVinmonopolet.js";
import { filterAndSortWines } from "../useWineDB.js";
import { WINE_STATUS_LABEL } from "../wineSchema.js";
import { barcodeSupported } from "../../shared/useBarcode.js";
import { winesByBarcode, wineForHit } from "../../shared/localMatch.js";
import BarcodeScanner from "../../shared/components/BarcodeScanner.jsx";
import LocalMatches from "../../shared/components/LocalMatches.jsx";
import { searchErrorText } from "../../shared/searchErrors.js";

const MAX_LOCAL = 5;

const toItem = (w) => ({
  id: w.id,
  title: `${w.name || "Uten navn"}${w.vintage ? ` ${w.vintage}` : ""}`,
  meta: [w.producer, w.type, w.cellarLocation].filter(Boolean).join(" · "),
  tag: WINE_STATUS_LABEL[w.status],
});

/**
 * Search-first entry point. Looks in the user's own cellar first ("do I have
 * this?"), then Vinmonopolet. A scan only looks locally: Vinmonopolet's API has
 * no barcode lookup (K-04), so a scan with no local hit offers a new wine with
 * the code filled in, ready to be found by the next scan.
 */
export default function WineSearch({ wines, onSelect, onManual, onOpenExisting }) {
  const { results, loading, error, search, clear } = useVinmonopolet();
  const [term, setTerm] = useState("");
  const [scanning, setScanning] = useState(false);
  // What the last lookup was: { kind: "text", term } or { kind: "scan", ean }.
  const [lookup, setLookup] = useState(null);

  const submit = (e) => {
    e.preventDefault();
    const q = term.trim();
    if (!q) return;
    setLookup({ kind: "text", term: q });
    search(q);
  };

  const handleBarcode = (ean) => {
    clear();
    setLookup({ kind: "scan", ean });
  };

  // Recomputed per lookup, not per keystroke in the search field.
  const local = useMemo(() => {
    if (lookup?.kind === "scan") return winesByBarcode(wines, lookup.ean);
    if (lookup?.kind === "text") return filterAndSortWines(wines, { search: lookup.term }).slice(0, MAX_LOCAL);
    return [];
  }, [wines, lookup]);

  const scannedEan = lookup?.kind === "scan" ? lookup.ean : null;

  // Manual entry keeps what the user already typed or scanned (B-design tiltak 6, K-03).
  const manualInitial = () => {
    const initial = {};
    if (term.trim()) initial.name = term.trim();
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
          placeholder="Søk vinnavn…"
          value={term}
          onChange={(e) => {
            setTerm(e.target.value);
            if (!e.target.value) {
              clear();
              setLookup(null);
            }
          }}
          aria-label="Søk etter vin i kjelleren og på Vinmonopolet"
        />
        <button
          type="button"
          className="btn btn-ghost"
          aria-label="Skann strekkode"
          onClick={() => setScanning(true)}
          disabled={!barcodeSupported}
          title={barcodeSupported ? "Skann strekkode" : "Ikke støttet i denne nettleseren"}
        >
          📷
        </button>
        <button type="submit" className="btn btn-primary" disabled={!term.trim()}>
          Søk
        </button>
      </form>

      <div aria-live="polite" className="stack-sm">
        {scannedEan && local.length > 0 && (
          <p className="hint" style={{ margin: 0 }}>
            Du har denne i kjelleren.
          </p>
        )}
        {scannedEan && local.length === 0 && (
          <p className="hint" style={{ margin: 0 }}>
            Ingen vin i kjelleren har strekkoden {scannedEan}.
          </p>
        )}
      </div>

      {/* Own cellar first: it answers "do I have this?" even when the search fails. */}
      <LocalMatches
        heading={scannedEan ? "I kjelleren" : "I kjelleren fra før"}
        items={local.map(toItem)}
        onOpen={onOpenExisting}
      />

      <div aria-live="polite">
        {lookup?.kind === "text" && error && (
          <p className="error-text">{searchErrorText(error, "Vinmonopolet")}</p>
        )}
        {loading && <p className="hint">Søker…</p>}
      </div>

      {results.length > 0 && (
        <>
          <p className="hint" style={{ margin: 0 }}>
            Velg en vin for å fylle inn navnet. Vinmonopolet gir bare navnet — produsent, pris, druer og
            resten fyller du inn selv, gjerne med produktsiden åpen ved siden av.
          </p>
          <ul className="plain-list">
            {results.map((r, i) => {
              const owned = wineForHit(wines, r);
              return (
                <li key={r.vinmonopoletId ?? i}>
                  <button type="button" className="result-item" onClick={() => onSelect(r)}>
                    <span className="card-title-row">
                      <span className="item-name result-title">{r.name}</span>
                      {owned && (
                        <span className="tag" aria-label={`I kjelleren: ${WINE_STATUS_LABEL[owned.status]}`}>
                          {WINE_STATUS_LABEL[owned.status]}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <button type="button" className="btn btn-ghost" onClick={() => onManual(manualInitial())}>
        <span aria-hidden="true">+</span>{" "}
        {scannedEan ? "Ny vin med denne strekkoden" : "Legg til manuelt"}
      </button>

      {scanning && (
        <BarcodeScanner onDetected={handleBarcode} onClose={() => setScanning(false)} />
      )}
    </div>
  );
}
