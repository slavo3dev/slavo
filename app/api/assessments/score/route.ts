import { errorResponse, okResponse, readGuardedJson, statusFor } from "lib/learning/assessment/http.server";
import { signPlacement } from "lib/learning/assessment/handoff.server";
import { scoreAssessment } from "lib/learning/assessment/service.server";
import type { ScoredAssessment } from "lib/learning/assessment/types";
import { parseSubmission } from "lib/learning/assessment/validate";
import { createSharedRateLimiter } from "lib/security/rateLimitStore";

/**
 * POST /api/assessments/score: scores a submission on the server and returns
 * the placement plus a signed, time-limited handoff for plan generation. The
 * server re-derives the issued questions from the seed and versions,
 * validates every answer against them, and ignores any score the browser
 * might send (it would be rejected as an unexpected field).
 * Responses are not stored and not sent to any AI provider.
 */
export const dynamic = "force-dynamic";

const limiter = createSharedRateLimiter("assessment-score", { limit: 30, windowMs: 10 * 60 * 1000 });

export async function POST(request: Request) {
  const read = await readGuardedJson(request, limiter);
  if (!read.ok) return read.response;
  const parsed = parseSubmission(read.body);
  if (!parsed.ok) return errorResponse("INVALID_INPUT", parsed.message, 400);
  const result = scoreAssessment(parsed.value);
  if (!result.ok) return errorResponse(result.code, result.message, statusFor[result.code]);
  const handoff = signPlacement(result.data, parsed.value.profile);
  if ("error" in handoff) return errorResponse("NOT_CONFIGURED", "Plan previews aren't configured on this server yet.", 503);
  const data: ScoredAssessment = { placement: result.data, handoff };
  return okResponse(data);
}
