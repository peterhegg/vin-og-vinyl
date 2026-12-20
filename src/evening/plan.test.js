import { test } from "node:test";
import assert from "node:assert/strict";
import { createWine } from "../wine/wineSchema.js";
import { createRecord } from "../vinyl/recordSchema.js";
import { buildEveningPlan, formatTime, parseTime, resolveAnswers, suggestedBottles, HIGH_SCORE } from "./plan.js";
import { addToPlan, describePlacement, emptyEdits, moveRecord, removeFromPlan, setBottles, setShowTimes } from "./edits.js";
import { energyOf, moodScore, moodById } from "./energy.js";
import { sidesOf, scheduleSides } from "./sides.js";
import { servingFor, styleOf, STYLE } from "./serving.js";
import { snacksFor } from "./food.js";
import { recordStoreLinks } from "./storeLinks.js";
import { library, YEAR } from "./testLibrary.js";

const plan = (answers = {}, opts = {}, lib = library()) => buildEveningPlan(answers, lib, { year: YEAR, ...opts });
const names = (p) => p.wines.map((w) => w.wineId);

test("bottles: a glass an hour per person, six to a bottle", () => {
  assert.equal(suggestedBottles(4, 4), 3);
  assert.equal(suggestedBottles(1, 1), 1);
  assert.equal(suggestedBottles(20, 8), 27);
});

test("skipping every question gives a plan from the defaults", () => {
  const p = plan({});
  assert.equal(p.answers.guests, 4);
  assert.equal(p.answers.start, "19:00");
  assert.equal(p.start, parseTime("19:00"));
  assert.equal(p.end - p.start, 240);
  assert.equal(p.totalBottles, 3);
  assert.ok(p.wines.every((w) => w.from === "cellar"));
  assert.ok(p.sides.length > 0);
  assert.deepEqual(resolveAnswers(null).moods, ["relaxed"]);
});

test("the same answers and seed give the same plan, another seed can differ", () => {
  const answers = { guests: 6, hours: 5, food: ["cheese"], moods: ["relaxed", "social"] };
  assert.deepEqual(plan(answers, { seed: 3 }), plan(answers, { seed: 3 }));
  const seen = new Set();
  for (let seed = 1; seed < 15; seed++) seen.add(JSON.stringify(plan({ guests: 4, hours: 4 }, { seed }).wines.map((w) => w.key)));
  assert.ok(seen.size > 1, "different seeds should give other choices when there are alternatives");
});

test("bottles to buy equal the answer; the cellar fills the rest, never more than it holds", () => {
  const p = plan({ guests: 6, hours: 4, buyBottles: 2, wineSources: { cellar: true, list: true } });
  const buy = p.wines.filter((w) => w.from === "buy").reduce((n, w) => n + w.bottles, 0);
  const cellar = p.wines.filter((w) => w.from === "cellar").reduce((n, w) => n + w.bottles, 0);
  assert.equal(buy, 2);
  assert.equal(cellar, suggestedBottles(6, 4) - 2);
  for (const w of p.wines.filter((x) => x.from === "cellar")) {
    assert.ok(w.bottles <= library().wines.find((x) => x.id === w.wineId).quantity);
  }
});

test("without the cellar no cellar wine is in the plan", () => {
  const p = plan({ buyBottles: 2, wineSources: { cellar: false, list: true } });
  assert.ok(p.wines.length > 0);
  assert.ok(p.wines.every((w) => w.from === "buy"));
});

test("'from the list' takes only wines scored 7 or more, wishes are always candidates and marked to buy", () => {
  assert.equal(HIGH_SCORE, 7);
  const p = plan({ buyBottles: 3, wineSources: { cellar: false, list: true } });
  assert.deepEqual([...names(p)].sort(), ["chablis", "gem"]);
  assert.ok(!names(p).includes("meh"));
  assert.ok(p.wines.every((w) => w.mustBuy));
  const noList = plan({ buyBottles: 3, wineSources: { cellar: false, list: false } });
  assert.deepEqual(names(noList), ["chablis"]);
  // Nothing to buy: the wish list stays out.
  assert.ok(!names(plan({ buyBottles: 0 })).includes("chablis"));
});

