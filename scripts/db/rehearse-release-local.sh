#!/usr/bin/env bash
# Rehearse the production release 02B on the LOCAL disposable stack, in the exact order of the
# runbook (docs/slavo-3.0/sql/release-02b-runbook.md): production's current state → lockdown
# part A → pre-flight → 0200, 0300, 0400 (each as one SQL-editor run) → backfill (production's
# state since 22 Dec) → 0500 pre-flight → 0500 → post-check → 0600 pre-flight → 0600 →
# 0600 post-check and an account deletion → rollback → re-apply. Never points at production.
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=supabase_db_slavo-local
psql_c() { docker exec -i "$DB" psql -U postgres -v ON_ERROR_STOP=1 -tA -c "$1"; }
# The SQL editor runs a pasted script as one transaction; --single-transaction mirrors that.
psql_f() { docker exec -i "$DB" psql -U postgres -v ON_ERROR_STOP=1 -q --single-transaction < "$1" > /dev/null 2> >(grep -v "transaction in progress" >&2); }
psql_q() { docker exec -i "$DB" psql -U postgres -v ON_ERROR_STOP=1 -tA < "$1"; }
step() { printf '\n== %s\n' "$1"; }
expect() { if [ "$2" != "$3" ]; then echo "FAIL: $1 (expected '$3', got '$2')"; exit 1; fi; echo "ok: $1"; }
M=supabase/migrations; R=supabase/rollback; S=docs/slavo-3.0/sql

docker ps --format '{{.Names}}' | grep -qx "$DB" || { echo "Start the local stack first: supabase start"; exit 1; }

step "1. Production's current state"
supabase db reset > /dev/null 2>&1
psql_f $R/20261227000700_mastery_progression.down.sql
psql_f $R/20261223000600_stabilization.down.sql
psql_f $R/20261222000500_public_identity.down.sql
psql_c "alter table public.profile drop constraint profile_username_format; drop index public.profile_username_key; alter table public.profile drop column username, drop column share_email" > /dev/null
psql_f $R/20261221000400_auth_integration.down.sql
psql_f $R/20261221000300_learning_foundation.down.sql
psql_f $R/20261221000200_legacy_security_hardening.down.sql
psql_c "create trigger get_stripe_customer after insert on public.profile for each row execute function public.legacy_stripe_customer_hook_standin()" > /dev/null
# The rollback keeps the added columns and like tables on purpose (report 19); production has
# never had them, so remove them here to match production exactly.
psql_c "drop table public.porch_likes, public.source_likes;
  alter table public.porch drop column user_id, drop column like_count;
  alter table public.\"porch-comments\" drop column user_id;
  alter table public.comments drop column user_id;
  alter table public.sources drop column user_id;
  alter table public.user_activity drop column user_id;
  alter table public.notifications drop column recipient_id, drop column actor_id;
  drop schema private cascade;" > /dev/null
# Accounts for the seeded legacy emails (likes and comments are stored by email today).
for e in ana.legacy@example.test ben.legacy@example.test; do
  psql_c "insert into auth.users (id, email, instance_id, aud, role) values (gen_random_uuid(), '$e', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated')" > /dev/null
done
expect "post-check can't pass before the release" "$(psql_q $S/release-02b-postcheck.sql 2>/dev/null | grep -o '"passed": true' || echo no)" "no"

step "2. Lockdown part A"
psql_f $S/emergency-lockdown-1.sql
echo "ok: applied"

step "3. Pre-flight"
pre=$(psql_q $S/release-02b-preflight.sql)
expect "pre-flight ready" "$(grep -o '"ready": [a-z]*' <<<"$pre")" '"ready": true'

step "4. Migrations 0200, 0300, 0400 and the backfill"
psql_f $M/20261221000200_legacy_security_hardening.sql
psql_f $M/20261221000300_learning_foundation.sql
psql_f $M/20261221000400_auth_integration.sql
psql_c "select * from private.backfill_legacy_owners()" > /dev/null
echo "ok: applied (this is production's state since 22 Dec)"

