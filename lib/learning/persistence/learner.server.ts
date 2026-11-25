import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { VerifiedUser } from "lib/auth/requestIdentity";
import type { ActivePlanResponse, JournalResponse, MentorReviewStatus, ProgressResponse, ScheduleResponse, SessionProgress, SkillsResponse, TodayResponse } from "../api/contracts";
import { getLesson } from "../content/lessons";
import { addDaysIso, todayInTimeZone } from "../curriculum/dates";
import type { Plan } from "../curriculum/types";
import { buildSessionScript, buildToday } from "../microlearning/assemble";
import { explanationKey, type PlayerScript } from "../microlearning/player";
import { findRecallCheck } from "../content/model";
import { EMPTY_RECORD, roadmapTasks, skillStatuses, type LearnerRecord, type MasterySource, type RecallPurpose } from "../progression/compose";
import { adaptiveSchedule, behindDaysOf, dayKind, pendingWork, RESUME_WINDOW_DAYS, sessionDue } from "../progression/schedule";
import { composedPayload, issueComposedSession, serverLessonSource } from "./issuer.server";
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

async function sessionForDate(db: SupabaseClient, revisionId: string, date: string): Promise<SessionRecord | null> {
  const rows = must(await db.from("scheduled_sessions").select("id, local_date, status, requirements, script").eq("revision_id", revisionId).eq("local_date", date).limit(1)) as SessionRecord[];
  return rows[0] ?? null;
}

const NEW_WORK = new Set(["lesson", "practice", "review_lesson", "refresher", "project", "capstone", "milestone_check"]);

/**
 * The learner's verified record (B3): completed work, mastery, recall answers, open reviews and
 * explanations. Read as the learner (RLS); every one of these rows was written by a definer
 * function or the issuer, so it can be trusted without trusting the client.
 */
export async function loadRecord(db: SupabaseClient, active: ActivePlanResponse): Promise<LearnerRecord> {
  const [sessions, mastery, answers, reviews, journal] = await Promise.all([
    db.from("scheduled_sessions").select("id, revision_id, local_date, completed_at").eq("status", "completed").order("completed_at", { ascending: true }).limit(1000),
    db.from("skill_mastery").select("skill_id, source"),
    db.from("recall_results").select("skill_id, lesson_id, check_id, correct, counts, purpose, session_id, created_at").order("id", { ascending: true }).limit(5000),
    db.from("review_schedules").select("id, skill_id, lesson_id, step, due_date").eq("status", "due").not("step", "is", null).limit(1000),
    db.from("journal_entries").select("skill_id"),
  ]);
  const completed = must(sessions) as { id: string; revision_id: string; local_date: string; completed_at: string }[];
  if (!completed.length && !(must(mastery) as unknown[]).length) return EMPTY_RECORD;
  const occurrences = completed.length
    ? (must(await db.from("task_occurrences").select("session_id, task_key, kind, skill_id, part_index, part_of").eq("status", "completed").in("session_id", completed.map((entry) => entry.id))) as { session_id: string; task_key: string; kind: string; skill_id: string | null; part_index: number | null; part_of: number | null }[])
    : [];
  const order = new Map(completed.map((entry, index) => [entry.id, index]));
  const revisionOf = new Map(completed.map((entry) => [entry.id, entry.revision_id]));
  occurrences.sort((a, b) => (order.get(a.session_id) ?? 0) - (order.get(b.session_id) ?? 0));
  const completedTaskKeys = occurrences.filter((row) => revisionOf.get(row.session_id) === active.revisionId).map((row) => row.task_key);
  const finished: string[] = [];
  for (const row of occurrences) {
    if (row.kind === "practice" && row.skill_id && (row.part_index === null || row.part_index === row.part_of) && !finished.includes(row.skill_id)) finished.push(row.skill_id);
  }
  // Skills without a practice task (a refresher, say) count as finished once all their roadmap tasks are done.
  const done = new Set(completedTaskKeys);
  const bySkill = new Map<string, string[]>();
  for (const { task } of roadmapTasks(active.plan)) if (task.skillId && NEW_WORK.has(task.kind)) bySkill.set(task.skillId, [...(bySkill.get(task.skillId) ?? []), task.id]);
  for (const [skillId, ids] of bySkill) if (!finished.includes(skillId) && ids.every((id) => done.has(id)) && !active.plan.months.some((month) => month.weeks.some((week) => week.days.some((day) => day.tasks.some((task) => task.skillId === skillId && task.kind === "practice"))))) finished.push(skillId);
  return {
    completedTaskKeys,
    completedSkills: finished,
    mastery: (must(mastery) as { skill_id: string; source: MasterySource }[]).map((row) => ({ skillId: row.skill_id, source: row.source })),
    answers: (must(answers) as { skill_id: string; lesson_id: string; check_id: string; correct: boolean; counts: boolean; purpose: RecallPurpose; session_id: string; created_at: string }[]).map((row) => ({ skillId: row.skill_id, lessonId: row.lesson_id, checkId: row.check_id, correct: row.correct, counts: row.counts, purpose: row.purpose, sessionId: row.session_id, date: row.created_at })),
    reviews: (must(reviews) as { id: number; skill_id: string; lesson_id: string; step: number; due_date: string }[]).map((row) => ({ id: Number(row.id), skillId: row.skill_id, lessonId: row.lesson_id, step: row.step, dueDate: row.due_date })),
    explained: [...new Set((must(journal) as { skill_id: string }[]).map((row) => row.skill_id))],
  };
}

