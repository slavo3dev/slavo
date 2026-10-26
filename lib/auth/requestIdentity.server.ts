import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabasePublic } from "lib/supabase/public";
import { supabaseAnonKey, supabaseUrl } from "lib/supabase/config";
import { readCookieSession } from "./cookieSession";
import { tokenLooksExpired, type IdentityDeps, type TokenCheck } from "./requestIdentity";

/**
 * Server wiring for `resolveRequestIdentity`. Tokens, from a bearer header or the session
 * cookie, are verified by Supabase Auth on every request; nothing is cached.
 */
export async function verifyAccessToken(token: string): Promise<TokenCheck> {
  if (!token) return { ok: false, reason: "invalid" };
  try {
    const { data, error } = await supabasePublic.auth.getUser(token);
    if (error || !data?.user) return { ok: false, reason: tokenLooksExpired(token) ? "expired" : "invalid" };
    return { ok: true, user: { id: data.user.id, email: data.user.email ?? null } };
  } catch {
    return { ok: false, reason: "invalid" };
  }
}

/**
 * Origins allowed to send cookie-authenticated mutations, besides the request's own host:
 * the configured site URL and, outside production, the local dev server.
 */
export function allowedOrigins(): string[] {
  const origins = new Set<string>();
  for (const value of [process.env.NEXT_PUBLIC_BASE_URL]) {
    if (!value) continue;
    try {
      origins.add(new URL(value).origin);
    } catch {
      // A malformed URL adds nothing.
    }
  }
  if (process.env.NODE_ENV !== "production") origins.add("http://localhost:3000");
  return [...origins];
}

export const identityDeps: IdentityDeps = { verifyAccessToken, readCookieSession, allowedOrigins: allowedOrigins() };

/**
 * A Supabase client that acts as the verified learner, so row-level security and column
 * grants decide what it can read and write. Use this for every ordinary learner operation,
 * never the service role.
 */
export function supabaseAsLearner(accessToken: string): SupabaseClient {
  return createClient(supabaseUrl(), supabaseAnonKey(), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
}
