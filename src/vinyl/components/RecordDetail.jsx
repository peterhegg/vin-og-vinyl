import { useState } from "react";
import { useFocusOnMount } from "../../shared/useFocusOnMount.js";
import { useSaveGuard } from "../../shared/useSaveGuard.js";
import { formatDate, formatKr } from "../../shared/format.js";
import DetailActions from "../../shared/components/DetailActions.jsx";
import ExternalLink from "../../shared/components/ExternalLink.jsx";
import Facts from "../../shared/components/Facts.jsx";
import StoreLinks from "../../shared/components/StoreLinks.jsx";
import PhotoGallery from "../../shared/components/PhotoGallery.jsx";
import RatingSheet from "../../shared/components/RatingSheet.jsx";
import SegmentedToggle from "../../shared/components/SegmentedToggle.jsx";
import Sheet from "../../shared/components/Sheet.jsx";
import TopBar from "../../shared/components/TopBar.jsx";
import {
  RECORD_STATUS,
  RECORD_STATUS_LABEL,
  GOLDMINE_LABEL,
  musicYear,
  recordLabel,
} from "../recordSchema.js";
import { useDiscogs, releaseDetails } from "../useDiscogs.js";
import SearchError from "../../shared/components/SearchError.jsx";
import ReleaseDetails from "./ReleaseDetails.jsx";

/**
 * Full-page single-record view. `cover` is the full-resolution image (ADR-4),
 * fetched by the screen. Rating, note and status are edited in sheets.
 */
