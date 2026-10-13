/**
 * Strict request parsing for the assessment API. Anything unexpected is
 * rejected: unknown keys, wrong types, oversize strings, duplicate, missing or
 * extra answers, and options that don't belong to the issued item.
 */
import { professions } from "../catalog/reference";
import type { ProfessionId } from "../catalog/types";
import { AI_EXPERIENCES, CODING_PREFERENCES, isOneOf, TECHNICAL_EXPERIENCES } from "../onboarding/options";
import { MAX_ITEMS } from "./blueprints";
import { isValidSeed } from "./select";
import type { AssessmentItem, AssessmentProfile, AssessmentSubmission, SubmittedAnswer } from "./types";

/** Requests are tiny; anything larger is abuse. */
export const MAX_BODY_BYTES = 4096;
const MAX_ID = 64;

export type Parsed<T> = { ok: true; value: T } | { ok: false; message: string };

const fail = (message: string): { ok: false; message: string } => ({ ok: false, message });

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype;
}

function hasExactKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  const own = Object.keys(value);
  return own.length === keys.length && keys.every((key) => Object.prototype.hasOwnProperty.call(value, key));
}

const isShortId = (value: unknown): value is string => typeof value === "string" && value.length > 0 && value.length <= MAX_ID && /^[a-z0-9._-]+$/i.test(value);

const PROFESSION_IDS = professions.map((profession) => profession.id);

export function parseProfile(value: unknown): Parsed<AssessmentProfile> {
  if (!isPlainObject(value) || !hasExactKeys(value, ["profession", "aiExperience", "technicalExperience", "codingPreference"])) return fail("Invalid profile.");
  const { profession, aiExperience, technicalExperience, codingPreference } = value;
  if (!isOneOf<ProfessionId>(PROFESSION_IDS, profession)) return fail("Invalid profession.");
  if (!isOneOf(AI_EXPERIENCES, aiExperience)) return fail("Invalid AI experience.");
  if (!isOneOf(TECHNICAL_EXPERIENCES, technicalExperience)) return fail("Invalid technical experience.");
  if (!isOneOf(CODING_PREFERENCES, codingPreference)) return fail("Invalid coding preference.");
  return { ok: true, value: { profession, aiExperience, technicalExperience, codingPreference } };
}

export function parseIssueRequest(value: unknown): Parsed<{ trackId: string; profile: AssessmentProfile }> {
  if (!isPlainObject(value) || !hasExactKeys(value, ["trackId", "profile"])) return fail("Invalid request.");
  if (!isShortId(value.trackId)) return fail("Invalid track.");
  const profile = parseProfile(value.profile);
  if (!profile.ok) return profile;
  return { ok: true, value: { trackId: value.trackId, profile: profile.value } };
}

export function parseSubmission(value: unknown): Parsed<AssessmentSubmission> {
  if (!isPlainObject(value) || !hasExactKeys(value, ["trackId", "blueprintVersion", "bankVersion", "seed", "profile", "answers"])) return fail("Invalid submission.");
  const { trackId, blueprintVersion, bankVersion, seed, answers } = value;
  if (!isShortId(trackId) || !isShortId(blueprintVersion) || !isShortId(bankVersion)) return fail("Invalid submission.");
  if (!isValidSeed(seed)) return fail("Invalid submission.");
  const profile = parseProfile(value.profile);
  if (!profile.ok) return profile;
  if (!Array.isArray(answers) || answers.length === 0 || answers.length > MAX_ITEMS) return fail("Invalid answers.");
  const parsed: SubmittedAnswer[] = [];
  for (const answer of answers) {
    if (!isPlainObject(answer) || !hasExactKeys(answer, ["itemId", "optionId"]) || !isShortId(answer.itemId) || !isShortId(answer.optionId)) return fail("Invalid answers.");
    parsed.push({ itemId: answer.itemId, optionId: answer.optionId });
  }
  return { ok: true, value: { trackId, blueprintVersion, bankVersion, seed, profile: profile.value, answers: parsed } };
}

/** Checks the answers against the items the server re-derived for this submission. */
export function matchAnswers(issued: readonly AssessmentItem[], answers: readonly SubmittedAnswer[]): Parsed<Map<string, string>> {
  const byId = new Map(issued.map((item) => [item.id, item]));
  const chosen = new Map<string, string>();
  for (const answer of answers) {
    const item = byId.get(answer.itemId);
    if (!item) return fail("An answer doesn't match a question in this assessment.");
    if (chosen.has(answer.itemId)) return fail("A question was answered more than once.");
    if (!item.options.some((option) => option.id === answer.optionId)) return fail("An answer isn't one of the question's options.");
    chosen.set(answer.itemId, answer.optionId);
  }
  if (chosen.size !== issued.length) return fail("Every question needs exactly one answer.");
  return { ok: true, value: chosen };
}
