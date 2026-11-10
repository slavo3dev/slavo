import type { NextApiRequest, NextApiResponse } from "next";
import type { User } from "@supabase/supabase-js";
import supabase from "lib/supabase";

/**
 * Server-side identity for Pages Router API routes.
 *
 * The browser keeps the Supabase session in local storage, so API routes cannot
 * read it from a cookie. Callers send the access token as `Authorization: Bearer
 * <token>` (see `lib/auth/client.ts`), and the server verifies it with Supabase
 * Auth. Identity always comes from the verified token, never from an email or a
 * user ID in the request body or query.
 */

export function bearerToken(header: string | string[] | undefined): string | null {
  const value = Array.isArray(header) ? header[0] : header;
  if (!value) return null;
  const match = /^Bearer\s+(\S+)$/i.exec(value.trim());
  return match ? match[1] : null;
}

export type VerifyToken = (token: string) => Promise<User | null>;

const verifyWithSupabase: VerifyToken = async (token) => {
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) return null;
  return data.user;
};

/** Returns the verified user, or null when the request has no valid session. */
export async function getVerifiedUser(
  req: Pick<NextApiRequest, "headers">,
  verify: VerifyToken = verifyWithSupabase,
): Promise<User | null> {
  const token = bearerToken(req.headers.authorization);
  if (!token) return null;
  try {
    return await verify(token);
  } catch {
    return null;
  }
}

/**
 * Like `getVerifiedUser`, but answers 401 itself when there is no verified user
 * with an email address. Route handlers return early when it gives back null.
 */
export async function requireUser(
  req: Pick<NextApiRequest, "headers">,
  res: Pick<NextApiResponse, "status">,
  verify?: VerifyToken,
): Promise<(User & { email: string }) | null> {
  const user = await getVerifiedUser(req, verify);
  if (!user?.email) {
    res.status(401).json({ message: "Sign in required." });
    return null;
  }
  return user as User & { email: string };
}

export { sameEmail } from "./email";
