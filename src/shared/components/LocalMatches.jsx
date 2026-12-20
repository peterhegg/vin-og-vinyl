/**
 * "You already have this" — entries from the user's own collection that match a
 * scan or a search. Tapping one opens it. `items: [{ id, title, meta, tag }]`.
 */
export default function LocalMatches({ heading, items, onOpen }) {
  if (!items.length) return null;
  return (
    <section className="stack-sm" aria-label={heading}>
      <p className="hint" style={{ margin: 0 }}>
        <strong style={{ color: "var(--text)" }}>{heading}</strong>
      </p>
      <ul className="plain-list">
        {items.map((it) => (
          <li key={it.id}>
            <button type="button" className="result-item" onClick={() => onOpen(it.id)}>
              <span className="card-title-row">
                <span className="item-name result-title">{it.title}</span>
                {it.tag && <span className="tag">{it.tag}</span>}
              </span>
              {it.meta && <span className="result-meta">{it.meta}</span>}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
