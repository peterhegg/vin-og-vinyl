// Small UI preferences kept in localStorage. Advisory only: if storage is
// unavailable the app falls back to the defaults.

const KEY = {
  ADD_MODE: "vin-og-vinyl.addMode",
  VINYL_VIEW: "vin-og-vinyl.vinylView",
};

function read(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* storage disabled or full — the preference is simply not remembered */
  }
}

/** How the add screen opens: straight into the camera, or on the search field. */
export const ADD_MODE = { BARCODE: "barcode", SEARCH: "search" };
export const readAddMode = () => (read(KEY.ADD_MODE) === ADD_MODE.SEARCH ? ADD_MODE.SEARCH : ADD_MODE.BARCODE);
export const rememberAddMode = (mode) => write(KEY.ADD_MODE, mode);

/** The vinyl list as rows or as a grid of covers. */
export const VINYL_VIEW = { LIST: "list", GRID: "grid" };
export const readVinylView = () => (read(KEY.VINYL_VIEW) === VINYL_VIEW.GRID ? VINYL_VIEW.GRID : VINYL_VIEW.LIST);
export const rememberVinylView = (view) => write(KEY.VINYL_VIEW, view);
