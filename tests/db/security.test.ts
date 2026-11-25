import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { dbEnv } from "./env";

/**
 * Database security tests (Phase 02A, extended in 02B.1). They run against the local disposable stack or an
 * explicitly named staging project (see env.ts), through the real Supabase API (PostgREST
 * and Auth), as anon, as two signed-in learners and as the server's service role.
 * Synthetic accounts only (example.test).
 */
const env = dbEnv();
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(env.apiUrl, env.serviceKey, options);
const anon = createClient(env.apiUrl, env.anonKey, options);

interface Learner {
  id: string;
  email: string;
  client: SupabaseClient;
}

const run = randomUUID().slice(0, 8);
const created: string[] = [];

async function learner(email: string): Promise<Learner> {
  const password = `${randomUUID()}Aa1!`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data.user) throw new Error(`createUser ${email}: ${error?.message}`);
  created.push(data.user.id);
  const client = createClient(env.apiUrl, env.anonKey, options);
  const signIn = await client.auth.signInWithPassword({ email, password });
  if (signIn.error) throw new Error(`signIn ${email}: ${signIn.error.message}`);
  return { id: data.user.id, email, client };
}

let ana: Learner;
let ben: Learner;
let cara: Learner;

/** A seeded Porch post (supabase/seed.sql); production Porch ids are uuids. */
const SEEDED_POST = "00000000-0000-4000-8000-000000000001";

beforeAll(async () => {
  // The suite needs the freshly seeded database: deleting test accounts afterwards correctly
  // cascades their private legacy rows (notifications, activity), so state isn't reusable.
  if (env.sql("select count(*) from public.user_activity where user_email = 'ana.legacy@example.test'") !== "1" || env.sql("select count(*) from public.porch where user_id is not null") !== "0") {
    throw new Error("Reset the database first (local: supabase db reset), then run yarn test:db.");
  }
  // Remove synthetic accounts left by an interrupted run.
  const existing = await admin.auth.admin.listUsers({ perPage: 1000 });
  for (const user of existing.data?.users ?? []) if (user.email?.endsWith("@example.test")) await deleteAccount(user.id);
  // ana.legacy and ben.legacy match the seeded legacy rows; cara is new.
  ana = await learner("ana.legacy@example.test");
  ben = await learner("ben.legacy@example.test");
  cara = await learner(`cara.${run}@example.test`);
  // Production's create_profile_for_user trigger already created each profile; the server
  // (service role) records the subscription.
  await admin.from("profile").update({ is_subscribed: true, interval: "unlimited", stripe_customer: "cus_synthetic_ana", subscription_id: "sub_synthetic_ana" }).eq("id", ana.id);
  await admin.from("profile").update({ is_subscribed: false }).eq("id", ben.id);
});

afterAll(async () => {
  // Account deletion must work with learning history present (cascades and set-null links).
  for (const id of created) await deleteAccount(id);
});

/**
 * Since migration 0600 the profile goes with its account (ON DELETE CASCADE), but a live
 * Stripe subscription blocks deletion: the synthetic one ends first, as Stripe's webhook would
 * record it. Learning history cascades.
 */
async function deleteAccount(id: string) {
  env.sql(`update public.profile set is_subscribed = false, subscription_id = null where id = '${id}'`);
  const { error } = await admin.auth.admin.deleteUser(id);
  if (error) throw new Error(`deleteUser: ${error.message}`);
}

describe(`environment (${env.target})`, () => {
  it("is the local stack or a named staging project", () => {
    expect(["local", "staging"]).toContain(env.target);
  });
});

