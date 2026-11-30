import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createRouter } from "../lib/router.mjs";
import { createRateLimiter } from "../lib/ratelimit.mjs";
import { createRequestHandler, createFetchHandler } from "../server.mjs";
import { AUDIO_B64 } from "./helpers.mjs";

const fakeService = {
  health: () => ({ stt: "elevenlabs", translate: "gemini", tts: "elevenlabs" }),
  translate: async ({ text }) => ({ english: `EN:${text}`, detected_language: "hi" }),
  transcribe: async () => ({ original: "x", language: "hi", english: "y" }),
  reply: async ({ text, targetLanguage }) => ({ translated: `${targetLanguage}:${text}`, audio_base64: "", mime: "audio/mpeg" }),
};
const limiter = createRateLimiter({ perMinute: 100, dailyCap: 100 });

test("router: success envelope, validation errors, 404 and 405", async () => {
  const route = createRouter({ service: fakeService, limiter });
  const ok = await route({ method: "POST", path: "/api/translate", body: { text: "kal" }, ip: "1" });
  assert.deepEqual(ok, { status: 200, body: { ok: true, data: { english: "EN:kal", detected_language: "hi" }, error: null } });
  const bad = await route({ method: "POST", path: "/api/reply", body: { text: "hi", target_language: "ta" }, ip: "1" });
  assert.equal(bad.status, 400);
  assert.equal(bad.body.ok, false);
  assert.equal(bad.body.code, "INVALID_LANGUAGE");
  assert.equal((await route({ method: "GET", path: "/api/translate", ip: "1" })).status, 405);
  assert.equal((await route({ method: "GET", path: "/api/nope", ip: "1" })).status, 404);
  const tx = await route({ method: "POST", path: "/api/transcribe", body: { audio_base64: AUDIO_B64, mime: "audio/webm" }, ip: "1" });
  assert.equal(tx.body.data.english, "y");
});

test("router: rate limit returns 429 with friendly message", async () => {
  const route = createRouter({ service: fakeService, limiter: createRateLimiter({ perMinute: 1, dailyCap: 10 }) });
  await route({ method: "POST", path: "/api/translate", body: { text: "a" }, ip: "9" });
  const limited = await route({ method: "POST", path: "/api/translate", body: { text: "a" }, ip: "9" });
  assert.equal(limited.status, 429);
  assert.equal(limited.body.code, "RATE_LIMITED");
});

let server;
let base;
before(async () => {
  server = createServer(createRequestHandler({ env: {}, fetchImpl: async () => { throw new Error("no network in tests"); } }));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

test("server boots with no env: serves the app and reports KEY_NOT_SET", async () => {
  const page = await fetch(`${base}/`);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Flow Read/);
  const health = await (await fetch(`${base}/api/health`)).json();
  assert.equal(health.ok, true);
  assert.deepEqual([health.data.stt, health.data.translate, health.data.tts], [null, null, null]);
  const res = await fetch(`${base}/api/translate`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: "kal aana" }) });
  assert.equal(res.status, 503);
  assert.deepEqual(await res.json(), { ok: false, data: null, error: "key not set", code: "KEY_NOT_SET" });
});

test("server: bad JSON, cross-origin POST and path traversal are rejected", async () => {
  const badJson = await fetch(`${base}/api/translate`, { method: "POST", body: "{nope" });
  assert.equal((await badJson.json()).code, "INVALID_JSON");
  const cross = await fetch(`${base}/api/translate`, { method: "POST", headers: { origin: "https://evil.example" }, body: "{}" });
  assert.equal(cross.status, 403);
  const traversal = await fetch(`${base}/..%2Fpackage.json`);
  assert.equal(traversal.status, 404);
});

test("fetch handler (Vercel) shares the same router", async () => {
  const handler = createFetchHandler({ env: {} });
  const res = await handler(new Request("https://flow.example/api/health"));
  assert.equal(res.status, 200);
  assert.equal((await res.json()).ok, true);
  const miss = await handler(new Request("https://flow.example/api/reply", { method: "POST", body: JSON.stringify({ text: "ok" }) }));
  assert.equal(miss.status, 503);
});
