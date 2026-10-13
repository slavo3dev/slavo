import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";

const SHOTS = "test-results/phase-01b";
const continueButton = (page: Page) => page.getByRole("button", { name: "Continue", exact: true });

async function noOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

async function a11y(page: Page) {
  expect(await page.locator("html").getAttribute("lang")).toBe("en");
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("main")).toHaveCount(1);
  const unlabeled = await page.evaluate(() =>
    [...document.querySelectorAll("input:not([type=hidden]), select, textarea")]
      .filter((el) => (el as HTMLElement).offsetParent !== null || el.closest("label"))
      .filter((el) => !(el.id && document.querySelector(`label[for="${el.id}"]`)) && !el.closest("label") && !el.getAttribute("aria-label"))
      .map((el) => el.outerHTML.slice(0, 100)),
  );
  expect(unlabeled).toEqual([]);
  const unnamed = await page.evaluate(() =>
    [...document.querySelectorAll("a, button")]
      .filter((el) => (el as HTMLElement).offsetParent !== null)
      .filter((el) => !(el.getAttribute("aria-label") || el.textContent?.trim()))
      .map((el) => el.outerHTML.slice(0, 100)),
  );
  expect(unnamed).toEqual([]);
}

/** E1: Maya, marketing manager, no code, 6 months, 30 minutes × 5 days. */
async function completeMayaOnboarding(page: Page, shotPrefix?: string) {
  await page.goto("/start?track=ai-for-marketing");
  await expect(page.getByRole("heading", { level: 1, name: "Choose a learning track" })).toBeVisible();
  await expect(page.getByRole("radio", { name: /^AI for Marketing/ })).toBeChecked();
  if (shotPrefix) await page.screenshot({ path: `${SHOTS}/${shotPrefix}-1-track.png`, fullPage: true });
  await continueButton(page).click();

  await expect(page.getByRole("heading", { level: 1, name: "Your professional background" })).toBeFocused();
  await continueButton(page).click();
  await expect(page.getByRole("alert").filter({ hasText: "Please answer the highlighted questions" })).toBeVisible();
  await page.getByLabel("Which profession is closest to yours?").selectOption("marketing");
  await page.getByRole("radio", { name: /^Manager/ }).check();
  await continueButton(page).click();

  await page.getByRole("radio", { name: /^Use AI in my current role/ }).check();
  await page.getByRole("checkbox", { name: /^Write campaign briefs with AI/ }).check();
  await page.getByRole("checkbox", { name: /^Analyze campaign results/ }).check();
  await continueButton(page).click();

  await page.getByRole("radio", { name: /^I use AI most weeks/ }).check();
  await page.getByRole("radio", { name: /^Spreadsheets/ }).check();
  await continueButton(page).click();

  await page.getByRole("radio", { name: /^No code, please/ }).check();
  await continueButton(page).click();

  for (const months of [3, 6, 9, 12]) await expect(page.getByRole("radio", { name: new RegExp(`^${months} months`) })).toBeEnabled();
  await page.getByRole("radio", { name: /^6 months/ }).check();
  await continueButton(page).click();

  await expect(page.getByRole("heading", { level: 1, name: "Your study time" })).toBeVisible();
  await page.getByRole("checkbox", { name: "Tuesday" }).check();
  await page.getByRole("checkbox", { name: "Thursday" }).check();
  await expect(page.getByRole("radio", { name: "30 minutes" })).toBeChecked();
  const estimate = page.getByRole("region", { name: "Estimated learning time" });
  await expect(estimate).toContainText("2.5 hours");
  await expect(estimate).toContainText("about 65 hours");
  if (shotPrefix) await page.screenshot({ path: `${SHOTS}/${shotPrefix}-7-schedule.png`, fullPage: true });

  // Back keeps earlier answers.
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByRole("radio", { name: /^6 months/ })).toBeChecked();
  await continueButton(page).click();
  await expect(page.getByRole("checkbox", { name: "Thursday" })).toBeChecked();
  await continueButton(page).click();

  await expect(page.getByRole("heading", { level: 1, name: "Review your answers" })).toBeVisible();
  for (const text of ["AI for Marketing", "Marketing", "Manager", "No code, please", "6 months", "Monday, Tuesday, Wednesday, Thursday, Friday"]) {
    await expect(page.getByRole("main")).toContainText(text);
  }
  if (shotPrefix) await page.screenshot({ path: `${SHOTS}/${shotPrefix}-8-review.png`, fullPage: true });
}

