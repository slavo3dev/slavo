/**
 * Strict parsers for the `/api/v1/me/*` request bodies (Phase 02B.2 Part B). Exact keys only,
 * bounded strings, no client-supplied identity, score, "done" flag or duration. Pure.
 */
import type { AssessmentProfile } from "../assessment/types";
import { parsePlanRequest, type PlanRequest } from "../curriculum/validate";
import { parseIsoDate } from "../onboarding/schedule";
import type { EvidenceRequest } from "../api/contracts";

type Parsed<T> = { ok: true; value: T } | { ok: false; message: string };
const fail = (message: string): { ok: false; message: string } => ({ ok: false, message });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const isUuid = (value: unknown): value is string => typeof value === "string" && UUID.test(value);

const ID = /^[a-z0-9][a-z0-9-]{0,159}$/;
export const isBlockId = (value: unknown): value is string => typeof value === "string" && ID.test(value);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype;
}
function keysWithin(value: Record<string, unknown>, required: readonly string[], optional: readonly string[] = []): boolean {
  const own = Object.keys(value);
  return required.every((key) => own.includes(key)) && own.every((key) => required.includes(key) || optional.includes(key));
}

/** Control characters other than tab and newlines are refused in learner text. */
function hasControl(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if ((code < 0x20 && code !== 0x09 && code !== 0x0a && code !== 0x0d) || code === 0x7f) return true;
  }
  return false;
}
export function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== "string" || hasControl(value)) return null;
  const text = value.replace(/\r\n/g, "\n").trim();
  return text.length <= max ? text : null;
}

export const MAX_GOAL_LENGTH = 200;

/** `learningGoal`: null clears it; otherwise 1–200 characters of plain text. */
export function parseGoal(value: unknown): Parsed<string | null> {
  if (value === null) return { ok: true, value: null };
  const text = cleanText(value, MAX_GOAL_LENGTH);
  if (text === null || text.length === 0) return fail(`Write your goal in 1–${MAX_GOAL_LENGTH} characters.`);
  return { ok: true, value: text };
}

export interface SavePlanRequest extends PlanRequest {
  clientEventId: string;
  learningGoal: string | null;
}

/** POST /api/v1/me/plan: the signed placement handoff, the profile it was taken with, plan settings. */
export function parseSavePlan(value: unknown, now: Date = new Date()): Parsed<SavePlanRequest> {
  if (!isPlainObject(value) || !keysWithin(value, ["clientEventId", "handoff", "profile", "plan"], ["learningGoal"])) return fail("Invalid request.");
  if (!isUuid(value.clientEventId)) return fail("Invalid clientEventId.");
  const goal = parseGoal(value.learningGoal ?? null);
  if (!goal.ok) return goal;
  const plan = parsePlanRequest({ handoff: value.handoff, profile: value.profile, plan: value.plan }, now);
  if (!plan.ok) return plan;
  return { ok: true, value: { ...plan.value, clientEventId: value.clientEventId, learningGoal: goal.value } };
}

/** PUT /api/v1/me/profile: only the goal is edited here; schedule changes go through a new plan. */
export function parseProfileUpdate(value: unknown): Parsed<{ clientEventId: string; learningGoal: string | null }> {
  if (!isPlainObject(value) || !keysWithin(value, ["clientEventId", "learningGoal"])) return fail("Invalid request.");
  if (!isUuid(value.clientEventId)) return fail("Invalid clientEventId.");
  const goal = parseGoal(value.learningGoal);
  if (!goal.ok) return goal;
  return { ok: true, value: { clientEventId: value.clientEventId, learningGoal: goal.value } };
}

/** `?date=` on GET /api/v1/me/today: a calendar date, or absent for today in the plan's zone. */
export function parseDateParam(value: string | null): Parsed<string | null> {
  if (value === null || value === "") return { ok: true, value: null };
  return parseIsoDate(value) ? { ok: true, value } : fail("Enter a valid date.");
}

