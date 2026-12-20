// The evening in progress: answers, the plan's edits and the AI's picks. Kept in
// memory and in sessionStorage, so a visit to a wine's page or Android putting the
// app in the background does not lose it. Never in IndexedDB, in the backup file
// or in sync: the plan is not saved (R2-valg 4).

import { useSyncExternalStore } from "react";
import { emptyEdits } from "./edits.js";

const KEY = "vin-og-vinyl.evening";

const fresh = () => ({
  phase: "start", // start | wizard | plan
  step: 0,
  answers: {},
  seed: 1,
  edits: emptyEdits(),
  picks: null,
  tab: "timeline",
  editing: null, // null | "wine" | "record"
  checked: {}, // shopping list ticks
  saved: {}, // suggested wines put on the wish list
});

function load() {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (!raw) return fresh();
    const data = JSON.parse(raw);
    return data && typeof data === "object" ? { ...fresh(), ...data, edits: { ...emptyEdits(), ...data.edits } } : fresh();
  } catch {
    return fresh();
  }
}

let state = load();
const listeners = new Set();

function save() {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage unavailable: the plan lives in memory only */
  }
}

export function updateEvening(patch) {
  state = { ...state, ...(typeof patch === "function" ? patch(state) : patch) };
  save();
  for (const fn of listeners) fn();
}

export const resetEvening = () => updateEvening(() => fresh());

const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export const useEvening = () => useSyncExternalStore(subscribe, () => state);

/** The phase alone, for the app shell (the bottom bar hides in the wizard and the plan). */
export const useEveningPhase = () => useSyncExternalStore(subscribe, () => state.phase);

const AI_KEY = "vin-og-vinyl.eveningAi";
/** What the Worker last said about AI, so the card is there offline too. */
export function readAiKnown() {
  try {
    const v = window.localStorage.getItem(AI_KEY);
    return v === "1" ? true : v === "0" ? false : null;
  } catch {
    return null;
  }
}
export function rememberAi(on) {
  try {
    window.localStorage.setItem(AI_KEY, on ? "1" : "0");
  } catch {
    /* advisory only */
  }
}
