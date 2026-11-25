/**
 * Player scripts and preview progress (Phase 01D). A script is what any
 * client (web now, React Native later) plays: ordered steps tagged with a
 * session stage, holding public blocks only. Knowledge-check answers stay on
 * the server; clients check answers through the lesson-check API.
 *
 * Completion is earned by doing the activities, never by elapsed time: a
 * step is done when its checks are answered (or explained after two tries),
 * its exercise criteria are ticked, its flashcards are rated and its
 * written prompts are answered. No step makes the learner wait on a timer.
 */
import type { LessonContent, PublicLessonBlock } from "../content/model";
import { toPublicBlock } from "../content/model";
import type { SessionStage } from "./sessions";

export type PlayerBlock =
  | PublicLessonBlock
  | { type: "flashcards"; id: string; title: string; cards: { id: string; prompt: string; answer: string }[] }
  | { type: "reflection"; id: string; prompt: string; minLength: number }
  | { type: "summary"; id: string; title: string; points: string[] }
  | { type: "project"; id: string; title: string; brief: string; tailoring: string; requirements: string[]; completion: string[]; part?: { index: number; of: number } }
  | { type: "checklist"; id: string; title: string; items: string[] }
  | { type: "self_recall"; id: string; title: string; prompt: string; minLength: number }
  | { type: "unavailable"; id: string; title: string; reason: string; objectives: string[] }
  | RecallCheckPlayerBlock
  | ExplanationPlayerBlock;

/**
 * A server-graded recall question (Phase 02B.2 Part B). Public shape only: the answer and
 * explanation stay on the server and come back after the single attempt. `fresh` is false when
 * this learner has answered the question before: it is still asked, but it can't count as
 * independent evidence of mastery (the database decides that, not this flag).
 */
export interface RecallCheckPlayerBlock {
  type: "recall_check";
  id: string;
  purpose: "mastery" | "review";
  skillId: string;
  lessonId: string;
  lessonVersion: string;
  checkId: string;
  /** For review questions: the review this answer closes. */
  reviewId?: number;
  context: string;
  question: string;
  options: { id: string; text: string }[];
  fresh: boolean;
}

/** "Explain your work": four short answers saved to the learner's journal. */
export interface ExplanationPlayerBlock {
  type: "explanation";
  id: string;
  skillId: string;
  lessonId: string;
  title: string;
  prompts: { id: "what" | "how" | "problem" | "learned"; prompt: string; minLength: number }[];
}

/** Where an explanation answer lives in `PlayerState.texts`. */
export const explanationKey = (blockId: string, promptId: string): string => `${blockId}:${promptId}`;

export interface PlayerStep {
  id: string;
  stage: SessionStage;
  title: string;
  minutes: number;
  /** Optional steps never block completion. */
  optional?: boolean;
  /** The lesson this step comes from, if any. */
  lessonId?: string;
  blocks: PlayerBlock[];
}

export interface PlayerScript {
  /** Stable for the same content: used to resume a paused script. */
  id: string;
  kind: "lesson" | "session";
  title: string;
  description: string;
  objectives: string[];
  minutes: number;
  stages: { stage: SessionStage; minutes: number }[];
  steps: PlayerStep[];
  summary: string[];
  completion: string[];
  notes: string[];
  /** Part B: how a saved learner's session was composed (stored with the issued session). */
  composition?: SessionComposition;
}

export interface SessionComposition {
  version: string;
  recall: { skillId: string; title: string; kind: "last_lesson" | "review"; overdueDays: number; safety: boolean }[];
  deferredReviews: number;
  remediation: { skillId: string; title: string; attempt: number } | null;
  locked: { skillId: string; title: string; lockedBy: { skillId: string; title: string }[] }[];
  behindDays: number;
  /** B6: the initial roadmap's last day, and the adaptive projection when this session was issued (null: can't be placed yet). */
  plannedEndDate?: string;
  projectedEndDate?: string | null;
  /** B6: lessons finished in this session whose mastery check opens the next session. */
  checkNextSession?: { skillId: string; title: string }[];
}

export const LESSON_RECALL_MINUTES = 2;
export const LESSON_REFLECT_MINUTES = 2;

export function stageTotals(steps: PlayerStep[]): { stage: SessionStage; minutes: number }[] {
  const order: SessionStage[] = ["learn", "practice", "recall", "reflect"];
  return order.filter((stage) => steps.some((step) => step.stage === stage)).map((stage) => ({ stage, minutes: steps.filter((step) => step.stage === stage).reduce((sum, step) => sum + step.minutes, 0) }));
}

export function flashcardsBlock(lesson: LessonContent, id = `${lesson.id}-flashcards`): PlayerBlock {
  return { type: "flashcards", id, title: lesson.title, cards: lesson.flashcards };
}

/** A whole lesson as a script: its sections, then Recall (flashcards) and Reflect. */
export function scriptForLesson(lesson: LessonContent): PlayerScript {
  const steps: PlayerStep[] = lesson.sections.map((section) => ({
    id: section.id,
    stage: section.stage,
    title: section.title,
    minutes: section.minutes,
    lessonId: lesson.id,
    blocks: section.blocks.map((block) => toPublicBlock(block, lesson)),
  }));
  steps.push({ id: "recall", stage: "recall", title: "Recall what you learned", minutes: LESSON_RECALL_MINUTES, lessonId: lesson.id, blocks: [flashcardsBlock(lesson)] });
  steps.push({ id: "reflect", stage: "reflect", title: "Reflect", minutes: LESSON_REFLECT_MINUTES, lessonId: lesson.id, blocks: [{ type: "reflection", id: "reflection", prompt: lesson.reflection.prompt, minLength: lesson.reflection.minLength }] });
  return {
    id: `lesson:${lesson.id}@${lesson.version}`,
    kind: "lesson",
    title: lesson.title,
    description: lesson.description,
    objectives: lesson.objectives,
    minutes: steps.reduce((sum, step) => sum + step.minutes, 0),
    stages: stageTotals(steps),
    steps,
    summary: lesson.summary,
    completion: lesson.completion,
    notes: lesson.safetyNote ? [lesson.safetyNote] : [],
  };
}

