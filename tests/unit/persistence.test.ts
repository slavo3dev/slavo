import { describe, expect, it } from "vitest";
import { tracks } from "lib/learning/catalog/tracks";
import { getLesson, lessonContentForSkill, lessonLibrary } from "lib/learning/content/lessons";
import { findCheck } from "lib/learning/content/model";
import { generatePlan } from "lib/learning/curriculum/engine";
import type { Plan, PlanInput } from "lib/learning/curriculum/types";
import { buildSessionScript, type LessonSource } from "lib/learning/microlearning/assemble";
import { explanationKey, initialPlayerState, scriptDone, scriptForLesson, type PlayerScript, type PlayerState } from "lib/learning/microlearning/player";
import { requirementsFor, reviewsFor, tasksFor, type SessionRequirement } from "lib/learning/persistence/requirements";
import { checkKeysFor, issuePlan, issueSession, sessionPayload } from "lib/learning/persistence/issuer.server";

const lessons: LessonSource = { forSkill: lessonContentForSkill };

function plan(trackId: string, overrides: Partial<PlanInput> = {}): Plan {
  const entry = tracks.find((track) => track.id === trackId);
  if (!entry) throw new Error(trackId);
  const outcome = generatePlan({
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
    studyDays: ["mon", "tue", "wed", "thu", "fri"],
    startDate: "2027-01-04",
    timeZone: "Europe/Belgrade",
    scope: "full",
    placement: { blueprintVersion: `${trackId}.bp.1`, bankVersion: "bank.test", startingLevel: "foundations", skills: {} },
    ...overrides,
  });
  if (!outcome.fits) throw new Error(outcome.noFit.message);
  return outcome.plan;
}

const days = (p: Plan) => p.months.flatMap((month) => month.weeks.flatMap((week) => week.days));

/** The evidence a requirement asks for, applied to player state. */
function satisfy(state: PlayerState, requirement: SessionRequirement, script: PlayerScript): PlayerState {
  const block = script.steps.flatMap((step) => step.blocks).find((entry) => "id" in entry && entry.id === requirement.block_id);
  switch (requirement.kind) {
    case "check":
      return { ...state, checks: { ...state.checks, [requirement.block_id]: { attempts: 2, correct: false, revealed: true } } };
    case "exercise":
    case "checklist":
      return { ...state, ticks: { ...state.ticks, [requirement.block_id]: Array.from({ length: requirement.count }, (_, index) => `c${index}`) } };
    case "flashcards": {
      const cards = block && block.type === "flashcards" ? block.cards : [];
      expect(cards.length).toBe(requirement.count);
      return { ...state, cards: { ...state.cards, [requirement.block_id]: Object.fromEntries(cards.map((card) => [card.id, "again" as const])) } };
    }
    case "recall":
      return { ...state, recall: { ...state.recall, [requirement.block_id]: { optionId: "a", correct: false } } };
    case "explanation":
      return { ...state, texts: { ...state.texts, ...Object.fromEntries(requirement.prompts.map((id) => [explanationKey(requirement.block_id, id), "x".repeat(requirement.min_length)])) } };
    default:
      return { ...state, texts: { ...state.texts, [requirement.block_id]: "x".repeat(requirement.min_length) } };
  }
}

function scriptsUnderTest(): PlayerScript[] {
  const scripts = lessonLibrary.map(scriptForLesson);
  for (const p of [plan("ai-for-marketing"), plan("ai-from-zero", { sessionMinutes: 12, studyDays: ["mon", "tue", "wed", "thu", "fri"], scope: "core" })]) {
    for (const day of days(p).slice(0, 60)) {
      const script = buildSessionScript(p, day.date, lessons);
      if (script) scripts.push(script);
    }
  }
  return scripts;
}

describe("issued session requirements match the player's completion rules", () => {
  const scripts = scriptsUnderTest();

  it("covers lesson and session scripts with every kind of activity", () => {
    expect(scripts.length).toBeGreaterThan(60);
    const kinds = new Set(scripts.flatMap((script) => requirementsFor(script).map((requirement) => requirement.kind)));
    for (const kind of ["check", "exercise", "flashcards", "reflection", "project"]) expect(kinds, kind).toContain(kind);
  });

  it("evidence for every requirement completes the script; missing any one does not", () => {
    for (const script of scripts) {
      const requirements = requirementsFor(script);
      const ids = requirements.map((requirement) => requirement.block_id);
      expect(new Set(ids).size, `${script.id}: block ids unique`).toBe(ids.length);
      const full = requirements.reduce((state, requirement) => satisfy(state, requirement, script), initialPlayerState(script));
      expect(scriptDone(script, full), script.id).toBe(true);
      for (const skipped of requirements) {
        const partial = requirements.filter((requirement) => requirement !== skipped).reduce((state, requirement) => satisfy(state, requirement, script), initialPlayerState(script));
        expect(scriptDone(script, partial), `${script.id} without ${skipped.block_id}`).toBe(false);
      }
    }
  });

  it("never requires time, and optional steps require nothing", () => {
    for (const script of scripts) {
      const optional = new Set(script.steps.filter((step) => step.optional).flatMap((step) => step.blocks.map((block) => ("id" in block ? block.id : ""))));
      for (const requirement of requirementsFor(script)) {
        expect(optional.has(requirement.block_id)).toBe(false);
        expect(JSON.stringify(requirement)).not.toMatch(/minute|second|duration|elapsed/i);
      }
    }
  });
});