export default function RecordDetail({ record, cover, onEdit, onDelete, onRate, onBack, onSetStatus, onAddDetails, onChangePhotos }) {
  const [sheet, setSheet] = useState(null); // "rating" | "notes" | "status" | null
  const headingRef = useFocusOnMount();
  // Writes here can fail (storage full, DB blocked); say so (K-06).
  const { busy, error, run } = useSaveGuard();
  const hero = cover || record.coverThumbBase64;
  const discogs = useDiscogs();
  const [fetching, setFetching] = useState(false);
  // Records stored before track lists were kept, or added by search result only.
  const canFetch = Boolean(record.discogsId) && !record.tracks?.length;

  const fetchDetails = async () => {
    setFetching(true);
    const release = await discogs.getRelease(record.discogsId);
    if (release) {
      await run(() => onAddDetails(releaseDetails(release)), "Klarte ikke å lagre detaljene. Prøv igjen.");
    }
    setFetching(false);
  };
  const release = [musicYear(record), record.label, record.catalogNumber, record.country]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="sub">
      <TopBar onNav={onBack} />
      <div className="sub-body">
        <PhotoGallery
          kind="rec"
          name={recordLabel(record)}
          main={hero}
          photoIds={record.photoIds}
          onChange={onChangePhotos}
        />

        <div className="ident">
          <h1 className="t-title" ref={headingRef} tabIndex={-1}>
            {record.title || "Uten tittel"}
          </h1>
          <p>{record.artist || "Ukjent artist"}</p>
          {release && <p className="t-meta soft">{release}</p>}
        </div>

        <div className="stats">
          <button type="button" className="stat" aria-haspopup="dialog" onClick={() => setSheet("rating")}>
            <span className="t-small soft">Vurdering</span>
            <span className="stat-value t-num">{record.myRating ?? "–"}</span>
            <span className="t-small stat-link">{record.myRating != null ? "Endre" : "Sett vurdering"}</span>
          </button>
          <div className="stat">
            <span className="t-small soft">Tilstand</span>
            <span className="stat-value t-num">{record.mediaCondition ?? "–"}</span>
            <span className="t-small soft">
              {record.sleeveCondition ? `Omslag ${record.sleeveCondition}` : "Plate"}
            </span>
          </div>
          <button type="button" className="stat" aria-haspopup="dialog" onClick={() => setSheet("status")}>
            <span className="t-small soft">Status</span>
            <span className="stat-value stat-text">{RECORD_STATUS_LABEL[record.status]}</span>
            <span className="t-small stat-link">Endre</span>
          </button>
        </div>

        <section className="sec" aria-labelledby="notes-title">
          <div className="sec-head">
            <h2 id="notes-title" className="t-name">
              Notat
            </h2>
            <button type="button" className="btn-text" aria-haspopup="dialog" onClick={() => setSheet("notes")}>
              {record.myNotes ? "Rediger" : "Skriv notat"}
            </button>
          </div>
          {record.myNotes ? <p className="pre-wrap">{record.myNotes}</p> : <p className="soft">Ingen notat ennå.</p>}
        </section>

        {record.status === RECORD_STATUS.WISH && (
          <section className="sec" aria-labelledby="shops-title">
            <div className="sec-head">
              <h2 id="shops-title" className="t-name">
                Finn i butikk
              </h2>
            </div>
            <StoreLinks record={record} />
          </section>
        )}

        {record.pressingNote && (
          <section className="sec" aria-labelledby="pressing-title">
            <div className="sec-head">
              <h2 id="pressing-title" className="t-name">
                Om pressingen
              </h2>
            </div>
            <p className="pre-wrap">{record.pressingNote}</p>
          </section>
        )}

        {(record.tracks?.length > 0 || record.credits?.length > 0 || record.companies?.length > 0) && (
          <section className="sec" aria-label="Spor og pressing">
            <ReleaseDetails data={record} />
          </section>
        )}

        {canFetch && (
          <section className="sec stack-xs">
            <button type="button" className="btn btn-secondary btn-block" onClick={fetchDetails} disabled={fetching}>
              {fetching ? "Henter…" : "Hent sporliste og detaljer fra Discogs"}
            </button>
            <SearchError error={discogs.error} service="Discogs" role="alert" />
            {error && !discogs.error && (
              <p className="error-text" role="alert">
                {error}
              </p>
            )}
          </section>
        )}

        <Facts
          rows={[
            ["Format", (record.formats || []).join(", ")],
            ["Utgivelsesår", record.releaseYear],
            ["Utgitt", record.releasedDate?.length === 10 ? formatDate(record.releasedDate) : null],
            [
              "Originalår",
              record.originalYear && record.originalYear !== record.releaseYear ? record.originalYear : null,
            ],
            ["Sjanger", (record.genres || []).join(", ")],
            ["Stil", (record.styles || []).join(", ")],
            ["Platetilstand", record.mediaCondition ? GOLDMINE_LABEL[record.mediaCondition] : null],
            ["Omslagstilstand", record.sleeveCondition ? GOLDMINE_LABEL[record.sleeveCondition] : null],
            ["Tilstandsnotat", record.conditionNotes],
            ["Kjøpt for", record.purchasePriceNOK != null ? formatKr(record.purchasePriceNOK) : null],
            ["Kjøpsdato", formatDate(record.purchaseDate) ?? record.purchaseDate],
            ["Kjøpt hos", record.purchasePlace],
            ["Anskaffet", formatDate(record.acquiredAt)],
            ["Hylleplass", record.storageLocation],
            ["Avspillinger", record.plays > 0 ? record.plays : null],
            ["Antatt verdi", record.estimatedValueNOK != null ? formatKr(record.estimatedValueNOK) : null],
            ["Strekkode", record.barcode],
            ["Lagt til", formatDate(record.addedAt)],
          ]}
        />

        {record.discogsUrl && (
          <div className="menu menu-gap">
            <ExternalLink href={record.discogsUrl}>Se utgivelsen på Discogs</ExternalLink>
          </div>
        )}
      </div>

      <DetailActions
        onEdit={() => onEdit(record)}
        onDelete={() => onDelete(record.id)}
        text={{
          remove: "Slett plata",
          confirmTitle: "Slette plata?",
          confirmBody: `«${recordLabel(record)}» slettes for godt, med vurdering, notat og bilder. Det kan ikke angres.`,
          keep: "Behold plata",
          failed: "Klarte ikke å slette plata. Prøv igjen.",
        }}
      />

      {(sheet === "rating" || sheet === "notes") && (
        <RatingSheet
          rating={record.myRating}
          notes={record.myNotes}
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
              value={record.status}
              disabled={busy}
              onChange={(status) =>
                status !== record.status && run(() => onSetStatus(status), "Klarte ikke å endre status. Prøv igjen.")
              }
              options={[
                { value: RECORD_STATUS.OWNED, label: RECORD_STATUS_LABEL[RECORD_STATUS.OWNED] },
                { value: RECORD_STATUS.WISH, label: RECORD_STATUS_LABEL[RECORD_STATUS.WISH] },
              ]}
            />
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
