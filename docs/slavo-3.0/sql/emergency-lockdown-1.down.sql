-- Undo of emergency-lockdown-1.sql, part A only (restores the rights production had before).
-- It does NOT recreate the get_stripe_customer trigger: it carried a secret and called a URL
-- that no longer exists. Use only if the lockdown broke something, and report what broke.
begin;
grant truncate, trigger, references on all tables in schema public to anon, authenticated;
grant insert, delete on public.profile to anon, authenticated;
do $$
begin
  if to_regclass('supabase_functions.hooks') is not null then
    execute 'grant all on supabase_functions.hooks to anon, authenticated';
  end if;
  if to_regclass('supabase_functions.migrations') is not null then
    execute 'grant all on supabase_functions.migrations to anon, authenticated';
  end if;
end
$$;
commit;
-- Part B, if it was run:
-- begin;
-- alter table public.votes disable row level security;
-- alter table public.tasks disable row level security;
-- alter table public.learning_times disable row level security;
-- grant all on public.votes, public.tasks, public.learning_times, public.questions, public.snippet to anon, authenticated;
-- grant usage, select, update on sequence public.votes_id_seq to anon, authenticated;
-- grant select, update, delete on public.mailcollection to anon, authenticated;
-- commit;
