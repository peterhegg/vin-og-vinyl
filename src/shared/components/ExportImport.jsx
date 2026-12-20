import { useRef, useState } from "react";
import {
  exportBackup,
  prepareImportFile,
  applyImport,
  createBackupBlob,
  shareableFile,
  saveBlob,
  backupFilename,
  BackupError,
} from "../backup.js";
import ImportPreview, { both } from "./ImportPreview.jsx";
import Icon from "./Icon.jsx";

const ERROR_TEXT = {
  invalid_json:
    "Dette ser ikke ut som en fil fra Vin og vinyl. Velg en sikkerhetskopi eller en fil sendt fra appen.",
  not_a_backup:
    "Dette ser ikke ut som en fil fra Vin og vinyl. Velg en sikkerhetskopi eller en fil sendt fra appen.",
  future_version:
    "Fila er laget av en nyere versjon av appen. Oppdater appen først. Ingenting ble endret.",
  empty: "Fila er tom. Ingenting å hente inn.",
  too_large:
    "Fila er for stor til å åpnes trygt. En fil herfra er langt mindre. Kontroller at du valgte riktig fil.",
  export_failed: "Kunne ikke lage sikkerhetskopien. Prøv igjen.",
  import_failed: "Importen feilet. Ingenting ble endret.",
  safety_failed:
    "Klarte ikke å lagre en sikkerhetskopi av det du har nå, så ingenting ble endret. Prøv igjen.",
};

const SHARE_TEXT = {
  shared: "Fila er sendt. På den andre enheten: Mer → Hent fra fil → Slå sammen.",
  downloaded:
    "Denne nettleseren kan ikke dele filer, så fila ble lastet ned i stedet. Send den videre selv, for eksempel med e-post.",
  failed: "Kunne ikke dele fila. Prøv igjen, eller last ned sikkerhetskopien og send den selv.",
};

/** "3 viner lagt til. 1 plate slettet." from a merge plan's counts. */
function mergeSummary({ wine: w, record: r }) {
  const parts = [
    [both(w.added, r.added), "lagt til"],
    [both(w.updated, r.updated), "oppdatert"],
    [both(w.deleted, r.deleted), "slettet"],
  ]
    .filter(([what]) => what)
    .map(([what, verb]) => `${what} ${verb}.`);
  return parts.length ? `Slått sammen. ${parts.join(" ")}` : "Ingenting å endre. Samlingen stemte allerede med fila.";
}

function restoreSummary({ wine: w, record: r }) {
  const what = both(w.added + w.updated, r.added + r.updated);
  return what ? `Gjenopprettet ${what}.` : "Ingenting å endre. Samlingen stemte allerede med fila.";
}

/**
 * Backup, sending to another device, and reading a file back — one file format
 * for the whole app. The format itself — writing, v1/v2 reading, sanitising and
 * the single import transaction — lives in `shared/backup.js`; the merge rule in
 * `shared/merge.js`. This component picks the file, shows what each mode would
 * do and asks before writing (Q1-05), and reports what happened. `status` is
 * the storage summary shown above the download button.
 */
