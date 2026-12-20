import test from "node:test";
import assert from "node:assert/strict";
import { applyAiResponse, buildAiRequest, aiErrorText, matchRatio, verifySuggestions } from "./aiRequest.js";
import { addToPlan, emptyEdits, moveRecord, removeFromPlan } from "./edits.js";
import { buildEveningPlan } from "./plan.js";
import { library, YEAR } from "./testLibrary.js";

const answers = { guests: 4, hours: 4, food: ["cheese"], buyBottles: 1, wineSources: { cellar: true, list: true, newAtVinmonopolet: true }, moods: ["relaxed", "social"] };
const lib = library();
const make = (edits = emptyEdits()) => {
  const plan = buildEveningPlan(answers, lib, { year: YEAR, edits });
  return { plan, ...buildAiRequest(answers, lib, plan, edits, { year: YEAR }) };
};

test("the request carries no notes, photos, shelf place, purchase data, barcodes or app ids", () => {
  const { request } = make();
  const text = JSON.stringify(request);
  for (const secret of ["secret note", "labelImageBase64", "cellarLocation", "purchasedAt", "purchasePrice", "0602537", "barcode", "vinmonopoletId", "discogsId", "photoIds", "myNotes", "updatedAt", "addedAt"]) {
    assert.ok(!text.includes(secret), secret);
  }
  for (const id of [...lib.wines, ...lib.records].map((x) => x.id)) assert.ok(!new RegExp(`"${id}"`).test(text), `app id ${id}`);
  assert.ok(request.wines.every((w) => /^w\d+$/.test(w.id)));
  assert.ok(request.records.every((r) => /^r\d+$/.test(r.id)));
  assert.ok(text.length < 60_000);
});

test("candidates are capped and the draft and the pinned ones are always sent", () => {
  const many = { wines: Array.from({ length: 120 }, (_, i) => ({ ...lib.wines[0], id: `m${i}`, name: `Wine ${i}`, quantity: 1 })), records: Array.from({ length: 150 }, (_, i) => ({ ...lib.records[0], id: `x${i}`, title: `Rec ${i}` })) };
  const plan = buildEveningPlan(answers, many, { year: YEAR });
  const { request } = buildAiRequest(answers, many, plan, emptyEdits(), { year: YEAR });
  assert.ok(request.wines.length <= 40);
  assert.ok(request.records.length <= 60);
  assert.equal(request.draft.wines.length, plan.wines.filter((w) => w.wineId).length);
  assert.equal(request.draft.records.length, plan.records.length);
});

test("removed items are not sent as candidates; added ones are pinned; a dragged order is passed on", () => {
  let edits = removeFromPlan(emptyEdits(), "wine", "barolo");
  edits = addToPlan(edits, "wine", "riesling");
  edits = addToPlan(edits, "record", "punk");
  const first = buildEveningPlan(answers, lib, { year: YEAR, edits });
  edits = moveRecord(edits, first, 0, first.records.length - 1);
  const plan = buildEveningPlan(answers, lib, { year: YEAR, edits });
  const { request, idMap } = buildAiRequest(answers, lib, plan, edits, { year: YEAR });
  assert.ok(!Object.values(idMap.wines).includes("barolo"));
  assert.ok(request.pinned.includes(Object.entries(idMap.wines).find(([, v]) => v === "riesling")[0]));
  assert.ok(request.pinned.includes(Object.entries(idMap.records).find(([, v]) => v === "punk")[0]));
  assert.equal(request.order.length, edits.recordOrder.length);
});

test("only-wine and only-vinyl send nothing about the other part", () => {
  const w = buildAiRequest({ ...answers, parts: "wine" }, lib, buildEveningPlan({ ...answers, parts: "wine" }, lib, { year: YEAR }), emptyEdits(), { year: YEAR });
  assert.equal(w.request.records.length, 0);
  const v = buildAiRequest({ ...answers, parts: "vinyl" }, lib, buildEveningPlan({ ...answers, parts: "vinyl" }, lib, { year: YEAR }), emptyEdits(), { year: YEAR });
  assert.equal(v.request.wines.length, 0);
});

