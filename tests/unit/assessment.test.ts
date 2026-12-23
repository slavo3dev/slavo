import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { bank, BANK_VERSION } from "../../lib/learning/assessment/bank.server";
import { blueprints, getBlueprint, MAX_ITEMS, MIN_ITEMS } from "../../lib/learning/assessment/blueprints";
import { assessmentReadiness, isAssessmentReady, trackReadiness } from "../../lib/learning/assessment/readiness";
import { placeSkill, scoreItems, startingLevel } from "../../lib/learning/assessment/score";
import { codingGateAllows, selectItems, technicalSlots } from "../../lib/learning/assessment/select";
import { issueAssessment, scoreAssessment, toPublicItem } from "../../lib/learning/assessment/service.server";
import type { AssessmentItem, AssessmentProfile, Blueprint, SkillPlacement } from "../../lib/learning/assessment/types";
import { matchAnswers, parseIssueRequest, parseSubmission } from "../../lib/learning/assessment/validate";
import { validateBank } from "../../lib/learning/assessment/validateBank";
import { getTrack, professions, skills, tracks } from "../../lib/learning/catalog";
import { AI_EXPERIENCES, CODING_PREFERENCES, TECHNICAL_EXPERIENCES } from "../../lib/learning/onboarding/options";

const READY = ["ai-from-zero", "ai-for-marketing"];
const maya: AssessmentProfile = { profession: "marketing", aiExperience: "use_weekly", technicalExperience: "spreadsheets", codingPreference: "no_code" };

function select(trackId: string, profile: AssessmentProfile, seed: number, source: readonly AssessmentItem[] = bank) {
  const track = getTrack(trackId);
  const blueprint = getBlueprint(trackId);
  if (!track || !blueprint) throw new Error(`No track or blueprint for ${trackId}`);
  return selectItems(source, blueprint, { trackId, trackCodingLevel: track.coding.level, profile, seed });
}

function allProfiles(): AssessmentProfile[] {
  const list: AssessmentProfile[] = [];
  for (const { id: profession } of professions)
    for (const aiExperience of AI_EXPERIENCES)
      for (const technicalExperience of TECHNICAL_EXPERIENCES)
        for (const codingPreference of CODING_PREFERENCES) list.push({ profession, aiExperience, technicalExperience, codingPreference });
  return list;
}

/** Answers every issued item with its key (or a wrong option). */
function answersFor(items: readonly AssessmentItem[], pick: (item: AssessmentItem) => string = (item) => item.answerKey) {
  return items.map((item) => ({ itemId: item.id, optionId: pick(item) }));
}
const wrong = (item: AssessmentItem) => item.options.find((option) => option.id !== item.answerKey)?.id ?? "a";

describe("question bank and blueprints", () => {
  it("passes every integrity check", () => {
    expect(validateBank(bank, blueprints)).toEqual([]);
  });

  it("has about 30 reviewed questions across shared foundations, AI From Zero and AI for Marketing", () => {
    expect(bank.length).toBeGreaterThanOrEqual(28);
    expect(bank.length).toBeLessThanOrEqual(36);
    expect(bank.every((item) => item.status === "reviewed")).toBe(true);
    const shared = bank.filter((item) => item.tracks === "*").length;
    const zero = bank.filter((item) => item.tracks !== "*" && item.tracks.includes("ai-from-zero")).length;
    const marketing = bank.filter((item) => item.tracks !== "*" && item.tracks.includes("ai-for-marketing")).length;
    expect(shared).toBeGreaterThanOrEqual(10);
    expect(zero).toBeGreaterThanOrEqual(3);
    expect(marketing).toBeGreaterThanOrEqual(8);
    expect(BANK_VERSION).toMatch(/^bank\.\d{4}-\d{2}-\d{2}\.\d+$/);
  });

  it("spreads correct answers across option positions", () => {
    const counts = new Map<string, number>();
    for (const item of bank) counts.set(item.answerKey, (counts.get(item.answerKey) ?? 0) + 1);
    for (const key of ["a", "b", "c", "d"]) expect(counts.get(key) ?? 0, key).toBeGreaterThanOrEqual(4);
  });

  it("has no coding questions (both ready tracks are no-code)", () => {
    expect(bank.filter((item) => item.requiresCoding)).toEqual([]);
  });

  it("gives every blueprint 6–9 questions and only for real, no-code-consistent tracks", () => {
    for (const [trackId, blueprint] of Object.entries(blueprints)) {
      const { universal, profession, track_core, technical } = blueprint.pools;
      expect(universal + profession + track_core, trackId).toBeGreaterThanOrEqual(MIN_ITEMS);
      expect(universal + profession + track_core + technical, trackId).toBeLessThanOrEqual(MAX_ITEMS);
      expect(getTrack(trackId)?.coding.level).toBe("none");
      expect(technical).toBe(0);
    }
  });

  it("catches broken banks", () => {
    const broken: AssessmentItem = { ...bank[0], id: bank[1].id, answerKey: "z", skillIds: ["nope.skill"], tracks: ["no-such-track"] };
    const problems = validateBank([...bank, broken], blueprints).join("\n");
    expect(problems).toMatch(/Duplicate item/);
    expect(problems).toMatch(/Answer key not an option/);
    expect(problems).toMatch(/Unknown skill/);
    expect(problems).toMatch(/Unknown track/);
    const tooBig: Blueprint = { ...blueprints["ai-from-zero"], pools: { universal: 5, profession: 5, track_core: 1, technical: 0 } };
    expect(validateBank(bank, { "ai-from-zero": tooBig }).join("\n")).toMatch(/outside 6–9/);
  });
});

