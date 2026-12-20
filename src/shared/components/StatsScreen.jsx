import CollectionLoadState from "./CollectionLoadState.jsx";
import SegmentedToggle from "./SegmentedToggle.jsx";
import TopBar from "./TopBar.jsx";

const OPTIONS = [
  { value: "wine", label: "Vin" },
  { value: "vinyl", label: "Vinyl" },
];

/**
 * Frame of the statistics screen: the way back, the switch between the two
 * collections and what stands in while there is nothing to count. The numbers
 * themselves are the children, one component per collection (ADR-5).
 */
export default function StatsScreen({ collection, onCollection, onBack, loading, error, empty, emptyText, children }) {
  return (
    <div className="sub">
      <TopBar title="Statistikk" onNav={onBack} />
      <div className="sub-body stats-body">
        <div className="pad">
          <SegmentedToggle options={OPTIONS} value={collection} onChange={onCollection} ariaLabel="Samling" />
        </div>
        {loading || error ? (
          <CollectionLoadState loading={loading} error={error} />
        ) : empty ? (
          <p className="empty soft">{emptyText}</p>
        ) : (
          children
        )}
      </div>
    </div>
  );
}
