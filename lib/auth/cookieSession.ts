import { combineChunks, parseCookieHeader, stringFromBase64URL } from "@supabase/ssr";
import { AUTH_COOKIE_NAME } from "lib/supabase/config";

/**
 * Reads the access token from the browser's Supabase session cookie (Phase 02B.1), without
 * refreshing it and without any network call. The token is then verified by Supabase Auth
 * like a bearer token (`resolveRequestIdentity`).
 *
 * - No session cookie: `null` (anonymous).
 * - A cookie that can't be decoded, or has no access token: `{ accessToken: "" }`, which
 *   fails verification, so the request is rejected as `invalid_session`, never treated as
 *   anonymous.
 *
 * Refreshing is the browser client's job (and the proxy's on page loads): an API route
 * never rotates a refresh token it can't hand back.
 */
export async function readCookieSession(cookieHeader: string, name: string = AUTH_COOKIE_NAME): Promise<{ accessToken: string } | null> {
  const cookies = parseCookieHeader(cookieHeader);
  const find = (key: string) => cookies.find((cookie) => cookie.name === key)?.value;
  const isChunk = (cookieName: string) => cookieName.startsWith(`${name}.`) && /^\d+$/.test(cookieName.slice(name.length + 1));
  if (!cookies.some((cookie) => cookie.name === name || isChunk(cookie.name))) return null;

  const raw = await combineChunks(name, find);
  if (!raw) return { accessToken: "" };
  try {
    const json = raw.startsWith("base64-") ? stringFromBase64URL(raw.slice("base64-".length)) : raw;
    const session = JSON.parse(json) as { access_token?: unknown };
    return { accessToken: typeof session.access_token === "string" ? session.access_token : "" };
  } catch {
    return { accessToken: "" };
  }
}
