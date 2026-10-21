import { expect, test } from "@playwright/test";

import { playToEnd, doStep } from "./player-helpers";

const SHOTS = "test-results/phase-01d";
const LESSONS = [
  "ai-zero-day-1",
  "afz-how-ai-answers",
  "afz-protect-confidential-information",
  "afz-verify-ai-claims",
  "afz-keep-a-person-responsible",
  "afz-structure-a-prompt",
  "afz-give-context-and-examples",
  "afz-everyday-tasks",
  "afz-iterate-on-drafts",
  "afz-summarize-faithfully",
  "afz-bias-and-fairness",
  "afz-choose-tools",
  "afz-research-with-sources",
  "afz-disclose-ai-use",
  "afz-personal-ai-policy",
  "afz-measure-value",
  "mkt-marketing-fundamentals-for-ai",
  "mkt-brand-safety",
];

for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  test(`every lesson opens in the player, accessible and kept out of search (${viewport.width}px)`, async ({ page }) => {
    await page.setViewportSize(viewport);
    for (const id of LESSONS) {
      const response = await page.goto(`/lessons/${id}`);
      expect(response?.status(), id).toBe(200);
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.getByTestId("player")).toHaveAttribute("data-step", "intro");
      for (const stage of ["Learn", "Practice", "Recall", "Reflect"]) await expect(page.getByTestId("player").getByText(stage, { exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: "Start the lesson" })).toBeVisible();
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
      await expect(page.getByText("Preview lesson, awaiting content review.")).toBeVisible();
      await expect(page.getByText("Unsaved preview.")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), id).toBe(true);
      expect(await page.locator("main a[href^='http']").count(), id).toBe(0);
      // Knowledge-check answers aren't in the page.
      expect(await page.content(), id).not.toMatch(/"answer":"|"explanation":"/);
    }
  });

  test(`a learner plays a whole lesson: checks, exercise, recall, reflection and resume (${viewport.width}px)`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/lessons/afz-protect-confidential-information");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Protect confidential information");
    if (viewport.width === 390) await page.screenshot({ path: `${SHOTS}/lesson-390-1-intro.png`, fullPage: true });
    await page.getByRole("button", { name: "Start the lesson" }).click();
    const player = page.getByTestId("player");
    await expect(player).toHaveAttribute("data-stage", "learn");
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
    await expect(page.getByText(/A guide, not a timer/)).toBeVisible();
    // Continue is never locked on a learn step: there's no timer to wait for.
    await expect(player.getByRole("button", { name: "Continue" })).toBeEnabled();
    // Walk to the first knowledge check: Continue stays locked until it's answered.
    while ((await player.getByTestId("knowledge-check").count()) === 0) await player.getByRole("button", { name: "Continue" }).click();
    await expect(player.getByRole("button", { name: "Continue" })).toBeDisabled();
    await expect(player.getByText(/To continue: Answer the question/)).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/lesson-${viewport.width}-2-check.png`, fullPage: true });
    await doStep(page);
    await expect(player.getByRole("button", { name: "Continue" })).toBeEnabled();
    await page.screenshot({ path: `${SHOTS}/lesson-${viewport.width}-3-feedback.png`, fullPage: true });
    // Pause: reload resumes from this tab's storage.
    const step = await player.getAttribute("data-step");
    await page.reload();
    // Back on the same step, with the answer kept.
    await expect(page.getByTestId("player")).toHaveAttribute("data-step", step ?? "");
    await expect(page.getByTestId("player").getByRole("button", { name: "Continue" })).toBeEnabled();
    await playToEnd(page);
    await expect(page.getByText("Lesson complete")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Key points" })).toBeVisible();
    await expect(page.getByText(/right first time/)).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/lesson-${viewport.width}-4-complete.png`, fullPage: true });
  });
}

