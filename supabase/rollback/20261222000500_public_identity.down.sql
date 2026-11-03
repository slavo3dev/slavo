-- Rollback for 20261222000500_public_identity.sql. Removes the public author views and the
-- learner's rights on the two profile fields. Keeps the columns (and learners' usernames);
-- drop them with the optional statements at the end.
begin;
drop view if exists public.porch_public;
drop view if exists public.porch_comments_public;
drop view if exists public.comments_public;
drop policy if exists profile_owner_update on public.profile;
revoke update (username, share_email) on public.profile from authenticated;
revoke select (username, share_email) on public.profile from authenticated;
do $$ begin
  if to_regclass('supabase_migrations.schema_migrations') is not null then
    delete from supabase_migrations.schema_migrations where version = '20261222000500';
  end if;
end $$;
commit;

-- Optional (loses the usernames):
-- alter table public.profile drop constraint profile_username_format;
-- drop index public.profile_username_key;
-- alter table public.profile drop column username, drop column share_email;