/** The Today summary's activities, from the script actually issued (not the roadmap's day). */
function sessionFromScript(roadmap: TodayResponse["session"], script: PlayerScript): TodayResponse["session"] {
  const KIND = { learn: "lesson", practice: "practice", recall: "spaced_review", reflect: "reflection" } as const;
  const steps = script.steps.filter((step) => !step.optional);
  const activities = steps.map((step) => ({
    id: step.id,
    stage: step.stage,
    kind: KIND[step.stage],
    title: step.title,
    minutes: step.minutes,
    availability: step.blocks.some((block) => block.type === "unavailable") ? ("outline" as const) : ("lesson" as const),
    safety: false,
    ...(step.lessonId ? { lessonId: step.lessonId } : {}),
  }));
  return {
    ...roadmap,
    plannedMinutes: activities.reduce((sum, activity) => sum + activity.minutes, 0),
    activities,
    stages: script.stages,
    reviews: (script.composition?.recall ?? []).map((item) => ({ skillId: item.skillId, title: item.title })),
    availability: { lesson: activities.filter((activity) => activity.availability === "lesson").length, outline: activities.filter((activity) => activity.availability === "outline").length, self_guided: 0 },
  };
}

/** Whether any work was saved for a session (an answer, evidence, explanation or reflection). */
async function hasSavedWork(db: SupabaseClient, sessionId: string): Promise<boolean> {
  const tables = ["exercise_evidence", "knowledge_check_results", "recall_results", "journal_entries", "reflections"] as const;
  const counts = await Promise.all(tables.map((table) => db.from(table).select("session_id", { count: "exact", head: true }).eq("session_id", sessionId)));
  for (const result of counts) if (result.error) throw new LearnerDataError(result.error.code, result.error.message);
  return counts.some((result) => (result.count ?? 0) > 0);
}

/**
 * B6 resume. A session from an earlier day (within RESUME_WINDOW_DAYS) that the learner started
 * (saved work) but didn't finish continues today, so nothing they did is lost. Also: a session
 * finished today (a resumed one) stands for today, so the day's time budget holds.
 */
