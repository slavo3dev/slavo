/**
 * Fixed-window rate limiter kept in memory.
 *
 * Limits are per server instance: on Vercel each instance has its own window,
 * so this blunts bursts and scripted abuse but is not a global quota. A shared
 * store (for example Vercel KV or Upstash) is needed for strict limits; see
 * the Phase 01B report.
 */
export interface RateLimiter {
  check(key: string, now?: number): { ok: true; remaining: number } | { ok: false; retryAfterSeconds: number };
}

export function createRateLimiter({ limit, windowMs, maxKeys = 10_000 }: { limit: number; windowMs: number; maxKeys?: number }): RateLimiter {
  const windows = new Map<string, { count: number; resetAt: number }>();
  return {
    check(key, now = Date.now()) {
      let entry = windows.get(key);
      if (!entry || entry.resetAt <= now) {
        if (windows.size >= maxKeys) {
          for (const [storedKey, stored] of windows) if (stored.resetAt <= now) windows.delete(storedKey);
          // Still full: drop the oldest entry rather than grow without bound.
          if (windows.size >= maxKeys) windows.delete(windows.keys().next().value as string);
        }
        entry = { count: 0, resetAt: now + windowMs };
        windows.set(key, entry);
      }
      entry.count += 1;
      if (entry.count > limit) return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
      return { ok: true, remaining: limit - entry.count };
    },
  };
}

type HeaderSource = Headers | Record<string, string | string[] | undefined>;

function header(headers: HeaderSource, name: string): string | undefined {
  if (typeof (headers as Headers).get === "function") return (headers as Headers).get(name) ?? undefined;
  const value = (headers as Record<string, string | string[] | undefined>)[name];
  return Array.isArray(value) ? value[0] : value;
}

/** Best-effort client address for rate limiting (Vercel sets x-forwarded-for). Never used for identity. */
export function clientKey(headers: HeaderSource): string {
  const forwarded = header(headers, "x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || header(headers, "x-real-ip") || "unknown";
}
