import { createBrowserClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { authCookieOptions, legacyStorageKey, supabaseAnonKey, supabaseUrl } from "./config";

/**
 * The app's Supabase client.
 *
 * - **In the browser** (Phase 02B.1): an `@supabase/ssr` browser client. The session lives in
 *   a first-party cookie (see `config.ts`) so Route Handlers, API routes and the proxy can
 *   read it, and sign-in uses PKCE. It refreshes the access token before it expires.
 * - **On the server**: a plain anon client with no session, for public reads only. Server
 *   code that acts for a learner uses `supabaseAsLearner` (lib/auth/requestIdentity.server.ts).
 */
const isBrowser = typeof window !== "undefined";

const supabase: SupabaseClient = isBrowser
  ? createBrowserClient(supabaseUrl(), supabaseAnonKey(), { cookieOptions: authCookieOptions(window.location.protocol === "https:") })
  : createClient(supabaseUrl(), supabaseAnonKey(), { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });

/**
 * Moves a session saved in local storage by the pre-02B.1 client into the cookie session,
 * once, so existing learners stay signed in. The stored refresh token is exchanged by
 * Supabase Auth; the old entry is removed either way.
 */
async function moveLegacySession(): Promise<void> {
  const key = legacyStorageKey();
  if (!key) return;
  let stored: string | null = null;
  try {
    stored = window.localStorage.getItem(key);
  } catch {
    return;
  }
  if (!stored) return;
  try {
    window.localStorage.removeItem(key);
    const { data } = await supabase.auth.getSession();
    if (data.session) return;
    const parsed = JSON.parse(stored) as { access_token?: unknown; refresh_token?: unknown };
    if (typeof parsed.access_token === "string" && typeof parsed.refresh_token === "string") {
      await supabase.auth.setSession({ access_token: parsed.access_token, refresh_token: parsed.refresh_token });
    }
  } catch {
    // An unreadable or revoked old session just means signing in again.
  }
}

/** Resolves when the browser session is ready to read (after the one-time move). */
export const sessionReady: Promise<void> = isBrowser ? moveLegacySession() : Promise.resolve();

export default supabase;