describe("anonymous access", () => {
  it("reads only public display fields of community tables", async () => {
    expect((await anon.from("porch").select("new_id, created_at, text, source, like_count").limit(5)).error).toBeNull();
    expect((await anon.from("sources").select("id, text, source, category, like").limit(5)).error).toBeNull();
    expect((await anon.from("comments").select("id, message, sourceId").limit(5)).error).toBeNull();
    for (const [table, column] of [
      ["porch", "email"],
      ["porch", "likes"],
      ["porch", "user_id"],
      ["porch-comments", "userInfo"],
      ["comments", "userInfo"],
      ["sources", "email"],
      ["sources", "likes"],
    ] as const) {
      const { error } = await anon.from(table).select(column).limit(1);
      expect(error?.code, `${table}.${column}`).toBe("42501");
    }
    expect((await anon.from("porch").select("*").limit(1)).error?.code).toBe("42501");
  });

  it("can't read private tables or write anything except a bounded contact message", async () => {
    for (const table of ["profile", "notifications", "user_activity", "contact_messages", "porch_likes", "learner_profiles", "learning_plans", "plan_revisions", "scheduled_sessions", "knowledge_check_results", "reflections", "sync_events"]) {
      const { error } = await anon.from(table).select("*").limit(1);
      expect(error?.code, table).toBe("42501");
    }
    expect((await anon.from("porch").insert({ text: "anon post" })).error?.code).toBe("42501");
    expect((await anon.from("porch").update({ text: "defaced" }).eq("new_id", SEEDED_POST)).error?.code).toBe("42501");
    expect((await anon.from("porch").delete().eq("new_id", SEEDED_POST)).error?.code).toBe("42501");
    expect((await anon.from("contact_messages").insert({ email: "visitor@example.test", name: "Visitor", message: "Hello from the test suite." })).error).toBeNull();
    expect((await anon.from("contact_messages").insert({ email: "visitor@example.test", message: "x".repeat(5001) })).error?.code).toBe("42501");
  });

  it("can't call learning functions or the private backfill", async () => {
    expect((await anon.rpc("complete_session", { p_session_id: randomUUID(), p_client_event_id: randomUUID() })).error).not.toBeNull();
    expect((await anon.rpc("submit_knowledge_check", { p_session_id: randomUUID(), p_lesson_id: "x", p_lesson_version: "x", p_check_id: "x", p_option_id: "x" })).error).not.toBeNull();
    expect((await ben.client.rpc("backfill_legacy_owners")).error).not.toBeNull();
  });

  it("has no column grant on any email, like-list or Stripe column, and executes no public function", () => {
    const columns = env.sql(`select table_name || '.' || column_name from information_schema.column_privileges
      where table_schema = 'public' and grantee in ('anon', 'authenticated') and privilege_type = 'SELECT'
      and column_name in ('email', 'likes', 'userInfo', 'user_email', 'recipient_email', 'actor_email', 'stripe_customer', 'subscription_id') order by 1`);
    expect(columns).toBe("");
    const functions = env.sql(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'EXECUTE') order by 1`);
    expect(functions).toBe("");
  });
});

describe("ownership backfill", () => {
  it("links legacy rows by exact email to one account, never guesses, and is idempotent", () => {
    const report = () => env.sql("select table_name || ':' || linked || ':' || unmatched from private.backfill_legacy_owners() order by 1");
    const first = report();
    expect(report()).toBe(first);
    const unmatched = (name: string) => Number(must(first.split("\n").find((line) => line.startsWith(`${name}:`))).split(":")[2]);
    // Unmatched = rows whose email belongs to no account (or to several): counted, never guessed.
    expect(unmatched("porch")).toBe(Number(env.sql("select count(*) from public.porch p where p.email is not null and (select count(*) from auth.users u where lower(u.email) = lower(p.email)) <> 1")));
    expect(env.sql("select count(*) from public.porch where email = 'gone@example.test' and user_id is not null")).toBe("0");
    expect(env.sql("select count(*) from public.\"porch-comments\" where \"userInfo\" #>> '{}' = 'stranger@example.test' and user_id is not null")).toBe("0");
    expect(env.sql(`select count(*) from public.porch where text = 'Finished the verification lesson today.' and user_id = '${ana.id}'`)).toBe("1");
    expect(env.sql(`select count(*) from public.notifications where recipient_email = '${ana.email}' and recipient_id = '${ana.id}' and actor_id = '${ben.id}'`)).toBe("1");
    // Like arrays become rows for real accounts only, and the count follows.
    expect(env.sql(`select count(*) from public.porch_likes l join public.porch p on p.new_id = l.porch_id where p.text like 'Week two%'`)).toBe("1");
    expect(env.sql(`select like_count from public.porch where text like 'Week two%'`)).toBe("1");
  });
});

describe("cross-account access to legacy tables", () => {
  it("stamps the owner from the verified token; a client can't choose or forge it", async () => {
    const forged = await ana.client.from("porch").insert({ text: "forged", user_id: ben.id });
    expect(forged.error?.code).toBe("42501");
    const withEmail = await ana.client.from("porch").insert({ text: "with email", email: ben.email });
    expect(withEmail.error?.code).toBe("42501");
    const ok = await ana.client.from("porch").insert({ text: `Ana's post ${run}` });
    expect(ok.error).toBeNull();
    const stored = await admin.from("porch").select("user_id, email").eq("text", `Ana's post ${run}`).single();
    expect(stored.data).toEqual({ user_id: ana.id, email: ana.email });
  });

  it("lets only the owner edit or delete a post or comment", async () => {
    const post = must((await admin.from("porch").select("new_id").eq("text", `Ana's post ${run}`).single()).data);
    const benEdit = await ben.client.from("porch").update({ text: "hijacked" }).eq("new_id", post.new_id).select("new_id");
    expect(benEdit.data ?? []).toHaveLength(0);
    const benDelete = await ben.client.from("porch").delete().eq("new_id", post.new_id).select("new_id");
    expect(benDelete.data ?? []).toHaveLength(0);
    expect((await ana.client.from("porch").update({ source: "https://example.test/x" }).eq("new_id", post.new_id)).error?.code).toBe("42501");
    expect((await ana.client.from("porch").update({ text: "edited by Ana" }).eq("new_id", post.new_id).select("new_id")).data).toHaveLength(1);
    const comment = await ben.client.from("porch-comments").insert({ message: `Ben's comment ${run}`, sourceId: post.new_id }).select("id").single();
    expect(comment.error).toBeNull();
    const anaEdit = await ana.client.from("porch-comments").update({ message: "changed" }).eq("id", must(comment.data).id).select("id");
    expect(anaEdit.data ?? []).toHaveLength(0);
  });

  it("keeps likes per account: one like each, counted, and nobody likes on another's behalf", async () => {
    const post = must((await admin.from("porch").select("new_id").eq("text", "edited by Ana").single()).data);
    expect((await ben.client.from("porch_likes").insert({ porch_id: post.new_id })).error).toBeNull();
    expect((await ben.client.from("porch_likes").insert({ porch_id: post.new_id })).error?.code).toBe("23505");
    expect((await cara.client.from("porch_likes").insert({ porch_id: post.new_id, user_id: ana.id })).error?.code).toBe("42501");
    expect((await anon.from("porch").select("like_count").eq("new_id", post.new_id).single()).data?.like_count).toBe(1);
    expect((await ana.client.from("porch_likes").select("porch_id").eq("porch_id", post.new_id)).data).toHaveLength(0);
    const unliked = await ben.client.from("porch_likes").delete().eq("porch_id", post.new_id).select("porch_id");
    expect(unliked.error).toBeNull();
    expect(unliked.data).toHaveLength(1);
    expect((await anon.from("porch").select("like_count").eq("new_id", post.new_id).single()).data?.like_count).toBe(0);
  });

  it("keeps profiles, notifications and activity owner-only, and Stripe fields server-only", async () => {
    const own = await ana.client.from("profile").select("id, is_subscribed, interval, cancel_at, cancel_at_period_end");
    expect(own.data).toEqual([{ id: ana.id, is_subscribed: true, interval: "unlimited", cancel_at: null, cancel_at_period_end: null }]);
    expect((await ana.client.from("profile").select("stripe_customer")).error?.code).toBe("42501");
    expect((await ana.client.from("profile").update({ is_subscribed: false }).eq("id", ana.id)).error?.code).toBe("42501");
    expect((await ben.client.from("profile").select("id").eq("id", ana.id)).data).toHaveLength(0);
    // The seeded legacy notification, plus any the comment trigger (migration 0400) created for ana's posts.
    expect((await ana.client.from("notifications").select("id, message")).data?.length).toBeGreaterThanOrEqual(1);
    expect((await ben.client.from("notifications").select("id")).data).toHaveLength(0);
    const note = must((await ana.client.from("notifications").select("id").limit(1).single()).data);
    expect((await ben.client.from("notifications").update({ is_read: true }).eq("id", note.id).select("id")).data ?? []).toHaveLength(0);
    expect((await ana.client.from("user_activity").select("weekly_goal, longest_streak")).data).toEqual([{ weekly_goal: 5, longest_streak: 3 }]);
    expect((await ben.client.from("user_activity").select("weekly_goal")).data).toHaveLength(0);
    expect((await cara.client.from("user_activity").insert({ weekly_goal: 4 })).error).toBeNull();
    expect((await admin.from("user_activity").select("user_id, user_email").eq("user_id", cara.id).single()).data).toEqual({ user_id: cara.id, user_email: cara.email });
  });
});