export interface CheckBody {
  lessonId: string;
  lessonVersion: string;
  checkId: string;
  optionId: string;
}

/** POST …/checks: no clientEventId (each answer is a new attempt), no "correct" from the client. */
export function parseCheck(value: unknown): Parsed<CheckBody> {
  if (!isPlainObject(value) || !keysWithin(value, ["lessonId", "lessonVersion", "checkId", "optionId"])) return fail("Invalid request.");
  const { lessonId, lessonVersion, checkId, optionId } = value;
  if (!isBlockId(lessonId) || !isBlockId(checkId)) return fail("Invalid check.");
  if (typeof lessonVersion !== "string" || !/^\d{4}-\d{2}-\d{2}\.\d+$/.test(lessonVersion)) return fail("Invalid lesson version.");
  if (typeof optionId !== "string" || !/^[a-z0-9-]{1,40}$/.test(optionId)) return fail("Invalid option.");
  return { ok: true, value: { lessonId, lessonVersion, checkId, optionId } };
}

export const MAX_NOTE_LENGTH = 4000;
const EVIDENCE_KINDS: readonly EvidenceRequest["kind"][] = ["exercise", "checklist", "flashcards", "project", "self_recall"];

/** PUT …/evidence/:blockId. `itemsDone` is self-assessed and bounded by the issued requirement. */
export function parseEvidence(value: unknown): Parsed<EvidenceRequest> {
  if (!isPlainObject(value) || !keysWithin(value, ["clientEventId", "kind", "itemsDone"], ["note"])) return fail("Invalid request.");
  if (!isUuid(value.clientEventId)) return fail("Invalid clientEventId.");
  if (!EVIDENCE_KINDS.includes(value.kind as EvidenceRequest["kind"])) return fail("Invalid evidence kind.");
  if (typeof value.itemsDone !== "number" || !Number.isInteger(value.itemsDone) || value.itemsDone < 0 || value.itemsDone > 50) return fail("Invalid item count.");
  let note: string | undefined;
  if (value.note !== undefined) {
    const text = cleanText(value.note, MAX_NOTE_LENGTH);
    if (text === null) return fail(`Notes can be up to ${MAX_NOTE_LENGTH} characters.`);
    note = text;
  }
  return { ok: true, value: { clientEventId: value.clientEventId, kind: value.kind as EvidenceRequest["kind"], itemsDone: value.itemsDone, ...(note !== undefined ? { note } : {}) } };
}

export const MAX_REFLECTION_LENGTH = 1000;

/** PUT …/reflection: 1–1,000 characters; the session's own minimum is checked by the route. */
export function parseReflection(value: unknown): Parsed<{ clientEventId: string; text: string }> {
  if (!isPlainObject(value) || !keysWithin(value, ["clientEventId", "text"])) return fail("Invalid request.");
  if (!isUuid(value.clientEventId)) return fail("Invalid clientEventId.");
  const text = cleanText(value.text, MAX_REFLECTION_LENGTH);
  if (text === null || !text.length) return fail(`Write up to ${MAX_REFLECTION_LENGTH} characters.`);
  return { ok: true, value: { clientEventId: value.clientEventId, text } };
}

/** POST …/complete: a clientEventId and nothing else. No done flag, score or duration. */
export function parseComplete(value: unknown): Parsed<{ clientEventId: string }> {
  if (!isPlainObject(value) || !keysWithin(value, ["clientEventId"])) return fail("Invalid request.");
  if (!isUuid(value.clientEventId)) return fail("Invalid clientEventId.");
  return { ok: true, value: { clientEventId: value.clientEventId } };
}

export type { AssessmentProfile };

