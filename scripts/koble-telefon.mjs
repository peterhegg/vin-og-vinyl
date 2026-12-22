// npm run koble-telefon [-- <navn>]
//
// Gives one phone its own key to the Worker: makes the key, stores it as the secret
// DEVICE_KEY_<NAVN>, and shows it once as a QR code for the app to scan.
//
// The key exists only in this process. It goes to wrangler on stdin (never as an
// argument, which other programs can read), to the Worker in a header, and to the
// screen as a QR code on the terminal's alternate screen, which leaves no scrollback.

import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import qrcode from "qrcode-generator";
import { pairingLink } from "../src/shared/deviceKeyFormat.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const WORKER = "vin-og-vinyl-proxy";
/** Where the phone's app lives. Change it when the app has moved to pages.dev. */
export const APP_URL = "https://peterhegg.github.io/vin-og-vinyl/";

const PREFIX = "DEVICE_KEY_";
const QUIET = 4; // the empty border a QR code needs, in modules
const TEXT_ROWS = 9; // the lines shown above and below the code
const TRIES = 6;
const WAIT_MS = 5000;

/** A stop with an explanation for the user, as opposed to a bug. */
export class Stop extends Error {}

/** "telefon-2" → "DEVICE_KEY_TELEFON_2". */
export function secretName(name) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/i.test(name) || name.length > 30) {
    throw new Stop(`Navnet «${name}» kan ikke brukes.\nBruk bare a–z, tall og bindestrek. For eksempel: telefon-2`);
  }
  return PREFIX + name.toUpperCase().replaceAll("-", "_");
}

