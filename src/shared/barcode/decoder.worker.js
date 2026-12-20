// Barcode decoding off the main thread, with ZXing-C++ compiled to WebAssembly.
//
// The .wasm file is bundled by Vite (`?url`) and served from the app's own
// origin, so it is precached by the service worker and works offline. Nothing
// is fetched from a CDN: zxing-wasm would otherwise load it from jsDelivr.

import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";
import wasmUrl from "zxing-wasm/reader/zxing_reader.wasm?url";

const FORMATS = ["EAN13", "EAN8", "UPCA", "UPCE"];

prepareZXingModule({
  overrides: {
    locateFile: (path, prefix) => (path.endsWith(".wasm") ? wasmUrl : prefix + path),
  },
});

// Live frames: fast settings, many attempts per second. Still photos: try
// harder, since there is only one picture and the user is waiting anyway.
const LIVE = {
  formats: FORMATS,
  tryHarder: true,
  tryRotate: true,
  tryInvert: false,
  tryDownscale: true,
  maxNumberOfSymbols: 1,
};
const THOROUGH = { ...LIVE, tryInvert: true, maxNumberOfSymbols: 4 };

self.addEventListener("message", async (e) => {
  const msg = e.data || {};
  if (msg.type === "init") {
    try {
      // Decoding a 1×1 image forces the module to load and compile now, so the
      // first real frame is not the one paying for it.
      await readBarcodes(new ImageData(1, 1), LIVE);
      self.postMessage({ type: "ready" });
    } catch (err) {
      self.postMessage({ type: "init_error", error: String(err?.message || err) });
    }
    return;
  }
  if (msg.type === "decode") {
    try {
      const found = await readBarcodes(msg.imageData, msg.thorough ? THOROUGH : LIVE);
      const results = found
        .filter((r) => r.isValid && r.text)
        .map((r) => ({ text: r.text, format: r.format }));
      self.postMessage({ type: "result", id: msg.id, results });
    } catch (err) {
      self.postMessage({ type: "result", id: msg.id, error: String(err?.message || err) });
    }
  }
});