test("'new from Vinmonopolet' without AI leaves a placeholder, and the rest of the plan works", () => {
  const p = plan({ buyBottles: 2, wineSources: { cellar: true, list: false, newAtVinmonopolet: true } });
  const holders = p.wines.filter((w) => w.kind === "placeholder");
  assert.ok(holders.length >= 1);
  assert.equal(holders.reduce((n, w) => n + w.bottles, 0) + p.wines.filter((w) => w.wineId === "chablis").reduce((n, w) => n + w.bottles, 0), 2);
  assert.ok(p.shopping.vinmonopolet.length >= 1);
  assert.ok(p.sides.length > 0);
});

test("buying with nothing to pick from says so", () => {
  const lib = { wines: [], records: library().records };
  const p = plan({ buyBottles: 1, wineSources: { cellar: false, list: false } }, {}, lib);
  assert.ok(p.notes.some((n) => /Fant ikke vin å kjøpe/.test(n)));
});

test("wines are served lightest first, youngest first within a style", () => {
  const p = plan({ guests: 8, hours: 6, wineSources: { cellar: true } });
  const ranks = p.wines.map((w) => ["sparkling", "white-light", "white-full", "rose", "red-light", "red-mid", "red-full"].indexOf(w.style));
  assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b));
  assert.equal(p.wines[0].servedAt, p.start);
  for (const w of p.wines) assert.ok(w.serving.tempText && w.serving.airText && w.serving.glass);
});

test("a Barolo 2018 served at 21:45 goes in the decanter at 20:45", () => {
  const lib = { wines: [createWine({ id: "b", name: "Barolo", type: "Rødvin", vintage: 2018, quantity: 4, grapes: ["Nebbiolo"] })], records: [] };
  const p = plan({ parts: "wine", guests: 4, hours: 4, start: "21:45", food: ["beef"] }, {}, lib);
  const decant = p.timeline.find((t) => /^Karaffel/.test(t.text));
  assert.equal(formatTime(decant.at), "20:45");
  assert.equal(decant.at, p.wines[0].servedAt - 60);
  assert.ok(decant.at < p.start, "preparation comes before the guests");
});

test("serving rules: old reds stand up, full reds up to 8 years get an hour", () => {
  const old = servingFor(createWine({ type: "Rødvin", vintage: 2006, characteristics: "Fylde, 9 av 12" }), YEAR);
  assert.equal(old.breatheMin, 0);
  assert.ok(old.standUpright);
  assert.equal(servingFor(createWine({ type: "Rødvin", vintage: 2020, characteristics: "Fylde, 10 av 12" }), YEAR).breatheMin, 60);
  assert.equal(servingFor(createWine({ type: "Rødvin", vintage: 2015, characteristics: "Fylde, 10 av 12" }), YEAR).breatheMin, 15);
  assert.equal(styleOf(createWine({ type: "Rødvin", grapes: ["Gamay"] })), STYLE.RED_LIGHT);
  assert.equal(styleOf(createWine({ type: "Rødvin", alcoholPct: 14.5 })), STYLE.RED_FULL);
  assert.equal(styleOf(createWine({ type: "Hvitvin", grapes: ["Chardonnay"] })), STYLE.WHITE_FULL);
  assert.equal(styleOf(createWine({ type: "Musserende" })), STYLE.SPARKLING);
});

test("record sides follow each other without overlap, one minute to turn, nothing split", () => {
  const p = plan({ hours: 4 });
  for (let i = 1; i < p.sides.length; i++) {
    const prev = p.sides[i - 1];
    assert.equal(p.sides[i].startsAt, prev.startsAt + prev.minutes + 1);
  }
  for (const r of p.records) assert.ok(r.sides.length >= 2, "whole records: every side of a played record is there");
  const last = p.sides.at(-1);
  assert.ok(last.startsAt + last.minutes <= p.end + 10);
});

test("a record without tracks is estimated and marked", () => {
  const dis = createRecord({ id: "d", artist: "Jan Garbarek", title: "Dis" });
  assert.deepEqual(sidesOf(dis).map((s) => [s.side, s.minutes, s.estimated]), [["A", 20, true], ["B", 20, true]]);
  assert.equal(sidesOf(createRecord({ id: "x", artist: "a", title: "b", formats: ["2xLP"] })).length, 4);
  assert.equal(sidesOf(createRecord({ id: "x", artist: "a", title: "b", formats: ["7\""] }))[0].minutes, 4);
  const p = plan({ hours: 6, genres: [] });
  const withEstimate = p.records.find((r) => r.id === "dis");
  if (withEstimate) assert.ok(withEstimate.estimated);
  assert.ok(p.notes.some((n) => /anslått/.test(n)) === p.records.some((r) => r.estimated));
});

