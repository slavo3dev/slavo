import { randomUUID } from "node:crypto";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { tracks } from "../../lib/learning/catalog/tracks";
import { getLesson } from "../../lib/learning/content/lessons";
import { findCheck, findRecallCheck } from "../../lib/learning/content/model";
import { asLearner, BASE, createAccount, CROSS_SITE, deleteAccounts, signIn, useSession, type Account } from "./helpers";

/**
 * Phase 02B.2 Part B, B1: the saved-progress API (`/api/v1/me/*`) on the real app against the
 * local stack, with two synthetic learners. Ownership, idempotency, concurrency, forged
 * completions and cross-account refusal. No real learner data.
 */
test.describe.configure({ mode: "serial" });

const PROFILE = { profession: "operations", aiExperience: "use_weekly", technicalExperience: "spreadsheets", codingPreference: "no_code" };
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "UTC", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const afz = tracks.find((track) => track.id === "ai-from-zero");
if (!afz) throw new Error("AI From Zero track missing");
const PLAN = { trackId: "ai-from-zero", roleLevel: "mid", objective: "use_ai_in_current_role", outcomes: [afz.outcomes[0]], durationMonths: 3, sessionMinutes: 45, studyDays: ["mon", "tue", "wed", "thu", "fri", "sat", "sun"], startDate: today, timeZone: "UTC", scope: "full" };

let ana: Account;
let ben: Account;
let anaToken = "";
let benToken = "";
let anaSession = "";

const auth = (token: string) => ({ Authorization: `Bearer ${token}`, "Slavo-Api-Version": "v1" });

async function handoff(request: APIRequestContext): Promise<string> {
  const issued = (await (await request.post("/api/assessments/issue", { data: { trackId: "ai-from-zero", profile: PROFILE } })).json()).data;
  const score = async (answers: { itemId: string; optionId: string }[]) =>
    (await (await request.post("/api/assessments/score", { data: { trackId: issued.trackId, blueprintVersion: issued.blueprintVersion, bankVersion: issued.bankVersion, seed: issued.seed, profile: PROFILE, answers } })).json()).data;
  // A beginner: every placement answer wrong, so no skill is credited and day one has practice and a mastery check.
  const first = await score(issued.items.map((item: { id: string }) => ({ itemId: item.id, optionId: "a" })));
  const matched = new Set((first.placement.items as { itemId: string; matched: boolean }[]).filter((item) => item.matched).map((item) => item.itemId));
  const wrong = issued.items.map((item: { id: string; options: { id: string }[] }) => ({ itemId: item.id, optionId: matched.has(item.id) ? (item.options.find((option) => option.id !== "a")?.id as string) : "a" }));
  return (await score(wrong)).handoff.token;
}

test.beforeAll(async () => {
  ana = await createAccount("ana.b1");
  ben = await createAccount("ben.b1");
  anaToken = (await signIn(ana)).session.access_token;
  benToken = (await signIn(ben)).session.access_token;
});

test.afterAll(async () => {
  await deleteAccounts();
});

test("requires a verified learner and a supported API version", async ({ request }) => {
  expect((await request.get(`${BASE}/api/v1/me/plan`)).status()).toBe(401);
  expect((await request.get(`${BASE}/api/v1/me/plan`, { headers: { Authorization: "Bearer not-a-token" } })).status()).toBe(401);
  expect((await request.get(`${BASE}/api/v1/me/plan`, { headers: { ...auth(anaToken), "Slavo-Api-Version": "v9" } })).status()).toBe(400);
  const none = await request.get(`${BASE}/api/v1/me/plan`, { headers: auth(anaToken) });
  expect(none.status()).toBe(404);
  expect(none.headers()["cache-control"]).toBe("no-store");
});

