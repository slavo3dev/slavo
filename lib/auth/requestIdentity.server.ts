import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import supabase from "lib/supabase";
import { tokenLooksExpired, type IdentityDeps, type TokenCheck } from "./requestIdentity";

/**
 * Server wiring for `resolveRequestIdentity` (Phase 02A foundation, used by routes from
 * Phase 02B). Tokens are verified by Supabase Auth on every request; nothing is cached.
 */
export async function verifyAccessToken(token: string): Promise<TokenCheck> {
  try {
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data?.user) return { ok: false, reason: tokenLooksExpired(token) ? "expired" : "invalid" };
    return { ok: true, user: { id: data.user.id, email: data.user.email ?? null } };
  } catch {
    return { ok: false, reason: "invalid" };
  }
}

/** Origins allowed to send cookie-authenticated mutations: the site itself. */
export function allowedOrigins(): string[] {
  const base = process.env.NEXT_PUBLIC_BASE_URL;
  const origins = new Set<string>();
  if (base) {
    try {
      origins.add(new URL(base).origin);
    } catch {
      // A malformed base URL allows no cross-origin mutation at all.
    }
  }
  if (process.env.NODE_ENV !== "production") origins.add("http://localhost:3000");
  return [...origins];
}

/** Cookie sessions arrive in Phase 02B (@supabase/ssr); until then only bearer tokens count. */
export const identityDeps: IdentityDeps = { verifyAccessToken, allowedOrigins: allowedOrigins() };

/**
 * A Supabase client that acts as the verified learner, so row-level security decides what
 * it can read and write. Use this for ordinary learner operations, never the service role.
 */
export function supabaseAsLearner(accessToken: string): SupabaseClient {
  return createClient(process.env.NEXT_PUBLIC_SUPPABASE_URL || "", process.env.NEXT_PUBLIC_SUPPABASE_KEY || "", {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
}
