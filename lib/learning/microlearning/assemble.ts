/**
 * Session assembly (Phase 01D). Pure and deterministic: the same plan, date
 * and lesson library always give the same session. It never reschedules:
 * the curriculum engine already decided what each study day holds (order,
 * prerequisites, safety topics, capacity). Assembly turns one day's tasks
 * into a Learn → Practice → Recall → Reflect script with real lesson content,
 * and says honestly when a task's lesson isn't written yet.
 */
import type { LessonBlock, LessonContent } from "../content/model";
import { toPublicBlock } from "../content/model";
import type { Plan, PlanDay, PlanTask, TaskKind } from "../curriculum/types";
import { addDaysIso, weekdayOf } from "../curriculum/dates";
import { flashcardsBlock, stageTotals, type PlayerBlock, type PlayerScript, type PlayerStep } from "./player";
import type { SessionStage } from "./sessions";

export const ASSEMBLY_VERSION = "assembly.2026-12-27.1";

export interface LessonSource {
  forSkill: (skillId: string) => LessonContent | undefined;
}

const STAGE_OF: Record<TaskKind, SessionStage> = {
  lesson: "learn",
  review_lesson: "learn",
  refresher: "learn",
  practice: "practice",
  project: "practice",
  capstone: "practice",
  spaced_review: "recall",
  milestone_check: "recall",
  reflection: "reflect",
};
const STAGE_ORDER: SessionStage[] = ["learn", "practice", "recall", "reflect"];

export type Availability = "lesson" | "outline" | "self_guided";

export interface TodayActivity {
  id: string;
  stage: SessionStage;
  kind: TaskKind;
  title: string;
  minutes: number;
  availability: Availability;
  safety: boolean;
  part?: { index: number; of: number };
  lessonId?: string;
}

export type TodayState = "scheduled" | "rest_day" | "before_start" | "after_end";

export interface TodaySession {
  version: string;
  date: string;
  weekday: string;
  timeZone: string;
  state: TodayState;
  /** Microlearning plans: the session format; legacy plans: null. */
  session: { minutes: number; name: string } | null;
  plannedMinutes: number;
  objective: string;
  month: { index: number; milestone: string } | null;
  activities: TodayActivity[];
  stages: { stage: SessionStage; minutes: number }[];
  reviews: { skillId: string; title: string }[];
  availability: Record<Availability, number>;
  /** The next study day with work after `date` (or the first one, before the plan starts). */
  nextSession: { date: string; minutes: number } | null;
  milestones: { month: number; milestone: string; date: string }[];
}

const allDays = (plan: Plan): PlanDay[] => plan.months.flatMap((month) => month.weeks.flatMap((week) => week.days));

export function stageOf(task: PlanTask): SessionStage {
  return STAGE_OF[task.kind];
}

function availabilityOf(task: PlanTask, lessons: LessonSource): Availability {
  if (task.content.status === "self_guided" || !task.skillId) return "self_guided";
  return lessons.forSkill(task.skillId) ? "lesson" : "outline";
}

function orderedTasks(day: PlanDay): PlanTask[] {
  return STAGE_ORDER.flatMap((stage) => day.tasks.filter((task) => stageOf(task) === stage));
}

export function nextStudyDay(plan: Plan, after: string): PlanDay | undefined {
  return allDays(plan).find((day) => day.date > after && !day.buffer && day.tasks.length > 0);
}

/** What a learner sees on the Today screen for `date` (a calendar date in the plan's time zone). */
export function buildToday(plan: Plan, date: string, lessons: LessonSource): TodaySession {
  const days = allDays(plan);
  const day = days.find((entry) => entry.date === date);
  const state: TodayState = date < plan.startDate ? "before_start" : date > plan.endDate ? "after_end" : day && !day.buffer && day.tasks.length ? "scheduled" : "rest_day";
  const month = plan.months.find((entry) => date >= entry.startDate && date <= entry.endDate);
  const week = month?.weeks.find((entry) => date >= entry.startDate && date <= entry.endDate);
  const safety = new Set(plan.skills.filter((skill) => skill.safety).map((skill) => skill.skillId));
  const tasks = state === "scheduled" && day ? orderedTasks(day) : [];
  const activities: TodayActivity[] = tasks.map((task) => {
    const lesson = task.skillId && task.content.status !== "self_guided" ? lessons.forSkill(task.skillId) : undefined;
    return {
      id: task.id,
      stage: stageOf(task),
      kind: task.kind,
      title: task.title,
      minutes: task.minutes,
      availability: availabilityOf(task, lessons),
      safety: Boolean(task.skillId && safety.has(task.skillId)),
      ...(task.part ? { part: task.part } : {}),
      ...(lesson ? { lessonId: lesson.id } : {}),
    };
  });
  const titleOf = (id: string) => plan.skills.find((skill) => skill.skillId === id)?.title ?? id;
  const reviews = tasks.filter((task) => task.kind === "spaced_review").flatMap((task) => (task.skillIds ?? []).map((skillId) => ({ skillId, title: titleOf(skillId) })));
  const next = nextStudyDay(plan, state === "before_start" ? addDaysIso(plan.startDate, -1) : date);
  const count = (kind: Availability) => activities.filter((activity) => activity.availability === kind).length;
  return {
    version: ASSEMBLY_VERSION,
    date,
    weekday: weekdayOf(date),
    timeZone: plan.timeZone,
    state,
    session: plan.session ? { minutes: plan.session.minutes, name: plan.session.name } : null,
    plannedMinutes: activities.reduce((sum, activity) => sum + activity.minutes, 0),
    objective: week?.objective ?? month?.objective ?? plan.months[0].objective,
    month: month ? { index: month.index, milestone: month.milestone } : null,
    activities,
    stages: STAGE_ORDER.filter((stage) => activities.some((activity) => activity.stage === stage)).map((stage) => ({ stage, minutes: activities.filter((activity) => activity.stage === stage).reduce((sum, activity) => sum + activity.minutes, 0) })),
    reviews,
    availability: { lesson: count("lesson"), outline: count("outline"), self_guided: count("self_guided") },
    nextSession: next ? { date: next.date, minutes: next.minutes } : null,
    milestones: plan.months.filter((entry) => entry.endDate >= date).slice(0, 2).map((entry) => ({ month: entry.index, milestone: entry.milestone, date: entry.endDate })),
  };
}

