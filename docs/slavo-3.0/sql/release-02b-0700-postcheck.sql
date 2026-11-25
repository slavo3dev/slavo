-- Slavo.io: migration 0700 POST-CHECK (Phase 02B.2 Part B). READ-ONLY. For PRODUCTION, straight after
-- 20261227000700_mastery_progression.sql. Run release-02b-postcheck.sql and the 0600 post-check too.
-- One JSON value; "passed" must be true. Booleans and counts only.
with c as (
  select jsonb_build_object(
    'issue_functions_0700', exists (select 1 from pg_proc where pronamespace = 'public'::regnamespace and proname = 'issue_plan' and pronargs = 12)
      and exists (select 1 from pg_proc where pronamespace = 'public'::regnamespace and proname = 'issue_session' and pronargs = 11)
      and (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname in ('issue_plan', 'issue_session')) = 2,
    'issuing_service_role_only', not exists (select 1 from pg_proc p where pronamespace = 'public'::regnamespace and proname in ('issue_plan', 'issue_session')
      and (has_function_privilege('anon', p.oid, 'EXECUTE') or has_function_privilege('authenticated', p.oid, 'EXECUTE'))),
    'learner_functions_authenticated_only', not exists (select 1 from pg_proc p where pronamespace = 'public'::regnamespace
        and proname in ('submit_recall', 'submit_explanation', 'complete_session', 'request_mentor_review', 'mentor_queue', 'decide_mentor_review') and has_function_privilege('anon', p.oid, 'EXECUTE'))
      and (select count(*) from pg_proc p where pronamespace = 'public'::regnamespace
        and proname in ('submit_recall', 'submit_explanation', 'complete_session', 'request_mentor_review', 'mentor_queue', 'decide_mentor_review') and has_function_privilege('authenticated', p.oid, 'EXECUTE')) = 6,
    'definer_functions_pin_search_path', not exists (select 1 from pg_proc p where pronamespace = 'public'::regnamespace
      and proname in ('submit_recall', 'submit_explanation', 'complete_session', 'issue_plan', 'issue_session', 'request_mentor_review', 'mentor_queue', 'decide_mentor_review')
      and (not prosecdef or not exists (select 1 from unnest(coalesce(proconfig, '{}')) cfg where cfg like 'search_path=%'))),
    'new_tables_rls_on', (select count(*) from pg_class where relnamespace = 'public'::regnamespace and relname in ('recall_results', 'skill_mastery', 'journal_entries', 'mentor_review_requests', 'mentor_review_decisions') and relrowsecurity) = 5,
    'new_tables_read_only_for_learners', not exists (select 1 from information_schema.role_table_grants where table_schema = 'public'
      and table_name in ('recall_results', 'skill_mastery', 'journal_entries', 'mentor_review_requests', 'mentor_review_decisions') and grantee in ('anon', 'authenticated') and privilege_type <> 'SELECT'),
    'new_tables_closed_to_anon', not exists (select 1 from information_schema.role_table_grants where table_schema = 'public'
      and table_name in ('recall_results', 'skill_mastery', 'journal_entries', 'mentor_review_requests', 'mentor_review_decisions') and grantee = 'anon'),
    'append_only_triggers', (select count(*) from pg_trigger where not tgisinternal and tgname in ('recall_results_append_only', 'skill_mastery_append_only', 'mentor_review_requests_append_only', 'mentor_review_decisions_append_only')) = 4,
    'answer_keys_private', not has_table_privilege('authenticated', 'private.lesson_check_keys', 'SELECT') and not has_table_privilege('anon', 'private.lesson_check_keys', 'SELECT')
      and exists (select 1 from information_schema.columns where table_schema = 'private' and table_name = 'lesson_check_keys' and column_name = 'purpose'),
    'review_ladder_columns', (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'review_schedules'
      and column_name in ('step', 'outcome', 'next_id', 'closed_session_id', 'closed_at')) = 5,
    'mentor_list_private', to_regclass('private.mentors') is not null
      and not has_table_privilege('authenticated', 'private.mentors', 'SELECT') and not has_table_privilege('anon', 'private.mentors', 'SELECT')
      and not has_table_privilege('service_role', 'private.mentors', 'SELECT'),
    'catch_up_window', exists (select 1 from pg_proc where pronamespace = 'public'::regnamespace and proname = 'issue_session' and prosrc like '%end_date + 366%'),
    'learner_goal_column', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'learner_profiles' and column_name = 'learning_goal'),
    'rls_on_every_public_table', not exists (select 1 from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity)
  ) as m
)
select jsonb_build_object(
  'passed', (select bool_and(v::boolean) from c, jsonb_each_text(m) as e(k, v)),
  'checks', (select m from c),
  'info', jsonb_build_object(
    'recall_results', (select count(*) from public.recall_results),
    'skill_mastery', (select count(*) from public.skill_mastery),
    'journal_entries', (select count(*) from public.journal_entries),
    'mentors', (select count(*) from private.mentors),
    'mentor_review_requests', (select count(*) from public.mentor_review_requests)
  )
) as postcheck_0700;
