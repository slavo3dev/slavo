/**
 * Safe same-site return paths after authentication.
 *
 * `/login?next=/porch/123` sends the learner back to the Porch update after
 * signing in. Only relative, same-site paths are accepted. Anything else
 * (absolute URLs, protocol-relative `//host`, backslash tricks, control
 * characters, `javascript:` and friends, API routes, or the auth pages
 * themselves) falls back to the default.
 */

export const DEFAULT_RETURN_PATH = "/";
const MAX_LENGTH = 512;
const PROBE_ORIGIN = "https://return-path.invalid";

/** Paths that must never be a return target (loops or non-pages). */
const BLOCKED_PATHS = ["/login", "/auth", "/api", "/update-password", "/password-reset-success", "/_next"];

// eslint-disable-next-line no-control-regex
const CONTROL_OR_SPACE = /[\u0000-\u001F\u007F\s]/;

export function safeReturnPath(value: unknown, fallback: string = DEFAULT_RETURN_PATH): string {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== "string" || raw.length === 0 || raw.length > MAX_LENGTH) return fallback;

  // Must be a root-relative path, and not protocol-relative ("//host") or a
  // backslash variant ("/\host") that browsers normalize to one.
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) return fallback;
  if (CONTROL_OR_SPACE.test(raw)) return fallback;

  let url: URL;
  try {
    url = new URL(raw, PROBE_ORIGIN);
  } catch {
    return fallback;
  }
  if (url.origin !== PROBE_ORIGIN) return fallback;

  const path = url.pathname.toLowerCase();
  if (BLOCKED_PATHS.some((blocked) => path === blocked || path.startsWith(`${blocked}/`))) return fallback;

  return `${url.pathname}${url.search}${url.hash}`;
}

/** `/login` link that returns to `path` after signing in. */
export function loginHref(path: string): string {
  const safe = safeReturnPath(path, "");
  return safe && safe !== DEFAULT_RETURN_PATH ? `/login?next=${encodeURIComponent(safe)}` : "/login";
}

/** Absolute same-origin URL for OAuth and email-confirmation redirects. */
export function absoluteReturnUrl(path: string, origin: string): string {
  return new URL(safeReturnPath(path), origin).toString();
}

/**
 * Where Supabase Auth sends the browser back after GitHub sign-in or an email link (PKCE):
 * `/auth/callback`, which exchanges the code for the session cookie, then goes to `next`
 * (validated again on the server). `type=recovery` lands on the new-password form.
 * The URL must be on the Supabase project's redirect allow-list.
 */
export function authCallbackUrl(origin: string, next?: string, type?: "recovery"): string {
  const url = new URL("/auth/callback", origin);
  const safe = safeReturnPath(next ?? "", "");
  if (safe && safe !== DEFAULT_RETURN_PATH) url.searchParams.set("next", safe);
  if (type) url.searchParams.set("type", type);
  return url.toString();
}