// ── Splitting a lesson across parts ─────────────────────────────────────

/** Every part of the same task (same kind and skill), in schedule order, with its minute range. */
function partRange(plan: Plan, task: PlanTask): { start: number; end: number; total: number } {
  if (!task.part || !task.skillId) return { start: 0, end: task.minutes, total: task.minutes };
  const parts = allDays(plan).flatMap((day) => day.tasks).filter((entry) => entry.kind === task.kind && entry.skillId === task.skillId);
  let start = 0;
  for (const entry of parts) {
    if (entry.id === task.id) return { start, end: start + entry.minutes, total: parts.reduce((sum, item) => sum + item.minutes, 0) };
    start += entry.minutes;
  }
  return { start: 0, end: task.minutes, total: task.minutes };
}

/**
 * The lesson sections for one part of a task: a section belongs to the part
 * in which it starts, scaling the lesson's own minutes to the scheduled ones.
 */
export function sectionsForPart<T extends { minutes: number }>(sections: T[], range: { start: number; end: number; total: number }): T[] {
  const lessonTotal = sections.reduce((sum, section) => sum + section.minutes, 0) || 1;
  let cursor = 0;
  const picked: T[] = [];
  for (const section of sections) {
    const startsAt = (cursor / lessonTotal) * range.total;
    cursor += section.minutes;
    const last = range.end >= range.total;
    if (startsAt >= range.start && (startsAt < range.end || (last && startsAt <= range.end))) picked.push(section);
  }
  return picked;
}

const summaryBlock = (lesson: LessonContent, id: string): PlayerBlock => ({ type: "summary", id, title: `Key points: ${lesson.title}`, points: lesson.summary });

function prefixed(block: LessonBlock, lesson: LessonContent, prefix: string): PlayerBlock {
  const open = toPublicBlock(block, lesson);
  return { ...open, id: `${prefix}-${block.id}` } as PlayerBlock;
}

function unavailable(task: PlanTask, plan: Plan, prefix: string): PlayerBlock {
  const skill = plan.skills.find((entry) => entry.skillId === task.skillId);
  return {
    type: "unavailable",
    id: `${prefix}-outline`,
    title: skill?.title ?? task.title,
    reason: "This lesson hasn't been written yet. The plan keeps its place and goals, but there's nothing to play, so it isn't counted as learned.",
    objectives: skill?.objectives ?? [],
  };
}

export function blocksForTask(task: PlanTask, plan: Plan, lessons: LessonSource, date: string): PlayerBlock[] {
  const prefix = task.id;
  const lesson = task.skillId ? lessons.forSkill(task.skillId) : undefined;
  switch (task.kind) {
    case "lesson":
    case "practice": {
      if (!lesson) return [unavailable(task, plan, prefix)];
      const stage = task.kind === "lesson" ? "learn" : "practice";
      const sections = lesson.sections.filter((section) => section.stage === stage);
      const picked = sectionsForPart(sections, partRange(plan, task));
      if (!picked.length) return [summaryBlock(lesson, `${prefix}-summary`)];
      return picked.flatMap((section) => section.blocks.map((block) => prefixed(block, lesson, prefix)));
    }
    case "review_lesson":
    case "refresher": {
      if (!lesson) return [unavailable(task, plan, prefix)];
      const examples = lesson.sections.flatMap((section) => section.blocks.filter((block) => block.type === "worked_example"));
      const pool: PlayerBlock[] = [summaryBlock(lesson, `${prefix}-summary`), ...(task.kind === "review_lesson" ? examples : examples.slice(0, 1)).map((block) => prefixed(block, lesson, prefix))];
      const range = partRange(plan, task);
      const picked = sectionsForPart(pool.map((block) => ({ block, minutes: 1 })), range).map((entry) => entry.block);
      return picked.length ? picked : [pool[0]];
    }
    case "spaced_review":
      return (task.skillIds ?? []).map((skillId) => {
        const source = lessons.forSkill(skillId);
        if (source) return flashcardsBlock(source, `${prefix}-${source.id}-cards`);
        const skill = plan.skills.find((entry) => entry.skillId === skillId);
        return { type: "self_recall", id: `${prefix}-${skillId}-recall`, title: skill?.title ?? skillId, prompt: `Without looking anything up, write what you remember about this: ${skill?.objectives[0] ?? skillId}.`, minLength: 30 } as PlayerBlock;
      });
    case "milestone_check": {
      const month = plan.months.find((entry) => date >= entry.startDate && date <= entry.endDate);
      return [{ type: "checklist", id: `${prefix}-check`, title: `Month ${(month?.index ?? 0) + 1} check-in: ${month?.milestone ?? ""}`, items: month?.completion ?? [] }];
    }
    case "project":
    case "capstone": {
      const project = plan.projects.find((entry) => entry.id === task.projectId);
      if (!project) return [];
      return [{ type: "project", id: `${prefix}-project`, title: project.title, brief: project.brief, tailoring: project.tailoring, requirements: project.requirements, completion: project.completion, ...(task.part ? { part: task.part } : {}) }];
    }
    case "reflection":
      return [];
  }
}

