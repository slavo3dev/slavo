import { expect, test, type APIRequestContext, type Browser, type BrowserContext } from "@playwright/test";
import {
  admin,
  asLearner,
  BASE,
  COOKIE,
  cookieAccessToken,
  createAccount,
  CROSS_SITE,
  deleteAccounts,
  SAME_ORIGIN,
  sessionCookies,
  signIn,
  useSession,
  type Account,
} from "./helpers";

/**
 * Phase 02B.1 integration suite: the real app (production build) against the local Supabase
 * stack with the hardened schema. Two synthetic learners, web cookie sessions and mobile-style
 * bearer tokens, CSRF, session isolation and direct API authorization.
 */
test.describe.configure({ mode: "serial" });

let ana: Account;
let ben: Account;
let anaContext: BrowserContext;
let benContext: BrowserContext;
let benPost = "";
let anaPost = "";

async function signedInContext(browser: Browser, account: Account): Promise<BrowserContext> {
  const context = await browser.newContext({ baseURL: BASE });
  await useSession(context, (await signIn(account)).session);
  return context;
}

test.beforeAll(async ({ browser }) => {
  ana = await createAccount("ana");
  ben = await createAccount("ben");
  anaContext = await signedInContext(browser, ana);
  benContext = await signedInContext(browser, ben);
});

test.afterAll(async () => {
  await anaContext?.close();
  await benContext?.close();
  await deleteAccounts();
});

const post = (request: APIRequestContext, url: string, data: unknown, headers: Record<string, string> = SAME_ORIGIN) => request.post(url, { data, headers });

test("email sign-in through the page sets a first-party cookie session the API accepts", async ({ browser }) => {
  const context = await browser.newContext({ baseURL: BASE });
  const page = await context.newPage();
  await page.goto("/login");
  await page.getByPlaceholder("Email address").fill(ana.email);
  await page.locator("#login-password").fill(ana.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect.poll(() => cookieAccessToken(context)).not.toBeNull();

  const cookie = (await context.cookies(BASE)).find((entry) => entry.name.startsWith(COOKIE));
  expect(cookie).toMatchObject({ sameSite: "Lax", path: "/" });
  // The session lives in the cookie, not in local storage.
  expect(await page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith("sb-")))).toEqual([]);
  // A cookie-only request (no bearer) is accepted.
  expect((await context.request.get("/api/getUserActivity")).status()).toBe(200);
  await context.close();
});

test("an old local-storage session moves into the cookie once, so existing learners stay signed in", async ({ browser }) => {
  const { session } = await signIn(ana);
  const context = await browser.newContext({ baseURL: BASE });
  const page = await context.newPage();
  await page.goto("/about");
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [`sb-127-auth-token`, JSON.stringify(session)]);
  await page.reload();
  await expect.poll(() => cookieAccessToken(context)).not.toBeNull();
  expect(await page.evaluate(() => localStorage.getItem("sb-127-auth-token"))).toBeNull();
  expect((await context.request.get("/api/getUserActivity")).status()).toBe(200);
  await context.close();
});