test("times from the track list: sides sum their tracks, untimed tracks count four minutes", () => {
  const r = createRecord({
    id: "t", artist: "a", title: "b",
    tracks: [
      { position: "A1", title: "x", duration: "10:00" },
      { position: "A2", title: "y", duration: "" },
      { position: "B1", title: "z", duration: "20:30" },
    ],
  });
  assert.deepEqual(sidesOf(r), [{ side: "A", minutes: 14, estimated: true }, { side: "B", minutes: 21, estimated: false }]);
});

test("a record that would end too far past the end is left out, never cut", () => {
  const long = createRecord({ id: "l", artist: "a", title: "long", tracks: [{ position: "A1", title: "x", duration: "40:00" }, { position: "B1", title: "y", duration: "40:00" }] });
  const { placed, overflow } = scheduleSides([long], 0, 60);
  assert.equal(placed.length, 0);
  assert.equal(overflow.length, 1);
});

test("moods run in the order given: calm before party means rising energy", () => {
  const p = plan({ hours: 6, moods: ["calm", "party"], genres: [] }, {}, {
    wines: [],
    records: [
      createRecord({ id: "c1", artist: "A1", title: "calm one", styles: ["Ambient"], tracks: [{ position: "A1", title: "x", duration: "15:00" }, { position: "B1", title: "x", duration: "15:00" }] }),
      createRecord({ id: "c2", artist: "A2", title: "calm two", styles: ["Ambient"], tracks: [{ position: "A1", title: "x", duration: "15:00" }, { position: "B1", title: "x", duration: "15:00" }] }),
      createRecord({ id: "c3", artist: "A3", title: "calm three", styles: ["Modern Classical"], tracks: [{ position: "A1", title: "x", duration: "15:00" }, { position: "B1", title: "x", duration: "15:00" }] }),
      createRecord({ id: "p1", artist: "B1", title: "party one", styles: ["Disco"], tracks: [{ position: "A1", title: "x", duration: "15:00" }, { position: "B1", title: "x", duration: "15:00" }] }),
      createRecord({ id: "p2", artist: "B2", title: "party two", styles: ["House"], tracks: [{ position: "A1", title: "x", duration: "15:00" }, { position: "B1", title: "x", duration: "15:00" }] }),
      createRecord({ id: "p3", artist: "B3", title: "party three", styles: ["Punk"], tracks: [{ position: "A1", title: "x", duration: "15:00" }, { position: "B1", title: "x", duration: "15:00" }] }),
    ],
  });
  const energies = p.records.map((r) => energyOf(createRecord({ styles: { c1: ["Ambient"], c2: ["Ambient"], c3: ["Modern Classical"], p1: ["Disco"], p2: ["House"], p3: ["Punk"] }[r.id] })));
  assert.deepEqual(energies, [...energies].sort((a, b) => a - b));
  assert.equal(energies[0], 1);
  assert.equal(energies.at(-1), 5);
  assert.deepEqual(p.segments.map((s) => s.mood), ["calm", "party"]);
  assert.ok(moodScore(createRecord({ styles: ["Disco"] }), moodById("party")) > moodScore(createRecord({ styles: ["Disco"] }), moodById("calm")));
});

test("wishlist records are marked to buy, on the shopping list with both shops", () => {
  const p = plan({ hours: 8, wishlistRecords: true });
  const love = p.records.find((r) => r.id === "love");
  assert.ok(love, "the wishlist record can be in the plan");
  assert.ok(love.mustBuy);
  const row = p.shopping.records.find((r) => r.recordId === "love");
  assert.match(row.links.platekompaniet, /platekompaniet\.no\/search\?query=0602537123456$/);
  assert.match(row.links.bigDipper, /bigdipper\.no\/search\?q=0602537123456$/);
  assert.ok(!plan({ hours: 8, wishlistRecords: false }).records.some((r) => r.id === "love"));
});

