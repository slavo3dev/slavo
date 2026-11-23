import { loadSession } from "lib/learning/persistence/learner.server";
import { isUuid, parseReflection } from "lib/learning/persistence/parse";
import { dbErrorResponse, learnerRequest, logFailure, v1Error, v1Ok } from "lib/learning/persistence/v1.server";
import { createSharedRateLimiter } from "lib/security/rateLimitStore";

/**
 * PUT /api/v1/me/sessions/:sessionId/reflection: the session's reflection (one per session;
 * saving again replaces it). Private: never sent to AI, analytics or logs.
 */
export const dynamic = "force-dynamic";
const limiter = createSharedRateLimiter("v1-reflection", { limit: 120, windowMs: 10 * 60 * 1000 });

export async function PUT(request: Request, { params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const guard = await learnerRequest(request, limiter, { json: true, maxBytes: 4096 });
  if (!guard.ok) return guard.response;
  if (!isUuid(sessionId)) return v1Error("NOT_FOUND", "Not found.", 404);
  const parsed = parseReflection(guard.ctx.body);
  if (!parsed.ok) return v1Error("INVALID_INPUT", parsed.message, 400);
  const { db, user } = guard.ctx;
  try {
    const session = await loadSession(db, sessionId);
    if (!session) return v1Error("NOT_FOUND", "Not found.", 404);
    if (session.status !== "issued") return v1Error("SESSION_CLOSED", "This session is already completed or was replaced.", 409);
    const requirement = session.requirements.find((entry) => entry.kind === "reflection");
    const min = requirement && "min_length" in requirement ? requirement.min_length : 1;
    if (parsed.value.text.length < min) return v1Error("INVALID_INPUT", `Write at least ${min} characters.`, 400);

    const updated = await db.from("reflections").update({ text: parsed.value.text, updated_at: new Date().toISOString() }).eq("user_id", user.id).eq("session_id", sessionId).select("id");
    if (updated.error) return dbErrorResponse(updated.error);
    if (!(updated.data ?? []).length) {
      const inserted = await db.from("reflections").insert({ session_id: sessionId, local_date: session.local_date, text: parsed.value.text });
      if (inserted.error?.code === "23505") {
        const retry = await db.from("reflections").update({ text: parsed.value.text, updated_at: new Date().toISOString() }).eq("user_id", user.id).eq("session_id", sessionId);
        if (retry.error) return dbErrorResponse(retry.error);
      } else if (inserted.error) return dbErrorResponse(inserted.error);
    }
    return v1Ok({ saved: true });
  } catch (error) {
    logFailure("PUT reflection", error);
    return dbErrorResponse(error as { code?: string });
  }
}
