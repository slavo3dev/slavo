import { randomUUID } from "node:crypto";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { tracks } from "../../lib/learning/catalog/tracks";
import { BASE, createAccount, deleteAccounts, signIn, useSession, type Account } from "./helpers";

/**
 * Phase 02B.2 Part B, B5: the student workspace (Today, My journey, Review, Progress, Journal)
 * on the real app and local stack, at 390 px and 1440 px. One h1, labelled controls, named
 * buttons and links, no horizontal overflow. Synthetic accounts only.
 */
test.describe.configure({ mode: "serial" });
const SHOTS = "test-results/phase-02b2-part-b";
const PROFILE = { profession: "operations", aiExperience: "use_weekly", technicalExperience: "spreadsheets", codingPreference: "no_code" };
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "UTC", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const afz = tracks.find((track) => track.id === "ai-from-zero");
if (!afz) throw new Error("AI From Zero track missing");
const PLAN = { trackId: "ai-from-zero", roleLevel: "mid", objective: "use_ai_in_current_role", outcomes: [afz.outcomes[0]], durationMonths: 3, sessionMinutes: 24, studyDays: ["mon", "tue", "wed", "thu", "fri", "sat", "sun"], startDate: today, timeZone: "UTC", scope: "full" };

let learner: Account;
let newcomer: Account;

async function beginnerHandoff(request: APIRequestContext): Promise<string> {
  const issued = (await (await request.post(`${BASE}/api/assessments/issue`, { data: { trackId: "ai-from-zero", profile: PROFILE } })).json()).data;
  const score = async (answers: { itemId: string; optionId: string }[]) =>
    (await (await request.post(`${BASE}/api/assessments/score`, { data: { trackId: issued.trackId, blueprintVersion: issued.blueprintVersion, bankVersion: issued.bankVersion, seed: issued.seed, profile: PROFILE, answers } })).json()).data;
  const first = await score(issued.items.map((item: { id: string }) => ({ itemId: item.id, optionId: "a" })));
  const matched = new Set((first.placement.items as { itemId: string; matched: boolean }[]).filter((item) => item.matched).map((item) => item.itemId));
  return (await score(issued.items.map((item: { id: string; options: { id: string }[] }) => ({ itemId: item.id, optionId: matched.has(item.id) ? (item.options.find((option) => option.id !== "a")?.id as string) : "a" })))).handoff.token;
}

async function accessible(page: Page) {
  await expect(page.locator("h1")).toHaveCount(1);
  const unlabeled = await page.evaluate(() =>
    [...document.querySelectorAll("main input:not([type=hidden]):not([type=checkbox]):not([type=radio]), main textarea")]
      .filter((el) => !(el.id && document.querySelector(`label[for="${el.id}"]`)) && !el.closest("label") && !el.getAttribute("aria-label"))
      .map((el) => el.outerHTML.slice(0, 100)),
  );
  expect(unlabeled).toEqual([]);
  const unnamed = await page.evaluate(() =>
    [...document.querySelectorAll("a, button")].filter((el) => (el as HTMLElement).offsetParent !== null).filter((el) => !(el.getAttribute("aria-label") || el.textContent?.trim())).map((el) => el.outerHTML.slice(0, 100)),
  );
  expect(unnamed).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

test.beforeAll(async ({ request }) => {
  learner = await createAccount("ws.b5");
  newcomer = await createAccount("ws.new");
  const token = (await signIn(learner)).session.access_token;
  const saved = await request.post(`${BASE}/api/v1/me/plan`, {
    headers: { Authorization: `Bearer ${token}`, "Slavo-Api-Version": "v1" },
    data: { clientEventId: randomUUID(), handoff: await beginnerHandoff(request), profile: PROFILE, plan: PLAN, learningGoal: "Draft weekly supplier updates with AI, checked by me" },
  });
  expect(saved.status()).toBe(201);
});

test.afterAll(async () => {
  await deleteAccounts();
});

for (const width of [390, 1440]) {
  test(`the workspace pages are accessible and fit the screen (${width}px)`, async ({ browser }) => {
    const context = await browser.newContext({ baseURL: BASE, viewport: { width, height: 900 } });
    await useSession(context, (await signIn(learner)).session);
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto("/app/today");
    await expect(page.getByRole("heading", { name: "Today", level: 1 })).toBeVisible();
    await expect(page.getByText("Draft weekly supplier updates with AI, checked by me")).toBeVisible();
    await expect(page.getByRole("button", { name: /today's session/ })).toBeVisible();
    await accessible(page);
    await page.screenshot({ path: `${SHOTS}/today-${width}.png`, fullPage: true });

    // The saved player: labelled as saved, never as a preview.
    await page.getByRole("button", { name: /today's session/ }).click();
    await expect(page.getByText("Saved to your account.")).toBeVisible();
    await expect(page.getByText("Unsaved preview.")).toHaveCount(0);
    await page.getByRole("button", { name: /Start the session|Resume/ }).click();
    await expect(page.getByTestId("player")).toHaveAttribute("data-stage", /learn|practice|recall/);
    await accessible(page);
    await page.screenshot({ path: `${SHOTS}/today-player-${width}.png`, fullPage: true });

    for (const [path, heading] of [["/app/journey", "My journey"], ["/app/review", "Review"], ["/app/progress", "Progress"], ["/app/journal", "Learning journal"]] as const) {
      await page.goto(path);
      await expect(page.getByRole("heading", { name: heading, level: 1 })).toBeVisible();
      await expect(page.getByText(/Loading/)).toHaveCount(0, { timeout: 15000 });
      await accessible(page);
      await page.screenshot({ path: `${SHOTS}${path.replace("/app", "")}-${width}.png`, fullPage: true });
    }
    // Journey shows states and lock reasons; Progress shows the four signals separately.
    await page.goto("/app/journey");
    await expect(page.getByText("Safety topic").first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Download PDF (schedule and roadmap)" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Your adaptive schedule", level: 2 })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Your initial roadmap", level: 2 })).toBeVisible();
    await expect(page.getByText("Preview lesson").first()).toBeVisible();
    await page.goto("/app/progress");
    for (const name of ["Completed", "Recall", "Demonstrated", "Refresh due"]) await expect(page.getByRole("heading", { name, level: 2 })).toBeVisible();
    expect(errors).toEqual([]);
    await context.close();
  });
}

test("a learner without a saved plan is pointed to the placement check (390px)", async ({ browser }) => {
  const context = await browser.newContext({ baseURL: BASE, viewport: { width: 390, height: 900 } });
  await useSession(context, (await signIn(newcomer)).session);
  const page = await context.newPage();
  await page.goto("/app/today");
  await expect(page.getByText("You don't have a saved plan yet")).toBeVisible();
  await expect(page.getByRole("link", { name: "Build my plan" })).toHaveAttribute("href", "/start");
  await accessible(page);
  await page.screenshot({ path: `${SHOTS}/today-no-plan-390.png`, fullPage: true });
  await context.close();
});
