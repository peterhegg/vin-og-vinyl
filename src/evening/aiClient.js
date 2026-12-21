// The network side of "Forbedre med AI": the Worker and Vinmonopolet's official search.

import { proxyJson, proxyPost } from "../shared/proxyClient.js";
import { mapProduct } from "../wine/useVinmonopolet.js";
import { searchPhrase } from "../wine/vinmonopoletSearch.js";
import { applyAiResponse, buildAiRequest, verifySuggestions } from "./aiRequest.js";
import { resolveAnswers } from "./plan.js";

/** The official search through the Worker, as products the app understands (a phrase: see searchPhrase). */
export function searchVinmonopolet(term, signal) {
  return searchPhrase(term, async (q) => {
    const data = await proxyJson("search", { q }, signal);
    const list = Array.isArray(data) ? data : Array.isArray(data?.products) ? data.products : [];
    return list.map(mapProduct).filter(Boolean);
  });
}

/** One AI round trip: request → Worker → checked picks. Throws the proxy's errors. */
export async function improveWithAi({ answers, library, plan, edits, year, signal }) {
  const { request, idMap } = buildAiRequest(answers, library, plan, edits, { year });
  const { plan: answer } = await proxyPost("evening/plan", request, signal);
  const picks = applyAiResponse(answer, idMap, library, answers);
  if (!picks) return null;
  const wantsNew = resolveAnswers(answers).wineSources.newAtVinmonopolet;
  const { found, dropped } = wantsNew
    ? await verifySuggestions(picks.suggestions, (term) => searchVinmonopolet(term, signal))
    : { found: [], dropped: 0 };
  // Closed while the suggestions were being checked: the plan stays as it was.
  signal?.throwIfAborted();
  return { ...picks, suggestions: found, dropped };
}

