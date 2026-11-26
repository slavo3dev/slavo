import { MAX_MESSAGES_BODY_BYTES, mentorChatMessages, parseMentorMessages, resolveLessonContext } from "lib/ai/learningMentor.server";
import { mentorCompletion } from "lib/ai/mentor.server";
import { checkMentorBudget } from "lib/ai/mentorLimits.server";
import type { AiMentorMessagesResponse } from "lib/learning/api/contracts";
import { learnerRequest, logFailure, v1Error, v1Ok } from "lib/learning/persistence/v1.server";
import { createSharedRateLimiter } from "lib/security/rateLimitStore";

/**
 * POST /api/v1/me/ai-mentor/messages (B7): one AI Learning Mentor answer. The learner's bounded
 * conversation comes in the body; the lesson context is resolved on the server from a session
 * the learner owns. Shares /mentor's per-learner limits, model and deadline. Stores nothing and
 * writes nothing: an answer can't award mastery or unlock a lesson. Logs no learner text.
 */
export const dynamic = "force-dynamic";
// Same as /api/answerByAi: the OpenAI call stops at 50 s, retries and waits included.
export const maxDuration = 60;
const limiter = createSharedRateLimiter("v1-ai-mentor-messages", { limit: 60, windowMs: 10 * 60 * 1000 });

const UNAVAILABLE = "The AI Mentor couldn't answer just now. Please try again in a moment.";

export async function POST(request: Request) {
  const guard = await learnerRequest(request, limiter, { json: true, maxBytes: MAX_MESSAGES_BODY_BYTES });
  if (!guard.ok) return guard.response;
  const parsed = parseMentorMessages(guard.ctx.body);
  if (!parsed.ok) return v1Error("INVALID_INPUT", parsed.message, 400);

  let resolved = null;
  if (parsed.value.context) {
    try {
      resolved = await resolveLessonContext(guard.ctx.db, parsed.value.context);
    } catch (error) {
      logFailure("POST /api/v1/me/ai-mentor/messages", error);
      return v1Error("SERVER_ERROR", "Something went wrong. Please try again.", 500);
    }
    if (!resolved) return v1Error("NOT_FOUND", "Not found.", 404);
  }

  // Counted only for a valid request, so a malformed one doesn't spend the learner's budget.
  const budget = await checkMentorBudget(guard.ctx.user.id);
  if (!budget.ok) {
    return v1Error("RATE_LIMITED", "You've asked a lot of questions in a short time. Please wait a little and try again.", 429, { "Retry-After": String(budget.retryAfterSeconds) });
  }

  const completion = await mentorCompletion(mentorChatMessages(parsed.value.messages, resolved));
  if (!completion.ok) return v1Error("AI_UNAVAILABLE", UNAVAILABLE, 503);
  const data: AiMentorMessagesResponse = { answer: completion.answer, cutShort: completion.cutShort };
  return v1Ok(data);
}
