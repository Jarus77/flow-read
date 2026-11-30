// Provider chain: try each configured provider in order and fall through on failure.
// A provider that fails with an auth/billing error is benched for a while so the
// next one becomes "active" (and /api/health reports it) without paying the extra hop.
import { keyNotSet } from "./errors.mjs";

const BENCH_MS = 10 * 60_000;
const BENCH_CODES = new Set(["PROVIDER_AUTH", "PROVIDER_BILLING"]);

export function createChain(providers, { log = () => {}, now = () => Date.now() } = {}) {
  const benchedUntil = new Map();
  const configured = () => providers.filter((provider) => provider.configured);
  const isBenched = (provider) => (benchedUntil.get(provider.name) || 0) > now();

  function ordered() {
    const list = configured();
    const healthy = list.filter((provider) => !isBenched(provider));
    return [...healthy, ...list.filter(isBenched)];
  }

  // First configured provider that is not benched; null if none is usable.
  function active() {
    return configured().find((provider) => !isBenched(provider))?.name ?? null;
  }

  function benched() {
    return configured().filter(isBenched).map((provider) => provider.name);
  }

  async function run(operation) {
    const list = ordered();
    if (list.length === 0) throw keyNotSet();
    let lastError;
    for (const provider of list) {
      try {
        const result = await operation(provider);
        benchedUntil.delete(provider.name);
        return result;
      } catch (error) {
        lastError = error;
        if (BENCH_CODES.has(error.code)) benchedUntil.set(provider.name, now() + BENCH_MS);
        log(`[chain] ${provider.name} failed: ${error.message}`);
      }
    }
    throw lastError;
  }

  return Object.freeze({ run, active, benched });
}
