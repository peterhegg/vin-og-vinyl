import { useCallback, useRef, useState } from "react";
import { SAVE_FAILED } from "./validate.js";

/**
 * One write at a time (K-05) and a visible message when it fails (K-06).
 *
 * The ref, not the state, is the guard: two submits in the same tick both see
 * the old `busy` state, but the ref is set synchronously by the first.
 * `run(fn, message?)` resolves to true when `fn` succeeded; on failure the
 * message (default SAVE_FAILED) is shown and the guard reopens.
 *
 * `holdAfterSuccess` is for forms that navigate away on success: history.back()
 * lands a tick later, and a second tap in that gap would call back() twice and
 * overshoot by one screen. With it set the guard stays closed after a success.
 */
export function useSaveGuard({ holdAfterSuccess = false } = {}) {
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const run = useCallback(
    async (fn, message = SAVE_FAILED) => {
      if (busyRef.current) return false;
      busyRef.current = true;
      setBusy(true);
      setError(null);
      try {
        await fn();
        if (!holdAfterSuccess) {
          busyRef.current = false;
          setBusy(false);
        }
        return true;
      } catch (e) {
        console.error("Write failed", e);
        setError(message);
        busyRef.current = false;
        setBusy(false);
        return false;
      }
    },
    [holdAfterSuccess]
  );

  return { busy, error, run };
}
