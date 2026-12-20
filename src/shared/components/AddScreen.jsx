import { useRef, useState } from "react";
import { ADD_MODE, readAddMode, rememberAddMode } from "../preferences.js";
import AddModes from "./AddModes.jsx";
import BarcodeScanner from "./BarcodeScanner.jsx";
import SearchField from "./SearchField.jsx";
import TopBar from "./TopBar.jsx";

/**
 * The add screen both collections share: scan a barcode, search by name, or go
 * straight to the form. It opens in the mode used last (the camera by default),
 * and the mode switch sits at the bottom, in the scanner too. Knows no domain
 * fields (ADR-5): the collection supplies the lookups and renders the hits as
 * `children`.
 *
 * `cover` lets a photo without a barcode be read another way (see BarcodeScanner).
 *
 * `add` is the screen's history state ({ ean, mode, term }), read once when it
 * opens. `onRemember(patch)` writes back to it. A new scan replaces `ean` and
 * clears `term`; a name search keeps `ean`.
 */
export default function AddScreen({
  title,
  searchLabel,
  placeholder,
  add,
  term,
  onTerm,
  onSubmit,
  onBarcode,
  onManual,
  onRemember,
  onBack,
  cover,
  children,
}) {
  // "entry": the camera opened by itself, nothing is underneath it yet.
  // "manual": opened from the search view, which it returns to.
  const [scan, setScan] = useState(() => {
    const startInCamera = !add?.ean && !add?.term && (add?.mode ?? readAddMode()) === ADD_MODE.BARCODE;
    return startInCamera ? "entry" : null;
  });
  const [autoFocusSearch] = useState(() => !add?.ean && !add?.term);

  const searchRef = useRef(null);

  const showSearch = () => {
    setScan(null);
    rememberAddMode(ADD_MODE.SEARCH);
    onRemember({ mode: ADD_MODE.SEARCH });
    // Once the scanner is gone: the cursor goes where the user is about to type.
    requestAnimationFrame(() => searchRef.current?.focus());
  };
  const showScanner = () => {
    setScan("manual");
    rememberAddMode(ADD_MODE.BARCODE);
  };
  const detected = (ean) => {
    rememberAddMode(ADD_MODE.BARCODE);
    onRemember({ ean, term: null, mode: null });
    onBarcode(ean);
  };
  const submit = (e) => {
    e.preventDefault();
    const q = term.trim();
    if (!q) return;
    rememberAddMode(ADD_MODE.SEARCH);
    // A scanned code stays: the name search is often how an unknown code gets
    // its item (the collection shows it, with a way to drop it).
    onRemember({ term: q, mode: ADD_MODE.SEARCH });
    onSubmit(q);
  };
  const closeScanner = () => setScan(null);
  // The answer shows in the search view; the mode used next time is not changed.
  const scannerCover = cover && {
    ...cover,
    onPhoto: (file, hit) => {
      setScan(null);
      onRemember({ mode: ADD_MODE.SEARCH });
      cover.onPhoto(file, hit);
    },
  };

  return (
    <div className="sub">
      <TopBar onNav={onBack} title={title} focusTitle={!autoFocusSearch} />
      <div className="sub-body">
        <form className="searchrow" role="search" onSubmit={submit}>
          <SearchField
            value={term}
            onChange={onTerm}
            label={searchLabel}
            placeholder={placeholder}
            inputRef={searchRef}
            autoFocus={autoFocusSearch && !scan}
          />
          <button type="submit" className="btn btn-primary" disabled={!term.trim()}>
            Søk
          </button>
        </form>
        {children}
      </div>
      <div className="actionbar">
        <AddModes mode="search" onBarcode={showScanner} onSearch={() => {}} onManual={onManual} />
      </div>

      {scan && (
        <BarcodeScanner
          title={title}
          onDetected={detected}
          cover={scannerCover}
          onClose={closeScanner}
          onCancel={scan === "entry" ? onBack : closeScanner}
          closeOnBack={scan === "manual"}
          modes={<AddModes mode="barcode" onBarcode={() => {}} onSearch={showSearch} onManual={onManual} />}
        />
      )}
    </div>
  );
}
