import { useEffect, useMemo, useRef, useState } from "react";
import { useVinmonopolet, lookupVinmonopoletBarcode } from "../useVinmonopolet.js";
import { filterAndSortWines } from "../useWineDB.js";
import { wineListTag, wineTitle } from "../wineText.js";
import { lookupWineBarcode } from "../openFoodFacts.js";
import { winesByBarcode, wineForHit } from "../../shared/localMatch.js";
import { formatNumber } from "../../shared/format.js";
import AddScreen from "../../shared/components/AddScreen.jsx";
import CarriedBarcode from "../../shared/components/CarriedBarcode.jsx";
import LocalMatches from "../../shared/components/LocalMatches.jsx";
import KeyRequiredNotice from "../../shared/components/KeyRequiredNotice.jsx";
import SearchError from "../../shared/components/SearchError.jsx";
import { isKeyRequired } from "../../shared/searchErrors.js";

const MAX_LOCAL = 5;

const toItem = (w) => ({
  id: w.id,
  title: wineTitle(w),
  meta: [w.producer, w.type, w.cellarLocation].filter(Boolean).join(" · "),
  tag: wineListTag(w),
});

const OFF_FAILED = {
  offline: "Uten nett: fikk ikke slått opp strekkoden i Open Food Facts.",
  timeout: "Open Food Facts svarte ikke i tide.",
  network: "Fikk ikke kontakt med Open Food Facts.",
  http: "Open Food Facts svarte med en feil.",
};

/**
 * Add a wine. Looks in the user's own wines first ("do I have this?"), then
 * Vinmonopolet for text. A scan goes: own wines → Vinmonopolet's barcode lookup
 * → Open Food Facts (only the barcode is sent to either) → a new wine with the
 * code filled in, ready to be found by the next scan.
 *
 * A scanned code is kept through name searches (also on the way back from the
 * form) and goes with whatever wine is added next, until "Fjern" or a new scan.
 */
