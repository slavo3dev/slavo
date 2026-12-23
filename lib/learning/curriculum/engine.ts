/**
 * Curriculum generation engine (04 §4–6). Pure and deterministic: the same
 * input and versions always produce the same plan. No randomness, no clock,
 * no network, no AI. The caller verifies the placement and validates the
 * input; the engine never trusts more than it's given.
 *
 * Guarantees (tested):
 * - every hard prerequisite is scheduled before the skills that need it;
 * - no day holds more required minutes than the learner's daily minutes;
 * - essential safety, confidentiality and verification skills are always in;
 * - no coding skill appears unless the track and the learner allow it;
 * - if the work doesn't fit, no plan is produced: options are offered instead.
 */
import { CATALOG_VERSION } from "../catalog/reference";
import { getBlueprint } from "../assessment/blueprints";
import type { Placement } from "../assessment/types";
import { careerObjectives, dailyMinuteOptions, labelOf, WEEKDAYS, type CareerObjective, type DailyMinutes, type Weekday } from "../onboarding/options";
import { addMonthsIso } from "../onboarding/schedule";
import { LESSONS_VERSION, lessonContentForSkill, lessonForSkill } from "../content/lessons";
import { SESSION_FORMATS, SESSION_MINUTES, type SessionMinutes } from "../microlearning/sessions";
import { addDaysIso, monthBoundaries, weekdayOf } from "./dates";
import { prerequisiteClosure, topologicalOrder } from "./graph";
import { SKILL_GRAPH_VERSION, skillGraph } from "./skills";
import { getTemplate, templates } from "./templates";
import type {
  CurriculumTemplate,
  DeferredSkill,
  FitOption,
  NoFit,
  Plan,
  PlanDay,
  PlanInput,
  PlanMonth,
  OmittedProject,
  PlannedProject,
  PlannedSkill,
  PlanObjective,
  PlanOutcome,
  PlanTask,
  PlanVersions,
  PlanWeek,
  ProjectTemplate,
  SkillNode,
  TaskContent,
  TaskKind,
  Treatment,
} from "./types";

export const ENGINE_VERSION = "engine.2026-12-21.2";

export const REFLECTION_MINUTES = 5;
export const SPACED_REVIEW_MINUTES = 5;
/** One 5-minute spaced-review slot covers active-recall prompts for up to two skills. */
export const SKILLS_PER_REVIEW_SLOT = 2;
/** Days after a skill's practice when spaced reviews fall due (04 §5). */
export const SPACED_REVIEW_OFFSETS = [2, 7, 21, 60] as const;
export const REFRESHER_MINUTES = 10;
/** A spaced review may wait this many days for a free slot before it takes priority over new work. */
export const REVIEW_SLACK_DAYS = 3;
export const MILESTONE_CHECK_MINUTES = 10;
/** Long tasks are split into parts; no part is shorter than this unless it's the remainder. */
export const MIN_PART_MINUTES = 10;
/** Microlearning: parts may be this short (the legacy 10-minute minimum doesn't apply). */
export const MICRO_MIN_PART_MINUTES = 3;
/**
 * Microlearning plans: a study day whose required work (before the reflection) is below this
 * share of its capacity takes the next prerequisite-ready activity early. Due reviews come first.
 */
export const LIGHT_DAY_SHARE = 0.5;
/** A project that waits for days after a skill (e.g. a two-week log) may start anyway in a month's last study days. */
export const WAIT_FALLBACK_DAYS = 5;
/** At or below this share of capacity a plan "fits"; above it the plan is "full" (04 §6). */
export const FULL_THRESHOLD = 0.9;
/** Pacing gives way once the remaining work needs more than this share of the remaining days' capacity. */
export const PACING_SLACK = 0.6;

/** Universal safety skills in every plan, whatever the track or placement. */
export const UNIVERSAL_ESSENTIALS = ["data.confidentiality", "ai.verify-claims", "ai.human-oversight"] as const;

const GRAPH = new Map(skillGraph.map((skill) => [skill.id, skill]));
const PREREQUISITES = new Map(skillGraph.map((skill) => [skill.id, prerequisiteClosure(skill.id, GRAPH)]));

