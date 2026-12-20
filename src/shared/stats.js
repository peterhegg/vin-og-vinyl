// Pure helpers for the statistics screen. No domain fields, no React (ADR-5),
// so they can be run in Node.

/**
 * Count the values each item has. `pick` returns a value or an array of values;
 * an item with several counts once for each. Spelling that differs only in case
 * is one group, shown the way it was written most often.
 * Returns { rows: [{ label, count }], missing }, most frequent first.
 */
export function countValues(items, pick) {
  const groups = new Map();
  let missing = 0;
  for (const item of items) {
    const values = [pick(item)]
      .flat()
      .map((v) => String(v ?? "").trim())
      .filter(Boolean);
    if (values.length === 0) {
      missing += 1;
      continue;
    }
    const seen = new Set();
    for (const value of values) {
      const key = value.toLocaleLowerCase("nb");
      if (seen.has(key)) continue;
      seen.add(key);
      const group = groups.get(key) ?? { count: 0, spellings: new Map() };
      group.count += 1;
      group.spellings.set(value, (group.spellings.get(value) ?? 0) + 1);
      groups.set(key, group);
    }
  }
  const rows = [...groups.values()]
    .map(({ count, spellings }) => ({
      count,
      label: [...spellings].sort((a, b) => b[1] - a[1])[0][0],
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "nb"));
  return { rows, missing };
}

/** Ratings 1–10: how many of each, the average and how many are unrated. */
export function ratingSummary(items, pick) {
  const counts = Array(10).fill(0);
  let rated = 0;
  let sum = 0;
  for (const item of items) {
    const score = pick(item);
    if (!Number.isInteger(score) || score < 1 || score > 10) continue;
    counts[score - 1] += 1;
    rated += 1;
    sum += score;
  }
  return { counts, rated, unrated: items.length - rated, average: rated ? sum / rated : null };
}

/**
 * Sum of a price over the items that have one. `weight` is how many units the
 * item stands for (bottles); `priced` and `units` say how much is covered.
 */
export function valueSummary(items, price, weight = () => 1) {
  let total = 0;
  let priced = 0;
  let units = 0;
  for (const item of items) {
    const n = weight(item);
    units += n;
    const p = price(item);
    if (p == null) continue;
    priced += n;
    total += p * n;
  }
  return { total: Math.round(total), priced, units };
}

/** 7.444 → "7,4"; null → "–". */
export const formatAverage = (avg) =>
  avg == null ? "–" : avg.toLocaleString("nb-NO", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
