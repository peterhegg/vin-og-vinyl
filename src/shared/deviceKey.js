// This phone's personal key to the Worker. It lives in localStorage on this address
// only: never in the backup file (backup.js reads IndexedDB alone), never in a log,
// never in a URL to the Worker, and never on the screen.

import { DEVICE_KEY_PATTERN } from "./deviceKeyFormat.js";

const STORAGE_KEY = "vin-og-vinyl.deviceKey";
export const DEVICE_KEY_EVENT = "vin-og-vinyl:device-key";

/** The stored key, or null. Anything that is not a whole key counts as none. */
export function getDeviceKey() {
  try {
    const key = window.localStorage.getItem(STORAGE_KEY);
    return DEVICE_KEY_PATTERN.test(key ?? "") ? key : null;
  } catch {
    return null;
  }
}

const changed = () => window.dispatchEvent(new Event(DEVICE_KEY_EVENT));

/** True when the key is really stored: full or disabled storage must not look like success. */
export function saveDeviceKey(key) {
  if (!DEVICE_KEY_PATTERN.test(key)) return false;
  try {
    window.localStorage.setItem(STORAGE_KEY, key);
  } catch {
    return false;
  }
  changed();
  return getDeviceKey() === key;
}

export function removeDeviceKey() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage unavailable: then there is no key to remove either */
  }
  changed();
}
