/**
 * Catch-up, resume and the adaptive schedule (Phase 02B.2 Part B, B6).
 *
 * The plan's dates are the *initial roadmap*. Once a learner saves a plan, what they actually
 * study each day comes from `composeDay` (the next unfinished work in roadmap order), so a
 * missed day never loses work: it moves later. This module answers the calendar questions
 * around that:
 *
 *   - Which days can hold a session? Study weekdays from the start date, including the
 *     roadmap's buffer days when the learner is behind, and study days after the roadmap's
 *     last day while work remains (catch-up, up to `CATCH_UP_LIMIT_DAYS`).
 *   - The *adaptive schedule*: the remaining work laid onto the learner's coming study days
 *     within the session budget, by simulating `composeDay` day by day, and the projected
 *     completion date that follows from it.
 *
 * Pure and deterministic. The simulation assumes each session is done on its study day and
 * each mastery check passes; it never writes anything, and real sessions are still composed
 * from the verified record on the day.
 */
import { addDaysIso, daysBetween, weekdayOf } from "../curriculum/dates";
import type { Plan, PlanTask } from "../curriculum/types";
import type { Weekday } from "../onboarding/options";
import {
  composeDay,
  finalPart,
  isSafety,
  nextReviewStep,
  NEW_WORK_KINDS,
  PROGRESSION_VERSION,
  roadmapTasks,
  skillStatuses,
  type LearnerRecord,
  type LessonLookup,
} from "./compose";

/** Study days after the roadmap's last day that can still hold catch-up sessions. Mirrors issue_session (end_date + 366). */
export const CATCH_UP_LIMIT_DAYS = 366;
/** A session started on an earlier day, with recorded work, is resumed if it's at most this old. */
export const RESUME_WINDOW_DAYS = 14;

export type DayKind = "roadmap" | "buffer" | "after_end" | "rest";

const planDays = (plan: Plan) => plan.months.flatMap((month) => month.weeks.flatMap((week) => week.days));

/** The learner's study weekdays, from the roadmap's days (dates, not stored weekday names). */
export function studyWeekdays(plan: Plan): Set<Weekday> {
  return new Set(planDays(plan).map((day) => weekdayOf(day.date)));
}

/** What kind of day `date` is for this plan. */
export function dayKind(plan: Plan, date: string): DayKind {
  if (date < plan.startDate || date > addDaysIso(plan.endDate, CATCH_UP_LIMIT_DAYS)) return "rest";
  if (!studyWeekdays(plan).has(weekdayOf(date))) return "rest";
  if (date > plan.endDate) return "after_end";
  const day = planDays(plan).find((entry) => entry.date === date);
  return day && !day.buffer && day.tasks.length ? "roadmap" : "buffer";
}

/** New work not done yet, in roadmap order, with each task's original roadmap date. */
export function pendingWork(plan: Plan, record: LearnerRecord): { date: string; task: PlanTask }[] {
  const done = new Set(record.completedTaskKeys);
  const finished = new Set(record.completedSkills);
  return roadmapTasks(plan).filter(({ task }) => NEW_WORK_KINDS.has(task.kind) && !done.has(task.id) && !(task.skillId && finished.has(task.skillId)));
}

/** Roadmap study days before `date` whose new work isn't done yet. */
export function behindDaysOf(plan: Plan, record: LearnerRecord, date: string): number {
  return new Set(pendingWork(plan, record).filter((entry) => entry.date < date).map((entry) => entry.date)).size;
}

/** The initial roadmap's date for each task id. */
export function originalDates(plan: Plan): Map<string, string> {
  return new Map(roadmapTasks(plan).map(({ date, task }) => [task.id, date]));
}

/**
 * Whether `date` should get a session for this learner. Roadmap days always do. Buffer days do
 * only when the learner is behind (otherwise they stay free, as planned). Days after the
 * roadmap's end do while new work remains or reviews are due.
 */
export function sessionDue(plan: Plan, record: LearnerRecord, date: string): boolean {
  const kind = dayKind(plan, date);
  if (kind === "roadmap") return true;
  if (kind === "buffer") return behindDaysOf(plan, record, date) > 0;
  if (kind === "after_end") return pendingWork(plan, record).length > 0 || record.reviews.some((review) => review.dueDate <= date);
  return false;
}

export interface ScheduledItem {
  taskId: string;
  title: string;
  kind: PlanTask["kind"];
  minutes: number;
  skillId?: string;
  /** The task's day on the initial roadmap. */
  plannedDate: string;
}

export interface ScheduledSession {
  date: string;
  kind: Exclude<DayKind, "rest">;
  /** Minutes the composer expects, recall and reflection included. */
  minutes: number;
  /** Review items expected in the recall step. */
  reviews: number;
  /** Remediation ("Practise again") expected. */
  practiseAgain: string | null;
  items: ScheduledItem[];
}

export interface AdaptiveSchedule {
  version: string;
  from: string;
  /** The initial roadmap's last day. */
  plannedEndDate: string;
  /** The day the last remaining task is projected; null when the work can't all be placed. */
  projectedEndDate: string | null;
  /** Roadmap study days before `from` whose work isn't done. */
  behindDays: number;
  /** Study days the projection needs (sessions with new work). */
  remainingSessions: number;
  /** No new work remains. */
  complete: boolean;
  /** Skills waiting for a mentor review; the projection assumes they pass. */
  assumesMentorReview: string[];
  sessions: ScheduledSession[];
}