describe("learning records", () => {
  let sessionId = "";
  let planId = "";
  let revisionId = "";
  const lesson = { id: "afz-verify-ai-claims", version: "2026-12-21.1" };
  const versions = { engine: "engine.2026-12-21.1", template: "t", skillGraph: "s", lessons: "lessons.2026-12-21.1", catalog: "c", assessment: {} };
  const keys = [
    { lesson_id: lesson.id, lesson_version: lesson.version, check_id: "check-a", option_ids: ["a1", "a2", "a3"], answer_option_id: "a2" },
    { lesson_id: lesson.id, lesson_version: lesson.version, check_id: "check-other", option_ids: ["o1", "o2", "o3"], answer_option_id: "o1" },
  ];
  const requirements = [
    { kind: "check", block_id: "b-check-a", lesson_id: lesson.id, lesson_version: lesson.version, check_id: "check-a" },
    { kind: "exercise", block_id: "ex-1", count: 2 },
    { kind: "reflection", block_id: "reflect", min_length: 20 },
  ];
  const issueArgs = (date: string, extra: Record<string, unknown> = {}) => ({
    p_user_id: ana.id, p_revision_id: revisionId, p_local_date: date, p_session_minutes: 24, p_planned_minutes: 22, p_script_id: `session:test:${date}`,
    p_requirements: requirements, p_reviews: [{ skill_id: "ai.verify-claims", lesson_id: lesson.id, lesson_version: lesson.version, offsets: [2, 7, 21, 60] }],
    p_tasks: [{ task_key: `${date}-1`, kind: "lesson", skill_id: "ai.verify-claims", lesson_id: lesson.id, lesson_version: lesson.version, minutes: 12 }],
    p_check_keys: keys, p_script: { id: `session:test:${date}`, kind: "session", steps: [] }, ...extra,
  });

  beforeAll(async () => {
    // The server issuer (lib/learning/persistence/issuer.server.ts) through the service-role-only functions.
    const plan = await admin.rpc("issue_plan", {
      p_user_id: ana.id, p_track_id: "ai-from-zero", p_start_date: "2027-01-04", p_end_date: "2027-04-04", p_time_zone: "Europe/Belgrade",
      p_placement: { blueprint_version: "bp.test", bank_version: "bank.test", starting_level: "foundations", skills: {}, item_ids: [] },
      p_reason: "initial", p_inputs: { sessionMinutes: 24 }, p_versions: versions, p_plan: {}, p_effective_from: "2027-01-04", p_client_event_id: randomUUID(),
    });
    expect(plan.error).toBeNull();
    ({ planId, revisionId } = plan.data as { planId: string; revisionId: string });
    const session = await admin.rpc("issue_session", issueArgs("2027-01-04"));
    expect(session.error).toBeNull();
    sessionId = (session.data as { sessionId: string }).sessionId;
  });

  it("hides one learner's plan and sessions from another, and from anon", async () => {
    expect((await ana.client.from("scheduled_sessions").select("id").eq("id", sessionId)).data).toHaveLength(1);
    expect((await ben.client.from("scheduled_sessions").select("id").eq("id", sessionId)).data).toHaveLength(0);
    expect((await ben.client.from("learning_plans").select("id")).data).toHaveLength(0);
    expect((await ben.client.from("plan_revisions").select("id")).data).toHaveLength(0);
  });

  it("refuses client writes to issued and verified records", async () => {
    expect((await ana.client.from("scheduled_sessions").insert({ user_id: ana.id, plan_id: randomUUID(), revision_id: randomUUID(), local_date: "2027-01-05", planned_minutes: 1, script_id: "x", requirements: [] })).error?.code).toBe("42501");
    expect((await ana.client.from("scheduled_sessions").update({ requirements: [] }).eq("id", sessionId)).error?.code).toBe("42501");
    expect((await ana.client.from("knowledge_check_results").insert({ user_id: ana.id, session_id: sessionId, lesson_id: lesson.id, lesson_version: lesson.version, check_id: "check-a", option_id: "a1", attempt: 1, correct: true, revealed: true })).error?.code).toBe("42501");
    expect((await ana.client.from("completion_events").insert({ user_id: ana.id, session_id: sessionId, client_event_id: randomUUID(), requirements_digest: "x" })).error?.code).toBe("42501");
    expect((await ana.client.from("review_schedules").insert({ user_id: ana.id, skill_id: "x", lesson_id: "x", lesson_version: "x", source_session_id: sessionId, offset_days: 1, due_date: "2027-01-05" })).error?.code).toBe("42501");
  });

  it("won't complete a session before its activities are done", async () => {
    const result = await ana.client.rpc("complete_session", { p_session_id: sessionId, p_client_event_id: randomUUID() });
    expect(result.error).toBeNull();
    expect(result.data).toEqual({ status: "incomplete", missing: ["check-a", "ex-1", "reflect"] });
  });

  it("marks knowledge checks from the private keys, never from the client", async () => {
    const call = (client: SupabaseClient, option: string, check = "check-a") =>
      client.rpc("submit_knowledge_check", { p_session_id: sessionId, p_lesson_id: lesson.id, p_lesson_version: lesson.version, p_check_id: check, p_option_id: option });
    expect((await call(ben.client, "a2")).error?.message).toMatch(/session not found/);
    expect((await call(ana.client, "a2", "check-other")).error?.message).toMatch(/not part of this session/);
    expect((await call(ana.client, "zz")).error?.message).toMatch(/unknown option/);
    expect((await call(ana.client, "a1")).data).toEqual({ correct: false, attempt: 1, revealed: false });
    expect((await call(ana.client, "a3")).data).toEqual({ correct: false, attempt: 2, revealed: true, correctOptionId: "a2" });
    const stale = await ana.client.rpc("submit_knowledge_check", { p_session_id: sessionId, p_lesson_id: lesson.id, p_lesson_version: "2020-01-01.1", p_check_id: "check-a", p_option_id: "a2" });
    expect(stale.error).not.toBeNull();
    expect(env.sql("select count(*) from private.lesson_check_keys")).not.toBe("");
    expect((await ana.client.from("knowledge_check_results").select("correct, revealed").eq("session_id", sessionId)).data).toHaveLength(2);
  });

  it("binds evidence to the learner's own session", async () => {
    expect((await ben.client.from("exercise_evidence").insert({ session_id: sessionId, block_id: "ex-1", kind: "exercise", items_done: 2 })).error).not.toBeNull();
    expect((await ana.client.from("exercise_evidence").insert({ session_id: sessionId, block_id: "ex-1", kind: "exercise", items_done: 1 })).error).toBeNull();
    const partial = await ana.client.rpc("complete_session", { p_session_id: sessionId, p_client_event_id: randomUUID() });
    expect(partial.data).toEqual({ status: "incomplete", missing: ["ex-1", "reflect"] });
    expect((await ana.client.from("exercise_evidence").update({ items_done: 2 }).eq("session_id", sessionId).eq("block_id", "ex-1")).error).toBeNull();
    expect((await ana.client.from("reflections").insert({ session_id: sessionId, local_date: "2027-01-04", text: "too short" })).error).toBeNull();
    expect((await ana.client.rpc("complete_session", { p_session_id: sessionId, p_client_event_id: randomUUID() })).data).toEqual({ status: "incomplete", missing: ["reflect"] });
    // Study time is recorded but never counts toward completion.
    expect((await ana.client.from("study_time").insert({ session_id: sessionId, local_date: "2027-01-04", active_seconds: 3600, source: "web" })).error).toBeNull();
    expect((await ana.client.from("reflections").update({ text: "I'll check every statistic against its source." }).eq("session_id", sessionId)).error).toBeNull();
  });

  it("completes once with verified evidence, idempotently, and schedules the spaced reviews", async () => {
    const eventId = randomUUID();
    const done = await ana.client.rpc("complete_session", { p_session_id: sessionId, p_client_event_id: eventId });
    expect(done.data).toMatchObject({ status: "completed", replayed: false });
    const replay = await ana.client.rpc("complete_session", { p_session_id: sessionId, p_client_event_id: eventId });
    expect(replay.data).toMatchObject({ status: "completed", replayed: true });
    // Migration 0700: the adaptive ladder starts at step 0 (1 day after the actual activity); later steps follow each review.
    const reviews = await ana.client.from("review_schedules").select("offset_days, due_date, step").order("offset_days");
    expect(reviews.data).toEqual([{ offset_days: 1, due_date: "2027-01-05", step: 0 }]);
    expect((await ben.client.from("review_schedules").select("id")).data).toHaveLength(0);
    // Completed history can't be rewritten, even by the server: the service role has no write
    // grant (migration 0400), and the table is append-only for its owner too.
    expect((await admin.from("completion_events").update({ requirements_digest: "changed" }).eq("session_id", sessionId)).error?.code).toBe("42501");
    expect(() => env.sql(`update public.completion_events set requirements_digest = 'changed' where session_id = '${sessionId}'`)).toThrow(/append-only/);
    expect((await ana.client.rpc("submit_knowledge_check", { p_session_id: sessionId, p_lesson_id: lesson.id, p_lesson_version: lesson.version, p_check_id: "check-a", p_option_id: "a2" })).error?.message).toMatch(/not open/);
  });

  it("deduplicates sync events per learner by client event id", async () => {
    const clientEventId = randomUUID();
    const event = { client_event_id: clientEventId, kind: "reflection", payload: { text: "offline reflection" }, device_id: "test-device" };
    expect((await ana.client.from("sync_events").insert(event)).error).toBeNull();
    expect((await ana.client.from("sync_events").insert(event)).error?.code).toBe("23505");
    expect((await ben.client.from("sync_events").insert(event)).error).toBeNull();
    expect((await ana.client.from("sync_events").select("client_event_id")).data).toHaveLength(1);
  });

  it("lets only the service role issue, and only through the issuing functions", async () => {
    for (const client of [anon, ana.client]) {
      expect((await client.rpc("issue_session", issueArgs("2027-01-05"))).error?.code, "issue_session").toBe("42501");
      expect((await client.rpc("issue_plan", { p_user_id: ana.id, p_track_id: "x", p_start_date: "2027-01-04", p_end_date: "2027-02-04", p_time_zone: "UTC", p_placement: null, p_reason: "initial", p_inputs: {}, p_versions: versions, p_plan: {}, p_effective_from: "2027-01-04", p_client_event_id: randomUUID() })).error?.code, "issue_plan").toBe("42501");
    }
    // Direct writes by the service role are refused: it can't forge a session, a result or a completion.
    expect((await admin.from("scheduled_sessions").insert({ user_id: ana.id, plan_id: planId, revision_id: revisionId, local_date: "2027-01-06", planned_minutes: 1, script_id: "x", requirements: [] })).error?.code).toBe("42501");
    expect((await admin.from("knowledge_check_results").insert({ user_id: ana.id, session_id: sessionId, lesson_id: lesson.id, lesson_version: lesson.version, check_id: "check-a", option_id: "a2", attempt: 9, correct: true, revealed: true })).error?.code).toBe("42501");
    expect((await admin.from("completion_events").insert({ user_id: ana.id, session_id: sessionId, client_event_id: randomUUID(), requirements_digest: "x" })).error?.code).toBe("42501");
    // It still reads, for support.
    expect((await admin.from("scheduled_sessions").select("id").eq("id", sessionId)).data).toHaveLength(1);
  });

  it("issues idempotently, guards answer keys, and keeps sessions inside the current plan", async () => {
    const again = await admin.rpc("issue_session", issueArgs("2027-01-04"));
    expect(again.data).toEqual({ sessionId, replayed: true });
    const changedKey = await admin.rpc("issue_session", issueArgs("2027-01-06", { p_check_keys: [{ ...keys[0], answer_option_id: "a1" }] }));
    expect(changedKey.error?.message).toMatch(/changed without a version bump/);
    const missingKey = await admin.rpc("issue_session", issueArgs("2027-01-06", { p_check_keys: [], p_requirements: [{ kind: "check", block_id: "b", lesson_id: "unknown-lesson", lesson_version: "1", check_id: "c" }] }));
    expect(missingKey.error?.message).toMatch(/missing answer key/);
    expect((await admin.rpc("issue_session", issueArgs("2026-12-01"))).error?.message).toMatch(/outside the plan/);
    expect((await admin.rpc("issue_session", { ...issueArgs("2027-01-06"), p_user_id: ben.id })).error?.message).toMatch(/revision not found/);
  });

  it("a new revision supersedes open sessions from its date and never touches completed history", async () => {
    const open = await admin.rpc("issue_session", issueArgs("2027-01-08"));
    const openId = (open.data as { sessionId: string }).sessionId;
    const revised = await admin.rpc("issue_plan", {
      p_user_id: ana.id, p_track_id: "ai-from-zero", p_start_date: "2027-01-04", p_end_date: "2027-04-04", p_time_zone: "Europe/Belgrade",
      p_placement: null, p_reason: "schedule_change", p_inputs: { sessionMinutes: 45 }, p_versions: versions, p_plan: {}, p_effective_from: "2027-01-05", p_client_event_id: randomUUID(),
    });
    expect(revised.data).toMatchObject({ planId, revision: 2 });
    const sessions = await ana.client.from("scheduled_sessions").select("id, status").in("id", [sessionId, openId]);
    expect(Object.fromEntries((sessions.data ?? []).map((row) => [row.id, row.status]))).toEqual({ [sessionId]: "completed", [openId]: "superseded" });
    expect((await ana.client.from("task_occurrences").select("status").eq("session_id", openId)).data).toEqual([{ status: "superseded" }]);
    expect((await ana.client.from("completion_events").select("id").eq("session_id", sessionId)).data).toHaveLength(1);
    // The old revision can no longer issue sessions.
    expect((await admin.rpc("issue_session", issueArgs("2027-01-11"))).error?.message).toMatch(/not current/);
    expect((await ana.client.from("plan_revisions").select("revision").order("revision")).data).toEqual([{ revision: 1 }, { revision: 2 }]);
  });
});

