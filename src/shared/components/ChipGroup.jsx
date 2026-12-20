import Chip from "./Chip.jsx";

/**
 * A titled group of filter chips in the filter sheet. One value at a time:
 * tapping the selected chip clears it. `options: [{ value, label }]`.
 */
export default function ChipGroup({ title, options, value, onChange, children }) {
  return (
    <div className="group" role="group" aria-label={title}>
      <h3 className="t-small soft">{title}</h3>
      <div className="chip-wrap">
        {options.map((o) => (
          <Chip
            key={o.value}
            pressed={value === o.value}
            onClick={() => onChange(value === o.value ? undefined : o.value)}
          >
            {o.label}
          </Chip>
        ))}
        {children}
      </div>
    </div>
  );
}
