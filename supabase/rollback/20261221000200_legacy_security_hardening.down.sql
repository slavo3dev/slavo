-- Rollback of 20261221000200_legacy_security_hardening.sql (staging and local rehearsal).
--
-- Restores the PRE-HARDENING access of the legacy baseline: RLS off and broad grants. For
-- production this file must be regenerated from the real inventory (readiness-inventory-v2.sql),
-- so it restores exactly what production had. Never use it as is on production.
-- Additive data is kept: user_id columns, like rows and counts stay (they're harmless and
-- keep the backfill). Drop them with the optional block at the end.
begin;
do $$
declare r record;
begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public'
    and tablename in ('profile', 'porch', 'porch-comments', 'comments', 'sources', 'notifications', 'user_activity', 'contact_messages', 'porch_likes', 'source_likes')
  loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end
$$;
drop trigger if exists porch_stamp_owner on public.porch;
drop trigger if exists porch_comments_stamp_owner on public."porch-comments";
drop trigger if exists comments_stamp_owner on public.comments;
drop trigger if exists sources_stamp_owner on public.sources;
drop trigger if exists user_activity_stamp_owner on public.user_activity;
alter table public.profile disable row level security;
alter table public.porch disable row level security;
alter table public."porch-comments" disable row level security;
alter table public.comments disable row level security;
alter table public.sources disable row level security;
alter table public.notifications disable row level security;
alter table public.user_activity disable row level security;
alter table public.contact_messages disable row level security;
grant all on public.profile, public.porch, public."porch-comments", public.comments, public.sources,
  public.notifications, public.user_activity, public.contact_messages to anon, authenticated;
alter default privileges in schema public grant execute on functions to public, anon;
revoke all on public.porch_likes, public.source_likes from anon, authenticated;
delete from supabase_migrations.schema_migrations where version = '20261221000200';
commit;

-- Optional, after confirming nothing depends on them (loses the backfill):
-- drop table public.porch_likes, public.source_likes;
-- alter table public.porch drop column user_id, drop column like_count;
-- alter table public."porch-comments" drop column user_id;  -- and so on for comments, sources,
-- user_activity (user_id) and notifications (recipient_id, actor_id).
