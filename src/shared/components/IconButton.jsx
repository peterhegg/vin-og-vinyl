import Icon from "./Icon.jsx";

/** A 48 × 48 button that shows only an icon. `label` is its accessible name. */
export default function IconButton({ icon, label, outlined = false, className, ...rest }) {
  const cls = ["iconbtn", outlined && "iconbtn-outlined", className].filter(Boolean).join(" ");
  return (
    <button type="button" className={cls} aria-label={label} {...rest}>
      <Icon name={icon} />
    </button>
  );
}
