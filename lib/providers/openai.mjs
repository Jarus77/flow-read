// OpenAI (or any OpenAI-compatible endpoint): translation, fallback STT and fallback TTS.
import { ProviderError, providerFailure } from "../errors.mjs";
import { extensionFor, normaliseLanguage } from "../lang.mjs";
import { postJson, TIMEOUT_MS, translationOps } from "./llm.mjs";

export function createOpenAI({ apiKey, baseUrl, model, sttModel, ttsModel, ttsVoice }, fetchImpl = fetch) {
  const configured = Boolean(apiKey);
  const auth = { authorization: `Bearer ${apiKey}` };

  async function complete(system, user) {
    const response = await postJson("openai", fetchImpl, `${baseUrl}/chat/completions`, auth, {
      model,
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [{ role: "system", content: system }, { role: "user", content: user }],
    });
    if (!response.ok) throw await providerFailure("openai", response);
    const data = await response.json();
    return data?.choices?.[0]?.message?.content || "";
  }

  async function transcribe({ buffer, mime }) {
    const form = new FormData();
    form.append("model", sttModel);
    form.append("response_format", "json");
    form.append("file", new Blob([buffer], { type: mime }), `audio.${extensionFor(mime)}`);
    let response;
    try {
      response = await fetchImpl(`${baseUrl}/audio/transcriptions`, {
        method: "POST", headers: auth, body: form, signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new ProviderError("openai", "Could not reach openai.");
    }
    if (!response.ok) throw await providerFailure("openai", response);
    const data = await response.json();
    return { text: typeof data?.text === "string" ? data.text.trim() : "", language: normaliseLanguage(data?.language) };
  }

  async function speak({ text }) {
    const response = await postJson("openai", fetchImpl, `${baseUrl}/audio/speech`, auth, {
      model: ttsModel, voice: ttsVoice, input: text, response_format: "mp3",
    });
    if (!response.ok) throw await providerFailure("openai", response);
    return { audio: Buffer.from(await response.arrayBuffer()), mime: "audio/mpeg" };
  }

  return Object.freeze({ name: "openai", configured, ...translationOps("openai", complete), transcribe, speak });
}
