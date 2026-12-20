import { useRef, useState } from "react";
import { compressImage } from "../image.js";
import Icon from "./Icon.jsx";

/**
 * Camera / gallery image picker. Knows no domain fields (ADR-5): `label` names
 * the thing being photographed, `maxWidth` bounds the stored image. Emits one
 * JPEG data URL (or null on removal). Replaces the wine-only LabelPhoto.
 *
 * A record's inline thumbnail is derived downstream by useRecordDB (ADR-4);
 * this component only produces the full-size image.
 */
export default function PhotoCapture({ label = "Bilde", value, onChange, maxWidth }) {
  const cameraRef = useRef(null);
  const galleryRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-picking the same file
    if (!file) return;
    setBusy(true);
    setFailed(false);
    try {
      onChange(await compressImage(file, maxWidth));
    } catch {
      // A file the browser cannot decode, or one too large to fit on a canvas.
      // Saying so beats a button that quietly does nothing.
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="form-sec" aria-label={label}>
      <h2 className="t-name">{label}</h2>
      {value && <img className="photo" src={value} alt={label} />}
      <div className="btn-wrap">
        <button type="button" className="btn btn-secondary" onClick={() => cameraRef.current?.click()} disabled={busy}>
          <Icon name="camera" small />
          {busy ? "Behandler …" : "Ta bilde"}
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => galleryRef.current?.click()} disabled={busy}>
          <Icon name="image" small />
          Velg fra galleri
        </button>
        {value && (
          <button type="button" className="btn-text is-danger" onClick={() => onChange(null)}>
            Fjern bilde
          </button>
        )}
      </div>
      {failed && (
        <p className="error-text" role="alert">
          Klarte ikke å lese bildet. Prøv et annet, eller ta et nytt.
        </p>
      )}
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={handleFile} />
      <input ref={galleryRef} type="file" accept="image/*" hidden onChange={handleFile} />
    </section>
  );
}