describe("readiness", () => {
  it("separates assessment readiness from curriculum availability", () => {
    expect(tracks.filter((track) => isAssessmentReady(track.id)).map((track) => track.id).sort()).toEqual([...READY].sort());
    const marketing = getTrack("ai-for-marketing");
    if (!marketing) throw new Error("missing");
    // Phase 01C: AI for Marketing has a plan preview and month-one lessons, so its curriculum is a preview, not complete.
    expect(trackReadiness(marketing)).toEqual({ assessment: "ready", curriculum: "preview" });
    expect(assessmentReadiness("ai-for-finance")).toBe("planned");
    expect(tracks.filter((track) => track.availability.status === "available")).toEqual([]);
  });
});

describe("selection", () => {
  it("issues 6–9 questions for every profile on every ready track, covering every safety skill", () => {
    for (const trackId of READY) {
      const blueprint = blueprints[trackId];
      for (const profile of allProfiles()) {
        for (const seed of [1, 98765]) {
          const result = select(trackId, profile, seed);
          if (!result.ok) throw new Error(`${trackId} ${JSON.stringify(profile)}: ${result.message}`);
          expect(result.items.length).toBeGreaterThanOrEqual(MIN_ITEMS);
          expect(result.items.length).toBeLessThanOrEqual(MAX_ITEMS);
          expect(new Set(result.items.map((item) => item.id)).size).toBe(result.items.length);
          const covered = new Set(result.items.flatMap((item) => item.skillIds));
          for (const skill of blueprint.safetySkills) expect(covered.has(skill), `${trackId} ${skill}`).toBe(true);
          expect(result.items.some((item) => item.requiresCoding)).toBe(false);
        }
      }
    }
  });

  it("is deterministic for the same inputs and uses the seed to vary ties", () => {
    const first = select("ai-for-marketing", maya, 42);
    const again = select("ai-for-marketing", maya, 42);
    expect(first).toEqual(again);
    const ids = new Set<string>();
    for (let seed = 0; seed < 50; seed += 1) {
      const result = select("ai-from-zero", { ...maya, profession: "other" }, seed);
      if (result.ok) ids.add(result.items.map((item) => item.id).join(","));
    }
    expect(ids.size).toBeGreaterThan(1);
  });

  it("follows the blueprint: universal first, then profession, then track core", () => {
    const result = select("ai-for-marketing", maya, 7);
    if (!result.ok) throw new Error(result.message);
    expect(result.items.map((item) => item.pool)).toEqual(["universal", "universal", "profession", "profession", "profession", "track_core", "track_core"]);
    // Maya is a marketer: her profession questions are the marketing ones, not generic ones.
    expect(result.items.filter((item) => item.pool === "profession").every((item) => item.professions !== "*")).toBe(true);
  });

  it("prefers questions from the learner's own profession", () => {
    const result = select("ai-from-zero", { ...maya, profession: "finance_accounting" }, 3);
    if (!result.ok) throw new Error(result.message);
    const professionItems = result.items.filter((item) => item.pool === "profession");
    expect(professionItems.some((item) => item.professions !== "*" && item.professions.includes("finance_accounting"))).toBe(true);
  });

  it("borrows from other pools when a pool is short, and refuses to start below six questions", () => {
    const noProfessionItems = bank.filter((item) => item.pool !== "profession");
    const borrowed = select("ai-for-marketing", maya, 1, noProfessionItems);
    if (!borrowed.ok) throw new Error(borrowed.message);
    expect(borrowed.items.length).toBe(7);
    const tiny = select("ai-from-zero", maya, 1, bank.slice(0, 4));
    expect(tiny.ok).toBe(false);
    if (!tiny.ok) expect(tiny.reason).toBe("coverage");
  });

  it("never shows coding questions on a no-code track, even if the bank has them", () => {
    const codeItem: AssessmentItem = { ...bank[0], id: "t.code-sample", pool: "technical", requiresCoding: true, skillIds: ["dev.programming-fundamentals"], difficulty: 1 };
    const universalCode: AssessmentItem = { ...codeItem, id: "t.code-universal", pool: "universal" };
    for (const codingPreference of CODING_PREFERENCES) {
      for (const trackId of READY) {
        const result = select(trackId, { ...maya, codingPreference }, 5, [...bank, codeItem, universalCode]);
        if (!result.ok) throw new Error(result.message);
        expect(result.items.some((item) => item.requiresCoding), `${trackId} ${codingPreference}`).toBe(false);
      }
    }
  });

  it("applies the coding gate on optional and required tracks (03 §3.4)", () => {
    const code = { requiresCoding: true };
    expect(codingGateAllows({ requiresCoding: false }, "none", "already_code")).toBe(true);
    expect(codingGateAllows(code, "none", "already_code")).toBe(false);
    expect(codingGateAllows(code, "optional", "no_code")).toBe(false);
    expect(codingGateAllows(code, "optional", "open_to_low_code")).toBe(false);
    expect(codingGateAllows(code, "optional", "want_to_learn_code")).toBe(true);
    expect(codingGateAllows(code, "required", "no_code")).toBe(true);
    const blueprint: Blueprint = { ...blueprints["ai-from-zero"], pools: { universal: 2, profession: 2, track_core: 2, technical: 2 } };
    expect(technicalSlots(blueprint, "optional", "no_code")).toEqual({ slots: 0, basicOnly: false });
    expect(technicalSlots(blueprint, "optional", "want_to_learn_code")).toEqual({ slots: 1, basicOnly: true });
    expect(technicalSlots(blueprint, "optional", "already_code")).toEqual({ slots: 2, basicOnly: false });
    expect(technicalSlots(blueprint, "required", "no_code")).toEqual({ slots: 2, basicOnly: false });
  });
});

