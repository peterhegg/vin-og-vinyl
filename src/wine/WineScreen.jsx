import { useMemo, useState } from "react";
import { filterAndSortWines, SORT } from "./useWineDB.js";
import { withStatus } from "./wineSchema.js";
import Glyph from "../shared/components/Glyph.jsx";
import ScreenTitle from "../shared/components/ScreenTitle.jsx";
import CollectionLoadState from "../shared/components/CollectionLoadState.jsx";
import WineSearch from "./components/WineSearch.jsx";
import WineForm from "./components/WineForm.jsx";
import WineCard from "./components/WineCard.jsx";
import WineDetail from "./components/WineDetail.jsx";
import WineFilterBar from "./components/WineFilterBar.jsx";

// Content for the wine collection. Navigation chrome (segment, bottom nav) lives
// in App; this renders whichever screen `nav` points at.
export default function WineScreen({ nav, db, onOpenDetail, onOpenForm, onBack }) {
  const { wines, loading, error, addWine, updateWine, deleteWine } = db;
  const [filters, setFilters] = useState({ sort: SORT.NEWEST });

  const visible = useMemo(() => filterAndSortWines(wines, filters), [wines, filters]);
  const detailWine = wines.find((w) => w.id === nav.detailId) || null;

  // Errors propagate to the form, which shows them and stays open (K-06).
  const save = async (wine) => {
    const next = withStatus(wine);
    if (wine.id && wines.some((w) => w.id === wine.id)) await updateWine(next);
    else await addWine(next);
    onBack();
  };

  if (detailWine) {
    return (
      <WineDetail
        wine={detailWine}
        onBack={onBack}
        onEdit={() => onOpenForm({ initial: detailWine })}
        onDelete={async (id) => {
          await deleteWine(id);
          onBack();
        }}
        onToggleWantAgain={(wantAgain) => updateWine({ ...detailWine, wantAgain })}
        onSetStatus={(status) => updateWine(withStatus(detailWine, status))}
      />
    );
  }

  if (nav.form) {
    return (
      <div style={{ paddingTop: "var(--sp-3)" }}>
        <ScreenTitle>{nav.form.initial?.id ? "Rediger vin" : "Ny vin"}</ScreenTitle>
        <WineForm
          initial={nav.form.initial}
          wines={wines}
          onSave={save}
          onCancel={onBack}
          onOpenExisting={onOpenDetail}
        />
      </div>
    );
  }

  if (nav.tab === "add") {
    return (
      <div style={{ paddingTop: "var(--sp-3)" }}>
        <ScreenTitle>Legg til vin</ScreenTitle>
        <WineSearch
          wines={wines}
          onSelect={(product) => onOpenForm({ initial: product })}
          onManual={(initial) => onOpenForm({ initial })}
          onOpenExisting={onOpenDetail}
        />
      </div>
    );
  }

  if (loading || error) return <CollectionLoadState loading={loading} error={error} />;

  return (
    <div className="stack">
      <h1 className="sr-only">Vinsamling</h1>
      <WineFilterBar filters={filters} onChange={setFilters} />
      {visible.length === 0 ? (
        <div className="empty-state">
          <Glyph name="wine" className="glyph-icon" />
          {wines.length > 0 ? (
            <>
              <p>Ingen viner passer filtrene du har satt.</p>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setFilters({ sort: SORT.NEWEST })}
              >
                Nullstill filtre
              </button>
            </>
          ) : (
            <p>Kjelleren er tom. Gå til «Legg til» for å registrere den første vinen.</p>
          )}
        </div>
      ) : (
        <div className="stack-sm" style={{ gap: 10 }}>
          {visible.map((w) => (
            <WineCard key={w.id} wine={w} onOpen={(wine) => onOpenDetail(wine.id)} />
          ))}
        </div>
      )}
    </div>
  );
}
