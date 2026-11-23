import type { ProfileResponse } from "lib/learning/api/contracts";
import { loadProfile, saveProfile, type LearnerProfileRecord } from "lib/learning/persistence/learner.server";
import { parseProfileUpdate } from "lib/learning/persistence/parse";
import { learnerRequest, logFailure, v1Error, v1Ok } from "lib/learning/persistence/v1.server";
import { createSharedRateLimiter } from "lib/security/rateLimitStore";

/**
 * GET /api/v1/me/profile: the learner's saved onboarding answers and personal goal.
 * PUT /api/v1/me/profile: `{ clientEventId, learningGoal }`. Schedule and track changes go
 * through a new plan (POST /api/v1/me/plan), so the plan and profile never disagree.
 */
export const dynamic = "force-dynamic";
const limiter = createSharedRateLimiter("v1-profile", { limit: 120, windowMs: 10 * 60 * 1000 });

const toResponse = (row: LearnerProfileRecord): ProfileResponse => ({
  professionId: row.profession_id,
  roleLevel: row.role_level,
  careerObjective: row.career_objective,
  outcomes: row.outcomes,
  codingPreference: row.coding_preference,
  sessionMinutes: row.session_minutes,
  studyDays: row.study_days,
  timeZone: row.time_zone,
  learningGoal: row.learning_goal,
});

export async function GET(request: Request) {
  const guard = await learnerRequest(request, limiter);
  if (!guard.ok) return guard.response;
  try {
    const row = await loadProfile(guard.ctx.db);
    return row ? v1Ok(toResponse(row)) : v1Error("NOT_FOUND", "No saved profile yet. Save a plan first.", 404);
  } catch (error) {
    logFailure("GET /api/v1/me/profile", error);
    return v1Error("SERVER_ERROR", "Your profile couldn't be loaded.", 500);
  }
}

export async function PUT(request: Request) {
  const guard = await learnerRequest(request, limiter, { json: true, maxBytes: 2048 });
  if (!guard.ok) return guard.response;
  const parsed = parseProfileUpdate(guard.ctx.body);
  if (!parsed.ok) return v1Error("INVALID_INPUT", parsed.message, 400);
  try {
    if (!(await loadProfile(guard.ctx.db))) return v1Error("NOT_FOUND", "No saved profile yet. Save a plan first.", 404);
    await saveProfile(guard.ctx.db, guard.ctx.user, { learning_goal: parsed.value.learningGoal });
    const row = await loadProfile(guard.ctx.db);
    return v1Ok(toResponse(row as LearnerProfileRecord));
  } catch (error) {
    logFailure("PUT /api/v1/me/profile", error);
    return v1Error("SERVER_ERROR", "Your goal couldn't be saved.", 500);
  }
}