step "4b. Migration 0500 pre-flight, then 0500"
pre5=$(psql_q $S/release-02b-0500-preflight.sql)
if ! grep -q '"ready": true' <<<"$pre5"; then echo "$pre5"; echo "FAIL: 0500 pre-flight"; exit 1; fi
echo "ok: 0500 pre-flight ready"
expect "0500 pre-flight reports no account without a profile" "$(grep -o '"accounts_without_profile": [0-9]*' <<<"$pre5")" '"accounts_without_profile": 0'
psql_f $M/20261222000500_public_identity.sql
echo "ok: 0500 applied"
expect "0500 pre-flight now refuses (already applied)" "$(psql_q $S/release-02b-0500-preflight.sql | grep -o '"ready": [a-z]*')" '"ready": false'
expect "pre-flight now refuses (already migrated)" "$(psql_q $S/release-02b-preflight.sql | grep -o '"ready": [a-z]*')" '"ready": false'

step "5. Post-check"
post=$(psql_q $S/release-02b-postcheck.sql)
if ! grep -q '"passed": true' <<<"$post"; then echo "$post"; echo "FAIL: post-check"; exit 1; fi
echo "ok: post-check passed"
expect "legacy likes became porch_likes (unknown emails skipped)" "$(psql_c "select string_agg(like_count::text, ',' order by new_id) from public.porch")" "1,1,0"
expect "legacy posts linked to their accounts" "$(psql_c "select count(*) from public.porch where user_id is not null")" "2"
expect "posts show the email name of their author" "$(psql_c "select string_agg(coalesce(author_name, '-'), ',' order by new_id) from public.porch_public")" "ana.legacy,ben.legacy,-"

step "5b. Migration 0600 pre-flight, then 0600 (author names, account deletion)"
pre6=$(psql_q $S/release-02b-0600-preflight.sql)
if ! grep -q '"ready": true' <<<"$pre6"; then echo "$pre6"; echo "FAIL: 0600 pre-flight"; exit 1; fi
echo "ok: 0600 pre-flight ready"
psql_f $M/20261223000600_stabilization.sql
echo "ok: 0600 applied"
expect "0600 pre-flight now refuses (already applied)" "$(psql_q $S/release-02b-0600-preflight.sql | grep -o '"ready": [a-z]*')" '"ready": false'
post6=$(psql_q $S/release-02b-0600-postcheck.sql)
if ! grep -q '"passed": true' <<<"$post6"; then echo "$post6"; echo "FAIL: 0600 post-check"; exit 1; fi
echo "ok: 0600 post-check passed"
expect "release post-check still passes" "$(psql_q $S/release-02b-postcheck.sql | grep -o '"passed": [a-z]*')" '"passed": true'
expect "posts without a username show no name (Community learner)" "$(psql_c "select string_agg(coalesce(author_name, '-'), ',' order by new_id) from public.porch_public")" "-,-,-"
# Deleting an account on production's schema: profile goes, post stays, email copies go.
psql_c "delete from auth.users where email = 'ana.legacy@example.test'" > /dev/null
expect "deleted account's profile removed" "$(psql_c "select count(*) from public.profile p left join auth.users u on u.id = p.id where u.id is null")" "0"
expect "deleted account's post kept, unlinked, without the email" "$(psql_c "select coalesce(user_id::text, 'null') || ',' || coalesce(email, 'null') from public.porch where new_id = '00000000-0000-4000-8000-000000000001'")" "null,null"
expect "deleted account's email gone from like lists, comments and activity" "$(psql_c "select (select count(*) from public.porch where 'ana.legacy@example.test' = any(likes)) + (select count(*) from public.comments where \"userInfo\" = 'ana.legacy@example.test') + (select count(*) from public.user_activity where user_email = 'ana.legacy@example.test')")" "0"
expect "release post-check passes after a deletion" "$(psql_q $S/release-02b-postcheck.sql | grep -o '"passed": [a-z]*')" '"passed": true'

