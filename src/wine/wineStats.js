// What the statistics screen says about the wines. Pure, so it can be run in Node.

import { inCellar, inMyWines, onWishList } from "./wineSchema.js";
import { countValues, ratingSummary, valueSummary } from "../shared/stats.js";

export const DRINK = {
  PAST: "past",
  THIS_YEAR: "thisYear",
  READY: "ready",
  WAIT: "wait",
  UNSET: "unset",
};

export const DRINK_LABEL = {
  [DRINK.PAST]: "Over vinduet",
  [DRINK.THIS_YEAR]: "Siste år i vinduet",
  [DRINK.READY]: "Klar nå",
  [DRINK.WAIT]: "Bør lagres",
  [DRINK.UNSET]: "Uten drikkevindu",
};

/** Where `year` falls in the wine's drinking window. */
export function drinkState(wine, year) {
  const { drinkFrom, drinkBy } = wine;
  if (drinkFrom == null && drinkBy == null) return DRINK.UNSET;
  if (drinkBy != null && drinkBy < year) return DRINK.PAST;
  if (drinkFrom != null && drinkFrom > year) return DRINK.WAIT;
  if (drinkBy === year) return DRINK.THIS_YEAR;
  return DRINK.READY;
}

/**
 * A wine that is only on the wish list is not part of the collection: it is only
 * counted. Distributions count wines; value and drinking window count the bottles
 * in stock.
 */
export function wineStats(wines, year = new Date().getFullYear()) {
  const own = wines.filter((w) => inCellar(w) || inMyWines(w));
  const cellar = own.filter(inCellar);
  const bottles = cellar.reduce((sum, w) => sum + w.quantity, 0);

  const byState = new Map(Object.values(DRINK).map((s) => [s, 0]));
  for (const w of cellar) {
    const state = drinkState(w, year);
    byState.set(state, byState.get(state) + w.quantity);
  }

  // What to open first: the oldest end of window at the top.
  const due = cellar
    .filter((w) => [DRINK.PAST, DRINK.THIS_YEAR].includes(drinkState(w, year)))
    .sort((a, b) => a.drinkBy - b.drinkBy);

  return {
    count: own.length,
    wish: wines.filter(onWishList).length,
    wishOnly: wines.length - own.length,
    bottles,
    wantAgain: own.filter((w) => w.wantAgain).length,
    rating: ratingSummary(own, (w) => w.myScore),
    value: valueSummary(cellar, (w) => w.priceNOK, (w) => w.quantity),
    drink: {
      year,
      due,
      // Nothing to say when no bottle has a window at all.
      known: bottles - byState.get(DRINK.UNSET),
      rows: [...byState].filter(([, n]) => n > 0).map(([state, count]) => ({ label: DRINK_LABEL[state], count })),
    },
    types: countValues(own, (w) => w.type),
    countries: countValues(own, (w) => w.country),
    regions: countValues(own, (w) => w.region),
    grapes: countValues(own, (w) => w.grapes),
  };
}
