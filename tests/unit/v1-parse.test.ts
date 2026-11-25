/**
 * Strict request parsing and the persistence flag for /api/v1/me/* (Phase 02B.2 Part B, B1).
 * Exact keys only; no identity, score, "done" flag or duration is accepted from a client.
 */
import { describe, expect, it } from "vitest";
import {
  cleanText,
  isBlockId,
  isUuid,
  parseCheck,
  parseComplete,
  parseDateParam,
  parseEvidence,
  parseGoal,
  parseProfileUpdate,
  parseReflection,
  parseSavePlan,
} from "../../lib/learning/persistence/parse";
import { dbErrorResponse, persistenceEnabled } from "../../lib/learning/persistence/v1.server";

const ID = "6f1c2b9e-4a7d-4c3e-9b1a-2d5e8f0a1b2c";

describe("v1 request parsing", () => {
  it("accepts only RFC 4122 uuids and slug-like block ids", () => {
    expect(isUuid(ID)).toBe(true);
    expect(isUuid("not-a-uuid")).toBe(false);
    expect(isUuid(42)).toBe(false);
    expect(isBlockId("recall-staff-spreadsheet")).toBe(true);
    expect(isBlockId("Recall_1")).toBe(false);
    expect(isBlockId("-x")).toBe(false);
  });

  it("refuses control characters but keeps tabs and newlines", () => {
    expect(cleanText("line one\r\nline\ttwo ", 100)).toBe("line one\nline\ttwo");
    expect(cleanText("bad\u0000byte", 100)).toBeNull();
    expect(cleanText("bell\u0007", 100)).toBeNull();
    expect(cleanText("del\u007f", 100)).toBeNull();
    expect(cleanText("x".repeat(101), 100)).toBeNull();
    expect(cleanText(5, 100)).toBeNull();
  });

  it("bounds the personal learning goal to 200 characters and lets null clear it", () => {
    expect(parseGoal(null)).toEqual({ ok: true, value: null });
    expect(parseGoal("Use AI safely in my HR team")).toEqual({ ok: true, value: "Use AI safely in my HR team" });
    expect(parseGoal("x".repeat(201)).ok).toBe(false);
    expect(parseGoal("   ").ok).toBe(false);
    expect(parseProfileUpdate({ clientEventId: ID, learningGoal: "Goal" }).ok).toBe(true);
    expect(parseProfileUpdate({ clientEventId: ID, learningGoal: "Goal", userId: ID }).ok).toBe(false);
    expect(parseProfileUpdate({ learningGoal: "Goal" }).ok).toBe(false);
  });

  it("rejects extra keys and a missing clientEventId on plan saves before reading the handoff", () => {
    expect(parseSavePlan({ clientEventId: ID, handoff: "x", profile: {}, plan: {}, userId: ID }).ok).toBe(false);
    expect(parseSavePlan({ clientEventId: "nope", handoff: "x", profile: {}, plan: {} }).ok).toBe(false);
    expect(parseSavePlan({ clientEventId: ID, handoff: "x", profile: {}, plan: {}, learningGoal: "x".repeat(201) }).ok).toBe(false);
    expect(parseSavePlan([]).ok).toBe(false);
  });

  it("parses ?date= as an optional calendar date", () => {
    expect(parseDateParam(null)).toEqual({ ok: true, value: null });
    expect(parseDateParam("")).toEqual({ ok: true, value: null });
    expect(parseDateParam("2027-01-04")).toEqual({ ok: true, value: "2027-01-04" });
    expect(parseDateParam("2027-02-30").ok).toBe(false);
    expect(parseDateParam("tomorrow").ok).toBe(false);
  });

  it("never accepts a client 'correct' flag on knowledge checks", () => {
    const body = { lessonId: "ai-zero-day-1", lessonVersion: "2026-12-27.1", checkId: "recall-x", optionId: "b" };
    expect(parseCheck(body).ok).toBe(true);
    expect(parseCheck({ ...body, correct: true }).ok).toBe(false);
    expect(parseCheck({ ...body, lessonVersion: "latest" }).ok).toBe(false);
    expect(parseCheck({ ...body, optionId: "B; drop" }).ok).toBe(false);
  });

  it("bounds evidence: known kinds, 0–50 items, notes up to 4,000 characters, no done flag", () => {
    const body = { clientEventId: ID, kind: "exercise", itemsDone: 3 };
    expect(parseEvidence(body)).toEqual({ ok: true, value: body });
    expect(parseEvidence({ ...body, note: "  I drafted the prompt.  " })).toEqual({ ok: true, value: { ...body, note: "I drafted the prompt." } });
    expect(parseEvidence({ ...body, itemsDone: 51 }).ok).toBe(false);
    expect(parseEvidence({ ...body, itemsDone: 1.5 }).ok).toBe(false);
    expect(parseEvidence({ ...body, itemsDone: -1 }).ok).toBe(false);
    expect(parseEvidence({ ...body, kind: "attachment" }).ok).toBe(false);
    expect(parseEvidence({ ...body, done: true }).ok).toBe(false);
    expect(parseEvidence({ ...body, note: "x".repeat(4001) }).ok).toBe(false);
  });

  it("bounds reflections and accepts nothing but a clientEventId on completion", () => {
    expect(parseReflection({ clientEventId: ID, text: "I will check sources first." }).ok).toBe(true);
    expect(parseReflection({ clientEventId: ID, text: "" }).ok).toBe(false);
    expect(parseReflection({ clientEventId: ID, text: "x".repeat(1001) }).ok).toBe(false);
    expect(parseComplete({ clientEventId: ID })).toEqual({ ok: true, value: { clientEventId: ID } });
    expect(parseComplete({ clientEventId: ID, done: true }).ok).toBe(false);
    expect(parseComplete({ clientEventId: ID, minutes: 24 }).ok).toBe(false);
    expect(parseComplete({ clientEventId: ID, score: 3 }).ok).toBe(false);
  });
});

