import { progressSummary } from "lib/learning/persistence/learner.server";
import { learnerRequest, logFailure, v1Error, v1Ok } from "lib/learning/persistence/v1.server";
import { createSharedRateLimiter } from "lib/security/rateLimitStore";

/** GET /api/v1/me/progress: completion, consistency and milestones, kept separate. */
export const dynamic = "force-dynamic";
const limiter = createSharedRateLimiter("v1-progress", { limit: 240, windowMs: 10 * 60 * 1000 });

export async function GET(request: Request) {
  const guard = await learnerRequest(request, limiter);
  if (!guard.ok) return guard.response;
  try {
    const summary = await progressSummary(guard.ctx.db);
    return summary ? v1Ok(summary) : v1Error("NOT_FOUND", "No saved plan yet.", 404);
  } catch (error) {
    logFailure("GET /api/v1/me/progress", error);
    return v1Error("SERVER_ERROR", "Your progress couldn't be loaded.", 500);
  }
}
