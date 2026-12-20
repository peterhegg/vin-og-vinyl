import { useRef, useState } from "react";
import { useSaveGuard } from "../useSaveGuard.js";
import Sheet from "./Sheet.jsx";
import RatingInput from "./RatingInput.jsx";
import LeaveFormSheet from "./LeaveFormSheet.jsx";

/**
 * Rating and note for one entry, edited where it is shown instead of through
 * the full form. `onSave(rating, notes)` writes; the sheet stays open with a
 * message if the write fails (K-06). Closing with unsaved changes asks first.
 * `title`, `intro` and `saveLabel` let a caller ask for a rating as part of
 * something else; closing then means that nothing happens.
 */
export default function RatingSheet({
  rating,
  notes,
  focusNotes = false,
  onSave,
  onClose,
  title = "Min vurdering",
  intro,
  saveLabel = "Lagre",
}) {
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
        title={title}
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
              {busy ? "Lagrer…" : saveLabel}
            </button>
          </>
        }
      >
        <div className="sheet-body">
          {intro && <p>{intro}</p>}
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
