import { useCallback, useEffect, useRef, useState } from "react";
import { getDeviceKey, saveDeviceKey } from "./deviceKey.js";
import { keyFromText } from "./deviceKeyFormat.js";
import { checkDeviceKey } from "./proxyClient.js";

/** Answers that say nothing about the key itself: the same one can be tried again. */
const RETRYABLE = new Set(["network", "rate_limited", "other", "not_saved"]);

const RESULT_TEXT = {
  rejected:
    "Koden ble ikke godtatt. Den kan være gammel, eller høre til en annen app. Lag en ny kode på Macen og prøv igjen.",
  unsupported: "Søketjenesten kan ikke bruke koder ennå. Den må oppdateres først.",
  not_configured: "Denne utgaven av appen har ingen søketjeneste å koble til.",
  format: "Dette er ikke en koblingskode.",
  rate_limited: "For mange forsøk. Vent ett minutt og prøv igjen.",
  network: "Fikk ikke sjekket koden. Se at du er på nett, og prøv igjen.",
  not_saved: "Telefonen fikk ikke lagret nøkkelen. Sjekk at den har ledig plass, og prøv igjen.",
  other: "Søketjenesten svarte ikke som den skulle. Prøv igjen om litt.",
};

/**
 * One way in for a key, however it arrived (scanned, link, pasted): ask before a
 * stored key is replaced, check the new one with the Worker, and store it only when
 * the Worker says it is good. Until then nothing on the phone has changed.
 *
 * `step` is idle | confirm | checking | connected | failed. The key itself is never
 * part of the state, so it cannot be rendered.
 */
export function usePairing() {
  const [state, setState] = useState({ step: "idle", error: null, canRetry: false });
  const candidate = useRef(null);
  const abort = useRef(null);
  useEffect(() => () => abort.current?.abort(), []);

  const settle = (result) => {
    if (!RETRYABLE.has(result)) candidate.current = null;
    setState(
      result === "valid"
        ? { step: "connected", error: null, canRetry: false }
        : { step: "failed", error: RESULT_TEXT[result] ?? RESULT_TEXT.other, canRetry: RETRYABLE.has(result) }
    );
  };

  const check = useCallback(async () => {
    const key = candidate.current;
    if (!key) return;
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    setState({ step: "checking", error: null, canRetry: false });
    let result;
    try {
      result = await checkDeviceKey(key, ctrl.signal);
    } catch {
      return; // aborted: the screen is gone, or a newer key took over
    }
    if (ctrl.signal.aborted) return;
    settle(result === "valid" && !saveDeviceKey(key) ? "not_saved" : result);
  }, []);

  const offer = useCallback(
    (text) => {
      abort.current?.abort();
      const key = keyFromText(text);
      candidate.current = key;
      if (!key) return settle("format");
      const stored = getDeviceKey();
      if (stored && stored !== key) return setState({ step: "confirm", error: null, canRetry: false });
      check();
    },
    [check]
  );

  const cancel = useCallback(() => {
    abort.current?.abort();
    candidate.current = null;
    setState({ step: "idle", error: null, canRetry: false });
  }, []);

  return { ...state, offer, check, cancel };
}
