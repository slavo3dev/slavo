import { describe, expect, it } from "vitest";
import { tracks } from "lib/learning/catalog/tracks";
import { skills as catalogSkills } from "lib/learning/catalog/reference";
import { dayOneLesson, lessonIds, lessons } from "lib/learning/content/lessons";
import { addDaysIso, daysBetween, isValidTimeZone, monthBoundaries, startDateBoundsIn, todayInTimeZone, weekdayOf } from "lib/learning/curriculum/dates";
import { essentialSkillsFor, generatePlan, MIN_PART_MINUTES, REFLECTION_MINUTES } from "lib/learning/curriculum/engine";
import { findCycle, topologicalOrder, validateSkillGraph, validateTemplate, type TemplateContext } from "lib/learning/curriculum/graph";
import { getSkill, skillGraph } from "lib/learning/curriculum/skills";
import { getTemplate, templateDurations, templates } from "lib/learning/curriculum/templates";
import type { Plan, PlanInput, PlanTask, SkillNode } from "lib/learning/curriculum/types";
import { parsePlanSettings } from "lib/learning/curriculum/validate";
import type { DailyMinutes, Weekday } from "lib/learning/onboarding/options";

const track = (id: string) => {
  const found = tracks.find((entry) => entry.id === id);
  if (!found) throw new Error(`missing ${id}`);
  return found;
};

const templateContext: TemplateContext = {
  graph: skillGraph,
  trackCodingLevel: (id) => tracks.find((entry) => entry.id === id)?.coding.level,
  trackDurations: (id) => tracks.find((entry) => entry.id === id)?.durationsMonths ?? [],
  trackOutcomes: (id) => tracks.find((entry) => entry.id === id)?.outcomes ?? [],
  essentialSkills: essentialSkillsFor,
};

function input(overrides: Partial<PlanInput> = {}): PlanInput {
  const trackId = overrides.trackId ?? "ai-for-marketing";
  const entry = track(trackId);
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
    dailyMinutes: 30,
    studyDays: ["mon", "tue", "wed", "thu", "fri"],
    startDate: "2027-01-04",
    timeZone: "Europe/Belgrade",
    scope: "full",
    placement: { blueprintVersion: `${trackId}.bp.1`, bankVersion: "bank.test", startingLevel: "foundations", skills: {} },
    ...overrides,
  };
}

function planFor(overrides: Partial<PlanInput> = {}): Plan {
  const outcome = generatePlan(input(overrides));
  if (!outcome.fits) throw new Error(`Expected a plan: ${outcome.noFit.message}`);
  return outcome.plan;
}

const allDays = (plan: Plan) => plan.months.flatMap((month) => month.weeks.flatMap((week) => week.days));
const allTasks = (plan: Plan): (PlanTask & { date: string; order: number })[] => {
  let order = 0;
  return allDays(plan).flatMap((day) => day.tasks.map((task) => ({ ...task, date: day.date, order: (order += 1) })));
};

