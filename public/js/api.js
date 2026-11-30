// Thin client for the JSON API + small shared helpers.

export const KEY_HINT =
  "Key not set: add ELEVENLABS_API_KEY or OPENAI_API_KEY to .env (translation can also use GEMINI_API_KEY or ANTHROPIC_API_KEY).";

export class ApiClientError extends Error {
  constructor(message, code) {
    super(message);
    this.code = code;
  }
}

async function parse(response) {
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new ApiClientError("The server sent an unexpected reply. Please try again.", "BAD_RESPONSE");
  }
  if (!payload.ok || payload.data?.warning) {
    const code = payload.code || "";
    if (payload.data?.warning || code === "KEY_NOT_SET" || code.startsWith("PROVIDER_")) {
      window.dispatchEvent(new Event("flow:provider-issue"));
    }
  }
  if (!payload.ok) {
    const message = payload.code === "KEY_NOT_SET" ? KEY_HINT : payload.error || "Something went wrong.";
    throw new ApiClientError(message, payload.code || "ERROR");
  }
  return payload.data;
}

export async function apiGet(path) {
  try {
    return await parse(await fetch(path, { headers: { accept: "application/json" } }));
  } catch (error) {
    if (error instanceof ApiClientError) throw error;
    throw new ApiClientError("Can't reach the Flow Read server.", "NETWORK");
  }
}

export async function apiPost(path, body) {
  let response;
  try {
    response = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiClientError("Can't reach the Flow Read server. Check your connection.", "NETWORK");
  }
  return parse(response);
}

export function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
    reader.onerror = () => reject(new ApiClientError("Could not read that audio.", "READ_FAILED"));
    reader.readAsDataURL(blob);
  });
}

export const MAX_AUDIO_BYTES = 3 * 1024 * 1024;

export async function transcribeBlob(blob, mimeOverride) {
  if (blob.size > MAX_AUDIO_BYTES) {
    throw new ApiClientError("That audio file is over 3 MB. Please send a shorter voice note.", "AUDIO_TOO_LARGE");
  }
  const mime = (mimeOverride || blob.type || "audio/mpeg").split(";")[0];
  return apiPost("/api/transcribe", { audio_base64: await blobToBase64(blob), mime });
}

const LANG_NAMES = { hi: "Hindi", bn: "Bengali", en: "English", mixed: "Mixed", ur: "Urdu" };
export const langName = (code) => LANG_NAMES[code] || (code && code !== "unknown" ? code.toUpperCase() : "Auto");

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
}

// Run async jobs one at a time; drop new work when the backlog is too long.
export function createQueue(worker, maxPending = 3) {
  let tail = Promise.resolve();
  let pending = 0;
  return {
    push(item) {
      if (pending >= maxPending) return false;
      pending += 1;
      tail = tail.then(() => worker(item)).catch(() => {}).finally(() => { pending -= 1; });
      return true;
    },
    get pending() { return pending; },
  };
}

export function playBase64Audio(base64, mime = "audio/mpeg") {
  const audio = new Audio(`data:${mime};base64,${base64}`);
  return { audio, done: audio.play().then(() => new Promise((resolve) => { audio.onended = resolve; audio.onerror = resolve; })) };
}
