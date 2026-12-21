import { useEffect, useMemo, useRef, useState } from "react";
import {
  DISCOGS_TOKEN_EVENT,
  directMaster,
  directRelease,
  getDiscogsToken,
} from "../../vinyl/discogsDirect.js";
import { needsFill, runFill } from "../../vinyl/fillTracks.js";
import { dbGetRecord } from "../../vinyl/useRecordDB.js";
import { searchErrorText } from "../searchErrors.js";

/**
 * "Hent spor og spilletid": fills track lists and first-release years on older
 * records, from Discogs with the owner's own token. One record at a time, each saved
 * as it is read, so Avbryt keeps what is done. Never replaces a field already filled.
 */
export default function FillTracks({ recordDB }) {
  const [hasToken, setHasToken] = useState(() => Boolean(getDiscogsToken()));
  const [state, setState] = useState(null); // null | { running, progress, result }
  const ctrlRef = useRef(null);
  const { records, updateRecord } = recordDB;

  useEffect(() => {
    const sync = () => setHasToken(Boolean(getDiscogsToken()));
    window.addEventListener(DISCOGS_TOKEN_EVENT, sync);
    return () => {
      window.removeEventListener(DISCOGS_TOKEN_EVENT, sync);
      ctrlRef.current?.abort();
    };
  }, []);

  const todo = useMemo(() => records.filter(needsFill), [records]);
  const running = Boolean(state?.running);

  async function start() {
    const ctrl = new AbortController();
    ctrlRef.current = ctrl;
    setState({ running: true, progress: null, result: null });
    const result = await runFill({
      records: todo,
      signal: ctrl.signal,
      getRelease: (id, signal) => directRelease(id, signal),
      getMaster: (id, signal) => directMaster(id, signal),
      // Re-read just before saving, so an edit made meanwhile is not overwritten.
      update: async (id, make) => {
        const fresh = await dbGetRecord(id);
        const patch = fresh && make(fresh);
        if (!patch) return false;
        await updateRecord({ ...fresh, ...patch });
        return true;
      },
      onProgress: (progress) => setState((s) => (s ? { ...s, progress } : s)),
    });
    setState({ running: false, progress: null, result });
  }

  const progress = state?.progress;
  const result = state?.result;

  return (
    <section className="sec sec-divided stack-md" aria-labelledby="fill-title">
      <h2 id="fill-title" className="t-name">Spor og spilletid</h2>
      <p className="hint">
        Kveldsplanen bruker spilletiden til hver plateside. Plater uten sporliste får et anslag.
        Her kan du hente sporlisten og originalåret fra Discogs for plater du la inn tidligere.
        Det du har skrevet selv blir aldri overskrevet.
      </p>
      {!hasToken ? (
        <p className="hint">Legg inn ditt Discogs-token under, så kan telefonen hente dette.</p>
      ) : todo.length === 0 && !running && !result ? (
        <p className="hint" role="status">Alle platene med Discogs-oppføring har sporliste og originalår.</p>
      ) : (
        <>
          {!running && (
            <p className="hint" role="status">
              {todo.length} {todo.length === 1 ? "plate mangler" : "plater mangler"} sporliste eller originalår.
              Det tar ca. {Math.max(1, Math.ceil((todo.length * 2) / 60))} min, og du kan avbryte når som helst.
            </p>
          )}
          {running ? (
            <>
              <p className="hint" role="status" aria-live="polite">
                Henter {Math.min((progress?.index ?? 0) + 1, progress?.total ?? 1)} av {progress?.total ?? "…"}
                {progress?.record ? ` · ${progress.record.artist} – ${progress.record.title}` : ""}
              </p>
              <button type="button" className="btn btn-secondary btn-block" onClick={() => ctrlRef.current?.abort()}>
                Avbryt
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-secondary btn-block" onClick={start} disabled={todo.length === 0}>
              Hent spor og spilletid
            </button>
          )}
        </>
      )}
      {result && !running && (
        <p className={result.stopped ? "error-text" : "hint"} role={result.stopped ? "alert" : "status"}>
          {result.cancelled ? "Avbrutt. " : ""}
          {result.filled} {result.filled === 1 ? "plate" : "plater"} oppdatert
          {result.unchanged ? `, ${result.unchanged} uten nye opplysninger hos Discogs` : ""}
          {result.failed - (result.stopped ? 1 : 0) > 0 ? `, ${result.failed - (result.stopped ? 1 : 0)} kunne ikke hentes` : ""}.
          {result.stopped ? ` ${searchErrorText(result.stopped, "Discogs", { tip: false }) ?? "Stoppet av en feil."}` : ""}
        </p>
      )}
    </section>
  );
}
