import { randomUUID } from "node:crypto";
import { expect, type APIRequestContext } from "@playwright/test";
import { getLesson } from "../../lib/learning/content/lessons";
import { findCheck, findRecallCheck } from "../../lib/learning/content/model";
import { BASE, env } from "./helpers";

/**
 * Phase 02B.2 B6: shared steps for the QA journey tests. Everything goes through the real
 * `/api/v1/me/*` routes of the app built for the LOCAL stack. The one exception is
 * `shiftDays`, which moves a synthetic learner's saved history back in time with SQL on the
 * local database, so "tomorrow" and "a week later" can be tested today. It refuses to run
 * anywhere but the local stack (helpers.ts checks env.target) and only touches one user's
 * learning rows.
 */
export const PROFILE = { profession: "operations", aiExperience: "use_weekly", technicalExperience: "spreadsheets", codingPreference: "no_code" };
export const ALL_DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

export const auth = (token: string) => ({ Authorization: `Bearer ${token}`, "Slavo-Api-Version": "v1" });

export function localToday(timeZone: string, now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** A signed placement for a complete beginner (every answer wrong), so nothing is credited. */
export async function beginnerHandoff(request: APIRequestContext, trackId = "ai-from-zero"): Promise<string> {
  const issued = (await (await request.post(`${BASE}/api/assessments/issue`, { data: { trackId, profile: PROFILE } })).json()).data;
  const score = async (answers: { itemId: string; optionId: string }[]) =>
    (await (await request.post(`${BASE}/api/assessments/score`, { data: { trackId: issued.trackId, blueprintVersion: issued.blueprintVersion, bankVersion: issued.bankVersion, seed: issued.seed, profile: PROFILE, answers } })).json()).data;
  const first = await score(issued.items.map((item: { id: string }) => ({ itemId: item.id, optionId: "a" })));
  const matched = new Set((first.placement.items as { itemId: string; matched: boolean }[]).filter((item) => item.matched).map((item) => item.itemId));
  return (await score(issued.items.map((item: { id: string; options: { id: string }[] }) => ({ itemId: item.id, optionId: matched.has(item.id) ? (item.options.find((option) => option.id !== "a")?.id as string) : "a" })))).handoff.token;
}

export interface PlanInput {
  outcomes: string[];
  sessionMinutes: 12 | 24 | 45;
  studyDays?: string[];
  timeZone?: string;
  startDate?: string;
}

export async function savePlan(request: APIRequestContext, token: string, input: PlanInput): Promise<string> {
  const timeZone = input.timeZone ?? "UTC";
  const plan = { trackId: "ai-from-zero", roleLevel: "mid", objective: "use_ai_in_current_role", outcomes: input.outcomes, durationMonths: 3, sessionMinutes: input.sessionMinutes, studyDays: input.studyDays ?? ALL_DAYS, startDate: input.startDate ?? localToday(timeZone), timeZone, scope: "full" };
  const response = await request.post(`${BASE}/api/v1/me/plan`, { headers: auth(token), data: { clientEventId: randomUUID(), handoff: await beginnerHandoff(request), profile: PROFILE, plan, learningGoal: "Draft weekly supplier updates with AI, checked by me" } });
  expect(response.status(), await response.text()).toBe(201);
  return (await response.json()).data.planId;
}

export async function today(request: APIRequestContext, token: string) {
  const response = await request.get(`${BASE}/api/v1/me/today`, { headers: auth(token) });
  expect(response.status(), await response.text()).toBe(200);
  return (await response.json()).data;
}

export async function getData(request: APIRequestContext, token: string, path: string) {
  const response = await request.get(`${BASE}/api/v1/me/${path}`, { headers: auth(token) });
  expect(response.status(), await response.text()).toBe(200);
  return (await response.json()).data;
}

type Block = Record<string, unknown> & { id: string; type: string };

export function requiredBlocks(day: { script: { steps: { optional?: boolean; blocks: Block[] }[] } }): Block[] {
  return day.script.steps.filter((step) => !step.optional).flatMap((step) => step.blocks);
}

export interface PlayOptions {
  /** "pass": every question right; "fail": every mastery question wrong (other questions right). */
  mastery?: "pass" | "fail";
  /** Stop after this many blocks with evidence (to leave a session part-done). */
  limit?: number;
}

/** Answers every required block of a saved session through the API, as the player would. */
export async function playSession(request: APIRequestContext, token: string, day: { sessionId: string; script: { steps: { optional?: boolean; blocks: Block[] }[] } }, options: PlayOptions = {}): Promise<number> {
  const base = `${BASE}/api/v1/me/sessions/${day.sessionId}`;
  const headers = auth(token);
  let done = 0;
  for (const block of requiredBlocks(day)) {
    if (options.limit !== undefined && done >= options.limit) break;
    const ok = async (response: Awaited<ReturnType<APIRequestContext["put"]>>) => {
      expect(response.status(), `${block.type} ${block.id}: ${await response.text()}`).toBe(200);
      done += 1;
    };
    if (block.type === "knowledge_check") {
      const check = findCheck(getLesson(block.lessonId as string) ?? fail(block), block.checkId as string) ?? fail(block);
      await ok(await request.post(`${base}/checks`, { headers, data: { lessonId: block.lessonId, lessonVersion: block.lessonVersion, checkId: block.checkId, optionId: check.answer } }));
    } else if (block.type === "exercise" || block.type === "checklist" || block.type === "flashcards") {
      const count = block.type === "exercise" ? (block.criteria as unknown[]).length : block.type === "checklist" ? (block.items as unknown[]).length : (block.cards as unknown[]).length;
      await ok(await request.put(`${base}/evidence/${block.id}`, { headers, data: { clientEventId: randomUUID(), kind: block.type, itemsDone: count } }));
    } else if (block.type === "project" || block.type === "self_recall") {
      await ok(await request.put(`${base}/evidence/${block.id}`, { headers, data: { clientEventId: randomUUID(), kind: block.type, itemsDone: 0, note: "Worked through it with my own invented example data." } }));
    } else if (block.type === "recall_check") {
      const check = findRecallCheck(getLesson(block.lessonId as string) ?? fail(block), block.checkId as string) ?? fail(block);
      const wrong = options.mastery === "fail" && block.purpose === "mastery";
      const optionId = wrong ? (check.options.find((option) => option.id !== check.answer)?.id as string) : check.answer;
      await ok(await request.post(`${base}/recall`, { headers, data: { blockId: block.id, optionId } }));
    } else if (block.type === "explanation") {
      const answers = { what: "I summarised my own non-sensitive notes.", how: "I compared each bullet with the notes.", problem: "Faster weekly supplier updates.", learned: "A fluent draft still needs my check." };
      await ok(await request.put(`${base}/explanation/${block.id}`, { headers, data: { clientEventId: randomUUID(), answers } }));
    } else if (block.type === "reflection") {
      await ok(await request.put(`${base}/reflection`, { headers, data: { clientEventId: randomUUID(), text: "I will check every AI draft against my own notes before I send it." } }));
    }
  }
  return done;
}

export async function complete(request: APIRequestContext, token: string, sessionId: string, clientEventId = randomUUID()) {
  const response = await request.post(`${BASE}/api/v1/me/sessions/${sessionId}/complete`, { headers: auth(token), data: { clientEventId } });
  expect(response.status(), await response.text()).toBe(200);
  return (await response.json()).data;
}

function fail(block: Block): never {
  throw new Error(`No server copy of ${block.type} ${block.id}`);
}

/** The learning tables that hold a learner's own rows (all carry user_id). */
const LEARNING_TABLES = [
  "learner_profiles",
  "placements",
  "learning_plans",
  "plan_revisions",
  "scheduled_sessions",
  "task_occurrences",
  "lesson_attempts",
  "knowledge_check_results",
  "exercise_evidence",
  "completion_events",
  "reflections",
  "study_time",
  "sync_events",
  "review_schedules",
  "recall_results",
  "skill_mastery",
  "journal_entries",
  "mentor_review_requests",
  "mentor_review_decisions",
];

/**
 * LOCAL STACK ONLY. Moves one synthetic learner's saved learning history `days` days into the
 * past, as if that much time had gone by: every date and timestamp column, and every ISO date
 * inside text and JSON (plan days, task ids, session scripts). Version strings such as
 * "lessons.2026-12-27.2" or "2026-12-27.2" are left alone. It runs as postgres with
 * session_replication_role = replica so the append-only triggers don't fire, and it moves
 * dates 3000 days away first so unique (user, date) keys never collide mid-update.
 */
export function shiftDays(userId: string, days: number): void {
  if (env.target !== "local") throw new Error("shiftDays runs on the local stack only.");
  if (!/^[0-9a-f-]{36}$/.test(userId) || !Number.isInteger(days) || days < 1 || days > 400) throw new Error("shiftDays: bad arguments");
  const tables = LEARNING_TABLES.map((table) => `'${table}'`).join(", ");
  env.sql(`
begin;
set local session_replication_role = replica;
create function pg_temp.shift_text(t text, n int) returns text language plpgsql as $f$
declare
  result text := '';
  rest text := t;
  pos int;
begin
  if t is null then return null; end if;
  loop
    pos := regexp_instr(rest, '(?<![0-9A-Za-z_.])[0-9]{4}-[0-9]{2}-[0-9]{2}(?![.][0-9])');
    exit when pos = 0;
    result := result || substr(rest, 1, pos - 1) || to_char(substr(rest, pos, 10)::date - n, 'YYYY-MM-DD');
    rest := substr(rest, pos + 10);
  end loop;
  return result || rest;
end $f$;
create function pg_temp.shift_user(u uuid, n int) returns void language plpgsql as $f$
declare r record;
begin
  -- One UPDATE per table that moves every date column of a row together, so row checks
  -- such as start_date <= end_date hold at every step.
  for r in
    select table_name as t, string_agg(
      case
        when data_type = 'date' then format('%I = %I - %s', column_name, column_name, n)
        when data_type like 'timestamp%' then format('%I = %I - make_interval(days => %s)', column_name, column_name, n)
        when data_type = 'jsonb' then format('%I = pg_temp.shift_text(%I::text, %s)::jsonb', column_name, column_name, n)
        else format('%I = pg_temp.shift_text(%I, %s)', column_name, column_name, n)
      end, ', ') as sets
    from information_schema.columns
    where table_schema = 'public' and table_name in (${tables}) and column_name <> 'user_id'
      and (data_type in ('date', 'jsonb', 'text') or data_type like 'timestamp%')
    group by table_name
  loop
    execute format('update public.%I set %s where user_id = $1', r.t, r.sets) using u;
  end loop;
end $f$;
select pg_temp.shift_user('${userId}', 3000);
select pg_temp.shift_user('${userId}', ${days} - 3000);
commit;
`);
}

/** LOCAL STACK ONLY: make an account a mentor (the owner does this in the SQL editor in production). */
export function makeMentor(userId: string): void {
  if (env.target !== "local" || !/^[0-9a-f-]{36}$/.test(userId)) throw new Error("makeMentor: local stack and a uuid only");
  env.sql(`insert into private.mentors (user_id, note) values ('${userId}', 'qa') on conflict do nothing`);
}