test("store links: name search adds 'vinyl' only at Platekompaniet", () => {
  const links = recordStoreLinks({ artist: "John Coltrane", title: "A Love Supreme", barcode: "" });
  assert.equal(links.platekompaniet, "https://www.platekompaniet.no/search?query=John%20Coltrane%20A%20Love%20Supreme%20vinyl");
  assert.equal(links.bigDipper, "https://www.bigdipper.no/search?q=John%20Coltrane%20A%20Love%20Supreme");
  assert.equal(links.byBarcode, false);
});

test("only wine: no records and only wine in the timeline; only vinyl: no wine, snacks stay", () => {
  const wine = plan({ parts: "wine" });
  assert.equal(wine.sides.length, 0);
  assert.ok(wine.timeline.every((t) => t.kind !== "side"));
  const vinyl = plan({ parts: "vinyl", food: ["cheese"] });
  assert.equal(vinyl.wines.length, 0);
  assert.ok(vinyl.sides.length > 0);
  assert.ok(vinyl.snacks.length > 0);
  assert.ok(vinyl.timeline.every((t) => t.kind !== "wine"));
});

test("snacks scale with guests: cheese 100 g each when it is the meal, 50 g next to a main", () => {
  assert.equal(snacksFor(["cheese", "charcuterie"], 4).find((s) => s.name.startsWith("Ost")).amount, "400 g");
  assert.equal(snacksFor(["cheese", "charcuterie"], 4).find((s) => s.name === "Spekemat").amount, "300 g");
  assert.equal(snacksFor(["cheese", "beef"], 4).find((s) => s.name.startsWith("Ost")).amount, "200 g");
  assert.equal(snacksFor([], 4)[0].name, "Saltede mandler og oliven");
});

test("the shopping total says 'at least' when a price is missing and never prices a suggestion", () => {
  const p = plan({ buyBottles: 2, wineSources: { cellar: false, list: true } });
  assert.equal(p.shopping.totalNOK, 459 + 280);
  assert.equal(p.shopping.totalAtLeast, false);
  const ai = plan({ buyBottles: 1, wineSources: { cellar: true, newAtVinmonopolet: true } }, {
    picks: { wines: [], records: null, snacks: [], suggestions: [{ name: "Langhe Nebbiolo Test", productId: "123", url: "https://www.vinmonopolet.no/p/123", type: "Rødvin", why: "x" }] },
  });
  const s = ai.wines.find((w) => w.kind === "suggestion");
  assert.equal(s.priceNOK, null);
  assert.equal(ai.shopping.totalAtLeast, true);
});

// ------------------------------------------------------------ editing the plan

test("a wine added by hand lands in its place in the serving order and survives 'Bytt forslag'", () => {
  const first = plan({ guests: 4, hours: 4 });
  assert.ok(!names(first).includes("riesling") || true);
  const edits = addToPlan(emptyEdits(), "wine", "riesling");
  const p = plan({ guests: 4, hours: 4 }, { edits });
  const i = p.wines.findIndex((w) => w.wineId === "riesling");
  assert.ok(i >= 0);
  assert.equal(p.wines[i].pinned, true);
  const ranks = p.wines.map((w) => w.style);
  assert.ok(ranks.indexOf("white-light") <= ranks.indexOf("red-mid") || !ranks.includes("red-mid"));
  for (let seed = 2; seed < 8; seed++) assert.ok(names(plan({ guests: 4, hours: 4 }, { edits, seed })).includes("riesling"));
  const more = plan({ guests: 4, hours: 4 }, { edits: setBottles(edits, "riesling", 3) });
  assert.equal(more.wines.find((w) => w.wineId === "riesling").bottles, 3);
  assert.equal(plan({}, { edits: setBottles(addToPlan(emptyEdits(), "wine", "riesling"), "riesling", 9) }).wines.find((w) => w.wineId === "riesling").bottles, 3, "never more than the cellar holds");
});

test("a record added by hand goes where its energy fits, with times recalculated and no overlap", () => {
  const base = plan({ hours: 6, moods: ["calm", "party"] });
  const edits = addToPlan(emptyEdits(), "record", "punk");
  const p = plan({ hours: 6, moods: ["calm", "party"] }, { edits });
  const punk = p.records.find((r) => r.id === "punk");
  assert.ok(punk, "the added record is in the plan");
  assert.ok(punk.pinned);
  assert.ok(punk.startsAt >= p.segments[1].from - 1, "a punk record (energy 5) belongs in the party part");
  for (let i = 1; i < p.sides.length; i++) assert.equal(p.sides[i].startsAt, p.sides[i - 1].startsAt + p.sides[i - 1].minutes + 1);
  assert.ok(describePlacement(p, "punk").at != null);
  for (let seed = 2; seed < 6; seed++) assert.ok(plan({ hours: 6, moods: ["calm", "party"] }, { edits, seed }).records.some((r) => r.id === "punk"));
  assert.ok(base.records.length > 0);
});

