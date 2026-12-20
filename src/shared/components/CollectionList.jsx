import CollectionLoadState from "./CollectionLoadState.jsx";
import Icon from "./Icon.jsx";

/**
 * What sits under a collection's controls: the summary line, the notices, and
 * then the entries, the "nothing matches" state or the first-run state. Knows
 * no domain fields (ADR-5); the collection passes texts and the rendered rows.
 *
 * `text`: { summary, noMatch, emptyTitle, emptyBody, addLabel, emptyList? }.
 * `emptyList` replaces "nothing matches" when the part of the collection shown
 * is empty without any search or filter. `onStats`
 * opens the statistics of the collection, next to the summary line.
 */
export default function CollectionList({
  loading,
  error,
  total,
  shown,
  text,
  notices,
  onReset,
  onAdd,
  onImport,
  onStats,
  children,
}) {
  // The notices too: a new version may be what fixes a database that will not open (Q2-12).
  if (loading || error) {
    return (
      <>
        {error && notices}
        <CollectionLoadState loading={loading} error={error} />
      </>
    );
  }

  if (total === 0) {
    return (
      <>
        {notices}
        <div className="empty">
          <h2 className="t-title">{text.emptyTitle}</h2>
          <p className="soft">{text.emptyBody}</p>
          <div className="empty-actions">
            <button type="button" className="btn btn-primary btn-block" onClick={onAdd}>
              {text.addLabel}
            </button>
            <button type="button" className="btn btn-secondary btn-block" onClick={onImport}>
              Gjenopprett fra sikkerhetskopi
            </button>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="summary summary-row">
        <p role="status">{text.summary}</p>
        <button type="button" className="summary-link" onClick={onStats}>
          <Icon name="chart" small />
          Statistikk
        </button>
      </div>
      {notices}
      {shown === 0 && text.emptyList ? (
        <div className="empty">
          <p>{text.emptyList}</p>
          <div className="empty-actions">
            <button type="button" className="btn btn-secondary btn-block" onClick={onAdd}>
              {text.addLabel}
            </button>
          </div>
        </div>
      ) : shown === 0 ? (
        <div className="empty">
          <p>{text.noMatch}</p>
          <div className="empty-actions">
            <button type="button" className="btn btn-secondary btn-block" onClick={onReset}>
              Nullstill søk og filtre
            </button>
          </div>
        </div>
      ) : (
        children
      )}
    </>
  );
}
