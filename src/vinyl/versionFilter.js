// Narrowing a long list of pressings by what the user can read off the disc.

// Catalog numbers are written with and without spaces and dashes ("SHVL 804",
// "SHVL-804"), so punctuation is ignored on both sides.
const fold = (v) => String(v ?? "").toLowerCase().replace(/[\s\-./]+/g, "");

/** Every word must be found somewhere: "norway 1973" or "shvl804". */
export function filterVersions(versions, query) {
  const words = String(query ?? "").trim().split(/\s+/).map(fold).filter(Boolean);
  if (!words.length) return versions;
  const whole = fold(query);
  return versions.filter((v) => {
    const fields = [v.year, v.country, v.label, v.catalogNumber, ...(v.formats || [])].map(fold);
    // A catalog number typed with its space ("SHVL 804") is one value, not two words.
    if (fold(v.catalogNumber).includes(whole)) return true;
    return words.every((w) => fields.some((f) => f.includes(w)));
  });
}
