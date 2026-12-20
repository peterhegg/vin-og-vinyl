import { useBackupStatus, usePersistenceState } from "../backupStatus.js";
import Icon from "./Icon.jsx";

const formatDate = (d) =>
  d.toLocaleDateString("nb-NO", { day: "numeric", month: "long", year: "numeric" });

const PERSISTENCE = {
  persisted: {
    lead: "Varig lagring er på.",
    rest: "Nettleseren sletter ikke samlingen selv om telefonen får lite plass.",
  },
  "best-effort": {
    lead: "Varig lagring er ikke innvilget ennå.",
    rest: "Nettleseren kan slette samlingen hvis telefonen får lite plass. Legg appen på hjemskjermen og ta sikkerhetskopi jevnlig.",
  },
};

/** Where the collection lives and how safe it is. Shown at the top of "Mer". */
export default function StorageStatus() {
  const persistence = usePersistenceState();
  const { lastExportAt, changedSinceExport } = useBackupStatus();
  const state = PERSISTENCE[persistence];
  const safe = persistence === "persisted";
  const stale = !lastExportAt || changedSinceExport;

  return (
    <div className="stack-md">
      {state && (
        <div className="status-line">
          <span className={safe ? "is-success" : "is-danger"}>
            <Icon name={safe ? "checkCircle" : "alert"} />
          </span>
          <p>
            <strong>{state.lead}</strong> {state.rest}
          </p>
        </div>
      )}
      {/* Q1-02: the app shares its origin with the owner's other apps on
          peterhegg.github.io, and Chrome clears site data per origin. */}
      <div className="status-line">
        <Icon name="phone" />
        <p>
          Samlingen ligger bare på denne telefonen. Ikke slett nettstedsdata for{" "}
          <strong>peterhegg.github.io</strong> i Chrome: det sletter også samlingen, sammen med de
          andre appene på den adressen.
        </p>
      </div>
      <div className="status-line">
        <Icon name={stale ? "alert" : "checkCircle"} />
        <p>
          {lastExportAt ? (
            <>
              <strong>Sist sikkerhetskopiert {formatDate(lastExportAt)}.</strong>
              {changedSinceExport ? " Du har gjort endringer siden." : ""}
            </>
          ) : (
            <strong>Ingen sikkerhetskopi tatt fra denne telefonen ennå.</strong>
          )}
        </p>
      </div>
    </div>
  );
}
