import { MentorError, requestMentorReview } from "lib/learning/persistence/mentor.server";
import { isSkillId, parseMentorRequest } from "lib/learning/persistence/parse";
import { learnerRequest, logFailure, v1Error, v1Ok } from "lib/learning/persistence/v1.server";
import { createSharedRateLimiter } from "lib/security/rateLimitStore";

/**
 * POST /api/v1/me/skills/:skillId/mentor-review (B6): ask a mentor to assess a lesson whose
 * unseen recall questions ran out. The learner consents to share that lesson's explanation and
 * their note with the mentor. One open request per skill; a repeat returns the open one.
 */
export const dynamic = "force-dynamic";
const limiter = createSharedRateLimiter("v1-mentor-request", { limit: 20, windowMs: 10 * 60 * 1000 });

const STATUS = { NOT_FOUND: 404, NOT_ELIGIBLE: 409, CONFLICT: 409, INVALID_INPUT: 400 } as const;

export async function POST(request: Request, { params }: { params: Promise<{ skillId: string }> }) {
  const { skillId } = await params;
  const guard = await learnerRequest(request, limiter, { json: true, maxBytes: 4 * 1024 });
  if (!guard.ok) return guard.response;
  if (!isSkillId(skillId)) return v1Error("NOT_FOUND", "Not found.", 404);
  const parsed = parseMentorRequest(guard.ctx.body);
  if (!parsed.ok) return v1Error("INVALID_INPUT", parsed.message, 400);
  try {
    return v1Ok(await requestMentorReview(guard.ctx.db, skillId, parsed.value.note));
  } catch (error) {
    if (error instanceof MentorError) return v1Error(error.code, error.message, STATUS[error.code]);
    logFailure("POST mentor-review", error);
    return v1Error("SERVER_ERROR", "Your request couldn't be sent.", 500);
  }
}
