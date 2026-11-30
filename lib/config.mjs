// Reads environment variables into a frozen config object. Every value is optional.

export const DEFAULTS = Object.freeze({
  OPENAI_MODEL: "gpt-4.1-mini",
  OPENAI_BASE_URL: "https://api.openai.com/v1",
  OPENAI_STT_MODEL: "gpt-4o-transcribe",
  OPENAI_TTS_MODEL: "gpt-4o-mini-tts",
  OPENAI_TTS_VOICE: "alloy",
  GEMINI_MODEL: "gemini-flash-lite-latest", // provider falls through GEMINI_FALLBACK_MODELS on 4xx/5xx
  GEMINI_BASE_URL: "https://generativelanguage.googleapis.com/v1beta",
  ANTHROPIC_MODEL: "claude-haiku-4-5-20251001",
  ANTHROPIC_BASE_URL: "https://api.anthropic.com/v1",
  ELEVENLABS_BASE_URL: "https://api.elevenlabs.io/v1",
  ELEVENLABS_STT_MODEL: "scribe_v2",
  // "Anjali - Hindi Agent": natural Hindi female voice available on the account.
  ELEVENLABS_VOICE_ID_HI: "gHu9GtaHOXcSqFTK06ux",
  ELEVENLABS_VOICE_ID_BN: "gHu9GtaHOXcSqFTK06ux",
  ELEVENLABS_TTS_MODEL_HI: "eleven_multilingual_v2",
  ELEVENLABS_TTS_MODEL_BN: "eleven_v3", // multilingual_v2 has no Bengali
  PORT: 3000,
  RATE_LIMIT_PER_MIN: 60,
  DAILY_REQUEST_CAP: 1500,
  MAX_AUDIO_SECONDS: 120,
});

const clean = (value) => (typeof value === "string" ? value.trim() : "");

function positiveInt(value, fallback) {
  const parsed = Number.parseInt(clean(value), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function loadConfig(env = process.env) {
  const pick = (name) => clean(env[name]) || DEFAULTS[name];
  return Object.freeze({
    elevenlabs: Object.freeze({
      apiKey: clean(env.ELEVENLABS_API_KEY),
      baseUrl: pick("ELEVENLABS_BASE_URL").replace(/\/$/, ""),
      sttModel: pick("ELEVENLABS_STT_MODEL"),
      voices: Object.freeze({ hi: pick("ELEVENLABS_VOICE_ID_HI"), bn: pick("ELEVENLABS_VOICE_ID_BN") }),
      ttsModels: Object.freeze({ hi: pick("ELEVENLABS_TTS_MODEL_HI"), bn: pick("ELEVENLABS_TTS_MODEL_BN") }),
    }),
    openai: Object.freeze({
      apiKey: clean(env.OPENAI_API_KEY),
      baseUrl: pick("OPENAI_BASE_URL").replace(/\/$/, ""),
      model: pick("OPENAI_MODEL"),
      sttModel: pick("OPENAI_STT_MODEL"),
      ttsModel: pick("OPENAI_TTS_MODEL"),
      ttsVoice: pick("OPENAI_TTS_VOICE"),
    }),
    gemini: Object.freeze({
      apiKey: clean(env.GEMINI_API_KEY),
      baseUrl: pick("GEMINI_BASE_URL").replace(/\/$/, ""),
      model: pick("GEMINI_MODEL"),
    }),
    anthropic: Object.freeze({
      apiKey: clean(env.ANTHROPIC_API_KEY),
      baseUrl: pick("ANTHROPIC_BASE_URL").replace(/\/$/, ""),
      model: pick("ANTHROPIC_MODEL"),
    }),
    port: positiveInt(env.PORT, DEFAULTS.PORT),
    rateLimitPerMin: positiveInt(env.RATE_LIMIT_PER_MIN, DEFAULTS.RATE_LIMIT_PER_MIN),
    dailyRequestCap: positiveInt(env.DAILY_REQUEST_CAP, DEFAULTS.DAILY_REQUEST_CAP),
    maxAudioSeconds: positiveInt(env.MAX_AUDIO_SECONDS, DEFAULTS.MAX_AUDIO_SECONDS),
  });
}
