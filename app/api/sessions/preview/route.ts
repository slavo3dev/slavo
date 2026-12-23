import { errorResponse, okResponse, readGuardedJson } from "lib/learning/assessment/http.server";
import { previewErrorStatus, previewSession } from "lib/learning/curriculum/service.server";
import { MAX_PLAN_BODY_BYTES, parseSessionRequest } from "lib/learning/curriculum/validate";
import { createSharedRateLimiter } from "lib/security/rateLimitStore";

/**
 * POST /api/sessions/preview: today's learning session (or another date's)
 * for an unsaved plan preview. Same inputs and checks as /api/plans/preview,
 * plus `date` (null = today in the plan's time zone). The plan is regenerated
 * from the signed placement; the response holds public lesson content only
 * (no knowledge-check answers). Nothing is stored.
 */
export const dynamic = "force-dynamic";

const limiter = createSharedRateLimiter("session-preview", { limit: 120, windowMs: 10 * 60 * 1000 });

export async function POST(request: Request) {
  const read = await readGuardedJson(request, limiter, MAX_PLAN_BODY_BYTES);
  if (!read.ok) return read.response;
  const parsed = parseSessionRequest(read.body);
  if (!parsed.ok) return errorResponse("INVALID_INPUT", parsed.message, 400);
  const result = previewSession(parsed.value);
  return result.ok ? okResponse(result.data) : errorResponse(result.code, result.message, previewErrorStatus[result.code]);
}