test("saves a plan from a signed placement, idempotently, and never from client scores", async ({ request }) => {
  const token = await handoff(request);
  const clientEventId = randomUUID();
  const body = { clientEventId, handoff: token, profile: PROFILE, plan: PLAN, learningGoal: "Use AI to draft weekly supplier updates safely" };
  const first = await request.post(`${BASE}/api/v1/me/plan`, { headers: auth(anaToken), data: body });
  expect(first.status()).toBe(201);
  const saved = (await first.json()).data;
  expect(saved).toMatchObject({ revision: 1, replayed: false });

  const replay = await request.post(`${BASE}/api/v1/me/plan`, { headers: auth(anaToken), data: body });
  expect(replay.status()).toBe(200);
  expect((await replay.json()).data).toMatchObject({ planId: saved.planId, revisionId: saved.revisionId, replayed: true });

  // A forged placement token, an extra "placement" field and a client user id are all refused.
  const [payload, signature] = token.split(".");
  const forged = `${payload.slice(0, -2)}xx.${signature}`;
  expect((await request.post(`${BASE}/api/v1/me/plan`, { headers: auth(anaToken), data: { ...body, clientEventId: randomUUID(), handoff: forged } })).status()).toBe(400);
  expect((await request.post(`${BASE}/api/v1/me/plan`, { headers: auth(anaToken), data: { ...body, clientEventId: randomUUID(), placement: { skills: {} } } })).status()).toBe(400);
  expect((await request.post(`${BASE}/api/v1/me/plan`, { headers: auth(anaToken), data: { ...body, clientEventId: randomUUID(), userId: ben.id } })).status()).toBe(400);

  const plan = (await (await request.get(`${BASE}/api/v1/me/plan`, { headers: auth(anaToken) })).json()).data;
  expect(plan).toMatchObject({ planId: saved.planId, revision: 1, status: "active" });
  expect(plan.versions.lessons).toBeTruthy();
  const profile = (await (await request.get(`${BASE}/api/v1/me/profile`, { headers: auth(anaToken) })).json()).data;
  expect(profile).toMatchObject({ professionId: "operations", sessionMinutes: 45, learningGoal: "Use AI to draft weekly supplier updates safely" });

  // Ben has nothing; Ana's plan is invisible to him.
  expect((await request.get(`${BASE}/api/v1/me/plan`, { headers: auth(benToken) })).status()).toBe(404);
  const { data: rows } = await asLearner(benToken).from("learning_plans").select("id");
  expect(rows).toEqual([]);
});

test("issues today's session once, even for concurrent requests", async ({ request }) => {
  const responses = await Promise.all(Array.from({ length: 5 }, () => request.get(`${BASE}/api/v1/me/today`, { headers: auth(anaToken) })));
  for (const response of responses) expect(response.status()).toBe(200);
  const bodies = await Promise.all(responses.map(async (response) => (await response.json()).data));
  const ids = new Set(bodies.map((body) => body.sessionId));
  expect(ids.size).toBe(1);
  anaSession = bodies[0].sessionId;
  expect(anaSession).toMatch(/^[0-9a-f-]{36}$/);
  expect(bodies[0].status).toBe("issued");
  // Public shapes only: knowledge checks carry no correct option, feedback or explanation.
  // (Flashcard answers are public by design: the learner flips the card to see them.)
  const blocks = (bodies[0].script.steps as { blocks: Record<string, unknown>[] }[]).flatMap((step) => step.blocks);
  const checks = blocks.filter((block) => block.type === "knowledge_check");
  expect(checks.length, JSON.stringify(bodies[0].script.steps.map((step: { title: string; blocks: { type: string }[] }) => [step.title, step.blocks.map((block) => block.type)]))).toBeGreaterThan(0);
  for (const check of checks) {
    expect(Object.keys(check).sort()).toEqual(["checkId", "id", "lessonId", "lessonVersion", "options", "question", "type"]);
    for (const option of check.options as Record<string, unknown>[]) expect(Object.keys(option).sort()).toEqual(["id", "text"]);
  }
  // Recall questions (Part B): public fields only, never the answer or explanation.
  const recallBlocks = blocks.filter((block) => block.type === "recall_check");
  expect(recallBlocks.length).toBeGreaterThan(0);
  for (const block of recallBlocks) {
    expect(Object.keys(block).sort()).toEqual(["checkId", "context", "fresh", "id", "lessonId", "lessonVersion", "options", "purpose", "question", "skillId", "type"]);
    for (const option of block.options as Record<string, unknown>[]) expect(Object.keys(option).sort()).toEqual(["id", "text"]);
  }
  // The first session has no previous-lesson recall: its recall questions are the lesson's own mastery check.
  expect(recallBlocks.every((block) => block.purpose === "mastery")).toBe(true);
  expect(bodies[0].script.steps[0].stage).not.toBe("recall");
  expect(JSON.stringify(bodies[0].script)).not.toMatch(/"(correct|explanation|feedback|answer_option_id|correctOptionId|answer)":/);
  const { count } = await asLearner(anaToken).from("scheduled_sessions").select("id", { count: "exact", head: true });
  expect(count).toBe(1);
});

