#!/usr/bin/env bash
# Phase 02B.1: backup and restore rehearsal on the LOCAL disposable stack only.
# Practises the procedure staging and production will need (report 18 §6): take a logical
# backup, restore it into an empty database, and prove the restored copy has the same rows,
# row-level security, policies and grants. It is not a substitute for a restore on staging.
#
#   1. fresh database with the synthetic seed, the backfill run and learning records issued
#   2. pg_dump (custom format) of the whole database
#   3. pg_restore into a new, empty database in the same local container
#   4. compare row counts, RLS flags, policies, column grants and function grants
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=supabase_db_slavo-local
docker ps --format '{{.Names}}' | grep -qx "$DB" || { echo "Start the local stack first: supabase start"; exit 1; }
q() { docker exec -i "$DB" psql -U postgres -d "$1" -v ON_ERROR_STOP=1 -tA -c "$2"; }

FINGERPRINT="select md5(string_agg(x, '|' order by x)) from (
  select 'rows:' || c.relname || ':' || (xpath('/row/n/text()', query_to_xml(format('select count(*) as n from %I.%I', n.nspname, c.relname), false, true, '')))[1]::text as x
    from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname in ('public', 'private') and c.relkind = 'r'
  union all select 'rls:' || relname || ':' || relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'
  -- Expressions are compared without brackets and spaces: a restore may print the same expression differently.
  union all select 'policy:' || tablename || ':' || policyname || ':' || cmd || ':' || regexp_replace(coalesce(qual, '') || ':' || coalesce(with_check, ''), '[()[:space:]]', '', 'g') from pg_policies where schemaname = 'public'
  union all select 'colgrant:' || grantee || ':' || table_name || ':' || column_name || ':' || privilege_type from information_schema.column_privileges where table_schema = 'public' and grantee in ('anon', 'authenticated', 'service_role')
  union all select 'fngrant:' || grantee || ':' || routine_name || ':' || privilege_type from information_schema.routine_privileges where routine_schema = 'public' and grantee in ('anon', 'authenticated', 'service_role')
  union all select 'users:' || count(*) from auth.users
) f"

echo "== 1. Fresh database with data"
supabase db reset > /dev/null 2>&1
q postgres "insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000a001', 'ana.legacy@example.test'), ('00000000-0000-0000-0000-00000000b001', 'ben.legacy@example.test')" > /dev/null
q postgres "select count(*) from private.backfill_legacy_owners()" > /dev/null
q postgres "select public.issue_plan('00000000-0000-0000-0000-00000000a001', 'ai-from-zero', '2027-01-04', '2027-04-04', 'UTC', null, 'initial', '{}', '{\"engine\":1,\"template\":1,\"skillGraph\":1,\"lessons\":1,\"catalog\":1,\"assessment\":1}', '{}', '2027-01-04', '00000000-0000-4000-8000-00000000c001')" > /dev/null
BEFORE=$(q postgres "$FINGERPRINT")
echo "source fingerprint: $BEFORE ($(q postgres "select count(*) from public.porch_likes") like rows, $(q postgres "select count(*) from public.learning_plans") plan)"

echo "== 2. Backup"
docker exec "$DB" pg_dump -U supabase_admin -Fc -d postgres -f /tmp/slavo-rehearsal.dump
echo "dump size: $(docker exec "$DB" stat -c %s /tmp/slavo-rehearsal.dump) bytes"

echo "== 3. Restore into an empty database"
q postgres "drop database if exists restore_check" > /dev/null
q postgres "create database restore_check" > /dev/null
docker exec "$DB" pg_restore -U supabase_admin -d restore_check --exit-on-error /tmp/slavo-rehearsal.dump

echo "== 4. Compare"
AFTER=$(q restore_check "$FINGERPRINT")
if [ "$BEFORE" != "$AFTER" ]; then echo "FAIL: restored fingerprint $AFTER differs from $BEFORE"; exit 1; fi
echo "ok: rows, RLS, policies, column grants and function grants identical ($AFTER)"
q postgres "drop database restore_check" > /dev/null
docker exec "$DB" rm -f /tmp/slavo-rehearsal.dump
supabase db reset > /dev/null 2>&1
echo
echo "Backup and restore rehearsal complete (local disposable stack; not staging, not production)."
