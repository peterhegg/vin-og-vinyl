import { useEffect, useState } from "react";
import {
  DISCOGS_TOKEN_EVENT,
  getDiscogsToken,
  getDiscogsUser,
  saveDiscogsToken,
  verifyDiscogsToken,
} from "../../vinyl/discogsDirect.js";

const read = () => ({ hasToken: Boolean(getDiscogsToken()), user: getDiscogsUser() });

/**
 * The owner's own Discogs token, kept on this phone only. With it, vinyl search
 * goes straight to Discogs and gets the phone's own request budget.
 */
export default function DiscogsTokenSettings() {
  const [state, setState] = useState(read);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [removed, setRemoved] = useState(false);

  useEffect(() => {
    const sync = () => setState(read());
    window.addEventListener(DISCOGS_TOKEN_EVENT, sync);
    return () => window.removeEventListener(DISCOGS_TOKEN_EVENT, sync);
  }, []);

  async function handleSave(e) {
    e.preventDefault();
    const token = draft.trim();
    if (!token || busy) return;
    setBusy(true);
    setError(null);
    try {
      const username = await verifyDiscogsToken(token);
      saveDiscogsToken(token, username);
      setDraft("");
    } catch (err) {
      setError(
        err.code === "network"
          ? "Du ser ut til å være uten nett. Prøv igjen når du er på nett."
          : "Discogs godtok ikke tokenet. Sjekk at du kopierte hele, eller lag et nytt."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="field">
      <label htmlFor="discogs-token">Discogs-søk</label>
      {state.hasToken ? (
        <>
          <p className="hint" style={{ margin: 0 }}>
            Vinylsøket går rett fra denne telefonen til Discogs
            {state.user ? <> som <strong>{state.user}</strong></> : null}.
          </p>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              saveDiscogsToken(null);
              setRemoved(true);
            }}
          >
            Fjern Discogs-token
          </button>
        </>
      ) : (
        <form className="stack" onSubmit={handleSave}>
          {/* Q1-02: removing it here does not revoke it at Discogs. */}
          {removed && (
            <p className="hint" role="status" style={{ margin: 0 }}>
              Tokenet er fjernet fra telefonen, men virker fortsatt hos Discogs. Skal du ikke bruke det
              igjen, slett det også under discogs.com/settings/developers.
            </p>
          )}
          <p className="hint" style={{ margin: 0 }}>
            Vinylsøket deler kø med mange andre og blir ofte avvist. Med ditt eget token
            søker telefonen direkte. Lag et under{" "}
            <a href="https://www.discogs.com/settings/developers" target="_blank" rel="noopener noreferrer" style={{ color: "var(--accent)" }}>
              discogs.com/settings/developers
            </a>{" "}
            («Generate new token») og lim det inn her. Det lagres bare på denne telefonen.
          </p>
          <input
            id="discogs-token"
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Personal access token"
          />
          {error && <p className="error-text" style={{ margin: 0 }}>{error}</p>}
          <button type="submit" className="btn btn-primary" disabled={!draft.trim() || busy}>
            {busy ? "Sjekker hos Discogs …" : "Lagre token"}
          </button>
        </form>
      )}
    </div>
  );
}
