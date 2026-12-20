import Icon from "./Icon.jsx";

/**
 * Shown at the top of a form when the entry being added already exists — same
 * barcode, Vinmonopolet product or Discogs release (ADR-7, point 5).
 */
export default function DuplicateNotice({ title, status, where, onOpen }) {
  return (
    <section className={`notice notice-inline${onOpen ? "" : " notice-plain"}`} role="status" aria-label="Finnes fra før">
      <Icon name="alert" />
      <p className="notice-body">
        <span>
          Du har denne {where} fra før: <strong>{title}</strong>
          {status ? ` · ${status}` : ""}.
        </span>
      </p>
      {onOpen && (
        <div className="notice-actions">
          <button type="button" className="btn-text" onClick={onOpen}>
            Vis den
          </button>
        </div>
      )}
    </section>
  );
}
