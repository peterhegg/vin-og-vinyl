import { useEffect, useId, useRef, useState } from "react";
import { COVER_MAX_WIDTH, compressImage } from "../image.js";
import { MAX_PHOTOS } from "../photos.js";
import { dbGetPhotos } from "../photoStore.js";
import { useSaveGuard } from "../useSaveGuard.js";
import Icon from "./Icon.jsx";
import Sheet from "./Sheet.jsx";

// Portrait photos of a bottle are tall: bound the height too.
const MAX_HEIGHT = 1600;
const MAIN = "main";

/**
 * The photos of one entry at the top of its detail screen: the chosen one large,
 * the rest as a strip, and camera / gallery to add more. Knows no domain fields
 * (ADR-5): `main` is the main photo, `photoIds` the others, and `onChange` takes
 * a change for planPhotoChange and resolves to its result.
 */
export default function PhotoGallery({ kind, name, main, photoIds = [], onChange }) {
  const cameraRef = useRef(null);
  const libraryRef = useRef(null);
  const keepRef = useRef(null);
  const bodyId = useId();
  const [extras, setExtras] = useState([]);
  const [selected, setSelected] = useState(MAIN);
  const [confirm, setConfirm] = useState(false);
  const { busy, error, run } = useSaveGuard();
  const key = photoIds.join("|");

  useEffect(() => {
    let alive = true;
    dbGetPhotos(key ? key.split("|") : []).then(
      (rows) => alive && setExtras(rows),
      () => alive && setExtras([])
    );
    return () => {
      alive = false;
    };
  }, [key]);

  const photos = [...(main ? [{ id: MAIN, full: main }] : []), ...extras];
  const current = photos.find((p) => p.id === selected) ?? photos[0];
  const isMain = current?.id === MAIN;
  const room = MAX_PHOTOS - (main ? 1 : 0) - photoIds.length;

  const add = async (e) => {
    const files = [...(e.target.files ?? [])].slice(0, Math.max(room, 0));
    e.target.value = ""; // allow re-picking the same file
    if (!files.length) return;
    await run(async () => {
      const images = [];
      // One at a time: several large photos decoded together can exhaust a phone.
      for (const file of files) images.push(await compressImage(file, COVER_MAX_WIDTH, undefined, MAX_HEIGHT));
      const result = await onChange({ type: "add", images });
      setSelected(result.put.at(-1)?.id ?? MAIN);
    }, "Klarte ikke å lagre bildet. Prøv et annet, eller ta et nytt.");
  };

  const makeMain = () =>
    run(async () => {
      await onChange({ type: "main", id: current.id });
      setSelected(MAIN);
    }, "Klarte ikke å bytte hovedbilde. Prøv igjen.");

  const remove = async () => {
    const done = await run(async () => {
      await onChange({ type: "remove", id: isMain ? null : current.id });
      setSelected(MAIN);
    }, "Klarte ikke å slette bildet. Prøv igjen.");
    if (done) setConfirm(false);
  };

  return (
    <section className="gallery" aria-label="Bilder">
      {current && (
        <div className={`hero hero-${kind}`}>
          <img src={current.full} alt={kind === "rec" ? `Omslag: ${name}` : `Bilde av ${name}`} />
        </div>
      )}

      <ul className="gallery-strip">
        {photos.length > 1 &&
          photos.map((photo, i) => (
            <li key={photo.id}>
              <button
                type="button"
                className="gallery-thumb"
                aria-pressed={photo.id === current.id}
                aria-label={`Bilde ${i + 1} av ${photos.length}${photo.id === MAIN ? ", hovedbilde" : ""}`}
                onClick={() => setSelected(photo.id)}
              >
                <img src={photo.full} alt="" />
                {photo.id === MAIN && <span className="gallery-mark" aria-hidden="true" />}
              </button>
            </li>
          ))}
        {room > 0 && (
          <>
            <li>
              <button type="button" className="gallery-add" disabled={busy} onClick={() => cameraRef.current?.click()}>
                <Icon name="camera" small />
                <span>Kamera</span>
              </button>
            </li>
            <li>
              <button type="button" className="gallery-add" disabled={busy} onClick={() => libraryRef.current?.click()}>
                <Icon name="image" small />
                <span>Galleri</span>
              </button>
            </li>
          </>
        )}
      </ul>

      {current && (
        <div className="gallery-actions">
          {isMain ? (
            <span className="t-small soft">{photos.length > 1 ? "Hovedbilde" : ""}</span>
          ) : (
            <button type="button" className="btn-text" disabled={busy} onClick={makeMain}>
              Bruk som hovedbilde
            </button>
          )}
          <button type="button" className="btn-text is-danger" disabled={busy} onClick={() => setConfirm(true)}>
            Slett bildet
          </button>
        </div>
      )}

      {busy && (
        <p className="pad t-small soft" role="status">
          Lagrer …
        </p>
      )}
      {error && !confirm && (
        <p className="pad error-text" role="alert">
          {error}
        </p>
      )}

      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={add} />
      <input ref={libraryRef} type="file" accept="image/*" multiple hidden onChange={add} />

      {confirm && (
        <Sheet
          title="Slette bildet?"
          role="alertdialog"
          onClose={() => setConfirm(false)}
          initialFocusRef={keepRef}
          describedBy={bodyId}
          foot={
            <>
              {error && (
                <p className="error-text" role="alert">
                  {error}
                </p>
              )}
              <button ref={keepRef} type="button" className="btn btn-secondary btn-block" onClick={() => setConfirm(false)}>
                Behold bildet
              </button>
              <button type="button" className="btn btn-danger btn-block" disabled={busy} onClick={remove}>
                Slett bildet
              </button>
            </>
          }
        >
          <div className="sheet-body">
            <p id={bodyId}>Bildet fjernes fra denne telefonen. Det kan ikke angres.</p>
          </div>
        </Sheet>
      )}
    </section>
  );
}
