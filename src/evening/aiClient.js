// The network side of "Forbedre med AI": the Worker and Vinmonopolet's official search.

import { proxyJson, proxyPost } from "../shared/proxyClient.js";
import { foldText } from "../shared/localMatch.js";
import { mapProduct } from "../wine/useVinmonopolet.js";
import { applyAiResponse, buildAiRequest, verifySuggestions } from "./aiRequest.js";
import { resolveAnswers } from "./plan.js";

/**
 * The official search through the Worker, as products the app understands.
 * Vinmonopolet's search refuses a phrase with a space (422), so a phrase is sent as
 * its longest word and the hits are then narrowed to those holding every word.
 */
export async function searchVinmonopolet(term, signal) {
  const words = foldText(term).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const query = words.length > 1 ? [...words].sort((a, b) => b.length - a.length)[0] : term.trim();
  const data = await proxyJson("search", { q: query }, signal);
  const list = Array.isArray(data) ? data : Array.isArray(data?.products) ? data.products : [];
  const products = list.map(mapProduct).filter(Boolean);
  return words.length > 1 ? products.filter((p) => words.every((w) => foldText(p.name).includes(w))) : products;
}

/** One AI round trip: request → Worker → checked picks. Throws the proxy's errors. */
export async function improveWithAi({ answers, library, plan, edits, year, signal }) {
  const { request, idMap } = buildAiRequest(answers, library, plan, edits, { year });
  const { plan: answer } = await proxyPost("evening/plan", request, signal);
  const picks = applyAiResponse(answer, idMap, library, answers);
  if (!picks) return null;
  const wantsNew = resolveAnswers(answers).wineSources.newAtVinmonopolet;
  const { found, dropped } = wantsNew ? await verifySuggestions(picks.suggestions, searchVinmonopolet) : { found: [], dropped: 0 };
  return { ...picks, suggestions: found, dropped };
}

