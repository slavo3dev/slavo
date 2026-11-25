import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { MentorQueueResponse } from "../api/contracts";
import { getLesson } from "../content/lessons";
import { getSkill } from "../curriculum/skills";
import { todayInTimeZone } from "../curriculum/dates";
import { skillStatuses } from "../progression/compose";
import { serverLessonSource } from "./issuer.server";
import { LearnerDataError, loadActivePlan, loadRecord } from "./learner.server";

/**
 * Mentor assessment (B6) for skills whose unseen recall questions ran out. All calls run on the
 * signed-in user's own client: the database functions check that the caller is a listed mentor
 * (private.mentors, set by the owner in the SQL editor) and keep an append-only audit trail of
 * requests and decisions. No service role.
 */

export class MentorError extends Error {
  constructor(readonly code: "NOT_FOUND" | "NOT_ELIGIBLE" | "CONFLICT" | "INVALID_INPUT", message: string) {
    super(message);
  }
}

/** The learner asks for a review. Only for a skill the server sees as needing one (pool exhausted). */
export async function requestMentorReview(db: SupabaseClient, skillId: string, note: string | undefined): Promise<{ requestId: number; replayed: boolean }> {
  const active = await loadActivePlan(db);
  if (!active) throw new MentorError("NOT_FOUND", "No saved plan yet.");
  const record = await loadRecord(db, active);
  const status = skillStatuses(active.plan, record, todayInTimeZone(active.plan.timeZone), serverLessonSource).find((entry) => entry.skillId === skillId);
  if (!status) throw new MentorError("NOT_FOUND", "That skill isn't in your plan.");
  if (status.state !== "needs_mentor_review") throw new MentorError("NOT_ELIGIBLE", "A mentor review is for a lesson whose new questions have run out.");
  const { data, error } = await db.rpc("request_mentor_review", { p_skill_id: skillId, p_note: note ?? null });
  if (error) {
    if (error.code === "55000") throw new MentorError("CONFLICT", "This skill is already demonstrated.");
    if (error.code === "22023") throw new MentorError("NOT_ELIGIBLE", "A mentor review needs a mastery check you've taken.");
    throw new LearnerDataError(error.code, error.message);
  }
  return data as { requestId: number; replayed: boolean };
}

/** Open requests for a mentor; anyone else gets NOT_FOUND (the page doesn't exist for them). */
export async function mentorQueue(db: SupabaseClient): Promise<MentorQueueResponse> {
  const { data, error } = await db.rpc("mentor_queue");
  if (error) {
    if (error.code === "P0002") throw new MentorError("NOT_FOUND", "Not found.");
    throw new LearnerDataError(error.code, error.message);
  }
  const rows = (data ?? []) as Omit<MentorQueueResponse["requests"][number], "skillTitle" | "lessonTitle">[];
  return {
    requests: rows.map((row) => ({
      ...row,
      requestId: Number(row.requestId),
      skillTitle: getSkill(row.skillId)?.title ?? row.skillId,
      lessonTitle: getLesson(row.lessonId)?.title ?? row.lessonId,
    })),
  };
}

export async function decideMentorReview(db: SupabaseClient, requestId: number, decision: "demonstrated" | "not_yet", feedback: string): Promise<{ requestId: number; decision: string }> {
  const { data, error } = await db.rpc("decide_mentor_review", { p_request_id: requestId, p_decision: decision, p_feedback: feedback });
  if (error) {
    if (error.code === "P0002") throw new MentorError("NOT_FOUND", "Not found.");
    if (error.code === "55000") throw new MentorError("CONFLICT", "This request already has a decision.");
    if (error.code === "42501") throw new MentorError("NOT_ELIGIBLE", "You can't decide your own request.");
    if (error.code === "22023") throw new MentorError("INVALID_INPUT", "Choose a decision and write feedback for the learner.");
    throw new LearnerDataError(error.code, error.message);
  }
  return data as { requestId: number; decision: string };
}
