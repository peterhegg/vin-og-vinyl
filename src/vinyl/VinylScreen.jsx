import { useEffect, useMemo, useState } from "react";
import { filterAndSortRecords, SORT } from "./useRecordDB.js";
import { RECORD_STATUS } from "./recordSchema.js";
import { plural } from "../shared/format.js";
import { VINYL_VIEW, readVinylView, rememberVinylView } from "../shared/preferences.js";
import CollectionHeader from "../shared/components/CollectionHeader.jsx";
import CollectionList from "../shared/components/CollectionList.jsx";
import ListControls from "../shared/components/ListControls.jsx";
import MissingEntry from "../shared/components/MissingEntry.jsx";
import RecordAdd from "./components/RecordAdd.jsx";
import RecordForm from "./components/RecordForm.jsx";
import RecordRow, { RecordCell } from "./components/RecordRow.jsx";
import RecordDetail from "./components/RecordDetail.jsx";
import RecordFilters, { appliedRecordFilters, RECORD_SORT_OPTIONS } from "./components/RecordFilters.jsx";

export const RECORD_FILTER_DEFAULTS = { sort: SORT.NEWEST };

// Content for the vinyl collection. Navigation chrome lives in App; this renders
// whichever screen `nav` points at.
export default function VinylScreen({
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
  const { records, loading, error, stats, addRecord, updateRecord, deleteRecord, getCover } = db;
  const [detailCover, setDetailCover] = useState(null);
  const [view, setView] = useState(readVinylView);
  // The record just deleted from its detail screen: nothing is shown in the
  // moment between the delete and the step back.
  const [deletedId, setDeletedId] = useState(null);

  const visible = useMemo(() => filterAndSortRecords(records, filters), [records, filters]);
  const detailRecord = records.find((r) => r.id === nav.detailId) || null;
  const set = (patch) => onFilters({ ...filters, ...patch });

  useEffect(() => {
    let alive = true;
    setDetailCover(null);
    if (nav.detailId) getCover(nav.detailId).then((c) => alive && setDetailCover(c));
    return () => {
      alive = false;
    };
  }, [nav.detailId, getCover]);

  // Errors propagate to the form, which shows them and stays open (K-06).
  const save = async (next, cover) => {
    const existing = next.id && records.some((r) => r.id === next.id);
    if (existing) await updateRecord(next, cover);
    else await addRecord(next, cover);
    // A new record from the add screen: back to where the plus button was pressed.
    if (!existing && nav.tab === "add") onLeaveAdd();
    else onBack();
  };

  const editRecord = async (record) => {
    const cover = (await getCover(record.id)) ?? null;
    onOpenForm({ initial: record, cover });
  };

  if (nav.detailId) {
    if (!detailRecord) {
      if (loading || deletedId === nav.detailId) return null;
      return <MissingEntry text="Denne plata finnes ikke lenger." onBack={onLeaveDetail} />;
    }
    return (
      <RecordDetail
        key={detailRecord.id}
        record={detailRecord}
        cover={detailCover}
        onChangePhotos={async (change) => {
          const result = await db.changePhotos(detailRecord.id, change);
          if (result.mainChanged) setDetailCover(result.main);
          return result;
        }}
        onBack={onBack}
        onEdit={editRecord}
        onDelete={async (id) => {
          await deleteRecord(id);
          setDeletedId(id);
          onLeaveDetail();
        }}
        onRate={(myRating, myNotes) => updateRecord({ ...detailRecord, myRating, myNotes })}
        onSetStatus={(status) => updateRecord({ ...detailRecord, status })}
        onAddDetails={(details) => updateRecord({ ...detailRecord, ...details })}
      />
    );
  }

  if (nav.form) {
    return (
      <RecordForm
        initial={nav.form.initial}
        initialCover={nav.form.cover}
        records={records}
        onSave={save}
        onCancel={onBack}
        onOpenExisting={onOpenDetail}
      />
    );
  }

  if (nav.tab === "add") {
    return (
      <RecordAdd
        records={records}
        add={nav.add}
        online={online}
        onSelect={({ record, cover }) => onOpenForm({ initial: record, cover })}
        onManual={(initial) => onOpenForm({ initial, cover: null })}
        onOpenExisting={onOpenDetail}
        onRemember={onRememberAdd}
        onBack={onBack}
      />
    );
  }

  const applied = appliedRecordFilters(filters, set);
  const narrowed = Boolean(filters.search) || applied.length > 0 || filters.status === RECORD_STATUS.WISH;
  const count = (n) => plural(n, "plate", "plater");
  const summary = narrowed
    ? `${visible.length} av ${count(records.length)}`
    : [count(records.length), stats.wish > 0 ? `${stats.wish} på ønskelisten` : null].filter(Boolean).join(" · ");
  const ready = !loading && !error && records.length > 0;
  const grid = view === VINYL_VIEW.GRID;
  const open = (record) => onOpenDetail(record.id);

  const toggleView = () => {
    const next = grid ? VINYL_VIEW.LIST : VINYL_VIEW.GRID;
    setView(next);
    rememberVinylView(next);
  };

  return (
    <div className="screen">
      <CollectionHeader
        title="Vinyl"
        searchLabel="Søk i platene"
        search={filters.search}
        onSearch={(search) => set({ search: search || undefined })}
        onScan={onScan}
        view={{
          icon: grid ? "list" : "grid",
          label: grid ? "Vis som liste" : "Vis som omslag",
          toggle: toggleView,
        }}
        showActions={ready}
      />
      {ready && (
        <ListControls
          applied={applied}
          filterCount={applied.length}
          onReset={() => onFilters({ ...RECORD_FILTER_DEFAULTS, sort: filters.sort, search: filters.search })}
          sort={filters.sort}
          sortOptions={RECORD_SORT_OPTIONS}
          onSort={(sort) => set({ sort })}
          wish={{
            on: filters.status === RECORD_STATUS.WISH,
            toggle: () => set({ status: filters.status === RECORD_STATUS.WISH ? undefined : RECORD_STATUS.WISH }),
          }}
          filterFields={<RecordFilters filters={filters} set={set} records={records} />}
          resultLabel={`Vis ${count(visible.length)}`}
        />
      )}
      <CollectionList
        loading={loading}
        error={error}
        total={records.length}
        shown={visible.length}
        notices={notices}
        onReset={() => onFilters({ ...RECORD_FILTER_DEFAULTS, sort: filters.sort })}
        onAdd={onOpenAdd}
        onImport={onImport}
        onStats={() => onStats("vinyl")}
        text={{
          summary,
          noMatch: "Ingen plater passer søket og filtrene du har satt.",
          emptyTitle: "Ingen plater ennå",
          emptyBody: "Skann strekkoden på omslaget, søk på Discogs eller legg inn plata selv.",
          addLabel: "Legg til plate",
        }}
      >
        {grid ? (
          <ul className="grid">
            {visible.map((r) => (
              <li key={r.id}>
                <RecordCell record={r} onOpen={open} />
              </li>
            ))}
          </ul>
        ) : (
          <ul className="list">
            {visible.map((r) => (
              <li key={r.id}>
                <RecordRow record={r} onOpen={open} />
              </li>
            ))}
          </ul>
        )}
      </CollectionList>
    </div>
  );
}
