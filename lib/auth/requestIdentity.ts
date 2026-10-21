/**
 * One verified request identity for web and mobile (Phase 02A foundation; wired into routes
 * in Phase 02B).
 *
 * - Mobile (and today's Pages Router routes) send `Authorization: Bearer <access token>`.
 * - The web app, once on @supabase/ssr, sends an HTTP-only cookie session.
 *
 * Rules:
 * 1. An explicit bearer token decides. If it's malformed, invalid or expired, the request is
 *    rejected. The cookie is never used as a fallback.
 * 2. A bearer token and a cookie session that don't both verify as the same user conflict,
 *    and the request is rejected.
 * 3. A cookie session that fails to verify is rejected, not treated as anonymous: the client
 *    must refresh or sign in again.
 * 4. Cookie-authenticated mutations must come from an allowed origin (CSRF). Bearer requests
 *    are exempt: browsers never attach that header on their own.
 * 5. Identity never comes from a request body, query string or client-sent user ID.
 *
 * Pure: verification and cookie reading are injected, so this runs in Route Handlers, Pages
 * API routes and tests alike.
 */

export interface VerifiedUser {
  id: string;
  email: string | null;
}

export type TokenCheck = { ok: true; user: VerifiedUser } | { ok: false; reason: "invalid" | "expired" };

export interface IdentityDeps {
  /** Verifies an access token with Supabase Auth. */
  verifyAccessToken: (token: string) => Promise<TokenCheck>;
  /**
   * Reads the access token from the cookie session (Phase 02B: @supabase/ssr). Until then
   * it's absent, and cookies are never used for identity.
   */
  readCookieSession?: (cookieHeader: string) => Promise<{ accessToken: string } | null>;
  /** Origins allowed to make cookie-authenticated mutations, such as "https://slavo.io". */
  allowedOrigins: readonly string[];
}

export type RejectReason = "malformed_authorization" | "invalid_token" | "expired_token" | "conflicting_credentials" | "invalid_session" | "cross_site_request";

export type RequestIdentity =
  | { status: "anonymous" }
  | { status: "verified"; user: VerifiedUser; source: "bearer" | "cookie"; accessToken: string }
  | { status: "rejected"; reason: RejectReason; httpStatus: 401 | 403 };

/** The parts of a request this needs: works with `Request` and with Node/Next API requests. */
export interface IdentityRequest {
  method: string;
  header: (name: string) => string | string[] | null | undefined;
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function fromFetchRequest(request: Request): IdentityRequest {
  return { method: request.method, header: (name) => request.headers.get(name) };
}

export function fromNodeRequest(request: { method?: string; headers: Record<string, string | string[] | undefined> }): IdentityRequest {
  return { method: request.method ?? "GET", header: (name) => request.headers[name.toLowerCase()] };
}

const reject = (reason: RejectReason): RequestIdentity => ({ status: "rejected", reason, httpStatus: reason === "cross_site_request" ? 403 : 401 });

/** `Bearer <token>`, exactly once; anything else is malformed. */
function parseBearer(value: string | string[]): string | null {
  if (Array.isArray(value)) return null;
  const match = /^Bearer ([A-Za-z0-9\-_.~+/]+=*)$/.exec(value.trim());
  return match ? match[1] : null;
}

function originAllowed(request: IdentityRequest, allowed: readonly string[]): boolean {
  const origin = request.header("origin");
  if (typeof origin === "string" && origin) return allowed.includes(origin.replace(/\/$/, ""));
  // No Origin header: accept only when the browser says the request is same-origin.
  return request.header("sec-fetch-site") === "same-origin";
}

export async function resolveRequestIdentity(request: IdentityRequest, deps: IdentityDeps): Promise<RequestIdentity> {
  const authorization = request.header("authorization");
  const cookieHeader = request.header("cookie");
  const cookieSession = deps.readCookieSession && typeof cookieHeader === "string" && cookieHeader ? await deps.readCookieSession(cookieHeader) : null;

  if (authorization !== null && authorization !== undefined && authorization !== "") {
    const token = parseBearer(authorization);
    if (!token) return reject("malformed_authorization");
    const bearer = await deps.verifyAccessToken(token);
    if (!bearer.ok) return reject(bearer.reason === "expired" ? "expired_token" : "invalid_token");
    if (cookieSession) {
      const cookie = await deps.verifyAccessToken(cookieSession.accessToken);
      if (!cookie.ok || cookie.user.id !== bearer.user.id) return reject("conflicting_credentials");
    }
    return { status: "verified", user: bearer.user, source: "bearer", accessToken: token };
  }

  if (!cookieSession) return { status: "anonymous" };
  const cookie = await deps.verifyAccessToken(cookieSession.accessToken);
  if (!cookie.ok) return reject("invalid_session");
  if (!SAFE_METHODS.has(request.method.toUpperCase()) && !originAllowed(request, deps.allowedOrigins)) return reject("cross_site_request");
  return { status: "verified", user: cookie.user, source: "cookie", accessToken: cookieSession.accessToken };
}

/**
 * Reads `exp` from a JWT without trusting it, only to tell "expired" from "invalid" in the
 * error. The token is still verified by Supabase Auth.
 */
export function tokenLooksExpired(token: string, nowSeconds: number = Math.floor(Date.now() / 1000)): boolean {
  const payload = token.split(".")[1];
  if (!payload) return false;
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { exp?: unknown };
    return typeof claims.exp === "number" && claims.exp <= nowSeconds;
  } catch {
    return false;
  }
}
