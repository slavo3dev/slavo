import { expect, test } from "@playwright/test";

const LESSONS = [
  "afz-how-ai-answers",
  "afz-protect-confidential-information",
  "afz-verify-ai-claims",
  "afz-keep-a-person-responsible",
  "afz-structure-a-prompt",
  "mkt-marketing-fundamentals-for-ai",
  "mkt-brand-safety",
];

for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  test(`authored lessons are complete, accessible and kept out of search (${viewport.width}px)`, async ({ page }) => {
    await page.setViewportSize(viewport);
    for (const id of LESSONS) {
      const response = await page.goto(`/lessons/${id}`);
      expect(response?.status(), id).toBe(200);
      await expect(page.locator("h1")).toHaveCount(1);
      for (const heading of ["Objective", "Explanation", /^Example: /, /^Exercise: /, "You've completed this lesson when"]) {
        await expect(page.getByRole("heading", { level: 2, name: heading })).toBeVisible();
      }
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
      await expect(page.getByText("Preview lesson")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), id).toBe(true);
      const external = await page.locator("main a[href^='http']").count();
      expect(external, id).toBe(0);
    }
    await page.goto("/lessons/afz-protect-confidential-information");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Protect confidential information");
    await expect(page.getByText("Required safety topic", { exact: true })).toBeVisible();
    await page.getByText(/^Quick check:/).click();
    await expect(page.getByText(/Never share the password itself/)).toBeVisible();
    if (viewport.width === 390) await page.screenshot({ path: "test-results/phase-01c/lesson-390.png", fullPage: true });
  });
}

test("lessons link in module order, starting from the existing Day 1 lesson", async ({ page }) => {
  await page.goto("/learn/ai-from-zero/day-1");
  await page.getByRole("link", { name: "How generative AI produces answers" }).click();
  await expect(page).toHaveURL(/\/lessons\/afz-how-ai-answers$/);
  const nav = page.getByRole("navigation", { name: "Lessons in this module" });
  await expect(nav.getByRole("link", { name: /Day 1: What AI Can and Cannot Do/ })).toHaveAttribute("href", "/learn/ai-from-zero/day-1");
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
    const plan = { trackId: "ai-for-marketing", roleLevel: "mid", objective: "use_ai_in_current_role", outcomes: ["Analyze campaign results and explain them clearly"], durationMonths: 9, dailyMinutes: 45, studyDays: ["mon", "wed", "fri"], startDate: today, timeZone: "UTC", scope: "full" };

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
  });
});
