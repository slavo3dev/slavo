import { expect, test } from "@playwright/test";
import { BASE, createAccount, deleteAccounts, signIn, useSession } from "./helpers";

/**
 * The AI Mentor page for a signed-in learner (always runs, no OpenAI call), and an
 * OPT-IN, REAL OpenAI request (costs a fraction of a cent): the AI Mentor through the app, as a
 * signed-in test learner, on the local stack. Skipped unless SLAVO_LIVE_OPENAI=1; the normal
 * suite never reaches OpenAI. Uses OPENAI_API_KEY and OPENAI_MODEL from .env.
 *   SLAVO_LIVE_OPENAI=1 yarn test:integration tests/integration/mentor-live.spec.ts
 * It asserts on shape only and prints nothing of the question or answer.
 */
test.afterAll(async () => {
  await deleteAccounts();
});

test("a signed-in learner sees the AI Mentor's question box, with no page errors", async ({ browser }) => {
  const account = await createAccount("mentor-view");
  const context = await browser.newContext({ baseURL: BASE });
  await useSession(context, (await signIn(account)).session);
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
  // Vercel-only scripts (Speed Insights, /_vercel/*) 404 off Vercel; any other console error fails.
  page.on("console", (message) => {
    if (message.type() === "error" && !message.location().url.includes("/_vercel/")) errors.push(message.text().slice(0, 200));
  });
  await page.goto("/mentor");
  await expect(page.locator("#mentor-editor")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "AI Mentor" })).toBeVisible();
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Ask the AI Mentor" })).toBeDisabled();
  await page.waitForTimeout(1_500);
  expect(errors).toEqual([]);
  await context.close();
});

test("a signed-in learner asks the AI Mentor and gets a real answer", async ({ browser }) => {
  test.skip(process.env.SLAVO_LIVE_OPENAI !== "1", "Live OpenAI check: set SLAVO_LIVE_OPENAI=1 to run.");
  test.setTimeout(90_000);
  const account = await createAccount("mentor");
  const context = await browser.newContext({ baseURL: BASE });
  await useSession(context, (await signIn(account)).session);
  const page = await context.newPage();
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(`${error.name}: ${error.message.slice(0, 300)}`));
  page.on("console", (message) => {
    if (message.type() === "error" && !message.location().url.includes("/_vercel/")) pageErrors.push(`console: ${message.text().slice(0, 300)}`);
  });
  await page.goto("/mentor");
  await expect(page.locator("#mentor-editor")).toBeVisible({ timeout: 15_000 }).catch(() => {
    throw new Error(`The mentor page did not render: ${pageErrors.join(" | ") || "no page error"}`);
  });
  await page.getByLabel("Mode").selectOption("ari");
  await page.locator("#mentor-editor").fill("In two sentences: how should I start learning to write good prompts at work?");

  const started = Date.now();
  const [response] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith("/api/answerByAi"), { timeout: 70_000 }),
    page.getByRole("button", { name: "Ask the AI Mentor" }).click(),
  ]);
  const elapsed = Date.now() - started;
  expect(response.status()).toBe(200);
  const { answer } = (await response.json()) as { answer: string };
  expect(answer).not.toMatch(/^Sorry — the mentor service had an error/);
  expect(answer).not.toBe("No answer returned.");
  expect(answer.trim().length).toBeGreaterThan(20);
  // The rendered answer replaces the placeholder.
  await expect(page.getByText("Ask something to get started.")).toHaveCount(0);
  test.info().annotations.push({ type: "live", description: `HTTP 200, ${answer.length} characters, ${elapsed} ms` });
  console.log(`AI Mentor live check: HTTP 200, ${answer.length} characters, ${elapsed} ms`);
  expect(pageErrors).toEqual([]);
  await context.close();
});