describe("Phase 02B.2 Part B: recall, mastery, journal and the review ladder (migration 0700)", () => {
  const lesson = { id: "afz-test-lesson", version: "2026-12-27.1" };
  const versions = { engine: "engine.2026-12-21.2", template: "t", skillGraph: "s", lessons: "lessons.2026-12-27.1", catalog: "c", assessment: {} };
  const recallKey = (check: string) => ({ lesson_id: lesson.id, lesson_version: lesson.version, check_id: check, option_ids: ["a", "b", "c"], answer_option_id: "b", purpose: "recall" });
  const recallReq = (block: string, check: string, purpose: "mastery" | "review", skill = "ai.limits", reviewId: number | null = null) => ({ kind: "recall", block_id: block, purpose, skill_id: skill, lesson_id: lesson.id, lesson_version: lesson.version, check_id: check, review_id: reviewId });
  const explainReq = (block: string, skill = "ai.limits") => ({ kind: "explanation", block_id: block, skill_id: skill, lesson_id: lesson.id, min_length: 20, prompts: ["what", "how", "problem", "learned"] });
  const goodAnswers = { what: "I summarised my own meeting notes.", how: "I compared each bullet with the notes.", problem: "It saves time on weekly updates.", learned: "Fluent output still needs checking." };
  let revisionId = "";
  const issue = async (date: string, requirements: unknown[], keys: unknown[], reviews: unknown[] = []) => {
    const result = await admin.rpc("issue_session", {
      p_user_id: cara.id, p_revision_id: revisionId, p_local_date: date, p_session_minutes: 24, p_planned_minutes: 20, p_script_id: `session:b:${date}`,
      p_requirements: requirements, p_reviews: reviews, p_tasks: [], p_check_keys: keys, p_script: { id: `session:b:${date}`, kind: "session", steps: [] },
    });
    expect(result.error).toBeNull();
    return (result.data as { sessionId: string }).sessionId;
  };
  const recall = (session: string, block: string, option: string, who: Learner = cara) => who.client.rpc("submit_recall", { p_session_id: session, p_block_id: block, p_option_id: option });

  beforeAll(async () => {
    const plan = await admin.rpc("issue_plan", {
      p_user_id: cara.id, p_track_id: "ai-from-zero", p_start_date: "2027-01-04", p_end_date: "2027-04-04", p_time_zone: "Europe/Belgrade",
      p_placement: { blueprint_version: "bp.test", bank_version: "bank.test", starting_level: "building", skills: { "ai.how-ai-answers": "skip", "data.confidentiality": "skip" }, item_ids: [] },
      p_reason: "initial", p_inputs: {}, p_versions: versions,
      p_plan: { skills: [{ skillId: "ai.limits", safety: false }, { skillId: "ai.how-ai-answers", safety: false }, { skillId: "data.confidentiality", safety: true }] },
      p_effective_from: "2027-01-04", p_client_event_id: randomUUID(),
    });
    expect(plan.error).toBeNull();
    revisionId = (plan.data as { revisionId: string }).revisionId;
  });

  it("credits placement skips at plan time, never for a safety topic", async () => {
    const rows = await cara.client.from("skill_mastery").select("skill_id, source");
    expect(rows.data).toEqual([{ skill_id: "ai.how-ai-answers", source: "placement" }]);
  });

  it("refuses an issued recall question without a recall-purpose key", async () => {
    const practiceKey = { ...recallKey("recall-nokey"), purpose: "practice", check_id: "recall-nokey" };
    const result = await admin.rpc("issue_session", {
      p_user_id: cara.id, p_revision_id: revisionId, p_local_date: "2027-01-20", p_session_minutes: 24, p_planned_minutes: 20, p_script_id: "session:b:x",
      p_requirements: [recallReq("r-x", "recall-nokey", "mastery")], p_reviews: [], p_tasks: [], p_check_keys: [practiceKey], p_script: { id: "session:b:x", kind: "session", steps: [] },
    });
    expect(result.error?.code).toBe("23514");
  });

  it("grades one attempt per question, decides 'counts' itself, and keeps learners and the API out of the verified tables", async () => {
    const session = await issue("2027-01-04", [recallReq("m1", "recall-q1", "mastery"), recallReq("m2", "recall-q2", "mastery"), recallReq("m3", "recall-q3", "mastery"), explainReq("explain")],
      ["recall-q1", "recall-q2", "recall-q3"].map(recallKey), [{ skill_id: "ai.limits", lesson_id: lesson.id, lesson_version: lesson.version, offsets: [1] }]);

    // Another learner can't answer, explain or complete it; anon can't call anything.
    expect((await recall(session, "m1", "b", ben)).error?.code).toBe("P0002");
    expect((await ben.client.rpc("submit_explanation", { p_session_id: session, p_block_id: "explain", p_answers: goodAnswers })).error?.code).toBe("P0002");
    expect((await ben.client.rpc("complete_session", { p_session_id: session, p_client_event_id: randomUUID() })).error?.code).toBe("P0002");
    expect((await anon.rpc("submit_recall", { p_session_id: session, p_block_id: "m1", p_option_id: "b" })).error).not.toBeNull();

    // Forged writes are refused: no learner write grant on any verified table.
    expect((await cara.client.from("recall_results").insert({ session_id: session, block_id: "m1", purpose: "mastery", skill_id: "ai.limits", lesson_id: lesson.id, lesson_version: lesson.version, check_id: "recall-q1", option_id: "b", correct: true, counts: true })).error?.code).toBe("42501");
    expect((await cara.client.from("skill_mastery").insert({ skill_id: "ai.limits", source: "demonstrated" })).error?.code).toBe("42501");
    expect((await cara.client.from("journal_entries").insert({ session_id: session, block_id: "explain", skill_id: "ai.limits", lesson_id: lesson.id, explanation: goodAnswers })).error?.code).toBe("42501");
    expect((await cara.client.from("review_schedules").update({ step: 4 }).eq("user_id", cara.id)).error?.code).toBe("42501");

    // Unknown blocks and options are refused.
    expect((await recall(session, "not-in-session", "b")).error?.code).toBe("22023");
    expect((await recall(session, "m1", "z")).error?.code).toBe("22023");

    // Five concurrent answers to one question: exactly one attempt is recorded.
    const burst = await Promise.all(["a", "a", "b", "a", "c"].map((option) => recall(session, "m1", option)));
    expect(burst.every((result) => !result.error)).toBe(true);
    const rows = await cara.client.from("recall_results").select("option_id, counts").eq("block_id", "m1");
    expect(rows.data).toHaveLength(1);
    expect(rows.data?.[0].counts).toBe(true);
    // A repeat returns the recorded result: no second attempt.
    const first = rows.data?.[0].option_id;
    const replay = await recall(session, "m1", first === "b" ? "a" : "b");
    expect(replay.data).toMatchObject({ replayed: true, correct: first === "b" });

    expect((await recall(session, "m2", "b")).data).toMatchObject({ correct: true, counts: true, correctOptionId: "b" });
    expect((await recall(session, "m3", "b")).data).toMatchObject({ correct: true, counts: true });

    // Completion needs the explanation; invalid answers are refused.
    expect((await cara.client.rpc("complete_session", { p_session_id: session, p_client_event_id: randomUUID() })).data).toMatchObject({ status: "incomplete", missing: ["explain"] });
    expect((await cara.client.rpc("submit_explanation", { p_session_id: session, p_block_id: "explain", p_answers: { ...goodAnswers, extra: "no" } })).error?.code).toBe("22023");
    expect((await cara.client.rpc("submit_explanation", { p_session_id: session, p_block_id: "explain", p_answers: { what: "x".repeat(1001) } })).error?.code).toBe("22023");
    expect((await cara.client.rpc("submit_explanation", { p_session_id: session, p_block_id: "explain", p_answers: { what: "bell\u0007" } })).error?.code).toBe("22023");
    expect((await cara.client.rpc("submit_explanation", { p_session_id: session, p_block_id: "explain", p_answers: { what: "too short" } })).error).toBeNull();
    expect((await cara.client.rpc("complete_session", { p_session_id: session, p_client_event_id: randomUUID() })).data).toMatchObject({ status: "incomplete" });
    expect((await cara.client.rpc("submit_explanation", { p_session_id: session, p_block_id: "explain", p_answers: goodAnswers })).data).toEqual({ saved: true });

    // Three concurrent completions with different event ids: one completion, one mastery row.
    const completions = await Promise.all([0, 1, 2].map(() => cara.client.rpc("complete_session", { p_session_id: session, p_client_event_id: randomUUID() })));
    expect(completions.every((result) => !result.error)).toBe(true);
    expect(completions.filter((result) => (result.data as { replayed: boolean }).replayed === false)).toHaveLength(1);
    expect((await cara.client.from("completion_events").select("id").eq("session_id", session)).data).toHaveLength(1);
    expect((await cara.client.from("skill_mastery").select("source").eq("skill_id", "ai.limits")).data).toEqual([{ source: "demonstrated" }]);
    expect((await cara.client.from("review_schedules").select("step, offset_days, due_date, status").eq("skill_id", "ai.limits")).data).toEqual([{ step: 0, offset_days: 1, due_date: "2027-01-05", status: "due" }]);

    // Closed: nothing more can be written.
    expect((await cara.client.rpc("submit_explanation", { p_session_id: session, p_block_id: "explain", p_answers: goodAnswers })).error?.code).toBe("55000");

    // The other learner sees none of it.
    for (const table of ["recall_results", "skill_mastery", "journal_entries"]) expect((await ben.client.from(table).select("id")).data, table).toHaveLength(0);
  });

  it("never counts a revealed answer, moves reviews down the ladder on failure and up on success", async () => {
    const open = (await cara.client.from("review_schedules").select("id").eq("skill_id", "ai.limits").eq("status", "due")).data?.[0]?.id as number;
    // Review (one wrong) + a mastery attempt for another skill reusing questions already answered.
    const s2 = await issue("2027-01-05", [recallReq("r1", "recall-q4", "review", "ai.limits", open), recallReq("r2", "recall-q5", "review", "ai.limits", open),
      recallReq("m1", "recall-q1", "mastery", "ai.other"), recallReq("m2", "recall-q2", "mastery", "ai.other"), recallReq("m3", "recall-q3", "mastery", "ai.other"), explainReq("explain", "ai.other")],
      ["recall-q1", "recall-q2", "recall-q3", "recall-q4", "recall-q5"].map(recallKey));
    expect((await recall(s2, "r1", "b")).data).toMatchObject({ correct: true });
    expect((await recall(s2, "r2", "a")).data).toMatchObject({ correct: false });
    for (const block of ["m1", "m2", "m3"]) expect((await recall(s2, block, "b")).data, block).toMatchObject({ correct: true, counts: false });
    expect((await cara.client.rpc("submit_explanation", { p_session_id: s2, p_block_id: "explain", p_answers: goodAnswers })).error).toBeNull();
    const done = await cara.client.rpc("complete_session", { p_session_id: s2, p_client_event_id: randomUUID() });
    expect(done.data).toMatchObject({ status: "completed", demonstrated: [], reviews: [{ skillId: "ai.limits", recalled: false }] });
    expect((await cara.client.from("skill_mastery").select("id").eq("skill_id", "ai.other")).data).toHaveLength(0);
    const ladder = (await cara.client.from("review_schedules").select("id, step, offset_days, due_date, status, outcome").eq("skill_id", "ai.limits").order("id")).data ?? [];
    expect(ladder.map(({ step, offset_days, due_date, status, outcome }) => ({ step, offset_days, due_date, status, outcome }))).toEqual([
      { step: 0, offset_days: 1, due_date: "2027-01-05", status: "done", outcome: "not_recalled" },
      { step: 0, offset_days: 1, due_date: "2027-01-06", status: "due", outcome: null },
    ]);
    // Mastery history stays after the failed review.
    expect((await cara.client.from("skill_mastery").select("source").eq("skill_id", "ai.limits")).data).toEqual([{ source: "demonstrated" }]);

    // Recalled: up one step, 3 days after the actual activity.
    const next = ladder[1].id as number;
    const s3 = await issue("2027-01-06", [recallReq("r1", "recall-q6", "review", "ai.limits", next), recallReq("r2", "recall-q7", "review", "ai.limits", next)], ["recall-q6", "recall-q7"].map(recallKey));
    await recall(s3, "r1", "b");
    await recall(s3, "r2", "b");
    expect((await cara.client.rpc("complete_session", { p_session_id: s3, p_client_event_id: randomUUID() })).data).toMatchObject({ status: "completed", reviews: [{ recalled: true }] });
    const open2 = (await cara.client.from("review_schedules").select("step, offset_days, due_date, status").eq("skill_id", "ai.limits").eq("status", "due")).data ?? [];
    expect(open2).toEqual([{ step: 1, offset_days: 3, due_date: "2027-01-09", status: "due" }]);
  });

  it("issues catch-up sessions after the roadmap's end (within a year) and records each task's original roadmap date", async () => {
    const task = { task_key: "afz-catchup-task", kind: "lesson", skill_id: "ai.limits", project_id: null, lesson_id: lesson.id, lesson_version: lesson.version, part_index: null, part_of: null, minutes: 10, original_date: "2027-03-01" };
    const late = await admin.rpc("issue_session", {
      p_user_id: cara.id, p_revision_id: revisionId, p_local_date: "2027-04-12", p_session_minutes: 24, p_planned_minutes: 10, p_script_id: "session:b:catchup",
      p_requirements: [], p_reviews: [], p_tasks: [task], p_check_keys: [], p_script: { id: "session:b:catchup", kind: "session", steps: [] },
    });
    expect(late.error).toBeNull();
    const sessionId = (late.data as { sessionId: string }).sessionId;
    expect((await cara.client.from("task_occurrences").select("original_date, assigned_date").eq("session_id", sessionId)).data).toEqual([{ original_date: "2027-03-01", assigned_date: "2027-04-12" }]);
    // The roadmap's own last day is a normal study day; more than a year after it is refused.
    const lastDay = await admin.rpc("issue_session", { p_user_id: cara.id, p_revision_id: revisionId, p_local_date: "2027-04-04", p_session_minutes: 24, p_planned_minutes: 0, p_script_id: "session:b:last", p_requirements: [], p_reviews: [], p_tasks: [], p_check_keys: [], p_script: { id: "session:b:last", kind: "session", steps: [] } });
    expect(lastDay.error).toBeNull();
    const tooLate = await admin.rpc("issue_session", { p_user_id: cara.id, p_revision_id: revisionId, p_local_date: "2028-04-06", p_session_minutes: 24, p_planned_minutes: 0, p_script_id: "session:b:late", p_requirements: [], p_reviews: [], p_tasks: [], p_check_keys: [], p_script: { id: "session:b:late", kind: "session", steps: [] } });
    expect(tooLate.error?.code).toBe("22023");
  });

  it("lets a learner ask for a mentor review, only a listed mentor decide once, and keeps an append-only audit trail", async () => {
    const ask = (who: Learner, skill: string, note: string | null = null) => who.client.rpc("request_mentor_review", { p_skill_id: skill, p_note: note });
    // Only after a mastery attempt, never for a demonstrated skill, no control characters.
    expect((await ask(cara, "ai.never-tried")).error?.code).toBe("22023");
    expect((await ask(cara, "ai.limits")).error?.code).toBe("55000");
    expect((await ask(cara, "ai.other", "bell\u0007")).error?.code).toBe("22023");
    // Three concurrent requests: one open request.
    const burst = await Promise.all([0, 1, 2].map(() => ask(cara, "ai.other", "I explained how I checked each claim.")));
    expect(burst.every((result) => !result.error)).toBe(true);
    expect(new Set(burst.map((result) => (result.data as { requestId: number }).requestId)).size).toBe(1);
    const requestId = (burst[0].data as { requestId: number }).requestId;
    expect((await cara.client.from("mentor_review_requests").select("skill_id, learner_note")).data).toEqual([{ skill_id: "ai.other", learner_note: "I explained how I checked each claim." }]);

    // Forged writes are refused; the other learner sees nothing.
    expect((await cara.client.from("mentor_review_requests").insert({ user_id: cara.id, skill_id: "ai.x", lesson_id: "x" })).error?.code).toBe("42501");
    expect((await cara.client.from("mentor_review_decisions").insert({ request_id: requestId, user_id: cara.id, decision: "demonstrated", feedback: "self" })).error?.code).toBe("42501");
    expect((await ben.client.from("mentor_review_requests").select("id")).data).toHaveLength(0);

    // Not a mentor: the queue and decisions are "not found" (also for anon).
    expect((await cara.client.rpc("mentor_queue")).error?.code).toBe("P0002");
    expect((await ben.client.rpc("mentor_queue")).error?.code).toBe("P0002");
    expect((await ben.client.rpc("decide_mentor_review", { p_request_id: requestId, p_decision: "demonstrated", p_feedback: "ok" })).error?.code).toBe("P0002");
    expect((await anon.rpc("mentor_queue")).error).not.toBeNull();

    // The owner lists Ben as a mentor (SQL editor). He sees the request: a pseudonym, never an email.
    env.sql(`insert into private.mentors (user_id, note) values ('${ben.id}', 'test mentor')`);
    try {
      const queue = (await ben.client.rpc("mentor_queue")).data as { requestId: number; learner: string; skillId: string; note: string; explanation: Record<string, string>; ownRequest: boolean }[];
      expect(queue).toHaveLength(1);
      expect(queue[0]).toMatchObject({ requestId, skillId: "ai.other", note: "I explained how I checked each claim.", ownRequest: false });
      expect(queue[0].learner).not.toContain("@");
      expect(queue[0].explanation).toMatchObject({ what: goodAnswers.what });

      // Feedback is required; two concurrent decisions: one is recorded.
      expect((await ben.client.rpc("decide_mentor_review", { p_request_id: requestId, p_decision: "demonstrated", p_feedback: "  " })).error?.code).toBe("22023");
      const decisions = await Promise.all([
        ben.client.rpc("decide_mentor_review", { p_request_id: requestId, p_decision: "demonstrated", p_feedback: "You explained each check clearly." }),
        ben.client.rpc("decide_mentor_review", { p_request_id: requestId, p_decision: "not_yet", p_feedback: "Second decision." }),
      ]);
      expect(decisions.filter((result) => !result.error)).toHaveLength(1);
      expect(decisions.filter((result) => result.error?.code === "55000")).toHaveLength(1);
      const recorded = (await cara.client.from("mentor_review_decisions").select("decision, feedback, mentor_id")).data ?? [];
      expect(recorded).toHaveLength(1);
      expect(recorded[0].mentor_id).toBe(ben.id);
      if (recorded[0].decision === "demonstrated") expect((await cara.client.from("skill_mastery").select("source").eq("skill_id", "ai.other")).data).toEqual([{ source: "reviewed" }]);
      expect((await ben.client.rpc("mentor_queue")).data).toEqual([]);

      // Append-only, even for the database owner's ordinary updates.
      expect(() => env.sql(`update public.mentor_review_decisions set feedback = 'changed' where request_id = ${requestId}`)).toThrow();
      expect(() => env.sql(`update public.mentor_review_requests set learner_note = 'changed' where id = ${requestId}`)).toThrow();

      // A mentor never decides their own request.
      const own = env.sql(`insert into public.mentor_review_requests (user_id, skill_id, lesson_id) values ('${ben.id}', 'ai.own', 'x') returning id`);
      expect((await ben.client.rpc("decide_mentor_review", { p_request_id: Number(own.split("\n")[0].trim()), p_decision: "demonstrated", p_feedback: "Mine." })).error?.code).toBe("42501");
    } finally {
      env.sql(`delete from private.mentors where user_id = '${ben.id}'`);
    }
  });

  it("keeps the mentor list private and the new functions away from anon", () => {
    expect(env.sql("select has_table_privilege('authenticated', 'private.mentors', 'SELECT') or has_table_privilege('service_role', 'private.mentors', 'SELECT') or has_table_privilege('anon', 'private.mentors', 'SELECT')")).toBe("f");
    for (const fn of ["public.request_mentor_review(text, text)", "public.mentor_queue()", "public.decide_mentor_review(bigint, text, text)", "public.submit_recall(uuid, text, text)"]) {
      expect(env.sql(`select has_function_privilege('authenticated', '${fn}', 'EXECUTE') and not has_function_privilege('anon', '${fn}', 'EXECUTE')`), fn).toBe("t");
    }
    expect(env.sql("select count(*) from pg_proc where proname = 'record_mentor_review'")).toBe("0");
    expect(env.sql("select count(*) from pg_class where relname in ('recall_results', 'skill_mastery', 'journal_entries', 'mentor_review_requests', 'mentor_review_decisions') and relrowsecurity")).toBe("5");
  });
});

