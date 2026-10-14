import "server-only";
import { NextResponse } from "next/server";
import { clientKey, type RateLimiter } from "../../security/rateLimit";
import type { SharedRateLimiter } from "../../security/rateLimitStore";
import type { AssessmentError } from "./types";
import { MAX_BODY_BYTES } from "./validate";

/** Shared request guards for the assessment and plan Route Handlers. */

const NO_STORE = { "Cache-Control": "no-store" };

export function errorResponse(code: AssessmentError | string, message: string, status: number, headers: Record<string, string> = {}) {
  return NextResponse.json({ ok: false, code, message }, { status, headers: { ...NO_STORE, ...headers } });
}

export function okResponse<T>(data: T) {
  return NextResponse.json({ ok: true, data }, { headers: NO_STORE });
}

/** Rate limit, content type and size checks, then JSON parsing. Returns the body or an error response. */
export async function readGuardedJson(
  request: Request,
  limiter: RateLimiter | SharedRateLimiter,
  maxBytes: number = MAX_BODY_BYTES,
): Promise<{ ok: true; body: unknown } | { ok: false; response: NextResponse }> {
  const limited = await limiter.check(clientKey(request.headers));
  if (!limited.ok) {
    return { ok: false, response: errorResponse("RATE_LIMITED", "Too many requests. Please wait a moment and try again.", 429, { "Retry-After": String(limited.retryAfterSeconds) }) };
  }
  if (!(request.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) {
    return { ok: false, response: errorResponse("UNSUPPORTED_MEDIA_TYPE", "Send JSON.", 415) };
  }
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > maxBytes) return { ok: false, response: errorResponse("TOO_LARGE", "Request too large.", 413) };
  const text = await request.text();
  if (new TextEncoder().encode(text).length > maxBytes) return { ok: false, response: errorResponse("TOO_LARGE", "Request too large.", 413) };
  try {
    return { ok: true, body: JSON.parse(text) };
  } catch {
    return { ok: false, response: errorResponse("INVALID_INPUT", "Invalid JSON.", 400) };
  }
}

export const statusFor: Record<AssessmentError, number> = {
  INVALID_INPUT: 400,
  NOT_READY: 404,
  VERSION_MISMATCH: 409,
  COVERAGE: 422,
  TOO_LARGE: 413,
  RATE_LIMITED: 429,
  UNSUPPORTED_MEDIA_TYPE: 415,
};
