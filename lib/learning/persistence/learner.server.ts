import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { VerifiedUser } from "lib/auth/requestIdentity";
import type { ActivePlanResponse, SessionProgress, TodayResponse } from "../api/contracts";
import { getLesson } from "../content/lessons";
import { addDaysIso, todayInTimeZone } from "../curriculum/dates";
import type { Plan } from "../curriculum/types";
import { buildSessionScript, buildToday } from "../microlearning/assemble";
import type { PlayerScript } from "../microlearning/player";
import { issueSession, serverLessonSource } from "./issuer.server";
import type { SessionRequirement } from "./requirements";

/**
 * Learner-side reads and writes for the v1 routes (Phase 02B.2 Part B). Every query runs on
 * the learner's own client (`supabaseAsLearner`): RLS limits it to their rows, and the
 * verified tables can only be written by the database's verifying functions, so what we read
 * back can be trusted. The only service-role use is the issuer, for issuing a session.
 */

export class LearnerDataError extends Error {
  constructor(readonly code: string | undefined, message = "learner data error") {
    super(message);
  }
}

const must = <T>(result: { data: T | null; error: { code?: string; message: string } | null }): T => {
  if (result.error) throw new LearnerDataError(result.error.code, result.error.message);
  return result.data as T;
};

// ── Profile ─────────────────────────────────────────────────────────────

export interface LearnerProfileRecord {
  profession_id: string;
  role_level: string | null;
  career_objective: string | null;
  outcomes: string[];
  coding_preference: string;
  session_minutes: number | null;
  study_days: string[];
  time_zone: string;
  learning_goal: string | null;
}

const PROFILE_COLUMNS = "profession_id, role_level, career_objective, outcomes, coding_preference, session_minutes, study_days, time_zone, learning_goal";

export async function loadProfile(db: SupabaseClient): Promise<LearnerProfileRecord | null> {
  const rows = must(await db.from("learner_profiles").select(PROFILE_COLUMNS).limit(1));
  return (rows as LearnerProfileRecord[])[0] ?? null;
}

/**
 * Insert or update the learner's own profile row. `user_id` is never sent: the column default
 * (auth.uid()) and the RLS policies bind it to the verified learner.
 */
export async function saveProfile(db: SupabaseClient, user: VerifiedUser, fields: Partial<LearnerProfileRecord>): Promise<void> {
  const updated = must(await db.from("learner_profiles").update({ ...fields, updated_at: new Date().toISOString() }).eq("user_id", user.id).select("user_id"));
  if ((updated as unknown[]).length) return;
  const inserted = await db.from("learner_profiles").insert(fields);
  if (inserted.error?.code === "23505") {
    must(await db.from("learner_profiles").update({ ...fields, updated_at: new Date().toISOString() }).eq("user_id", user.id));
    return;
  }
  must(inserted);
}

// ── Plan ────────────────────────────────────────────────────────────────

export async function loadActivePlan(db: SupabaseClient): Promise<ActivePlanResponse | null> {
  const plans = must(await db.from("learning_plans").select("id, status, current_revision_id").eq("status", "active").limit(1)) as { id: string; status: ActivePlanResponse["status"]; current_revision_id: string | null }[];
  const active = plans[0];
  if (!active?.current_revision_id) return null;
  const revisions = must(await db.from("plan_revisions").select("id, revision, versions, plan, effective_from").eq("id", active.current_revision_id).limit(1)) as { id: string; revision: number; versions: ActivePlanResponse["versions"]; plan: Plan; effective_from: string }[];
  const revision = revisions[0];
  if (!revision) return null;
  return { planId: active.id, revisionId: revision.id, revision: revision.revision, status: active.status, versions: revision.versions, plan: revision.plan, effectiveFrom: revision.effective_from };
}

// ── Sessions ────────────────────────────────────────────────────────────

export interface SessionRecord {
  id: string;
  local_date: string;
  status: "issued" | "completed" | "superseded";
  requirements: SessionRequirement[];
  script: PlayerScript | null;
}

