import { test } from "node:test";
import assert from "node:assert/strict";
import { loadConfig } from "../lib/config.mjs";
import { createService } from "../lib/service.mjs";
import { createChain } from "../lib/chain.mjs";
import { jsonResponse, mockFetch } from "./helpers.mjs";

const quiet = { log: () => {} };
const AUDIO = { buffer: Buffer.from("x"), mime: "audio/webm" };
const openaiChat = (content) => jsonResponse({ choices: [{ message: { content: JSON.stringify(content) } }] });
const geminiText = (content) => jsonResponse({ candidates: [{ content: { parts: [{ text: JSON.stringify(content) }] } }] });
const billing = () => jsonResponse({ error: { code: "billing_not_active", type: "billing_not_active" } }, 429);

test("no keys: every operation fails with KEY_NOT_SET and health is all null", async () => {
  const { impl, calls } = mockFetch([]);
  const service = createService(loadConfig({}), { fetchImpl: impl, ...quiet });
  const health = service.health();
  assert.deepEqual([health.stt, health.translate, health.tts], [null, null, null]);
  await assert.rejects(service.translate({ text: "hi" }), { code: "KEY_NOT_SET" });
  await assert.rejects(service.transcribe(AUDIO), { code: "KEY_NOT_SET" });
  await assert.rejects(service.reply({ text: "ok", targetLanguage: "hi" }), { code: "KEY_NOT_SET" });
  assert.equal(calls.length, 0);
});

test("translation falls back OpenAI -> Gemini and benches the billing-dead provider", async () => {
  const { impl, calls } = mockFetch([
    ["api.openai.com", billing],
    ["generativelanguage.googleapis.com", () => geminiText({ english: "Come to the site at 9 tomorrow.", detected_language: "mixed" })],
  ]);
  const service = createService(loadConfig({ OPENAI_API_KEY: "o", GEMINI_API_KEY: "g" }), { fetchImpl: impl, ...quiet });
  assert.equal(service.health().translate, "openai");
  const result = await service.translate({ text: "kal 9 baje site pe aa jana" });
  assert.deepEqual(result, { english: "Come to the site at 9 tomorrow.", detected_language: "mixed" });
  assert.equal(service.health().translate, "gemini");
  assert.deepEqual(service.health().unavailable.translate, ["openai"]);
  await service.translate({ text: "again" });
  assert.equal(calls.filter((c) => c.url.includes("openai")).length, 1, "benched provider is skipped");
  const geminiBody = JSON.parse(calls.find((c) => c.url.includes("googleapis")).init.body);
  assert.equal(geminiBody.generationConfig.thinkingConfig.thinkingBudget, 0);
  assert.equal(geminiBody.generationConfig.responseMimeType, "application/json");
});

test("gemini retries without thinkingConfig, then skips overloaded models", async () => {
  const seen = [];
  const { impl } = mockFetch([["googleapis", (url, init) => {
    const body = JSON.parse(init.body);
    seen.push(`${url.match(/models\/([^:]+):/)[1]}:${Boolean(body.generationConfig.thinkingConfig)}`);
    if (seen.length < 3) return jsonResponse({ error: { code: 400, status: "INVALID_ARGUMENT" } }, 400);
    if (seen.length === 3) return jsonResponse({ error: { code: 503, status: "UNAVAILABLE" } }, 503);
    return geminiText({ english: "ok", detected_language: "hi" });
  }]]);
  const service = createService(loadConfig({ GEMINI_API_KEY: "g" }), { fetchImpl: impl, ...quiet });
  await service.translate({ text: "theek hai" });
  assert.deepEqual(seen, ["gemini-flash-lite-latest:true", "gemini-flash-lite-latest:false", "gemini-3-flash-preview:true", "gemini-flash-latest:true"]);
});

