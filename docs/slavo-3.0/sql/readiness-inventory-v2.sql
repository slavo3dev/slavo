-- Slavo.io 3.0: database readiness inventory, version 2 (Phase 02A).
--
-- SUPERSEDED by readiness-inventory-v3.sql (one query, one result). In the Supabase SQL editor
-- this script stops at B9 (no supabase_migrations schema in production) and shows only the
-- last result. Use v3 and v3-counts instead.
--
-- READ-ONLY. Parts A–C read catalog metadata only: structure, RLS, policies, grants,
-- functions, views, defaults, foreign keys and storage bucket settings. They read no row data.
-- Part D is OPTIONAL. It returns aggregate COUNTS only (no emails, IDs or text), so the
-- ownership backfill and subscription data can be sized. Run Part D only if you're
-- comfortable with that.
--
-- How to run: Supabase dashboard → SQL editor → run each numbered query → export each
-- result as CSV, and share the CSVs. Nothing here changes the database.
-- It supersedes readiness-inventory.sql (v1), which covered queries A1–A5 and B1 and B5 only.

-- ═════ A. Schemas, tables, RLS, policies, grants ═══════════════════════

-- A1. Non-system schemas and their owners.
select n.nspname as schema, pg_get_userbyid(n.nspowner) as owner,
       has_schema_privilege('anon', n.oid, 'USAGE') as anon_usage,
       has_schema_privilege('authenticated', n.oid, 'USAGE') as authenticated_usage
from pg_namespace n
where n.nspname not like 'pg\_%' and n.nspname <> 'information_schema'
order by 1;

-- A2. Every table, view and materialized view outside system schemas, with RLS state.
select n.nspname as schema, c.relname as name,
       case c.relkind when 'r' then 'table' when 'p' then 'partitioned' when 'v' then 'view' when 'm' then 'matview' when 'f' then 'foreign' end as kind,
       pg_get_userbyid(c.relowner) as owner,
       c.relrowsecurity as rls_enabled, c.relforcerowsecurity as rls_forced,
       c.reloptions as options
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where c.relkind in ('r', 'p', 'v', 'm', 'f')
  and n.nspname not in ('pg_catalog', 'information_schema', 'pg_toast')
  and n.nspname not like 'pg\_temp%'
order by 1, 2;

-- A3. Columns of every public table (names, types, defaults, nullability).
select table_name, ordinal_position, column_name, data_type, udt_name, is_nullable, column_default, is_identity
from information_schema.columns
where table_schema = 'public'
order by table_name, ordinal_position;

-- A4. Every RLS policy outside system schemas.
select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname not in ('pg_catalog', 'information_schema')
order by 1, 2, 3;

-- A5. Table-level grants to the API roles and PUBLIC, in every non-system schema.
select table_schema, table_name, grantee, string_agg(privilege_type, ', ' order by privilege_type) as privileges
from information_schema.role_table_grants
where grantee in ('anon', 'authenticated', 'PUBLIC')
  and table_schema not in ('pg_catalog', 'information_schema')
group by 1, 2, 3
order by 1, 2, 3;

-- A6. Column-level grants to the API roles (empty if only table-level grants exist).
select table_schema, table_name, column_name, grantee, string_agg(privilege_type, ', ' order by privilege_type) as privileges
from information_schema.column_privileges
where grantee in ('anon', 'authenticated')
  and table_schema not in ('pg_catalog', 'information_schema')
group by 1, 2, 3, 4
order by 1, 2, 3, 4;

-- A7. Default privileges (what future tables and functions get automatically).
select pg_get_userbyid(d.defaclrole) as for_role, n.nspname as schema,
       case d.defaclobjtype when 'r' then 'tables' when 'S' then 'sequences' when 'f' then 'functions' when 'T' then 'types' when 'n' then 'schemas' end as object_type,
       d.defaclacl as acl
from pg_default_acl d left join pg_namespace n on n.oid = d.defaclnamespace
order by 1, 2, 3;

-- ═════ B. Functions, views, triggers, keys, extensions, storage ═════════

-- B1. Functions in non-system schemas: SECURITY DEFINER, search_path pinning, and who may execute.
select n.nspname as schema, p.proname as function, pg_get_function_identity_arguments(p.oid) as arguments,
       pg_get_userbyid(p.proowner) as owner, p.prosecdef as security_definer, p.proconfig as settings,
       has_function_privilege('anon', p.oid, 'EXECUTE') as anon_execute,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_execute
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname in ('public', 'private') or (n.nspname not like 'pg\_%' and n.nspname not in ('information_schema', 'auth', 'storage', 'extensions', 'graphql', 'graphql_public', 'realtime', 'supabase_functions', 'vault', 'pgsodium', 'pgsodium_masks', 'net', 'cron', 'pgbouncer', 'supabase_migrations'))
order by 1, 2;

-- B2. Views: security_invoker (Postgres 15+) and owner. A view without security_invoker
-- runs with its owner's rights and can bypass RLS.
select n.nspname as schema, c.relname as view, pg_get_userbyid(c.relowner) as owner,
       coalesce((select option_value from pg_options_to_table(c.reloptions) where option_name = 'security_invoker'), 'false') as security_invoker
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where c.relkind in ('v', 'm') and n.nspname = 'public'
order by 1, 2;