export async function loadSession(db: SupabaseClient, sessionId: string): Promise<SessionRecord | null> {
  const rows = must(await db.from("scheduled_sessions").select("id, local_date, status, requirements, script").eq("id", sessionId).limit(1)) as SessionRecord[];
  return rows[0] ?? null;
}

/** How far back a learner may open (and so issue) an earlier study day, for catching up. */
export const CATCH_UP_DAYS = 14;

/**
 * Today (or another date) for the learner's saved plan. A past or current study day within
 * the catch-up window is issued (idempotent; the stored script is served from then on). A
 * future day is shown as a preview only, with no session id, so nothing is issued early.
 */
export async function todayFor(db: SupabaseClient, user: VerifiedUser, requestedDate: string | null, now: Date = new Date()): Promise<TodayResponse | null> {
  const active = await loadActivePlan(db);
  if (!active) return null;
  const { plan } = active;
  const today = todayInTimeZone(plan.timeZone, now);
  const date = requestedDate ?? today;
  const session = buildToday(plan, date, serverLessonSource);
  const base = { today, session };
  if (session.state !== "scheduled") return { ...base, script: null, sessionId: null, status: "none", progress: null };

  const issuable = date <= today && date >= addDaysIso(today, -CATCH_UP_DAYS);
  if (!issuable) return { ...base, script: buildSessionScript(plan, date, serverLessonSource), sessionId: null, status: "none", progress: null };

  const issued = await issueSession({ user, revisionId: active.revisionId, plan, date });
  if (!issued) return { ...base, script: null, sessionId: null, status: "none", progress: null };
  const record = await loadSession(db, issued.sessionId);
  if (!record) throw new LearnerDataError("P0002", "issued session not readable");
  const script = record.script ?? issued.script;
  return { ...base, script, sessionId: record.id, status: record.status === "completed" ? "completed" : "issued", progress: await progressFor(db, record.id, script) };
}

/** The learner's recorded activity for a session, keyed by the script's block ids. */
export async function progressFor(db: SupabaseClient, sessionId: string, script: PlayerScript): Promise<SessionProgress> {
  const [checks, evidence, reflections] = await Promise.all([
    db.from("knowledge_check_results").select("lesson_id, check_id, attempt, correct, revealed").eq("session_id", sessionId),
    db.from("exercise_evidence").select("block_id, items_done, note").eq("session_id", sessionId),
    db.from("reflections").select("text").eq("session_id", sessionId),
  ]);
  const checkRows = must(checks) as { lesson_id: string; check_id: string; attempt: number; correct: boolean; revealed: boolean }[];
  const evidenceRows = must(evidence) as { block_id: string; items_done: number; note: string | null }[];
  const reflectionRows = must(reflections) as { text: string }[];

  const texts: Record<string, string> = {};
  const progress: SessionProgress = { checks: {}, items: {}, written: [], texts };
  for (const block of script.steps.flatMap((step) => step.blocks)) {
    if (block.type === "knowledge_check") {
      const rows = checkRows.filter((row) => row.lesson_id === block.lessonId && row.check_id === block.checkId);
      if (rows.length) progress.checks[block.id] = { attempts: Math.max(...rows.map((row) => row.attempt)), correct: rows.some((row) => row.correct), revealed: rows.some((row) => row.revealed) };
    }
    if (block.type === "reflection" && reflectionRows[0]) {
      progress.written.push(block.id);
      texts[block.id] = reflectionRows[0].text;
    }
  }
  for (const row of evidenceRows) {
    progress.items[row.block_id] = row.items_done;
    if (row.note) {
      progress.written.push(row.block_id);
      texts[row.block_id] = row.note;
    }
  }
  return progress;
}

