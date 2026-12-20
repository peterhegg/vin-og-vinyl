import { useMemo, useState } from "react";
import { filterAndSortWines, SORT } from "./useWineDB.js";
import { WINE_STATUS, withStatus } from "./wineSchema.js";
import { plural } from "../shared/format.js";
import CollectionHeader from "../shared/components/CollectionHeader.jsx";
import CollectionList from "../shared/components/CollectionList.jsx";
import ListControls from "../shared/components/ListControls.jsx";
import MissingEntry from "../shared/components/MissingEntry.jsx";
import WineAdd from "./components/WineAdd.jsx";
import WineForm from "./components/WineForm.jsx";
import WineRow from "./components/WineRow.jsx";
import WineDetail from "./components/WineDetail.jsx";
import WineFilters, { appliedWineFilters, WINE_SORT_OPTIONS } from "./components/WineFilters.jsx";

export const WINE_FILTER_DEFAULTS = { sort: SORT.NEWEST };

// Content for the wine collection. Navigation chrome (bottom nav) lives in App;
// this renders whichever screen `nav` points at.
export default function WineScreen({
  nav,
  db,
  online,
  filters,
  onFilters,
  notices,
  onOpenDetail,
  onOpenForm,
  onOpenAdd,
  onRememberAdd,
  onLeaveAdd,
  onScan,
  onImport,
  onStats,
  onBack,
  onLeaveDetail,
}) {
  const { wines, loading, error, stats, addWine, updateWine, deleteWine } = db;

  // The wine just deleted from its detail screen: nothing is shown in the
  // moment between the delete and the step back.
  const [deletedId, setDeletedId] = useState(null);

  const visible = useMemo(() => filterAndSortWines(wines, filters), [wines, filters]);
  const detailWine = wines.find((w) => w.id === nav.detailId) || null;
  const set = (patch) => onFilters({ ...filters, ...patch });

  // Errors propagate to the form, which shows them and stays open (K-06).
  const save = async (wine) => {
    const next = withStatus(wine);
    const existing = wine.id && wines.some((w) => w.id === wine.id);
    if (existing) await updateWine(next);
    else await addWine(next);
    // A new wine from the add screen: back to where the plus button was pressed.
    if (!existing && nav.tab === "add") onLeaveAdd();
    else onBack();
  };

  if (nav.detailId) {
    if (!detailWine) {
      if (loading || deletedId === nav.detailId) return null;
      return <MissingEntry text="Denne vinen finnes ikke lenger." onBack={onLeaveDetail} />;
    }
    return (
      <WineDetail
        key={detailWine.id}
        wine={detailWine}
        onChangePhotos={(change) => db.changePhotos(detailWine.id, change)}
        onBack={onBack}
        onEdit={() => onOpenForm({ initial: detailWine })}
        onDelete={async (id) => {
          await deleteWine(id);
          setDeletedId(id);
          onLeaveDetail();
        }}
        onRate={(myScore, myNotes) => updateWine({ ...detailWine, myScore, myNotes })}
        onToggleWantAgain={(wantAgain) => updateWine({ ...detailWine, wantAgain })}
        onSetStatus={(status) => updateWine(withStatus(detailWine, status))}
      />
    );
  }

  if (nav.form) {
    return (
      <WineForm
        initial={nav.form.initial}
        wines={wines}
        onSave={save}
        onCancel={onBack}
        onOpenExisting={onOpenDetail}
      />
    );
  }

  if (nav.tab === "add") {
    return (
      <WineAdd
        wines={wines}
        add={nav.add}
        online={online}
        onSelect={(product) => onOpenForm({ initial: product })}
        onManual={(initial) => onOpenForm({ initial })}
        onOpenExisting={onOpenDetail}
        onRemember={onRememberAdd}
        onBack={onBack}
      />
    );
  }

  const applied = appliedWineFilters(filters, set);
  const narrowed = Boolean(filters.search) || applied.length > 0 || filters.status === WINE_STATUS.WISH;
  const count = (n) => plural(n, "vin", "viner");
  const summary = narrowed
    ? `${visible.length} av ${count(wines.length)}`
    : [count(wines.length), stats.bottles > 0 ? plural(stats.bottles, "flaske", "flasker") : null]
        .filter(Boolean)
        .join(" · ");
  const ready = !loading && !error && wines.length > 0;

  return (
    <div className="screen">
      <CollectionHeader
        title="Vin"
        searchLabel="Søk i vinene"
        search={filters.search}
        onSearch={(search) => set({ search: search || undefined })}
        onScan={onScan}
        showActions={ready}
      />
      {ready && (
        <ListControls
          applied={applied}
          filterCount={applied.length}
          onReset={() => onFilters({ ...WINE_FILTER_DEFAULTS, sort: filters.sort, search: filters.search })}
          sort={filters.sort}
          sortOptions={WINE_SORT_OPTIONS}
          onSort={(sort) => set({ sort })}
          wish={{
            on: filters.status === WINE_STATUS.WISH,
            toggle: () => set({ status: filters.status === WINE_STATUS.WISH ? undefined : WINE_STATUS.WISH }),
          }}
          filterFields={<WineFilters filters={filters} set={set} />}
          resultLabel={`Vis ${count(visible.length)}`}
        />
      )}
      <CollectionList
        loading={loading}
        error={error}
        total={wines.length}
        shown={visible.length}
        notices={notices}
        onReset={() => onFilters({ ...WINE_FILTER_DEFAULTS, sort: filters.sort })}
        onAdd={onOpenAdd}
        onImport={onImport}
        onStats={() => onStats("wine")}
        text={{
          summary,
          noMatch: "Ingen viner passer søket og filtrene du har satt.",
          emptyTitle: "Ingen viner ennå",
          emptyBody: "Skann strekkoden på en flaske, søk hos Vinmonopolet eller legg inn vinen selv.",
          addLabel: "Legg til vin",
        }}
      >
        <ul className="list">
          {visible.map((w) => (
            <li key={w.id}>
              <WineRow wine={w} onOpen={(wine) => onOpenDetail(wine.id)} />
            </li>
          ))}
        </ul>
      </CollectionList>
    </div>
  );
}
