import { useEffect } from "react";

/** A short message at the bottom, with "Angre". Goes away after `ms`. */
export default function Snackbar({ text, onUndo, onDone, ms = 5000 }) {
  useEffect(() => {
    const id = setTimeout(onDone, ms);
    return () => clearTimeout(id);
  }, [text, ms, onDone]);
  return (
    <div className="kv-snackbar" role="status">
      <span>{text}</span>
      {onUndo && (
        <button type="button" className="btn-text" onClick={onUndo}>
          Angre
        </button>
      )}
    </div>
  );
}
