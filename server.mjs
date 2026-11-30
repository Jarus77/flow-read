// Flow Read server: serves public/ and the JSON API. Same router powers the Vercel function.
import { createServer } from "node:http";
import { resolve } from "node:path";
import { Readable } from "node:stream";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadConfig } from "./lib/config.mjs";
import { createRateLimiter } from "./lib/ratelimit.mjs";
import { createRouter } from "./lib/router.mjs";
import { createService } from "./lib/service.mjs";
import { ApiError, toErrorBody } from "./lib/errors.mjs";
import { clientIp, createStaticServer, readJsonBody, sameOrigin, sendJson } from "./lib/http.mjs";

const PUBLIC_DIR = fileURLToPath(new URL("./public/", import.meta.url));

export function createRequestHandler({ env = process.env, fetchImpl = fetch, serveFiles = true } = {}) {
  const config = loadConfig(env);
  const service = createService(config, { fetchImpl });
  const limiter = createRateLimiter({ perMinute: config.rateLimitPerMin, dailyCap: config.dailyRequestCap });
  const route = createRouter({ service, limiter });
  const serveStatic = createStaticServer(PUBLIC_DIR);

  async function handle(request, response) {
    const url = new URL(request.url, "http://localhost");
    if (url.pathname.startsWith("/api/")) {
      if (request.method === "POST" && !sameOrigin(request)) {
        throw new ApiError("CROSS_ORIGIN", "This request did not come from this app.", 403);
      }
      const body = request.method === "POST" ? await readJsonBody(request) : undefined;
      const result = await route({ method: request.method, path: url.pathname.replace(/\/$/, ""), body, ip: clientIp(request) });
      sendJson(response, result.status, result.body);
      return;
    }
    if (serveFiles && (request.method === "GET" || request.method === "HEAD") && await serveStatic(url.pathname, response)) return;
    sendJson(response, 404, { ok: false, data: null, error: "Not found.", code: "NOT_FOUND" });
  }

  return (request, response) =>
    handle(request, response).catch((error) => {
      const mapped = toErrorBody(error);
      if (!response.headersSent) sendJson(response, mapped.status, mapped.body);
      else response.destroy();
    });
}

// Adapter for Web-standard runtimes (Vercel functions): Request -> Response.
export function createFetchHandler(options = {}) {
  const nodeHandler = createRequestHandler({ ...options, serveFiles: false });
  return async (webRequest) => {
    const url = new URL(webRequest.url);
    const req = webRequest.body ? Readable.fromWeb(webRequest.body) : Readable.from([]);
    req.url = `${url.pathname}${url.search}`;
    req.method = webRequest.method;
    req.headers = Object.fromEntries(webRequest.headers.entries());
    req.headers.host ||= url.host;
    let status = 500;
    let headers = {};
    const chunks = [];
    const res = {
      headersSent: false,
      writeHead(nextStatus, nextHeaders) { status = nextStatus; headers = nextHeaders; this.headersSent = true; },
      end(value = "") { chunks.push(Buffer.isBuffer(value) ? value : Buffer.from(String(value))); },
      destroy() { chunks.length = 0; },
    };
    await nodeHandler(req, res);
    return new Response(Buffer.concat(chunks), { status, headers });
  };
}

export function startServer({ port, host = process.env.HOST || "0.0.0.0" } = {}) {
  const resolvedPort = port ?? loadConfig().port;
  const server = createServer(createRequestHandler());
  server.listen(resolvedPort, host, () => {
    const h = loadConfig().elevenlabs.apiKey || loadConfig().openai.apiKey ? "providers configured" : "no API keys set (UI will show 'Key not set')";
    console.log(`Flow Read ready at http://localhost:${resolvedPort} (${h})`);
  });
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  startServer();
}
