import { useMemo, useState } from "react";
import { filterAndSortWines, SORT } from "./useWineDB.js";
import {
  WINE_LIST,
  WINE_LIST_LABEL,
  WINE_STATUS,
  firstFilledList,
  isInList,
  listsOf,
  markBought,
  openBottle,
  withStatus,
} from "./wineSchema.js";
import { plural } from "../shared/format.js";
import CollectionHeader from "../shared/components/CollectionHeader.jsx";
import CollectionList from "../shared/components/CollectionList.jsx";
import ListControls from "../shared/components/ListControls.jsx";
import MissingEntry from "../shared/components/MissingEntry.jsx";
import Tabs from "../shared/components/Tabs.jsx";
import WineAdd from "./components/WineAdd.jsx";
import WineForm from "./components/WineForm.jsx";
import WineRow from "./components/WineRow.jsx";
import WineDetail from "./components/WineDetail.jsx";
import WineFilters, { appliedWineFilters, WINE_SORT_OPTIONS } from "./components/WineFilters.jsx";

export const WINE_FILTER_DEFAULTS = { sort: SORT.NEWEST };

const PANEL_ID = "wine-list-panel";

/** What a new wine starts with when it is added from one of the lists. */
const NEW_IN_LIST = {
  [WINE_LIST.CELLAR]: { quantity: 1 },
  [WINE_LIST.MINE]: {},
  [WINE_LIST.WISH]: { status: WINE_STATUS.WISH },
};

/**
 * What an edit puts in the history entry: the wine without its label photo, which
 * is a few hundred kilobytes and would be copied into session history on every
 * edit (see useNav.js). The form reads the stored wine by id instead.
 */
const editRef = ({ labelImageBase64, ...wine }) => wine;

const EMPTY_LIST = {
  [WINE_LIST.CELLAR]: "Ingen flasker i kjelleren. En vin kommer hit når den har minst én flaske.",
  [WINE_LIST.MINE]: "Ingen viner her ennå. En vin kommer hit når du har vurdert den eller åpnet en flaske.",
  [WINE_LIST.WISH]: "Ønskelisten er tom. Legg inn viner du vil kjøpe.",
};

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

  // Search and filters work on all three lists, so the tab counts say where the hits are.
  const list = filters.list ?? firstFilledList(wines);
  const matching = useMemo(
    () => filterAndSortWines(wines, { ...filters, list: undefined }),
    [wines, filters]
  );
  const visible = matching.filter((w) => isInList(w, list));
  const detailWine = wines.find((w) => w.id === nav.detailId) || null;
  const set = (patch) => onFilters({ ...filters, ...patch });

  // Errors propagate to the form, which shows them and stays open (K-06).
  const save = async (wine) => {
    const next = withStatus(wine);
    const existing = wine.id && wines.some((w) => w.id === wine.id);
    if (existing) await updateWine(next);
    else {
      await addWine(next);
      // Show the list the new wine landed in.
      if (!isInList(next, list)) set({ list: listsOf(next)[0] });
    }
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
        onEdit={() => onOpenForm({ initial: editRef(detailWine) })}
        onDelete={async (id) => {
          await deleteWine(id);
          setDeletedId(id);
          onLeaveDetail();
        }}
        onRate={(myScore, myNotes) => updateWine(withStatus({ ...detailWine, myScore, myNotes }))}
        onOpenBottle={(myScore, myNotes) => updateWine(withStatus({ ...openBottle(detailWine), myScore, myNotes }))}
        onBought={() => updateWine(withStatus(markBought(detailWine)))}
        onToggleWantAgain={(wantAgain) => updateWine(withStatus({ ...detailWine, wantAgain }))}
        onSetStatus={(status) => updateWine(withStatus(detailWine, status))}
      />
    );
  }

  if (nav.form) {
    // Editing: the wine as it is stored now, label photo included. The history
    // entry carries no photo and may be an old snapshot (Forward, a reload).
    const editId = nav.form.initial?.id;
    if (editId && loading) return null;
    const stored = editId ? wines.find((w) => w.id === editId) : null;
    return (
      <WineForm
        initial={stored ?? nav.form.initial}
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
        onSelect={(product) => onOpenForm({ initial: { ...NEW_IN_LIST[list], ...product } })}
        onManual={(initial) => onOpenForm({ initial: { ...NEW_IN_LIST[list], ...initial } })}
        onOpenExisting={onOpenDetail}
        onRemember={onRememberAdd}
        onBack={onBack}
      />
    );
  }

  const applied = appliedWineFilters(filters, set);
  const narrowed = Boolean(filters.search) || applied.length > 0;
  const count = (n) => plural(n, "vin", "viner");
  const inList = wines.filter((w) => isInList(w, list)).length;
  const summary = narrowed
    ? `${visible.length} av ${count(inList)}`
    : [count(inList), list === WINE_LIST.CELLAR && stats.bottles > 0 ? plural(stats.bottles, "flaske", "flasker") : null]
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
        <Tabs
          ariaLabel="Vinlister"
          panelId={PANEL_ID}
          value={list}
          onChange={(next) => set({ list: next })}
          options={Object.values(WINE_LIST).map((value) => ({
            value,
            label: WINE_LIST_LABEL[value],
            count: matching.filter((w) => isInList(w, value)).length,
          }))}
        />
      )}
      {ready && (
        <ListControls
          applied={applied}
          filterCount={applied.length}
          onReset={() => onFilters({ ...WINE_FILTER_DEFAULTS, list, sort: filters.sort, search: filters.search })}
          sort={filters.sort}
          sortOptions={WINE_SORT_OPTIONS}
          onSort={(sort) => set({ sort })}
          filterFields={<WineFilters filters={filters} set={set} wines={wines.filter((w) => isInList(w, list))} />}
          resultLabel={`Vis ${count(visible.length)}`}
        />
      )}
      <div id={PANEL_ID} role={ready ? "tabpanel" : undefined} aria-label={ready ? WINE_LIST_LABEL[list] : undefined}>
        <CollectionList
          loading={loading}
          error={error}
          total={wines.length}
          shown={visible.length}
          notices={notices}
          onReset={() => onFilters({ ...WINE_FILTER_DEFAULTS, list, sort: filters.sort })}
          onAdd={onOpenAdd}
          onImport={onImport}
          onStats={() => onStats("wine")}
          text={{
            summary,
            noMatch: "Ingen viner passer søket og filtrene du har satt.",
            emptyTitle: "Ingen viner ennå",
            emptyBody: "Skann strekkoden på en flaske, søk hos Vinmonopolet eller legg inn vinen selv.",
            addLabel: "Legg til vin",
            emptyList: !narrowed && inList === 0 ? EMPTY_LIST[list] : null,
          }}
        >
          <ul className="list">
            {visible.map((w) => (
              <li key={w.id}>
                <WineRow wine={w} list={list} onOpen={(wine) => onOpenDetail(wine.id)} />
              </li>
            ))}
          </ul>
        </CollectionList>
      </div>
    </div>
  );
}
