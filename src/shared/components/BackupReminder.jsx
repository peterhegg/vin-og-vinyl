import { useState } from "react";
import { exportBackup } from "../backup.js";
import Icon from "./Icon.jsx";
import {
  useBackupStatus,
  shouldRemindBackup,
  daysSinceExport,
  snoozeBackupReminder,
} from "../backupStatus.js";

/**
 * Nudge shown on the collection list when the only copy of the collection is
 * this phone, or the last backup is stale. One tap downloads a fresh backup
 * right here; "Senere" hides it for a week.
 */
export default function BackupReminder({ wines, records }) {
  const status = useBackupStatus();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!shouldRemindBackup(status, wines.length + records.length)) return null;

  const days = daysSinceExport(status);
  const text =
    days == null
      ? "Samlingen finnes bare på denne telefonen. Last ned en sikkerhetskopi, så har du den om telefonen blir borte eller nettleserdata slettes."
      : `Det er ${days} dager siden siste sikkerhetskopi, og du har gjort endringer siden. Last ned en ny, så er de med.`;

  const backup = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await exportBackup({ wines, records }); // resets the reminder
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="notice" aria-label="Sikkerhetskopi">
      <Icon name="phone" />
      <div className="notice-body">
        <p>{text}</p>
        {failed && (
          <p className="error-text" role="alert">
            Kunne ikke lage sikkerhetskopien. Prøv igjen, eller gå til Mer.
          </p>
        )}
      </div>
      <div className="notice-actions">
        <button type="button" className="btn-text" onClick={backup} disabled={busy}>
          {busy ? "Lager sikkerhetskopi …" : "Last ned sikkerhetskopi"}
        </button>
        <button type="button" className="btn-text soft" onClick={() => snoozeBackupReminder()} disabled={busy}>
          Senere
        </button>
      </div>
    </section>
  );
}
