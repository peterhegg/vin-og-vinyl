import { useEffect, useState } from "react";
import Icon from "./Icon.jsx";

const ANNOUNCE_DELAY_MS = 150;

/**
 * Shown at the top of a form when the entry being added already exists — same
 * barcode, Vinmonopolet product or Discogs release (ADR-7, point 5).
 *
 * No live role on the notice itself: one that mounts already filled is skipped
 * by many screen readers (Q2-10). The form keeps a `DuplicateStatus` mounted
 * at all times, which announces it.
 */
export default function DuplicateNotice({ title, status, where, onOpen }) {
  return (
    <section className={`notice notice-inline${onOpen ? "" : " notice-plain"}`} aria-label="Finnes fra før">
      <Icon name="alert" />
      <p className="notice-body">
        <span>
          Du har denne {where} fra før: <strong>{title}</strong>
          {status ? ` · ${status}` : ""}.
        </span>
      </p>
      {onOpen && (
        <div className="notice-actions">
          <button type="button" className="btn-text" onClick={onOpen}>
            Vis den
          </button>
        </div>
      )}
    </section>
  );
}

/**
 * Always mounted in a form; says so when the entry turns out to exist already.
 * The text is set a moment after mount, so a form that opens on a known
 * duplicate (a scan) is announced too.
 */
export function DuplicateStatus({ title, where }) {
  const text = title ? `Du har denne ${where} fra før: ${title}.` : "";
  const [said, setSaid] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setSaid(text), ANNOUNCE_DELAY_MS);
    return () => clearTimeout(t);
  }, [text]);
  return (
    <p className="sr-only" role="status">
      {said}
    </p>
  );
}
