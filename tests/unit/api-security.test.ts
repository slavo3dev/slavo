import { toPublicSource } from "../../lib/sources/public";
import { describe, expect, it } from "vitest";
import type { User } from "@supabase/supabase-js";
import { bearerToken, getVerifiedUser, requireUser, sameEmail } from "../../lib/auth/server";
import { createGetHandler, createWriteHandler, parsePorchSourceId, parseResourceSourceId } from "../../lib/comments/handlers";
import {
  cleanHttpUrl,
  cleanText,
  toggleLike,
  toPublicComment,
  toPublicPorch,
} from "../../lib/porch/public";

function fakeRes() {
  const res = {
    statusCode: 0,
    body: undefined as unknown,
    headers: {} as Record<string, string>,
    status(code: number) {
      res.statusCode = code;
      return res;
    },
    json(body: unknown) {
      res.body = body;
      return res;
    },
    setHeader(name: string, value: string) {
      res.headers[name.toLowerCase()] = value;
      return res;
    },
  };
  return res;
}

const user = { id: "user-1", email: "learner@example.com" } as User;

describe("session-derived identity", () => {
  it("parses only well-formed bearer tokens", () => {
    expect(bearerToken("Bearer abc.def")).toBe("abc.def");
    expect(bearerToken("bearer abc")).toBe("abc");
    expect(bearerToken(["Bearer first", "Bearer second"])).toBe("first");
    expect(bearerToken("Basic abc")).toBeNull();
    expect(bearerToken("Bearer")).toBeNull();
    expect(bearerToken("Bearer a b")).toBeNull();
    expect(bearerToken(undefined)).toBeNull();
  });

  it("verifies the token and never trusts a client-supplied email", async () => {
    const seen: string[] = [];
    const verify = async (token: string) => {
      seen.push(token);
      return token === "good" ? user : null;
    };
    expect(await getVerifiedUser({ headers: { authorization: "Bearer good" } }, verify)).toBe(user);
    expect(await getVerifiedUser({ headers: { authorization: "Bearer forged", "x-user-email": "victim@example.com" } }, verify)).toBeNull();
    expect(await getVerifiedUser({ headers: {} }, verify)).toBeNull();
    expect(seen).toEqual(["good", "forged"]);
  });

  it("answers 401 without a verified user", async () => {
    const res = fakeRes();
    expect(await requireUser({ headers: {} }, res as never, async () => user)).toBeNull();
    expect(res.statusCode).toBe(401);

    const failing = fakeRes();
    expect(await requireUser({ headers: { authorization: "Bearer x" } }, failing as never, async () => { throw new Error("network"); })).toBeNull();
    expect(failing.statusCode).toBe(401);

    const ok = fakeRes();
    expect(await requireUser({ headers: { authorization: "Bearer x" } }, ok as never, async () => user)).toBe(user);
    expect(ok.statusCode).toBe(0);
  });

  it("compares emails case-insensitively and never matches missing values", () => {
    expect(sameEmail("A@Example.com", "a@example.com ")).toBe(true);
    expect(sameEmail(null, null)).toBe(false);
    expect(sameEmail("", "")).toBe(false);
  });

  it("rejects comment writes without a session before touching the database", async () => {
    const handler = createWriteHandler({ table: "porch-comments", parseSourceId: parsePorchSourceId });
    for (const method of ["POST", "PUT", "DELETE"]) {
      const res = fakeRes();
      await handler({ method, headers: {}, query: { id: "1" }, body: { message: "hi", userInfo: "victim@example.com", sourceId: "1" } } as never, res as never);
      expect(res.statusCode, method).toBe(401);
    }
    const res = fakeRes();
    await handler({ method: "PATCH", headers: {}, query: {}, body: {} } as never, res as never);
    expect(res.statusCode).toBe(405);
  });

  it("validates comment source ids", async () => {
    expect(parseResourceSourceId("12")).toBe(12);
    expect(parseResourceSourceId("12abc")).toBeNull();
    expect(parseResourceSourceId("-1")).toBeNull();
    expect(parsePorchSourceId("x".repeat(65))).toBeNull();
    const res = fakeRes();
    await createGetHandler({ table: "comments", parseSourceId: parseResourceSourceId })({ method: "GET", headers: {}, query: { sourceId: "abc" } } as never, res as never);
    expect(res.statusCode).toBe(400);
  });
});

describe("public Porch and comment shapes", () => {
  const row = {
    new_id: 7,
    created_at: "2026-12-01T10:00:00Z",
    text: "Learned closures",
    source: "https://example.com",
    email: "author@example.com",
    likes: ["fan@example.com", "Learner@Example.com", 42],
  };

  it("never exposes author or liker emails", () => {
    const guest = toPublicPorch(row);
    expect(JSON.stringify(guest)).not.toContain("@");
    expect(guest).toEqual({
      new_id: "7",
      created_at: row.created_at,
      text: row.text,
      source: row.source,
      likesCount: 2,
      likedByMe: false,
      isMine: false,
    });
    expect(Object.keys(guest)).not.toContain("email");
    expect(Object.keys(guest)).not.toContain("likes");
  });

  it("computes viewer flags only from the verified email", () => {
    expect(toPublicPorch(row, "learner@example.com")).toMatchObject({ likedByMe: true, isMine: false });
    expect(toPublicPorch(row, "AUTHOR@example.com")).toMatchObject({ isMine: true, likedByMe: false });
  });

  it("toggles only the viewer's own like", () => {
    expect(toggleLike(["a@x.io", "me@x.io"], "ME@x.io")).toEqual(["a@x.io"]);
    expect(toggleLike(["a@x.io"], "me@x.io")).toEqual(["a@x.io", "me@x.io"]);
    expect(toggleLike(null, "me@x.io")).toEqual(["me@x.io"]);
  });

  it("strips comment author emails", () => {
    const comment = toPublicComment({ id: 3, message: "Nice", sourceId: 7, created_at: null, userInfo: "author@example.com" }, "author@example.com");
    expect(comment).toEqual({ id: "3", message: "Nice", sourceId: "7", created_at: null, isMine: true });
    expect(JSON.stringify(toPublicComment({ id: 3, userInfo: "author@example.com" }))).not.toContain("@");
  });

  it("validates text and links", () => {
    expect(cleanText("  hi  ", 10)).toBe("hi");
    expect(cleanText("   ", 10)).toBeNull();
    expect(cleanText("x".repeat(11), 10)).toBeNull();
    expect(cleanText(5, 10)).toBeNull();
    expect(cleanHttpUrl("https://example.com/a")).toBe("https://example.com/a");
    expect(cleanHttpUrl("javascript:alert(1)")).toBeNull();
    expect(cleanHttpUrl("ftp://example.com")).toBeNull();
    expect(cleanHttpUrl("not a url")).toBeNull();
  });
});

describe("Free Resources public shape", () => {
  it("returns a like count and the viewer's own flag, never emails", () => {
    const row = { id: "12", text: "Great course", source: "https://example.com", category: "AI", email: "author@example.com", likes: ["fan@example.com", "Learner@Example.com"] };
    const guest = toPublicSource(row);
    expect(guest).toEqual({ id: 12, text: "Great course", source: "https://example.com", category: "AI", likesCount: 2, likedByMe: false });
    expect(JSON.stringify(guest)).not.toContain("@");
    expect(toPublicSource(row, "learner@example.com").likedByMe).toBe(true);
  });
});
