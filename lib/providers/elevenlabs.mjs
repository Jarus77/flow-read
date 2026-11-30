// ElevenLabs: Scribe speech-to-text and multilingual text-to-speech.
import { ProviderError, providerFailure } from "../errors.mjs";
import { extensionFor, normaliseLanguage } from "../lang.mjs";

const TIMEOUT_MS = 30_000;

export function createElevenLabs({ apiKey, baseUrl, sttModel, voices, ttsModels }, fetchImpl = fetch) {
  const configured = Boolean(apiKey);

  async function transcribe({ buffer, mime }) {
    const form = new FormData();
    form.append("model_id", sttModel);
    form.append("tag_audio_events", "false");
    form.append("file", new Blob([buffer], { type: mime }), `audio.${extensionFor(mime)}`);
    let response;
    try {
      response = await fetchImpl(`${baseUrl}/speech-to-text`, {
        method: "POST",
        headers: { "xi-api-key": apiKey },
        body: form,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new ProviderError("elevenlabs", "Could not reach ElevenLabs.");
    }
    if (!response.ok) throw await providerFailure("elevenlabs", response);
    const data = await response.json();
    return { text: typeof data?.text === "string" ? data.text.trim() : "", language: normaliseLanguage(data?.language_code) };
  }

  async function speak({ text, language }) {
    const lang = language === "bn" ? "bn" : "hi";
    let response;
    try {
      response = await fetchImpl(`${baseUrl}/text-to-speech/${encodeURIComponent(voices[lang])}?output_format=mp3_44100_128`, {
        method: "POST",
        headers: { "xi-api-key": apiKey, "content-type": "application/json", accept: "audio/mpeg" },
        body: JSON.stringify({ text, model_id: ttsModels[lang] }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new ProviderError("elevenlabs", "Could not reach ElevenLabs.");
    }
    if (!response.ok) throw await providerFailure("elevenlabs", response);
    return { audio: Buffer.from(await response.arrayBuffer()), mime: "audio/mpeg" };
  }

  return Object.freeze({ name: "elevenlabs", configured, transcribe, speak });
}
