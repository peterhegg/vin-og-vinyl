import { useId, useRef } from "react";
import Sheet from "./Sheet.jsx";

/**
 * Bottom sheet asking whether to throw away unsaved changes (Q1-06). A sheet,
 * not window.confirm, which looks foreign in an installed app. "Fortsett å
 * redigere" is the default: it has focus, and Escape, the back gesture or a
 * tap outside means it.
 */
export default function LeaveFormSheet({ onKeepEditing, onDiscard }) {
  const keepRef = useRef(null);
  const bodyId = useId();

  return (
    <Sheet
      title="Forkaste endringene?"
      role="alertdialog"
      onClose={onKeepEditing}
      initialFocusRef={keepRef}
      describedBy={bodyId}
      foot={
        <>
          <button ref={keepRef} type="button" className="btn btn-primary btn-block" onClick={onKeepEditing}>
            Fortsett å redigere
          </button>
          <button type="button" className="btn btn-secondary btn-block" onClick={onDiscard}>
            Forkast endringene
          </button>
        </>
      }
    >
      <div className="sheet-body">
        <p id={bodyId}>Det du har skrevet i skjemaet, er ikke lagret.</p>
      </div>
    </Sheet>
  );
}
