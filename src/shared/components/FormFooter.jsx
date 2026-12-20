/**
 * The form's action bar, pinned to the bottom of the screen so "Lagre" is
 * always in reach. Carries the messages that belong next to the save button:
 * a failed save, fields to fix, and the second tap needed to save a duplicate.
 * Cancelling lives in the top bar.
 */
export default function FormFooter({ saving, saveError, hasErrors, confirmDuplicate }) {
  return (
    <div className="actionbar">
      {saveError && (
        <p className="error-text" role="alert">
          {saveError}
        </p>
      )}
      {hasErrors && (
        <p className="error-text" role="alert">
          Rett feltene som er merket før du lagrer.
        </p>
      )}
      {confirmDuplicate && (
        <p className="hint" role="alert">
          Du har denne fra før. Trykk «Lagre en til» hvis du vil ha begge.
        </p>
      )}
      <button type="submit" className="btn btn-primary btn-block" disabled={saving} aria-busy={saving || undefined}>
        {saving ? "Lagrer…" : confirmDuplicate ? "Lagre en til" : "Lagre"}
      </button>
    </div>
  );
}
