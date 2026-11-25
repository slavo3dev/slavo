-- Slavo.io 3.0, Phase 02B.2 Part B: persistence and mastery-based progression (doc 20).
-- Additive and reversible. Requires 20261221000200–0400, 20261222000500 and 20261223000600.
-- Rollback: supabase/rollback/20261227000700_mastery_progression.down.sql
-- LOCAL STACK ONLY until the owner approves it for production (AGENTS.md §4, doc 20 §0).

-- ── B1. Learner goal ─────────────────────────────────────────────────────
-- A short personal learning goal (owner decision 11). Display text only: shown next to
-- practical work, never used to choose content, never sent to AI, analytics or logs.
alter table public.learner_profiles add column if not exists learning_goal text
  check (learning_goal is null or char_length(learning_goal) between 1 and 200);
grant insert (learning_goal), update (learning_goal) on public.learner_profiles to authenticated;

-- ── B1. Idempotent plan issuing ──────────────────────────────────────────
-- A retried "save my plan" request (same clientEventId) returns the revision it created
-- instead of creating another one.
alter table public.plan_revisions add column if not exists client_event_id uuid;
create unique index if not exists plan_revisions_client_event on public.plan_revisions (user_id, client_event_id) where client_event_id is not null;

drop function if exists public.issue_plan(uuid, text, date, date, text, jsonb, text, jsonb, jsonb, jsonb, date);
create or replace function public.issue_plan(
  p_user_id uuid, p_track_id text, p_start_date date, p_end_date date, p_time_zone text,
  p_placement jsonb, p_reason text, p_inputs jsonb, p_versions jsonb, p_plan jsonb, p_effective_from date,
  p_client_event_id uuid
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  active public.learning_plans;
  prior public.plan_revisions;
  v_plan_id uuid;
  v_placement_id uuid;
  next_revision int;
  v_revision_id uuid;
begin
  if p_user_id is null or not exists (select 1 from auth.users u where u.id = p_user_id) then
    raise exception 'unknown user' using errcode = 'P0002';
  end if;
  if p_client_event_id is null then raise exception 'client_event_id required' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('issue_plan:' || p_user_id::text, 0));

  select * into prior from public.plan_revisions where user_id = p_user_id and client_event_id = p_client_event_id;
  if found then
    return jsonb_build_object('planId', prior.plan_id, 'revisionId', prior.id, 'revision', prior.revision, 'replayed', true);
  end if;

  if p_placement is not null then
    insert into public.placements (user_id, track_id, blueprint_version, bank_version, starting_level, skills, item_ids)
      values (p_user_id, p_track_id, p_placement ->> 'blueprint_version', p_placement ->> 'bank_version', p_placement ->> 'starting_level',
        p_placement -> 'skills', coalesce(array(select jsonb_array_elements_text(p_placement -> 'item_ids')), '{}'))
      returning id into v_placement_id;
  end if;

  select * into active from public.learning_plans where user_id = p_user_id and status = 'active' for update;
  if found and active.track_id = p_track_id then
    v_plan_id := active.id;
    update public.learning_plans set start_date = p_start_date, end_date = p_end_date, time_zone = p_time_zone where id = v_plan_id;
    select coalesce(max(revision), 0) + 1 into next_revision from public.plan_revisions where plan_revisions.plan_id = active.id;
  else
    if found then
      update public.learning_plans set status = 'archived' where id = active.id;
      update public.scheduled_sessions set status = 'superseded' where scheduled_sessions.plan_id = active.id and status = 'issued';
    end if;
    insert into public.learning_plans (user_id, track_id, start_date, end_date, time_zone)
      values (p_user_id, p_track_id, p_start_date, p_end_date, p_time_zone) returning id into v_plan_id;
    next_revision := 1;
  end if;

  insert into public.plan_revisions (plan_id, user_id, revision, reason, placement_id, inputs, versions, plan, effective_from, client_event_id)
    values (v_plan_id, p_user_id, next_revision, p_reason, v_placement_id, p_inputs, p_versions, p_plan, p_effective_from, p_client_event_id)
    returning id into v_revision_id;
  update public.learning_plans set current_revision_id = v_revision_id where id = v_plan_id;
  -- B3: prior knowledge. A skill the verified placement marked `skip` is credited (it unlocks its
  -- dependants but is never shown as demonstrated). Safety topics are never credited.
  insert into public.skill_mastery (user_id, skill_id, source, plan_revision_id)
    select p_user_id, s ->> 'skillId', 'placement', v_revision_id
    from jsonb_array_elements(coalesce(p_plan -> 'skills', '[]'::jsonb)) s
    where coalesce((s ->> 'safety')::boolean, false) = false
      and p_placement -> 'skills' ->> (s ->> 'skillId') = 'skip'
    on conflict (user_id, skill_id, source) do nothing;
  update public.scheduled_sessions set status = 'superseded'
    where scheduled_sessions.plan_id = v_plan_id and status = 'issued' and local_date >= p_effective_from and scheduled_sessions.revision_id <> v_revision_id;
  update public.task_occurrences t set status = 'superseded'
    from public.scheduled_sessions s where t.session_id = s.id and s.plan_id = v_plan_id and s.status = 'superseded' and t.status = 'pending';

  return jsonb_build_object('planId', v_plan_id, 'revisionId', v_revision_id, 'revision', next_revision, 'replayed', false);
