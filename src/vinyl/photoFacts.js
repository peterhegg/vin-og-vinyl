// What the app does with a photo lookup's answer. Pure, so it runs in Node tests.

import { validateProductCode } from "../shared/barcode/ean.js";

/** The barcode read off a photo, or null: a misread digit fails the check digit. */
export const readBarcode = (seen) => validateProductCode(seen?.barcode)?.code ?? null;

/** The name to search for: "artist title". */
export const readName = (seen) => [seen?.artist, seen?.title].filter(Boolean).join(" ");

/** What was read, as fields for the form when the record is entered by hand. */
export function fieldsFromPhoto(seen) {
  const year = Number(/^(19|20)\d{2}$/.exec(seen?.year ?? "")?.[0]);
  return Object.fromEntries(
    Object.entries({
      artist: seen?.artist,
      title: seen?.title,
      catalogNumber: seen?.catalogNumber,
      label: seen?.label,
      country: seen?.country,
      releaseYear: year || null,
      barcode: readBarcode(seen),
    }).filter(([, value]) => value)
  );
}

const PHOTO_ERRORS = {
  vision_daily_limit: "Dagens grense for bildeoppslag er nådd. Søk på katalognummer i stedet.",
  vision_monthly_limit: "Månedens grense for bildeoppslag er nådd. Søk på katalognummer i stedet.",
  vision_no_credit: "Det er ikke mer kreditt på Anthropic-kontoen.",
  vision_auth: "Anthropic godtar ikke nøkkelen som ligger i søketjenesten.",
  vision_off: "Bildeoppslag er slått av.",
  vision_refused: "Bildet ble avvist. Prøv et annet bilde, eller søk på navn.",
  invalid_images: "Klarte ikke å bruke bildet. Ta et nytt og prøv igjen.",
  rate_limited: "For mange forsøk på kort tid. Vent et minutt.",
  upstream_rate_limited: "For mange forsøk på kort tid. Vent et minutt.",
  upstream_timeout: "Bildeoppslaget tok for lang tid. Prøv igjen.",
};

export function photoErrorText(err) {
  if (err?.code === "network") return "Fikk ikke kontakt med søketjenesten. Sjekk at du er på nett.";
  return PHOTO_ERRORS[err?.reason] ?? "Klarte ikke å lese bildet. Prøv igjen, eller søk på katalognummer.";
}
