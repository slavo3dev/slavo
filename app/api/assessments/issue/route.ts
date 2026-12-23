import { errorResponse, okResponse, readGuardedJson, statusFor } from "lib/learning/assessment/http.server";
import { issueAssessment } from "lib/learning/assessment/service.server";
import { parseIssueRequest } from "lib/learning/assessment/validate";
import { createSharedRateLimiter } from "lib/security/rateLimitStore";

/**
 * POST /api/assessments/issue: selects 6–9 placement questions for a track
 * and learner profile. Returns prompts and options only, never answer keys.
 * Public (guests can take the preview); nothing is stored.
 */
export const dynamic = "force-dynamic";

const limiter = createSharedRateLimiter("assessment-issue", { limit: 30, windowMs: 10 * 60 * 1000 });

export async function POST(request: Request) {
  const read = await readGuardedJson(request, limiter);
  if (!read.ok) return read.response;
  const parsed = parseIssueRequest(read.body);
  if (!parsed.ok) return errorResponse("INVALID_INPUT", parsed.message, 400);
  const result = issueAssessment(parsed.value.trackId, parsed.value.profile);
  return result.ok ? okResponse(result.data) : errorResponse(result.code, result.message, statusFor[result.code]);
}
