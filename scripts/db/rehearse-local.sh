#!/usr/bin/env bash
# Phases 02A–02B.1: migration, rollback and recovery rehearsal on the LOCAL disposable stack only.
# Never points at staging or production: it uses the slavo-local Docker container directly.
#
#   1. fresh database: baseline + hardening + learning foundation + auth integration + synthetic seed
#   2. security suite (yarn test:db)
#   3. roll back the auth integration and the learning foundation: learning tables gone, legacy data intact
#   4. roll back the hardening: pre-hardening access restored, backfilled data kept
#   5. re-apply the three migrations (supabase migration up): hardened again, data intact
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
expect "four migrations recorded" "$(psql_c "select count(*) from supabase_migrations.schema_migrations where version like '20261221%'")" "4"
SEEDED=$(psql_c "$LEGACY_COUNTS")
echo "legacy rows (porch, porch-comments, comments, sources, contact): $SEEDED"

step "2. Security suite"
yarn -s test:db 2>&1 | grep -E "Tests |Test Files"
psql_c "select * from private.backfill_legacy_owners()" > /dev/null
LINKED=$(psql_c "select count(*) from public.porch where user_id is not null")
AFTER_SUITE=$(psql_c "$LEGACY_COUNTS")

step "3. Roll back mastery progression, stabilization, public identity, the auth integration and the learning foundation"
psql_f supabase/rollback/20261227000700_mastery_progression.down.sql
expect "0700 mastery tables and functions removed" "$(psql_c "select (select count(*) from pg_tables where schemaname in ('public', 'private') and tablename in ('recall_results', 'skill_mastery', 'journal_entries', 'mentor_review_requests', 'mentor_review_decisions', 'mentors')) + (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname in ('submit_recall', 'submit_explanation', 'request_mentor_review', 'mentor_queue', 'decide_mentor_review'))")" "0"
expect "0700 rollback restores complete_session without mastery" "$(psql_c "select count(*) from pg_proc where proname = 'complete_session' and prosrc like '%skill_mastery%'")" "0"
expect "0700 columns removed" "$(psql_c "select count(*) from information_schema.columns where table_schema = 'public' and ((table_name = 'learner_profiles' and column_name = 'learning_goal') or (table_name = 'scheduled_sessions' and column_name = 'script'))")" "0"
psql_f supabase/rollback/20261223000600_stabilization.down.sql
expect "deletion triggers removed" "$(psql_c "select count(*) from pg_trigger where tgname in ('slavo_scrub_deleted_account','profile_archive_billing')")" "0"
psql_f supabase/rollback/20261222000500_public_identity.down.sql
expect "public author views removed" "$(psql_c "select count(*) from pg_views where schemaname = 'public' and viewname in ('porch_public','porch_comments_public','comments_public')")" "0"
psql_f supabase/rollback/20261221000400_auth_integration.down.sql
expect "issuer functions removed" "$(psql_c "select count(*) from pg_proc where proname in ('issue_plan','issue_session','my_porch_posts')")" "0"
psql_f supabase/rollback/20261221000300_learning_foundation.down.sql
expect "learning tables removed" "$(psql_c "select count(*) from information_schema.tables where table_schema = 'public' and table_name in ('learning_plans','scheduled_sessions','completion_events')")" "0"
expect "legacy rows untouched" "$(psql_c "$LEGACY_COUNTS")" "$AFTER_SUITE"

step "4. Roll back the hardening"
psql_f supabase/rollback/20261221000200_legacy_security_hardening.down.sql
expect "pre-hardening access restored (anon can read porch.email again)" "$(psql_c "select has_column_privilege('anon', 'public.porch', 'email', 'SELECT')")" "t"
# Production's pre-hardening state (inventory v3): RLS on for porch, off for profile, legacy
# "update for all users" policy back.
expect "production RLS state restored (porch on, profile off)" "$(psql_c "select string_agg(relrowsecurity::text, ',' order by relname) from pg_class where oid in ('public.porch'::regclass, 'public.profile'::regclass)")" "true,false"
expect "legacy porch update policy restored" "$(psql_c "select count(*) from pg_policies where tablename = 'porch' and policyname = 'Enable update access for all users'")" "1"
expect "backfilled owners kept" "$(psql_c "select count(*) from public.porch where user_id is not null")" "$LINKED"
expect "legacy rows untouched" "$(psql_c "$LEGACY_COUNTS")" "$AFTER_SUITE"

