// Norwegian formats for what the UI shows: decimal comma, "kr", long dates.

const NB = "nb-NO";

/** 0.75 → "0,75", 1249.5 → "1 249,5". */
export const formatNumber = (n) => Number(n).toLocaleString(NB, { maximumFractionDigits: 2 });

export const formatKr = (n) => `${formatNumber(n)} kr`;

/** ISO date or timestamp → "14. mars 2026", or null when it is not a date. */
export function formatDate(iso) {
  if (!iso) return null;
  // A bare date ("2026-03-14") is a calendar day, not midnight UTC.
  const d = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T12:00:00`) : new Date(iso);
  if (!Number.isFinite(d.getTime())) return null;
  return d.toLocaleDateString(NB, { day: "numeric", month: "long", year: "numeric" });
}

/** plural(2, "flaske", "flasker") → "2 flasker". */
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
