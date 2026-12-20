// How lively a record is, and which part of the evening it fits.

import { foldText } from "../shared/localMatch.js";

/**
 * Moods the evening can move through. `energy` is the range a record should sit
 * in; `styles` are Discogs styles that fit extra well. "winddown" starts at 3 and
 * falls to 1 across its part of the evening.
 */
export const MOODS = [
  { id: "calm", label: "Rolig", energy: [1, 1], styles: ["ambient", "modern classical", "minimal"] },
  { id: "reflective", label: "Ettertenksom", energy: [1, 2], styles: ["contemporary jazz", "folk", "singer/songwriter", "post rock"] },
  { id: "romantic", label: "Romantisk", energy: [2, 2], styles: ["bossa nova", "soul", "vocal", "ballad"] },
  { id: "relaxed", label: "Avslappet", energy: [2, 2], styles: ["cool jazz", "modal", "soft rock", "downtempo"] },
  { id: "social", label: "Sosial", energy: [3, 3], styles: ["soul-jazz", "pop", "hard bop", "indie rock"] },
  { id: "groove", label: "Groove", energy: [4, 4], styles: ["funk", "afrobeat", "jazz-funk", "hip hop"] },
  { id: "party", label: "Fest", energy: [5, 5], styles: ["disco", "house", "rock & roll", "synth-pop"] },
  { id: "winddown", label: "Nedtrapping", energy: [1, 3], styles: ["ambient", "modern classical", "minimal", "cool jazz", "modal", "soft rock", "downtempo"] },
];

export const MAX_MOODS = 5;
export const DEFAULT_MOODS = ["relaxed"];

export const moodById = (id) => MOODS.find((m) => m.id === id) ?? null;

/** Energy per Discogs style, 1 (still) to 5 (dance floor). */
const STYLE_ENERGY = {
  ambient: 1, "modern classical": 1, minimal: 1, ballad: 1, drone: 1,
  modal: 2, "cool jazz": 2, folk: 2, "bossa nova": 2, vocal: 2, "singer/songwriter": 2, "contemporary jazz": 2,
  "soft rock": 2, downtempo: 2, "post rock": 2, "free jazz": 3, bop: 3,
  soul: 3, "soul-jazz": 3, "hard bop": 3, pop: 3, "indie rock": 3, blues: 3, "classic rock": 3,
  funk: 4, afrobeat: 4, "jazz-funk": 4, "hip hop": 4, reggae: 4, "synth-pop": 4, "hard rock": 4,
  disco: 5, house: 5, techno: 5, punk: 5, "rock & roll": 5, metal: 5,
};
const GENRE_ENERGY = { jazz: 2, classical: 1, rock: 3, electronic: 4, pop: 3, folk: 2, "folk, world, & country": 2, funk: 4, "funk / soul": 3, reggae: 4, blues: 3, "hip hop": 4, latin: 3 };

// Own keys only: a style called "constructor" must not read Object's.
const lookup = (table, key) => (Object.hasOwn(table, key) ? table[key] : null);

/** The user's own value if set, else the lowest style value, else the genre's, else 3. */
export function energyOf(record) {
  if (Number.isInteger(record.energy) && record.energy >= 1 && record.energy <= 5) return record.energy;
  const fromStyle = (record.styles ?? []).map((s) => lookup(STYLE_ENERGY, foldText(s))).filter((n) => n != null);
  if (fromStyle.length) return Math.round(fromStyle.reduce((a, b) => a + b, 0) / fromStyle.length);
  const fromGenre = (record.genres ?? []).map((g) => lookup(GENRE_ENERGY, foldText(g))).filter((n) => n != null);
  if (fromGenre.length) return Math.round(fromGenre.reduce((a, b) => a + b, 0) / fromGenre.length);
  return 3;
}

/** The energy range a mood asks for; `frac` (0..1) is how far into its part we are. */
export function moodRange(mood, frac = 0) {
  if (mood.id === "winddown") {
    const target = Math.round(3 - 2 * Math.min(1, Math.max(0, frac)));
    return [target, target];
  }
  return mood.energy;
}

/** 0–4 points: +2 inside the range, +1 one away, +2 for a style that fits. */
export function moodScore(record, mood, frac = 0) {
  const e = energyOf(record);
  const [lo, hi] = moodRange(mood, frac);
  let points = 0;
  if (e >= lo && e <= hi) points += 2;
  else if (e === lo - 1 || e === hi + 1) points += 1;
  const styles = (record.styles ?? []).map(foldText);
  if (mood.styles.some((s) => styles.includes(s))) points += 2;
  return points;
}
