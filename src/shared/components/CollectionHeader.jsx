import { useState } from "react";
import IconButton from "./IconButton.jsx";
import SearchField from "./SearchField.jsx";

/**
 * Header of a collection list: the screen title with search and scan as icons,
 * so the first row starts high on the screen. The search field opens under the
 * title on demand and filters this collection as the user types. `view`
 * ({ icon, label, toggle }) adds a switch between list and covers.
 */
export default function CollectionHeader({ title, searchLabel, search, onSearch, onScan, view, showActions = true }) {
  const [open, setOpen] = useState(Boolean(search));
  const visible = open || Boolean(search);

  const toggle = () => {
    if (visible) {
      onSearch("");
      setOpen(false);
    } else {
      setOpen(true);
    }
  };

  return (
    <header>
      <div className="head-row">
        <h1 className="t-screen">{title}</h1>
        {showActions && (
          <div className="head-actions">
            {view && <IconButton icon={view.icon} label={view.label} onClick={view.toggle} />}
            <IconButton
              icon={visible ? "close" : "search"}
              label={visible ? "Lukk søket" : searchLabel}
              aria-expanded={visible}
              onClick={toggle}
            />
            <IconButton icon="barcode" label="Skann strekkode for å slå opp" onClick={onScan} />
          </div>
        )}
      </div>
      {visible && showActions && (
        <div className="searchrow">
          <SearchField value={search || ""} onChange={onSearch} label={searchLabel} placeholder={searchLabel} autoFocus />
        </div>
      )}
    </header>
  );
}
