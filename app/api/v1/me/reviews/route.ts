import { reviewsBetween } from "lib/learning/persistence/learner.server";
import { parseDateParam } from "lib/learning/persistence/parse";
import { learnerRequest, logFailure, v1Error, v1Ok } from "lib/learning/persistence/v1.server";
import { createSharedRateLimiter } from "lib/security/rateLimitStore";

/** GET /api/v1/me/reviews?from=&to=: the learner's spaced reviews, created on verified completion. */
export const dynamic = "force-dynamic";
const limiter = createSharedRateLimiter("v1-reviews", { limit: 240, windowMs: 10 * 60 * 1000 });

export async function GET(request: Request) {
  const guard = await learnerRequest(request, limiter);
  if (!guard.ok) return guard.response;
  const params = new URL(request.url).searchParams;
  const from = parseDateParam(params.get("from"));
  const to = parseDateParam(params.get("to"));
  if (!from.ok || !to.ok) return v1Error("INVALID_INPUT", "Enter valid dates.", 400);
  try {
    return v1Ok({ reviews: await reviewsBetween(guard.ctx.db, from.value, to.value) });
  } catch (error) {
    logFailure("GET /api/v1/me/reviews", error);
    return v1Error("SERVER_ERROR", "Your reviews couldn't be loaded.", 500);
  }
}
