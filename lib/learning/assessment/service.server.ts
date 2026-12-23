import "server-only";
import { randomInt } from "node:crypto";
import { skills } from "../catalog/reference";
import { tracks } from "../catalog/tracks";
import { bank, BANK_VERSION } from "./bank.server";
import { getBlueprint } from "./blueprints";
import { scoreItems } from "./score";
import { SEED_MAX, selectItems } from "./select";
import type { AssessmentApiResult, AssessmentItem, AssessmentProfile, AssessmentSubmission, IssuedAssessment, PlacementResult, PublicItem } from "./types";
import { matchAnswers } from "./validate";

/**
 * Issues and scores placement assessments. Stateless by design for the
 * preview: nothing is stored. The server re-derives the issued items from
 * (track, profile, seed, versions) when scoring, so the browser never supplies
 * the question list, the answer key or the score.
 */

export function toPublicItem(item: AssessmentItem): PublicItem {
  return { id: item.id, type: item.type, prompt: item.prompt, options: item.options.map((option) => ({ id: option.id, label: option.label })) };
}

function resolve(trackId: string, profile: AssessmentProfile, seed: number) {
  const track = tracks.find((entry) => entry.id === trackId);
  const blueprint = getBlueprint(trackId);
  if (!track || !blueprint) return { ok: false as const, code: "NOT_READY" as const, message: "The placement check for this track isn't ready yet." };
  const selection = selectItems(bank, blueprint, { trackId, trackCodingLevel: track.coding.level, profile, seed });
  if (!selection.ok) return { ok: false as const, code: "COVERAGE" as const, message: selection.message };
  return { ok: true as const, track, blueprint, items: selection.items };
}

export function issueAssessment(trackId: string, profile: AssessmentProfile, seed: number = randomInt(0, SEED_MAX)): AssessmentApiResult<IssuedAssessment> {
  const resolved = resolve(trackId, profile, seed);
  if (!resolved.ok) return resolved;
  return {
    ok: true,
    data: { trackId, blueprintVersion: resolved.blueprint.version, bankVersion: BANK_VERSION, seed, items: resolved.items.map(toPublicItem) },
  };
}

export function scoreAssessment(submission: AssessmentSubmission): AssessmentApiResult<PlacementResult> {
  const resolved = resolve(submission.trackId, submission.profile, submission.seed);
  if (!resolved.ok) return resolved;
  if (submission.blueprintVersion !== resolved.blueprint.version || submission.bankVersion !== BANK_VERSION) {
    return { ok: false, code: "VERSION_MISMATCH", message: "The questions changed since you started. Please restart the placement check." };
  }
  const answers = matchAnswers(resolved.items, submission.answers);
  if (!answers.ok) return { ok: false, code: "INVALID_INPUT", message: answers.message };
  return {
    ok: true,
    data: scoreItems({
      items: resolved.items,
      answers: answers.value,
      blueprint: resolved.blueprint,
      skills,
      trackSupportsIntermediate: resolved.track.levels.intermediate,
      seed: submission.seed,
      bankVersion: BANK_VERSION,
    }),
  };
}
