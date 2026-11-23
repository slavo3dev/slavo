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
  if p_local_date < v_plan.start_date or p_local_date >= v_plan.end_date then
    raise exception 'date outside the plan' using errcode = '22023';
  end if;

  -- Answer keys: a lesson version's keys never change. A different key for a stored version
  -- means content changed without a version bump, so issuing stops.
  for k in select value from jsonb_array_elements(coalesce(p_check_keys, '[]'::jsonb)) loop
    insert into private.lesson_check_keys (lesson_id, lesson_version, check_id, option_ids, answer_option_id)
      values (k ->> 'lesson_id', k ->> 'lesson_version', k ->> 'check_id', array(select jsonb_array_elements_text(k -> 'option_ids')), k ->> 'answer_option_id')
      on conflict do nothing;
    select * into stored from private.lesson_check_keys
      where lesson_id = k ->> 'lesson_id' and lesson_version = k ->> 'lesson_version' and check_id = k ->> 'check_id';
    if stored.answer_option_id <> k ->> 'answer_option_id' or stored.option_ids <> array(select jsonb_array_elements_text(k -> 'option_ids')) then
      raise exception 'lesson % % changed without a version bump', k ->> 'lesson_id', k ->> 'lesson_version' using errcode = '23514';
    end if;
  end loop;
  for req in select value from jsonb_array_elements(p_requirements) loop
    if req ->> 'kind' = 'check' and not exists (select 1 from private.lesson_check_keys c
        where c.lesson_id = req ->> 'lesson_id' and c.lesson_version = req ->> 'lesson_version' and c.check_id = req ->> 'check_id') then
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
    select p_user_id, v_session_id, t.task_key, t.kind, t.skill_id, t.project_id, t.lesson_id, t.lesson_version, t.part_index, t.part_of, t.minutes, p_local_date, p_local_date
    from jsonb_to_recordset(coalesce(p_tasks, '[]'::jsonb)) as t(task_key text, kind text, skill_id text, project_id text, lesson_id text, lesson_version text, part_index smallint, part_of smallint, minutes smallint);
  return jsonb_build_object('sessionId', v_session_id, 'replayed', false);
end
$$;
revoke all on function public.issue_session(uuid, uuid, date, smallint, smallint, text, jsonb, jsonb, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.issue_session(uuid, uuid, date, smallint, smallint, text, jsonb, jsonb, jsonb, jsonb, jsonb) to service_role;
