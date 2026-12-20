// Retail barcode checks. Pure functions, no DOM — runnable in Node.
//
// A camera read can be off by a digit (glare, a curved bottle), and a typed code
// can be mistyped. Every product barcode carries a check digit, so a code that
// fails it is never handed on as a result.

const digitsOnly = (s) => String(s ?? "").replace(/\D/g, "");

/** GS1 check digit for the digits before it (EAN-8, UPC-A, EAN-13, GTIN-14). */
export function gs1CheckDigit(body) {
  let sum = 0;
  // Weights alternate 3,1,3,… counted from the rightmost body digit.
  for (let i = 0; i < body.length; i++) {
    const d = body.charCodeAt(body.length - 1 - i) - 48;
    sum += d * (i % 2 === 0 ? 3 : 1);
  }
  return (10 - (sum % 10)) % 10;
}

/** UPC-E (8 digits, number system 0 or 1) expanded to its 12-digit UPC-A. */
export function expandUpcE(code) {
  const c = digitsOnly(code);
  if (c.length !== 8 || (c[0] !== "0" && c[0] !== "1")) return null;
  const ns = c[0];
  const d = c.slice(1, 7);
  const check = c[7];
  const last = d[5];
  let body;
  if (last <= "2") body = `${d[0]}${d[1]}${last}0000${d[2]}${d[3]}${d[4]}`;
  else if (last === "3") body = `${d[0]}${d[1]}${d[2]}00000${d[3]}${d[4]}`;
  else if (last === "4") body = `${d[0]}${d[1]}${d[2]}${d[3]}00000${d[4]}`;
  else body = `${d[0]}${d[1]}${d[2]}${d[3]}${d[4]}0000${last}`;
  return `${ns}${body}${check}`;
}

/**
 * Validate a scanned or typed product code. Returns `{ code, format }` with the
 * canonical digits, or null when it is not a valid EAN-13, EAN-8, UPC-A or UPC-E.
 *
 * An 8-digit code is tried as EAN-8 first (far more common on European
 * products), then as UPC-E — unless the decoder said which it read
 * (`formatHint`, e.g. "UPC-E"), since some 8-digit strings are valid as both.
 */
export function validateProductCode(raw, formatHint = null) {
  const c = digitsOnly(raw);
  const ok = (s) => gs1CheckDigit(s.slice(0, -1)) === Number(s[s.length - 1]);
  if (c.length === 13 && ok(c)) return { code: c, format: "EAN-13" };
  if (c.length === 12 && ok(c)) return { code: c, format: "UPC-A" };
  if (c.length === 8) {
    const upcA = expandUpcE(c);
    const upcE = upcA && ok(upcA) ? { code: c, format: "UPC-E" } : null;
    if (/upc.?e/i.test(formatHint ?? "")) return upcE;
    if (ok(c)) return { code: c, format: "EAN-8" };
    return upcE;
  }
  return null;
}

/** Why a typed code is rejected, as a sentence for the user. */
export function productCodeProblem(raw) {
  const c = digitsOnly(raw);
  if (!c) return "Skriv tallene under strekkoden.";
  if (![8, 12, 13].includes(c.length)) {
    return `Strekkoder har 8, 12 eller 13 siffer. Du har skrevet ${c.length}.`;
  }
  if (!validateProductCode(c)) return "Kontrollsifferet stemmer ikke. Sjekk at tallene er riktige.";
  return null;
}