/** Order used when suggesting extra study days: spread across the week first. */
const DAY_SUGGESTION_ORDER: Weekday[] = ["mon", "wed", "fri", "tue", "thu", "sat", "sun"];
const DAY_LABEL: Record<Weekday, string> = { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" };

/** Skills that serve each main goal, for ordering and explanations. */
const OBJECTIVE_SKILLS: Partial<Record<CareerObjective, string[]>> = {
  use_ai_in_current_role: ["ai.everyday-tasks", "ai.prompt-structure", "ai.context-and-examples", "mkt.content-workflow", "mkt.campaign-brief"],
  automate_my_work: ["ai.everyday-tasks", "ai.measure-value", "auto.identify-repetitive-work", "auto.map-a-workflow", "auto.triggers-actions", "mkt.automate-reporting"],
  get_promoted: ["mkt.reporting", "mkt.campaign-analysis", "mkt.measure-ai-impact", "mkt.ai-guidelines", "ai.measure-value"],
  change_role: ["mkt.marketing-fundamentals", "mkt.campaign-brief", "mkt.reporting", "ai.personal-policy"],
  start_freelancing: ["mkt.campaign-brief", "mkt.content-workflow", "mkt.competitor-research", "ai.choose-tools"],
  start_or_grow_business: ["mkt.audience-research", "mkt.customer-insights", "mkt.competitor-research", "mkt.campaign-brief", "ai.choose-tools"],
  personal_interest: ["ai.how-llms-work", "ai.limits", "ai.everyday-tasks"],
};

/**
 * Timing rules. Legacy plans (a `dailyMinutes` setting, Phases 01B–01C) keep
 * the original constants, so their schedules are unchanged. Microlearning
 * plans (a `sessionMinutes` setting) size every day to one 12-, 24- or
 * 45-minute session: the reflection is the session's Reflect stage, a
 * spaced-review slot is its Recall stage, and tasks split into short parts.
 */
export interface ScheduleRules {
  mode: "legacy" | "micro";
  /** The most required work any study day may hold. */
  dayMinutes: number;
  reflection: number;
  reviewSlot: number;
  refresher: number;
  milestone: number;
  minPart: number;
  session?: SessionMinutes;
}

export function rulesFor(input: Pick<PlanInput, "dailyMinutes" | "sessionMinutes">): ScheduleRules {
  if (input.sessionMinutes) {
    const { allocation } = SESSION_FORMATS[input.sessionMinutes];
    const short = Math.min(10, allocation.learn);
    return { mode: "micro", dayMinutes: input.sessionMinutes, reflection: allocation.reflect, reviewSlot: allocation.recall, refresher: short, milestone: short, minPart: MICRO_MIN_PART_MINUTES, session: input.sessionMinutes };
  }
  if (!input.dailyMinutes) throw new Error("A plan needs sessionMinutes or dailyMinutes");
  return { mode: "legacy", dayMinutes: input.dailyMinutes, reflection: REFLECTION_MINUTES, reviewSlot: SPACED_REVIEW_MINUTES, refresher: REFRESHER_MINUTES, milestone: MILESTONE_CHECK_MINUTES, minPart: MIN_PART_MINUTES };
}

export function essentialSkillsFor(trackId: string): string[] {
  return [...new Set([...UNIVERSAL_ESSENTIALS, ...(getBlueprint(trackId)?.safetySkills ?? [])])];
}

export function versionsFor(template: CurriculumTemplate, placement: PlanInput["placement"]): PlanVersions {
  return {
    engine: ENGINE_VERSION,
    template: template.version,
    skillGraph: SKILL_GRAPH_VERSION,
    lessons: LESSONS_VERSION,
    catalog: CATALOG_VERSION,
    assessment: { blueprint: placement.blueprintVersion, bank: placement.bankVersion },
  };
}

// ── Selection ────────────────────────────────────────────────────────────

interface Selected {
  skill: SkillNode;
  month: number;
  priority: "core" | "elective";
  treatment: Treatment;
  placement: Placement | "not_measured";
  reasons: string[];
}

const lowerFirst = (text: string) => (/^[A-Z][a-z]/.test(text) ? text[0].toLowerCase() + text.slice(1) : text);

function codingAllowed(input: PlanInput): boolean {
  if (input.trackCodingLevel === "none") return false;
  if (input.trackCodingLevel === "required") return true;
  return input.codingPreference === "want_to_learn_code" || input.codingPreference === "already_code";
}

function select(input: PlanInput, template: CurriculumTemplate) {
  const essentials = new Set(essentialSkillsFor(input.trackId));
  const allowCode = codingAllowed(input);
  const deferred: DeferredSkill[] = [];
  const entries: { skill: SkillNode; month: number; priority: "core" | "elective" }[] = [];

  template.months.forEach((month, index) => {
    for (const entry of month.skills) {
      const skill = GRAPH.get(entry.id);
      if (!skill) throw new Error(`Template ${template.id} references unknown skill ${entry.id}`);
      entries.push({ skill, month: index, priority: entry.priority });
    }
  });
  // Essential skills are always in, in month one, even if a template forgot them (validation also forbids that).
  for (const id of essentials) {
    if (!entries.some((entry) => entry.skill.id === id)) {
      const skill = GRAPH.get(id);
      if (skill) entries.unshift({ skill, month: 0, priority: "core" });
    }
  }

  const removed = new Set<string>();
  for (const entry of entries) {
    if (entry.skill.requiresCoding && !allowCode && !essentials.has(entry.skill.id)) {
      removed.add(entry.skill.id);
      deferred.push({ skillId: entry.skill.id, title: entry.skill.title, reason: "Needs coding, which this track or your coding preference doesn't include." });
    } else if (input.scope === "core" && entry.priority === "elective" && !essentials.has(entry.skill.id)) {
      removed.add(entry.skill.id);
      deferred.push({ skillId: entry.skill.id, title: entry.skill.title, reason: "Left out of the focused plan to fit your study time. Add study time or a longer plan to bring it back." });
    }
  }
  // Anything that depends on a removed skill goes too, so prerequisites always hold.
  for (const entry of entries) {
    if (removed.has(entry.skill.id)) continue;
    const missing = [...prerequisiteClosure(entry.skill.id, GRAPH)].find((id) => removed.has(id));
    if (missing) {
      removed.add(entry.skill.id);
      deferred.push({ skillId: entry.skill.id, title: entry.skill.title, reason: `Left out because it builds on ${GRAPH.get(missing)?.title ?? missing}, which isn't in this plan.` });
    }
  }
  return { kept: entries.filter((entry) => !removed.has(entry.skill.id)), deferred, essentials };
}

function treat(input: PlanInput, kept: { skill: SkillNode; month: number; priority: "core" | "elective" }[], essentials: Set<string>, template: CurriculumTemplate, rules: ScheduleRules): Selected[] {
  const placements = input.placement.skills;
  const keptIds = new Set(kept.map((entry) => entry.skill.id));
  const goalOutcomes = input.outcomes.filter((outcome) => template.outcomeSkills[outcome]);
  const objectiveSkills = new Set(input.objective ? OBJECTIVE_SKILLS[input.objective] ?? [] : []);
  const dependents = new Map<string, string[]>();
  for (const entry of kept) {
    for (const prerequisite of entry.skill.prerequisites) if (keptIds.has(prerequisite)) dependents.set(prerequisite, [...(dependents.get(prerequisite) ?? []), entry.skill.id]);
  }
  // Prerequisite inference (03 §3.6): knowing a skill implies its unmeasured prerequisites need only a review.
  const skippedDependents = new Map<string, string>();
  for (const entry of kept) {
    if (placements[entry.skill.id] !== "skip") continue;
    for (const ancestor of prerequisiteClosure(entry.skill.id, GRAPH)) if (!placements[ancestor] && !skippedDependents.has(ancestor)) skippedDependents.set(ancestor, entry.skill.id);
  }

  return kept.map(({ skill, month, priority }) => {
    const essential = essentials.has(skill.id);
    const measured = placements[skill.id];
    const reasons: string[] = [];
    let treatment: Treatment;
    if (measured === "skip" && !essential) {
      treatment = "refresher";
      reasons.push(`Your placement showed you know this, so it's a ${rules.refresher}-minute refresher instead of a full lesson.`);
    } else if (measured === "skip" || (measured === "review" && essential)) {
      treatment = "review";
      reasons.push("You answered well, but safety topics are always reviewed, never skipped.");
    } else if (measured === "review") {
      treatment = "review";
      reasons.push("Your placement suggests a shorter review with practice.");
    } else if (measured === "learn") {
      treatment = "full";
      reasons.push("Your placement suggests starting from the basics: full lesson and practice.");
    } else if (skippedDependents.has(skill.id) && !essential) {
      treatment = "review";
      reasons.push(`Shortened: you showed you know ${GRAPH.get(skippedDependents.get(skill.id) as string)?.title ?? "a skill"}, which builds on this.`);
    } else if (input.placement.startingLevel === "intermediate" && skill.level === "foundation" && !essential) {
      treatment = "review";
      reasons.push("Shortened: your placement was an intermediate start and this is a foundation skill.");
    } else {
      treatment = "full";
      reasons.push("The placement check didn't cover this, so it's taught in full.");
    }
    if (essential) reasons.unshift("Required safety topic: every plan includes it.");
    for (const outcome of goalOutcomes) if (template.outcomeSkills[outcome].includes(skill.id)) reasons.push(`Supports your goal: "${outcome}".`);
    if (objectiveSkills.has(skill.id) && input.objective) reasons.push(`Relevant to your main goal: ${lowerFirst(labelOf(careerObjectives, input.objective))}.`);
    const needed = (dependents.get(skill.id) ?? []).map((id) => GRAPH.get(id)?.title ?? id);
    if (needed.length) reasons.push(`Needed before ${needed.slice(0, 2).join(" and ")}${needed.length > 2 ? ` and ${needed.length - 2} more` : ""}.`);
    const milestone = template.months[month]?.milestone;
    reasons.push(priority === "core" ? `Core skill for month ${month + 1}: ${milestone}.` : `Included because your ${template.durationMonths}-month plan has room for it.`);
    return { skill, month, priority, treatment, placement: measured ?? "not_measured", reasons };
  });
}

// ── Scheduling ───────────────────────────────────────────────────────────

interface Unit {
  kind: TaskKind;
  title: string;
  minutes: number;
  remaining: number;
  skillId?: string;
  projectId?: string;
  content: TaskContent;
  /** Spaced reviews start after this unit's last part (practice of `full`/`review` skills). */
  triggersReviews?: boolean;
  placed: PlanTask[];
  /**
   * Microlearning plans: minutes of the written lesson's sections for this unit, in order.
   * A split unit is only cut between sections, so each part's content fits its minutes.
   */
  segments?: number[];
  segmentIndex?: number;
  /** Start no sooner than `days` after the last task of `skillId` (set once that task is placed). */
  waitFor?: { skillId: string; days: number };
  /** Projects: the skills they apply, which must be finished first. */
  needs?: string[];
  eligibleFrom?: string;
}

function contentFor(skillId: string, anchor = ""): TaskContent {
  const lesson = lessonForSkill(skillId);
  return lesson ? { status: "authored", href: `${lesson.href}${anchor}` } : { status: "outline" };
}

const SELF_GUIDED: TaskContent = { status: "self_guided" };

function unitsForSkill(entry: Selected, rules: ScheduleRules): Unit[] {
  const { skill, treatment } = entry;
  const make = (kind: TaskKind, title: string, minutes: number, content: TaskContent, triggersReviews = false): Unit => ({
    kind,
    title,
    minutes,
    remaining: minutes,
    skillId: skill.id,
    content,
    triggersReviews,
    placed: [],
  });
  if (treatment === "refresher") return [make("refresher", `Refresher: ${skill.title}`, rules.refresher, contentFor(skill.id))];
  const first = treatment === "full" ? make("lesson", `Learn: ${skill.title}`, skill.minutes.learn, contentFor(skill.id)) : make("review_lesson", `Review: ${skill.title}`, skill.minutes.review, contentFor(skill.id));
  const practice = make("practice", `Practice: ${skill.title}`, skill.minutes.practice, contentFor(skill.id, "#exercise"), true);
  if (rules.mode === "micro") {
    const lesson = lessonContentForSkill(skill.id);
    for (const [unit, stage] of [
      [first, "learn"],
      [practice, "practice"],
    ] as const) {
      if (!lesson || unit.kind === "review_lesson") continue;
      const segments = lesson.sections.filter((section) => section.stage === stage).map((section) => section.minutes);
      if (segments.reduce((sum, minutes) => sum + minutes, 0) === unit.minutes) {
        unit.segments = segments;
        unit.segmentIndex = 0;
      }
    }
  }
  return [first, practice];
}

function projectUnit(project: ProjectTemplate, kind: "project" | "capstone"): Unit {
  const unit: Unit = { kind, title: kind === "project" ? `Project: ${project.title}` : project.title, minutes: project.minutes, remaining: project.minutes, projectId: project.id, content: SELF_GUIDED, placed: [] };
  if (project.after) unit.waitFor = project.after;
  unit.needs = project.skills;
  return unit;
}

/** The minutes of a unit's next whole sections that fit in `available` (0 if not even one fits). */
function wholeSections(unit: Unit, available: number): { minutes: number; count: number } {
  let minutes = 0;
  let count = 0;
  for (let index = unit.segmentIndex ?? 0; index < (unit.segments?.length ?? 0); index += 1) {
    const next = (unit.segments as number[])[index];
    if (minutes + next > available) break;
    minutes += next;
    count += 1;
  }
  return { minutes, count };
}

interface ScheduleResult {
  ok: boolean;
  days: PlanDay[];
  overflowMonth?: number;
  unitMinutes: number;
}

interface ReviewState {
  pending: { skillId: string; due: string; order: number }[];
  order: number;
}

/**
 * Packs one month's units into its study days. Units are paced so the work
 * spreads evenly across the month. With `eager` off, a unit that fits in a day waits
 * for a day with room; with it on, any unit may be split to use leftover time.
 */
function scheduleMonth(dates: string[], units: Unit[], reviews: ReviewState, capacity: number, endDate: string, eager: boolean, rules: ScheduleRules): { days: PlanDay[]; ok: boolean } {
  const queue = [...units];
  const days: PlanDay[] = [];
  const monthMinutes = units.reduce((sum, unit) => sum + unit.remaining, 0);
  let placedSoFar = 0;
  dates.forEach((date, dayIndex) => {
    let available = capacity;
    const tasks: PlanTask[] = [];
    const add = (task: Omit<PlanTask, "id">) => tasks.push({ ...task, id: `${date}-${tasks.length + 1}` });

    // Spaced reviews fill the gaps around new work, but once one is REVIEW_SLACK_DAYS late it takes priority.
    const recalled: string[] = [];
    const placeReviews = (urgentOnly: boolean) => {
      const cutoff = urgentOnly ? addDaysIso(date, -REVIEW_SLACK_DAYS) : date;
      const due = reviews.pending.filter((item) => item.due <= cutoff).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.order - b.order));
      for (const item of due) {
        if (!recalled.includes(item.skillId)) {
          const newSlot = recalled.length % SKILLS_PER_REVIEW_SLOT === 0;
          if (newSlot && available < rules.reviewSlot) break;
          recalled.push(item.skillId);
          if (newSlot) available -= rules.reviewSlot;
        }
        reviews.pending.splice(reviews.pending.indexOf(item), 1);
      }
    };
    placeReviews(true);

    // Cumulative pacing: by the end of day i, about (i + 1) / n of the month's work should be placed.
    // Work starts only if that keeps the month at most half a day's work ahead of an even spread,
    // unless the days left are running out, in which case every free minute is used.
    const target = (monthMinutes * (dayIndex + 1)) / dates.length;
    const daysLeft = dates.length - dayIndex;
    const micro = rules.mode === "micro";
    // A unit that waits (a project that needs days of logging first) isn't eligible until then.
    const eligible = (unit: Unit) => !micro || !unit.waitFor || (unit.eligibleFrom !== undefined && date >= unit.eligibleFrom) || dayIndex >= dates.length - WAIT_FALLBACK_DAYS;
    /**
     * Microlearning: a unit is ready when nothing it depends on is still queued: earlier units of
     * its own skill and every (transitive) prerequisite skill; for a project, the skills it applies;
     * for the month's check-in, everything except work that is still waiting.
     */
    const ready = (unit: Unit): boolean => {
      if (!eligible(unit)) return false;
      if (unit.kind === "milestone_check") return queue.every((other) => other === unit || !eligible(other));
      const before = queue.slice(0, queue.indexOf(unit));
      if (unit.skillId) {
        const prerequisites = PREREQUISITES.get(unit.skillId);
        return !before.some((other) => other.skillId !== undefined && (other.skillId === unit.skillId || prerequisites?.has(other.skillId)));
      }
      return !queue.some((other) => other.skillId !== undefined && unit.needs?.includes(other.skillId));
    };
    /** Legacy plans: strictly the next unit. Microlearning: every ready unit, in queue order. */
    const candidates = (): Unit[] => (micro ? queue.filter(ready) : queue.slice(0, 1));
    /** Places (part of) `unit`; false when nothing of it fits today. */
    const place = (unit: Unit, splittable: boolean): boolean => {
      let minutes: number;
      let sections = 0;
      if (unit.remaining <= available) {
        minutes = unit.remaining;
        sections = (unit.segments?.length ?? 0) - (unit.segmentIndex ?? 0);
      } else if (splittable && unit.segments) {
        ({ minutes, count: sections } = wholeSections(unit, available));
        if (minutes === 0) return false;
      } else if (splittable && available >= rules.minPart) minutes = available;
      else return false;
      const task: PlanTask = { id: `${date}-${tasks.length + 1}`, kind: unit.kind, title: unit.title, minutes, content: unit.content };
      if (unit.skillId) task.skillId = unit.skillId;
      if (unit.projectId) task.projectId = unit.projectId;
      tasks.push(task);
      unit.placed.push(task);
      unit.remaining -= minutes;
      if (unit.segments) unit.segmentIndex = (unit.segmentIndex ?? 0) + sections;
      available -= minutes;
      placedSoFar += minutes;
      if (unit.remaining === 0) {
        queue.splice(queue.indexOf(unit), 1);
        if (unit.skillId) for (const waiting of queue) if (waiting.waitFor?.skillId === unit.skillId) waiting.eligibleFrom = addDaysIso(date, waiting.waitFor.days);
        if (unit.triggersReviews && unit.skillId) {
          for (const offset of SPACED_REVIEW_OFFSETS) {
            const dueDate = addDaysIso(date, offset);
            if (dueDate < endDate) reviews.pending.push({ skillId: unit.skillId, due: dueDate, order: (reviews.order += 1) });
          }
        }
      }
      return true;
    };
    while (queue.length && available > 0) {
      const remainingWork = queue.reduce((sum, entry) => sum + entry.remaining, 0);
      const runningOut = remainingWork > (daysLeft - 1) * capacity * PACING_SLACK;
      // Legacy: the next unit or nothing. Microlearning: the first ready unit that paces and fits,
      // so a gap too small for the next lesson section can take another ready activity.
      const placed = candidates().some((unit) => (runningOut || placedSoFar + Math.min(unit.remaining, capacity) / 2 <= target) && place(unit, eager || unit.minutes > capacity || unit.remaining < unit.minutes));
      if (!placed) break;
    }

    placeReviews(false);

    // Microlearning: a light day takes the next prerequisite-ready activity early (queue order is
    // prerequisite order), after due reviews. Never the month's check-in, never past the session,
    // and a unit that fits in one day is only taken whole, so nothing is padded or repeated.
    if (micro) {
      const floor = capacity * LIGHT_DAY_SHARE;
      while (queue.length && capacity - available < floor) {
        const placed = candidates().some((unit) => unit.kind !== "milestone_check" && place(unit, unit.minutes > capacity || unit.remaining < unit.minutes));
        if (!placed) break;
      }
    }
    if (recalled.length) {
      add({
        kind: "spaced_review",
        title: `Spaced review: ${recalled.map((id) => GRAPH.get(id)?.title ?? id).join("; ")}`,
        minutes: Math.ceil(recalled.length / SKILLS_PER_REVIEW_SLOT) * rules.reviewSlot,
        skillIds: recalled,
        content: SELF_GUIDED,
      });
    }

    // Every learning day ends with a reflection. A day with nothing else is a buffer day.
    const buffer = tasks.length === 0;
    if (!buffer) add({ kind: "reflection", title: "Reflection: what did you learn, and where will you use it?", minutes: rules.reflection, content: SELF_GUIDED });
    days.push({ date, weekday: weekdayOf(date), minutes: tasks.reduce((sum, task) => sum + task.minutes, 0), tasks, buffer });
  });
  return { days, ok: queue.length === 0 };
}

