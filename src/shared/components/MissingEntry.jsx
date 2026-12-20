import TopBar from "./TopBar.jsx";

/** A detail screen whose entry is gone (deleted, or a stale history entry). */
export default function MissingEntry({ text, onBack }) {
  return (
    <div className="sub">
      <TopBar onNav={onBack} />
      <div className="empty">
        <p className="soft">{text}</p>
      </div>
    </div>
  );
}
