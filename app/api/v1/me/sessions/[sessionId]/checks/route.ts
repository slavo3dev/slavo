import type { CheckResponse } from "lib/learning/api/contracts";
import { checkFeedback } from "lib/learning/persistence/learner.server";
import { isUuid, parseCheck } from "lib/learning/persistence/parse";
import { dbErrorResponse, learnerRequest, logFailure, v1Error, v1Ok } from "lib/learning/persistence/v1.server";
import { createSharedRateLimiter } from "lib/security/rateLimitStore";

/**
 * POST /api/v1/me/sessions/:sessionId/checks: one answer to one knowledge check. Graded in the
 * database (`submit_knowledge_check`) against server-only keys; the client sends the option it
 * chose and nothing else. Each call is a new attempt; the explanation and right answer come
 * only when the answer is right or from the second attempt.
 */
export const dynamic = "force-dynamic";
const limiter = createSharedRateLimiter("v1-checks", { limit: 300, windowMs: 10 * 60 * 1000 });

export async function POST(request: Request, { params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const guard = await learnerRequest(request, limiter, { json: true, maxBytes: 1024 });
  if (!guard.ok) return guard.response;
  if (!isUuid(sessionId)) return v1Error("NOT_FOUND", "Not found.", 404);
  const parsed = parseCheck(guard.ctx.body);
  if (!parsed.ok) return v1Error("INVALID_INPUT", parsed.message, 400);
  const { lessonId, lessonVersion, checkId, optionId } = parsed.value;
  const { data, error } = await guard.ctx.db.rpc("submit_knowledge_check", { p_session_id: sessionId, p_lesson_id: lessonId, p_lesson_version: lessonVersion, p_check_id: checkId, p_option_id: optionId });
  if (error) {
    if (error.code !== "P0002" && error.code !== "22023" && error.code !== "55000") logFailure("POST checks", error);
    return dbErrorResponse(error);
  }
  const graded = data as { correct: boolean; attempt: number; revealed: boolean; correctOptionId?: string };
  const text = checkFeedback(lessonId, lessonVersion, checkId, optionId, graded.revealed);
  const response: CheckResponse = {
    correct: graded.correct,
    attempt: graded.attempt,
    revealed: graded.revealed,
    feedback: text.feedback,
    ...(text.explanation ? { explanation: text.explanation } : {}),
    ...(graded.correctOptionId ? { correctOptionId: graded.correctOptionId } : {}),
  };
  return v1Ok(response);
}
