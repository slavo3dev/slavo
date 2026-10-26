import { afterEach, describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import fixtures from "./fixtures/legacy-plan-fingerprints.json";
import { POST as sessionRoute } from "../../app/api/sessions/preview/route";
import { POST as roadmapRoute } from "../../app/api/plans/roadmap/route";
import { POST as checkRoute } from "../../app/api/lessons/check/route";
import { resetEphemeralKeyForTests, signPlacement } from "lib/learning/assessment/handoff.server";
import { BANK_VERSION } from "lib/learning/assessment/bank.server";
import type { AssessmentProfile, PlacementResult } from "lib/learning/assessment/types";
import { tracks } from "lib/learning/catalog/tracks";
import { getLesson, lessonContentForSkill, lessonLibrary } from "lib/learning/content/lessons";
import { addDaysIso, todayInTimeZone } from "lib/learning/curriculum/dates";
import { essentialSkillsFor, generatePlan, rulesFor } from "lib/learning/curriculum/engine";
import { previewSession } from "lib/learning/curriculum/service.server";
import { getSkill } from "lib/learning/curriculum/skills";
import type { Plan, PlanInput, PlanOutcome, PlanTask } from "lib/learning/curriculum/types";
import { parsePlanSettings } from "lib/learning/curriculum/validate";
import { buildSessionScript, buildToday, sectionsForPart, type LessonSource } from "lib/learning/microlearning/assemble";
import { blockStatus, initialPlayerState, scriptDone, scriptForLesson, stepDone, summarize, type PlayerState } from "lib/learning/microlearning/player";
import { MAX_SESSION_MINUTES, SESSION_FORMATS, SESSION_MINUTES, sessionForLegacyMinutes, type SessionMinutes } from "lib/learning/microlearning/sessions";
import { extractPdfText, toWinAnsi } from "lib/learning/roadmap/pdf";
import { roadmapDate, roadmapPdf, taskLabel } from "lib/learning/roadmap/roadmap";
import type { Weekday } from "lib/learning/onboarding/options";

function must<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error("missing value");
  return value;
}

const lessons: LessonSource = { forSkill: lessonContentForSkill };
const WEEKDAYS: Weekday[] = ["mon", "tue", "wed", "thu", "fri"];

function input(overrides: Partial<PlanInput> = {}): PlanInput {
  const trackId = overrides.trackId ?? "ai-for-marketing";
  const entry = tracks.find((track) => track.id === trackId);
  if (!entry) throw new Error(trackId);
  return {
    trackId,
    trackName: entry.name,
    trackCodingLevel: entry.coding.level,
    trackOutcomes: entry.outcomes,
    profession: "marketing",
    professionLabel: "Marketing",
    roleLevel: "manager",
    objective: "use_ai_in_current_role",
    outcomes: [entry.outcomes[0]],
    codingPreference: "no_code",
    durationMonths: entry.durationsMonths[0],
    sessionMinutes: 24,
    studyDays: WEEKDAYS,
    startDate: "2027-01-04",
    timeZone: "Europe/Belgrade",
    scope: "full",
    placement: { blueprintVersion: `${trackId}.bp.1`, bankVersion: "bank.test", startingLevel: "foundations", skills: {} },
    ...overrides,
  };
}

function planFor(overrides: Partial<PlanInput> = {}): Plan {
  const outcome = generatePlan(input(overrides));
  if (!outcome.fits) throw new Error(outcome.noFit.message);
  return outcome.plan;
}

const allDays = (plan: Plan) => plan.months.flatMap((month) => month.weeks.flatMap((week) => week.days));
const allTasks = (plan: Plan) => allDays(plan).flatMap((day) => day.tasks.map((task) => ({ ...task, date: day.date })));

const fingerprint = (outcome: PlanOutcome) =>
  createHash("sha256")
    .update(
      JSON.stringify(
        outcome.fits
          ? {
              status: outcome.plan.status,
              time: outcome.plan.time,
              days: allDays(outcome.plan).map((day) => [day.date, day.minutes, day.buffer, day.tasks.map((task) => [task.kind, task.minutes, task.skillId ?? null, task.skillIds ?? null, task.projectId ?? null, task.part ?? null])]),
            }
          : { time: outcome.noFit.time, options: outcome.noFit.options },
      ),
    )
    .digest("hex");

