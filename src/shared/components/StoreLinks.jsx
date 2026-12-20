import { useState } from "react";
import { recordStoreLinks } from "../../evening/storeLinks.js";
import Icon from "./Icon.jsx";

/**
 * "Find in a shop": links to Platekompaniet and Big Dipper. It searches on the
 * barcode when the record has one and says so; "søk på navn" is the way out when
 * that gives nothing. Links only, nothing is fetched.
 */
export default function StoreLinks({ record, showNote = true }) {
  const [byName, setByName] = useState(false);
  const links = recordStoreLinks(record, { byName });
  const open = (label, href) => (
    <a className="btn btn-secondary" href={href} target="_blank" rel="noopener noreferrer">
      <Icon name="external" small />
      {label}
    </a>
  );
  return (
    <div>
      <div className="kv-store">
        {open("Platekompaniet", links.platekompaniet)}
        {open("Big Dipper", links.bigDipper)}
      </div>
      {showNote && (
        <p className="t-meta soft" style={{ marginTop: 8 }}>
          {links.byBarcode ? (
            <>
              Søker på strekkoden. Gir den ingen treff:{" "}
              <button type="button" className="link" onClick={() => setByName(true)}>
                søk på navn
              </button>
              .
            </>
          ) : (
            "Søker på artist og tittel."
          )}
        </p>
      )}
    </div>
  );
}
