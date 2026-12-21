import { useId, useState } from "react";
import {
  createWine,
  withStatus,
  vintageMax,
  YEAR_RANGE,
  WINE_TYPES,
  WINE_STATUS,
  WINE_STATUS_LABEL,
  TASTE_FIELDS,
} from "../wineSchema.js";
import { wineListsText, wineTitle } from "../wineText.js";
import { findDuplicateWine } from "../../shared/localMatch.js";
import { checkRange, checkYear, collectErrors, errorProps, unreadableNumbers } from "../../shared/validate.js";
import { useSaveGuard } from "../../shared/useSaveGuard.js";
import CommaListInput from "../../shared/components/CommaListInput.jsx";
import Icon from "../../shared/components/Icon.jsx";
import RatingInput from "../../shared/components/RatingInput.jsx";
import PhotoCapture from "../../shared/components/PhotoCapture.jsx";
import SegmentedToggle from "../../shared/components/SegmentedToggle.jsx";
import Stepper from "../../shared/components/Stepper.jsx";
import FieldError from "../../shared/components/FieldError.jsx";
import DuplicateNotice, { DuplicateStatus } from "../../shared/components/DuplicateNotice.jsx";
import ExternalLink from "../../shared/components/ExternalLink.jsx";
import FormFooter from "../../shared/components/FormFooter.jsx";
import LeaveFormSheet from "../../shared/components/LeaveFormSheet.jsx";
import TopBar from "../../shared/components/TopBar.jsx";
import { useLeaveGuard, sameFields } from "../../shared/useLeaveGuard.js";

const numOrNull = (v) => (v === "" || v == null ? null : Number(v));
const splitGrapes = (text) => text.split(",").map((g) => g.trim()).filter(Boolean);

// Fields behind "Flere detaljer": an error there must open the section first.
const MORE_FIELDS = new Set(["alcohol", "volume", "drinkFrom", "drinkBy"]);

function validateWine(w) {
  const errors = collectErrors({
    name: w.name.trim() ? null : "Skriv inn navnet på vinen.",
    vintage: checkYear(w.vintage, { min: YEAR_RANGE.min, max: vintageMax(), what: "Årgang" }),
    price: checkRange(w.priceNOK, { max: 1e9, what: "Pris" }),
    alcohol: checkRange(w.alcoholPct, { max: 100, what: "Alkohol" }),
    volume: checkRange(w.volumeLitre, { max: 100, what: "Volum" }),
    drinkFrom: checkYear(w.drinkFrom, { ...YEAR_RANGE, what: "«Drikk fra»" }),
    drinkBy: checkYear(w.drinkBy, { ...YEAR_RANGE, what: "«Drikk innen»" }),
  });
  if (!errors.drinkFrom && !errors.drinkBy && w.drinkFrom != null && w.drinkBy != null && w.drinkBy < w.drinkFrom) {
    errors.drinkBy = "«Drikk innen» kan ikke være før «Drikk fra».";
  }
  return errors;
}

/** True when the wine already has something in the fields under "Flere detaljer". */
const hasMoreDetails = (w) =>
  Boolean(
    w.subregion || w.grapes.length || w.supplier || w.foodPairing || w.barcode ||
      TASTE_FIELDS.some(([key]) => w[key]) ||
      w.alcoholPct != null || w.volumeLitre != null || w.drinkFrom != null || w.drinkBy != null
  );

/**
 * Full editable wine form, prefilled from `initial` (API result, existing wine, or blank).
 * `wines` is the collection, used to warn before saving a second copy of a wine.
 *
 * The core stays short for quick entry; the rest sits behind "Flere detaljer",
 * opened by default when there is already data in it.
 */
