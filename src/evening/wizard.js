// The wizard's steps. The first question (what the evening has) sits on the tab
// itself; the rest are one per screen and all can be skipped.

import { resolveAnswers } from "./plan.js";

export const STEP = {
  GUESTS: "guests",
  WHEN: "when",
  FOOD: "food",
  BOTTLES: "bottles",
  PRICE: "price",
  GENRES: "genres",
  MOODS: "moods",
  DECADES: "decades",
  ARTISTS: "artists",
};

/** The steps shown after the first question, for these answers. */
export function wizardSteps(rawAnswers) {
  const a = resolveAnswers(rawAnswers);
  const steps = [STEP.GUESTS, STEP.WHEN];
  if (a.parts !== "vinyl") {
    steps.push(STEP.FOOD, STEP.BOTTLES);
    if (a.buyBottles > 0) steps.push(STEP.PRICE);
  }
  if (a.parts !== "wine") steps.push(STEP.GENRES, STEP.MOODS, STEP.DECADES, STEP.ARTISTS);
  return steps;
}

/** "2 av 10": the first question counts as step 1. */
export function stepCounter(rawAnswers, index) {
  const steps = wizardSteps(rawAnswers);
  return { current: index + 2, total: steps.length + 1, last: index === steps.length - 1 };
}

/** The parts of the evening for the moods step: [{ id, from, to }] as "HH:MM". */
export function moodTimes(rawAnswers, formatTime, parseTime) {
  const a = resolveAnswers(rawAnswers);
  const start = parseTime(a.start);
  const len = (a.hours * 60) / a.moods.length;
  return a.moods.map((id, i) => ({ id, from: formatTime(start + i * len), to: formatTime(start + (i + 1) * len) }));
}
