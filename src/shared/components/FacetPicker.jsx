import { useState } from "react";
import { foldText } from "../localMatch.js";

// Lists longer than this get a search box of their own.
const SEARCH_FROM = 12;

/**
 * One filter's values as a checkbox list with a count per value, for the filter
 * sheet. Knows no domain fields (ADR-5): the caller gives the options
 * (`[{ value, label, count }]`, see shared/facets.js) and what is picked.
 * Give it a `key` that changes with the filter so the search box starts empty.
 *
 * - `label`: the filter's name, e.g. "Land"
 * - `unit`: what the counts count, for screen readers, e.g. "viner"
 */
export default function FacetPicker({ label, options, picked, onToggle, unit }) {
  const [find, setFind] = useState("");
  const shown = find ? options.filter((o) => foldText(o.label).includes(foldText(find))) : options;

  return (
    <fieldset className="facet">
      <legend className="sr-only">{label}</legend>
      {options.length > SEARCH_FROM && (
        <div className="field">
          <label htmlFor="facet-find">Søk i {label.toLowerCase()}</label>
          <input
            id="facet-find"
            type="search"
            value={find}
            autoComplete="off"
            onChange={(e) => setFind(e.target.value)}
          />
        </div>
      )}
      {options.length === 0 ? (
        <p className="hint">Ingen {label.toLowerCase()} å velge blant med disse filtrene.</p>
      ) : shown.length === 0 ? (
        <p className="hint">Ingen treff.</p>
      ) : (
        <ul className="facet-list">
          {shown.map((o) => (
            <li key={String(o.value)}>
              <label className="check-row">
                <input type="checkbox" checked={picked.includes(o.value)} onChange={() => onToggle(o.value)} />
                <span className="facet-name">{o.label}</span>
                <span className="facet-count soft" aria-label={`${o.count} ${unit}`}>
                  {o.count}
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}
