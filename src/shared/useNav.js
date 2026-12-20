import { useCallback, useEffect, useMemo, useRef, useState } from "react";

// One place for all navigation state (ADR-2). No router library: every screen
// change is a history.pushState, and the browser's back button (Android's
// hardware key included) pops it via popstate. The stack the user walks back
// through is detalj → skjema → fane → out of the app.
//
// `tab` is one of list | add | evening | more | stats. Vin and Vinyl in the bottom bar
// are the list tab of each collection; "add" is a sub-view opened by the plus
// button and carries `add: { ean, mode, term }` (a code to look up at once,
// which mode to open in, or a search term to start from). "stats" is a sub-view
// too, showing the collection named in `collection`.

const HOME = { collection: "wine", tab: "list", detailId: null, form: null, add: null };
// "search" is gone (Kveld took its place in the bottom bar); a history entry that still
// names it falls back to the list in restore().
const TABS = new Set(["list", "add", "evening", "more", "stats"]);

/** A history entry written by an older version may name a tab that is gone. */
function restore(saved) {
  const nav = { ...HOME, ...(saved || {}) };
  if (nav.tab === "settings") nav.tab = "more";
  if (!TABS.has(nav.tab)) nav.tab = "list";
  return nav;
}

const sameNav = (a, b) =>
  a.collection === b.collection &&
  a.tab === b.tab &&
  a.detailId === b.detailId &&
  a.form === b.form &&
  a.add === b.add;

/**
 * A form can open with a full-resolution cover attached (a Discogs pick, or the
 * image read back when editing). That image is a few hundred kilobytes, and
 * everything in `nav` is serialised into a history entry — so pushing it would
 * copy the picture into the session history on every single form open, and a
 * long editing session can run the browser's history-state quota dry (Firefox
 * caps it, and pushState *throws* when it does).
 *
 * The image is therefore held here, outside history, and the entry carries only
 * a token. Old entries are dropped so the map cannot grow without bound. After a
 * reload the token no longer resolves: the form then opens without a preview,
 * and because it never marks the cover as touched, the stored image is left
 * alone. Nothing is lost.
 */
const formCovers = new Map();
const MAX_FORM_COVERS = 4;
let formToken = 0;

function rememberCover(cover) {
  const token = `f${++formToken}`;
  if (cover) {
    formCovers.set(token, cover);
    for (const old of formCovers.keys()) {
      if (formCovers.size <= MAX_FORM_COVERS) break;
      formCovers.delete(old);
    }
  }
  return token;
}

/**
 * A form with unsaved changes registers a guard here (useLeaveGuard). On a back
 * navigation — Android's edge gesture included — the guard returns true to
 * keep the user on the form, and asks itself whether to throw the changes away
 * (Q1-06). Module-level because there is one app and one form at a time.
 */
let leaveGuard = null;

/** Set the guard, or clear it — `owner` makes sure only the setter clears it. */
export function setLeaveGuard(guard, owner = guard) {
  if (guard) leaveGuard = guard;
  else if (leaveGuard === owner) leaveGuard = null;
}

/**
 * Open sheets and overlays register here: Android's back gesture then closes
 * the topmost one instead of leaving the screen underneath it. Returns the
 * function that unregisters the handler.
 */
const backHandlers = [];

/**
 * Every entry the app writes carries its `depth`: 0 for the entry the app was
 * opened on, one more for each push. On depth 0 there is nothing behind the
 * page, so a back gesture there leaves (minimises) the app without any
 * popstate — and a sheet open on the start screen could not be closed with it
 * (Q2-01). While a sheet is open on depth 0, a `pad` entry with the same
 * screen is put on top, so the gesture has an entry to pop. Closing the sheet
 * some other way takes the pad away again.
 */
const depthOf = (state) => (Number.isInteger(state?.depth) ? state.depth : 0);
let padPopUntil = 0;

function padFirstEntry() {
  const state = window.history.state;
  if (depthOf(state) > 0) return;
  window.history.pushState({ ...state, depth: 1, pad: true }, "");
}

