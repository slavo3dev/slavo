-- Slavo.io: migration 0600 PRE-FLIGHT (2026-12-23). READ-ONLY. For PRODUCTION, in the SQL
-- editor, before 20261223000600_stabilization.sql. Counts and booleans only: no emails, ids or
-- row contents. "ready" must be true. If "not_yet_applied" is false, 0600 is already in:
-- don't run it again, go to the post-check.
with checks as (
  select jsonb_build_object(
    'postgres_15', current_setting('server_version_num')::int between 150000 and 159999,
    'migrations_0200_0500_present', to_regclass('public.porch_likes') is not null and to_regclass('public.learner_profiles') is not null
      and to_regclass('public.porch_public') is not null and to_regclass('public.porch_comments_public') is not null and to_regclass('public.comments_public') is not null,
    'private_schema_present', to_regnamespace('private') is not null,
    'profile_username_columns', exists (select 1 from pg_attribute where attrelid = 'public.profile'::regclass and attname = 'username' and not attisdropped)
      and exists (select 1 from pg_attribute where attrelid = 'public.profile'::regclass and attname = 'share_email' and not attisdropped),
    'one_profile_fk_to_auth_users', (select count(*) from pg_constraint where conrelid = 'public.profile'::regclass and contype = 'f' and confrelid = 'auth.users'::regclass) = 1,
    'no_other_no_action_fk_to_auth_users_in_public', not exists (
      select 1 from pg_constraint c join pg_class t on t.oid = c.conrelid
      where c.contype = 'f' and c.confrelid = 'auth.users'::regclass and t.relnamespace = 'public'::regnamespace
        and t.relname <> 'profile' and c.confdeltype in ('a', 'r')),
    -- Every legacy column the deletion trigger cleans must exist with the expected type.
    'legacy_email_columns', (
      select count(*) = 17 from (values
        ('porch', 'email', 'text'), ('porch', 'likes', '_text'), ('porch', 'user_id', 'uuid'),
        ('porch-comments', 'userInfo', 'jsonb'), ('porch-comments', 'user_id', 'uuid'),
        ('comments', 'userInfo', 'text'), ('comments', 'user_id', 'uuid'),
        ('sources', 'email', 'text'), ('sources', 'likes', '_text'),
        ('notifications', 'recipient_email', 'text'), ('notifications', 'actor_email', 'text'),
        ('user_activity', 'user_email', 'text'),
        ('votes', 'user_email', 'text'), ('tasks', 'user_email', 'text'), ('learning_times', 'user_email', 'text'),
        ('questions', 'email', 'text'), ('snippet', 'email', 'text')
      ) as want(tbl, col, typ)
      join pg_attribute a on a.attrelid = to_regclass(format('public.%I', want.tbl)) and a.attname = want.col and not a.attisdropped
      join pg_type ty on ty.oid = a.atttypid and ty.typname = want.typ),
    'editor_can_add_trigger_on_auth_users', has_table_privilege(current_user, 'auth.users', 'TRIGGER'),
    -- (A rollback keeps the billing archive table, so only the trigger decides.)
    'not_yet_applied', not exists (select 1 from pg_trigger where tgname = 'slavo_scrub_deleted_account')
  ) as m
)
select jsonb_build_object(
  'ready', (select bool_and(v::boolean) from checks, jsonb_each_text(m) as e(k, v)),
  'checks', (select m from checks),
  'info', jsonb_build_object(
    -- These accounts can't be deleted until their subscription is cancelled in Stripe.
    'profiles_with_live_subscription', (select count(*) from public.profile where coalesce(is_subscribed, false) and subscription_id is not null),
    'profiles_with_stripe_customer', (select count(*) from public.profile where stripe_customer is not null),
    'lifetime_purchases', (select count(*) from public.profile where "interval" = 'unlimited'),
    -- After 0600 these authors show as "Community learner" until they choose a username.
    'linked_authors_without_username', (select count(distinct p.user_id) from public.porch p join public.profile pr on pr.id = p.user_id where pr.username is null),
    'profiles_with_username', (select count(*) from public.profile where username is not null),
    'profiles_sharing_email', (select count(*) from public.profile where share_email)
  )
) as preflight_0600;
