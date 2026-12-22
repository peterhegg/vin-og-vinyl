/** What happens to a key that was scanned, pasted or opened as a link (usePairing). */
export default function PairingStatus({ pairing }) {
  const { step, error, canRetry, check, cancel } = pairing;
  return (
    <div className="stack-md" aria-live="polite">
      {step === "confirm" && (
        <>
          <p>
            <strong>Telefonen har en nøkkel fra før.</strong> Vil du bytte den ut med den nye?
          </p>
          <div className="btn-wrap">
            <button type="button" className="btn btn-primary" onClick={check}>
              Bytt nøkkel
            </button>
            <button type="button" className="btn btn-secondary" onClick={cancel}>
              Behold den gamle
            </button>
          </div>
        </>
      )}
      {step === "checking" && <p className="hint">Sjekker koden…</p>}
      {step === "failed" && (
        <>
          <p className="error-text">{error} Ingenting er endret på telefonen.</p>
          {canRetry && (
            <button type="button" className="btn btn-secondary btn-block" onClick={check}>
              Prøv igjen
            </button>
          )}
        </>
      )}
    </div>
  );
}
