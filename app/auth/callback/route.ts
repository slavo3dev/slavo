import type { NextRequest } from "next/server";
import { destination, LINK_FAILED, withSessionCookies } from "lib/auth/authRoutes.server";

/**
 * PKCE return point for OAuth (GitHub) and for email links sent by the browser client
 * (sign-up confirmation, password recovery). Exchanges the one-time `code` for a session
 * using the code verifier the browser stored in a cookie, sets the session cookie, and
 * redirects to a safe same-site path. Any failure goes back to sign-in; no detail leaks.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const { supabase, redirect } = withSessionCookies(request);
  const code = params.get("code");
  if (!code || params.get("error")) return redirect(LINK_FAILED);
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return redirect(LINK_FAILED);
  return redirect(destination(request, params.get("type")));
}
