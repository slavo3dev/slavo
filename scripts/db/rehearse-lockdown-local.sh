#!/usr/bin/env bash
# Phase 02B.2: rehearse docs/slavo-3.0/sql/emergency-lockdown-1.sql on the LOCAL disposable stack.
# Never points at production: it uses the slavo-local Docker container directly.
#
# The local baseline (migration 0100) reproduces production's schema, policies and grants from
# the owner's inventory. Rolling back 0400, 0300 and 0200 returns the database to that
# pre-hardening access, which is what production has today. The lockdown is then applied and
# checked, as the anon role (what a visitor's browser uses), against what the LIVE site needs.
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=supabase_db_slavo-local
psql_c() { docker exec -i "$DB" psql -U postgres -v ON_ERROR_STOP=1 -tA -c "$1"; }
psql_f() { docker exec -i "$DB" psql -U postgres -v ON_ERROR_STOP=1 -q < "$1" > /dev/null; }
# Runs one statement as anon inside a transaction that is always rolled back.
as_anon() {
  if out=$(docker exec -i "$DB" psql -U postgres -v ON_ERROR_STOP=1 -tA -c "begin; set local role anon; $1; rollback;" 2>&1); then echo allowed
  elif grep -q "permission denied\|row-level security" <<<"$out"; then echo denied
  else echo "error: $out"; fi
}
step() { printf '\n== %s\n' "$1"; }
expect() { if [ "$2" != "$3" ]; then echo "FAIL: $1 (expected '$3', got '$2')"; exit 1; fi; echo "ok: $1"; }

docker ps --format '{{.Names}}' | grep -qx "$DB" || { echo "Start the local stack first: supabase start"; exit 1; }
PROFILE="(select id from public.profile limit 1)"

step "1. Production's current access (baseline, hardening rolled back)"
supabase db reset > /dev/null 2>&1
psql_c "insert into auth.users (id, email, instance_id, aud, role) values (gen_random_uuid(), 'lockdown.check@example.test', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated')" > /dev/null
psql_f supabase/rollback/20261221000400_auth_integration.down.sql
psql_f supabase/rollback/20261221000300_learning_foundation.down.sql
psql_f supabase/rollback/20261221000200_legacy_security_hardening.down.sql
# The 0200 rollback doesn't recreate the secret-bearing trigger; add the stand-in back.
psql_c "create trigger get_stripe_customer after insert on public.profile for each row execute function public.legacy_stripe_customer_hook_standin()" > /dev/null
expect "anon can TRUNCATE contact messages today" "$(as_anon "truncate public.contact_messages")" "allowed"
expect "anon can delete profiles today" "$(as_anon "delete from public.profile")" "allowed"
expect "anon can read unused tables today" "$(as_anon "select * from public.votes")" "allowed"

step "2. Apply emergency-lockdown-1.sql (part A)"
psql_f docs/slavo-3.0/sql/emergency-lockdown-1.sql
expect "no TRUNCATE for anon" "$(as_anon "truncate public.contact_messages")" "denied"
expect "no TRUNCATE for anon on activity" "$(as_anon "truncate public.user_activity")" "denied"
expect "no profile insert for anon" "$(as_anon "insert into public.profile (id) values (gen_random_uuid())")" "denied"
expect "no profile delete for anon" "$(as_anon "delete from public.profile")" "denied"
expect "secret-bearing trigger removed" "$(psql_c "select count(*) from pg_trigger where tgname = 'get_stripe_customer'")" "0"
psql_c "insert into auth.users (id, email, instance_id, aud, role) values (gen_random_uuid(), 'lockdown.signup@example.test', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated')" > /dev/null
expect "sign-up still creates a profile" "$(psql_c "select count(*) from public.profile p join auth.users u on u.id = p.id where u.email = 'lockdown.signup@example.test'")" "1"

step "3. What the live site (branch main) still needs keeps working"
expect "Porch feed read" "$(as_anon "select new_id, text, email, likes from public.porch limit 1")" "allowed"
expect "Porch post insert" "$(as_anon "insert into public.porch (text, email) values ('x', 'a@example.test')")" "allowed"
expect "Porch post edit" "$(as_anon "update public.porch set text = 'y' where new_id = '00000000-0000-4000-8000-000000000001'")" "allowed"
expect "Porch comment write and delete" "$(as_anon "insert into public.\"porch-comments\" (message, \"userInfo\", \"sourceId\") values ('m', to_jsonb('a@example.test'::text), '00000000-0000-4000-8000-000000000001'); delete from public.\"porch-comments\" where message = 'm'")" "allowed"
expect "Resource comment write" "$(as_anon "insert into public.comments (message, \"userInfo\", \"sourceId\") values ('m', 'a@example.test', 1)")" "allowed"
expect "Resource insert" "$(as_anon "insert into public.sources (text, source, category, email) values ('t', 's', 'c', 'a@example.test')")" "allowed"
expect "Activity read and write" "$(as_anon "insert into public.user_activity (user_email, weekly_goal) values ('n@example.test', 3); update public.user_activity set weekly_goal = 4 where user_email = 'n@example.test'")" "allowed"
expect "Contact insert with returning" "$(as_anon "insert into public.contact_messages (email, message) values ('v@example.test', 'hi') returning id")" "allowed"
expect "Stripe webhook profile update" "$(as_anon "update public.profile set is_subscribed = false where id = $PROFILE")" "allowed"
expect "Navigation profile read" "$(as_anon "select is_subscribed from public.profile limit 1")" "allowed"

step "4. Optional part B (unused tables)"
psql_c "$(sed -n '/^-- begin;$/,/^-- commit;$/p' docs/slavo-3.0/sql/emergency-lockdown-1.sql | sed 's/^-- //')" > /dev/null
expect "unused tables closed" "$(as_anon "select * from public.votes")" "denied"
expect "questions closed" "$(as_anon "select * from public.questions")" "denied"
expect "mail list sign-up still works" "$(as_anon "insert into public.mailcollection (email) values ('new.reader@example.test')")" "allowed"
expect "mail list unreadable" "$(as_anon "select email from public.mailcollection")" "denied"

step "5. Undo (part A and B) restores the previous rights"
psql_f docs/slavo-3.0/sql/emergency-lockdown-1.down.sql
psql_c "$(sed -n '/^-- begin;$/,/^-- commit;$/p' docs/slavo-3.0/sql/emergency-lockdown-1.down.sql | sed 's/^-- //')" > /dev/null
expect "TRUNCATE right back" "$(as_anon "truncate public.contact_messages")" "allowed"
expect "unused tables readable again" "$(as_anon "select * from public.votes")" "allowed"

step "6. Clean up"
supabase db reset > /dev/null 2>&1
echo
echo "Lockdown rehearsal complete (local disposable stack with production's schema; not production)."