end
$$;
revoke all on function public.issue_plan(uuid, text, date, date, text, jsonb, text, jsonb, jsonb, jsonb, date, uuid) from public, anon, authenticated;
grant execute on function public.issue_plan(uuid, text, date, date, text, jsonb, text, jsonb, jsonb, jsonb, date, uuid) to service_role;


-- ── B1. Immutable, concurrency-safe session issuing ──────────────────────
-- The issued player script (public shapes only: no answer keys, feedback or explanations) is
-- stored with the session, so a later lesson update never changes a session already issued.
-- A per-(revision, date) lock makes concurrent first requests for "today" return one session.
alter table public.scheduled_sessions add column if not exists script jsonb
  check (script is null or (jsonb_typeof(script) = 'object' and pg_column_size(script) <= 262144));
drop function if exists public.issue_session(uuid, uuid, date, smallint, smallint, text, jsonb, jsonb, jsonb, jsonb);
create or replace function public.issue_session(
  p_user_id uuid, p_revision_id uuid, p_local_date date, p_session_minutes smallint, p_planned_minutes smallint,
  p_script_id text, p_requirements jsonb, p_reviews jsonb, p_tasks jsonb, p_check_keys jsonb, p_script jsonb
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_plan public.learning_plans;
  v_existing uuid;
  v_session_id uuid;
  k jsonb;
  stored private.lesson_check_keys;
  req jsonb;
begin
  -- Two requests for the same day (two tabs, a retry) must not both insert: serialize them.
  perform pg_advisory_xact_lock(hashtextextended('issue_session:' || p_revision_id::text || ':' || p_local_date::text, 0));
  select lp.* into v_plan from public.learning_plans lp
    join public.plan_revisions r on r.plan_id = lp.id and r.user_id = lp.user_id
    where r.id = p_revision_id and r.user_id = p_user_id;
  if not found then raise exception 'revision not found' using errcode = 'P0002'; end if;
  if v_plan.status <> 'active' or v_plan.current_revision_id is distinct from p_revision_id then
    raise exception 'revision is not current' using errcode = '55000';
  end if;
  -- B6 catch-up: a learner who falls behind keeps getting sessions after the roadmap's last day
  -- (up to a year), so unfinished work is rescheduled rather than lost. The roadmap's own last
  -- day (end_date is inclusive) is a normal study day.
  if p_local_date < v_plan.start_date or p_local_date > v_plan.end_date + 366 then
    raise exception 'date outside the plan' using errcode = '22023';
  end if;

  -- Answer keys: a lesson version's keys never change. A different key for a stored version
  -- means content changed without a version bump, so issuing stops.
  for k in select value from jsonb_array_elements(coalesce(p_check_keys, '[]'::jsonb)) loop
    insert into private.lesson_check_keys (lesson_id, lesson_version, check_id, option_ids, answer_option_id, purpose)
      values (k ->> 'lesson_id', k ->> 'lesson_version', k ->> 'check_id', array(select jsonb_array_elements_text(k -> 'option_ids')), k ->> 'answer_option_id',
        coalesce(k ->> 'purpose', 'practice'))
      on conflict do nothing;
    select * into stored from private.lesson_check_keys
      where lesson_id = k ->> 'lesson_id' and lesson_version = k ->> 'lesson_version' and check_id = k ->> 'check_id';
    if stored.answer_option_id <> k ->> 'answer_option_id' or stored.option_ids <> array(select jsonb_array_elements_text(k -> 'option_ids'))
        or stored.purpose <> coalesce(k ->> 'purpose', 'practice') then
      raise exception 'lesson % % changed without a version bump', k ->> 'lesson_id', k ->> 'lesson_version' using errcode = '23514';
    end if;
  end loop;
  for req in select value from jsonb_array_elements(p_requirements) loop
    if req ->> 'kind' in ('check', 'recall') and not exists (select 1 from private.lesson_check_keys c
        where c.lesson_id = req ->> 'lesson_id' and c.lesson_version = req ->> 'lesson_version' and c.check_id = req ->> 'check_id'
          and c.purpose = case when req ->> 'kind' = 'recall' then 'recall' else 'practice' end) then
      raise exception 'missing answer key for %', req ->> 'check_id' using errcode = '23514';
    end if;
  end loop;

  select s.id into v_existing from public.scheduled_sessions s where s.revision_id = p_revision_id and s.local_date = p_local_date;
  if found then return jsonb_build_object('sessionId', v_existing, 'replayed', true); end if;

  if p_script is null or p_script ->> 'id' is distinct from p_script_id then raise exception 'script does not match' using errcode = '22023'; end if;
  insert into public.scheduled_sessions (user_id, plan_id, revision_id, local_date, session_minutes, planned_minutes, script_id, requirements, reviews, script)
    values (p_user_id, v_plan.id, p_revision_id, p_local_date, p_session_minutes, p_planned_minutes, p_script_id, p_requirements, coalesce(p_reviews, '[]'::jsonb), p_script)
    returning id into v_session_id;
  insert into public.task_occurrences (user_id, session_id, task_key, kind, skill_id, project_id, lesson_id, lesson_version, part_index, part_of, minutes, original_date, assigned_date)
    -- original_date is the task's day on the initial roadmap; assigned_date is the day it was actually issued.
    select p_user_id, v_session_id, t.task_key, t.kind, t.skill_id, t.project_id, t.lesson_id, t.lesson_version, t.part_index, t.part_of, t.minutes,
      least(coalesce(t.original_date, p_local_date), p_local_date), p_local_date
    from jsonb_to_recordset(coalesce(p_tasks, '[]'::jsonb)) as t(task_key text, kind text, skill_id text, project_id text, lesson_id text, lesson_version text, part_index smallint, part_of smallint, minutes smallint, original_date date);
  return jsonb_build_object('sessionId', v_session_id, 'replayed', false);
end
$$;
revoke all on function public.issue_session(uuid, uuid, date, smallint, smallint, text, jsonb, jsonb, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.issue_session(uuid, uuid, date, smallint, smallint, text, jsonb, jsonb, jsonb, jsonb, jsonb) to service_role;


-- ═════════════════════════════════════════════════════════════════════════
-- B3/B4. Mastery-based progression (doc 20 §5–§7, §14). Four signals kept apart:
--   completion (completion_events, unchanged), recall performance (recall_results),
--   practical evidence (exercise_evidence + journal_entries) and mastery (skill_mastery).
-- Every verified table is written only by SECURITY DEFINER functions; learners can read
-- their own rows. Nothing here ever deletes or downgrades earned history.
-- ═════════════════════════════════════════════════════════════════════════

-- Recall keys sit next to practice keys; the purpose keeps them apart.
alter table private.lesson_check_keys add column if not exists purpose text not null default 'practice'
  check (purpose in ('practice', 'recall'));

-- One row per recall answer. A question is answered once per session; `counts` (decided here,
-- from this learner's history) is false when they'd answered it before, so a revealed answer
-- is never independent evidence.
create table public.recall_results (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  session_id uuid not null,
  block_id text not null check (char_length(block_id) <= 160),
  purpose text not null check (purpose in ('mastery', 'review')),
  skill_id text not null check (char_length(skill_id) <= 160),
  lesson_id text not null check (char_length(lesson_id) <= 160),
  lesson_version text not null check (char_length(lesson_version) <= 40),
  check_id text not null check (char_length(check_id) <= 160),
  review_id bigint,
  option_id text not null check (char_length(option_id) <= 40),
  correct boolean not null,
  counts boolean not null,
  created_at timestamptz not null default now(),
  unique (session_id, block_id),
  unique (session_id, lesson_id, check_id),
  foreign key (session_id, user_id) references public.scheduled_sessions (id, user_id) on delete cascade
);
create index recall_results_user_check on public.recall_results (user_id, lesson_id, check_id);
create trigger recall_results_append_only before update on public.recall_results for each row execute function private.forbid_update();

-- Mastery history: append-only, one row per user, skill and source. Never removed by a failed
-- review (that only sets "refresh due"); never downgraded by a new plan.
create table public.skill_mastery (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  skill_id text not null check (char_length(skill_id) <= 160),
  source text not null check (source in ('placement', 'demonstrated', 'reviewed', 'test_out')),
  lesson_id text,
  lesson_version text,
  session_id uuid,
  plan_revision_id uuid,
  created_at timestamptz not null default now(),
  unique (user_id, skill_id, source),
  foreign key (session_id, user_id) references public.scheduled_sessions (id, user_id) on delete cascade,
  foreign key (plan_revision_id, user_id) references public.plan_revisions (id, user_id) on delete cascade
);
create trigger skill_mastery_append_only before update on public.skill_mastery for each row execute function private.forbid_update();

-- "Explain your work": four short answers per finished lesson, the learner's journal. Edited
-- only while the session is open, through submit_explanation.
create table public.journal_entries (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  session_id uuid not null,
  block_id text not null check (char_length(block_id) <= 160),
  skill_id text not null check (char_length(skill_id) <= 160),
  lesson_id text not null check (char_length(lesson_id) <= 160),
  explanation jsonb not null check (jsonb_typeof(explanation) = 'object' and pg_column_size(explanation) <= 8192),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, block_id),
  foreign key (session_id, user_id) references public.scheduled_sessions (id, user_id) on delete cascade
);
create index journal_entries_user_skill on public.journal_entries (user_id, skill_id);

-- The adaptive ladder (1, 3, 7, 14, 30 days): one open row per skill; each review closes its row
-- and schedules the next step from the day the learner actually did it.
alter table public.review_schedules
  add column if not exists step smallint check (step between 0 and 4),
  add column if not exists outcome text check (outcome in ('recalled', 'not_recalled')),
  add column if not exists next_id bigint,
  add column if not exists closed_session_id uuid,
  add column if not exists closed_at timestamptz;
create index if not exists review_schedules_open on public.review_schedules (user_id, due_date) where status = 'due';

alter table public.recall_results enable row level security;
alter table public.skill_mastery enable row level security;
alter table public.journal_entries enable row level security;
revoke all on public.recall_results, public.skill_mastery, public.journal_entries from public, anon, authenticated;
grant select on public.recall_results, public.skill_mastery, public.journal_entries to authenticated;
create policy recall_results_owner_read on public.recall_results for select to authenticated using (user_id = (select auth.uid()));
create policy skill_mastery_owner_read on public.skill_mastery for select to authenticated using (user_id = (select auth.uid()));
create policy journal_entries_owner_read on public.journal_entries for select to authenticated using (user_id = (select auth.uid()));

-- ── submit_recall: one graded attempt per question per session ──────────
-- The client names the block and the option; everything else comes from the issued session.
create or replace function public.submit_recall(p_session_id uuid, p_block_id text, p_option_id text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  sess public.scheduled_sessions;
  req jsonb;
  k private.lesson_check_keys;
  prior public.recall_results;
  v_correct boolean;
  v_counts boolean;
begin
  if uid is null then raise exception 'sign in required' using errcode = '28000'; end if;
  select * into sess from public.scheduled_sessions where id = p_session_id and user_id = uid;
  if not found then raise exception 'session not found' using errcode = 'P0002'; end if;
  select value into req from jsonb_array_elements(sess.requirements) where value ->> 'kind' = 'recall' and value ->> 'block_id' = p_block_id limit 1;
  if req is null then raise exception 'question is not part of this session' using errcode = '22023'; end if;
  -- Serialize per learner and question: two sessions answering it at once can't both count.
  perform pg_advisory_xact_lock(hashtextextended('recall:' || uid::text || ':' || (req ->> 'lesson_id') || ':' || (req ->> 'check_id'), 0));
  select * into k from private.lesson_check_keys
    where lesson_id = req ->> 'lesson_id' and lesson_version = req ->> 'lesson_version' and check_id = req ->> 'check_id' and purpose = 'recall';
  if not found then raise exception 'lesson changed' using errcode = '22023'; end if;
  select * into prior from public.recall_results where session_id = p_session_id and block_id = p_block_id;
  if found then
    -- One attempt only: a repeat returns the recorded result.
    return jsonb_build_object('correct', prior.correct, 'counts', prior.counts, 'correctOptionId', k.answer_option_id, 'replayed', true);
  end if;
  if sess.status <> 'issued' then raise exception 'session is not open' using errcode = '55000'; end if;
  if not (p_option_id = any (k.option_ids)) then raise exception 'unknown option' using errcode = '22023'; end if;
  v_correct := p_option_id = k.answer_option_id;
  v_counts := not exists (select 1 from public.recall_results x where x.user_id = uid and x.lesson_id = req ->> 'lesson_id' and x.check_id = req ->> 'check_id')
    and not exists (select 1 from public.knowledge_check_results x where x.user_id = uid and x.lesson_id = req ->> 'lesson_id' and x.check_id = req ->> 'check_id');
  insert into public.recall_results (user_id, session_id, block_id, purpose, skill_id, lesson_id, lesson_version, check_id, review_id, option_id, correct, counts)
    values (uid, p_session_id, p_block_id, req ->> 'purpose', req ->> 'skill_id', req ->> 'lesson_id', req ->> 'lesson_version', req ->> 'check_id',
      nullif(req ->> 'review_id', '')::bigint, p_option_id, v_correct, v_counts);
  return jsonb_build_object('correct', v_correct, 'counts', v_counts, 'correctOptionId', k.answer_option_id, 'replayed', false);
end
$$;

-- ── submit_explanation: the four "explain your work" answers ─────────────
create or replace function public.submit_explanation(p_session_id uuid, p_block_id text, p_answers jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  sess public.scheduled_sessions;
  req jsonb;
  key text;
  val jsonb;
begin
  if uid is null then raise exception 'sign in required' using errcode = '28000'; end if;
  select * into sess from public.scheduled_sessions where id = p_session_id and user_id = uid;
  if not found then raise exception 'session not found' using errcode = 'P0002'; end if;
  if sess.status <> 'issued' then raise exception 'session is not open' using errcode = '55000'; end if;
  select value into req from jsonb_array_elements(sess.requirements) where value ->> 'kind' = 'explanation' and value ->> 'block_id' = p_block_id limit 1;
  if req is null then raise exception 'explanation is not part of this session' using errcode = '22023'; end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' then raise exception 'invalid answers' using errcode = '22023'; end if;
  for key, val in select * from jsonb_each(p_answers) loop
    if not (req -> 'prompts') ? key or jsonb_typeof(val) <> 'string' or char_length(val #>> '{}') > 1000
        or (val #>> '{}') ~ '[\x01-\x08\x0b\x0c\x0e-\x1f\x7f]' then
      raise exception 'invalid answers' using errcode = '22023';
    end if;
  end loop;
  insert into public.journal_entries (user_id, session_id, block_id, skill_id, lesson_id, explanation)
    values (uid, p_session_id, p_block_id, req ->> 'skill_id', req ->> 'lesson_id', p_answers)
    on conflict (session_id, block_id) do update set explanation = excluded.explanation, updated_at = now();
  return jsonb_build_object('saved', true);
end
$$;

-- ── complete_session: completion, then reviews and mastery, all verified here ──
create or replace function public.complete_session(p_session_id uuid, p_client_event_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  sess public.scheduled_sessions;
  req jsonb;
  missing text[] := '{}';
  prior public.completion_events;
  review jsonb;
  ladder int[] := array[1, 3, 7, 14, 30];
  v_tz text;
  v_done date;
  r public.review_schedules;
  v_recalled boolean;
  v_safety boolean;
  v_next int;
  v_next_id bigint;
  v_skill text;
  v_lesson jsonb;
  v_demonstrated text[] := '{}';
  v_outcomes jsonb := '[]';
begin
  if uid is null then raise exception 'sign in required' using errcode = '28000'; end if;
  select * into prior from public.completion_events where user_id = uid and client_event_id = p_client_event_id;
  if found then
    if prior.session_id <> p_session_id then raise exception 'client_event_id already used' using errcode = '23505'; end if;
    return jsonb_build_object('status', 'completed', 'replayed', true, 'completionId', prior.id);
  end if;
  select * into sess from public.scheduled_sessions where id = p_session_id and user_id = uid for update;
  if not found then raise exception 'session not found' using errcode = 'P0002'; end if;
  if sess.status = 'completed' then
    return jsonb_build_object('status', 'completed', 'replayed', true);
  end if;
  if sess.status <> 'issued' then raise exception 'session is not open' using errcode = '55000'; end if;

  for req in select value from jsonb_array_elements(sess.requirements) loop
    if req ->> 'kind' = 'check' then
      if not exists (select 1 from public.knowledge_check_results x where x.user_id = uid and x.session_id = sess.id
          and x.lesson_id = req ->> 'lesson_id' and x.lesson_version = req ->> 'lesson_version' and x.check_id = req ->> 'check_id' and (x.correct or x.revealed)) then
        missing := missing || (req ->> 'check_id');
      end if;
    elsif req ->> 'kind' in ('exercise', 'checklist', 'flashcards') then
      if not exists (select 1 from public.exercise_evidence e where e.user_id = uid and e.session_id = sess.id
          and e.block_id = req ->> 'block_id' and e.items_done >= (req ->> 'count')::int) then
        missing := missing || (req ->> 'block_id');
      end if;
    elsif req ->> 'kind' in ('project', 'self_recall') then
      if not exists (select 1 from public.exercise_evidence e where e.user_id = uid and e.session_id = sess.id
          and e.block_id = req ->> 'block_id' and char_length(trim(coalesce(e.note, ''))) >= (req ->> 'min_length')::int) then
        missing := missing || (req ->> 'block_id');
      end if;
    elsif req ->> 'kind' = 'reflection' then
      if not exists (select 1 from public.reflections x where x.user_id = uid and x.session_id = sess.id
          and char_length(trim(x.text)) >= (req ->> 'min_length')::int) then
        missing := missing || (req ->> 'block_id');
      end if;
    elsif req ->> 'kind' = 'recall' then
      if not exists (select 1 from public.recall_results x where x.user_id = uid and x.session_id = sess.id and x.block_id = req ->> 'block_id') then
        missing := missing || (req ->> 'block_id');
      end if;
    elsif req ->> 'kind' = 'explanation' then
      if not exists (select 1 from public.journal_entries j where j.user_id = uid and j.session_id = sess.id and j.block_id = req ->> 'block_id'
          and (select coalesce(bool_and(char_length(trim(coalesce(j.explanation ->> p, ''))) >= (req ->> 'min_length')::int), false)
               from jsonb_array_elements_text(req -> 'prompts') p)) then
        missing := missing || (req ->> 'block_id');
      end if;
    else
      missing := missing || ('unknown:' || coalesce(req ->> 'kind', 'null'));
    end if;
  end loop;

  if cardinality(missing) > 0 then
    return jsonb_build_object('status', 'incomplete', 'missing', to_jsonb(missing));
  end if;

  insert into public.completion_events (user_id, session_id, client_event_id, requirements_digest)
    values (uid, sess.id, p_client_event_id, md5(sess.requirements::text));
  update public.scheduled_sessions set status = 'completed', completed_at = now() where id = sess.id;
  update public.task_occurrences set status = 'completed' where session_id = sess.id and status = 'pending';

  -- Review dates follow the learner's actual activity: the later of the session's date and today
  -- in the plan's time zone (a session opened yesterday and finished today counts from today).
  select lp.time_zone into v_tz from public.learning_plans lp where lp.id = sess.plan_id;
  v_done := greatest(sess.local_date, (now() at time zone coalesce(v_tz, 'UTC'))::date);
  select pr.plan into v_lesson from public.plan_revisions pr where pr.id = sess.revision_id;

  -- Reviews answered here: close each one once (a row locked by another completion is skipped
  -- after it closes), then schedule the next step. Missing a review never closes it.
  for r in select rs.* from public.review_schedules rs
      where rs.user_id = uid and rs.status = 'due' and rs.step is not null
        and rs.id in (select (x ->> 'review_id')::bigint from jsonb_array_elements(sess.requirements) x
                      where x ->> 'kind' = 'recall' and x ->> 'purpose' = 'review' and nullif(x ->> 'review_id', '') is not null)
      for update loop
    select coalesce(bool_and(x.correct), false) into v_recalled from public.recall_results x where x.session_id = sess.id and x.review_id = r.id;
    v_safety := exists (select 1 from jsonb_array_elements(coalesce(v_lesson -> 'skills', '[]'::jsonb)) s
      where s ->> 'skillId' = r.skill_id and coalesce((s ->> 'safety')::boolean, false));
    update public.review_schedules set status = 'done', outcome = case when v_recalled then 'recalled' else 'not_recalled' end,
      closed_session_id = sess.id, closed_at = now() where id = r.id;
    v_outcomes := v_outcomes || jsonb_build_object('skillId', r.skill_id, 'recalled', v_recalled);
    if v_recalled and r.step >= 4 and not v_safety then continue; end if; -- graduated
    v_next := case when v_recalled then least(r.step + 1, 4) else greatest(r.step - 1, 0) end;
    v_next_id := null;
    insert into public.review_schedules (user_id, skill_id, lesson_id, lesson_version, source_session_id, offset_days, due_date, step)
      values (uid, r.skill_id, r.lesson_id, r.lesson_version, sess.id, ladder[v_next + 1], v_done + ladder[v_next + 1], v_next)
      on conflict (user_id, skill_id, source_session_id, offset_days) do nothing
      returning id into v_next_id;
    update public.review_schedules set next_id = v_next_id where id = r.id;
  end loop;

  -- Lessons finished here start the ladder at step 0 (tomorrow's recall), once per skill.
  for review in select value from jsonb_array_elements(sess.reviews) loop
    if not exists (select 1 from public.review_schedules rs where rs.user_id = uid and rs.skill_id = review ->> 'skill_id' and rs.step is not null) then
      insert into public.review_schedules (user_id, skill_id, lesson_id, lesson_version, source_session_id, offset_days, due_date, step)
        values (uid, review ->> 'skill_id', review ->> 'lesson_id', review ->> 'lesson_version', sess.id, ladder[1], v_done + ladder[1], 0)
        on conflict do nothing;
    end if;
  end loop;

  -- Mastery: at least 2 mastery questions right on the first and only try, each one never
  -- answered by this learner before (counts), plus their explanation of their own work.
  for v_skill in select distinct x ->> 'skill_id' from jsonb_array_elements(sess.requirements) x
      where x ->> 'kind' = 'recall' and x ->> 'purpose' = 'mastery' loop
    if (select count(*) from public.recall_results x where x.session_id = sess.id and x.skill_id = v_skill and x.purpose = 'mastery' and x.correct and x.counts) >= 2
        and exists (select 1 from public.journal_entries j where j.user_id = uid and j.skill_id = v_skill
          and char_length(trim(coalesce(j.explanation ->> 'what', ''))) >= 20 and char_length(trim(coalesce(j.explanation ->> 'how', ''))) >= 20
          and char_length(trim(coalesce(j.explanation ->> 'problem', ''))) >= 20 and char_length(trim(coalesce(j.explanation ->> 'learned', ''))) >= 20) then
      insert into public.skill_mastery (user_id, skill_id, source, lesson_id, lesson_version, session_id)
        select uid, v_skill, 'demonstrated', x ->> 'lesson_id', x ->> 'lesson_version', sess.id
        from jsonb_array_elements(sess.requirements) x where x ->> 'kind' = 'recall' and x ->> 'skill_id' = v_skill limit 1
        on conflict (user_id, skill_id, source) do nothing;
      v_demonstrated := v_demonstrated || v_skill;
    end if;
  end loop;

  return jsonb_build_object('status', 'completed', 'replayed', false, 'demonstrated', to_jsonb(v_demonstrated), 'reviews', v_outcomes);
end
$$;

revoke all on function public.submit_recall(uuid, text, text) from public, anon;
revoke all on function public.submit_explanation(uuid, text, jsonb) from public, anon;
revoke all on function public.complete_session(uuid, uuid) from public, anon;
grant execute on function public.submit_recall(uuid, text, text) to authenticated;
grant execute on function public.submit_explanation(uuid, text, jsonb) to authenticated;
grant execute on function public.complete_session(uuid, uuid) to authenticated;

-- ═════════════════════════════════════════════════════════════════════════
-- B6. Mentor assessment for exhausted question pools, with an audit trail.
--   A learner whose unseen recall questions ran out asks for a review (consenting to share
--   that lesson's explanation and a note). A mentor, listed in private.mentors by the owner in
--   the SQL editor, reads the request and decides. Requests and decisions are append-only.
--   "Demonstrated" adds mastery with source 'reviewed'; "not yet" leaves the skill as it was.
-- ═════════════════════════════════════════════════════════════════════════

create table private.mentors (
  user_id uuid primary key references auth.users (id) on delete cascade,
  note text check (char_length(note) <= 200),
  added_at timestamptz not null default now()
);
revoke all on private.mentors from public, anon, authenticated, service_role;

create table public.mentor_review_requests (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  skill_id text not null check (char_length(skill_id) <= 160),
  lesson_id text not null check (char_length(lesson_id) <= 160),
  learner_note text check (char_length(learner_note) <= 1000),
  created_at timestamptz not null default now()
);
create index mentor_review_requests_user_skill on public.mentor_review_requests (user_id, skill_id);
create trigger mentor_review_requests_append_only before update on public.mentor_review_requests for each row execute function private.forbid_update();

create table public.mentor_review_decisions (
  id bigint generated always as identity primary key,
  request_id bigint not null unique references public.mentor_review_requests (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  mentor_id uuid references auth.users (id) on delete set null,
  decision text not null check (decision in ('demonstrated', 'not_yet')),
  feedback text not null check (char_length(feedback) between 1 and 2000),
  created_at timestamptz not null default now()
);
-- Append-only, except that deleting a mentor's account blanks mentor_id (the decision stays).
create or replace function private.mentor_decision_guard() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.mentor_id is null and old.mentor_id is not null
     and (new.id, new.request_id, new.user_id, new.decision, new.feedback, new.created_at) = (old.id, old.request_id, old.user_id, old.decision, old.feedback, old.created_at) then
    return new;
  end if;
  raise exception 'mentor decisions are append-only' using errcode = '42501';
end
$$;
create trigger mentor_review_decisions_append_only before update on public.mentor_review_decisions for each row execute function private.mentor_decision_guard();

alter table public.mentor_review_requests enable row level security;
alter table public.mentor_review_decisions enable row level security;
revoke all on public.mentor_review_requests, public.mentor_review_decisions from public, anon, authenticated;
grant select on public.mentor_review_requests, public.mentor_review_decisions to authenticated;
create policy mentor_review_requests_owner_read on public.mentor_review_requests for select to authenticated using (user_id = (select auth.uid()));
create policy mentor_review_decisions_owner_read on public.mentor_review_decisions for select to authenticated using (user_id = (select auth.uid()));

-- The learner asks. The server checks first that the skill's unseen questions ran out; the
-- database checks what it can verify: a failed mastery attempt, no mastery yet, no open request.
create or replace function public.request_mentor_review(p_skill_id text, p_note text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  v_lesson text;
  v_open bigint;
  v_id bigint;
begin
  if uid is null then raise exception 'sign in required' using errcode = '28000'; end if;
  if p_note is not null and (char_length(p_note) > 1000 or p_note ~ '[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]') then
    raise exception 'invalid note' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('mentor_request:' || uid::text || ':' || p_skill_id, 0));
  select r.lesson_id into v_lesson from public.recall_results r
    where r.user_id = uid and r.skill_id = p_skill_id and r.purpose = 'mastery' order by r.id desc limit 1;
  if v_lesson is null then raise exception 'no mastery attempt for this skill' using errcode = '22023'; end if;
  if exists (select 1 from public.skill_mastery m where m.user_id = uid and m.skill_id = p_skill_id and m.source <> 'placement') then
    raise exception 'skill already demonstrated' using errcode = '55000';
  end if;
  select q.id into v_open from public.mentor_review_requests q
    where q.user_id = uid and q.skill_id = p_skill_id
      and not exists (select 1 from public.mentor_review_decisions d where d.request_id = q.id)
    order by q.id desc limit 1;
  if v_open is not null then return jsonb_build_object('requestId', v_open, 'replayed', true); end if;
  insert into public.mentor_review_requests (user_id, skill_id, lesson_id, learner_note)
    values (uid, p_skill_id, v_lesson, nullif(btrim(p_note), '')) returning id into v_id;
  return jsonb_build_object('requestId', v_id, 'replayed', false);
end
$$;

-- Open requests, for mentors only (anyone else: "not found"). Shows a username or a pseudonym,
-- never an email; the learner's answers summary, their latest explanation for the lesson and note.
create or replace function public.mentor_queue()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null or not exists (select 1 from private.mentors m where m.user_id = uid) then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'requestId', q.id,
      'requestedAt', q.created_at,
      'learner', coalesce(nullif(p.username, ''), 'Learner ' || left(md5(q.user_id::text), 6)),
      'skillId', q.skill_id,
      'lessonId', q.lesson_id,
      'note', q.learner_note,
      'ownRequest', q.user_id = uid,
      'attempts', (select count(distinct r.session_id) from public.recall_results r where r.user_id = q.user_id and r.skill_id = q.skill_id and r.purpose = 'mastery'),
      'answered', (select count(*) from public.recall_results r where r.user_id = q.user_id and r.skill_id = q.skill_id),
      'correct', (select count(*) from public.recall_results r where r.user_id = q.user_id and r.skill_id = q.skill_id and r.correct),
      'explanation', (select j.explanation from public.journal_entries j where j.user_id = q.user_id and j.skill_id = q.skill_id order by j.updated_at desc limit 1),
      'previous', (select coalesce(jsonb_agg(jsonb_build_object('decision', d.decision, 'feedback', d.feedback, 'decidedAt', d.created_at) order by d.id), '[]'::jsonb)
                     from public.mentor_review_decisions d join public.mentor_review_requests q2 on q2.id = d.request_id
                     where q2.user_id = q.user_id and q2.skill_id = q.skill_id)
    ) order by q.id)
    from public.mentor_review_requests q
    left join public.profile p on p.id = q.user_id
    where not exists (select 1 from public.mentor_review_decisions d where d.request_id = q.id)
  ), '[]'::jsonb);
end
$$;

-- A mentor decides once per request; never on their own request.
create or replace function public.decide_mentor_review(p_request_id bigint, p_decision text, p_feedback text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  q public.mentor_review_requests;
begin
  if uid is null or not exists (select 1 from private.mentors m where m.user_id = uid) then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  if p_decision not in ('demonstrated', 'not_yet') or p_feedback is null or char_length(btrim(p_feedback)) = 0 or char_length(p_feedback) > 2000 then
    raise exception 'invalid decision' using errcode = '22023';
  end if;
  select * into q from public.mentor_review_requests where id = p_request_id for update;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  if q.user_id = uid then raise exception 'a mentor cannot decide their own request' using errcode = '42501'; end if;
  if exists (select 1 from public.mentor_review_decisions d where d.request_id = q.id) then
    raise exception 'already decided' using errcode = '55000';
  end if;
  insert into public.mentor_review_decisions (request_id, user_id, mentor_id, decision, feedback)
    values (q.id, q.user_id, uid, p_decision, btrim(p_feedback));
  if p_decision = 'demonstrated' then
    insert into public.skill_mastery (user_id, skill_id, source, lesson_id) values (q.user_id, q.skill_id, 'reviewed', q.lesson_id)
      on conflict (user_id, skill_id, source) do nothing;
  end if;
  return jsonb_build_object('requestId', q.id, 'decision', p_decision);
end
$$;

revoke all on function public.request_mentor_review(text, text) from public, anon;
revoke all on function public.mentor_queue() from public, anon;
revoke all on function public.decide_mentor_review(bigint, text, text) from public, anon;
grant execute on function public.request_mentor_review(text, text) to authenticated;
grant execute on function public.mentor_queue() to authenticated;
grant execute on function public.decide_mentor_review(bigint, text, text) to authenticated;
