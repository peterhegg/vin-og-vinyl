import { useEffect, useRef, useState } from "react";
import { takeWantedConnection } from "../connect.js";
import { DEVICE_KEY_EVENT, getDeviceKey, removeDeviceKey } from "../deviceKey.js";
import { checkDeviceKey } from "../proxyClient.js";
import { usePairing } from "../usePairing.js";
import BarcodeScanner from "./BarcodeScanner.jsx";
import Icon from "./Icon.jsx";
import PairingStatus from "./PairingStatus.jsx";

/**
 * "Tilkobling" under Mer: whether this phone has a key to the Worker, the ways to
 * get one, and the way to drop it. The key is never shown.
 */
export default function DeviceKeySettings() {
  const [hasKey, setHasKey] = useState(() => Boolean(getDeviceKey()));
  // Null until the Worker has been asked about the stored key.
  const [accepted, setAccepted] = useState(null);
  const [changing, setChanging] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [draft, setDraft] = useState("");
  const pairing = usePairing();
  const { offer, cancel, step } = pairing;
  const headingRef = useRef(null);

  // Is the stored key still good? A phone without network keeps what it knows.
  useEffect(() => {
    let ctrl = null;
    const look = () => {
      ctrl?.abort();
      ctrl = new AbortController();
      const { signal } = ctrl;
      const key = getDeviceKey();
      setHasKey(Boolean(key));
      setAccepted(null);
      if (!key) return;
      checkDeviceKey(key, signal)
        .then((result) => {
          if (signal.aborted) return;
          if (result === "valid") setAccepted(true);
          else if (result === "rejected") setAccepted(false);
        })
        .catch(() => {});
    };
    look();
    window.addEventListener(DEVICE_KEY_EVENT, look);
    return () => {
      window.removeEventListener(DEVICE_KEY_EVENT, look);
      ctrl?.abort();
    };
  }, []);

  // Sent here by "Koble til": the page has just been scrolled to its top.
  useEffect(() => {
    if (!takeWantedConnection()) return;
    requestAnimationFrame(() => {
      headingRef.current?.scrollIntoView({ block: "start" });
      headingRef.current?.focus({ preventScroll: true });
    });
  }, []);

  useEffect(() => {
    if (step !== "connected") return;
    setDraft("");
    setChanging(false);
  }, [step]);

  const connected = hasKey && accepted !== false;
  const showWaysIn = !connected || changing;

  const paste = (e) => {
    e.preventDefault();
    if (draft.trim()) offer(draft);
  };
  const remove = () => {
    cancel();
    removeDeviceKey();
    setRemoving(false);
    setChanging(false);
  };

  return (
    <section className="sec sec-divided stack-md" aria-labelledby="device-key-title">
      <h2 id="device-key-title" className="t-name" ref={headingRef} tabIndex={-1}>
        Tilkobling
      </h2>
      <p className="hstack" role="status">
        <Icon name={connected ? "checkCircle" : "lock"} small />
        <strong>{connected ? "Koblet til" : "Ikke koblet til"}</strong>
      </p>
      {hasKey && accepted === false && (
        <p className="error-text">Nøkkelen på telefonen godtas ikke lenger. Lag en ny kode og koble til på nytt.</p>
      )}

      {showWaysIn && (
        <>
          <p className="hint">
            Søk, omslag og AI går gjennom en egen søketjeneste. En nøkkel på telefonen viser at det er deg.
          </p>
          <ol className="moved-steps hint">
            <li>
              Kjør <code>npm run koble-telefon</code> på Macen.
            </li>
            <li>Trykk «Skann koblingskode» her, og hold telefonen mot koden på skjermen.</li>
          </ol>
          <button type="button" className="btn btn-primary btn-block" onClick={() => setScanning(true)}>
            <Icon name="camera" small />
            Skann koblingskode
          </button>
          <form className="stack-md" onSubmit={paste}>
            <div className="field">
              <label htmlFor="device-key">Eller lim inn koblingslenken</label>
              <input
                id="device-key"
                type="password"
                autoComplete="off"
                spellCheck={false}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
              />
            </div>
            <button
              type="submit"
              className="btn btn-secondary btn-block"
              disabled={!draft.trim() || step === "checking"}
            >
              Koble til med lenken
            </button>
          </form>
          <p className="hint">Du kan også åpne koblingslenken på telefonen.</p>
        </>
      )}

      <PairingStatus pairing={pairing} />

      {connected && !changing && (
        <button type="button" className="btn btn-secondary btn-block" onClick={() => setChanging(true)}>
          Bytt nøkkel
        </button>
      )}
      {changing && connected && (
        <button
          type="button"
          className="btn-text"
          onClick={() => {
            cancel();
            setDraft("");
            setChanging(false);
          }}
        >
          Avbryt
        </button>
      )}

      {hasKey &&
        (removing ? (
          <>
            <p>
              <strong>Fjerne nøkkelen?</strong> Da virker ikke søk, omslag og AI her før du kobler til på nytt.
            </p>
            <div className="btn-wrap">
              <button type="button" className="btn btn-danger" onClick={remove}>
                Fjern nøkkelen
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setRemoving(false)}>
                Behold den
              </button>
            </div>
          </>
        ) : (
          <button type="button" className="btn-text is-danger" onClick={() => setRemoving(true)}>
            Fjern nøkkelen fra denne telefonen
          </button>
        ))}

      {scanning && (
        <BarcodeScanner
          pairing
          title="Skann koblingskode"
          onDetected={offer}
          onClose={() => setScanning(false)}
          closeOnBack
        />
      )}
    </section>
  );
}