function schedule(input: PlanInput, monthUnits: Unit[][], endDate: string, rules: ScheduleRules): ScheduleResult {
  const studyDays = new Set(input.studyDays);
  const capacity = rules.dayMinutes - rules.reflection;
  const months = monthBoundaries(input.startDate, input.durationMonths);
  const reviews: ReviewState = { pending: [], order: 0 };
  const days: PlanDay[] = [];
  let lastStudyDate = input.startDate;
  const unitMinutes = monthUnits.flat().reduce((sum, unit) => sum + unit.minutes, 0);

  for (let monthIndex = 0; monthIndex < months.length; monthIndex += 1) {
    const { start, end } = months[monthIndex];
    const dates: string[] = [];
    for (let date = start; date < end; date = addDaysIso(date, 1)) if (studyDays.has(weekdayOf(date))) dates.push(date);
    if (dates.length) lastStudyDate = dates[dates.length - 1];

    const snapshot: ReviewState = { pending: reviews.pending.map((item) => ({ ...item })), order: reviews.order };
    let result = scheduleMonth(dates, monthUnits[monthIndex], reviews, capacity, endDate, false, rules);
    if (!result.ok) {
      // Retry the month, splitting tasks to use leftover time, from the same starting state.
      reviews.pending = snapshot.pending;
      reviews.order = snapshot.order;
      for (const unit of monthUnits[monthIndex]) {
        unit.remaining = unit.minutes;
        unit.placed = [];
        if (unit.segments) unit.segmentIndex = 0;
        delete unit.eligibleFrom;
      }
      result = scheduleMonth(dates, monthUnits[monthIndex], reviews, capacity, endDate, true, rules);
    }
    days.push(...result.days);
    if (!result.ok) return { ok: false, days, overflowMonth: monthIndex, unitMinutes };
  }
  // Reviews due on or before the last study day must have been placed.
  if (reviews.pending.some((item) => item.due <= lastStudyDate)) return { ok: false, days, overflowMonth: months.length - 1, unitMinutes };

  // Number the parts of split tasks.
  for (const unit of monthUnits.flat()) {
    if (unit.placed.length > 1) unit.placed.forEach((task, index) => (task.part = { index: index + 1, of: unit.placed.length }));
  }
  return { ok: true, days, unitMinutes };
}

