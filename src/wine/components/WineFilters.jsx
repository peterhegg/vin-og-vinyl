import { WINE_TYPES } from "../wineSchema.js";
import { SORT } from "../useWineDB.js";
import Chip from "../../shared/components/Chip.jsx";
import ChipGroup from "../../shared/components/ChipGroup.jsx";

export const WINE_SORT_OPTIONS = [
  { value: SORT.NEWEST, label: "Sist lagt til" },
  { value: SORT.SCORE_DESC, label: "Høyest vurdert" },
  { value: SORT.PRICE_ASC, label: "Lavest pris" },
  { value: SORT.NAME_ASC, label: "Navn A–Å" },
];

const TEXT_FILTERS = [
  { key: "country", label: "Land" },
  { key: "region", label: "Region" },
  { key: "grape", label: "Drue" },
  { key: "producer", label: "Produsent" },
  { key: "supplier", label: "Leverandør" },
];

/**
 * The filters in use, as removable chips for the list's control row. The list
 * itself is picked with the tabs, not here.
 */
export function appliedWineFilters(filters, set) {
  const out = [];
  if (filters.type) out.push({ key: "type", label: filters.type, clear: () => set({ type: undefined }) });
  if (filters.wantAgain) {
    out.push({ key: "wantAgain", label: "Vil ha igjen", clear: () => set({ wantAgain: undefined }) });
  }
  for (const { key, label } of TEXT_FILTERS) {
    if (filters[key]) out.push({ key, label: `${label}: ${filters[key]}`, clear: () => set({ [key]: undefined }) });
  }
  return out;
}

/** Body of the filter sheet for wines. Wine fields; the sheet is shared (ADR-5). */
export default function WineFilters({ filters, set }) {
  return (
    <>
      <ChipGroup title="Merket" options={[]}>
        <Chip pressed={Boolean(filters.wantAgain)} onClick={() => set({ wantAgain: filters.wantAgain ? undefined : true })}>
          Vil ha igjen
        </Chip>
      </ChipGroup>
      <ChipGroup
        title="Type"
        value={filters.type}
        onChange={(type) => set({ type })}
        options={WINE_TYPES.map((t) => ({ value: t, label: t }))}
      />
      <div className="cols-2">
        {TEXT_FILTERS.map(({ key, label }) => (
          <div className="field" key={key}>
            <label htmlFor={`filter-${key}`}>{label}</label>
            <input
              id={`filter-${key}`}
              value={filters[key] || ""}
              autoComplete="off"
              onChange={(e) => set({ [key]: e.target.value || undefined })}
            />
          </div>
        ))}
      </div>
    </>
  );
}
