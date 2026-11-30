// Vercel catch-all function: every /api/* request goes through the same router as server.mjs.
import { createFetchHandler } from "../server.mjs";

const handler = createFetchHandler();

export default {
  fetch(request) {
    return handler(request);
  },
};
