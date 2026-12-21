// "Hent spor og spilletid": fills the track list and the first-release year on records
// that lack them, one record at a time, from Discogs with the owner's own token.
// Pure: no React and no network of its own; the caller hands in the lookups and the save.

/** The fields only a full release carries; also used to fill in an older record. */
export function releaseDetails(release) {
  return {
    releasedDate: release.releasedDate ?? "",
    tracks: release.tracks ?? [],
    credits: release.credits ?? [],
    companies: release.companies ?? [],
    runouts: release.runouts ?? [],
    releaseNotes: release.notes ?? "",
    discogsMasterId: release.masterId || null,
  };
}

/** Records the batch can help: on Discogs, and lacking tracks or (with a known master) the original year. */
export function needsFill(record) {
  if (!record?.discogsId) return false;
  if (!record.tracks?.length) return true;
  return record.originalYear == null && record.discogsMasterId != null;
}

/**
 * What to add to a record, and only that: a field the record already holds is never
 * replaced. `release` is a projected Discogs release, `masterYear` the master's year
 * or null. Null when there is nothing to add.
 */
export function fillPatch(record, release, masterYear) {
  const patch = {};
  if (release) {
    if (!record.tracks?.length && release.tracks?.length) patch.tracks = release.tracks;
    if (record.discogsMasterId == null && release.masterId) patch.discogsMasterId = release.masterId;
  }
  const year = Number.isInteger(masterYear) ? masterYear : null;
  // A master is the first pressing: a year after the pressing in hand is a mismatch.
  if (record.originalYear == null && year && (record.releaseYear == null || year <= record.releaseYear)) {
    patch.originalYear = year;
  }
  return Object.keys(patch).length ? patch : null;
}

/** Errors after which the next record would fail the same way. */
export function isFatal(err) {
  const code = err?.code;
  return code === 401 || code === 403 || code === 429 || code === "network" || code === "not_configured" || err?.reason === "discogs_blocked";
}

const sleep = (ms, signal) =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortError());
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => { clearTimeout(timer); reject(abortError()); }, { once: true });
  });

function abortError() {
  const e = new Error("aborted");
  e.name = "AbortError";
  return e;
}

/**
 * Walks the records in order. At most one Discogs call per `gapMs`. Each record is
 * saved as soon as it is read, so cancelling keeps what is done. `update(id, make)`
 * re-reads the stored record, applies `make(fresh)` (a patch or null) and saves;
 * it resolves to true when something was written.
 *
 * Resolves to { filled, failed, unchanged, stopped, cancelled }: `stopped` is the
 * error that made the run give up, if any.
 */
export async function runFill({ records, getRelease, getMaster, update, signal, onProgress, gapMs = 1000, wait = sleep, now = Date.now }) {
  const out = { filled: 0, failed: 0, unchanged: 0, stopped: null, cancelled: false };
  let lastCall = -Infinity;
  let failedInARow = 0;

  async function call(fn) {
    const gap = lastCall + gapMs - now();
    if (gap > 0) await wait(gap, signal);
    if (signal?.aborted) throw abortError();
    lastCall = now();
    return fn(signal);
  }

  for (let i = 0; i < records.length; i++) {
    const record = records[i];
    onProgress?.({ index: i, total: records.length, record, ...out });
    try {
      let release = null;
      let masterId = record.discogsMasterId ?? null;
      if (!record.tracks?.length || masterId == null) {
        release = await call((s) => getRelease(record.discogsId, s));
        masterId = masterId ?? release?.masterId ?? null;
      }
      let masterYear = null;
      if (record.originalYear == null && masterId != null) {
        masterYear = (await call((s) => getMaster(masterId, s)))?.year ?? null;
      }
      const changed = await update(record.id, (fresh) => fillPatch(fresh, release, masterYear));
      if (changed) out.filled++;
      else out.unchanged++;
      failedInARow = 0;
    } catch (e) {
      if (e?.name === "AbortError") {
        out.cancelled = true;
        break;
      }
      out.failed++;
      failedInARow++;
      if (isFatal(e) || failedInARow >= 5) {
        out.stopped = e;
        break;
      }
    }
  }
  onProgress?.({ index: records.length, total: records.length, record: null, ...out, finished: true });
  return out;
}
