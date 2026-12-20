import { SORT } from "../useRecordDB.js";
import { RECORD_STATUS, RECORD_STATUS_LABEL, GOLDMINE, GOLDMINE_LABEL } from "../recordSchema.js";
import ChipGroup from "../../shared/components/ChipGroup.jsx";

const DECADES = [2020, 2010, 2000, 1990, 1980, 1970, 1960, 1950];
const decadeLabel = (d) => `${d}-tallet`;

export const RECORD_SORT_OPTIONS = [
  { value: SORT.NEWEST, label: "Sist lagt til" },
  { value: SORT.ARTIST_ASC, label: "Artist A–Å" },
  { value: SORT.TITLE_ASC, label: "Tittel A–Å" },
  { value: SORT.YEAR_DESC, label: "Nyeste år først", short: "Nyeste år" },
  { value: SORT.YEAR_ASC, label: "Eldste år først", short: "Eldste år" },
  { value: SORT.RATING_DESC, label: "Høyest vurdert" },
];

const TEXT_FILTERS = [
  { key: "artist", label: "Artist" },
  { key: "label", label: "Plateselskap" },
  { key: "genre", label: "Sjanger" },
  { key: "style", label: "Stil" },
  { key: "format", label: "Format" },
];

/**
 * The filters in use, as removable chips for the list's control row. The wish
 * list is left out: it has its own toggle in that row.
 */
export function appliedRecordFilters(filters, set) {
  const out = [];
  if (filters.status === RECORD_STATUS.OWNED) {
    out.push({ key: "status", label: RECORD_STATUS_LABEL[RECORD_STATUS.OWNED], clear: () => set({ status: undefined }) });
  }
  if (filters.decade) {
    out.push({ key: "decade", label: decadeLabel(filters.decade), clear: () => set({ decade: undefined }) });
  }
  if (filters.condition) {
    out.push({ key: "condition", label: `Minst ${filters.condition}`, clear: () => set({ condition: undefined }) });
  }
  for (const { key, label } of TEXT_FILTERS) {
    if (filters[key]) out.push({ key, label: `${label}: ${filters[key]}`, clear: () => set({ [key]: undefined }) });
  }
  return out;
}

/** Body of the filter sheet for records. Vinyl fields; the sheet is shared (ADR-5). */
export default function RecordFilters({ filters, set }) {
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
      <ChipGroup
        title="Tiår"
        value={filters.decade}
        onChange={(decade) => set({ decade })}
        options={DECADES.map((d) => ({ value: d, label: decadeLabel(d) }))}
      />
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
