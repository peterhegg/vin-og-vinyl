/**
 * Cancel / save row shared by the wine and record forms, with the messages that
 * belong next to the save button: a failed save, fields to fix, and the second
 * tap needed to save a duplicate.
 */
export default function FormFooter({ saving, saveError, hasErrors, confirmDuplicate, onCancel }) {
  return (
    <div className="stack-sm" style={{ marginTop: 8 }}>
      {saveError && (
        <p className="error-text" role="alert" style={{ margin: 0 }}>
          {saveError}
        </p>
      )}
      {hasErrors && (
        <p className="error-text" role="alert" style={{ margin: 0 }}>
          Rett feltene som er merket før du lagrer.
        </p>
      )}
      {confirmDuplicate && (
        <p className="hint" role="alert" style={{ margin: 0 }}>
          Du har denne fra før. Trykk «Lagre en til» hvis du vil ha begge.
        </p>
      )}
      <div className="row">
        <button type="button" className="btn btn-ghost" style={{ flex: 1 }} onClick={onCancel} disabled={saving}>
          Avbryt
        </button>
        <button
          type="submit"
          className="btn btn-primary"
          style={{ flex: 2 }}
          disabled={saving}
          aria-busy={saving || undefined}
        >
          {saving ? "Lagrer…" : confirmDuplicate ? "Lagre en til" : "Lagre"}
        </button>
      </div>
    </div>
  );
}
