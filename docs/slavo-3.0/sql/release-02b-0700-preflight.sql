-- Slavo.io: migration 0700 PRE-FLIGHT (Phase 02B.2 Part B). READ-ONLY. For PRODUCTION, before
-- 20261227000700_mastery_progression.sql, and only after the owner approves 0700 for production.
-- One JSON value; "ready" must be true. Booleans and counts only: no learner data is shown.
with c as (
  select jsonb_build_object(
    'migrations_0200_0600_present', to_regclass('public.scheduled_sessions') is not null
      and to_regclass('private.lesson_check_keys') is not null
      and to_regclass('private.deleted_account_billing') is not null,
    'issue_functions_are_0400', exists (select 1 from pg_proc where pronamespace = 'public'::regnamespace and proname = 'issue_plan' and pronargs = 11)
      and exists (select 1 from pg_proc where pronamespace = 'public'::regnamespace and proname = 'issue_session' and pronargs = 10),
    'no_0700_objects_yet', to_regclass('public.recall_results') is null and to_regclass('public.skill_mastery') is null and to_regclass('public.journal_entries') is null
      and to_regclass('public.mentor_review_requests') is null and to_regclass('private.mentors') is null
      and not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'learner_profiles' and column_name = 'learning_goal'),
    'postgres_15_or_later', current_setting('server_version_num')::int >= 150000,
    'rls_on_every_public_table', not exists (select 1 from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity)
  ) as m
)
select jsonb_build_object(
  'ready', (select bool_and(v::boolean) from c, jsonb_each_text(m) as e(k, v)),
  'checks', (select m from c),
  'info', jsonb_build_object(
    'learning_plans', (select count(*) from public.learning_plans),
    'scheduled_sessions', (select count(*) from public.scheduled_sessions),
    'review_schedules', (select count(*) from public.review_schedules)
  )
) as preflight_0700;