/** Every (track, duration, session, study days) combination; each one fits or offers options that fit. */
function matrix(): { overrides: Partial<PlanInput>; outcome: PlanOutcome }[] {
  const out: { overrides: Partial<PlanInput>; outcome: PlanOutcome }[] = [];
  for (const track of tracks.filter((entry) => ["ai-from-zero", "ai-for-marketing"].includes(entry.id))) {
    for (const durationMonths of track.durationsMonths) {
      for (const sessionMinutes of SESSION_MINUTES) {
        for (const studyDays of [["sat"], ["mon", "wed", "fri"], WEEKDAYS, [...WEEKDAYS, "sat", "sun"]] as Weekday[][]) {
          const overrides = { trackId: track.id, durationMonths, sessionMinutes, studyDays, outcomes: [track.outcomes[0]] };
          out.push({ overrides, outcome: generatePlan(input(overrides)) });
        }
      }
    }
  }
  return out;
}
const MATRIX = matrix();

describe("microlearning sessions", () => {
  it("defines 12, 24 and 45-minute sessions whose stage defaults add up", () => {
    expect(SESSION_MINUTES).toEqual([12, 24, 45]);
    for (const minutes of SESSION_MINUTES) {
      const { allocation } = SESSION_FORMATS[minutes];
      expect(allocation.learn + allocation.practice + allocation.recall + allocation.reflect).toBe(minutes);
    }
    expect(SESSION_FORMATS[12].name).toBe("Daily Focus");
    expect(SESSION_FORMATS[24].name).toBe("Skill Builder");
    expect(SESSION_FORMATS[45].name).toBe("Deep Learning");
  });

  it("maps legacy minutes-per-day settings to a session, never above 45 minutes", () => {
    expect([15, 30, 45, 60, 90, 120].map(sessionForLegacyMinutes)).toEqual([12, 24, 45, 45, 45, 45]);
    const now = new Date("2027-01-02T12:00:00Z");
    const base = { trackId: "ai-for-marketing", roleLevel: "manager", objective: "use_ai_in_current_role", outcomes: [tracks.find((track) => track.id === "ai-for-marketing")?.outcomes[0]], durationMonths: 6, studyDays: ["fri", "mon"], startDate: "2027-01-04", timeZone: "Europe/Belgrade", scope: "full" };
    const legacy = parsePlanSettings({ ...base, dailyMinutes: 90 }, now);
    expect(legacy.ok && legacy.value).toMatchObject({ sessionMinutes: 45, legacyDailyMinutes: 90, studyDays: ["mon", "fri"] });
    const current = parsePlanSettings({ ...base, sessionMinutes: 12 }, now);
    expect(current.ok && current.value.sessionMinutes).toBe(12);
    expect(parsePlanSettings({ ...base, sessionMinutes: 30 }, now).ok).toBe(false);
    expect(parsePlanSettings({ ...base, sessionMinutes: 24, dailyMinutes: 30 }, now).ok).toBe(false);
  });

  it("keeps legacy minutes-per-day plans exactly as Phase 01C scheduled them", () => {
    for (const [name, entry] of Object.entries(fixtures)) {
      const { sessionMinutes: _ignored, ...legacyBase } = input(entry.input as Partial<PlanInput>);
      void _ignored;
      const legacy = { dailyMinutes: 30 as const, ...legacyBase, ...(entry.input as Partial<PlanInput>) };
      expect(fingerprint(generatePlan(legacy)), name).toBe(entry.fingerprint);
    }
  });

  it("never schedules more than the session on any day, for every duration, session and schedule", () => {
    let plans = 0;
    for (const { overrides, outcome } of MATRIX) {
      if (!outcome.fits) continue;
      plans += 1;
      const session = overrides.sessionMinutes as SessionMinutes;
      const rules = rulesFor({ sessionMinutes: session });
      for (const day of allDays(outcome.plan)) {
        expect(day.minutes).toBeLessThanOrEqual(session);
        expect(day.minutes).toBeLessThanOrEqual(MAX_SESSION_MINUTES);
        expect(overrides.studyDays).toContain(day.weekday);
        if (!day.buffer) expect(day.tasks.at(-1)).toMatchObject({ kind: "reflection", minutes: rules.reflection });
      }
      expect(outcome.plan.session?.minutes).toBe(session);
      expect(outcome.plan.time.weeklyMinutes).toBe(session * (overrides.studyDays as Weekday[]).length);
    }
    // 35 of 60 combinations fit; the rest offer options that fit (next test). AI From Zero at
    // 12 × 5 stopped fitting in engine.2026-12-21.1, which splits lessons only between sections.
    expect(plans).toBeGreaterThanOrEqual(35);
  });

  it("splits long topics and projects across days without dropping any required minutes", () => {
    const plan = planFor({ trackId: "ai-for-marketing", durationMonths: 6, sessionMinutes: 12, studyDays: [...WEEKDAYS, "sat"] });
    const tasks = allTasks(plan);
    for (const skill of plan.skills) {
      const graph = getSkill(skill.skillId);
      if (!graph || skill.treatment !== "full") continue;
      const learn = tasks.filter((task) => task.kind === "lesson" && task.skillId === skill.skillId).reduce((sum, task) => sum + task.minutes, 0);
      const practice = tasks.filter((task) => task.kind === "practice" && task.skillId === skill.skillId).reduce((sum, task) => sum + task.minutes, 0);
      expect([skill.skillId, learn, practice]).toEqual([skill.skillId, graph.minutes.learn, graph.minutes.practice]);
    }
    for (const project of plan.projects) expect(tasks.filter((task) => task.projectId === project.id).reduce((sum, task) => sum + task.minutes, 0)).toBe(project.minutes);
    // A 150-minute capstone in 12-minute sessions runs over many days, each part numbered.
    const capstone = tasks.filter((task) => task.kind === "capstone");
    expect(capstone.length).toBeGreaterThan(10);
    expect(capstone.every((task, index) => task.part?.index === index + 1 && task.part.of === capstone.length)).toBe(true);
    // Parts may be shorter than the legacy 10-minute minimum.
    expect(tasks.some((task) => task.part && task.minutes < 10)).toBe(true);
  });

  it("keeps prerequisites first and safety topics in, at every session length", () => {
    for (const { outcome } of MATRIX.filter((entry) => entry.outcome.fits)) {
      if (!outcome.fits) continue;
      const tasks = allTasks(outcome.plan);
      const firstDate = (skillId: string) => tasks.find((task) => task.skillId === skillId)?.date;
      const lastPractice = (skillId: string) => tasks.filter((task) => task.skillId === skillId && task.kind !== "lesson").at(-1)?.date;
      for (const skill of outcome.plan.skills) {
        for (const prerequisite of getSkill(skill.skillId)?.prerequisites ?? []) {
          if (!outcome.plan.skills.some((entry) => entry.skillId === prerequisite)) continue;
          expect((firstDate(prerequisite) ?? "") <= (firstDate(skill.skillId) ?? ""), `${prerequisite} before ${skill.skillId}`).toBe(true);
          expect(lastPractice(prerequisite)).toBeDefined();
        }
      }
      for (const id of essentialSkillsFor(outcome.plan.trackId)) expect(outcome.plan.skills.some((skill) => skill.skillId === id)).toBe(true);
    }
  });

  it("offers longer sessions, more days or a longer plan when a session can't hold the work, and each option fits", () => {
    const tight = input({ trackId: "ai-for-marketing", durationMonths: 3, sessionMinutes: 12, studyDays: ["mon", "wed", "fri"] });
    const outcome = generatePlan(tight);
    expect(outcome.fits).toBe(false);
    if (outcome.fits) return;
    expect(outcome.noFit.time.weeklyMinutes).toBe(36);
    const longer = outcome.noFit.options.find((option) => option.kind === "more_minutes");
    expect(longer).toMatchObject({ sessionMinutes: 45 });
    for (const option of outcome.noFit.options) {
      const patched =
        option.kind === "more_minutes"
          ? { ...tight, sessionMinutes: option.sessionMinutes }
          : option.kind === "more_days"
            ? { ...tight, studyDays: option.studyDays }
            : option.kind === "longer_duration"
              ? { ...tight, durationMonths: option.durationMonths }
              : { ...tight, scope: "core" as const };
      expect(generatePlan(patched).fits, option.label).toBe(true);
    }
  });
});

