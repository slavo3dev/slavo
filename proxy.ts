import { NextResponse, type NextRequest } from "next/server";
import { ssrClient } from "lib/auth/ssrServer";
import { AUTH_COOKIE_NAME } from "lib/supabase/config";

/**
 * Session refresh on page loads (Phase 02B.1, Next.js 16 "proxy", formerly middleware).
 *
 * For a visitor with a session cookie, it lets @supabase/ssr refresh an expiring access
 * token and writes the new cookies to the request (for the page being rendered) and the
 * response (for the browser). Visitors without a session cookie cost nothing. It makes no
 * authorisation decision: API routes verify every token themselves.
 */
export async function proxy(request: NextRequest) {
  if (!request.cookies.getAll().some((cookie) => cookie.name.startsWith(AUTH_COOKIE_NAME))) return NextResponse.next();

  let response = NextResponse.next({ request });
  let refreshed = false;
  const supabase = ssrClient(
    {
      getAll: () => request.cookies.getAll(),
      setAll: (cookies) => {
        for (const { name, value } of cookies) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookies) response.cookies.set(name, value, options);
        refreshed = true;
      },
    },
    request.nextUrl.protocol === "https:",
  );
  // Refreshes only when the access token is close to expiry; otherwise no network call.
  await supabase.auth.getSession();
  // A response that sets session cookies must never be cached by a CDN.
  if (refreshed) response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  // Pages only: not API routes (they verify tokens and never rotate them), auth callbacks,
  // static files or images.
  matcher: ["/((?!api/|auth/|_next/static|_next/image|favicon.ico|sw.js|workbox-|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|xml|txt|js|css|map|woff2?)$).*)"],
};
