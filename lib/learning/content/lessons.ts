/**
 * Lesson library (Phase 01D): every authored lesson in the shared content
 * model (`./model`). A plan task links to a lesson only when one exists here
 * for its skill; every other task stays an outline. No external links:
 * resources outside Slavo.io need a curator first (04 §7).
 *
 * Status `preview`: written, awaiting the content owner's review.
 * Bump `LESSONS_VERSION` whenever a lesson is added, removed or changed.
 */
import type { KnowledgeCheckBlock, LessonContent } from "./model";
import { afzModule1 } from "./library/afz-module-1";
import { afzModule2 } from "./library/afz-module-2";
import { afzModule3 } from "./library/afz-module-3";
import { mktModule1 } from "./library/mkt-module-1";
import { afzModule1Recall } from "./recall/afz-module-1";
import { afzModule2Recall } from "./recall/afz-module-2";
import { afzModule3Recall } from "./recall/afz-module-3";

export const LESSONS_VERSION = "lessons.2026-12-27.1";

/**
 * The lesson version for lessons that gained recall questions (Phase 02B.2 Part B). A lesson's
 * checks changed, so its version moves on; stored answer keys for older versions stay valid.
 */
export const RECALL_LESSON_VERSION = "2026-12-27.1";

const recallPools: Record<string, KnowledgeCheckBlock[]> = { ...afzModule1Recall, ...afzModule2Recall, ...afzModule3Recall };

function withRecall(lesson: LessonContent): LessonContent {
  const recall = recallPools[lesson.id];
  if (!recall?.length) return lesson;
  return { ...lesson, version: lesson.version > RECALL_LESSON_VERSION ? lesson.version : RECALL_LESSON_VERSION, recall };
}

/** Day 1 keeps its 2.0 page too; in the library it plays like every other lesson. */
export const DAY_ONE_LESSON_ID = "ai-zero-day-1";
export const LEGACY_DAY_ONE_HREF = "/learn/ai-from-zero/day-1";

export const lessonLibrary: LessonContent[] = [...afzModule1, ...afzModule2, ...afzModule3, ...mktModule1].map(withRecall);

const byId = new Map(lessonLibrary.map((entry) => [entry.id, entry]));
const bySkill = new Map(lessonLibrary.map((entry) => [entry.skillId, entry]));

export function lessonHref(id: string): string {
  return `/lessons/${id}`;
}

export function getLesson(id: string): LessonContent | undefined {
  return byId.get(id);
}

export function lessonContentForSkill(skillId: string): LessonContent | undefined {
  return bySkill.get(skillId);
}

/** The authored lesson that teaches a skill, if one exists. */
export function lessonForSkill(skillId: string): { id: string; href: string; title: string } | undefined {
  const lesson = bySkill.get(skillId);
  return lesson ? { id: lesson.id, href: lessonHref(lesson.id), title: lesson.title } : undefined;
}

/** Every lesson ID a skill may reference. */
export function lessonIds(): string[] {
  return lessonLibrary.map((entry) => entry.id);
}

/** The lessons of one module, in order. */
export function moduleLessons(moduleId: string): LessonContent[] {
  return lessonLibrary.filter((entry) => entry.module.id === moduleId).sort((a, b) => a.order - b.order);
}
