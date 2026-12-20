// What a failed Claude call becomes for the client. Never forwards what the API
// said verbatim: the message can carry details we have not inspected.

import Anthropic from "@anthropic-ai/sdk";

/**
 * `{ status, body: { error }, refund }`; `prefix` names the feature ("vision", "evening").
 * `refund` is true when the API turned the call down before it generated anything (a bad
 * key, an empty account, a rate limit, a connection that never opened): it cost nothing,
 * so it must not use up one of the capped calls. A timeout may well have been paid for.
 */
export function failure(e, prefix) {
  console.log(
    JSON.stringify({ upstreamFailure: "anthropic", status: e?.status ?? null, message: String(e?.message).slice(0, 200) })
  );
  const answer = (status, error, refund = false) => ({ status, body: { error }, refund });
  if (e instanceof Anthropic.APIConnectionTimeoutError) return answer(502, "upstream_timeout");
  if (/credit balance/i.test(e?.message)) return answer(502, `${prefix}_no_credit`, true);
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
    return answer(502, `${prefix}_auth`, true);
  }
  if (e instanceof Anthropic.RateLimitError) return answer(429, "upstream_rate_limited", true);
  const rejected = Number.isInteger(e?.status) && e.status >= 400 && e.status < 500;
  return answer(502, "upstream_error", rejected || e instanceof Anthropic.APIConnectionError);
}
