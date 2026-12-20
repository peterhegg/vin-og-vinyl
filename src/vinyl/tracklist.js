// Playing time and sides, from the positions and durations Discogs gives.

/** "4:32" or "1:02:10" → seconds; null when missing or unreadable. */
export function toSeconds(duration) {
  const m = /^(?:(\d{1,2}):)?(\d{1,3}):([0-5]\d)$/.exec(String(duration ?? "").trim());
  return m ? Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) : null;
}

export function formatSeconds(total) {
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

/** "A1", "B", "C2a" → the side letter; CD-like "3" or "1-2" has none. */
const sideOf = (position) => /^([A-Z]{1,2})(?:[-.]?\d+)?[a-z]?$/.exec(position)?.[1] ?? null;

/** Sum of the tracks that have a duration, and how many lack one. */
export function playingTime(tracks) {
  const timed = tracks.filter((t) => !t.heading).map((t) => toSeconds(t.duration));
  return {
    seconds: timed.reduce((sum, s) => sum + (s ?? 0), 0),
    missing: timed.filter((s) => s == null).length,
  };
}

/** "23:14", "minst 12:00 (2 spor uten tid)", or null when nothing is timed. */
export function playingTimeText(tracks) {
  const { seconds, missing } = playingTime(tracks);
  if (!seconds) return null;
  return missing ? `minst ${formatSeconds(seconds)} (${missing} spor uten tid)` : formatSeconds(seconds);
}

/** Consecutive tracks grouped by side; a heading goes with the track after it. */
export function bySide(tracks) {
  const groups = [];
  let headings = [];
  for (const t of tracks) {
    if (t.heading) {
      headings.push(t);
      continue;
    }
    const side = sideOf(t.position);
    let group = groups[groups.length - 1];
    if (!group || group.side !== side) groups.push((group = { side, tracks: [] }));
    group.tracks.push(...headings, t);
    headings = [];
  }
  if (headings.length) groups.push({ side: null, tracks: headings });
  return groups;
}
