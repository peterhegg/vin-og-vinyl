import { useEffect, useRef } from "react";

/**
 * Bottom sheet asking whether to throw away unsaved changes (Q1-06). A sheet,
 * not window.confirm, which looks foreign in an installed app. "Fortsett å
 * redigere" is the default: it has focus, and Escape or a tap outside means it.
 */
export default function LeaveFormSheet({ onKeepEditing, onDiscard }) {
  const keepRef = useRef(null);

  useEffect(() => {
    keepRef.current?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onKeepEditing();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onKeepEditing]);

  return (
    <div className="sheet-backdrop" onClick={onKeepEditing}>
      <div
        className="sheet"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="leave-form-title"
        onClick={(e) => e.stopPropagation()}
      >
        <p id="leave-form-title" className="sheet-title">
          Forkaste endringene?
        </p>
        <p className="hint" style={{ margin: 0 }}>
          Det du har skrevet i skjemaet, er ikke lagret.
        </p>
        <button ref={keepRef} type="button" className="btn btn-primary" onClick={onKeepEditing}>
          Fortsett å redigere
        </button>
        <button type="button" className="btn btn-danger" onClick={onDiscard}>
          Forkast endringene
        </button>
      </div>
    </div>
  );
}