async function carriedOverSession(db: SupabaseClient, active: ActivePlanResponse, today: string): Promise<{ session: SessionRecord; resumed: boolean } | null> {
  const since = addDaysIso(today, -RESUME_WINDOW_DAYS);
  const rows = must(
    await db.from("scheduled_sessions").select("id, local_date, status, requirements, script, completed_at").eq("revision_id", active.revisionId).gte("local_date", since).lt("local_date", today).in("status", ["issued", "completed"]).order("local_date", { ascending: false }).limit(10),
  ) as (SessionRecord & { completed_at: string | null })[];
  const finishedToday = rows.find((row) => row.status === "completed" && row.completed_at && todayInTimeZone(active.plan.timeZone, new Date(row.completed_at)) === today);
  if (finishedToday?.script) return { session: finishedToday, resumed: true };
  for (const row of rows) {
    if (row.status !== "issued" || !row.script) continue;
    // Only the latest unfinished session is resumed: an older one stays as it was (its work is kept in the journal).
    if (await hasSavedWork(db, row.id)) return { session: row, resumed: true };
    break;
  }
  return null;
}

/**
 * Today (or another date) for the learner's saved plan (B3, B6).
 *
 * - An issued session is always served as stored (immutable), whatever its date.
 * - Today: a session started on an earlier day and not finished is resumed (B6); otherwise, on a
 *   day that should hold a session, one is composed from the learner's verified record (recall
 *   first, remediation, gated new work) and issued once (concurrent requests get the same one).
 * - Catch-up (B6): buffer days hold a session when the learner is behind, and study days after
 *   the roadmap's end keep holding sessions while work remains. Unfinished work moves later;
 *   the initial roadmap's dates don't change.
 * - A missed past day is never issued late: today continues where the learner stopped.
 * - A future day is a roadmap preview with no session id.
 */
export async function todayFor(db: SupabaseClient, user: VerifiedUser, requestedDate: string | null, now: Date = new Date()): Promise<TodayResponse | null> {
  const active = await loadActivePlan(db);
  if (!active) return null;
  const { plan } = active;
  const today = todayInTimeZone(plan.timeZone, now);
  const date = requestedDate ?? today;
  const roadmap = buildToday(plan, date, serverLessonSource);
  const base = { today, session: roadmap };
  const serve = async (record: SessionRecord, fallback: PlayerScript, extra: Partial<NonNullable<TodayResponse["composition"]>> = {}): Promise<TodayResponse> => {
    const script = record.script ?? fallback;
    const composition = script.composition || Object.keys(extra).length ? { ...(script.composition ?? { version: "", recall: [], deferredReviews: 0, remediation: null, locked: [], behindDays: 0 }), ...extra } : undefined;
    return {
      ...base,
      session: { ...sessionFromScript(roadmap, script), date: record.local_date, state: "scheduled" },
      script,
      sessionId: record.id,
      status: record.status === "completed" ? "completed" : "issued",
      progress: await progressFor(db, record.id, script),
      ...(composition ? { composition } : {}),
    };
  };
  const nothing = (composition?: NonNullable<TodayResponse["composition"]>): TodayResponse => ({ ...base, script: null, sessionId: null, status: "none", progress: null, ...(composition ? { composition } : {}) });
  const emptyComposition = { version: "", recall: [], deferredReviews: 0, remediation: null, locked: [], behindDays: 0 };

  const existing = await sessionForDate(db, active.revisionId, date);
  if (existing?.script && existing.status !== "superseded") return serve(existing, existing.script);
  if (date > today) return roadmap.state === "scheduled" ? { ...base, script: buildSessionScript(plan, date, serverLessonSource), sessionId: null, status: "none", progress: null } : nothing();
  if (date < today) return roadmap.state === "scheduled" ? nothing({ ...emptyComposition, missed: true }) : nothing();

  const carried = await carriedOverSession(db, active, today);
  if (carried) return serve(carried.session, carried.session.script as PlayerScript, carried.session.status === "issued" ? { resumed: { from: carried.session.local_date } } : {});

  const kind = dayKind(plan, today);
  if (kind === "rest") return nothing();
  const record = await loadRecord(db, active);
  if (!sessionDue(plan, record, today)) {
    // A buffer day while on track, or the roadmap is done and no review is due.
    const done = pendingWork(plan, record).length === 0;
    return nothing(done || kind !== "roadmap" ? { ...emptyComposition, caughtUp: true, ...(done ? { roadmapComplete: true } : kind === "buffer" ? { freeDay: true } : {}) } : undefined);
  }
  const { composition, payload } = composedPayload(plan, record, today);
  const roadmapComplete = pendingWork(plan, record).length === 0;
  if (!payload) return nothing({ ...emptyComposition, version: composition.version, behindDays: composition.behindDays, caughtUp: true, ...(roadmapComplete ? { roadmapComplete: true } : {}) });
  const issued = await issueComposedSession({ user, revisionId: active.revisionId, plan, date: today, payload });
  const stored = await loadSession(db, issued.sessionId);
  if (!stored) throw new LearnerDataError("P0002", "issued session not readable");
  return serve(stored, payload.script, { dayKind: kind === "roadmap" ? "roadmap" : "catch_up", ...(roadmapComplete ? { roadmapComplete: true } : {}) });
}