export const STEP_TITLE: Record<TaskKind, (task: PlanTask) => string> = {
  lesson: (task) => task.title,
  review_lesson: (task) => task.title,
  refresher: (task) => task.title,
  practice: (task) => task.title,
  project: (task) => task.title,
  capstone: (task) => task.title,
  spaced_review: () => "Spaced review",
  milestone_check: (task) => task.title,
  reflection: () => "Reflect",
};

/**
 * The playable script for a study day, or null when the day has no session.
 * Every scheduled task becomes a step, including outlines (as an honest
 * "not written yet" block), so required work and safety topics never vanish.
 */
export function buildSessionScript(plan: Plan, date: string, lessons: LessonSource): PlayerScript | null {
  const day = allDays(plan).find((entry) => entry.date === date);
  if (!day || day.buffer || !day.tasks.length) return null;
  const tasks = orderedTasks(day);
  const steps: PlayerStep[] = [];
  const dayLessons = tasks.map((task) => (task.skillId ? lessons.forSkill(task.skillId) : undefined)).filter((lesson): lesson is LessonContent => Boolean(lesson));

  for (const task of tasks) {
    if (task.kind === "reflection") continue;
    const lesson = task.skillId ? lessons.forSkill(task.skillId) : undefined;
    const part = task.part ? ` (part ${task.part.index} of ${task.part.of})` : "";
    steps.push({ id: task.id, stage: stageOf(task), title: `${STEP_TITLE[task.kind](task)}${part}`, minutes: task.minutes, ...(lesson ? { lessonId: lesson.id } : {}), blocks: blocksForTask(task, plan, lessons, date) });
  }

  // A day that finishes a lesson's practice but has no scheduled recall gets an optional, untimed quick recall.
  const finished = tasks.find((task) => task.kind === "practice" && (!task.part || task.part.index === task.part.of) && task.skillId && lessons.forSkill(task.skillId));
  if (!tasks.some((task) => stageOf(task) === "recall") && finished?.skillId) {
    const lesson = lessons.forSkill(finished.skillId) as LessonContent;
    steps.push({ id: `${date}-quick-recall`, stage: "recall", title: "Quick recall (optional)", minutes: 0, optional: true, lessonId: lesson.id, blocks: [{ type: "flashcards", id: `${date}-quick-recall-cards`, title: lesson.title, cards: lesson.flashcards.slice(0, 2) }] });
  }

  const reflection = tasks.find((task) => task.kind === "reflection");
  if (reflection) {
    const prompt = dayLessons[0]?.reflection.prompt ?? "What did you do today, what did you learn, and where will you use it?";
    steps.push({ id: reflection.id, stage: "reflect", title: "Reflect", minutes: reflection.minutes, blocks: [{ type: "reflection", id: `${reflection.id}-reflection`, prompt, minLength: 20 }] });
  }

  const today = buildToday(plan, date, lessons);
  return {
    id: `session:${plan.trackId}:${date}:${plan.versions.engine}:${plan.versions.lessons}`,
    kind: "session",
    title: plan.session ? `${plan.session.name}: ${plan.session.minutes}-minute session` : "Today's session",
    description: today.objective,
    objectives: [...new Set(dayLessons.flatMap((lesson) => lesson.objectives))].slice(0, 3),
    minutes: steps.reduce((sum, step) => sum + step.minutes, 0),
    stages: stageTotals(steps.filter((step) => !step.optional)),
    steps,
    summary: [...new Set(dayLessons.flatMap((lesson) => lesson.summary))].slice(0, 5),
    completion: ["Every activity in this session done: checks answered, exercises and items ticked, cards rated and prompts answered.", "Time spent alone doesn't count; the activities do."],
    notes: today.availability.outline ? [`${today.availability.outline} of today's ${today.availability.outline === 1 ? "activity is an outline" : "activities are outlines"}: the lesson isn't written yet, so there's nothing to play for it.`] : [],
  };
}
