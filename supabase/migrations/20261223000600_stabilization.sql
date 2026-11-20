-- Slavo.io 3.0, Phase 02B.2 Part A (final stabilization): author names and account deletion.
-- Additive and reversible. Requires 20261221000200–0400 and 20261222000500.
-- Rollback: supabase/rollback/20261223000600_stabilization.down.sql
-- For production: run in the SQL editor after a backup, only with the owner's approval.
--
-- 1. Author names: a post or comment shows the author's chosen username, or nothing (the app
--    shows "Community learner"). The fallback to the part of the email before the @ is removed:
--    it published part of an email address the learner never chose to show.
-- 2. Account deletion: profile.id referenced auth.users without ON DELETE CASCADE, so deleting
--    any account failed while its profile existed. Now:
--      * an account with a live Stripe subscription can't be deleted (cancel it in Stripe first,
--        so nobody keeps being charged for a deleted account);
--      * the profile's billing references (Stripe customer and subscription ids, paid-until) are
--        kept in a server-only archive, for refunds, disputes and accounting;
--      * the profile is then deleted with the account;
--      * community content (posts, comments, resources) stays, unlinked, as "Community learner";
--        the copies of the learner's email stored in legacy columns are removed;
--      * private legacy rows matched only by email (activity, notifications, votes, tasks,
--        learning times) are deleted; learning records already cascade on user_id.
--    Not changed: contact messages and the mailing list (separate records; see report 19e §9).
-- 3. Supabase's internal webhook tables are closed to API clients, as lockdown step A4 does,
--    so the release closes them whether or not the lockdown was run. The rollback keeps them
--    closed: it never reopens an exposure.

-- ── 1. Author names: username only ────────────────────────────────────────
create or replace view public.porch_public as
  select p.new_id, p.created_at, p.text, p.source, p.like_count,
    pr.username as author_name,
    case when pr.share_email then u.email end as author_email
  from public.porch p
  left join auth.users u on u.id = p.user_id
  left join public.profile pr on pr.id = p.user_id;

create or replace view public.porch_comments_public as
  select c.id, c.created_at, c.message, c."sourceId",
    pr.username as author_name,
    case when pr.share_email then u.email end as author_email
  from public."porch-comments" c
  left join auth.users u on u.id = c.user_id
  left join public.profile pr on pr.id = c.user_id;

create or replace view public.comments_public as
  select c.id, c.message, c."sourceId",
    pr.username as author_name,
    case when pr.share_email then u.email end as author_email
  from public.comments c
  left join auth.users u on u.id = c.user_id
  left join public.profile pr on pr.id = c.user_id;

revoke all on public.porch_public, public.porch_comments_public, public.comments_public from public, anon, authenticated;
grant select on public.porch_public, public.porch_comments_public, public.comments_public to anon, authenticated;

-- ── 2. Billing archive (server-only) ──────────────────────────────────────
create table if not exists private.deleted_account_billing (
  id bigint generated always as identity primary key,
  account_id uuid not null,          -- the deleted account; no foreign key, it no longer exists
  stripe_customer text,
  subscription_id text,
  was_subscribed boolean,
  paid_until text,                   -- profile."interval": ISO period end, 'unlimited' or null
  cancel_at timestamptz,
  deleted_at timestamptz not null default now()
);
revoke all on private.deleted_account_billing from public, anon, authenticated;

-- Before a profile row goes: refuse while a subscription is live, archive billing references.
create or replace function private.archive_profile_billing() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(old.is_subscribed, false) and old.subscription_id is not null then
    raise exception 'account % has a live Stripe subscription; cancel it in Stripe first', old.id
      using errcode = 'P0001', hint = 'Cancel the subscription immediately in Stripe; its webhook clears it, then delete the account.';
  end if;
  if old.stripe_customer is not null or old.subscription_id is not null or coalesce(old.is_subscribed, false) then
    insert into private.deleted_account_billing (account_id, stripe_customer, subscription_id, was_subscribed, paid_until, cancel_at)
      values (old.id, old.stripe_customer, old.subscription_id, old.is_subscribed, old."interval", old.cancel_at);
  end if;
  return old;
end $$;
revoke all on function private.archive_profile_billing() from public, anon, authenticated;
drop trigger if exists profile_archive_billing on public.profile;
create trigger profile_archive_billing before delete on public.profile
  for each row execute function private.archive_profile_billing();

-- ── 3. Remove the learner's email from legacy columns when the account goes ─
create or replace function private.scrub_deleted_account() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  e text := lower(nullif(trim(old.email), ''));
begin
  -- Community content stays; only the stored email copies go. (user_id links are set null by
  -- their foreign keys after this trigger.)
  update public.porch set email = null where user_id = old.id or (e is not null and lower(email) = e);
  update public."porch-comments" set "userInfo" = 'null'::jsonb
    where user_id = old.id or (e is not null and lower("userInfo" #>> '{}') = e);
  update public.comments set "userInfo" = null where user_id = old.id or (e is not null and lower("userInfo") = e);
  update public.sources set email = null where user_id = old.id or (e is not null and lower(email) = e);
  update public.notifications set actor_email = '' where actor_id = old.id or (e is not null and lower(actor_email) = e);
  if e is not null then
    update public.porch set likes = array(select x from unnest(likes) as x where lower(x) <> e)
      where exists (select 1 from unnest(likes) as x where lower(x) = e);
    update public.sources set likes = array(select x from unnest(likes) as x where lower(x) <> e)
      where exists (select 1 from unnest(likes) as x where lower(x) = e);
    update public.questions set email = null where lower(email) = e;
    update public.snippet set email = null where lower(email) = e;
    -- Private rows matched only by email (rows with user_id cascade on their own).
    delete from public.notifications where recipient_id is null and lower(recipient_email) = e;
    delete from public.user_activity where user_id is null and lower(user_email) = e;
    delete from public.votes where lower(user_email) = e;
    delete from public.tasks where lower(user_email) = e;
    delete from public.learning_times where lower(user_email) = e;
  end if;
  return old;
end $$;
revoke all on function private.scrub_deleted_account() from public, anon, authenticated;
drop trigger if exists slavo_scrub_deleted_account on auth.users;
create trigger slavo_scrub_deleted_account before delete on auth.users
  for each row execute function private.scrub_deleted_account();

-- ── 4. The profile goes with its account ──────────────────────────────────
-- Production's constraint name isn't guaranteed, so drop whichever foreign key links
-- profile.id to auth.users, then add it back with ON DELETE CASCADE.
do $$
declare con text;
begin
  for con in
    select c.conname from pg_constraint c
    where c.conrelid = 'public.profile'::regclass and c.contype = 'f' and c.confrelid = 'auth.users'::regclass
  loop
    execute format('alter table public.profile drop constraint %I', con);
  end loop;
end $$;
alter table public.profile add constraint profile_id_fkey
  foreign key (id) references auth.users (id) on delete cascade;

-- ── 5. Supabase's webhook tables aren't for API clients (lockdown A4) ─────
do $$
begin
  if to_regclass('supabase_functions.hooks') is not null then
    execute 'revoke all on supabase_functions.hooks from anon, authenticated';
  end if;
  if to_regclass('supabase_functions.migrations') is not null then
    execute 'revoke all on supabase_functions.migrations from anon, authenticated';
  end if;
end $$;
