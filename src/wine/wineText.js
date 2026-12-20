// How a wine is written in the UI. Stored values are untouched.

import { WINE_LIST, WINE_LIST_LABEL, listsOf, onWishList } from "./wineSchema.js";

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

/** Where the wine is, in one word, for a search hit or a duplicate notice. */
export const wineListTag = (w) => WINE_LIST_LABEL[listsOf(w)[0]];

/** "Vinkjelleren og Dine viner". */
export const wineListsText = (w) => listsOf(w).map((list) => WINE_LIST_LABEL[list]).join(" og ");

/** The one badge a row may carry. `list` is the list it is shown in, if any. */
export const wineBadge = (w, list) =>
  onWishList(w) && list !== WINE_LIST.WISH ? "Ønskeliste" : w.wantAgain ? "Vil ha igjen" : null;
