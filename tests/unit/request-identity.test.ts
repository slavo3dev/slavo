import { describe, expect, it } from "vitest";
import { fromFetchRequest, fromNodeRequest, resolveRequestIdentity, tokenLooksExpired, type IdentityDeps, type TokenCheck } from "lib/auth/requestIdentity";

const USERS: Record<string, TokenCheck> = {
  "token-ana": { ok: true, user: { id: "ana", email: "ana@example.test" } },
  "token-ben": { ok: true, user: { id: "ben", email: "ben@example.test" } },
  "token-expired": { ok: false, reason: "expired" },
};

function deps(cookieToken?: string): IdentityDeps {
  return {
    verifyAccessToken: async (token) => USERS[token] ?? { ok: false, reason: "invalid" },
    readCookieSession: async (cookie) => (cookie.includes("sb-session") && cookieToken ? { accessToken: cookieToken } : null),
    allowedOrigins: ["https://slavo.io"],
  };
}

function request(method: string, headers: Record<string, string>): Request {
  return new Request("https://slavo.io/api/x", { method, headers });
}

describe("verified request identity", () => {
  it("is anonymous with no credentials", async () => {
    expect(await resolveRequestIdentity(fromFetchRequest(request("GET", {})), deps())).toEqual({ status: "anonymous" });
  });

  it("verifies a bearer token (mobile and today's routes)", async () => {
    const identity = await resolveRequestIdentity(fromFetchRequest(request("POST", { authorization: "Bearer token-ana" })), deps());
    expect(identity).toEqual({ status: "verified", user: { id: "ana", email: "ana@example.test" }, source: "bearer", accessToken: "token-ana" });
  });

  it("rejects malformed, invalid and expired bearer tokens, and never falls back to the cookie", async () => {
    const cases: [string, string][] = [
      ["Basic abc", "malformed_authorization"],
      ["Bearer", "malformed_authorization"],
      ["Bearer a b", "malformed_authorization"],
      ["Bearer token-unknown", "invalid_token"],
      ["Bearer token-expired", "expired_token"],
    ];
    for (const [header, reason] of cases) {
      // A valid cookie session for the same app is present, and must be ignored.
      const identity = await resolveRequestIdentity(fromFetchRequest(request("GET", { authorization: header, cookie: "sb-session=1" })), deps("token-ana"));
      expect(identity, header).toEqual({ status: "rejected", reason, httpStatus: 401 });
    }
  });

  it("rejects conflicting bearer and cookie identities", async () => {
    const conflicting = await resolveRequestIdentity(fromFetchRequest(request("GET", { authorization: "Bearer token-ana", cookie: "sb-session=1" })), deps("token-ben"));
    expect(conflicting).toMatchObject({ status: "rejected", reason: "conflicting_credentials" });
    const staleCookie = await resolveRequestIdentity(fromFetchRequest(request("GET", { authorization: "Bearer token-ana", cookie: "sb-session=1" })), deps("token-expired"));
    expect(staleCookie).toMatchObject({ status: "rejected", reason: "conflicting_credentials" });
    const same = await resolveRequestIdentity(fromFetchRequest(request("POST", { authorization: "Bearer token-ana", cookie: "sb-session=1" })), deps("token-ana"));
    expect(same).toMatchObject({ status: "verified", source: "bearer" });
  });

  it("rejects multiple Authorization headers from Node requests", async () => {
    const identity = await resolveRequestIdentity(fromNodeRequest({ method: "GET", headers: { authorization: ["Bearer token-ana", "Bearer token-ben"] } }), deps());
    expect(identity).toMatchObject({ status: "rejected", reason: "malformed_authorization" });
  });

  it("uses the cookie session when there's no bearer token, and rejects a bad one", async () => {
    expect(await resolveRequestIdentity(fromFetchRequest(request("GET", { cookie: "sb-session=1" })), deps("token-ben"))).toMatchObject({ status: "verified", source: "cookie", user: { id: "ben" } });
    expect(await resolveRequestIdentity(fromFetchRequest(request("GET", { cookie: "sb-session=1" })), deps("token-expired"))).toEqual({ status: "rejected", reason: "invalid_session", httpStatus: 401 });
  });

  it("requires a same-origin request for cookie-authenticated mutations (CSRF)", async () => {
    const post = (headers: Record<string, string>) => resolveRequestIdentity(fromFetchRequest(request("POST", { cookie: "sb-session=1", ...headers })), deps("token-ana"));
    expect(await post({ origin: "https://slavo.io" })).toMatchObject({ status: "verified", source: "cookie" });
    expect(await post({ origin: "https://evil.example" })).toEqual({ status: "rejected", reason: "cross_site_request", httpStatus: 403 });
    expect(await post({})).toMatchObject({ status: "rejected", reason: "cross_site_request" });
    expect(await post({ "sec-fetch-site": "same-origin" })).toMatchObject({ status: "verified" });
    expect(await post({ "sec-fetch-site": "cross-site" })).toMatchObject({ status: "rejected", reason: "cross_site_request" });
    // Reads with a cookie don't need the origin check; bearer mutations never do.
    expect(await resolveRequestIdentity(fromFetchRequest(request("GET", { cookie: "sb-session=1", origin: "https://evil.example" })), deps("token-ana"))).toMatchObject({ status: "verified" });
    expect(await resolveRequestIdentity(fromFetchRequest(request("DELETE", { authorization: "Bearer token-ana", origin: "https://evil.example" })), deps())).toMatchObject({ status: "verified" });
  });

  it("ignores cookies until the cookie reader is wired (Phase 02B)", async () => {
    const withoutReader: IdentityDeps = { ...deps("token-ana"), readCookieSession: undefined };
    expect(await resolveRequestIdentity(fromFetchRequest(request("POST", { cookie: "sb-session=1" })), withoutReader)).toEqual({ status: "anonymous" });
  });

  it("only reads exp to word the error; it never trusts it", () => {
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
    expect(tokenLooksExpired(`${encode({})}.${encode({ exp: 100 })}.sig`, 200)).toBe(true);
    expect(tokenLooksExpired(`${encode({})}.${encode({ exp: 300 })}.sig`, 200)).toBe(false);
    expect(tokenLooksExpired("not-a-jwt", 200)).toBe(false);
  });
});

describe("shared API contract (v1)", () => {
  it("is client-safe: type-only imports, no server modules or lesson library", async () => {
    const { readFileSync } = await import("node:fs");
    const source = readFileSync("lib/learning/api/contracts.ts", "utf8");
    const imports = source.split("\n").filter((line) => line.startsWith("import "));
    expect(imports.length).toBeGreaterThan(0);
    for (const line of imports) {
      expect(line, line).toMatch(/^import type /);
      expect(line, line).not.toMatch(/server|content\/lessons|content\/library|curriculum\/engine|microlearning\/assemble|roadmap/);
    }
    const contracts = await import("lib/learning/api/contracts");
    expect(contracts.API_VERSION).toBe("v1");
    expect(contracts.IDEMPOTENCY_FIELD).toBe("clientEventId");
  });
});
