import { expect, test, type Page } from "@playwright/test";

/** Phase 02B.1 auth screens: the sign-in link notice and the sign-out page, at 390 px and 1440 px. */
const SHOTS = "test-results/phase-02b1";

async function noOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

async function labelledAndNamed(page: Page) {
  expect(await page.locator("html").getAttribute("lang")).toBe("en");
  await expect(page.locator("h1")).toHaveCount(1);
  const unlabeled = await page.evaluate(() =>
    [...document.querySelectorAll("form input:not([type=hidden]):not([type=checkbox])")]
      .filter((el) => !(el.id && document.querySelector(`label[for="${el.id}"]`)) && !el.closest("label") && !el.getAttribute("aria-label"))
      .map((el) => el.outerHTML.slice(0, 100)),
  );
  expect(unlabeled).toEqual([]);
  const unnamed = await page.evaluate(() =>
    [...document.querySelectorAll("main a, main button, form button")]
      .filter((el) => (el as HTMLElement).offsetParent !== null)
      .filter((el) => !(el.getAttribute("aria-label") || el.textContent?.trim()))
      .map((el) => el.outerHTML.slice(0, 100)),
  );
  expect(unnamed).toEqual([]);
}

for (const width of [390, 1440]) {
  test(`a failed sign-in link explains itself on the sign-in page (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/auth/callback?code=not-a-real-code");
    await expect(page).toHaveURL(/\/login\?error=link$/);
    await expect(page.getByText("That sign-in link has expired or was already used.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Sign in", level: 1 })).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
    await labelledAndNamed(page);
    await noOverflow(page);
    await page.screenshot({ path: `${SHOTS}/login-link-error-${width}.png`, fullPage: false });
  });

  test(`signing out lands on the home page (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/auth/logout");
    await expect(page).toHaveURL(/\/$/);
    await noOverflow(page);
  });
}

test("the old /auth/login link goes to the sign-in page", async ({ page }) => {
  await page.goto("/auth/login");
  await expect(page).toHaveURL(/\/login$/);
});

test("sign-out and auth callbacks are never cached and refuse other sites", async ({ request }) => {
  const callback = await request.get("/auth/callback", { maxRedirects: 0 });
  expect(callback.status()).toBe(303);
  expect(callback.headers()["cache-control"]).toContain("no-store");
  expect((await request.post("/auth/signout", { headers: { origin: "https://evil.example", cookie: "sb-slavo-auth=base64-e30" }, maxRedirects: 0 })).status()).toBe(403);
});
