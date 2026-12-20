import Icon from "../../shared/components/Icon.jsx";
import Rating from "../../shared/components/Rating.jsx";
import { formatKr, plural } from "../../shared/format.js";
import { wineBadge, wineDot, wineTitle } from "../wineText.js";

/** One wine in a list: label thumbnail, name, type and producer, what is in stock. */
export default function WineRow({ wine, list, onOpen }) {
  const dot = wineDot(wine.type);
  const meta = [wine.type, wine.producer].filter(Boolean).join(" · ");
  const stock = [
    wine.quantity > 0 ? plural(wine.quantity, "flaske", "flasker") : null,
    wine.cellarLocation,
    wine.priceNOK != null ? formatKr(wine.priceNOK) : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const badge = wineBadge(wine, list);

  return (
    <button type="button" className="row" onClick={() => onOpen(wine)}>
      {wine.labelImageBase64 ? (
        <span className="thumb thumb-wine">
          <img src={wine.labelImageBase64} alt="" />
        </span>
      ) : (
        <span className="thumb thumb-wine thumb-empty">
          <Icon name="bottle" />
        </span>
      )}
      <span className="row-name t-name">{wineTitle(wine)}</span>
      {meta && (
        <span className="row-meta">
          {dot && <span className={`dot dot-${dot}`} />}
          <span>{meta}</span>
        </span>
      )}
      <span className="row-side">
        <Rating value={wine.myScore} />
      </span>
      {(stock || badge) && (
        <span className="row-foot">
          <span>{stock}</span>
          {badge && <span className="badge">{badge}</span>}
        </span>
      )}
    </button>
  );
}
