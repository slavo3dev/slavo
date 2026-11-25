/**
 * Mastery-based progression (Phase 02B.2 Part B, B3; design in doc 20 §3–§9).
 *
 * The curriculum engine still produces the roadmap: order, prerequisites, safety topics,
 * months, milestones, projects and the PDF. This layer decides what a saved learner's session
 * holds on a given day, from the roadmap and the learner's *verified* record:
 *
 *   1. Recall first: the last completed lesson, then due reviews (safety first, then the most
 *      overdue), within the format's recall budget. What doesn't fit rolls forward; nothing is
 *      dropped.
 *   2. Remediation for one lesson whose mastery check wasn't passed: corrective explanations,
 *      the summary, a worked example, an optional practice activity and unseen questions.
 *   3. New work in roadmap order, skipping skills whose hard-gated prerequisites aren't
 *      demonstrated or credited (other branches keep moving).
 *   4. Explain and Reflect minutes are always kept.
 *
 * Pure and deterministic: the same plan, record, date and library give the same composition.
 * No React, Next.js or database imports; shared with the future mobile app via the server API.
 * It never decides completion or mastery: the database does, from recorded answers.
 */
import { RECALL_MIN_PLAYABLE, type KnowledgeCheckBlock, type LessonContent } from "../content/model";
import { getSkill } from "../curriculum/skills";
import type { Plan, PlanTask } from "../curriculum/types";
import { daysBetween } from "../curriculum/dates";

export const PROGRESSION_VERSION = "progression.2026-12-28.1";

/** Adaptive review ladder, in days after the learner's actual activity. Mirrored in migration 0700. */
export const REVIEW_LADDER = [1, 3, 7, 14, 30] as const;
export const LAST_STEP = REVIEW_LADDER.length - 1;

export type SessionFormat = 12 | 24 | 45;
/** Recall budget per format (minutes) and how many review items (2 questions each) fit in it. */
export const RECALL_BUDGET: Record<SessionFormat, number> = { 12: 3, 24: 5, 45: 8 };
export const RECALL_ITEMS: Record<SessionFormat, number> = { 12: 2, 24: 3, 45: 5 };
export const QUESTIONS_PER_REVIEW = 2;
export const MASTERY_QUESTIONS = 3;
export const MASTERY_PASS = 2;
export const MASTERY_MINUTES = 2;
export const EXPLAIN_MINUTES: Record<SessionFormat, number> = { 12: 1, 24: 2, 45: 3 };
export const REFLECT_MINUTES: Record<SessionFormat, number> = { 12: 1, 24: 2, 45: 3 };
export const REMEDIATION_MINUTES: Record<SessionFormat, number> = { 12: 3, 24: 5, 45: 6 };
/** When a task doesn't fit, look at most this many pending tasks further for one that does (each skill keeps its own order). */
export const LOOKAHEAD = 3;
/** After this many unsuccessful mastery attempts, suggest the AI Mentor or rereading (advice only). */
export const ATTEMPTS_BEFORE_ADVICE = 3;

export const NEW_WORK_KINDS = new Set(["lesson", "practice", "review_lesson", "refresher", "project", "capstone", "milestone_check"]);

export type MasterySource = "placement" | "demonstrated" | "reviewed" | "test_out";
export type RecallPurpose = "mastery" | "review";

/** A snapshot of verified rows only (read as the learner, written only by definer functions). */
export interface LearnerRecord {
  /** Task keys of the current revision completed in completed sessions. */
  completedTaskKeys: readonly string[];
  /** Skills whose lesson was finished (final practice part completed), oldest first, any revision. */
  completedSkills: readonly string[];
  mastery: readonly { skillId: string; source: MasterySource }[];
  /** Recall answers, oldest first. */
  answers: readonly { skillId: string; lessonId: string; checkId: string; correct: boolean; counts: boolean; purpose: RecallPurpose; sessionId: string; date: string }[];
  /** Open reviews on the ladder. */
  reviews: readonly { id: number; skillId: string; lessonId: string; step: number; dueDate: string }[];
  /** Skills with a submitted explanation (practical evidence). */
  explained: readonly string[];
}