async function answerAll(page: Page, expected: number, shotPrefix?: string) {
  await page.getByRole("button", { name: "Continue to the knowledge assessment" }).click();
  await expect(page.getByText(`Question 1 of ${expected}`)).toBeVisible();
  for (let index = 1; index <= expected; index += 1) {
    await expect(page.getByText(`Question ${index} of ${expected}`)).toBeVisible();
    await page.getByRole("radio").first().check();
    if (shotPrefix && index === 1) await page.screenshot({ path: `${SHOTS}/${shotPrefix}-9-question.png`, fullPage: true });
    if (index < expected) await page.getByRole("button", { name: "Next question" }).click();
  }
  await page.getByRole("button", { name: "See my placement" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Your placement" })).toBeVisible();
}

for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  test(`E1 Maya completes onboarding and the placement check (${viewport.width}px)`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await completeMayaOnboarding(page, `maya-${viewport.width}`);
    await a11y(page);
    await noOverflow(page);
    await answerAll(page, 7, `maya-${viewport.width}`);
    const summary = page.getByTestId("placement-summary");
    for (const heading of ["You already know", "To review", "To learn from the basics", "Required AI safety topics", "Recommended curriculum focus", "Your plan settings", "What happens next"]) {
      await expect(summary.getByRole("heading", { name: heading })).toBeVisible();
    }
    await expect(summary).toContainText("Brand safety, claims and disclosure");
    await expect(summary).toContainText("6 months");
    await expect(summary).toContainText("about 65 hours");
    await expect(summary).toContainText("curriculum generation is coming in the next phase");
    // Placement is explained in words: no percentages or mastery claims outside the question text itself.
    for (const region of ["Foundations|Building on what you know|Intermediate start", "You already know", "To review", "To learn from the basics", "Recommended curriculum focus"]) {
      const text = await summary.getByRole("region", { name: new RegExp(`^(${region})$`) }).innerText();
      expect(text).not.toMatch(/%|percent|master/i);
    }
    await expect(page.getByRole("button", { name: /generate/i })).toHaveCount(0);
    await expect(page.getByRole("link", { name: /generate/i })).toHaveCount(0);
    await a11y(page);
    await noOverflow(page);
    await page.screenshot({ path: `${SHOTS}/maya-${viewport.width}-10-placement.png`, fullPage: true });
  });
}

