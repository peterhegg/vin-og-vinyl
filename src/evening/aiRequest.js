// "Forbedre med AI", app side: what is sent (and what is not), checking what comes
// back, and checking suggested wines against Vinmonopolet's official search.

import { foldText } from "../shared/localMatch.js";
import { typedWords } from "../wine/vinmonopoletSearch.js";
import { inCellar } from "../wine/wineSchema.js";
import { musicYear } from "../vinyl/recordSchema.js";
import { energyOf } from "./energy.js";
import { normalizeEdits, rankRecords, rankWines, resolveAnswers, suggestedBottles } from "./plan.js";
import { sidesOf } from "./sides.js";
import { bodyOf } from "./serving.js";

export const MAX_AI_WINES = 40;
export const MAX_AI_RECORDS = 60;

/**
 * The request for the Worker. Short ids (w1, r1, …) stand in for the app's own
 * ids, and `idMap` translates the answer back. Notes, photos, shelf place, where
 * and for how much a thing was bought, barcodes and store ids are never included.
 */
// Cut to the lengths the Worker keeps (eveningFrom), so a long hand-typed field
// cannot push the request past the Worker's 60 kB ceiling and fail the whole plan.
const cut = (value, max) => (typeof value === "string" ? value.slice(0, max) : value);
const cutList = (list, count, max) => list.slice(0, count).map((v) => cut(v, max));

export function buildAiRequest(rawAnswers, library, plan, edits, { year } = {}) {
  const a = resolveAnswers(rawAnswers);
  const E = normalizeEdits(edits);
  const idMap = { wines: {}, records: {} };
  const wineRows = a.parts === "vinyl" ? [] : rankWines(a, library, plan, E, { year }).slice(0, MAX_AI_WINES);
  const recordRows = a.parts === "wine" ? [] : rankRecords(a, library, plan, E).slice(0, MAX_AI_RECORDS);

  const wines = wineRows.map(({ wine: w, source }, i) => {
    const id = `w${i + 1}`;
    idMap.wines[id] = w.id;
    return {
      id,
      name: cut(w.name, 120),
      producer: cut(w.producer, 80),
      type: cut(w.type, 30),
      vintage: w.vintage,
      country: cut(w.country, 40),
      region: cut(w.region, 60),
      grapes: cutList(w.grapes, 6, 40),
      body: bodyOf(w) != null ? `Fylde ${bodyOf(w)} av 12` : "",
      foodPairing: cut(w.foodPairing, 120),
      myScore: w.myScore,
      bottles: w.quantity,
      drinkFrom: w.drinkFrom,
      drinkBy: w.drinkBy,
      priceNOK: w.priceNOK,
      source,
    };
  });
  const records = recordRows.map(({ record: r }, i) => {
    const id = `r${i + 1}`;
    idMap.records[id] = r.id;
    return {
      id,
      artist: cut(r.artist, 80),
      title: cut(r.title, 100),
      year: musicYear(r),
      genres: cutList(r.genres, 4, 40),
      styles: cutList(r.styles, 5, 40),
      sides: sidesOf(r).map((s) => s.minutes),
      myRating: r.myRating,
      owned: r.status === "owned",
      energy: energyOf(r),
    };
  });
  const short = (kind, ids) => {
    const reverse = new Map(Object.entries(idMap[kind]).map(([k, v]) => [v, k]));
    return ids.map((id) => reverse.get(id)).filter(Boolean);
  };
  const total = suggestedBottles(a.guests, a.hours);
  const request = {
    answers: {
      parts: a.parts,
      guests: a.guests,
      start: a.start,
      hours: a.hours,
      food: a.food,
      foodText: a.foodText.slice(0, 100),
      buyBottles: a.buyBottles,
      cellarBottles: a.wineSources.cellar ? Math.max(0, total - a.buyBottles) : 0,
      newWines: a.wineSources.newAtVinmonopolet,
      price: a.pricePerBottle,
      genres: a.genres,
      moods: a.moods,
      decades: a.decades,
      artists: a.artists.map((n) => n.slice(0, 100)),
    },
    wines,
    records,
    draft: {
      wines: short("wines", plan.wines.map((s) => s.wineId).filter(Boolean)),
      records: short("records", plan.records.map((r) => r.id)),
    },
    pinned: [
      ...short("wines", E.added.filter((x) => x.kind === "wine").map((x) => x.id)),
      ...short("records", E.added.filter((x) => x.kind === "record").map((x) => x.id)),
    ],
    order: E.recordOrder ? short("records", E.recordOrder) : null,
  };
  return { request, idMap, counts: { wines: wines.length, records: records.length } };
}

/**
 * The answer turned into picks for `buildEveningPlan`, or null when it holds
 * nothing to pick. Unknown ids are dropped, a wine never gets more bottles than
 * there are, and the cellar total is cut to what the evening needs.
 */
