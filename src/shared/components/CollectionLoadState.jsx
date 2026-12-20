/**
 * Stands in for the list while IndexedDB is opening, or when it could not be
 * opened. Without it a failed open looked like an empty collection, which could
 * send the user off to re-import or give up on data that is still there (K-07).
 */
export default function CollectionLoadState({ loading, error }) {
  if (error) {
    return (
      <div className="empty-state" role="alert">
        <p>
          Fikk ikke åpnet samlingen. Dataene er trolig fortsatt der — lukk andre faner med appen og
          last inn på nytt.
        </p>
        <button type="button" className="btn btn-ghost" onClick={() => window.location.reload()}>
          Last inn på nytt
        </button>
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
