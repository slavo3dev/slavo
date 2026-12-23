import { expect, test } from "@playwright/test";

// Every route that reads or changes private data must refuse a request with
// no session, even when the body or query names a user.
const protectedRequests: { method: "get" | "post" | "put" | "patch" | "delete"; url: string; data?: unknown }[] = [
  { method: "get", url: "/api/notifications?email=someone@example.com" },
  { method: "patch", url: "/api/notifications/read", data: { id: 1 } },
  { method: "post", url: "/api/cancel-subscription", data: { userId: "00000000-0000-0000-0000-000000000000" } },
  { method: "post", url: "/api/checkout-sessions/create", data: { userId: "x", email: "someone@example.com", priceId: "price_123" } },
  { method: "get", url: "/api/getUserActivity?email=someone@example.com" },
  { method: "patch", url: "/api/updateUserActivity", data: { email: "someone@example.com", weekly_goal: 3 } },
  { method: "post", url: "/api/createDailyUpdate", data: { text: "x", source: "https://example.com", email: "someone@example.com" } },
  { method: "post", url: "/api/porch/viewer", data: { ids: ["1"] } },
  { method: "patch", url: "/api/porch/1", data: { text: "edited" } },
  { method: "post", url: "/api/porch/1/like" },
  { method: "post", url: "/api/postPorchComments", data: { message: "hi", userInfo: "someone@example.com", sourceId: "1" } },
  { method: "put", url: "/api/postPorchComments?id=1", data: { message: "edited" } },
  { method: "delete", url: "/api/postPorchComments?id=1" },
  { method: "post", url: "/api/postComments", data: { message: "hi", userInfo: "someone@example.com", sourceId: 1 } },
  { method: "delete", url: "/api/postComments?id=1" },
  { method: "post", url: "/api/createSource", data: { text: "x", source: "https://example.com", category: "AI", email: "someone@example.com" } },
  { method: "post", url: "/api/answerByAi", data: { questionInput: "hello" } },
  { method: "post", url: "/api/sources/1/like" },
  { method: "post", url: "/api/sources/viewer", data: { ids: [1] } },
  { method: "get", url: "/api/cron/expire-subscriptions" },
];

for (const { method, url, data } of protectedRequests) {
  test(`${method.toUpperCase()} ${url} requires a session`, async ({ request }) => {
    const response = await request[method](url, data === undefined ? {} : { data });
    expect(response.status()).toBe(401);
  });
}

test("forged bearer tokens are rejected", async ({ request }) => {
  const response = await request.get("/api/notifications", { headers: { Authorization: "Bearer not-a-real-token" } });
  expect(response.status()).toBe(401);
});

for (const url of ["/api/updateSources", "/api/check-user-email", "/api/getSources"]) {
  test(`removed endpoint ${url} is gone`, async ({ request }) => {
    expect((await request.post(url, { data: {} })).status()).toBe(404);
  });
}

test("the public Porch feed and page data carry no author emails (unless shared) or like lists", async ({ request }) => {
  const feed = await request.get("/api/porch/feed?limit=5");
  expect(feed.status()).toBe(200);
  const items = (await feed.json()) as Record<string, unknown>[];
  for (const item of items) {
    expect(Object.keys(item).sort()).toEqual(["authorEmail", "authorName", "created_at", "isMine", "likedByMe", "likesCount", "new_id", "source", "text"]);
    // Seeded authors haven't chosen to share their email (migration 0500).
    expect(item.authorEmail).toBeNull();
  }
  const page = await (await request.get("/porch")).text();
  expect(page).not.toContain('"email":');
  expect(page).not.toContain('"likes":[');

  if (items[0]) {
    const comments = await request.get(`/api/getPorchComments?sourceId=${encodeURIComponent(String(items[0].new_id))}`);
    expect(comments.status()).toBe(200);
    for (const comment of (await comments.json()) as Record<string, unknown>[]) {
      expect(comment).not.toHaveProperty("userInfo");
      expect(comment.authorEmail ?? null).toBeNull();
    }
  }
});

test("free resources page data carries no submitter emails or like lists", async ({ request }) => {
  const page = await (await request.get("/free-resources")).text();
  expect(page).not.toContain('"email":');
  expect(page).not.toContain('"likes":');
});

test("login page survives hostile return paths", async ({ page }) => {
  for (const next of ["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)"]) {
    const response = await page.goto(`/login?next=${encodeURIComponent(next)}`);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    expect(new URL(page.url()).host).toBe("localhost:3100");
  }
});
