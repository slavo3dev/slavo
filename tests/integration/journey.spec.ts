import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { tracks } from "../../lib/learning/catalog/tracks";
import { BASE, createAccount, deleteAccounts, signIn, useSession, type Account } from "./helpers";
import { auth, complete, getData, localToday, makeMentor, playSession, requiredBlocks, savePlan, shiftDays, today } from "./learning-helpers";

/**
 * Phase 02B.2 B6: the QA beta journeys on the real app and the LOCAL stack, with synthetic
 * accounts only (example.test, deleted afterwards). Onboarding in the browser, saving the plan,
 * daily sessions, recall the next day, resuming a part-done session, a missed fortnight with
 * the adaptive schedule, time zones, retries and concurrent requests, and a recall pool that runs
 * out ending in a mentor review. "Days later" is simulated by moving one learner's saved history
 * back in time on the local database (shiftDays), never by touching the clock or real data.
 * Scenario ids (QA-n) match docs/slavo-3.0/22-qa-beta-handoff.md.
 */
test.describe.configure({ mode: "serial" });
const SHOTS = "test-results/phase-02b2-b6";
const afz = tracks.find((track) => track.id === "ai-from-zero");
if (!afz) throw new Error("AI From Zero track missing");
const continueButton = (page: Page) => page.getByRole("button", { name: "Continue", exact: true });

let cleo: Account;
let cleoToken = "";
let dana: Account;
let danaToken = "";
let mentor: Account;
let mentorToken = "";
let outsider: Account;
let outsiderToken = "";
const sessions: string[] = [];

