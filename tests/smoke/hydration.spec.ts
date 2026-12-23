import { expect, test } from "@playwright/test";

/**
 * Pages rendered on the server (in UTC, as on Vercel) must hydrate cleanly in a browser in
 * another time zone and locale. Before 23 Dec, dates formatted in the browser's zone made React
 * report error #418 on / and /porch in production. One zone behind UTC and one far ahead put
 * dates on a different calendar day either way.
 */
for (const zone of [{ timezoneId: "America/Los_Angeles", locale: "en-US" }, { timezoneId: "Pacific/Kiritimati", locale: "de-DE" }]) {
  test.describe(zone.timezoneId, () => {
    test.use(zone);
    for (const path of ["/", "/porch", "/blog", "/porch/00000000-0000-4000-8000-000000000001"]) {
      test(`${path} hydrates without a mismatch`, async ({ page }) => {
        const errors: string[] = [];
        page.on("console", (message) => {
          if (message.type() === "error" && !/_vercel|speed-insights/.test(message.text())) errors.push(message.text());
        });
        page.on("pageerror", (error) => errors.push(String(error)));
        const response = await page.goto(path, { waitUntil: "networkidle" });
        expect(response?.status(), path).toBeLessThan(400);
        expect(errors.filter((text) => /#418|#423|#425|hydrat/i.test(text))).toEqual([]);
      });
    }
  });
}
