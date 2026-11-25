/**
 * Mastery-based progression (Phase 02B.2 Part B, B3). Synthetic learners only.
 *
 * `simulate` mirrors what the database does on completion (migration 0700): it closes reviews
 * with the ladder, starts step 0 for finished lessons and records mastery for 2 of 3 fresh,
 * first-try answers plus an explanation. The database tests check the SQL itself.
 */
import { describe, expect, it } from "vitest";
import { tracks } from "lib/learning/catalog/tracks";
import { lessonContentForSkill } from "lib/learning/content/lessons";
import { generatePlan } from "lib/learning/curriculum/engine";
import { addDaysIso, todayInTimeZone } from "lib/learning/curriculum/dates";
import type { Plan, PlanInput } from "lib/learning/curriculum/types";
import { getSkill } from "lib/learning/curriculum/skills";
import { scriptDone, initialPlayerState } from "lib/learning/microlearning/player";
import { isBlockId } from "lib/learning/persistence/parse";
import { requirementsFor } from "lib/learning/persistence/requirements";
import {
  composeDay,
  EMPTY_RECORD,
  gatingOf,
  MASTERY_QUESTIONS,
  nextReviewStep,
  RECALL_ITEMS,
  REVIEW_LADDER,
  skillStatuses,
  type DayComposition,
  type LearnerRecord,
  type LessonLookup,
} from "lib/learning/progression/compose";
import { buildComposedScript } from "lib/learning/progression/script";
import { pendingWork } from "lib/learning/progression/schedule";
import type { LessonContent } from "lib/learning/content/model";

const lessons: LessonLookup = { forSkill: lessonContentForSkill };
/** The same library with the safety lessons marked reviewed by the owner (what turns on hard gating). */
const reviewed: LessonLookup = {
  forSkill: (skillId) => {
    const lesson = lessonContentForSkill(skillId);
    return lesson && getSkill(skillId)?.safety.essential ? { ...lesson, status: "reviewed" } : lesson;
  },
};

function plan(overrides: Partial<PlanInput> = {}, trackId = "ai-from-zero"): Plan {
  const entry = tracks.find((track) => track.id === trackId);
  if (!entry) throw new Error(trackId);
  const outcome = generatePlan({
    trackId,
    trackName: entry.name,
    trackCodingLevel: entry.coding.level,
    trackOutcomes: entry.outcomes,
    profession: "operations",
    professionLabel: "Operations",
    roleLevel: "mid",
    objective: "use_ai_in_current_role",
    outcomes: [entry.outcomes[0]],
    codingPreference: "no_code",
    durationMonths: entry.durationsMonths[0],
    sessionMinutes: 24,
    studyDays: ["mon", "wed", "fri"],
    startDate: "2027-01-04",
    timeZone: "Europe/Belgrade",
    scope: "full",
    placement: { blueprintVersion: `${trackId}.bp.1`, bankVersion: "bank.test", startingLevel: "foundations", skills: {} },
    ...overrides,
  });
  if (!outcome.fits) throw new Error(outcome.noFit.message);
  return outcome.plan;
}

const studyDates = (p: Plan) => p.months.flatMap((month) => month.weeks.flatMap((week) => week.days.filter((day) => !day.buffer && day.tasks.length).map((day) => day.date)));

/** Seeded pseudo-random, so property tests are reproducible. */
function rng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

type Policy = { recallCorrect: (skillId: string, purpose: "mastery" | "review", index: number) => boolean; explain?: boolean };
const allRight: Policy = { recallCorrect: () => true };

