import IconButton from "./IconButton.jsx";

/** Whole-number stepper with 48 px minus and plus. `label` names the group. */
export default function Stepper({ label, value, onChange, min = 0, max = 9999 }) {
  const set = (n) => onChange(Math.min(max, Math.max(min, n)));
  return (
    <div className="stepper" role="group" aria-label={label}>
      <IconButton icon="minus" label="Én færre" disabled={value <= min} onClick={() => set(value - 1)} />
      <span className="stepper-value" aria-live="polite">
        {value}
      </span>
      <IconButton icon="plus" label="Én til" disabled={value >= max} onClick={() => set(value + 1)} />
    </div>
  );
}
