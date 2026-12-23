-- Slavo.io 3.0, Phase 02A: learning data foundation (designed in docs 06 and 15). Additive.
--
-- STATUS: reviewed for STAGING and LOCAL rehearsal only. NOT for production until the
-- readiness gate passes and Phase 02B is approved. Nothing in the app writes these tables yet.
-- Rollback: supabase/rollback/20261221000300_learning_foundation.down.sql
--
-- Trust model:
--   ISSUED records come from the server's single curriculum engine. They are written only
--   by the server issuer (lib/learning/persistence, Phase 02B), with the owner taken from the
--   verified request identity. Clients have no write grant on them:
--     placements, learning_plans, plan_revisions, scheduled_sessions, task_occurrences,
--     private.lesson_check_keys.
--   LEARNER records are written as the learner, under RLS (owner = auth.uid(), stamped):
--     learner_profiles, exercise_evidence, reflections, study_time, sync_events.
--   VERIFIED records are created only by SECURITY DEFINER functions that check the issued
--   session and the private answer keys. A client can't send "correct" or "completed":
--     lesson_attempts, knowledge_check_results, completion_events, review_schedules.
--   Every private row has user_id; children carry (parent_id, user_id) foreign keys, so a
--   row can't point at another learner's parent.

-- ── Helpers ─────────────────────────────────────────────────────────────
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.forbid_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception '% is append-only', tg_table_name using errcode = '42501';
end
$$;
revoke all on function private.forbid_update() from public, anon, authenticated;

-- ── Learner profile (onboarding answers) ─────────────────────────────────
create table public.learner_profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  profession_id text not null check (char_length(profession_id) <= 60),
  role_level text check (char_length(role_level) <= 40),
  career_objective text check (char_length(career_objective) <= 60),
  outcomes text[] not null default '{}' check (cardinality(outcomes) <= 3),
  coding_preference text not null check (coding_preference in ('no_code', 'open_to_low_code', 'want_to_learn_code')),
  session_minutes smallint check (session_minutes in (12, 24, 45)),
  -- Phases 01B–01C plans only; they keep their schedules.
  legacy_daily_minutes smallint check (legacy_daily_minutes between 5 and 240),
  study_days text[] not null check (cardinality(study_days) between 1 and 7 and study_days <@ array['mon','tue','wed','thu','fri','sat','sun']),
  time_zone text not null check (char_length(time_zone) between 1 and 64),
  ai_personalization_consent boolean not null default false,
  updated_at timestamptz not null default now(),
  check (session_minutes is not null or legacy_daily_minutes is not null)
);

-- ── Placement (server-scored; the bank and keys never reach the database) ─
create table public.placements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  track_id text not null,
  blueprint_version text not null,
  bank_version text not null,
  starting_level text not null check (starting_level in ('foundations', 'building', 'intermediate')),
  -- skill id -> 'skip' | 'review' | 'learn'. Placement, not proficiency.
  skills jsonb not null check (jsonb_typeof(skills) = 'object'),
  item_ids text[] not null default '{}',
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

-- ── Plans and immutable revisions ────────────────────────────────────────
create table public.learning_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  track_id text not null,
  status text not null default 'active' check (status in ('active', 'paused', 'completed', 'archived')),
  start_date date not null,
  end_date date not null check (end_date > start_date),
  time_zone text not null,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create unique index learning_plans_one_active on public.learning_plans (user_id) where status = 'active';

create table public.plan_revisions (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null,
  user_id uuid not null,
  revision integer not null check (revision >= 1),
  reason text not null check (reason in ('initial', 'schedule_change', 'replan', 'content_update')),
  placement_id uuid,
  -- Engine inputs without free text (answers, schedule, scope).
  inputs jsonb not null,
  -- { engine, template, skillGraph, lessons, catalog, assessment, assembly }
  versions jsonb not null check (versions ?& array['engine', 'template', 'skillGraph', 'lessons', 'catalog', 'assessment']),
  -- The generated plan as served (public shapes only, no answer keys).
  plan jsonb not null,
  -- Work before this date is history and is never rewritten by this revision.
  effective_from date not null,
  created_at timestamptz not null default now(),
  unique (plan_id, revision),
  unique (id, user_id),
  foreign key (plan_id, user_id) references public.learning_plans (id, user_id) on delete cascade,
  -- Placements are deleted only with the account (no client grant), which removes the plan too.
  -- (Not SET NULL: revisions are append-only, so an update would be refused.)
  foreign key (placement_id, user_id) references public.placements (id, user_id) on delete cascade
);
alter table public.learning_plans add column current_revision_id uuid references public.plan_revisions (id) deferrable initially deferred;
create trigger plan_revisions_append_only before update on public.plan_revisions for each row execute function private.forbid_update();

