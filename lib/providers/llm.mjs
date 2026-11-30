// Shared helpers for LLM translation providers (OpenAI, Gemini, Anthropic).
import { ProviderError } from "../errors.mjs";
import { normaliseLanguage } from "../lang.mjs";
import { TO_ENGLISH_SYSTEM, toEnglishUser, fromEnglishSystem } from "../prompts.mjs";

export const TIMEOUT_MS = 30_000;

export function parseJsonLoose(provider, text) {
  const raw = typeof text === "string" ? text.trim() : "";
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  try {
    return JSON.parse(start >= 0 && end > start ? raw.slice(start, end + 1) : raw);
  } catch {
    throw new ProviderError(provider, "The translation service returned an unreadable answer.");
  }
}

// Build toEnglish/fromEnglish on top of a provider-specific `complete(system, user) -> string`.
export function translationOps(provider, complete) {
  async function toEnglish({ text, hint }) {
    const parsed = parseJsonLoose(provider, await complete(TO_ENGLISH_SYSTEM, toEnglishUser(text, hint)));
    const english = typeof parsed.english === "string" ? parsed.english.trim() : "";
    if (!english) throw new ProviderError(provider, "The translation came back empty.");
    const detected = typeof parsed.detected_language === "string" ? parsed.detected_language.trim().toLowerCase() : "";
    return { english, detected_language: detected === "mixed" ? "mixed" : normaliseLanguage(detected) };
  }

  async function fromEnglish({ text, target }) {
    const parsed = parseJsonLoose(provider, await complete(fromEnglishSystem(target), text));
    const translated = typeof parsed.translated === "string" ? parsed.translated.trim() : "";
    if (!translated) throw new ProviderError(provider, "The translation came back empty.");
    return { translated };
  }

  return { toEnglish, fromEnglish };
}

export async function postJson(provider, fetchImpl, url, headers, body) {
  try {
    return await fetchImpl(url, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new ProviderError(provider, `Could not reach ${provider}.`);
  }
}