describe("skill graph", () => {
  it("has about 40 reviewed skills with every required field, and validates cleanly", () => {
    expect(skillGraph.length).toBeGreaterThanOrEqual(38);
    expect(skillGraph.length).toBeLessThanOrEqual(45);
    expect(validateSkillGraph(skillGraph, { lessonIds: lessonIds(), catalogSkills })).toEqual([]);
    for (const skill of skillGraph) {
      expect(skill.objectives.length, skill.id).toBeGreaterThan(0);
      expect(skill.completion.length, skill.id).toBeGreaterThan(0);
      expect(["foundation", "intermediate", "advanced"]).toContain(skill.level);
      expect(skill.minutes.learn + skill.minutes.practice, skill.id).toBeGreaterThan(0);
    }
  });

  it("keeps the essential safety skills flagged, and nothing in the graph needs code", () => {
    for (const id of ["data.confidentiality", "ai.verify-claims", "ai.human-oversight", "mkt.brand-safety"]) expect(getSkill(id)?.safety.essential, id).toBe(true);
    expect(skillGraph.filter((skill) => skill.requiresCoding)).toEqual([]);
  });

  it("detects cycles, missing references and coding conflicts", () => {
    const base = (id: string, prerequisites: string[], requiresCoding = false): SkillNode => ({
      ...(getSkill("ai.limits") as SkillNode),
      id,
      title: id,
      prerequisites,
      requiresCoding,
      resources: [],
    });
    const cyclic = [base("x.a", ["x.c"]), base("x.b", ["x.a"]), base("x.c", ["x.b"])];
    expect(findCycle(cyclic)).toEqual(["x.a", "x.c", "x.b", "x.a"]);
    const problems = validateSkillGraph([...cyclic, base("x.d", ["x.missing"]), base("x.code", [], true), base("x.nocode", ["x.code"]), base("x.deep", ["x.nocode"])], { lessonIds: [], catalogSkills: [] });
    expect(problems.some((problem) => problem.startsWith("Cycle"))).toBe(true);
    expect(problems).toContain("x.d requires missing skill x.missing");
    expect(problems).toContain("x.nocode is no-code but requires coding skill x.code");
    expect(problems).toContain("x.deep is no-code but depends on coding skill x.code");
  });

  it("orders skills topologically and stably", () => {
    const byId = new Map(skillGraph.map((skill) => [skill.id, skill]));
    const ids = ["mkt.campaign-brief", "mkt.audience-research", "ai.verify-claims", "ai.limits", "mkt.brand-voice", "ai.context-and-examples", "ai.prompt-structure", "mkt.marketing-fundamentals"];
    const order = topologicalOrder(ids, byId);
    for (const id of ids) for (const prerequisite of byId.get(id)?.prerequisites ?? []) if (ids.includes(prerequisite)) expect(order.indexOf(prerequisite), `${prerequisite} before ${id}`).toBeLessThan(order.indexOf(id));
    expect(topologicalOrder(ids, byId)).toEqual(order);
  });
});

describe("curriculum templates", () => {
  it("validates every template and offers AI From Zero at 3 months and AI for Marketing at 3, 6, 9 and 12", () => {
    for (const template of templates) expect(validateTemplate(template, templateContext), template.id).toEqual([]);
    expect(templateDurations("ai-from-zero")).toEqual([3]);
    expect(templateDurations("ai-for-marketing")).toEqual([3, 6, 9, 12]);
    expect(track("ai-from-zero").durationsMonths).toEqual([3]);
  });

  it("makes longer marketing plans add new skills and projects, not filler", () => {
    const skillSets = [3, 6, 9, 12].map((months) => new Set(getTemplate("ai-for-marketing", months)?.months.flatMap((month) => month.skills.map((entry) => entry.id))));
    const projectSets = [3, 6, 9, 12].map((months) => new Set(getTemplate("ai-for-marketing", months)?.months.flatMap((month) => [month.project?.id, month.capstone?.id].filter(Boolean))));
    for (let index = 1; index < 4; index += 1) {
      expect(skillSets[index].size, "more skills").toBeGreaterThan(skillSets[index - 1].size + 2);
      expect(projectSets[index].size, "more projects").toBeGreaterThan(projectSets[index - 1].size);
      for (const id of skillSets[index - 1]) expect(skillSets[index].has(id), `${id} kept in longer plan`).toBe(true);
    }
    // Months never repeat a milestone within a template.
    for (const template of templates) expect(new Set(template.months.map((month) => month.milestone)).size, template.id).toBe(template.months.length);
  });

  it("rejects templates that break the rules", () => {
    const good = getTemplate("ai-for-marketing", 3);
    if (!good) throw new Error("missing");
    const swapped = { ...good, months: [good.months[1], good.months[0], good.months[2]] };
    expect(validateTemplate(swapped, templateContext).some((problem) => problem.includes("comes before its prerequisite"))).toBe(true);
    const noCapstone = { ...good, months: [good.months[0], good.months[1], { ...good.months[2], capstone: undefined }] };
    expect(validateTemplate(noCapstone, templateContext)).toContain("ai-for-marketing.3m: exactly one capstone, in the final month");
    const electiveSafety = { ...good, months: [{ ...good.months[0], skills: good.months[0].skills.map((entry) => (entry.id === "mkt.brand-safety" ? { ...entry, priority: "elective" as const } : entry)) }, good.months[1], good.months[2]] };
    expect(validateTemplate(electiveSafety, templateContext)).toContain("ai-for-marketing.3m: essential skill mkt.brand-safety must be core in month 1");
  });
});

