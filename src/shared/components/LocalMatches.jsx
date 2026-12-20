/**
 * "You already have this" — entries from the user's own collection that match a
 * scan or a search. Tapping one opens it. `items: [{ id, title, meta, tag }]`.
 */
export default function LocalMatches({ heading, items, onOpen }) {
  if (!items.length) return null;
  return (
    <section aria-label={heading}>
      <h2 className="group-head">{heading}</h2>
      <ul className="list">
        {items.map((it) => (
          <li key={it.id}>
            <button type="button" className="hit" onClick={() => onOpen(it.id)}>
              <span className="hit-text">
                <span className="t-name">{it.title}</span>
                {it.meta && <span className="t-meta soft">{it.meta}</span>}
              </span>
              {it.tag && <span className="badge">{it.tag}</span>}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
