import { useRef, useState } from "react";
import { compressImage } from "../../shared/image.js";

const MAX_PHOTOS = 3;
// Enough for the small print of a catalog number, small enough to send.
const MAX_SIDE = 1568;
const QUALITY = 0.85;

/** A photo file as the data URL that is shown and sent. */
export const preparePhoto = (file) => compressImage(file, MAX_SIDE, QUALITY, MAX_SIDE);
export const photoData = (dataUrl) => dataUrl.slice(dataUrl.indexOf(",") + 1);

/** One to three photos of a record, handed to `onIdentify` as base64 JPEG. */
export default function PhotoPicker({ compact, busy, error, onIdentify }) {
  const [photos, setPhotos] = useState([]);
  const [failed, setFailed] = useState(false);
  const camera = useRef(null);
  const library = useRef(null);

  const addFiles = async (e) => {
    const files = [...e.target.files];
    // The same file can be chosen again after "Fjern".
    e.target.value = "";
    setFailed(false);
    try {
      const added = await Promise.all(files.slice(0, MAX_PHOTOS).map(preparePhoto));
      setPhotos((p) => [...p, ...added].slice(0, MAX_PHOTOS));
    } catch {
      setFailed(true);
    }
  };

  const full = photos.length >= MAX_PHOTOS;

  return (
    <section className="pad pad-top stack-sm" aria-label="Finn plata fra bilde">
      <h2 className="t-label">{compact ? "Ikke riktig? Prøv med nye bilder" : "Uten strekkode? Ta bilde av omslaget"}</h2>
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={addFiles} />
      <input ref={library} type="file" accept="image/*" multiple hidden onChange={addFiles} />
      <div className="photo-buttons">
        <button type="button" className="btn btn-secondary" disabled={full || busy} onClick={() => camera.current.click()}>
          Ta bilde
        </button>
        <button type="button" className="btn btn-secondary" disabled={full || busy} onClick={() => library.current.click()}>
          Velg bilder
        </button>
      </div>
      {photos.length > 0 && (
        <>
          <ul className="photo-strip">
            {photos.map((src, i) => (
              <li key={i}>
                <img src={src} alt={`Bilde ${i + 1}`} />
                <button
                  type="button"
                  className="btn-text"
                  disabled={busy}
                  onClick={() => setPhotos((p) => p.filter((_, j) => j !== i))}
                >
                  Fjern
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="btn btn-primary btn-block"
            disabled={busy}
            onClick={() => onIdentify(photos.map(photoData))}
          >
            {busy ? "Leser bildene…" : "Finn plata"}
          </button>
        </>
      )}
      {(error || failed) && (
        <p className="error-text" role="alert">
          {error || "Klarte ikke å åpne bildet."}
        </p>
      )}
      {!compact && (
        <p className="hint">
          Forsiden holder ofte. Ta også med baksiden eller etiketten, så utgaven blir sikrere. Bildene sendes til
          Anthropic for gjenkjenning og lagres ikke i appen.
        </p>
      )}
    </section>
  );
}
