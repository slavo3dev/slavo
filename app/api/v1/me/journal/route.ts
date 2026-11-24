import { journalFor } from "lib/learning/persistence/learner.server";
import { learnerRequest, logFailure, v1Error, v1Ok } from "lib/learning/persistence/v1.server";
import { createSharedRateLimiter } from "lib/security/rateLimitStore";

/** GET /api/v1/me/journal: the learner's own explanations, notes and reflections. Private: never shared, logged or sent to AI. */
export const dynamic = "force-dynamic";
const limiter = createSharedRateLimiter("v1-journal", { limit: 240, windowMs: 10 * 60 * 1000 });

export async function GET(request: Request) {
  const guard = await learnerRequest(request, limiter);
  if (!guard.ok) return guard.response;
  try {
    const result = await journalFor(guard.ctx.db);
    return result ? v1Ok(result) : v1Error("NOT_FOUND", "No saved plan yet.", 404);
  } catch (error) {
    logFailure("GET /api/v1/me/journal", error);
    return v1Error("SERVER_ERROR", "This couldn't be loaded.", 500);
  }
}