// ── Assembly ─────────────────────────────────────────────────────────────

function weeklyObjective(days: PlanDay[], monthObjective: string): string {
  const tasks = days.flatMap((day) => day.tasks);
  const finished = tasks
    .filter((task) => (task.kind === "practice" || task.kind === "refresher") && (!task.part || task.part.index === task.part.of) && task.skillId)
    .map((task) => GRAPH.get(task.skillId as string))
    .filter((skill): skill is SkillNode => Boolean(skill));
  if (finished.length) {
    const [first, ...rest] = finished;
    return `By the end of this week you can ${lowerFirst(first.objectives[0])}${rest.length ? `, and you'll have practised ${rest.map((skill) => lowerFirst(skill.title)).join(", ")}` : ""}.`;
  }
  const project = tasks.find((task) => task.kind === "project" || task.kind === "capstone");
  if (project) return `Make progress on ${project.title.replace(/^Project: /, "")}.`;
  const started = tasks.find((task) => task.skillId);
  if (started) return `Work through ${GRAPH.get(started.skillId as string)?.title ?? "this week's skill"}.`;
  if (tasks.some((task) => task.kind === "spaced_review")) return "Keep what you've learned fresh with short spaced reviews.";
  return `Buffer week: catch up, rest or go deeper. Month goal: ${lowerFirst(monthObjective)}`;
}

