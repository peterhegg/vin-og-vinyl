// Protects the collection against loss. Everything lives only in IndexedDB on
// this device — no account, no server copy — so two things matter:
//
// 1. Persistent storage. Without navigator.storage.persist() the browser treats
//    the data as "best effort" and may evict it when the phone runs low on space.
// 2. A backup reminder. A downloaded backup file is the only copy anywhere else,
//    so the app remembers when the last export happened and whether anything
//    changed since, and nudges the user when it is stale.
//
// The bookkeeping is a few small values in localStorage. It is advisory only:
// if localStorage is unavailable the app works exactly as before, just without
// the reminder.

import { useCallback, useEffect, useState } from "react";

const KEY = {
  LAST_EXPORT: "vin-og-vinyl.lastExportAt",
  CHANGED: "vin-og-vinyl.changedSinceExport",
  SNOOZED_UNTIL: "vin-og-vinyl.backupReminderSnoozedUntil",
};

/** Fired on window whenever any of the values above change in this tab. */
const CHANGE_EVENT = "vin-og-vinyl:backup-status";

const DAY_MS = 86_400_000;
export const REMIND_AFTER_DAYS = 30;
export const SNOOZE_DAYS = 7;
/** A first backup is only worth nagging about once there is something to lose. */
export const FIRST_REMINDER_MIN_ITEMS = 5;

// ---- localStorage, never throwing ----

function read(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    if (value == null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    /* storage disabled or full — the reminder is advisory */
  }
}

const notify = () => window.dispatchEvent(new Event(CHANGE_EVENT));

function readDate(key) {
  const t = Date.parse(read(key) ?? "");
  return Number.isFinite(t) ? new Date(t) : null;
}

// ---- Persistent storage ----

let persistRequest = null;

/**
 * Ask the browser not to evict this origin's data. Chrome decides silently
 * (installed PWAs are usually granted); Firefox may ask the user once. Called
 * from every write, so it is memoised per session.
 * Resolves to "persisted" | "best-effort" | "unsupported".
 */
export function requestPersistentStorage() {
  if (!persistRequest) {
    persistRequest = (async () => {
      const storage = navigator.storage;
      if (!storage?.persist || !storage?.persisted) return "unsupported";
      try {
        if (await storage.persisted()) return "persisted";
        return (await storage.persist()) ? "persisted" : "best-effort";
      } catch {
        return "best-effort";
      }
    })();
    // A refusal is not final — engagement can change Chrome's mind later.
    persistRequest.then((state) => {
      if (state !== "persisted") persistRequest = null;
      notify();
    });
  }
  return persistRequest;
}

/** Current state without asking for anything. */
export async function getPersistenceState() {
  const storage = navigator.storage;
  if (!storage?.persisted) return "unsupported";
  try {
    return (await storage.persisted()) ? "persisted" : "best-effort";
  } catch {
    return "best-effort";
  }
}

// ---- Backup bookkeeping ----

/** Call after every successful write to either collection. */
export function markCollectionChanged() {
  if (read(KEY.CHANGED) !== "1") {
    write(KEY.CHANGED, "1");
    notify();
  }
  requestPersistentStorage();
}

/** Call after a backup file has been handed to the browser. */
export function markExported(at = new Date()) {
  write(KEY.LAST_EXPORT, at.toISOString());
  write(KEY.CHANGED, null);
  write(KEY.SNOOZED_UNTIL, null);
  notify();
}

export function snoozeBackupReminder(now = new Date()) {
  write(KEY.SNOOZED_UNTIL, new Date(now.getTime() + SNOOZE_DAYS * DAY_MS).toISOString());
  notify();
}

export function readBackupStatus() {
  return {
    lastExportAt: readDate(KEY.LAST_EXPORT),
    changedSinceExport: read(KEY.CHANGED) === "1",
    snoozedUntil: readDate(KEY.SNOOZED_UNTIL),
  };
}

/** Whole days since the last export, or null if there never was one. */
export function daysSinceExport(status, now = new Date()) {
  if (!status.lastExportAt) return null;
  return Math.max(0, Math.floor((now - status.lastExportAt) / DAY_MS));
}

/**
 * Whether to show the reminder. Pure, so the rule can be checked on its own.
 *
 * Never exported: remind once the collection holds FIRST_REMINDER_MIN_ITEMS
 * entries. Existing installs have no "changed" flag from before this feature,
 * so a missing export date counts as "everything is unsaved".
 * Exported before: remind only if something changed since and the export is
 * older than REMIND_AFTER_DAYS.
 */
export function shouldRemindBackup(status, itemCount, now = new Date()) {
  if (itemCount <= 0) return false;
  if (status.snoozedUntil && status.snoozedUntil > now) return false;
  if (!status.lastExportAt) return itemCount >= FIRST_REMINDER_MIN_ITEMS;
  return status.changedSinceExport && daysSinceExport(status, now) >= REMIND_AFTER_DAYS;
}

// ---- React ----

/** Backup bookkeeping as state, kept in step across components and tabs. */
export function useBackupStatus() {
  const [status, setStatus] = useState(readBackupStatus);
  useEffect(() => {
    const update = () => setStatus(readBackupStatus());
    window.addEventListener(CHANGE_EVENT, update);
    window.addEventListener("storage", update); // another tab
    return () => {
      window.removeEventListener(CHANGE_EVENT, update);
      window.removeEventListener("storage", update);
    };
  }, []);
  return status;
}

/** "persisted" | "best-effort" | "unsupported" | null while unknown. */
export function usePersistenceState() {
  const [state, setState] = useState(null);
  const refresh = useCallback(() => {
    getPersistenceState().then(setState);
  }, []);
  useEffect(() => {
    refresh();
    window.addEventListener(CHANGE_EVENT, refresh);
    return () => window.removeEventListener(CHANGE_EVENT, refresh);
  }, [refresh]);
  return state;
}
