import { NextResponse, type NextRequest } from "next/server";
import { fromFetchRequest, originAllowed } from "lib/auth/requestIdentity";
import { allowedOrigins } from "lib/auth/requestIdentity.server";
import { withSessionCookies } from "lib/auth/authRoutes.server";

/**
 * Server-side sign-out: revokes this device's session and clears the session cookie. Only
 * from the site itself (CSRF), whatever state the session is in.
 */
export async function POST(request: NextRequest) {
  if (!originAllowed(fromFetchRequest(request), allowedOrigins())) {
    return NextResponse.json({ error: { code: "CROSS_SITE_REQUEST", message: "This request must come from the Slavo.io site." } }, { status: 403, headers: { "Cache-Control": "no-store" } });
  }
  const { supabase, redirect } = withSessionCookies(request);
  // Clears the cookie even when the session was already invalid.
  await supabase.auth.signOut({ scope: "local" });
  return redirect("/");
}
