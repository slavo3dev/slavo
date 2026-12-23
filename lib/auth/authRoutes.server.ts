import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { ssrClient } from "./ssrServer";
import { safeReturnPath } from "./returnPath";

/**
 * Helpers for the App Router auth endpoints (/auth/callback, /auth/confirm, /auth/signout):
 * a cookie jar over the request whose writes land on the redirect response.
 */
export function withSessionCookies(request: NextRequest) {
  const pending: { name: string; value: string; options: Record<string, unknown> }[] = [];
  const supabase = ssrClient(
    {
      getAll: () => request.cookies.getAll(),
      setAll: (cookies) => {
        pending.push(...cookies);
      },
    },
    request.nextUrl.protocol === "https:",
  );
  const redirect = (path: string, status = 303) => {
    const response = NextResponse.redirect(new URL(path, request.nextUrl.origin), status);
    for (const { name, value, options } of pending) response.cookies.set(name, value, options);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  };
  return { supabase, redirect };
}

/** Where to go after a sign-in link: a safe same-site path, or the password form for recovery. */
export function destination(request: NextRequest, type: string | null): string {
  if (type === "recovery") return "/update-password";
  return safeReturnPath(request.nextUrl.searchParams.get("next"));
}

export const LINK_FAILED = "/login?error=link";