export default function ExportImport({ wines, records, onImported, status }) {
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(null); // "export" | "share" | "read" | "import" | null
  const [result, setResult] = useState(null); // { mode, counts } | { error: code }
  const [prepared, setPrepared] = useState(null); // from prepareImportFile, waiting for confirm
  const [mode, setMode] = useState("merge");
  const [share, setShare] = useState(null); // { status } | { status: "ready", file }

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

  // The share sheet needs a fresh tap. Building the file can outlast it on a
  // big shelf; then the file waits behind a second button ("Del fila").
  const sendFile = async (file, { retried = false } = {}) => {
    try {
      await navigator.share({ files: [file], title: "Vin og vinyl" });
      setShare({ status: "shared" });
    } catch (e) {
      if (e?.name === "AbortError") setShare(null);
      else if (e?.name === "NotAllowedError" && !retried) setShare({ status: "ready", file });
      else if (e?.name === "NotAllowedError") {
        saveBlob(file, file.name);
        setShare({ status: "downloaded" });
      } else setShare({ status: "failed" });
    }
  };

  const handleShare = async () => {
    setShare(null);
    setBusy("share");
    try {
      const blob = await createBackupBlob({ wines, records });
      const file = shareableFile(blob);
      if (file) await sendFile(file);
      else {
        saveBlob(blob, backupFilename(new Date(), "deling"));
        setShare({ status: "downloaded" });
      }
    } catch {
      setShare({ status: "failed" });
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
    setPrepared(null);
    setBusy("read");
    try {
      const next = await prepareImportFile(file);
      if (!next.incoming.wines.length && !next.incoming.records.length && !next.incoming.tombstones.length) {
        setResult({ error: "empty" });
      } else {
        setMode("merge");
        setPrepared(next);
      }
    } catch (err) {
      setResult({ error: err instanceof BackupError ? err.code : "import_failed" });
    } finally {
      setBusy(null);
    }
  };

  // Step 2, on confirm: if the import will replace or delete anything, save
  // what the phone holds right then, and only then write. No safety copy, no
  // import. Decided on the plan that is written, not the preview's.
  const confirmImport = async () => {
    setBusy("import");
    let safetyFailed = false;
    const saveSafetyCopy = async (current) => {
      try {
        saveBlob(await createBackupBlob(current), backupFilename(new Date(), "for-import"));
      } catch (e) {
        safetyFailed = true;
        throw e;
      }
    };
    try {
      const done = await applyImport(prepared.incoming, mode, { beforeReplace: saveSafetyCopy });
      setResult({ mode, counts: done.counts });
      setPrepared(null);
      await onImported?.();
    } catch (err) {
      if (safetyFailed) setResult({ error: "safety_failed" });
      else setResult({ error: err instanceof BackupError ? err.code : "import_failed" });
    } finally {
      setBusy(null);
    }
  };

  const exportFailed = result?.error === "export_failed";
  const done = result && !result.error;
  const doneText = done && (result.mode === "merge" ? mergeSummary : restoreSummary)(result.counts);
  const doneChanged =
    done && ["wine", "record"].some((c) => result.counts[c].added + result.counts[c].updated + result.counts[c].deleted > 0);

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
            <p className="hint">Én fil med hele samlingen: viner og plater med omslagsbilder.</p>
          </>
        )}
        {exportFailed && (
          <p className="error-text" role="alert">
            {ERROR_TEXT.export_failed}
          </p>
        )}
      </section>

      {!isEmpty && (
        <section className="sec sec-divided stack-md" aria-labelledby="send-title">
          <h2 id="send-title" className="t-name">
            Send til annen enhet
          </h2>
          <p className="hint">
            Lager en fil med hele samlingen og åpner delingsmenyen, så du kan sende den med for
            eksempel Quick Share, e-post eller Google Disk. På den andre enheten velger du Hent fra fil
            og Slå sammen.
          </p>
          {share?.status === "ready" ? (
            <button
              type="button"
              className="btn btn-primary btn-block"
              onClick={() => sendFile(share.file, { retried: true })}
            >
              <Icon name="share" small />
              Del fila
            </button>
          ) : (
            <button type="button" className="btn btn-secondary btn-block" onClick={handleShare} disabled={busy !== null}>
              <Icon name="share" small />
              {busy === "share" ? "Lager fila …" : "Del samlingen"}
            </button>
          )}
          <div aria-live="polite" role="status">
            {share?.status === "ready" && <p className="hint">Fila er klar. Trykk på Del fila for å velge mottaker.</p>}
            {share?.status === "shared" && <p className="success-text">{SHARE_TEXT.shared}</p>}
            {share?.status === "downloaded" && <p className="hint">{SHARE_TEXT.downloaded}</p>}
            {share?.status === "failed" && <p className="error-text">{SHARE_TEXT.failed}</p>}
          </div>
        </section>
      )}

      <section className="sec sec-divided stack-md" aria-labelledby="restore-title">
        <h2 id="restore-title" className="t-name">
          Hent fra fil
        </h2>
        <p className="hint">
          Velg en sikkerhetskopi eller en fil sendt fra en annen enhet. Du ser hva som blir lagt til,
          endret og slettet før noe skjer. Eldre filer med bare vin fungerer også.
        </p>
        {!prepared && (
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
        {/* .txt too: Chrome on Android can only share the file as plain text. */}
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json,text/plain,.txt"
          hidden
          onChange={handleFile}
        />

        {prepared && (
          <ImportPreview
            prepared={prepared}
            mode={mode}
            onMode={setMode}
            hasData={!isEmpty}
            busy={busy === "import"}
            onConfirm={confirmImport}
            onCancel={() => setPrepared(null)}
          />
        )}

        <div aria-live="polite" role="status">
          {result?.error === "empty" && <p className="hint">{ERROR_TEXT.empty}</p>}
          {result?.error && result.error !== "empty" && !exportFailed && (
            <p className="error-text">{ERROR_TEXT[result.error] ?? ERROR_TEXT.import_failed}</p>
          )}
          {done && <p className={doneChanged ? "success-text" : "hint"}>{doneText}</p>}
        </div>
      </section>
    </>
  );
}