export const EMPTY_RECORD: LearnerRecord = { completedTaskKeys: [], completedSkills: [], mastery: [], answers: [], reviews: [], explained: [] };

export interface LessonLookup {
  forSkill: (skillId: string) => LessonContent | undefined;
}

// ── Review ladder ───────────────────────────────────────────────────────

/** The next ladder step after a review: up on success, back one (at least step 0) on failure. Null = graduated. */
export function nextReviewStep(step: number, recalled: boolean, safety: boolean): { step: number; offsetDays: number } | null {
  const current = Math.min(Math.max(step, 0), LAST_STEP);
  if (!recalled) {
    const back = Math.max(current - 1, 0);
    return { step: back, offsetDays: REVIEW_LADDER[back] };
  }
  if (current < LAST_STEP) return { step: current + 1, offsetDays: REVIEW_LADDER[current + 1] };
  return safety ? { step: LAST_STEP, offsetDays: REVIEW_LADDER[LAST_STEP] } : null;
}

// ── Skill states ────────────────────────────────────────────────────────

export type SkillState = "locked" | "available" | "completed" | "practise_again" | "needs_mentor_review" | "demonstrated" | "credited";

export interface SkillStatus {
  skillId: string;
  title: string;
  safety: boolean;
  /** hard: dependants wait for demonstrated mastery; guided: recommended order only (preview lessons). */
  gating: "hard" | "guided";
  state: SkillState;
  /** Hard-gated prerequisites not yet demonstrated or credited. */
  lockedBy: string[];
  /** Guided prerequisites not yet demonstrated: shown as "recommended after". */
  recommendedAfter: string[];
  refreshDue: boolean;
  masteryAttempts: number;
  /** Unseen recall questions left for this learner. */
  freshQuestions: number;
}

const playablePool = (lesson: LessonContent | undefined): KnowledgeCheckBlock[] => (lesson?.recall && lesson.recall.length >= RECALL_MIN_PLAYABLE ? lesson.recall : []);

export function isSafety(plan: Plan, skillId: string): boolean {
  return Boolean(plan.skills.find((skill) => skill.skillId === skillId)?.safety || getSkill(skillId)?.safety.essential);
}

/**
 * Only reviewed lessons gate their dependants; preview lessons guide ("recommended after").
 * Safety topics hard-gate as soon as their lesson, and so its assessment, is reviewed (owner
 * decision 6), but never on an unvalidated assessment (owner instruction, B6). Until then they
 * stay required, first in recall and never credited by placement. A skill without a playable
 * recall pool can't be demonstrated, so it gates on completion instead.
 */
export function gatingOf(_plan: Plan, skillId: string, lessons: LessonLookup): "hard" | "guided" {
  return lessons.forSkill(skillId)?.status === "reviewed" ? "hard" : "guided";
}

interface Facts {
  satisfied: (skillId: string) => boolean;
  demonstrated: Set<string>;
  credited: Set<string>;
  completed: Set<string>;
  attempts: Map<string, number>;
  seen: Map<string, Map<string, string>>;
}

function factsOf(plan: Plan, record: LearnerRecord, lessons: LessonLookup): Facts {
  const demonstrated = new Set(record.mastery.filter((row) => row.source !== "placement").map((row) => row.skillId));
  const credited = new Set(record.mastery.filter((row) => row.source === "placement" && !isSafety(plan, row.skillId)).map((row) => row.skillId));
  const completed = new Set(record.completedSkills);
  const attempts = new Map<string, number>();
  const sessionsBySkill = new Map<string, Set<string>>();
  const seen = new Map<string, Map<string, string>>();
  for (const answer of record.answers) {
    if (answer.purpose === "mastery") {
      const set = sessionsBySkill.get(answer.skillId) ?? new Set<string>();
      set.add(answer.sessionId);
      sessionsBySkill.set(answer.skillId, set);
    }
    const byCheck = seen.get(answer.lessonId) ?? new Map<string, string>();
    byCheck.set(answer.checkId, answer.date);
    seen.set(answer.lessonId, byCheck);
  }
  for (const [skillId, set] of sessionsBySkill) attempts.set(skillId, set.size);
  const satisfied = (skillId: string) => demonstrated.has(skillId) || credited.has(skillId) || (completed.has(skillId) && playablePool(lessons.forSkill(skillId)).length === 0);
  return { satisfied, demonstrated, credited, completed, attempts, seen };
}