describe("plan generation", () => {
  it("generates a plan for every supported duration, with one milestone month per plan month", () => {
    for (const months of [3, 6, 9, 12] as const) {
      const plan = planFor({ durationMonths: months });
      expect(plan.months).toHaveLength(months);
      expect(plan.months[0].startDate).toBe("2027-01-04");
      for (let index = 1; index < months; index += 1) expect(plan.months[index].startDate).toBe(addDaysIso(plan.months[index - 1].endDate, 1));
      expect(plan.projects.filter((project) => project.kind === "capstone")).toHaveLength(1);
      expect(plan.projects.find((project) => project.kind === "capstone")?.month).toBe(months - 1);
      expect(plan.months.every((month) => month.milestone && month.weeks.length >= 4)).toBe(true);
      expect(allTasks(plan).filter((task) => task.kind === "milestone_check")).toHaveLength(months);
    }
    const afz = planFor({ trackId: "ai-from-zero", durationMonths: 3, profession: "student", professionLabel: "Students" });
    expect(afz.months.map((month) => month.milestone)).toEqual(["Use AI safely", "Get useful results", "Make AI part of your work"]);
  });

  it("is deterministic: the same input always gives the same plan", () => {
    const first = generatePlan(input({ durationMonths: 6 }));
    const second = generatePlan(input({ durationMonths: 6 }));
    expect(JSON.stringify(second)).toBe(JSON.stringify(first));
    expect(first.fits && first.plan.versions.engine).toMatch(/^engine\./);
    expect(first.fits && first.plan.versions.template).toBe("ai-for-marketing.6m.tpl.1");
  });

  it("schedules every hard prerequisite before the skills that need it", () => {
    for (const months of [3, 6, 9, 12] as const) {
      for (const studyDays of [["mon", "wed", "fri"], ["sat", "sun"], ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]] as Weekday[][]) {
        const outcome = generatePlan(input({ durationMonths: months, studyDays, dailyMinutes: 60 }));
        if (!outcome.fits) continue;
        const tasks = allTasks(outcome.plan);
        const first = new Map<string, number>();
        const last = new Map<string, number>();
        for (const task of tasks) {
          if (!task.skillId) continue;
          if (!first.has(task.skillId)) first.set(task.skillId, task.order);
          last.set(task.skillId, task.order);
        }
        for (const skill of outcome.plan.skills) {
          for (const prerequisite of getSkill(skill.skillId)?.prerequisites ?? []) {
            expect(last.get(prerequisite), `${prerequisite} is in the ${months}-month plan`).toBeDefined();
            expect(last.get(prerequisite) as number, `${prerequisite} finishes before ${skill.skillId} starts`).toBeLessThan(first.get(skill.skillId) as number);
          }
        }
      }
    }
  });

  it("never puts more required work in a day than the learner has, across many schedules", () => {
    const minutes: DailyMinutes[] = [15, 30, 45, 60, 90, 120];
    const daySets: Weekday[][] = [["sat"], ["mon", "thu"], ["mon", "wed", "fri"], ["mon", "tue", "wed", "thu", "fri"], ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]];
    let plans = 0;
    for (const trackId of ["ai-from-zero", "ai-for-marketing"]) {
      for (const durationMonths of track(trackId).durationsMonths) {
        for (const dailyMinutes of minutes) {
          for (const studyDays of daySets) {
            const outcome = generatePlan(input({ trackId, durationMonths, dailyMinutes, studyDays, outcomes: [track(trackId).outcomes[0]] }));
            if (!outcome.fits) {
              expect(outcome.noFit.time.neededMinutes).toBeGreaterThan(0);
              continue;
            }
            plans += 1;
            const { plan } = outcome;
            expect(plan.time.requiredMinutes).toBeLessThanOrEqual(plan.time.availableMinutes);
            for (const day of allDays(plan)) {
              expect(day.minutes, day.date).toBeLessThanOrEqual(dailyMinutes);
              expect(studyDays).toContain(day.weekday);
              expect(day.date >= plan.startDate && day.date <= plan.endDate).toBe(true);
              if (!day.buffer) expect(day.tasks[day.tasks.length - 1].kind).toBe("reflection");
              for (const task of day.tasks) {
                expect(task.minutes % 5, task.title).toBe(0);
                if (task.part && task.part.index < task.part.of) expect(task.minutes).toBeGreaterThanOrEqual(MIN_PART_MINUTES);
              }
            }
          }
        }
      }
    }
    expect(plans).toBeGreaterThan(80);
  });

  it("always includes the essential safety, confidentiality and verification skills", () => {
    const strong = Object.fromEntries(skillGraph.map((skill) => [skill.id, "skip" as const]));
    for (const scope of ["full", "core"] as const) {
      for (const durationMonths of [3, 6, 9, 12] as const) {
        const plan = planFor({ durationMonths, scope, placement: { ...input().placement, startingLevel: "intermediate", skills: strong } });
        for (const id of essentialSkillsFor("ai-for-marketing")) {
          const skill = plan.skills.find((entry) => entry.skillId === id);
          expect(skill, `${id} in ${durationMonths}m ${scope}`).toBeDefined();
          expect(skill?.treatment).not.toBe("refresher");
          expect(skill?.safety).toBe(true);
          expect(skill?.reasons[0]).toBe("Required safety topic: every plan includes it.");
          expect(skill?.month).toBe(0);
        }
      }
    }
    expect(essentialSkillsFor("ai-for-marketing")).toEqual(["data.confidentiality", "ai.verify-claims", "ai.human-oversight", "mkt.brand-safety"]);
  });

  it("shortens what the placement shows the learner knows, and explains why", () => {
    const beginner = planFor({ durationMonths: 6 });
    const intermediate = planFor({
      durationMonths: 6,
      placement: { ...input().placement, startingLevel: "intermediate", skills: { "ai.prompt-structure": "skip", "mkt.audience-research": "skip", "ai.verify-claims": "skip", "mkt.content-workflow": "review" } },
    });
    expect(beginner.skills.every((skill) => skill.treatment === "full")).toBe(true);
    const byId = (plan: Plan, id: string) => plan.skills.find((skill) => skill.skillId === id);
    expect(byId(intermediate, "ai.prompt-structure")?.treatment).toBe("refresher");
    expect(byId(intermediate, "ai.verify-claims")?.treatment).toBe("review");
    expect(byId(intermediate, "ai.verify-claims")?.reasons).toContain("You answered well, but safety topics are always reviewed, never skipped.");
    expect(byId(intermediate, "mkt.content-workflow")?.treatment).toBe("review");
    // Inferred from a known dependent: audience research builds on marketing fundamentals.
    expect(byId(intermediate, "mkt.marketing-fundamentals")?.reasons.join(" ")).toMatch(/you showed you know Research audiences with AI/);
    // Intermediate start shortens unmeasured foundation skills.
    expect(byId(intermediate, "ai.iterate")?.treatment).toBe("review");
    expect(byId(intermediate, "mkt.campaign-brief")?.treatment).toBe("full");
    expect(intermediate.time.requiredMinutes).toBeLessThan(beginner.time.requiredMinutes);
    for (const skill of [...beginner.skills, ...intermediate.skills]) expect(skill.reasons.length, skill.skillId).toBeGreaterThanOrEqual(2);
    expect(byId(beginner, "mkt.campaign-brief")?.reasons).toContain('Supports your goal: "Write campaign briefs with AI that match your brand and audience".');
    expect(beginner.objectives[0]).toMatchObject({ text: track("ai-for-marketing").outcomes[0], goal: true });
  });

  it("never schedules coding skills on a no-code track, whatever the learner's preference", () => {
    for (const codingPreference of ["no_code", "already_code", "want_to_learn_code"] as const) {
      const plan = planFor({ durationMonths: 12, codingPreference });
      expect(plan.skills.filter((skill) => getSkill(skill.skillId)?.requiresCoding)).toEqual([]);
    }
    // A coding skill in a no-code template is a validation error, not something the engine silently drops.
    const template = getTemplate("ai-for-marketing", 3);
    if (!template) throw new Error("missing");
    const withCode = { ...template, months: [template.months[0], { ...template.months[1], skills: [...template.months[1].skills, { id: "x.code", priority: "core" as const }] }, template.months[2]] };
    const graph = [...skillGraph, { ...(getSkill("ai.limits") as SkillNode), id: "x.code", requiresCoding: true, prerequisites: [] }];
    expect(validateTemplate(withCode, { ...templateContext, graph })).toContain("ai-for-marketing.3m: no-code track includes coding skill x.code");
  });

  it("links tasks to written lessons, including Day 1, and labels everything else an outline", () => {
    const plan = planFor({ durationMonths: 3 });
    const tasks = allTasks(plan);
    const limits = tasks.filter((task) => task.skillId === "ai.limits");
    expect(limits.map((task) => task.content.href)).toEqual([dayOneLesson.href, `${dayOneLesson.href}#exercise`]);
    for (const task of tasks) {
      if (task.content.status === "authored") expect(task.content.href, task.title).toMatch(/^\/(lessons|learn)\//);
      else expect(task.content.href).toBeUndefined();
      if (["project", "capstone", "milestone_check", "reflection", "spaced_review"].includes(task.kind)) expect(task.content.status).toBe("self_guided");
    }
    // Month one of the marketing plan is fully written.
    const monthOne = plan.months[0].skills;
    expect(monthOne.every((id) => plan.skills.find((skill) => skill.skillId === id)?.content.status === "authored")).toBe(true);
    expect(tasks.some((task) => task.content.status === "outline")).toBe(true);
  });

  it("adds spaced reviews after practice and a reflection on every learning day", () => {
    const plan = planFor({ durationMonths: 3 });
    const tasks = allTasks(plan);
    const practice = tasks.find((task) => task.kind === "practice" && task.skillId === "ai.limits");
    const reviews = tasks.filter((task) => task.kind === "spaced_review" && task.skillIds?.includes("ai.limits"));
    expect(reviews.length).toBeGreaterThanOrEqual(3);
    expect(reviews.every((task) => practice && task.date > practice.date)).toBe(true);
    expect(daysBetween(practice?.date ?? "", reviews[0].date)).toBeGreaterThanOrEqual(2);
    expect(allDays(plan).filter((day) => !day.buffer).every((day) => day.tasks.some((task) => task.kind === "reflection" && task.minutes === REFLECTION_MINUTES))).toBe(true);
  });

  it("refuses to cram: offers a focused plan, more time or a longer plan, and every option really fits", () => {
    const tight = input({ durationMonths: 3, dailyMinutes: 30, studyDays: ["mon", "wed", "fri"] });
    const outcome = generatePlan(tight);
    expect(outcome.fits).toBe(false);
    if (outcome.fits) return;
    expect(outcome.noFit.message).toMatch(/needs about \d+ hours/);
    expect(outcome.noFit.options.map((option) => option.kind)).toEqual(expect.arrayContaining(["more_minutes", "more_days", "longer_duration"]));
    for (const option of outcome.noFit.options) {
      const next =
        option.kind === "reduce_scope"
          ? { ...tight, scope: "core" as const }
          : option.kind === "more_minutes"
            ? { ...tight, dailyMinutes: option.dailyMinutes }
            : option.kind === "more_days"
              ? { ...tight, studyDays: option.studyDays }
              : { ...tight, durationMonths: option.durationMonths };
      expect(generatePlan(next).fits, option.label).toBe(true);
    }
    // 15 minutes × 6 days: the full AI From Zero plan doesn't fit, so a focused plan is offered, and it lists what it leaves out.
    const short = input({ trackId: "ai-from-zero", durationMonths: 3, dailyMinutes: 15, studyDays: ["mon", "tue", "wed", "thu", "fri", "sat"], outcomes: [track("ai-from-zero").outcomes[0]] });
    const full = generatePlan(short);
    expect(full.fits).toBe(false);
    expect(!full.fits && full.noFit.options[0].kind).toBe("reduce_scope");
    const focused = generatePlan({ ...short, scope: "core" });
    if (!focused.fits) throw new Error("focused plan should fit");
    expect(focused.plan.status).toBe("reduced");
    expect(focused.plan.statusMessage).toMatch(/leaves out 3 optional skills/);
    expect(focused.plan.deferred.map((skill) => skill.skillId).sort()).toEqual(["ai.choose-tools", "ai.measure-value", "ai.research-with-sources"]);
    for (const id of essentialSkillsFor("ai-from-zero")) expect(focused.plan.skills.some((skill) => skill.skillId === id)).toBe(true);
  });

  it("regenerates when the schedule changes, keeping the same placement", () => {
    const base = planFor({ durationMonths: 6 });
    const moreTime = planFor({ durationMonths: 6, dailyMinutes: 60, studyDays: ["tue", "thu", "sat"] });
    expect(moreTime.time.weeklyMinutes).toBe(180);
    expect(allDays(moreTime).every((day) => ["tue", "thu", "sat"].includes(day.weekday))).toBe(true);
    expect(moreTime.skills.map((skill) => skill.skillId).sort()).toEqual(base.skills.map((skill) => skill.skillId).sort());
    const later = planFor({ durationMonths: 6, startDate: "2027-02-01" });
    expect(later.startDate).toBe("2027-02-01");
    expect(later.endDate).toBe("2027-07-31");
  });
});

