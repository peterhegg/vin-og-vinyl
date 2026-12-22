// One interface over the two barcode decoders the app can use.
//
// 1. ZXing (zxing-wasm) in a Web Worker. It ships with the app and is
//    precached, so it works offline and does not depend on what the phone's
//    Chrome happens to support. It runs off the main thread, so the camera
//    preview stays smooth while it works.
// 2. The browser's own BarcodeDetector, where there is one.
//
// They fail on different pictures (in tests ZXing alone read 49 of 68
// generated codes, together they read 57), so live frames take turns between
// them and a still photo is tried with both. Every result is checked against
// the GS1 check digit before it is returned.
//
// The same decoders read the pairing code (a QR code, see kinds.js).

import { SCAN_KIND } from "./kinds.js";

const READY_TIMEOUT_MS = 10000;

function nativeFormatName(f) {
  return { ean_13: "EAN-13", ean_8: "EAN-8", upc_a: "UPC-A", upc_e: "UPC-E" }[f] ?? f;
}

/** First valid code of this kind among raw decoder results, or null. */
function firstValid(results, kind) {
  for (const r of results) {
    const v = kind.read(r.text, r.format);
    if (v) return v;
  }
  return null;
}

function startWorkerDecoder(kind) {
  const worker = new Worker(new URL("./decoder.worker.js", import.meta.url), { type: "module" });
  let nextId = 1;
  const pending = new Map();
  let failed = null;

  const ready = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("zxing_ready_timeout")), READY_TIMEOUT_MS);
    worker.addEventListener("message", (e) => {
      const msg = e.data || {};
      if (msg.type === "ready") {
        clearTimeout(timer);
        resolve();
      } else if (msg.type === "init_error") {
        clearTimeout(timer);
        reject(new Error(msg.error || "zxing_init_failed"));
      } else if (msg.type === "result") {
        const p = pending.get(msg.id);
        if (!p) return;
        pending.delete(msg.id);
        if (msg.error) p.reject(new Error(msg.error));
        else p.resolve(msg.results || []);
      }
    });
    worker.addEventListener("error", (e) => {
      clearTimeout(timer);
      failed = new Error(e.message || "zxing_worker_error");
      for (const p of pending.values()) p.reject(failed);
      pending.clear();
      reject(failed);
    });
  });
  worker.postMessage({ type: "init", options: kind.zxing });

  return {
    name: "ZXing (zxing-wasm)",
    short: "ZXing",
    ready,
    get dead() {
      return Boolean(failed);
    },
    decodeRaw(imageData, { thorough = false, transfer = true } = {}) {
      if (failed) return Promise.reject(failed);
      const id = nextId++;
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        // By default the pixel buffer is transferred, not copied: the caller
        // must not reuse it afterwards.
        worker.postMessage(
          { type: "decode", id, imageData, thorough },
          transfer ? [imageData.data.buffer] : []
        );
      });
    },
    dispose() {
      worker.terminate();
      for (const p of pending.values()) p.reject(new Error("decoder_disposed"));
      pending.clear();
    },
  };
}

async function startNativeDecoder(kind) {
  if (typeof window === "undefined" || !("BarcodeDetector" in window)) return null;
  let formats = kind.native;
  try {
    const supported = await window.BarcodeDetector.getSupportedFormats();
    formats = kind.native.filter((f) => supported.includes(f));
  } catch {
    /* keep the full list */
  }
  if (!formats.length) return null;
  const detector = new window.BarcodeDetector({ formats });
  return {
    name: "BarcodeDetector (nettleserens egen)",
    short: "nettleser",
    ready: Promise.resolve(),
    // Some phones expose a detector that throws on every call: after a few
    // errors in a row, leave the frames to ZXing.
    errorsInRow: 0,
    get dead() {
      return this.errorsInRow >= 5;
    },
    async decodeRaw(imageData) {
      try {
        const codes = await detector.detect(imageData);
        this.errorsInRow = 0;
        return codes.map((c) => ({ text: c.rawValue, format: nativeFormatName(c.format) }));
      } catch (e) {
        this.errorsInRow++;
        throw e;
      }
    },
    dispose() {},
  };
}

const copyImageData = (img) => new ImageData(new Uint8ClampedArray(img.data), img.width, img.height);

/**
 * Start every decoder that can run. Resolves to
 *   { name, engineCount, fallbackReason, decode(), decodeAll(), dispose() }
 * or to null when none can (taking a photo still fails then, typing works).
 */
export async function createDecoder(kind = SCAN_KIND.PRODUCT) {
  const engines = [];
  let fallbackReason = null;
  try {
    const zx = startWorkerDecoder(kind);
    try {
      await zx.ready;
      engines.push(zx);
    } catch (e) {
      zx.dispose();
      fallbackReason = e.message;
    }
  } catch (e) {
    fallbackReason = e.message;
  }
  const native = await startNativeDecoder(kind).catch(() => null);
  if (native) engines.push(native);
  if (!engines.length) return null;

  const tag = (hit, impl) => (hit ? { ...hit, engine: impl.short } : null);
  return {
    name: engines.map((e) => e.name).join(" + "),
    engineCount: engines.length,
    fallbackReason,
    /**
     * Decode with one engine (live frames take turns): `engine` is an index.
     * A crashed engine is skipped; with none left this throws "no_decoder".
     */
    async decode(imageData, { engine = 0, thorough = false } = {}) {
      const live = engines.filter((e) => !e.dead);
      if (!live.length) throw new Error("no_decoder");
      const impl = live[engine % live.length];
      return tag(firstValid(await impl.decodeRaw(imageData, { thorough }), kind), impl);
    },
    /** Try every engine in turn on one picture (a photo); first valid code wins. */
    async decodeAll(imageData) {
      let lastError = null;
      const live = engines.filter((e) => !e.dead);
      if (!live.length) throw new Error("no_decoder");
      for (let i = 0; i < live.length; i++) {
        const impl = live[i];
        const last = i === live.length - 1;
        try {
          const raw = await impl.decodeRaw(last ? imageData : copyImageData(imageData), { thorough: true });
          const hit = firstValid(raw, kind);
          if (hit) return tag(hit, impl);
        } catch (e) {
          lastError = e;
        }
      }
      if (lastError && live.length === 1) throw lastError;
      return null;
    },
    dispose: () => engines.forEach((e) => e.dispose()),
  };
}
