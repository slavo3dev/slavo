import { loadSession, requirementFor } from "lib/learning/persistence/learner.server";
import { isBlockId, isUuid, parseEvidence } from "lib/learning/persistence/parse";
import { dbErrorResponse, learnerRequest, logFailure, v1Error, v1Ok } from "lib/learning/persistence/v1.server";
import { createSharedRateLimiter } from "lib/security/rateLimitStore";

/**
 * PUT /api/v1/me/sessions/:sessionId/evidence/:blockId: practice evidence for one block of an
 * open session (criteria ticked, items done, flashcards rated, a project or recall note).
 * Self-assessed and formative; never mastery. Saving again replaces the earlier evidence, so a
 * retry with the same body is harmless.
 */
export const dynamic = "force-dynamic";
const limiter = createSharedRateLimiter("v1-evidence", { limit: 300, windowMs: 10 * 60 * 1000 });

export async function PUT(request: Request, { params }: { params: Promise<{ sessionId: string; blockId: string }> }) {
  const { sessionId, blockId } = await params;
  const guard = await learnerRequest(request, limiter, { json: true, maxBytes: 8192 });
  if (!guard.ok) return guard.response;
  if (!isUuid(sessionId) || !isBlockId(blockId)) return v1Error("NOT_FOUND", "Not found.", 404);
  const parsed = parseEvidence(guard.ctx.body);
  if (!parsed.ok) return v1Error("INVALID_INPUT", parsed.message, 400);
  const { db, user } = guard.ctx;
  try {
    const session = await loadSession(db, sessionId);
    if (!session) return v1Error("NOT_FOUND", "Not found.", 404);
    if (session.status !== "issued") return v1Error("SESSION_CLOSED", "This session is already completed or was replaced.", 409);
    const requirement = requirementFor(session, blockId);
    if (!requirement || requirement.kind !== parsed.value.kind) return v1Error("INVALID_INPUT", "That activity isn't part of this session.", 400);
    if ("count" in requirement && parsed.value.itemsDone > requirement.count) return v1Error("INVALID_INPUT", "More items than this activity has.", 400);

    const fields = { items_done: parsed.value.itemsDone, note: parsed.value.note ?? null, updated_at: new Date().toISOString() };
    const updated = await db.from("exercise_evidence").update(fields).eq("user_id", user.id).eq("session_id", sessionId).eq("block_id", blockId).select("id");
    if (updated.error) return dbErrorResponse(updated.error);
    if (!(updated.data ?? []).length) {
      const inserted = await db.from("exercise_evidence").insert({ session_id: sessionId, block_id: blockId, kind: parsed.value.kind, items_done: fields.items_done, note: fields.note });
      if (inserted.error?.code === "23505") {
        const retry = await db.from("exercise_evidence").update(fields).eq("user_id", user.id).eq("session_id", sessionId).eq("block_id", blockId);
        if (retry.error) return dbErrorResponse(retry.error);
      } else if (inserted.error) return dbErrorResponse(inserted.error);
    }
    return v1Ok({ blockId, itemsDone: fields.items_done, saved: true });
  } catch (error) {
    logFailure("PUT evidence", error);
    return dbErrorResponse(error as { code?: string });
  }
}