test("each learner's writes are theirs alone: posts, comments, likes, notifications, activity", async () => {
  const anaApi = anaContext.request;
  const benApi = benContext.request;

  const created = await post(benApi, "/api/createDailyUpdate", { text: "ben learned SQL joins", source: "https://example.test/joins", email: ana.email });
  expect(created.status()).toBe(201);
  benPost = String((await created.json()).newUpdate[0].new_id);
  anaPost = String((await (await post(anaApi, "/api/createDailyUpdate", { text: "ana's update", source: "https://example.test/a" })).json()).newUpdate[0].new_id);

  // Ownership comes from the session, never the body; the database stamped ben.
  const benView = await (await post(benApi, "/api/porch/viewer", { ids: [benPost, anaPost] })).json();
  const anaView = await (await post(anaApi, "/api/porch/viewer", { ids: [benPost, anaPost] })).json();
  expect(benView.items[benPost]).toEqual({ isMine: true, likedByMe: false });
  expect(anaView.items[benPost]).toEqual({ isMine: false, likedByMe: false });
  expect(anaView.items[anaPost].isMine).toBe(true);

  // Someone else's post: not found, unchanged.
  expect((await anaApi.patch(`/api/porch/${benPost}`, { data: { text: "hijacked" }, headers: SAME_ORIGIN })).status()).toBe(404);
  expect((await benApi.patch(`/api/porch/${benPost}`, { data: { text: "ben edited" }, headers: SAME_ORIGIN })).status()).toBe(200);
  const feed = (await (await anaApi.get("/api/porch/feed?limit=20")).json()) as { new_id: string; text: string }[];
  expect(feed.find((item) => item.new_id === String(benPost))?.text).toBe("ben edited");

  // Comments: ana comments on ben's post; ben can't delete it; ben is notified, ana isn't.
  const comment = await post(anaApi, "/api/postPorchComments", { message: "nice work", sourceId: String(benPost), userInfo: ben.email });
  expect(comment.status()).toBe(202);
  const commentId = (await comment.json()).payload.id;
  expect((await benApi.delete(`/api/postPorchComments?id=${commentId}`, { headers: SAME_ORIGIN })).status()).toBe(404);
  const thread = (await (await anaApi.get(`/api/getPorchComments?sourceId=${benPost}`)).json()) as { id: string; isMine: boolean }[];
  expect(thread).toEqual([expect.objectContaining({ id: commentId, isMine: true })]);
  expect(((await (await benApi.get(`/api/getPorchComments?sourceId=${benPost}`)).json()) as { isMine: boolean }[])[0].isMine).toBe(false);
  expect(JSON.stringify(thread)).not.toContain("@");

  const benNotes = (await (await benApi.get("/api/notifications")).json()) as { id: number; source_id: string }[];
  const note = benNotes.find((entry) => entry.source_id === String(benPost));
  expect(note).toBeTruthy();
  expect(((await (await anaApi.get("/api/notifications")).json()) as { source_id: string }[]).some((entry) => entry.source_id === String(benPost))).toBe(false);
  expect((await anaApi.patch("/api/notifications/read", { data: { id: note?.id }, headers: SAME_ORIGIN })).status()).toBe(404);
  expect((await benApi.patch("/api/notifications/read", { data: { id: note?.id }, headers: SAME_ORIGIN })).status()).toBe(200);

  // Likes: one per learner, counted by the database.
  expect(await (await post(anaApi, `/api/porch/${benPost}/like`, {})).json()).toEqual({ likesCount: 1, likedByMe: true });
  expect(await (await post(benApi, `/api/porch/${benPost}/like`, {})).json()).toEqual({ likesCount: 2, likedByMe: true });
  expect(await (await post(anaApi, `/api/porch/${benPost}/like`, {})).json()).toEqual({ likesCount: 1, likedByMe: false });
  expect((await post(anaApi, "/api/porch/00000000-0000-4000-8000-00000000ffff/like", {})).status()).toBe(404);
  // Production keys Porch posts by uuid; anything else is refused before the database.
  expect((await post(anaApi, "/api/porch/999999999/like", {})).status()).toBe(422);

  // Activity: created on first use, per learner.
  expect((await anaApi.patch("/api/updateUserActivity", { data: { weekly_goal: 4, email: ben.email }, headers: SAME_ORIGIN })).status()).toBe(200);
  expect((await (await anaApi.get("/api/getUserActivity")).json()).userActivityData).toEqual({ weekly_goal: 4, longest_streak: null });
  const benActivity = await (await benApi.get("/api/getUserActivity")).json();
  expect(benActivity.userActivityData).toBeNull();
  expect(benActivity.learningData).toHaveLength(1);
});

test("the direct Supabase API, with a learner's own token, can't read or change another learner's data", async () => {
  const token = (await cookieAccessToken(anaContext)) as string;
  const db = asLearner(token);
  expect((await db.from("porch").select("email").limit(1)).error?.code).toBe("42501");
  expect((await db.from("porch").update({ text: "hijacked" }).eq("new_id", benPost).select("new_id")).data ?? []).toHaveLength(0);
  expect((await db.from("porch").delete().eq("new_id", benPost).select("new_id")).data ?? []).toHaveLength(0);
  expect((await db.from("porch_likes").insert({ porch_id: anaPost, user_id: ben.id })).error?.code).toBe("42501");
  expect((await db.from("user_activity").select("weekly_goal")).data).toEqual([{ weekly_goal: 4 }]);
  expect((await db.from("notifications").select("id")).data).toEqual([]);
  expect((await db.rpc("issue_session", { p_user_id: ana.id })).error).not.toBeNull();
  const benRow = await admin.from("porch").select("text, user_id").eq("new_id", benPost).single();
  expect(benRow.data).toEqual({ text: "ben edited", user_id: ben.id });
});

