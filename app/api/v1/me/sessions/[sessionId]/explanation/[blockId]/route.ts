import { isBlockId, isUuid, parseExplanation } from "lib/learning/persistence/parse";
import { dbErrorResponse, learnerRequest, logFailure, v1Error, v1Ok } from "lib/learning/persistence/v1.server";
import { createSharedRateLimiter } from "lib/security/rateLimitStore";

/**
 * PUT /api/v1/me/sessions/:sessionId/explanation/:blockId: the learner's "explain your work"
 * answers (Part B). Saved by `submit_explanation` while the session is open; the database
 * checks the block belongs to the session and the lengths. Never logged, never sent to AI.
 */
export const dynamic = "force-dynamic";
const limiter = createSharedRateLimiter("v1-explanation", { limit: 240, windowMs: 10 * 60 * 1000 });

export async function PUT(request: Request, { params }: { params: Promise<{ sessionId: string; blockId: string }> }) {
  const { sessionId, blockId } = await params;
  const guard = await learnerRequest(request, limiter, { json: true, maxBytes: 8 * 1024 });
  if (!guard.ok) return guard.response;
  if (!isUuid(sessionId) || !isBlockId(blockId)) return v1Error("NOT_FOUND", "Not found.", 404);
  const parsed = parseExplanation(guard.ctx.body);
  if (!parsed.ok) return v1Error("INVALID_INPUT", parsed.message, 400);
  const { error } = await guard.ctx.db.rpc("submit_explanation", { p_session_id: sessionId, p_block_id: blockId, p_answers: parsed.value.answers });
  if (error) {
    if (!["P0002", "22023", "55000"].includes(error.code ?? "")) logFailure("PUT explanation", error);
    return dbErrorResponse(error);
  }
  return v1Ok({ saved: true });
}
