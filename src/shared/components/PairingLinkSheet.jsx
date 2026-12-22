import { useEffect, useState } from "react";
import { onPairingLink, takePairingLink } from "../pairingLink.js";
import { usePairing } from "../usePairing.js";
import PairingStatus from "./PairingStatus.jsx";
import Sheet from "./Sheet.jsx";

const installed = () => window.matchMedia?.("(display-mode: standalone)").matches === true;

/**
 * Shown when the app was opened with a pairing link (pairingLink.js). Such a link
 * can open in a browser that does not share storage with the installed app, so a
 * success also says to look there.
 */
export default function PairingLinkSheet() {
  const [open, setOpen] = useState(false);
  const pairing = usePairing();
  const { offer, cancel, step } = pairing;

  useEffect(() => {
    const receive = () => {
      const link = takePairingLink();
      if (!link) return;
      setOpen(true);
      offer(link.key);
    };
    receive();
    return onPairingLink(receive);
  }, [offer]);

  if (!open) return null;
  const close = () => {
    setOpen(false);
    cancel();
  };

  return (
    <Sheet
      title="Koble til telefonen"
      onClose={close}
      foot={
        step !== "confirm" && (
          <button type="button" className="btn btn-primary btn-block" onClick={close}>
            Lukk
          </button>
        )
      }
    >
      <div className="sheet-body stack-md">
        <PairingStatus pairing={pairing} />
        {step === "connected" &&
          (installed() ? (
            <p role="status" className="success-text">
              Appen er koblet til.
            </p>
          ) : (
            <>
              <p role="status" className="success-text">
                Denne nettleseren er koblet til.
              </p>
              <p>
                <strong>Har du appen på startskjermen?</strong> Sjekk den også:
              </p>
              <ol className="moved-steps">
                <li>Åpne appen fra startskjermen.</li>
                <li>Gå til Mer → Tilkobling.</li>
                <li>Står det «Ikke koblet til»? Trykk «Skann koblingskode» der.</li>
              </ol>
            </>
          ))}
      </div>
    </Sheet>
  );
}
