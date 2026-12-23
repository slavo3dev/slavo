import { expect, type Page } from "@playwright/test";

/**
 * Plays the current player step the way a learner would: answers each
 * knowledge check (trying options until it's right or explained), ticks the
 * criteria, reveals and rates every flashcard and writes the prompts. The
 * test never knows the answers: they stay on the server.
 */
export async function doStep(page: Page) {
  const player = page.getByTestId("player");
  const checks = player.getByTestId("knowledge-check");
  for (let index = 0; index < (await checks.count()); index += 1) {
    const check = checks.nth(index);
    const radios = check.getByRole("radio");
    for (let option = 0; option < (await radios.count()); option += 1) {
      const button = check.getByRole("button", { name: /^(Check answer|Try again)$/ });
      if ((await button.count()) === 0) break;
      if (await radios.nth(option).isDisabled()) break;
      await radios.nth(option).check();
      await button.click();
      await expect(check.getByRole("button", { name: "Checking…" })).toHaveCount(0);
      await expect(check.getByRole("status")).toContainText(/\w/);
    }
  }
  const boxes = player.locator("fieldset input[type=checkbox]");
  for (let index = 0; index < (await boxes.count()); index += 1) await boxes.nth(index).check();
  const show = player.getByRole("button", { name: "Show answer" });
  while ((await show.count()) > 0) await show.first().click();
  const remembered = player.getByRole("button", { name: "I remembered" });
  for (let index = 0; index < (await remembered.count()); index += 1) await remembered.nth(index).click();
  const texts = player.locator("textarea");
  for (let index = 0; index < (await texts.count()); index += 1) await texts.nth(index).fill("I practised this on a real task and will add a human review step before I share AI output.");
}

/** Plays from the current step to the completion summary. */
export async function playToEnd(page: Page, maxSteps = 40) {
  const player = page.getByTestId("player");
  for (let step = 0; step < maxSteps; step += 1) {
    if ((await player.getAttribute("data-step")) === "complete") return;
    await doStep(page);
    const next = player.getByRole("button", { name: /^(Continue|Finish)$/ });
    await expect(next).toBeEnabled();
    await next.click();
  }
  await expect(player).toHaveAttribute("data-step", "complete");
}
