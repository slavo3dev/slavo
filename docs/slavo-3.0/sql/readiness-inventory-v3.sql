-- Slavo.io 3.0: database readiness inventory, version 3 (Phase 02B.2).
--
-- ONE query, ONE result. The Supabase SQL editor shows only the last result of a script and
-- stops at the first error, so v2's 25 separate queries are combined here into a single JSON
-- document.
--
-- READ-ONLY, catalog metadata only: structure, RLS, policies, grants, functions, views,
-- triggers, keys, indexes, extensions and storage bucket settings. It reads NO row data:
-- no emails, no IDs, no text.
--
-- How to run: Supabase dashboard → SQL editor → paste this whole file → Run. The result is
-- one row with one cell, "inventory". Copy that cell (or Export → CSV) and save it as
-- .inventory/production-inventory.json in the repository. That folder is git-ignored, so the
-- file is never committed.
--
-- v2's B9 (supabase_migrations.schema_migrations) is dropped: that table doesn't exist in
-- this project, because the Supabase CLI was never used there. That is itself recorded.
-- Optional aggregate counts are in readiness-inventory-v3-counts.sql.

select (jsonb_build_object(
  'inventory_version', 'v3',
  'postgres_version', current_setting('server_version'),

  -- A1. Non-system schemas and their owners.
  'a1_schemas', (select coalesce(jsonb_agg(to_jsonb(t) order by t.schema), '[]') from (
    select n.nspname as schema, pg_get_userbyid(n.nspowner) as owner,
           has_schema_privilege('anon', n.oid, 'USAGE') as anon_usage,
           has_schema_privilege('authenticated', n.oid, 'USAGE') as authenticated_usage
    from pg_namespace n
    where n.nspname not like 'pg\_%' and n.nspname <> 'information_schema') t),

  -- A2. Tables, views and materialized views, with RLS state.
  'a2_relations', (select coalesce(jsonb_agg(to_jsonb(t) order by t.schema, t.name), '[]') from (
    select n.nspname as schema, c.relname as name,
           case c.relkind when 'r' then 'table' when 'p' then 'partitioned' when 'v' then 'view' when 'm' then 'matview' when 'f' then 'foreign' end as kind,
           pg_get_userbyid(c.relowner) as owner,
           c.relrowsecurity as rls_enabled, c.relforcerowsecurity as rls_forced,
           c.reloptions as options
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where c.relkind in ('r', 'p', 'v', 'm', 'f')
      and n.nspname not in ('pg_catalog', 'information_schema', 'pg_toast')
      and n.nspname not like 'pg\_temp%') t),

  -- A3. Columns of every public table.
  'a3_columns', (select coalesce(jsonb_agg(to_jsonb(t) order by t.table_name, t.ordinal_position), '[]') from (
    select table_name, ordinal_position, column_name, data_type, udt_name, is_nullable, column_default, is_identity,
           character_maximum_length
    from information_schema.columns
    where table_schema = 'public') t),

  -- A4. RLS policies.
  'a4_policies', (select coalesce(jsonb_agg(to_jsonb(t) order by t.schemaname, t.tablename, t.policyname), '[]') from (
    select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
    from pg_policies
    where schemaname not in ('pg_catalog', 'information_schema')) t),

  -- A5. Table-level grants to the API roles and PUBLIC.
  'a5_table_grants', (select coalesce(jsonb_agg(to_jsonb(t) order by t.table_schema, t.table_name, t.grantee), '[]') from (
    select table_schema, table_name, grantee, string_agg(privilege_type, ', ' order by privilege_type) as privileges
    from information_schema.role_table_grants
    where grantee in ('anon', 'authenticated', 'service_role', 'PUBLIC')
      and table_schema not in ('pg_catalog', 'information_schema')
    group by 1, 2, 3) t),

  -- A6. Column-level grants to the API roles.
  'a6_column_grants', (select coalesce(jsonb_agg(to_jsonb(t) order by t.table_schema, t.table_name, t.column_name, t.grantee), '[]') from (
    select table_schema, table_name, column_name, grantee, string_agg(privilege_type, ', ' order by privilege_type) as privileges
    from information_schema.column_privileges
    where grantee in ('anon', 'authenticated')
      and table_schema = 'public'
    group by 1, 2, 3, 4) t),

  -- A7. Default privileges.
  'a7_default_privileges', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from (
    select pg_get_userbyid(d.defaclrole) as for_role, n.nspname as schema,
           case d.defaclobjtype when 'r' then 'tables' when 'S' then 'sequences' when 'f' then 'functions' when 'T' then 'types' when 'n' then 'schemas' end as object_type,
           d.defaclacl::text as acl
    from pg_default_acl d left join pg_namespace n on n.oid = d.defaclnamespace) t),

  -- B1. Functions in application schemas: SECURITY DEFINER, search_path, who may execute.
  'b1_functions', (select coalesce(jsonb_agg(to_jsonb(t) order by t.schema, t.function), '[]') from (
    select n.nspname as schema, p.proname as function, pg_get_function_identity_arguments(p.oid) as arguments,
           pg_get_userbyid(p.proowner) as owner, p.prosecdef as security_definer, p.proconfig as settings,
           has_function_privilege('anon', p.oid, 'EXECUTE') as anon_execute,
           has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_execute
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname not like 'pg\_%'
      and n.nspname not in ('information_schema', 'auth', 'storage', 'extensions', 'graphql', 'graphql_public', 'realtime', 'supabase_functions', 'vault', 'pgsodium', 'pgsodium_masks', 'net', 'cron', 'pgbouncer', 'supabase_migrations')) t),

  -- B2. Views and whether they run with the caller's rights.
  'b2_views', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from (
    select n.nspname as schema, c.relname as view, pg_get_userbyid(c.relowner) as owner,
           coalesce((select option_value from pg_options_to_table(c.reloptions) where option_name = 'security_invoker'), 'false') as security_invoker
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where c.relkind in ('v', 'm') and n.nspname = 'public') t),

  -- B3. Triggers.
  'b3_triggers', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from (
    select event_object_schema as schema, event_object_table as table_name, trigger_name, action_timing, event_manipulation, action_statement
    from information_schema.triggers
    where trigger_schema not in ('pg_catalog', 'information_schema')) t),

  -- B4. Foreign keys (ownership relationships).
  'b4_foreign_keys', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from (
    select conrelid::regclass::text as table_name, conname, pg_get_constraintdef(oid) as definition
    from pg_constraint
    where contype = 'f' and connamespace = 'public'::regnamespace) t),

  -- B5. Primary keys, unique keys and check constraints.
  'b5_constraints', (select coalesce(jsonb_agg(to_jsonb(t) order by t.table_name, t.conname), '[]') from (
    select conrelid::regclass::text as table_name, conname, contype, pg_get_constraintdef(oid) as definition
    from pg_constraint
    where connamespace = 'public'::regnamespace and contype in ('p', 'u', 'c')) t),

  -- B6. Indexes.
  'b6_indexes', (select coalesce(jsonb_agg(to_jsonb(t) order by t.tablename, t.indexname), '[]') from (
    select tablename, indexname, indexdef from pg_indexes where schemaname = 'public') t),

  -- B7. Extensions.
  'b7_extensions', (select coalesce(jsonb_agg(to_jsonb(t) order by t.extname), '[]') from (
    select extname, extversion, n.nspname as schema from pg_extension e join pg_namespace n on n.oid = e.extnamespace) t),

  -- B8. Storage buckets: configuration only, no objects. Read through query_to_xml so the
  -- query still runs (returning null) when Storage isn't enabled and the table doesn't exist.
  'b8_storage_buckets', case when to_regclass('storage.buckets') is null then null
    else query_to_xml('select id, name, public, file_size_limit, allowed_mime_types from storage.buckets order by id', true, false, '')::text end,

  -- B9 replacement: which migration-history tables exist (no error if none do).
  'b9_migration_history', jsonb_build_object(
    'supabase_migrations.schema_migrations', to_regclass('supabase_migrations.schema_migrations') is not null,
    'public.schema_migrations', to_regclass('public.schema_migrations') is not null),

  -- B10. Sequences (identity and serial keys) and their grants.
  'b10_sequences', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from (
    select sequence_name, data_type,
           has_sequence_privilege('anon', format('public.%I', sequence_name), 'USAGE') as anon_usage,
           has_sequence_privilege('authenticated', format('public.%I', sequence_name), 'USAGE') as authenticated_usage
    from information_schema.sequences where sequence_schema = 'public') t),

  -- B11. Realtime publication: which tables broadcast changes (could leak rows).
  'b11_realtime_tables', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from (
    select pubname, schemaname, tablename from pg_publication_tables) t),

  -- C1. Columns that may hold personal or payment data, and whether the API roles can read them.
  'c1_sensitive_columns', (select coalesce(jsonb_agg(to_jsonb(t) order by t.table_name, t.column_name), '[]') from (
    select c.table_name, c.column_name, c.data_type,
           has_column_privilege('anon', format('public.%I', c.table_name), c.column_name, 'SELECT') as anon_select,
           has_column_privilege('authenticated', format('public.%I', c.table_name), c.column_name, 'SELECT') as authenticated_select,
           has_column_privilege('anon', format('public.%I', c.table_name), c.column_name, 'UPDATE') as anon_update
    from information_schema.columns c
    where c.table_schema = 'public'
      and (c.column_name ilike '%email%' or c.column_name ilike '%userinfo%' or c.column_name ilike '%like%'
           or c.column_name in ('stripe_customer', 'subscription_id', 'phone', 'ip', 'ip_address', 'user_id')
           or c.column_name ilike '%name%')) t)
)) as inventory;