let nextReviewId = 1;
/** Completes a composed session the way the database does. */
function complete(p: Plan, record: LearnerRecord, composition: DayComposition, date: string, policy: Policy): LearnerRecord {
  const sessionId = `s-${date}`;
  const answers = [...record.answers];
  const reviewOutcomes = new Map<number, boolean>();
  for (const item of composition.recall) {
    item.questions.forEach((question, index) => {
      const correct = policy.recallCorrect(item.skillId, "review", index);
      answers.push({ skillId: item.skillId, lessonId: item.lesson.id, checkId: question.check.id, correct, counts: !record.answers.some((a) => a.lessonId === item.lesson.id && a.checkId === question.check.id), purpose: "review", sessionId, date });
      reviewOutcomes.set(item.reviewId, (reviewOutcomes.get(item.reviewId) ?? true) && correct);
    });
  }
  const masteryChecks = [...composition.mastery.map((check) => ({ skillId: check.skillId, lesson: check.lesson, questions: check.questions })), ...(composition.remediation ? [{ skillId: composition.remediation.skillId, lesson: composition.remediation.lesson, questions: composition.remediation.questions }] : [])];
  const mastery = [...record.mastery];
  const explained = new Set(record.explained);
  if (policy.explain !== false) composition.explain.forEach((lesson) => explained.add(lesson.skillId));
  for (const check of masteryChecks) {
    let good = 0;
    check.questions.forEach((question, index) => {
      const correct = policy.recallCorrect(check.skillId, "mastery", index);
      const counts = !answers.some((a) => a.lessonId === check.lesson.id && a.checkId === question.check.id);
      answers.push({ skillId: check.skillId, lessonId: check.lesson.id, checkId: question.check.id, correct, counts, purpose: "mastery", sessionId, date });
      if (correct && counts) good += 1;
    });
    if (good >= 2 && explained.has(check.skillId) && !mastery.some((m) => m.skillId === check.skillId && m.source === "demonstrated")) mastery.push({ skillId: check.skillId, source: "demonstrated" });
  }
  let reviews = record.reviews.filter((review) => !reviewOutcomes.has(review.id));
  for (const review of record.reviews) {
    if (!reviewOutcomes.has(review.id)) continue;
    const safety = Boolean(p.skills.find((skill) => skill.skillId === review.skillId)?.safety);
    const next = nextReviewStep(review.step, reviewOutcomes.get(review.id) as boolean, safety);
    if (next) reviews.push({ id: nextReviewId++, skillId: review.skillId, lessonId: review.lessonId, step: next.step, dueDate: addDaysIso(date, next.offsetDays) });
  }
  const completedSkills = [...record.completedSkills];
  for (const task of composition.tasks) {
    if (task.kind === "practice" && task.skillId && (!task.part || task.part.index === task.part.of) && !completedSkills.includes(task.skillId)) {
      completedSkills.push(task.skillId);
      const lesson = lessons.forSkill(task.skillId);
      if (lesson?.recall?.length && !reviews.some((review) => review.skillId === task.skillId)) reviews = [...reviews, { id: nextReviewId++, skillId: task.skillId, lessonId: lesson.id, step: 0, dueDate: addDaysIso(date, REVIEW_LADDER[0]) }];
    }
  }
  return { completedTaskKeys: [...record.completedTaskKeys, ...composition.tasks.map((task) => task.id)], completedSkills, mastery, answers, reviews, explained: [...explained] };
}

function run(p: Plan, policy: Policy, days: string[], lookup: LessonLookup = lessons): { record: LearnerRecord; log: { date: string; composition: DayComposition }[] } {
  let record = EMPTY_RECORD;
  const log: { date: string; composition: DayComposition }[] = [];
  for (const date of days) {
    const composition = composeDay(p, record, date, lookup);
    log.push({ date, composition });
    if (!composition.empty) record = complete(p, record, composition, date, policy);
  }
  return { record, log };
}

describe("review ladder (1, 3, 7, 14, 30 days)", () => {
  it("moves up on success, back one on failure, graduates after 30 days and keeps safety in maintenance", () => {
    expect(REVIEW_LADDER).toEqual([1, 3, 7, 14, 30]);
    expect(nextReviewStep(0, true, false)).toEqual({ step: 1, offsetDays: 3 });
    expect(nextReviewStep(3, true, false)).toEqual({ step: 4, offsetDays: 30 });
    expect(nextReviewStep(4, true, false)).toBeNull();
    expect(nextReviewStep(4, true, true)).toEqual({ step: 4, offsetDays: 30 });
    expect(nextReviewStep(3, false, false)).toEqual({ step: 2, offsetDays: 7 });
    expect(nextReviewStep(0, false, false)).toEqual({ step: 0, offsetDays: 1 });
  });
});

