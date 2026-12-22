// S-kontroll: the Worker's body ceiling, its cache key, the phrase search for wines and
// style names that are also names on Object. docs/analysis/S-kontroll.md.

import test from "node:test";
import assert from "node:assert/strict";

import "./workerTestSetup.js";
import worker from "../../cloudflare-worker.js";
import { readTextLimited } from "./bodyLimit.js";
import { cacheKeyUrl, canonicalQuery } from "./cacheKey.js";
import { searchPhrase, searchPlan, narrowHits } from "../wine/vinmonopoletSearch.js";
import { energyOf } from "../evening/energy.js";

const chunked = (chunks) =>
  new Request("https://proxy.test/x", {
    method: "POST",
    body: new ReadableStream({
      start(c) {
        for (const chunk of chunks) c.enqueue(new TextEncoder().encode(chunk));
        c.close();
      },
    }),
    duplex: "half",
  });

test("a body is read whole when it fits, and refused when it does not", async () => {
  assert.equal(await readTextLimited(chunked(['{"a":', "1}"]), 100), '{"a":1}');
  assert.equal(await readTextLimited(chunked(["x".repeat(60), "y".repeat(60)]), 100), null);
  const declared = new Request("https://proxy.test/x", { method: "POST", body: "x".repeat(50), headers: { "Content-Length": "5000" } });
  assert.equal(await readTextLimited(declared, 100), null);
  assert.equal(await readTextLimited(new Request("https://proxy.test/x", { method: "POST" }), 100), "");
});

test("a chunked upload with no Content-Length is cut off past the ceiling", async () => {
  let pulled = 0;
  const body = new ReadableStream({
    pull(c) {
      pulled += 1;
      c.enqueue(new Uint8Array(1000));
      if (pulled > 1000) c.close();
    },
  });
  const res = await readTextLimited(new Request("https://proxy.test/x", { method: "POST", body, duplex: "half" }), 5000);
  assert.equal(res, null);
  assert.ok(pulled < 20, `read ${pulled} chunks before giving up`);
});

test("the evening and photo routes answer 400 to an oversized chunked body, before anything is counted", async () => {
  let counted = 0;
  const env = {
    CLIENT_TOKEN: "t",
    ALLOWED_ORIGINS: "https://app.test",
    EVENING_AI: "on",
    VISION_LOOKUP: "on",
    ANTHROPIC_API_KEY: "k",
    VISION_BUDGET: { idFromName: (n) => n, get: () => ({ fetch: async () => (counted++, Response.json({ over: null })) }) },
  };
  for (const path of ["/evening/plan", "/vision/record"]) {
    const body = new ReadableStream({ start(c) { c.enqueue(new Uint8Array(8_000_000)); c.close(); } });
    const res = await worker.fetch(
      new Request(`https://proxy.test${path}`, {
        method: "POST",
        body,
        duplex: "half",
        headers: { Authorization: "Bearer t", Origin: "https://app.test" },
      }),
      env,
      { waitUntil() {} }
    );
    assert.equal(res.status, 400, path);
  }
  assert.equal(counted, 0);
});

test("the cache key holds only what the route reads, whatever the path prefix", () => {
  const q = (s) => new URLSearchParams(s);
  assert.equal(canonicalQuery("vinmonopolet_barcode", q("ean=123&x=1&y=2")), "ean=123");
  assert.equal(canonicalQuery("discogs_search", q("q=abba&cachebust=9")), "q=abba");
  assert.equal(canonicalQuery("discogs_search", q("q=abba&catno=X1")), "catno=X1");
  assert.equal(canonicalQuery("discogs_release", q("anything=1")), "");
  const a = cacheKeyUrl({ name: "discogs_release", param: "42" }, q("junk=1"), "https://proxy.test").toString();
  const b = cacheKeyUrl({ name: "discogs_release", param: "42" }, q(""), "https://proxy.test").toString();
  assert.equal(a, b);
});