function tailoring(professionLabel: string): string {
  return `Base it on a task from your own work or studies (${professionLabel}). Use invented details wherever real ones are confidential.`;
}

interface AttemptOk {
  ok: true;
  plan: Plan;
}
interface AttemptFail {
  ok: false;
  neededMinutes: number;
  availableMinutes: number;
  studyDays: number;
  deferred: DeferredSkill[];
}

function attempt(input: PlanInput): AttemptOk | AttemptFail {
  const template = getTemplate(input.trackId, input.durationMonths);
  if (!template) throw new Error(`No ${input.durationMonths}-month template for ${input.trackId}`);
  const endDate = addMonthsIso(input.startDate, input.durationMonths);
  if (!endDate) throw new Error("Invalid start date");

  const rules = rulesFor(input);
  const { kept, deferred, essentials } = select(input, template);
  const selected = treat(input, kept, essentials, template, rules);
  const goalSkills = new Set(input.outcomes.flatMap((outcome) => template.outcomeSkills[outcome] ?? []));
  for (const id of input.objective ? OBJECTIVE_SKILLS[input.objective] ?? [] : []) goalSkills.add(id);
  const keptIds = new Set(selected.map((entry) => entry.skill.id));

  // Order within each month: prerequisites first, then essentials, then goal skills, then template order.
  const ordered: Selected[][] = template.months.map((_, month) => {
    const inMonth = selected.filter((entry) => entry.month === month);
    const ids = topologicalOrder(
      inMonth.map((entry) => entry.skill.id),
      GRAPH,
      (id) => (essentials.has(id) ? 0 : goalSkills.has(id) ? 1 : 2),
    );
    return ids.map((id) => inMonth.find((entry) => entry.skill.id === id) as Selected);
  });

  // A sessions-only project (such as a two-week log) is added when it fits; if the plan
  // only fits without it, it is left out rather than making the whole plan not fit.
  const build = (withOptional: boolean) => {
    const projects: PlannedProject[] = [];
    const monthUnits: Unit[][] = template.months.map((month, index) => {
    const units = ordered[index].flatMap((entry) => unitsForSkill(entry, rules));
    for (const [project, kind] of [
      [month.project, "project"],
      [month.capstone, "capstone"],
    ] as const) {
      if (!project) continue;
      if (kind === "project" && project.skills.some((id) => !keptIds.has(id))) continue;
      if (project.sessionsOnly && (rules.mode !== "micro" || !withOptional)) continue;
      units.push(projectUnit(project, kind));
      projects.push({ id: project.id, kind, title: project.title, brief: project.brief, requirements: project.requirements, completion: project.completion, month: index, minutes: project.minutes, tailoring: tailoring(input.professionLabel) });
    }
    units.push({ kind: "milestone_check", title: `Month ${index + 1} check-in: ${month.milestone}`, minutes: rules.milestone, remaining: rules.milestone, content: SELF_GUIDED, placed: [] });
    return units;
    });
    return { projects, monthUnits };
  };

  let { projects, monthUnits } = build(true);
  let result = schedule(input, monthUnits, endDate, rules);
  let omittedProjects: OmittedProject[] = [];
  if (!result.ok && template.months.some((month) => month.project?.sessionsOnly || month.capstone?.sessionsOnly)) {
    const withOptional = projects;
    ({ projects, monthUnits } = build(false));
    result = schedule(input, monthUnits, endDate, rules);
    if (result.ok) {
      omittedProjects = withOptional
        .filter((project) => !projects.some((kept) => kept.id === project.id))
        .map((project) => ({
          id: project.id,
          title: project.title,
          month: project.month,
          reason: `The optional project "${project.title}" is left out because it doesn't fit your study time. Choose longer sessions or more study days to include it.`,
        }));
    }
  }
  const boundaries = monthBoundaries(input.startDate, input.durationMonths);
  const studyDayCount = boundaries.reduce((sum, { start, end }) => {
    let count = 0;
    for (let date = start; date < end; date = addDaysIso(date, 1)) if (input.studyDays.includes(weekdayOf(date))) count += 1;
    return sum + count;
  }, 0);
  const availableMinutes = studyDayCount * rules.dayMinutes;

  if (!result.ok) {
    const reviewing = selected.filter((entry) => entry.treatment !== "refresher").length;
    const estimatedReviews = Math.ceil((reviewing * SPACED_REVIEW_OFFSETS.filter((offset) => offset < input.durationMonths * 30).length) / SKILLS_PER_REVIEW_SLOT) * rules.reviewSlot;
    const learningDays = Math.min(studyDayCount, monthUnits.flat().length);
    return { ok: false, neededMinutes: result.unitMinutes + estimatedReviews + learningDays * rules.reflection, availableMinutes, studyDays: studyDayCount, deferred };
  }

  const requiredMinutes = result.days.reduce((sum, day) => sum + day.minutes, 0);
  const months: PlanMonth[] = boundaries.map(({ start, end }, index) => {
    const monthDays = result.days.filter((day) => day.date >= start && day.date < end);
    const weeks: PlanWeek[] = [];
    for (let weekStart = start; weekStart < end; weekStart = addDaysIso(weekStart, 7)) {
      const weekEndExclusive = addDaysIso(weekStart, 7) < end ? addDaysIso(weekStart, 7) : end;
      const weekDays = monthDays.filter((day) => day.date >= weekStart && day.date < weekEndExclusive);
      weeks.push({
        index: 0,
        startDate: weekStart,
        endDate: addDaysIso(weekEndExclusive, -1),
        objective: weeklyObjective(weekDays, template.months[index].objective),
        minutes: weekDays.reduce((sum, day) => sum + day.minutes, 0),
        days: weekDays,
      });
    }
    const month = template.months[index];
    return {
      index,
      startDate: start,
      endDate: addDaysIso(end, -1),
      milestone: month.milestone,
      objective: month.objective,
      completion: month.completion,
      skills: ordered[index].map((entry) => entry.skill.id),
      projectId: projects.find((project) => project.month === index)?.id,
      minutes: monthDays.reduce((sum, day) => sum + day.minutes, 0),
      weeks,
    };
  });
  let weekNumber = 0;
  for (const month of months) for (const week of month.weeks) week.index = (weekNumber += 1);

  const minutesBySkill = new Map<string, number>();
  for (const day of result.days) for (const task of day.tasks) if (task.skillId) minutesBySkill.set(task.skillId, (minutesBySkill.get(task.skillId) ?? 0) + task.minutes);
  const skills: PlannedSkill[] = ordered.flat().map((entry) => ({
    skillId: entry.skill.id,
    title: entry.skill.title,
    month: entry.month,
    treatment: entry.treatment,
    placement: entry.placement,
    safety: essentials.has(entry.skill.id),
    minutes: minutesBySkill.get(entry.skill.id) ?? 0,
    reasons: entry.reasons,
    objectives: entry.skill.objectives,
    content: contentFor(entry.skill.id),
  }));

  const chosen = input.outcomes.filter((outcome) => template.outcomeSkills[outcome]);
  const objectives: PlanObjective[] = [...chosen, ...input.trackOutcomes.filter((outcome) => !chosen.includes(outcome))].map((text) => ({
    text,
    goal: chosen.includes(text),
    skillIds: (template.outcomeSkills[text] ?? []).filter((id) => keptIds.has(id)),
  }));

  const ratio = requiredMinutes / availableMinutes;
  const status = input.scope === "core" ? "reduced" : ratio > FULL_THRESHOLD ? "full" : "fits";
  const statusMessage =
    status === "reduced"
      ? `This focused plan leaves out ${deferred.length} optional ${deferred.length === 1 ? "skill" : "skills"} so the essentials fit your study time.`
      : status === "full"
        ? "This plan is full: it uses nearly all the study time you chose, with little room to catch up."
        : "This plan fits your study time, with some room to catch up or go deeper.";

  const taskCount = result.days.reduce((sum, day) => sum + day.tasks.length, 0);
  const projectCount = projects.filter((project) => project.kind === "project").length;
  const completion = [
    `Complete all ${taskCount} scheduled tasks.`,
    `Meet the completion criteria for all ${skills.length} skills.`,
    projectCount ? `Deliver ${projectCount} ${projectCount === 1 ? "project" : "projects"} and the capstone, meeting every requirement.` : "Deliver the capstone, meeting every requirement.",
    `Complete all ${template.months.length} monthly check-ins against each milestone's criteria.`,
  ];

  return {
    ok: true,
    plan: {
      versions: versionsFor(template, input.placement),
      trackId: input.trackId,
      trackName: input.trackName,
      durationMonths: input.durationMonths,
      startDate: input.startDate,
      endDate: addDaysIso(endDate, -1),
      timeZone: input.timeZone,
      scope: input.scope,
      status,
      statusMessage,
      objectives,
      time: { availableMinutes, requiredMinutes, weeklyMinutes: rules.dayMinutes * new Set(input.studyDays).size, studyDays: studyDayCount },
      ...(rules.session ? { session: { minutes: rules.session, name: SESSION_FORMATS[rules.session].name, allocation: SESSION_FORMATS[rules.session].allocation } } : {}),
      skills,
      deferred,
      projects,
      ...(omittedProjects.length ? { omittedProjects } : {}),
      months,
      completion,
    },
  };
}

