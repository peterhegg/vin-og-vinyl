import { useState } from "react";
import { useFocusOnMount } from "../../shared/useFocusOnMount.js";
import { useSaveGuard } from "../../shared/useSaveGuard.js";
import { formatDate, formatKr, formatNumber, plural } from "../../shared/format.js";
import DetailActions from "../../shared/components/DetailActions.jsx";
import ExternalLink from "../../shared/components/ExternalLink.jsx";
import Facts from "../../shared/components/Facts.jsx";
import PhotoGallery from "../../shared/components/PhotoGallery.jsx";
import RatingSheet from "../../shared/components/RatingSheet.jsx";
import SegmentedToggle from "../../shared/components/SegmentedToggle.jsx";
import Sheet from "../../shared/components/Sheet.jsx";
import TopBar from "../../shared/components/TopBar.jsx";
import { WINE_STATUS, WINE_STATUS_LABEL, TASTE_FIELDS } from "../wineSchema.js";
import { wineDot, wineTitle } from "../wineText.js";

/** Full-page single-wine view. Rating, note and status are edited in sheets. */
export default function WineDetail({ wine, onEdit, onDelete, onRate, onToggleWantAgain, onSetStatus, onBack, onChangePhotos }) {
  const [sheet, setSheet] = useState(null); // "rating" | "notes" | "status" | null
  const headingRef = useFocusOnMount();
  // Every write here can fail (storage full, DB blocked); say so instead of
  // failing silently (K-06).
  const { busy, error, run } = useSaveGuard();

  const dot = wineDot(wine.type);
  const origin = [wine.producer, wine.country, wine.region].filter(Boolean).join(" · ");
  const name = wine.name || "vinen";

  return (
    <div className="sub">
      <TopBar onNav={onBack} />
      <div className="sub-body">
        <PhotoGallery
          kind="wine"
          name={name}
          main={wine.labelImageBase64}
          photoIds={wine.photoIds}
          onChange={onChangePhotos}
        />

        <div className="ident">
          <h1 className="t-title" ref={headingRef} tabIndex={-1}>
            {wineTitle(wine)}
          </h1>
          {origin && <p className="t-meta soft">{origin}</p>}
          {wine.wantAgain && (
            <p>
              <span className="badge">Vil ha igjen</span>
            </p>
          )}
        </div>

        <div className="stats">
          <button type="button" className="stat" aria-haspopup="dialog" onClick={() => setSheet("rating")}>
            <span className="t-small soft">Vurdering</span>
            <span className="stat-value t-num">{wine.myScore ?? "–"}</span>
            <span className="t-small stat-link">{wine.myScore != null ? "Endre" : "Sett vurdering"}</span>
          </button>
          <div className="stat">
            <span className="t-small soft">Antall</span>
            <span className="stat-value t-num">{wine.quantity}</span>
            <span className="t-small soft">{wine.quantity === 1 ? "flaske" : "flasker"}</span>
          </div>
          <button type="button" className="stat" aria-haspopup="dialog" onClick={() => setSheet("status")}>
            <span className="t-small soft">Status</span>
            <span className="stat-value stat-text">{WINE_STATUS_LABEL[wine.status]}</span>
            <span className="t-small stat-link">Endre</span>
          </button>
        </div>

        <section className="sec" aria-labelledby="notes-title">
          <div className="sec-head">
            <h2 id="notes-title" className="t-name">
              Notat
            </h2>
            <button type="button" className="btn-text" aria-haspopup="dialog" onClick={() => setSheet("notes")}>
              {wine.myNotes ? "Rediger" : "Skriv notat"}
            </button>
          </div>
          {wine.myNotes ? <p className="pre-wrap">{wine.myNotes}</p> : <p className="soft">Ingen notat ennå.</p>}
        </section>

        <Facts
          rows={[
            ["Smakt", wine.status === WINE_STATUS.TASTED ? formatDate(wine.tastedAt) : null],
            [
              "Type",
              wine.type ? (
                <>
                  {dot && <span className={`dot dot-${dot}`} />}
                  {wine.type}
                </>
              ) : null,
            ],
            ["Druer", wine.grapes?.join(", ")],
            ["Årgang", wine.vintage],
            ...TASTE_FIELDS.map(([key, label]) => [label, wine[key]]),
            ["Underregion", wine.subregion],
            ["Alkohol", wine.alcoholPct != null ? `${formatNumber(wine.alcoholPct)} %` : null],
            ["Volum", wine.volumeLitre != null ? `${formatNumber(wine.volumeLitre)} l` : null],
            ["Pris", wine.priceNOK != null ? formatKr(wine.priceNOK) : null],
            ["Leverandør", wine.supplier],
            ["Passer til", wine.foodPairing],
            ["Kjøpt hos", wine.purchasedAt],
            ["Plassering", wine.cellarLocation],
            [
              "Drikkevindu",
              wine.drinkFrom || wine.drinkBy ? `${wine.drinkFrom ?? "?"}–${wine.drinkBy ?? "?"}` : null,
            ],
            ["Strekkode", wine.barcode],
          ]}
        />

        {wine.vinmonopoletUrl && (
          <div className="menu menu-gap">
            <ExternalLink href={wine.vinmonopoletUrl}>Se vinen på Vinmonopolet</ExternalLink>
          </div>
        )}
      </div>

      <DetailActions
        onEdit={() => onEdit(wine)}
        onDelete={() => onDelete(wine.id)}
        text={{
          remove: "Slett vinen",
          confirmTitle: "Slette vinen?",
          confirmBody: `«${wineTitle(wine)}» slettes for godt, med vurdering, notat og bilder. Det kan ikke angres.`,
          keep: "Behold vinen",
          failed: "Klarte ikke å slette vinen. Prøv igjen.",
        }}
      />

      {(sheet === "rating" || sheet === "notes") && (
        <RatingSheet
          rating={wine.myScore}
          notes={wine.myNotes}
          focusNotes={sheet === "notes"}
          onSave={onRate}
          onClose={() => setSheet(null)}
        />
      )}

      {sheet === "status" && (
        <Sheet title="Status" onClose={() => setSheet(null)}>
          <div className="sheet-body">
            <SegmentedToggle
              ariaLabel="Status"
              value={wine.status}
              disabled={busy}
              onChange={(status) =>
                status !== wine.status && run(() => onSetStatus(status), "Klarte ikke å endre status. Prøv igjen.")
              }
              options={[
                { value: WINE_STATUS.TASTED, label: WINE_STATUS_LABEL[WINE_STATUS.TASTED] },
                { value: WINE_STATUS.WISH, label: WINE_STATUS_LABEL[WINE_STATUS.WISH] },
              ]}
            />
            <label className="check-row">
              <input
                type="checkbox"
                checked={wine.wantAgain}
                disabled={busy}
                onChange={(e) =>
                  run(() => onToggleWantAgain(e.target.checked), "Klarte ikke å lagre endringen. Prøv igjen.")
                }
              />
              Vil ha igjen
            </label>
            {error && (
              <p className="error-text" role="alert">
                {error}
              </p>
            )}
          </div>
        </Sheet>
      )}
    </div>
  );
}