describe("authentication at the API", () => {
  it("rejects an invalid or expired token instead of treating the request as anonymous", async () => {
    const forged = createClient(env.apiUrl, env.anonKey, { ...options, global: { headers: { Authorization: "Bearer not-a-real-token" } } });
    const result = await forged.from("porch").select("new_id").limit(1);
    expect(result.error).not.toBeNull();
    const expired = createClient(env.apiUrl, env.anonKey, {
      ...options,
      global: { headers: { Authorization: `Bearer ${expiredToken()}` } },
    });
    expect((await expired.from("porch").select("new_id").limit(1)).error).not.toBeNull();
  });
});

describe("Phase 02B.1: what the app does under the hardened schema", () => {
  it("still refuses the old column lists and anon-key writes (the pre-02B.1 routes)", async () => {
    expect((await anon.from("porch").select("new_id, created_at, text, source, email, likes")).error?.code).toBe("42501");
    expect((await anon.from("porch-comments").select("id, message, sourceId, created_at, userInfo")).error?.code).toBe("42501");
    expect((await anon.from("porch").insert({ text: "x", source: null, email: "a@example.test" })).error?.code).toBe("42501");
  });

  it("serves the app's public column lists to anyone", async () => {
    expect((await anon.from("porch").select("new_id, created_at, text, source, like_count").limit(1)).error).toBeNull();
    expect((await anon.from("porch-comments").select("id, message, sourceId, created_at").limit(1)).error).toBeNull();
    expect((await anon.from("comments").select("id, message, sourceId").limit(1)).error).toBeNull();
    expect((await anon.from("sources").select("id, created_at, text, source, category, like").limit(1)).error).toBeNull();
  });

  it("answers 'is this mine' for the caller only, without exposing authors", async () => {
    const post = await cara.client.from("porch").insert({ text: "cara's update", source: "https://example.test/c" }).select("new_id").single();
    const postId = must(post.data).new_id as string;
    const own = await cara.client.rpc("my_porch_posts");
    expect((own.data as { new_id: string }[]).map((row) => row.new_id)).toContain(postId);
    expect(((await ben.client.rpc("my_porch_posts")).data as { new_id: string }[]).map((row) => row.new_id)).not.toContain(postId);
    expect((await anon.rpc("my_porch_posts")).error?.code).toBe("42501");

    const caraComment = await cara.client.from("porch-comments").insert({ message: "my own note", sourceId: postId }).select("id").single();
    const benComment = await ben.client.from("porch-comments").insert({ message: "nice one", sourceId: postId }).select("id").single();
    const mine = (await cara.client.rpc("my_comment_ids", { p_table: "porch-comments", p_source_id: String(postId) })).data as string[];
    expect(mine).toEqual([must(caraComment.data).id]);
    expect((await ben.client.rpc("my_comment_ids", { p_table: "porch-comments", p_source_id: String(postId) })).data).toEqual([must(benComment.data).id]);
    expect((await ben.client.rpc("my_comment_ids", { p_table: "profile", p_source_id: "1" })).error).not.toBeNull();
    expect((await anon.rpc("my_comment_ids", { p_table: "porch-comments", p_source_id: String(postId) })).error?.code).toBe("42501");
  });

  it("notifies a post's author of someone else's comment, through the database only", async () => {
    const post = await cara.client.from("porch").insert({ text: "notify me", source: "https://example.test/n" }).select("new_id").single();
    const postId = must(post.data).new_id as string;
    const before = (await cara.client.from("notifications").select("id")).data?.length ?? 0;
    await cara.client.from("porch-comments").insert({ message: "my own comment", sourceId: postId });
    expect((await cara.client.from("notifications").select("id")).data).toHaveLength(before);
    await ben.client.from("porch-comments").insert({ message: "a comment from ben", sourceId: postId });
    const notes = await cara.client.from("notifications").select("type, source_id, message, is_read").order("created_at", { ascending: false }).limit(1);
    expect(notes.data).toEqual([{ type: "porch_comment", source_id: String(postId), message: "A community member commented on your Porch update.", is_read: false }]);
    // Clients can't create notifications themselves.
    expect((await ben.client.from("notifications").insert({ type: "porch_comment", message: "spam" })).error?.code).toBe("42501");
    expect((await ben.client.from("notifications").select("id").eq("source_id", String(postId))).data).toHaveLength(0);
  });

  it("creates and updates the learner's own activity row with their token", async () => {
    // One activity row per account (production: unique user_email). Start cara from none.
    env.sql(`delete from public.user_activity where user_id = '${cara.id}'`);
    const created = await cara.client.from("user_activity").insert({ weekly_goal: 3 }).select("id, weekly_goal").single();
    expect(created.error).toBeNull();
    expect((await cara.client.from("user_activity").insert({ weekly_goal: 4 })).error?.code).toBe("23505");
    expect(env.sql(`select user_id from public.user_activity where id = '${must(created.data).id}'`)).toBe(cara.id);
    expect((await ben.client.from("user_activity").update({ weekly_goal: 7 }).eq("id", must(created.data).id).select("id")).data).toHaveLength(0);
  });
});

