// What the evening eats, what wine goes with it, and what to buy.

import { foldText } from "../shared/localMatch.js";
import { STYLE } from "./serving.js";

const S = STYLE;

/** `pairing` are the words Vinmonopolet uses in `foodPairing` (folded when compared). */
export const FOOD = [
  { id: "snacks", label: "Snacks", styles: [S.SPARKLING, S.WHITE_LIGHT, S.ROSE], pairing: ["apéritif", "aperitif"] },
  { id: "cheese", label: "Ost", styles: [S.WHITE_FULL, S.RED_MID, S.RED_FULL, S.DESSERT], pairing: ["ost"] },
  { id: "charcuterie", label: "Spekemat", styles: [S.RED_LIGHT, S.RED_MID, S.ROSE], pairing: ["lyst kjøtt", "svinekjøtt"] },
  { id: "seafood", label: "Skalldyr", styles: [S.SPARKLING, S.WHITE_LIGHT], pairing: ["skalldyr"] },
  { id: "fish", label: "Fisk", styles: [S.WHITE_LIGHT, S.WHITE_FULL, S.ROSE], pairing: ["fisk"] },
  { id: "chicken", label: "Kylling", styles: [S.WHITE_FULL, S.RED_LIGHT], pairing: ["lyst kjøtt", "småvilt og fugl"] },
  { id: "pork", label: "Svin", styles: [S.RED_LIGHT, S.RED_MID, S.WHITE_FULL], pairing: ["svinekjøtt"] },
  { id: "beef", label: "Storfe", styles: [S.RED_MID, S.RED_FULL], pairing: ["storfe"] },
  { id: "lamb", label: "Lam", styles: [S.RED_MID, S.RED_FULL], pairing: ["lam og sau", "lam"] },
  { id: "game", label: "Vilt", styles: [S.RED_FULL], pairing: ["storvilt", "småvilt og fugl"] },
  { id: "pasta", label: "Pasta og pizza", styles: [S.RED_LIGHT, S.RED_MID], pairing: [] },
  { id: "vegetarian", label: "Vegetar", styles: [S.WHITE_LIGHT, S.WHITE_FULL, S.ROSE, S.RED_LIGHT], pairing: ["grønnsaker"] },
  { id: "spicy", label: "Krydret / asiatisk", styles: [S.WHITE_LIGHT, S.ROSE], pairing: [] },
  { id: "dessert", label: "Dessert", styles: [S.DESSERT, S.SPARKLING], pairing: ["dessert", "kake", "frukt"] },
];

export const foodById = (id) => FOOD.find((f) => f.id === id) ?? null;

/** Foods that are a meal in themselves: with one of these, cheese is a side. */
const MEALS = new Set(["seafood", "fish", "chicken", "pork", "beef", "lamb", "game", "pasta", "vegetarian", "spicy"]);

/** 0, 2, 3 or 5: +3 for a pairing word, +2 when the style suits a chosen food. */
export function foodScore(wine, style, foodIds) {
  const foods = foodIds.map(foodById).filter(Boolean);
  if (!foods.length) return 0;
  const text = foldText(wine.foodPairing ?? "");
  let points = 0;
  if (text && foods.some((f) => f.pairing.some((p) => text.includes(foldText(p))))) points += 3;
  if (foods.some((f) => f.styles.includes(style))) points += 2;
  return points;
}

/** To the nearest 50 g, at least 50. */
const grams = (n) => Math.max(50, Math.round(n / 50) * 50);

/**
 * What to put out, with amounts for `guests`. Cheese is 50 g each as a snack and
 * 100 g when nothing else is a meal; cured meats 50 / 80 g.
 * `wineStyles` lets the hard cheese go with the full red and the soft one with a full white.
 */
export function snacksFor(foodIds, guests, wineStyles = []) {
  const ids = foodIds.length ? foodIds : ["snacks"];
  const meal = ids.some((id) => MEALS.has(id));
  const out = [];
  const nuts = ids.includes("snacks") || (!meal && !ids.includes("cheese") && !ids.includes("charcuterie") && !ids.includes("dessert"));
  if (nuts) {
    out.push({ name: "Saltede mandler og oliven", amount: `${grams(30 * guests)} g av hver`, forStyle: S.SPARKLING });
    if (ids.includes("snacks")) out.push({ name: "Potetgull", amount: `${grams(30 * guests)} g` });
  }
  if (ids.includes("cheese")) {
    const per = meal ? 50 : 100;
    const full = wineStyles.includes(S.RED_FULL);
    const white = wineStyles.includes(S.WHITE_FULL);
    const detail = [full && "lagret hard ost", white && "mild hvitmuggost", "en mild"].filter(Boolean).slice(0, 3).join(", ");
    out.push({ name: "Ost, 3 sorter", amount: `${grams(per * guests)} g`, detail });
    out.push({ name: "Kjeks og druer", amount: `${Math.ceil(guests / 4)} ${Math.ceil(guests / 4) === 1 ? "pakke" : "pakker"} · ${Math.ceil(guests / 4)} ${Math.ceil(guests / 4) === 1 ? "klase" : "klaser"}` });
  }
  if (ids.includes("charcuterie")) {
    out.push({ name: "Spekemat", amount: `${grams((meal ? 50 : 80) * guests)} g`, detail: "spekeskinke og salami, pickles" });
  }
  if (ids.includes("dessert")) out.push({ name: "Mørk sjokolade", amount: `${grams(20 * guests)} g` });
  return out;
}
