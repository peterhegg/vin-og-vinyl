import { useCallback, useEffect, useRef, useState } from "react";
import { useBarcode } from "../useBarcode.js";
import { SCAN_KIND } from "../barcode/kinds.js";
import { productCodeProblem, validateProductCode } from "../barcode/ean.js";
import { onBackPress } from "../useNav.js";
import Icon from "./Icon.jsx";
import IconButton from "./IconButton.jsx";

const HELP_AFTER_MS = 8000;
// A photo is searched for a barcode this long before it is handed on without one.
const PHOTO_DECODE_MS = 4000;

// What the scanner says about each kind of code. `otherWay` ends a sentence that
// tells what to do when the camera cannot be used.
const PRODUCT_TEXT = {
  aim: "Hold strekkoden innenfor rammen",
  help: "Får du den ikke lest? Hold telefonen 15–20 cm unna og prøv 2× zoom, slå på lommelykten ved dårlig lys, eller ta bilde eller skriv tallene.",
  reader: "Strekkodeleseren",
  otherWay: "ta bilde eller skriv tallene",
  noDecoder: "Skriv tallene",
  notInPhoto:
    "Fant ingen strekkode i bildet. Ta et nytt bilde rett forfra, med hele strekkoden og tallene synlige og uten gjenskinn. Du kan også skrive tallene.",
};
const PAIRING_TEXT = {
  aim: "Hold koblingskoden innenfor rammen",
  help: "Får du den ikke lest? Hold telefonen 20–30 cm fra skjermen, med hele koden i rammen. Skru opp lyset på skjermen.",
  reader: "Kodeleseren",
  otherWay: "ta bilde, eller lukk og lim inn koden",
  noDecoder: "Lukk og lim inn koden",
  notInPhoto: "Fant ingen koblingskode i bildet. Ta et nytt bilde rett forfra, med hele koden synlig.",
};

const errorTexts = (text) => ({
  permission: `Appen har ikke lov til å bruke kameraet. Gi tillatelse for siden i nettleseren, eller ${text.otherWay}.`,
  no_camera: `Fant ikke noe kamera. Du kan også ${text.otherWay}.`,
  busy: "Kameraet er opptatt av en annen app. Lukk den og trykk «Start på nytt».",
  stopped: "Kameraet stoppet. Trykk «Start på nytt».",
  unsupported: `Nettleseren gir ikke tilgang til kameraet her. Du kan også ${text.otherWay}.`,
  other: "Kameraet startet ikke.",
});

function errorText(error, text) {
  if (!error) return null;
  if (error.code === "no_decoder") {
    return `${text.reader} startet ikke. ${text.noDecoder}, eller åpne Diagnostikk.`;
  }
  const texts = errorTexts(text);
  return texts[error.kind] ?? texts.other;
}

const zoomSteps = (cap) =>
  cap ? [1, 1.5, 2, 3].filter((z) => z >= cap.min - 1e-6 && z <= cap.max + 1e-6) : [];

/**
 * Full-screen scanner. Three ways in: the live camera, a photo of the barcode,
 * or typing the digits under it. Calls `onDetected(code, { format, source })`
 * once with a check-digit-verified code, then `onClose()`.
 *
 * `onCancel` is the user backing out (the close button, Escape); it defaults to
 * `onClose`. `closeOnBack` makes Android's back gesture do the same instead of
 * leaving the screen underneath. `modes` is an optional row shown above the
 * diagnostics link, used by the add screen for its mode switch.
 *
 * `pairing` looks for the pairing code instead of a product code; that one cannot
 * be typed.
 *
 * With `cover: { label, hint, onPhoto(file, hit) }`, the photo button reads the
 * whole record instead: the file is handed on, with the barcode in it if one was
 * found here, to whoever can read the rest.
 */
