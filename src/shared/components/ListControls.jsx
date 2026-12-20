import { useState } from "react";
import Chip from "./Chip.jsx";
import Icon from "./Icon.jsx";
import Sheet from "./Sheet.jsx";

/**
 * The one row of controls above a collection list: Filter, the applied filters,
 * sorting and, where the collection wants it, the wish-list shortcut. Filters and sorting open in bottom
 * sheets, so the list keeps the screen.
 *
 * Knows no domain fields (ADR-5):
 * - `applied`: [{ key, label, clear() }] — filters shown as removable chips
 * - `sortOptions`: [{ value, label, short? }]
 * - `wish`: { on, toggle() } — optional "Ønskeliste" shortcut
 * - `filterFields`: the body of the filter sheet
 * - `resultLabel`: text of the sheet's button, e.g. "Vis 18 viner"
 */
export default function ListControls({
  applied,
  filterCount,
  onReset,
  sort,
  sortOptions,
  onSort,
  wish,
  filterFields,
  resultLabel,
}) {
  const [sheet, setSheet] = useState(null); // "filter" | "sort" | null
  const currentSort = sortOptions.find((o) => o.value === sort) ?? sortOptions[0];

  return (
    <>
      <div className="chips">
        <Chip
          icon="filter"
          className={filterCount > 0 ? "is-on" : undefined}
          aria-haspopup="dialog"
          aria-label={filterCount > 0 ? `Filter, ${filterCount} aktive` : "Filter"}
          onClick={() => setSheet("filter")}
        >
          {filterCount > 0 ? `Filter · ${filterCount}` : "Filter"}
        </Chip>
        {applied.map((f) => (
          <Chip key={f.key} removable aria-label={`Fjern filteret ${f.label}`} onClick={f.clear}>
            {f.label}
          </Chip>
        ))}
        <Chip
          icon="sort"
          aria-haspopup="dialog"
          aria-label={`Sortering: ${currentSort.label}`}
          onClick={() => setSheet("sort")}
        >
          {currentSort.short ?? currentSort.label}
        </Chip>
        {wish && (
          <Chip pressed={wish.on} onClick={wish.toggle}>
            Ønskeliste
          </Chip>
        )}
      </div>

      {sheet === "filter" && (
        <Sheet
          title="Filter"
          onClose={() => setSheet(null)}
          headAction={
            <button type="button" className="btn-text" onClick={onReset} disabled={filterCount === 0}>
              Nullstill
            </button>
          }
          foot={
            <button type="button" className="btn btn-primary btn-block" onClick={() => setSheet(null)}>
              {resultLabel}
            </button>
          }
        >
          <div className="sheet-body">{filterFields}</div>
        </Sheet>
      )}

      {sheet === "sort" && (
        <Sheet title="Sorter" onClose={() => setSheet(null)}>
          <div className="sheet-body sheet-body-flush">
            <ul className="menu">
              {sortOptions.map((o) => (
                <li key={o.value}>
                  <button
                    type="button"
                    className="menu-row"
                    aria-current={o.value === currentSort.value ? "true" : undefined}
                    onClick={() => {
                      onSort(o.value);
                      setSheet(null);
                    }}
                  >
                    <span className="menu-text">{o.label}</span>
                    {o.value === currentSort.value && <Icon name="check" />}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </Sheet>
      )}
    </>
  );
}
