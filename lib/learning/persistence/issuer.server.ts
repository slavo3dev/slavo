import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { VerifiedUser } from "lib/auth/requestIdentity";
import type { Plan, PlanDay } from "../curriculum/types";
import { getLesson, lessonContentForSkill } from "../content/lessons";
import { findCheck, findRecallCheck } from "../content/model";
import { buildSessionScript, type LessonSource } from "../microlearning/assemble";
import type { PlayerScript } from "../microlearning/player";
import { composeDay, type LearnerRecord } from "../progression/compose";
import { buildComposedScript } from "../progression/script";
import { adaptiveSchedule, originalDates } from "../progression/schedule";
import { addDaysIso } from "../curriculum/dates";
import { composedReviews, composedTasks, requirementsFor, reviewsFor, tasksFor } from "./requirements";

/**
 * The curriculum issuer (Phase 02B.1, approved in report 17 §10, decision 2).
 *
 * The only code that writes ISSUED learning records: placements, plans, plan revisions,
 * scheduled sessions, task occurrences and answer keys. It holds the service-role key, and
 * uses it for exactly two database functions, `issue_plan` and `issue_session`, which only
 * the service role may execute. The owner is always the verified request identity passed
 * in by the caller; never a user id from a request body.
 *
 * Ordinary learner operations (reading their plan, answering checks, saving evidence,
 * completing a session) never come here: they use `supabaseAsLearner`, under RLS.
 *
 * Called by the `/api/v1/me/*` routes (Phase 02B.2 Part B), which stay off unless
 * `LEARNING_PERSISTENCE_ENABLED=true`; production needs the owner's approval for that.
 */

let client: SupabaseClient | null = null;

/** The issuer's own service-role client, used for nothing but the two issuing functions. */
function issuerClient(): SupabaseClient {
  if (client) return client;
  const url = process.env.NEXT_PUBLIC_SUPPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("The curriculum issuer is not configured.");
  client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  return client;
}

type Rpc = (fn: "issue_plan" | "issue_session", args: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string; code?: string } | null }>;
const defaultRpc: Rpc = async (fn, args) => {
  const { data, error } = await issuerClient().rpc(fn, args);
  return { data, error };
};

export class IssueError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message);
  }
}

export const serverLessonSource: LessonSource = { forSkill: lessonContentForSkill };

export interface PlacementRecord {
  blueprint_version: string;
  bank_version: string;
  starting_level: "foundations" | "building" | "intermediate";
  skills: Record<string, "skip" | "review" | "learn">;
  item_ids: string[];
}

export interface IssuePlanInput {
  user: Pick<VerifiedUser, "id">;
  plan: Plan;
  /** A verified placement (from the server-signed handoff), recorded with the plan. */
  placement?: PlacementRecord;
  reason: "initial" | "schedule_change" | "replan" | "content_update";
  /** Engine inputs without free text. */
  inputs: Record<string, unknown>;
  /** Work before this date stays as history. */
  effectiveFrom: string;
  /** Idempotency: the same id returns the revision it created (migration 0700). */
  clientEventId: string;
}

export async function issuePlan(input: IssuePlanInput, rpc: Rpc = defaultRpc): Promise<{ planId: string; revisionId: string; revision: number; replayed: boolean }> {
  const { plan } = input;
  const { data, error } = await rpc("issue_plan", {
    p_user_id: input.user.id,
    p_track_id: plan.trackId,
    p_start_date: plan.startDate,
    p_end_date: plan.endDate,
    p_time_zone: plan.timeZone,
    p_placement: input.placement ?? null,
    p_reason: input.reason,
    p_inputs: input.inputs,
    p_versions: plan.versions,
    p_plan: plan,
    p_effective_from: input.effectiveFrom,
    p_client_event_id: input.clientEventId,
  });
  if (error) throw new IssueError("The plan could not be saved.", error.code);
  return data as { planId: string; revisionId: string; revision: number; replayed: boolean };
}

export interface CheckKey {
  lesson_id: string;
  lesson_version: string;
  check_id: string;
  option_ids: string[];
  answer_option_id: string;
  /** Practice checks and recall questions are kept apart (migration 0700). */
  purpose: "practice" | "recall";
}

/** Answer keys for the checks and recall questions in a script, from the lesson library. Server-only. */
export function checkKeysFor(script: PlayerScript): CheckKey[] {
  const keys = new Map<string, CheckKey>();
  for (const block of script.steps.flatMap((step) => step.blocks)) {
    if (block.type !== "knowledge_check" && block.type !== "recall_check") continue;
    const lesson = getLesson(block.lessonId);
    if (!lesson || lesson.version !== block.lessonVersion) throw new IssueError(`Lesson ${block.lessonId} changed while issuing.`);
    const purpose = block.type === "recall_check" ? "recall" : "practice";
    const check = purpose === "recall" ? findRecallCheck(lesson, block.checkId) : findCheck(lesson, block.checkId);
    if (!check) throw new IssueError(`Check ${block.checkId} not found in ${block.lessonId}.`);
    keys.set(`${lesson.id}|${lesson.version}|${check.id}`, { lesson_id: lesson.id, lesson_version: lesson.version, check_id: check.id, option_ids: check.options.map((option) => option.id), answer_option_id: check.answer, purpose });
  }
  return [...keys.values()];
}