const hoursText = (minutes: number) => `${Math.round(minutes / 60)} ${Math.round(minutes / 60) === 1 ? "hour" : "hours"}`;

/**
 * Generates a plan, or explains why it doesn't fit and offers options:
 * a focused (core-only) plan, more minutes per day, more study days or a
 * longer plan. Each option is checked by generating it, so every option
 * offered really fits.
 */
export function generatePlan(input: PlanInput): PlanOutcome {
  const first = attempt(input);
  if (first.ok) return { fits: true, plan: first.plan };

  const template = getTemplate(input.trackId, input.durationMonths) as CurriculumTemplate;
  const options: FitOption[] = [];
  if (input.scope === "full") {
    const core = attempt({ ...input, scope: "core" });
    if (core.ok && core.plan.deferred.length) {
      options.push({
        kind: "reduce_scope",
        label: "Focus on the core skills",
        detail: `Keep your schedule and leave out ${core.plan.deferred.length} optional ${core.plan.deferred.length === 1 ? "skill" : "skills"}.`,
        leftOut: core.plan.deferred,
      });
    }
  }
  const rules = rulesFor(input);
  if (rules.session) {
    const current = rules.session;
    const session = SESSION_MINUTES.find((value) => value > current && attempt({ ...input, sessionMinutes: value }).ok);
    if (session) options.push({ kind: "more_minutes", label: `Use ${session}-minute ${SESSION_FORMATS[session].name} sessions`, detail: `Same days, ${session - current} more minutes each session.`, sessionMinutes: session });
  } else {
    const current = rules.dayMinutes;
    const minutes = dailyMinuteOptions.find((value) => value > current && attempt({ ...input, dailyMinutes: value as DailyMinutes }).ok);
    if (minutes) options.push({ kind: "more_minutes", label: `Study ${minutes} minutes a day`, detail: `Same days, ${minutes - current} more minutes each day.`, dailyMinutes: minutes });
  }
  const extra: Weekday[] = [];
  for (const day of DAY_SUGGESTION_ORDER.filter((value) => !input.studyDays.includes(value))) {
    extra.push(day);
    const studyDays = WEEKDAYS.filter((value) => input.studyDays.includes(value) || extra.includes(value));
    if (attempt({ ...input, studyDays }).ok) {
      options.push({ kind: "more_days", label: `Add ${extra.map((value) => DAY_LABEL[value]).join(", ")}`, detail: `Study ${studyDays.length} days a week at ${rules.dayMinutes} minutes${rules.session ? " a session" : ""}.`, studyDays });
      break;
    }
  }
  const longer = templates
    .filter((entry) => entry.trackId === input.trackId && entry.durationMonths > input.durationMonths)
    .map((entry) => entry.durationMonths)
    .sort((a, b) => a - b)
    .find((durationMonths) => attempt({ ...input, durationMonths }).ok);
  if (longer) options.push({ kind: "longer_duration", label: `Make it a ${longer}-month plan`, detail: "Same schedule, more time. Longer plans also add skills and projects.", durationMonths: longer });

  const noFit: NoFit = {
    versions: versionsFor(template, input.placement),
    trackId: input.trackId,
    durationMonths: input.durationMonths,
    scope: input.scope,
    message:
      first.neededMinutes > first.availableMinutes
        ? `This plan needs about ${hoursText(first.neededMinutes)} of study, and your schedule has about ${hoursText(first.availableMinutes)}. We won't squeeze it in; choose one of these instead.`
        : `This plan needs about ${hoursText(first.neededMinutes)} of study. Your schedule has about ${hoursText(first.availableMinutes)} in total, but lessons build on each other and reviews need spacing, so some days would be overloaded. We won't squeeze it in; choose one of these instead.`,
    time: { availableMinutes: first.availableMinutes, requiredMinutes: 0, weeklyMinutes: rules.dayMinutes * new Set(input.studyDays).size, studyDays: first.studyDays, neededMinutes: first.neededMinutes },
    options,
  };
  return { fits: false, noFit };
}