step "5c. Migration 0700 (Part B persistence and mastery)"
expect "0700 pre-flight ready on production's current schema" "$(psql_q $S/release-02b-0700-preflight.sql | grep -o '"ready": [a-z]*')" '"ready": true'
psql_f $M/20261227000700_mastery_progression.sql
expect "0700 issuing signatures" "$(psql_c "select string_agg(proname || '/' || pronargs, ',' order by proname) from pg_proc where pronamespace = 'public'::regnamespace and proname in ('issue_plan', 'issue_session')")" "issue_plan/12,issue_session/11"
expect "0700 issuing stays service-role only" "$(psql_c "select count(*) from pg_proc p where pronamespace = 'public'::regnamespace and proname in ('issue_plan', 'issue_session') and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))")" "0"
expect "0700 postcheck passes" "$(psql_q $S/release-02b-0700-postcheck.sql | grep -o '"passed": [a-z]*')" '"passed": true'
expect "release post-check still passes with 0700" "$(psql_q $S/release-02b-postcheck.sql | grep -o '"passed": [a-z]*')" '"passed": true'
expect "0600 post-check still passes with 0700" "$(psql_q $S/release-02b-0600-postcheck.sql | grep -o '"passed": [a-z]*')" '"passed": true'

step "6. Rollback, then re-apply"
psql_f $R/20261227000700_mastery_progression.down.sql
expect "0700 rollback restores the 0400 signatures" "$(psql_c "select string_agg(proname || '/' || pronargs, ',' order by proname) from pg_proc where pronamespace = 'public'::regnamespace and proname in ('issue_plan', 'issue_session')")" "issue_plan/11,issue_session/10"
psql_f $R/20261223000600_stabilization.down.sql
expect "0600 rollback keeps author views username-only" "$(psql_c "select count(*) from pg_views where viewname like '%_public' and definition ilike '%split_part%'")" "0"
psql_f $R/20261222000500_public_identity.down.sql
psql_f $R/20261221000400_auth_integration.down.sql
psql_f $R/20261221000300_learning_foundation.down.sql
psql_f $R/20261221000200_legacy_security_hardening.down.sql
expect "rolled back to the legacy policies" "$(psql_c "select count(*) > 0 from pg_policies where schemaname = 'public' and policyname like 'Enable %' and tablename = 'porch'")" "t"
psql_f $M/20261221000200_legacy_security_hardening.sql
psql_f $M/20261221000300_learning_foundation.sql
psql_f $M/20261221000400_auth_integration.sql
psql_c "select * from private.backfill_legacy_owners()" > /dev/null
psql_f $M/20261222000500_public_identity.sql
psql_f $M/20261223000600_stabilization.sql
expect "post-check passes after re-apply" "$(psql_q $S/release-02b-postcheck.sql | grep -o '"passed": [a-z]*')" '"passed": true'
expect "0600 post-check passes after re-apply" "$(psql_q $S/release-02b-0600-postcheck.sql | grep -o '"passed": [a-z]*')" '"passed": true'
psql_f $M/20261227000700_mastery_progression.sql
expect "0700 postcheck passes after re-apply" "$(psql_q $S/release-02b-0700-postcheck.sql | grep -o '"passed": [a-z]*')" '"passed": true'
expect "0700 re-applies" "$(psql_c "select count(*) from information_schema.columns where table_schema = 'public' and ((table_name, column_name) in (('learner_profiles', 'learning_goal'), ('plan_revisions', 'client_event_id'), ('scheduled_sessions', 'script')))")" "3"

step "7. Clean up"
supabase db reset > /dev/null 2>&1
echo
echo "Release rehearsal complete (local disposable stack with production's schema; not production)."