test("anthropic is used when it is the only translation key", async () => {
  const { impl, calls } = mockFetch([["api.anthropic.com", () => jsonResponse({ content: [{ type: "text", text: '{"english":"Third floor, left after the temple.","detected_language":"hi"}' }] })]]);
  const service = createService(loadConfig({ ANTHROPIC_API_KEY: "a" }), { fetchImpl: impl, ...quiet });
  assert.equal(service.health().translate, "anthropic");
  const result = await service.translate({ text: "teesri manzil, mandir ke baad left" });
  assert.equal(result.english, "Third floor, left after the temple.");
  assert.equal(calls[0].init.headers["anthropic-version"], "2023-06-01");
});

test("transcribe: ElevenLabs STT then translation; ISO-639-3 language mapped", async () => {
  const { impl, calls } = mockFetch([
    ["elevenlabs.io/v1/speech-to-text", () => jsonResponse({ text: "भैया तीसरी मंजिल", language_code: "hin" })],
    ["api.openai.com", () => openaiChat({ english: "Brother, third floor.", detected_language: "hi" })],
  ]);
  const service = createService(loadConfig({ ELEVENLABS_API_KEY: "e", OPENAI_API_KEY: "o" }), { fetchImpl: impl, ...quiet });
  const result = await service.transcribe(AUDIO);
  assert.deepEqual(result, { original: "भैया तीसरी मंजिल", language: "hi", english: "Brother, third floor." });
  assert.equal(calls[0].init.headers["xi-api-key"], "e");
  assert.equal(calls[0].init.body.get("model_id"), "scribe_v2");
});

test("transcribe: silence returns empty original without translating", async () => {
  const { impl, calls } = mockFetch([["speech-to-text", () => jsonResponse({ text: " ... ", language_code: "hin" })]]);
  const service = createService(loadConfig({ ELEVENLABS_API_KEY: "e", OPENAI_API_KEY: "o" }), { fetchImpl: impl, ...quiet });
  assert.deepEqual(await service.transcribe(AUDIO), { original: "", language: "hi", english: "" });
  assert.equal(calls.length, 1);
});

test("transcribe: STT falls back to OpenAI when ElevenLabs fails; translation failure keeps original", async () => {
  const { impl } = mockFetch([
    ["elevenlabs.io", () => jsonResponse({ detail: { status: "server_error" } }, 500)],
    ["audio/transcriptions", () => jsonResponse({ text: "kal aana" })],
    ["chat/completions", billing],
  ]);
  const service = createService(loadConfig({ ELEVENLABS_API_KEY: "e", OPENAI_API_KEY: "o" }), { fetchImpl: impl, ...quiet });
  const result = await service.transcribe(AUDIO);
  assert.equal(result.original, "kal aana");
  assert.equal(result.english, "");
  assert.match(result.warning, /Translation unavailable/);
});

test("reply: translate to Bengali and speak with the Bengali-capable ElevenLabs model", async () => {
  const { impl, calls } = mockFetch([
    ["chat/completions", () => openaiChat({ translated: "আমি গেটে আছি।" })],
    ["text-to-speech", () => new Response(Buffer.from("mp3"), { status: 200 })],
  ]);
  const service = createService(loadConfig({ ELEVENLABS_API_KEY: "e", OPENAI_API_KEY: "o" }), { fetchImpl: impl, ...quiet });
  const result = await service.reply({ text: "I'm at the gate.", targetLanguage: "bn" });
  assert.equal(result.translated, "আমি গেটে আছি।");
  assert.equal(result.mime, "audio/mpeg");
  assert.equal(Buffer.from(result.audio_base64, "base64").toString(), "mp3");
  const tts = calls.find((c) => c.url.includes("text-to-speech"));
  assert.equal(JSON.parse(tts.init.body).model_id, "eleven_v3");
  assert.match(tts.url, /output_format=mp3_44100_128/);
});

test("chain: KEY_NOT_SET only when nothing is configured; last error surfaces otherwise", async () => {
  await assert.rejects(createChain([{ name: "a", configured: false }]).run(async () => 1), { code: "KEY_NOT_SET" });
  const failing = { name: "a", configured: true };
  await assert.rejects(createChain([failing]).run(async () => { throw Object.assign(new Error("boom"), { code: "PROVIDER_ERROR" }); }), /boom/);
});