describe("placement", () => {
  const ev = (difficulty: number, correct: boolean) => ({ difficulty, correct });

  it("places skills by the 03 §3.6 rules", () => {
    expect(placeSkill([])).toBe("learn");
    expect(placeSkill([ev(1, false)])).toBe("learn");
    expect(placeSkill([ev(2, false)])).toBe("learn");
    expect(placeSkill([ev(1, true)])).toBe("review");
    expect(placeSkill([ev(2, true)])).toBe("skip");
    expect(placeSkill([ev(1, true), ev(2, true)])).toBe("skip");
    expect(placeSkill([ev(1, true), ev(2, false)])).toBe("review");
    expect(placeSkill([ev(1, false), ev(2, true)])).toBe("learn");
  });

  function scoreWith(trackId: string, profile: AssessmentProfile, pick?: (item: AssessmentItem) => string) {
    const result = select(trackId, profile, 11);
    if (!result.ok) throw new Error(result.message);
    const blueprint = blueprints[trackId];
    const answers = new Map(answersFor(result.items, pick).map((answer) => [answer.itemId, answer.optionId]));
    return scoreItems({ items: result.items, answers, blueprint, skills, trackSupportsIntermediate: getTrack(trackId)?.levels.intermediate ?? false, seed: 11, bankVersion: BANK_VERSION });
  }

  it("never skips a safety skill, and always lists every safety topic", () => {
    const expert = { ...maya, aiExperience: "build_with_ai" as const };
    for (const trackId of READY) {
      const placement = scoreWith(trackId, expert);
      expect(placement.safetyTopics.map((skill) => skill.skillId).sort()).toEqual([...blueprints[trackId].safetySkills].sort());
      for (const skill of placement.skills.filter((entry) => entry.safety)) expect(skill.placement, skill.skillId).not.toBe("skip");
    }
  });

  it("gives a beginner who misses everything a foundations start with full lessons", () => {
    const placement = scoreWith("ai-for-marketing", { ...maya, aiExperience: "none" }, wrong);
    expect(placement.startingLevel).toBe("foundations");
    expect(placement.skills.every((skill) => skill.placement === "learn")).toBe(true);
    expect(placement.items.every((item) => !item.matched)).toBe(true);
  });

  it("gives an experienced marketer who answers well a faster start", () => {
    const placement = scoreWith("ai-for-marketing", { ...maya, aiExperience: "use_daily_at_work" });
    expect(["building", "intermediate"]).toContain(placement.startingLevel);
    expect(placement.skills.some((skill) => skill.placement === "skip")).toBe(true);
  });

  it("caps AI From Zero (beginner-only) below an intermediate start", () => {
    const placement = scoreWith("ai-from-zero", { ...maya, aiExperience: "build_with_ai" });
    expect(placement.startingLevel).not.toBe("intermediate");
  });

  it("explains results in words, never percentages or mastery claims", () => {
    const placement = scoreWith("ai-for-marketing", maya);
    const text = JSON.stringify([placement.startingLevelLabel, placement.startingLevelExplanation, placement.skills.map((skill) => skill.explanation), placement.focus]);
    expect(text).not.toMatch(/%|percent|master/i);
    expect(placement.proficiency).toBe("not_assessed");
    expect(placement.focus.length).toBeGreaterThan(0);
  });

  it("derives the starting level from the share of skills to learn", () => {
    const skill = (placement: SkillPlacement["placement"]): SkillPlacement => ({ skillId: placement, title: "", placement, safety: false, measured: 1, correct: 0, explanation: "" });
    expect(startingLevel([skill("learn"), skill("learn"), skill("review")], true)).toBe("foundations");
    expect(startingLevel([skill("learn"), skill("review"), skill("review"), skill("skip")], true)).toBe("building");
    expect(startingLevel([skill("skip"), skill("skip"), skill("review"), skill("learn")], true)).toBe("intermediate");
    expect(startingLevel([skill("skip"), skill("skip"), skill("review"), skill("learn")], false)).toBe("building");
  });
});

