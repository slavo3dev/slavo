-- Slavo.io: EMERGENCY LOCKDOWN, step 1 (Phase 02B.2, 2026-12-21). For PRODUCTION, with owner approval.
--
-- Why: the production inventory (readiness-inventory-v3) shows that the public anon key, which
-- every visitor's browser has, can TRUNCATE (wipe) every public table, insert and delete
-- profiles, and read or change tables the site no longer uses. A database trigger also stores
-- a secret in plain text.
--
-- What it closes, without breaking the site that is live today (branch `main`, checked line by
-- line: it never truncates, never inserts or deletes profiles, and never touches the unused
-- tables):
--   A1. TRUNCATE, TRIGGER and REFERENCES rights for anon and authenticated on every public table;
--   A2. inserting or deleting `profile` rows through the API (new profiles come from the
--       create_profile_for_user trigger, which runs as the table owner);
--   A3. the get_stripe_customer trigger, which embeds a secret and posts every new profile to a
--       URL that no longer exists;
--   A4. API access to Supabase's internal webhook table (supabase_functions.hooks);
--   B.  (separate block, read its note first) API access to the unused tables.
--
-- What it does NOT close yet (the live code depends on it; step 2 or the Phase 02B release
-- fixes it): reading all profiles (emails, Stripe ids) and setting is_subscribed with the anon
-- key; reading contact messages; editing anyone's Porch post or comment; reading emails on
-- Porch, comments, resources and activity.
--
-- How to run: Supabase dashboard → SQL editor → paste this whole file → Run. It runs in one
-- transaction: all of it applies, or none. It changes no row data.
-- Undo: emergency-lockdown-1.down.sql (restores the rights; it does not recreate the trigger).
-- AFTER running it: rotate the API_ROUTE_SECRET value that the trigger contained, wherever that
-- secret is still configured (it has been exposed).

begin;

-- A1. Nobody wipes or re-wires tables through the API.
revoke truncate, trigger, references on all tables in schema public from anon, authenticated;

-- A2. Profiles are created by the sign-up trigger and never deleted through the API.
--     (SELECT and UPDATE stay for now: the live Stripe webhook and checkout use the anon key.)
revoke insert, delete on public.profile from anon, authenticated;

-- A3. Remove the trigger that carries a secret and calls a dead URL.
drop trigger if exists get_stripe_customer on public.profile;

-- A4. Supabase's webhook configuration isn't for API clients.
do $$
begin
  if to_regclass('supabase_functions.hooks') is not null then
    execute 'revoke all on supabase_functions.hooks from anon, authenticated';
  end if;
  if to_regclass('supabase_functions.migrations') is not null then
    execute 'revoke all on supabase_functions.migrations from anon, authenticated';
  end if;
end
$$;

commit;

-- ════════════════════════════════════════════════════════════════════════════════════════
-- B. OPTIONAL: close the tables this site no longer uses. Run it as a SECOND step, only if
--    no other website or tool uses this Supabase project. (contact_messages has a `website`
--    column and mailcollection a `sourceURL` column, which suggests other sites may share
--    the project.) The data is kept; only API access changes. mailcollection keeps sign-ups.
--    Uncomment and run when you've confirmed.
-- ════════════════════════════════════════════════════════════════════════════════════════
-- begin;
-- alter table public.votes enable row level security;
-- alter table public.tasks enable row level security;
-- alter table public.learning_times enable row level security;
-- revoke all on public.votes, public.tasks, public.learning_times, public.questions, public.snippet
--   from anon, authenticated;
-- revoke all on sequence public.votes_id_seq from anon, authenticated;
-- revoke select, update, delete on public.mailcollection from anon, authenticated;
-- commit;
