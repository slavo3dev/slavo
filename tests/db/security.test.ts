import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { dbEnv } from "./env";

/**
 * Phase 02A database security tests. They run against the local disposable stack or an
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

beforeAll(async () => {
  // The suite needs the freshly seeded database: deleting test accounts afterwards correctly
  // cascades their private legacy rows (notifications, activity), so state isn't reusable.
  if (env.sql("select count(*) from public.user_activity where user_email = 'ana.legacy@example.test'") !== "1" || env.sql("select count(*) from public.porch where user_id is not null") !== "0") {
    throw new Error("Reset the database first (local: supabase db reset), then run yarn test:db.");
  }
  // Remove synthetic accounts left by an interrupted run.
  const existing = await admin.auth.admin.listUsers({ perPage: 1000 });
  for (const user of existing.data?.users ?? []) if (user.email?.endsWith("@example.test")) await admin.auth.admin.deleteUser(user.id);
  // ana.legacy and ben.legacy match the seeded legacy rows; cara is new.
  ana = await learner("ana.legacy@example.test");
  ben = await learner("ben.legacy@example.test");
  cara = await learner(`cara.${run}@example.test`);
  await admin.from("profile").insert([
    { id: ana.id, email: ana.email, is_subscribed: true, interval: "unlimited", stripe_customer: "cus_synthetic_ana", subscription_id: "sub_synthetic_ana" },
    { id: ben.id, email: ben.email, is_subscribed: false },
  ]);
});

afterAll(async () => {
  // Account deletion must work with learning history present (cascades and set-null links).
  for (const id of created) {
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) throw new Error(`deleteUser: ${error.message}`);
  }
});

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
    expect((await anon.from("porch").update({ text: "defaced" }).eq("new_id", 1)).error?.code).toBe("42501");
    expect((await anon.from("porch").delete().eq("new_id", 1)).error?.code).toBe("42501");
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
    expect(env.sql("select count(*) from public.\"porch-comments\" where \"userInfo\" = 'stranger@example.test' and user_id is not null")).toBe("0");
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
    expect((await ana.client.from("notifications").select("id, message")).data?.length).toBe(1);
    expect((await ben.client.from("notifications").select("id")).data).toHaveLength(0);
    const note = must((await ana.client.from("notifications").select("id").single()).data);
    expect((await ben.client.from("notifications").update({ is_read: true }).eq("id", note.id).select("id")).data ?? []).toHaveLength(0);
    expect((await ana.client.from("user_activity").select("weekly_goal, longest_streak")).data).toEqual([{ weekly_goal: 5, longest_streak: 3 }]);
    expect((await ben.client.from("user_activity").select("weekly_goal")).data).toHaveLength(0);
    expect((await cara.client.from("user_activity").insert({ weekly_goal: 4 })).error).toBeNull();
    expect((await admin.from("user_activity").select("user_id, user_email").eq("user_id", cara.id).single()).data).toEqual({ user_id: cara.id, user_email: cara.email });
  });
});

describe("learning records", () => {
  const sessionId = randomUUID();
  const lesson = { id: "afz-verify-ai-claims", version: "2026-12-21.1" };

  beforeAll(async () => {
    // The server issuer's job (Phase 02B): placement, plan, revision, session and keys.
    env.sql(`insert into private.lesson_check_keys values ('${lesson.id}', '${lesson.version}', 'check-a', array['a1','a2','a3'], 'a2'),
      ('${lesson.id}', '${lesson.version}', 'check-other', array['o1','o2','o3'], 'o1') on conflict do nothing`);
    const placement = await admin.from("placements").insert({ user_id: ana.id, track_id: "ai-from-zero", blueprint_version: "bp.test", bank_version: "bank.test", starting_level: "foundations", skills: {} }).select("id").single();
    const plan = await admin.from("learning_plans").insert({ user_id: ana.id, track_id: "ai-from-zero", start_date: "2027-01-04", end_date: "2027-04-04", time_zone: "Europe/Belgrade" }).select("id").single();
    const revision = await admin
      .from("plan_revisions")
      .insert({
        plan_id: must(plan.data).id,
        user_id: ana.id,
        revision: 1,
        reason: "initial",
        placement_id: must(placement.data).id,
        inputs: { sessionMinutes: 24 },
        versions: { engine: "engine.2026-12-21.1", template: "t", skillGraph: "s", lessons: "lessons.2026-12-21.1", catalog: "c", assessment: {} },
        plan: {},
        effective_from: "2027-01-04",
      })
      .select("id")
      .single();
    expect(revision.error).toBeNull();
    const session = await admin.from("scheduled_sessions").insert({
      id: sessionId,
      user_id: ana.id,
      plan_id: must(plan.data).id,
      revision_id: must(revision.data).id,
      local_date: "2027-01-04",
      session_minutes: 24,
      planned_minutes: 22,
      script_id: "session:test",
      requirements: [
        { kind: "check", lesson_id: lesson.id, lesson_version: lesson.version, check_id: "check-a" },
        { kind: "exercise", block_id: "ex-1", count: 2 },
        { kind: "reflection", block_id: "reflect", min_length: 20 },
      ],
      reviews: [{ skill_id: "ai.verify-claims", lesson_id: lesson.id, lesson_version: lesson.version, offsets: [2, 7, 21, 60] }],
    });
    expect(session.error).toBeNull();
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
    expect(done.data).toEqual({ status: "completed", replayed: false });
    const replay = await ana.client.rpc("complete_session", { p_session_id: sessionId, p_client_event_id: eventId });
    expect(replay.data).toMatchObject({ status: "completed", replayed: true });
    const reviews = await ana.client.from("review_schedules").select("offset_days, due_date").order("offset_days");
    expect(reviews.data).toEqual([
      { offset_days: 2, due_date: "2027-01-06" },
      { offset_days: 7, due_date: "2027-01-11" },
      { offset_days: 21, due_date: "2027-01-25" },
      { offset_days: 60, due_date: "2027-03-05" },
    ]);
    expect((await ben.client.from("review_schedules").select("id")).data).toHaveLength(0);
    // Completed history can't be rewritten, even by the server.
    expect((await admin.from("completion_events").update({ requirements_digest: "changed" }).eq("session_id", sessionId)).error?.message).toMatch(/append-only/);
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

describe("current app compatibility (why Phase 02B must ship with this migration)", () => {
  it("refuses the column lists the current API routes read with the anon key", async () => {
    // lib/porch/public.ts PORCH_SERVER_COLUMNS and lib/comments/handlers.ts read emails and like lists.
    expect((await anon.from("porch").select("new_id, created_at, text, source, email, likes")).error?.code).toBe("42501");
    expect((await anon.from("porch-comments").select("id, message, sourceId, created_at, userInfo")).error?.code).toBe("42501");
    // The current routes insert with the anon client and no user token.
    expect((await anon.from("porch").insert({ text: "x", source: null, email: "a@example.test" })).error?.code).toBe("42501");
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