describe("issuing and scoring (server)", () => {
  it("issues public questions without keys, feedback, skills or difficulty", () => {
    const issued = issueAssessment("ai-for-marketing", maya, 99);
    if (!issued.ok) throw new Error(issued.message);
    expect(issued.data.items.length).toBe(7);
    const json = JSON.stringify(issued.data);
    expect(json).not.toMatch(/answerKey|feedback|skillIds|difficulty|requiresCoding/);
    for (const item of issued.data.items) expect(Object.keys(item).sort()).toEqual(["id", "options", "prompt", "type"]);
    expect(Object.keys(toPublicItem(bank[0])).sort()).toEqual(["id", "options", "prompt", "type"]);
  });

  it("refuses tracks whose assessment isn't ready", () => {
    const result = issueAssessment("ai-for-finance", maya, 1);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe("NOT_READY");
  });

  it("scores a full submission deterministically on the server", () => {
    const issued = issueAssessment("ai-from-zero", maya, 1234);
    if (!issued.ok) throw new Error(issued.message);
    const selection = select("ai-from-zero", maya, 1234);
    if (!selection.ok) throw new Error(selection.message);
    expect(issued.data.items.map((item) => item.id)).toEqual(selection.items.map((item) => item.id));
    const submission = { ...issued.data, profile: maya, answers: answersFor(selection.items) };
    const { items: _items, ...rest } = submission;
    void _items;
    const first = scoreAssessment(rest);
    const second = scoreAssessment(rest);
    expect(first).toEqual(second);
    if (!first.ok) throw new Error(first.message);
    expect(first.data.items.every((item) => item.matched)).toBe(true);
  });

  function validSubmission() {
    const issued = issueAssessment("ai-for-marketing", maya, 555);
    if (!issued.ok) throw new Error(issued.message);
    const selection = select("ai-for-marketing", maya, 555);
    if (!selection.ok) throw new Error(selection.message);
    return { trackId: issued.data.trackId, blueprintVersion: issued.data.blueprintVersion, bankVersion: issued.data.bankVersion, seed: 555, profile: maya, answers: answersFor(selection.items, wrong) };
  }

  it("rejects tampered answers: duplicate, missing, unexpected, and options from another question", () => {
    const base = validSubmission();
    const cases = {
      duplicate: [...base.answers.slice(0, -1), base.answers[0]],
      missing: base.answers.slice(0, -1),
      unexpected: [...base.answers.slice(0, -1), { itemId: "u.not-issued", optionId: "a" }],
      notIssuedButReal: [...base.answers.slice(0, -1), { itemId: bank.find((item) => !base.answers.some((answer) => answer.itemId === item.id))?.id ?? "x", optionId: "a" }],
      badOption: [{ ...base.answers[0], optionId: "z" }, ...base.answers.slice(1)],
    };
    for (const [name, answers] of Object.entries(cases)) {
      const result = scoreAssessment({ ...base, answers });
      expect(result.ok, name).toBe(false);
      if (!result.ok) expect(result.code, name).toBe("INVALID_INPUT");
    }
    // A different profile re-derives different questions, so the answers no longer match.
    const otherProfile = scoreAssessment({ ...base, profile: { ...maya, profession: "finance_accounting" } });
    expect(otherProfile.ok).toBe(false);
  });

  it("rejects stale versions", () => {
    const base = validSubmission();
    for (const patch of [{ bankVersion: "bank.2020-01-01.1" }, { blueprintVersion: "ai-for-marketing.bp.0" }]) {
      const result = scoreAssessment({ ...base, ...patch });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.code).toBe("VERSION_MISMATCH");
    }
  });

  it("parses requests strictly: unknown keys, client scores, bad types and oversize lists are rejected", () => {
    const base = validSubmission();
    expect(parseSubmission(base).ok).toBe(true);
    const bad: unknown[] = [
      null,
      [],
      "x",
      { ...base, score: 100 },
      { ...base, placement: "skip" },
      { ...base, seed: -1 },
      { ...base, seed: 1.5 },
      { ...base, seed: "1" },
      { ...base, trackId: "../etc" },
      { ...base, trackId: "a".repeat(65) },
      { ...base, profile: { ...maya, profession: "astronaut" } },
      { ...base, profile: { ...maya, extra: true } },
      { ...base, answers: [] },
      { ...base, answers: "a" },
      { ...base, answers: Array.from({ length: MAX_ITEMS + 1 }, (_, index) => ({ itemId: `x${index}`, optionId: "a" })) },
      { ...base, answers: [{ itemId: "u.verify-statistic", optionId: "a", correct: true }] },
      { ...base, answers: [{ itemId: 5, optionId: "a" }] },
    ];
    for (const value of bad) expect(parseSubmission(value).ok, JSON.stringify(value)?.slice(0, 80)).toBe(false);
    expect(parseIssueRequest({ trackId: "ai-from-zero", profile: maya }).ok).toBe(true);
    expect(parseIssueRequest({ trackId: "ai-from-zero", profile: maya, seed: 1 }).ok).toBe(false);
    expect(matchAnswers(bank.slice(0, 2), [{ itemId: bank[0].id, optionId: bank[0].answerKey }]).ok).toBe(false);
  });
});