export default function WineAdd({ wines, add, online, onSelect, onManual, onOpenExisting, onRemember, onBack }) {
  const { results, loading, error, search, clear } = useVinmonopolet();
  const [term, setTerm] = useState(add?.term ?? "");
  // What the last lookup was: { kind: "text", term } or { kind: "scan", ean }.
  const [lookup, setLookup] = useState(null);
  // The scanned code the next added wine gets. Outlives name searches.
  const [ean, setEan] = useState(add?.ean ?? null);
  // Vinmonopolet, then Open Food Facts, after a scan: loading | found | none | error.
  const [vmp, setVmp] = useState(null);
  const [off, setOff] = useState(null);
  const offAbort = useRef(null);
  useEffect(() => () => offAbort.current?.abort(), []);

  // One abort controller covers the whole chain: a new lookup cancels both steps.
  const cancelScanLookup = () => {
    offAbort.current?.abort();
    setVmp(null);
    setOff(null);
  };

  const lookupScan = async (ean) => {
    cancelScanLookup();
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setOff({ status: "error", kind: "offline" });
      return;
    }
    const ctrl = new AbortController();
    offAbort.current = ctrl;
    setVmp({ status: "loading" });
    try {
      const product = await lookupVinmonopoletBarcode(ean, ctrl.signal);
      if (ctrl.signal.aborted) return;
      setVmp(product ? { status: "found", product } : { status: "none" });
      if (product) return;
    } catch (e) {
      if (ctrl.signal.aborted) return;
      setVmp({ status: "error", error: e });
    }
    setOff({ status: "loading" });
    try {
      const res = await lookupWineBarcode(ean, ctrl.signal);
      if (ctrl.signal.aborted) return;
      setOff(res.found ? { status: "found", product: res.product } : { status: "none" });
    } catch (e) {
      if (ctrl.signal.aborted) return;
      setOff({ status: "error", kind: e.code || "network" });
    }
  };

  const searchText = (q) => {
    cancelScanLookup();
    setLookup({ kind: "text", term: q });
    search(q);
  };

  // Own wines first; only an unknown code is looked up outside the phone.
  const handleBarcode = (code) => {
    clear();
    cancelScanLookup();
    setEan(code);
    setLookup({ kind: "scan", ean: code });
    if (!winesByBarcode(wines, code).length) lookupScan(code);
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
      clear();
      cancelScanLookup();
      setLookup(null);
    }
  };

  // Recomputed per lookup, not per keystroke in the search field.
  const local = useMemo(() => {
    if (lookup?.kind === "scan") return winesByBarcode(wines, lookup.ean);
    if (lookup?.kind === "text") return filterAndSortWines(wines, { search: lookup.term }).slice(0, MAX_LOCAL);
    return [];
  }, [wines, lookup]);

  const scannedEan = lookup?.kind === "scan" ? lookup.ean : null;
  // A code one of the user's wines already has is placed: it is not carried
  // on to the next wine (the scan result shows that wine instead).
  const carriedEan = useMemo(
    () => (ean && !winesByBarcode(wines, ean).length ? ean : null),
    [wines, ean]
  );

  // Manual entry keeps what the user already typed or scanned (B-design tiltak 6, K-03).
  const manualInitial = () => {
    const initial = {};
    if (term.trim()) initial.name = term.trim();
    const code = scannedEan || carriedEan;
    if (code) initial.barcode = code;
    return initial;
  };

  const vmpProduct = scannedEan && vmp?.status === "found" ? vmp.product : null;
  const offProduct = scannedEan && off?.status === "found" ? off.product : null;
  const unknownCode = scannedEan && !local.length && (off?.status === "none" || off?.status === "error");

  return (
    <AddScreen
      title="Legg til vin"
      searchLabel="Søk etter vin hos Vinmonopolet"
      placeholder="Vinnavn"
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
        <p className="hint pad">Uten nett kan du ikke søke, men du kan legge inn vinen manuelt.</p>
      )}

      <div aria-live="polite" className="pad stack-sm">
        {scannedEan && (
          <p className="t-meta">
            Strekkode <strong>{scannedEan}</strong>.{" "}
            {local.length > 0 ? "Du har denne fra før." : "Ingen av vinene dine har denne koden."}
          </p>
        )}
        {scannedEan && vmp?.status === "loading" && <p className="hint">Slår opp hos Vinmonopolet…</p>}
        {scannedEan && vmp?.status === "error" && isKeyRequired(vmp.error) && <KeyRequiredNotice />}
        {scannedEan && vmp?.status === "error" && !isKeyRequired(vmp.error) && (
          <p className="error-text">
            {vmp.error.code === "network"
              ? "Fikk ikke kontakt med søketjenesten."
              : "Fikk ikke slått opp strekkoden hos Vinmonopolet."}
          </p>
        )}
        {scannedEan && off?.status === "loading" && <p className="hint">Slår opp i Open Food Facts…</p>}
        {scannedEan && off?.status === "none" && (
          <p className="hint">Open Food Facts kjenner ikke koden{vmp?.status === "none" ? " heller" : ""}. Strekkoden følger med inn i skjemaet.</p>
        )}
        {scannedEan && off?.status === "error" && (
          <p className="error-text">
            {OFF_FAILED[off.kind] ?? OFF_FAILED.network} Strekkoden følger med inn i skjemaet.
          </p>
        )}
        {unknownCode && (
          <>
            <p className="hint">
              Kjenner du navnet, søk på det over. Da lagres strekkoden på vinen du velger, og neste skann finner
              den.
            </p>
            <button type="button" className="btn btn-primary btn-block" onClick={() => onManual(manualInitial())}>
              Legg inn vinen selv
            </button>
          </>
        )}
      </div>

      {carriedEan && !scannedEan && <CarriedBarcode ean={carriedEan} item="vinen" onRemove={removeEan} />}

      {vmpProduct && (
        <section aria-label="Treff på strekkoden hos Vinmonopolet">
          <h2 className="group-head">Fra Vinmonopolet</h2>
          <ul className="list">
            <li>
              <button type="button" className="hit" onClick={() => onSelect({ ...vmpProduct, barcode: scannedEan })}>
                <span className="hit-text">
                  <span className="t-name">{vmpProduct.name}</span>
                  <span className="t-meta soft">
                    {[
                      vmpProduct.producer,
                      vmpProduct.vintage,
                      vmpProduct.type,
                      vmpProduct.country,
                      vmpProduct.volumeLitre != null ? `${formatNumber(vmpProduct.volumeLitre)} l` : null,
                      vmpProduct.priceNOK != null ? `kr ${formatNumber(vmpProduct.priceNOK)}` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                {wineForHit(wines, vmpProduct) && (
                  <span className="badge">{wineListTag(wineForHit(wines, vmpProduct))}</span>
                )}
              </button>
            </li>
          </ul>
          <p className="hint pad pad-top">Se over opplysningene. Det Vinmonopolet ikke oppgir, fyller du inn selv.</p>
        </section>
      )}

      {offProduct && (
        <section aria-label="Treff i Open Food Facts">
          <h2 className="group-head">Fra Open Food Facts</h2>
          <ul className="list">
            <li>
              <button
                type="button"
                className="hit"
                onClick={() => onSelect({ ...offProduct, barcode: scannedEan })}
              >
                <span className="hit-text">
                  <span className="t-name">{offProduct.name}</span>
                  <span className="t-meta soft">
                    {[
                      offProduct.producer,
                      offProduct.type,
                      offProduct.volumeLitre != null ? `${formatNumber(offProduct.volumeLitre)} l` : null,
                      offProduct.alcoholPct != null ? `${formatNumber(offProduct.alcoholPct)} %` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "Bare navnet er kjent"}
                  </span>
                </span>
              </button>
            </li>
          </ul>
          <p className="hint pad pad-top">Åpen database. Opplysningene kan mangle noe, så se over dem.</p>
        </section>
      )}

      {/* Own wines first: it answers "do I have this?" even when the search fails. */}
      <LocalMatches heading="Du har fra før" items={local.map(toItem)} onOpen={onOpenExisting} />

      <div aria-live="polite" className="pad">
        {lookup?.kind === "text" && <SearchError error={error} service="Vinmonopolet" />}
        {loading && <p className="hint">Søker…</p>}
      </div>

      {results.length > 0 && (
        <section aria-label="Treff hos Vinmonopolet">
          <h2 className="group-head">Fra Vinmonopolet</h2>
          <ul className="list">
            {results.map((r, i) => {
              const owned = wineForHit(wines, r);
              return (
                <li key={r.vinmonopoletId ?? i}>
                  <button type="button" className="hit" onClick={() => onSelect(carriedEan ? { ...r, barcode: carriedEan } : r)}>
                    <span className="hit-text">
                      <span className="t-name">{r.name}</span>
                    </span>
                    {owned && <span className="badge">{wineListTag(owned)}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="hint pad pad-top">Navnesøket hos Vinmonopolet gir bare navnet. Resten fyller du inn selv.</p>
        </section>
      )}
    </AddScreen>
  );
}
