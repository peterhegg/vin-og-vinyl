/**
 * Shown at the top of a form when the entry being added already exists — same
 * barcode, Vinmonopolet product or Discogs release (ADR-7, point 5).
 */
export default function DuplicateNotice({ title, status, where, onOpen }) {
  return (
    <div className="note-block" role="status" style={{ whiteSpace: "normal" }}>
      Du har denne {where} fra før: <strong>{title}</strong>
      {status ? ` · ${status}` : ""}.
      {onOpen && (
        <>
          {" "}
          <button type="button" className="btn-link" style={{ padding: 0, minHeight: 0 }} onClick={onOpen}>
            Vis den
          </button>
        </>
      )}
    </div>
  );
}
