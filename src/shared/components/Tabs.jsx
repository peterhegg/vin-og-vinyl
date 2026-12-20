import { useRef } from "react";

/**
 * Tabs above a list: which part of the collection is shown. Knows no domain
 * fields (ADR-5): `options: [{ value, label, count }]`. One tab stop, arrow keys
 * move between the tabs and take the focus along. `panelId` is the element the
 * tabs switch.
 */
export default function Tabs({ options, value, onChange, ariaLabel, panelId }) {
  const listRef = useRef(null);
  const activeIndex = Math.max(0, options.findIndex((o) => o.value === value));

  const onKeyDown = (e) => {
    const dir = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const next = (activeIndex + dir + options.length) % options.length;
    onChange(options[next].value);
    listRef.current?.querySelectorAll('[role="tab"]')[next]?.focus();
  };

  return (
    <div ref={listRef} role="tablist" aria-label={ariaLabel} className="tabs" onKeyDown={onKeyDown}>
      {options.map((o, i) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={i === activeIndex}
          aria-controls={panelId}
          tabIndex={i === activeIndex ? 0 : -1}
          onClick={() => onChange(o.value)}
        >
          <span className="tab-label">
            {o.label} <span className="tab-count">{o.count}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
