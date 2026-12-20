import Icon from "../../shared/components/Icon.jsx";
import Rating from "../../shared/components/Rating.jsx";
import { recordBadge, recordFacts } from "../recordText.js";

const Cover = ({ record, className }) =>
  record.coverThumbBase64 ? (
    <span className={className}>
      <img src={record.coverThumbBase64} alt="" />
    </span>
  ) : (
    <span className={`${className} thumb-empty`}>
      <Icon name="vinyl" />
    </span>
  );

/** One record in a list. Renders the inline thumbnail only (ADR-4). */
export default function RecordRow({ record, onOpen }) {
  const facts = recordFacts(record);
  const badge = recordBadge(record);

  return (
    <button type="button" className="row" onClick={() => onOpen(record)}>
      <Cover record={record} className="thumb thumb-rec" />
      <span className="row-name t-name">{record.title || "Uten tittel"}</span>
      <span className="row-meta">
        <span>{record.artist || "Ukjent artist"}</span>
      </span>
      <span className="row-side">
        <Rating value={record.myRating} />
      </span>
      {(facts || badge) && (
        <span className="row-foot">
          <span>{facts}</span>
          {badge && <span className="badge">{badge}</span>}
        </span>
      )}
    </button>
  );
}

/** The same record as a cover in the grid view. */
export function RecordCell({ record, onOpen }) {
  const badge = recordBadge(record);
  return (
    <button type="button" className="cell" onClick={() => onOpen(record)}>
      <span className="cell-cover-wrap">
        <Cover record={record} className="cell-cover" />
        {badge && <span className="badge">{badge}</span>}
        <Rating value={record.myRating} />
      </span>
      <span className="cell-title t-label">{record.title || "Uten tittel"}</span>
      <span className="cell-artist t-small soft">{record.artist || "Ukjent artist"}</span>
    </button>
  );
}