test("E8 guest: AI From Zero offers only its 3-month plan and a 6-question check, and retakes issue a fresh check", async ({ page }) => {
  await page.goto("/start?track=ai-from-zero");
  await continueButton(page).click();
  await page.getByLabel("Which profession is closest to yours?").selectOption("student");
  await page.getByRole("radio", { name: /^Entry level/ }).check();
  await continueButton(page).click();
  await page.getByRole("radio", { name: /^Personal interest/ }).check();
  await page.getByRole("checkbox").first().check();
  await continueButton(page).click();
  await page.getByRole("radio", { name: /^I haven't used AI tools/ }).check();
  await page.getByRole("radio", { name: /^Email and documents/ }).check();
  await continueButton(page).click();
  await page.getByRole("radio", { name: /^I want to learn to code/ }).check();
  await expect(page.getByRole("status").filter({ hasText: "has no coding" })).toBeVisible();
  await continueButton(page).click();
  await expect(page.getByRole("radio", { name: /^3 months/ })).toBeChecked();
  for (const months of [6, 9, 12]) await expect(page.getByRole("radio", { name: new RegExp(`^${months} months`) })).toBeDisabled();
  await continueButton(page).click();
  await continueButton(page).click();
  await answerAll(page, 6);
  await expect(page.getByTestId("placement-summary")).toHaveAttribute("data-starting-level", /foundations|building/);
  await expect(page.getByRole("link", { name: "Try the Day 1 preview" })).toBeVisible();
  await page.getByRole("button", { name: "Retake the placement check" }).click();
  await expect(page.getByText("Question 1 of 6")).toBeVisible();
});

test("direct entry, unknown and unready tracks, and Start over", async ({ page }) => {
  await page.goto("/start");
  await a11y(page);
  await expect(page.getByRole("note")).toContainText("Unsaved preview");
  await expect(page.getByRole("radio", { checked: true })).toHaveCount(0);
  await continueButton(page).click();
  await expect(page.getByText("Choose a track to continue.")).toBeVisible();

  await page.goto("/start?track=../../etc/passwd");
  await expect(page.getByRole("radio", { checked: true })).toHaveCount(0);

  await page.goto("/start?track=python");
  await expect(page.getByRole("heading", { name: /placement check for Python Programming isn.t ready yet/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "go back to Python Programming" })).toHaveAttribute("href", "/tracks/python");

  await page.goto("/start?track=ai-from-zero");
  await continueButton(page).click();
  await page.getByLabel("Which profession is closest to yours?").selectOption("design");
  await page.getByRole("button", { name: "Start over" }).first().click();
  await expect(page.getByRole("dialog", { name: "Start over?" })).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Start over" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Choose a learning track" })).toBeVisible();
  await expect(page.getByRole("radio", { checked: true })).toHaveCount(0);
});