-- ── Scheduled sessions and task occurrences ──────────────────────────────
create table public.scheduled_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  plan_id uuid not null,
  revision_id uuid not null,
  local_date date not null,
  session_minutes smallint check (session_minutes in (12, 24, 45)),
  planned_minutes smallint not null check (planned_minutes between 0 and 240),
  script_id text not null,
  -- What completion needs, from the issued PlayerScript: one entry per required activity,
  -- e.g. {"kind":"check","lesson_id":"…","lesson_version":"…","check_id":"…"},
  -- {"kind":"exercise","block_id":"…","count":3}, {"kind":"reflection","block_id":"…","min_length":20}.
  requirements jsonb not null check (jsonb_typeof(requirements) = 'array'),
  -- Lessons finished by this session: [{"skill_id","lesson_id","lesson_version","offsets":[2,7,21,60]}].
  reviews jsonb not null default '[]' check (jsonb_typeof(reviews) = 'array'),
  status text not null default 'issued' check (status in ('issued', 'completed', 'superseded')),
  issued_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (revision_id, local_date),
  unique (id, user_id),
  foreign key (plan_id, user_id) references public.learning_plans (id, user_id) on delete cascade,
  foreign key (revision_id, user_id) references public.plan_revisions (id, user_id) on delete cascade
);
create index scheduled_sessions_user_date on public.scheduled_sessions (user_id, local_date);

create table public.task_occurrences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  session_id uuid not null,
  -- The engine's task id within the revision (e.g. "2027-01-04-1"); stable for a revision.
  task_key text not null,
  kind text not null check (kind in ('lesson', 'review_lesson', 'refresher', 'practice', 'project', 'capstone', 'spaced_review', 'milestone_check', 'reflection')),
  skill_id text,
  project_id text,
  lesson_id text,
  lesson_version text,
  part_index smallint,
  part_of smallint,
  minutes smallint not null check (minutes between 0 and 45),
  original_date date not null,
  assigned_date date not null,
  status text not null default 'pending' check (status in ('pending', 'completed', 'rescheduled', 'superseded')),
  unique (session_id, task_key),
  foreign key (session_id, user_id) references public.scheduled_sessions (id, user_id) on delete cascade
);

-- Answer keys for knowledge checks, loaded by the server from the reviewed lesson library.
-- In a private schema: no API role can read it.
create table private.lesson_check_keys (
  lesson_id text not null,
  lesson_version text not null,
  check_id text not null,
  option_ids text[] not null,
  answer_option_id text not null,
  primary key (lesson_id, lesson_version, check_id),
  check (answer_option_id = any (option_ids))
);
revoke all on private.lesson_check_keys from public, anon, authenticated;

-- ── Verified learning records ────────────────────────────────────────────
create table public.lesson_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  session_id uuid not null,
  started_at timestamptz not null default now(),
  unique (session_id),
  unique (id, user_id),
  foreign key (session_id, user_id) references public.scheduled_sessions (id, user_id) on delete cascade
);

create table public.knowledge_check_results (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  session_id uuid not null,
  lesson_id text not null,
  lesson_version text not null,
  check_id text not null,
  option_id text not null,
  attempt smallint not null check (attempt between 1 and 50),
  -- Computed by public.submit_knowledge_check from private.lesson_check_keys; never client input.
  correct boolean not null,
  revealed boolean not null,
  created_at timestamptz not null default now(),
  unique (session_id, lesson_id, check_id, attempt),
  foreign key (session_id, user_id) references public.scheduled_sessions (id, user_id) on delete cascade
);
create trigger knowledge_check_results_append_only before update on public.knowledge_check_results for each row execute function private.forbid_update();

-- Self-assessed activity evidence: exercise criteria ticked, flashcard ratings, checklist
-- items, project notes, self-recall answers. Formative; never mastery.
create table public.exercise_evidence (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid(),
  session_id uuid not null,
  block_id text not null check (char_length(block_id) <= 160),
  kind text not null check (kind in ('exercise', 'checklist', 'flashcards', 'project', 'self_recall')),
  items_done smallint not null default 0 check (items_done between 0 and 50),
  note text check (char_length(note) <= 4000),
  updated_at timestamptz not null default now(),
  unique (user_id, session_id, block_id),
  foreign key (session_id, user_id) references public.scheduled_sessions (id, user_id) on delete cascade
);

