// How a wine is written in the UI. Stored values are untouched.

import { WINE_STATUS } from "./wineSchema.js";

/** "2019 Barolo Bussia": the vintage first, as on a wine list. */
export const wineTitle = (w) => [w.vintage, w.name || "Uten navn"].filter(Boolean).join(" ");

/** CSS suffix for the type dot. The dot always sits next to the type name. */
const DOT = {
  "Rødvin": "red",
  "Hvitvin": "white",
  "Rosévin": "rose",
  "Musserende": "sparkling",
  "Dessertvin": "dessert",
  "Sterkvin": "fortified",
};
export const wineDot = (type) => DOT[type] ?? null;

/** The one badge a row may carry. */
export const wineBadge = (w) =>
  w.status === WINE_STATUS.WISH ? "Ønskeliste" : w.wantAgain ? "Vil ha igjen" : null;
