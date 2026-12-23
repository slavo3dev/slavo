import { describe, expect, it } from "vitest";
import { createChunks, stringToBase64URL } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toPublicSource } from "../../lib/sources/public";
import { getVerifiedUser, requireLearner, requireUser, sameEmail } from "../../lib/auth/server";
import type { IdentityDeps, TokenCheck } from "../../lib/auth/requestIdentity";
import { readCookieSession } from "../../lib/auth/cookieSession";
import { AUTH_COOKIE_NAME } from "../../lib/supabase/config";
import { authCallbackUrl } from "../../lib/auth/returnPath";
import { parseContact } from "../../lib/contact/parse";
import { createGetHandler, createWriteHandler, parsePorchSourceId, parseResourceSourceId } from "../../lib/comments/handlers";
import { cleanHttpUrl, cleanIds, cleanText, toPublicComment, toPublicPorch } from "../../lib/porch/public";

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

const TOKENS: Record<string, TokenCheck> = {
  "token-ana": { ok: true, user: { id: "ana", email: "ana@example.test" } },
  "token-ben": { ok: true, user: { id: "ben", email: "ben@example.test" } },
  "token-noemail": { ok: true, user: { id: "x", email: null } },
};

/** A real cookie, as the browser client writes it (base64url JSON, chunked when large). */
function sessionCookie(accessToken: string, padding = 0): string {
  const value = `base64-${stringToBase64URL(JSON.stringify({ access_token: accessToken, refresh_token: "r", padding: "x".repeat(padding) }))}`;
  return createChunks(AUTH_COOKIE_NAME, value).map((chunk) => `${chunk.name}=${chunk.value}`).join("; ");
}

function deps(seen: string[] = []): IdentityDeps {
  return {
    verifyAccessToken: async (token) => {
      seen.push(token);
      return TOKENS[token] ?? { ok: false, reason: "invalid" };
    },
    readCookieSession,
    allowedOrigins: ["https://slavo.io"],
  };
}

const client = (token: string) => ({ token }) as unknown as SupabaseClient;

describe("cookie sessions (@supabase/ssr)", () => {
  it("reads the access token from the session cookie, chunked or not, with no network call", async () => {
    expect(await readCookieSession(sessionCookie("token-ana"))).toEqual({ accessToken: "token-ana" });
    const chunked = sessionCookie("token-ana", 9000);
    expect(chunked).toContain(`${AUTH_COOKIE_NAME}.1=`);
    expect(await readCookieSession(`other=1; ${chunked}`)).toEqual({ accessToken: "token-ana" });
  });

  it("is anonymous without a session cookie, and invalid (never anonymous) with a corrupt one", async () => {
    expect(await readCookieSession("theme=dark; sb-slavo-authx=1")).toBeNull();
    expect(await readCookieSession(`${AUTH_COOKIE_NAME}=base64-%%%`)).toEqual({ accessToken: "" });
    expect(await readCookieSession(`${AUTH_COOKIE_NAME}=${stringToBase64URL("{}")}`)).toEqual({ accessToken: "" });
  });
});

