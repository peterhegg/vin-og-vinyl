import { useState } from "react";
import { useFocusOnMount } from "../../shared/useFocusOnMount.js";
import { useSaveGuard } from "../../shared/useSaveGuard.js";
import { formatDate, formatKr, formatNumber, plural } from "../../shared/format.js";
import DetailActions from "../../shared/components/DetailActions.jsx";
import ExternalLink from "../../shared/components/ExternalLink.jsx";
import Facts from "../../shared/components/Facts.jsx";
import PhotoGallery from "../../shared/components/PhotoGallery.jsx";
import RatingSheet from "../../shared/components/RatingSheet.jsx";
import Sheet from "../../shared/components/Sheet.jsx";
import TopBar from "../../shared/components/TopBar.jsx";
import {
  WINE_STATUS,
  WINE_LIST_LABEL,
  TASTE_FIELDS,
  inCellar,
  inMyWines,
  listsOf,
  onWishList,
} from "../wineSchema.js";
import { wineDot, wineTitle } from "../wineText.js";

/** What the "opened a bottle" sheet says will happen. */
function afterOpening(wine) {
  const left = wine.quantity - 1;
  if (left > 0) return `${plural(left, "flaske", "flasker")} igjen i Vinkjelleren. Hva synes du?`;
  return "Det var den siste flasken. Vinen blir liggende i Dine viner. Hva synes du?";
}

/** Full-page single-wine view. Rating, note and the lists are edited in sheets. */
export default function WineDetail({
  wine,
  onEdit,
  onDelete,
  onRate,
  onOpenBottle,
  onBought,
  onToggleWantAgain,
  onSetStatus,
  onBack,
  onChangePhotos,
}) {
  const [sheet, setSheet] = useState(null); // "rating" | "notes" | "open" | "lists" | null
  // Worded when the sheet opens, so it does not change while the save goes through.
  const [openIntro, setOpenIntro] = useState("");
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
          <p className="ident-tags">
            {listsOf(wine).map((list) => (
              <span key={list} className="badge">
                {WINE_LIST_LABEL[list]}
              </span>
            ))}
            {wine.wantAgain && <span className="badge">Vil ha igjen</span>}
          </p>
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
          <button type="button" className="stat" aria-haspopup="dialog" onClick={() => setSheet("lists")}>
            <span className="t-small soft">Ønskeliste</span>
            <span className="stat-value stat-text">{onWishList(wine) ? "Ja" : "Nei"}</span>
            <span className="t-small stat-link">Endre</span>
          </button>
        </div>

        {(inCellar(wine) || onWishList(wine)) && (
          <div className="detail-actions-inline">
            {inCellar(wine) && (
              <button
                type="button"
                className="btn btn-primary btn-block"
                aria-haspopup="dialog"
                onClick={() => {
                  setOpenIntro(afterOpening(wine));
                  setSheet("open");
                }}
              >
                Åpnet en flaske
              </button>
            )}
            {onWishList(wine) && (
              <button
                type="button"
                className="btn btn-secondary btn-block"
                disabled={busy}
                onClick={() => run(onBought, "Klarte ikke å flytte vinen. Prøv igjen.")}
              >
                {inCellar(wine) ? "Fjern fra ønskelisten" : "Kjøpt – legg i Vinkjelleren"}
              </button>
            )}
            {error && sheet == null && (
              <p className="error-text" role="alert">
                {error}
              </p>
            )}
          </div>
        )}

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
            ["Smakt", inMyWines(wine) && wine.tastedAt ? formatDate(wine.tastedAt) : null],
            ["Sist åpnet", wine.openedAt ? formatDate(wine.openedAt) : null],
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

      {sheet === "open" && (
        <RatingSheet
          title="Åpnet en flaske"
          intro={openIntro}
          saveLabel="Tell ned og lagre"
          rating={wine.myScore}
          notes={wine.myNotes}
          onSave={onOpenBottle}
          onClose={() => setSheet(null)}
        />
      )}

      {sheet === "lists" && (
        <Sheet title="Ønskeliste" onClose={() => setSheet(null)}>
          <div className="sheet-body">
            <label className="check-row">
              <input
                type="checkbox"
                checked={onWishList(wine)}
                disabled={busy}
                onChange={(e) =>
                  run(
                    () => onSetStatus(e.target.checked ? WINE_STATUS.WISH : WINE_STATUS.TASTED),
                    "Klarte ikke å lagre endringen. Prøv igjen."
                  )
                }
              />
              På ønskelisten
            </label>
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
