import { errorResponse, readGuardedJson } from "lib/learning/assessment/http.server";
import { previewErrorStatus, previewRoadmap } from "lib/learning/curriculum/service.server";
import { MAX_PLAN_BODY_BYTES, parsePlanRequest } from "lib/learning/curriculum/validate";
import { createSharedRateLimiter } from "lib/security/rateLimitStore";

/**
 * POST /api/plans/roadmap: the PDF roadmap of an unsaved plan preview. Takes
 * exactly what /api/plans/preview takes and regenerates the same plan from
 * the signed placement, so the PDF matches what the learner sees. Nothing is
 * stored; the PDF says it's an unsaved preview.
 */
export const dynamic = "force-dynamic";

const limiter = createSharedRateLimiter("plan-roadmap", { limit: 20, windowMs: 10 * 60 * 1000 });

export async function POST(request: Request) {
  const read = await readGuardedJson(request, limiter, MAX_PLAN_BODY_BYTES);
  if (!read.ok) return read.response;
  const parsed = parsePlanRequest(read.body);
  if (!parsed.ok) return errorResponse("INVALID_INPUT", parsed.message, 400);
  const result = previewRoadmap(parsed.value);
  if (!result.ok) return errorResponse(result.code, result.message, previewErrorStatus[result.code]);
  return new Response(result.pdf.buffer as ArrayBuffer, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${result.fileName}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
