import { describe, expect, it } from "vitest";
import { emailName, parseUsername } from "../../lib/profile/publicIdentity";
import { authorLabel, toPublicComment, toPublicPorch } from "../../lib/porch/public";

describe("public identity (migration 0500)", () => {
  it("accepts and lower-cases valid usernames, clears on empty, rejects the rest", () => {
    expect(parseUsername("  Slavo.Popovic ")).toBe("slavo.popovic");
    expect(parseUsername("ab_c-1")).toBe("ab_c-1");
    expect(parseUsername("")).toBeNull();
    expect(parseUsername(null)).toBeNull();
    for (const bad of ["ab", ".abc", "abc-", "has space", "émile", "a".repeat(31), 42, undefined, {}]) {
      expect(parseUsername(bad)).toBeUndefined();
    }
  });

  it("names a learner without a username by the part of their email before the @", () => {
    expect(emailName("slavo.popovic@example.test")).toBe("slavo.popovic");
    expect(emailName("@example.test")).toBeNull();
    expect(emailName(null)).toBeNull();
  });

  it("labels authors, the viewer's own posts, and rows without an account", () => {
    expect(authorLabel("ana")).toBe("ana");
    expect(authorLabel("ana", true)).toBe("ana (you)");
    expect(authorLabel(null)).toBe("Community learner");
  });

  it("passes the author's display fields through and nothing else", () => {
    const porch = toPublicPorch({ new_id: "p", created_at: "2026-12-22", text: "t", source: "s", like_count: 1, author_name: "ana", author_email: null });
    expect(porch).toMatchObject({ authorName: "ana", authorEmail: null });
    const comment = toPublicComment({ id: "c", message: "m", sourceId: "p", author_name: "ben", author_email: "ben@example.test", userInfo: "x" } as never);
    expect(comment).toEqual({ id: "c", message: "m", sourceId: "p", created_at: null, isMine: false, authorName: "ben", authorEmail: "ben@example.test" });
  });
});
