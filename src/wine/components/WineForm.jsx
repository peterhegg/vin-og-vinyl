import { useState } from "react";
import {
  createWine,
  withStatus,
  vintageMax,
  YEAR_RANGE,
  WINE_TYPES,
  WINE_STATUS,
  WINE_STATUS_LABEL,
} from "../wineSchema.js";
import { findDuplicateWine } from "../../shared/localMatch.js";
import { checkRange, checkYear, collectErrors, errorProps } from "../../shared/validate.js";
import { useSaveGuard } from "../../shared/useSaveGuard.js";
import RatingInput from "../../shared/components/RatingInput.jsx";
import PhotoCapture from "../../shared/components/PhotoCapture.jsx";
import SegmentedToggle from "../../shared/components/SegmentedToggle.jsx";
import FieldError from "../../shared/components/FieldError.jsx";
import DuplicateNotice from "../../shared/components/DuplicateNotice.jsx";
import FormFooter from "../../shared/components/FormFooter.jsx";
import LeaveFormSheet from "../../shared/components/LeaveFormSheet.jsx";
import { useLeaveGuard, sameFields } from "../../shared/useLeaveGuard.js";

const numOrNull = (v) => (v === "" || v == null ? null : Number(v));

function validateWine(w) {
  const errors = collectErrors({
    vintage: checkYear(w.vintage, { min: YEAR_RANGE.min, max: vintageMax(), what: "Årgang" }),
    alcohol: checkRange(w.alcoholPct, { max: 100, what: "Alkohol" }),
    volume: checkRange(w.volumeLitre, { max: 100, what: "Volum" }),
    price: checkRange(w.priceNOK, { max: 1e9, what: "Pris" }),
    drinkFrom: checkYear(w.drinkFrom, { ...YEAR_RANGE, what: "«Drikk fra»" }),
    drinkBy: checkYear(w.drinkBy, { ...YEAR_RANGE, what: "«Drikk innen»" }),
  });
  if (!errors.drinkFrom && !errors.drinkBy && w.drinkFrom != null && w.drinkBy != null && w.drinkBy < w.drinkFrom) {
    errors.drinkBy = "«Drikk innen» kan ikke være før «Drikk fra».";
  }
  return errors;
}

/**
 * Full editable wine form, prefilled from `initial` (API result, existing wine, or blank).
 * `wines` is the cellar, used to warn before saving a second copy of a wine.
 */
