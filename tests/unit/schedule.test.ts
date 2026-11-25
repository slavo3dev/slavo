/**
 * Catch-up, resume and the adaptive schedule (Phase 02B.2 Part B, B6). Synthetic learners only.
 */
import { describe, expect, it } from "vitest";
import { tracks } from "lib/learning/catalog/tracks";
import { lessonContentForSkill } from "lib/learning/content/lessons";
import { generatePlan } from "lib/learning/curriculum/engine";
import { addDaysIso, weekdayOf } from "lib/learning/curriculum/dates";
import type { Plan, PlanInput } from "lib/learning/curriculum/types";
import type { Weekday } from "lib/learning/onboarding/options";
import { requirementsFor } from "lib/learning/persistence/requirements";
import { composeDay, EMPTY_RECORD, roadmapTasks, type LearnerRecord, type LessonLookup } from "lib/learning/progression/compose";
import { buildComposedScript } from "lib/learning/progression/script";
import { adaptiveSchedule, behindDaysOf, CATCH_UP_LIMIT_DAYS, dayKind, pendingWork, sessionDue, studyWeekdays } from "lib/learning/progression/schedule";

const lessons: LessonLookup = { forSkill: lessonContentForSkill };

function plan(overrides: Partial<PlanInput> = {}): Plan {
  const entry = tracks.find((track) => track.id === "ai-from-zero");
  if (!entry) throw new Error("track");
  const outcome = generatePlan({
    trackId: entry.id,
    trackName: entry.name,
    trackCodingLevel: entry.coding.level,
    trackOutcomes: entry.outcomes,
    profession: "operations",
    professionLabel: "Operations",
    roleLevel: "mid",
    objective: "use_ai_in_current_role",
    outcomes: [entry.outcomes[0]],
    codingPreference: "no_code",
    durationMonths: 3,
    sessionMinutes: 24,
    studyDays: ["mon", "wed", "fri"],
    startDate: "2027-01-04",
    timeZone: "Europe/Belgrade",
    scope: "full",
    placement: { blueprintVersion: "ai-from-zero.bp.1", bankVersion: "bank.test", startingLevel: "foundations", skills: {} },
    ...overrides,
  });
  if (!outcome.fits) throw new Error(outcome.noFit.message);
  return outcome.plan;
}

const days = (p: Plan) => p.months.flatMap((month) => month.weeks.flatMap((week) => week.days));

/** A record with the first `count` scheduled sessions done exactly as the projection lays them out. */
function recordAfter(p: Plan, count: number): LearnerRecord {
  const schedule = adaptiveSchedule(p, EMPTY_RECORD, p.startDate, lessons);
  const done = schedule.sessions.slice(0, count);
  const taskIds = done.flatMap((session) => session.items.map((item) => item.taskId));
  const finished = [...new Set(done.flatMap((session) => session.items.filter((item) => item.kind === "practice" && item.skillId).map((item) => item.skillId as string)))];
  return { ...EMPTY_RECORD, completedTaskKeys: taskIds, completedSkills: finished, mastery: finished.map((skillId) => ({ skillId, source: "demonstrated" as const })) };
}

describe("study days and catch-up days", () => {
  const p = plan();

  it("classifies roadmap, buffer, after-end and rest days from dates", () => {
    expect([...studyWeekdays(p)].sort()).toEqual(["fri", "mon", "wed"]);
    const roadmapDay = days(p).find((day) => !day.buffer && day.tasks.length);
    expect(dayKind(p, roadmapDay?.date as string)).toBe("roadmap");
    const buffer = days(p).find((day) => day.buffer);
    if (buffer) expect(dayKind(p, buffer.date)).toBe("buffer");
    expect(dayKind(p, addDaysIso(p.startDate, -1))).toBe("rest");
    expect(dayKind(p, "2027-01-05")).toBe("rest"); // a Tuesday
    let after = addDaysIso(p.endDate, 1);
    while (!studyWeekdays(p).has(weekdayOf(after))) after = addDaysIso(after, 1);
    expect(dayKind(p, after)).toBe("after_end");
    expect(dayKind(p, addDaysIso(p.endDate, CATCH_UP_LIMIT_DAYS + 7))).toBe("rest");
  });

  it("keeps buffer days free when on track and uses them to catch up when behind", () => {
    const buffer = days(p).find((day) => day.buffer);
    if (!buffer) return;
    const onTrack = recordAfter(p, 400);
    expect(behindDaysOf(p, onTrack, buffer.date)).toBe(0);
    expect(sessionDue(p, onTrack, buffer.date)).toBe(false);
    expect(behindDaysOf(p, EMPTY_RECORD, buffer.date)).toBeGreaterThan(0);
    expect(sessionDue(p, EMPTY_RECORD, buffer.date)).toBe(true);
  });

  it("keeps giving sessions after the roadmap's end while work remains, and stops when it's done", () => {
    let after = addDaysIso(p.endDate, 1);
    while (!studyWeekdays(p).has(weekdayOf(after))) after = addDaysIso(after, 1);
    expect(sessionDue(p, EMPTY_RECORD, after)).toBe(true);
    const composition = composeDay(p, EMPTY_RECORD, after, lessons);
    expect(composition.tasks[0]?.id).toBe(pendingWork(p, EMPTY_RECORD)[0].task.id);
    const finished = recordAfter(p, 400);
    expect(pendingWork(p, finished)).toHaveLength(0);
    expect(sessionDue(p, finished, after)).toBe(false);
  });
});