const MAX_SIMULATED_DAYS = 800;

/**
 * Lay the remaining work onto the learner's study days from `from`, within the session budget,
 * using the same composer as real sessions. `today` (optional) holds the task ids already
 * issued for a session on `from - 1` or on `from` that the record doesn't count as done yet;
 * they're treated as done there.
 */
export function adaptiveSchedule(plan: Plan, record: LearnerRecord, from: string, lessons: LessonLookup, options: { issued?: { date: string; taskIds: string[] } } = {}): AdaptiveSchedule {
  const tasksById = new Map(roadmapTasks(plan).map(({ task }) => [task.id, task]));
  const planned = originalDates(plan);
  const practiceSkills = new Set(roadmapTasks(plan).filter(({ task }) => task.kind === "practice" && task.skillId).map(({ task }) => task.skillId as string));
  const skillTasks = new Map<string, string[]>();
  for (const { task } of roadmapTasks(plan)) if (task.skillId && NEW_WORK_KINDS.has(task.kind)) skillTasks.set(task.skillId, [...(skillTasks.get(task.skillId) ?? []), task.id]);

  const statuses = skillStatuses(plan, record, from, lessons);
  const assumesMentorReview = statuses.filter((status) => status.state === "needs_mentor_review").map((status) => status.skillId);
  let nextId = -1;
  const sim = {
    completedTaskKeys: [...record.completedTaskKeys],
    completedSkills: [...record.completedSkills],
    mastery: [...record.mastery, ...assumesMentorReview.map((skillId) => ({ skillId, source: "reviewed" as const }))],
    answers: [...record.answers],
    reviews: [...record.reviews],
    explained: [...record.explained],
  };

  const finishTasks = (ids: string[], date: string) => {
    for (const id of ids) {
      if (!sim.completedTaskKeys.includes(id)) sim.completedTaskKeys.push(id);
      const task = tasksById.get(id);
      if (!task?.skillId) continue;
      const skillId = task.skillId;
      const finishesLesson = task.kind === "practice" ? finalPart(task) : !practiceSkills.has(skillId) && (skillTasks.get(skillId) ?? []).every((key) => sim.completedTaskKeys.includes(key));
      if (finishesLesson && !sim.completedSkills.includes(skillId)) {
        sim.completedSkills.push(skillId);
        // Assumed: the mastery check passes; the first review is due the next day.
        sim.mastery.push({ skillId, source: "demonstrated" });
        const lesson = lessons.forSkill(skillId);
        if (lesson) sim.reviews.push({ id: (nextId -= 1), skillId, lessonId: lesson.id, step: 0, dueDate: addDaysIso(date, 1) });
      }
    }
  };
  if (options.issued) finishTasks(options.issued.taskIds, options.issued.date);

  const sessions: ScheduledSession[] = [];
  let projectedEndDate: string | null = null;
  const last = addDaysIso(plan.endDate, CATCH_UP_LIMIT_DAYS);
  let date = from;
  for (let step = 0; step < MAX_SIMULATED_DAYS && date <= last; step += 1, date = addDaysIso(date, 1)) {
    if (!pendingWork(plan, sim).length) break;
    if (!sessionDue(plan, sim, date)) continue;
    const day = composeDay(plan, sim, date, lessons);
    if (day.remediation) sim.mastery.push({ skillId: day.remediation.skillId, source: "demonstrated" });
    for (const item of day.recall) {
      // Assumed: each review is recalled; the ladder moves up from the day it's done.
      sim.reviews = sim.reviews.filter((review) => review.id !== item.reviewId);
      const next = nextReviewStep(item.step, true, isSafety(plan, item.skillId));
      if (next) sim.reviews.push({ id: (nextId -= 1), skillId: item.skillId, lessonId: item.lesson.id, step: next.step, dueDate: addDaysIso(date, next.offsetDays) });
    }
    if (!day.tasks.length) continue;
    finishTasks(
      day.tasks.map((task) => task.id),
      date,
    );
    const kind = dayKind(plan, date) as ScheduledSession["kind"];
    sessions.push({
      date,
      kind,
      minutes: day.minutes.total,
      reviews: day.recall.length,
      practiseAgain: day.remediation?.skillId ?? null,
      items: day.tasks.map((task) => ({ taskId: task.id, title: task.title, kind: task.kind, minutes: task.minutes, ...(task.skillId ? { skillId: task.skillId } : {}), plannedDate: planned.get(task.id) ?? date })),
    });
    projectedEndDate = date;
  }
  const complete = pendingWork(plan, sim).length === 0;
  const already = pendingWork(plan, record).length === 0;
  return {
    version: PROGRESSION_VERSION,
    from,
    plannedEndDate: plan.endDate,
    projectedEndDate: complete ? (projectedEndDate ?? (already ? null : options.issued?.date ?? null)) : null,
    behindDays: behindDaysOf(plan, record, from),
    remainingSessions: sessions.length,
    complete: already,
    assumesMentorReview,
    sessions,
  };
}

/** Days the projection runs past the initial roadmap (negative: ahead). Null when unknown. */
export function daysLate(schedule: Pick<AdaptiveSchedule, "plannedEndDate" | "projectedEndDate">): number | null {
  return schedule.projectedEndDate ? daysBetween(schedule.plannedEndDate, schedule.projectedEndDate) : null;
}