export default function BarcodeScanner({
  onDetected,
  onClose,
  onCancel = onClose,
  closeOnBack = false,
  title = "Skann strekkode",
  modes = null,
  cover = null,
  pairing = false,
}) {
  const text = pairing ? PAIRING_TEXT : PRODUCT_TEXT;
  const [mode, setMode] = useState("camera"); // camera | manual
  const [message, setMessage] = useState(null); // photo result / hints
  const [busyPhoto, setBusyPhoto] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showDiag, setShowDiag] = useState(false);
  const [diag, setDiag] = useState(null);
  const [typed, setTyped] = useState("");
  const [typedError, setTypedError] = useState(null);
  const doneRef = useRef(false);
  const overlayRef = useRef(null);
  const photoRef = useRef(null);

  const finish = useCallback(
    (hit, source) => {
      if (doneRef.current) return;
      doneRef.current = true;
      navigator.vibrate?.(60);
      onDetected(hit.code, { format: hit.format, source });
      onClose();
    },
    [onDetected, onClose]
  );

  const scanner = useBarcode({
    onDetected: (hit) => finish(hit, "camera"),
    kind: pairing ? SCAN_KIND.PAIRING : SCAN_KIND.PRODUCT,
  });
  const { videoRef, status, error, controls, torchOn, zoom, decoderIssue, start, stop, getDiagnostics } = scanner;

  // Camera on in camera mode, off while typing.
  useEffect(() => {
    if (mode === "camera") start();
    else stop();
    // start/stop are stable; re-run only when the mode changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Offer help when nothing has been read for a while.
  useEffect(() => {
    setShowHelp(false);
    if (status !== "scanning") return undefined;
    const t = setTimeout(() => setShowHelp(true), HELP_AFTER_MS);
    return () => clearTimeout(t);
  }, [status]);

  // Diagnostics are read from a ref twice a second, only while shown.
  useEffect(() => {
    if (!showDiag) return undefined;
    const tick = () => setDiag(getDiagnostics());
    tick();
    const t = setInterval(tick, 500);
    return () => clearInterval(t);
  }, [showDiag, getDiagnostics]);

  // Escape closes; Tab stays inside the dialog.
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCancel();
        return;
      }
      if (e.key !== "Tab" || !overlayRef.current) return;
      const items = [...overlayRef.current.querySelectorAll("button, input, [tabindex='0']")].filter(
        (el) => !el.disabled && el.offsetParent !== null
      );
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === overlayRef.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onCancel]);

  // Registered once: a parent that passes a new `onCancel` on every render must
  // not move the scanner above a sheet opened on top of it (Q2-05).
  const cancelRef = useRef(onCancel);
  cancelRef.current = onCancel;
  useEffect(() => (closeOnBack ? onBackPress(() => cancelRef.current()) : undefined), [closeOnBack]);

  // A dialog takes focus when it opens and hands it back when it closes
  // (WCAG 2.4.3). The typed-digits field takes it itself when that mode opens.
  useEffect(() => {
    const opener = document.activeElement;
    overlayRef.current?.focus({ preventScroll: true });
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  const handOn = async (file) => {
    if (doneRef.current) return;
    setBusyPhoto(true);
    setMessage("Leser bildet…");
    // Free and exact when it works; the photo goes on whatever happens here.
    const hit = await Promise.race([
      scanner.decodeImage(file).catch(() => null),
      new Promise((resolve) => setTimeout(() => resolve(null), PHOTO_DECODE_MS)),
    ]);
    if (doneRef.current) return;
    doneRef.current = true;
    cover.onPhoto(file, hit);
  };

  const onPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (cover) {
      handOn(file);
      return;
    }
    setBusyPhoto(true);
    setMessage("Leser bildet…");
    try {
      const hit = await scanner.decodeImage(file);
      if (hit) finish(hit, "photo");
      else {
        setMessage(text.notInPhoto);
      }
    } catch (err) {
      setMessage(
        err?.message === "no_decoder"
          ? `${text.reader} startet ikke. ${text.noDecoder} i stedet.`
          : `Klarte ikke å åpne bildet. ${text.noDecoder}, eller prøv igjen.`
      );
    } finally {
      setBusyPhoto(false);
    }
  };

  const submitTyped = (e) => {
    e.preventDefault();
    const problem = productCodeProblem(typed);
    if (problem) {
      setTypedError(problem);
      return;
    }
    finish(validateProductCode(typed), "typed");
  };

  // After a refusal the user may have allowed the camera in site settings: let them retry.
  const restartable = status === "error" && error?.kind !== "unsupported";

  const camera = mode === "camera";
  const zoomOn = (z) => Math.abs((zoom ?? 1) - z) < 0.05;

  return (
    <div
      className={`scanner ${camera ? "scanner--camera" : "scanner--manual"}`}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      tabIndex={-1}
      ref={overlayRef}
    >
      <div className="scanner-top">
        <IconButton icon="close" label="Lukk" onClick={onCancel} />
        <h2 className="t-label">{title}</h2>
        {camera && status === "scanning" && controls.torch ? (
          <IconButton
            icon="flash"
            label="Lommelykt"
            aria-pressed={torchOn}
            onClick={() => scanner.setTorch(!torchOn)}
          />
        ) : (
          <span className="scanner-top-side" />
        )}
      </div>

      {camera ? (
        <div className="scanner-stage">
          <video ref={videoRef} className="scanner-video" muted playsInline />
          {status === "scanning" && (
            <div className={`scanner-frame ${pairing ? "scanner-frame--square" : ""}`} aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </div>
          )}

          <div className="scanner-status" aria-live="polite">
            {status === "starting" && <p>Starter kamera…</p>}
            {status === "scanning" && !showHelp && <p>{text.aim}</p>}
            {status === "scanning" && showHelp && <p>{text.help}</p>}
            {status === "paused" && <p>Kameraet er satt på pause.</p>}
            {status === "error" && !(error?.code === "no_decoder" && decoderIssue) && (
              <p role="alert">{errorText(error, text)}</p>
            )}
            {decoderIssue && (
              <>
                <p role={decoderIssue === "none" ? "alert" : undefined}>
                  {decoderIssue === "none"
                    ? `${text.reader} ble ikke lastet. ${text.noDecoder}, eller last inn appen på nytt.`
                    : "Den innebygde strekkodeleseren ble ikke lastet, så telefonens egen brukes."}{" "}
                  Det skjer gjerne rett etter en oppdatering av appen.
                </p>
                <button type="button" className="btn btn-secondary" onClick={() => window.location.reload()}>
                  Last inn appen på nytt
                </button>
              </>
            )}
            {message && <p role="status">{message}</p>}
            {(restartable || status === "paused") && (
              <button type="button" className="btn btn-primary" onClick={() => start()}>
                Start på nytt
              </button>
            )}
          </div>

          {status === "scanning" && (controls.zoom || controls.cameras.length > 1) && (
            <div className="scanner-controls">
              {zoomSteps(controls.zoom).map((z) => (
                <button
                  key={z}
                  type="button"
                  className="chip"
                  aria-pressed={zoomOn(z)}
                  aria-label={`Zoom ${String(z).replace(".", ",")} ganger`}
                  onClick={() => scanner.setZoom(z)}
                >
                  {zoomOn(z) && <Icon name="check" small />}
                  {String(z).replace(".", ",")}×
                </button>
              ))}
              {controls.cameras.length > 1 && (
                <button type="button" className="chip" onClick={scanner.switchCamera}>
                  Bytt kamera
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <form className="scanner-stage scanner-panel" onSubmit={submitTyped} noValidate>
          <div className="field">
            <label htmlFor="typed-code">Tallene under strekkoden</label>
            <input
              id="typed-code"
              inputMode="numeric"
              autoComplete="off"
              autoFocus
              placeholder="f.eks. 7012345678901"
              value={typed}
              aria-invalid={typedError ? true : undefined}
              aria-describedby={typedError ? "typed-code-error" : undefined}
              onChange={(e) => {
                setTyped(e.target.value.replace(/[^\d ]/g, ""));
                setTypedError(null);
              }}
            />
            {typedError && (
              <p id="typed-code-error" className="error-text" role="alert">
                {typedError}
              </p>
            )}
          </div>
          <button type="submit" className="btn btn-primary btn-block">
            Bruk koden
          </button>
          <button type="button" className="btn btn-secondary btn-block" onClick={() => setMode("camera")}>
            Tilbake til kameraet
          </button>
        </form>
      )}

      {showDiag && <Diagnostics diag={diag} controls={controls} zoom={zoom} torchOn={torchOn} status={status} />}

      <div className="scanner-actions">
        {cover && <p className="t-small soft">{cover.hint}</p>}
        <div className="hstack">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={busyPhoto}
            onClick={() => photoRef.current?.click()}
          >
            <Icon name="camera" small />
            {cover ? cover.label : "Ta bilde"}
          </button>
          {camera && !pairing && (
            <button type="button" className="btn btn-secondary" onClick={() => setMode("manual")}>
              Skriv tallene
            </button>
          )}
        </div>
        <input
          ref={photoRef}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          onChange={onPhoto}
        />
        {modes}
        <button
          type="button"
          className="btn-text scanner-diag-toggle"
          aria-expanded={showDiag}
          onClick={() => setShowDiag((v) => !v)}
        >
          {showDiag ? "Skjul diagnostikk" : "Diagnostikk"}
        </button>
      </div>
    </div>
  );
}

/** Facts to screenshot when scanning does not work on a phone. */
function Diagnostics({ diag, controls, zoom, torchOn, status }) {
  if (!diag) return null;
  const rows = [
    ["Leser", diag.decoder],
    ["Merknad", diag.decoderNote],
    ["Status", status],
    ["Kamera", diag.camera],
    ["Bakkameraer", String(controls.cameras.length)],
    ["Oppløsning", diag.resolution],
    ["Fokus", diag.focus],
    ["Zoom", controls.zoom ? `${zoom ?? "?"} (${controls.zoom.min}–${controls.zoom.max})` : "støttes ikke"],
    ["Lommelykt", controls.torch ? (torchOn ? "på" : "av") : "støttes ikke"],
    ["Forsøk", String(diag.attempts)],
    ["Siste lesetid", diag.lastDecodeMs != null ? `${diag.lastDecodeMs} ms` : null],
    ["Siste lesing", diag.lastRead],
    ["Siste feil", diag.lastError],
    ["Nettleser", navigator.userAgent],
  ];
  return (
    <dl className="scanner-diag" aria-label="Diagnostikk">
      {rows
        .filter(([, v]) => v)
        .map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
    </dl>
  );
}
