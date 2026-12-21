import { useState } from "react";
import { SORT } from "../useRecordDB.js";
import { RECORD_STATUS, RECORD_STATUS_LABEL, GOLDMINE, GOLDMINE_LABEL } from "../recordSchema.js";
import { FACETS, facetOptions, decadeLabel } from "../recordFacets.js";
import ChipGroup from "../../shared/components/ChipGroup.jsx";
import { foldText } from "../../shared/localMatch.js";

export const RECORD_SORT_OPTIONS = [
  { value: SORT.NEWEST, label: "Sist lagt til" },
  { value: SORT.ARTIST_ASC, label: "Artist A–Å" },
  { value: SORT.TITLE_ASC, label: "Tittel A–Å" },
  { value: SORT.YEAR_DESC, label: "Nyeste år først", short: "Nyeste år" },
  { value: SORT.YEAR_ASC, label: "Eldste år først", short: "Eldste år" },
  { value: SORT.RATING_DESC, label: "Høyest vurdert" },
];

// Media condition is last in the dropdown, after every facet.
const CONDITION = "condition";
const CONDITION_LABEL = "Platetilstand";

// Lists longer than this get a search box of their own.
const SEARCH_FROM = 12;

/**
 * The filters in use, as removable chips for the list's control row. The wish
 * list is left out: it has its own toggle in that row.
 */
export function appliedRecordFilters(filters, set) {
  const out = [];
  if (filters.status === RECORD_STATUS.OWNED) {
    out.push({ key: "status", label: RECORD_STATUS_LABEL[RECORD_STATUS.OWNED], clear: () => set({ status: undefined }) });
  }
  for (const { key, label } of FACETS) {
    const picked = filters[key];
    if (!picked || picked.length === 0) continue;
    const what = picked.length === 1 ? (key === "decades" ? decadeLabel(picked[0]) : picked[0]) : `${picked.length} valgt`;
    out.push({ key, label: `${label}: ${what}`, clear: () => set({ [key]: undefined }) });
  }
  if (filters.condition) {
    out.push({ key: "condition", label: `Minst ${filters.condition}`, clear: () => set({ condition: undefined }) });
  }
  return out;
}

/** Body of the filter sheet for records. Vinyl fields; the sheet is shared (ADR-5). */
export default function RecordFilters({ filters, set, records }) {
  const firstPicked = FACETS.find((f) => filters[f.key]?.length)?.key ?? (filters.condition ? CONDITION : null);
  const [dim, setDim] = useState(firstPicked ?? FACETS[0].key);
  const [find, setFind] = useState("");

  const facet = FACETS.find((f) => f.key === dim);
  const options = facet ? facetOptions(records, filters, dim) : [];
  const picked = facet ? filters[dim] || [] : [];
  const shown = find ? options.filter((o) => foldText(o.label).includes(foldText(find))) : options;

  const choose = (key) => {
    setDim(key);
    setFind("");
  };
  const toggle = (value) => {
    const next = picked.includes(value) ? picked.filter((v) => v !== value) : [...picked, value];
    set({ [dim]: next.length ? next : undefined });
  };
  const suffix = (key) => (filters[key]?.length ? ` (${filters[key].length})` : "");

  return (
    <>
      <ChipGroup
        title="Status"
        value={filters.status}
        onChange={(status) => set({ status })}
        options={[
          { value: RECORD_STATUS.OWNED, label: RECORD_STATUS_LABEL[RECORD_STATUS.OWNED] },
          { value: RECORD_STATUS.WISH, label: RECORD_STATUS_LABEL[RECORD_STATUS.WISH] },
        ]}
      />

      <div className="field">
        <label htmlFor="filter-by">Filtrer på</label>
        <select id="filter-by" value={dim} onChange={(e) => choose(e.target.value)}>
          {FACETS.map((f) => (
            <option key={f.key} value={f.key}>
              {f.label}
              {suffix(f.key)}
            </option>
          ))}
          <option value={CONDITION}>
            {CONDITION_LABEL}
            {filters.condition ? ` (${filters.condition})` : ""}
          </option>
        </select>
      </div>

      {dim === CONDITION && (
        <div className="field">
          <label htmlFor="filter-condition">Platetilstand, minst</label>
          <select
            id="filter-condition"
            value={filters.condition || ""}
            onChange={(e) => set({ condition: e.target.value || undefined })}
          >
            <option value="">Alle</option>
            {GOLDMINE.map((g) => (
              <option key={g} value={g}>
                {GOLDMINE_LABEL[g]}
              </option>
            ))}
          </select>
        </div>
      )}

      {facet && (
        <fieldset className="facet">
          <legend className="sr-only">{facet.label}</legend>
          {options.length > SEARCH_FROM && (
            <div className="field">
              <label htmlFor="facet-find">Søk i {facet.label.toLowerCase()}</label>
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
            <p className="hint">Ingen {facet.label.toLowerCase()} å velge blant med disse filtrene.</p>
          ) : shown.length === 0 ? (
            <p className="hint">Ingen treff.</p>
          ) : (
            <ul className="facet-list">
              {shown.map((o) => (
                <li key={String(o.value)}>
                  <label className="check-row">
                    <input type="checkbox" checked={picked.includes(o.value)} onChange={() => toggle(o.value)} />
                    <span className="facet-name">{o.label}</span>
                    <span className="facet-count soft" aria-label={`${o.count} plater`}>
                      {o.count}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </fieldset>
      )}
    </>
  );
}
