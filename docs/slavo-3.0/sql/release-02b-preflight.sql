-- Slavo.io: release 02B PRE-FLIGHT check (2026-12-22). Read-only; for PRODUCTION, before
-- migrations 0200–0400. Returns one JSON value with counts only: no emails, no row contents.
--
-- How to run: Supabase dashboard → SQL editor → paste → Run → copy the single "preflight" value.
-- Go ahead only if "ready" is true. Every key under "must" has to be true; the "info" counts
-- say how many legacy rows the backfill will link to accounts.
with must as (
  select jsonb_build_object(
    'postgres_15', current_setting('server_version_num')::int between 150000 and 159999,
    'porch_new_id_is_uuid', (select format_type(atttypid, atttypmod) = 'uuid' from pg_attribute where attrelid = 'public.porch'::regclass and attname = 'new_id'),
    'porch_likes_is_text_array', (select format_type(atttypid, atttypmod) = 'text[]' from pg_attribute where attrelid = 'public.porch'::regclass and attname = 'likes'),
    'porch_comments_userinfo_is_jsonb', (select format_type(atttypid, atttypmod) = 'jsonb' from pg_attribute where attrelid = 'public."porch-comments"'::regclass and attname = 'userInfo'),
    'comments_sourceid_is_bigint', (select format_type(atttypid, atttypmod) = 'bigint' from pg_attribute where attrelid = 'public.comments'::regclass and attname = 'sourceId'),
    'sources_likes_is_text_array', (select format_type(atttypid, atttypmod) = 'text[]' from pg_attribute where attrelid = 'public.sources'::regclass and attname = 'likes'),
    'not_yet_migrated', to_regnamespace('private') is null
      and to_regclass('public.porch_likes') is null
      and to_regclass('public.learner_profiles') is null
      and not exists (select 1 from pg_attribute where attrelid = 'public.porch'::regclass and attname in ('like_count', 'user_id') and not attisdropped)
  ) as m
)
select jsonb_build_object(
  'ready', (select bool_and(v::boolean) from must, jsonb_each_text(m) as e(k, v)),
  'must', (select m from must),
  'info', jsonb_build_object(
    'accounts', (select count(*) from auth.users),
    'accounts_sharing_an_email_case_insensitive', (select count(*) from (select lower(email) from auth.users where email is not null group by 1 having count(*) > 1) d),
    'porch_posts', (select count(*) from public.porch),
    'porch_posts_without_matching_account', (select count(*) from public.porch p where not exists (select 1 from auth.users u where lower(u.email) = lower(p.email))),
    'porch_comments', (select count(*) from public."porch-comments"),
    'resource_comments', (select count(*) from public.comments),
    'resources', (select count(*) from public.sources),
    'porch_likes_in_legacy_arrays', (select count(*) from public.porch p, unnest(p.likes) e),
    'resource_likes_in_legacy_arrays', (select count(*) from public.sources s, unnest(s.likes) e),
    'activity_rows', (select count(*) from public.user_activity),
    'notifications', (select count(*) from public.notifications),
    'stripe_trigger_still_present', exists (select 1 from pg_trigger where tgname = 'get_stripe_customer' and not tgisinternal)
  )
) as preflight;
