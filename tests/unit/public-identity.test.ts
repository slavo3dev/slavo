import { describe, expect, it } from "vitest";
import { displayNameFor, parseUsername } from "../../lib/profile/publicIdentity";
import { authorLabel, toPublicComment, toPublicPorch } from "../../lib/porch/public";

describe("public identity (migrations 0500 and 0600)", () => {
  it("accepts and lower-cases valid usernames, clears on empty, rejects the rest", () => {
    expect(parseUsername("  Slavo.Popovic ")).toBe("slavo.popovic");
    expect(parseUsername("ab_c-1")).toBe("ab_c-1");
    expect(parseUsername("")).toBeNull();
    expect(parseUsername(null)).toBeNull();
    for (const bad of ["ab", ".abc", "abc-", "has space", "émile", "a".repeat(31), 42, undefined, {}]) {
      expect(parseUsername(bad)).toBeUndefined();
    }
  });

  it("names a learner by their username, else Community learner (never part of their email)", () => {
    expect(displayNameFor("ana")).toBe("ana");
    expect(displayNameFor(null)).toBe("Community learner");
    expect(displayNameFor("")).toBe("Community learner");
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
