import { useBackupStatus, usePersistenceState } from "../backupStatus.js";

const formatDate = (d) =>
  d.toLocaleDateString("nb-NO", { day: "numeric", month: "long", year: "numeric" });

const PERSISTENCE_TEXT = {
  persisted: "Varig lagring er på. Nettleseren sletter ikke samlingen selv om telefonen får lite plass.",
  "best-effort":
    "Varig lagring er ikke innvilget ennå. Nettleseren kan slette samlingen hvis telefonen får lite plass. Legg appen på hjemskjermen og ta sikkerhetskopi jevnlig.",
};

/** Where the collection lives and how safe it is. Shown at the top of Settings. */
export default function StorageStatus() {
  const persistence = usePersistenceState();
  const { lastExportAt, changedSinceExport } = useBackupStatus();

  return (
    <div className="field">
      <label>Lagring på denne telefonen</label>
      {PERSISTENCE_TEXT[persistence] && (
        <p className={persistence === "persisted" ? "hint" : "error-text"} style={{ margin: 0 }}>
          {PERSISTENCE_TEXT[persistence]}
        </p>
      )}
      <p className="hint" style={{ margin: 0 }}>
        {lastExportAt
          ? `Sist sikkerhetskopiert ${formatDate(lastExportAt)}${changedSinceExport ? " — du har gjort endringer siden." : "."}`
          : "Ingen sikkerhetskopi tatt fra denne telefonen ennå."}
      </p>
    </div>
  );
}
