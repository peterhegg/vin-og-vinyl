// W2: second security and bug round. docs/analysis/W2-sikkerhet-runde2.md.

import test from "node:test";
import assert from "node:assert/strict";

import "./workerTestSetup.js";
import worker from "../../cloudflare-worker.js";
import { searchPlan } from "../wine/vinmonopoletSearch.js";
import { verifySuggestions } from "../evening/aiRequest.js";

test("phrase search keeps accents in the queries, folds them only when matching", () => {
  assert.deepEqual(searchPlan("Château Margaux"), { queries: ["château", "margaux"], words: ["chateau", "margaux"] });
});

test("suggestion check searches with accents and leaves out small words", async () => {
  const asked = [];
  await verifySuggestions([{ name: "Château Léoville Barton 2016" }], async (q) => {
    asked.push(q);
    return [];
  });
  assert.deepEqual(asked.sort(), ["barton", "léoville"]);
});

test("a cancelled suggestion check stops instead of counting as no match", async () => {
  const abort = () => {
    throw new DOMException("stopped", "AbortError");
  };
  await assert.rejects(verifySuggestions([{ name: "Barolo Riserva Test" }], abort), { name: "AbortError" });
});

test("wine search is cached, and a cached answer carries the caller's origin, not the first one's", async () => {
  const cached = new Map();
  globalThis.caches = {
    default: { match: async (r) => cached.get(r.url)?.clone(), put: async (r, res) => void cached.set(r.url, res) },
  };
  let upstream = 0;
  globalThis.fetch = async () => {
    upstream += 1;
    return Response.json([{ basic: { productId: "1234", productShortName: "Testvin" } }]);
  };
  const env = { CLIENT_TOKEN: "t", VINMONOPOLET_KEY: "k", ALLOWED_ORIGINS: "https://a.test,https://b.test" };
  const ask = async (path, origin) => {
    const pending = [];
    const res = await worker.fetch(
      new Request(`https://proxy.test${path}`, { headers: { Authorization: "Bearer t", Origin: origin } }),
      env,
      { waitUntil: (p) => pending.push(p) }
    );
    await Promise.all(pending);
    return res;
  };
  const first = await ask("/search?q=barolo", "https://a.test");
  assert.equal(first.headers.get("Access-Control-Allow-Origin"), "https://a.test");
  const second = await ask("/search?q=barolo&bust=1", "https://b.test");
  assert.equal(second.headers.get("X-Proxy-Cache"), "hit");
  assert.equal(second.headers.get("Access-Control-Allow-Origin"), "https://b.test");
  const third = await ask("/search?q=barolo", "https://evil.test");
  assert.equal(third.headers.get("Access-Control-Allow-Origin"), null);
  assert.equal(upstream, 1);
  assert.deepEqual(await second.json(), await first.json());
});
