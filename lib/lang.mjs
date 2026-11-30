// Language code + audio mime helpers.

const ISO3_TO_1 = Object.freeze({
  hin: "hi", ben: "bn", eng: "en", urd: "ur", mar: "mr", tam: "ta", tel: "te",
  guj: "gu", pan: "pa", kan: "kn", mal: "ml", ori: "or", asm: "as", nep: "ne", bho: "hi", mai: "hi",
});
const NAME_TO_1 = Object.freeze({ hindi: "hi", bengali: "bn", bangla: "bn", english: "en", urdu: "ur" });

export function normaliseLanguage(code) {
  if (typeof code !== "string" || !code.trim()) return "unknown";
  const value = code.trim().toLowerCase().split(/[-_]/)[0];
  if (value.length === 2) return value;
  return ISO3_TO_1[value] || NAME_TO_1[value] || value;
}

const EXTENSIONS = Object.freeze({
  "audio/mpeg": "mp3", "audio/mp3": "mp3", "audio/wav": "wav", "audio/x-wav": "wav", "audio/wave": "wav",
  "audio/webm": "webm", "video/webm": "webm", "audio/ogg": "ogg", "audio/opus": "ogg",
  "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/m4a": "m4a", "audio/aac": "aac", "video/mp4": "mp4",
  "audio/flac": "flac", "audio/x-flac": "flac",
});

export function extensionFor(mime) {
  return EXTENSIONS[mime] || "mp3";
}