step "5. Re-apply the migrations"
supabase migration up --local > /dev/null 2>&1
expect "four migrations recorded" "$(psql_c "select count(*) from supabase_migrations.schema_migrations where version like '20261221%'")" "4"
expect "issuer functions back, service role only" "$(psql_c "select has_function_privilege('authenticated', 'public.issue_session(uuid, uuid, date, smallint, smallint, text, jsonb, jsonb, jsonb, jsonb, jsonb)', 'EXECUTE')||','||has_function_privilege('service_role', 'public.issue_session(uuid, uuid, date, smallint, smallint, text, jsonb, jsonb, jsonb, jsonb, jsonb)', 'EXECUTE')")" "false,true"
expect "0700 back: learner goal, stored scripts, idempotent plans" "$(psql_c "select count(*) from information_schema.columns where table_schema = 'public' and ((table_name = 'learner_profiles' and column_name = 'learning_goal') or (table_name = 'scheduled_sessions' and column_name = 'script') or (table_name = 'plan_revisions' and column_name = 'client_event_id'))")" "3"
expect "0700 back: recall, mastery and journal tables with RLS" "$(psql_c "select count(*) from pg_class where relname in ('recall_results', 'skill_mastery', 'journal_entries', 'mentor_review_requests', 'mentor_review_decisions') and relrowsecurity")" "5"
expect "0700 back: learners can't write verified tables" "$(psql_c "select count(*) from information_schema.role_table_grants where grantee in ('anon', 'authenticated') and table_name in ('recall_results', 'skill_mastery', 'journal_entries', 'mentor_review_requests', 'mentor_review_decisions') and privilege_type <> 'SELECT'")" "0"
expect "0700 back: anon can't call the new functions" "$(psql_c "select count(*) from pg_proc where proname in ('submit_recall', 'submit_explanation', 'complete_session', 'request_mentor_review', 'mentor_queue', 'decide_mentor_review') and has_function_privilege('anon', oid, 'execute')")" "0"
expect "email hidden from anon again" "$(psql_c "select has_column_privilege('anon', 'public.porch', 'email', 'SELECT')")" "f"
expect "RLS on again on profile" "$(psql_c "select relrowsecurity from pg_class where oid = 'public.profile'::regclass")" "t"
expect "legacy permissive policies gone again" "$(psql_c "select count(*) from pg_policies where schemaname = 'public' and policyname like 'Enable %'")" "0"
expect "public author views back, read-only for anon" "$(psql_c "select has_table_privilege('anon', 'public.porch_public', 'SELECT')||','||has_table_privilege('anon', 'public.porch_public', 'UPDATE')")" "true,false"
expect "deletion triggers and profile cascade back" "$(psql_c "select (select count(*) from pg_trigger where tgname in ('slavo_scrub_deleted_account','profile_archive_billing'))||','||(select confdeltype::text from pg_constraint where conrelid = 'public.profile'::regclass and conname = 'profile_id_fkey')")" "2,c"
expect "learning tables back" "$(psql_c "select count(*) from information_schema.tables where table_schema = 'public' and table_name in ('learning_plans','scheduled_sessions','completion_events')")" "3"
expect "backfilled owners kept" "$(psql_c "select count(*) from public.porch where user_id is not null")" "$LINKED"
expect "legacy rows untouched" "$(psql_c "$LEGACY_COUNTS")" "$AFTER_SUITE"

step "6. Reset and run the security suite again"
supabase db reset > /dev/null 2>&1
yarn -s test:db 2>&1 | grep -E "Tests |Test Files"
echo
echo "Rehearsal complete (local disposable stack; not staging, not production)."
