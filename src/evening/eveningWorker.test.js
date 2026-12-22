import test from "node:test";
import assert from "node:assert/strict";

import "../shared/workerTestSetup.js";
import worker, { VisionBudget } from "../../cloudflare-worker.js";
import { cleanAnswer, eveningFrom } from "./eveningWorker.js";

const REQUEST = {
  answers: { parts: "both", guests: 4, start: "19:00", hours: 4, food: ["cheese"], buyBottles: 1, cellarBottles: 2, newWines: true, moods: ["relaxed"] },
  wines: [
    { id: "w1", name: "Barolo", type: "Rødvin", vintage: 2018, bottles: 2, source: "cellar", myScore: 9 },
    { id: "w2", name: "Chablis", type: "Hvitvin", vintage: 2022, bottles: 0, source: "wish" },
  ],
  records: [{ id: "r1", artist: "Miles Davis", title: "Kind of Blue", sides: [22, 24], owned: true }],
  draft: { wines: ["w1"], records: ["r1"] },
  pinned: ["w2"],
  order: null,
};

const ANSWER = {
  wines: [{ id: "w1", bottles: 2, why: "Fyldig til sist." }, { id: "w9", bottles: 1, why: "unknown id" }],
  records: [{ id: "r1", why: "Rolig start." }, { id: "r7", why: "unknown id" }],
  suggestions: [{ name: "Langhe Nebbiolo", producer: "Produttori", vintage: "2022", type: "Rødvin", why: "Bro mellom vinene." }],
  snacks: [{ name: "Mandler", why: "Til aperitiffen." }],
  note: "Fin kveld.",
};

// One Durable Object per name, like the real one.
function budgets() {
  const objects = new Map();
  return {
    idFromName: (name) => name,
    get: (name) => {
      if (!objects.has(name)) {
        const data = new Map();
        objects.set(name, new VisionBudget({ storage: { get: async (k) => data.get(k), put: async (k, v) => void data.set(k, v) } }));
      }
      const object = objects.get(name);
      return { fetch: (url, init) => object.fetch(new Request(url, init)) };
    },
  };
}

const env = (extra = {}) => ({
  CLIENT_TOKEN: "test-token",
  ALLOWED_ORIGINS: "https://app.test",
  EVENING_AI: "on",
  VISION_LOOKUP: "on",
  ANTHROPIC_API_KEY: "test-key",
  VISION_BUDGET: budgets(),
  EVENING_DAILY_LIMIT: "2",
  VISION_DAILY_LIMIT: "5",
  ...extra,
});

const message = (text, extra = {}) =>
  new Response(
    JSON.stringify({ id: "msg_1", type: "message", role: "assistant", model: "m", content: [{ type: "text", text }], stop_reason: "end_turn", usage: {}, ...extra }),
    { headers: { "Content-Type": "application/json" } }
  );

async function call(vars, { path = "/evening/plan", method = "POST", body = REQUEST, origin = "https://app.test", upstream, raw } = {}) {
  const seen = [];
  globalThis.fetch = async (url, init) => {
    seen.push({ url: String(url), init });
    return upstream ? upstream() : message(JSON.stringify(ANSWER));
  };
  const res = await worker.fetch(
    new Request(`https://proxy.test${path}`, {
      method,
      headers: { Authorization: "Bearer test-token", Origin: origin },
      body: method === "POST" ? (raw ?? JSON.stringify(body)) : undefined,
    }),
    vars,
    { waitUntil() {} }
  );
  return { status: res.status, body: await res.json(), seen };
}

test("improves the plan: only sent ids come back, the key goes only to Anthropic", async () => {
  const res = await call(env());
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.plan.wines, [{ id: "w1", bottles: 2, why: "Fyldig til sist." }]);
  assert.deepEqual(res.body.plan.records, [{ id: "r1", why: "Rolig start." }]);
  assert.equal(res.body.plan.suggestions.length, 1);
  assert.equal(res.body.plan.suggestions[0].name, "Produttori Langhe Nebbiolo");
  assert.equal(res.seen.length, 1);
  assert.match(res.seen[0].url, /^https:\/\/api\.anthropic\.com\/v1\/messages/);
  const sent = JSON.parse(res.seen[0].init.body);
  assert.equal(sent.model, "claude-sonnet-5-6");
  assert.equal(sent.max_tokens, 8000);
  assert.equal(sent.output_config.effort, "low");
  assert.equal(sent.fallbacks, "default");
  assert.deepEqual(JSON.parse(sent.messages[0].content).pinned, ["w2"]);
});

test("suggestions are dropped when the host did not ask for new wines", () => {
  const request = eveningFrom({ ...REQUEST, answers: { ...REQUEST.answers, newWines: false } });
  assert.deepEqual(cleanAnswer(ANSWER, request).suggestions, []);
});

test("is off without the switch, the key or the budget, and /features says so", async () => {
  for (const missing of ["EVENING_AI", "ANTHROPIC_API_KEY", "VISION_BUDGET"]) {
    const vars = { ...env(), [missing]: undefined };
    const res = await call(vars);
    assert.deepEqual([res.status, res.body.error, res.seen.length], [501, "evening_off", 0], missing);
    assert.equal((await call(vars, { path: "/features", method: "GET" })).body.eveningAi, false);
  }
  const features = await call(env(), { path: "/features", method: "GET" });
  assert.equal(features.body.eveningAi, true);
  assert.equal(features.body.eveningLeft, 2);
});

