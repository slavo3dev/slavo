-- Slavo.io: release 02B POST-CHECK (2026-12-22). Read-only; for PRODUCTION, straight after
-- migrations 0200–0400, the backfill and 0500 (public author names). Returns one JSON value; "passed" must be true.
-- Counts and privilege checks only: no emails, no row contents.
with c as (
  select jsonb_build_object(
    'migrations_present', to_regclass('public.porch_likes') is not null and to_regclass('public.learner_profiles') is not null,
    'issuer_functions_present', exists (select 1 from pg_proc where proname = 'issue_plan' and pronamespace = 'public'::regnamespace) and exists (select 1 from pg_proc where proname = 'issue_session' and pronamespace = 'public'::regnamespace),
    'like_count_column', exists (select 1 from pg_attribute where attrelid = 'public.porch'::regclass and attname = 'like_count' and not attisdropped),
    'like_counts_match_likes', (select coalesce(sum(like_count), 0) from public.porch) = (select count(*) from public.porch_likes),
    'rls_on_every_public_table', not exists (select 1 from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity),
    'no_legacy_allow_all_policies', not exists (select 1 from pg_policies where schemaname = 'public' and policyname like 'Enable %' and tablename <> 'mailcollection'),
    'anon_cannot_truncate_anything', not exists (select 1 from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and has_table_privilege('anon', oid, 'TRUNCATE')),
    'anon_cannot_read_profile', not has_table_privilege('anon', 'public.profile', 'SELECT') and not has_column_privilege('anon', 'public.profile', 'email', 'SELECT'),
    'authenticated_cannot_set_subscription', not has_column_privilege('authenticated', 'public.profile', 'is_subscribed', 'UPDATE'),
    'anon_cannot_read_contact_messages', not has_table_privilege('anon', 'public.contact_messages', 'SELECT'),
    'porch_emails_hidden', not has_column_privilege('anon', 'public.porch', 'email', 'SELECT') and not has_column_privilege('anon', 'public.porch', 'likes', 'SELECT'),
    'stripe_trigger_removed', not exists (select 1 from pg_trigger where tgname = 'get_stripe_customer' and not tgisinternal),
    'signup_trigger_kept', exists (select 1 from pg_trigger where tgname = 'create_new_profile_for_user' and not tgisinternal),
    'author_views_read_only', to_regclass('public.porch_public') is not null and to_regclass('public.porch_comments_public') is not null and to_regclass('public.comments_public') is not null
      and has_table_privilege('anon', 'public.porch_public', 'SELECT') and not has_table_privilege('anon', 'public.porch_public', 'UPDATE'),
    'webhook_table_closed', to_regclass('supabase_functions.hooks') is null or not has_table_privilege('anon', 'supabase_functions.hooks', 'SELECT')
  ) as m
)
select jsonb_build_object(
  'passed', (select bool_and(v::boolean) from c, jsonb_each_text(m) as e(k, v)),
  'checks', (select m from c),
  'linked_after_backfill', jsonb_build_object(
    'porch', (select count(*) from public.porch where user_id is not null),
    'porch_comments', (select count(*) from public."porch-comments" where user_id is not null),
    'resource_comments', (select count(*) from public.comments where user_id is not null),
    'porch_likes', (select count(*) from public.porch_likes),
    'source_likes', (select count(*) from public.source_likes),
    'activity', (select count(*) from public.user_activity where user_id is not null)
  )
) as postcheck;
