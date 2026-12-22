// The pairing script without Cloudflare: a fake wrangler, Worker and terminal.

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";

import "../src/shared/workerTestSetup.js";
import worker from "../cloudflare-worker.js";
import { SCAN_KIND } from "../src/shared/barcode/kinds.js";
import { APP_URL, Stop, pairPhone, qrLines, secretName, workerUrlFrom } from "./koble-telefon.mjs";

const KEY = /[A-Za-z0-9_-]{43}/;
const PROXY = "https://vin-og-vinyl-proxy.someone.workers.dev";
const PAGE = `<meta content="default-src 'none'; connect-src 'self' ${PROXY} https://api.discogs.com; base-uri 'none'">`;
const LOGGED_OUT = "In a non-interactive environment, it's necessary to set a CLOUDFLARE_API_TOKEN environment variable";

/** Everything around the script. `env` is the live Worker's; `wrangler secret put` writes to it. */
function world({ env = { CLIENT_TOKEN: "old" }, answers = [], loggedIn = true, oldWorker = false, putFails = false, ...terminal } = {}) {
  const w = { env, said: [], shown: null, wranglerArgs: [], stdin: [], asked: [] };
  w.deps = {
    name: "telefon",
    sleep: async () => {},
    fetch: async (url, options) => {
      if (url === APP_URL) return new Response(PAGE);
      assert.ok(url.startsWith(`${PROXY}/`), url);
      if (oldWorker) return Response.json({ error: "unauthorized" }, { status: 401 });
      return worker.fetch(new Request(url, options), w.env, { waitUntil() {} });
    },
    wrangler: async (args, stdin = "") => {
      w.wranglerArgs.push(args);
      w.stdin.push(stdin);
      const result = (code, output) => ({ code, output, version: "1.2.3" });
      if (!loggedIn) return result(1, LOGGED_OUT);
      if (args[1] === "list") return result(0, `notice\n${JSON.stringify(Object.keys(w.env).map((name) => ({ name })))}`);
      if (putFails) return result(1, `could not store ${stdin}`);
      w.env = { ...w.env, [args[2]]: stdin };
      return result(0, "Success");
    },
    terminal: {
      interactive: true,
      columns: () => 100,
      rows: () => 50,
      say: (line) => w.said.push(line),
      ask: async (q) => (w.asked.push(q), answers.shift() ?? true),
      showOnce: async (lines) => void (w.shown = lines),
      ...terminal,
    },
  };
  w.run = () => pairPhone(w.deps);
  return w;
}

/** Turns the terminal lines back into a picture and reads it with the app's own scanner settings. */
async function scan(lines) {
  const wasmBinary = await readFile(new URL("../node_modules/zxing-wasm/dist/reader/zxing_reader.wasm", import.meta.url));
  await prepareZXingModule({ overrides: { wasmBinary }, fireImmediately: true });
  const rows = lines.flatMap((line) => {
    const cells = [...line.matchAll(/38;5;(\d+);48;5;(\d+)m▀/g)];
    return [cells.map((c) => c[1] === "16"), cells.map((c) => c[2] === "16")];
  });
  const scale = 4;
  const width = rows[0].length * scale;
  const height = rows.length * scale;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const v = rows[Math.floor(y / scale)][Math.floor(x / scale)] ? 0 : 255;
      data.set([v, v, v, 255], (y * width + x) * 4);
    }
  }
  const found = await readBarcodes({ data, width, height, colorSpace: "srgb" }, SCAN_KIND.PAIRING.zxing);
  return found.map((r) => r.text);
}

test("the key goes to wrangler on stdin and to the screen as a code the app can scan, nowhere else", async () => {
  const w = world();
  await w.run();
  const key = w.env.DEVICE_KEY_TELEFON;
  assert.match(key, new RegExp(`^${KEY.source}$`));
  assert.deepEqual(w.stdin, ["", key]);
  assert.deepEqual(w.wranglerArgs[1], ["secret", "put", "DEVICE_KEY_TELEFON", "--name", "vin-og-vinyl-proxy"]);
  for (const text of [...w.said, ...w.asked, ...w.shown, ...w.wranglerArgs.flat()]) assert.ok(!text.includes(key));

  const [text] = await scan(w.shown.filter((l) => l.includes("▀")));
  assert.equal(text, `${APP_URL}#koble=${key}`);
  assert.equal(SCAN_KIND.PAIRING.read(text).code, key);
});

test("a Worker from before device keys stops the script before anything is made", async () => {
  const w = world({ oldWorker: true });
  await assert.rejects(w.run(), (e) => e instanceof Stop && /støtter ikke nøkler ennå/.test(e.message));
  assert.deepEqual(w.wranglerArgs, []);
});

test("not logged in: says how, with the pinned version, and changes nothing", async () => {
  const w = world({ loggedIn: false });
  await assert.rejects(w.run(), (e) => e instanceof Stop && /npx wrangler@1\.2\.3 login/.test(e.message));
  assert.equal(w.wranglerArgs.length, 1);
});

test("the first key asks whether the app is updated, a second name does not, a known name asks first", async () => {
  const first = world({ answers: [false] });
  await assert.rejects(first.run(), /Ingenting er endret/);
  assert.deepEqual(Object.keys(first.env), ["CLIENT_TOKEN"]);

  const second = world({ env: { DEVICE_KEY_NETTBRETT: "x".repeat(43) } });
  await second.run();
  assert.deepEqual(second.asked, []);
  assert.equal(second.env.DEVICE_KEY_NETTBRETT, "x".repeat(43));

  const old = "y".repeat(43);
  const again = world({ env: { DEVICE_KEY_TELEFON: old }, answers: [false] });
  await assert.rejects(again.run(), /Ingenting er endret/);
  assert.equal(again.env.DEVICE_KEY_TELEFON, old);
});

test("a failed put never shows the key", async () => {
  const w = world({ putFails: true });
  await assert.rejects(w.run(), (e) => e instanceof Stop && e.message.includes("[nøkkel]") && !KEY.test(e.message));
  assert.equal(w.shown, null);
});

test("no terminal, or one too small for the code: stops before anything is made", async () => {
  for (const terminal of [{ interactive: false }, { columns: () => 40 }, { rows: () => 20 }]) {
    const w = world(terminal);
    await assert.rejects(w.run(), Stop);
    assert.deepEqual(w.wranglerArgs, []);
  }
});

test("names become secret names, and odd ones are refused", () => {
  assert.equal(secretName("telefon"), "DEVICE_KEY_TELEFON");
  assert.equal(secretName("Telefon-2"), "DEVICE_KEY_TELEFON_2");
  for (const bad of ["", "min telefon", "--force", "a_b", "nøkkel", "x".repeat(31)]) assert.throws(() => secretName(bad), Stop);
});

test("only our own Worker is accepted from the page", () => {
  assert.equal(workerUrlFrom(PAGE), PROXY);
  assert.equal(workerUrlFrom(`connect-src 'self' https://evil.workers.dev https://vin-og-vinyl-proxy.evil.com;`), null);
  assert.equal(workerUrlFrom("<html>"), null);
});

test("the code fits an ordinary terminal window", () => {
  const { lines, width } = qrLines(`${APP_URL}#koble=${"A".repeat(43)}`);
  assert.ok(width <= 60 && lines.length <= 30, `${width} × ${lines.length}`);
});