/** B6: the adaptive schedule from today (or tomorrow, when today's session is already issued). */
export async function scheduleFor(db: SupabaseClient, now: Date = new Date(), limit = 60): Promise<ScheduleResponse | null> {
  const active = await loadActivePlan(db);
  if (!active) return null;
  const { plan } = active;
  const today = todayInTimeZone(plan.timeZone, now);
  const [record, todays] = await Promise.all([loadRecord(db, active), sessionForDate(db, active.revisionId, today)]);
  let issued: { date: string; taskIds: string[] } | undefined;
  if (todays && todays.status !== "superseded") {
    const rows = must(await db.from("task_occurrences").select("task_key").eq("session_id", todays.id)) as { task_key: string }[];
    issued = { date: today, taskIds: rows.map((row) => row.task_key) };
  }
  const schedule = adaptiveSchedule(plan, record, issued ? addDaysIso(today, 1) : today, serverLessonSource, issued ? { issued } : {});
  const titleOf = (id: string) => plan.skills.find((skill) => skill.skillId === id)?.title ?? id;
  return {
    version: schedule.version,
    from: schedule.from,
    plannedEndDate: schedule.plannedEndDate,
    projectedEndDate: schedule.projectedEndDate,
    behindDays: behindDaysOf(plan, record, today),
    remainingSessions: schedule.remainingSessions,
    complete: schedule.complete,
    assumesMentorReview: schedule.assumesMentorReview.map((skillId) => ({ skillId, title: titleOf(skillId) })),
    sessions: schedule.sessions.slice(0, limit),
    truncated: schedule.sessions.length > limit,
  };
}

