import "server-only";
import { createHash } from "node:crypto";
import { createRateLimiter } from "./rateLimit";

/**
 * Provider-independent rate limiting (approved for Phase 2, prepared in 01C).
 *
 * Routes depend only on `SharedRateLimiter`. The store behind it is chosen
 * by configuration:
 * - `RATE_LIMIT_REDIS_REST_URL` + `RATE_LIMIT_REDIS_REST_TOKEN` set: a
 *   Redis-compatible REST store (the Upstash REST protocol, which Vercel KV
 *   also speaks), shared by every server instance;
 * - otherwise: the in-memory, per-instance limiter.
 *
 * If the shared store fails or times out, the request falls back to the
 * in-memory limiter instead of being let through unlimited or rejected.
 * Keys are hashed before they leave the server, so client addresses and user
 * IDs never reach the store in clear text.
 */

export type RateLimitResult = { ok: true; remaining: number } | { ok: false; retryAfterSeconds: number };

export interface RateLimitStore {
  /** Counts one request for `key` in a fixed window and reports whether it's allowed. */
  consume(key: string, limit: number, windowMs: number): Promise<RateLimitResult>;
}

export interface SharedRateLimiter {
  check(key: string): Promise<RateLimitResult>;
}

/** In-memory store: one fixed-window limiter per (limit, window) pair. */
export function createMemoryStore(maxKeys = 10_000): RateLimitStore {
  const limiters = new Map<string, ReturnType<typeof createRateLimiter>>();
  return {
    async consume(key, limit, windowMs) {
      const id = `${limit}:${windowMs}`;
      let limiter = limiters.get(id);
      if (!limiter) {
        limiter = createRateLimiter({ limit, windowMs, maxKeys });
        limiters.set(id, limiter);
      }
      return limiter.check(key);
    },
  };
}

type Fetch = (input: string, init: RequestInit) => Promise<Response>;

/**
 * Redis REST store. One pipeline per request: create the window key with a
 * TTL if it doesn't exist, increment it, and read the remaining TTL.
 */
export function createRedisRestStore({ url, token, fetchImpl = fetch, timeoutMs = 400 }: { url: string; token: string; fetchImpl?: Fetch; timeoutMs?: number }): RateLimitStore {
  const endpoint = `${url.replace(/\/+$/, "")}/pipeline`;
  return {
    async consume(key, limit, windowMs) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetchImpl(endpoint, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify([
            ["SET", key, "0", "PX", String(windowMs), "NX"],
            ["INCR", key],
            ["PTTL", key],
          ]),
          signal: controller.signal,
          cache: "no-store",
        });
        if (!response.ok) throw new Error(`Rate-limit store responded ${response.status}`);
        const results = (await response.json()) as { result?: unknown; error?: string }[];
        const count = Number(results?.[1]?.result);
        const ttl = Number(results?.[2]?.result);
        if (!Number.isFinite(count) || results.some((entry) => entry?.error)) throw new Error("Unexpected rate-limit store response");
        if (count > limit) return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil((ttl > 0 ? ttl : windowMs) / 1000)) };
        return { ok: true, remaining: limit - count };
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

const hashKey = (name: string, key: string) => `rl:${name}:${createHash("sha256").update(`${name}\u0000${key}`).digest("base64url").slice(0, 32)}`;

/** A limiter that uses `primary`, falling back to `fallback` if the primary store errors. */
export function createSharedRateLimiter(name: string, { limit, windowMs }: { limit: number; windowMs: number }, stores: { primary: RateLimitStore; fallback?: RateLimitStore } = defaultStores()): SharedRateLimiter {
  const fallback = stores.fallback ?? createMemoryStore();
  return {
    async check(key) {
      const hashed = hashKey(name, key);
      if (stores.primary === fallback) return fallback.consume(hashed, limit, windowMs);
      try {
        return await stores.primary.consume(hashed, limit, windowMs);
      } catch {
        return fallback.consume(hashed, limit, windowMs);
      }
    },
  };
}

type StorePair = { primary: RateLimitStore; fallback: RateLimitStore };
const STORES = Symbol.for("slavo.rateLimitStores");

/**
 * The configured store pair, created once per server process. Kept on `globalThis` because Next
 * bundles Pages API routes and App Router handlers separately, each with its own copy of this
 * module: a module variable would give each bundle its own in-memory counts, so a limit shared by
 * name across both (the AI Mentor's, lib/ai/mentorLimits.server.ts) would count twice.
 */
export function defaultStores(): StorePair {
  const holder = globalThis as typeof globalThis & { [STORES]?: StorePair };
  const existing = holder[STORES];
  if (existing) return existing;
  const memory = createMemoryStore();
  const url = process.env.RATE_LIMIT_REDIS_REST_URL;
  const token = process.env.RATE_LIMIT_REDIS_REST_TOKEN;
  const stores = url && token && /^https:\/\//.test(url) ? { primary: createRedisRestStore({ url, token }), fallback: memory } : { primary: memory, fallback: memory };
  holder[STORES] = stores;
  return stores;
}

/** Which store is active, for diagnostics; never includes the URL or token. */
export function activeStoreKind(): "redis-rest" | "memory" {
  const stores = defaultStores();
  return stores.primary === stores.fallback ? "memory" : "redis-rest";
}