create table public.reflections (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid(),
  session_id uuid,
  local_date date not null,
  text text not null check (char_length(text) between 1 and 2000),
  updated_at timestamptz not null default now(),
  unique (user_id, session_id),
  foreign key (session_id, user_id) references public.scheduled_sessions (id, user_id) on delete cascade
);

-- Study time is informational only. It is never evidence of learning or completion.
create table public.study_time (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid(),
  session_id uuid,
  local_date date not null,
  active_seconds integer not null check (active_seconds between 0 and 14400),
  source text not null check (source in ('web', 'mobile')),
  created_at timestamptz not null default now(),
  foreign key (session_id, user_id) references public.scheduled_sessions (id, user_id) on delete cascade
);

create table public.completion_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  session_id uuid not null,
  client_event_id uuid not null,
  -- md5 of the requirements that were verified, to audit what "complete" meant.
  requirements_digest text not null,
  verified_at timestamptz not null default now(),
  unique (user_id, client_event_id),
  unique (session_id),
  foreign key (session_id, user_id) references public.scheduled_sessions (id, user_id) on delete cascade
);
create trigger completion_events_append_only before update on public.completion_events for each row execute function private.forbid_update();

create table public.review_schedules (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  skill_id text not null,
  lesson_id text not null,
  lesson_version text not null,
  source_session_id uuid not null,
  offset_days smallint not null check (offset_days between 1 and 366),
  due_date date not null,
  status text not null default 'due' check (status in ('due', 'done', 'skipped')),
  unique (user_id, skill_id, source_session_id, offset_days),
  foreign key (source_session_id, user_id) references public.scheduled_sessions (id, user_id) on delete cascade
);

-- Mobile and web offline queue: idempotent by (user_id, client_event_id).
create table public.sync_events (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  client_event_id uuid not null,
  device_id text check (char_length(device_id) <= 100),
  kind text not null check (kind in ('exercise_evidence', 'reflection', 'study_time', 'check_answer', 'complete_session')),
  payload jsonb not null check (pg_column_size(payload) <= 8192),
  client_created_at timestamptz,
  received_at timestamptz not null default now(),
  status text not null default 'received' check (status in ('received', 'applied', 'rejected')),
  result jsonb,
  unique (user_id, client_event_id)
);

-- ── RLS and grants ──────────────────────────────────────────────────────
alter table public.learner_profiles enable row level security;
alter table public.placements enable row level security;
alter table public.learning_plans enable row level security;
alter table public.plan_revisions enable row level security;
alter table public.scheduled_sessions enable row level security;
alter table public.task_occurrences enable row level security;
alter table public.lesson_attempts enable row level security;
alter table public.knowledge_check_results enable row level security;
alter table public.exercise_evidence enable row level security;
alter table public.reflections enable row level security;
alter table public.study_time enable row level security;
alter table public.completion_events enable row level security;
alter table public.review_schedules enable row level security;
alter table public.sync_events enable row level security;

revoke all on public.learner_profiles, public.placements, public.learning_plans, public.plan_revisions,
  public.scheduled_sessions, public.task_occurrences, public.lesson_attempts, public.knowledge_check_results,
  public.exercise_evidence, public.reflections, public.study_time, public.completion_events,
  public.review_schedules, public.sync_events from public, anon, authenticated;

-- Owners read their own rows of every table. anon reads nothing.
do $$
declare t text;
begin
  foreach t in array array['learner_profiles', 'placements', 'learning_plans', 'plan_revisions', 'scheduled_sessions',
    'task_occurrences', 'lesson_attempts', 'knowledge_check_results', 'exercise_evidence', 'reflections', 'study_time',
    'completion_events', 'review_schedules', 'sync_events'] loop
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy %I on public.%I for select to authenticated using (user_id = (select auth.uid()))', t || '_owner_read', t);
  end loop;
end
$$;

-- Learner-written tables: owner insert/update of content columns only; owner stamped.
grant insert (profession_id, role_level, career_objective, outcomes, coding_preference, session_minutes, study_days, time_zone, ai_personalization_consent),
  update (profession_id, role_level, career_objective, outcomes, coding_preference, session_minutes, study_days, time_zone, ai_personalization_consent, updated_at)
  on public.learner_profiles to authenticated;
create policy learner_profiles_owner_insert on public.learner_profiles for insert to authenticated with check (user_id = (select auth.uid()));
create policy learner_profiles_owner_update on public.learner_profiles for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant insert (session_id, block_id, kind, items_done, note), update (items_done, note, updated_at) on public.exercise_evidence to authenticated;
create policy exercise_evidence_owner_insert on public.exercise_evidence for insert to authenticated with check (user_id = (select auth.uid()));
create policy exercise_evidence_owner_update on public.exercise_evidence for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant insert (session_id, local_date, text), update (text, updated_at), delete on public.reflections to authenticated;
create policy reflections_owner_insert on public.reflections for insert to authenticated with check (user_id = (select auth.uid()));
create policy reflections_owner_update on public.reflections for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy reflections_owner_delete on public.reflections for delete to authenticated using (user_id = (select auth.uid()));

