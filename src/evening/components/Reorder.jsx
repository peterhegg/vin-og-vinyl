import { useRef, useState } from "react";
import Icon from "../../shared/components/Icon.jsx";

/**
 * Drag-to-reorder for a vertical list. `items` is a list of ids; `renderRow(id,
 * index, handle, lifted)` draws a row and puts `handle` where the grip goes.
 * Dragging moves the row with the finger and drops it where it is; the same
 * handle moves with Arrow up / down, and two screen-reader buttons say
 * "Flytt opp" / "Flytt ned". `onMove(from, to)` gets plain indexes. `itemLabel(id)` names a row
 * for the handle's accessible name.
 */
export default function Reorder({ items, label, itemLabel, onMove, renderRow }) {
  const rows = useRef(new Map());
  const [drag, setDrag] = useState(null); // { id, from, dy }
  const focusAfter = useRef(null);
  const [said, setSaid] = useState(""); // read out after a move, so a screen reader hears where the row went
  const announce = (id, to) => setSaid(`${itemLabel?.(id) ?? "Raden"} flyttet til plass ${to + 1} av ${items.length}`);

  const targetFor = (id, dy) => {
    const from = items.indexOf(id);
    const mine = rows.current.get(id)?.getBoundingClientRect();
    if (!mine) return from;
    const centre = mine.top + mine.height / 2 + dy;
    let to = from;
    items.forEach((other, i) => {
      const r = rows.current.get(other)?.getBoundingClientRect();
      if (!r || other === id) return;
      const mid = r.top + r.height / 2;
      if (i > from && centre > mid) to = Math.max(to, i);
      if (i < from && centre < mid) to = Math.min(to, i);
    });
    return to;
  };

  const start = (id) => (e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDrag({ id, from: items.indexOf(id), y: e.clientY, dy: 0 });
  };
  const move = (e) => setDrag((d) => (d ? { ...d, dy: e.clientY - d.y } : d));
  const end = () => {
    if (!drag) return;
    const to = targetFor(drag.id, drag.dy);
    setDrag(null);
    if (to !== drag.from) {
      announce(drag.id, to);
      onMove(drag.from, to);
    }
  };

  const step = (id, delta) => {
    const from = items.indexOf(id);
    const to = from + delta;
    if (to < 0 || to >= items.length) return;
    focusAfter.current = id;
    announce(id, to);
    onMove(from, to);
  };

  return (
    <>
    <div role="list" aria-label={label}>
      {items.map((id, index) => {
        const lifted = drag?.id === id;
        const handle = (
          <button
            type="button"
            className="kv-handle"
            aria-label={`Flytt ${itemLabel?.(id) ?? `rad ${index + 1}`}. Pil opp og ned flytter.`}
            onPointerDown={start(id)}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={() => setDrag(null)}
            onKeyDown={(e) => {
              if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                e.preventDefault();
                step(id, e.key === "ArrowUp" ? -1 : 1);
              }
            }}
            ref={(el) => {
              if (el && focusAfter.current === id) {
                focusAfter.current = null;
                el.focus({ preventScroll: true });
              }
            }}
          >
            <Icon name="drag" />
          </button>
        );
        return (
          <div
            key={id}
            role="listitem"
            ref={(el) => (el ? rows.current.set(id, el) : rows.current.delete(id))}
            className={lifted ? "is-lifted" : undefined}
            style={lifted ? { transform: `translateY(${drag.dy}px)`, position: "relative", zIndex: 2 } : undefined}
          >
            {renderRow(id, index, handle, lifted)}
            <span className="sr-only">
              <button type="button" disabled={index === 0} onClick={() => step(id, -1)}>
                Flytt opp
              </button>
              <button type="button" disabled={index === items.length - 1} onClick={() => step(id, 1)}>
                Flytt ned
              </button>
            </span>
          </div>
        );
      })}
    </div>
    <p className="sr-only" role="status">{said}</p>
    </>
  );
}
