import { useCallback, useEffect, useRef, useState } from "react";
import { setLeaveGuard } from "./useNav.js";

const sameValue = (x, y) =>
  x === y || (Array.isArray(x) && Array.isArray(y) && x.length === y.length && x.every((v, i) => v === y[i]));

/**
 * Same values, field by field. Edits replace values, so this is enough; lists
 * (a record's formats) compare by content, so ticking a box on and off again
 * leaves the form clean.
 */
export function sameFields(a, b) {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) if (!sameValue(a[k], b[k])) return false;
  return true;
}

/**
 * Keeps a half-filled form from being thrown away by Android's back gesture or
 * by "Avbryt" (Q1-06). While `dirty`, a back navigation is undone and `asking`
 * turns true, so the form can show LeaveFormSheet.
 *
 * `release()` goes right before a save that navigates away (and `hold()` if the
 * save fails), so the guard does not stop the form's own way out.
 */
export function useLeaveGuard(dirty, onCancel) {
  const [asking, setAsking] = useState(false);
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const releasedRef = useRef(false);

  useEffect(() => {
    const guard = () => {
      if (!dirtyRef.current || releasedRef.current) return false;
      setAsking(true);
      return true;
    };
    setLeaveGuard(guard);
    return () => setLeaveGuard(null, guard);
  }, []);

  const release = useCallback(() => {
    releasedRef.current = true;
  }, []);
  const hold = useCallback(() => {
    releasedRef.current = false;
  }, []);

  const cancel = useCallback(() => {
    if (dirtyRef.current) setAsking(true);
    else onCancel();
  }, [onCancel]);

  const discard = useCallback(() => {
    releasedRef.current = true;
    setAsking(false);
    onCancel();
  }, [onCancel]);

  const keepEditing = useCallback(() => setAsking(false), []);

  return { asking, cancel, discard, keepEditing, release, hold };
}
