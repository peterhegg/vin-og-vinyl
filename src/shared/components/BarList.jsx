import { useState } from "react";

const TOP = 6;

/**
 * One distribution: a label and its count, with a bar scaled to the largest
 * row. Long lists are cut after six with a button for the rest. The numbers are
 * written out, so the bars carry nothing on their own (WCAG 1.4.1).
 *
 * `rows`: [{ label, count, dot? }]. `missing` is how many items have no value.
 */
export default function BarList({ title, rows, missing = 0, note }) {
  const [all, setAll] = useState(false);
  if (rows.length === 0) return null;
  const max = Math.max(...rows.map((r) => r.count));
  // Cutting off a single row would save nothing: the button takes its place.
  const cut = !all && rows.length > TOP + 1;
  const shown = cut ? rows.slice(0, TOP) : rows;
  const foot = [note, missing > 0 ? `${missing} ikke oppgitt` : null].filter(Boolean).join(" · ");

  return (
    <section className="chart">
      <h2 className="t-name">{title}</h2>
      <ul className="bars">
        {shown.map((r) => (
          <li key={r.label}>
            <span className="bar-head">
              <span className="bar-label">
                {r.dot && <span className={`dot dot-${r.dot}`} />}
                {r.label}
              </span>
              <span className="bar-count">{r.count}</span>
            </span>
            <span className="bar-track" aria-hidden="true">
              <span className="bar-fill" style={{ width: `${(r.count / max) * 100}%` }} />
            </span>
          </li>
        ))}
      </ul>
      {rows.length > TOP + 1 && (
        <button type="button" className="btn-text" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? "Vis færre" : `Vis alle ${rows.length}`}
        </button>
      )}
      {foot && <p className="chart-note">{foot}</p>}
    </section>
  );
}
