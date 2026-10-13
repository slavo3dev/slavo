import { errorResponse, okResponse, readGuardedJson, statusFor } from "lib/learning/assessment/http.server";
import { scoreAssessment } from "lib/learning/assessment/service.server";
import { parseSubmission } from "lib/learning/assessment/validate";
import { createRateLimiter } from "lib/security/rateLimit";

/**
 * POST /api/assessments/score: scores a submission on the server and returns
 * the placement. The server re-derives the issued questions from the seed and
 * versions, validates every answer against them, and ignores any score the
 * browser might send (it would be rejected as an unexpected field).
 * Responses are not stored and not sent to any AI provider.
 */
export const dynamic = "force-dynamic";

const limiter = createRateLimiter({ limit: 30, windowMs: 10 * 60 * 1000 });

export async function POST(request: Request) {
  const read = await readGuardedJson(request, limiter);
  if (!read.ok) return read.response;
  const parsed = parseSubmission(read.body);
  if (!parsed.ok) return errorResponse("INVALID_INPUT", parsed.message, 400);
  const result = scoreAssessment(parsed.value);
  return result.ok ? okResponse(result.data) : errorResponse(result.code, result.message, statusFor[result.code]);
}