describe("API route identity (Phase 02B.1)", () => {
  it("answers 401 with no credentials and never touches the database", async () => {
    const res = fakeRes();
    let made = 0;
    expect(await requireLearner({ method: "POST", headers: {} }, res as never, deps(), () => { made += 1; return client("x"); })).toBeNull();
    expect(res.statusCode).toBe(401);
    expect(made).toBe(0);
  });

  it("verifies a bearer token and hands the route a client scoped to that token only", async () => {
    const res = fakeRes();
    const learner = await requireLearner({ method: "POST", headers: { authorization: "Bearer token-ana", "x-user-email": "ben@example.test" } }, res as never, deps(), client);
    expect(learner?.user).toEqual({ id: "ana", email: "ana@example.test" });
    expect(learner?.source).toBe("bearer");
    expect((learner?.db as unknown as { token: string }).token).toBe("token-ana");
  });

  it("accepts the web cookie session for reads, and for writes from the site itself", async () => {
    const cookie = sessionCookie("token-ben");
    expect((await requireLearner({ method: "GET", headers: { cookie } }, fakeRes() as never, deps(), client))?.source).toBe("cookie");
    const sameHost = await requireLearner({ method: "POST", headers: { cookie, origin: "http://localhost:3200", host: "localhost:3200" } }, fakeRes() as never, deps(), client);
    expect(sameHost?.user.id).toBe("ben");
    const listed = await requireLearner({ method: "DELETE", headers: { cookie, origin: "https://slavo.io", host: "internal:3000" } }, fakeRes() as never, deps(), client);
    expect(listed?.user.id).toBe("ben");
  });

  it("refuses cookie-only writes from another site (CSRF) with 403", async () => {
    const cookie = sessionCookie("token-ben");
    for (const headers of [
      { cookie, origin: "https://evil.example", host: "slavo.io" },
      { cookie, origin: "null", host: "slavo.io" },
      { cookie, host: "slavo.io" },
      { cookie, host: "slavo.io", "sec-fetch-site": "cross-site" },
    ]) {
      const res = fakeRes();
      expect(await requireLearner({ method: "POST", headers }, res as never, deps(), client)).toBeNull();
      expect(res.statusCode, JSON.stringify(headers)).toBe(403);
      expect(res.body).toMatchObject({ code: "cross_site_request" });
    }
  });

  it("never falls back to the cookie when the bearer token is invalid, and rejects conflicting identities", async () => {
    const cookie = sessionCookie("token-ana");
    const invalid = fakeRes();
    expect(await requireLearner({ method: "GET", headers: { authorization: "Bearer forged", cookie } }, invalid as never, deps(), client)).toBeNull();
    expect(invalid.statusCode).toBe(401);
    expect(invalid.body).toMatchObject({ code: "invalid_token" });

    const conflict = fakeRes();
    expect(await requireLearner({ method: "GET", headers: { authorization: "Bearer token-ben", cookie } }, conflict as never, deps(), client)).toBeNull();
    expect(conflict.body).toMatchObject({ code: "conflicting_credentials" });

    const corrupt = fakeRes();
    expect(await requireLearner({ method: "GET", headers: { cookie: `${AUTH_COOKIE_NAME}=garbage` } }, corrupt as never, deps(), client)).toBeNull();
    expect(corrupt.body).toMatchObject({ code: "invalid_session" });
  });

  it("verifies once when the web app sends its cookie session's own token as the bearer", async () => {
    const seen: string[] = [];
    const learner = await requireLearner({ method: "POST", headers: { authorization: "Bearer token-ana", cookie: sessionCookie("token-ana") } }, fakeRes() as never, deps(seen), client);
    expect(learner?.source).toBe("bearer");
    expect(seen).toEqual(["token-ana"]);
  });

  it("requires an account with an email, and treats a rejected credential as no viewer on public reads", async () => {
    const res = fakeRes();
    expect(await requireUser({ method: "POST", headers: { authorization: "Bearer token-noemail" } }, res as never, deps())).toBeNull();
    expect(res.statusCode).toBe(401);
    expect(await getVerifiedUser({ method: "GET", headers: { authorization: "Bearer forged" } }, deps())).toBeNull();
    expect(await getVerifiedUser({ method: "GET", headers: { authorization: "Bearer token-ana" } }, deps())).toEqual({ id: "ana", email: "ana@example.test" });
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

  it("validates ids", async () => {
    expect(parseResourceSourceId("12")).toBe(12);
    expect(parseResourceSourceId("12abc")).toBeNull();
    expect(parseResourceSourceId("-1")).toBeNull();
    expect(parsePorchSourceId("x".repeat(65))).toBeNull();
    expect(cleanIds(["3", 4, "4", 0, -2, "1e3", 2.5, "9".repeat(19), null], 10)).toEqual([3, 4]);
    expect(cleanIds([1, 2, 3], 2)).toEqual([1, 2]);
    expect(cleanIds("1,2", 5)).toEqual([]);
    const res = fakeRes();
    await createGetHandler({ table: "comments", parseSourceId: parseResourceSourceId })({ method: "GET", headers: {}, query: { sourceId: "abc" } } as never, res as never);
    expect(res.statusCode).toBe(400);
  });
});

describe("public Porch, comment and resource shapes", () => {
  it("carry display fields, a count and the viewer's own flags only", () => {
    const row = { new_id: 7, created_at: "2026-12-01T10:00:00Z", text: "Learned closures", source: "https://example.com", like_count: 2, email: "author@example.com", likes: ["fan@example.com"] };
    const guest = toPublicPorch(row);
    expect(guest).toEqual({ new_id: "7", created_at: row.created_at, text: row.text, source: row.source, likesCount: 2, likedByMe: false, isMine: false, authorName: null, authorEmail: null });
    expect(JSON.stringify(guest)).not.toContain("@");
    expect(toPublicPorch(row, { mine: true, liked: true })).toMatchObject({ isMine: true, likedByMe: true });
    expect(toPublicPorch({ ...row, like_count: -1 }).likesCount).toBe(0);
  });

  it("comments carry only the author's display fields, never the raw email column", () => {
    const comment = toPublicComment({ id: 3, message: "Nice", sourceId: 7, created_at: null, userInfo: "author@example.com" } as never, true);
    expect(comment).toEqual({ id: "3", message: "Nice", sourceId: "7", created_at: null, isMine: true, authorName: null, authorEmail: null });
  });

  it("resources carry a like count and the viewer's own flag, never emails", () => {
    const row = { id: "12", text: "Great course", source: "https://example.com", category: "AI", like: 2, email: "author@example.com" };
    const guest = toPublicSource(row as never);
    expect(guest).toEqual({ id: 12, text: "Great course", source: "https://example.com", category: "AI", likesCount: 2, likedByMe: false });
    expect(JSON.stringify(guest)).not.toContain("@");
    expect(toPublicSource(row as never, true).likedByMe).toBe(true);
  });

  it("validates text and links", () => {
    expect(cleanText("  hi  ", 10)).toBe("hi");
    expect(cleanText("   ", 10)).toBeNull();
    expect(cleanText("x".repeat(11), 10)).toBeNull();
    expect(cleanHttpUrl("https://example.com/a")).toBe("https://example.com/a");
    expect(cleanHttpUrl("javascript:alert(1)")).toBeNull();
    expect(cleanHttpUrl("not a url")).toBeNull();
  });
});

describe("contact form and auth links", () => {
  it("accepts only complete, bounded contact messages", () => {
    const ok = { email: "a@example.test", name: "Ana", subject: "Hi", department: "Support", message: "Hello" };
    expect(parseContact(ok)).toEqual(ok);
    expect(parseContact({ ...ok, email: "not-an-email" })).toBeNull();
    expect(parseContact({ ...ok, name: " " })).toBeNull();
    expect(parseContact({ ...ok, message: "x".repeat(5001) })).toBeNull();
    expect(parseContact({ ...ok, subject: 5 })).toBeNull();
    expect(parseContact([ok])).toBeNull();
    expect(parseContact(null)).toBeNull();
  });

  it("sends OAuth and email links back through /auth/callback with a safe return path", () => {
    expect(authCallbackUrl("https://slavo.io", "/tracks/ai?x=1")).toBe("https://slavo.io/auth/callback?next=%2Ftracks%2Fai%3Fx%3D1");
    expect(authCallbackUrl("https://slavo.io")).toBe("https://slavo.io/auth/callback");
    expect(authCallbackUrl("https://slavo.io", "//evil.example")).toBe("https://slavo.io/auth/callback");
    expect(authCallbackUrl("https://slavo.io", "/api/x")).toBe("https://slavo.io/auth/callback");
    expect(authCallbackUrl("https://slavo.io", undefined, "recovery")).toBe("https://slavo.io/auth/callback?type=recovery");
  });
});