/** Feedback text for a graded answer, from the server-side library (never stored, never logged). */
export function checkFeedback(lessonId: string, lessonVersion: string, checkId: string, optionId: string, revealed: boolean): { feedback: string; explanation?: string } {
  const lesson = getLesson(lessonId);
  if (!lesson || lesson.version !== lessonVersion) return { feedback: "This lesson was updated since this session was issued, so detailed feedback isn't available." };
  const check = lesson.sections.flatMap((section) => section.blocks).find((block) => block.type === "knowledge_check" && block.id === checkId);
  if (!check || check.type !== "knowledge_check") return { feedback: "" };
  const option = check.options.find((entry) => entry.id === optionId);
  return { feedback: option?.feedback ?? "", ...(revealed ? { explanation: check.explanation } : {}) };
}

/** Requirement for one block of an issued session, if the block belongs to it. */
export function requirementFor(session: SessionRecord, blockId: string): SessionRequirement | undefined {
  return session.requirements.find((entry) => entry.block_id === blockId);
}

// ── Progress and reviews ────────────────────────────────────────────────

const allPlanDays = (plan: Plan) => plan.months.flatMap((month) => month.weeks.flatMap((week) => week.days));

/**
 * Completion, consistency and milestones, kept separate (none implies mastery). Mastery and
 * recall signals join this in B3. Elapsed time is never counted.
 */
export async function progressSummary(db: SupabaseClient, now: Date = new Date()): Promise<import("../api/contracts").ProgressResponse | null> {
  const active = await loadActivePlan(db);
  if (!active) return null;
  const { plan } = active;
  const today = todayInTimeZone(plan.timeZone, now);
  const sessions = must(await db.from("scheduled_sessions").select("id, local_date, status").eq("plan_id", active.planId)) as { id: string; local_date: string; status: string }[];
  const completed = sessions.filter((entry) => entry.status === "completed");
  const tasks = completed.length
    ? (must(await db.from("task_occurrences").select("session_id, kind, skill_id, part_index, part_of, status").in("session_id", completed.map((entry) => entry.id))) as { session_id: string; kind: string; skill_id: string | null; part_index: number | null; part_of: number | null; status: string }[])
    : [];
  const lessonsCompleted = new Set(tasks.filter((task) => task.status === "completed" && task.kind === "practice" && task.skill_id && (task.part_index === null || task.part_index === task.part_of)).map((task) => task.skill_id)).size;
  const studyDays = allPlanDays(plan).filter((day) => !day.buffer && day.tasks.length > 0);
  const since = addDaysIso(today, -27);
  const dateOf = new Map(completed.map((entry) => [entry.id, entry.local_date]));
  const checkedIn = new Set(tasks.filter((task) => task.kind === "milestone_check" && task.status === "completed").map((task) => dateOf.get(task.session_id) as string));
  return {
    completion: { sessionsCompleted: completed.length, sessionsScheduledToDate: studyDays.filter((day) => day.date <= today).length, lessonsCompleted },
    consistency: { activeDaysLast28: new Set(completed.filter((entry) => entry.local_date >= since && entry.local_date <= today).map((entry) => entry.local_date)).size, studyDaysLast28: studyDays.filter((day) => day.date >= since && day.date <= today).length },
    milestones: plan.months.map((month) => ({ month: month.index + 1, milestone: month.milestone, date: month.endDate, checkedIn: [...checkedIn].some((date) => date >= month.startDate && date <= month.endDate) })),
  };
}

export async function reviewsBetween(db: SupabaseClient, from: string | null, to: string | null): Promise<import("../api/contracts").ReviewItem[]> {
  let query = db.from("review_schedules").select("skill_id, lesson_id, lesson_version, due_date, offset_days, status").order("due_date", { ascending: true }).limit(500);
  if (from) query = query.gte("due_date", from);
  if (to) query = query.lte("due_date", to);
  const rows = must(await query) as { skill_id: string; lesson_id: string; lesson_version: string; due_date: string; offset_days: number; status: "due" | "done" | "skipped" }[];
  return rows.map((row) => ({ skillId: row.skill_id, lessonId: row.lesson_id, lessonVersion: row.lesson_version, dueDate: row.due_date, offsetDays: row.offset_days, status: row.status }));
}
