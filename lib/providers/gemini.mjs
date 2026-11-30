// Google Gemini (REST generateContent): translation + fallback speech-to-text.
import { providerFailure } from "../errors.mjs";
import { normaliseLanguage } from "../lang.mjs";
import { parseJsonLoose, postJson, translationOps } from "./llm.mjs";

const STT_PROMPT = `Transcribe this audio clip verbatim in the language and script it was spoken in (Hindi in Devanagari, Bengali in Bengali script, English words in Latin script). Do not translate. If there is no clear speech, return an empty string.
Respond with JSON only: {"text": "<verbatim transcript>", "language": "<ISO 639-1 code such as hi, bn, en>"}`;

// Free-tier Gemini models get "high demand" 503s often, so fall through a list of models.
export const GEMINI_FALLBACK_MODELS = Object.freeze(["gemini-flash-lite-latest", "gemini-3-flash-preview", "gemini-flash-latest"]);
const RETRYABLE = new Set([400, 404, 429, 500, 503]);

export function createGemini({ apiKey, baseUrl, model }, fetchImpl = fetch) {
  const configured = Boolean(apiKey);
  const headers = { "x-goog-api-key": apiKey };
  // Try each model with thinking off; if a model rejects that, retry it without thinkingConfig.
  const models = [...new Set([model, ...GEMINI_FALLBACK_MODELS])];
  const variants = models.flatMap((name) => [{ model: name, thinking: true }, { model: name, thinking: false }]);
  let preferred = 0; // index of the variant that last worked

  async function generate(parts, system) {
    let lastResponse;
    for (let i = preferred; i < variants.length; i += 1) {
      const variant = variants[i];
      const response = await postJson("gemini", fetchImpl, `${baseUrl}/models/${encodeURIComponent(variant.model)}:generateContent`, headers, {
        ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
        contents: [{ role: "user", parts }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
          ...(variant.thinking ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
        },
      });
      if (response.ok) {
        preferred = i;
        const data = await response.json();
        return (data?.candidates?.[0]?.content?.parts || []).map((part) => part.text || "").join("");
      }
      lastResponse = response;
      if (!RETRYABLE.has(response.status)) break;
      // An overloaded model won't accept the no-thinking variant either; jump to the next model.
      if (variant.thinking && response.status !== 400) i += 1;
    }
    throw await providerFailure("gemini", lastResponse);
  }

  const complete = (system, user) => generate([{ text: user }], system);

  async function transcribe({ buffer, mime }) {
    const text = await generate([{ inline_data: { mime_type: mime, data: buffer.toString("base64") } }, { text: STT_PROMPT }]);
    const parsed = parseJsonLoose("gemini", text);
    return { text: typeof parsed.text === "string" ? parsed.text.trim() : "", language: normaliseLanguage(parsed.language) };
  }

  return Object.freeze({ name: "gemini", configured, ...translationOps("gemini", complete), transcribe });
}