describe("v1 persistence flag and database errors", () => {
  it("is off unless LEARNING_PERSISTENCE_ENABLED is exactly 'true'", () => {
    expect(persistenceEnabled(undefined)).toBe(false);
    expect(persistenceEnabled("")).toBe(false);
    expect(persistenceEnabled("1")).toBe(false);
    expect(persistenceEnabled("TRUE")).toBe(false);
    expect(persistenceEnabled("true")).toBe(true);
  });

  it("maps another learner's resource to the same 404 as a missing one", async () => {
    const forbidden = dbErrorResponse({ code: "42501", message: "permission denied" });
    const missing = dbErrorResponse({ code: "P0002", message: "not found" });
    expect(forbidden.status).toBe(404);
    expect(await forbidden.json()).toEqual(await missing.json());
    expect(dbErrorResponse({ code: "55000" }).status).toBe(409);
    expect(dbErrorResponse({ code: "22023", message: "lesson changed" }).status).toBe(409);
    expect(dbErrorResponse({ code: "XX000", message: "secret detail" }).status).toBe(500);
    expect(JSON.stringify(await dbErrorResponse({ code: "XX000", message: "secret detail" }).json())).not.toContain("secret detail");
    expect(forbidden.headers.get("cache-control")).toBe("no-store");
  });
});

describe("B6 mentor review requests and decisions", () => {
  const id = "3b1c9a3e-1f2d-4c5b-9a8e-7d6f5e4c3b2a";
  it("accepts a clientEventId and an optional bounded note, nothing else", async () => {
    const { parseMentorRequest } = await import("../../lib/learning/persistence/parse");
    expect(parseMentorRequest({ clientEventId: id })).toEqual({ ok: true, value: { clientEventId: id } });
    expect(parseMentorRequest({ clientEventId: id, note: "  I explained it twice.  " })).toEqual({ ok: true, value: { clientEventId: id, note: "I explained it twice." } });
    expect(parseMentorRequest({ clientEventId: id, note: "x".repeat(1001) }).ok).toBe(false);
    expect(parseMentorRequest({ clientEventId: id, note: "bad\u0007" }).ok).toBe(false);
    expect(parseMentorRequest({ clientEventId: id, skillId: "ai.limits" }).ok).toBe(false);
    expect(parseMentorRequest({ clientEventId: id, userId: id }).ok).toBe(false);
  });
  it("needs a decision and non-empty feedback; no learner or mentor id from the client", async () => {
    const { parseMentorDecision, parseRequestId, isSkillId } = await import("../../lib/learning/persistence/parse");
    expect(parseMentorDecision({ decision: "demonstrated", feedback: "Clear explanation of how you checked each claim." }).ok).toBe(true);
    expect(parseMentorDecision({ decision: "not_yet", feedback: "   " }).ok).toBe(false);
    expect(parseMentorDecision({ decision: "pass", feedback: "ok" }).ok).toBe(false);
    expect(parseMentorDecision({ decision: "not_yet", feedback: "ok", mentorId: id }).ok).toBe(false);
    expect(parseRequestId("12")).toBe(12);
    expect(parseRequestId("0")).toBeNull();
    expect(parseRequestId("1; drop")).toBeNull();
    expect(isSkillId("ai.verify-claims")).toBe(true);
    expect(isSkillId("../x")).toBe(false);
  });
});
