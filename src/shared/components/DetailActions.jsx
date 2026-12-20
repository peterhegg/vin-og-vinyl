import { useId, useRef, useState } from "react";
import { useSaveGuard } from "../useSaveGuard.js";
import Icon from "./Icon.jsx";
import IconButton from "./IconButton.jsx";
import Sheet from "./Sheet.jsx";

/**
 * Action bar of a detail screen: "Rediger" within thumb reach, and the rarely
 * used, destructive choice behind the overflow button. Deleting takes two
 * steps and a confirmation that defaults to keeping the entry.
 *
 * `text`: { remove, confirmTitle, confirmBody, keep, failed }.
 */
export default function DetailActions({ onEdit, onDelete, text }) {
  const [step, setStep] = useState(null); // "menu" | "confirm" | null
  const keepRef = useRef(null);
  const bodyId = useId();
  const { busy, error, run } = useSaveGuard();

  return (
    <>
      <div className="actionbar">
        <div className="actionbar-row">
          <button type="button" className="btn btn-primary" onClick={onEdit}>
            <Icon name="edit" small />
            Rediger
          </button>
          <IconButton
            icon="kebab"
            label="Flere valg"
            outlined
            aria-haspopup="dialog"
            onClick={() => setStep("menu")}
          />
        </div>
      </div>

      {step === "menu" && (
        <Sheet title="Flere valg" onClose={() => setStep(null)}>
          <div className="sheet-body sheet-body-flush">
            <ul className="menu">
              <li>
                <button type="button" className="menu-row is-danger" onClick={() => setStep("confirm")}>
                  <Icon name="trash" />
                  <span className="menu-text">{text.remove}</span>
                </button>
              </li>
            </ul>
          </div>
        </Sheet>
      )}

      {step === "confirm" && (
        <Sheet
          title={text.confirmTitle}
          role="alertdialog"
          onClose={() => setStep(null)}
          initialFocusRef={keepRef}
          describedBy={bodyId}
          foot={
            <>
              {error && (
                <p className="error-text" role="alert">
                  {error}
                </p>
              )}
              <button ref={keepRef} type="button" className="btn btn-secondary btn-block" onClick={() => setStep(null)}>
                {text.keep}
              </button>
              <button
                type="button"
                className="btn btn-danger btn-block"
                disabled={busy}
                onClick={() => run(onDelete, text.failed)}
              >
                Slett for godt
              </button>
            </>
          }
        >
          <div className="sheet-body">
            <p id={bodyId}>{text.confirmBody}</p>
          </div>
        </Sheet>
      )}
    </>
  );
}
