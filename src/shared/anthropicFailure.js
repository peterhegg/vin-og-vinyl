// What a failed Claude call becomes for the client. Never forwards what the API
// said verbatim: the message can carry details we have not inspected.

import Anthropic from "@anthropic-ai/sdk";

/** `{ status, body: { error } }`; `prefix` names the feature ("vision", "evening"). */
export function failure(e, prefix) {
  console.log(
    JSON.stringify({ upstreamFailure: "anthropic", status: e?.status ?? null, message: String(e?.message).slice(0, 200) })
  );
  const answer = (status, error) => ({ status, body: { error } });
  if (e instanceof Anthropic.APIConnectionTimeoutError) return answer(502, "upstream_timeout");
  if (/credit balance/i.test(e?.message)) return answer(502, `${prefix}_no_credit`);
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
    return answer(502, `${prefix}_auth`);
  }
  if (e instanceof Anthropic.RateLimitError) return answer(429, "upstream_rate_limited");
  return answer(502, "upstream_error");
}
