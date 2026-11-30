// Node http glue: body parsing, client IP, same-origin check, static files.
import { readFile, stat } from "node:fs/promises";
import { extname, normalize, resolve, sep } from "node:path";
import { ApiError } from "./errors.mjs";

export const MAX_BODY_BYTES = 4.4 * 1024 * 1024; // 3 MB audio as base64 + JSON overhead

const TYPES = Object.freeze({
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json",
  ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".opus": "audio/ogg", ".wav": "audio/wav", ".m4a": "audio/mp4",
  ".webm": "audio/webm", ".woff2": "font/woff2",
});

export const SECURITY_HEADERS = Object.freeze({
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "permissions-policy": "microphone=(self)",
  "content-security-policy": [
    "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com", "img-src 'self' data:", "media-src 'self' blob: data:",
    "connect-src 'self'", "frame-ancestors 'none'",
  ].join("; "),
});

export async function readJsonBody(request, maxBytes = MAX_BODY_BYTES) {
  const declared = Number(request.headers["content-length"]);
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw new ApiError("BODY_TOO_LARGE", "That upload is too large. Audio must be under 3 MB.", 413);
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > maxBytes) throw new ApiError("BODY_TOO_LARGE", "That upload is too large. Audio must be under 3 MB.", 413);
    chunks.push(chunk);
  }
  if (size === 0) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new ApiError("INVALID_JSON", "The request body is not valid JSON.");
  }
}

export function clientIp(request) {
  const forwarded = String(request.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return forwarded || request.headers["x-real-ip"] || request.socket?.remoteAddress || "unknown";
}

export function sameOrigin(request) {
  const origin = request.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === request.headers.host;
  } catch {
    return false;
  }
}

export function sendJson(response, status, body) {
  response.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...SECURITY_HEADERS });
  response.end(JSON.stringify(body));
}

export function createStaticServer(rootDir) {
  const root = resolve(rootDir);
  return async function serveStatic(pathname, response) {
    let decoded;
    try {
      decoded = decodeURIComponent(pathname);
    } catch {
      return false;
    }
    const relative = decoded === "/" ? "index.html" : normalize(decoded).replace(/^[/\\]+/, "");
    const filePath = resolve(root, relative);
    if (filePath !== root && !filePath.startsWith(root + sep)) return false;
    const type = TYPES[extname(filePath).toLowerCase()];
    if (!type) return false;
    try {
      const info = await stat(filePath);
      if (!info.isFile()) return false;
      const content = await readFile(filePath);
      response.writeHead(200, { "content-type": type, "cache-control": "no-cache", ...SECURITY_HEADERS });
      response.end(content);
      return true;
    } catch {
      return false;
    }
  };
}