test("help me choose: ready, unready-with-related, and no related check", async ({ page }) => {
  await page.goto("/start");
  await page.getByRole("button", { name: "Help me choose" }).click();
  const pickProfile = async (goal: string, profession: string, coding: RegExp) => {
    await page.getByLabel("What's your main goal?").selectOption({ label: goal });
    await page.getByLabel("Which profession is closest to yours?").selectOption({ label: profession });
    await page.getByRole("radio", { name: coding }).check();
    await page.getByRole("button", { name: "Recommend a track" }).click();
  };

  await pickProfile("Move into a technical career", "Career changers", /^I want to learn to code/);
  await expect(page.getByRole("heading", { name: "JavaScript & Web Development" })).toBeVisible();
  await expect(page.getByText("There’s no related placement check yet.")).toBeVisible();

  await pickProfile("Use AI in my current role", "Finance and accounting", /^No code, please/);
  await expect(page.getByRole("heading", { name: "AI for Finance and Accounting" })).toBeVisible();
  await expect(page.getByText(/coming soon, and its placement check isn.t ready yet/)).toBeVisible();
  await page.getByRole("button", { name: "Use AI From Zero" }).click();
  await expect(page.getByRole("radio", { name: /^AI From Zero/ })).toBeChecked();
  await continueButton(page).click();
  await expect(page.getByLabel("Which profession is closest to yours?")).toHaveValue("finance_accounting");

  await page.getByRole("button", { name: "Back" }).click();
  await page.getByRole("button", { name: "Help me choose" }).click();
  await pickProfile("Use AI in my current role", "Marketing", /^No code, please/);
  await expect(page.getByRole("heading", { name: "AI for Marketing", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Use AI for Marketing" }).click();
  await expect(page.getByRole("radio", { name: /^AI for Marketing/ })).toBeChecked();
});

test("the wizard works with the keyboard and moves focus to each step's heading", async ({ page }) => {
  await page.goto("/start");
  await page.getByRole("radio").first().focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("radio").first()).toBeChecked();
  await continueButton(page).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Your professional background" })).toBeFocused();
});

test("track pages offer the placement check only where it is ready", async ({ page }) => {
  for (const slug of ["ai-for-marketing", "ai-from-zero"]) {
    await page.goto(`/tracks/${slug}`);
    await expect(page.getByRole("link", { name: "Start the placement check" })).toHaveAttribute("href", `/start?track=${slug}`);
    await expect(page.getByText("Placement check ready")).toBeVisible();
  }
  await page.goto("/tracks/ai-for-marketing");
  await expect(page.getByText("Coming soon").first()).toBeVisible();
  for (const slug of ["python", "ai-for-finance", "martech"]) {
    await page.goto(`/tracks/${slug}`);
    await expect(page.getByRole("link", { name: "Start the placement check" })).toHaveCount(0);
  }
});

test("AI for Software Engineers moved to AI Engineering & Automation, keeps its URL, and is cross-listed", async ({ page }) => {
  await page.goto("/tracks/ai-for-software-engineers");
  await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toContainText("AI Engineering & Automation");
  await expect(page.getByText("Also listed in")).toContainText("Software Engineering");
  await page.goto("/academies/software-engineering");
  await expect(page.getByRole("heading", { name: "Also relevant from other academies" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 3, name: "AI for Software Engineers" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "On the roadmap" })).toBeVisible();
  for (const name of ["Frontend Development", "Backend Development", "Full-Stack Development"]) await expect(page.getByText(name, { exact: true })).toBeVisible();
  await page.goto("/academies/ai-engineering-automation");
  await expect(page.getByRole("heading", { name: "Tracks in AI Engineering & Automation" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 3, name: "AI for Software Engineers" })).toBeVisible();
  await expect(page.getByText("AI Engineering", { exact: true })).toBeVisible();
  expect((await page.request.get("/tracks/frontend-development")).status()).toBe(404);
});

test.describe("assessment API", () => {
  const profile = { profession: "marketing", aiExperience: "use_weekly", technicalExperience: "spreadsheets", codingPreference: "no_code" };

  test("issues questions without keys and rejects tampering", async ({ request }) => {
    const issued = await request.post("/api/assessments/issue", { data: { trackId: "ai-for-marketing", profile } });
    expect(issued.status()).toBe(200);
    const text = await issued.text();
    expect(text).not.toMatch(/answerKey|feedback|skillIds|difficulty/);
    const { data } = JSON.parse(text);
    expect(data.items).toHaveLength(7);
    const answers = data.items.map((item: { id: string }) => ({ itemId: item.id, optionId: "a" }));
    const body = { trackId: data.trackId, blueprintVersion: data.blueprintVersion, bankVersion: data.bankVersion, seed: data.seed, profile, answers };
    expect((await request.post("/api/assessments/score", { data: body })).status()).toBe(200);
    expect((await request.post("/api/assessments/score", { data: { ...body, answers: answers.slice(1) } })).status()).toBe(400);
    expect((await request.post("/api/assessments/score", { data: { ...body, answers: [{ itemId: "m.unsupported-claim-x", optionId: "a" }, ...answers.slice(1)] } })).status()).toBe(400);
    expect((await request.post("/api/assessments/score", { data: { ...body, score: 100 } })).status()).toBe(400);
    expect((await request.post("/api/assessments/score", { data: { ...body, bankVersion: "bank.2000-01-01.1" } })).status()).toBe(409);
    expect((await request.post("/api/assessments/issue", { data: { trackId: "python", profile } })).status()).toBe(404);
    expect((await request.get("/api/assessments/issue")).status()).toBe(405);
    expect((await request.post("/api/assessments/issue", { headers: { "content-type": "text/plain" }, data: "hello" })).status()).toBe(415);
  });

  test("answer keys and feedback never reach browser bundles", () => {
    const files = (dir: string): string[] =>
      readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        return statSync(path).isDirectory() ? files(path) : [path];
      });
    const assets = files(join(process.cwd(), ".next/static")).filter((path) => /\.(js|json|html)$/.test(path));
    expect(assets.length).toBeGreaterThan(0);
    for (const path of assets) {
      const text = readFileSync(path, "utf8");
      expect(text, path).not.toContain("answerKey");
      expect(text, path).not.toContain("Invented citations and links are a known failure");
    }
  });
});

test("existing Pages Router routes still work alongside /start", async ({ request }) => {
  for (const route of ["/", "/learn", "/learn/ai-from-zero/day-1", "/porch", "/login", "/blog"]) {
    expect((await request.get(route)).status(), route).toBe(200);
  }
});