/** The learner's recorded activity for a session, keyed by the script's block ids. */
export async function progressFor(db: SupabaseClient, sessionId: string, script: PlayerScript): Promise<SessionProgress> {
  const [checks, evidence, reflections, recall, journal] = await Promise.all([
    db.from("knowledge_check_results").select("lesson_id, check_id, attempt, correct, revealed").eq("session_id", sessionId),
    db.from("exercise_evidence").select("block_id, items_done, note").eq("session_id", sessionId),
    db.from("reflections").select("text").eq("session_id", sessionId),
    db.from("recall_results").select("block_id, lesson_id, lesson_version, check_id, option_id, correct, counts").eq("session_id", sessionId),
    db.from("journal_entries").select("block_id, explanation").eq("session_id", sessionId),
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
  const recallState: NonNullable<SessionProgress["recall"]> = {};
  for (const row of must(recall) as { block_id: string; lesson_id: string; lesson_version: string; check_id: string; option_id: string; correct: boolean; counts: boolean }[]) {
    const detail = recallFeedback(row.lesson_id, row.lesson_version, row.check_id);
    recallState[row.block_id] = { optionId: row.option_id, correct: row.correct, counts: row.counts, ...detail };
  }
  for (const row of must(journal) as { block_id: string; explanation: Record<string, string> }[]) {
    for (const [promptId, text] of Object.entries(row.explanation)) if (typeof text === "string") texts[explanationKey(row.block_id, promptId)] = text;
  }
  progress.recall = recallState;
  return progress;
}

/** The answer and explanation for an answered recall question (one attempt, so always revealed). */
export function recallFeedback(lessonId: string, lessonVersion: string, checkId: string): { correctOptionId?: string; explanation?: string } {
  const lesson = getLesson(lessonId);
  if (!lesson || lesson.version !== lessonVersion) return {};
  const check = findRecallCheck(lesson, checkId);
  return check ? { correctOptionId: check.answer, explanation: check.explanation } : {};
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
export async function progressSummary(db: SupabaseClient, now: Date = new Date()): Promise<ProgressResponse | null> {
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
    ...(await signalsFor(db, active, today)),
  };
}

/** Part B: mastery, recall and review signals, each from its own verified table. */
async function signalsFor(db: SupabaseClient, active: ActivePlanResponse, today: string): Promise<Pick<ProgressResponse, "mastery" | "recall" | "reviews" | "behindDays">> {
  const record = await loadRecord(db, active);
  const statuses = skillStatuses(active.plan, record, today, serverLessonSource);
  const since = addDaysIso(today, -27);
  const recent = record.answers.filter((answer) => answer.date.slice(0, 10) >= since);
  const open = [...record.reviews].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const done = new Set(record.completedTaskKeys);
  const behind = new Set(roadmapTasks(active.plan).filter(({ date, task }) => date < today && NEW_WORK.has(task.kind) && !done.has(task.id) && !(task.skillId && record.completedSkills.includes(task.skillId))).map(({ date }) => date)).size;
  return {
    mastery: {
      demonstrated: statuses.filter((entry) => entry.state === "demonstrated").length,
      credited: statuses.filter((entry) => entry.state === "credited").length,
      practiseAgain: statuses.filter((entry) => entry.state === "practise_again").length,
      needsMentorReview: statuses.filter((entry) => entry.state === "needs_mentor_review").length,
      totalSkills: statuses.length,
    },
    recall: { answered: record.answers.length, correctFirstTry: record.answers.filter((answer) => answer.correct).length, last28Answered: recent.length, last28Correct: recent.filter((answer) => answer.correct).length },
    reviews: { due: open.filter((review) => review.dueDate <= today).length, refreshDue: new Set(open.filter((review) => review.dueDate <= today).map((review) => review.skillId)).size, nextDue: open.find((review) => review.dueDate > today)?.dueDate ?? null },
    behindDays: behind,
  };
}

/** Every skill of the saved plan with its state and, when locked, what it waits for. */
export async function skillsFor(db: SupabaseClient, now: Date = new Date()): Promise<SkillsResponse | null> {
  const active = await loadActivePlan(db);
  if (!active) return null;
  const today = todayInTimeZone(active.plan.timeZone, now);
  const [record, mentor] = await Promise.all([loadRecord(db, active), mentorStatuses(db)]);
  const titleOf = (id: string) => active.plan.skills.find((skill) => skill.skillId === id)?.title ?? id;
  const monthOf = (id: string) => (active.plan.skills.find((skill) => skill.skillId === id)?.month ?? 0) + 1;
  return {
    skills: skillStatuses(active.plan, record, today, serverLessonSource).map((entry) => ({
      skillId: entry.skillId,
      title: entry.title,
      month: monthOf(entry.skillId),
      safety: entry.safety,
      gating: entry.gating,
      state: entry.state,
      lockedBy: entry.lockedBy.map((id) => ({ skillId: id, title: titleOf(id) })),
      recommendedAfter: entry.recommendedAfter.map((id) => ({ skillId: id, title: titleOf(id) })),
      refreshDue: entry.refreshDue,
      masteryAttempts: entry.masteryAttempts,
      ...(mentor.has(entry.skillId) ? { mentorReview: mentor.get(entry.skillId) } : {}),
    })),
  };
}

/** B6: the latest mentor review request per skill, with its decision once made. Read as the learner (RLS). */
export async function mentorStatuses(db: SupabaseClient): Promise<Map<string, MentorReviewStatus>> {
  const [requests, decisions] = await Promise.all([
    db.from("mentor_review_requests").select("id, skill_id, created_at").order("id", { ascending: true }).limit(500),
    db.from("mentor_review_decisions").select("request_id, decision, feedback, created_at").limit(500),
  ]);
  const decided = new Map((must(decisions) as { request_id: number; decision: "demonstrated" | "not_yet"; feedback: string; created_at: string }[]).map((row) => [Number(row.request_id), row]));
  const out = new Map<string, MentorReviewStatus>();
  for (const row of must(requests) as { id: number; skill_id: string; created_at: string }[]) {
    const decision = decided.get(Number(row.id));
    out.set(row.skill_id, decision ? { status: decision.decision, requestedAt: row.created_at, decidedAt: decision.created_at, feedback: decision.feedback } : { status: "requested", requestedAt: row.created_at });
  }
  return out;
}

/** The learner's journal: their explanations, notes and reflections, newest first. Private. */
export async function journalFor(db: SupabaseClient): Promise<JournalResponse> {
  const [journal, evidence, reflections, sessions] = await Promise.all([
    db.from("journal_entries").select("session_id, skill_id, lesson_id, explanation, updated_at").order("updated_at", { ascending: false }).limit(200),
    db.from("exercise_evidence").select("session_id, block_id, note").not("note", "is", null).limit(500),
    db.from("reflections").select("session_id, local_date, text").order("local_date", { ascending: false }).limit(200),
    db.from("scheduled_sessions").select("id, local_date").limit(1000),
  ]);
  const dateOf = new Map((must(sessions) as { id: string; local_date: string }[]).map((row) => [row.id, row.local_date]));
  const notes = must(evidence) as { session_id: string; block_id: string; note: string }[];
  const reflectionRows = must(reflections) as { session_id: string | null; local_date: string; text: string }[];
  const entries = (must(journal) as { session_id: string; skill_id: string; lesson_id: string; explanation: Record<string, string> }[]).map((row) => ({
    sessionId: row.session_id,
    date: dateOf.get(row.session_id) ?? "",
    skillId: row.skill_id,
    lessonId: row.lesson_id,
    title: getLesson(row.lesson_id)?.title ?? row.lesson_id,
    explanation: row.explanation,
    notes: notes.filter((note) => note.session_id === row.session_id).map((note) => ({ blockId: note.block_id, text: note.note })),
    reflection: reflectionRows.find((reflection) => reflection.session_id === row.session_id)?.text ?? null,
  }));
  const withEntry = new Set(entries.map((entry) => entry.sessionId));
  return {
    entries: entries.sort((a, b) => b.date.localeCompare(a.date)),
    reflections: reflectionRows.filter((row) => row.session_id && !withEntry.has(row.session_id)).map((row) => ({ sessionId: row.session_id as string, date: row.local_date, text: row.text })),
  };
}

export async function reviewsBetween(db: SupabaseClient, from: string | null, to: string | null): Promise<import("../api/contracts").ReviewItem[]> {
  let query = db.from("review_schedules").select("skill_id, lesson_id, lesson_version, due_date, offset_days, status").order("due_date", { ascending: true }).limit(500);
  if (from) query = query.gte("due_date", from);
  if (to) query = query.lte("due_date", to);
  const rows = must(await query) as { skill_id: string; lesson_id: string; lesson_version: string; due_date: string; offset_days: number; status: "due" | "done" | "skipped" }[];
  return rows.map((row) => ({ skillId: row.skill_id, lessonId: row.lesson_id, lessonVersion: row.lesson_version, dueDate: row.due_date, offsetDays: row.offset_days, status: row.status }));
}
