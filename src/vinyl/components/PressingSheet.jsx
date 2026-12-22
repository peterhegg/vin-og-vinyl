import Sheet from "../../shared/components/Sheet.jsx";
import Facts from "../../shared/components/Facts.jsx";
import ExternalLink from "../../shared/components/ExternalLink.jsx";
import SearchError from "../../shared/components/SearchError.jsx";
import { splitCombinedTitle } from "../useDiscogs.js";
import { recordsOfAlbum } from "../../shared/localMatch.js";
import { pressingFacts } from "../recordText.js";
import { RECORD_STATUS_LABEL } from "../recordSchema.js";
import ReleaseDetails from "./ReleaseDetails.jsx";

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
        <SearchError error={error} service="Discogs" />
        {release && <ReleaseDetails data={release} />}
        {release?.community?.have > 0 && (
          <p className="t-meta soft">
            På Discogs: {release.community.have} har denne utgaven, {release.community.want} ønsker seg den
            {release.community.rating != null &&
              `, vurdert ${release.community.rating.toLocaleString("nb-NO", { maximumFractionDigits: 1 })} av 5`}
            .
          </p>
        )}
        {release && !release.runouts?.length && (
          <p className="hint">Discogs har ingen matriksnumre for denne utgaven.</p>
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
