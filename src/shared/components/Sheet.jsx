import { useEffect, useId, useRef } from "react";
import { onBackPress } from "../useNav.js";
import IconButton from "./IconButton.jsx";

const FOCUSABLE = "button, [href], input, select, textarea, [tabindex='0']";
const DISMISS_AFTER_PX = 72;

// Sheets can stack (a "discard changes?" on top of an edit sheet). Only the
// topmost one handles the keyboard.
const openSheets = [];
let overflowBeforeSheets = "";

/**
 * Bottom sheet: the app's one surface for choices, confirmations and short
 * edits. Modal: focus moves in and is kept in, Escape, a tap outside, a drag
 * down on the handle and Android's back gesture all mean `onClose`, and focus
 * returns to whatever opened it.
 *
 * `children` is the body (usually a `.sheet-body`), `foot` the pinned actions.
 * `headAction` replaces the close button, e.g. with "Nullstill".
 * `describedBy` is the id of the text an alertdialog warns with (Q2-07).
 */
export default function Sheet({
  title,
  role = "dialog",
  onClose,
  headAction,
  describedBy,
  foot,
  initialFocusRef,
  children,
}) {
  const titleId = useId();
  const sheetRef = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const drag = useRef(null);

  useEffect(() => {
    const self = {};
    openSheets.push(self);
    const isTop = () => openSheets[openSheets.length - 1] === self;
    const opener = document.activeElement;
    (initialFocusRef?.current ?? sheetRef.current)?.focus({ preventScroll: true });

    const onKey = (e) => {
      if (!isTop()) return;
      if (e.key === "Escape") {
        e.preventDefault();
        closeRef.current();
        return;
      }
      if (e.key !== "Tab" || !sheetRef.current) return;
      const items = [...sheetRef.current.querySelectorAll(FOCUSABLE)].filter(
        // tabIndex: a radio group has one tab stop, the checked option (Q2-05).
        (el) => !el.disabled && el.tabIndex >= 0 && el.offsetParent !== null
      );
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      const inside = sheetRef.current.contains(document.activeElement);
      if (e.shiftKey && (document.activeElement === first || !inside || document.activeElement === sheetRef.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !inside)) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    const offBack = onBackPress(() => closeRef.current());

    // The page behind must not scroll under the sheet.
    // Locked by the first open sheet, released by the last one to close.
    const root = document.documentElement;
    if (openSheets.length === 1) overflowBeforeSheets = root.style.overflow;
    root.style.overflow = "hidden";

    return () => {
      openSheets.splice(openSheets.indexOf(self), 1);
      document.removeEventListener("keydown", onKey);
      offBack();
      if (openSheets.length === 0) root.style.overflow = overflowBeforeSheets;
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
    // Runs once per open sheet; `initialFocusRef` is read at open only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Drag the handle down to dismiss. The sheet follows the finger.
  const onPointerDown = (e) => {
    drag.current = { y: e.clientY, dy: 0 };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e) => {
    if (!drag.current || !sheetRef.current) return;
    drag.current.dy = Math.max(0, e.clientY - drag.current.y);
    sheetRef.current.style.transform = `translateY(${drag.current.dy}px)`;
  };
  const onPointerEnd = () => {
    if (!drag.current) return;
    const { dy } = drag.current;
    drag.current = null;
    if (sheetRef.current) sheetRef.current.style.transform = "";
    if (dy > DISMISS_AFTER_PX) closeRef.current();
  };

  return (
    <div className="scrim" onClick={() => closeRef.current()}>
      <div
        ref={sheetRef}
        className="sheet"
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={describedBy}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="sheet-grip"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
        >
          <div className="sheet-handle" aria-hidden="true" />
        </div>
        <div className="sheet-head">
          <h2 id={titleId} className="t-title">
            {title}
          </h2>
          {headAction ?? <IconButton icon="close" label="Lukk" onClick={() => closeRef.current()} />}
        </div>
        {children}
        {foot && <div className="sheet-foot">{foot}</div>}
      </div>
    </div>
  );
}