test("the daily cap is its own: it stops the plans and leaves the photo lookup's count alone", async () => {
  const vars = env();
  assert.equal((await call(vars)).status, 200);
  assert.equal((await call(vars)).status, 200);
  const third = await call(vars);
  assert.deepEqual([third.status, third.body.error, third.seen.length], [429, "evening_daily_limit", 0]);
  assert.equal((await call(vars, { path: "/features", method: "GET" })).body.eveningLeft, 0);
  // The photo lookup still has its whole day: five of five.
  const photo = await call(vars, { path: "/vision/record", body: { images: ["/9j/4AAQSkZJRg=="] }, upstream: () => message(JSON.stringify({ isRecord: true, frontCover: 1, artist: "", title: "", catalogNumber: "", barcode: "", label: "", country: "", year: "", originalYear: "", format: "", clues: "" })) });
  assert.equal(photo.status, 200);
});

test("the monthly cap stops plans too", async () => {
  const vars = env({ EVENING_DAILY_LIMIT: "10", EVENING_MONTHLY_LIMIT: "1" });
  assert.equal((await call(vars)).status, 200);
  const next = await call(vars);
  assert.deepEqual([next.status, next.body.error], [429, "evening_monthly_limit"]);
});

test("refuses other origins, wrong methods and bad bodies before anything is counted or paid", async () => {
  const cases = [
    [{ origin: "https://elsewhere.test" }, 403, "origin_rejected"],
    [{ method: "GET" }, 405, "method_not_allowed"],
    [{ raw: "{not json" }, 400, "invalid_request"],
    [{ body: { answers: {}, wines: "x", records: [] } }, 400, "invalid_request"],
    [{ body: { ...REQUEST, wines: [{ id: "wine-7", name: "x" }] } }, 400, "invalid_request"],
    [{ body: { ...REQUEST, wines: Array.from({ length: 41 }, (_, i) => ({ id: `w${i + 1}`, name: "x" })) } }, 400, "invalid_request"],
    [{ raw: JSON.stringify({ ...REQUEST, pad: "x".repeat(70_000) }) }, 400, "invalid_request"],
  ];
  for (const [options, status, error] of cases) {
    const vars = env();
    const res = await call(vars, options);
    assert.deepEqual([res.status, res.body.error, res.seen.length], [status, error, 0], JSON.stringify(options).slice(0, 80));
    assert.equal((await call(vars, { path: "/features", method: "GET" })).body.eveningLeft, 2, "nothing was counted");
  }
});

test("only known fields are forwarded to the model", async () => {
  const dirty = { ...REQUEST, wines: [{ ...REQUEST.wines[0], myNotes: "secret", barcode: "123", labelImageBase64: "data:..." }], notes: "private" };
  const res = await call(env(), { body: dirty });
  const forwarded = JSON.parse(JSON.parse(res.seen[0].init.body).messages[0].content);
  assert.ok(!("notes" in forwarded));
  assert.ok(!("myNotes" in forwarded.wines[0]) && !("barcode" in forwarded.wines[0]) && !("labelImageBase64" in forwarded.wines[0]));
});

test("names a refusal, a bad key and an empty account", async () => {
  const apiError = (status, type, text) => () =>
    new Response(JSON.stringify({ type: "error", error: { type, message: text } }), { status, headers: { "Content-Type": "application/json" } });
  const cases = [
    [() => message("", { stop_reason: "refusal" }), 502, "evening_refused"],
    [() => message("{", { stop_reason: "max_tokens" }), 502, "evening_incomplete"],
    [() => message("{}", { stop_reason: "schema_enforcement_failed" }), 502, "evening_incomplete"],
    [apiError(401, "authentication_error", "invalid x-api-key"), 502, "evening_auth"],
    [apiError(400, "invalid_request_error", "Your credit balance is too low"), 502, "evening_no_credit"],
    [apiError(529, "overloaded_error", "Overloaded"), 502, "upstream_error"],
  ];
  for (const [upstream, status, error] of cases) {
    const res = await call(env(), { upstream });
    assert.deepEqual([res.status, res.body.error, res.seen.length], [status, error, 1], error);
  }
});

test("a call the API turned down before generating is given back; one that may have been paid for is not", async () => {
  const apiError = (status, type, text) => () =>
    new Response(JSON.stringify({ type: "error", error: { type, message: text } }), { status, headers: { "Content-Type": "application/json" } });
  const vars = env();
  for (let i = 0; i < 3; i++) {
    const res = await call(vars, { upstream: apiError(401, "authentication_error", "invalid x-api-key") });
    assert.equal(res.body.error, "evening_auth");
  }
  assert.equal((await call(vars, { path: "/features", method: "GET" })).body.eveningLeft, 2);
  assert.equal((await call(vars)).status, 200);

  // A refusal used the model: it stays counted (one of two is left after the plan above, then none).
  const refused = await call(vars, { upstream: () => message("", { stop_reason: "refusal" }) });
  assert.equal(refused.body.error, "evening_refused");
  assert.equal((await call(vars, { path: "/features", method: "GET" })).body.eveningLeft, 0);
});

test("/features is held to the per-IP budget too, since it reads the budget object", async () => {
  const vars = env({ RL_API: { limit: async () => ({ success: false }) } });
  const res = await call(vars, { path: "/features", method: "GET" });
  assert.deepEqual([res.status, res.body.error], [429, "rate_limited"]);
});