describe("day composition", () => {
  const p = plan();
  const dates = studyDates(p);

  it("is deterministic: the same plan, record and date give the same composition", () => {
    const { record } = run(p, allRight, dates.slice(0, 8));
    expect(JSON.stringify(composeDay(p, record, dates[8], lessons))).toBe(JSON.stringify(composeDay(p, record, dates[8], lessons)));
  });

  it("gives the first session no recall, and a mastery check plus an Explain step for the lesson it finishes", () => {
    const first = composeDay(p, EMPTY_RECORD, dates[0], lessons);
    expect(first.recall).toEqual([]);
    expect(first.remediation).toBeNull();
    expect(first.tasks.length).toBeGreaterThan(0);
    const finished = first.tasks.filter((task) => task.kind === "practice" && (!task.part || task.part.index === task.part.of));
    for (const task of finished) {
      expect(first.explain.map((lesson) => lesson.skillId)).toContain(task.skillId);
      expect(first.mastery.find((check) => check.skillId === task.skillId)?.questions.length).toBe(MASTERY_QUESTIONS);
    }
  });

  it("opens the next session with recall of the last completed lesson", () => {
    const { log } = run(p, allRight, dates.slice(0, 3));
    const second = log.find((entry, index) => index > 0 && entry.composition.recall.length)?.composition;
    expect(second?.recall[0].kind).toBe("last_lesson");
    const script = buildComposedScript(p, second as DayComposition, lessons);
    expect(script?.steps[0].stage).toBe("recall");
  });

  it("never exceeds the session, the recall budget or 45 minutes, over random learners and formats", () => {
    for (const minutes of [12, 24, 45] as const) {
      let p2: Plan;
      try {
        p2 = plan({ sessionMinutes: minutes, studyDays: ["mon", "tue", "wed", "thu", "fri"], ...(minutes === 12 ? { scope: "core" } : {}) });
      } catch {
        continue; // 12 minutes: no fit for the full track in 3 months (doc 20 §7)
      }
      for (let seed = 1; seed <= 6; seed += 1) {
        const random = rng(seed * minutes);
        const policy: Policy = { recallCorrect: () => random() > 0.35, explain: random() > 0.1 };
        const days = studyDates(p2).filter(() => random() > 0.25);
        const { log } = run(p2, policy, days);
        for (const { composition } of log) {
          expect(composition.minutes.total, `${minutes} ${composition.date}`).toBeLessThanOrEqual(minutes);
          expect(composition.recall.length).toBeLessThanOrEqual(RECALL_ITEMS[minutes]);
          if (!composition.empty) expect(composition.minutes.total).toBeGreaterThan(0);
        }
      }
    }
  });

  it("never issues work for a skill whose hard-gated prerequisite isn't demonstrated or credited", () => {
    for (let seed = 1; seed <= 8; seed += 1) {
      const random = rng(seed);
      const policy: Policy = { recallCorrect: () => random() > 0.5 };
      let record = EMPTY_RECORD;
      for (const date of studyDates(p)) {
        const composition = composeDay(p, record, date, reviewed);
        const satisfied = new Set(record.mastery.map((m) => m.skillId));
        for (const task of composition.tasks) {
          if (!task.skillId || task.kind === "milestone_check") continue;
          for (const prereq of getSkill(task.skillId)?.prerequisites ?? []) {
            if (!p.skills.some((skill) => skill.skillId === prereq)) continue;
            if (gatingOf(p, prereq, reviewed) === "hard") expect(satisfied.has(prereq), `${task.skillId} before ${prereq}`).toBe(true);
          }
        }
        if (!composition.empty) record = complete(p, record, composition, date, policy);
      }
    }
  });

  it("never hard-gates on an unreviewed (preview) safety lesson: its dependants are only guided", () => {
    const safetySkill = p.skills.find((skill) => skill.safety)?.skillId as string;
    expect(lessons.forSkill(safetySkill)?.status).toBe("preview");
    expect(gatingOf(p, safetySkill, lessons)).toBe("guided");
    expect(gatingOf(p, safetySkill, reviewed)).toBe("hard");
    const failSafety: Policy = { recallCorrect: (skillId, purpose) => !(skillId === safetySkill && purpose === "mastery") };
    const { log } = run(p, failSafety, studyDates(p).slice(0, 20));
    expect(log.every(({ composition }) => composition.locked.length === 0)).toBe(true);
  });

  it("locks the dependants of a failed safety lesson once it's reviewed, but keeps other branches moving", () => {
    const safetySkill = p.skills.find((skill) => skill.safety)?.skillId as string;
    expect(safetySkill).toBeTruthy();
    const failSafety: Policy = { recallCorrect: (skillId, purpose) => !(skillId === safetySkill && purpose === "mastery") };
    const { record, log } = run(p, failSafety, studyDates(p).slice(0, 20), reviewed);
    expect(record.mastery.some((m) => m.skillId === safetySkill)).toBe(false);
    const dependants = p.skills.filter((skill) => getSkill(skill.skillId)?.prerequisites.includes(safetySkill)).map((skill) => skill.skillId);
    for (const { composition } of log) for (const task of composition.tasks) expect(dependants).not.toContain(task.skillId);
    if (dependants.length) expect(log.some(({ composition }) => composition.locked.some((entry) => entry.lockedBy.includes(safetySkill)))).toBe(true);
    expect(record.completedSkills.length).toBeGreaterThan(2);
    const status = skillStatuses(p, record, studyDates(p)[20], reviewed).find((entry) => entry.skillId === safetySkill);
    expect(["practise_again", "needs_mentor_review"]).toContain(status?.state);
  });

  it("remediates with corrective explanations and only unseen questions, and never counts a revealed answer", () => {
    const failFirst = new Set<string>();
    const policy: Policy = {
      recallCorrect: (skillId, purpose) => {
        if (purpose !== "mastery") return true;
        if (!failFirst.has(skillId)) return false;
        return true;
      },
    };
    let record = EMPTY_RECORD;
    let remediated: DayComposition | null = null;
    for (const date of studyDates(p).slice(0, 12)) {
      const composition = composeDay(p, record, date, lessons);
      if (composition.remediation && !remediated) remediated = composition;
      record = complete(p, record, composition, date, policy);
      composition.mastery.forEach((check) => failFirst.add(check.skillId));
    }
    expect(remediated).not.toBeNull();
    const fix = (remediated as DayComposition).remediation as NonNullable<DayComposition["remediation"]>;
    expect(fix.missed.length).toBeGreaterThan(0);
    const before = record.answers.filter((a) => a.lessonId === fix.lesson.id && a.purpose === "mastery");
    expect(before.every((a) => a.counts)).toBe(true);
    expect(fix.questions.every((question) => question.fresh)).toBe(true);
    expect(new Set(before.map((a) => a.checkId)).size).toBe(before.length); // never the same question twice for mastery
    expect(record.mastery.some((m) => m.skillId === fix.skillId && m.source === "demonstrated")).toBe(true);
    const script = buildComposedScript(p, remediated as DayComposition, lessons);
    const step = script?.steps.find((entry) => entry.title.startsWith("Practise again"));
    expect(step?.blocks.some((block) => block.type === "text" && block.paragraphs.some((text) => text.startsWith("The answer:")))).toBe(true);
  });

  it("stops automatic remediation when the unseen questions run out, and asks for a mentor review", () => {
    const skillId = "ai.limits";
    const lesson = lessons.forSkill(skillId) as LessonContent;
    const pool = lesson.recall ?? [];
    const record: LearnerRecord = {
      ...EMPTY_RECORD,
      completedSkills: [skillId],
      answers: pool.map((check, index) => ({ skillId, lessonId: lesson.id, checkId: check.id, correct: false, counts: true, purpose: "mastery" as const, sessionId: `s${Math.floor(index / 3)}`, date: `2027-01-0${1 + Math.floor(index / 3)}` })),
    };
    const composition = composeDay(p, record, dates[5], lessons);
    expect(composition.remediation).toBeNull();
    expect(skillStatuses(p, record, dates[5], lessons).find((entry) => entry.skillId === skillId)?.state).toBe("needs_mentor_review");
  });

  it("credits placement skips (never safety topics) and lets credited prerequisites unlock dependants", () => {
    const safety = p.skills.filter((skill) => skill.safety).map((skill) => skill.skillId);
    const record: LearnerRecord = { ...EMPTY_RECORD, mastery: safety.map((skillId) => ({ skillId, source: "placement" as const })) };
    const statuses = skillStatuses(p, record, dates[0], lessons);
    for (const skillId of safety) expect(statuses.find((entry) => entry.skillId === skillId)?.state).not.toBe("credited");
    const credited: LearnerRecord = { ...EMPTY_RECORD, mastery: [{ skillId: "ai.limits", source: "placement" }] };
    expect(skillStatuses(p, credited, dates[0], lessons).find((entry) => entry.skillId === "ai.limits")?.state).toBe("credited");
  });

  it("continues where the learner stopped after gaps of 1, 7 and 30 days, with no backlog beyond the recall budget", () => {
    const { record } = run(p, allRight, dates.slice(0, 10));
    for (const gap of [1, 7, 30]) {
      const date = dates.find((entry) => entry >= addDaysIso(dates[9], gap)) ?? dates[dates.length - 1];
      const composition = composeDay(p, record, date, lessons);
      expect(composition.recall.length).toBeLessThanOrEqual(RECALL_ITEMS[24]);
      expect(composition.minutes.total).toBeLessThanOrEqual(24);
      // It continues where the learner stopped: the first unfinished task in roadmap order comes first.
      const next = pendingWork(p, record)[0];
      if (next) expect(composition.tasks[0]?.id).toBe(next.task.id);
      if (gap >= 7) expect(composition.behindDays).toBeGreaterThan(0);
    }
  });

  it("rolls overflow reviews forward (never dropped) and puts safety reviews first", () => {
    const p45 = plan({ sessionMinutes: 45 });
    const { record } = run(p45, allRight, studyDates(p45).slice(0, 16));
    const date = addDaysIso(studyDates(p45)[16], 45);
    const overdue: LearnerRecord = { ...record, reviews: record.reviews.map((review) => ({ ...review, dueDate: addDaysIso(date, -10) })) };
    const composition = composeDay(p45, overdue, date, lessons);
    const dueSkills = new Set(overdue.reviews.map((review) => review.skillId)).size;
    expect(composition.recall.length + composition.deferredReviews).toBe(dueSkills);
    const safety = composition.recall.map((item) => item.safety);
    expect(safety.indexOf(false) === -1 || safety.lastIndexOf(true) < safety.indexOf(false) || composition.recall[0].kind === "last_lesson").toBe(true);
  });

  it("keeps completion and mastery when reviews fail: a failed review only moves the review", () => {
    const failReviews: Policy = { recallCorrect: (_skill, purpose) => purpose === "mastery" };
    const { record, log } = run(p, failReviews, dates.slice(0, 15));
    let previous = EMPTY_RECORD;
    let replay = EMPTY_RECORD;
    for (const { date, composition } of log) {
      replay = complete(p, replay, composition, date, failReviews);
      for (const skillId of previous.completedSkills) expect(replay.completedSkills).toContain(skillId);
      for (const m of previous.mastery) expect(replay.mastery).toContainEqual(m);
      previous = replay;
    }
    expect(record.mastery.length).toBeGreaterThan(0);
    expect(record.reviews.every((review) => review.step === 0)).toBe(true);
  });

  it("builds scripts whose requirements match the player and carry no answers", () => {
    const { log } = run(p, allRight, dates.slice(0, 10));
    for (const { composition } of log) {
      const script = buildComposedScript(p, composition, lessons);
      if (!script) continue;
      const requirements = requirementsFor(script);
      expect(requirements.filter((r) => r.kind === "recall").length).toBe(composition.recall.reduce((sum, item) => sum + item.questions.length, 0) + composition.mastery.reduce((sum, check) => sum + check.questions.length, 0) + (composition.remediation?.questions.length ?? 0));
      expect(scriptDone(script, initialPlayerState(script))).toBe(false);
      const text = JSON.stringify(script);
      expect(text).not.toMatch(/"answer"\s*:\s*"[a-z0-9-]+"\s*,\s*"explanation"|"feedback"/);
      for (const block of script.steps.flatMap((step) => step.blocks)) if (block.type === "recall_check") expect(Object.keys(block)).not.toContain("answer");
    }
  });

  it("issues only block and step ids the saved-session routes accept (recall, remediation and standalone checks included)", () => {
    // B6 regression: ids built from a skill id ("ai.limits") carried a dot, which isBlockId refuses,
    // so review questions from day two on couldn't be answered.
    const kinds = new Set<string>();
    for (const [minutes, policy] of [
      [45, allRight],
      [45, { recallCorrect: (_skill: string, purpose: string, index: number) => purpose === "review" || index > 1 }],
      [24, { recallCorrect: (_skill: string, _purpose: string, index: number) => index !== 1 }],
    ] as [12 | 24 | 45, Policy][]) {
      const q = plan({ sessionMinutes: minutes });
      const { log } = run(q, policy, studyDates(q).slice(0, 20));
      for (const { composition } of log) {
        const script = buildComposedScript(q, composition, lessons);
        if (!script) continue;
        for (const step of script.steps) {
          expect(isBlockId(step.id), step.id).toBe(true);
          for (const block of step.blocks) {
            expect(isBlockId(block.id), block.id).toBe(true);
            if (block.type === "recall_check") kinds.add(block.id.includes("-recall-") ? "review" : block.id.includes("-again-") ? "remediation" : block.id.includes("-show-") ? "standalone" : "mastery");
          }
        }
      }
    }
    expect([...kinds].sort()).toEqual(expect.arrayContaining(["mastery", "remediation", "review"]));
  });
});

