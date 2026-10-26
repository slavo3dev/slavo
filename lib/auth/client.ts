import supabase, { sessionReady } from "lib/supabase";

/** Authorization header for the signed-in user's access token, or none. */
export async function authHeaders(): Promise<Record<string, string>> {
  await sessionReady;
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/**
 * `fetch` that sends the current session's access token as a bearer, so API routes verify it
 * the same way for web and mobile. The session cookie travels too; both carry the same token.
 */
export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const auth = await authHeaders();
  for (const [key, value] of Object.entries(auth)) headers.set(key, value);
  return fetch(input, { ...init, headers });
}
