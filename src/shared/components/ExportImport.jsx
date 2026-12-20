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

const ERROR_TEXT = {
  invalid_json:
    "Dette ser ikke ut som en sikkerhetskopi fra Vin og vinyl. Velg en fil du har lastet ned herfra.",
  not_a_backup:
    "Dette ser ikke ut som en sikkerhetskopi fra Vin og vinyl. Velg en fil du har lastet ned herfra.",
  future_version:
    "Sikkerhetskopien er laget av en nyere versjon av appen. Oppdater appen først. Ingenting ble endret.",
  empty: "Sikkerhetskopien er tom — ingenting å importere.",
  too_large:
    "Fila er for stor til å åpnes trygt. En sikkerhetskopi herfra er langt mindre — kontroller at du valgte riktig fil.",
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
 * before writing (Q1-05), and reports what happened.
 */
export default function ExportImport({ wines, records, onImported }) {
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

  return (
    <div className="stack">
      <div className="field">
        <label>Eksporter</label>
        <p className="hint" style={{ margin: 0 }}>
          Last ned hele samlingen — viner og plater med coverbilder — som én fil, til
          sikkerhetskopi eller flytting til en annen enhet.
        </p>
        {isEmpty ? (
          <p className="hint" style={{ margin: 0 }}>
            Ingenting å eksportere ennå. Legg til en vin eller plate først.
          </p>
        ) : (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={handleExport}
            disabled={busy !== null}
          >
            {busy === "export" ? "Lager sikkerhetskopi …" : (
              <>
                <span aria-hidden="true">↓</span> Last ned sikkerhetskopi
              </>
            )}
          </button>
        )}
      </div>

      <hr className="divider" />

      <div className="field">
        <label>Importer</label>
        <p className="hint" style={{ margin: 0 }}>
          Velg en sikkerhetskopi du har lastet ned tidligere. Du ser hva som blir lagt til og
          erstattet før noe endres. Eldre filer med bare vin fungerer også.
        </p>
        {!plan && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => fileRef.current?.click()}
            disabled={busy !== null}
          >
            {busy === "read" ? "Leser fila …" : (
              <>
                <span aria-hidden="true">↑</span> Velg fil
              </>
            )}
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
          {result?.error === "empty" && (
            <p style={{ color: "var(--text-soft)", fontSize: 14, fontWeight: 500 }}>
              {ERROR_TEXT.empty}
            </p>
          )}
          {result?.error && result.error !== "empty" && (
            <p className="error-text">{ERROR_TEXT[result.error] ?? ERROR_TEXT.import_failed}</p>
          )}
          {result && !result.error && (
            <p
              style={{
                color: result.wines + result.records > 0 ? "var(--success)" : "var(--text-soft)",
                fontSize: 14,
                fontWeight: 500,
              }}
            >
              {summary()}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/** What an import will do, before anything is written (Q1-05). */
function ImportPreview({ plan, hasData, busy, onConfirm, onCancel }) {
  const { wines, records, coversKept } = plan.counts;
  const added = both(wines.added, records.added);
  const replaced = both(wines.updated, records.updated);
  return (
    <section className="import-preview stack-sm" aria-label="Før import">
      <p>
        {added && (
          <>
            <strong>{added}</strong> legges til.{" "}
          </>
        )}
        {replaced && (
          <>
            <strong>{replaced}</strong> du har fra før, blir erstattet av versjonen i fila — også
            vurdering, notater og antall.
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
      <div className="row">
        <button type="button" className="btn btn-primary" style={{ flex: 2 }} onClick={onConfirm} disabled={busy}>
          {busy ? "Importerer …" : "Importer"}
        </button>
        <button type="button" className="btn btn-ghost" style={{ flex: 1 }} onClick={onCancel} disabled={busy}>
          Avbryt
        </button>
      </div>
    </section>
  );
}