describe("Phase 02B.2: public author names (migrations 0500 and 0600)", () => {
  it("shows a username or nothing (never part of the email), and the email only when the author shares it", async () => {
    const post = await cara.client.from("porch").insert({ text: "named post", source: "https://example.test/named" }).select("new_id").single();
    const postId = must(post.data).new_id as string;
    await ben.client.from("porch-comments").insert({ message: "named comment", sourceId: postId });
    const author = async () => must((await anon.from("porch_public").select("author_name, author_email").eq("new_id", postId).single()).data);

    expect(await author()).toEqual({ author_name: null, author_email: null });
    expect((await cara.client.from("profile").update({ username: `cara-${run}` }).eq("id", cara.id).select("username")).data).toEqual([{ username: `cara-${run}` }]);
    expect(await author()).toEqual({ author_name: `cara-${run}`, author_email: null });
    await cara.client.from("profile").update({ share_email: true }).eq("id", cara.id);
    expect(await author()).toEqual({ author_name: `cara-${run}`, author_email: cara.email });
    await cara.client.from("profile").update({ username: null, share_email: false }).eq("id", cara.id);
    expect(await author()).toEqual({ author_name: null, author_email: null });

    const comment = await anon.from("porch_comments_public").select("message, author_name, author_email").eq("sourceId", postId);
    expect(comment.data).toEqual([{ message: "named comment", author_name: null, author_email: null }]);
    expect((await anon.from("comments_public").select("id, message, sourceId, author_name, author_email").limit(1)).error).toBeNull();
    // No view publishes any part of an email unless its author chose to share it.
    expect(env.sql("select count(*) from pg_views where schemaname = 'public' and viewname like '%_public' and definition ilike '%split_part%'")).toBe("0");
  });

  it("publishes no ids or emails through the views, and they are read-only", async () => {
    expect((await anon.from("porch_public").select("user_id").limit(1)).error).not.toBeNull();
    expect((await anon.from("porch_public").select("email").limit(1)).error).not.toBeNull();
    expect((await anon.from("porch_comments_public").select("userInfo").limit(1)).error).not.toBeNull();
    // Refused either for lack of a grant (42501) or because a joined view isn't updatable (55000).
    expect(["42501", "55000"]).toContain((await cara.client.from("porch_public").update({ text: "x" }).eq("new_id", SEEDED_POST)).error?.code);
    expect(["42501", "55000"]).toContain((await anon.from("porch_public").insert({ text: "x" })).error?.code);
  });

  it("lets a learner change only their own username and email choice, with unique, valid names", async () => {
    expect((await ben.client.from("profile").update({ username: "not-ben" }).eq("id", cara.id).select("id")).data).toHaveLength(0);
    expect((await cara.client.from("profile").update({ is_subscribed: true }).eq("id", cara.id)).error?.code).toBe("42501");
    expect((await cara.client.from("profile").update({ username: "Bad Name!" }).eq("id", cara.id)).error?.code).toBe("23514");
    expect((await ben.client.from("profile").update({ username: `taken-${run}` }).eq("id", ben.id)).error).toBeNull();
    expect((await cara.client.from("profile").update({ username: `taken-${run}` }).eq("id", cara.id)).error?.code).toBe("23505");
    expect((await anon.from("profile").update({ username: "anon-name" }).eq("id", cara.id)).error?.code).toBe("42501");
    await ben.client.from("profile").update({ username: null }).eq("id", ben.id);
  });
});

