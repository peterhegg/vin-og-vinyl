import Icon from "./Icon.jsx";

/** A full-width row that opens an outside page in a new tab. */
export default function ExternalLink({ href, children }) {
  return (
    <a className="menu-row" href={href} target="_blank" rel="noopener noreferrer">
      <span className="menu-text">
        {children}
        <span className="sr-only"> (åpnes i ny fane)</span>
      </span>
      <Icon name="external" />
    </a>
  );
}
