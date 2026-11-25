-- Rollback for 20261227000700_mastery_progression.sql (local stack; production only with the
-- owner's approval). Restores the 0400 issuing functions and removes what 0700 added.
-- Learner data written under 0700 is dropped with its columns and tables: back up first.
begin;

-- B1: issuing functions back to 0400.
drop function if exists public.issue_plan(uuid, text, date, date, text, jsonb, text, jsonb, jsonb, jsonb, date, uuid);
drop function if exists public.issue_session(uuid, uuid, date, smallint, smallint, text, jsonb, jsonb, jsonb, jsonb, jsonb);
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
revoke all on function public.issue_plan(uuid, text, date, date, text, jsonb, text, jsonb, jsonb, jsonb, date) from public, anon, authenticated;
grant execute on function public.issue_plan(uuid, text, date, date, text, jsonb, text, jsonb, jsonb, jsonb, date) to service_role;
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

revoke all on function public.issue_session(uuid, uuid, date, smallint, smallint, text, jsonb, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.issue_session(uuid, uuid, date, smallint, smallint, text, jsonb, jsonb, jsonb, jsonb) to service_role;

-- B3/B4: mastery progression. complete_session back to its 0300 body (verbatim).
drop function if exists private.record_mentor_review(uuid, text);
drop function if exists public.request_mentor_review(text, text);
drop function if exists public.mentor_queue();
drop function if exists public.decide_mentor_review(bigint, text, text);
drop function if exists public.submit_recall(uuid, text, text);
drop function if exists public.submit_explanation(uuid, text, jsonb);
create or replace function public.complete_session(p_session_id uuid, p_client_event_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  sess public.scheduled_sessions;
  req jsonb;
  missing text[] := '{}';
  prior public.completion_events;
  review jsonb;
  offset_days int;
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
      if not exists (select 1 from public.knowledge_check_results r where r.user_id = uid and r.session_id = sess.id
          and r.lesson_id = req ->> 'lesson_id' and r.lesson_version = req ->> 'lesson_version' and r.check_id = req ->> 'check_id' and (r.correct or r.revealed)) then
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
      if not exists (select 1 from public.reflections r where r.user_id = uid and r.session_id = sess.id
          and char_length(trim(r.text)) >= (req ->> 'min_length')::int) then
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
  for review in select value from jsonb_array_elements(sess.reviews) loop
    for offset_days in select (jsonb_array_elements_text(review -> 'offsets'))::int loop
      insert into public.review_schedules (user_id, skill_id, lesson_id, lesson_version, source_session_id, offset_days, due_date)
        values (uid, review ->> 'skill_id', review ->> 'lesson_id', review ->> 'lesson_version', sess.id, offset_days, sess.local_date + offset_days)
        on conflict do nothing;
    end loop;
  end loop;
  return jsonb_build_object('status', 'completed', 'replayed', false);
end
$$;
revoke all on function public.complete_session(uuid, uuid) from public, anon;
grant execute on function public.complete_session(uuid, uuid) to authenticated;
drop table if exists public.mentor_review_decisions;
drop function if exists private.mentor_decision_guard();
drop table if exists public.mentor_review_requests;
drop table if exists private.mentors;
drop table if exists public.journal_entries;
drop table if exists public.skill_mastery;
drop table if exists public.recall_results;
drop index if exists public.review_schedules_open;
alter table public.review_schedules drop column if exists step, drop column if exists outcome, drop column if exists next_id,
  drop column if exists closed_session_id, drop column if exists closed_at;
-- Recall keys go with their purpose column (their sessions' recall results are dropped above).
delete from private.lesson_check_keys where purpose = 'recall';
alter table private.lesson_check_keys drop column if exists purpose;

drop index if exists public.plan_revisions_client_event;
alter table public.scheduled_sessions drop column if exists script;
alter table public.plan_revisions drop column if exists client_event_id;
alter table public.learner_profiles drop column if exists learning_goal;

do $$ begin
  if to_regclass('supabase_migrations.schema_migrations') is not null then
    delete from supabase_migrations.schema_migrations where version = '20261227000700';
  end if;
end $$;
commit;
