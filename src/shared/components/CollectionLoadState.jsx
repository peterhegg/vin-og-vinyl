/**
 * Stands in for the list while IndexedDB is opening, or when it could not be
 * opened. Without it a failed open looked like an empty collection, which could
 * send the user off to re-import or give up on data that is still there (K-07).
 */
export default function CollectionLoadState({ loading, error }) {
  if (error) {
    return (
      <div className="empty" role="alert">
        <h2 className="t-title">Fikk ikke åpnet samlingen</h2>
        <p className="soft">
          Dataene er trolig fortsatt der. Lukk andre faner med appen og last inn på nytt.
        </p>
        <div className="empty-actions">
          <button type="button" className="btn btn-secondary btn-block" onClick={() => window.location.reload()}>
            Last inn på nytt
          </button>
        </div>
      </div>
    );
  }
  if (loading) {
    // Nothing to read yet; announce it without flashing an empty state.
    return (
      <p className="sr-only" role="status">
        Henter samlingen…
      </p>
    );
  }
  return null;
}
