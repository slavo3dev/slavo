-- Slavo.io 3.0, Phase 02B.2: public author names on the Porch and comments. Additive.
--
-- Requires 20261221000200–0400. Rollback: supabase/rollback/20261222000500_public_identity.down.sql
-- For production: run in the SQL editor after a backup (owner-approved, 2026-12-22).
--
-- Owner decision (2026-12-22): posts and comments show the author's username; without one,
-- the part of their email before the @; and the full email only if the learner chooses to
-- share it. The public still can't read emails, ids or profiles directly: the three views
-- below publish exactly those display fields and nothing else.

-- ── 1. Username and the email-sharing choice, set by the learner ─────────
alter table public.profile add column if not exists username text;
alter table public.profile add column if not exists share_email boolean not null default false;

do $$ begin
  alter table public.profile add constraint profile_username_format
    check (username is null or username ~ '^[a-z0-9][a-z0-9._-]{1,28}[a-z0-9]$');
exception when duplicate_object then null; end $$;
create unique index if not exists profile_username_key on public.profile (username);

-- The owner reads and changes only these two fields of their own profile (Stripe fields stay
-- server-only).
grant select (username, share_email) on public.profile to authenticated;
grant update (username, share_email) on public.profile to authenticated;
drop policy if exists profile_owner_update on public.profile;
create policy profile_owner_update on public.profile for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- ── 2. The public author label ────────────────────────────────────────────
-- Views run with their owner's rights (they read auth.users), so each one selects only
-- display columns. Rows without an owner (legacy rows that matched no account) have no name.
create or replace view public.porch_public as
  select p.new_id, p.created_at, p.text, p.source, p.like_count,
    coalesce(pr.username, nullif(split_part(u.email, '@', 1), '')) as author_name,
    case when pr.share_email then u.email end as author_email
  from public.porch p
  left join auth.users u on u.id = p.user_id
  left join public.profile pr on pr.id = p.user_id;

create or replace view public.porch_comments_public as
  select c.id, c.created_at, c.message, c."sourceId",
    coalesce(pr.username, nullif(split_part(u.email, '@', 1), '')) as author_name,
    case when pr.share_email then u.email end as author_email
  from public."porch-comments" c
  left join auth.users u on u.id = c.user_id
  left join public.profile pr on pr.id = c.user_id;

create or replace view public.comments_public as
  select c.id, c.message, c."sourceId",
    coalesce(pr.username, nullif(split_part(u.email, '@', 1), '')) as author_name,
    case when pr.share_email then u.email end as author_email
  from public.comments c
  left join auth.users u on u.id = c.user_id
  left join public.profile pr on pr.id = c.user_id;

-- New relations in public get Supabase's default grants; replace them with read-only access.
revoke all on public.porch_public, public.porch_comments_public, public.comments_public from public, anon, authenticated;
grant select on public.porch_public, public.porch_comments_public, public.comments_public to anon, authenticated;