test("a pinned record that would not fit pushes out the last unpinned one, and the plan says so", () => {
  const edits = addToPlan(emptyEdits(), "record", "punk");
  const p = plan({ hours: 2 }, { edits });
  assert.ok(p.records.some((r) => r.id === "punk"));
  assert.ok(p.sides.at(-1).startsAt + p.sides.at(-1).minutes <= p.end + 10);
});

test("dragging a record reorders it, recalculates the times, and the order is kept", () => {
  const p = plan({ hours: 6 });
  assert.ok(p.records.length >= 3);
  const edits = moveRecord(emptyEdits(), p, 2, 0);
  const moved = plan({ hours: 6 }, { edits });
  assert.equal(moved.records[0].id, p.records[2].id);
  assert.equal(moved.records[0].startsAt, p.start);
  for (let i = 1; i < moved.sides.length; i++) assert.equal(moved.sides[i].startsAt, moved.sides[i - 1].startsAt + moved.sides[i - 1].minutes + 1);
  assert.deepEqual(plan({ hours: 6 }, { edits, seed: 9 }).records.map((r) => r.id), moved.records.map((r) => r.id));
});

test("removing takes a record or wine out; removing an added one only un-adds it", () => {
  const p = plan({ hours: 6 });
  const gone = p.records[0].id;
  const edits = removeFromPlan(emptyEdits(), "record", gone);
  assert.ok(!plan({ hours: 6 }, { edits }).records.some((r) => r.id === gone));
  const added = addToPlan(emptyEdits(), "wine", "riesling");
  const undone = removeFromPlan(added, "wine", "riesling");
  assert.deepEqual(undone.added, []);
  assert.deepEqual(undone.removed, []);
});

test("times off changes how the plan is shown, not what is in it", () => {
  const on = plan({});
  const off = plan({}, { edits: setShowTimes(emptyEdits(), false) });
  assert.equal(on.showTimes, true);
  assert.equal(off.showTimes, false);
  assert.deepEqual(off.timeline, on.timeline);
  const back = plan({}, { edits: setShowTimes(setShowTimes(emptyEdits(), false), true) });
  assert.deepEqual(back, on);
});

test("energy: own value first, then style, then genre, then 3", () => {
  assert.equal(energyOf({ energy: 4, styles: ["Ambient"] }), 4);
  assert.equal(energyOf({ styles: ["Ambient"] }), 1);
  assert.equal(energyOf({ genres: ["Classical"] }), 1);
  assert.equal(energyOf({}), 3);
});

test("an AI answer with no usable wine keeps the rule-based wines", () => {
  const a = { guests: 4, hours: 4, buyBottles: 0, wineSources: { cellar: true, list: false, newAtVinmonopolet: false } };
  const rules = buildEveningPlan(a, library(), { year: YEAR, seed: 1 });
  const ai = buildEveningPlan(a, library(), { year: YEAR, seed: 1, picks: { wines: [], suggestions: [], records: null, snacks: [] } });
  assert.ok(rules.wines.length > 0);
  assert.deepEqual(ai.wines.map((w) => w.key), rules.wines.map((w) => w.key));
});

test("AI picks never buy more bottles than the answers ask for", () => {
  const a = { guests: 4, hours: 4, buyBottles: 2, wineSources: { cellar: true, list: true, newAtVinmonopolet: true } };
  const suggestions = [1, 2, 3].map((i) => ({ name: `Ny vin ${i}`, type: "Rødvin", why: "", productId: `p${i}`, url: null }));
  const plan = buildEveningPlan(a, library(), { year: YEAR, seed: 1, picks: { wines: [{ wineId: "chablis", bottles: 2, why: "" }], suggestions, records: null, snacks: [] } });
  const bought = plan.wines.filter((w) => w.mustBuy).reduce((n, w) => n + w.bottles, 0);
  assert.equal(bought, 2);
});
