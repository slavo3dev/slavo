import { expect, test } from "@playwright/test";

/**
 * /mentor signed out, at 390 px and 1440 px. It crashed with React error 525 (react-typing-effect
 * renders React 16 elements) before 2026-12-22, and nothing covered it. The signed-in view is in
 * tests/integration/mentor-live.spec.ts.
 */
for (const width of [390, 1440]) {
  test(`the AI Mentor page renders without errors (${width}px)`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
    // Vercel-only scripts (Speed Insights, /_vercel/*) 404 off Vercel; any other console error fails.
    page.on("console", (message) => {
      if (message.type() === "error" && !message.location().url.includes("/_vercel/")) errors.push(message.text().slice(0, 200));
    });
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/mentor");
    await expect(page.getByRole("heading", { level: 1, name: /AI Mentor/ })).toBeVisible();
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Log in to use the AI Mentor" })).toBeVisible();
    await expect(page.getByText("Learning AI: study plans, prompting, using AI safely at work")).toBeVisible();
    // Give late client code (dynamic imports, effects) time to fail.
    await page.waitForTimeout(1_500);
    expect(errors).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
