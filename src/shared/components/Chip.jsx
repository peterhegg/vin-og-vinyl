import Icon from "./Icon.jsx";

/**
 * Filter chip. As a toggle it takes `pressed` and shows a check mark when on;
 * with `icon` it is an action that opens something. `onRemove` turns it into
 * an applied filter that a tap removes.
 */
export default function Chip({ pressed, icon, removable = false, className, children, ...rest }) {
  const on = pressed === true || removable;
  const cls = ["chip", removable && "is-on", className].filter(Boolean).join(" ");
  return (
    <button type="button" className={cls} aria-pressed={removable ? undefined : pressed} {...rest}>
      {icon ? <Icon name={icon} small /> : on && !removable ? <Icon name="check" small /> : null}
      {children}
      {removable && <Icon name="close" small />}
    </button>
  );
}
