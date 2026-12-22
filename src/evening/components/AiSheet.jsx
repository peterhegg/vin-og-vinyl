import { useRef, useState } from "react";
import Icon from "../../shared/components/Icon.jsx";
import Sheet from "../../shared/components/Sheet.jsx";
import KeyRequiredNotice from "../../shared/components/KeyRequiredNotice.jsx";
import { isKeyRequired } from "../../shared/searchErrors.js";
import { aiErrorText } from "../aiRequest.js";

/**
 * "Forbedre med AI": says what is sent and what is not, how many improvements are
 * left today, and runs the one round trip. `run(signal)` resolves to true when the
 * plan was improved, false when the AI had nothing better, and throws on errors.
 */
export default function AiSheet({ counts, left, daily, online, onClose, run }) {
  const [state, setState] = useState({ busy: false, error: "", nothing: false, refused: false });
  const abort = useRef(null);

  const go = async () => {
    const ctrl = new AbortController();
    abort.current = ctrl;
    setState({ busy: true, error: "", nothing: false });
    try {
      const improved = await run(ctrl.signal);
      if (improved) onClose();
      else setState({ busy: false, error: "", nothing: true });
    } catch (e) {
      if (e?.name === "AbortError") return setState({ busy: false, error: "", nothing: false });
      if (isKeyRequired(e)) return setState({ busy: false, error: "", nothing: false, refused: true });
      setState({ busy: false, error: aiErrorText(e), nothing: false });
    }
  };

  const stop = () => {
    abort.current?.abort();
    onClose();
  };

  return (
    <Sheet
      title="Forbedre med AI"
      onClose={state.busy ? stop : onClose}
      foot={
        <button type="button" className="btn btn-primary btn-block" disabled={!online || state.busy || left === 0} onClick={go}>
          <Icon name="sparkle" small />
          {state.busy ? "Forbedrer…" : "Forbedre"}
        </button>
      }
    >
      <div className="sheet-body">
        <p className="t-body">Planen sendes til Claude gjennom appens server. Svaret kommer etter 10–30 sekunder.</p>
        <div className="kv-sent t-meta">
          <div>
            <Icon name="send" />
            <span>
              <strong>Sendes:</strong> svarene dine, og navn og fakta om {counts.wines} viner og {counts.records} plater.
            </span>
          </div>
          <div>
            <Icon name="lock" />
            <span>
              <strong>Sendes ikke:</strong> notater, bilder, hvor de står, hva du betalte.
            </span>
          </div>
        </div>
        <p className="t-meta soft">
          {left != null && daily != null ? `Igjen i dag: ${left} av ${daily}. ` : ""}
          Gratisplanen står hvis noe går galt.
        </p>
        {!online && <p className="error-text" role="alert">Krever nett. Gratisplanen virker uten.</p>}
        {left === 0 && <p className="error-text" role="alert">Dagens AI-forbedringer er brukt opp. Prøv i morgen.</p>}
        {state.refused && <KeyRequiredNotice />}
        {state.error && <p className="error-text" role="alert">{state.error}</p>}
        {state.nothing && <p className="t-meta" role="status">AI ga ingen bedre plan. Gratisplanen står.</p>}
        {state.busy && <p className="t-meta soft" role="status">Venter på svar…</p>}
      </div>
    </Sheet>
  );
}
