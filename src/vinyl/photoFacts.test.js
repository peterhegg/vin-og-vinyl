import { test } from "node:test";
import assert from "node:assert/strict";

import { fieldsFromPhoto, fillFromPhoto, photoErrorText, readBarcode, readName } from "./photoFacts.js";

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
  assert.deepEqual(fieldsFromPhoto({ title: "B", originalYear: "2001", format: "2xLP, Gatefold" }), {
    title: "B",
    originalYear: 2001,
    formats: ["2xLP", "Gatefold"],
  });
});

test("the name search leaves out bracketed additions", () => {
  assert.equal(
    readName({ artist: "Howard Shore", title: "The Fellowship of the Ring (Original Motion Picture Soundtrack)" }),
    "Howard Shore The Fellowship of the Ring"
  );
});

test("a Discogs pressing keeps its own values; the photo fills the gaps", () => {
  const seen = { originalYear: "2001", format: "2xLP" };
  assert.deepEqual(fillFromPhoto({ originalYear: null, formats: [] }, seen), { originalYear: 2001, formats: ["2xLP"] });
  assert.deepEqual(fillFromPhoto({ originalYear: 1999, formats: ["LP"] }, seen), { originalYear: 1999, formats: ["LP"] });
});

test("errors are said in Norwegian", () => {
  assert.match(photoErrorText({ reason: "vision_no_credit" }), /kreditt/);
  assert.match(photoErrorText({}), /Klarte ikke/);
});
