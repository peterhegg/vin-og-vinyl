import { useId, useMemo, useState } from "react";
import RatingInput from "../../shared/components/RatingInput.jsx";
import PhotoCapture from "../../shared/components/PhotoCapture.jsx";
import SegmentedToggle from "../../shared/components/SegmentedToggle.jsx";
import { COVER_MAX_WIDTH } from "../../shared/image.js";
import {
  createRecord,
  clampYear,
  clampRating,
  RECORD_STATUS,
  RECORD_STATUS_LABEL,
  RECORD_FORMATS,
  GOLDMINE,
  GOLDMINE_LABEL,
  GOLDMINE_MEDIA_HINT,
  GOLDMINE_SLEEVE_HINT,
  YEAR_MIN,
  yearMax,
  recordLabel,
} from "../recordSchema.js";
import { findDuplicateRecord, recordsOfAlbum } from "../../shared/localMatch.js";
import { pressingFacts } from "../recordText.js";
import { checkRange, checkYear, collectErrors, errorProps, unreadableNumbers } from "../../shared/validate.js";
import { useSaveGuard } from "../../shared/useSaveGuard.js";
import Chip from "../../shared/components/Chip.jsx";
import CommaListInput from "../../shared/components/CommaListInput.jsx";
import ExternalLink from "../../shared/components/ExternalLink.jsx";
import Icon from "../../shared/components/Icon.jsx";
import TopBar from "../../shared/components/TopBar.jsx";
import FieldError from "../../shared/components/FieldError.jsx";
import DuplicateNotice, { DuplicateStatus } from "../../shared/components/DuplicateNotice.jsx";
import FormFooter from "../../shared/components/FormFooter.jsx";
import LeaveFormSheet from "../../shared/components/LeaveFormSheet.jsx";
import { useLeaveGuard, sameFields } from "../../shared/useLeaveGuard.js";

const numOrNull = (v) => (v === "" || v == null ? null : Number(v));

// Fields behind "Flere detaljer": an error there must open the section first.
const MORE_FIELDS = new Set(["purchasePriceNOK", "estimatedValueNOK"]);

function validateRecord(r) {
  const years = { min: YEAR_MIN, max: yearMax() };
  return collectErrors({
    artist: r.artist.trim() ? null : "Skriv inn artist.",
    title: r.title.trim() ? null : "Skriv inn tittel.",
    releaseYear: checkYear(r.releaseYear, { ...years, what: "Utgivelsesår" }),
    originalYear: checkYear(r.originalYear, { ...years, what: "Originalår" }),
    purchasePriceNOK: checkRange(r.purchasePriceNOK, { max: 1e9, what: "Prisen" }),
    estimatedValueNOK: checkRange(r.estimatedValueNOK, { max: 1e9, what: "Verdien" }),
  });
}

const splitList = (s) => {
  const seen = new Set();
  const out = [];
  for (const raw of String(s).split(",")) {
    const t = raw.trim();
    if (t && !seen.has(t)) {
      seen.add(t);
      out.push(t);
    }
  }
  return out;
};

const GradeSelect = ({ id, label, value, hints, onChange }) => (
  <div className="field">
    <label htmlFor={id}>{label}</label>
    <select
      id={id}
      value={value ?? ""}
      aria-describedby={value ? `${id}-hint` : undefined}
      onChange={(e) => onChange(e.target.value || null)}
    >
      <option value="">Ikke satt</option>
      {GOLDMINE.map((g) => (
        <option key={g} value={g}>
          {GOLDMINE_LABEL[g]}
        </option>
      ))}
    </select>
    {value && (
      <p id={`${id}-hint`} className="hint">
        {hints[value]}
      </p>
    )}
  </div>
);

/**
 * Full editable record form, prefilled from `initial` (a Discogs mapping, an
 * existing record, or blank). `initialCover` is the full-resolution cover that
 * came with a Discogs pick; `onSave(record, cover)` passes `cover` only when the
 * user actually touched it (undefined otherwise — see useRecordDB).
 *
 * The core stays short for quick shelf entry; the rest sits behind "Flere
 * detaljer", opened by default when there's already data to edit.
 */
