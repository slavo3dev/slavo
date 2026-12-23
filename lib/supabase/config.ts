/**
 * Supabase settings shared by the browser client, the proxy, Route Handlers and API routes
 * (Phase 02B.1). Only public values live here: the project URL and the anon key are public
 * by design; access is decided by row-level security.
 *
 * The env names keep their historical spelling (`SUPPABASE`).
 */

export function supabaseUrl(): string {
  return process.env.NEXT_PUBLIC_SUPPABASE_URL || "";
}

export function supabaseAnonKey(): string {
  return process.env.NEXT_PUBLIC_SUPPABASE_KEY || "";
}

/**
 * The session cookie's name. The browser client stores the session (chunked as
 * `<name>.0`, `<name>.1`, … when large) and the PKCE code verifier (`<name>-code-verifier`)
 * under it, and the server reads it back. One fixed name, so the browser and the server
 * never derive different ones.
 */
export const AUTH_COOKIE_NAME = "sb-slavo-auth";

/** Where sessions lived before Phase 02B.1 (browser local storage), for a one-time move. */
export function legacyStorageKey(url: string = supabaseUrl()): string | null {
  try {
    return `sb-${new URL(url).hostname.split(".")[0]}-auth-token`;
  } catch {
    return null;
  }
}

/**
 * Session cookie attributes.
 *
 * - `SameSite=Lax`: not sent on cross-site POSTs, sent on top-level navigations (so links
 *   into the app keep the learner signed in).
 * - `Secure` on HTTPS.
 * - **Not `HttpOnly`**: the browser client must read and refresh the session itself. Script
 *   injection is the risk this leaves, so the app renders no learner HTML and keeps
 *   DOMPurify on rich text. Mutations sent with only the cookie also need a same-origin
 *   request (see `lib/auth/requestIdentity.ts`).
 */
export function authCookieOptions(secure: boolean) {
  return { name: AUTH_COOKIE_NAME, path: "/", sameSite: "lax" as const, secure, httpOnly: false, maxAge: 400 * 24 * 60 * 60 };
}
