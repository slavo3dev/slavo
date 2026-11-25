/**
 * Phase 02B.2 B6: synthetic QA accounts on the LOCAL stack, each in a known learning state, for
 * manual testing (docs/slavo-3.0/22-qa-beta-handoff.md §3).
 *
 *   supabase start && supabase db reset
 *   node scripts/test/local-app.mjs            # leave running (port 3100)
 *   node_modules/.bin/jiti scripts/qa/seed-local.ts
 *
 * It refuses any stack that isn't local (tests/integration/helpers.ts). It deletes only earlier
 * `qa-*@example.test` accounts it made, then creates them again through the real app and API.
 * The one shared password is generated per run and printed once: these accounts exist only in
 * the disposable local database. No real learner data is read or written.
 */
import { randomUUID } from "node:crypto";
import { tracks } from "../../lib/learning/catalog/tracks";
import { admin, BASE, env } from "../../tests/integration/helpers";
import { complete, getData, makeMentor, playSession, savePlan, shiftDays, today } from "../../tests/integration/learning-helpers";

type Response = { status(): number; text(): Promise<string>; json(): Promise<unknown> };
type Options = { headers?: Record<string, string>; data?: unknown };

// The helpers take Playwright's request context; this is the same surface over fetch.
const call = async (method: string, url: string, options: Options = {}): Promise<Response> => {
  const response = await fetch(url, {
    method,
    headers: { ...(options.data !== undefined ? { "Content-Type": "application/json" } : {}), ...options.headers },
    body: options.data !== undefined ? JSON.stringify(options.data) : undefined,
  });
  const body = await response.text();
  return { status: () => response.status, text: async () => body, json: async () => JSON.parse(body) };
};
const request = {
  get: (url: string, options?: Options) => call("GET", url, options),
  post: (url: string, options?: Options) => call("POST", url, options),
  put: (url: string, options?: Options) => call("PUT", url, options),
} as unknown as Parameters<typeof savePlan>[0];

const password = `Qa-${randomUUID().slice(0, 13)}`;
const firstOutcome = tracks.find((track) => track.id === "ai-from-zero")?.outcomes[0];
if (!firstOutcome) throw new Error("AI From Zero track missing");
const outcome: string = firstOutcome;