function prerequisitesInPlan(plan: Plan, skillId: string): string[] {
  const inPlan = new Set(plan.skills.map((skill) => skill.skillId));
  return (getSkill(skillId)?.prerequisites ?? []).filter((id) => inPlan.has(id));
}

function freshCount(lesson: LessonContent | undefined, facts: Facts): number {
  const seen = lesson ? facts.seen.get(lesson.id) : undefined;
  return playablePool(lesson).filter((check) => !seen?.has(check.id)).length;
}

export function skillStatuses(plan: Plan, record: LearnerRecord, date: string, lessons: LessonLookup): SkillStatus[] {
  const facts = factsOf(plan, record, lessons);
  const due = new Set(record.reviews.filter((review) => review.dueDate <= date).map((review) => review.skillId));
  return plan.skills.map((skill) => {
    const prereqs = prerequisitesInPlan(plan, skill.skillId);
    const lockedBy = prereqs.filter((id) => gatingOf(plan, id, lessons) === "hard" && !facts.satisfied(id));
    const recommendedAfter = prereqs.filter((id) => gatingOf(plan, id, lessons) === "guided" && !facts.satisfied(id) && !facts.completed.has(id));
    const lesson = lessons.forSkill(skill.skillId);
    const fresh = freshCount(lesson, facts);
    const attempts = facts.attempts.get(skill.skillId) ?? 0;
    let state: SkillState;
    if (facts.demonstrated.has(skill.skillId)) state = "demonstrated";
    else if (facts.credited.has(skill.skillId)) state = "credited";
    else if (facts.completed.has(skill.skillId)) {
      const pool = playablePool(lesson).length;
      state = pool === 0 ? "completed" : attempts > 0 && fresh < MASTERY_QUESTIONS ? "needs_mentor_review" : attempts > 0 ? "practise_again" : "completed";
    } else state = lockedBy.length ? "locked" : "available";
    return { skillId: skill.skillId, title: skill.title, safety: skill.safety, gating: gatingOf(plan, skill.skillId, lessons), state, lockedBy, recommendedAfter, refreshDue: due.has(skill.skillId), masteryAttempts: attempts, freshQuestions: fresh };
  });
}

// ── Day composition ─────────────────────────────────────────────────────

export interface ComposedQuestion {
  check: KnowledgeCheckBlock;
  /** Never answered by this learner before. */
  fresh: boolean;
}

export interface RecallItem {
  kind: "last_lesson" | "review";
  skillId: string;
  lesson: LessonContent;
  reviewId: number;
  step: number;
  dueDate: string;
  overdueDays: number;
  safety: boolean;
  questions: ComposedQuestion[];
}

export interface Remediation {
  skillId: string;
  lesson: LessonContent;
  attempt: number;
  /** The questions missed in the last attempt: their explanations are shown (the answers were already revealed). */
  missed: KnowledgeCheckBlock[];
  questions: ComposedQuestion[];
  /** Advice only: suggest the AI Mentor or rereading after repeated attempts. */
  advise: boolean;
}

export interface MasteryCheck {
  skillId: string;
  lesson: LessonContent;
  questions: ComposedQuestion[];
  /** The lesson was finished in an earlier session whose budget had no room for the check: it opens this session, before new work. */
  standalone?: boolean;
}

export interface DayComposition {
  version: string;
  date: string;
  format: SessionFormat;
  recall: RecallItem[];
  /** Due reviews that didn't fit today's recall budget: they roll to the next session. */
  deferredReviews: number;
  remediation: Remediation | null;
  tasks: PlanTask[];
  /** Lessons finished by this session, with their mastery questions (none when the pool isn't playable). */
  mastery: MasteryCheck[];
  /** Lessons finished by this session that get an Explain step. */
  explain: LessonContent[];
  /** Skills skipped today because a hard-gated prerequisite isn't demonstrated yet. */
  locked: { skillId: string; lockedBy: string[] }[];
  /** Guided order: lessons played before their (preview) prerequisite was demonstrated. */
  recommendedAfter: { skillId: string; after: string[] }[];
  minutes: { recall: number; remediation: number; work: number; explain: number; reflect: number; total: number };
  /** Roadmap study days before `date` whose new work isn't done yet. */
  behindDays: number;
  /** Lessons finished today whose mastery check moves to the next session (no room left today). */
  checkNextSession: string[];
  /** Nothing left to learn or review today. */
  empty: boolean;
}

