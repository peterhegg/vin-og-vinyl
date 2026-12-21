// Reading a request body with a ceiling. A Content-Length header is advisory and a
// chunked upload has none, so the ceiling is enforced on the bytes as they arrive:
// a body past it is abandoned, never held whole in the Worker's memory.

/** The body as text, or null when it is larger than `maxBytes` or unreadable. */
export async function readTextLimited(request, maxBytes) {
  const declared = parseInt(request.headers.get("Content-Length") || "", 10);
  if (Number.isFinite(declared) && declared > maxBytes) return null;
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks = [];
  let seen = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      seen += value.byteLength;
      if (seen > maxBytes) {
        await reader.cancel().catch(() => {});
        return null;
      }
      chunks.push(value);
    }
  } catch {
    return null;
  }
  const all = new Uint8Array(seen);
  let at = 0;
  for (const chunk of chunks) {
    all.set(chunk, at);
    at += chunk.byteLength;
  }
  return new TextDecoder().decode(all);
}

/**
 * The first `maxBytes` of a body as text; the rest is never read. For an upstream
 * page where only the start matters: it is cut, not refused.
 */
export async function readTextCapped(message, maxBytes) {
  if (!message.body) return "";
  const reader = message.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let seen = 0;
  try {
    while (seen < maxBytes) {
      const { done, value } = await reader.read();
      if (done) return text + decoder.decode();
      const part = value.subarray(0, maxBytes - seen);
      seen += part.byteLength;
      text += decoder.decode(part, { stream: true });
    }
    await reader.cancel().catch(() => {});
    return text + decoder.decode();
  } catch {
    return text;
  }
}
