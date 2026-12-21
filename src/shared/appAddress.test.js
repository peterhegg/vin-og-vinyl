import { test } from "node:test";
import assert from "node:assert/strict";
import { movedTarget, displayHost } from "./appAddress.js";

const OLD = "https://peterhegg.github.io";

test("points at a valid https address on another origin", () => {
  assert.equal(movedTarget("https://vin-og-vinyl.pages.dev", OLD), "https://vin-og-vinyl.pages.dev/");
  assert.equal(movedTarget("  https://vin-og-vinyl.pages.dev/  ", OLD), "https://vin-og-vinyl.pages.dev/");
});

test("shows nothing without a value", () => {
  assert.equal(movedTarget(undefined, OLD), null);
  assert.equal(movedTarget("", OLD), null);
  assert.equal(movedTarget("   ", OLD), null);
});

test("shows nothing on the address it points at", () => {
  assert.equal(movedTarget("https://vin-og-vinyl.pages.dev/", "https://vin-og-vinyl.pages.dev"), null);
});

test("refuses anything that is not a plain https address", () => {
  assert.equal(movedTarget("not a url", OLD), null);
  assert.equal(movedTarget("http://vin-og-vinyl.pages.dev", OLD), null);
  assert.equal(movedTarget("javascript:alert(1)", OLD), null);
  assert.equal(movedTarget("https://user:pw@vin-og-vinyl.pages.dev", OLD), null);
});

test("allows plain http on localhost, for testing two origins side by side", () => {
  assert.equal(movedTarget("http://localhost:4174/", "http://localhost:4173"), "http://localhost:4174/");
});

test("displays the host alone", () => {
  assert.equal(displayHost("https://vin-og-vinyl.pages.dev/"), "vin-og-vinyl.pages.dev");
});
