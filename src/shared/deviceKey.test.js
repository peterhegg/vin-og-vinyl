// The phone's side of the device key: where it goes, where it never goes, and what
// the app does without one. The modules are loaded through Vite, as in the app.

import test, { after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { createServer } from "vite";

import { keyFromHash, keyFromText, pairingLink } from "./deviceKeyFormat.js";
import { isKeyRequired, searchErrorText } from "./searchErrors.js";

const newKey = () => randomBytes(32).toString("base64url");
const PROXY = "https://proxy.test";
const LEGACY = "old-shared-token";

// ---- A browser small enough for these modules ----

const stored = new Map();
const replaced = [];
globalThis.window = Object.assign(new EventTarget(), {
  localStorage: {
    getItem: (k) => stored.get(k) ?? null,
    setItem: (k, v) => void stored.set(k, String(v)),
    removeItem: (k) => void stored.delete(k),
  },
  location: { hash: "", pathname: "/vin-og-vinyl/", search: "" },
  history: { state: { nav: "kept" }, replaceState: (...args) => replaced.push(args) },
});

const servers = [];
/** The app's modules as built with these variables, and only these: no local settings are read. */
async function load(vars) {
  for (const name of ["VITE_PROXY_URL", "VITE_APP_TOKEN"]) {
    if (vars[name]) process.env[name] = vars[name];
    else delete process.env[name];
  }
  const server = await createServer({
    configFile: false,
    envDir: false,
    logLevel: "error",
    server: { middlewareMode: true, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    appType: "custom",
  });
  servers.push(server);
  return {
    proxy: await server.ssrLoadModule("/src/shared/proxyClient.js"),
    device: await server.ssrLoadModule("/src/shared/deviceKey.js"),
    server,
  };
}
after(() => Promise.all(servers.map((s) => s.close())));

const today = await load({ VITE_PROXY_URL: PROXY, VITE_APP_TOKEN: LEGACY }); // LEGACY_TOKEN
const later = await load({ VITE_PROXY_URL: PROXY }); // the old token is gone
const bare = await load({});

let sent = [];
let answer;
beforeEach(() => {
  stored.clear();
  sent = [];
  answer = () => Response.json({ ok: true });
  globalThis.fetch = async (url, options) => {
    sent.push({ url: String(url), auth: options.headers.Authorization, body: options.body });
    return answer();
  };
});
const refusal = (extra) => () => Response.json({ error: "device_key_required", ...extra }, { status: 401 });

// ---- What is sent ----

// LEGACY_TOKEN: the first and last call go away with the old token.
test("a phone without a key sends the old token, a phone with one sends the key, in the header only", async () => {
  await today.proxy.proxyJson("features");
  assert.equal(sent[0].auth, `Bearer ${LEGACY}`);

  const key = newKey();
  assert.equal(today.device.saveDeviceKey(key), true);
  await today.proxy.proxyJson("search", { q: "barolo" });
  await today.proxy.proxyPost("evening/plan", { a: 1 });
  assert.equal(await today.proxy.checkDeviceKey(key), "other");
  assert.equal(sent.length, 4);
  for (const call of sent.slice(1)) {
    assert.equal(call.auth, `Bearer ${key}`);
    assert.ok(!call.url.includes(key) && !String(call.body).includes(key));
  }

  today.device.removeDeviceKey();
  await today.proxy.proxyJson("features");
  assert.equal(sent.at(-1).auth, `Bearer ${LEGACY}`);
});

test("with the old token gone the app still counts as set up, and asks for a key without calling", async () => {
  assert.equal(later.proxy.proxyConfigured(), true);
  await assert.rejects(later.proxy.proxyJson("features"), (e) => isKeyRequired(e));
  assert.equal(sent.length, 0);
  later.device.saveDeviceKey(newKey());
  assert.deepEqual(await later.proxy.proxyJson("features"), { ok: true });
});

test("a build without a Worker says so, not that a key is missing", async () => {
  assert.equal(bare.proxy.proxyConfigured(), false);
  await assert.rejects(bare.proxy.proxyJson("features"), { code: "not_configured" });
  assert.equal(await bare.proxy.checkDeviceKey(newKey()), "not_configured");
});

// ---- A refused key ----

test("a refused key gives one clear error and is not sent again and again; a new key is", async () => {
  today.device.saveDeviceKey(newKey());
  answer = refusal();
  for (let i = 0; i < 5; i++) {
    await assert.rejects(today.proxy.proxyJson("search", { q: "x" }), (e) => isKeyRequired(e) && e.code === 401);
  }
  assert.equal(sent.length, 1);

  answer = () => Response.json([]);
  today.device.saveDeviceKey(newKey());
  assert.deepEqual(await today.proxy.proxyJson("search", { q: "x" }), []);
});

test("a refused key works again as soon as the Worker says it is good", async () => {
  const key = newKey();
  today.device.saveDeviceKey(key);
  answer = refusal();
  await assert.rejects(today.proxy.proxyJson("features"));
  answer = () => Response.json({ deviceKeys: true, valid: true });
  assert.equal(await today.proxy.checkDeviceKey(key), "valid");
  await today.proxy.proxyJson("features");
  assert.equal(sent.length, 3);
});

test("the error is never mistaken for an upstream refusal or an empty answer", () => {
  assert.equal(isKeyRequired({ code: 401, reason: "device_key_required" }), true);
  for (const e of [
    null,
    { code: 401, reason: "upstream_error" },
    { code: 401, reason: "discogs_token_invalid" },
    { code: 502, reason: "upstream_auth" },
    { code: 429, reason: "rate_limited" },
    { code: "network" },
  ]) {
    assert.equal(isKeyRequired(e), false);
  }
  assert.match(searchErrorText({ code: 401, reason: "device_key_required" }, "Vinmonopolet"), /ikke koblet til/);
});

test("checking a key: every answer has its own name", async () => {
  const check = () => today.proxy.checkDeviceKey(newKey());
  answer = () => Response.json({ deviceKeys: true, valid: true });
  assert.equal(await check(), "valid");
  answer = refusal({ deviceKeys: true, valid: false });
  assert.equal(await check(), "rejected");
  answer = () => Response.json({ error: "unauthorized" }, { status: 401 });
  assert.equal(await check(), "unsupported");
  answer = () => Response.json({ error: "rate_limited" }, { status: 429 });
  assert.equal(await check(), "rate_limited");
  answer = () => new Response("<html>", { status: 500 });
  assert.equal(await check(), "other");
  answer = () => {
    throw new TypeError("Failed to fetch");
  };
  assert.equal(await check(), "network");
});

// ---- Storage ----

test("only a whole key is stored, and full storage does not look like success", () => {
  for (const bad of ["", "x", "A".repeat(42), "A".repeat(44), "A".repeat(42) + "=", null]) {
    assert.equal(today.device.saveDeviceKey(bad), false);
  }
  assert.equal(stored.size, 0);
  stored.set("vin-og-vinyl.deviceKey", "damaged");
  assert.equal(today.device.getDeviceKey(), null);

  const { setItem } = window.localStorage;
  window.localStorage.setItem = () => {
    throw new Error("QuotaExceededError");
  };
  try {
    assert.equal(today.device.saveDeviceKey(newKey()), false);
  } finally {
    window.localStorage.setItem = setItem;
  }
});

// ---- The link ----

test("the link's key is read only when it is exactly one key", () => {
  const key = newKey();
  assert.equal(keyFromHash(`#koble=${key}`), key);
  for (const bad of ["", "#", "#koble=", `#koble=${key}A`, `#koble=${key.slice(1)}`, `#koble=${key}&x=1`, `#x=${key}`, `#koble=${"å".repeat(43)}`]) {
    assert.equal(keyFromHash(bad), null, bad);
  }
  assert.equal(keyFromText(` ${key}\n`), key);
  assert.equal(keyFromText(pairingLink("https://peterhegg.github.io/vin-og-vinyl/", key)), key);
  for (const bad of ["https://example.com/", `javascript:x#koble=${key}`, "7012345678901", null]) assert.equal(keyFromText(bad), null);
});

test("the key is out of the address before the app starts, and is handed over once", async () => {
  const key = newKey();
  window.location.hash = `#koble=${key}`;
  window.location.search = "?x=1";
  const link = await today.server.ssrLoadModule("/src/shared/pairingLink.js");
  assert.deepEqual(replaced, [[{ nav: "kept" }, "", "/vin-og-vinyl/?x=1"]]);
  assert.deepEqual(link.takePairingLink(), { key });
  assert.equal(link.takePairingLink(), null);

  // Opened again while the app runs, this time damaged: removed all the same.
  let told = 0;
  link.onPairingLink(() => (told += 1));
  window.location.hash = "#koble=damaged";
  window.dispatchEvent(new Event("popstate"));
  assert.equal(replaced.length, 2);
  assert.equal(told, 1);
  assert.deepEqual(link.takePairingLink(), { key: null });

  window.location.hash = "#something-else";
  window.dispatchEvent(new Event("hashchange"));
  assert.equal(replaced.length, 2);
  window.location.hash = "";

  const main = await readFile(new URL("../main.jsx", import.meta.url), "utf8");
  assert.match(main, /^import "\.\/shared\/pairingLink\.js";/);
});

// ---- Where the key never goes ----

/** Just enough IndexedDB for reading a backup out. */
function fakeIndexedDB(rows) {
  const request = (result) => {
    const r = Object.assign(new EventTarget(), { result });
    queueMicrotask(() => r.onsuccess?.({ target: r }));
    return r;
  };
  const db = Object.assign(new EventTarget(), {
    objectStoreNames: { contains: () => true },
    close() {},
    transaction() {
      const tx = new EventTarget();
      tx.objectStore = (name) => ({
        transaction: tx,
        getAll: () => request(rows[name] ?? []),
        get: () => request(undefined),
        put: () => request(undefined),
      });
      setTimeout(() => tx.oncomplete?.(), 5);
      return tx;
    },
  });
  return { open: () => request(db) };
}

test("the key is not in the backup file", async () => {
  const key = newKey();
  today.device.saveDeviceKey(key);
  globalThis.indexedDB = fakeIndexedDB({ wines: [{ id: "w1", name: "Barolo" }], records: [{ id: "r1", title: "Kind of Blue" }] });
  const backup = await today.server.ssrLoadModule("/src/shared/backup.js");
  const text = await (await backup.createBackupBlob()).text();
  assert.equal(JSON.parse(text).wines[0].name, "Barolo");
  assert.equal(JSON.parse(text).records[0].title, "Kind of Blue");
  assert.ok(!text.includes(key));
  assert.ok(!/deviceKey|koble=/.test(text));
});

test("only the modules that need the key can read it, and nothing copies all of localStorage", async () => {
  const src = new URL("../", import.meta.url);
  const files = (await readdir(src, { recursive: true })).filter((f) => /\.jsx?$/.test(f) && !f.endsWith(".test.js"));
  const readers = [];
  for (const file of files) {
    const code = await readFile(new URL(file, src), "utf8");
    if (/getDeviceKey/.test(code)) readers.push(file);
    assert.ok(!/localStorage\.key\(|(keys|entries|values|stringify)\([^)]*localStorage/.test(code), file);
  }
  assert.deepEqual(readers.sort(), [
    "shared/components/DeviceKeySettings.jsx",
    "shared/deviceKey.js",
    "shared/proxyClient.js",
    "shared/usePairing.js",
  ]);
});
