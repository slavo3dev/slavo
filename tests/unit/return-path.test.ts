import { describe, expect, it } from "vitest";
import { absoluteReturnUrl, loginHref, safeReturnPath } from "../../lib/auth/returnPath";

describe("safe return paths after sign-in", () => {
  it("accepts same-site paths with query and hash", () => {
    expect(safeReturnPath("/porch/abc-123")).toBe("/porch/abc-123");
    expect(safeReturnPath("/tracks/ai-for-marketing?ref=nav#outcomes")).toBe("/tracks/ai-for-marketing?ref=nav#outcomes");
    expect(safeReturnPath(["/academies", "/evil"])).toBe("/academies");
  });

  it.each([
    "https://evil.example/phish",
    "http://evil.example",
    "//evil.example/path",
    "///evil.example",
    "/\\evil.example",
    "\\\\evil.example",
    "javascript:alert(1)",
    "data:text/html,hi",
    "porch",
    " /porch",
    "/porch\n/evil",
    "/\t/evil.example",
    "%2F%2Fevil.example",
    "",
    "/" + "a".repeat(600),
  ])("rejects %j", (value) => {
    expect(safeReturnPath(value)).toBe("/");
  });

  it("rejects non-strings and uses the fallback", () => {
    expect(safeReturnPath(undefined)).toBe("/");
    expect(safeReturnPath(42)).toBe("/");
    expect(safeReturnPath({ toString: () => "/porch" })).toBe("/");
    expect(safeReturnPath(null, "/academies")).toBe("/academies");
  });

  it("never returns to auth pages or API routes", () => {
    for (const path of ["/login", "/login?next=/porch", "/auth/login", "/api/notifications", "/update-password", "/LOGIN"]) {
      expect(safeReturnPath(path), path).toBe("/");
    }
    expect(safeReturnPath("/loginhelp")).toBe("/loginhelp");
  });

  it("keeps encoded slashes inside the path instead of treating them as a host", () => {
    expect(safeReturnPath("/%2F%2Fevil.example")).toBe("/%2F%2Fevil.example");
  });

  it("builds login links and absolute same-origin URLs", () => {
    expect(loginHref("/porch/42")).toBe("/login?next=%2Fporch%2F42");
    expect(loginHref("/")).toBe("/login");
    expect(loginHref("https://evil.example")).toBe("/login");
    expect(absoluteReturnUrl("/tracks/python", "https://www.slavo.io")).toBe("https://www.slavo.io/tracks/python");
    expect(absoluteReturnUrl("//evil.example", "https://www.slavo.io")).toBe("https://www.slavo.io/");
  });
});