// ── Progress (preview: held by the client, never sent or stored) ────────

export interface CheckState {
  selected?: string;
  attempts: number;
  correct: boolean;
  /** The explanation and right answer were shown after repeated wrong answers. */
  revealed: boolean;
  feedback?: string;
  explanation?: string;
  correctOptionId?: string;
}

export interface PlayerState {
  scriptId: string;
  /** -1 = introduction, steps.length = completion summary. */
  step: number;
  checks: Record<string, CheckState>;
  ticks: Record<string, string[]>;
  cards: Record<string, Record<string, "again" | "got_it">>;
  texts: Record<string, string>;
  /** Recall answers: one attempt each, graded by the server (Part B). */
  recall?: Record<string, RecallState>;
}

export interface RecallState {
  optionId: string;
  correct: boolean;
  correctOptionId?: string;
  explanation?: string;
  /** Whether the database counted it as independent evidence. */
  counts?: boolean;
}

export function initialPlayerState(script: PlayerScript): PlayerState {
  return { scriptId: script.id, step: -1, checks: {}, ticks: {}, cards: {}, texts: {}, recall: {} };
}

export const PROJECT_NOTE_MIN = 20;

/** Whether a block's activity is done, with a hint when it isn't. */
export function blockStatus(block: PlayerBlock, state: PlayerState): { done: boolean; hint?: string } {
  switch (block.type) {
    case "knowledge_check": {
      const check = state.checks[block.id];
      return check && (check.correct || check.revealed) ? { done: true } : { done: false, hint: "Answer the question." };
    }
    case "exercise":
      return (state.ticks[block.id]?.length ?? 0) >= block.criteria.length ? { done: true } : { done: false, hint: "Do the exercise, then tick each criterion you met." };
    case "checklist":
      return (state.ticks[block.id]?.length ?? 0) >= block.items.length ? { done: true } : { done: false, hint: "Tick each item once you've checked it." };
    case "flashcards":
      return block.cards.every((card) => state.cards[block.id]?.[card.id]) ? { done: true } : { done: false, hint: "Try to recall each card, then reveal and rate it." };
    case "reflection":
    case "self_recall":
      return (state.texts[block.id]?.trim().length ?? 0) >= block.minLength ? { done: true } : { done: false, hint: `Write at least ${block.minLength} characters.` };
    case "project":
      return (state.texts[block.id]?.trim().length ?? 0) >= PROJECT_NOTE_MIN ? { done: true } : { done: false, hint: `Note what you did on the project today (at least ${PROJECT_NOTE_MIN} characters).` };
    case "recall_check":
      return state.recall?.[block.id] ? { done: true } : { done: false, hint: "Answer from memory, without looking anything up." };
    case "explanation":
      return block.prompts.every((prompt) => (state.texts[explanationKey(block.id, prompt.id)]?.trim().length ?? 0) >= prompt.minLength)
        ? { done: true }
        : { done: false, hint: `Answer each question in at least ${block.prompts[0]?.minLength ?? 20} characters.` };
    default:
      return { done: true };
  }
}

export function stepDone(step: PlayerStep, state: PlayerState): boolean {
  return Boolean(step.optional) || step.blocks.every((block) => blockStatus(block, state).done);
}

export function scriptDone(script: PlayerScript, state: PlayerState): boolean {
  return script.steps.every((step) => stepDone(step, state));
}

export interface PlayerSummary {
  /** Steps worked through (optional steps count only when the learner did them). */
  steps: number;
  /** Written answers: reflections and project notes. */
  written: number;
  checks: number;
  correctFirstTime: number;
  explained: number;
  cards: number;
  cardsRecalled: number;
  exercises: number;
  /** Outline tasks in the script: not playable, not counted as learned. */
  unavailable: number;
}

export function summarize(script: PlayerScript, state: PlayerState): PlayerSummary {
  const done = script.steps.filter((step) => !step.optional || state.step > script.steps.indexOf(step));
  const blocks = done.flatMap((step) => step.blocks);
  const checks = blocks.filter((block) => block.type === "knowledge_check");
  const cards = blocks.flatMap((block) => (block.type === "flashcards" ? block.cards.map((card) => state.cards[block.id]?.[card.id]) : []));
  return {
    steps: done.length,
    written: blocks.filter((block) => (block.type === "reflection" || block.type === "project") && (state.texts[block.id] ?? "").trim().length > 0).length,
    checks: checks.length,
    correctFirstTime: checks.filter((block) => state.checks[block.id]?.correct && state.checks[block.id]?.attempts === 1).length,
    explained: checks.filter((block) => state.checks[block.id]?.revealed && !state.checks[block.id]?.correct).length,
    cards: cards.length,
    cardsRecalled: cards.filter((rating) => rating === "got_it").length,
    exercises: blocks.filter((block) => block.type === "exercise").length,
    unavailable: blocks.filter((block) => block.type === "unavailable").length,
  };
}
