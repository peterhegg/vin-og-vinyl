// Form-side checks for number fields. The schemas still coerce anything out of
// range to null on save; these exist so the user is told *before* that happens
// instead of a typed value silently disappearing (K-12).
//
// Each returns an error sentence, or null when the value is fine. Empty is fine:
// every number field is optional.

const isEmpty = (v) => v === "" || v == null;

export function checkYear(value, { min, max, what = "Året" }) {
  if (isEmpty(value)) return null;
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) {
    return `${what} må være et årstall mellom ${min} og ${max}.`;
  }
  return null;
}

export function checkRange(value, { min = 0, max, what }) {
  if (isEmpty(value)) return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return `${what} må være et tall.`;
  if (n < min) return min === 0 ? `${what} kan ikke være negativ.` : `${what} må være minst ${min}.`;
  if (max != null && n > max) return `${what} kan ikke være over ${max}.`;
  return null;
}

/**
 * Number fields the browser could not read. A type="number" input reports "" for
 * text it cannot parse ("12,5" where only "." is accepted), so the state holds
 * null while the field still shows what was typed, and the value would vanish on
 * save. Keyed by input id, like the other errors.
 */
export function unreadableNumbers(form) {
  const out = {};
  for (const el of form?.elements ?? []) {
    if (el.type === "number" && el.id && el.validity?.badInput) {
      out[el.id] = "Ikke et tall vi kan lese. Prøv med punktum som desimaltegn, f.eks. 12.5.";
    }
  }
  return out;
}

/** Drop the nulls: `{ field: message }` for the fields that failed. */
export function collectErrors(checks) {
  const out = {};
  for (const [field, message] of Object.entries(checks)) if (message) out[field] = message;
  return out;
}

/** Props that tie an input to its error line for screen readers. */
export function errorProps(errors, field) {
  return errors[field]
    ? { "aria-invalid": true, "aria-describedby": `${field}-error` }
    : {};
}

export const SAVE_FAILED = "Klarte ikke å lagre. Ingenting ble endret. Prøv igjen.";