test("cookie-authenticated writes must come from the site itself (CSRF)", async () => {
  const api = anaContext.request;
  const data = { text: "forged update", source: "https://example.test/forged" };
  for (const headers of [CROSS_SITE, { origin: "null" }, { "sec-fetch-site": "cross-site" }]) {
    const response = await api.post("/api/createDailyUpdate", { data, headers });
    expect(response.status(), JSON.stringify(headers)).toBe(403);
    expect(await response.json()).toMatchObject({ code: "cross_site_request" });
  }
  expect((await api.delete(`/api/postPorchComments?id=1`, { headers: CROSS_SITE })).status()).toBe(403);
  expect((await api.post("/auth/signout", { headers: CROSS_SITE, maxRedirects: 0 })).status()).toBe(403);
  // Reads are not mutations; the session still works after the refused sign-out.
  expect((await api.get("/api/getUserActivity", { headers: CROSS_SITE })).status()).toBe(200);
  // A bearer token isn't sent by browsers on their own, so it is exempt (mobile apps).
  const bearer = (await cookieAccessToken(anaContext)) as string;
  const mobile = await anaContext.request.fetch("/api/porch/viewer", { method: "POST", data: { ids: [] }, headers: { ...CROSS_SITE, authorization: `Bearer ${bearer}` } });
  expect(mobile.status()).toBe(200);
});

test("invalid, expired, corrupt or conflicting credentials are rejected, never downgraded", async ({ playwright }) => {
  const anaToken = (await cookieAccessToken(anaContext)) as string;
  const benToken = (await cookieAccessToken(benContext)) as string;
  const cases: [Record<string, string>, string][] = [
    [{ authorization: `Bearer ${benToken}` }, "conflicting_credentials"],
    [{ authorization: "Bearer forged.token.value" }, "invalid_token"],
    [{ authorization: "Basic abc" }, "malformed_authorization"],
  ];
  for (const [headers, code] of cases) {
    const response = await anaContext.request.get("/api/getUserActivity", { headers });
    expect(response.status(), code).toBe(401);
    expect(await response.json()).toMatchObject({ code });
  }
  // The same bearer as the cookie is fine (authFetch on the web).
  expect((await anaContext.request.get("/api/getUserActivity", { headers: { authorization: `Bearer ${anaToken}` } })).status()).toBe(200);

  const fresh = await playwright.request.newContext({ baseURL: BASE });
  // Mobile style: bearer only, no cookie.
  expect((await fresh.get("/api/getUserActivity", { headers: { authorization: `Bearer ${benToken}` } })).status()).toBe(200);
  // A corrupt session cookie is rejected, not treated as a guest.
  const corrupt = await fresh.get("/api/getUserActivity", { headers: { cookie: `${COOKIE}=base64-bm90LWpzb24` } });
  expect(await corrupt.json()).toMatchObject({ code: "invalid_session" });
  // Public reads stay public with a bad credential.
  expect((await fresh.get("/api/porch/feed?limit=1", { headers: { authorization: "Bearer forged.token.value" } })).status()).toBe(200);
  await fresh.dispose();
});

test("two browsers keep separate sessions: signing one out leaves the other signed in", async ({ browser }) => {
  const first = await signedInContext(browser, ana);
  const second = await signedInContext(browser, ana);
  const response = await first.request.post("/auth/signout", { headers: SAME_ORIGIN, maxRedirects: 0 });
  expect(response.status()).toBe(303);
  expect(response.headers()["set-cookie"]).toMatch(new RegExp(`${COOKIE}=;|${COOKIE}=[^;]*;[^,]*Max-Age=0`, "i"));
  await first.clearCookies({ name: new RegExp(`^${COOKIE}`) });
  expect((await first.request.get("/api/getUserActivity")).status()).toBe(401);
  expect((await second.request.get("/api/getUserActivity")).status()).toBe(200);
  await first.close();
  await second.close();
});

test("an expiring session is refreshed by the server on the next page load", async ({ browser }) => {
  const { session } = await signIn(ben);
  const context = await browser.newContext({ baseURL: BASE });
  await context.addCookies(sessionCookies({ ...session, expires_at: Math.floor(Date.now() / 1000) - 60 } as never));
  const response = await context.request.get("/about");
  expect(response.status()).toBe(200);
  const refreshed = await cookieAccessToken(context);
  expect(refreshed).not.toBeNull();
  expect(refreshed).not.toBe(session.access_token);
  expect((await context.request.get("/api/getUserActivity")).status()).toBe(200);
  await context.close();
});