describe("calendar dates and time zones", () => {
  it("knows today in the learner's time zone, across the date line", () => {
    const instant = new Date("2026-12-19T23:30:00Z");
    expect(todayInTimeZone("Pacific/Auckland", instant)).toBe("2026-12-20");
    expect(todayInTimeZone("America/Los_Angeles", instant)).toBe("2026-12-19");
    expect(todayInTimeZone("UTC", instant)).toBe("2026-12-19");
    expect(startDateBoundsIn("Pacific/Auckland", instant)).toEqual({ min: "2026-12-20", max: "2027-03-20" });
  });

  it("validates time zones strictly", () => {
    for (const zone of ["UTC", "Europe/Belgrade", "America/Argentina/Buenos_Aires", "Etc/GMT+5"]) expect(isValidTimeZone(zone), zone).toBe(true);
    for (const zone of ["", "Mars/Olympus", "Europe/Belgrade; DROP", "x".repeat(80), 42, null]) expect(isValidTimeZone(zone)).toBe(false);
  });

  it("never skips or repeats a day across daylight-saving changes, month ends and leap years", () => {
    for (let date = "2027-03-10"; date < "2027-03-20"; date = addDaysIso(date, 1)) expect(daysBetween(date, addDaysIso(date, 1))).toBe(1);
    expect(addDaysIso("2027-10-30", 2)).toBe("2027-11-01");
    expect(weekdayOf("2027-03-14")).toBe("sun");
    expect(monthBoundaries("2027-01-31", 2)).toEqual([
      { start: "2027-01-31", end: "2027-02-28" },
      { start: "2027-02-28", end: "2027-03-31" },
    ]);
    expect(monthBoundaries("2028-02-29", 1)[0].end).toBe("2028-03-29");
    // A plan over the US daylight-saving change in March has one entry per study day.
    const plan = planFor({ durationMonths: 3, startDate: "2027-02-15", timeZone: "America/New_York", studyDays: ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] });
    const dates = allDays(plan).map((day) => day.date);
    expect(new Set(dates).size).toBe(dates.length);
    expect(dates.length).toBe(daysBetween("2027-02-15", "2027-05-15"));
  });

  it("checks the start date against today in the learner's time zone, with a day of grace", () => {
    const settings = {
      trackId: "ai-for-marketing",
      roleLevel: "manager",
      objective: "use_ai_in_current_role",
      outcomes: [track("ai-for-marketing").outcomes[0]],
      durationMonths: 6,
      dailyMinutes: 30,
      studyDays: ["fri", "mon"],
      startDate: "2026-12-20",
      timeZone: "Pacific/Auckland",
      scope: "full",
    };
    const now = new Date("2026-12-19T23:30:00Z");
    const parsed = parsePlanSettings(settings, now);
    expect(parsed.ok && parsed.value.studyDays).toEqual(["mon", "fri"]);
    expect(parsePlanSettings({ ...settings, startDate: "2026-12-19" }, now).ok).toBe(true);
    expect(parsePlanSettings({ ...settings, startDate: "2026-12-18" }, now).ok).toBe(false);
    expect(parsePlanSettings({ ...settings, startDate: "2027-03-21" }, now).ok).toBe(false);
    expect(parsePlanSettings({ ...settings, timeZone: "Nowhere/City" }, now).ok).toBe(false);
    expect(parsePlanSettings({ ...settings, durationMonths: 6, trackId: "ai-from-zero", outcomes: [track("ai-from-zero").outcomes[0]] }, now).ok).toBe(false);
    expect(parsePlanSettings({ ...settings, outcomes: ["Become a wizard"] }, now).ok).toBe(false);
    expect(parsePlanSettings({ ...settings, studyDays: ["mon", "mon"] }, now).ok).toBe(false);
    expect(parsePlanSettings({ ...settings, dailyMinutes: 25 }, now).ok).toBe(false);
    expect(parsePlanSettings({ ...settings, extra: true }, now).ok).toBe(false);
  });
});

