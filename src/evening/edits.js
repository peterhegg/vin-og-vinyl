// What the user changes on a finished plan: add a wine or record, drag records,
// remove, change a bottle count, switch the times off. Plain functions from one
// edits object to the next, so "Angre" is just keeping the previous one.

import { EMPTY_EDITS, normalizeEdits } from "./plan.js";

export const emptyEdits = () => normalizeEdits(EMPTY_EDITS);

const same = (a, b) => a.kind === b.kind && a.id === b.id;

/** A wine or record put in by hand: pinned, so a new suggestion and the AI keep it. */
export function addToPlan(edits, kind, id) {
  const e = normalizeEdits(edits);
  const item = { kind, id };
  return {
    ...e,
    added: e.added.some((x) => same(x, item)) ? e.added : [...e.added, item],
    removed: e.removed.filter((x) => !same(x, item)),
  };
}

/** Takes an item out. One that was added by hand just stops being added. */
export function removeFromPlan(edits, kind, id) {
  const e = normalizeEdits(edits);
  const item = { kind, id };
  const wasAdded = e.added.some((x) => same(x, item));
  const next = {
    ...e,
    added: e.added.filter((x) => !same(x, item)),
    removed: wasAdded || e.removed.some((x) => same(x, item)) ? e.removed : [...e.removed, item],
    recordOrder: e.recordOrder ? e.recordOrder.filter((x) => x !== id) : null,
  };
  if (kind === "wine") {
    const { [id]: _gone, ...bottles } = next.bottles;
    next.bottles = bottles;
  }
  return next;
}

/** The records of a plan as the screen shows them, left-out ones last. */
export const recordIds = (plan) => [...plan.records.map((r) => r.id), ...plan.overflow.map((r) => r.id)];

/** Moves one record to a new place; the order is kept from now on. */
export function moveRecord(edits, plan, from, to) {
  const e = normalizeEdits(edits);
  const ids = recordIds(plan);
  if (from === to || from < 0 || to < 0 || from >= ids.length || to >= ids.length) return e;
  const [id] = ids.splice(from, 1);
  ids.splice(to, 0, id);
  return { ...e, recordOrder: ids };
}

export const setBottles = (edits, wineId, count) => {
  const e = normalizeEdits(edits);
  return { ...e, bottles: { ...e.bottles, [wineId]: Math.max(1, Math.min(20, Math.round(count))) } };
};

export const setShowTimes = (edits, showTimes) => ({ ...normalizeEdits(edits), showTimes: Boolean(showTimes) });

/** Where a record ended up, for the message after adding it. */
export function describePlacement(plan, recordId) {
  const i = plan.records.findIndex((r) => r.id === recordId);
  if (i === -1) return plan.overflow.some((r) => r.id === recordId) ? { overflow: true } : null;
  return { at: plan.records[i].startsAt, after: i > 0 ? plan.records[i - 1].title : null };
}

/** Where a wine ended up in the serving order. */
export function describeWinePlacement(plan, wineId) {
  const i = plan.wines.findIndex((w) => w.wineId === wineId);
  if (i === -1) return null;
  return { number: i + 1, before: plan.wines[i + 1]?.name ?? null };
}
