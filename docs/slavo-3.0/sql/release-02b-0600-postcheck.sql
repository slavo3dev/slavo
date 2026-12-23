-- Slavo.io: migration 0600 POST-CHECK (2026-12-23). READ-ONLY. For PRODUCTION, straight after
-- 20261223000600_stabilization.sql. Run release-02b-postcheck.sql too (its checks still apply).
-- One JSON value; "passed" must be true. Booleans and counts only.
with c as (
  select jsonb_build_object(
    'author_views_username_only', not exists (
      select 1 from pg_views where schemaname = 'public' and viewname in ('porch_public', 'porch_comments_public', 'comments_public')
        and definition ilike '%split_part%'),
    'author_views_read_only', has_table_privilege('anon', 'public.porch_public', 'SELECT') and not has_table_privilege('anon', 'public.porch_public', 'UPDATE')
      and has_table_privilege('anon', 'public.porch_comments_public', 'SELECT') and has_table_privilege('anon', 'public.comments_public', 'SELECT'),
    'profile_deleted_with_account', exists (select 1 from pg_constraint where conrelid = 'public.profile'::regclass and contype = 'f'
      and confrelid = 'auth.users'::regclass and confdeltype = 'c'),
    'live_subscription_guard', exists (select 1 from pg_trigger where tgname = 'profile_archive_billing' and tgrelid = 'public.profile'::regclass and not tgisinternal),
    'email_scrub_on_deletion', exists (select 1 from pg_trigger where tgname = 'slavo_scrub_deleted_account' and tgrelid = 'auth.users'::regclass and not tgisinternal),
    'billing_archive_server_only', to_regclass('private.deleted_account_billing') is not null
      and not has_table_privilege('anon', 'private.deleted_account_billing', 'SELECT')
      and not has_table_privilege('authenticated', 'private.deleted_account_billing', 'SELECT'),
    'deletion_functions_not_callable', not has_function_privilege('anon', 'private.scrub_deleted_account()', 'EXECUTE')
      and not has_function_privilege('authenticated', 'private.archive_profile_billing()', 'EXECUTE'),
    'webhook_table_closed', to_regclass('supabase_functions.hooks') is null
      or not (has_table_privilege('anon', 'supabase_functions.hooks', 'SELECT') or has_table_privilege('authenticated', 'supabase_functions.hooks', 'SELECT')),
    'rls_on_every_public_table', not exists (select 1 from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity)
  ) as m
)
select jsonb_build_object(
  'passed', (select bool_and(v::boolean) from c, jsonb_each_text(m) as e(k, v)),
  'checks', (select m from c),
  'info', jsonb_build_object(
    'archived_billing_rows', (select count(*) from private.deleted_account_billing),
    'profiles_with_live_subscription', (select count(*) from public.profile where coalesce(is_subscribed, false) and subscription_id is not null)
  )
) as postcheck_0600;
