import { test } from "node:test";
import assert from "node:assert/strict";

import { fieldsFromPhoto, photoErrorText, readBarcode } from "./photoFacts.js";

test("a barcode is used only when its check digit holds", () => {
  assert.equal(readBarcode({ barcode: "0 81227 93328 9" }), "081227933289");
  assert.equal(readBarcode({ barcode: "081227933288" }), null);
  assert.equal(readBarcode({}), null);
});

test("only what was read becomes form fields", () => {
  assert.deepEqual(fieldsFromPhoto({ artist: "A", title: "B", year: "2025", catalogNumber: "", barcode: "123" }), {
    artist: "A",
    title: "B",
    releaseYear: 2025,
  });
  assert.deepEqual(fieldsFromPhoto({ year: "© 2001" }), {});
});

test("errors are said in Norwegian", () => {
  assert.match(photoErrorText({ reason: "vision_no_credit" }), /kreditt/);
  assert.match(photoErrorText({}), /Klarte ikke/);
});
