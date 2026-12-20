import { formatAverage } from "../stats.js";
import { plural } from "../format.js";

/**
 * Columns for the ratings 1–10, each with its count on top. The list is read as
 * text: "Vurdering 8: 3". `rating` is what ratingSummary returns.
 */
export default function RatingChart({ rating, one, many }) {
  const { counts, rated, unrated, average } = rating;
  if (rated === 0) return null;
  const max = Math.max(...counts);

  return (
    <section className="chart">
      <h2 className="t-name">Mine vurderinger</h2>
      <ol className="columns">
        {counts.map((n, i) => (
          <li key={i}>
            <span className="sr-only">{`Vurdering ${i + 1}: ${plural(n, one, many)}`}</span>
            <span className="column-plot" aria-hidden="true">
              {n > 0 && <span className="column-count">{n}</span>}
              <span className="column-fill" style={{ height: `${(n / max) * 72}px` }} />
            </span>
            <span className="column-axis" aria-hidden="true">
              {i + 1}
            </span>
          </li>
        ))}
      </ol>
      <p className="chart-note">
        Snitt {formatAverage(average)} av 10 · {rated} vurdert
        {unrated > 0 ? ` · ${unrated} uten vurdering` : ""}
      </p>
    </section>
  );
}