// Deferred: one sheet often closes as the next one opens (a menu that leads to
// a confirmation), and StrictMode re-runs effects; the pad stays for those.
function dropPad() {
  setTimeout(() => {
    if (backHandlers.length > 0 || !window.history.state?.pad) return;
    padPopUntil = Date.now() + OWN_BACK_WINDOW_MS;
    window.history.back();
  }, 0);
}

export function onBackPress(handler) {
  backHandlers.push(handler);
  padFirstEntry();
  return () => {
    const i = backHandlers.lastIndexOf(handler);
    if (i !== -1) backHandlers.splice(i, 1);
    if (backHandlers.length === 0) dropPad();
  };
}

/**
 * The app's own "go back" (after a save or a delete, or the back button in a
 * top bar) must leave the screen even while a sheet on it is still closing.
 * A time window rather than a flag: history.back() on the very first entry
 * fires no popstate, and a flag would then swallow the user's next back press.
 */
let ownBackUntil = 0;
const OWN_BACK_WINDOW_MS = 600;
const LEAVE_ADD_FALLBACK_MS = 400;
const markOwnBack = () => {
  ownBackUntil = Date.now() + OWN_BACK_WINDOW_MS;
};

export function useNav() {
  const [nav, setNav] = useState(() => restore(window.history.state?.nav));
  // Mirrors `nav`, but is also updated synchronously inside go() so a burst of
  // calls in one tick composes correctly.
  const navRef = useRef(nav);
  navRef.current = nav;

  useEffect(() => {
    // Stamp our state onto the entry the app loaded on, so a later back() that
    // lands here restores a real state object instead of null.
    if (!window.history.state?.nav) {
      window.history.replaceState({ nav: navRef.current, depth: 0 }, "");
    }
    const onPop = (e) => {
      // A pad taken away by dropPad(): the entry below shows the same screen.
      if (Date.now() < padPopUntil) {
        padPopUntil = 0;
        return;
      }
      const ownBack = Date.now() < ownBackUntil;
      ownBackUntil = 0;
      const closeTop = ownBack ? null : backHandlers[backHandlers.length - 1];
      if (closeTop) closeTop();
      if (closeTop || leaveGuard?.()) {
        // The browser has already stepped back: put the screen's entry on top
        // again, so the screen and the history still agree. Popping a pad
        // landed on the same screen already; then only a sheet still open
        // underneath needs a new pad.
        if (!sameNav(restore(e.state?.nav), navRef.current)) {
          window.history.pushState({ nav: navRef.current, depth: depthOf(e.state) + 1 }, "");
        } else if (backHandlers.length > 1) {
          padFirstEntry();
        }
        return;
      }
      // A pad left behind when a sheet on the start screen led elsewhere:
      // step past it, or the next back gesture would seem to do nothing.
      if (e.state?.pad && depthOf(e.state) > 0) {
        padPopUntil = Date.now() + OWN_BACK_WINDOW_MS;
        window.history.back();
      }
      const next = restore(e.state?.nav);
      navRef.current = next;
      setNav(next);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  /**
   * Merge a patch into the nav state and push (or replace) one history entry.
   * pushState is kept out of the setState updater on purpose — an updater must
   * be pure, and StrictMode double-invokes it (which would double the entry).
   */
  const go = useCallback((patch, { replace = false } = {}) => {
    const next = { ...navRef.current, ...patch };
    if (sameNav(navRef.current, next)) return;
    const depth = depthOf(window.history.state);
    if (replace) window.history.replaceState({ nav: next, depth }, "");
    else window.history.pushState({ nav: next, depth: depth + 1 }, "");
    navRef.current = next;
    setNav(next);
  }, []);

  const back = useCallback(() => {
    markOwnBack();
    window.history.back();
  }, []);
  // A new entry saved from the add screen: step past both the form and the add
  // screen, back to where the plus button was pressed.
  const leaveAdd = useCallback(() => {
    markOwnBack();
    window.history.go(-2);
    // With fewer than two entries behind the form (the app was restored
    // straight onto the add screen) go(-2) does nothing and fires no popstate:
    // the form's entry then becomes the list.
    setTimeout(() => {
      if (!navRef.current.form) return;
      const next = { ...navRef.current, tab: "list", detailId: null, form: null, add: null };
      window.history.replaceState({ nav: next, depth: depthOf(window.history.state) }, "");
      navRef.current = next;
      setNav(next);
    }, LEAVE_ADD_FALLBACK_MS);
  }, []);

  // After a delete on a detail screen. On the entry the app was opened on there
  // is nothing to go back to, and history.back() would do nothing (or leave the
  // app in a browser tab), leaving a blank screen: that entry becomes the list
  // instead (Q2-13).
  const leaveDetail = useCallback(() => {
    const id = navRef.current.detailId;
    const toList = () => {
      if (navRef.current.detailId !== id) return;
      const next = { ...navRef.current, tab: "list", detailId: null, form: null, add: null };
      window.history.replaceState({ nav: next, depth: depthOf(window.history.state) }, "");
      navRef.current = next;
      setNav(next);
    };
    const state = window.history.state;
    if (state?.pad) {
      // The start entry, with the confirmation sheet's pad on top. The sheet
      // takes its pad away as it closes (dropPad); a back() here as well would
      // step out of the app. Once the pad is gone, the start entry becomes the list.
      // Should the pad still be there then (another sheet holds it, or the
      // pop was slow), take it away here first, or the deleted entry would
      // stay underneath the list and a back gesture would land on it.
      setTimeout(() => {
        if (navRef.current.detailId !== id) return;
        if (!window.history.state?.pad) {
          toList();
          return;
        }
        padPopUntil = Date.now() + OWN_BACK_WINDOW_MS;
        window.history.back();
        setTimeout(toList, LEAVE_ADD_FALLBACK_MS);
      }, LEAVE_ADD_FALLBACK_MS);
      return;
    }
    if (depthOf(state) === 0) {
      toList();
      return;
    }
    markOwnBack();
    window.history.back();
    // Should the step back land on the deleted entry again, leave it for the list.
    setTimeout(toList, LEAVE_ADD_FALLBACK_MS);
  }, []);

  const setCollection = useCallback(
    (collection) => go({ collection, tab: "list", detailId: null, form: null, add: null }),
    [go]
  );
  const setTab = useCallback((tab) => go({ tab, detailId: null, form: null, add: null }), [go]);
  const openStats = useCallback(
    // `visit` tells one visit from the next, so a new one starts at the top.
    (collection) => go({ collection, tab: "stats", detailId: null, form: null, add: null, visit: Date.now() }),
    [go]
  );
  // The switch on the statistics screen: same screen, so no new history entry.
  const switchStats = useCallback((collection) => go({ collection }, { replace: true }), [go]);
  const openAdd = useCallback(
    (collection, { ean = null, mode = null, term = null } = {}) =>
      go({ collection, tab: "add", detailId: null, form: null, add: { ean, mode, term } }),
    [go]
  );
  // What the add screen has found so far, written into its own history entry:
  // coming back from the form then shows the same hits instead of the camera.
  const rememberAdd = useCallback(
    (patch) => go({ add: { ...(navRef.current.add || {}), ...patch } }, { replace: true }),
    [go]
  );
  // `collection` is given when the entry is opened from the shared search tab.
  const openDetail = useCallback(
    (detailId, collection) => go({ detailId, form: null, ...(collection ? { collection } : {}) }),
    [go]
  );
  const openForm = useCallback(
    (form) => {
      if (!form) return go({ form: null, detailId: null });
      const { cover, ...rest } = form;
      go({ form: { ...rest, coverToken: rememberCover(cover) }, detailId: null });
    },
    [go]
  );

  // Screens still read `nav.form.cover`: the image is put back on the way out,
  // it just never travelled through history to get here.
  const navWithCover = useMemo(() => {
    if (!nav.form) return nav;
    return { ...nav, form: { ...nav.form, cover: formCovers.get(nav.form.coverToken) ?? null } };
  }, [nav]);

  return {
    nav: navWithCover,
    back,
    leaveAdd,
    leaveDetail,
    setCollection,
    setTab,
    openStats,
    switchStats,
    openAdd,
    rememberAdd,
    openDetail,
    openForm,
  };
}