describe("authored lessons", () => {
  it("are complete: objective, explanation, example, exercise and completion criteria", () => {
    expect(lessons.length).toBeGreaterThanOrEqual(7);
    for (const lesson of lessons) {
      expect(lesson.objective.length, lesson.id).toBeGreaterThan(40);
      expect(lesson.explanation.length, lesson.id).toBeGreaterThanOrEqual(2);
      expect(lesson.example.body.length, lesson.id).toBeGreaterThan(0);
      expect(lesson.exercise.steps.length, lesson.id).toBeGreaterThanOrEqual(3);
      expect(lesson.completion.length, lesson.id).toBeGreaterThanOrEqual(2);
      expect(lesson.href).toBe(`/lessons/${lesson.id}`);
      expect(getSkill(lesson.skillId)?.resources).toEqual([{ kind: "lesson", lessonId: lesson.id }]);
    }
  });

  it("cover module one of AI From Zero and month one of AI for Marketing", () => {
    const afzMonthOne = getTemplate("ai-from-zero", 3)?.months[0].skills.map((entry) => entry.id) ?? [];
    const mktMonthOne = getTemplate("ai-for-marketing", 6)?.months[0].skills.map((entry) => entry.id) ?? [];
    const taught = new Set([dayOneLesson.skillId, ...lessons.map((lesson) => lesson.skillId)]);
    for (const id of [...afzMonthOne, ...mktMonthOne]) expect(taught.has(id), id).toBe(true);
  });

  it("contain no external links or invented resources", () => {
    expect(JSON.stringify(lessons)).not.toMatch(/https?:\/\/|www\./i);
    for (const skill of skillGraph) for (const resource of skill.resources) expect(resource.kind).toBe("lesson");
  });
});