describe("Phase 02B.2 Part A: account deletion (migration 0600)", () => {
  it("refuses while a subscription is live, then deletes the account, archives billing and unlinks community content", async () => {
    const email = `dora.${run}@example.test`;
    // Legacy rows matched only by this email, as production has them.
    env.sql(`insert into public.user_activity (user_email, weekly_goal) values ('${email}', 2);
      insert into public.notifications (recipient_email, actor_email, type, source_id, message) values ('${email}', 'ben.legacy@example.test', 'comment', '${SEEDED_POST}', 'Synthetic.');
      insert into public.votes (user_email, porch_id) values ('${email}', '00000000-0000-4000-8000-000000000002');
      update public.porch set likes = likes || array['${email}'] where new_id = '${SEEDED_POST}';`);
    const dora = await learner(email);
    created.splice(created.indexOf(dora.id), 1); // this test deletes the account itself
    const post = await dora.client.from("porch").insert({ text: "post before leaving", source: "https://example.test/leaving" }).select("new_id").single();
    const postId = must(post.data).new_id as string;
    expect((await dora.client.from("porch-comments").insert({ message: "comment before leaving", sourceId: SEEDED_POST })).error).toBeNull();
    expect((await dora.client.from("porch_likes").insert({ porch_id: SEEDED_POST })).error).toBeNull();
    await dora.client.from("profile").update({ username: `dora-${run}` }).eq("id", dora.id);
    await admin.from("profile").update({ is_subscribed: true, stripe_customer: `cus_synthetic_${run}`, subscription_id: `sub_synthetic_${run}`, interval: "2027-01-01T00:00:00.000Z" }).eq("id", dora.id);
    const count = (sql: string) => env.sql(`select count(*) ${sql}`);
    const anaRows = count(`from public.porch where email = 'ana.legacy@example.test'`);

    // A live subscription: refused, and nothing changed.
    expect((await admin.auth.admin.deleteUser(dora.id)).error).not.toBeNull();
    expect(count(`from auth.users where id = '${dora.id}'`)).toBe("1");
    expect(count(`from public.porch where email = '${email}'`)).toBe("1");
    expect(count(`from private.deleted_account_billing where account_id = '${dora.id}'`)).toBe("0");

    // Stripe's webhook records the cancellation; deletion then works.
    await admin.from("profile").update({ is_subscribed: false, subscription_id: null, interval: null }).eq("id", dora.id);
    expect((await admin.auth.admin.deleteUser(dora.id)).error).toBeNull();
    expect(count(`from public.profile where id = '${dora.id}'`)).toBe("0");
    expect(env.sql(`select stripe_customer || ',' || coalesce(subscription_id, 'null') from private.deleted_account_billing where account_id = '${dora.id}'`)).toBe(`cus_synthetic_${run},null`);

    // Community content stays, unlinked, without the email; it shows as Community learner.
    expect(env.sql(`select coalesce(user_id::text, 'null') || ',' || coalesce(email, 'null') from public.porch where new_id = '${postId}'`)).toBe("null,null");
    expect(must((await anon.from("porch_public").select("text, author_name, author_email").eq("new_id", postId).single()).data)).toEqual({ text: "post before leaving", author_name: null, author_email: null });
    expect(count(`from public."porch-comments" where message = 'comment before leaving' and user_id is null and "userInfo" = 'null'::jsonb`)).toBe("1");
    // No copy of the email is left anywhere the learner's data lived.
    for (const where of [
      `from public.porch where lower(email) = '${email}' or '${email}' = any(likes)`,
      `from public."porch-comments" where "userInfo" #>> '{}' = '${email}'`,
      `from public.notifications where recipient_email = '${email}' or actor_email = '${email}'`,
      `from public.user_activity where user_email = '${email}'`,
      `from public.votes where user_email = '${email}'`,
      `from public.porch_likes where user_id = '${dora.id}'`,
      `from public.profile where email = '${email}'`,
    ]) expect(count(where), where).toBe("0");
    expect(env.sql(`select like_count = (select count(*) from public.porch_likes where porch_id = '${SEEDED_POST}') from public.porch where new_id = '${SEEDED_POST}'`)).toBe("t");
    // Other learners' rows are untouched.
    expect(count(`from public.porch where email = 'ana.legacy@example.test'`)).toBe(anaRows);
  });

  it("keeps the billing archive server-only", () => {
    expect(env.sql("select has_table_privilege('anon', 'private.deleted_account_billing', 'SELECT') or has_table_privilege('authenticated', 'private.deleted_account_billing', 'SELECT') or has_schema_privilege('anon', 'private', 'USAGE') or has_schema_privilege('authenticated', 'private', 'USAGE')")).toBe("f");
    expect(env.sql("select has_function_privilege('authenticated', 'private.scrub_deleted_account()', 'EXECUTE') or has_function_privilege('anon', 'private.archive_profile_billing()', 'EXECUTE')")).toBe("f");
  });
});

function must<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error("missing value");
  return value;
}

/** A well-formed JWT whose signature and expiry are both wrong. */
function expiredToken(): string {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub: randomUUID(), role: "authenticated", exp: 1_600_000_000 })}.c2lnbmF0dXJl`;
}
