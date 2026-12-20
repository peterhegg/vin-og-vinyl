import { useState } from "react";
import { useFocusOnMount } from "../../shared/useFocusOnMount.js";
import { useSaveGuard } from "../../shared/useSaveGuard.js";
import RatingInput from "../../shared/components/RatingInput.jsx";
import SegmentedToggle from "../../shared/components/SegmentedToggle.jsx";
import { WINE_STATUS, WINE_STATUS_LABEL } from "../wineSchema.js";

const Row = ({ label, value }) =>
  value ? (
    <div className="detail-row">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  ) : null;

const formatDate = (iso) => {
  const d = iso ? new Date(iso) : null;
  return d && Number.isFinite(d.getTime()) ? d.toLocaleDateString("nb-NO") : null;
};

/** Full-page single-wine view. */
export default function WineDetail({ wine, onEdit, onDelete, onToggleWantAgain, onSetStatus, onBack }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const headingRef = useFocusOnMount();
  // Every write here can fail (storage full, DB blocked); say so instead of
  // failing silently (K-06).
  const { busy, error, run } = useSaveGuard();

  return (
    <div className="stack" style={{ paddingTop: "var(--sp-3)" }}>
      <button type="button" className="btn-link" onClick={onBack} style={{ alignSelf: "flex-start", paddingLeft: 0 }}>
        <span aria-hidden="true">←</span> Tilbake
      </button>

      {wine.labelImageBase64 && (
        <img className="detail-hero" src={wine.labelImageBase64} alt={`Etikett — ${wine.name}`} />
      )}

      <div>
        <h2
          className="item-name"
          ref={headingRef}
          tabIndex={-1}
          style={{ fontSize: "var(--fs-title)", outline: "none" }}
        >
          {wine.name}
          {wine.vintage ? ` ${wine.vintage}` : ""}
        </h2>
        <p className="hint" style={{ margin: "4px 0 0" }}>
          {[wine.producer, wine.country, wine.region].filter(Boolean).join(" · ")}
        </p>
      </div>

      {wine.myScore != null && <RatingInput glyph="cork" value={wine.myScore} readOnly size={22} />}

      <SegmentedToggle
        ariaLabel="Status"
        value={wine.status}
        onChange={(status) =>
          status !== wine.status && run(() => onSetStatus(status), "Klarte ikke å endre status. Prøv igjen.")
        }
        options={[
          { value: WINE_STATUS.TASTED, label: WINE_STATUS_LABEL[WINE_STATUS.TASTED] },
          { value: WINE_STATUS.WISH, label: WINE_STATUS_LABEL[WINE_STATUS.WISH] },
        ]}
      />

      <button
        type="button"
        className="btn btn-ghost"
        disabled={busy}
        onClick={() =>
          run(() => onToggleWantAgain(!wine.wantAgain), "Klarte ikke å lagre endringen. Prøv igjen.")
        }
        aria-pressed={wine.wantAgain}
        style={{ alignSelf: "flex-start" }}
      >
        <span aria-hidden="true" style={{ color: "var(--gold)" }}>
          {wine.wantAgain ? "★" : "☆"}
        </span>
        Vil ha igjen
      </button>

      {wine.myNotes && <div className="note-block">{wine.myNotes}</div>}

      {error && (
        <p className="error-text" role="alert" style={{ margin: 0 }}>
          {error}
        </p>
      )}

      <dl className="detail-table" style={{ margin: 0 }}>
        <Row label="Smakt" value={wine.status === WINE_STATUS.TASTED ? formatDate(wine.tastedAt) : null} />
        <Row label="Type" value={wine.type} />
        <Row label="Druer" value={wine.grapes?.join(", ")} />
        <Row label="Subregion" value={wine.subregion} />
        <Row label="Alkohol" value={wine.alcoholPct != null ? `${wine.alcoholPct}%` : null} />
        <Row label="Volum" value={wine.volumeLitre != null ? `${wine.volumeLitre} l` : null} />
        <Row label="Pris" value={wine.priceNOK != null ? `${wine.priceNOK} kr` : null} />
        <Row label="Leverandør" value={wine.supplier} />
        <Row label="Matpar" value={wine.foodPairing} />
        <Row label="Kjøpt hos" value={wine.purchasedAt} />
        <Row label="Antall flasker" value={wine.quantity > 0 ? wine.quantity : null} />
        <Row label="Kjellerplassering" value={wine.cellarLocation} />
        <Row label="Strekkode" value={wine.barcode} />
        <Row
          label="Drikkevindu"
          value={wine.drinkFrom || wine.drinkBy ? `${wine.drinkFrom ?? "?"} – ${wine.drinkBy ?? "?"}` : null}
        />
        {wine.vinmonopoletUrl && (
          <div className="detail-row">
            <dt />
            <dd>
              <a href={wine.vinmonopoletUrl} target="_blank" rel="noopener noreferrer" style={{ color: "var(--accent)" }}>
                Se vinen på Vinmonopolet <span aria-hidden="true">→</span>
              </a>
            </dd>
          </div>
        )}
      </dl>

      {confirmDelete && (
        <p className="error-text" role="alert" style={{ margin: 0 }}>
          Sletter «{wine.name || "vinen"}» for godt. Dette kan ikke angres.
        </p>
      )}
      <div className="row" style={{ flexWrap: "wrap" }}>
        <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={() => onEdit(wine)}>
          Rediger
        </button>
        {!confirmDelete ? (
          <button type="button" className="btn btn-danger" onClick={() => setConfirmDelete(true)}>
            Slett
          </button>
        ) : (
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setConfirmDelete(false)}>
              Behold vinen
            </button>
            <button
              type="button"
              className="btn btn-danger"
              disabled={busy}
              onClick={() => run(() => onDelete(wine.id), "Klarte ikke å slette vinen. Prøv igjen.")}
            >
              Slett for godt
            </button>
          </>
        )}
      </div>
    </div>
  );
}