export interface IssueSessionInput {
  user: Pick<VerifiedUser, "id">;
  revisionId: string;
  /** The plan exactly as stored in that revision. */
  plan: Plan;
  /** Local date in the plan's time zone. */
  date: string;
}

export function sessionPayload(plan: Plan, date: string, lessons: LessonSource = serverLessonSource) {
  const day: PlanDay | undefined = plan.months.flatMap((month) => month.weeks.flatMap((week) => week.days)).find((entry) => entry.date === date);
  const script = buildSessionScript(plan, date, lessons);
  if (!day || !script) return null;
  return { day, script, requirements: requirementsFor(script), reviews: reviewsFor(day, lessons.forSkill), tasks: tasksFor(day, lessons.forSkill), checkKeys: checkKeysFor(script) };
}

/** Issues the session for `date`. Idempotent: the same revision and date return the same session. */
export async function issueSession(input: IssueSessionInput, rpc: Rpc = defaultRpc): Promise<{ sessionId: string; replayed: boolean; script: PlayerScript } | null> {
  const payload = sessionPayload(input.plan, input.date);
  if (!payload) return null;
  const { data, error } = await rpc("issue_session", {
    p_user_id: input.user.id,
    p_revision_id: input.revisionId,
    p_local_date: input.date,
    p_session_minutes: input.plan.session?.minutes ?? null,
    p_planned_minutes: payload.day.minutes,
    p_script_id: payload.script.id,
    p_requirements: payload.requirements,
    p_reviews: payload.reviews,
    p_tasks: payload.tasks,
    p_check_keys: payload.checkKeys,
    p_script: payload.script,
  });
  if (error) throw new IssueError("The session could not be issued.", error.code);
  return { ...(data as { sessionId: string; replayed: boolean }), script: payload.script };
}

/**
 * Part B: the session for `date`, composed from the roadmap and the learner's verified record
 * (recall first, remediation, gated new work). Returns null when there's nothing to do.
 */
export function composedPayload(plan: Plan, record: LearnerRecord, date: string, lessons: LessonSource = serverLessonSource) {
  const composition = composeDay(plan, record, date, lessons);
  const built = buildComposedScript(plan, composition, lessons);
  if (!built) return { composition, payload: null };
  // B6: store the adaptive projection with the session (the roadmap's dates stay the initial plan).
  const schedule = adaptiveSchedule(plan, record, addDaysIso(date, 1), lessons, { issued: { date, taskIds: composition.tasks.map((task) => task.id) } });
  const titleOf = (id: string) => plan.skills.find((skill) => skill.skillId === id)?.title ?? id;
  const script: PlayerScript = {
    ...built,
    composition: {
      ...(built.composition as NonNullable<PlayerScript["composition"]>),
      plannedEndDate: plan.endDate,
      projectedEndDate: schedule.projectedEndDate,
      checkNextSession: composition.checkNextSession.map((skillId) => ({ skillId, title: titleOf(skillId) })),
    },
  };
  const planned = originalDates(plan);
  const tasks = composedTasks(composition.tasks, lessons.forSkill).map((task) => ({ ...task, original_date: planned.get(task.task_key) ?? date }));
  return {
    composition,
    payload: { script, plannedMinutes: composition.minutes.total, requirements: requirementsFor(script), reviews: composedReviews(composition.tasks, lessons.forSkill), tasks, checkKeys: checkKeysFor(script) },
  };
}

export type ComposedPayload = NonNullable<ReturnType<typeof composedPayload>["payload"]>;

/** Issues a composed session. Idempotent per revision and date: a concurrent or repeated call returns the stored session. */
export async function issueComposedSession(input: { user: Pick<VerifiedUser, "id">; revisionId: string; plan: Plan; date: string; payload: ComposedPayload }, rpc: Rpc = defaultRpc): Promise<{ sessionId: string; replayed: boolean }> {
  const { payload } = input;
  const { data, error } = await rpc("issue_session", {
    p_user_id: input.user.id,
    p_revision_id: input.revisionId,
    p_local_date: input.date,
    p_session_minutes: input.plan.session?.minutes ?? null,
    p_planned_minutes: payload.plannedMinutes,
    p_script_id: payload.script.id,
    p_requirements: payload.requirements,
    p_reviews: payload.reviews,
    p_tasks: payload.tasks,
    p_check_keys: payload.checkKeys,
    p_script: payload.script,
  });
  if (error) throw new IssueError("The session could not be issued.", error.code);
  return data as { sessionId: string; replayed: boolean };
}
