import { useRef } from "react";
import Icon from "./Icon.jsx";

/**
 * Generic segmented control. Knows no domain fields (ADR-5): it takes
 * `options: [{ value, label }]` and reports the picked value. The selected
 * option carries a fill and a check mark, never colour alone.
 *
 * Implements the radiogroup keyboard contract (WCAG 4.1.2): one tab stop,
 * arrow keys move between options and take the focus along. While `disabled`
 * the options stay focusable (aria-disabled), so a save that disables the group
 * does not drop the focus to the page (Q2-06).
 */
export default function SegmentedToggle({ options, value, onChange, ariaLabel = "Valg", disabled = false }) {
  const activeIndex = Math.max(0, options.findIndex((o) => o.value === value));
  const groupRef = useRef(null);

  const onKeyDown = (e) => {
    if (disabled) return;
    const dir =
      e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 :
      e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const next = (activeIndex + dir + options.length) % options.length;
    onChange(options[next].value);
    groupRef.current?.querySelectorAll('[role="radio"]')[next]?.focus();
  };

  return (
    <div ref={groupRef} role="radiogroup" aria-label={ariaLabel} className="seg" onKeyDown={onKeyDown}>
      {options.map((o, i) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          tabIndex={i === activeIndex ? 0 : -1}
          aria-disabled={disabled || undefined}
          onClick={() => !disabled && onChange(o.value)}
        >
          {value === o.value && <Icon name="check" small />}
          {o.label}
        </button>
      ))}
    </div>
  );
}
