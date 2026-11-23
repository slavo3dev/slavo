import { IssueError } from "lib/learning/persistence/issuer.server";
import { todayFor } from "lib/learning/persistence/learner.server";
import { parseDateParam } from "lib/learning/persistence/parse";
import { dbErrorResponse, learnerRequest, logFailure, v1Error, v1Ok } from "lib/learning/persistence/v1.server";
import { createSharedRateLimiter } from "lib/security/rateLimitStore";

/**
 * GET /api/v1/me/today?date=YYYY-MM-DD: the learner's session for a date (default: today in
 * the plan's time zone), issued on first request and served from the stored script after,
 * with the learner's verified progress merged in. Idempotent: issuing twice returns one session.
 */
export const dynamic = "force-dynamic";
const limiter = createSharedRateLimiter("v1-today", { limit: 240, windowMs: 10 * 60 * 1000 });

export async function GET(request: Request) {
  const guard = await learnerRequest(request, limiter);
  if (!guard.ok) return guard.response;
  const date = parseDateParam(new URL(request.url).searchParams.get("date"));
  if (!date.ok) return v1Error("INVALID_INPUT", date.message, 400);
  try {
    const today = await todayFor(guard.ctx.db, guard.ctx.user, date.value);
    return today ? v1Ok(today) : v1Error("NOT_FOUND", "No saved plan yet.", 404);
  } catch (error) {
    logFailure("GET /api/v1/me/today", error);
    if (error instanceof IssueError && error.code === "55000") return v1Error("CONFLICT", "Your plan changed. Reload to see today's session.", 409);
    return dbErrorResponse(error as { code?: string });
  }
}
