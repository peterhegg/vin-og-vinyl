// The evening plan: pure functions, no network, no storage. The same answers,
// library and seed always give the same plan (docs/analysis/Q-kveld-spec.md ch. 3).
//
// Times are minutes since midnight (the evening may run past 24:00); the screens
// format them with `formatTime`.

import { foldText } from "../shared/localMatch.js";
import { inCellar, inMyWines, onWishList } from "../wine/wineSchema.js";
import { RECORD_STATUS, musicYear } from "../vinyl/recordSchema.js";
import { wineTitle } from "../wine/wineText.js";
import { DEFAULT_MOODS, MAX_MOODS, energyOf, moodById, moodScore } from "./energy.js";
import { foodScore, snacksFor } from "./food.js";
import { CHANGE_MIN, recordMinutes, scheduleSides, sidesOf } from "./sides.js";
import { STYLE, STYLE_ORDER, servingFor, styleOf, styleRank } from "./serving.js";
import { recordStoreLinks, wineStoreLink } from "./storeLinks.js";

/** "High score" for a wine you have tasted: 7 and up (R2-valg, after the sketches). */
export const HIGH_SCORE = 7;
export const NO_GENRE = "__none__";

export const PRICE_RANGES = [
  { id: "under-200", label: "Under 200 kr", min: 0, max: 200 },
  { id: "200-350", label: "200–350 kr", min: 200, max: 350 },
  { id: "350-500", label: "350–500 kr", min: 350, max: 500 },
  { id: "over-500", label: "Over 500 kr", min: 500, max: Infinity },
  { id: "any", label: "Spiller ingen rolle", min: 0, max: Infinity },
];

export const DEFAULT_ANSWERS = Object.freeze({
  parts: "both",
  guests: 4,
  start: "19:00",
  hours: 4,
  food: ["snacks"],
  foodText: "",
  buyBottles: 0,
  wineSources: { cellar: true, list: true, newAtVinmonopolet: false },
  pricePerBottle: "any",
  genres: [],
  moods: DEFAULT_MOODS,
  decades: [],
  artists: [],
  wishlistRecords: true,
});

const clampInt = (v, min, max, fallback) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
const strings = (v, max, len) =>
  Array.isArray(v) ? [...new Set(v.filter((s) => typeof s === "string").map((s) => s.trim().slice(0, len)).filter(Boolean))].slice(0, max) : [];