export default function RecordForm({
  initial,
  initialCover = null,
  records = [],
  onSave,
  onCancel,
  onOpenExisting,
}) {
  const [record, setRecord] = useState(() => createRecord(initial));
  const [pristine] = useState(record);
  const [cover, setCover] = useState(initialCover);
  const [coverTouched, setCoverTouched] = useState(Boolean(initialCover) && !initial?.id);
  // A scanned barcode lives under "Flere detaljer"; open it so the code is visible.
  const [showMore, setShowMore] = useState(
    Boolean(initial?.id) || Boolean(initial?.discogsId) || Boolean(initial?.barcode)
  );
  const [errors, setErrors] = useState({});
  const [confirmDuplicate, setConfirmDuplicate] = useState(false);
  const moreId = useId();
  const { busy: saving, error: saveError, run } = useSaveGuard({ holdAfterSuccess: true });
  const leave = useLeaveGuard(!sameFields(record, pristine) || cover !== initialCover, onCancel);

  // Only a new record can be an accidental second copy (ADR-7, point 5).
  const isNew = !records.some((r) => r.id === record.id);
  const duplicate = isNew ? findDuplicateRecord(records, record) : null;
  // Another pressing of the same album is worth saying, but does not block saving.
  const otherPressings =
    isNew && !duplicate ? recordsOfAlbum(records, { ...record, masterId: record.discogsMasterId }) : [];

  const set = (patch) => {
    setRecord((r) => ({ ...r, ...patch }));
    setConfirmDuplicate(false);
    // Errors clear on the next edit; a value still wrong is caught again on save.
    if (Object.keys(errors).length) setErrors({});
  };

  const changeCover = (dataUrl) => {
    setCover(dataUrl);
    setCoverTouched(true);
  };

  const formatSet = useMemo(() => new Set(record.formats), [record.formats]);
  const toggleFormat = (f) =>
    set({ formats: record.formats.includes(f) ? record.formats.filter((x) => x !== f) : [...record.formats, f] });

  const submit = (e) => {
    e.preventDefault();
    const found = { ...validateRecord(record), ...unreadableNumbers(e.currentTarget) };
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
    const next = createRecord({
      ...record,
      releaseYear: clampYear(record.releaseYear),
      originalYear: clampYear(record.originalYear),
      myRating: clampRating(record.myRating),
    });
    run(async () => {
      leave.release();
      try {
        await onSave(next, coverTouched ? cover : undefined);
      } catch (err) {
        leave.hold();
        throw err;
      }
    });
  };

  return (
    <form onSubmit={submit} className="sub" noValidate>
      <TopBar icon="close" label="Avbryt" onNav={leave.cancel} title={initial?.id ? "Rediger plate" : "Ny plate"} />

      <div className="sub-body form-body">
        <DuplicateStatus title={duplicate ? recordLabel(duplicate) : null} where="plata" />
        {duplicate && (
          <DuplicateNotice
            title={recordLabel(duplicate)}
            status={RECORD_STATUS_LABEL[duplicate.status]}
            where="plata"
            onOpen={onOpenExisting ? () => onOpenExisting(duplicate.id) : null}
          />
        )}

        {otherPressings.length > 0 && (
          <p className="hint" role="status">
            Du har allerede dette albumet i en annen utgave: {otherPressings.map(pressingFacts).join("; ")}.
          </p>
        )}

        <section className="form-sec" aria-labelledby="sec-record">
          <h2 id="sec-record" className="t-name">
            Om plata
          </h2>
          <div className="field">
            <label htmlFor="artist">
              Artist <span className="field-note">(må fylles ut)</span>
            </label>
            <input
              id="artist"
              aria-required="true"
              autoComplete="off"
              value={record.artist}
              onChange={(e) => set({ artist: e.target.value })}
              {...errorProps(errors, "artist")}
            />
            <FieldError errors={errors} field="artist" />
          </div>
          <div className="field">
            <label htmlFor="title">
              Tittel <span className="field-note">(må fylles ut)</span>
            </label>
            <input
              id="title"
              aria-required="true"
              autoComplete="off"
              value={record.title}
              onChange={(e) => set({ title: e.target.value })}
              {...errorProps(errors, "title")}
            />
            <FieldError errors={errors} field="title" />
          </div>

          {record.discogsUrl && (
            <div className="menu">
              <ExternalLink href={record.discogsUrl}>Se utgivelsen på Discogs</ExternalLink>
            </div>
          )}

          <div className="cols-2">
            <div className="field">
              <label htmlFor="releaseYear">Utgivelsesår</label>
              <input
                id="releaseYear"
                type="number"
                inputMode="numeric"
                aria-describedby={errors.releaseYear ? "releaseYear-error" : "years-hint"}
                value={record.releaseYear ?? ""}
                onChange={(e) => set({ releaseYear: numOrNull(e.target.value) })}
                aria-invalid={errors.releaseYear ? true : undefined}
              />
              <FieldError errors={errors} field="releaseYear" />
            </div>
            <div className="field">
              <label htmlFor="originalYear">Originalår</label>
              <input
                id="originalYear"
                type="number"
                inputMode="numeric"
                value={record.originalYear ?? ""}
                onChange={(e) => set({ originalYear: numOrNull(e.target.value) })}
                {...errorProps(errors, "originalYear")}
              />
              <FieldError errors={errors} field="originalYear" />
            </div>
          </div>
          <p id="years-hint" className="hint">
            Utgivelsesår er denne pressingen. Originalår er da musikken først kom ut.
          </p>

          <div className="cols-2">
            <div className="field">
              <label htmlFor="label">Plateselskap</label>
              <input id="label" value={record.label} onChange={(e) => set({ label: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="catalogNumber">Katalognummer</label>
              <input
                id="catalogNumber"
                value={record.catalogNumber}
                onChange={(e) => set({ catalogNumber: e.target.value })}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="formats">Format</label>
            <CommaListInput
              id="formats"
              items={record.formats}
              parse={splitList}
              placeholder="LP, 180g, Gatefold"
              onChange={(formats) => set({ formats })}
            />
          </div>
          <div className="chip-wrap" role="group" aria-label="Vanlige formater">
            {RECORD_FORMATS.map((f) => (
              <Chip key={f} pressed={formatSet.has(f)} onClick={() => toggleFormat(f)}>
                {f}
              </Chip>
            ))}
          </div>
        </section>

        <section className="form-sec" aria-labelledby="sec-rating">
          <h2 id="sec-rating" className="t-name">
            Min vurdering
          </h2>
          <RatingInput label="Min vurdering" value={record.myRating} onChange={(myRating) => set({ myRating })} />
          <div className="field">
            <label htmlFor="myNotes">Notat</label>
            <textarea id="myNotes" value={record.myNotes} onChange={(e) => set({ myNotes: e.target.value })} />
          </div>
        </section>

        <section className="form-sec" aria-labelledby="sec-condition">
          <h2 id="sec-condition" className="t-name">
            Tilstand og status
          </h2>
          <div className="field">
            <span className="field-label">Status</span>
            <SegmentedToggle
              ariaLabel="Status"
              value={record.status}
              onChange={(status) => set({ status })}
              options={[
                { value: RECORD_STATUS.OWNED, label: RECORD_STATUS_LABEL[RECORD_STATUS.OWNED] },
                { value: RECORD_STATUS.WISH, label: RECORD_STATUS_LABEL[RECORD_STATUS.WISH] },
              ]}
            />
          </div>
          <div className="cols-2">
            <GradeSelect
              id="mediaCondition"
              label="Platetilstand"
              value={record.mediaCondition}
              hints={GOLDMINE_MEDIA_HINT}
              onChange={(mediaCondition) => set({ mediaCondition })}
            />
            <GradeSelect
              id="sleeveCondition"
              label="Omslagstilstand"
              value={record.sleeveCondition}
              hints={GOLDMINE_SLEEVE_HINT}
              onChange={(sleeveCondition) => set({ sleeveCondition })}
            />
          </div>
        </section>

        {/* A saved record has several photos, managed on its own page. */}
        {!initial?.id && (
          <PhotoCapture label="Omslagsbilde" value={cover} onChange={changeCover} maxWidth={COVER_MAX_WIDTH} />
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
                <label htmlFor="country">Land</label>
                <input id="country" value={record.country} onChange={(e) => set({ country: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="barcode">Strekkode</label>
                <input
                  id="barcode"
                  inputMode="numeric"
                  autoComplete="off"
                  value={record.barcode ?? ""}
                  onChange={(e) => set({ barcode: e.target.value.trim() || null })}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="pressingNote">Om pressingen</label>
              <textarea
                id="pressingNote"
                value={record.pressingNote}
                placeholder="f.eks. 2021 reissue, 180 g, matriks A: XYZ-1"
                onChange={(e) => set({ pressingNote: e.target.value })}
              />
            </div>

            <div className="cols-2">
              <div className="field">
                <label htmlFor="genres">Sjanger</label>
                <CommaListInput
                  id="genres"
                  aria-describedby="lists-hint"
                  items={record.genres}
                  parse={splitList}
                  onChange={(genres) => set({ genres })}
                />
              </div>
              <div className="field">
                <label htmlFor="styles">Stil</label>
                <CommaListInput
                  id="styles"
                  aria-describedby="lists-hint"
                  items={record.styles}
                  parse={splitList}
                  onChange={(styles) => set({ styles })}
                />
              </div>
            </div>
            <p id="lists-hint" className="hint">
              Skill flere med komma.
            </p>

            <div className="field">
              <span className="field-label" id="energy-label">
                Stemning i «Planlegg kvelden»
              </span>
              <SegmentedToggle
                ariaLabel="Stemning, fra rolig til fest"
                value={record.energy ?? null}
                onChange={(energy) => set({ energy: energy === record.energy ? null : energy })}
                options={[
                  { value: 1, label: "Rolig" },
                  { value: 2, label: "Lav" },
                  { value: 3, label: "Middels" },
                  { value: 4, label: "Høy" },
                  { value: 5, label: "Fest" },
                ]}
              />
              <p className="field-note">Trykk igjen for å fjerne. Uten valg gjetter appen ut fra stilen.</p>
            </div>

            <div className="field">
              <label htmlFor="conditionNotes">Tilstandsnotat</label>
              <input
                id="conditionNotes"
                value={record.conditionNotes}
                onChange={(e) => set({ conditionNotes: e.target.value })}
              />
            </div>

            <div className="cols-2">
              <div className="field">
                <label htmlFor="purchasePriceNOK">Kjøpt for (kr)</label>
                <input
                  id="purchasePriceNOK"
                  type="number"
                  inputMode="numeric"
                  value={record.purchasePriceNOK ?? ""}
                  onChange={(e) => set({ purchasePriceNOK: numOrNull(e.target.value) })}
                  {...errorProps(errors, "purchasePriceNOK")}
                />
                <FieldError errors={errors} field="purchasePriceNOK" />
              </div>
              <div className="field">
                <label htmlFor="purchaseDate">Kjøpsdato</label>
                <input
                  id="purchaseDate"
                  type="date"
                  value={(record.purchaseDate || "").slice(0, 10)}
                  onChange={(e) => set({ purchaseDate: e.target.value })}
                />
              </div>
            </div>

            <div className="cols-2">
              <div className="field">
                <label htmlFor="purchasePlace">Kjøpt hos</label>
                <input
                  id="purchasePlace"
                  value={record.purchasePlace}
                  onChange={(e) => set({ purchasePlace: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="acquiredAt">Anskaffet</label>
                <input
                  id="acquiredAt"
                  type="date"
                  value={(record.acquiredAt || "").slice(0, 10)}
                  onChange={(e) => set({ acquiredAt: e.target.value || null })}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="storageLocation">Hylleplass</label>
              <input
                id="storageLocation"
                placeholder="f.eks. Hylle B, kasse 2"
                value={record.storageLocation}
                onChange={(e) => set({ storageLocation: e.target.value })}
              />
            </div>

            <div className="cols-2">
              <div className="field">
                <label htmlFor="plays">Avspillinger</label>
                <input
                  id="plays"
                  type="number"
                  min="0"
                  inputMode="numeric"
                  value={record.plays}
                  onChange={(e) => set({ plays: Math.max(0, Math.trunc(numOrNull(e.target.value) ?? 0)) })}
                  {...errorProps(errors, "plays")}
                />
                <FieldError errors={errors} field="plays" />
              </div>
              <div className="field">
                <label htmlFor="estimatedValueNOK">Antatt verdi (kr)</label>
                <input
                  id="estimatedValueNOK"
                  type="number"
                  inputMode="numeric"
                  value={record.estimatedValueNOK ?? ""}
                  onChange={(e) => set({ estimatedValueNOK: numOrNull(e.target.value) })}
                  {...errorProps(errors, "estimatedValueNOK")}
                />
                <FieldError errors={errors} field="estimatedValueNOK" />
              </div>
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