describe("the curriculum issuer", () => {
  const p = plan("ai-for-marketing");
  const day = days(p).find((entry) => buildSessionScript(p, entry.date, lessons)?.steps.some((step) => step.blocks.some((block) => block.type === "knowledge_check")));

  it("takes answer keys from the reviewed library, only for the session's own checks", () => {
    const payload = sessionPayload(p, (day as { date: string }).date, lessons);
    expect(payload).not.toBeNull();
    const keys = (payload as NonNullable<typeof payload>).checkKeys;
    expect(keys.length).toBeGreaterThan(0);
    for (const key of keys) {
      const check = findCheck(getLesson(key.lesson_id) as never, key.check_id);
      expect(key.answer_option_id).toBe(check?.answer);
      expect(key.option_ids).toContain(key.answer_option_id);
    }
    const checks = (payload as NonNullable<typeof payload>).requirements.filter((requirement) => requirement.kind === "check");
    expect(new Set(keys.map((key) => key.check_id))).toEqual(new Set(checks.map((requirement) => (requirement as { check_id: string }).check_id)));
    // Keys never reach the public script (flashcard answers are public by design).
    const script = (payload as NonNullable<typeof payload>).script;
    expect(JSON.stringify(script)).not.toMatch(/"explanation"|"feedback"/);
    for (const block of script.steps.flatMap((step) => step.blocks).filter((entry) => entry.type === "knowledge_check")) expect(Object.keys(block)).not.toContain("answer");
  });

  it("refuses a script whose lesson version no longer matches the library", () => {
    const script = buildSessionScript(p, (day as { date: string }).date, lessons) as PlayerScript;
    const stale = { ...script, steps: script.steps.map((step) => ({ ...step, blocks: step.blocks.map((block) => (block.type === "knowledge_check" ? { ...block, lessonVersion: "old" } : block)) })) };
    expect(() => checkKeysFor(stale)).toThrow(/changed/);
  });

  it("records tasks and the reviews a session starts, with lesson versions", () => {
    const finishing = days(p).find((entry) => reviewsFor(entry, lessons.forSkill).length);
    const reviews = reviewsFor(finishing as never, lessons.forSkill);
    expect(reviews[0].offsets.length).toBeGreaterThan(0);
    expect(reviews[0].lesson_version).toBe(lessonContentForSkill(reviews[0].skill_id)?.version);
    const tasks = tasksFor(finishing as never, lessons.forSkill);
    expect(tasks.length).toBe((finishing as { tasks: unknown[] }).tasks.length);
    expect(tasks.every((task) => task.minutes >= 0 && task.minutes <= 45)).toBe(true);
  });

  it("sends the verified user's id and the engine's output, and nothing from the client", async () => {
    const calls: { fn: string; args: Record<string, unknown> }[] = [];
    const rpc = async (fn: "issue_plan" | "issue_session", args: Record<string, unknown>) => {
      calls.push({ fn, args });
      return { data: fn === "issue_plan" ? { planId: "p", revisionId: "r", revision: 1 } : { sessionId: "s", replayed: false }, error: null };
    };
    await issuePlan({ user: { id: "user-1" }, plan: p, reason: "initial", inputs: { sessionMinutes: 24 }, effectiveFrom: p.startDate, clientEventId: "00000000-0000-4000-8000-000000000001" }, rpc);
    const issued = await issueSession({ user: { id: "user-1" }, revisionId: "r", plan: p, date: (day as { date: string }).date }, rpc);
    expect(calls.map((call) => call.fn)).toEqual(["issue_plan", "issue_session"]);
    expect(calls.every((call) => call.args.p_user_id === "user-1")).toBe(true);
    expect(calls[0].args.p_versions).toEqual(p.versions);
    expect(issued?.sessionId).toBe("s");
    expect(await issueSession({ user: { id: "user-1" }, revisionId: "r", plan: p, date: "2001-01-01" }, rpc)).toBeNull();
  });
});
