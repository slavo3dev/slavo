import type { NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { destination, LINK_FAILED, withSessionCookies } from "lib/auth/authRoutes.server";

const TYPES: EmailOtpType[] = ["signup", "email", "recovery", "invite", "email_change", "magiclink"];

/**
 * Email links that carry a `token_hash` (the recommended email templates, see report 18):
 * confirmation, password recovery, invites and email changes. They work on any device,
 * because no code verifier is needed. Verifies the token, sets the session cookie and
 * redirects; recovery goes to the new-password form.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const tokenHash = params.get("token_hash");
  const type = params.get("type") as EmailOtpType | null;
  const { supabase, redirect } = withSessionCookies(request);
  if (!tokenHash || !type || !TYPES.includes(type) || tokenHash.length > 512) return redirect(LINK_FAILED);
  const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
  if (error) return redirect(LINK_FAILED);
  return redirect(destination(request, type));
}
