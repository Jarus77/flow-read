// Input validation for every API route. Throws ApiError with a user-friendly message.
import { ApiError } from "./errors.mjs";

export const MAX_TEXT_CHARS = 4000;
export const MAX_REPLY_CHARS = 300;
export const MAX_AUDIO_BYTES = 3 * 1024 * 1024;
export const TARGET_LANGUAGES = Object.freeze(["hi", "bn"]);
const AUDIO_MIME = /^(audio|video)\/[a-z0-9.+-]+$/;
const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;

function requireObject(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new ApiError("INVALID_BODY", "Send a JSON object in the request body.");
  }
  return body;
}

function requireText(value, field, max) {
  if (typeof value !== "string" || !value.trim()) {
    throw new ApiError("INVALID_TEXT", `Please provide some ${field}.`);
  }
  const text = value.trim();
  if (text.length > max) {
    throw new ApiError("TEXT_TOO_LONG", `That ${field} is too long (max ${max} characters).`);
  }
  return text;
}

export function validateTranslate(body) {
  const { text } = requireObject(body);
  return { text: requireText(text, "text", MAX_TEXT_CHARS) };
}

export function validateReply(body) {
  const { text, target_language: target } = requireObject(body);
  const clean = requireText(text, "reply text", MAX_REPLY_CHARS);
  const lang = typeof target === "string" ? target.trim().toLowerCase() : "hi";
  if (!TARGET_LANGUAGES.includes(lang)) {
    throw new ApiError("INVALID_LANGUAGE", "target_language must be \"hi\" or \"bn\".");
  }
  return { text: clean, targetLanguage: lang };
}

export function validateTranscribe(body) {
  const { audio_base64: raw, mime } = requireObject(body);
  if (typeof raw !== "string" || !raw.trim()) {
    throw new ApiError("INVALID_AUDIO", "Please attach an audio clip.");
  }
  const data = raw.includes(",") && raw.startsWith("data:") ? raw.slice(raw.indexOf(",") + 1) : raw;
  const compact = data.replace(/\s+/g, "");
  if (compact.length > Math.ceil(MAX_AUDIO_BYTES / 3) * 4 + 4) {
    throw new ApiError("AUDIO_TOO_LARGE", "That audio file is over 3 MB. Please trim it or send a shorter voice note.", 413);
  }
  if (!BASE64.test(compact)) {
    throw new ApiError("INVALID_AUDIO", "The audio data is not valid base64.");
  }
  const buffer = Buffer.from(compact, "base64");
  if (buffer.length === 0) throw new ApiError("INVALID_AUDIO", "That audio clip is empty.");
  if (buffer.length > MAX_AUDIO_BYTES) {
    throw new ApiError("AUDIO_TOO_LARGE", "That audio file is over 3 MB. Please trim it or send a shorter voice note.", 413);
  }
  const type = typeof mime === "string" ? mime.split(";")[0].trim().toLowerCase() : "";
  if (type && !AUDIO_MIME.test(type)) {
    throw new ApiError("INVALID_MIME", "That file does not look like audio.");
  }
  return { buffer, mime: type || "audio/mpeg" };
}