describe("filling light days and fitting lesson sections (engine.2026-12-21.1)", () => {
  const microPlans = MATRIX.flatMap(({ outcome }) => (outcome.fits ? [outcome.plan] : []));

  it("cuts a split lesson only between sections, so every part's content fits its minutes", () => {
    let parts = 0;
    for (const plan of microPlans) {
      const tasks = allTasks(plan);
      for (const task of tasks) {
        if (!task.part || (task.kind !== "lesson" && task.kind !== "practice") || !task.skillId) continue;
        const lesson = lessonContentForSkill(task.skillId);
        if (!lesson) continue;
        const siblings = tasks.filter((other) => other.kind === task.kind && other.skillId === task.skillId);
        const start = siblings.slice(0, siblings.indexOf(task)).reduce((sum, other) => sum + other.minutes, 0);
        const total = siblings.reduce((sum, other) => sum + other.minutes, 0);
        const sections = lesson.sections.filter((section) => section.stage === (task.kind === "lesson" ? "learn" : "practice"));
        const picked = sectionsForPart(sections, { start, end: start + task.minutes, total });
        expect(picked.reduce((sum, section) => sum + section.minutes, 0), `${task.id} ${task.title}`).toBe(task.minutes);
        parts += 1;
      }
    }
    expect(parts).toBeGreaterThan(20);
  });

  it("leaves a day light only when the next activity of the month can't fit in it", () => {
    let light = 0;
    for (const plan of microPlans) {
      const rules = rulesFor({ sessionMinutes: must(plan.session).minutes as SessionMinutes });
      const capacity = rules.dayMinutes - rules.reflection;
      for (const month of plan.months) {
        const days = month.weeks.flatMap((week) => week.days);
        days.forEach((day, index) => {
          const work = day.tasks.filter((task) => task.kind !== "reflection").reduce((sum, task) => sum + task.minutes, 0);
          if (work >= capacity / 2) return;
          light += 1;
          const next = days
            .slice(index + 1)
            .flatMap((later) => later.tasks)
            .find((task) => !["reflection", "spaced_review"].includes(task.kind));
          if (!next || next.kind === "milestone_check" || next.projectId === "afz-value-log") return;
          // The next activity was ready (everything before it was already placed), so only size stops it.
          expect(next.part !== undefined || next.minutes > capacity - work, `${day.date} light (${work} min); next ${next.title} ${next.minutes} min`).toBe(true);
        });
      }
    }
    expect(light).toBeGreaterThan(0);
  });

  it("schedules the two-week value log at least two weeks after its lesson, in sessions plans only", () => {
    const plan = planFor({ trackId: "ai-from-zero", durationMonths: 3, sessionMinutes: 24 });
    const tasks = allTasks(plan);
    const lastLesson = must(tasks.filter((task) => task.skillId === "ai.measure-value").at(-1)).date;
    const log = tasks.filter((task) => task.projectId === "afz-value-log");
    expect(log.length).toBeGreaterThan(0);
    const month = must(plan.months.find((entry) => log[0].date >= entry.startDate && log[0].date <= entry.endDate));
    const studyDays = month.weeks.flatMap((week) => week.days).map((day) => day.date);
    const fallback = studyDays.indexOf(log[0].date) >= studyDays.length - 5;
    expect(log[0].date >= addDaysIso(lastLesson, 14) || fallback).toBe(true);
    // Legacy minutes-per-day plans keep their pinned content.
    const { sessionMinutes: _session, ...legacy } = input({ trackId: "ai-from-zero", durationMonths: 3 });
    void _session;
    const legacyOutcome = generatePlan({ ...legacy, dailyMinutes: 30 });
    expect(legacyOutcome.fits && allTasks(legacyOutcome.plan).some((task) => task.projectId === "afz-value-log")).toBe(false);
  });

  it("leaves the value log out instead of making the default AI From Zero schedule not fit", () => {
    let withLog = 0;
    let omittedSeen = 0;
    for (let offset = 0; offset < 28; offset += 1) {
      const outcome = generatePlan(input({ trackId: "ai-from-zero", durationMonths: 3, sessionMinutes: 24, studyDays: ["mon", "wed", "fri"], startDate: addDaysIso("2026-12-21", offset) }));
      expect(outcome.fits).toBe(true);
      if (!outcome.fits) continue;
      const planned = outcome.plan.projects.some((project) => project.id === "afz-value-log");
      expect(allTasks(outcome.plan).some((task) => task.projectId === "afz-value-log")).toBe(planned);
      if (planned) withLog += 1;
      // When the log is left out, the plan says so and why; when it is in, there is no note.
      const omitted = outcome.plan.omittedProjects ?? [];
      expect(omitted.map((project) => project.id)).toEqual(planned ? [] : ["afz-value-log"]);
      if (!planned) {
        omittedSeen += 1;
        expect(omitted[0].reason).toMatch(/optional project .* left out because it doesn't fit your study time/);
      }
    }
    expect(withLog).toBeGreaterThan(0);
    expect(omittedSeen).toBeGreaterThan(0);
  });
});

describe("session assembly", () => {
  // AI From Zero at 12 minutes × 5 needs the core scope (engine.2026-12-21.1 splits lessons only between sections).
  const afz = planFor({ trackId: "ai-from-zero", durationMonths: 3, sessionMinutes: 12, studyDays: WEEKDAYS, profession: "student", professionLabel: "Students", scope: "core" });

  it("assembles a playable Learn, Practice, Recall, Reflect session for every study day, within the session", () => {
    for (const day of allDays(afz).filter((entry) => !entry.buffer)) {
      const script = buildSessionScript(afz, day.date, lessons);
      expect(script, day.date).not.toBeNull();
      if (!script) continue;
      const order = ["learn", "practice", "recall", "reflect"];
      const stages = script.steps.map((step) => order.indexOf(step.stage));
      expect([...stages].sort((a, b) => a - b)).toEqual(stages);
      expect(script.steps.at(-1)?.stage).toBe("reflect");
      expect(script.steps.filter((step) => !step.optional).reduce((sum, step) => sum + step.minutes, 0)).toBe(day.minutes);
      expect(script.minutes).toBeLessThanOrEqual(12);
      for (const step of script.steps) expect(step.blocks.length, `${day.date} ${step.title}`).toBeGreaterThan(0);
    }
  });

  it("plays every lesson section exactly once across a split lesson's parts", () => {
    for (const skill of afz.skills.filter((entry) => entry.treatment === "full")) {
      const lesson = lessonContentForSkill(skill.skillId);
      if (!lesson) continue;
      for (const kind of ["lesson", "practice"] as const) {
        const parts = allTasks(afz).filter((task) => task.kind === kind && task.skillId === skill.skillId);
        const played = parts.flatMap((task) => (buildSessionScript(afz, task.date, lessons)?.steps.find((step) => step.id === task.id)?.blocks ?? []).map((block) => block.id.replace(`${task.id}-`, "")));
        const expected = lesson.sections.filter((section) => section.stage === (kind === "lesson" ? "learn" : "practice")).flatMap((section) => section.blocks.map((block) => block.id));
        expect(played.filter((id) => id !== "summary"), `${lesson.id} ${kind}`).toEqual(expected);
      }
    }
    expect(sectionsForPart([{ minutes: 5 }, { minutes: 5 }, { minutes: 5 }], { start: 0, end: 11, total: 15 })).toHaveLength(3);
    expect(sectionsForPart([{ minutes: 5 }, { minutes: 5 }, { minutes: 5 }], { start: 11, end: 15, total: 15 })).toHaveLength(0);
  });

  it("is honest about outlines: unwritten lessons are never playable or counted as learned", () => {
    const marketing = planFor({ durationMonths: 6, sessionMinutes: 24 });
    const outline = allTasks(marketing).find((task) => task.kind === "lesson" && !lessonContentForSkill(task.skillId ?? ""));
    expect(outline).toBeDefined();
    if (!outline) return;
    const today = buildToday(marketing, outline.date, lessons);
    expect(today.activities.find((activity) => activity.id === outline.id)?.availability).toBe("outline");
    const script = buildSessionScript(marketing, outline.date, lessons);
    const step = script?.steps.find((entry) => entry.id === outline.id);
    expect(step?.blocks).toEqual([expect.objectContaining({ type: "unavailable" })]);
    expect(script?.notes.join(" ")).toMatch(/outline/);
    const played = must(script);
    const state = initialPlayerState(played);
    expect(summarize(played, { ...state, step: played.steps.length }).unavailable).toBeGreaterThan(0);
  });

  it("includes due spaced reviews as recall and never sends answer keys", () => {
    const review = allTasks(afz).find((task) => task.kind === "spaced_review") as PlanTask & { date: string };
    const script = buildSessionScript(afz, review.date, lessons);
    const recall = script?.steps.find((step) => step.id === review.id);
    expect(recall?.stage).toBe("recall");
    expect(recall?.blocks.map((block) => block.type)).toEqual((review.skillIds ?? []).map(() => "flashcards"));
    const json = JSON.stringify(allDays(afz).map((day) => buildSessionScript(afz, day.date, lessons)));
    for (const lesson of lessonLibrary)
      for (const section of lesson.sections)
        for (const block of section.blocks)
          if (block.type === "knowledge_check") {
            expect(json).not.toContain(block.explanation);
            expect(json).not.toContain(`"answer":"${block.answer}"`);
          }
  });

  it("describes today, empty days, future starts and the end of the plan", () => {
    const first = buildToday(afz, "2027-01-04", lessons);
    expect(first).toMatchObject({ state: "scheduled", weekday: "mon", session: { minutes: 12, name: "Daily Focus" } });
    expect(first.activities.length).toBeGreaterThan(0);
    expect(first.month).toMatchObject({ index: 0, milestone: "Use AI safely" });
    expect(first.milestones[0]).toMatchObject({ month: 0, date: afz.months[0].endDate });
    const before = buildToday(afz, "2026-12-30", lessons);
    expect(before).toMatchObject({ state: "before_start", activities: [], nextSession: { date: "2027-01-04" } });
    const weekend = buildToday(afz, "2027-01-09", lessons);
    expect(weekend).toMatchObject({ state: "rest_day", activities: [], nextSession: { date: "2027-01-11" } });
    expect(buildSessionScript(afz, "2027-01-09", lessons)).toBeNull();
    expect(buildToday(afz, addDaysIso(afz.endDate, 1), lessons).state).toBe("after_end");
  });

  it("is deterministic", () => {
    const again = planFor({ trackId: "ai-from-zero", durationMonths: 3, sessionMinutes: 12, studyDays: WEEKDAYS, profession: "student", professionLabel: "Students", scope: "core" });
    expect(JSON.stringify(buildSessionScript(again, "2027-01-06", lessons))).toBe(JSON.stringify(buildSessionScript(afz, "2027-01-06", lessons)));
  });
});

describe("player progress", () => {
  const script = scriptForLesson(must(getLesson("afz-verify-ai-claims")));
  const done = (state: PlayerState) => scriptDone(script, state);

  it("completes only when the activities are done, never from time passing", () => {
    let state = initialPlayerState(script);
    expect(done(state)).toBe(false);
    // Moving through every step without doing anything doesn't complete it.
    expect(done({ ...state, step: script.steps.length })).toBe(false);
    for (const step of script.steps) {
      for (const block of step.blocks) {
        if (block.type === "knowledge_check") state = { ...state, checks: { ...state.checks, [block.id]: { attempts: 1, correct: true, revealed: false } } };
        if (block.type === "exercise") state = { ...state, ticks: { ...state.ticks, [block.id]: block.criteria } };
        if (block.type === "flashcards") state = { ...state, cards: { ...state.cards, [block.id]: Object.fromEntries(block.cards.map((card) => [card.id, "got_it" as const])) } };
        if (block.type === "reflection") state = { ...state, texts: { ...state.texts, [block.id]: "x".repeat(block.minLength) } };
      }
      expect(stepDone(step, state), step.id).toBe(true);
    }
    expect(done(state)).toBe(true);
    // The summary always has something to report, even with no checks or cards.
    expect(summarize(script, { ...state, step: script.steps.length })).toMatchObject({ steps: script.steps.length, written: 1 });
  });

  it("accepts a check after the explanation is revealed, and reports honestly", () => {
    const step = must(script.steps.find((entry) => entry.blocks.some((block) => block.type === "knowledge_check")));
    const check = must(step.blocks.find((block) => block.type === "knowledge_check"));
    const base = initialPlayerState(script);
    expect(blockStatus(check, { ...base, checks: { [check.id]: { attempts: 1, correct: false, revealed: false } } }).done).toBe(false);
    const revealed = { ...base, checks: { [check.id]: { attempts: 2, correct: false, revealed: true } } };
    expect(blockStatus(check, revealed).done).toBe(true);
    expect(summarize(script, revealed)).toMatchObject({ correctFirstTime: 0, explained: 1 });
    const reflection = must(script.steps.at(-1)).blocks[0];
    expect(blockStatus(reflection, { ...base, texts: { [reflection.id]: "too short" } }).done).toBe(false);
  });

  it("scripts each lesson as Learn, Practice, Recall, Reflect", () => {
    for (const lesson of lessonLibrary) {
      const stages = scriptForLesson(lesson).stages.map((entry) => entry.stage);
      expect(stages, lesson.id).toEqual(["learn", "practice", "recall", "reflect"]);
    }
  });
});

describe("PDF roadmap", () => {
  it("matches the plan: every milestone, week, study day, task and version, marked as an unsaved preview", () => {
    const plan = planFor({ durationMonths: 3, sessionMinutes: 24 });
    const pdf = roadmapPdf(plan, lessons);
    expect(String.fromCharCode(...pdf.slice(0, 8))).toBe("%PDF-1.4");
    const text = extractPdfText(pdf).join(" ");
    expect(text).toContain("UNSAVED PREVIEW");
    expect(text).toContain("Session: 24 minutes, Skill Builder");
    expect(text).toContain(`Weekly commitment: ${plan.time.weeklyMinutes} minutes`);
    for (const month of plan.months) expect(text).toContain(toWinAnsi(month.milestone));
    for (const week of plan.months.flatMap((month) => month.weeks)) expect(text).toContain(toWinAnsi(week.objective));
    for (const day of allDays(plan)) {
      if (day.buffer) continue;
      expect(text).toContain(`${roadmapDate(day.date)}, ${day.minutes} min: ${toWinAnsi(day.tasks.map((task) => taskLabel(task, lessons)).join("; "))}`);
    }
    for (const project of plan.projects) expect(text).toContain(toWinAnsi(project.title));
    expect(text).toContain(plan.versions.engine);
    expect(text).toContain(plan.versions.template);
    expect(text).toMatch(/\[outline\]/);
    expect(text).toMatch(/Page 1 of \d+/);
  });
});

// ── Routes ──────────────────────────────────────────────────────────────

const profile: AssessmentProfile = { profession: "marketing", aiExperience: "use_weekly", technicalExperience: "spreadsheets", codingPreference: "no_code" };
const placement: PlacementResult = {
  trackId: "ai-for-marketing",
  blueprintVersion: "ai-for-marketing.bp.1",
  bankVersion: BANK_VERSION,
  seed: 1,
  startingLevel: "building",
  startingLevelLabel: "",
  startingLevelExplanation: "",
  skills: [],
  safetyTopics: [],
  focus: [],
  items: [],
  proficiency: "not_assessed",
};
const token = (at?: number) => {
  const signed = signPlacement(placement, profile, at);
  if ("error" in signed) throw new Error(signed.error);
  return signed.token;
};
let ip = 0;
const post = (body: unknown) => new Request("http://localhost/api", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": `198.51.100.${(ip += 1)}` }, body: JSON.stringify(body) });
const settings = (overrides: Record<string, unknown> = {}) => ({
  trackId: "ai-for-marketing",
  roleLevel: "manager",
  objective: "use_ai_in_current_role",
  outcomes: [tracks.find((track) => track.id === "ai-for-marketing")?.outcomes[0]],
  durationMonths: 6,
  sessionMinutes: 24,
  studyDays: ["mon", "tue", "wed", "thu", "fri", "sat", "sun"],
  startDate: todayInTimeZone("Europe/Belgrade"),
  timeZone: "Europe/Belgrade",
  scope: "full",
  ...overrides,
});

afterEach(() => resetEphemeralKeyForTests());

describe("session, roadmap and lesson-check routes", () => {
  it("returns today's session from the signed placement, with public content only", async () => {
    const response = await sessionRoute(post({ handoff: token(), profile, plan: settings(), date: null }));
    expect(response.status).toBe(200);
    const text = await response.text();
    const { data } = JSON.parse(text);
    expect(data.session.state).toBe("scheduled");
    expect(data.session.date).toBe(data.today);
    expect(data.script.steps.length).toBeGreaterThan(0);
    // Knowledge-check answers, option feedback and explanations stay on the server.
    // (Flashcard answers are public by design: learners rate their own recall.)
    expect(text).not.toMatch(/"explanation"|"feedback"/);
    const checks = (data.script.steps as { blocks: { type: string }[] }[]).flatMap((step) => step.blocks).filter((block) => block.type === "knowledge_check");
    for (const check of checks) expect(Object.keys(check)).not.toContain("answer");
    // Another day, and bad input.
    const later = (await (await sessionRoute(post({ handoff: token(), profile, plan: settings(), date: addDaysIso(data.today, 3) }))).json()).data;
    expect(later.session.date).toBe(addDaysIso(data.today, 3));
    expect((await sessionRoute(post({ handoff: token(), profile, plan: settings(), date: "tomorrow" }))).status).toBe(400);
    expect((await sessionRoute(post({ handoff: token(), profile, plan: settings() }))).status).toBe(400);
    expect((await sessionRoute(post({ handoff: `${token()}x`, profile, plan: settings(), date: null }))).status).toBe(400);
  });

  it("uses today in the learner's time zone, across the date line", () => {
    // 23:30 UTC on 3 Jan is already 4 Jan in Belgrade, still 3 Jan in Los Angeles.
    const now = new Date("2027-01-03T23:30:00Z");
    const at = Math.floor(now.getTime() / 1000);
    const request = (timeZone: string) => ({ handoff: token(at), profile, plan: settings({ timeZone, startDate: "2027-01-04" }), date: null });
    const belgrade = previewSession(request("Europe/Belgrade") as never, now);
    const losAngeles = previewSession(request("America/Los_Angeles") as never, now);
    expect(belgrade.ok && belgrade.data.session).toMatchObject({ date: "2027-01-04", state: "scheduled" });
    expect(losAngeles.ok && losAngeles.data.session).toMatchObject({ date: "2027-01-03", state: "before_start", nextSession: { date: "2027-01-04" } });
  });

  it("returns a PDF roadmap, and refuses a schedule that doesn't fit", async () => {
    const response = await roadmapRoute(post({ handoff: token(), profile, plan: settings() }));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(response.headers.get("content-disposition")).toMatch(/attachment; filename="slavo-roadmap-ai-for-marketing-\d{4}-\d{2}-\d{2}\.pdf"/);
    const bytes = new Uint8Array(await response.arrayBuffer());
    expect(extractPdfText(bytes).join(" ")).toContain("UNSAVED PREVIEW");
    const tight = await roadmapRoute(post({ handoff: token(), profile, plan: settings({ durationMonths: 3, sessionMinutes: 12, studyDays: ["sat"] }) }));
    expect(tight.status).toBe(409);
  });

  it("checks lesson answers on the server, with feedback and a reveal after two tries", async () => {
    const lesson = must(getLesson("afz-verify-ai-claims"));
    const check = lesson.sections.flatMap((section) => section.blocks).find((block) => block.type === "knowledge_check");
    if (!check || check.type !== "knowledge_check") throw new Error("no check");
    const wrong = must(check.options.find((option) => option.id !== check.answer));
    const ask = (optionId: string, attempt: number, version = lesson.version) => checkRoute(post({ lessonId: lesson.id, version, checkId: check.id, optionId, attempt }));
    const first = (await (await ask(wrong.id, 1)).json()).data;
    expect(first).toEqual({ correct: false, feedback: wrong.feedback });
    const second = (await (await ask(wrong.id, 2)).json()).data;
    expect(second).toMatchObject({ correct: false, correctOptionId: check.answer, explanation: check.explanation });
    const right = (await (await ask(check.answer, 1)).json()).data;
    expect(right).toMatchObject({ correct: true, explanation: check.explanation });
    expect((await ask(check.answer, 1, "2000-01-01.1")).status).toBe(409);
    expect((await ask("nope", 1)).status).toBe(400);
    expect((await checkRoute(post({ lessonId: lesson.id, version: lesson.version, checkId: check.id, optionId: check.answer }))).status).toBe(400);
  });
});