export const finalPart = (task: PlanTask) => !task.part || task.part.index === task.part.of;

/** Unseen questions first (pool order), then those seen longest ago. Deterministic. */
export function pickQuestions(lesson: LessonContent, facts: Pick<Facts, "seen">, count: number, exclude: ReadonlySet<string> = new Set()): ComposedQuestion[] {
  const seen = facts.seen.get(lesson.id);
  const pool = playablePool(lesson).filter((check) => !exclude.has(`${lesson.id}|${check.id}`));
  const fresh = pool.filter((check) => !seen?.has(check.id));
  const stale = pool.filter((check) => seen?.has(check.id)).sort((a, b) => (seen?.get(a.id) ?? "").localeCompare(seen?.get(b.id) ?? "") || pool.indexOf(a) - pool.indexOf(b));
  return [...fresh.map((check) => ({ check, fresh: true })), ...stale.map((check) => ({ check, fresh: false }))].slice(0, count);
}

export function roadmapTasks(plan: Plan): { date: string; task: PlanTask }[] {
  return plan.months.flatMap((month) => month.weeks.flatMap((week) => week.days.flatMap((day) => (day.buffer ? [] : day.tasks.map((task) => ({ date: day.date, task }))))));
}

export function composeDay(plan: Plan, record: LearnerRecord, date: string, lessons: LessonLookup): DayComposition {
  const format = (plan.session?.minutes ?? 24) as SessionFormat;
  const budget = format;
  const facts = factsOf(plan, record, lessons);
  const used = new Set<string>();
  const take = (lesson: LessonContent, questions: ComposedQuestion[]) => questions.forEach((question) => used.add(`${lesson.id}|${question.check.id}`));

  // 2 (decided first, so its skill isn't also reviewed): remediation for the oldest lesson whose
  // mastery check wasn't passed and that still has unseen questions. Safety first.
  const candidates = record.completedSkills.filter((skillId) => {
    if (facts.demonstrated.has(skillId) || facts.credited.has(skillId)) return false;
    const lesson = lessons.forSkill(skillId);
    return (facts.attempts.get(skillId) ?? 0) > 0 && freshCount(lesson, facts) >= MASTERY_QUESTIONS;
  });
  candidates.sort((a, b) => Number(isSafety(plan, b)) - Number(isSafety(plan, a)));
  let remediation: Remediation | null = null;
  const remediationSkill = candidates[0];
  if (remediationSkill) {
    const lesson = lessons.forSkill(remediationSkill) as LessonContent;
    const attempt = facts.attempts.get(remediationSkill) ?? 0;
    const lastSession = [...record.answers].reverse().find((answer) => answer.skillId === remediationSkill && answer.purpose === "mastery")?.sessionId;
    const missedIds = record.answers.filter((answer) => answer.sessionId === lastSession && answer.skillId === remediationSkill && answer.purpose === "mastery" && !answer.correct).map((answer) => answer.checkId);
    const missed = playablePool(lesson).filter((check) => missedIds.includes(check.id)).slice(0, 3);
    const questions = pickQuestions(lesson, facts, MASTERY_QUESTIONS).filter((question) => question.fresh);
    take(lesson, questions);
    remediation = { skillId: remediationSkill, lesson, attempt: attempt + 1, missed, questions, advise: attempt >= ATTEMPTS_BEFORE_ADVICE };
  }

  // 2b. A lesson finished last time without its mastery check (its final practice filled the
  // session): the check and the Explain step open this session. Safety first, then oldest.
  const practiceSkills = new Set(roadmapTasks(plan).filter(({ task }) => task.kind === "practice" && task.skillId).map(({ task }) => task.skillId as string));
  const checkDue = record.completedSkills
    .filter((skillId) => skillId !== remediationSkill && practiceSkills.has(skillId) && !facts.satisfied(skillId) && !facts.demonstrated.has(skillId) && (facts.attempts.get(skillId) ?? 0) === 0)
    .filter((skillId) => freshCount(lessons.forSkill(skillId), facts) >= MASTERY_QUESTIONS)
    .sort((a, b) => Number(isSafety(plan, b)) - Number(isSafety(plan, a)));
  const checkDueSet = new Set(checkDue);

  // 1. Recall: the last completed lesson first, then safety, then most overdue.
  const last = record.completedSkills[record.completedSkills.length - 1];
  const due = record.reviews
    .filter((review) => review.dueDate <= date && review.skillId !== remediationSkill && !checkDueSet.has(review.skillId) && playablePool(lessons.forSkill(review.skillId)).length > 0)
    .map((review) => ({ review, safety: isSafety(plan, review.skillId), isLast: review.skillId === last && review.step === 0 }))
    .sort((a, b) => Number(b.isLast) - Number(a.isLast) || Number(b.safety) - Number(a.safety) || a.review.dueDate.localeCompare(b.review.dueDate) || a.review.id - b.review.id);
  const seenSkills = new Set<string>();
  const unique = due.filter((entry) => (seenSkills.has(entry.review.skillId) ? false : (seenSkills.add(entry.review.skillId), true)));
  const recall: RecallItem[] = [];
  for (const entry of unique.slice(0, RECALL_ITEMS[format])) {
    const lesson = lessons.forSkill(entry.review.skillId) as LessonContent;
    const questions = pickQuestions(lesson, facts, QUESTIONS_PER_REVIEW, used);
    take(lesson, questions);
    recall.push({ kind: entry.isLast ? "last_lesson" : "review", skillId: entry.review.skillId, lesson, reviewId: entry.review.id, step: entry.review.step, dueDate: entry.review.dueDate, overdueDays: Math.max(0, daysBetween(entry.review.dueDate, date)), safety: entry.safety, questions });
  }
  let deferredReviews = unique.length - recall.length;
  const recallMinutes = () => Math.ceil(recall.length * 1.5);
  const remediationMinutes = remediation ? REMEDIATION_MINUTES[format] : 0;
  const reflect = REFLECT_MINUTES[format];

  // 3. New work, in roadmap order, gated by prerequisites.
  const done = new Set(record.completedTaskKeys);
  const all = roadmapTasks(plan);
  const pending = all.filter(({ task }) => NEW_WORK_KINDS.has(task.kind) && !done.has(task.id) && !(task.skillId && facts.completed.has(task.skillId)));
  const behindDays = new Set(pending.filter((entry) => entry.date < date).map((entry) => entry.date)).size;
  const locked = new Map<string, string[]>();
  const recommended = new Map<string, string[]>();
  const tasks: PlanTask[] = [];
  const mastery: MasteryCheck[] = [];
  const explain: LessonContent[] = [];
  let work = 0;
  let extra = 0; // mastery and explain minutes for lessons finished today
  const blockedSkills = new Set<string>();
  const finishingToday = new Set<string>();
  const checkLater: string[] = [];
  let skipped = 0;
  const keyOf = (task: PlanTask) => task.skillId ?? task.projectId ?? task.id;

  const costOf = (task: PlanTask) => {
    if (task.kind !== "practice" || !task.skillId || !finalPart(task)) return { minutes: task.minutes, extra: 0 };
    const lesson = lessons.forSkill(task.skillId);
    if (!lesson) return { minutes: task.minutes, extra: 0 };
    return { minutes: task.minutes, extra: (playablePool(lesson).length ? MASTERY_MINUTES : 0) + EXPLAIN_MINUTES[format] };
  };
  const fits = (cost: { minutes: number; extra: number }) => recallMinutes() + remediationMinutes + work + extra + cost.minutes + cost.extra + reflect <= budget;

  // Deferred mastery checks first (before new work), as many as fit.
  for (const skillId of checkDue) {
    const lesson = lessons.forSkill(skillId) as LessonContent;
    const cost = { minutes: 0, extra: MASTERY_MINUTES + EXPLAIN_MINUTES[format] };
    if (!fits(cost)) break;
    const questions = pickQuestions(lesson, facts, MASTERY_QUESTIONS, used).filter((question) => question.fresh);
    take(lesson, questions);
    mastery.push({ skillId, lesson, questions, standalone: true });
    explain.push(lesson);
    extra += cost.extra;
  }

  for (const { task } of pending) {
    const skillId = task.skillId;
    if (blockedSkills.has(keyOf(task))) continue;
    if (skillId && task.kind !== "milestone_check") {
      const prereqs = prerequisitesInPlan(plan, skillId);
      // A prerequisite finished in this same session isn't demonstrated yet: hard gates wait for the database's decision.
      const hardMissing = prereqs.filter((id) => gatingOf(plan, id, lessons) === "hard" && !facts.satisfied(id));
      if (hardMissing.length) {
        locked.set(skillId, hardMissing);
        blockedSkills.add(skillId);
        continue;
      }
      const guided = prereqs.filter((id) => gatingOf(plan, id, lessons) === "guided" && !facts.satisfied(id) && (facts.completed.has(id) || finishingToday.has(id)));
      if (guided.length) recommended.set(skillId, guided);
      // Never start a skill whose own earlier (guided) prerequisite is still pending in the queue.
      const pendingPrereq = prereqs.some((id) => !facts.completed.has(id) && !finishingToday.has(id) && pending.some((entry) => entry.task.skillId === id && !tasks.includes(entry.task)));
      if (pendingPrereq) {
        blockedSkills.add(skillId);
        continue;
      }
    }
    let cost = costOf(task);
    let checkNextTime = false;
    if (!fits(cost)) {
      if (tasks.length === 0) {
        // Guarantee progress: make room by rolling non-safety reviews forward (never safety, never dropped).
        while (!fits(cost) && recall.some((item) => !item.safety)) {
          const index = recall.map((item) => !item.safety).lastIndexOf(true);
          recall.splice(index, 1);
          deferredReviews += 1;
        }
        // Still no room: the lesson's final practice goes alone, and its mastery check and
        // Explain step open the next session (see 2b) rather than the work never being issued.
        if (!fits(cost) && cost.extra > 0 && fits({ minutes: cost.minutes, extra: 0 })) {
          cost = { minutes: cost.minutes, extra: 0 };
          checkNextTime = true;
        }
        if (!fits(cost)) break;
      } else {
        // Keep the session useful: a later task of another skill may fit. This skill (or project)
        // waits for the next session, so its own parts stay in order.
        skipped += 1;
        if (skipped > LOOKAHEAD) break;
        blockedSkills.add(keyOf(task));
        continue;
      }
    }
    tasks.push(task);
    work += cost.minutes;
    extra += cost.extra;
    if (checkNextTime) {
      checkLater.push(task.skillId as string);
      continue;
    }
    if (task.kind === "practice" && skillId && finalPart(task)) {
      const lesson = lessons.forSkill(skillId);
      if (lesson) {
        finishingToday.add(skillId);
        explain.push(lesson);
        const questions = pickQuestions(lesson, facts, MASTERY_QUESTIONS, used).filter((question) => question.fresh);
        take(lesson, questions);
        if (questions.length) mastery.push({ skillId, lesson, questions });
      }
    }
  }

  const explainMinutes = explain.length * EXPLAIN_MINUTES[format];
  const masteryMinutes = mastery.length * MASTERY_MINUTES;
  const total = recallMinutes() + remediationMinutes + work + masteryMinutes + explainMinutes + reflect;
  const empty = !recall.length && !remediation && !tasks.length && !mastery.length;
  return {
    version: PROGRESSION_VERSION,
    date,
    format,
    recall,
    deferredReviews,
    remediation,
    tasks,
    mastery,
    explain,
    locked: [...locked].map(([skillId, lockedBy]) => ({ skillId, lockedBy })),
    recommendedAfter: [...recommended].map(([skillId, after]) => ({ skillId, after })),
    minutes: { recall: recallMinutes(), remediation: remediationMinutes, work: work + masteryMinutes, explain: explainMinutes, reflect: empty ? 0 : reflect, total: empty ? 0 : total },
    behindDays,
    checkNextSession: checkLater,
    empty,
  };
}
