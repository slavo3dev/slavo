import type { CompleteResponse } from "lib/learning/api/contracts";
import { isUuid, parseComplete } from "lib/learning/persistence/parse";
import { dbErrorResponse, learnerRequest, logFailure, v1Error, v1Ok } from "lib/learning/persistence/v1.server";
import { createSharedRateLimiter } from "lib/security/rateLimitStore";

/**
 * POST /api/v1/me/sessions/:sessionId/complete: `{ clientEventId }` only. No done flag, score
 * or duration: the database (`complete_session`) checks the recorded evidence against the
 * issued requirements and writes the completion and reviews in one transaction. Idempotent.
 */
export const dynamic = "force-dynamic";
const limiter = createSharedRateLimiter("v1-complete", { limit: 60, windowMs: 10 * 60 * 1000 });

export async function POST(request: Request, { params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const guard = await learnerRequest(request, limiter, { json: true, maxBytes: 512 });
  if (!guard.ok) return guard.response;
  if (!isUuid(sessionId)) return v1Error("NOT_FOUND", "Not found.", 404);
  const parsed = parseComplete(guard.ctx.body);
  if (!parsed.ok) return v1Error("INVALID_INPUT", parsed.message, 400);
  const { data, error } = await guard.ctx.db.rpc("complete_session", { p_session_id: sessionId, p_client_event_id: parsed.value.clientEventId });
  if (error) {
    if (!["P0002", "55000", "23505"].includes(error.code ?? "")) logFailure("POST complete", error);
    return dbErrorResponse(error);
  }
  const result = data as { status: "completed" | "incomplete"; replayed?: boolean; missing?: string[]; demonstrated?: string[]; reviews?: { skillId: string; recalled: boolean }[] };
  const response: CompleteResponse =
    result.status === "completed"
      ? { status: "completed", replayed: Boolean(result.replayed), ...(result.replayed ? {} : { demonstrated: result.demonstrated ?? [], reviews: result.reviews ?? [] }) }
      : { status: "incomplete", missing: result.missing ?? [] };
  return v1Ok(response);
}
