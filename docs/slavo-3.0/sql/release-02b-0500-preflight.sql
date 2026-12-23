-- Slavo.io: migration 0500 (public author names) PRE-FLIGHT (2026-12-22). Read-only; for
-- PRODUCTION as it is now: 0200–0400 and the backfill applied, 0500 not yet. Returns one JSON
-- value with counts only: no emails, names or row contents.
--
-- How to run: Supabase dashboard → SQL editor → paste → Run → copy the single "preflight_0500"
-- value. Run 0500 only if "ready" is true. Every key under "must" has to be true.
-- If only "not_yet_applied" is false, 0500 is already in: don't run it again; run the post-check.
-- (On 22 Dec a public, zero-row request found porch_public on production: 0500 looks applied.)
with must as (
  select jsonb_build_object(
    'postgres_15', current_setting('server_version_num')::int between 150000 and 159999,
    -- 0500 builds on 0200–0400: owner columns, like counts, the learning tables.
    'release_0200_0400_applied', to_regnamespace('private') is not null
      and to_regclass('public.porch_likes') is not null
      and to_regclass('public.learner_profiles') is not null,
    'profile_rls_on', (select relrowsecurity from pg_class where oid = 'public.profile'::regclass),
    'profile_id_is_uuid', (select format_type(atttypid, atttypmod) = 'uuid' from pg_attribute where attrelid = 'public.profile'::regclass and attname = 'id'),
    -- Every column the three views select.
    'view_source_columns_present',
      (select count(*) from pg_attribute where attrelid = 'public.porch'::regclass and not attisdropped
         and attname in ('new_id', 'created_at', 'text', 'source', 'like_count', 'user_id')) = 6
      and (select count(*) from pg_attribute where attrelid = 'public."porch-comments"'::regclass and not attisdropped
         and attname in ('id', 'created_at', 'message', 'sourceId', 'user_id')) = 5
      and (select count(*) from pg_attribute where attrelid = 'public.comments'::regclass and not attisdropped
         and attname in ('id', 'message', 'sourceId', 'user_id')) = 4,
    'owner_columns_are_uuid',
      (select bool_and(format_type(atttypid, atttypmod) = 'uuid') from pg_attribute
         where attname = 'user_id' and not attisdropped
           and attrelid in ('public.porch'::regclass, 'public."porch-comments"'::regclass, 'public.comments'::regclass)),
    -- The views run with their owner's rights (the role running this editor) and read auth.users.
    'runner_can_read_auth_users', has_table_privilege(current_user, 'auth.users', 'SELECT'),
    'not_yet_applied',
      not exists (select 1 from pg_attribute where attrelid = 'public.profile'::regclass and attname in ('username', 'share_email') and not attisdropped)
      and to_regclass('public.porch_public') is null
      and to_regclass('public.porch_comments_public') is null
      and to_regclass('public.comments_public') is null
  ) as m
),
names as (
  select lower(split_part(email, '@', 1)) as name, count(*) as n
  from auth.users where email is not null group by 1
)
select jsonb_build_object(
  'ready', (select bool_and(coalesce(v::boolean, false)) from must, jsonb_each_text(m) as e(k, v)),
  'must', (select m from must),
  'info', jsonb_build_object(
    'accounts', (select count(*) from auth.users),
    'accounts_without_profile', (select count(*) from auth.users u where not exists (select 1 from public.profile p where p.id = u.id)),
    -- Shown as "Community learner": legacy rows that matched no account.
    'porch_posts_without_author', (select count(*) from public.porch where user_id is null),
    'comments_without_author', (select count(*) from public."porch-comments" where user_id is null) + (select count(*) from public.comments where user_id is null),
    -- Accounts whose email name (before the @) another account also has: they show the same
    -- name until one of them sets a username.
    'accounts_sharing_an_email_name', (select coalesce(sum(n), 0) from names where n > 1),
    'running_as', current_user
  )
) as preflight_0500;
