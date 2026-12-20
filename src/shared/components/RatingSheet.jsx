import { useRef, useState } from "react";
import { useSaveGuard } from "../useSaveGuard.js";
import Sheet from "./Sheet.jsx";
import RatingInput from "./RatingInput.jsx";
import LeaveFormSheet from "./LeaveFormSheet.jsx";

/**
 * Rating and note for one entry, edited where it is shown instead of through
 * the full form. `onSave(rating, notes)` writes; the sheet stays open with a
 * message if the write fails (K-06). Closing with unsaved changes asks first.
 */
export default function RatingSheet({ rating, notes, focusNotes = false, onSave, onClose }) {
  const [value, setValue] = useState(rating ?? null);
  const [text, setText] = useState(notes ?? "");
  const [asking, setAsking] = useState(false);
  const notesRef = useRef(null);
  const { busy, error, run } = useSaveGuard();

  const dirty = value !== (rating ?? null) || text !== (notes ?? "");

  const save = async () => {
    if (await run(() => onSave(value, text))) onClose();
  };

  return (
    <>
      <Sheet
        title="Min vurdering"
        onClose={() => (dirty ? setAsking(true) : onClose())}
        initialFocusRef={focusNotes ? notesRef : undefined}
        foot={
          <>
            {error && (
              <p className="error-text" role="alert">
                {error}
              </p>
            )}
            <button type="button" className="btn btn-primary btn-block" onClick={save} disabled={busy}>
              {busy ? "Lagrer…" : "Lagre"}
            </button>
          </>
        }
      >
        <div className="sheet-body">
          <RatingInput value={value} onChange={setValue} label="Vurdering" />
          <div className="field">
            <label htmlFor="rating-notes">Notat</label>
            <textarea id="rating-notes" ref={notesRef} value={text} onChange={(e) => setText(e.target.value)} />
          </div>
        </div>
      </Sheet>
      {asking && <LeaveFormSheet onKeepEditing={() => setAsking(false)} onDiscard={onClose} />}
    </>
  );
}
