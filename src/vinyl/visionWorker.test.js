import test from "node:test";
import assert from "node:assert/strict";

import "../shared/workerTestSetup.js";
import worker, { VisionBudget } from "../../cloudflare-worker.js";
import { photosFrom } from "./visionWorker.js";

const PHOTO = "/9j/4AAQSkZJRg==";

function budget() {
  const data = new Map();
  const object = new VisionBudget({
    storage: { get: async (k) => data.get(k), put: async (k, v) => void data.set(k, v) },
  });
  return { idFromName: (name) => name, get: () => ({ fetch: (url, init) => object.fetch(new Request(url, init)) }) };
}

const env = () => ({
  CLIENT_TOKEN: "test-token",
  ALLOWED_ORIGINS: "https://app.test",
  VISION_LOOKUP: "on",
  ANTHROPIC_API_KEY: "test-key",
  VISION_BUDGET: budget(),
  VISION_DAILY_LIMIT: "2",
});

const message = (content, extra = {}) =>
  new Response(
    JSON.stringify({ id: "msg_1", type: "message", role: "assistant", model: "m", content, stop_reason: "end_turn", usage: {}, ...extra }),
    { headers: { "Content-Type": "application/json" } }
  );

const found = {
  isRecord: true,
  artist: "Test Artist",
  title: "Test Album",
  catalogNumber: "TL 100",
  barcode: "",
  label: "",
  country: "",
  year: "",
  originalYear: "2001",
  format: "2xLP, Gatefold",
  frontCover: 1,
  clues: "",
};

async function call(vars, { path = "/vision/record", method = "POST", body = { images: [PHOTO] }, origin = "https://app.test", upstream } = {}) {
  const seen = [];
  globalThis.fetch = async (url, init) => {
    seen.push({ url: String(url), init });
    return upstream ? upstream() : message([{ type: "text", text: JSON.stringify(found) }]);
  };
  const res = await worker.fetch(
    new Request(`https://proxy.test${path}`, {
      method,
      headers: { Authorization: "Bearer test-token", Origin: origin },
      body: method === "POST" ? JSON.stringify(body) : undefined,
    }),
    vars,
    { waitUntil() {} }
  );
  return { status: res.status, body: await res.json(), seen };
}

test("reads the record from the photos, with the key only going to Anthropic", async () => {
  const res = await call(env());
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.record, found);
  assert.equal(res.seen.length, 1);
  assert.match(res.seen[0].url, /^https:\/\/api\.anthropic\.com\/v1\/messages/);
  const sent = JSON.parse(res.seen[0].init.body);
  assert.equal(sent.model, "claude-opus-5-6");
  assert.equal(sent.fallbacks, "default");
  assert.equal(sent.output_config.format.type, "json_schema");
  assert.equal(sent.messages[0].content[0].source.data, PHOTO);
});

test("is off without the switch, the key or the budget", async () => {
  for (const missing of ["VISION_LOOKUP", "ANTHROPIC_API_KEY", "VISION_BUDGET"]) {
    const vars = { ...env(), [missing]: undefined };
    const res = await call(vars);
    assert.deepEqual([res.status, res.body.error, res.seen.length], [501, "vision_off", 0], missing);
    const features = await call(vars, { path: "/features", method: "GET" });
    assert.deepEqual(features.body, { vision: false, eveningAi: false });
  }
  const features = await call(env(), { path: "/features", method: "GET" });
  assert.deepEqual(features.body, { vision: true, eveningAi: false });
});

test("stops at the daily limit", async () => {
  const vars = env();
  assert.equal((await call(vars)).status, 200);
  assert.equal((await call(vars)).status, 200);
  const third = await call(vars);
  assert.deepEqual([third.status, third.body.error, third.seen.length], [429, "vision_daily_limit", 0]);
});

test("refuses other origins, wrong methods and unusable photos without a paid call", async () => {
  const cases = [
    [{ origin: "https://elsewhere.test" }, 403, "origin_rejected"],
    [{ method: "GET" }, 405, "method_not_allowed"],
    [{ path: "/search" }, 405, "method_not_allowed"],
    [{ body: { images: [] } }, 400, "invalid_images"],
    [{ body: { images: ["aGVsbG8="] } }, 400, "invalid_images"],
    [{ body: { images: [PHOTO, PHOTO, PHOTO, PHOTO] } }, 400, "invalid_images"],
  ];
  for (const [options, status, error] of cases) {
    const res = await call(env(), options);
    assert.deepEqual([res.status, res.body.error, res.seen.length], [status, error, 0], JSON.stringify(options));
  }
  assert.equal(photosFrom({ images: ["/9j/" + "A".repeat(2_000_000)] }), null);
});

test("names a refusal, a bad key and an empty account", async () => {
  const apiError = (status, type, text) => () =>
    new Response(JSON.stringify({ type: "error", error: { type, message: text } }), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  const cases = [
    [() => message([], { stop_reason: "refusal" }), 502, "vision_refused"],
    [() => message([{ type: "text", text: "{}" }], { stop_reason: "schema_enforcement_failed" }), 502, "vision_incomplete"],
    [apiError(401, "authentication_error", "invalid x-api-key"), 502, "vision_auth"],
    [apiError(400, "invalid_request_error", "Your credit balance is too low"), 502, "vision_no_credit"],
    [apiError(529, "overloaded_error", "Overloaded"), 502, "upstream_error"],
  ];
  for (const [upstream, status, error] of cases) {
    const res = await call(env(), { upstream });
    assert.deepEqual([res.status, res.body.error, res.seen.length], [status, error, 1], error);
  }
});

test("a lookup the API turned down is given back to the daily count", async () => {
  const vars = env();
  const bad = () =>
    new Response(JSON.stringify({ type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  for (let i = 0; i < 4; i++) assert.equal((await call(vars, { upstream: bad })).body.error, "vision_auth");
  assert.equal((await call(vars)).status, 200);
});
