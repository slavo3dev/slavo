import "server-only";
import { NextResponse } from "next/server";
import { fromFetchRequest, resolveRequestIdentity, type VerifiedUser } from "lib/auth/requestIdentity";
import { identityDeps, supabaseAsLearner } from "lib/auth/requestIdentity.server";
import { clientKey } from "lib/security/rateLimit";
import type { SharedRateLimiter } from "lib/security/rateLimitStore";
import type { SupabaseClient } from "@supabase/supabase-js";
import { API_VERSION, API_VERSION_HEADER, type ApiErrorCode } from "../api/contracts";

/**
 * Shared plumbing for every `/api/v1/me/*` Route Handler (Phase 02B.2 Part B, doc 15 §4.2):
 *
 * 1. persistence must be switched on (`LEARNING_PERSISTENCE_ENABLED=true`); otherwise 503
 *    `NOT_READY`, so production stays an unsaved preview until the owner approves;
 * 2. an unknown `Slavo-Api-Version` header gets 400 `UNSUPPORTED_VERSION`;
 * 3. the learner comes from `resolveRequestIdentity` (bearer first, no cookie fallback, CSRF
 *    on cookie mutations); never from a body or query;
 * 4. a per-route shared rate limit, JSON content type and a size limit;
 * 5. every database call goes through `supabaseAsLearner`, so RLS decides ownership;
 * 6. responses are `no-store` and use the v1 envelope; nothing a learner wrote is logged.
 */

const NO_STORE = { "Cache-Control": "no-store" };

export function persistenceEnabled(flag: string | undefined = process.env.LEARNING_PERSISTENCE_ENABLED): boolean {
  return flag === "true";
}

export function v1Ok<T>(data: T, status = 200): NextResponse {
  return NextResponse.json({ ok: true, data }, { status, headers: NO_STORE });
}

export function v1Error(code: ApiErrorCode | "TOO_LARGE" | "UNSUPPORTED_MEDIA_TYPE" | "SERVER_ERROR", message: string, status: number, headers: Record<string, string> = {}): NextResponse {
  return NextResponse.json({ ok: false, error: { code, message } }, { status, headers: { ...NO_STORE, ...headers } });
}

export interface LearnerContext {
  user: VerifiedUser;
  db: SupabaseClient;
  body: unknown;
}

export const MAX_V1_BODY_BYTES = 16 * 1024;

/** Runs the shared guards; returns the learner context or the error response to send. */
export async function learnerRequest(
  request: Request,
  limiter: SharedRateLimiter,
  options: { json?: boolean; maxBytes?: number } = {},
): Promise<{ ok: true; ctx: LearnerContext } | { ok: false; response: NextResponse }> {
  const fail = (response: NextResponse) => ({ ok: false as const, response });
  if (!persistenceEnabled()) return fail(v1Error("NOT_READY", "Saved progress isn't switched on yet.", 503));
  const version = request.headers.get(API_VERSION_HEADER);
  if (version !== null && version !== API_VERSION && version !== "1") return fail(v1Error("UNSUPPORTED_VERSION", "Unsupported API version.", 400));

  const limited = await limiter.check(clientKey(request.headers));
  if (!limited.ok) return fail(v1Error("RATE_LIMITED", "Too many requests. Please wait a moment and try again.", 429, { "Retry-After": String(limited.retryAfterSeconds) }));

  const identity = await resolveRequestIdentity(fromFetchRequest(request), identityDeps);
  if (identity.status === "anonymous") return fail(v1Error("UNAUTHENTICATED", "Sign in to save your progress.", 401));
  if (identity.status === "rejected") {
    return fail(identity.httpStatus === 403 ? v1Error("FORBIDDEN", "This request isn't allowed from another site.", 403) : v1Error("UNAUTHENTICATED", "Your session has expired. Please sign in again.", 401));
  }

  let body: unknown = null;
  if (options.json) {
    if (!(request.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) return fail(v1Error("UNSUPPORTED_MEDIA_TYPE", "Send JSON.", 415));
    const maxBytes = options.maxBytes ?? MAX_V1_BODY_BYTES;
    if (Number(request.headers.get("content-length") ?? "0") > maxBytes) return fail(v1Error("TOO_LARGE", "Request too large.", 413));
    const text = await request.text();
    if (new TextEncoder().encode(text).length > maxBytes) return fail(v1Error("TOO_LARGE", "Request too large.", 413));
    try {
      body = JSON.parse(text);
    } catch {
      return fail(v1Error("INVALID_INPUT", "Invalid JSON.", 400));
    }
  }
  return { ok: true, ctx: { user: identity.user, db: supabaseAsLearner(identity.accessToken), body } };
}

/**
 * Maps a database error (SQLSTATE from the verifying functions) to the v1 envelope. Another
 * learner's resource is indistinguishable from a missing one: both are NOT_FOUND.
 */
export function dbErrorResponse(error: { code?: string; message?: string } | null | undefined): NextResponse {
  const code = error?.code ?? "";
  const message = error?.message ?? "";
  if (code === "P0002" || code === "PGRST116") return v1Error("NOT_FOUND", "Not found.", 404);
  if (code === "55000") return v1Error("SESSION_CLOSED", "This session is already completed or was replaced.", 409);
  if (code === "28000") return v1Error("UNAUTHENTICATED", "Sign in to save your progress.", 401);
  if (code === "23505") return v1Error("CONFLICT", "That request was already used for something else.", 409);
  if (code === "22023" && /lesson changed/.test(message)) return v1Error("LESSON_CHANGED", "This lesson was updated. Reload to continue.", 409);
  if (code === "22023" || code === "23514" || code === "22P02") return v1Error("INVALID_INPUT", "That request doesn't match this session.", 400);
  if (code === "42501") return v1Error("NOT_FOUND", "Not found.", 404);
  return v1Error("SERVER_ERROR", "Something went wrong. Please try again.", 500);
}

/** Logs a failure without learner data: route, error class and SQLSTATE only. */
export function logFailure(route: string, error: unknown): void {
  const code = typeof error === "object" && error && "code" in error ? String((error as { code?: unknown }).code ?? "") : "";
  const name = error instanceof Error ? error.name : typeof error;
  console.error(`[v1] ${route} failed`, { name, code });
}
