#!/usr/bin/env bash
# Phase 02A: migration, rollback and recovery rehearsal on the LOCAL disposable stack only.
# Never points at staging or production: it uses the slavo-local Docker container directly.
#
#   1. fresh database: baseline + hardening + learning foundation + synthetic seed
#   2. security suite (yarn test:db)
#   3. roll back the learning foundation: learning tables gone, legacy data intact
#   4. roll back the hardening: pre-hardening access restored, backfilled data kept
#   5. re-apply both migrations (supabase migration up): hardened again, data intact
#   6. reset and run the security suite again
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=supabase_db_slavo-local
psql_c() { docker exec -i "$DB" psql -U postgres -v ON_ERROR_STOP=1 -tA -c "$1"; }
psql_f() { docker exec -i "$DB" psql -U postgres -v ON_ERROR_STOP=1 -q < "$1" > /dev/null; }
step() { printf '\n== %s\n' "$1"; }
expect() { if [ "$2" != "$3" ]; then echo "FAIL: $1 (expected '$3', got '$2')"; exit 1; fi; echo "ok: $1"; }

docker ps --format '{{.Names}}' | grep -qx "$DB" || { echo "Start the local stack first: supabase start"; exit 1; }
LEGACY_COUNTS="select (select count(*) from public.porch)||','||(select count(*) from public.\"porch-comments\")||','||(select count(*) from public.comments)||','||(select count(*) from public.sources)||','||(select count(*) from public.contact_messages)"

step "1. Fresh database"
supabase db reset > /dev/null 2>&1
expect "three Phase 02A migrations recorded" "$(psql_c "select count(*) from supabase_migrations.schema_migrations where version like '20261221%'")" "3"
SEEDED=$(psql_c "$LEGACY_COUNTS")
echo "legacy rows (porch, porch-comments, comments, sources, contact): $SEEDED"

step "2. Security suite"
yarn -s test:db 2>&1 | grep -E "Tests |Test Files"
psql_c "select * from private.backfill_legacy_owners()" > /dev/null
LINKED=$(psql_c "select count(*) from public.porch where user_id is not null")
AFTER_SUITE=$(psql_c "$LEGACY_COUNTS")

step "3. Roll back the learning foundation"
psql_f supabase/rollback/20261221000300_learning_foundation.down.sql
expect "learning tables removed" "$(psql_c "select count(*) from information_schema.tables where table_schema = 'public' and table_name in ('learning_plans','scheduled_sessions','completion_events')")" "0"
expect "legacy rows untouched" "$(psql_c "$LEGACY_COUNTS")" "$AFTER_SUITE"

step "4. Roll back the hardening"
psql_f supabase/rollback/20261221000200_legacy_security_hardening.down.sql
expect "pre-hardening access restored (anon can read porch.email again)" "$(psql_c "select has_column_privilege('anon', 'public.porch', 'email', 'SELECT')")" "t"
expect "RLS off again on porch" "$(psql_c "select relrowsecurity from pg_class where oid = 'public.porch'::regclass")" "f"
expect "backfilled owners kept" "$(psql_c "select count(*) from public.porch where user_id is not null")" "$LINKED"
expect "legacy rows untouched" "$(psql_c "$LEGACY_COUNTS")" "$AFTER_SUITE"

step "5. Re-apply both migrations"
supabase migration up --local > /dev/null 2>&1
expect "three Phase 02A migrations recorded" "$(psql_c "select count(*) from supabase_migrations.schema_migrations where version like '20261221%'")" "3"
expect "email hidden from anon again" "$(psql_c "select has_column_privilege('anon', 'public.porch', 'email', 'SELECT')")" "f"
expect "RLS on again on porch" "$(psql_c "select relrowsecurity from pg_class where oid = 'public.porch'::regclass")" "t"
expect "learning tables back" "$(psql_c "select count(*) from information_schema.tables where table_schema = 'public' and table_name in ('learning_plans','scheduled_sessions','completion_events')")" "3"
expect "backfilled owners kept" "$(psql_c "select count(*) from public.porch where user_id is not null")" "$LINKED"
expect "legacy rows untouched" "$(psql_c "$LEGACY_COUNTS")" "$AFTER_SUITE"

step "6. Reset and run the security suite again"
supabase db reset > /dev/null 2>&1
yarn -s test:db 2>&1 | grep -E "Tests |Test Files"
echo
echo "Rehearsal complete (local disposable stack; not staging, not production)."
