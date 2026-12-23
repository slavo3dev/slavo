-- Rollback for 20261223000600_stabilization.sql. Removes the deletion triggers and puts back
-- the profile foreign key without ON DELETE CASCADE (so deleting an account with a profile
-- fails again). Keeps private.deleted_account_billing and its rows; drop it with the optional
-- statement.
-- Deliberately NOT reversed, because reversing them would reopen an exposure:
--   * the author views stay username-only (0500's email-name fallback isn't restored);
--   * supabase_functions.hooks stays closed to API clients.
-- To restore the 0500 views exactly, re-run their definitions from 20261222000500.
begin;
drop trigger if exists slavo_scrub_deleted_account on auth.users;
drop function if exists private.scrub_deleted_account();
drop trigger if exists profile_archive_billing on public.profile;
drop function if exists private.archive_profile_billing();

alter table public.profile drop constraint if exists profile_id_fkey;
alter table public.profile add constraint profile_id_fkey foreign key (id) references auth.users (id);

do $$ begin
  if to_regclass('supabase_migrations.schema_migrations') is not null then
    delete from supabase_migrations.schema_migrations where version = '20261223000600';
  end if;
end $$;
commit;

-- Optional (loses the archived billing references):
-- drop table private.deleted_account_billing;