test("lessons link in module order, from Day 1 through module one", async ({ page }) => {
  await page.goto("/learn/ai-from-zero/day-1");
  await page.getByRole("link", { name: "How generative AI produces answers" }).click();
  await expect(page).toHaveURL(/\/lessons\/afz-how-ai-answers$/);
  const nav = page.getByRole("navigation", { name: "Lessons in this module" });
  await expect(nav.getByRole("link", { name: /What AI can and cannot do/ })).toHaveAttribute("href", "/lessons/ai-zero-day-1");
  await expect(nav.getByRole("link", { name: /Protect confidential information/ })).toBeVisible();
  expect((await page.request.get("/lessons/not-a-lesson")).status()).toBe(404);
});

test.describe("plan preview API", () => {
  const profile = { profession: "marketing", aiExperience: "use_weekly", technicalExperience: "spreadsheets", codingPreference: "no_code" };

  test("builds a plan from a signed placement and rejects tampering", async ({ request }) => {
    const issued = (await (await request.post("/api/assessments/issue", { data: { trackId: "ai-for-marketing", profile } })).json()).data;
    const answers = issued.items.map((item: { id: string }) => ({ itemId: item.id, optionId: "a" }));
    const scored = await request.post("/api/assessments/score", { data: { trackId: issued.trackId, blueprintVersion: issued.blueprintVersion, bankVersion: issued.bankVersion, seed: issued.seed, profile, answers } });
    const { handoff } = (await scored.json()).data;
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "UTC", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    const plan = { trackId: "ai-for-marketing", roleLevel: "mid", objective: "use_ai_in_current_role", outcomes: ["Analyze campaign results and explain them clearly"], durationMonths: 9, sessionMinutes: 45, studyDays: ["mon", "wed", "fri"], startDate: today, timeZone: "UTC", scope: "full" };

    const ok = await request.post("/api/plans/preview", { data: { handoff: handoff.token, profile, plan } });
    expect(ok.status()).toBe(200);
    expect(ok.headers()["cache-control"]).toBe("no-store");
    const { data } = await ok.json();
    expect(data.fits).toBe(true);
    expect(data.plan.months).toHaveLength(9);

    const [payload, signature] = handoff.token.split(".");
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    claims.startingLevel = "intermediate";
    const forged = `${Buffer.from(JSON.stringify(claims)).toString("base64url")}.${signature}`;
    expect((await request.post("/api/plans/preview", { data: { handoff: forged, profile, plan } })).status()).toBe(400);
    expect((await request.post("/api/plans/preview", { data: { handoff: handoff.token, profile: { ...profile, profession: "sales" }, plan } })).status()).toBe(409);
    expect((await request.post("/api/plans/preview", { data: { handoff: handoff.token, profile, plan, placement: {} } })).status()).toBe(400);
    expect((await request.post("/api/plans/preview", { data: "x", headers: { "content-type": "text/plain" } })).status()).toBe(415);

    // Phase 01D: today's session and the PDF roadmap from the same request.
    const session = await request.post("/api/sessions/preview", { data: { handoff: handoff.token, profile, plan, date: null } });
    expect(session.status()).toBe(200);
    const sessionText = await session.text();
    // Knowledge-check keys stay on the server (flashcard answers are public by design).
    expect(sessionText).not.toMatch(/"explanation"|"feedback"/);
    const steps = (JSON.parse(sessionText).data.script?.steps ?? []) as { blocks: { type: string }[] }[];
    for (const block of steps.flatMap((step) => step.blocks).filter((entry) => entry.type === "knowledge_check")) expect(Object.keys(block)).not.toContain("answer");
    expect(JSON.parse(sessionText).data.session.date).toBe(today);
    const roadmap = await request.post("/api/plans/roadmap", { data: { handoff: handoff.token, profile, plan } });
    expect(roadmap.status()).toBe(200);
    expect(roadmap.headers()["content-type"]).toBe("application/pdf");
    expect((await roadmap.body()).subarray(0, 8).toString("latin1")).toBe("%PDF-1.4");
  });
});
