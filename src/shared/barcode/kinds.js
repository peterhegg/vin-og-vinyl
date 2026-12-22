// What the scanner can look for: the codes to ask each decoder for, and the check
// a read must pass before it counts.

import { keyFromText } from "../deviceKeyFormat.js";
import { validateProductCode } from "./ean.js";

export const SCAN_KIND = {
  /** The barcode on a bottle or a sleeve. */
  PRODUCT: {
    zxing: { formats: ["EAN13", "EAN8", "UPCA", "UPCE"] },
    native: ["ean_13", "ean_8", "upc_a", "upc_e"],
    read: validateProductCode,
  },
  /** The pairing code from `npm run koble-telefon`. `secret` keeps it off the screen. */
  PAIRING: {
    zxing: { formats: ["QRCode"], tryInvert: true },
    native: ["qr_code"],
    read: (text) => {
      const key = keyFromText(text);
      return key ? { code: key, format: "QR", secret: true } : null;
    },
  },
};