/** Time text "19:00" → minutes, or null. */
export function parseTime(text) {
  const m = /^(\d{1,2}):([0-5]\d)$/.exec(String(text ?? "").trim());
  return m && Number(m[1]) < 24 ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** Minutes since midnight → "19:05" (past midnight wraps: 1500 → "01:00"). */
export function formatTime(min) {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** "3 t", "1,5 t", "45 min". */
export function durationText(min) {
  if (min < 60) return `${min} min`;
  const h = min / 60;
  return `${Number.isInteger(h) ? h : String(h).replace(".", ",")} t`;
}

/** A glass an hour per person, six glasses to a 0.75 l bottle, at least one. */
export const suggestedBottles = (guests, hours) => Math.max(1, Math.ceil((guests * hours) / 6));

/** Whatever the wizard collected, with defaults for what was skipped. */
export function resolveAnswers(raw = {}) {
  const d = DEFAULT_ANSWERS;
  const r = raw ?? {};
  const moods = (Array.isArray(r.moods) ? r.moods : []).filter((id) => moodById(id)).slice(0, MAX_MOODS);
  const sources = { ...d.wineSources, ...(r.wineSources && typeof r.wineSources === "object" ? r.wineSources : {}) };
  return {
    parts: ["both", "wine", "vinyl"].includes(r.parts) ? r.parts : d.parts,
    guests: clampInt(r.guests, 1, 20, d.guests),
    start: parseTime(r.start) != null ? r.start : d.start,
    hours: Math.min(8, Math.max(1, Math.round(Number(r.hours ?? d.hours) * 2) / 2 || d.hours)),
    food: Array.isArray(r.food) ? strings(r.food, 20, 30) : [...d.food],
    foodText: typeof r.foodText === "string" ? r.foodText.trim().slice(0, 100) : "",
    buyBottles: clampInt(r.buyBottles, 0, 20, d.buyBottles),
    wineSources: { cellar: sources.cellar !== false, list: sources.list !== false, newAtVinmonopolet: sources.newAtVinmonopolet === true },
    pricePerBottle: PRICE_RANGES.some((p) => p.id === r.pricePerBottle) ? r.pricePerBottle : d.pricePerBottle,
    genres: strings(r.genres, 40, 60),
    moods: moods.length ? moods : [...d.moods],
    decades: (Array.isArray(r.decades) ? r.decades : []).map(Number).filter((n) => Number.isInteger(n) && n >= 1880 && n <= 2100).slice(0, 15),
    artists: strings(r.artists, 20, 100),
    wishlistRecords: r.wishlistRecords !== false,
  };
}

export const EMPTY_EDITS = Object.freeze({ added: [], removed: [], recordOrder: null, bottles: {}, showTimes: true });

export function normalizeEdits(e) {
  const pair = (list) =>
    (Array.isArray(list) ? list : []).filter((x) => x && (x.kind === "wine" || x.kind === "record") && typeof x.id === "string");
  return {
    added: pair(e?.added),
    removed: pair(e?.removed),
    recordOrder: Array.isArray(e?.recordOrder) ? e.recordOrder.filter((id) => typeof id === "string") : null,
    bottles: e?.bottles && typeof e.bottles === "object" ? e.bottles : {},
    showTimes: e?.showTimes !== false,
  };
}

/** Small seeded generator (mulberry32): same seed, same numbers. */
export function seededRandom(seed) {
  let t = (Number(seed) || 1) >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const has = (list, kind, id) => list.some((x) => x.kind === kind && x.id === id);

// ------------------------------------------------------------------ wines

function wineScore(wine, style, a, year, rng) {
  let points = foodScore(wine, style, a.food);
  if (wine.drinkBy != null && wine.drinkBy <= year) points += 2;
  if (wine.drinkFrom != null && wine.drinkFrom > year) points -= 4;
  if (wine.myScore != null) points += wine.myScore / 5;
  if (wine.wantAgain) points += 1;
  return points + rng() * 1.5;
}

function whyOwn(wine, style, a, year) {
  if (wine.drinkFrom != null && wine.drinkFrom > year) return "For ung ennå";
  if (wine.drinkBy != null && wine.drinkBy <= year) return "Bør drikkes nå";
  if (foodScore(wine, style, a.food) >= 3) return "Passer til maten";
  return "";
}

const priceOk = (wine, range) => {
  if (!range || range.id === "any" || wine.priceNOK == null) return true;
  return wine.priceNOK >= range.min && wine.priceNOK < range.max;
};

/** Picks `count` bottles, best first; a second bottle prefers a style not yet chosen. */
function fill(candidates, count, cap) {
  const taken = new Map();
  const styles = new Set();
  const chosen = [];
  while (chosen.length < count) {
    let best = null;
    for (const c of candidates) {
      const have = taken.get(c.wine.id) ?? 0;
      if (have >= Math.min(c.wine.quantity > 0 && c.from === "cellar" ? c.wine.quantity : cap, cap)) continue;
      const adjusted = c.score + (styles.has(c.style) || have > 0 ? 0 : 1) - have * 0.5;
      if (!best || adjusted > best.adjusted) best = { c, adjusted };
    }
    if (!best) break;
    taken.set(best.c.wine.id, (taken.get(best.c.wine.id) ?? 0) + 1);
    styles.add(best.c.style);
    chosen.push(best.c);
  }
  return chosen;
}

function ownSlot(wine, from, bottles, a, year, extra = {}) {
  const serving = servingFor(wine, year);
  return {
    key: wine.id,
    wineId: wine.id,
    kind: "own",
    name: wineTitle(wine),
    type: wine.type,
    bottles,
    from,
    mustBuy: from === "buy",
    priceNOK: wine.priceNOK,
    url: from === "buy" ? wineStoreLink(wine) : null,
    why: whyOwn(wine, serving.style, a, year),
    style: serving.style,
    serving,
    vintage: wine.vintage ?? null,
    ...extra,
  };
}

function chooseWines(a, wines, E, picks, rng, year, notes) {
  const price = PRICE_RANGES.find((p) => p.id === a.pricePerBottle);
  const total = suggestedBottles(a.guests, a.hours);
  const buy = a.buyBottles;
  const removed = (w) => has(E.removed, "wine", w.id);
  const pinnedIds = new Set(E.added.filter((x) => x.kind === "wine").map((x) => x.id));
  const slots = [];

  // The AI's wines, held to the bottles asked for: what is bought never goes past the
  // number in the answers. An answer without a single usable wine leaves it to the rules.
  const pickSlots = [];
  if (picks) {
    const byId = new Map(wines.map((w) => [w.id, w]));
    let buyLeft = buy;
    for (const p of picks.wines ?? []) {
      const w = byId.get(p.wineId);
      if (!w || removed(w) || pinnedIds.has(w.id)) continue;
      const from = inCellar(w) ? "cellar" : "buy";
      let bottles = Math.min(from === "cellar" ? w.quantity : 20, Math.max(1, p.bottles ?? 1));
      if (from === "buy") {
        bottles = Math.min(bottles, buyLeft);
        if (bottles < 1) continue;
        buyLeft -= bottles;
      }
      pickSlots.push(ownSlot(w, from, bottles, a, year, { why: p.why || "", aiWhy: Boolean(p.why) }));
    }
    for (const s of picks.suggestions ?? []) {
      if (buyLeft < 1) break;
      buyLeft -= 1;
      const style = styleOf({ type: s.type });
      pickSlots.push({
        key: `s:${s.productId ?? s.name}`,
        wineId: null,
        kind: "suggestion",
        name: s.name,
        type: s.type || "",
        bottles: 1,
        from: "buy",
        mustBuy: true,
        priceNOK: null,
        url: s.url ?? null,
        why: s.why || "",
        aiWhy: Boolean(s.why),
        style,
        serving: servingFor({ type: s.type }, year),
        vintage: null,
        productId: s.productId ?? null,
      });
    }
  }

  if (pickSlots.length) {
    slots.push(...pickSlots);
  } else {
    const rank = (w, from, bonus = 0) => {
      const style = styleOf(w);
      return { wine: w, from, style, score: wineScore(w, style, a, year, rng) + bonus };
    };
    const open = wines.filter((w) => !removed(w) && !pinnedIds.has(w.id));
    const cellarNeed = a.wineSources.cellar ? Math.max(0, total - buy) : 0;
    const cap = Math.max(1, Math.ceil(total / 2));
    if (cellarNeed) {
      const pool = open.filter(inCellar).map((w) => rank(w, "cellar"));
      const chosen = fill(pool, cellarNeed, cap);
      if (chosen.length < cellarNeed) notes.push(`Kjelleren har bare ${chosen.length} av de ${cellarNeed} flaskene kvelden trenger.`);
      const counts = new Map();
      for (const c of chosen) counts.set(c.wine.id, [c, (counts.get(c.wine.id)?.[1] ?? 0) + 1]);
      for (const [c, n] of counts.values()) slots.push(ownSlot(c.wine, "cellar", n, a, year));
    }
    if (buy) {
      const notHome = open.filter((w) => !inCellar(w));
      const wish = notHome.filter(onWishList);
      const top = a.wineSources.list ? notHome.filter((w) => !onWishList(w) && inMyWines(w) && (w.myScore ?? 0) >= HIGH_SCORE) : [];
      const pool = [...wish.map((w) => rank(w, "buy", 2)), ...top.map((w) => rank(w, "buy"))].filter((c) => priceOk(c.wine, price));
      const wantsNew = a.wineSources.newAtVinmonopolet;
      const reserved = wantsNew ? (pool.length ? Math.ceil(buy / 2) : buy) : 0;
      // Different wines first; a second bottle of one only when there is nothing else.
      let chosen = fill(pool, buy - reserved, 1);
      if (chosen.length < buy - reserved) chosen = fill(pool, buy - reserved, cap);
      const counts = new Map();
      for (const c of chosen) counts.set(c.wine.id, [c, (counts.get(c.wine.id)?.[1] ?? 0) + 1]);
      for (const [c, n] of counts.values()) slots.push(ownSlot(c.wine, "buy", n, a, year));
      const missing = buy - chosen.length;
      if (wantsNew && missing > 0) {
        const parts = Math.min(3, missing);
        for (let i = 0; i < parts; i++) {
          const bottles = Math.floor(missing / parts) + (i < missing % parts ? 1 : 0);
          slots.push({
            key: `new:${i}`, wineId: null, kind: "placeholder", name: "Ny vin fra Vinmonopolet", type: "", bottles,
            from: "buy", mustBuy: true, priceNOK: null, url: null, why: "", style: null, serving: null, vintage: null,
          });
        }
      } else if (missing > 0) {
        notes.push("Fant ikke vin å kjøpe. Kryss av for listen eller nye fra Vinmonopolet.");
      }
    }
  }

  // Wines the user added by hand are always in, once.
  for (const { id } of E.added.filter((x) => x.kind === "wine")) {
    const w = wines.find((x) => x.id === id);
    if (!w || slots.some((s) => s.wineId === id)) continue;
    const from = inCellar(w) ? "cellar" : "buy";
    const n = clampInt(E.bottles[id] ?? 1, 1, from === "cellar" ? w.quantity : 20, 1);
    slots.push(ownSlot(w, from, n, a, year, { pinned: true }));
  }
  for (const s of slots) {
    if (s.wineId && E.bottles[s.wineId] != null && !s.pinned) {
      const w = wines.find((x) => x.id === s.wineId);
      s.bottles = clampInt(E.bottles[s.wineId], 1, s.from === "cellar" && w ? w.quantity : 20, s.bottles);
    }
  }

  const rankOf = (s) => (s.style ? styleRank(s.style) : styleRank(STYLE.RED_MID));
  slots.sort((x, y) => rankOf(x) - rankOf(y) || (y.vintage ?? 0) - (x.vintage ?? 0) || x.name.localeCompare(y.name, "nb"));
  return slots;
}

/** Each wine gets its share of the evening, in bottles; the first starts at `start`. */
function timeWines(slots, start, minutes) {
  const total = slots.reduce((sum, s) => sum + s.bottles, 0) || 1;
  let used = 0;
  slots.forEach((s, i) => {
    s.order = i + 1;
    s.servedAt = start + Math.round(((used / total) * minutes) / 5) * 5;
    used += s.bottles;
  });
}

// ------------------------------------------------------------------ records

const norm = (s) => foldText(String(s ?? "").replace(/^the\s+/i, ""));

const recordLabelIds = (r) => [...(r.genres ?? []), ...(r.styles ?? [])].map(foldText);

function genreMatch(r, a) {
  if (!a.genres.length) return true;
  const labels = recordLabelIds(r);
  if (!labels.length) return a.genres.includes(NO_GENRE);
  return a.genres.some((g) => g !== NO_GENRE && labels.includes(foldText(g)));
}

function recordBase(r, a) {
  let points = 0;
  const year = musicYear(r);
  if (year != null && a.decades.includes(Math.floor(year / 10) * 10)) points += r.originalYear != null ? 2 : 1;
  if (a.artists.some((n) => norm(n) && norm(r.artist).includes(norm(n)))) points += 4;
  if (r.myRating != null) points += r.myRating / 5;
  if (r.status === RECORD_STATUS.WISH) points -= 1;
  return points;
}

function makeSegments(a, start, end) {
  const n = a.moods.length;
  const len = (end - start) / n;
  return a.moods.map((id, i) => ({ mood: moodById(id), from: start + i * len, to: start + (i + 1) * len }));
}

/** Greedy fill from `pool`, part by part, whole records, never one artist twice in a row. */
function fillRecords(pool, a, segments, end, rng, from, used, order) {
  let cursor = from;
  let last = order.length ? order[order.length - 1].artist : null;
  for (const seg of segments) {
    while (cursor < seg.to && cursor < end) {
      const frac = (cursor - seg.from) / (seg.to - seg.from);
      let best = null;
      for (const r of pool) {
        if (used.has(r.id) || cursor + recordMinutes(r) > end + 10) continue;
        const score =
          recordBase(r, a) + moodScore(r, seg.mood, frac) + rng() - (last && norm(r.artist) === norm(last) ? 5 : 0);
        if (!best || score > best.score) best = { r, score };
      }
      if (!best) break;
      used.add(best.r.id);
      order.push(best.r);
      last = best.r.artist;
      cursor += recordMinutes(best.r) + CHANGE_MIN;
    }
  }
  return cursor;
}

/** Index in `order` where a record fits best: in the part it scores highest in, next to the closest energy. */
export function bestIndex(record, order, a, start, end) {
  const segments = makeSegments(a, start, end);
  let seg = 0;
  let bestPoints = -1;
  segments.forEach((s, i) => {
    const p = moodScore(record, s.mood, 0.5);
    if (p > bestPoints) [bestPoints, seg] = [p, i];
  });
  const { placed } = scheduleSides(order, start, Infinity, 0);
  const startOf = new Map();
  for (const p of placed) if (!startOf.has(p.record.id)) startOf.set(p.record.id, p.startsAt);
  const target = segments[seg];
  const inSeg = order
    .map((r, i) => ({ r, i, at: startOf.get(r.id) ?? 0 }))
    .filter((x) => x.at >= target.from && (seg === segments.length - 1 || x.at < target.to));
  if (!inSeg.length) {
    const next = order.findIndex((r) => (startOf.get(r.id) ?? 0) >= target.from);
    return next === -1 ? order.length : next;
  }
  const e = energyOf(record);
  const near = inSeg.reduce((b, x) => (Math.abs(energyOf(x.r) - e) < Math.abs(energyOf(b.r) - e) ? x : b));
  return near.i + 1;
}

/** Schedules whole records, moving non-pinned ones out when a pinned one does not fit. */
function fitRecords(order, pinned, start, end) {
  const list = [...order];
  const pushed = [];
  for (let guard = 0; guard <= order.length; guard++) {
    const result = scheduleSides(list, start, end);
    const hurt = result.overflow.some((r) => pinned.has(r.id));
    const victim = hurt ? [...list].reverse().find((r) => !pinned.has(r.id) && !result.overflow.includes(r)) : null;
    if (!victim) return { ...result, overflow: result.overflow.concat(pushed) };
    list.splice(list.indexOf(victim), 1);
    pushed.push(victim);
  }
  return { ...scheduleSides(list, start, end), overflow: pushed };
}

function chooseRecords(a, records, E, picks, rng, start, end, notes) {
  const removed = (r) => has(E.removed, "record", r.id);
  const byId = new Map(records.map((r) => [r.id, r]));
  const pinnedIds = E.added.filter((x) => x.kind === "record" && byId.has(x.id)).map((x) => x.id);
  const pinned = new Set(pinnedIds);
  const segments = makeSegments(a, start, end);
  let order = [];

  if (E.recordOrder) {
    order = E.recordOrder.map((id) => byId.get(id)).filter((r) => r && !removed(r));
  } else if (picks?.records) {
    order = picks.records.map((p) => byId.get(p.recordId)).filter((r) => r && !removed(r) && !pinned.has(r.id));
  } else {
    const pool = records.filter(
      (r) =>
        !removed(r) &&
        !pinned.has(r.id) &&
        (r.status === RECORD_STATUS.OWNED || (a.wishlistRecords && r.status === RECORD_STATUS.WISH)) &&
        genreMatch(r, a)
    );
    const used = new Set();
    const cursor = fillRecords(pool, a, segments, end, rng, start, used, order);
    if (cursor < end - 15 && a.genres.length) {
      const rest = records.filter(
        (r) =>
          !removed(r) && !pinned.has(r.id) && !used.has(r.id) &&
          (r.status === RECORD_STATUS.OWNED || (a.wishlistRecords && r.status === RECORD_STATUS.WISH))
      );
      if (rest.length) {
        fillRecords(rest, a, segments, end, rng, cursor, used, order);
        notes.push("Valgt sjanger rakk ikke hele kvelden. Planen er fylt opp med andre plater.");
      }
    }
  }
  const inOrder = new Set(order.map((r) => r.id));
  for (const id of pinnedIds) {
    if (inOrder.has(id)) continue;
    const r = byId.get(id);
    order.splice(bestIndex(r, order, a, start, end), 0, r);
    inOrder.add(id);
  }
  const result = fitRecords(order, pinned, start, end);
  return { ...result, order };
}

// ------------------------------------------------------------------ the plan

const TIMELINE_ORDER = { prep: 0, mood: 1, wine: 2, side: 3 };

/** `library` is { wines, records }; `opts` is { seed, picks, edits, year }. */
export function buildEveningPlan(rawAnswers, library, opts = {}) {
  const a = resolveAnswers(rawAnswers);
  const E = normalizeEdits(opts.edits);
  const seed = opts.seed ?? 1;
  const year = opts.year ?? new Date().getFullYear();
  const picks = opts.picks ?? null;
  const wines = library?.wines ?? [];
  const records = library?.records ?? [];
  const notes = [];
  const start = parseTime(a.start);
  const minutes = Math.round(a.hours * 60);
  const end = start + minutes;
  const hasWine = a.parts !== "vinyl";
  const hasVinyl = a.parts !== "wine";

  const wineSlots = hasWine ? chooseWines(a, wines, E, picks, seededRandom(seed), year, notes) : [];
  timeWines(wineSlots, start, minutes);
  const segments = hasVinyl ? makeSegments(a, start, end) : [];
  const music = hasVinyl
    ? chooseRecords(a, records, E, picks, seededRandom(seed + 7919), start, end, notes)
    : { placed: [], overflow: [], order: [], endsAt: start };

  const segmentAt = (t) => {
    const i = Math.min(segments.length - 1, Math.max(0, Math.floor((t - start) / ((end - start) / segments.length))));
    return segments[i]?.mood.id ?? null;
  };

  const sides = music.placed.map((p) => ({
    recordId: p.record.id,
    side: p.side,
    minutes: p.minutes,
    estimated: p.estimated,
    startsAt: p.startsAt,
    mustBuy: p.record.status === RECORD_STATUS.WISH,
    mood: segmentAt(p.startsAt),
  }));
  const placedRecords = [];
  for (const s of sides) {
    let r = placedRecords.find((x) => x.id === s.recordId);
    if (!r) {
      const rec = records.find((x) => x.id === s.recordId);
      const aiWhy = picks?.records?.find((p) => p.recordId === rec.id)?.why ?? "";
      placedRecords.push(
        (r = {
          id: rec.id, artist: rec.artist, title: rec.title, year: musicYear(rec), mustBuy: s.mustBuy, startsAt: s.startsAt,
          mood: s.mood, estimated: false, sides: [], why: aiWhy, pinned: has(E.added, "record", rec.id),
          links: s.mustBuy ? recordStoreLinks(rec) : null,
        })
      );
    }
    r.sides.push(s);
    r.estimated ||= s.estimated;
  }
  const overflow = music.overflow.map((r) => ({ id: r.id, artist: r.artist, title: r.title }));
  if (overflow.length) notes.push(`${overflow.map((r) => r.title).join(", ")} passer ikke lenger inn i kvelden.`);
  if (hasVinyl && placedRecords.length && music.endsAt < end - 15) {
    notes.push(`Musikken rekker til ${formatTime(music.endsAt)}.`);
  }
  const estimatedTitles = placedRecords.filter((r) => r.estimated).map((r) => r.title);
  if (estimatedTitles.length) notes.push(`${estimatedTitles.join(", ")}: ingen sporliste, så sidene er anslått.`);

  // Timeline
  const timeline = [];
  const name = (s) => s.name.replace(/\s+\d{4}$/, "");
  let anyFridge = false;
  for (const s of wineSlots) {
    if (s.serving && s.serving.fridgeMin > 0) {
      anyFridge = true;
      timeline.push({ at: s.servedAt - s.serving.fridgeMin, kind: "prep", icon: "fridge", text: `${name(s)} i kjøleskapet`, meta: `${durationText(s.serving.fridgeMin)} til ${s.serving.tempText}`, lead: s.serving.fridgeMin, leadTo: "servering", refId: s.wineId });
    }
    if (s.serving && s.serving.breatheMin > 0) {
      timeline.push({ at: s.servedAt - s.serving.breatheMin, kind: "prep", icon: "timer", text: `Karaffel: ${name(s)}`, meta: `${s.serving.breatheMin} min før servering`, lead: s.serving.breatheMin, leadTo: "servering", refId: s.wineId });
    }
    if (s.serving?.standUpright) notes.push(`Sett ${name(s)} oppreist fra dagen før, så bunnfallet setter seg.`);
    timeline.push({ at: s.servedAt, kind: "wine", dot: s.type, text: `Åpne ${name(s)}`, meta: s.why, refId: s.wineId, key: s.key });
  }
  if (anyFridge) notes.push("Kjøletidene regner med romtemperatur (21 °C). Står vinen i kjeller, trengs ikke kjøleskap.");
  if (a.food.includes("cheese") && hasWine) {
    timeline.push({ at: start - 60, kind: "prep", icon: "cheese", text: "Ta osten ut av kjøleskapet", meta: "Smaker mer i romtemperatur", lead: 60, leadTo: "gjestene kommer" });
  }
  if (hasVinyl && placedRecords.length) timeline.push({ at: start - 15, kind: "prep", icon: "vinyl", text: "Finn frem platene", meta: "", lead: 15, leadTo: "gjestene kommer" });
  if (hasVinyl && segments.length > 1) {
    segments.forEach((seg) => timeline.push({ at: seg.from, kind: "mood", text: seg.mood.label, meta: `${formatTime(seg.from)}–${formatTime(seg.to)}` }));
  }
  for (const s of sides) {
    const r = placedRecords.find((x) => x.id === s.recordId);
    timeline.push({
      at: s.startsAt, kind: "side", refId: s.recordId, text: s.side ? `${r.title} · side ${s.side}` : r.title,
      meta: `${s.estimated ? "ca. " : ""}${s.minutes} min${r.mustBuy ? " · må kjøpes" : ""}`, mustBuy: r.mustBuy,
    });
  }
  timeline.sort((x, y) => x.at - y.at || TIMELINE_ORDER[x.kind] - TIMELINE_ORDER[y.kind]);

  // Snacks
  const snackItems = picks?.snacks?.length
    ? picks.snacks.map((s) => ({ name: s.name, amount: "", detail: s.why }))
    : snacksFor(a.food, a.guests, wineSlots.map((s) => s.style));
  const snacks = snackItems.map((it) => {
    const want = it.forStyle ?? (it.name.startsWith("Ost") ? (wineSlots.some((s) => s.style === STYLE.RED_FULL) ? STYLE.RED_FULL : STYLE.WHITE_FULL) : null);
    const slot = want ? wineSlots.find((s) => s.style === want) ?? wineSlots.find((s) => s.style === STYLE.WHITE_LIGHT && want === STYLE.SPARKLING) : null;
    return { name: it.name, amount: it.amount, detail: it.detail ?? "", forWine: slot?.key ?? null, forName: slot ? name(slot) : null };
  });

  // Shopping
  const buyWines = wineSlots.filter((s) => s.mustBuy);
  const known = buyWines.filter((s) => s.priceNOK != null);
  const shopping = {
    vinmonopolet: buyWines.map((s) => ({
      key: s.key, wineId: s.wineId, name: s.name, bottles: s.bottles, priceNOK: s.priceNOK, url: s.url, kind: s.kind,
    })),
    records: placedRecords.filter((r) => r.mustBuy).map((r) => ({ recordId: r.id, title: r.title, artist: r.artist, links: r.links })),
    groceries: snacks.map((s) => ({ name: s.name, amount: s.amount, detail: s.detail })),
    foodText: a.foodText,
    totalNOK: known.reduce((sum, s) => sum + s.priceNOK * s.bottles, 0),
    totalAtLeast: known.length < buyWines.length,
  };

  return {
    answers: a,
    seed,
    source: picks ? "ai" : "rules",
    start,
    end,
    segments: segments.map((s) => ({ mood: s.mood.id, label: s.mood.label, from: s.from, to: s.to })),
    totalBottles: wineSlots.reduce((sum, s) => sum + s.bottles, 0),
    needBottles: suggestedBottles(a.guests, a.hours),
    wines: wineSlots,
    sides,
    records: placedRecords,
    overflow,
    recordsEndAt: music.endsAt,
    timeline,
    snacks,
    shopping,
    notes,
    showTimes: E.showTimes,
    ai: picks ? { note: picks.note ?? "", suggestions: picks.suggestions ?? [], dropped: picks.dropped ?? 0 } : null,
  };
}

/**
 * Candidates for the AI, best first by the same rules as the free plan, with the
 * plan's own picks and the pinned ones always in. `source` says why a wine is a candidate.
 */
export function rankWines(rawAnswers, library, plan, edits, { year = new Date().getFullYear() } = {}) {
  const a = resolveAnswers(rawAnswers);
  const E = normalizeEdits(edits);
  const rng = seededRandom(plan?.seed ?? 1);
  const price = PRICE_RANGES.find((p) => p.id === a.pricePerBottle);
  const keep = new Set([...(plan?.wines ?? []).map((s) => s.wineId), ...E.added.filter((x) => x.kind === "wine").map((x) => x.id)]);
  const rows = [];
  for (const w of library.wines ?? []) {
    if (has(E.removed, "wine", w.id)) continue;
    const source = inCellar(w) ? (a.wineSources.cellar ? "cellar" : null) : onWishList(w) ? "wish" : inMyWines(w) && (w.myScore ?? 0) >= HIGH_SCORE && a.wineSources.list ? "top" : null;
    const pinned = keep.has(w.id);
    if (!source && !pinned) continue;
    if (source !== "cellar" && !pinned && (a.buyBottles === 0 || !priceOk(w, price))) continue;
    rows.push({ wine: w, source: source ?? (inCellar(w) ? "cellar" : "wish"), keep: pinned, score: wineScore(w, styleOf(w), a, year, rng) });
  }
  return rows.sort((x, y) => Number(y.keep) - Number(x.keep) || y.score - x.score);
}

export function rankRecords(rawAnswers, library, plan, edits) {
  const a = resolveAnswers(rawAnswers);
  const E = normalizeEdits(edits);
  const rng = seededRandom((plan?.seed ?? 1) + 7919);
  const moods = a.moods.map(moodById);
  const keep = new Set([...(plan?.records ?? []).map((r) => r.id), ...E.added.filter((x) => x.kind === "record").map((x) => x.id)]);
  const rows = [];
  for (const r of library.records ?? []) {
    if (has(E.removed, "record", r.id)) continue;
    const eligible = r.status === RECORD_STATUS.OWNED || (a.wishlistRecords && r.status === RECORD_STATUS.WISH);
    const pinned = keep.has(r.id);
    if (!(eligible && genreMatch(r, a)) && !pinned) continue;
    const mood = moods.reduce((sum, m) => sum + moodScore(r, m, 0.5), 0) / moods.length;
    rows.push({ record: r, keep: pinned, score: recordBase(r, a) + mood + rng() * 0.1 });
  }
  return rows.sort((x, y) => Number(y.keep) - Number(x.keep) || y.score - x.score);
}

/** Plain text for "Del liste". */
export function shoppingText(plan) {
  const lines = ["Handleliste"];
  const { vinmonopolet, records, groceries, foodText } = plan.shopping;
  if (vinmonopolet.length) {
    lines.push("", "Vinmonopolet");
    for (const w of vinmonopolet) lines.push(`- ${w.name}, ${w.bottles} ${w.bottles === 1 ? "flaske" : "flasker"}${w.priceNOK != null ? ` (${Math.round(w.priceNOK)} kr)` : ""}`);
  }
  if (records.length) {
    lines.push("", "Plater");
    for (const r of records) lines.push(`- ${r.artist} – ${r.title}`);
  }
  if (groceries.length || foodText) {
    lines.push("", "Mat og tilbehør");
    if (foodText) lines.push(`- ${foodText}`);
    for (const g of groceries) lines.push(`- ${g.name}${g.amount ? `, ${g.amount}` : ""}`);
  }
  return lines.join("\n");
}

export { STYLE_ORDER };