/** POST …/recall: the block and the chosen option. No "correct" flag, no check id or skill from the client. */
export function parseRecall(value: unknown): Parsed<{ blockId: string; optionId: string }> {
  if (!isPlainObject(value) || !keysWithin(value, ["blockId", "optionId"])) return fail("Invalid request.");
  if (!isBlockId(value.blockId)) return fail("Invalid question.");
  if (typeof value.optionId !== "string" || !/^[a-z0-9-]{1,40}$/.test(value.optionId)) return fail("Invalid option.");
  return { ok: true, value: { blockId: value.blockId, optionId: value.optionId } };
}

export const EXPLAIN_PROMPT_IDS = ["what", "how", "problem", "learned"] as const;
export const MAX_EXPLANATION_LENGTH = 1000;

/** PUT …/explanation/:blockId: up to four answers (partial saves allowed), each up to 1,000 characters. */
export function parseExplanation(value: unknown): Parsed<{ clientEventId: string; answers: Partial<Record<(typeof EXPLAIN_PROMPT_IDS)[number], string>> }> {
  if (!isPlainObject(value) || !keysWithin(value, ["clientEventId", "answers"])) return fail("Invalid request.");
  if (!isUuid(value.clientEventId)) return fail("Invalid clientEventId.");
  const answers = value.answers;
  if (!isPlainObject(answers) || !keysWithin(answers, [], EXPLAIN_PROMPT_IDS) || !Object.keys(answers).length) return fail("Invalid answers.");
  const out: Partial<Record<(typeof EXPLAIN_PROMPT_IDS)[number], string>> = {};
  for (const id of EXPLAIN_PROMPT_IDS) {
    if (answers[id] === undefined) continue;
    const text = cleanText(answers[id], MAX_EXPLANATION_LENGTH);
    if (text === null) return fail(`Each answer can be up to ${MAX_EXPLANATION_LENGTH} characters.`);
    out[id] = text;
  }
  return { ok: true, value: { clientEventId: value.clientEventId, answers: out } };
}

export const MAX_MENTOR_NOTE_LENGTH = 1000;
export const MAX_MENTOR_FEEDBACK_LENGTH = 2000;

/** POST /api/v1/me/skills/:skillId/mentor-review: an optional note for the mentor. */
export function parseMentorRequest(value: unknown): Parsed<{ clientEventId: string; note?: string }> {
  if (!isPlainObject(value) || !keysWithin(value, ["clientEventId"], ["note"])) return fail("Invalid request.");
  if (!isUuid(value.clientEventId)) return fail("Invalid clientEventId.");
  if (value.note === undefined) return { ok: true, value: { clientEventId: value.clientEventId } };
  const note = cleanText(value.note, MAX_MENTOR_NOTE_LENGTH);
  if (note === null) return fail(`Your note can be up to ${MAX_MENTOR_NOTE_LENGTH} characters.`);
  return { ok: true, value: { clientEventId: value.clientEventId, ...(note ? { note } : {}) } };
}

/** POST /api/v1/mentor/reviews/:requestId: a decision and feedback for the learner (required). */
export function parseMentorDecision(value: unknown): Parsed<{ decision: "demonstrated" | "not_yet"; feedback: string }> {
  if (!isPlainObject(value) || !keysWithin(value, ["decision", "feedback"])) return fail("Invalid request.");
  if (value.decision !== "demonstrated" && value.decision !== "not_yet") return fail("Choose a decision.");
  const feedback = cleanText(value.feedback, MAX_MENTOR_FEEDBACK_LENGTH);
  if (!feedback) return fail(`Write feedback for the learner (up to ${MAX_MENTOR_FEEDBACK_LENGTH} characters).`);
  return { ok: true, value: { decision: value.decision, feedback } };
}

/** A mentor review request id: a positive integer in the path. */
export const parseRequestId = (value: string): number | null => (/^[1-9][0-9]{0,15}$/.test(value) ? Number(value) : null);

/** A skill id in the path (catalog ids such as "ai.verify-claims"). */
export const isSkillId = (value: unknown): value is string => typeof value === "string" && /^[a-z0-9][a-z0-9.-]{0,159}$/.test(value);
