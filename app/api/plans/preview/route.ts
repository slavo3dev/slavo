import { errorResponse, okResponse, readGuardedJson } from "lib/learning/assessment/http.server";
import { planErrorStatus, previewPlan } from "lib/learning/curriculum/service.server";
import { MAX_PLAN_BODY_BYTES, parsePlanRequest } from "lib/learning/curriculum/validate";
import { createSharedRateLimiter } from "lib/security/rateLimitStore";

/**
 * POST /api/plans/preview: generates an unsaved learning plan from a signed
 * placement handoff and the learner's plan settings. The placement must be
 * one this server signed in the last two hours, for the same track and
 * profile; client-sent scores or placements are never accepted. Plans are
 * generated deterministically (no AI) and nothing is stored.
 */
export const dynamic = "force-dynamic";

const limiter = createSharedRateLimiter("plan-preview", { limit: 60, windowMs: 10 * 60 * 1000 });

export async function POST(request: Request) {
  const read = await readGuardedJson(request, limiter, MAX_PLAN_BODY_BYTES);
  if (!read.ok) return read.response;
  const parsed = parsePlanRequest(read.body);
  if (!parsed.ok) return errorResponse("INVALID_INPUT", parsed.message, 400);
  const result = previewPlan(parsed.value);
  return result.ok ? okResponse(result.data) : errorResponse(result.code, result.message, planErrorStatus[result.code]);
}
