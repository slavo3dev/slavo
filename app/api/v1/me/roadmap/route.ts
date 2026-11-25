import { todayInTimeZone } from "lib/learning/curriculum/dates";
import { loadActivePlan, progressSummary, scheduleFor } from "lib/learning/persistence/learner.server";
import { serverLessonSource } from "lib/learning/persistence/issuer.server";
import { learnerRequest, logFailure, v1Error } from "lib/learning/persistence/v1.server";
import { roadmapPdf } from "lib/learning/roadmap/roadmap";
import { createSharedRateLimiter } from "lib/security/rateLimitStore";

/**
 * GET /api/v1/me/roadmap: the saved plan's PDF (same generator as the preview). B6: part 1 is
 * the adaptive schedule from the learner's progress; part 2 the initial roadmap, labelled as such.
 */
export const dynamic = "force-dynamic";
const limiter = createSharedRateLimiter("v1-roadmap", { limit: 30, windowMs: 10 * 60 * 1000 });

export async function GET(request: Request) {
  const guard = await learnerRequest(request, limiter);
  if (!guard.ok) return guard.response;
  try {
    const active = await loadActivePlan(guard.ctx.db);
    if (!active) return v1Error("NOT_FOUND", "No saved plan yet.", 404);
    const [schedule, progress] = await Promise.all([scheduleFor(guard.ctx.db, new Date(), 1000), progressSummary(guard.ctx.db)]);
    const saved = schedule && progress
      ? {
          generatedOn: todayInTimeZone(active.plan.timeZone),
          progress: { lessonsCompleted: progress.completion.lessonsCompleted, demonstrated: (progress.mastery?.demonstrated ?? 0) + (progress.mastery?.credited ?? 0), totalSkills: progress.mastery?.totalSkills ?? active.plan.skills.length },
          schedule,
        }
      : undefined;
    const pdf = roadmapPdf(active.plan, serverLessonSource, saved);
    return new Response(pdf as unknown as BodyInit, {
      headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="slavo-roadmap-${active.plan.trackId}-${active.plan.startDate}.pdf"`, "Cache-Control": "no-store" },
    });
  } catch (error) {
    logFailure("GET /api/v1/me/roadmap", error);
    return v1Error("SERVER_ERROR", "Your roadmap couldn't be created.", 500);
  }
}
