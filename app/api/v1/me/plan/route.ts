import type { SavePlanResponse } from "lib/learning/api/contracts";
import { todayInTimeZone } from "lib/learning/curriculum/dates";
import { planErrorStatus, planWithClaims } from "lib/learning/curriculum/service.server";
import { IssueError, issuePlan } from "lib/learning/persistence/issuer.server";
import { loadActivePlan, saveProfile } from "lib/learning/persistence/learner.server";
import { parseSavePlan } from "lib/learning/persistence/parse";
import { learnerRequest, logFailure, v1Error, v1Ok } from "lib/learning/persistence/v1.server";
import { createSharedRateLimiter } from "lib/security/rateLimitStore";

/**
 * GET /api/v1/me/plan: the active plan, its current revision and pinned versions.
 * POST /api/v1/me/plan: saves a plan from the server-signed placement handoff (never a
 * client-sent score), as a new append-only revision. Idempotent by `clientEventId`.
 * Completed history is never rewritten: a new revision takes effect from today.
 */
export const dynamic = "force-dynamic";
const readLimiter = createSharedRateLimiter("v1-plan-read", { limit: 240, windowMs: 10 * 60 * 1000 });
const writeLimiter = createSharedRateLimiter("v1-plan-write", { limit: 20, windowMs: 10 * 60 * 1000 });

export async function GET(request: Request) {
  const guard = await learnerRequest(request, readLimiter);
  if (!guard.ok) return guard.response;
  try {
    const active = await loadActivePlan(guard.ctx.db);
    return active ? v1Ok(active) : v1Error("NOT_FOUND", "No saved plan yet.", 404);
  } catch (error) {
    logFailure("GET /api/v1/me/plan", error);
    return v1Error("SERVER_ERROR", "Your plan couldn't be loaded.", 500);
  }
}

export async function POST(request: Request) {
  const guard = await learnerRequest(request, writeLimiter, { json: true, maxBytes: 8192 });
  if (!guard.ok) return guard.response;
  const { db, user, body } = guard.ctx;
  const parsed = parseSavePlan(body);
  if (!parsed.ok) return v1Error("INVALID_INPUT", parsed.message, 400);
  const request_ = parsed.value;

  // A retry of a save that already happened returns it, even after the placement token expired.
  const prior = await db.from("plan_revisions").select("id, plan_id, revision").eq("client_event_id", request_.clientEventId).limit(1);
  if (prior.error) {
    logFailure("POST /api/v1/me/plan", prior.error);
    return v1Error("SERVER_ERROR", "Your plan couldn't be saved. Please try again.", 500);
  }
  const replay = (prior.data as { id: string; plan_id: string; revision: number }[])[0];
  if (replay) return v1Ok<SavePlanResponse>({ planId: replay.plan_id, revisionId: replay.id, revision: replay.revision, replayed: true });

  const generated = planWithClaims(request_);
  if (!generated.ok) return v1Error(generated.code === "NOT_CONFIGURED" ? "NOT_READY" : "INVALID_INPUT", generated.message, planErrorStatus[generated.code]);
  if (!generated.data.fits) return v1Error("PLAN_NO_FIT", "This schedule doesn't fit the plan. Choose one of the options first.", 409);
  const { plan } = generated.data;
  const { claims } = generated;

  try {
    const existing = await loadActivePlan(db);
    const replan = existing?.plan.trackId === plan.trackId;
    const today = todayInTimeZone(plan.timeZone);
    const effectiveFrom = replan && today > plan.startDate ? today : plan.startDate;

    await saveProfile(db, user, {
      profession_id: claims.profile.profession,
      role_level: request_.plan.roleLevel,
      career_objective: request_.plan.objective,
      outcomes: request_.plan.outcomes,
      coding_preference: claims.profile.codingPreference,
      session_minutes: request_.plan.sessionMinutes,
      study_days: request_.plan.studyDays,
      time_zone: request_.plan.timeZone,
      learning_goal: request_.learningGoal,
    });

    const saved = await issuePlan({
      user,
      plan,
      placement: { blueprint_version: claims.blueprintVersion, bank_version: claims.bankVersion, starting_level: claims.startingLevel, skills: claims.skills, item_ids: [] },
      reason: replan ? "replan" : "initial",
      // Engine inputs without free text (the goal stays in the profile only).
      inputs: { profile: request_.profile, plan: request_.plan },
      effectiveFrom,
      clientEventId: request_.clientEventId,
    });
    const data: SavePlanResponse = saved;
    return v1Ok(data, saved.replayed ? 200 : 201);
  } catch (error) {
    logFailure("POST /api/v1/me/plan", error);
    if (error instanceof IssueError && error.code === "22023") return v1Error("INVALID_INPUT", "That plan couldn't be saved.", 400);
    return v1Error("SERVER_ERROR", "Your plan couldn't be saved. Please try again.", 500);
  }
}
