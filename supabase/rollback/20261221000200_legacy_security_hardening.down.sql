-- Rollback of 20261221000200_legacy_security_hardening.sql.
--
-- Restores production's PRE-HARDENING access exactly as the inventory (readiness-inventory-v3,
-- Phase 02B.2) reports it: the same RLS state, the same legacy policies and the same broad
-- grants. That access is insecure (report 19); roll back only to recover from a failed release,
-- and only together with the previous app code.
--
-- Not restored:
--   * the get_stripe_customer trigger: it embedded a secret and posted to a URL that no longer
--     exists. It is not recreated.
-- Kept (harmless, preserves the backfill): user_id columns, like rows and counts. Drop them with
-- the optional block at the end.
begin;
do $$
declare r record;
begin
  -- Every policy on the affected tables; the legacy ones are recreated below.
  for r in select policyname, tablename from pg_policies where schemaname = 'public'
    and tablename in ('profile', 'porch', 'porch-comments', 'comments', 'sources', 'notifications', 'user_activity',
                      'contact_messages', 'porch_likes', 'source_likes', 'questions', 'snippet', 'mailcollection')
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

-- RLS state as production had it.
alter table public.profile disable row level security;
alter table public."porch-comments" disable row level security;
alter table public.comments disable row level security;
alter table public.user_activity disable row level security;
alter table public.votes disable row level security;
alter table public.tasks disable row level security;
alter table public.learning_times disable row level security;
-- (porch, sources, notifications, contact_messages, questions, snippet, mailcollection keep RLS on.)

-- Production's legacy policies (inventory A4).
create policy "Allow public inserts" on public.contact_messages for insert to public with check (true);
create policy "Enable Insert access for all users" on public.contact_messages for insert to public with check (true);
create policy "Enable read access for all users" on public.contact_messages for select to public using (true);
create policy "Enable update access for all users" on public.contact_messages for update to public using (true);
create policy "anyone can join the mail list" on public.mailcollection for insert to anon, authenticated with check (true);
create policy "Users can mark their own notifications as read" on public.notifications for update to public
  using (recipient_email = (auth.jwt() ->> 'email'::text)) with check (recipient_email = (auth.jwt() ->> 'email'::text));
create policy "Users can read their own notifications" on public.notifications for select to public
  using (recipient_email = (auth.jwt() ->> 'email'::text));
create policy "Enable Insert access for all users" on public.porch for insert to public with check (true);
create policy "Enable insert for authenticated users only" on public.porch for insert to authenticated with check (true);
create policy "Enable read access for all users" on public.porch for select to public using (true);
create policy "Enable update access for all users" on public.porch for update to public using (true);
create policy "Enable to Select access for all users" on public.profile for select to public using (auth.uid() = id);
create policy "Enable insert for public users only" on public.questions for insert to public with check (true);
create policy "Enable read access for all users" on public.questions for select to public using (true);
create policy "Enable update access for all users" on public.questions for update to public using (true);
create policy "Enable Insert To all users" on public.snippet for insert to public with check (true);
create policy "Enable read access for all users" on public.snippet for select to public using (true);
create policy "Enable update access for all users" on public.snippet for update to public using (true) with check (true);
create policy "Enable insert access for all users" on public.sources for insert to public with check (true);
create policy "Enable read access for all users" on public.sources for select to public using (true);
create policy "Enable update access for all users" on public.sources for update to public using (true) with check (true);

-- Grants as production had them.
grant all on public.profile, public.porch, public."porch-comments", public.comments, public.sources,
  public.notifications, public.user_activity, public.contact_messages, public.votes, public.tasks,
  public.learning_times, public.questions, public.snippet, public.mailcollection to anon, authenticated;
grant usage, select, update on sequence public.votes_id_seq to anon, authenticated;
alter default privileges in schema public grant execute on functions to public, anon;
grant execute on all functions in schema public to anon;
revoke all on public.porch_likes, public.source_likes from anon, authenticated;
-- Production's (buggy) fixed default for comment timestamps.
alter table public."porch-comments" alter column created_at set default '2024-12-16 10:53:08.080862+00'::timestamptz;

-- Production has no CLI migration history (inventory B9): only delete where it exists.
do $$ begin
  if to_regclass('supabase_migrations.schema_migrations') is not null then
    delete from supabase_migrations.schema_migrations where version = '20261221000200';
  end if;
end $$;
commit;

-- Optional, after confirming nothing depends on them (loses the backfill):
-- drop table public.porch_likes, public.source_likes;
-- alter table public.porch drop column user_id, drop column like_count;
-- alter table public."porch-comments" drop column user_id;  -- and so on for comments, sources,
-- user_activity (user_id) and notifications (recipient_id, actor_id).
