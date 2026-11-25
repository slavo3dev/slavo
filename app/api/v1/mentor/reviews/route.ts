import { MentorError, mentorQueue } from "lib/learning/persistence/mentor.server";
import { learnerRequest, logFailure, v1Error, v1Ok } from "lib/learning/persistence/v1.server";
import { createSharedRateLimiter } from "lib/security/rateLimitStore";

/**
 * GET /api/v1/mentor/reviews (B6): open mentor review requests. Only for accounts the owner
 * listed in private.mentors; anyone else gets 404, as if the route didn't exist. The database
 * function decides, on the caller's own credentials (no service role).
 */
export const dynamic = "force-dynamic";
const limiter = createSharedRateLimiter("v1-mentor-queue", { limit: 120, windowMs: 10 * 60 * 1000 });

export async function GET(request: Request) {
  const guard = await learnerRequest(request, limiter);
  if (!guard.ok) return guard.response;
  try {
    return v1Ok(await mentorQueue(guard.ctx.db));
  } catch (error) {
    if (error instanceof MentorError) return v1Error("NOT_FOUND", "Not found.", 404);
    logFailure("GET /api/v1/mentor/reviews", error);
    return v1Error("SERVER_ERROR", "This couldn't be loaded.", 500);
  }
}
