// Sides and playing times for the evening. Real times come from the track list;
// records without one are estimated from the format and marked as such.

import { bySide, toSeconds } from "../vinyl/tracklist.js";

/** Minutes to turn the record or swap it. */
export const CHANGE_MIN = 1;
const LP_SIDE_MIN = 20;
const MISSING_TRACK_SEC = 4 * 60;

const letter = (i) => String.fromCharCode(65 + i);

/** Side count and length from the format text: "2xLP" → 4 × 20 min, 7" → 2 × 4 min. */
function estimateFromFormats(formats) {
  const text = (formats ?? []).join(" ");
  const count = /(\d+)\s*x\s*(?:LP|12"|10"|7")/i.exec(text);
  const discs = count ? Math.min(6, Number(count[1])) : /\bbox\b/i.test(text) ? 2 : 1;
  let minutes = LP_SIDE_MIN;
  if (/7"/.test(text) && !count) minutes = 4;
  else if (/10"/.test(text)) minutes = 12;
  return Array.from({ length: discs * 2 }, (_, i) => ({ side: letter(i), minutes, estimated: true }));
}

/**
 * [{ side: "A", minutes, estimated }] in playing order. A side with an untimed
 * track counts 4 minutes for it and is marked estimated.
 */
export function sidesOf(record) {
  const timed = (record.tracks ?? []).filter((t) => !t.heading);
  if (!timed.length) return estimateFromFormats(record.formats);
  const groups = bySide(record.tracks).filter((g) => g.tracks.some((t) => !t.heading));
  const rows = groups.map((g, i) => {
    const tracks = g.tracks.filter((t) => !t.heading);
    const secs = tracks.map((t) => toSeconds(t.duration));
    const known = secs.reduce((sum, s) => sum + (s ?? 0), 0);
    const missing = secs.filter((s) => s == null).length;
    return {
      side: g.side ?? null,
      minutes: Math.max(1, Math.ceil((known + missing * MISSING_TRACK_SEC) / 60)),
      estimated: missing > 0,
      index: i,
    };
  });
  // Numbered tracks without sides (a CD-style list): one stretch, shown as the whole record.
  if (rows.every((r) => r.side == null)) {
    const total = rows.reduce((sum, r) => sum + r.minutes, 0);
    return [{ side: null, minutes: total, estimated: rows.some((r) => r.estimated) }];
  }
  return rows.map(({ index, ...r }) => ({ ...r, side: r.side ?? letter(index) }));
}

/** Total minutes of a record in the evening, with the pauses between its sides. */
export function recordMinutes(record) {
  const sides = sidesOf(record);
  return sides.reduce((sum, s) => sum + s.minutes, 0) + CHANGE_MIN * (sides.length - 1);
}

/**
 * Puts whole records one after another from `start` (minutes since midnight).
 * A record that would end more than `grace` minutes after `end` does not fit:
 * it comes back in `overflow`, untouched. Records after it are tried anyway.
 */
export function scheduleSides(records, start, end, grace = 10) {
  const placed = [];
  const overflow = [];
  let cursor = start;
  for (const record of records) {
    const sides = sidesOf(record);
    const length = sides.reduce((sum, s) => sum + s.minutes, 0) + CHANGE_MIN * (sides.length - 1);
    if (cursor >= end || cursor + length > end + grace) {
      overflow.push(record);
      continue;
    }
    for (const side of sides) {
      placed.push({ record, side: side.side, minutes: side.minutes, estimated: side.estimated, startsAt: cursor });
      cursor += side.minutes + CHANGE_MIN;
    }
  }
  return { placed, overflow, endsAt: Math.max(start, cursor - CHANGE_MIN) };
}