describe("answer-key isolation (static)", () => {
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      return statSync(path).isDirectory() ? files(path) : /\.(ts|tsx)$/.test(name) ? [path] : [];
    });
  const root = join(__dirname, "../..");
  const source = [...files(join(root, "app")), ...files(join(root, "components")), ...files(join(root, "lib"))];

  it("keeps the bank and the issuing service out of client code", () => {
    for (const path of source) {
      const text = readFileSync(path, "utf8");
      const isClient = /^\s*["']use client["']/.test(text);
      if (isClient) expect(text, path).not.toMatch(/bank\.server|service\.server|http\.server/);
    }
    for (const path of [join(root, "lib/learning/assessment/bank.server.ts"), join(root, "lib/learning/assessment/service.server.ts")]) {
      expect(readFileSync(path, "utf8")).toMatch(/^import "server-only";/m);
    }
    expect(readFileSync(join(root, "lib/learning/assessment/index.ts"), "utf8")).not.toMatch(/^(import|export)[^\n]*from "\.\/(bank|service|http)\.server"/m);
  });

  it("never sends assessment data to an AI provider", () => {
    for (const path of source.filter((file) => /assessment|onboarding/.test(file))) {
      expect(readFileSync(path, "utf8"), path).not.toMatch(/openai|anthropic|answerByAi/i);
    }
  });
});
