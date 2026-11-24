/**
 * What an issued session needs before it counts as complete (Phase 02B.1).
 *
 * The database's `complete_session` checks these against the learner's recorded evidence,
 * so they must say exactly what `blockStatus` and `stepDone` say in the player: a check
 * answered (or explained after two tries), every exercise criterion or checklist item
 * ticked, every flashcard rated, and written prompts long enough. Optional steps need
 * nothing. Time spent is never a requirement.
 *
 * Pure and client-safe: no answers or keys.
 */
import { PROJECT_NOTE_MIN, type PlayerScript } from "../microlearning/player";
import type { PlanDay } from "../curriculum/types";
import type { LessonContent } from "../content/model";

export type SessionRequirement =
  | { kind: "check"; block_id: string; lesson_id: string; lesson_version: string; check_id: string }
  | { kind: "exercise" | "checklist" | "flashcards"; block_id: string; count: number }
  | { kind: "project" | "self_recall" | "reflection"; block_id: string; min_length: number }
  /** Part B: a server-graded recall question, answered once (mastery check or review). */
  | { kind: "recall"; block_id: string; purpose: "mastery" | "review"; skill_id: string; lesson_id: string; lesson_version: string; check_id: string; review_id: number | null }
  /** Part B: the four "explain your work" answers, each at least `min_length` characters. */
  | { kind: "explanation"; block_id: string; skill_id: string; lesson_id: string; min_length: number; prompts: string[] };

export function requirementsFor(script: PlayerScript): SessionRequirement[] {
  const out: SessionRequirement[] = [];
  for (const step of script.steps) {
    if (step.optional) continue;
    for (const block of step.blocks) {
      switch (block.type) {
        case "knowledge_check":
          out.push({ kind: "check", block_id: block.id, lesson_id: block.lessonId, lesson_version: block.lessonVersion, check_id: block.checkId });
          break;
        case "exercise":
          out.push({ kind: "exercise", block_id: block.id, count: block.criteria.length });
          break;
        case "checklist":
          out.push({ kind: "checklist", block_id: block.id, count: block.items.length });
          break;
        case "flashcards":
          out.push({ kind: "flashcards", block_id: block.id, count: block.cards.length });
          break;
        case "reflection":
          out.push({ kind: "reflection", block_id: block.id, min_length: block.minLength });
          break;
        case "self_recall":
          out.push({ kind: "self_recall", block_id: block.id, min_length: block.minLength });
          break;
        case "project":
          out.push({ kind: "project", block_id: block.id, min_length: PROJECT_NOTE_MIN });
          break;
        case "recall_check":
          out.push({ kind: "recall", block_id: block.id, purpose: block.purpose, skill_id: block.skillId, lesson_id: block.lessonId, lesson_version: block.lessonVersion, check_id: block.checkId, review_id: block.reviewId ?? null });
          break;
        case "explanation":
          out.push({ kind: "explanation", block_id: block.id, skill_id: block.skillId, lesson_id: block.lessonId, min_length: Math.max(...block.prompts.map((prompt) => prompt.minLength)), prompts: block.prompts.map((prompt) => prompt.id) });
          break;
        default:
          break;
      }
    }
  }
  return out;
}

export interface SessionReview {
  skill_id: string;
  lesson_id: string;
  lesson_version: string;
  offsets: number[];
}

/** Lessons whose practice this day finishes: their spaced reviews start from this session. */
export function reviewsFor(day: PlanDay, lessonForSkill: (skillId: string) => LessonContent | undefined): SessionReview[] {
  const out: SessionReview[] = [];
  for (const task of day.tasks) {
    if (task.kind !== "practice" || !task.skillId || (task.part && task.part.index !== task.part.of)) continue;
    const lesson = lessonForSkill(task.skillId);
    if (lesson) out.push({ skill_id: task.skillId, lesson_id: lesson.id, lesson_version: lesson.version, offsets: [...lesson.review.offsetsDays] });
  }
  return out;
}

export interface IssuedTask {
  task_key: string;
  kind: string;
  skill_id: string | null;
  project_id: string | null;
  lesson_id: string | null;
  lesson_version: string | null;
  part_index: number | null;
  part_of: number | null;
  minutes: number;
}

export function tasksFor(day: PlanDay, lessonForSkill: (skillId: string) => LessonContent | undefined): IssuedTask[] {
  return day.tasks.map((task) => {
    const lesson = task.skillId ? lessonForSkill(task.skillId) : undefined;
    return {
      task_key: task.id,
      kind: task.kind,
      skill_id: task.skillId ?? null,
      project_id: task.projectId ?? null,
      lesson_id: lesson?.id ?? null,
      lesson_version: lesson?.version ?? null,
      part_index: task.part?.index ?? null,
      part_of: task.part?.of ?? null,
      minutes: task.minutes,
    };
  });
}

/** Composed sessions (Part B): the lessons this session finishes, for the first review step. */
export function composedReviews(tasks: readonly PlanDay["tasks"][number][], lessonForSkill: (skillId: string) => LessonContent | undefined): SessionReview[] {
  return reviewsFor({ date: "", weekday: "mon", minutes: 0, buffer: false, tasks: [...tasks] }, lessonForSkill).filter((review) => (lessonForSkill(review.skill_id)?.recall?.length ?? 0) >= 3);
}

export function composedTasks(tasks: readonly PlanDay["tasks"][number][], lessonForSkill: (skillId: string) => LessonContent | undefined): IssuedTask[] {
  return tasksFor({ date: "", weekday: "mon", minutes: 0, buffer: false, tasks: [...tasks] }, lessonForSkill);
}
