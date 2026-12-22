import { useCallback, useEffect, useRef, useState } from "react";
import { createDecoder } from "./barcode/decoder.js";
import { SCAN_KIND } from "./barcode/kinds.js";

// Live barcode scanning from the rear camera.
//
// What used to go wrong, and what this does instead:
// - Only the browser's BarcodeDetector was used; when it read nothing the loop
//   just kept going. Now ZXing (bundled, offline) and the browser's detector
//   take turns, every read is check-digit verified, and failures are counted
//   and shown (diagnostics).
// - The torch came on by itself and glared on bottles and shrink-wrap. It is
//   now a switch, off by default.
// - facingMode "environment" can pick an ultra-wide lens that cannot focus up
//   close. The main rear camera is chosen by name and remembered, the user can
//   switch lens and zoom.
// - Only a cropped, upscaled patch was read. Frames now alternate between the
//   whole picture (downscaled) and the guide box at full resolution.
// - A dead stream or a trip to the background left a black screen. The stream
//   is watched, stopped when the app is hidden, and restarted on return, with a
//   "Start på nytt" button when that fails.

export const cameraSupported =
  typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);

const CAMERA_KEY = "vin-og-vinyl.scannerCameraId";
const FRAME_INTERVAL_MS = 120; // pause between decode attempts
const FULL_MAX_WIDTH = 1280; // whole-frame reads are downscaled to this
// The guide box (.scanner-frame: inset 30% 12%), loosened a little.
const BOX = { x: 0.08, y: 0.24, w: 0.84, h: 0.52 };
const STALL_MS = 4000; // no new video frame for this long = dead camera

function readStoredCamera() {
  try {
    return window.localStorage.getItem(CAMERA_KEY);
  } catch {
    return null;
  }
}
function storeCamera(id) {
  try {
    if (id) window.localStorage.setItem(CAMERA_KEY, id);
  } catch {
    /* advisory only */
  }
}

/**
 * Rear cameras, best first. Android Chrome labels them "camera2 0, facing
 * back", "camera2 2, facing back", …: the lowest number is the main lens, the
 * others are usually ultra-wide, tele or macro.
 */
export function rankRearCameras(devices) {
  const video = devices.filter((d) => d.kind === "videoinput");
  const rear = video.filter((d) => /back|rear|environment|bak/i.test(d.label));
  const list = rear.length ? rear : video;
  const num = (d) => {
    const m = /camera2?\s*(\d+)/i.exec(d.label);
    return m ? Number(m[1]) : 99;
  };
  const penalty = (d) => (/wide|ultra|tele|macro|depth|zoom/i.test(d.label) ? 1 : 0);
  return list.slice().sort((a, b) => penalty(a) - penalty(b) || num(a) - num(b));
}

/** A device key is never shown, not in the diagnostics either. */
const shown = (hit) => (hit.secret ? "koblingskode" : hit.code);

function errorKind(e) {
  const name = e?.name || "";
  if (name === "NotAllowedError" || name === "SecurityError") return "permission";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "no_camera";
  if (name === "NotReadableError" || name === "AbortError") return "busy";
  if (e?.message === "camera_stream_ended" || e?.message === "camera_stalled") return "stopped";
  if (e?.message === "unsupported") return "unsupported";
  return "other";
}

/**
 * `onDetected({ code, format })` is called once per successful read; scanning
 * stops first. Attach `videoRef` to a <video>. `kind` is what to look for, fixed
 * for as long as the scanner is open.
 */
