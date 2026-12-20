import IconButton from "./IconButton.jsx";

/**
 * Rating control: the number, minus and plus (48 px targets), and a slider.
 * The slider runs 0–max, where 0 means "no rating" — so clearing a rating is a
 * visible position, not a hidden second tap. Emits a number 1–max, or null.
 * Knows no domain fields (ADR-5).
 */
export default function RatingInput({ value, onChange, label = "Vurdering", max = 10 }) {
  const current = value ?? 0;
  const set = (n) => onChange(n <= 0 ? null : Math.min(max, n));
  const spoken = value != null ? `${value} av ${max}` : "Ingen vurdering";

  return (
    <div className="stack-xs" role="group" aria-label={label}>
      <div className="rate">
        <div className="rate-value" aria-hidden="true">
          <span className="t-num">{value ?? "–"}</span>
          <span className="t-meta soft">{value != null ? `av ${max}` : "Ingen vurdering"}</span>
        </div>
        <IconButton
          icon="minus"
          label="Ett poeng ned"
          outlined
          disabled={current <= 0}
          onClick={() => set(current - 1)}
        />
        <IconButton
          icon="plus"
          label="Ett poeng opp"
          outlined
          disabled={current >= max}
          onClick={() => set(current + 1)}
        />
      </div>
      <input
        type="range"
        className="rate-range"
        min="0"
        max={max}
        step="1"
        value={current}
        onChange={(e) => set(Number(e.target.value))}
        aria-label={label}
        aria-valuetext={spoken}
        style={{ "--pct": `${(current / max) * 100}%` }}
      />
      <div className="rate-scale t-small soft" aria-hidden="true">
        <span>Ingen</span>
        <span>{max}</span>
      </div>
    </div>
  );
}
