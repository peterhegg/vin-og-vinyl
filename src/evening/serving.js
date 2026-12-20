// Style, serving order and serving advice for a wine. Pure rules, no network.

import { foldText } from "../shared/localMatch.js";

/** Serving order: lightest and coldest first. */
export const STYLE = {
  SPARKLING: "sparkling",
  WHITE_LIGHT: "white-light",
  WHITE_FULL: "white-full",
  ROSE: "rose",
  RED_LIGHT: "red-light",
  RED_MID: "red-mid",
  RED_FULL: "red-full",
  DESSERT: "dessert",
  FORTIFIED: "fortified",
};
export const STYLE_ORDER = Object.values(STYLE);

const LIGHT_GRAPES = ["gamay", "pinot noir", "spatburgunder", "zweigelt", "frappato", "trousseau"];
const FULL_GRAPES = ["nebbiolo", "cabernet sauvignon", "syrah", "shiraz", "malbec", "tannat", "monastrell", "mourvedre", "petit verdot"];
const FULL_WHITE_GRAPES = ["chardonnay", "viognier", "marsanne", "roussanne"];

/** "Fylde, 7 av 12" → 7, or null. */
export function bodyOf(wine) {
  const m = /fylde[^0-9]{0,6}(\d{1,2})\s*(?:av|\/)\s*12/i.exec(String(wine.characteristics ?? ""));
  return m ? Number(m[1]) : null;
}

/** "light" | "full" | "mid", from fullness, then grapes, then alcohol. */
function weight(wine, whiteLean = false) {
  const body = bodyOf(wine);
  if (body != null) return body <= 6 ? "light" : body >= 8 ? "full" : "mid";
  const grapes = (wine.grapes ?? []).map(foldText);
  const hasAny = (list) => grapes.some((g) => list.some((x) => g.includes(x)));
  if (hasAny(LIGHT_GRAPES) && !whiteLean) return "light";
  if (hasAny(FULL_GRAPES) && !whiteLean) return "full";
  if (whiteLean && hasAny(FULL_WHITE_GRAPES)) return "full";
  if (wine.alcoholPct != null) {
    if (wine.alcoholPct >= 14) return "full";
    if (wine.alcoholPct <= 12.5) return "light";
  }
  return "mid";
}

export function styleOf(wine) {
  switch (wine.type) {
    case "Musserende":
      return STYLE.SPARKLING;
    case "Rosévin":
      return STYLE.ROSE;
    case "Dessertvin":
      return STYLE.DESSERT;
    case "Sterkvin":
      return STYLE.FORTIFIED;
    case "Hvitvin":
      return weight(wine, true) === "full" ? STYLE.WHITE_FULL : STYLE.WHITE_LIGHT;
    default: {
      const w = weight(wine);
      return w === "light" ? STYLE.RED_LIGHT : w === "full" ? STYLE.RED_FULL : STYLE.RED_MID;
    }
  }
}

const GLASS = {
  [STYLE.SPARKLING]: "Fløyte",
  [STYLE.WHITE_LIGHT]: "Hvitvinsglass",
  [STYLE.WHITE_FULL]: "Hvitvinsglass",
  [STYLE.ROSE]: "Hvitvinsglass",
  [STYLE.RED_LIGHT]: "Burgunderglass",
  [STYLE.RED_MID]: "Rødvinsglass",
  [STYLE.RED_FULL]: "Stort rødvinsglass",
  [STYLE.DESSERT]: "Lite dessertglass",
  [STYLE.FORTIFIED]: "Lite dessertglass",
};

// tempC, fridge minutes before serving, decanter minutes.
const RULES = {
  [STYLE.SPARKLING]: { tempC: [6, 8], fridgeMin: 180, breatheMin: 0, fridgeText: "i kjøleskapet" },
  [STYLE.WHITE_LIGHT]: { tempC: [8, 10], fridgeMin: 150, breatheMin: 0, fridgeText: "i kjøleskapet" },
  [STYLE.WHITE_FULL]: { tempC: [10, 12], fridgeMin: 90, breatheMin: 0, fridgeText: "i kjøleskapet, ut 15 min før" },
  [STYLE.ROSE]: { tempC: [8, 10], fridgeMin: 150, breatheMin: 0, fridgeText: "i kjøleskapet" },
  [STYLE.RED_LIGHT]: { tempC: [13, 15], fridgeMin: 30, breatheMin: 0, fridgeText: "i kjøleskapet" },
  [STYLE.RED_MID]: { tempC: [15, 17], fridgeMin: 20, breatheMin: 30, fridgeText: "i kjøleskapet" },
  [STYLE.RED_FULL]: { tempC: [16, 18], fridgeMin: 15, breatheMin: 60, fridgeText: "i kjøleskapet" },
  [STYLE.DESSERT]: { tempC: [8, 12], fridgeMin: 120, breatheMin: 0, fridgeText: "i kjøleskapet" },
  [STYLE.FORTIFIED]: { tempC: [14, 18], fridgeMin: 0, breatheMin: 0, fridgeText: "" },
};

/**
 * Serving advice. `year` is the current year (a parameter so tests do not age).
 * A red of 15 years or more is opened just before and stands upright the day
 * before; a full red of up to 8 years gets an hour in the decanter, an older one 15 minutes.
 */
export function servingFor(wine, year = new Date().getFullYear()) {
  const style = styleOf(wine);
  const rule = RULES[style];
  const age = wine.vintage ? year - wine.vintage : null;
  const isRed = style.startsWith("red");
  let breatheMin = rule.breatheMin;
  let standUpright = false;
  if (isRed && age != null && age >= 15) {
    breatheMin = 0;
    standUpright = true;
  } else if (style === STYLE.RED_FULL && age != null && age > 8) {
    breatheMin = 15;
  }
  const fridgeMin = standUpright ? 0 : rule.fridgeMin;
  return {
    style,
    tempC: rule.tempC,
    tempText: `${rule.tempC[0]}–${rule.tempC[1]} °C`,
    fridgeMin,
    fridgeText: rule.fridgeText,
    breatheMin,
    airText: standUpright ? "Åpnes rett før, ingen karaffel" : breatheMin ? `Karaffel ${breatheMin} min` : "Ingen lufting",
    standUpright,
    glass: GLASS[style],
  };
}

export const styleRank = (style) => STYLE_ORDER.indexOf(style);

/** Readable name of a style, for the label on a serving row. */
export const STYLE_LABEL = {
  [STYLE.SPARKLING]: "Musserende",
  [STYLE.WHITE_LIGHT]: "Lett hvitvin",
  [STYLE.WHITE_FULL]: "Fyldig hvitvin",
  [STYLE.ROSE]: "Rosé",
  [STYLE.RED_LIGHT]: "Lett rødvin",
  [STYLE.RED_MID]: "Rødvin",
  [STYLE.RED_FULL]: "Fyldig rødvin",
  [STYLE.DESSERT]: "Dessertvin",
  [STYLE.FORTIFIED]: "Sterkvin",
};
