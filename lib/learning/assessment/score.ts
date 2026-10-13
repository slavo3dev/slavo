/**
 * Deterministic scoring and per-skill placement (03 §3.6). Pure: takes the
 * issued items (with keys) and validated answers; runs only on the server.
 */
import type { SkillRef } from "../catalog/types";
import type { AssessmentItem, Blueprint, ItemReview, Placement, PlacementResult, SkillPlacement, StartingLevel } from "./types";

interface Evidence {
  difficulty: number;
  correct: boolean;
}

export interface ScoreInput {
  items: readonly AssessmentItem[];
  /** itemId → chosen optionId, already validated against `items`. */
  answers: ReadonlyMap<string, string>;
  blueprint: Blueprint;
  skills: readonly SkillRef[];
  trackSupportsIntermediate: boolean;
  seed: number;
  bankVersion: string;
}

/** Placement from the evidence for one skill, before the safety cap. */
export function placeSkill(evidence: readonly Evidence[]): Placement {
  if (!evidence.length) return "learn";
  if (evidence.some((entry) => !entry.correct && entry.difficulty === 1)) return "learn";
  const correct = evidence.filter((entry) => entry.correct);
  if (!correct.length) return "learn";
  if (correct.length === evidence.length) return Math.max(...evidence.map((entry) => entry.difficulty)) >= 2 ? "skip" : "review";
  return "review";
}

function explain(placement: Placement, evidence: readonly Evidence[], capped: boolean): string {
  const measured = evidence.length;
  const correct = evidence.filter((entry) => entry.correct).length;
  if (!measured) return "We didn't ask about this, so your plan covers it from the start.";
  if (capped) return "You answered well. Safety topics are always reviewed in your plan, never skipped.";
  if (placement === "skip") return "You handled a harder question on this well, so your plan won't repeat the basics. A short refresher stays in month one.";
  if (placement === "review" && correct === measured) return "You answered the basic question correctly. A shorter review will confirm it.";
  if (placement === "review") return "You got part of this right. Your plan reviews it with practice.";
  return measured === 1 ? "Your answer suggests starting with the basics here." : "Your answers suggest starting with the basics here.";
}

const levelText: Record<StartingLevel, { label: string; explanation: string }> = {
  foundations: {
    label: "Foundations",
    explanation: "Your plan starts with the fundamentals and builds up step by step.",
  },
  building: {
    label: "Building on what you know",
    explanation: "You already know several of the basics, so your plan moves faster through them and spends more time on new skills.",
  },
  intermediate: {
    label: "Intermediate start",
    explanation: "You showed solid judgment on several skills, so your plan skips ahead where you've shown it and keeps short refreshers.",
  },
};

export function startingLevel(skills: readonly SkillPlacement[], supportsIntermediate: boolean): StartingLevel {
  const total = skills.length || 1;
  const learn = skills.filter((skill) => skill.placement === "learn").length;
  const skip = skills.filter((skill) => skill.placement === "skip").length;
  if (supportsIntermediate && skip >= 2 && learn * 4 <= total) return "intermediate";
  if (learn * 2 <= total) return "building";
  return "foundations";
}

export function scoreItems(input: ScoreInput): PlacementResult {
  const { items, answers, blueprint, skills } = input;
  const evidence = new Map<string, Evidence[]>();
  const reviews: ItemReview[] = [];

  for (const item of items) {
    const chosen = answers.get(item.id);
    const correct = chosen === item.answerKey;
    for (const skillId of item.skillIds) {
      const list = evidence.get(skillId) ?? [];
      list.push({ difficulty: item.difficulty, correct });
      evidence.set(skillId, list);
    }
    reviews.push({
      itemId: item.id,
      prompt: item.prompt,
      chosen: item.options.find((option) => option.id === chosen)?.label ?? "",
      matched: correct,
      feedback: item.feedback,
    });
  }

  const reported = [...blueprint.focusSkills, ...[...evidence.keys()].filter((id) => !blueprint.focusSkills.includes(id))];
  const safetySet = new Set(blueprint.safetySkills);
  const placements: SkillPlacement[] = reported.map((skillId) => {
    const skill = skills.find((entry) => entry.id === skillId);
    const skillEvidence = evidence.get(skillId) ?? [];
    const safety = safetySet.has(skillId) || Boolean(skill?.safety);
    const raw = placeSkill(skillEvidence);
    const capped = safety && raw === "skip";
    const placement: Placement = capped ? "review" : raw;
    return {
      skillId,
      title: skill?.title ?? skillId,
      placement,
      safety,
      measured: skillEvidence.length,
      correct: skillEvidence.filter((entry) => entry.correct).length,
      explanation: explain(placement, skillEvidence, capped),
    };
  });

  const safetyTopics = placements.filter((skill) => skill.safety);
  const focus = [
    ...safetyTopics.filter((skill) => skill.placement === "learn").map((skill) => `${skill.title}: required safety topic, from the basics`),
    ...placements.filter((skill) => !skill.safety && skill.placement === "learn").map((skill) => `${skill.title}: full lessons and practice`),
    ...safetyTopics.filter((skill) => skill.placement === "review").map((skill) => `${skill.title}: required safety topic, short review`),
    ...placements.filter((skill) => !skill.safety && skill.placement === "review").map((skill) => `${skill.title}: shorter review with practice`),
  ];

  const level = startingLevel(placements, input.trackSupportsIntermediate);
  return {
    trackId: blueprint.trackId,
    blueprintVersion: blueprint.version,
    bankVersion: input.bankVersion,
    seed: input.seed,
    startingLevel: level,
    startingLevelLabel: levelText[level].label,
    startingLevelExplanation: levelText[level].explanation,
    skills: placements,
    safetyTopics,
    focus,
    items: reviews,
    proficiency: "not_assessed",
  };
}
