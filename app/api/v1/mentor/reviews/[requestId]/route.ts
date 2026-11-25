import { decideMentorReview, MentorError } from "lib/learning/persistence/mentor.server";
import { parseMentorDecision, parseRequestId } from "lib/learning/persistence/parse";
import { learnerRequest, logFailure, v1Error, v1Ok } from "lib/learning/persistence/v1.server";
import { createSharedRateLimiter } from "lib/security/rateLimitStore";

/**
 * POST /api/v1/mentor/reviews/:requestId (B6): a mentor's decision, once per request, with
 * feedback the learner sees. "demonstrated" records mastery (source "reviewed"); "not_yet"
 * changes nothing else. Recorded with the mentor's id and time (append-only audit trail).
 */
export const dynamic = "force-dynamic";
const limiter = createSharedRateLimiter("v1-mentor-decision", { limit: 60, windowMs: 10 * 60 * 1000 });

const STATUS = { NOT_FOUND: 404, NOT_ELIGIBLE: 403, CONFLICT: 409, INVALID_INPUT: 400 } as const;

export async function POST(request: Request, { params }: { params: Promise<{ requestId: string }> }) {
  const { requestId } = await params;
  const guard = await learnerRequest(request, limiter, { json: true, maxBytes: 8 * 1024 });
  if (!guard.ok) return guard.response;
  const id = parseRequestId(requestId);
  if (id === null) return v1Error("NOT_FOUND", "Not found.", 404);
  const parsed = parseMentorDecision(guard.ctx.body);
  if (!parsed.ok) return v1Error("INVALID_INPUT", parsed.message, 400);
  try {
    return v1Ok(await decideMentorReview(guard.ctx.db, id, parsed.value.decision, parsed.value.feedback));
  } catch (error) {
    if (error instanceof MentorError) return v1Error(error.code === "NOT_ELIGIBLE" ? "FORBIDDEN" : error.code, error.message, STATUS[error.code]);
    logFailure("POST /api/v1/mentor/reviews/:id", error);
    return v1Error("SERVER_ERROR", "The decision couldn't be saved.", 500);
  }
}
