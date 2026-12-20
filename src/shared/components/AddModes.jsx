import Icon from "./Icon.jsx";

/**
 * "Add by" switch on the add screen and in its scanner: barcode, search, or
 * straight to the form. Barcode and search are the two views of the add
 * screen; "Manuelt" is an action, so it never shows as selected.
 */
export default function AddModes({ mode, onBarcode, onSearch, onManual }) {
  const view = (id, label, onClick) => (
    <button type="button" aria-pressed={mode === id} onClick={onClick}>
      {mode === id && <Icon name="check" small />}
      {label}
    </button>
  );
  return (
    <div className="modes" role="group" aria-label="Legg til med">
      {view("barcode", "Strekkode", onBarcode)}
      {view("search", "Søk", onSearch)}
      <button type="button" onClick={onManual}>
        Manuelt
      </button>
    </div>
  );
}