async function account(name: string): Promise<{ id: string; token: string; email: string }> {
  const email = `qa-${name}@example.test`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data.user) throw new Error(`createUser ${email}: ${error?.message}`);
  const signIn = await fetch(`${env.apiUrl}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: env.anonKey, "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
  const token = (await signIn.json()).access_token as string;
  return { id: data.user.id, token, email };
}

async function main() {
  if (env.target !== "local") throw new Error("Local stack only.");
  if ((await fetch(BASE).catch(() => null))?.ok !== true) throw new Error(`Start the app first: node scripts/test/local-app.mjs (expects ${BASE}).`);

  // Remove earlier QA accounts (synthetic, local only).
  const { data: users } = await admin.auth.admin.listUsers({ perPage: 1000 });
  for (const user of users?.users ?? []) if (/^qa-[a-z0-9-]+@example\.test$/.test(user.email ?? "")) await admin.auth.admin.deleteUser(user.id);

  const rows: [string, string][] = [];
  const add = (email: string, state: string) => rows.push([email, state]);

  const fresh = await account("new");
  add(fresh.email, "Signed up, no plan: /start → placement → Save my plan (QA-1)");

  const day1 = await account("day1");
  await savePlan(request, day1.token, { outcomes: [outcome], sessionMinutes: 45 });
  await today(request, day1.token);
  add(day1.email, "45 min, every day; today's first session issued, untouched (QA-1)");

  const recall = await account("recall");
  await savePlan(request, recall.token, { outcomes: [outcome], sessionMinutes: 45 });
  const first = await today(request, recall.token);
  await playSession(request, recall.token, first, { mastery: "pass" });
  await complete(request, recall.token, first.sessionId);
  shiftDays(recall.id, 1);
  add(recall.email, "Day one recorded yesterday; today opens with recall (QA-2)");

  const resume = await account("resume");
  await savePlan(request, resume.token, { outcomes: [outcome], sessionMinutes: 45 });
  const r1 = await today(request, resume.token);
  await playSession(request, resume.token, r1, { mastery: "pass" });
  await complete(request, resume.token, r1.sessionId);
  shiftDays(resume.id, 1);
  await playSession(request, resume.token, await today(request, resume.token), { limit: 2 });
  shiftDays(resume.id, 1);
  add(resume.email, "Yesterday's session part-done; today resumes it (QA-3)");

  const behind = await account("behind");
  await savePlan(request, behind.token, { outcomes: [outcome], sessionMinutes: 24, studyDays: ["mon", "wed", "fri"] });
  for (let index = 0; index < 3; index += 1) {
    const day = await today(request, behind.token);
    if (day.status === "issued") {
      await playSession(request, behind.token, day, { mastery: "pass" });
      await complete(request, behind.token, day.sessionId);
    }
    shiftDays(behind.id, 2);
  }
  shiftDays(behind.id, 14);
  add(behind.email, "24 min Mon/Wed/Fri; a few sessions done, then 2 weeks missed: behind, catch-up, projection (QA-4)");

  const tz = await account("kiritimati");
  await savePlan(request, tz.token, { outcomes: [outcome], sessionMinutes: 45, timeZone: "Pacific/Kiritimati" });
  await today(request, tz.token);
  add(tz.email, "Plan in Pacific/Kiritimati (UTC+14); its day differs from UTC (QA-5)");

  const exhausted = await account("needs-mentor");
  await savePlan(request, exhausted.token, { outcomes: [outcome], sessionMinutes: 45 });
  let waiting: { skillId: string } | undefined;
  for (let index = 0; index < 10 && !waiting; index += 1) {
    if (index > 0) shiftDays(exhausted.id, 1);
    const day = await today(request, exhausted.token);
    if (day.status === "issued") {
      await playSession(request, exhausted.token, day, { mastery: "fail" });
      await complete(request, exhausted.token, day.sessionId);
    }
    waiting = ((await getData(request, exhausted.token, "skills")).skills as { skillId: string; state: string }[]).find((skill) => skill.state === "needs_mentor_review");
  }
  if (!waiting) throw new Error("No recall pool ran out; seed incomplete.");
  add(exhausted.email, `Failed every mastery check: "${waiting.skillId}" needs a mentor review; not yet requested (QA-6)`);

  const requested = await account("mentor-requested");
  await savePlan(request, requested.token, { outcomes: [outcome], sessionMinutes: 45 });
  let pending: { skillId: string } | undefined;
  for (let index = 0; index < 10 && !pending; index += 1) {
    if (index > 0) shiftDays(requested.id, 1);
    const day = await today(request, requested.token);
    if (day.status === "issued") {
      await playSession(request, requested.token, day, { mastery: "fail" });
      await complete(request, requested.token, day.sessionId);
    }
    pending = ((await getData(request, requested.token, "skills")).skills as { skillId: string; state: string }[]).find((skill) => skill.state === "needs_mentor_review");
  }
  if (!pending) throw new Error("No recall pool ran out; seed incomplete.");
  const asked = await request.post(`${BASE}/api/v1/me/skills/${pending.skillId}/mentor-review`, { headers: { Authorization: `Bearer ${requested.token}`, "Slavo-Api-Version": "v1" }, data: { clientEventId: randomUUID(), note: "I mixed up two of the examples; happy to explain." } });
  if (asked.status() !== 201 && asked.status() !== 200) throw new Error(`mentor request: ${await asked.text()}`);
  add(requested.email, "Mentor review requested; waiting in the mentor queue (QA-6)");

  const mentor = await account("mentor");
  makeMentor(mentor.id);
  add(mentor.email, "Mentor: /app/mentor shows the open request (QA-6)");

  const outsider = await account("outsider");
  add(outsider.email, "Second account for isolation checks; no plan (QA-7)");

  console.log(`\nSynthetic QA accounts on the local stack (${BASE}). Password for all: ${password}\n`);
  for (const [email, state] of rows) console.log(`  ${email.padEnd(36)} ${state}`);
  console.log("\nRe-run to start again from these states. Local stack only; nothing here exists on production.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
