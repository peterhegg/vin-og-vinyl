import { useState } from "react";
import { SORT } from "../useWineDB.js";
import { WINE_FACETS, wineFacetOptions, vintageLabel, decadeLabel, SCORE_STEPS, PRICE_STEPS } from "../wineFacets.js";
import { formatKr } from "../../shared/format.js";
import Chip from "../../shared/components/Chip.jsx";
import ChipGroup from "../../shared/components/ChipGroup.jsx";
import FacetPicker from "../../shared/components/FacetPicker.jsx";

export const WINE_SORT_OPTIONS = [
  { value: SORT.NEWEST, label: "Sist lagt til" },
  { value: SORT.SCORE_DESC, label: "Høyest vurdert" },
  { value: SORT.PRICE_ASC, label: "Lavest pris" },
  { value: SORT.NAME_ASC, label: "Navn A–Å" },
];

// The thresholds are last in the dropdown, after every facet: a limit, not a set of values.
const SCORE = "minScore";
const PRICE = "maxPrice";
const THRESHOLD_LABEL = { [SCORE]: "Vurdering", [PRICE]: "Pris" };

/**
 * The filters in use, as removable chips for the list's control row. The list
 * itself is picked with the tabs, not here.
 */
export function appliedWineFilters(filters, set) {
  const out = [];
  if (filters.wantAgain) {
    out.push({ key: "wantAgain", label: "Vil ha igjen", clear: () => set({ wantAgain: undefined }) });
  }
  for (const { key, label } of WINE_FACETS) {
    const picked = filters[key];
    if (!picked || picked.length === 0) continue;
    const shownValue = (v) => (key === "vintages" ? vintageLabel(v) : key === "decades" ? decadeLabel(v) : v);
    const what = picked.length === 1 ? shownValue(picked[0]) : `${picked.length} valgt`;
    out.push({ key, label: `${label}: ${what}`, clear: () => set({ [key]: undefined }) });
  }
  if (filters.minScore != null) {
    out.push({ key: SCORE, label: `Vurdering minst ${filters.minScore}`, clear: () => set({ minScore: undefined }) });
  }
  if (filters.maxPrice != null) {
    out.push({ key: PRICE, label: `Pris opptil ${formatKr(filters.maxPrice)}`, clear: () => set({ maxPrice: undefined }) });
  }
  return out;
}

/**
 * Body of the filter sheet for wines. Wine fields; the sheet is shared (ADR-5).
 * `wines` are the wines of the list on show, so counts match what "Vis" gives.
 */
export default function WineFilters({ filters, set, wines }) {
  const firstPicked =
    WINE_FACETS.find((f) => filters[f.key]?.length)?.key ??
    (filters.minScore != null ? SCORE : filters.maxPrice != null ? PRICE : null);
  const [dim, setDim] = useState(firstPicked ?? WINE_FACETS[0].key);

  const facet = WINE_FACETS.find((f) => f.key === dim);
  const options = facet ? wineFacetOptions(wines, filters, dim) : [];
  const picked = facet ? filters[dim] || [] : [];

  const toggle = (value) => {
    const next = picked.includes(value) ? picked.filter((v) => v !== value) : [...picked, value];
    set({ [dim]: next.length ? next : undefined });
  };
  const suffix = (key) => (filters[key]?.length ? ` (${filters[key].length})` : "");
  const number = (v) => (v === "" ? undefined : Number(v));

  return (
    <>
      <ChipGroup title="Merket" options={[]}>
        <Chip pressed={Boolean(filters.wantAgain)} onClick={() => set({ wantAgain: filters.wantAgain ? undefined : true })}>
          Vil ha igjen
        </Chip>
      </ChipGroup>

      <div className="field">
        <label htmlFor="filter-by">Filtrer på</label>
        <select id="filter-by" value={dim} onChange={(e) => setDim(e.target.value)}>
          {WINE_FACETS.map((f) => (
            <option key={f.key} value={f.key}>
              {f.label}
              {suffix(f.key)}
            </option>
          ))}
          <option value={SCORE}>
            {THRESHOLD_LABEL[SCORE]}
            {filters.minScore != null ? ` (${filters.minScore})` : ""}
          </option>
          <option value={PRICE}>
            {THRESHOLD_LABEL[PRICE]}
            {filters.maxPrice != null ? ` (${filters.maxPrice})` : ""}
          </option>
        </select>
      </div>

      {dim === SCORE && (
        <div className="field">
          <label htmlFor="filter-score">Vurdering, minst</label>
          <select
            id="filter-score"
            value={filters.minScore ?? ""}
            onChange={(e) => set({ minScore: number(e.target.value) })}
          >
            <option value="">Alle</option>
            {SCORE_STEPS.map((n) => (
              <option key={n} value={n}>
                {n} av 10
              </option>
            ))}
          </select>
          <p className="hint">Viner uten din vurdering skjules når du velger en grense.</p>
        </div>
      )}

      {dim === PRICE && (
        <div className="field">
          <label htmlFor="filter-price">Pris, høyst</label>
          <select
            id="filter-price"
            value={filters.maxPrice ?? ""}
            onChange={(e) => set({ maxPrice: number(e.target.value) })}
          >
            <option value="">Alle</option>
            {PRICE_STEPS.map((n) => (
              <option key={n} value={n}>
                {formatKr(n)}
              </option>
            ))}
          </select>
          <p className="hint">Viner uten registrert pris skjules når du velger en grense.</p>
        </div>
      )}

      {facet && (
        <FacetPicker key={dim} label={facet.label} options={options} picked={picked} onToggle={toggle} unit="viner" />
      )}
    </>
  );
}
