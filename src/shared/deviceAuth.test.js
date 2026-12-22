// The Worker's gate: personal device keys, and the old token until there is one.

import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

import "./workerTestSetup.js";
import worker from "../../cloudflare-worker.js";

const newKey = () => randomBytes(32).toString("base64url");
const PHONE = newKey();
const TABLET = newKey();
const LEGACY = "old-shared-token";
const withKeys = { CLIENT_TOKEN: LEGACY, DEVICE_KEY_TELEFON: PHONE, DEVICE_KEY_NETTBRETT: TABLET };

async function call(env, token, { path = "/device-key", method = "GET", headers = {}, body } = {}) {
  const res = await worker.fetch(
    new Request(`https://proxy.test${path}`, {
      method,
      body,
      headers: { ...(token == null ? {} : { Authorization: `Bearer ${token}` }), ...headers },
    }),
    env,
    { waitUntil() {} }
  );
  return { status: res.status, headers: res.headers, body: res.status === 204 ? null : await res.json() };
}

test("without device keys the old token works as before", async () => {
  const env = { CLIENT_TOKEN: LEGACY };
  assert.equal((await call(env, LEGACY, { path: "/features" })).status, 200);
  assert.deepEqual((await call(env, LEGACY)).body, { deviceKeys: true, valid: false });
  for (const wrong of [null, "", "x", LEGACY + "x", newKey()]) {
    const { status, body } = await call(env, wrong, { path: "/features" });
    assert.equal(status, 401);
    assert.equal(body.error, "device_key_required");
  }
});

test("with device keys each of them works, and the old token no longer does", async () => {
  for (const key of [PHONE, TABLET]) {
    assert.equal((await call(withKeys, key, { path: "/features" })).status, 200);
    assert.deepEqual((await call(withKeys, key)).body, { deviceKeys: true, valid: true });
  }
  for (const wrong of [null, "", LEGACY, PHONE.slice(1), PHONE + "A", newKey(), "undefined"]) {
    for (const path of ["/features", "/search?q=x", "/discogs/search?q=x", "/nowhere"]) {
      const { status, body, headers } = await call(withKeys, wrong, { path });
      assert.equal(status, 401, path);
      assert.deepEqual(body, { error: "device_key_required" });
      assert.equal(headers.get("Cache-Control"), "no-store");
    }
  }
});

test("the paid routes are closed to the old token, and still check the origin of a good key", async () => {
  const env = { ...withKeys, ALLOWED_ORIGINS: "https://app.test" };
  for (const path of ["/vision/record", "/evening/plan"]) {
    const post = { path, method: "POST", body: "{}" };
    assert.equal((await call(env, LEGACY, post)).status, 401);
    const other = await call(env, PHONE, { ...post, headers: { Origin: "https://evil.test" } });
    assert.equal(other.status, 403);
    assert.equal(other.body.error, "origin_rejected");
  }
});

test("a malformed or empty device key closes the door instead of keeping the old token", async () => {
  for (const bad of ["", "short", PHONE + "="]) {
    const env = { CLIENT_TOKEN: LEGACY, DEVICE_KEY_TELEFON: bad };
    for (const token of [bad, LEGACY, null]) assert.equal((await call(env, token)).status, 401);
  }
});

test("a Worker without any secret lets nobody in", async () => {
  for (const token of [null, "", "undefined", "null"]) assert.equal((await call({}, token)).status, 401);
});

test("anyone can see that the Worker knows device keys, and each rejected try is counted", async () => {
  let counted = 0;
  const RL_AUTH = { limit: async ({ key }) => ({ success: key === "1.2.3.4" && ++counted <= 2 }) };
  const env = { ...withKeys, RL_AUTH };
  const from = { headers: { "CF-Connecting-IP": "1.2.3.4" } };
  assert.deepEqual((await call(env, null, from)).body, { error: "device_key_required", deviceKeys: true, valid: false });
  assert.equal((await call(env, newKey(), from)).status, 401);
  const third = await call(env, newKey(), from);
  assert.equal(third.status, 429);
  assert.equal(third.body.error, "rate_limited");
  // A good key is not held back by the rejected ones.
  assert.equal((await call(env, PHONE, from)).status, 200);
  assert.equal(counted, 3);
});

test("the preflight needs no key", async () => {
  const res = await call(withKeys, null, { method: "OPTIONS", path: "/search" });
  assert.equal(res.status, 204);
  assert.match(res.headers.get("Access-Control-Allow-Headers"), /Authorization/);
});

test("every key is compared, also after a match", async () => {
  const real = crypto.subtle.timingSafeEqual;
  let compared = 0;
  crypto.subtle.timingSafeEqual = (a, b) => {
    compared += 1;
    assert.equal(a.byteLength, 32);
    return real(a, b);
  };
  try {
    for (const token of [PHONE, TABLET, newKey()]) {
      compared = 0;
      await call(withKeys, token);
      assert.equal(compared, 2);
    }
  } finally {
    crypto.subtle.timingSafeEqual = real;
  }
});

test("no key reaches the log or an answer", async () => {
  const lines = [];
  const real = console.log;
  console.log = (...args) => lines.push(args.join(" "));
  const wrong = newKey();
  const answers = [];
  try {
    for (const token of [PHONE, wrong]) {
      for (const path of ["/device-key", "/features", "/nowhere"]) answers.push(JSON.stringify((await call(withKeys, token, { path })).body));
    }
  } finally {
    console.log = real;
  }
  for (const text of [...lines, ...answers]) {
    for (const key of [PHONE, TABLET, wrong, LEGACY]) assert.ok(!text.includes(key));
  }
});