export function useBarcode({ onDetected, kind = SCAN_KIND.PRODUCT } = {}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const timerRef = useRef(null);
  const decoderRef = useRef(null); // the started decoder, once ready
  const decoderPromiseRef = useRef(null); // one start at a time, shared by all callers
  const mountedRef = useRef(false);
  const canvasesRef = useRef({}); // one per frame shape, so sizes are not reallocated every frame
  const runRef = useRef(0); // bumps on every start/stop; stale loops see a mismatch and quit
  const onDetectedRef = useRef(onDetected);
  onDetectedRef.current = onDetected;

  const [status, setStatus] = useState("idle"); // idle | starting | scanning | paused | error
  const pausedRef = useRef(false); // hidden mid-scan: restart on return
  const [error, setError] = useState(null); // { kind, code, message }
  const [controls, setControls] = useState({ torch: false, zoom: null, cameras: [] });
  const [torchOn, setTorchOn] = useState(false);
  const [zoom, setZoomState] = useState(null);
  // ZXing did not start (e.g. an old page after an app update asks for a file
  // that is gone): scanning falls back to the browser's detector, if any.
  const [decoderIssue, setDecoderIssue] = useState(null);

  // Counters live in a ref: they change ~8 times a second and must not re-render.
  const diag = useRef({
    decoder: "starter…",
    decoderNote: null,
    camera: null,
    resolution: null,
    focus: null,
    attempts: 0,
    lastError: null,
    lastRead: null,
    lastDecodeMs: null,
    startedAt: null,
  });

  const stopStream = useCallback(() => {
    clearTimeout(timerRef.current);
    timerRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const stop = useCallback(() => {
    runRef.current++;
    stopStream();
    setStatus("idle");
  }, [stopStream]);

  const fail = useCallback(
    (e) => {
      runRef.current++;
      stopStream();
      diag.current.lastError = e?.name ? `${e.name}: ${e.message}` : String(e?.message || e);
      setError({ kind: errorKind(e), code: e?.message ?? null, message: diag.current.lastError });
      setStatus("error");
    },
    [stopStream]
  );

  // Callers that ask while a start is under way share it: two starts would
  // leave a second worker running that nothing ever stops.
  const ensureDecoder = useCallback(() => {
    if (!decoderPromiseRef.current) {
      const p = createDecoder(kind).then((dec) => {
        if (!mountedRef.current || decoderPromiseRef.current !== p) {
          dec?.dispose(); // unmounted while starting
          return null;
        }
        if (!dec) decoderPromiseRef.current = null; // let "Start på nytt" try again
        decoderRef.current = dec;
        setDecoderIssue(dec?.fallbackReason ?? (dec ? null : "none"));
        diag.current.decoder = dec ? dec.name : "ingen";
        diag.current.decoderNote = dec?.fallbackReason ? `ZXing startet ikke: ${dec.fallbackReason}` : null;
        return dec;
      });
      decoderPromiseRef.current = p;
    }
    return decoderPromiseRef.current;
  }, [kind]);

  /** Grab the current frame, alternating whole picture and guide box. */
  const grabFrame = useCallback((video, whole) => {
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (!vw || !vh) return null;
    const key = whole ? "whole" : "box";
    const canvas = (canvasesRef.current[key] ??= document.createElement("canvas"));
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    let sx = 0, sy = 0, sw = vw, sh = vh, scale = Math.min(1, FULL_MAX_WIDTH / vw);
    if (!whole) {
      sx = Math.round(vw * BOX.x);
      sy = Math.round(vh * BOX.y);
      sw = Math.round(vw * BOX.w);
      sh = Math.round(vh * BOX.h);
      scale = 1;
    }
    const w = Math.round(sw * scale);
    const h = Math.round(sh * scale);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, w, h);
    return ctx.getImageData(0, 0, canvas.width, canvas.height);
  }, []);

  const loop = useCallback(
    (run) => {
      // Frames cycle through whole picture / guide box × each decoder.
      let frameNo = 0;
      let lastTime = -1;
      let lastProgressAt = performance.now();
      const tick = async () => {
        if (run !== runRef.current) return;
        const video = videoRef.current;
        const dec = decoderRef.current;
        if (!video || !dec) return;

        // Stall watchdog: the stream can stay "live" while no frames arrive.
        if (video.currentTime !== lastTime) {
          lastTime = video.currentTime;
          lastProgressAt = performance.now();
        } else if (performance.now() - lastProgressAt > STALL_MS) {
          fail(new Error("camera_stalled"));
          return;
        }

        try {
          const whole = frameNo % 2 === 0;
          const engine = Math.floor(frameNo / 2) % dec.engineCount;
          frameNo++;
          const frame = grabFrame(video, whole);
          if (frame) {
            const t0 = performance.now();
            diag.current.attempts++;
            const hit = await dec.decode(frame, { engine });
            diag.current.lastDecodeMs = Math.round(performance.now() - t0);
            if (run !== runRef.current) return;
            if (hit) {
              diag.current.lastRead = `${shown(hit)} (${hit.format}, ${hit.engine}, ${whole ? "hele bildet" : "rammen"})`;
              runRef.current++;
              stopStream();
              setStatus("idle");
              onDetectedRef.current?.(hit);
              return;
            }
          }
        } catch (e) {
          diag.current.lastError = String(e?.message || e);
          // Every decoder has died (e.g. the worker crashed): say so instead
          // of showing a live picture that can never read anything.
          if (e?.message === "no_decoder" && run === runRef.current) {
            fail(e);
            return;
          }
        }
        if (run === runRef.current) timerRef.current = setTimeout(tick, FRAME_INTERVAL_MS);
      };
      tick();
    },
    [fail, grabFrame, stopStream]
  );

  const openStream = useCallback(async (deviceId) => {
    const base = { width: { ideal: 1920 }, height: { ideal: 1080 } };
    const video = deviceId
      ? { ...base, deviceId: { exact: deviceId } }
      : { ...base, facingMode: { ideal: "environment" } };
    return navigator.mediaDevices.getUserMedia({ video, audio: false });
  }, []);

  const start = useCallback(
    async (deviceId = null) => {
      const run = ++runRef.current;
      stopStream();
      setError(null);
      setStatus("starting");
      setTorchOn(false);
      if (!cameraSupported) {
        fail(new Error("unsupported"));
        return;
      }
      try {
        const decoderPromise = ensureDecoder();
        const wanted = deviceId || readStoredCamera();
        let stream;
        try {
          stream = await openStream(wanted);
        } catch (e) {
          // A remembered camera can disappear (other phone, restored backup of settings).
          if (!wanted || e?.name === "NotAllowedError") throw e;
          stream = await openStream(null);
        }
        if (run !== runRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        // Labels are only readable after permission: now pick the main lens.
        let cameras = [];
        try {
          cameras = rankRearCameras(await navigator.mediaDevices.enumerateDevices());
        } catch {
          /* keep whatever we got */
        }
        const current = stream.getVideoTracks()[0]?.getSettings?.().deviceId;
        if (!deviceId && !wanted && cameras[0] && current && cameras[0].deviceId !== current) {
          stream.getTracks().forEach((t) => t.stop());
          stream = await openStream(cameras[0].deviceId);
          if (run !== runRef.current) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
        }
        // A newer start may have begun while the lenses were listed; its stopStream()
        // ran before this stream was stored, so stop it here or the camera stays on.
        if (run !== runRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        const track = stream.getVideoTracks()[0];
        track?.addEventListener("ended", () => {
          if (run === runRef.current) fail(new Error("camera_stream_ended"));
        });

        const caps = track?.getCapabilities?.() ?? {};
        const settings = track?.getSettings?.() ?? {};
        storeCamera(settings.deviceId);
        if (Array.isArray(caps.focusMode) && caps.focusMode.includes("continuous")) {
          await track.applyConstraints({ advanced: [{ focusMode: "continuous" }] }).catch(() => {});
        }
        const zoomCap =
          caps.zoom && Number.isFinite(caps.zoom.max) && caps.zoom.max > (caps.zoom.min ?? 1)
            ? { min: caps.zoom.min ?? 1, max: caps.zoom.max, step: caps.zoom.step || 0.1 }
            : null;
        setControls({ torch: Boolean(caps.torch), zoom: zoomCap, cameras });
        setZoomState(zoomCap ? settings.zoom ?? zoomCap.min : null);

        const v = videoRef.current;
        if (!v) {
          stopStream();
          return;
        }
        v.srcObject = stream;
        v.setAttribute("playsinline", "true");
        v.muted = true;
        await v.play();

        Object.assign(diag.current, {
          camera: track?.label || "ukjent",
          resolution: `${v.videoWidth}×${v.videoHeight}`,
          focus: settings.focusMode ?? (caps.focusMode ? caps.focusMode.join("/") : "ukjent"),
          startedAt: Date.now(),
        });

        const dec = await decoderPromise;
        if (run !== runRef.current) return;
        if (!dec) {
          fail(new Error("no_decoder"));
          return;
        }
        setStatus("scanning");
        loop(run);
      } catch (e) {
        if (run === runRef.current) fail(e);
      }
    },
    [ensureDecoder, fail, loop, openStream, stopStream]
  );

  const setTorch = useCallback(async (on) => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    try {
      await track.applyConstraints({ advanced: [{ torch: on }] });
      setTorchOn(on);
    } catch (e) {
      diag.current.lastError = `torch: ${e?.message || e}`;
    }
  }, []);

  const setZoom = useCallback(async (z) => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    try {
      await track.applyConstraints({ advanced: [{ zoom: z }] });
      setZoomState(z);
    } catch (e) {
      diag.current.lastError = `zoom: ${e?.message || e}`;
    }
  }, []);

  const switchCamera = useCallback(() => {
    const list = controls.cameras;
    if (list.length < 2) return;
    const current = streamRef.current?.getVideoTracks()[0]?.getSettings?.().deviceId;
    const i = list.findIndex((c) => c.deviceId === current);
    start(list[(i + 1) % list.length].deviceId);
  }, [controls.cameras, start]);

  // Stop the camera while the app is hidden (Android may kill it anyway), and
  // pick up again on return.
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) {
        if (streamRef.current) {
          runRef.current++;
          stopStream();
          pausedRef.current = true;
          setStatus("paused");
        }
      } else if (pausedRef.current) {
        pausedRef.current = false;
        start();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [start, stopStream]);

  // Release camera and worker on unmount (also one still starting).
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      runRef.current++;
      stopStream();
      const pending = decoderPromiseRef.current;
      decoderPromiseRef.current = null;
      decoderRef.current = null;
      pending?.then((dec) => dec?.dispose());
    };
  }, [stopStream]);

  /** Decode a still picture (the "take a photo" fallback). */
  const decodeImage = useCallback(
    async (file) => {
      const dec = await ensureDecoder();
      if (!dec) throw new Error("no_decoder");
      const bitmap = await createImageBitmap(file);
      try {
        // Big enough for thin bars, small enough to decode in reasonable time.
        const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        diag.current.attempts++;
        const hit = await dec.decodeAll(ctx.getImageData(0, 0, canvas.width, canvas.height));
        if (hit) diag.current.lastRead = `${shown(hit)} (${hit.format}, ${hit.engine}, bilde)`;
        return hit;
      } finally {
        bitmap.close?.();
      }
    },
    [ensureDecoder]
  );

  const getDiagnostics = useCallback(() => ({ ...diag.current }), []);

  return {
    videoRef,
    status,
    error,
    controls,
    torchOn,
    zoom,
    decoderIssue,
    start,
    stop,
    setTorch,
    setZoom,
    switchCamera,
    decodeImage,
    getDiagnostics,
  };
}