export function applyAiResponse(answer, idMap, library, rawAnswers) {
  if (!answer || typeof answer !== "object") return null;
  const a = resolveAnswers(rawAnswers);
  const byId = new Map(library.wines.map((w) => [w.id, w]));
  const recordIds = new Set(library.records.map((r) => r.id));
  const cellarNeed = a.wineSources.cellar ? Math.max(0, suggestedBottles(a.guests, a.hours) - a.buyBottles) : 0;
  let cellarLeft = cellarNeed;
  const seen = new Set();
  const wines = [];
  for (const p of Array.isArray(answer.wines) ? answer.wines : []) {
    const wine = byId.get(idMap.wines[p?.id]);
    if (!wine || seen.has(wine.id)) continue;
    seen.add(wine.id);
    let bottles = Math.max(1, Math.round(Number(p.bottles) || 1));
    if (inCellar(wine)) {
      bottles = Math.min(bottles, wine.quantity, cellarLeft);
      if (bottles < 1) continue;
      cellarLeft -= bottles;
    }
    wines.push({ wineId: wine.id, bottles, why: String(p.why ?? "").slice(0, 140) });
  }
  const records = [];
  const seenRec = new Set();
  for (const p of Array.isArray(answer.records) ? answer.records : []) {
    const id = idMap.records[p?.id];
    if (!id || !recordIds.has(id) || seenRec.has(id)) continue;
    seenRec.add(id);
    records.push({ recordId: id, why: String(p.why ?? "").slice(0, 140) });
  }
  const snacks = (Array.isArray(answer.snacks) ? answer.snacks : [])
    .map((s) => ({ name: String(s?.name ?? "").slice(0, 80), why: String(s?.why ?? "").slice(0, 140) }))
    .filter((s) => s.name)
    .slice(0, 6);
  const suggestions = Array.isArray(answer.suggestions) ? answer.suggestions.slice(0, 3) : [];
  if (!wines.length && !records.length && !suggestions.length) return null;
  return { wines, records: records.length ? records : null, snacks, suggestions, note: String(answer.note ?? "").slice(0, 300) };
}

// ------------------------------------------------ suggested wines → Vinmonopolet

const SMALL_WORDS = new Set(["de", "di", "da", "del", "della", "le", "la", "les", "du", "des", "von", "van", "the", "and", "et", "og", "domaine", "chateau", "château"]);

const words = (text) =>
  foldText(text)
    .replace(/\b(1[89]|2[01])\d{2}\b/g, " ")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 3 && !SMALL_WORDS.has(w));

// The same words with their accents kept, for the search itself: Vinmonopolet's
// search tells them apart, so "chateau" would miss "Château".
const queryWords = (text) =>
  typedWords(String(text ?? "").replace(/\b(1[89]|2[01])\d{2}\b/g, " ")).filter(
    (w) => w.length >= 3 && !SMALL_WORDS.has(foldText(w))
  );

/** How much of the suggestion's words are in the product name, 0..1. */
export function matchRatio(suggestion, productName) {
  const wanted = words(suggestion);
  if (!wanted.length) return 0;
  const name = foldText(productName);
  return wanted.filter((w) => name.includes(w)).length / wanted.length;
}

export const MIN_MATCH = 0.6;

/**
 * Each suggestion is looked up in the official search (`search(term)` → products
 * with `name`, `vinmonopoletId`, `vinmonopoletUrl`). A suggestion is kept only
 * when a hit shares at least 60 % of its words, and then carries Vinmonopolet's
 * own name and link, never the model's. No price is ever added.
 */
export async function verifySuggestions(suggestions, search) {
  const found = [];
  let dropped = 0;
  for (const s of suggestions.slice(0, 3)) {
    const fullName = String(s.name ?? "").trim();
    // Vinmonopolet's search takes one word: a phrase with a space is refused. So look
    // up the three most distinctive words one at a time and judge every hit against
    // the whole name.
    const queries = [...new Set(queryWords(fullName))].sort((x, y) => y.length - x.length).slice(0, 3);
    let best = null;
    for (const q of queries) {
      let hits = [];
      try {
        hits = await search(q);
      } catch (e) {
        // Cancelled: stop checking, not "no match".
        if (e?.name === "AbortError") throw e;
        hits = [];
      }
      for (const hit of hits) {
        if (!hit.vinmonopoletId && !hit.vinmonopoletUrl) continue;
        const ratio = matchRatio(fullName, hit.name);
        if (ratio >= MIN_MATCH && (!best || ratio > best.ratio)) best = { hit, ratio };
      }
      if (best && best.ratio === 1) break;
    }
    if (best) {
      found.push({
        name: best.hit.name,
        productId: best.hit.vinmonopoletId ?? null,
        url: best.hit.vinmonopoletUrl ?? null,
        type: s.type || "",
        why: s.why || "",
      });
    } else dropped += 1;
  }
  return { found, dropped };
}

/** The message for a failed round trip (docs/analysis/Q-kveld-spec.md 5.6). */
export function aiErrorText(error, online = navigator.onLine !== false) {
  if (!online || error?.code === "network") return "Krever nett. Gratisplanen virker uten.";
  if (error?.reason === "evening_daily_limit") return "Dagens AI-forbedringer er brukt opp. Prøv i morgen.";
  if (error?.reason === "evening_monthly_limit") return "AI-forbedringene for denne måneden er brukt opp.";
  return "Fikk ikke svar. Gratisplanen står.";
}
