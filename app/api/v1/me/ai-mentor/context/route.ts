import { contextResponse, parseContextQuery, resolveLessonContext } from "lib/ai/learningMentor.server";
import { learnerRequest, logFailure, v1Error, v1Ok } from "lib/learning/persistence/v1.server";
import { createSharedRateLimiter } from "lib/security/rateLimitStore";

/**
 * GET /api/v1/me/ai-mentor/context (B7): the lesson the AI Learning Mentor panel shows, its
 * objectives and suggested questions. Resolved from a session the learner owns; another
 * learner's session, or a lesson the session didn't issue, is 404. No OpenAI call.
 */
export const dynamic = "force-dynamic";
const limiter = createSharedRateLimiter("v1-ai-mentor-context", { limit: 240, windowMs: 10 * 60 * 1000 });

export async function GET(request: Request) {
  const guard = await learnerRequest(request, limiter);
  if (!guard.ok) return guard.response;
  const parsed = parseContextQuery(new URL(request.url).searchParams);
  if (!parsed.ok) return v1Error("INVALID_INPUT", parsed.message, 400);
  if (!parsed.value) return v1Ok(contextResponse(null));
  try {
    const resolved = await resolveLessonContext(guard.ctx.db, parsed.value);
    return resolved ? v1Ok(contextResponse(resolved)) : v1Error("NOT_FOUND", "Not found.", 404);
  } catch (error) {
    logFailure("GET /api/v1/me/ai-mentor/context", error);
    return v1Error("SERVER_ERROR", "Something went wrong. Please try again.", 500);
  }
}