test("refuses forged completion, cross-account access and client-sent results", async ({ request }) => {
  // Completion is decided by the database from recorded evidence, not by the client.
  const early = await request.post(`${BASE}/api/v1/me/sessions/${anaSession}/complete`, { headers: auth(anaToken), data: { clientEventId: randomUUID() } });
  expect((await early.json()).data.status).toBe("incomplete");
  expect((await request.post(`${BASE}/api/v1/me/sessions/${anaSession}/complete`, { headers: auth(anaToken), data: { clientEventId: randomUUID(), done: true } })).status()).toBe(400);

  // Ben can't touch Ana's session through the API: every route answers "not found".
  expect((await request.post(`${BASE}/api/v1/me/sessions/${anaSession}/complete`, { headers: auth(benToken), data: { clientEventId: randomUUID() } })).status()).toBe(404);
  expect((await request.put(`${BASE}/api/v1/me/sessions/${anaSession}/reflection`, { headers: auth(benToken), data: { clientEventId: randomUUID(), text: "Not my session, should be refused." } })).status()).toBe(404);
  expect((await request.post(`${BASE}/api/v1/me/sessions/${anaSession}/checks`, { headers: auth(benToken), data: { lessonId: "ai-zero-day-1", lessonVersion: "2026-12-27.1", checkId: "x", optionId: "a" } })).status()).toBe(404);

  // Nor directly through the database API: no writes to verified tables, no reads of hers.
  const ben_ = asLearner(benToken);
  expect((await ben_.from("scheduled_sessions").select("id").eq("id", anaSession)).data).toEqual([]);
  const ana_ = asLearner(anaToken);
  expect((await ana_.from("completion_events").insert({ session_id: anaSession, client_event_id: randomUUID(), requirements_digest: "x" })).error).not.toBeNull();
  expect((await ana_.from("knowledge_check_results").insert({ session_id: anaSession, lesson_id: "l", lesson_version: "v", check_id: "c", option_id: "a", attempt: 1, correct: true, revealed: true })).error).not.toBeNull();
  expect((await ana_.from("scheduled_sessions").update({ status: "completed" }).eq("id", anaSession).select("id")).data ?? []).toEqual([]);
  expect((await ben_.from("exercise_evidence").insert({ session_id: anaSession, block_id: "x", kind: "exercise", items_done: 1 })).error).not.toBeNull();
});

