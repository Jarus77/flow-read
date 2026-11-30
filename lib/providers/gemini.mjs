// Google Gemini (REST generateContent): translation + fallback speech-to-text.
import { providerFailure } from "../errors.mjs";
import { normaliseLanguage } from "../lang.mjs";
import { parseJsonLoose, postJson, translationOps } from "./llm.mjs";

const STT_PROMPT = `Transcribe this audio clip verbatim in the language and script it was spoken in (Hindi in Devanagari, Bengali in Bengali script, English words in Latin script). Do not translate. If there is no clear speech, return an empty string.
Respond with JSON only: {"text": "<verbatim transcript>", "language": "<ISO 639-1 code such as hi, bn, en>"}`;

export const GEMINI_FALLBACK_MODEL = "gemini-2.5-flash";
const RETRYABLE = new Set([400, 404]);

export function createGemini({ apiKey, baseUrl, model }, fetchImpl = fetch) {
  const configured = Boolean(apiKey);
  const headers = { "x-goog-api-key": apiKey };
  // Try the configured model with thinking off; if rejected, drop thinkingConfig, then try the fallback model.
  const variants = [
    { model, thinking: true }, { model, thinking: false },
    ...(model === GEMINI_FALLBACK_MODEL ? [] : [{ model: GEMINI_FALLBACK_MODEL, thinking: true }, { model: GEMINI_FALLBACK_MODEL, thinking: false }]),
  ];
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
