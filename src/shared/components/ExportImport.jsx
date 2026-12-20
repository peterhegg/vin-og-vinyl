import { useRef, useState } from "react";
import {
  exportBackup,
  prepareImportFile,
  commitImport,
  createBackupBlob,
  saveBlob,
  backupFilename,
  BackupError,
} from "../backup.js";
import Icon from "./Icon.jsx";

const ERROR_TEXT = {
  invalid_json:
    "Dette ser ikke ut som en sikkerhetskopi fra Vin og vinyl. Velg en fil du har lastet ned herfra.",
  not_a_backup:
    "Dette ser ikke ut som en sikkerhetskopi fra Vin og vinyl. Velg en fil du har lastet ned herfra.",
  future_version:
    "Sikkerhetskopien er laget av en nyere versjon av appen. Oppdater appen først. Ingenting ble endret.",
  empty: "Sikkerhetskopien er tom. Ingenting å importere.",
  too_large:
    "Fila er for stor til å åpnes trygt. En sikkerhetskopi herfra er langt mindre. Kontroller at du valgte riktig fil.",
  export_failed: "Kunne ikke lage sikkerhetskopien. Prøv igjen.",
  import_failed: "Importen feilet. Ingenting ble endret.",
  safety_failed:
    "Klarte ikke å lagre en sikkerhetskopi av det du har nå, så ingenting ble importert. Prøv igjen.",
};

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** "3 viner og 1 plate" from { wines, records } counts; "" when both are 0. */
const both = (w, r) =>
  [w > 0 && plural(w, "vin", "viner"), r > 0 && plural(r, "plate", "plater")].filter(Boolean).join(" og ");

/**
 * One backup file for the whole app. The format itself — writing, v1/v2 reading,
 * sanitising and the single import transaction — lives in `shared/backup.js`.
 * This component picks the file, shows what importing it would do and asks
 * before writing (Q1-05), and reports what happened. `status` is the storage
 * summary shown above the download button.
 */
export default function ExportImport({ wines, records, onImported, status }) {
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(null); // "export" | "read" | "import" | null
  const [result, setResult] = useState(null); // { wines, records } | { error: code }
  const [plan, setPlan] = useState(null); // from prepareImportFile, waiting for "Importer"

  const isEmpty = wines.length + records.length === 0;

  const handleExport = async () => {
    setResult(null);
    setBusy("export");
    try {
      await exportBackup({ wines, records });
    } catch {
      setResult({ error: "export_failed" });
    } finally {
      setBusy(null);
    }
  };

  // Step 1: read the file and show what it would do. Nothing is written yet.
  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setResult(null);
    setPlan(null);
    setBusy("read");
    try {
      const next = await prepareImportFile(file);
      if (!next.wineEntries.length && !next.recordEntries.length) setResult({ wines: 0, records: 0 });
      else setPlan(next);
    } catch (err) {
      setResult({ error: err instanceof BackupError ? err.code : "import_failed" });
    } finally {
      setBusy(null);
    }
  };

  // Step 2, on "Importer": save what the phone has now if anything will be
  // replaced, then write. No safety copy, no import.
  const confirmImport = async () => {
    const replacing = plan.counts.wines.updated + plan.counts.records.updated > 0;
    setBusy("import");
    try {
      if (replacing) {
        try {
          saveBlob(await createBackupBlob({ wines, records }), backupFilename(new Date(), "for-import"));
        } catch {
          setResult({ error: "safety_failed" });
          return;
        }
      }
      setResult(await commitImport(plan));
      setPlan(null);
      await onImported?.();
    } catch (err) {
      setResult({ error: err instanceof BackupError ? err.code : "import_failed" });
    } finally {
      setBusy(null);
    }
  };

  const summary = () => {
    const what = both(result.wines, result.records);
    return what ? `Importerte ${what}.` : "Fila hadde ingen oppføringer å importere.";
  };

  const exportFailed = result?.error === "export_failed";

  return (
    <>
      <section className="sec stack-md" aria-labelledby="storage-title">
        <h2 id="storage-title" className="t-name">
          Lagring på denne telefonen
        </h2>
        {status}
        {isEmpty ? (
          <p className="hint">Ingenting å sikkerhetskopiere ennå. Legg til en vin eller plate først.</p>
        ) : (
          <>
            <button type="button" className="btn btn-primary btn-block" onClick={handleExport} disabled={busy !== null}>
              <Icon name="download" small />
              {busy === "export" ? "Lager sikkerhetskopi …" : "Last ned sikkerhetskopi"}
            </button>
            <p className="hint">
              Én fil med hele samlingen: viner og plater med omslagsbilder. Bruk den også når du
              flytter til en annen enhet.
            </p>
          </>
        )}
        {exportFailed && (
          <p className="error-text" role="alert">
            {ERROR_TEXT.export_failed}
          </p>
        )}
      </section>

      <section className="sec sec-divided stack-md" aria-labelledby="restore-title">
        <h2 id="restore-title" className="t-name">
          Gjenopprett fra fil
        </h2>
        <p className="hint">
          Velg en sikkerhetskopi du har lastet ned tidligere. Du ser hva som blir lagt til og
          erstattet før noe endres. Eldre filer med bare vin fungerer også.
        </p>
        {!plan && (
          <button
            type="button"
            className="btn btn-secondary btn-block"
            onClick={() => fileRef.current?.click()}
            disabled={busy !== null}
          >
            <Icon name="upload" small />
            {busy === "read" ? "Leser fila …" : "Velg fil"}
          </button>
        )}
        <input ref={fileRef} type="file" accept="application/json" hidden onChange={handleFile} />

        {plan && (
          <ImportPreview
            plan={plan}
            hasData={!isEmpty}
            busy={busy === "import"}
            onConfirm={confirmImport}
            onCancel={() => setPlan(null)}
          />
        )}

        <div aria-live="polite" role="status">
          {result?.error === "empty" && <p className="hint">{ERROR_TEXT.empty}</p>}
          {result?.error && result.error !== "empty" && !exportFailed && (
            <p className="error-text">{ERROR_TEXT[result.error] ?? ERROR_TEXT.import_failed}</p>
          )}
          {result && !result.error && (
            <p className={result.wines + result.records > 0 ? "success-text" : "hint"}>{summary()}</p>
          )}
        </div>
      </section>
    </>
  );
}

/** What an import will do, before anything is written (Q1-05). */
function ImportPreview({ plan, hasData, busy, onConfirm, onCancel }) {
  const { wines, records, coversKept } = plan.counts;
  const added = both(wines.added, records.added);
  const replaced = both(wines.updated, records.updated);
  return (
    <section className="panel" aria-label="Før import">
      <p>
        {added && (
          <>
            <strong>{added}</strong> legges til.{" "}
          </>
        )}
        {replaced && (
          <>
            <strong>{replaced}</strong> du har fra før, blir erstattet av versjonen i fila. Det
            gjelder også vurdering, notater og antall.
          </>
        )}
      </p>
      {coversKept > 0 && (
        <p className="hint">
          {plural(coversKept, "plate", "plater")} har omslag her, men ikke i fila. Omslagene beholdes.
        </p>
      )}
      {replaced && hasData && (
        <p className="hint">
          Før importen lastes en sikkerhetskopi av det du har nå ned, så du kan gå tilbake.
        </p>
      )}
      <div className="hstack">
        <button type="button" className="btn btn-primary grow" onClick={onConfirm} disabled={busy}>
          {busy ? "Importerer …" : "Importer"}
        </button>
        <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy}>
          Avbryt
        </button>
      </div>
    </section>
  );
}
