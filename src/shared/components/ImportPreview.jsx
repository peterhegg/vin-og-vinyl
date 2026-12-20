import { planReplaces, planWrites } from "../merge.js";
import SegmentedToggle from "./SegmentedToggle.jsx";
import Facts from "./Facts.jsx";

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** "3 viner og 1 plate" from two counts; "" when both are 0. */
export const both = (w, r) =>
  [w > 0 && plural(w, "vin", "viner"), r > 0 && plural(r, "plate", "plater")].filter(Boolean).join(" og ");

const formatDate = (iso) =>
  new Date(iso).toLocaleDateString("nb-NO", { day: "numeric", month: "long", year: "numeric" });

export const MODES = [
  { value: "merge", label: "Slå sammen" },
  { value: "restore", label: "Gjenopprett" },
];

const MODE_TEXT = {
  merge:
    "Det som er endret sist, vinner, her eller i fila. Det som er slettet på den andre enheten, slettes her også. Bruk dette mellom to enheter.",
  restore:
    "Fila erstatter det du har her med samme oppføring, også det du har endret senere. Ingenting slettes. Bruk dette for å gå tilbake til en sikkerhetskopi.",
};

const BUSY_TEXT = { merge: "Slår sammen …", restore: "Gjenoppretter …" };

/**
 * What importing a file will do, in the mode the user picks, before anything is
 * written (Q1-05). Both plans are worked out up front, so switching mode only
 * changes what is shown.
 */
export default function ImportPreview({ prepared, mode, onMode, hasData, busy, onConfirm, onCancel }) {
  const { incoming, exportedAt, fromThisDevice } = prepared;
  const plan = prepared.plans[mode];
  const { wine: w, record: r, coversKept } = plan.counts;
  const writes = planWrites(plan);

  const inFile = both(incoming.wines.length, incoming.records.length);
  const count = (key) => both(w[key], r[key]) || null;

  return (
    <section className="panel" aria-label="Før import">
      <div className="stack-xs">
        <p className="t-name">{inFile ? `Fila har ${inFile}` : "Fila har bare slettinger"}</p>
        {(exportedAt || fromThisDevice) && (
          <p className="hint">
            {exportedAt && `Laget ${formatDate(exportedAt)}.`}
            {fromThisDevice && " Laget på denne telefonen."}
          </p>
        )}
      </div>

      <SegmentedToggle
        options={MODES}
        value={mode}
        onChange={onMode}
        ariaLabel="Slik hentes fila inn"
        disabled={busy}
      />
      <p className="hint">{MODE_TEXT[mode]}</p>

      <Facts
        className="facts facts-flush"
        rows={[
          ["Legges til", count("added")],
          [mode === "merge" ? "Oppdateres" : "Erstattes", count("updated")],
          ["Slettes", count("deleted")],
          ["Beholdes som her", count("kept")],
          ["Allerede like", count("unchanged")],
        ]}
      />

      {!writes && <p className="hint">Ingenting å endre. Samlingen her stemmer allerede med fila.</p>}
      {writes && mode === "merge" && (w.kept > 0 || r.kept > 0) && (
        <p className="hint">«Beholdes som her»: versjonen på denne telefonen er like ny som eller nyere enn den i fila.</p>
      )}
      {writes && coversKept > 0 && (
        <p className="hint">
          {plural(coversKept, "plate", "plater")} har omslag her, men ikke i fila. Omslagene beholdes.
        </p>
      )}
      {writes && hasData && planReplaces(plan) && (
        <p className="hint">
          Før endringen lastes en sikkerhetskopi av det du har nå ned, så du kan gå tilbake.
        </p>
      )}

      <div className="hstack">
        <button type="button" className="btn btn-primary grow" onClick={onConfirm} disabled={busy || !writes}>
          {busy ? BUSY_TEXT[mode] : MODES.find((m) => m.value === mode).label}
        </button>
        <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy}>
          Avbryt
        </button>
      </div>
    </section>
  );
}