describe("adaptive schedule and projected completion", () => {
  const FORMATS: { minutes: 24 | 45; studyDays: Weekday[] }[] = [
    { minutes: 24, studyDays: ["mon", "wed", "fri"] },
    { minutes: 24, studyDays: ["mon", "tue", "wed", "thu", "fri"] },
    { minutes: 45, studyDays: ["mon", "wed", "fri"] },
    { minutes: 45, studyDays: ["sat", "sun"] },
  ];

  it("places all remaining work within the session budget, on study days, in roadmap order per skill", () => {
    for (const format of FORMATS) {
      const p = plan({ sessionMinutes: format.minutes, studyDays: format.studyDays });
      const schedule = adaptiveSchedule(p, EMPTY_RECORD, p.startDate, lessons);
      expect(schedule.projectedEndDate, `${format.minutes} ${format.studyDays}`).not.toBeNull();
      const placed = schedule.sessions.flatMap((session) => session.items.map((item) => item.taskId));
      expect(new Set(placed).size).toBe(placed.length);
      expect(placed.sort()).toEqual(pendingWork(p, EMPTY_RECORD).map((entry) => entry.task.id).sort());
      for (const session of schedule.sessions) {
        expect(session.minutes).toBeLessThanOrEqual(format.minutes);
        expect(format.studyDays).toContain(weekdayOf(session.date));
      }
      // Each skill's tasks keep their roadmap order.
      const order = new Map(roadmapTasks(p).map(({ task }, index) => [task.id, index]));
      const bySkill = new Map<string, number[]>();
      for (const id of schedule.sessions.flatMap((session) => session.items.map((item) => item.taskId))) {
        const skill = roadmapTasks(p).find(({ task }) => task.id === id)?.task.skillId;
        if (skill) bySkill.set(skill, [...(bySkill.get(skill) ?? []), order.get(id) as number]);
      }
      for (const indexes of bySkill.values()) expect(indexes).toEqual([...indexes].sort((a, b) => a - b));
    }
  });

  it("is deterministic and never changes the record it's given", () => {
    const p = plan();
    const record = recordAfter(p, 6);
    const snapshot = JSON.stringify(record);
    expect(JSON.stringify(adaptiveSchedule(p, record, "2027-02-01", lessons))).toBe(JSON.stringify(adaptiveSchedule(p, record, "2027-02-01", lessons)));
    expect(JSON.stringify(record)).toBe(snapshot);
  });

  it("moves the projected completion later after missed days and keeps completed work", () => {
    const p = plan({ sessionMinutes: 45 });
    const record = recordAfter(p, 4);
    const next = adaptiveSchedule(p, EMPTY_RECORD, p.startDate, lessons).sessions[4].date;
    const onTime = adaptiveSchedule(p, record, next, lessons);
    const missed = adaptiveSchedule(p, record, addDaysIso(next, 21), lessons);
    expect(missed.behindDays).toBeGreaterThan(onTime.behindDays);
    expect((missed.projectedEndDate as string) > (onTime.projectedEndDate as string)).toBe(true);
    const placed = new Set(missed.sessions.flatMap((session) => session.items.map((item) => item.taskId)));
    for (const id of record.completedTaskKeys) expect(placed.has(id)).toBe(false);
    expect(missed.sessions[0].date >= addDaysIso(next, 21)).toBe(true);
  });

  it("reports a finished roadmap as complete with nothing left to schedule", () => {
    const p = plan();
    const done = adaptiveSchedule(p, recordAfter(p, 400), "2027-06-01", lessons);
    expect(done.complete).toBe(true);
    expect(done.sessions).toHaveLength(0);
  });

  it("counts tasks already issued today as done, so the projection starts after them", () => {
    const p = plan({ sessionMinutes: 45 });
    const today = composeDay(p, EMPTY_RECORD, p.startDate, lessons);
    const schedule = adaptiveSchedule(p, EMPTY_RECORD, addDaysIso(p.startDate, 1), lessons, { issued: { date: p.startDate, taskIds: today.tasks.map((task) => task.id) } });
    const placed = new Set(schedule.sessions.flatMap((session) => session.items.map((item) => item.taskId)));
    for (const task of today.tasks) expect(placed.has(task.id)).toBe(false);
  });
});

