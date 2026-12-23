import "server-only";
import type { NextApiRequest, NextApiResponse } from "next";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fromNodeRequest, resolveRequestIdentity, type IdentityDeps, type RequestIdentity, type VerifiedUser } from "./requestIdentity";
import { identityDeps, supabaseAsLearner } from "./requestIdentity.server";

/**
 * Identity for Pages Router API routes (Phase 02B.1).
 *
 * Every route resolves the caller with `resolveRequestIdentity`: a bearer token (mobile, and
 * `authFetch` on the web) or the @supabase/ssr session cookie, verified by Supabase Auth.
 * Invalid, expired or conflicting credentials are rejected, never downgraded to anonymous,
 * and cookie-only mutations must be same-origin. Identity never comes from an email or a
 * user ID in the body or query.
 */

type ApiRequest = Pick<NextApiRequest, "headers" | "method">;
type ApiResponse = Pick<NextApiResponse, "status">;

export function getRequestIdentity(req: ApiRequest, deps: IdentityDeps = identityDeps): Promise<RequestIdentity> {
  return resolveRequestIdentity(fromNodeRequest(req), deps);
}

const REJECTED: Record<string, string> = {
  cross_site_request: "This request must come from the Slavo.io site.",
  expired_token: "Your session has expired. Sign in again.",
};

/** Answers 401 or 403 for a rejected or missing identity. */
function refuse(res: ApiResponse, identity: RequestIdentity): void {
  if (identity.status === "rejected") {
    res.status(identity.httpStatus).json({ message: REJECTED[identity.reason] ?? "Sign in required.", code: identity.reason });
  } else {
    res.status(401).json({ message: "Sign in required.", code: "sign_in_required" });
  }
}

/**
 * For public reads that personalise when someone is signed in: the verified viewer, or null.
 * A rejected credential reads as no viewer (the data is public either way); it is never
 * used to authorise anything.
 */
export async function getVerifiedUser(req: ApiRequest, deps?: IdentityDeps): Promise<VerifiedUser | null> {
  const identity = await getRequestIdentity(req, deps);
  return identity.status === "verified" ? identity.user : null;
}

export interface Learner {
  user: VerifiedUser & { email: string };
  /** Acts as the learner: row-level security decides what it may read and write. */
  db: SupabaseClient;
  source: "bearer" | "cookie";
}

/**
 * The verified learner and a database client scoped to them, or null after answering
 * 401/403 itself. Route handlers return early on null.
 */
export async function requireLearner(req: ApiRequest, res: ApiResponse, deps?: IdentityDeps, client: (token: string) => SupabaseClient = supabaseAsLearner): Promise<Learner | null> {
  const identity = await getRequestIdentity(req, deps);
  if (identity.status !== "verified" || !identity.user.email) {
    refuse(res, identity);
    return null;
  }
  return { user: identity.user as VerifiedUser & { email: string }, db: client(identity.accessToken), source: identity.source };
}

/** Like `requireLearner`, for routes that need only who is asking (billing, AI Mentor). */
export async function requireUser(req: ApiRequest, res: ApiResponse, deps?: IdentityDeps): Promise<(VerifiedUser & { email: string }) | null> {
  const learner = await requireLearner(req, res, deps, () => null as unknown as SupabaseClient);
  return learner?.user ?? null;
}

export { sameEmail } from "./email";