/** The Worker the live app talks to, read from the app's own content policy. */
export function workerUrlFrom(html) {
  const sources = /connect-src ([^;"]*)/.exec(html)?.[1].split(/\s+/) ?? [];
  return sources.find((s) => s.startsWith(`https://${WORKER}.`) && /\.workers\.dev\/?$/.test(s))?.replace(/\/$/, "") ?? null;
}

/** The QR code as terminal lines, two modules per character, in fixed black on white. */
export function qrLines(text) {
  const qr = qrcode(0, "L");
  qr.addData(text, "Byte");
  qr.make();
  const count = qr.getModuleCount();
  const dark = (row, col) => row >= 0 && col >= 0 && row < count && col < count && qr.isDark(row, col);
  const lines = [];
  for (let row = -QUIET; row < count + QUIET; row += 2) {
    let line = "";
    for (let col = -QUIET; col < count + QUIET; col++) {
      line += `\x1b[38;5;${dark(row, col) ? 16 : 231};48;5;${dark(row + 1, col) ? 16 : 231}m▀`;
    }
    lines.push(`${line}\x1b[0m`);
  }
  return { lines, width: count + 2 * QUIET };
}

async function findWorker(fetch) {
  let html;
  try {
    const res = await fetch(APP_URL);
    if (!res.ok) throw new Error();
    html = await res.text();
  } catch {
    throw new Stop("Fikk ikke åpnet appen på nettet.\nSjekk at Macen er på nett, og prøv igjen.");
  }
  const url = workerUrlFrom(html);
  if (!url) throw new Stop("Fant ikke adressen til søketjenesten i appen.\nSi fra til Claude.");
  return url;
}

const askWorker = async (fetch, url, key) => {
  const res = await fetch(`${url}/device-key`, {
    headers: { Accept: "application/json", ...(key ? { Authorization: `Bearer ${key}` } : {}) },
  });
  return { status: res.status, body: await res.json().catch(() => null) };
};

async function requireSupport(fetch, url) {
  let answer;
  try {
    answer = await askWorker(fetch, url, null);
  } catch {
    throw new Stop("Fikk ikke kontakt med søketjenesten.\nVent litt, og prøv igjen.");
  }
  if (answer.status === 429) throw new Stop("For mange forsøk.\nVent ett minutt, og prøv igjen.");
  if (answer.body?.deviceKeys !== true) {
    throw new Stop("Søketjenesten støtter ikke nøkler ennå.\nDen må oppdateres først. Kjør: npx wrangler deploy");
  }
}

/** The names of the secrets, which is also the check that wrangler is logged in. */
async function listSecrets(wrangler) {
  const { code, output, version } = await wrangler(["secret", "list", "--name", WORKER]);
  const start = output.indexOf("[");
  if (code === 0 && start !== -1) {
    try {
      return JSON.parse(output.slice(start, output.lastIndexOf("]") + 1)).map((s) => s.name);
    } catch {
      /* falls through to the error below */
    }
  }
  if (/CLOUDFLARE_API_TOKEN|not authenticated|wrangler login|Authentication error|not logged in/i.test(output)) {
    throw new Stop(
      `Du er ikke logget inn hos Cloudflare.\n1. Kjør: npx wrangler@${version} login\n2. Logg inn i nettleseren.\n3. Kjør denne kommandoen på nytt.`
    );
  }
  throw new Stop(`Cloudflare svarte med en feil:\n\n${output.trim()}`);
}

async function waitUntilValid(fetch, url, key, sleep) {
  for (let i = 0; i < TRIES; i++) {
    await sleep(WAIT_MS);
    try {
      const { body } = await askWorker(fetch, url, key);
      if (body?.valid === true) return true;
    } catch {
      /* no contact right now: the next try may get through */
    }
  }
  return false;
}

/**
 * The whole run. Everything that touches the world comes in from outside, so the
 * tests can run it without Cloudflare: `wrangler(args, stdin)` → { code, output, version }.
 */
export async function pairPhone({ name, fetch, wrangler, terminal, sleep }) {
  const { say, ask, showOnce, columns, rows } = terminal;
  const secret = secretName(name);
  if (!terminal.interactive) {
    throw new Stop("Kjør kommandoen i Terminal-appen på Macen.\nKoden kan bare vises på skjermen der.");
  }
  // Measured on a stand-in of the same length, before anything is changed.
  const size = qrLines(pairingLink(APP_URL, "A".repeat(43)));
  if (columns() < size.width || rows() < size.lines.length + TEXT_ROWS) {
    throw new Stop("Vinduet er for lite til å vise koden.\nGjør det større, og kjør kommandoen på nytt.");
  }

  say("1 av 3: Sjekker søketjenesten…");
  const url = await findWorker(fetch);
  await requireSupport(fetch, url);
  const names = await listSecrets(wrangler);
  say("Klar.\n");

  if (!names.some((n) => n.startsWith(PREFIX))) {
    say("Dette er den første nøkkelen.");
    say("Etterpå virker søk og AI bare på telefoner som er koblet til.\n");
    say("Åpne appen på telefonen. Gå til Mer.");
    if (!(await ask("Ser du «Tilkobling» der? (j/n) "))) {
      throw new Stop("Oppdater appen først: Lukk den helt, åpne den, og trykk «Oppdater».\nKjør så kommandoen på nytt. Ingenting er endret.");
    }
  } else if (names.includes(secret)) {
    say(`«${name}» har en nøkkel fra før. Lager du en ny, slutter den gamle å virke.`);
    if (!(await ask("Lage en ny nøkkel? (j/n) "))) throw new Stop("Stoppet. Ingenting er endret.");
  }

  say("\n2 av 3: Lager nøkkelen…");
  const key = randomBytes(32).toString("base64url");
  const put = await wrangler(["secret", "put", secret, "--name", WORKER], key);
  if (put.code !== 0) {
    throw new Stop(`Fikk ikke lagret nøkkelen hos Cloudflare:\n\n${put.output.replaceAll(key, "[nøkkel]").trim()}`);
  }
  say("Lagret. Venter til den virker…");
  const ready = await waitUntilValid(fetch, url, key, sleep);

  await showOnce(
    [
      "3 av 3: Koble til telefonen",
      "",
      "1. Åpne appen på telefonen. Gå til Mer → Tilkobling.",
      "2. Trykk «Skann koblingskode». Hold telefonen mot koden.",
      ready ? "" : "Blir koden ikke godtatt? Vent ett minutt, og skann igjen.",
      ...qrLines(pairingLink(APP_URL, key)).lines,
      "",
    ],
    "Trykk Enter når telefonen sier «Koblet til». "
  );
  say("Ferdig. Koden er borte fra skjermen.");
  say("Fikk du ikke koblet til? Kjør kommandoen på nytt.");
}

// ---------------------------------------------------------------- the real world

/** The version the deploy uses, so there is one place to change it. */
async function pinnedWrangler() {
  const workflow = await readFile(new URL("../.github/workflows/deploy.yml", import.meta.url), "utf8");
  const version = /wrangler@(\d+\.\d+\.\d+)/.exec(workflow)?.[1];
  if (!version) throw new Stop("Fant ikke wrangler-versjonen i deploy.yml.\nSi fra til Claude.");
  return version;
}

const wranglerRunner = (version) => (args, stdin = "") =>
  new Promise((resolve, reject) => {
    const child = spawn("npx", ["--yes", `wrangler@${version}`, ...args], {
      cwd: ROOT,
      // Piped, so wrangler never opens a login by itself. No log file on disk either.
      stdio: ["pipe", "pipe", "pipe"],
      env: { ...process.env, WRANGLER_WRITE_LOGS: "false", NO_COLOR: "1" },
    });
    let output = "";
    child.stdout.on("data", (d) => (output += d));
    child.stderr.on("data", (d) => (output += d));
    child.on("error", () => reject(new Stop("Fikk ikke startet npx.\nEr Node installert?")));
    child.on("close", (code) => resolve({ code, output, version }));
    child.stdin.on("error", () => {}); // wrangler quit without reading it
    child.stdin.end(stdin);
  });

function realTerminal() {
  const { stdin, stdout } = process;
  const question = async (text) => {
    const rl = createInterface({ input: stdin, output: stdout });
    rl.on("SIGINT", () => process.exit(130));
    try {
      return await rl.question(text);
    } finally {
      rl.close();
    }
  };
  return {
    interactive: Boolean(stdin.isTTY && stdout.isTTY),
    columns: () => stdout.columns ?? 0,
    rows: () => stdout.rows ?? 0,
    say: (line) => stdout.write(`${line}\n`),
    ask: async (text) => /^\s*j/i.test(await question(text)),
    showOnce: async (lines, prompt) => {
      const leave = () => stdout.write("\x1b[2J\x1b[H\x1b[?1049l");
      const stop = () => process.exit(130);
      process.once("exit", leave);
      process.once("SIGINT", stop);
      process.once("SIGTERM", stop);
      stdout.write("\x1b[?1049h\x1b[2J\x1b[H");
      try {
        stdout.write(`${lines.join("\n")}\n`);
        await question(prompt);
      } finally {
        process.off("exit", leave);
        process.off("SIGINT", stop);
        process.off("SIGTERM", stop);
        leave();
      }
    },
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    await pairPhone({
      name: process.argv[2] ?? "telefon",
      fetch: (url, options) => fetch(url, { ...options, signal: AbortSignal.timeout(15_000) }),
      wrangler: wranglerRunner(await pinnedWrangler()),
      terminal: realTerminal(),
      sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    });
  } catch (e) {
    // Only our own messages are shown: another error could carry something it should not.
    process.stderr.write(`\n${e instanceof Stop ? e.message : "Noe gikk galt. Kjør kommandoen på nytt."}\n`);
    process.exitCode = 1;
  }
}
