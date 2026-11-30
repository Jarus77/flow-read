// Runtime-agnostic API router: (method, path, body, ip) -> { status, body }.
import { ApiError, toErrorBody } from "./errors.mjs";
import { validateReply, validateTranscribe, validateTranslate } from "./validate.mjs";

export function createRouter({ service, limiter }) {
  const routes = Object.freeze({
    "GET /api/health": async () => service.health(),
    "POST /api/translate": async (body) => service.translate(validateTranslate(body)),
    "POST /api/transcribe": async (body) => service.transcribe(validateTranscribe(body)),
    "POST /api/reply": async (body) => service.reply(validateReply(body)),
  });
  const knownPaths = new Set(Object.keys(routes).map((key) => key.split(" ")[1]));

  return async function handle({ method, path, body, ip }) {
    const handler = routes[`${method} ${path}`];
    try {
      if (!handler) {
        if (knownPaths.has(path)) throw new ApiError("METHOD_NOT_ALLOWED", "That method is not allowed here.", 405);
        throw new ApiError("NOT_FOUND", "That API route does not exist.", 404);
      }
      if (method === "POST") limiter(ip);
      const data = await handler(body);
      return { status: 200, body: { ok: true, data, error: null } };
    } catch (error) {
      if (!(error instanceof ApiError)) console.warn(`[api] ${method} ${path}: ${error.message}`);
      return toErrorBody(error);
    }
  };
}
