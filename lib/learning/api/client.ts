/**
 * Browser client for the learner's own `/api/v1/me/*` routes (Phase 02B.2 Part B, B5).
 * Client-safe: types only from the contracts, no server modules. The web session cookie
 * identifies the learner; same-origin requests carry the Origin header the routes check.
 */
import type { ApiErrorCode, ApiResponse } from "./contracts";

export type V1Result<T> = { ok: true; data: T } | { ok: false; status: number; code: ApiErrorCode | "NETWORK"; message: string };

export async function v1<T>(path: string, init: { method?: "GET" | "POST" | "PUT"; body?: unknown } = {}): Promise<V1Result<T>> {
  try {
    // A path under /api/ is used as is (the mentor routes); anything else is the learner's own /api/v1/me resource.
    const response = await fetch(path.startsWith("/api/") ? path : `/api/v1/me${path}`, {
      method: init.method ?? "GET",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "Slavo-Api-Version": "v1", ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}) },
      ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
    });
    const json = (await response.json().catch(() => null)) as ApiResponse<T> | null;
    if (json && json.ok) return { ok: true, data: json.data };
    return { ok: false, status: response.status, code: json && !json.ok ? json.error.code : "NETWORK", message: json && !json.ok ? json.error.message : "Something went wrong. Please try again." };
  } catch {
    return { ok: false, status: 0, code: "NETWORK", message: "We couldn't reach Slavo.io. Check your connection and try again." };
  }
}

/** A fresh idempotency key for one mutation. */
export const eventId = (): string => crypto.randomUUID();
