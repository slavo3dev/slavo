import type { RecallAnswerResponse } from "lib/learning/api/contracts";
import { loadSession, recallFeedback } from "lib/learning/persistence/learner.server";
import { isUuid, parseRecall } from "lib/learning/persistence/parse";
import { dbErrorResponse, learnerRequest, logFailure, v1Error, v1Ok } from "lib/learning/persistence/v1.server";
import { createSharedRateLimiter } from "lib/security/rateLimitStore";

/**
 * POST /api/v1/me/sessions/:sessionId/recall: the single answer to one recall question of an
 * issued session (Part B). Graded in the database (`submit_recall`) against server-only keys;
 * the database also decides whether the answer counts as independent evidence. A repeat returns
 * the recorded result: there's no second attempt.
 */
export const dynamic = "force-dynamic";
const limiter = createSharedRateLimiter("v1-recall", { limit: 300, windowMs: 10 * 60 * 1000 });

export async function POST(request: Request, { params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const guard = await learnerRequest(request, limiter, { json: true, maxBytes: 1024 });
  if (!guard.ok) return guard.response;
  if (!isUuid(sessionId)) return v1Error("NOT_FOUND", "Not found.", 404);
  const parsed = parseRecall(guard.ctx.body);
  if (!parsed.ok) return v1Error("INVALID_INPUT", parsed.message, 400);
  const { data, error } = await guard.ctx.db.rpc("submit_recall", { p_session_id: sessionId, p_block_id: parsed.value.blockId, p_option_id: parsed.value.optionId });
  if (error) {
    if (!["P0002", "22023", "55000"].includes(error.code ?? "")) logFailure("POST recall", error);
    return dbErrorResponse(error);
  }
  const graded = data as { correct: boolean; counts: boolean; correctOptionId: string; replayed: boolean };
  const session = await loadSession(guard.ctx.db, sessionId).catch(() => null);
  const requirement = session?.requirements.find((entry) => entry.block_id === parsed.value.blockId);
  const detail = requirement?.kind === "recall" ? recallFeedback(requirement.lesson_id, requirement.lesson_version, requirement.check_id) : {};
  const response: RecallAnswerResponse = { correct: graded.correct, counts: graded.counts, correctOptionId: graded.correctOptionId, explanation: detail.explanation ?? "", replayed: graded.replayed };
  return v1Ok(response);
}
