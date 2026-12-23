import { randomUUID } from "node:crypto";
import { createChunks, stringToBase64URL } from "@supabase/ssr";
import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import type { BrowserContext } from "@playwright/test";
import { dbEnv } from "../db/env";

/**
 * Helpers for the Phase 02B.1 integration suite. It runs against the app built for the LOCAL
 * Supabase stack (scripts/test/local-app.mjs); dbEnv() refuses anything else. Synthetic
 * accounts only (example.test), deleted afterwards.
 */
export const BASE = "http://localhost:3100";
export const COOKIE = "sb-slavo-auth";
export const env = dbEnv();
if (env.target !== "local") throw new Error("The integration suite runs against the local stack only.");

const options = { auth: { persistSession: false, autoRefreshToken: false } };
export const admin = createClient(env.apiUrl, env.serviceKey, options);

export interface Account {
  id: string;
  email: string;
  password: string;
}

const created: string[] = [];

export async function createAccount(label: string): Promise<Account> {
  const email = `${label}.${randomUUID().slice(0, 8)}@example.test`;
  const password = `${randomUUID()}Aa1!`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data.user) throw new Error(`createUser: ${error?.message}`);
  created.push(data.user.id);
  return { id: data.user.id, email, password };
}

export async function deleteAccounts(): Promise<void> {
  for (const id of created.splice(0)) await admin.auth.admin.deleteUser(id);
}

/** A fresh session, as a mobile app would hold it. */
export async function signIn(account: Pick<Account, "email" | "password">): Promise<{ session: Session; client: SupabaseClient }> {
  const client = createClient(env.apiUrl, env.anonKey, options);
  const { data, error } = await client.auth.signInWithPassword({ email: account.email, password: account.password });
  if (error || !data.session) throw new Error(`signIn: ${error?.message}`);
  return { session: data.session, client };
}

/** The learner's REST client carrying only their access token (the "direct API" view). */
export function asLearner(accessToken: string): SupabaseClient {
  return createClient(env.apiUrl, env.anonKey, { ...options, global: { headers: { Authorization: `Bearer ${accessToken}` } } });
}

/** Session cookies exactly as the browser client writes them (base64url JSON, chunked). */
export function sessionCookies(session: Partial<Session> & Record<string, unknown>): { name: string; value: string; url: string }[] {
  const value = `base64-${stringToBase64URL(JSON.stringify(session))}`;
  return createChunks(COOKIE, value).map((chunk) => ({ name: chunk.name, value: chunk.value, url: BASE }));
}

export async function useSession(context: BrowserContext, session: Session): Promise<void> {
  await context.addCookies(sessionCookies(session as unknown as Record<string, unknown>));
}

/** The access token in a context's session cookie (after sign-in or a refresh). */
export async function cookieAccessToken(context: BrowserContext): Promise<string | null> {
  const cookies = (await context.cookies(BASE)).filter((cookie) => cookie.name === COOKIE || cookie.name.startsWith(`${COOKIE}.`));
  if (!cookies.length) return null;
  const whole = cookies.find((cookie) => cookie.name === COOKIE);
  const ordered = whole ? [whole] : cookies.sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }));
  const raw = ordered.map((cookie) => cookie.value).join("");
  const json = raw.startsWith("base64-") ? Buffer.from(raw.slice(7), "base64url").toString("utf8") : decodeURIComponent(raw);
  return (JSON.parse(json) as { access_token?: string }).access_token ?? null;
}

export const SAME_ORIGIN = { origin: BASE };
export const CROSS_SITE = { origin: "https://evil.example" };
