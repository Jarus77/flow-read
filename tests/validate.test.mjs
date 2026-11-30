import { test } from "node:test";
import assert from "node:assert/strict";
import { validateReply, validateTranscribe, validateTranslate, MAX_AUDIO_BYTES } from "../lib/validate.mjs";
import { createRateLimiter } from "../lib/ratelimit.mjs";
import { normaliseLanguage } from "../lib/lang.mjs";
import { loadConfig } from "../lib/config.mjs";

const codeOf = (fn) => { try { fn(); return null; } catch (error) { return error.code; } };

test("translate requires non-empty text within limit", () => {
  assert.deepEqual(validateTranslate({ text: "  kal aana  " }), { text: "kal aana" });
  assert.equal(codeOf(() => validateTranslate({})), "INVALID_TEXT");
  assert.equal(codeOf(() => validateTranslate({ text: "   " })), "INVALID_TEXT");
  assert.equal(codeOf(() => validateTranslate({ text: 42 })), "INVALID_TEXT");
  assert.equal(codeOf(() => validateTranslate({ text: "a".repeat(4001) })), "TEXT_TOO_LONG");
  assert.equal(codeOf(() => validateTranslate(null)), "INVALID_BODY");
  assert.equal(codeOf(() => validateTranslate([1])), "INVALID_BODY");
});

test("reply validates target language and defaults to hi", () => {
  assert.deepEqual(validateReply({ text: "Which floor?" }), { text: "Which floor?", targetLanguage: "hi" });
  assert.equal(validateReply({ text: "ok", target_language: "BN" }).targetLanguage, "bn");
  assert.equal(codeOf(() => validateReply({ text: "ok", target_language: "fr" })), "INVALID_LANGUAGE");
  assert.equal(codeOf(() => validateReply({ text: "x".repeat(301) })), "TEXT_TOO_LONG");
});

test("transcribe decodes base64, strips data URLs, checks mime and size", () => {
  const b64 = Buffer.from("fake-audio").toString("base64");
  const ok = validateTranscribe({ audio_base64: `data:audio/webm;base64,${b64}`, mime: "audio/webm;codecs=opus" });
  assert.equal(ok.mime, "audio/webm");
  assert.equal(ok.buffer.toString(), "fake-audio");
  assert.equal(validateTranscribe({ audio_base64: b64 }).mime, "audio/mpeg");
  assert.equal(codeOf(() => validateTranscribe({ audio_base64: "" })), "INVALID_AUDIO");
  assert.equal(codeOf(() => validateTranscribe({ audio_base64: "not base64!!" })), "INVALID_AUDIO");
  assert.equal(codeOf(() => validateTranscribe({ audio_base64: b64, mime: "text/html" })), "INVALID_MIME");
  const big = Buffer.alloc(MAX_AUDIO_BYTES + 10).toString("base64");
  assert.equal(codeOf(() => validateTranscribe({ audio_base64: big })), "AUDIO_TOO_LARGE");
});

test("rate limiter enforces per-IP window and daily cap", () => {
  let now = Date.parse("2026-11-30T10:00:00Z");
  const check = createRateLimiter({ perMinute: 2, dailyCap: 3, now: () => now });
  check("a");
  check("a");
  assert.equal(codeOf(() => check("a")), "RATE_LIMITED");
  check("b");
  assert.equal(codeOf(() => check("c")), "DAILY_CAP");
  now += 24 * 3600_000;
  check("c");
});

test("language codes normalise from ISO 639-3 and names", () => {
  assert.equal(normaliseLanguage("hin"), "hi");
  assert.equal(normaliseLanguage("ben"), "bn");
  assert.equal(normaliseLanguage("Bengali"), "bn");
  assert.equal(normaliseLanguage("en-US"), "en");
  assert.equal(normaliseLanguage(undefined), "unknown");
});

test("config boots with no env at all", () => {
  const config = loadConfig({});
  assert.equal(config.port, 3000);
  assert.equal(config.openai.apiKey, "");
  assert.equal(config.gemini.model, "gemini-flash-lite-latest");
  assert.equal(config.anthropic.model, "claude-haiku-4-5-20251001");
  assert.equal(loadConfig({ RATE_LIMIT_PER_MIN: "nope" }).rateLimitPerMin, 60);
});