test("the barcode route serves the cached answer for a request with extra parameters", async () => {
  const cached = new Map();
  globalThis.caches = {
    default: { match: async (r) => cached.get(r.url)?.clone(), put: async (r, res) => void cached.set(r.url, res) },
  };
  let upstream = 0;
  globalThis.fetch = async (url) => {
    if (String(url).includes("/Land/")) return new Response("", { status: 404 });
    upstream += 1;
    return new Response(JSON.stringify({ code: "507501", name: "Testvin", url: "/Land/Frankrike/x/p/507501" }), {
      headers: { "Content-Type": "application/json" },
    });
  };
  const ask = async (path) => {
    const pending = [];
    const res = await worker.fetch(
      new Request(`https://proxy.test${path}`, { headers: { Authorization: "Bearer t" } }),
      { CLIENT_TOKEN: "t", BARCODE_LOOKUP: "on" },
      { waitUntil: (p) => pending.push(p) }
    );
    await Promise.all(pending);
    return res.status;
  };
  assert.equal(await ask("/barcode?ean=3760125869018"), 200);
  assert.equal(await ask("/barcode?ean=3760125869018&bust=1"), 200);
  assert.equal(await ask("/other/prefix/barcode?bust=2&ean=3760125869018"), 200);
  assert.equal(upstream, 1);
});

test("a phrase search asks Vinmonopolet one word at a time and narrows to the whole phrase", async () => {
  assert.deepEqual(searchPlan("Chablis Premier Cru"), { queries: ["chablis", "premier", "cru"], words: ["chablis", "premier", "cru"] });
  assert.deepEqual(searchPlan("barolo"), { queries: ["barolo"], words: [] });
  assert.deepEqual(narrowHits([{ name: "A Chablis Premier Cru" }, { name: "Chablis Grand Cru" }], ["chablis", "premier", "cru"]), [{ name: "A Chablis Premier Cru" }]);

  const asked = [];
  const hits = await searchPhrase("Chablis Premier Cru", async (q) => {
    asked.push(q);
    if (/\s/.test(q)) throw new Error("a phrase with a space gives 422");
    return q === "premier" ? [{ name: "Chablis Premier Cru Montmains" }, { name: "Premier Rosé" }] : [{ name: "Chablis" }];
  });
  assert.deepEqual(asked, ["chablis", "premier"]);
  assert.deepEqual(hits, [{ name: "Chablis Premier Cru Montmains" }]);
  assert.deepEqual(await searchPhrase("zzz yyy", async () => []), []);
});

test("a style or genre named like a property of Object does not break the energy of a record", () => {
  for (const name of ["constructor", "toString", "__proto__", "hasOwnProperty"]) {
    const e = energyOf({ styles: [name], genres: [name] });
    assert.ok(Number.isInteger(e) && e >= 1 && e <= 5, `${name} → ${e}`);
  }
  assert.equal(energyOf({ styles: ["Disco"] }), 5);
});

// ---- The plan must survive a session that no longer matches the library ----

import { buildEveningPlan } from "../evening/plan.js";
import { library } from "../evening/testLibrary.js";

test("a plan from an old session (deleted wines and records, odd answers) still builds", () => {
  const lib = library();
  const junk = [null, undefined, "x", -5, 1e9, NaN, {}, [], true, "99:99"];
  let n = 0;
  for (const guests of junk) {
    for (const hours of junk.slice(0, 5)) {
      for (const parts of ["both", "wine", "vinyl", "zzz"]) {
        n += 1;
        const plan = buildEveningPlan(
          { guests, hours, parts, start: junk[n % junk.length], buyBottles: junk[(n + 3) % junk.length], moods: ["nope", "party"], genres: ["Jazz", 7], artists: [null, "Miles"], foodText: {} },
          lib,
          {
            seed: n,
            year: 2026,
            edits: {
              added: [{ kind: "wine", id: "gone" }, { kind: "record", id: "gone" }, { kind: "record", id: "kob" }, { kind: "wine", id: "barolo" }],
              removed: [{ kind: "record", id: "gone2" }],
              recordOrder: ["gone", "kob", "getz"],
              bottles: { gone: 3, barolo: "many" },
            },
            picks: n % 2 ? { wines: [{ wineId: "gone", bottles: 4 }, { wineId: "cava", bottles: 99 }], records: [{ recordId: "gone" }, { recordId: "getz" }], snacks: [], suggestions: [{ name: "X", productId: null, url: null, type: "", why: "" }], note: "" } : null,
          }
        );
        for (const w of plan.wines) assert.ok(Number.isFinite(w.bottles) && w.bottles >= 1, `bottles ${w.bottles}`);
        for (const r of plan.records) assert.ok(Number.isFinite(r.startsAt ?? 0));
      }
    }
  }
});
