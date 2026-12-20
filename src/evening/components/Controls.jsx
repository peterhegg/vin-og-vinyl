import Icon from "../../shared/components/Icon.jsx";
import IconButton from "../../shared/components/IconButton.jsx";

/** A large stepper: minus, the number with its unit, plus. */
export function BigStepper({ label, value, unit, onChange, min = 0, max = 99, step = 1, display }) {
  const set = (n) => onChange(Math.min(max, Math.max(min, Math.round(n * 2) / 2)));
  return (
    <div className="kv-big" role="group" aria-label={label}>
      <IconButton icon="minus" label="Færre" disabled={value <= min} onClick={() => set(value - step)} />
      <span className="kv-big-value" aria-live="polite">
        <span className="t-num">{display ?? value}</span>
        <span className="t-body soft">{unit}</span>
      </span>
      <IconButton icon="plus" label="Flere" disabled={value >= max} onClick={() => set(value + step)} />
    </div>
  );
}

/** One large radio row. */
export function OptionRow({ icons, title, sub, checked, onSelect, disabled = false, short = false }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      disabled={disabled}
      className={`kv-opt${short ? " is-short" : ""}`}
      onClick={onSelect}
    >
      <span className="kv-radio" aria-hidden="true" />
      <span className="kv-opt-text">
        <span className="t-name">{title}</span>
        {sub && <span className="t-meta soft">{sub}</span>}
      </span>
      {icons ? (
        <span className="kv-opt-icons">
          {icons.map((i) => (
            <Icon key={i} name={i} />
          ))}
        </span>
      ) : (
        <span />
      )}
    </button>
  );
}

/** A checkbox row with a second line. */
export function CheckRow({ title, sub, checked, onChange, disabled = false }) {
  return (
    <button type="button" role="checkbox" aria-checked={checked} disabled={disabled} className="kv-checkrow" onClick={() => onChange(!checked)}>
      <span className={`kv-box${checked ? " is-on" : ""}`} aria-hidden="true">
        {checked && <Icon name="check" />}
      </span>
      <span className="kv-checktext">
        <span className="t-body">{title}</span>
        {sub && <span className="t-meta soft">{sub}</span>}
      </span>
    </button>
  );
}

/** A switch row. */
export function SwitchRow({ title, sub, on, onChange }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="kv-toggle" onClick={() => onChange(!on)}>
      <span className="kv-stack">
        <span className="t-body">{title}</span>
        {sub && <span className="t-meta soft">{sub}</span>}
      </span>
      <span className={`kv-sw${on ? "" : " is-off"}`} aria-hidden="true" />
    </button>
  );
}
