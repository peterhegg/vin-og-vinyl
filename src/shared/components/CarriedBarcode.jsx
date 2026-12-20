import Icon from "./Icon.jsx";

/**
 * A scanned code the search could not place, kept while the user looks the
 * item up by name. Whatever they add next gets the code, so the next scan
 * finds it. "Fjern" drops it, so it cannot end up on the wrong item.
 */
export default function CarriedBarcode({ ean, item, onRemove }) {
  return (
    <section className="notice" aria-label="Skannet strekkode">
      <Icon name="barcode" />
      <div className="notice-body">
        <p>
          Strekkode <strong>{ean}</strong> lagres på {item} du legger til.
        </p>
      </div>
      <div className="notice-actions">
        <button type="button" className="btn-text" onClick={onRemove}>
          Fjern
        </button>
      </div>
    </section>
  );
}