grant insert (session_id, local_date, active_seconds, source) on public.study_time to authenticated;
create policy study_time_owner_insert on public.study_time for insert to authenticated with check (user_id = (select auth.uid()));

grant insert (client_event_id, device_id, kind, payload, client_created_at) on public.sync_events to authenticated;
create policy sync_events_owner_insert on public.sync_events for insert to authenticated with check (user_id = (select auth.uid()));

-- Owner columns can't be supplied by a client: user_id has no insert grant on learner tables
-- (the default auth.uid() applies) and the composite foreign keys tie each row to the
-- learner's own session.

-- ── Verifying functions ─────────────────────────────────────────────────
-- Records a knowledge-check answer for an issued session. Correctness comes from the private
-- keys; the client sends only the option it chose. Returns what the player may show.
create or replace function public.submit_knowledge_check(p_session_id uuid, p_lesson_id text, p_lesson_version text, p_check_id text, p_option_id text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  sess public.scheduled_sessions;
  k private.lesson_check_keys;
  n smallint;
  is_correct boolean;
  is_revealed boolean;
begin
  if uid is null then raise exception 'sign in required' using errcode = '28000'; end if;
  select * into sess from public.scheduled_sessions where id = p_session_id and user_id = uid;
  if not found then raise exception 'session not found' using errcode = 'P0002'; end if;
  if sess.status <> 'issued' then raise exception 'session is not open' using errcode = '55000'; end if;
  if not exists (
    select 1 from jsonb_array_elements(sess.requirements) r
    where r ->> 'kind' = 'check' and r ->> 'lesson_id' = p_lesson_id and r ->> 'lesson_version' = p_lesson_version and r ->> 'check_id' = p_check_id
  ) then raise exception 'check is not part of this session' using errcode = '22023'; end if;
  select * into k from private.lesson_check_keys where lesson_id = p_lesson_id and lesson_version = p_lesson_version and check_id = p_check_id;
  if not found then raise exception 'lesson changed' using errcode = '22023'; end if;
  if not (p_option_id = any (k.option_ids)) then raise exception 'unknown option' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_session_id::text || p_check_id, 0));
  select coalesce(max(attempt), 0) + 1 into n from public.knowledge_check_results
    where session_id = p_session_id and lesson_id = p_lesson_id and check_id = p_check_id;
  is_correct := p_option_id = k.answer_option_id;
  is_revealed := is_correct or n >= 2;
  insert into public.knowledge_check_results (user_id, session_id, lesson_id, lesson_version, check_id, option_id, attempt, correct, revealed)
    values (uid, p_session_id, p_lesson_id, p_lesson_version, p_check_id, p_option_id, n, is_correct, is_revealed);
  return jsonb_build_object('correct', is_correct, 'attempt', n, 'revealed', is_revealed)
    || case when is_revealed then jsonb_build_object('correctOptionId', k.answer_option_id) else '{}'::jsonb end;
end
$$;

-- Completes an issued session when, and only when, every required activity has verified
-- evidence. Idempotent by client_event_id. Time spent is never considered. Creates the
-- spaced reviews for lessons the session finished.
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

-- Marks a session as started (one attempt per session), for "resume" across devices.
create or replace function public.start_session(p_session_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  attempt_id uuid;
begin
  if uid is null then raise exception 'sign in required' using errcode = '28000'; end if;
  if not exists (select 1 from public.scheduled_sessions where id = p_session_id and user_id = uid and status = 'issued') then
    raise exception 'session not found' using errcode = 'P0002';
  end if;
  insert into public.lesson_attempts (user_id, session_id) values (uid, p_session_id)
    on conflict (session_id) do update set started_at = public.lesson_attempts.started_at
    returning id into attempt_id;
  return attempt_id;
end
$$;

revoke all on function public.submit_knowledge_check(uuid, text, text, text, text) from public, anon;
revoke all on function public.complete_session(uuid, uuid) from public, anon;
revoke all on function public.start_session(uuid) from public, anon;
grant execute on function public.submit_knowledge_check(uuid, text, text, text, text) to authenticated;
grant execute on function public.complete_session(uuid, uuid) to authenticated;
grant execute on function public.start_session(uuid) to authenticated;
