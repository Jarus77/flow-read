// Test helpers: a scripted fetch mock that records calls.

export function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

// routes: array of [predicate(url, init) | substring, responder(url, init) -> Response]
export function mockFetch(routes) {
  const calls = [];
  const impl = async (url, init = {}) => {
    const href = String(url);
    calls.push({ url: href, init });
    for (const [match, respond] of routes) {
      const hit = typeof match === "string" ? href.includes(match) : match(href, init);
      if (hit) return respond(href, init);
    }
    throw new Error(`unexpected fetch ${href}`);
  };
  return { impl, calls };
}

export const AUDIO_B64 = Buffer.from("pretend-mp3-bytes").toString("base64");
