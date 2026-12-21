// Phrase search against Vinmonopolet's official search. Pure: no React, no network of its own.

import { foldText } from "../shared/localMatch.js";

/**
 * Vinmonopolet's search refuses a phrase with a space (422) and returns at most 25 hits
 * for one word. A phrase is therefore searched one word at a time, longest first (at
 * most three calls), and the hits are narrowed to those that hold every word.
 */
export function searchPlan(term) {
  const words = foldText(term).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (words.length < 2) return { queries: [String(term ?? "").trim()], words: [] };
  const queries = [...new Set([...typedWords(term)].sort((a, b) => b.length - a.length))].slice(0, 3);
  return { queries, words };
}

/**
 * The words as typed, only lower-cased. Vinmonopolet's search tells accents apart
 * ("chateau" misses "Château"), so the queries keep them; only the matching on
 * this side folds them away.
 */
export function typedWords(text) {
  return String(text ?? "").normalize("NFC").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}

/** The hits that hold every word of the phrase; no words passes everything. */
export function narrowHits(products, words) {
  return words.length ? products.filter((p) => words.every((w) => foldText(p.name).includes(w))) : products;
}

/** Runs the plan: `fetchProducts(query)` → mapped products. Stops at the first word that gives hits. */
export async function searchPhrase(term, fetchProducts) {
  const { queries, words } = searchPlan(term);
  let hits = [];
  for (const query of queries) {
    hits = narrowHits(await fetchProducts(query), words);
    if (hits.length) break;
  }
  return hits;
}