export default function WineForm({ initial, wines = [], onSave, onCancel, onOpenExisting }) {
  const [wine, setWine] = useState(() => createWine(initial));
  const [pristine] = useState(wine);
  const [errors, setErrors] = useState({});
  const [confirmDuplicate, setConfirmDuplicate] = useState(false);
  const { busy: saving, error: saveError, run } = useSaveGuard({ holdAfterSuccess: true });
  const leave = useLeaveGuard(!sameFields(wine, pristine), onCancel);

  // Only a new wine can be an accidental second copy; editing one of two that
  // share a barcode should not nag on every save.
  const isNew = !wines.some((w) => w.id === wine.id);
  const duplicate = isNew ? findDuplicateWine(wines, wine) : null;

  const set = (patch) => {
    setWine((w) => ({ ...w, ...patch }));
    setConfirmDuplicate(false);
    // Errors clear on the next edit; a value still wrong is caught again on save.
    if (Object.keys(errors).length) setErrors({});
  };

  const submit = (e) => {
    e.preventDefault();
    const found = validateWine(wine);
    if (Object.keys(found).length) {
      setErrors(found);
      document.getElementById(Object.keys(found)[0])?.focus();
      return;
    }
    if (duplicate && !confirmDuplicate) {
      setConfirmDuplicate(true);
      return;
    }
    run(async () => {
      leave.release();
      try {
        await onSave(createWine(withStatus(wine)));
      } catch (err) {
        leave.hold();
        throw err;
      }
    });
  };

  return (
    <form onSubmit={submit} className="stack">
      {duplicate && (
        <DuplicateNotice
          title={`${duplicate.name || "Uten navn"}${duplicate.vintage ? ` ${duplicate.vintage}` : ""}`}
          status={WINE_STATUS_LABEL[duplicate.status]}
          where="i kjelleren"
          onOpen={onOpenExisting ? () => onOpenExisting(duplicate.id) : null}
        />
      )}

      <SegmentedToggle
        ariaLabel="Status"
        value={wine.status}
        onChange={(status) => set({ status })}
        options={[
          { value: WINE_STATUS.TASTED, label: "Smakt" },
          { value: WINE_STATUS.WISH, label: "Ønskeliste" },
        ]}
      />

      <div className="field">
        <label htmlFor="name">Navn</label>
        <input
          id="name"
          required
          value={wine.name}
          onChange={(e) => set({ name: e.target.value })}
        />
      </div>

      {wine.vinmonopoletUrl && (
        <a
          href={wine.vinmonopoletUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="hint"
          style={{ color: "var(--accent)" }}
        >
          Se produktsiden på Vinmonopolet <span aria-hidden="true">→</span>
        </a>
      )}

      <div className="grid-2">
        <div className="field">
          <label htmlFor="producer">Produsent</label>
          <input id="producer" value={wine.producer} onChange={(e) => set({ producer: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="vintage">Årgang</label>
          <input
            id="vintage"
            type="number"
            inputMode="numeric"
            value={wine.vintage ?? ""}
            onChange={(e) => set({ vintage: numOrNull(e.target.value) })}
            {...errorProps(errors, "vintage")}
          />
          <FieldError errors={errors} field="vintage" />
        </div>
      </div>

      <div className="grid-2">
        <div className="field">
          <label htmlFor="type">Type</label>
          <select id="type" value={wine.type} onChange={(e) => set({ type: e.target.value })}>
            <option value="">Velg type…</option>
            {WINE_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="supplier">Leverandør</label>
          <input id="supplier" value={wine.supplier} onChange={(e) => set({ supplier: e.target.value })} />
        </div>
      </div>

      <div className="grid-2">
        <div className="field">
          <label htmlFor="country">Land</label>
          <input id="country" value={wine.country} onChange={(e) => set({ country: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="region">Region</label>
          <input id="region" value={wine.region} onChange={(e) => set({ region: e.target.value })} />
        </div>
      </div>

      <div className="field">
        <label htmlFor="subregion">Underregion</label>
        <input id="subregion" value={wine.subregion} onChange={(e) => set({ subregion: e.target.value })} />
      </div>

      <div className="field">
        <label htmlFor="grapes">Druer (kommaseparert)</label>
        <input
          id="grapes"
          value={wine.grapes.join(", ")}
          onChange={(e) =>
            set({ grapes: e.target.value.split(",").map((g) => g.trim()).filter(Boolean) })
          }
        />
      </div>

      <div className="grid-3">
        <div className="field">
          <label htmlFor="alcohol">Alkohol %</label>
          <input
            id="alcohol"
            type="number"
            step="0.1"
            inputMode="decimal"
            value={wine.alcoholPct ?? ""}
            onChange={(e) => set({ alcoholPct: numOrNull(e.target.value) })}
            {...errorProps(errors, "alcohol")}
          />
          <FieldError errors={errors} field="alcohol" />
        </div>
        <div className="field">
          <label htmlFor="volume">Volum (l)</label>
          <input
            id="volume"
            type="number"
            step="0.01"
            inputMode="decimal"
            value={wine.volumeLitre ?? ""}
            onChange={(e) => set({ volumeLitre: numOrNull(e.target.value) })}
            {...errorProps(errors, "volume")}
          />
          <FieldError errors={errors} field="volume" />
        </div>
        <div className="field">
          <label htmlFor="price">Pris (kr)</label>
          <input
            id="price"
            type="number"
            inputMode="decimal"
            value={wine.priceNOK ?? ""}
            onChange={(e) => set({ priceNOK: numOrNull(e.target.value) })}
            {...errorProps(errors, "price")}
          />
          <FieldError errors={errors} field="price" />
        </div>
      </div>

      <hr className="divider" />

      <div className="field">
        <label>Mine korkpoeng</label>
        <RatingInput glyph="cork" label="Mine korkpoeng" value={wine.myScore} onChange={(myScore) => set({ myScore })} />
      </div>

      <div className="field">
        <label htmlFor="notes">Mine notater</label>
        <textarea id="notes" value={wine.myNotes} onChange={(e) => set({ myNotes: e.target.value })} />
      </div>

      <div className="field">
        <label htmlFor="food">Matpar</label>
        <input id="food" value={wine.foodPairing} onChange={(e) => set({ foodPairing: e.target.value })} />
      </div>

      <div className="grid-2">
        <div className="field">
          <label htmlFor="purchasedAt">Kjøpt hos</label>
          <input id="purchasedAt" value={wine.purchasedAt} onChange={(e) => set({ purchasedAt: e.target.value })} />
        </div>
        <label className="checkbox-row" style={{ marginTop: 22 }}>
          <input
            type="checkbox"
            checked={wine.wantAgain}
            onChange={(e) => set({ wantAgain: e.target.checked })}
          />
          Vil ha igjen
        </label>
      </div>

      <hr className="divider" />

      <div className="grid-3">
        <div className="field">
          <label htmlFor="quantity">Antall flasker</label>
          <input
            id="quantity"
            type="number"
            min="0"
            value={wine.quantity}
            onChange={(e) => set({ quantity: Math.max(0, numOrNull(e.target.value) ?? 0) })}
          />
        </div>
        <div className="field">
          <label htmlFor="drinkFrom">Drikk fra (år)</label>
          <input
            id="drinkFrom"
            type="number"
            inputMode="numeric"
            value={wine.drinkFrom ?? ""}
            onChange={(e) => set({ drinkFrom: numOrNull(e.target.value) })}
            {...errorProps(errors, "drinkFrom")}
          />
          <FieldError errors={errors} field="drinkFrom" />
        </div>
        <div className="field">
          <label htmlFor="drinkBy">Drikk innen (år)</label>
          <input
            id="drinkBy"
            type="number"
            inputMode="numeric"
            value={wine.drinkBy ?? ""}
            onChange={(e) => set({ drinkBy: numOrNull(e.target.value) })}
            {...errorProps(errors, "drinkBy")}
          />
          <FieldError errors={errors} field="drinkBy" />
        </div>
      </div>

      <div className="grid-2">
        <div className="field">
          <label htmlFor="cellarLocation">Kjellerplassering</label>
          <input
            id="cellarLocation"
            placeholder="f.eks. Hylle 3, rom B"
            value={wine.cellarLocation}
            onChange={(e) => set({ cellarLocation: e.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor="barcode">Strekkode</label>
          <input
            id="barcode"
            inputMode="numeric"
            value={wine.barcode ?? ""}
            onChange={(e) => set({ barcode: e.target.value.trim() || null })}
          />
        </div>
      </div>

      <PhotoCapture
        label="Etikettbilde"
        value={wine.labelImageBase64}
        onChange={(labelImageBase64) => set({ labelImageBase64 })}
      />

      <FormFooter
        saving={saving}
        saveError={saveError}
        hasErrors={Object.keys(errors).length > 0}
        confirmDuplicate={confirmDuplicate}
        onCancel={leave.cancel}
      />
      {leave.asking && <LeaveFormSheet onKeepEditing={leave.keepEditing} onDiscard={leave.discard} />}
    </form>
  );
}
