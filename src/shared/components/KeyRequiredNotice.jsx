import { useContext } from "react";
import { ConnectContext } from "../connect.js";
import Icon from "./Icon.jsx";

/** The one message for a phone the Worker does not know, with the way to fix it. */
export default function KeyRequiredNotice() {
  const openConnection = useContext(ConnectContext);
  return (
    <section className="notice notice-inline" role="alert">
      <Icon name="lock" />
      <div className="notice-body">
        <p>
          <strong>Telefonen er ikke koblet til.</strong>
        </p>
        <p>Vinsøk, omslag og AI virker ikke før du kobler til. Samlingen din virker som før.</p>
      </div>
      <div className="notice-actions">
        <button type="button" className="btn-text" onClick={openConnection}>
          Koble til
        </button>
      </div>
    </section>
  );
}