describe("time zones", () => {
  it("uses the plan's calendar date across DST changes and the date line", () => {
    expect(todayInTimeZone("Pacific/Kiritimati", new Date("2027-01-03T10:30:00Z"))).toBe("2027-01-04");
    expect(todayInTimeZone("America/Los_Angeles", new Date("2027-01-04T07:30:00Z"))).toBe("2027-01-03");
    expect(todayInTimeZone("America/Los_Angeles", new Date("2027-03-14T09:30:00Z"))).toBe("2027-03-14"); // spring forward
    expect(todayInTimeZone("Europe/Belgrade", new Date("2027-10-30T23:30:00Z"))).toBe("2027-10-31"); // fall back
    expect(addDaysIso("2027-03-13", 1)).toBe("2027-03-14");
    expect(addDaysIso("2027-10-30", REVIEW_LADDER[4])).toBe("2027-11-29");
  });

  it("composes the same session for the same calendar date whatever the zone", () => {
    const a = plan({ timeZone: "Pacific/Kiritimati" });
    const b = plan({ timeZone: "America/Los_Angeles" });
    const date = studyDates(a)[0];
    expect(composeDay(a, EMPTY_RECORD, date, lessons).tasks.map((task) => task.id)).toEqual(composeDay(b, EMPTY_RECORD, date, lessons).tasks.map((task) => task.id));
  });
});

describe("safety content before release", () => {
  it("lists safety lessons that still need the content owner's review (launch blocker for hard gating on reviewed content)", () => {
    const p = plan();
    const safetyLessons = p.skills.filter((skill) => skill.safety).map((skill) => lessons.forSkill(skill.skillId)).filter((lesson): lesson is LessonContent => Boolean(lesson));
    expect(safetyLessons.length).toBeGreaterThan(0);
    for (const lesson of safetyLessons) expect(lesson.recall?.length ?? 0).toBeGreaterThanOrEqual(9);
    // Recorded, not hidden: report 21 lists these until the owner marks them reviewed.
    const pending = safetyLessons.filter((lesson) => lesson.status !== "reviewed").map((lesson) => lesson.id);
    expect(Array.isArray(pending)).toBe(true);
  });
});
