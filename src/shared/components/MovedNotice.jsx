import { useState } from "react";
import { exportBackup } from "../backup.js";
import { MOVED_TO, displayHost } from "../appAddress.js";
import Icon from "./Icon.jsx";

/**
 * Shown on the old address once the app has its own (Q1-02, task U). A browser
 * keeps storage per address, so the collection has to be carried across in a
 * backup file. Nothing here deletes or hides anything: the old address works as
 * before until the owner has moved.
 */
export default function MovedNotice({ wines, records }) {
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState(null); // null | "saved" | "failed"

  if (!MOVED_TO) return null;
  const host = displayHost(MOVED_TO);
  const hasData = wines.length + records.length > 0;

  const backup = async () => {
    setBusy(true);
    setState(null);
    try {
      await exportBackup();
      setState("saved");
    } catch {
      setState("failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="notice notice-moved" aria-labelledby="moved-title">
      <Icon name="alert" />
      <div className="notice-body">
        <p id="moved-title">
          <strong>Appen har flyttet til {host}.</strong> Den nye adressen har egen lagring, så samlingen
          må tas med:
        </p>
        <ol className="moved-steps">
          {hasData && <li>Last ned sikkerhetskopi her.</li>}
          <li>Åpne den nye adressen og legg appen på hjemskjermen.</li>
          {hasData && <li>Der: Mer → Hent fra fil → velg fila du lastet ned.</li>}
        </ol>
        <p>
          På den nye adressen må du også koble til telefonen på nytt (Mer → Tilkobling) og legge inn
          Discogs-tokenet igjen. De er aldri med i sikkerhetskopien. Denne adressen virker som før til du er ferdig.
        </p>
        <div aria-live="polite">
          {state === "saved" && (
            <p className="success-text">Sikkerhetskopien er lastet ned. Åpne den nye adressen.</p>
          )}
          {state === "failed" && (
            <p className="error-text" role="alert">
              Kunne ikke lage sikkerhetskopien. Prøv igjen, eller gå til Mer.
            </p>
          )}
        </div>
      </div>
      <div className="notice-actions">
        {hasData && (
          <button type="button" className="btn-text" onClick={backup} disabled={busy}>
            {busy ? "Lager sikkerhetskopi …" : "Last ned sikkerhetskopi"}
          </button>
        )}
        <a className="btn-text" href={MOVED_TO} target="_blank" rel="noopener">
          Åpne {host}
        </a>
      </div>
    </section>
  );
}
