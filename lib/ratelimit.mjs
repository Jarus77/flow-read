// In-memory per-IP sliding window + global daily cap (per server instance).
import { ApiError } from "./errors.mjs";

const MINUTE_MS = 60_000;
const MAX_TRACKED_IPS = 10_000;

export function createRateLimiter({ perMinute, dailyCap, now = () => Date.now() }) {
  const hits = new Map(); // ip -> timestamps within the last minute
  let day = new Date(now()).toISOString().slice(0, 10);
  let dayCount = 0;

  return function check(ip = "unknown") {
    const t = now();
    const today = new Date(t).toISOString().slice(0, 10);
    if (today !== day) {
      day = today;
      dayCount = 0;
    }
    if (dayCount >= dailyCap) {
      throw new ApiError("DAILY_CAP", "The demo has reached today's request limit. Please try again tomorrow.", 429);
    }
    const recent = (hits.get(ip) || []).filter((stamp) => t - stamp < MINUTE_MS);
    if (recent.length >= perMinute) {
      hits.set(ip, recent);
      throw new ApiError("RATE_LIMITED", "Too many requests. Please wait a few seconds and try again.", 429);
    }
    if (!hits.has(ip) && hits.size >= MAX_TRACKED_IPS) hits.clear();
    hits.set(ip, [...recent, t]);
    dayCount += 1;
  };
}
