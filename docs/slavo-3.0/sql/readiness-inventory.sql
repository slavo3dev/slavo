-- Slavo.io 3.0 — database readiness inventory (Phase 01B)
--
-- READ-ONLY. Every statement is a SELECT on PostgreSQL catalog views. It reads
-- table structure, RLS settings, policies and grants. It reads NO row data and
-- changes nothing. Run it in the Supabase SQL editor (production or a copy) and
-- share the output so the readiness gate in 12-phase-01a-implementation-report.md
-- §6.3 can be assessed.

-- 1. Tables in the public schema, with RLS status.
select c.relname as table_name,
       c.relrowsecurity as rls_enabled,
       c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm')
order by c.relname;

-- 2. Columns (names and types only) for the tables the app uses.
select table_name, column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name in ('porch', 'porch-comments', 'comments', 'sources', 'user_activity', 'profile', 'notifications')
order by table_name, ordinal_position;

-- 3. Every RLS policy in the public schema.
select tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
order by tablename, policyname;

-- 4. Table-level grants to the API roles.
select table_name, grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public' and grantee in ('anon', 'authenticated')
order by table_name, grantee, privilege_type;

-- 5. Column-level grants to the API roles (empty if only table-level grants exist).
select table_name, column_name, grantee, privilege_type
from information_schema.column_privileges
where table_schema = 'public' and grantee in ('anon', 'authenticated')
order by table_name, column_name, grantee, privilege_type;

-- 6. Functions callable through the API, and whether they bypass RLS (SECURITY DEFINER).
select p.proname as function_name,
       p.prosecdef as security_definer,
       pg_get_function_identity_arguments(p.oid) as arguments
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
order by p.proname;

-- 7. Triggers on the app tables.
select event_object_table as table_name, trigger_name, action_timing, event_manipulation
from information_schema.triggers
where trigger_schema = 'public'
order by event_object_table, trigger_name;