describe("a final practice that fills the session", () => {
  it("is issued alone, and its mastery check and Explain step open the next session", () => {
    const p = plan();
    // Find a practice whose final part plus its check doesn't fit a 24-minute session.
    const big = roadmapTasks(p).find(({ task }) => task.kind === "practice" && task.skillId && (!task.part || task.part.index === task.part.of) && task.minutes + 2 + 2 + 2 > 24 && (lessons.forSkill(task.skillId)?.recall?.length ?? 0) >= 3);
    expect(big).toBeTruthy();
    const task = (big as NonNullable<typeof big>).task;
    const earlier = roadmapTasks(p).slice(0, roadmapTasks(p).findIndex(({ task: entry }) => entry.id === task.id));
    const finished = [...new Set(earlier.filter(({ task: entry }) => entry.kind === "practice" && entry.skillId).map(({ task: entry }) => entry.skillId as string))].filter((skillId) => skillId !== task.skillId);
    const record: LearnerRecord = { ...EMPTY_RECORD, completedTaskKeys: earlier.map(({ task: entry }) => entry.id), completedSkills: finished, mastery: finished.map((skillId) => ({ skillId, source: "demonstrated" as const })) };
    const day = composeDay(p, record, "2027-03-01", lessons);
    expect(day.tasks.map((entry) => entry.id)).toContain(task.id);
    expect(day.checkNextSession).toContain(task.skillId);
    expect(day.mastery.some((check) => check.skillId === task.skillId)).toBe(false);
    expect(day.minutes.total).toBeLessThanOrEqual(24);

    const nextRecord: LearnerRecord = { ...record, completedTaskKeys: [...record.completedTaskKeys, ...day.tasks.map((entry) => entry.id)], completedSkills: [...record.completedSkills, task.skillId as string] };
    const next = composeDay(p, nextRecord, "2027-03-03", lessons);
    const check = next.mastery.find((entry) => entry.skillId === task.skillId);
    expect(check?.standalone).toBe(true);
    expect(check?.questions).toHaveLength(3);
    expect(check?.questions.every((question) => question.fresh)).toBe(true);
    expect(next.minutes.total).toBeLessThanOrEqual(24);
    const script = buildComposedScript(p, next, lessons);
    const show = script?.steps.find((step) => step.title.startsWith("Show what you understood"));
    expect(show?.blocks.filter((block) => block.type === "recall_check")).toHaveLength(3);
    expect(show?.blocks.some((block) => block.type === "explanation")).toBe(true);
    const requirements = requirementsFor(script as NonNullable<typeof script>);
    expect(requirements.filter((entry) => entry.kind === "recall" && entry.purpose === "mastery" && entry.skill_id === task.skillId)).toHaveLength(3);
    expect(requirements.some((entry) => entry.kind === "explanation" && entry.skill_id === task.skillId)).toBe(true);
  });
});

describe("the saved plan's PDF", () => {
  it("puts the adaptive schedule first and labels the plan's dates as the initial roadmap", async () => {
    const { roadmapPdf } = await import("lib/learning/roadmap/roadmap");
    const { extractPdfText } = await import("lib/learning/roadmap/pdf");
    const p = plan();
    const record = recordAfter(p, 3);
    const schedule = adaptiveSchedule(p, record, "2027-02-15", lessons);
    const bytes = roadmapPdf(p, { forSkill: lessonContentForSkill } as never, { generatedOn: "2027-02-15", progress: { lessonsCompleted: 1, demonstrated: 1, totalSkills: p.skills.length }, schedule });
    const text = extractPdfText(bytes).join(" ");
    expect(text).toContain("SAVED PLAN");
    expect(text).not.toContain("UNSAVED PREVIEW");
    expect(text.indexOf("Part 1. Your adaptive schedule")).toBeLessThan(text.indexOf("Part 2. Your initial roadmap"));
    expect(text).toContain("Initial roadmap schedule (original dates)");
    expect(text).toContain("behind the initial roadmap");
    const preview = extractPdfText(roadmapPdf(p, { forSkill: lessonContentForSkill } as never)).join(" ");
    expect(preview).toContain("UNSAVED PREVIEW");
    expect(preview).not.toContain("adaptive schedule");
  });
});
