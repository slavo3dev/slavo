-- Slavo.io 3.0, Phase 02A: security hardening of the legacy tables. Additive and reversible.
--
-- STATUS: reconciled with the production inventory (Phase 02B.2, readiness-inventory-v3.sql)
-- and rehearsed on a production-faithful local baseline on Postgres 15. NOT applied to
-- production: that needs the owner's approval and must ship with the Phase 02B code, because
-- the currently deployed app reads `email`, `likes` and `userInfo` with the anon key and
-- writes `profile` with it, which this migration (correctly) refuses.
-- Rollback: supabase/rollback/20261221000200_legacy_security_hardening.down.sql
--
-- What it does:
--   * owner columns (`user_id` uuid) next to the legacy email columns, stamped from the
--     verified JWT on insert (clients can't choose them), backfilled by a reviewed function;
--   * likes as rows (one per user and item) instead of arrays of emails, plus a count;
--   * RLS on every legacy table; table rights revoked from anon and authenticated, then
--     granted back per COLUMN, so emails, like lists and Stripe IDs can't be selected;
--   * owner-only policies for private rows; public reads of display fields only;
--   * no function in `public` executable by anon by default;
--   * production's legacy policies that let anyone read, insert or update rows are dropped
--     (policies combine with OR, so leaving them would undo the owner-only rules);
--   * tables the app no longer uses (votes, tasks, learning_times, questions, snippet) are
--     closed to the API; mailcollection keeps insert-only access;
--   * the get_stripe_customer trigger (an external webhook with a secret in its definition,
--     posting to a URL that no longer exists) is removed.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ── 1. Owner columns ────────────────────────────────────────────────────
alter table public.porch add column if not exists user_id uuid references auth.users (id) on delete set null;
alter table public."porch-comments" add column if not exists user_id uuid references auth.users (id) on delete set null;
alter table public.comments add column if not exists user_id uuid references auth.users (id) on delete set null;
alter table public.sources add column if not exists user_id uuid references auth.users (id) on delete set null;
alter table public.user_activity add column if not exists user_id uuid references auth.users (id) on delete cascade;
alter table public.notifications add column if not exists recipient_id uuid references auth.users (id) on delete cascade;
alter table public.notifications add column if not exists actor_id uuid references auth.users (id) on delete set null;
alter table public.porch add column if not exists like_count integer not null default 0;

create index if not exists porch_user_id_idx on public.porch (user_id);
create index if not exists porch_comments_user_id_idx on public."porch-comments" (user_id);
create index if not exists comments_user_id_idx on public.comments (user_id);
create index if not exists sources_user_id_idx on public.sources (user_id);
create index if not exists user_activity_user_id_idx on public.user_activity (user_id);
create index if not exists notifications_recipient_id_idx on public.notifications (recipient_id);

-- ── 2. Likes as rows ────────────────────────────────────────────────────
create table if not exists public.porch_likes (
  porch_id uuid not null references public.porch (new_id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (porch_id, user_id)
);
create table if not exists public.source_likes (
  source_id bigint not null references public.sources (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (source_id, user_id)
);

-- Keeps porch.like_count and sources."like" in step with the like rows. Runs as the table
-- owner so a learner can update a count without any right to update the row.
create or replace function private.sync_like_count() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'porch_likes' then
    update public.porch set like_count = (select count(*) from public.porch_likes l where l.porch_id = coalesce(new.porch_id, old.porch_id))
      where new_id = coalesce(new.porch_id, old.porch_id);
  else
    update public.sources set "like" = (select count(*) from public.source_likes l where l.source_id = coalesce(new.source_id, old.source_id))
      where id = coalesce(new.source_id, old.source_id);
  end if;
  return null;
end
$$;
revoke all on function private.sync_like_count() from public, anon, authenticated;
drop trigger if exists porch_likes_count on public.porch_likes;
create trigger porch_likes_count after insert or delete on public.porch_likes for each row execute function private.sync_like_count();
drop trigger if exists source_likes_count on public.source_likes;
create trigger source_likes_count after insert or delete on public.source_likes for each row execute function private.sync_like_count();

-- ── 3. Owner stamping ───────────────────────────────────────────────────
-- For a request with a learner's JWT, the owner columns always come from the verified token,
-- whatever the client sent. TG_ARGV: [0] the owner id column, [1] the legacy email column.
-- Server-side service-role writes (no auth.uid()) keep the values they set.
create or replace function private.stamp_owner() returns trigger
language plpgsql set search_path = '' as $$
declare
  uid uuid := auth.uid();
begin
  if uid is not null then
    new := jsonb_populate_record(new, jsonb_build_object(tg_argv[0], uid, tg_argv[1], auth.jwt() ->> 'email'));
  end if;
  return new;
end
$$;
revoke all on function private.stamp_owner() from public, anon, authenticated;

drop trigger if exists porch_stamp_owner on public.porch;
create trigger porch_stamp_owner before insert on public.porch for each row execute function private.stamp_owner('user_id', 'email');
drop trigger if exists porch_comments_stamp_owner on public."porch-comments";
create trigger porch_comments_stamp_owner before insert on public."porch-comments" for each row execute function private.stamp_owner('user_id', 'userInfo');
drop trigger if exists comments_stamp_owner on public.comments;
create trigger comments_stamp_owner before insert on public.comments for each row execute function private.stamp_owner('user_id', 'userInfo');
drop trigger if exists sources_stamp_owner on public.sources;
create trigger sources_stamp_owner before insert on public.sources for each row execute function private.stamp_owner('user_id', 'email');
drop trigger if exists user_activity_stamp_owner on public.user_activity;
create trigger user_activity_stamp_owner before insert on public.user_activity for each row execute function private.stamp_owner('user_id', 'user_email');

-- ── 4. RLS and least-privilege grants ───────────────────────────────────
-- Production's legacy policies (inventory A4). Dropped by name so the review is explicit.
drop policy if exists "Allow public inserts" on public.contact_messages;
drop policy if exists "Enable Insert access for all users" on public.contact_messages;
drop policy if exists "Enable read access for all users" on public.contact_messages;
drop policy if exists "Enable update access for all users" on public.contact_messages;
drop policy if exists "Users can mark their own notifications as read" on public.notifications;
drop policy if exists "Users can read their own notifications" on public.notifications;
drop policy if exists "Enable Insert access for all users" on public.porch;
drop policy if exists "Enable insert for authenticated users only" on public.porch;
drop policy if exists "Enable read access for all users" on public.porch;
drop policy if exists "Enable update access for all users" on public.porch;
drop policy if exists "Enable to Select access for all users" on public.profile;
drop policy if exists "Enable insert access for all users" on public.sources;
drop policy if exists "Enable read access for all users" on public.sources;
drop policy if exists "Enable update access for all users" on public.sources;
drop policy if exists "Enable insert for public users only" on public.questions;
drop policy if exists "Enable read access for all users" on public.questions;
drop policy if exists "Enable update access for all users" on public.questions;
drop policy if exists "Enable Insert To all users" on public.snippet;
drop policy if exists "Enable read access for all users" on public.snippet;
drop policy if exists "Enable update access for all users" on public.snippet;

alter table public.profile enable row level security;
alter table public.porch enable row level security;
alter table public."porch-comments" enable row level security;
alter table public.comments enable row level security;
alter table public.sources enable row level security;
alter table public.notifications enable row level security;
alter table public.user_activity enable row level security;
alter table public.contact_messages enable row level security;
alter table public.porch_likes enable row level security;
alter table public.source_likes enable row level security;

revoke all on public.profile, public.porch, public."porch-comments", public.comments, public.sources,
  public.notifications, public.user_activity, public.contact_messages, public.porch_likes, public.source_likes
  from anon, authenticated;

-- profile: the owner reads their subscription display fields. No client writes; Stripe
-- webhooks and checkout use the service role on the server.
grant select (id, is_subscribed, "interval", cancel_at, cancel_at_period_end) on public.profile to authenticated;
drop policy if exists profile_owner_read on public.profile;
create policy profile_owner_read on public.profile for select to authenticated using (id = (select auth.uid()));

-- porch: anyone reads display fields; a signed-in learner writes and edits their own posts.
grant select (new_id, created_at, text, source, like_count) on public.porch to anon, authenticated;
grant insert (text, source), update (text), delete on public.porch to authenticated;
drop policy if exists porch_public_read on public.porch;
create policy porch_public_read on public.porch for select to anon, authenticated using (true);
drop policy if exists porch_insert_own on public.porch;
create policy porch_insert_own on public.porch for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists porch_update_own on public.porch;
create policy porch_update_own on public.porch for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists porch_delete_own on public.porch;
create policy porch_delete_own on public.porch for delete to authenticated using (user_id = (select auth.uid()));

-- Comments (Porch and blog): public text, owner-only writes; the author email is never readable.
grant select (id, created_at, message, "sourceId") on public."porch-comments", public.comments to anon, authenticated;
grant insert (message, "sourceId"), update (message), delete on public."porch-comments", public.comments to authenticated;
drop policy if exists porch_comments_public_read on public."porch-comments";
create policy porch_comments_public_read on public."porch-comments" for select to anon, authenticated using (true);
drop policy if exists porch_comments_insert_own on public."porch-comments";
create policy porch_comments_insert_own on public."porch-comments" for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists porch_comments_update_own on public."porch-comments";
create policy porch_comments_update_own on public."porch-comments" for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists porch_comments_delete_own on public."porch-comments";
create policy porch_comments_delete_own on public."porch-comments" for delete to authenticated using (user_id = (select auth.uid()));
drop policy if exists comments_public_read on public.comments;
create policy comments_public_read on public.comments for select to anon, authenticated using (true);
drop policy if exists comments_insert_own on public.comments;
create policy comments_insert_own on public.comments for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists comments_update_own on public.comments;
create policy comments_update_own on public.comments for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists comments_delete_own on public.comments;
create policy comments_delete_own on public.comments for delete to authenticated using (user_id = (select auth.uid()));

-- sources (Free Resources): public display fields; owners add resources.
grant select (id, created_at, text, source, category, "like") on public.sources to anon, authenticated;
grant insert (text, source, category) on public.sources to authenticated;
drop policy if exists sources_public_read on public.sources;
create policy sources_public_read on public.sources for select to anon, authenticated using (true);
drop policy if exists sources_insert_own on public.sources;
create policy sources_insert_own on public.sources for insert to authenticated with check (user_id = (select auth.uid()));

-- Likes: a learner sees and changes only their own like rows; counts are public on the item.
-- (user_id is selectable so the API can return deleted rows; RLS shows a learner only their own.)
grant select (porch_id, user_id, created_at), insert (porch_id), delete on public.porch_likes to authenticated;
grant select (source_id, user_id, created_at), insert (source_id), delete on public.source_likes to authenticated;
drop policy if exists porch_likes_own on public.porch_likes;
create policy porch_likes_own on public.porch_likes for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists source_likes_own on public.source_likes;
create policy source_likes_own on public.source_likes for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- notifications: the recipient reads and marks their own; the server creates them.
grant select (id, created_at, type, source_id, message, is_read), update (is_read) on public.notifications to authenticated;
drop policy if exists notifications_recipient_read on public.notifications;
create policy notifications_recipient_read on public.notifications for select to authenticated using (recipient_id = (select auth.uid()));
drop policy if exists notifications_recipient_update on public.notifications;
create policy notifications_recipient_update on public.notifications for update to authenticated using (recipient_id = (select auth.uid())) with check (recipient_id = (select auth.uid()));

-- user_activity: owner-only goal and streak.
grant select (id, created_at, weekly_goal, longest_streak), insert (weekly_goal, longest_streak), update (weekly_goal, longest_streak) on public.user_activity to authenticated;
drop policy if exists user_activity_owner on public.user_activity;
create policy user_activity_owner on public.user_activity for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Tables the app no longer uses: closed to the API (data kept). The service role keeps access.
alter table public.votes enable row level security;
alter table public.tasks enable row level security;
alter table public.learning_times enable row level security;
alter table public.questions enable row level security;
alter table public.snippet enable row level security;
alter table public.mailcollection enable row level security;
revoke all on public.votes, public.tasks, public.learning_times, public.questions, public.snippet, public.mailcollection
  from anon, authenticated;
revoke all on sequence public.votes_id_seq from anon, authenticated;
-- mailcollection: sign-ups stay possible (its existing insert-only policy), nothing is readable.
grant insert (email, url, "sourceURL") on public.mailcollection to anon, authenticated;

-- porch-comments: production's created_at default is a fixed 2024 timestamp, so every new
-- comment got that date. New comments get the insert time.
alter table public."porch-comments" alter column created_at set default now();

-- profile: production's get_stripe_customer trigger posts every new profile to an external
-- URL that no longer exists, with a secret embedded in the trigger. Stripe customers are now
-- created at checkout (lib/createStripeCustomer). Removed; the secret must be rotated.
drop trigger if exists get_stripe_customer on public.profile;

-- contact_messages: write-only for visitors, bounded; nobody reads through the API.
grant insert (email, name, department, subject, message, website) on public.contact_messages to anon, authenticated;
drop policy if exists contact_messages_insert on public.contact_messages;
create policy contact_messages_insert on public.contact_messages for insert to anon, authenticated with check (
  char_length(coalesce(email, '')) between 3 and 320
  and char_length(coalesce(name, '')) <= 200
  and char_length(coalesce(subject, '')) <= 200
  and char_length(coalesce(department, '')) <= 100
  and char_length(coalesce(website, '')) <= 300
  and char_length(coalesce(message, '')) between 1 and 5000
);

-- ── 5. Functions ────────────────────────────────────────────────────────
-- The app calls no RPCs today (no `.rpc(` in the code). Nothing in `public` is executable
-- by anon unless a later migration grants it explicitly.
revoke execute on all functions in schema public from public, anon;
alter default privileges in schema public revoke execute on functions from public, anon;

-- ── 6. Ownership backfill (reviewed, idempotent, server-only) ─────────────
-- Links legacy rows to accounts by exact, case-insensitive email match with exactly one
-- account. Never guesses: rows with no match or several matches stay unlinked and are counted.
-- Run by the database owner or the service role only, after a backup, on staging first.
create or replace function private.backfill_legacy_owners()
returns table (table_name text, linked bigint, unmatched bigint)
language plpgsql security definer set search_path = '' as $$
begin
  create temporary table if not exists _owner_by_email on commit drop as
    select lower(u.email) as email, (array_agg(u.id))[1] as id
    from auth.users u where u.email is not null
    group by lower(u.email) having count(*) = 1;

  update public.porch t set user_id = o.id from _owner_by_email o where t.user_id is null and lower(t.email) = o.email;
  -- porch-comments."userInfo" is jsonb holding the email as a JSON string.
  update public."porch-comments" t set user_id = o.id from _owner_by_email o where t.user_id is null and lower(t."userInfo" #>> '{}') = o.email;
  update public.comments t set user_id = o.id from _owner_by_email o where t.user_id is null and lower(t."userInfo") = o.email;
  update public.sources t set user_id = o.id from _owner_by_email o where t.user_id is null and lower(t.email) = o.email;
  update public.user_activity t set user_id = o.id from _owner_by_email o where t.user_id is null and lower(t.user_email) = o.email;
  update public.notifications t set recipient_id = o.id from _owner_by_email o where t.recipient_id is null and lower(t.recipient_email) = o.email;
  update public.notifications t set actor_id = o.id from _owner_by_email o where t.actor_id is null and lower(t.actor_email) = o.email;

  insert into public.porch_likes (porch_id, user_id)
    select p.new_id, o.id from public.porch p cross join lateral unnest(p.likes) as liked(email)
    join _owner_by_email o on o.email = lower(liked.email)
    on conflict do nothing;
  insert into public.source_likes (source_id, user_id)
    select s.id, o.id from public.sources s cross join lateral unnest(s.likes) as liked(email)
    join _owner_by_email o on o.email = lower(liked.email)
    on conflict do nothing;

  return query
    select 'porch', count(*) filter (where user_id is not null), count(*) filter (where user_id is null and email is not null) from public.porch
    union all select 'porch-comments', count(*) filter (where user_id is not null), count(*) filter (where user_id is null and "userInfo" is not null) from public."porch-comments"
    union all select 'comments', count(*) filter (where user_id is not null), count(*) filter (where user_id is null and "userInfo" is not null) from public.comments
    union all select 'sources', count(*) filter (where user_id is not null), count(*) filter (where user_id is null and email is not null) from public.sources
    union all select 'user_activity', count(*) filter (where user_id is not null), count(*) filter (where user_id is null and user_email is not null) from public.user_activity
    union all select 'notifications', count(*) filter (where recipient_id is not null), count(*) filter (where recipient_id is null and recipient_email is not null) from public.notifications
    union all select 'porch_likes', (select count(*) from public.porch_likes), (select count(*) from public.porch p, unnest(p.likes) e) - (select count(*) from public.porch_likes)
    union all select 'source_likes', (select count(*) from public.source_likes), (select count(*) from public.sources s, unnest(s.likes) e) - (select count(*) from public.source_likes);
end
$$;
revoke all on function private.backfill_legacy_owners() from public, anon, authenticated;