test("password recovery and sign-up confirmation links sign the learner in on this site only", async ({ browser }) => {
  const learner = await createAccount("cara");
  const link = await admin.auth.admin.generateLink({ type: "recovery", email: learner.email });
  const token = link.data.properties?.hashed_token as string;
  const context = await browser.newContext({ baseURL: BASE });
  const page = await context.newPage();
  await page.goto(`/auth/confirm?token_hash=${token}&type=recovery&next=${encodeURIComponent("https://evil.example")}`);
  await expect(page).toHaveURL(`${BASE}/update-password`);
  const newPassword = "N3w-password-for-cara!";
  await page.getByPlaceholder("Enter your password").fill(newPassword);
  await page.getByPlaceholder("Re-enter Password to Confirm").fill(newPassword);
  await page.getByRole("button", { name: "Reset Password" }).click();
  await expect(page).toHaveURL(`${BASE}/`);
  await signIn({ email: learner.email, password: newPassword });
  // A used link can't be replayed (in a browser that isn't signed in).
  const replay = await (await browser.newContext({ baseURL: BASE })).newPage();
  await replay.goto(`/auth/confirm?token_hash=${token}&type=recovery`);
  await expect(replay).toHaveURL(`${BASE}/login?error=link`);
  await expect(replay.getByText("That sign-in link has expired or was already used.", { exact: false })).toBeVisible();
  expect(await cookieAccessToken(replay.context())).toBeNull();
  await replay.context().close();

  const fresh = `dana.${Date.now()}@example.test`;
  const signup = await admin.auth.admin.generateLink({ type: "signup", email: fresh, password: "S1gn-up-password!" });
  const other = await browser.newContext({ baseURL: BASE });
  const confirm = await other.newPage();
  await confirm.goto(`/auth/confirm?token_hash=${signup.data.properties?.hashed_token}&type=signup&next=${encodeURIComponent("//evil.example")}`);
  await expect(confirm).toHaveURL(`${BASE}/`);
  expect(await cookieAccessToken(other)).not.toBeNull();
  if (signup.data.user) await admin.auth.admin.deleteUser(signup.data.user.id);
  await context.close();
  await other.close();
});

test("the OAuth and email callback refuses bad or missing codes without leaking detail", async ({ page }) => {
  for (const query of ["code=not-a-real-code", "error=access_denied&error_description=denied", "", "token_hash=x&type=unknown"]) {
    const path = query.startsWith("token_hash") ? `/auth/confirm?${query}` : `/auth/callback?${query}`;
    await page.goto(path);
    await expect(page, path).toHaveURL(`${BASE}/login?error=link`);
  }
});

test("a learner sets their public name on the dashboard; posts show it, and the email only when shared", async ({ request }) => {
  const benApi = benContext.request;
  const author = async () => {
    const feed = (await (await request.get("/api/porch/feed?limit=100")).json()) as { new_id: string; authorName: string | null; authorEmail: string | null }[];
    const item = feed.find((entry) => entry.new_id === benPost);
    return { authorName: item?.authorName, authorEmail: item?.authorEmail };
  };
  // No username yet: no name at all (the page shows "Community learner"), never part of the email.
  expect(await author()).toEqual({ authorName: null, authorEmail: null });

  // The API: own profile only, validated, CSRF-checked.
  expect((await benApi.patch("/api/profile/public", { data: { username: "Bad Name!" }, headers: SAME_ORIGIN })).status()).toBe(422);
  expect((await benApi.patch("/api/profile/public", { data: { username: "ok-name", id: ana.id }, headers: SAME_ORIGIN })).status()).toBe(422);
  expect((await benApi.patch("/api/profile/public", { data: { username: "ok-name" }, headers: CROSS_SITE })).status()).toBe(403);
  expect((await request.get("/api/profile/public")).status()).toBe(401);

  // The dashboard card, on mobile and desktop.
  const page = await benContext.newPage();
  const username = `ben-${ben.id.slice(0, 8)}`;
  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(viewport);
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: "How you appear on the Porch" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Show my email on my posts and comments").check();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();
  expect(await author()).toEqual({ authorName: username, authorEmail: ben.email });

  // Taken by someone else: refused.
  expect((await anaContext.request.patch("/api/profile/public", { data: { username }, headers: SAME_ORIGIN })).status()).toBe(409);

  // Clearing both returns to "Community learner", with the email hidden.
  const cleared = await benApi.patch("/api/profile/public", { data: { username: "", shareEmail: false }, headers: SAME_ORIGIN });
  expect(await cleared.json()).toEqual({ username: null, shareEmail: false, displayName: "Community learner" });
  expect(await author()).toEqual({ authorName: null, authorEmail: null });
  await page.close();
});
