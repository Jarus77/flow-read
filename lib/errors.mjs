// Typed errors that map cleanly onto the { ok:false, error, code } envelope.

export class ApiError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
  }
}

export const keyNotSet = () =>
  new ApiError("KEY_NOT_SET", "key not set", 503);

export class ProviderError extends Error {
  constructor(provider, message, { status = 502, code = "PROVIDER_ERROR" } = {}) {
    super(message);
    this.name = "ProviderError";
    this.provider = provider;
    this.status = status;
    this.code = code;
  }
}

const LABELS = Object.freeze({ openai: "OpenAI", elevenlabs: "ElevenLabs", gemini: "Gemini", anthropic: "Anthropic" });

// Turn a non-2xx provider response into a ProviderError with a friendly message.
export async function providerFailure(provider, response) {
  let detail = "";
  let raw = "";
  try {
    const text = await response.text();
    raw = text.slice(0, 2000);
    const parsed = JSON.parse(text);
    detail = parsed?.error?.code || parsed?.error?.type || parsed?.error?.status || parsed?.detail?.code || parsed?.detail?.status || "";
  } catch {
    detail = "";
  }
  const label = LABELS[provider] || provider;
  if (/billing|credits|insufficient_quota|quota_exceeded/i.test(`${detail} ${raw}`) && !/RESOURCE_EXHAUSTED|rate limit|per minute/i.test(raw)) {
    return new ProviderError(provider, `${label} account is out of credits or billing is inactive.`, { code: "PROVIDER_BILLING" });
  }
  // Plain 429s (free-tier per-minute limits) are transient: don't bench the provider for them.
  if (response.status === 429) return new ProviderError(provider, `${label} is busy right now. Please try again in a moment.`, { code: "PROVIDER_RATE_LIMIT" });
  if (response.status === 401 || response.status === 403 || /API_KEY_INVALID|invalid[ _-]?(x-)?api[ _-]?key/i.test(raw)) return new ProviderError(provider, `${label} rejected the API key.`, { code: "PROVIDER_AUTH" });
  return new ProviderError(provider, `${label} request failed (${response.status}${detail ? `: ${detail}` : ""}).`);
}

export function toErrorBody(error) {
  if (error instanceof ApiError) return { status: error.status, body: { ok: false, data: null, error: error.message, code: error.code } };
  if (error instanceof ProviderError) return { status: error.status, body: { ok: false, data: null, error: error.message, code: error.code } };
  return { status: 500, body: { ok: false, data: null, error: "Something went wrong. Please try again.", code: "INTERNAL_ERROR" } };
}
