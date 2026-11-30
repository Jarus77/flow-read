// Business logic: health, translate, transcribe (+translate), reply (translate + speak).
import { createElevenLabs } from "./providers/elevenlabs.mjs";
import { createOpenAI } from "./providers/openai.mjs";
import { createGemini } from "./providers/gemini.mjs";
import { createAnthropic } from "./providers/anthropic.mjs";
import { createChain } from "./chain.mjs";

const SILENCE = /^[\s.,!?…\-–—()[\]"']*$/;

export function createService(config, { fetchImpl = fetch, log = console.warn } = {}) {
  const eleven = createElevenLabs(config.elevenlabs, fetchImpl);
  const openai = createOpenAI(config.openai, fetchImpl);
  const gemini = createGemini(config.gemini, fetchImpl);
  const anthropic = createAnthropic(config.anthropic, fetchImpl);
  const stt = createChain([eleven, openai, gemini], { log });
  const translator = createChain([openai, gemini, anthropic], { log });
  const tts = createChain([eleven, openai], { log });

  function health() {
    return {
      stt: stt.active(),
      translate: translator.active(),
      tts: tts.active(),
      // Providers with a key set that recently failed auth/billing (names only).
      unavailable: { stt: stt.benched(), translate: translator.benched(), tts: tts.benched() },
      limits: { max_audio_mb: 3, max_audio_seconds: config.maxAudioSeconds },
    };
  }

  function translate({ text, hint }) {
    return translator.run((provider) => provider.toEnglish({ text, hint }));
  }

  async function transcribe({ buffer, mime }) {
    const heard = await stt.run((provider) => provider.transcribe({ buffer, mime }));
    const original = SILENCE.test(heard.text) ? "" : heard.text;
    if (!original) return { original: "", language: heard.language, english: "" };
    if (heard.language === "en") return { original, language: "en", english: original };
    try {
      const result = await translate({ text: original, hint: heard.language });
      const language = heard.language !== "unknown" ? heard.language : result.detected_language;
      return { original, language, english: result.english };
    } catch (error) {
      // Speech was heard but translation failed: still show the original words.
      return { original, language: heard.language, english: "", warning: `Translation unavailable: ${error.message}` };
    }
  }

  async function reply({ text, targetLanguage }) {
    let translated = "";
    let warning;
    try {
      ({ translated } = await translator.run((p) => p.fromEnglish({ text, target: targetLanguage })));
    } catch (error) {
      warning = `Translation unavailable (${error.message}); speaking the English text instead.`;
    }
    const speech = await tts.run((p) => p.speak({ text: translated || text, language: targetLanguage }));
    return {
      translated: translated || text,
      audio_base64: speech.audio.toString("base64"),
      mime: speech.mime,
      ...(warning ? { warning } : {}),
    };
  }

  return Object.freeze({ health, translate, transcribe, reply });
}