test("records verified activity and completes only when every requirement has evidence", async ({ request }) => {
  const day = (await (await request.get(`${BASE}/api/v1/me/today`, { headers: auth(anaToken) })).json()).data;
  const blocks = day.script.steps.filter((step: { optional?: boolean }) => !step.optional).flatMap((step: { blocks: unknown[] }) => step.blocks) as Record<string, unknown>[];
  expect(blocks.length).toBeGreaterThan(0);
  const seen = { checks: 0, evidence: 0, reflection: 0, recall: 0, explanation: 0 };
  for (const block of blocks) {
    const id = block.id as string;
    if (block.type === "knowledge_check") {
      const lesson = getLesson(block.lessonId as string);
      const check = lesson && findCheck(lesson, block.checkId as string);
      if (!check) throw new Error("check missing");
      const wrong = check.options.find((option) => option.id !== check.answer)?.id as string;
      const graded = await request.post(`${BASE}/api/v1/me/sessions/${anaSession}/checks`, { headers: auth(anaToken), data: { lessonId: block.lessonId, lessonVersion: block.lessonVersion, checkId: block.checkId, optionId: wrong } });
      expect(graded.status()).toBe(200);
      const first = (await graded.json()).data;
      expect(first).toMatchObject({ correct: false, attempt: 1, revealed: false });
      expect(first.correctOptionId).toBeUndefined();
      // A client can't claim "correct"; extra fields are refused.
      expect((await request.post(`${BASE}/api/v1/me/sessions/${anaSession}/checks`, { headers: auth(anaToken), data: { lessonId: block.lessonId, lessonVersion: block.lessonVersion, checkId: block.checkId, optionId: wrong, correct: true } })).status()).toBe(400);
      const right = (await (await request.post(`${BASE}/api/v1/me/sessions/${anaSession}/checks`, { headers: auth(anaToken), data: { lessonId: block.lessonId, lessonVersion: block.lessonVersion, checkId: block.checkId, optionId: check.answer } })).json()).data;
      expect(right).toMatchObject({ correct: true, attempt: 2, revealed: true, correctOptionId: check.answer });
      seen.checks += 1;
    } else if (block.type === "exercise" || block.type === "checklist" || block.type === "flashcards") {
      const count = block.type === "exercise" ? (block.criteria as unknown[]).length : block.type === "checklist" ? (block.items as unknown[]).length : (block.cards as unknown[]).length;
      expect((await request.put(`${BASE}/api/v1/me/sessions/${anaSession}/evidence/${id}`, { headers: auth(anaToken), data: { clientEventId: randomUUID(), kind: block.type, itemsDone: count + 1 } })).status()).toBe(400);
      const put = { clientEventId: randomUUID(), kind: block.type, itemsDone: count };
      expect((await request.put(`${BASE}/api/v1/me/sessions/${anaSession}/evidence/${id}`, { headers: auth(anaToken), data: put })).status()).toBe(200);
      // Saving again is harmless.
      expect((await request.put(`${BASE}/api/v1/me/sessions/${anaSession}/evidence/${id}`, { headers: auth(anaToken), data: put })).status()).toBe(200);
      seen.evidence += 1;
    } else if (block.type === "project" || block.type === "self_recall") {
      expect((await request.put(`${BASE}/api/v1/me/sessions/${anaSession}/evidence/${id}`, { headers: auth(anaToken), data: { clientEventId: randomUUID(), kind: block.type, itemsDone: 0, note: "Worked through the brief with my own invented example data." } })).status()).toBe(200);
    } else if (block.type === "recall_check") {
      const lesson = getLesson(block.lessonId as string);
      const check = lesson && findRecallCheck(lesson, block.checkId as string);
      if (!check) throw new Error("recall check missing");
      // A client can't send a check id, skill or "correct": exact keys only.
      expect((await request.post(`${BASE}/api/v1/me/sessions/${anaSession}/recall`, { headers: auth(anaToken), data: { blockId: id, optionId: check.answer, correct: true } })).status()).toBe(400);
      // Two right, one wrong: still 2 of 3, so the lesson is demonstrated once explained.
      const option = seen.recall === 0 ? (check.options.find((entry) => entry.id !== check.answer)?.id as string) : check.answer;
      const graded = (await (await request.post(`${BASE}/api/v1/me/sessions/${anaSession}/recall`, { headers: auth(anaToken), data: { blockId: id, optionId: option } })).json()).data;
      expect(graded).toMatchObject({ correct: option === check.answer, counts: true, correctOptionId: check.answer, replayed: false });
      expect(graded.explanation.length).toBeGreaterThan(0);
      // One attempt only: answering again returns the recorded result.
      const again = (await (await request.post(`${BASE}/api/v1/me/sessions/${anaSession}/recall`, { headers: auth(anaToken), data: { blockId: id, optionId: check.answer } })).json()).data;
      expect(again).toMatchObject({ correct: option === check.answer, replayed: true });
      // Ben can't answer Ana's questions.
      expect((await request.post(`${BASE}/api/v1/me/sessions/${anaSession}/recall`, { headers: auth(benToken), data: { blockId: id, optionId: check.answer } })).status()).toBe(404);
      // Nor can Ana reach a question that wasn't issued to her (a locked or later lesson): no grading, no answer.
      const notIssued = await request.post(`${BASE}/api/v1/me/sessions/${anaSession}/recall`, { headers: auth(anaToken), data: { blockId: "mastery:ai.human-oversight:1", optionId: "a" } });
      expect(notIssued.status()).toBe(400);
      expect(JSON.stringify(await notIssued.json())).not.toMatch(/correct|explanation/i);
      seen.recall += 1;
    } else if (block.type === "explanation") {
      const url = `${BASE}/api/v1/me/sessions/${anaSession}/explanation/${id}`;
      expect((await request.put(`${BASE}/api/v1/me/sessions/${anaSession}/explanation/explain-not-issued`, { headers: auth(anaToken), data: { clientEventId: randomUUID(), answers: { what: "A block this session never issued." } } })).status()).toBe(400);
      expect((await request.put(url, { headers: auth(anaToken), data: { clientEventId: randomUUID(), answers: { what: "x", extra: "no" } } })).status()).toBe(400);
      expect((await request.put(url, { headers: auth(benToken), data: { clientEventId: randomUUID(), answers: { what: "Not my session at all." } } })).status()).toBe(404);
      const answers = { what: "I summarised my own non-sensitive notes.", how: "I compared each bullet with the notes.", problem: "Faster weekly supplier updates.", learned: "A fluent draft still needs my check." };
      expect((await request.put(url, { headers: auth(anaToken), data: { clientEventId: randomUUID(), answers } })).status()).toBe(200);
      seen.explanation += 1;
    } else if (block.type === "reflection") {
      expect((await request.put(`${BASE}/api/v1/me/sessions/${anaSession}/reflection`, { headers: auth(anaToken), data: { clientEventId: randomUUID(), text: "x" } })).status()).toBe(400);
      expect((await request.put(`${BASE}/api/v1/me/sessions/${anaSession}/reflection`, { headers: auth(anaToken), data: { clientEventId: randomUUID(), text: "I will check every AI draft against my own notes before I send it to a supplier." } })).status()).toBe(200);
      seen.reflection += 1;
    }
  }
  // The first 45-minute day holds checks, practice evidence and a reflection: all were exercised.
  expect(seen.checks).toBeGreaterThan(0);
  expect(seen.evidence).toBeGreaterThan(0);
  expect(seen.reflection).toBe(1);
  expect(seen.recall).toBeGreaterThanOrEqual(3);
  expect(seen.explanation).toBeGreaterThan(0);

  const resumed = (await (await request.get(`${BASE}/api/v1/me/today`, { headers: auth(anaToken) })).json()).data;
  expect(resumed.sessionId).toBe(anaSession);
  expect(Object.keys(resumed.progress.items).length + Object.keys(resumed.progress.checks).length + resumed.progress.written.length).toBeGreaterThan(0);

  const clientEventId = randomUUID();
  const done = (await (await request.post(`${BASE}/api/v1/me/sessions/${anaSession}/complete`, { headers: auth(anaToken), data: { clientEventId } })).json()).data;
  expect(done).toMatchObject({ status: "completed", replayed: false });
  expect(done.demonstrated.length).toBeGreaterThan(0);
  const again = (await (await request.post(`${BASE}/api/v1/me/sessions/${anaSession}/complete`, { headers: auth(anaToken), data: { clientEventId } })).json()).data;
  expect(again).toEqual({ status: "completed", replayed: true });
  // A closed session takes no more evidence.
  expect((await request.put(`${BASE}/api/v1/me/sessions/${anaSession}/reflection`, { headers: auth(anaToken), data: { clientEventId: randomUUID(), text: "Trying to change a completed session's reflection." } })).status()).toBe(409);

  const progress = (await (await request.get(`${BASE}/api/v1/me/progress`, { headers: auth(anaToken) })).json()).data;
  expect(progress.completion.sessionsCompleted).toBe(1);
  expect((await (await request.get(`${BASE}/api/v1/me/today`, { headers: auth(anaToken) })).json()).data.status).toBe("completed");
  // The four signals stay separate: completion, recall, mastery and reviews.
  expect(progress.mastery.demonstrated).toBe(done.demonstrated.length);
  expect(progress.recall.answered).toBeGreaterThanOrEqual(3);
  expect(progress.reviews.nextDue).not.toBeNull();

  const skills = (await (await request.get(`${BASE}/api/v1/me/skills`, { headers: auth(anaToken) })).json()).data.skills as { skillId: string; state: string; lockedBy: unknown[] }[];
  expect(skills.filter((skill) => skill.state === "demonstrated").map((skill) => skill.skillId).sort()).toEqual([...done.demonstrated].sort());
  const journal = (await (await request.get(`${BASE}/api/v1/me/journal`, { headers: auth(anaToken) })).json()).data;
  expect(journal.entries.length).toBe(seen.explanation);
  expect(journal.entries[0].explanation.learned).toBe("A fluent draft still needs my check.");
  // Ben has no plan, so no skills; his journal is empty; he never sees Ana's.
  expect((await request.get(`${BASE}/api/v1/me/skills`, { headers: auth(benToken) })).status()).toBe(404);
  expect((await (await request.get(`${BASE}/api/v1/me/journal`, { headers: auth(benToken) })).json()).data).toEqual({ entries: [], reflections: [] });
  // A missed past day is never issued late.
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const past = (await (await request.get(`${BASE}/api/v1/me/today?date=${yesterday}`, { headers: auth(anaToken) })).json()).data;
  expect(past.sessionId).toBeNull();
});

test("serves the saved plan's PDF and the learner's goal, and refuses cross-site cookie writes", async ({ request, browser }) => {
  const pdf = await request.get(`${BASE}/api/v1/me/roadmap`, { headers: auth(anaToken) });
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");

  expect((await request.put(`${BASE}/api/v1/me/profile`, { headers: auth(anaToken), data: { clientEventId: randomUUID(), learningGoal: "bad\u0007goal" } })).status()).toBe(400);
  expect((await request.put(`${BASE}/api/v1/me/profile`, { headers: auth(anaToken), data: { clientEventId: randomUUID(), learningGoal: "Draft supplier updates with AI, checked by me" } })).status()).toBe(200);

  const context = await browser.newContext({ baseURL: BASE });
  await useSession(context, (await signIn(ana)).session);
  const crossSite = await context.request.put("/api/v1/me/profile", { headers: CROSS_SITE, data: { clientEventId: randomUUID(), learningGoal: "Changed by another site" } });
  expect(crossSite.status()).toBe(403);
  expect((await context.request.get("/api/v1/me/plan")).status()).toBe(200);
  await context.close();
});