test("a false answer is corrected: unknown ids dropped, bottles cut to what exists", () => {
  const { idMap } = make();
  const barolo = Object.entries(idMap.wines).find(([, v]) => v === "barolo")[0];
  const record = Object.keys(idMap.records)[0];
  const picks = applyAiResponse(
    {
      wines: [{ id: barolo, bottles: 9, why: "x" }, { id: "w99", bottles: 1, why: "ghost" }, { id: barolo, bottles: 1, why: "dup" }],
      records: [{ id: record, why: "a" }, { id: "r99", why: "ghost" }],
      snacks: [{ name: "Mandler", why: "" }],
      suggestions: [],
      note: "n".repeat(500),
    },
    idMap, lib, answers
  );
  assert.equal(picks.wines.length, 1);
  assert.equal(picks.wines[0].wineId, "barolo");
  assert.ok(picks.wines[0].bottles <= 2, "never more than the two bottles in the cellar");
  assert.deepEqual(picks.records.map((r) => r.recordId), [idMap.records[record]]);
  assert.equal(picks.note.length, 300);
  assert.equal(applyAiResponse({ wines: [], records: [], suggestions: [], snacks: [] }, idMap, lib, answers), null);
  assert.equal(applyAiResponse(null, idMap, lib, answers), null);
});

test("pinned wines and the user's record order survive an AI answer that ignores them", () => {
  let edits = addToPlan(emptyEdits(), "wine", "riesling");
  const base = buildEveningPlan(answers, lib, { year: YEAR, edits });
  edits = moveRecord(edits, base, 0, 1);
  const plan = buildEveningPlan(answers, lib, { year: YEAR, edits });
  const { idMap } = buildAiRequest(answers, lib, plan, edits, { year: YEAR });
  const barolo = Object.entries(idMap.wines).find(([, v]) => v === "barolo")[0];
  const picks = applyAiResponse({ wines: [{ id: barolo, bottles: 2, why: "x" }], records: [], suggestions: [], snacks: [], note: "" }, idMap, lib, answers);
  const improved = buildEveningPlan(answers, lib, { year: YEAR, edits, picks });
  assert.equal(improved.source, "ai");
  assert.ok(improved.wines.some((w) => w.wineId === "riesling"));
  assert.deepEqual(improved.records.map((r) => r.id), plan.records.map((r) => r.id));
});

test("a suggestion shows only when the official search finds it, under Vinmonopolet's name and link, with no price", async () => {
  const hits = {
    "Produttori Langhe Nebbiolo": [],
    "Produttori Langhe Nebbiolo 2022": [],
    "Langhe Nebbiolo": [{ name: "Langhe Nebbiolo Produttori", vinmonopoletId: "1234", vinmonopoletUrl: "https://www.vinmonopolet.no/p/1234" }, { name: "Chianti Classico", vinmonopoletId: "9", vinmonopoletUrl: "https://www.vinmonopolet.no/p/9" }],
  };
  const asked = [];
  const search = async (q) => {
    asked.push(q);
    assert.ok(!/\s/.test(q), `one word per search, got "${q}"`);
    return Object.values(hits).flat().filter((h) => h.name.toLowerCase().includes(q));
  };
  const { found, dropped } = await verifySuggestions(
    [
      { name: "Produttori Langhe Nebbiolo", vintage: "2022", type: "Rødvin", why: "Bro." },
      { name: "Fantasia Reserva Imaginaria", vintage: "", type: "Rødvin", why: "ghost" },
    ],
    search
  );
  assert.equal(found.length, 1);
  assert.equal(dropped, 1);
  assert.equal(found[0].name, "Langhe Nebbiolo Produttori");
  assert.equal(found[0].url, "https://www.vinmonopolet.no/p/1234");
  assert.ok(!("priceNOK" in found[0]));
  assert.ok(matchRatio("Produttori Langhe Nebbiolo 2022", "Langhe Nebbiolo Produttori") >= 0.6);
  assert.ok(matchRatio("Fantasia Reserva", "Chianti Classico") < 0.6);
  // A search that fails is a miss, not a crash.
  assert.equal((await verifySuggestions([{ name: "Barolo Riserva Test", vintage: "" }], async () => { throw new Error("offline"); })).found.length, 0);
});

test("error texts", () => {
  assert.match(aiErrorText({ code: "network" }, true), /Krever nett/);
  assert.match(aiErrorText({}, false), /Krever nett/);
  assert.match(aiErrorText({ reason: "evening_daily_limit" }, true), /i morgen/);
  assert.match(aiErrorText({ reason: "evening_monthly_limit" }, true), /denne måneden/);
  assert.match(aiErrorText({ code: 502 }, true), /Gratisplanen står/);
});