-- B3. Triggers on non-system tables.
select event_object_schema as schema, event_object_table as table_name, trigger_name, action_timing, event_manipulation, action_statement
from information_schema.triggers
where trigger_schema not in ('pg_catalog', 'information_schema')
order by 1, 2, 3;

-- B4. Foreign keys (ownership relationships), including references to auth.users.
select tc.table_schema, tc.table_name, kcu.column_name, ccu.table_schema as ref_schema, ccu.table_name as ref_table, ccu.column_name as ref_column, rc.delete_rule
from information_schema.table_constraints tc
join information_schema.key_column_usage kcu on kcu.constraint_name = tc.constraint_name and kcu.table_schema = tc.table_schema
join information_schema.constraint_column_usage ccu on ccu.constraint_name = tc.constraint_name
join information_schema.referential_constraints rc on rc.constraint_name = tc.constraint_name and rc.constraint_schema = tc.table_schema
where tc.constraint_type = 'FOREIGN KEY' and tc.table_schema = 'public'
order by 1, 2, 3;

-- B5. Unique and primary keys and check constraints on public tables.
select conrelid::regclass as table_name, conname, contype, pg_get_constraintdef(oid) as definition
from pg_constraint
where connamespace = 'public'::regnamespace and contype in ('p', 'u', 'c')
order by 1, 2;

-- B6. Indexes on public tables.
select tablename, indexname, indexdef from pg_indexes where schemaname = 'public' order by 1, 2;

-- B7. Installed extensions.
select extname, extversion, n.nspname as schema from pg_extension e join pg_namespace n on n.oid = e.extnamespace order by 1;

-- B8. Storage buckets: configuration only (no objects). Skip it if Storage isn't enabled
-- (the query then fails with "relation storage.buckets does not exist").
select id, name, public, file_size_limit, allowed_mime_types from storage.buckets order by 1;

-- B9. Applied migrations, if the Supabase CLI was ever used.
select version, name from supabase_migrations.schema_migrations order by 1;

-- ═════ C. Columns that may hold personal or payment data ═══════════════

-- C1. Columns whose names suggest emails, identities, likes or Stripe data, with whether
-- anon or authenticated can SELECT them (through table or column grants).
select c.table_name, c.column_name, c.data_type,
       has_column_privilege('anon', format('public.%I', c.table_name), c.column_name, 'SELECT') as anon_select,
       has_column_privilege('authenticated', format('public.%I', c.table_name), c.column_name, 'SELECT') as authenticated_select
from information_schema.columns c
where c.table_schema = 'public'
  and (c.column_name ilike '%email%' or c.column_name ilike '%userinfo%' or c.column_name in ('likes', 'stripe_customer', 'subscription_id', 'phone', 'ip', 'ip_address')
       or c.column_name ilike '%name%')
order by 1, 2;

-- ═════ D. OPTIONAL aggregate counts (no row content) ═══════════════════
-- Sizes the user_id backfill and checks subscription data shape. Counts only.

-- D1. Legacy rows per table, and how many have an email that maps to exactly one account.
with owners as (
  select lower(email) as email from auth.users where email is not null group by lower(email) having count(*) = 1
)
select 'porch' as table_name, count(*) as rows, count(*) filter (where lower(p.email) in (select email from owners)) as mappable from public.porch p
union all select 'porch-comments', count(*), count(*) filter (where lower(c."userInfo") in (select email from owners)) from public."porch-comments" c
union all select 'comments', count(*), count(*) filter (where lower(c."userInfo") in (select email from owners)) from public.comments c
union all select 'sources', count(*), count(*) filter (where lower(s.email) in (select email from owners)) from public.sources s
union all select 'notifications', count(*), count(*) filter (where lower(n.recipient_email) in (select email from owners)) from public.notifications n
union all select 'user_activity', count(*), count(*) filter (where lower(u.user_email) in (select email from owners)) from public.user_activity u;

-- D2. Accounts whose email differs only by letter case (would make the backfill ambiguous).
select count(*) as case_duplicate_emails from (select lower(email) from auth.users where email is not null group by lower(email) having count(*) > 1) d;

-- D3. Like-array entries in total, and how many map to an account.
with owners as (select lower(email) as email from auth.users where email is not null group by lower(email) having count(*) = 1)
select 'porch.likes' as source, count(*) as entries, count(*) filter (where lower(e) in (select email from owners)) as mappable from public.porch, unnest(likes) e
union all select 'sources.likes', count(*), count(*) filter (where lower(e) in (select email from owners)) from public.sources, unnest(likes) e;

-- D4. Subscription data shape: no IDs, just counts by state.
select is_subscribed,
       case when "interval" is null then 'null' when "interval" = 'unlimited' then 'unlimited' when "interval" ~ '^\d{4}-\d{2}-\d{2}' then case when "interval"::timestamptz < now() then 'past date' else 'future date' end else 'other' end as interval_kind,
       count(*) filter (where subscription_id is not null) as with_subscription_id,
       count(*) filter (where stripe_customer is not null) as with_customer,
       count(*) as accounts
from public.profile
group by 1, 2
order by 1, 2;

-- D5. Profiles without an auth account, and accounts without a profile.
select (select count(*) from public.profile p where not exists (select 1 from auth.users u where u.id = p.id)) as orphan_profiles,
       (select count(*) from auth.users u where not exists (select 1 from public.profile p where p.id = u.id)) as accounts_without_profile;
