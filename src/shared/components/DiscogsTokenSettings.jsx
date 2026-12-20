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
export default function DiscogsTokenSettings({ inline = false, onSaved }) {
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
      onSaved?.();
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
    <section className={inline ? "pad stack-md" : "sec sec-divided stack-md"} aria-labelledby="discogs-title">
      <h2 id="discogs-title" className="t-name">
        {inline ? "Legg inn ditt Discogs-token" : "Discogs-søk"}
      </h2>
      {state.hasToken ? (
        <>
          <p className="hint">
            Vinylsøket går rett fra denne telefonen til Discogs
            {state.user ? <> som <strong>{state.user}</strong></> : null}.
          </p>
          <button
            type="button"
            className="btn btn-secondary btn-block"
            onClick={() => {
              saveDiscogsToken(null);
              setRemoved(true);
            }}
          >
            Fjern Discogs-token
          </button>
        </>
      ) : (
        <form className="stack-md" onSubmit={handleSave}>
          {/* Q1-02: removing it here does not revoke it at Discogs. */}
          {removed && (
            <p className="hint" role="status">
              Tokenet er fjernet fra telefonen, men virker fortsatt hos Discogs. Skal du ikke bruke det
              igjen, slett det også under discogs.com/settings/developers.
            </p>
          )}
          <p className="hint">
            Uten eget token går søket via en tjeneste som deler Discogs-kvoten med mange andre, og
            blir avvist. Med ditt eget token søker telefonen direkte. Lag et under{" "}
            <a
              className="link"
              href="https://www.discogs.com/settings/developers"
              target="_blank"
              rel="noopener noreferrer"
            >
              discogs.com/settings/developers
            </a>{" "}
            («Generate new token») og lim det inn her. Det lagres bare på denne telefonen.
          </p>
          <div className="field">
            <label htmlFor="discogs-token">Personlig token</label>
            <input
              id="discogs-token"
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "discogs-token-error" : undefined}
            />
            {error && (
              <p id="discogs-token-error" className="error-text" role="alert">
                {error}
              </p>
            )}
          </div>
          <button type="submit" className="btn btn-primary btn-block" disabled={!draft.trim() || busy}>
            {busy ? "Sjekker hos Discogs …" : "Lagre token"}
          </button>
        </form>
      )}
    </section>
  );
}
