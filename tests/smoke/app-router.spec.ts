import { expect, test, type Page } from "@playwright/test";
import { academies, tracks } from "../../lib/learning/catalog";

const catalogRoutes = ["/academies", ...academies.map((a) => `/academies/${a.slug}`), ...tracks.map((t) => `/tracks/${t.slug}`)];

for (const route of catalogRoutes) {
  test(`App Router ${route} renders`, async ({ request }) => {
    const response = await request.get(route);
    expect(response.status()).toBe(200);
    const html = await response.text();
    expect(html).toContain('<html lang="en"');
    expect(html).not.toMatch(/learningwar/i);
  });
}

for (const route of ["/academies/not-an-academy", "/tracks/not-a-track", "/tracks/coding-and-technology"]) {
  test(`${route} is a 404`, async ({ request }) => {
    expect((await request.get(route)).status()).toBe(404);
  });
}

test("track availability is labeled honestly", async ({ page }) => {
  await page.goto("/tracks/ai-from-zero");
  await expect(page.getByText("Preview: progress not saved").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Try the Day 1 preview" })).toHaveAttribute("href", "/learn/ai-from-zero/day-1");

  await page.goto("/tracks/python");
  await expect(page.getByText("Coming soon").first()).toBeVisible();
  await expect(page.getByText("Coding required").first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Day 1 preview/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login?next=%2Ftracks%2Fpython");

  await page.goto("/tracks/ai-for-finance");
  await expect(page.getByText("No code").first()).toBeVisible();
});

test("academy pages list their tracks, coding requirements and outcomes", async ({ page }) => {
  await page.goto("/academies/software-engineering");
  await expect(page.getByRole("heading", { level: 1, name: "Software Engineering" })).toBeVisible();
  for (const name of ["JavaScript & Web Development", "Python Programming", "AI for Software Engineers", "Build & Launch"]) {
    await expect(page.getByRole("heading", { level: 3, name })).toBeVisible();
  }
  await expect(page.getByText("Every track involves writing code.")).toBeVisible();
  await expect(page.getByText("Example project:").first()).toBeVisible();
});

async function basicA11y(page: Page) {
  expect(await page.locator("html").getAttribute("lang")).toBe("en");
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("main")).toHaveCount(1);
  const unnamed = await page.evaluate(() =>
    [...document.querySelectorAll("a, button")]
      .filter((el) => (el as HTMLElement).offsetParent !== null)
      .filter((el) => !(el.getAttribute("aria-label") || el.textContent?.trim() || el.querySelector("img[alt]:not([alt=''])")))
      .map((el) => el.outerHTML.slice(0, 120)),
  );
  expect(unnamed).toEqual([]);
  expect(await page.locator("img:not([alt])").count()).toBe(0);
  const headingOrder = await page.evaluate(() => [...document.querySelectorAll("main h1, main h2, main h3")].map((h) => Number(h.tagName[1])));
  for (let i = 1; i < headingOrder.length; i += 1) expect(headingOrder[i] - headingOrder[i - 1]).toBeLessThanOrEqual(1);
}

for (const route of ["/academies", "/academies/ai-for-everyone", "/tracks/ai-from-zero", "/tracks/automate-your-workflow"]) {
  test(`${route} is usable on mobile and desktop`, async ({ page }) => {
    for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
      await page.setViewportSize(viewport);
      await page.goto(route);
      await basicA11y(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await expect(page.locator("header").first()).toBeVisible();
      await expect(page.locator("footer")).toBeVisible();
      const name = route.replace(/\//g, "_").replace(/^_/, "") || "home";
      await page.screenshot({ path: `test-results/phase-01a/${name}-${viewport.width}.png`, fullPage: true });
    }
  });
}

test("App Router pages use the shared fonts and tokens", async ({ page }) => {
  await page.goto("/academies");
  const body = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
  expect(body.toLowerCase()).toContain("geist");
  const h1 = await page.evaluate(() => getComputedStyle(document.querySelector("h1") as Element).fontFamily);
  expect(h1.toLowerCase()).toContain("dm serif");
  expect(await page.evaluate(() => getComputedStyle(document.querySelector("main") as Element).backgroundColor)).toBe("rgb(247, 249, 252)");
});

test("the Learn nav item is active on catalog pages and /learn links to the catalog", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/academies");
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Learn" })).toHaveAttribute("aria-current", "page");
  await page.goto("/learn");
  await page.getByRole("link", { name: "Browse all academies and tracks" }).click();
  await expect(page).toHaveURL(/\/academies$/);
});
