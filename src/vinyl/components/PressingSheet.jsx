import Sheet from "../../shared/components/Sheet.jsx";
import Facts from "../../shared/components/Facts.jsx";
import ExternalLink from "../../shared/components/ExternalLink.jsx";
import { splitCombinedTitle } from "../useDiscogs.js";
import { recordsOfAlbum } from "../../shared/localMatch.js";
import { pressingFacts } from "../recordText.js";
import { RECORD_STATUS_LABEL } from "../recordSchema.js";

/**
 * One pressing, shown before it is picked, so it can be checked against the disc
 * in the user's hands: a record without a barcode is told apart by catalog
 * number, country and what is etched in the run-out groove.
 *
 * `hit` is what the list already knows; `release` adds the rest once it arrives.
 */
export default function PressingSheet({ records, hit, release, loading, error, picking, onPick, onVersions, onClose }) {
  const combined = splitCombinedTitle(hit.title);
  const artist = release?.artist || combined.artist;
  const title = release?.title || combined.title;
  const data = release || hit;
  const runouts = release?.runouts || [];
  const mine = recordsOfAlbum(records, { masterId: release?.masterId || hit.masterId, artist, title });

  return (
    <Sheet
      title={[artist, title].filter(Boolean).join(" – ") || "Utgave"}
      onClose={onClose}
      foot={
        <>
          <button type="button" className="btn btn-primary btn-block" onClick={onPick} disabled={loading || picking}>
            {picking ? "Henter utgivelsen…" : "Dette er min utgave"}
          </button>
          {onVersions && (
            <button type="button" className="btn btn-secondary btn-block" onClick={onVersions} disabled={picking}>
              Se alle utgaver
            </button>
          )}
        </>
      }
    >
      <div className="sheet-body">
        {mine.length > 0 && (
          <div className="stack-xs" role="status">
            <h3 className="t-label">Du har dette albumet registrert</h3>
            <ul className="stack-xs">
              {mine.map((r) => (
                <li key={r.id} className="t-meta">
                  <strong>{r.discogsId === data.id ? "Samme utgave" : "Annen utgave"}</strong> ·{" "}
                  {RECORD_STATUS_LABEL[r.status]} · {pressingFacts(r)}
                </li>
              ))}
            </ul>
          </div>
        )}
        <Facts
          className="facts facts-flush"
          rows={[
            ["Utgitt", data.year],
            ["Land", data.country],
            ["Plateselskap", data.label],
            ["Katalognummer", data.catalogNumber],
            ["Format", (data.formats || []).join(", ")],
            ["Strekkode", release?.barcode],
          ]}
        />
        {loading && <p className="hint">Henter detaljer…</p>}
        {error && <p className="error-text">{error}</p>}
        {release && (
          <div className="stack-xs">
            <h3 className="t-label">Utløpsrillen (matriks)</h3>
            {runouts.length > 0 ? (
              <>
                <p className="hint">Sammenlign med det som er risset inn mellom musikken og etiketten.</p>
                <ul className="stack-sm">
                  {runouts.map((r, i) => (
                    <li key={i}>
                      <span className="pre-wrap">{r.value}</span>
                      {r.description && <span className="t-small soft"> ({r.description})</span>}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="hint">Discogs har ingen matriksnumre for denne utgaven.</p>
            )}
          </div>
        )}
        {release?.notes && (
          <div className="stack-xs">
            <h3 className="t-label">Merknader fra Discogs</h3>
            <p className="t-meta pre-wrap">{release.notes}</p>
          </div>
        )}
        {data.id && (
          <div className="menu">
            <ExternalLink href={`https://www.discogs.com/release/${data.id}`}>
              Se bilder og mer på Discogs
            </ExternalLink>
          </div>
        )}
      </div>
    </Sheet>
  );
}
