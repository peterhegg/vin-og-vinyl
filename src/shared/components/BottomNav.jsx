import { useState } from "react";
import Icon from "./Icon.jsx";
import Sheet from "./Sheet.jsx";

/**
 * Bottom navigation: the two collections, add in the middle, Kveld and more.
 * The plus adds to the collection on screen; from Kveld and Mer, where neither
 * is, it asks which one. Search lives in the lists and in "Legg til".
 */
export default function BottomNav({ nav, onCollection, onTab, onAdd }) {
  const [choosing, setChoosing] = useState(false);
  const onList = nav.tab === "list";

  const item = (label, icon, current, onClick) => (
    <button type="button" className="nav-item" aria-current={current ? "page" : undefined} onClick={onClick}>
      <span className="nav-ind">
        <Icon name={icon} />
      </span>
      {label}
    </button>
  );

  const choose = (collection) => {
    setChoosing(false);
    onAdd(collection);
  };

  return (
    <>
      <nav className="nav" aria-label="Hovednavigasjon">
        {item("Vin", "wine", onList && nav.collection === "wine", () => onCollection("wine"))}
        {item("Vinyl", "vinyl", onList && nav.collection === "vinyl", () => onCollection("vinyl"))}
        <button
          type="button"
          className="nav-add"
          aria-label={onList ? (nav.collection === "vinyl" ? "Legg til plate" : "Legg til vin") : "Legg til"}
          aria-haspopup={onList ? undefined : "dialog"}
          onClick={() => (onList ? onAdd(nav.collection) : setChoosing(true))}
        >
          <Icon name="plus" />
        </button>
        {item("Kveld", "moon", nav.tab === "evening", () => onTab("evening"))}
        {item("Mer", "more", nav.tab === "more", () => onTab("more"))}
      </nav>

      {choosing && (
        <Sheet title="Legg til" onClose={() => setChoosing(false)}>
          <div className="sheet-body sheet-body-flush">
            <ul className="menu">
              <li>
                <button type="button" className="menu-row" onClick={() => choose("wine")}>
                  <Icon name="wine" />
                  <span className="menu-text">Vin</span>
                </button>
              </li>
              <li>
                <button type="button" className="menu-row" onClick={() => choose("vinyl")}>
                  <Icon name="vinyl" />
                  <span className="menu-text">Plate</span>
                </button>
              </li>
            </ul>
          </div>
        </Sheet>
      )}
    </>
  );
}
