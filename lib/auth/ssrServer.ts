import "server-only";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { authCookieOptions, supabaseAnonKey, supabaseUrl } from "lib/supabase/config";

export interface CookieJar {
  getAll: () => { name: string; value: string }[];
  setAll: (cookies: { name: string; value: string; options: Record<string, unknown> }[]) => void;
}

/**
 * A server-side @supabase/ssr client over a cookie jar: used only where the server itself
 * changes the session cookie (the proxy's refresh, the PKCE code exchange, email-link
 * verification and sign-out). Authorisation never relies on it: API routes verify the
 * token with `resolveRequestIdentity`.
 */
export function ssrClient(jar: CookieJar, secure: boolean): SupabaseClient {
  return createServerClient(supabaseUrl(), supabaseAnonKey(), {
    cookieOptions: authCookieOptions(secure),
    cookies: { getAll: jar.getAll, setAll: (cookies) => jar.setAll(cookies as { name: string; value: string; options: Record<string, unknown> }[]) },
  });
}
