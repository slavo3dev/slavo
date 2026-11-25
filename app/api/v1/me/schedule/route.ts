import { scheduleFor } from "lib/learning/persistence/learner.server";
import { learnerRequest, logFailure, v1Error, v1Ok } from "lib/learning/persistence/v1.server";
import { createSharedRateLimiter } from "lib/security/rateLimitStore";

/**
 * GET /api/v1/me/schedule (B6): the adaptive schedule. The remaining work laid onto the
 * learner's coming study days within their session budget, and the projected completion date.
 * The initial roadmap keeps its own dates; this never changes stored history.
 */
export const dynamic = "force-dynamic";
const limiter = createSharedRateLimiter("v1-schedule", { limit: 120, windowMs: 10 * 60 * 1000 });

export async function GET(request: Request) {
  const guard = await learnerRequest(request, limiter);
  if (!guard.ok) return guard.response;
  try {
    const result = await scheduleFor(guard.ctx.db);
    return result ? v1Ok(result) : v1Error("NOT_FOUND", "No saved plan yet.", 404);
  } catch (error) {
    logFailure("GET /api/v1/me/schedule", error);
    return v1Error("SERVER_ERROR", "Your schedule couldn't be loaded.", 500);
  }
}