async function noOverflow(page: Page) {
  await expect(page.locator("h1")).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

test.beforeAll(async () => {
  cleo = await createAccount("qa-cleo");
  dana = await createAccount("qa-dana");
  mentor = await createAccount("qa-mentor");
  outsider = await createAccount("qa-outsider");
  cleoToken = (await signIn(cleo)).session.access_token;
  danaToken = (await signIn(dana)).session.access_token;
  mentorToken = (await signIn(mentor)).session.access_token;
  outsiderToken = (await signIn(outsider)).session.access_token;
});

test.afterAll(async () => {
  await deleteAccounts();
});

test("QA-1 a new learner onboards in the browser, saves the plan and opens day one (390px)", async ({ browser, request }) => {
  const context = await browser.newContext({ baseURL: BASE, viewport: { width: 390, height: 844 }, timezoneId: "UTC" });
  await useSession(context, (await signIn(cleo)).session);
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto("/start?track=ai-from-zero");
  await continueButton(page).click();
  await page.getByLabel("Which profession is closest to yours?").selectOption("operations");
  await page.getByRole("radio", { name: /^Entry level/ }).check();
  await continueButton(page).click();
  await page.getByRole("radio", { name: /^Personal interest/ }).check();
  await page.getByRole("checkbox").first().check();
  await continueButton(page).click();
  await page.getByRole("radio", { name: /^I haven't used AI tools/ }).check();
  await page.getByRole("radio", { name: /^Email and documents/ }).check();
  await continueButton(page).click();
  await page.getByRole("radio", { name: /^No code, please/ }).check();
  await continueButton(page).click();
  await expect(page.getByRole("radio", { name: /^3 months/ })).toBeChecked();
  await continueButton(page).click();
  // Every day a study day, so the test has a session whatever weekday it runs on.
  await expect(page.getByRole("heading", { level: 1, name: "Your study time" })).toBeVisible();
  for (const day of ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]) await page.getByRole("checkbox", { name: day }).check();
  await page.getByRole("radio", { name: /^45 minutes · Deep Learning/ }).check();
  await continueButton(page).click();
  await expect(page.getByRole("heading", { level: 1, name: "Review your answers" })).toBeVisible();

  await page.getByRole("button", { name: "Continue to the knowledge assessment" }).click();
  for (let index = 1; index <= 6; index += 1) {
    await expect(page.getByText(`Question ${index} of 6`)).toBeVisible();
    await page.getByRole("radio").first().check();
    if (index < 6) await page.getByRole("button", { name: "Next question" }).click();
  }
  await page.getByRole("button", { name: "See my placement" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Your placement" })).toBeVisible();
  await page.getByRole("button", { name: "Generate my plan" }).click();
  await expect(page.getByTestId("plan-preview")).toBeVisible();

  // Save: the plan moves from an unsaved preview into the learner's account.
  await page.getByLabel("Your goal (optional)").fill("Draft weekly supplier updates with AI, checked by me");
  await page.getByRole("button", { name: "Save my plan" }).click();
  await expect(page.getByText("Your plan is saved.")).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/qa1-saved-390.png`, fullPage: true });
  await page.getByRole("link", { name: "Go to Today" }).click();
  await expect(page.getByRole("heading", { name: "Today", level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Start today's session" }).click();
  await expect(page.getByText("Saved to your account.")).toBeVisible();
  await page.getByRole("button", { name: /Start the session/ }).click();
  await expect(page.getByTestId("player")).toHaveAttribute("data-stage", /learn|practice|recall/);
  await noOverflow(page);
  await page.screenshot({ path: `${SHOTS}/qa1-day1-player-390.png`, fullPage: true });
  expect(errors).toEqual([]);
  await context.close();

  // The plan saved from the browser is the learner's own; nobody else sees it.
  expect((await getData(request, cleoToken, "plan")).status).toBe("active");
  expect((await request.get(`${BASE}/api/v1/me/plan`, { headers: auth(outsiderToken) })).status()).toBe(404);
});

test("QA-1 day one is played and completed; completion comes from evidence, not elapsed time", async ({ request }) => {
  const day = await today(request, cleoToken);
  expect(day.status).toBe("issued");
  sessions.push(day.sessionId);
  expect((await complete(request, cleoToken, day.sessionId)).status).toBe("incomplete");
  await playSession(request, cleoToken, day, { mastery: "pass" });
  // Retried completions with one event id give one completion, replayed after the first.
  const eventId = randomUUID();
  const results = await Promise.all(Array.from({ length: 3 }, () => complete(request, cleoToken, day.sessionId, eventId)));
  expect(results.filter((result) => result.status === "completed" && result.replayed === false)).toHaveLength(1);
  expect(results.every((result) => result.status === "completed")).toBe(true);
  const progress = await getData(request, cleoToken, "progress");
  expect(progress.completion.sessionsCompleted).toBe(1);
  // A demonstrated skill gets its first review; a check moved to the next session doesn't yet.
  const first = results.find((result) => result.replayed === false);
  expect(first.demonstrated.length).toBeGreaterThan(0);
  expect(progress.reviews.nextDue).not.toBeNull();
});

test("QA-2 the next day starts with recall; concurrent requests issue and grade once", async ({ request }) => {
  shiftDays(cleo.id, 1);
  const responses = await Promise.all(Array.from({ length: 4 }, () => request.get(`${BASE}/api/v1/me/today`, { headers: auth(cleoToken) })));
  const bodies = await Promise.all(responses.map(async (response) => (await response.json()).data));
  expect(new Set(bodies.map((body) => body.sessionId)).size).toBe(1);
  const day = bodies[0];
  expect(day.sessionId).not.toBe(sessions[0]);
  expect(day.session.date).toBe(localToday("UTC"));
  expect(day.script.steps[0].stage).toBe("recall");
  sessions.push(day.sessionId);

  // Two taps on one recall answer: one attempt counts, the other replays it.
  const recall = requiredBlocks(day).find((block) => block.type === "recall_check");
  if (!recall) throw new Error("no recall block on day two");
  const optionIds = (recall.options as { id: string }[]).slice(0, 2).map((option) => option.id);
  const graded = await Promise.all(optionIds.map((optionId) => request.post(`${BASE}/api/v1/me/sessions/${day.sessionId}/recall`, { headers: auth(cleoToken), data: { blockId: recall.id, optionId } })));
  for (const response of graded) expect(response.status(), await response.text()).toBe(200);
  const results = await Promise.all(graded.map(async (response) => (await response.json()).data));
  expect(results.filter((result) => result.replayed === false)).toHaveLength(1);
  expect(new Set(results.map((result) => result.correct)).size).toBe(1);

  // Part of the session only, then the learner leaves.
  await playSession(request, cleoToken, day, { limit: 2 });
  expect((await complete(request, cleoToken, day.sessionId)).status).toBe("incomplete");
});

test("QA-3 a part-done session resumes the next day with its saved answers (390px and 1440px)", async ({ request, browser }) => {
  shiftDays(cleo.id, 1);
  const day = await today(request, cleoToken);
  expect(day.sessionId).toBe(sessions[1]);
  expect(day.composition.resumed.from < localToday("UTC")).toBe(true);
  expect(Object.keys(day.progress.recall ?? {}).length + Object.keys(day.progress.items).length).toBeGreaterThan(0);

  for (const width of [390, 1440]) {
    const context = await browser.newContext({ baseURL: BASE, viewport: { width, height: 900 }, timezoneId: "UTC" });
    await useSession(context, (await signIn(cleo)).session);
    const page = await context.newPage();
    await page.goto("/app/today");
    await expect(page.getByText(/You started this session on/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Resume this session" })).toBeVisible();
    await noOverflow(page);
    await page.screenshot({ path: `${SHOTS}/qa3-resume-${width}.png`, fullPage: true });
    await context.close();
  }

  await playSession(request, cleoToken, day, { mastery: "pass" });
  expect((await complete(request, cleoToken, day.sessionId)).status).toBe("completed");
  expect((await getData(request, cleoToken, "progress")).completion.sessionsCompleted).toBe(2);
});

test("QA-4 a missed fortnight: nothing earned is lost, the schedule moves and says so (390px and 1440px)", async ({ request, browser }) => {
  const before = await getData(request, cleoToken, "schedule");
  const progressBefore = await getData(request, cleoToken, "progress");
  const skillsBefore = (await getData(request, cleoToken, "skills")).skills as { skillId: string; state: string }[];
  expect(before.projectedEndDate).not.toBeNull();

  shiftDays(cleo.id, 15);
  const after = await getData(request, cleoToken, "schedule");
  // shiftDays moves the saved plan with the history (as if 15 days went by), so compare each
  // projection with its own planned end: the slack shrinks by the missed study days.
  const slack = (schedule: { plannedEndDate: string; projectedEndDate: string }) => (Date.parse(schedule.plannedEndDate) - Date.parse(schedule.projectedEndDate)) / 86400000;
  expect(Date.parse(before.plannedEndDate) - Date.parse(after.plannedEndDate)).toBe(15 * 86400000);
  expect(after.behindDays).toBeGreaterThan(0);
  expect(slack(after)).toBeLessThan(slack(before));
  expect(after.sessions[0].date).toBe(localToday("UTC"));
  // Every placed session fits the 45-minute budget.
  for (const session of after.sessions) expect(session.minutes).toBeLessThanOrEqual(45);

  // Completed sessions, mastery and evidence are unchanged.
  const progress = await getData(request, cleoToken, "progress");
  expect(progress.completion.sessionsCompleted).toBe(progressBefore.completion.sessionsCompleted);
  expect(progress.mastery.demonstrated).toBe(progressBefore.mastery.demonstrated);
  const skills = (await getData(request, cleoToken, "skills")).skills as { skillId: string; state: string }[];
  expect(skills.filter((skill) => skill.state === "demonstrated").map((skill) => skill.skillId)).toEqual(skillsBefore.filter((skill) => skill.state === "demonstrated").map((skill) => skill.skillId));

  // Today continues where the learner stopped (an old part-done session isn't resumed after 14 days).
  const day = await today(request, cleoToken);
  expect(day.status).toBe("issued");
  expect(day.composition.resumed).toBeUndefined();
  expect(day.session.date).toBe(localToday("UTC"));

  for (const width of [390, 1440]) {
    const context = await browser.newContext({ baseURL: BASE, viewport: { width, height: 900 }, timezoneId: "UTC" });
    await useSession(context, (await signIn(cleo)).session);
    const page = await context.newPage();
    await page.goto("/app/today");
    await expect(page.getByText(/you.d finish around/)).toBeVisible();
    await noOverflow(page);
    await page.screenshot({ path: `${SHOTS}/qa4-today-behind-${width}.png`, fullPage: true });
    await page.goto("/app/journey");
    await expect(page.getByRole("heading", { name: "Your adaptive schedule", level: 2 })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Your initial roadmap", level: 2 })).toBeVisible();
    await expect(page.getByText(/study days? behind the roadmap; nothing you.ve done is lost/)).toBeVisible();
    await noOverflow(page);
    await page.screenshot({ path: `${SHOTS}/qa4-journey-behind-${width}.png`, fullPage: true });
    await context.close();
  }
  const pdf = await request.get(`${BASE}/api/v1/me/roadmap`, { headers: auth(cleoToken) });
  expect(pdf.status()).toBe(200);
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
});

test("QA-5 time zones: the learner's own calendar date decides the day", async ({ request }) => {
  for (const timeZone of ["Pacific/Kiritimati", "Pacific/Pago_Pago"]) {
    const learner = await createAccount(`qa-tz-${timeZone.split("/")[1].toLowerCase()}`);
    const token = (await signIn(learner)).session.access_token;
    await savePlan(request, token, { outcomes: [afz.outcomes[0]], sessionMinutes: 12, timeZone });
    const day = await today(request, token);
    expect(day.status).toBe("issued");
    expect(day.session.date).toBe(localToday(timeZone));
  }
  // UTC+14 and UTC-11 are 25 hours apart: never the same calendar date.
  expect(localToday("Pacific/Kiritimati")).not.toBe(localToday("Pacific/Pago_Pago"));
});

test("QA-6 a recall pool that runs out goes to a mentor; only a mentor decides, once (390px and 1440px)", async ({ request, browser }) => {
  await savePlan(request, danaToken, { outcomes: [afz.outcomes[0]], sessionMinutes: 12 });
  type Skill = { skillId: string; title: string; state: string; mentorReview?: { status: string } };
  let waiting: Skill | undefined;
  for (let dayIndex = 0; dayIndex < 10 && !waiting; dayIndex += 1) {
    if (dayIndex > 0) shiftDays(dana.id, 1);
    const day = await today(request, danaToken);
    if (day.status === "issued") {
      await playSession(request, danaToken, day, { mastery: "fail" });
      expect((await complete(request, danaToken, day.sessionId)).status).toBe("completed");
    }
    waiting = ((await getData(request, danaToken, "skills")).skills as Skill[]).find((skill) => skill.state === "needs_mentor_review");
  }
  if (!waiting) throw new Error("no recall pool ran out in 10 days of failed checks");
  const skill = waiting;

  // Nobody but a mentor sees the queue; a learner can't ask for a skill that isn't waiting.
  expect((await request.get(`${BASE}/api/v1/mentor/reviews`, { headers: auth(danaToken) })).status()).toBe(404);
  const other = ((await getData(request, danaToken, "skills")).skills as Skill[]).find((entry) => entry.state !== "needs_mentor_review");
  if (other) expect((await request.post(`${BASE}/api/v1/me/skills/${other.skillId}/mentor-review`, { headers: auth(danaToken), data: { clientEventId: randomUUID() } })).status()).toBe(409);
  expect((await request.post(`${BASE}/api/v1/me/skills/${skill.skillId}/mentor-review`, { headers: auth(outsiderToken), data: { clientEventId: randomUUID() } })).status()).toBe(404);

  // The learner asks from My journey.
  const learnerContext = await browser.newContext({ baseURL: BASE, viewport: { width: 390, height: 900 }, timezoneId: "UTC" });
  await useSession(learnerContext, (await signIn(dana)).session);
  const learnerPage = await learnerContext.newPage();
  await learnerPage.goto("/app/journey");
  await expect(learnerPage.getByText("You’ve used all of this lesson’s new questions.").first()).toBeVisible();
  await learnerPage.getByLabel("Note for the mentor (optional)").first().fill("I understand the idea but mixed up two of the examples.");
  await learnerPage.screenshot({ path: `${SHOTS}/qa6-ask-mentor-390.png`, fullPage: true });
  await learnerPage.getByRole("button", { name: "Ask for a mentor review" }).first().click();
  await expect(learnerPage.getByText(/Mentor review requested on/).first()).toBeVisible();
  // Asking again returns the open request.
  const again = await request.post(`${BASE}/api/v1/me/skills/${skill.skillId}/mentor-review`, { headers: auth(danaToken), data: { clientEventId: randomUUID() } });
  expect((await again.json()).data.replayed).toBe(true);
  const schedule = await getData(request, danaToken, "schedule");
  expect(schedule.assumesMentorReview.map((entry: { skillId: string }) => entry.skillId)).toContain(skill.skillId);

  // An ordinary account can't open the queue page or decide.
  const outsiderContext = await browser.newContext({ baseURL: BASE, viewport: { width: 390, height: 900 } });
  await useSession(outsiderContext, (await signIn(outsider)).session);
  const outsiderPage = await outsiderContext.newPage();
  await outsiderPage.goto("/app/mentor");
  await expect(outsiderPage.getByText("This page isn’t available for your account.")).toBeVisible();
  await outsiderPage.screenshot({ path: `${SHOTS}/qa6-mentor-not-available-390.png`, fullPage: true });
  await outsiderContext.close();

  makeMentor(mentor.id);
  const queue = await request.get(`${BASE}/api/v1/mentor/reviews`, { headers: auth(mentorToken) });
  expect(queue.status()).toBe(200);
  const items = (await queue.json()).data.requests as { requestId: number; learner: string; skillId: string; note: string; explanation: unknown }[];
  const item = items.find((entry) => entry.skillId === skill.skillId);
  if (!item) throw new Error("request not in the mentor queue");
  expect(item.learner).not.toContain("@");
  expect(item.note).toBe("I understand the idea but mixed up two of the examples.");
  // The queue carries counts (answered, correct) but never the questions' options or answer key.
  expect(typeof (items[0] as unknown as { correct: unknown }).correct).toBe("number");
  expect(JSON.stringify(items)).not.toMatch(/"(answer|answer_option_id|correctOptionId|options|question)":|"correct":(true|false|")/);
  expect((await request.post(`${BASE}/api/v1/mentor/reviews/${item.requestId}`, { headers: auth(danaToken), data: { decision: "demonstrated", feedback: "Approving my own request." } })).status()).toBe(404);
  expect((await request.post(`${BASE}/api/v1/mentor/reviews/${item.requestId}`, { headers: auth(mentorToken), data: { decision: "demonstrated", feedback: "" } })).status()).toBe(400);

  for (const width of [390, 1440]) {
    const context = await browser.newContext({ baseURL: BASE, viewport: { width, height: 900 } });
    await useSession(context, (await signIn(mentor)).session);
    const page = await context.newPage();
    await page.goto("/app/mentor");
    await expect(page.getByRole("heading", { name: "Mentor reviews", level: 1 })).toBeVisible();
    await expect(page.getByRole("heading", { name: skill.title, level: 2 })).toBeVisible();
    await noOverflow(page);
    await page.screenshot({ path: `${SHOTS}/qa6-mentor-queue-${width}.png`, fullPage: true });
    if (width === 1440) {
      await page.getByLabel(/Feedback for the learner/).first().fill("Your explanation names the limit and how you checked it. Well done.");
      await page.getByRole("button", { name: "Understanding demonstrated" }).first().click();
      await expect(page.getByText("No open requests.")).toBeVisible();
    }
    await context.close();
  }
  // Decided once: a second decision is refused.
  expect((await request.post(`${BASE}/api/v1/mentor/reviews/${item.requestId}`, { headers: auth(mentorToken), data: { decision: "not_yet", feedback: "Changing my mind." } })).status()).toBe(409);

  const decided = ((await getData(request, danaToken, "skills")).skills as Skill[]).find((entry) => entry.skillId === skill.skillId);
  expect(decided?.state).toBe("demonstrated");
  expect(decided?.mentorReview?.status).toBe("demonstrated");
  await learnerPage.goto("/app/journey");
  await expect(learnerPage.getByText(/A mentor confirmed your understanding/).first()).toBeVisible();
  await learnerPage.screenshot({ path: `${SHOTS}/qa6-mentor-confirmed-390.png`, fullPage: true });
  await learnerContext.close();

  // Isolation: the outsider has no plan, no skills and none of Dana's rows.
  expect((await request.get(`${BASE}/api/v1/me/skills`, { headers: auth(outsiderToken) })).status()).toBe(404);
  expect((await request.get(`${BASE}/api/v1/me/schedule`, { headers: auth(outsiderToken) })).status()).toBe(404);
});