export default function WineForm({ initial, wines = [], onSave, onCancel, onOpenExisting }) {
  const [wine, setWine] = useState(() => createWine(initial));
  const [pristine] = useState(wine);
  const [showMore, setShowMore] = useState(() => Boolean(initial?.id) || hasMoreDetails(wine));
  const [errors, setErrors] = useState({});
  const [confirmDuplicate, setConfirmDuplicate] = useState(false);
  const { busy: saving, error: saveError, run } = useSaveGuard({ holdAfterSuccess: true });
  const leave = useLeaveGuard(!sameFields(wine, pristine), onCancel);
  const moreId = useId();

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
    const found = { ...validateWine(wine), ...unreadableNumbers(e.currentTarget) };
    const fields = Object.keys(found);
    if (fields.length) {
      setErrors(found);
      if (fields.some((f) => MORE_FIELDS.has(f))) setShowMore(true);
      // The section may only just have opened; focus once it has rendered.
      setTimeout(() => document.getElementById(fields[0])?.focus(), 0);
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
    <form onSubmit={submit} className="sub" noValidate>
      <TopBar icon="close" label="Avbryt" onNav={leave.cancel} title={initial?.id ? "Rediger vin" : "Ny vin"} />

      <div className="sub-body form-body">
        <DuplicateStatus title={duplicate ? wineTitle(duplicate) : null} where="vinen" />
        {duplicate && (
          <DuplicateNotice
            title={wineTitle(duplicate)}
            status={wineListsText(duplicate)}
            where="vinen"
            onOpen={onOpenExisting ? () => onOpenExisting(duplicate.id) : null}
          />
        )}

        <section className="form-sec" aria-labelledby="sec-wine">
          <h2 id="sec-wine" className="t-name">
            Om vinen
          </h2>
          <div className="field">
            <label htmlFor="name">
              Navn <span className="field-note">(må fylles ut)</span>
            </label>
            <input
              id="name"
              aria-required="true"
              autoComplete="off"
              value={wine.name}
              onChange={(e) => set({ name: e.target.value })}
              {...errorProps(errors, "name")}
            />
            <FieldError errors={errors} field="name" />
          </div>

          {wine.vinmonopoletUrl && (
            <div className="menu">
              <ExternalLink href={wine.vinmonopoletUrl}>Se produktsiden på Vinmonopolet</ExternalLink>
            </div>
          )}

          <div className="cols-2">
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

          <div className="cols-2">
            <div className="field">
              <label htmlFor="type">Type</label>
              <select id="type" value={wine.type} onChange={(e) => set({ type: e.target.value })}>
                <option value="">Ikke valgt</option>
                {WINE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="country">Land</label>
              <input id="country" value={wine.country} onChange={(e) => set({ country: e.target.value })} />
            </div>
          </div>

          <div className="field">
            <label htmlFor="region">Region</label>
            <input id="region" value={wine.region} onChange={(e) => set({ region: e.target.value })} />
          </div>
        </section>

        <section className="form-sec" aria-labelledby="sec-rating">
          <h2 id="sec-rating" className="t-name">
            Min vurdering
          </h2>
          <RatingInput label="Min vurdering" value={wine.myScore} onChange={(myScore) => set({ myScore })} />
          <div className="field">
            <label htmlFor="notes">Notat</label>
            <textarea id="notes" value={wine.myNotes} onChange={(e) => set({ myNotes: e.target.value })} />
          </div>
          <label className="check-row">
            <input type="checkbox" checked={wine.wantAgain} onChange={(e) => set({ wantAgain: e.target.checked })} />
            Vil ha igjen
          </label>
        </section>

        <section className="form-sec" aria-labelledby="sec-stock">
          <h2 id="sec-stock" className="t-name">
            Kjøp og lagring
          </h2>
          <div className="field">
            <span className="field-label">Liste</span>
            <SegmentedToggle
              ariaLabel="Liste"
              value={wine.status}
              onChange={(status) => set({ status })}
              options={[
                { value: WINE_STATUS.TASTED, label: WINE_STATUS_LABEL[WINE_STATUS.TASTED] },
                { value: WINE_STATUS.WISH, label: WINE_STATUS_LABEL[WINE_STATUS.WISH] },
              ]}
            />
            <p className="hint" role="status">
              Vises i {wineListsText(wine)}.
            </p>
          </div>
          <div className="cols-2">
            <div className="field">
              <span className="field-label">Antall flasker</span>
              <Stepper label="Antall flasker" value={wine.quantity} onChange={(quantity) => set({ quantity })} />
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
          <div className="cols-2">
            <div className="field">
              <label htmlFor="purchasedAt">Kjøpt hos</label>
              <input id="purchasedAt" value={wine.purchasedAt} onChange={(e) => set({ purchasedAt: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="cellarLocation">Plassering</label>
              <input
                id="cellarLocation"
                placeholder="f.eks. Hylle 3"
                value={wine.cellarLocation}
                onChange={(e) => set({ cellarLocation: e.target.value })}
              />
            </div>
          </div>
        </section>

        {/* A saved wine has several photos, managed on its own page. */}
        {!initial?.id && (
          <PhotoCapture
            label="Etikettbilde"
            value={wine.labelImageBase64}
            onChange={(labelImageBase64) => set({ labelImageBase64 })}
          />
        )}

        <div className="form-sec">
          <button
            type="button"
            className="disclosure t-label"
            aria-expanded={showMore}
            aria-controls={moreId}
            onClick={() => setShowMore((v) => !v)}
          >
            Flere detaljer
            <Icon name="chevronDown" />
          </button>

          <div id={moreId} className="form-sec" hidden={!showMore}>
            <div className="cols-2">
              <div className="field">
                <label htmlFor="subregion">Underregion</label>
                <input id="subregion" value={wine.subregion} onChange={(e) => set({ subregion: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="supplier">Leverandør</label>
                <input id="supplier" value={wine.supplier} onChange={(e) => set({ supplier: e.target.value })} />
              </div>
            </div>

            <div className="field">
              <label htmlFor="grapes">Druer</label>
              <CommaListInput
                id="grapes"
                aria-describedby="grapes-hint"
                items={wine.grapes}
                parse={splitGrapes}
                onChange={(grapes) => set({ grapes })}
              />
              <p id="grapes-hint" className="hint">
                Skill med komma.
              </p>
            </div>

            <div className="cols-2">
              <div className="field">
                <label htmlFor="alcohol">Alkohol (%)</label>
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
                <label htmlFor="volume">Volum (liter)</label>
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
            </div>

            <div className="cols-2">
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

            <div className="field">
              <label htmlFor="food">Passer til</label>
              <input id="food" value={wine.foodPairing} onChange={(e) => set({ foodPairing: e.target.value })} />
            </div>

            {TASTE_FIELDS.map(([key, label]) => (
              <div className="field" key={key}>
                <label htmlFor={key}>{label}</label>
                {key === "aroma" || key === "taste" ? (
                  <textarea id={key} value={wine[key]} onChange={(e) => set({ [key]: e.target.value })} />
                ) : (
                  <input id={key} value={wine[key]} onChange={(e) => set({ [key]: e.target.value })} />
                )}
              </div>
            ))}

            <div className="field">
              <label htmlFor="barcode">Strekkode</label>
              <input
                id="barcode"
                inputMode="numeric"
                autoComplete="off"
                value={wine.barcode ?? ""}
                onChange={(e) => set({ barcode: e.target.value.trim() || null })}
              />
            </div>
          </div>
        </div>
      </div>

      <FormFooter
        saving={saving}
        saveError={saveError}
        hasErrors={Object.keys(errors).length > 0}
        confirmDuplicate={confirmDuplicate}
      />
      {leave.asking && <LeaveFormSheet onKeepEditing={leave.keepEditing} onDiscard={leave.discard} />}
    </form>
  );
}
