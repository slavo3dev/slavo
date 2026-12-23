-- Slavo.io 3.0, Phase 02B.1: what the app needs on top of the hardened schema. Additive.
--
-- STATUS: reviewed for STAGING and LOCAL rehearsal only. NOT for production until the
-- readiness gate passes and the owner approves (docs/slavo-3.0/18-phase-02b1-implementation-report.md).
-- Requires 20261221000200 (hardening) and 20261221000300 (learning foundation).
-- Rollback: supabase/rollback/20261221000400_auth_integration.down.sql
--
-- 1. "Is this mine?" without exposing authors: the hardened grants hide `user_id` on public
--    rows (so posts can't be linked by author). These functions answer only for the caller.
-- 2. Comment notifications are created by the database, from the post's owner id, so no API
--    route needs the service role to notify another learner.
-- 3. The curriculum issuer: the only writes of ISSUED learning records (plans, revisions,
--    sessions, tasks, answer keys). Executable by the service role only, called by one
--    server module (lib/learning/persistence/issuer.server.ts) with the verified user's id.
-- 4. The service role loses direct write access to learning tables (it keeps read access).

-- ── 1. Viewer-only ownership ────────────────────────────────────────────
create or replace function public.my_porch_posts()
returns table (new_id uuid, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.new_id, p.created_at from public.porch p
  where p.user_id = (select auth.uid())
  order by p.created_at
$$;

-- The caller's own comment ids on one Porch update or resource. p_table: 'porch-comments' | 'comments'.
-- Comment ids are uuids in production (inventory A3).
create or replace function public.my_comment_ids(p_table text, p_source_id text)
returns setof uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then return; end if;
  if p_table = 'porch-comments' then
    return query select c.id from public."porch-comments" c where c.user_id = (select auth.uid()) and c."sourceId"::text = p_source_id;
  elsif p_table = 'comments' then
    return query select c.id from public.comments c where c.user_id = (select auth.uid()) and c."sourceId"::text = p_source_id;
  else
    raise exception 'unknown table' using errcode = '22023';
  end if;
end
$$;

revoke all on function public.my_porch_posts() from public, anon, authenticated;
revoke all on function public.my_comment_ids(text, text) from public, anon, authenticated;
grant execute on function public.my_porch_posts() to authenticated;
grant execute on function public.my_comment_ids(text, text) to authenticated;

-- ── 2. Comment notifications ────────────────────────────────────────────
create or replace function private.notify_porch_author() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  recipient uuid;
  recipient_email text;
  actor_email text;
begin
  select p.user_id into recipient from public.porch p where p.new_id = new."sourceId";
  if recipient is not null and recipient is distinct from new.user_id then
    -- Production requires the legacy email columns (NOT NULL). They are filled from the
    -- accounts, never from the request, and no API role can select them.
    select u.email into recipient_email from auth.users u where u.id = recipient;
    select u.email into actor_email from auth.users u where u.id = new.user_id;
    insert into public.notifications (recipient_id, actor_id, recipient_email, actor_email, type, source_id, message, is_read)
      values (recipient, new.user_id, coalesce(recipient_email, ''), coalesce(actor_email, ''), 'porch_comment', new."sourceId"::text,
              'A community member commented on your Porch update.', false);
  end if;
  return null;
end
$$;
revoke all on function private.notify_porch_author() from public, anon, authenticated;
drop trigger if exists porch_comments_notify on public."porch-comments";
create trigger porch_comments_notify after insert on public."porch-comments" for each row execute function private.notify_porch_author();

-- ── 3. Curriculum issuer (service role only) ─────────────────────────────
-- Creates the learner's active plan (or a new revision of it) from the engine's output.
-- Work before p_effective_from is history: completed sessions are never touched, and open
-- sessions from that date on are superseded by the new revision.
create or replace function public.issue_plan(
  p_user_id uuid, p_track_id text, p_start_date date, p_end_date date, p_time_zone text,
  p_placement jsonb, p_reason text, p_inputs jsonb, p_versions jsonb, p_plan jsonb, p_effective_from date
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  active public.learning_plans;
  v_plan_id uuid;
  v_placement_id uuid;
  next_revision int;
  v_revision_id uuid;
begin
  if p_user_id is null or not exists (select 1 from auth.users u where u.id = p_user_id) then
    raise exception 'unknown user' using errcode = 'P0002';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('issue_plan:' || p_user_id::text, 0));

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
      -- A plan for another track replaces this one: its open sessions are superseded, its history kept.
      update public.learning_plans set status = 'archived' where id = active.id;
      update public.scheduled_sessions set status = 'superseded' where scheduled_sessions.plan_id = active.id and status = 'issued';
    end if;
    insert into public.learning_plans (user_id, track_id, start_date, end_date, time_zone)
      values (p_user_id, p_track_id, p_start_date, p_end_date, p_time_zone) returning id into v_plan_id;
    next_revision := 1;
  end if;

  insert into public.plan_revisions (plan_id, user_id, revision, reason, placement_id, inputs, versions, plan, effective_from)
    values (v_plan_id, p_user_id, next_revision, p_reason, v_placement_id, p_inputs, p_versions, p_plan, p_effective_from)
    returning id into v_revision_id;
  update public.learning_plans set current_revision_id = v_revision_id where id = v_plan_id;
  update public.scheduled_sessions set status = 'superseded'
    where scheduled_sessions.plan_id = v_plan_id and status = 'issued' and local_date >= p_effective_from and scheduled_sessions.revision_id <> v_revision_id;
  update public.task_occurrences t set status = 'superseded'
    from public.scheduled_sessions s where t.session_id = s.id and s.plan_id = v_plan_id and s.status = 'superseded' and t.status = 'pending';

  return jsonb_build_object('planId', v_plan_id, 'revisionId', v_revision_id, 'revision', next_revision);
end
$$;

-- Issues the session for one local date of the plan's current revision, with its tasks, the
-- requirements completion will be checked against, and the answer keys of its checks.
-- Idempotent: a session already issued for that revision and date is returned unchanged.
create or replace function public.issue_session(
  p_user_id uuid, p_revision_id uuid, p_local_date date, p_session_minutes smallint, p_planned_minutes smallint,
  p_script_id text, p_requirements jsonb, p_reviews jsonb, p_tasks jsonb, p_check_keys jsonb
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

  insert into public.scheduled_sessions (user_id, plan_id, revision_id, local_date, session_minutes, planned_minutes, script_id, requirements, reviews)
    values (p_user_id, v_plan.id, p_revision_id, p_local_date, p_session_minutes, p_planned_minutes, p_script_id, p_requirements, coalesce(p_reviews, '[]'::jsonb))
    returning id into v_session_id;
  insert into public.task_occurrences (user_id, session_id, task_key, kind, skill_id, project_id, lesson_id, lesson_version, part_index, part_of, minutes, original_date, assigned_date)
    select p_user_id, v_session_id, t.task_key, t.kind, t.skill_id, t.project_id, t.lesson_id, t.lesson_version, t.part_index, t.part_of, t.minutes, p_local_date, p_local_date
    from jsonb_to_recordset(coalesce(p_tasks, '[]'::jsonb)) as t(task_key text, kind text, skill_id text, project_id text, lesson_id text, lesson_version text, part_index smallint, part_of smallint, minutes smallint);
  return jsonb_build_object('sessionId', v_session_id, 'replayed', false);
end
$$;

revoke all on function public.issue_plan(uuid, text, date, date, text, jsonb, text, jsonb, jsonb, jsonb, date) from public, anon, authenticated;
revoke all on function public.issue_session(uuid, uuid, date, smallint, smallint, text, jsonb, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.issue_plan(uuid, text, date, date, text, jsonb, text, jsonb, jsonb, jsonb, date) to service_role;
grant execute on function public.issue_session(uuid, uuid, date, smallint, smallint, text, jsonb, jsonb, jsonb, jsonb) to service_role;

-- The service role keeps read access for support, but can no longer write learning records
-- directly: issued records go through the two issuing functions above, verified records
-- through the learner-run verifying functions, and learner records under the learner's own
-- token. A misused service-role client can't forge a completion or a check result.
revoke insert, update, delete, truncate on public.learner_profiles, public.placements, public.learning_plans, public.plan_revisions,
  public.scheduled_sessions, public.task_occurrences, public.lesson_attempts, public.knowledge_check_results,
  public.exercise_evidence, public.reflections, public.study_time, public.completion_events,
  public.review_schedules, public.sync_events from service_role;
